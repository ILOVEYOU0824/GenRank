// 설 특집: 선물 종류마다 "AI들이 같은 브랜드로 얼마나 몰리는지" 비교.
// GenRank.com을 새로 부르지 않는다. 결과 화면이 이미 저장해 둔 KV(groups·raw)만 읽는다.
//
// 종류 하나의 숫자 (같은 주 matrix 응답, 최근 4주 합계)
//   all_on  : AI S곳 모두의 답에 한 번 이상 나온 브랜드 수
//   most_on : AI S-1곳 이상의 답에 나온 브랜드 수 (겹침 주의 묶음과 같은 기준)
//   rows    : matrix가 준 브랜드 수 (상위 50개까지)
// 순서: all_on 많은 순 → most_on 많은 순. 브랜드 점수(score)는 종류끼리 비교하지 않는다.
//
// KV 키
//   ov5:{week}   계산 결과. 43개가 다 모이면 30일(새 주가 늦게 모여도 지난 주를 보여 줄 수 있게), 아직 모자라면 10분
import { CATALOG } from './catalog.js';
import { NOT_A_GIFT } from './groups.js';
import { mostSaid } from './home.js';
import { latestWeek } from './service.js';
import { stored } from './store.js';

export const OV_TTL = { complete: 30 * 24 * 3600, partial: 10 * 60 };

/** matrix 응답 하나 → 몰림 숫자 */
export function concentration(matrix) {
  const S = matrix?.surfaces?.length ?? 0;
  const rows = (matrix?.rows ?? []).filter((r) => !NOT_A_GIFT.has(r.name)); // 상품이 아닌 이름은 브랜드로 세지 않는다
  let all = 0;
  let most = 0;
  for (const r of rows) {
    const on = new Set((r.cells ?? []).filter((c) => (c.mentions ?? 0) > 0).map((c) => c.model_id)).size;
    if (S && on >= S) all += 1;
    if (S && on >= Math.max(1, S - 1)) most += 1;
  }
  return { surfaces_total: S, all_on: all, most_on: most, rows: rows.length };
}

/** 종류별 숫자 목록 → 순서 매기기 (준비 안 된 종류는 뒤에, ready:false) */
export function rankKinds(items) {
  const ready = items.filter((x) => x.ready).sort((a, b) => b.all_on - a.all_on || b.most_on - a.most_on || a.label.localeCompare(b.label, 'ko'));
  const waiting = items.filter((x) => !x.ready);
  return { ready, waiting };
}

/** 43개가 다 모인 마지막 결과. 키 이름을 바꾸기 전에 저장한 것(ov4, 모양은 같다)도 본다 */
async function lastWhole(kv) {
  for (const v of ['ov5', 'ov4']) {
    const ptr = await kv.getJSON(`${v}:latest`), old = ptr && await kv.getJSON(`${v}:${ptr.week}`);
    if (old) return { ...old, state: 'stale' };
  }
  return null;
}

/** 새 주가 덜 모였으면 다 모인 지난 결과를 먼저 보여 준다. 몇 종류만 보고 '가장 몰리는 종류'라고 말하지 않게 */
const settle = async (kv, o) => (o?.waiting.length === 0 ? null : await lastWhole(kv)) ?? (o && { ...o, state: 'fresh' });

/** 저장된 결과만 (첫 HTML용) */
export async function peekOverview(kv) {
  const week = (await kv.getJSON('runs:state'))?.week_start;
  return settle(kv, week ? await kv.getJSON(`ov5:${week}`) : null);
}

export async function getOverview(deps) {
  const { kv, now } = deps;
  const week = await latestWeek(deps).catch(() => null);
  if (!week) return (await lastWhole(kv)) ?? { available: false, reason: 'NO_WEEK' };
  const hit = await kv.getJSON(`ov5:${week}`);
  if (hit) return settle(kv, hit);

  const items = await Promise.all(CATALOG.map(async (c) => {
    const base = { key: c.key, slug: c.slug, label: c.label, group: c.group };
    const entry = await kv.getJSON(`groups:${c.key}:${week}`);
    if (!entry || !entry.complete) return { ...base, ready: false };
    const raw = await kv.getJSON(`raw:${c.key}:${week}`);
    const matrix = raw?.matrix;
    if (!matrix || matrix.window?.to_week !== week) return { ...base, ready: false };
    const top = mostSaid(matrix); // 첫 화면(/gifts)의 '가장 많이 나온 브랜드'와 같은 기준
    return {
      ...base, ready: true, ...concentration(matrix),
      window: matrix.window,
      top: top ? { name: top.name, mentions: top.total.mentions, trials: top.total.trials } : null,
    };
  }));
  const { ready, waiting } = rankKinds(items);
  const surfaces = ready[0] ? ready[0].surfaces_total : null;
  const out = {
    available: true, week_start: week, surfaces_total: surfaces,
    kinds: ready, waiting: waiting.map((w) => ({ slug: w.slug, label: w.label })),
    total: CATALOG.length, computed_at: now,
    attribution: { text: '출처: GenRank.com', url: 'https://www.genrank.com/ko-kr' },
  };
  // 덜 모인 결과는 보여 줄 지난 결과가 없을 때만 잠시 저장한다. 저장해 두면 43개가 다 모인 뒤에도 그동안 지난 주가 보인다
  if (ready.length && (!waiting.length || !(await lastWhole(kv)))) {
    const kept = await stored(kv.putJSON(`ov5:${week}`, out, { ttl: waiting.length ? OV_TTL.partial : OV_TTL.complete }));
    if (kept && !waiting.length) await kv.putJSON('ov5:latest', { week }, { ttl: 30 * 24 * 3600 });
  }
  return settle(kv, out);
}
