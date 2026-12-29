// 세 묶음(안전빵 / 뜨는 중 / 아는 사람만) 계산. 순수 함수: API 응답 4개를 받아 화면용 결과를 돌려준다.
// 입력: rankings, history, matrix, graph (GenRank.com API v2 응답 body 그대로)
// 모든 숫자는 API 응답의 개수를 그대로 옮기며, 비율로 바꾸지 않는다.

export const RULES = {
  safe: { maxRank: 10, missAllowed: 1, max: 3 }, // AI 서비스 중 최대 1곳까지 빠져도 됨
  rising: { maxRank: 30, minGain: 3, lookback: 4, outside: 50, max: 3 }, // 50위 밖은 모두 "51위"로 묶어 비교
  hidden: { minRank: 11, maxRank: 50, minCoAnswers: 3, maxSurfacesShare: 'S-2', max: 3 }, // AI 서비스 중 2곳 이상이 언급하지 않은 것만
  minBrands: 3,
};

// '내가 고른 브랜드는?'·'지난주보다' 규칙 (lib/picks.js). 화면(설명 페이지)도 쓰므로 여기에 둔다
export const PICK_RULES = {
  alternatives: 3, // 겹침 위험이 높을 때 보여 줄 대안 수
  minCoAnswers: 2, // 고른 브랜드와 같은 답변에 이만큼 이상 함께 나온 브랜드만 대안으로
  topN: 10, // "이번 주 달라진 점"은 10위 안만 본다
};

// 메이저 버전. 문서(2.9.4): 4.x·5.x·6.x는 7.x로 이어짐 → 같은 계열로 본다. 그 뒤 새 메이저(8 이상)는 끊김.
export function seriesOf(version) {
  if (version == null) return null;
  const major = Number(String(version).split('.')[0]);
  if (!Number.isFinite(major)) return null;
  return major >= 4 && major <= 7 ? 'v4-7' : `v${major}`;
}

// 현재 주와 같은 계열로 이어지는 마지막 연속 구간(오래된 것 → 최신). 버전이 없는 주(null)도 끊김으로 본다.
export function comparableWeeks(history) {
  const weeks = history?.weeks ?? [];
  if (!weeks.length) return [];
  const cur = seriesOf(weeks.at(-1).methodology_version);
  const out = [];
  for (let i = weeks.length - 1; i >= 0; i--) {
    if (cur == null || seriesOf(weeks[i].methodology_version) !== cur) break;
    out.unshift(weeks[i].week_start);
  }
  return out;
}

/**
 * 이번 주 순위는 나왔는데 주별 기록(history)이 아직 지난주에서 끝난 종류가 있다. 측정 방법이 이어지면 이번 주 순위를 기록 끝에 붙인다.
 * 기록에 없는 브랜드는 예전 순위를 모르므로 붙이지 않는다('새로 등장'이라고 잘못 말하지 않게).
 */
export function withThisWeek(history, rankings) {
  const last = history?.weeks?.at(-1);
  const { week_start: week, previous_week: prev, methodology_version: version } = rankings ?? {};
  if (!last || !week || last.week_start !== prev || seriesOf(version) == null || seriesOf(version) !== seriesOf(last.methodology_version)) return history;
  const known = new Set((history.points ?? []).map((p) => p.entity_id));
  return {
    ...history,
    weeks: [...history.weeks, { week_start: week, methodology_version: version }],
    points: [...(history.points ?? []), ...(rankings.rankings ?? []).filter((r) => known.has(r.id)).map((r) => ({ week_start: week, entity_id: r.id, rank: r.rank, score: r.score }))],
  };
}

const stripParens = (s) => String(s ?? '').toLowerCase().replace(/\([^)]*\)/g, ' ');
const norm = (s) => stripParens(s).replace(/[^\p{L}\p{N}]+/gu, '');
const tokens = (s) => stripParens(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
// 같은 브랜드 계열로 보이는 이름인지. 화면에 같은 브랜드를 두 번 보여 주지 않으려는 용도이며, 숫자는 바꾸지 않는다.
//  - 한쪽이 다른 쪽으로 시작: "린트" / "린트 엑설런스 다크"
//  - 앞 두 단어가 같음: "조 말론 (Jo Malone) Wood Sage" / "조 말론 우드 세이지"
//  - 3글자 이상 이름이 다른 쪽 안에 들어 있음: "정관장 (KGC인삼공사 브랜드)" / "KGC인삼공사 정관장"
//  - 이름만 봐서는 모르는 제품 라인·한글/영문 이름은 LINES 표로 (앞글자가 맞으면 같은 브랜드)
const LINES = [
  ['cartier', '까르띠에', 'justeunclou', '러브컬렉션'], ['불가리', 'bulgari', 'bvlgari', '비제로원', 'bzero1'],
  ['sanrio', '산리오', '시나모롤', '쿠로미'], ['montes', '몬테스'], ['breville', '브레빌'], ['medicube', '메디큐브'],
];
const lineOf = (x) => LINES.findIndex((l) => l.some((n) => x.startsWith(n)));
export function looksSameBrand(a, b) {
  const x = norm(a), y = norm(b);
  if (x.length < 2 || y.length < 2) return false;
  if (lineOf(x) >= 0 && lineOf(x) === lineOf(y)) return true;
  if (x.startsWith(y) || y.startsWith(x)) return true;
  const ta = tokens(a), tb = tokens(b);
  if (ta.length >= 2 && tb.length >= 2) {
    const ha = ta[0] + ta[1], hb = tb[0] + tb[1];
    if (ha.length >= 3 && ha === hb) return true;
  }
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  return short.length >= 3 && long.includes(short);
}

// 선물로 살 수 있는 브랜드·제품이 아닌 이름(기관·정보 사이트 등). 실제 데이터에서 발견될 때만 추가하고, 설명 화면에 공개한다.
export const NOT_A_GIFT = new Set(['식품안전나라', 'USP Verified Mark']);

export function computeGroups({ rankings, history: record, matrix, graph }) {
  const R = RULES;
  const history = withThisWeek(record, rankings);
  const rows = rankings?.rankings ?? [];
  const weekStart = rankings?.week_start ?? null;
  const result = {
    category: rankings?.category ?? matrix?.category ?? null,
    week_start: weekStart,
    previous_week: rankings?.previous_week ?? null,
    methodology_version: rankings?.methodology_version ?? null,
    window: matrix?.window ?? null,
    surfaces: (matrix?.surfaces ?? []).map((s) => ({ model_id: s.model_id, name: s.name })),
    brands_total: rankings?.total ?? rows.length,
    safe: [], rising: [], hidden: [],
    notes: [],
  };
  if (rows.length < R.minBrands) {
    result.notes.push('TOO_FEW_BRANDS');
    return result;
  }

  // ── 공통 재료 ──
  const S = result.surfaces.length;
  const matrixById = new Map((matrix?.rows ?? []).map((r) => [r.id, r]));
  const coverage = (id) => {
    const row = matrixById.get(id);
    if (!row) return null;
    const on = row.cells.filter((c) => c.mentions > 0).map((c) => c.model_id);
    return { surfaces_on: on.length, surfaces_total: S, on, mentions: row.total.mentions, trials: row.total.trials };
  };
  const weeks = comparableWeeks(history);
  const histRank = new Map(); // `${id}|${week}` → rank
  for (const p of history?.points ?? []) histRank.set(`${p.entity_id}|${p.week_start}`, p.rank);
  const trend = (id) => weeks.map((w) => ({ week_start: w, rank: histRank.get(`${id}|${w}`) ?? null }));
  const domainsOf = new Map();
  for (const l of graph?.sources?.links ?? []) {
    if (!domainsOf.has(l.entity_id)) domainsOf.set(l.entity_id, []);
    domainsOf.get(l.entity_id).push({ domain: l.domain, answers: l.answers });
  }
  const topSources = (id) => (domainsOf.get(id) ?? []).sort((a, b) => b.answers - a.answers).slice(0, 2);
  const noPrev = (rankings?.rankings ?? []).every((r) => r.previous_rank == null); // 측정 방법이 바뀐 주: 모두 비교할 수 없으니 '새로 나왔다'가 아니다
  const card = (r) => ({
    ...(noPrev ? { no_prev: true } : {}), id: r.id, slug: r.slug, name: r.name, rank: r.rank, previous_rank: r.previous_rank,
    change: r.previous_rank == null ? null : r.previous_rank - r.rank, // +면 오름
    coverage: coverage(r.id),
    trend: trend(r.id),
    sources: topSources(r.id),
  });
  const used = new Set();
  const chosen = []; // 이미 고른 카드 (같은 브랜드 중복 방지)
  const pick = (list, max) => {
    const out = [];
    for (const c of list) {
      if (out.length >= max) break;
      if (chosen.some((p) => looksSameBrand(p.name, c.name))) continue;
      out.push(c); chosen.push(c); used.add(c.id);
    }
    return out;
  };
  const giftRows = rows.filter((r) => !NOT_A_GIFT.has(r.name));
  if (giftRows.length !== rows.length) result.notes.push('NOT_A_GIFT_HIDDEN');

  // ── 🛡️ 안전빵: 상위 10위 안 + AI 서비스 S곳 중 S-1곳 이상 답변에 등장 (최근 4주) ──
  if (S > 0) {
    const need = Math.max(1, S - R.safe.missAllowed);
    result.safe = pick(giftRows
      .filter((r) => r.rank <= R.safe.maxRank)
      .map(card)
      .filter((c) => c.coverage && c.coverage.surfaces_on >= need)
      .sort((a, b) => b.coverage.surfaces_on - a.coverage.surfaces_on || b.coverage.mentions - a.coverage.mentions || a.rank - b.rank), R.safe.max);
  } else {
    result.notes.push('NO_SURFACES');
  }

  // ── 📈 뜨는 중: 30위 안 + 4주 전보다 3계단 이상 오름 + 이번 주에 떨어지지 않음 ──
  // 4주 전에 순위가 없으면(카테고리에 처음 등장) "새로 등장"으로 표시. 계열이 끊긴 구간은 비교하지 않는다.
  const canCompare = weeks.length >= 2 && weeks.at(-1) === weekStart;
  if (!canCompare) result.notes.push('NO_COMPARABLE_HISTORY');
  else {
    const lb = Math.min(R.rising.lookback, weeks.length - 1);
    const baseWeek = weeks[weeks.length - 1 - lb];
    result.rising_base_week = baseWeek;
    const baseIdx = weeks.length - 1 - lb;
    result.rising = giftRows
      .filter((r) => r.rank <= R.rising.maxRank && !used.has(r.id))
      .map((r) => {
        // 비교 기준 주에 순위가 없으면 그 전의 가장 가까운 주 순위를 쓴다. 그 전에도 없으면 "새로 등장".
        let base = null, bw = baseWeek;
        for (let i = baseIdx; i >= 0 && base == null; i--) { base = histRank.get(`${r.id}|${weeks[i]}`) ?? null; bw = weeks[i]; }
        const c = card(r);
        const outside = base == null || base > R.rising.outside;
        const effective = outside ? R.rising.outside + 1 : base;
        return { ...c, base_week: base == null ? baseWeek : bw, base_rank: base, base_outside: outside, gain: effective - r.rank, is_new: base == null };
      })
      .filter((c) => histRank.has(`${c.id}|${weekStart}`)) // 기록(history)에 있는 브랜드만: 그래프를 그릴 수 있어야 함
      .filter((c) => (c.change == null || c.change >= 0) && c.gain >= R.rising.minGain)
      .sort((a, b) => b.gain - a.gain || a.rank - b.rank);
    result.rising = pick(result.rising, R.rising.max);
  }

  // ── 💎 아는 사람만: 11~50위 + 안전빵 브랜드와 같은 답변에 3번 이상 함께 등장 + 같은 브랜드 계열 제외 ──
  const anchors = result.safe.length ? result.safe : rows.slice(0, 3).map(card);
  const anchorIds = new Set(anchors.map((a) => a.id));
  const co = new Map(); // id → { answers, with: [{id,name,answers}] }
  for (const e of graph?.edges ?? []) {
    for (const [x, y] of [[e.a, e.b], [e.b, e.a]]) {
      if (!anchorIds.has(x) || anchorIds.has(y)) continue;
      const v = co.get(y) ?? { answers: 0, with: [] };
      v.answers += e.answers;
      v.with.push({ id: x, name: anchors.find((a) => a.id === x).name, answers: e.answers });
      co.set(y, v);
    }
  }
  const rowById = new Map(giftRows.map((r) => [r.id, r]));
  const maxOn = Math.max(0, S - 2);
  result.hidden = pick([...co.entries()]
    .map(([id, v]) => ({ r: rowById.get(id), v }))
    .filter(({ r, v }) => r && r.rank >= R.hidden.minRank && r.rank <= R.hidden.maxRank && !used.has(r.id) && v.answers >= R.hidden.minCoAnswers)
    .map(({ r, v }) => ({ ...card(r), co_answers: v.answers, co_with: v.with.sort((a, b) => b.answers - a.answers) }))
    .filter((c) => c.coverage && c.coverage.surfaces_on <= maxOn) // matrix에 없는(51위 아래) 브랜드는 서비스 수를 모르니 뺀다
    .sort((a, b) => b.co_answers - a.co_answers || a.rank - b.rank), R.hidden.max);

  for (const k of ['safe', 'rising', 'hidden']) if (!result[k].length) result.notes.push(`EMPTY_${k.toUpperCase()}`);
  return result;
}

// 겹침 위험도: AI 서비스 중 몇 곳의 답변에 나왔는지로만 정한다 (계산식은 설명 화면에 공개)
export function overlapLevel(cov) {
  if (!cov || !cov.surfaces_total) return null;
  const missing = cov.surfaces_total - cov.surfaces_on;
  if (missing === 0) return 'very_high'; // 전부
  if (missing === 1) return 'high';
  if (cov.surfaces_on * 2 >= cov.surfaces_total) return 'medium'; // 절반 이상
  return 'low';
}
