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
//   ov2:{week}   계산 결과. 43개가 다 모이면 8일, 아직 모자라면 10분
import { CATALOG } from './catalog.js';
import { latestWeek } from './service.js';

export const OV_TTL = { complete: 8 * 24 * 3600, partial: 10 * 60 };

/** matrix 응답 하나 → 몰림 숫자 */
export function concentration(matrix) {
  const S = matrix?.surfaces?.length ?? 0;
  const rows = matrix?.rows ?? [];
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

/** 저장된 결과만 (첫 HTML용). 이번 주 것을 아직 못 만들었으면 지난 결과 */
export async function peekOverview(kv) {
  const week = (await kv.getJSON('runs:state'))?.week_start;
  const hit = week ? await kv.getJSON(`ov2:${week}`) : null;
  if (hit) return { ...hit, state: 'fresh' };
  const ptr = await kv.getJSON('ov2:latest');
  const old = ptr ? await kv.getJSON(`ov2:${ptr.week}`) : null;
  return old ? { ...old, state: 'stale' } : null;
}

export async function getOverview(deps) {
  const { kv, now } = deps;
  const week = await latestWeek(deps).catch(() => null);
  if (!week) {
    const ptr = await kv.getJSON('ov2:latest');
    const old = ptr ? await kv.getJSON(`ov2:${ptr.week}`) : null;
    if (old) return { ...old, state: 'stale' };
    return { available: false, reason: 'NO_WEEK' };
  }
  const hit = await kv.getJSON(`ov2:${week}`);
  if (hit) return { ...hit, state: 'fresh' };

  const items = await Promise.all(CATALOG.map(async (c) => {
    const base = { key: c.key, slug: c.slug, label: c.label, group: c.group };
    const entry = await kv.getJSON(`groups:${c.key}:${week}`);
    if (!entry || !entry.complete) return { ...base, ready: false };
    const raw = await kv.getJSON(`raw:${c.key}:${week}`);
    const matrix = raw?.matrix;
    if (!matrix || matrix.window?.to_week !== week) return { ...base, ready: false };
    const top = entry.safe?.[0]; // '가장 흔한 브랜드'라고 말하므로 카드에서 뺀 브랜드도 그대로 쓴다
    return {
      ...base, ready: true, ...concentration(matrix),
      window: matrix.window,
      top: top ? { name: top.name, surfaces_on: top.coverage?.surfaces_on ?? null, surfaces_total: top.coverage?.surfaces_total ?? null } : null,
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
  if (ready.length) {
    await kv.putJSON(`ov2:${week}`, out, { ttl: waiting.length ? OV_TTL.partial : OV_TTL.complete });
    if (!waiting.length) await kv.putJSON('ov2:latest', { week }, { ttl: 30 * 24 * 3600 });
  }
  return { ...out, state: 'fresh' };
}
