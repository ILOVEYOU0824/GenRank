// 첫 화면에 바로 보여 주는 이번 주 결과: 종류마다 AI 답에 가장 많이 나온 브랜드, 덜 흔한 대안, 지난주와 달라진 점.
// GenRank.com을 새로 부르지 않는다. 결과 화면이 저장한 groups:{key}:{week}·raw:{key}:{week}만 읽는다.
//   home3:{week}    종류가 다 모이면 30일(새 주가 늦게 모여도 지난 주를 보여 줄 수 있게), 모자라면 10분
//   home3:latest    { week } 종류가 다 모인 마지막 주. 새 주가 덜 모였으면 이걸 보여 준다
import { CATALOG } from './catalog.js';
import { looksSameBrand, NOT_A_GIFT } from './groups.js';
import { HIDDEN_BRANDS } from './hidden-brands.js';
import { computeBrands, coverageMap, PICK_RULES, weeklyChange } from './picks.js';
import { latestWeek } from './service.js';
import { stored } from './store.js';

const V = 'home3';
const TTL = { complete: 30 * 24 * 3600, partial: 600, latest: 30 * 24 * 3600 };

const first = (s) => s.toLowerCase().split(/\s+/)[0];

/** 덜 흔한 브랜드 최대 3개: 가장 많이 나온 브랜드와 같은 답변에 나온 것 먼저, 모자라면 순위 순. 같은 회사로 보이는 이름은 뺀다 */
function lessCommon(key, raw, top) {
  const brands = computeBrands(raw, HIDDEN_BRANDS[key], { ...PICK_RULES, alternatives: 10 });
  const byId = new Map(brands.map((b) => [b.id, b]));
  const calm = brands.filter((b) => b.coverage && b.coverage.surfaces_on <= b.coverage.surfaces_total - 2);
  const risky = brands.filter((b) => ['very_high', 'high'].includes(b.level));
  const out = [];
  for (const b of [...(byId.get(top.id)?.alternatives ?? []).map((a) => byId.get(a.id)), ...calm]) {
    if (out.length === 3) break;
    if (!b.coverage.mentions || b.coverage.mentions >= top.total.mentions || first(b.name) === first(top.name)) continue;
    if ([top, ...risky, ...out].some((o) => looksSameBrand(o.name, b.name))) continue;
    out.push(b);
  }
  return out;
}

/** 최근 4주 답에 가장 많이 나온 브랜드의 matrix 줄. '가장 많이', '가장 흔한'이라고 말하는 곳은 모두 이것을 쓰고, 카드에서 뺀 브랜드도 센다 */
export function mostSaid(matrix) {
  const rows = (matrix?.rows ?? []).filter((r) => r.total?.mentions > 0 && !NOT_A_GIFT.has(r.name));
  return rows.sort((a, b) => b.total.mentions - a.total.mentions || (a.rank ?? 999) - (b.rank ?? 999))[0] ?? null;
}

/** 종류 하나 */
export function homeKind(cat, raw) {
  const best = mostSaid(raw?.matrix);
  if (!best) return null;
  const cov = coverageMap(raw.matrix);
  const brand = (r) => ({ name: r.name, slug: r.slug, rank: r.rank ?? null, mentions: cov.get(r.id).mentions, on: cov.get(r.id).surfaces_on });
  const w = weeklyChange(raw);
  return {
    slug: cat.slug, label: cat.label, trials: best.total.trials, surfaces: raw.matrix.surfaces.length,
    top: brand(best),
    alts: lessCommon(cat.key, raw, best).map(brand),
    change: w.comparable ? { top: w.top, entered: w.entered.slice(0, 2).map(({ name, rank }) => ({ name, rank })), entered_n: w.entered.length } : null,
  };
}

const isWhole = (o) => !!o && o.waiting === 0;

/** 종류가 다 모인 마지막 주. 키 이름을 바꾸기 전에 저장한 것(home1, 모양은 같다)도 본다 */
async function lastWhole(kv) {
  for (const v of [V, 'home1']) {
    const ptr = await kv.getJSON(`${v}:latest`), old = ptr && await kv.getJSON(`${v}:${ptr.week}`);
    if (old) return old;
  }
  return null;
}

/** 저장된 것만 읽는다 (첫 HTML용). 이번 주가 다 모였으면 이번 주, 아니면 다 모인 마지막 주 */
export async function peekHome(kv, week = null) {
  const now = week ?? (await kv.getJSON('runs:state'))?.week_start;
  const hit = now ? await kv.getJSON(`${V}:${now}`) : null;
  if (isWhole(hit)) return { ...hit, state: 'fresh' };
  const old = await lastWhole(kv);
  if (old) return { ...old, state: 'stale' };
  return hit ? { ...hit, state: 'partial' } : null;
}

export async function getHome(deps) {
  const { kv, now } = deps;
  const week = await latestWeek(deps).catch(() => null);
  if (!week) return peekHome(kv);
  if (!(await kv.getJSON(`${V}:${week}`))) {
    const all = await Promise.all(CATALOG.map(async (c) => {
      const entry = await kv.getJSON(`groups:${c.key}:${week}`);
      if (!entry?.complete) return null;
      const raw = await kv.getJSON(`raw:${c.key}:${week}`);
      if (raw?.matrix?.window?.to_week !== week) return null;
      const kind = homeKind(c, raw);
      return kind && { kind, window: raw.matrix.window, previous: raw.rankings?.previous_week ?? null };
    }));
    const ready = all.filter(Boolean);
    const waiting = CATALOG.length - ready.length;
    // 덜 모인 결과는 보여 줄 지난 결과가 없을 때만 잠시 저장한다. 저장해 두면 43개가 다 모인 뒤에도 그동안 지난 주가 보인다
    if (ready.length && (!waiting || !(await lastWhole(kv)))) {
      const out = { week_start: week, previous_week: ready[0].previous, window: ready[0].window, kinds: ready.map((r) => r.kind), waiting, computed_at: now };
      const kept = await stored(kv.putJSON(`${V}:${week}`, out, { ttl: waiting ? TTL.partial : TTL.complete }));
      if (kept && !waiting) await kv.putJSON(`${V}:latest`, { week }, { ttl: TTL.latest });
    }
  }
  return peekHome(kv, week);
}
