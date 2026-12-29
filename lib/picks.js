// "내가 고른 브랜드 확인하기"와 "이번 주 달라진 점".
// GenRank.com을 새로 부르지 않는다: 결과 화면이 저장해 둔 raw:{key}:{week}(순위·기록·matrix·graph 원본)만 읽는다.
// 모든 숫자는 API 응답의 개수·순위를 그대로 옮긴다. 겹침 위험도 계산식은 세 묶음과 같다(overlapLevel).
import { comparableWeeks, looksSameBrand, NOT_A_GIFT, overlapLevel, PICK_RULES, seriesOf, withThisWeek } from './groups.js';
export { PICK_RULES };
import { HIDDEN_BRANDS } from './hidden-brands.js';
import { latestWeek, ServiceError } from './service.js';
import { catalogEntry, isCatalogKey, genrankCategoryUrl } from './catalog.js';

const RISKY = new Set(['very_high', 'high']);
const CALM = new Set(['medium', 'low']);

export function coverageMap(matrix) {
  const S = (matrix?.surfaces ?? []).length;
  const map = new Map();
  for (const r of matrix?.rows ?? []) {
    const on = r.cells.filter((c) => c.mentions > 0).map((c) => c.model_id);
    map.set(r.id, { surfaces_on: on.length, surfaces_total: S, on, mentions: r.total.mentions, trials: r.total.trials });
  }
  return map;
}

/** 순위 안 브랜드마다 겹침 위험도와, 위험이 높으면 함께 언급된 덜 흔한 대안 */
export function computeBrands({ rankings, matrix, graph }, hide = new Set(), R = PICK_RULES) {
  const rows = (rankings?.rankings ?? []).filter((r) => !NOT_A_GIFT.has(r.name) && !hide.has(r.id));
  const cov = coverageMap(matrix), noPrev = (rankings?.rankings ?? []).every((r) => r.previous_rank == null);
  const base = rows.map((r) => {
    const coverage = cov.get(r.id) ?? null;
    return {
      ...(noPrev ? { no_prev: true } : {}), id: r.id, slug: r.slug, name: r.name, rank: r.rank, previous_rank: r.previous_rank ?? null,
      change: r.previous_rank == null ? null : r.previous_rank - r.rank,
      coverage, level: overlapLevel(coverage),
    };
  });
  const byId = new Map(base.map((b) => [b.id, b]));
  const co = new Map(); // id → Map(otherId → answers)
  for (const e of graph?.edges ?? []) {
    for (const [x, y] of [[e.a, e.b], [e.b, e.a]]) {
      if (!byId.has(x) || !byId.has(y)) continue;
      if (!co.has(x)) co.set(x, new Map());
      co.get(x).set(y, (co.get(x).get(y) ?? 0) + e.answers);
    }
  }
  // 흔한 브랜드의 다른 이름·제품(예: "카쿠노" / "파이롯트 카쿠노 F촉")은 대안으로 내지 않는다
  const risky = base.filter((b) => RISKY.has(b.level));
  const looksRisky = (o) => risky.some((r) => looksSameBrand(r.name, o.name));
  return base.map((b) => {
    if (!RISKY.has(b.level)) return { ...b, alternatives: [] };
    const alternatives = [...(co.get(b.id) ?? new Map()).entries()]
      .map(([id, answers]) => ({ o: byId.get(id), answers }))
      .filter(({ o, answers }) => CALM.has(o.level) && answers >= R.minCoAnswers && !looksRisky(o))
      .sort((p, q) => q.answers - p.answers || p.o.rank - q.o.rank)
      .reduce((out, { o, answers }) => {
        if (out.length < R.alternatives && !out.some((a) => looksSameBrand(a.name, o.name))) {
          out.push({ id: o.id, slug: o.slug, name: o.name, rank: o.rank, surfaces_on: o.coverage.surfaces_on, co_answers: answers });
        }
        return out;
      }, []);
    return { ...b, alternatives };
  });
}

/** 지난주와 비교한 10위 안 변화. 측정 방법 메이저 버전이 바뀐 주끼리는 비교하지 않는다. 비교하지 못하면 이유를 why에: METHOD(측정 방법이 바뀜) | NO_RECORD(지난주 기록이 없음) */
export function weeklyChange({ rankings, history: record }, hide = new Set(), R = PICK_RULES) {
  const week = rankings?.week_start ?? null;
  const prev = rankings?.previous_week ?? null;
  const out = { week_start: week, previous_week: prev, comparable: false, why: null, top_n: R.topN, top: null, entered: [], left: [] };
  if (!week || !prev) return out;
  const history = withThisWeek(record, rankings);
  const weeks = comparableWeeks(history);
  if (!weeks.includes(week) || !weeks.includes(prev)) {
    const version = (w) => history?.weeks?.find((x) => x.week_start === w)?.methodology_version;
    const now = seriesOf(rankings.methodology_version ?? version(week)), before = seriesOf(version(prev));
    out.why = now && before && now !== before ? 'METHOD' : 'NO_RECORD';
    return out;
  }
  const names = new Map((history?.entities ?? []).map((e) => [e.id, e.name]));
  for (const r of rankings?.rankings ?? []) names.set(r.id, r.name);
  const skip = (id) => hide.has(id) || NOT_A_GIFT.has(names.get(id)) || !names.has(id);
  const rankAt = (w) => {
    const m = new Map();
    for (const p of history?.points ?? []) if (p.week_start === w) m.set(p.entity_id, p.rank);
    return m;
  };
  const prevRank = rankAt(prev);
  const curRank = new Map((rankings?.rankings ?? []).map((r) => [r.id, r.rank]));
  if (!prevRank.size || !curRank.size) { out.why = 'NO_RECORD'; return out; }
  out.comparable = true;
  const top = (m) => [...m.entries()].filter(([, r]) => r <= R.topN).sort((a, b) => a[1] - b[1]);
  const prevTop = top(prevRank), curTop = top(curRank);
  const prevIds = new Set(prevTop.map(([id]) => id)), curIds = new Set(curTop.map(([id]) => id));
  out.entered = curTop.filter(([id]) => !prevIds.has(id) && !skip(id))
    .map(([id, rank]) => ({ id, name: names.get(id), rank, previous_rank: prevRank.get(id) ?? null }));
  out.left = prevTop.filter(([id]) => !curIds.has(id) && !skip(id))
    .map(([id, rank]) => ({ id, name: names.get(id), previous_rank: rank, rank: curRank.get(id) ?? null }));
  const p1 = prevTop[0]?.[0], c1 = curTop[0]?.[0];
  if (p1 && c1 && p1 !== c1 && !skip(p1) && !skip(c1)) out.top = { from: names.get(p1), to: names.get(c1) };
  return out;
}

/**
 * AI마다 1순위: 최근 4주(matrix 창) 그 AI의 답에 가장 많이 나온 브랜드. 같은 수면 함께(최대 3개).
 * 숫자는 matrix의 cells.mentions·trials 그대로. '가장 많이 나온'이 사실이어야 하므로 카드에서 뺀 브랜드도 여기서는 센다. 기관 이름만 건너뛴다
 */
export function topByAI(matrix, rankings, hide = new Set()) {
  const names = new Map((rankings?.rankings ?? []).map((r) => [r.id, r]));
  const rows = (matrix?.rows ?? []).filter((r) => !hide.has(r.id) && !NOT_A_GIFT.has(r.name ?? names.get(r.id)?.name));
  return (matrix?.surfaces ?? []).map((s) => {
    let best = 0, trials = 0, brands = [];
    for (const r of rows) {
      const c = r.cells.find((x) => x.model_id === s.model_id);
      if (!c) continue;
      trials = Math.max(trials, c.trials ?? 0);
      if (c.mentions > best) { best = c.mentions; brands = [r]; }
      else if (c.mentions === best && best > 0) brands.push(r);
    }
    return {
      model_id: s.model_id, name: s.name, trials, mentions: best,
      brands: brands.slice(0, 3).map((r) => {
        const k = names.get(r.id);
        return { id: r.id, slug: r.slug ?? k?.slug, name: r.name ?? k?.name, rank: k?.rank ?? r.rank ?? null };
      }),
    };
  });
}

/** GET /api/picks/{key}: 이번 주 원본이 저장돼 있을 때만 답한다 (없으면 available:false, GenRank.com 호출 없음) */
export async function getPicks(deps, key, hideTable = HIDDEN_BRANDS) {
  if (!isCatalogKey(key)) throw new ServiceError('UNKNOWN_CATEGORY', 404, '없는 선물 종류예요');
  const { kv } = deps;
  const week = await latestWeek(deps);
  let raw = week ? await kv.getJSON(`raw:${key}:${week}`) : null;
  if (!raw) {
    const ptr = await kv.getJSON(`groups:${key}:latest`);
    raw = ptr ? await kv.getJSON(`raw:${key}:${ptr.week_start}`) : null;
  }
  if (!raw?.rankings) return { available: false, reason: 'NO_DATA' };
  const hide = hideTable[key] ?? new Set();
  const cat = catalogEntry(key);
  return {
    available: true,
    category: { key, slug: cat.slug, label: cat.label },
    week_start: raw.rankings.week_start ?? null,
    window: raw.matrix?.window ?? null,
    surfaces: (raw.matrix?.surfaces ?? []).map((s) => ({ model_id: s.model_id, name: s.name })),
    brands: computeBrands(raw, hide),
    // 1위·10위 안 변화는 GenRank.com 순위 그대로여야 하므로 카드에서 뺀 브랜드도 넣는다
    weekly: weeklyChange(raw),
    by_ai: topByAI(raw.matrix, raw.rankings),
    rules: PICK_RULES,
    attribution: { text: '출처: GenRank.com', url: genrankCategoryUrl(key) },
  };
}
