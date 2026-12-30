// 선물 종류 43개를 한 번씩 열어 배포된 사이트의 KV 캐시를 미리 채운다.
// - GitHub Actions가 월~토 00:20 KST에 돌린다 (.github/workflows/warm.yml). 손으로: node scripts/warm.mjs [사이트 주소]
// - 사이트 API만 부른다 (GenRank.com 키 필요 없음). 이미 이번 주 캐시가 있으면 GenRank.com 호출은 0건
// - 새로 받은 종류 뒤에만 쉬어서 GenRank.com 분당 한도(대회 키 30건) 안에 머문다: 한 종류 = 최대 10건.
//   카드 사진을 확인할 때 브랜드의 다른 이름을 묻는 1건이 카드마다 더해질 수 있어(30일에 한 번), 사진을 나눠 확인한 종류 뒤에는 더 쉰다
// - 한도 때문에 쉬라는 답(503)이 오면 더 부르지 않고 멈춘다
import { CATALOG } from '../lib/catalog.js';

const BASE = (process.argv[2] ?? 'https://gift-overlap.pages.dev').replace(/\/$/, '');
const GAP_MS = Number(process.env.WARM_GAP_MS ?? 25_000);
const PHOTO_MS = Number(process.env.WARM_PHOTO_MS ?? 10_000);
const PAUSE_MS = Number(process.env.WARM_PAUSE_MS ?? 65_000);
// 시험용: WARM_ONLY=chocolate,pens 처럼 일부 종류만
const ONLY = new Set((process.env.WARM_ONLY ?? '').split(',').map((x) => x.trim()).filter(Boolean));
const LIST = ONLY.size ? CATALOG.filter((c) => ONLY.has(c.slug)) : CATALOG;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 연결이 끊기면(절전·와이파이 등) 10초 뒤 한 번만 다시. 그래도 안 되면 그 종류만 실패로 넘어간다
async function get(path, retry = true) {
  try {
    const res = await fetch(BASE + path, { headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' } });
    const body = await res.json().catch(() => null);
    return { status: res.status, body };
  } catch (e) {
    if (!retry) return { status: 0, body: { code: `NETWORK ${e.cause?.code ?? e.message}` } };
    await sleep(10_000);
    return get(path, false);
  }
}

class Stop extends Error {}

// 한도·장애로 지난 결과가 왔으면 1분쯤 쉬고 다시 묻는다. 모두 합쳐 15번까지만 (Actions 제한 60분)
const PAUSED = new Set(['COOLDOWN', 'RATE_LIMITED', 'UNAVAILABLE', 'NETWORK']);
let waits = 0, broken = 0;

async function groups(key) {
  for (let i = 0; i < 6; i++) {
    const { status, body } = await get(`/api/groups/${key}`);
    const paused = status === 200 && body?.cache?.state === 'stale' && PAUSED.has(body.cache.reason);
    if (paused && waits < 15) { waits++; await sleep(PAUSE_MS); continue; }
    if (status === 200) broken = 0;
    if (status === 200) return { behind: body?.cache?.state === 'stale', ok: true, fetched: !!body?.cache?.fetched_now, state: body?.cache?.state, week: body?.week_start };
    if (status === 202) { await sleep(Math.min(15, body?.retry_after ?? 5) * 1000); continue; }
    // 그 종류만의 오류(GenRank.com 404·500 등)면 넘어가고, 이어서 세 번 나면 멈춘다
    if (status === 503 && /^HTTP_/.test(body?.code ?? '') && ++broken < 3) return { ok: false, status, code: body.code };
    if (status === 503) throw new Stop(`${key}: ${body?.code ?? 503} (다시 시도까지 ${body?.retry_after ?? '?'}초)`);
    return { ok: false, status, code: body?.code };
  }
  return { ok: false, code: 'STILL_WARMING' };
}

async function insights(key) {
  const { status, body } = await get(`/api/insights/${key}`);
  if (status !== 200 || !body?.available) return { ok: false, code: body?.reason ?? status };
  return { ok: true, fetched: !!body.fetched_now, state: body.state };
}

// 카드 사진 (카카오 이미지 검색, GenRank.com 호출 아님): 서버가 몇 개씩 나눠 검사하므로 끝날 때까지 다시 묻는다.
// refresh=1: 이틀 지난 사진은 상품 페이지를 다시 확인한다 (그동안 화면에는 전에 쓰던 사진이 그대로 보임)
async function images(key) {
  for (let i = 0; i < 15; i++) {
    const { status, body } = await get(`/api/images/${key}?refresh=1`);
    if (status !== 200 || !body?.available) return { ok: false, code: body?.reason ?? status };
    if (body.state !== 'pending') return { ok: true, rounds: i };
    await sleep(2500);
  }
  return { ok: false, code: 'STILL_PENDING', rounds: 15 };
}

const t0 = Date.now();
const fetched = new Set();
let failed = 0, stopped = false;
try {
  const queue = [...LIST]; // 쉬는 동안 받아 보지도 못한 종류는 맨 뒤에 한 번 더. 받아 봤는데 모자란 종류까지 다시 부르면 하루 한도에 가까워진다
  for (const [n, c] of queue.entries()) {
    const g = await groups(c.key);
    const ins = g.ok ? await insights(c.key) : { ok: false, code: 'SKIPPED' };
    const img = g.ok ? await images(c.key) : { ok: false, code: 'SKIPPED' };
    const called = (g.fetched ? 1 : 0) + (ins.fetched ? 1 : 0);
    if (!g.ok || g.behind) { if (n < LIST.length && !g.fetched) queue.push(c); else failed++; } // 지난 주에 머문 종류도 실패로 센다
    console.log(`${String(n + 1).padStart(2)}/${queue.length} ${c.label.padEnd(8)} 세 묶음 ${g.ok ? `${g.state}${g.fetched ? ' (새로 받음)' : ''}` : `실패 ${g.code ?? g.status}`}`
      + ` | 질문·출처 ${ins.ok ? `${ins.state}${ins.fetched ? ' (새로 받음)' : ''}` : ins.code} | 사진 ${img.ok ? 'ok' : img.code}`);
    if (called) fetched.add(c.key);
    await sleep((called ? GAP_MS : 0) + (img.rounds ? PHOTO_MS : 0));
  }
} catch (e) {
  if (!(e instanceof Stop)) throw e;
  console.log(`멈춤: ${e.message}`);
  failed++; stopped = true; // 끝까지 못 채운 실행은 Actions에서 실패로 보인다
}
// 반지 화면(질문 셋, 3건), 선물 첫 화면, 설 특집은 위에서 채운 결과를 모아 만든다
for (const p of ['/api/ring', '/api/home', '/api/overview']) { const { status, body } = await get(p); console.log(p, status, body?.week_start ?? body?.code ?? ''); if (status !== 200) failed++; }
console.log(`끝: 새로 받은 종류 ${fetched.size}개, 실패 ${failed}개, ${Math.round((Date.now() - t0) / 1000)}초`);
process.exitCode = stopped || failed > 5 ? 1 : 0;
