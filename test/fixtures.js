// 테스트용 가짜 GenRank.com 응답 (실제 데이터가 아님). 결과를 미리 알 수 있게 만든 40개 브랜드.
//  - 1~3위: AI 6곳 모두 → 안전빵 / 4위: 5곳 / 12위: 6곳(인기라 '아는 사람만'에서 빠져야 함)
//  - 15위: 4주 전 30위 → 뜨는 중(+15) / 20위: 21→30→20 (떨어졌다 돌아옴, 뜨는 중 아님)
//  - 25위: 지난주 처음 등장(40위) → 뜨는 중, 새로 등장(51-25=+26)
//  - 14위: 1위와 5번 함께 / 16위: 2·3위와 2번씩(합 4) / 17위: 1위와 2번(3 미만이라 빠짐)
export const WEEK = '2026-12-20';
export const WEEKS = ['2026-11-01', '2026-11-08', '2026-11-15', '2026-11-22', '2026-11-29', '2026-12-06', '2026-12-13', '2026-12-20'];
const A = ['가', '나', '다', '라', '마', '바', '사', '아'], B = ['리', '소', '토', '후', '미'];
export const NAMES = A.flatMap((a) => B.map((b) => a + b)); // 40개, 서로 접두어 관계 없음
export const SURFACES = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6'].map((id, i) => ({ model_id: id, name: `AI ${i + 1}`, role: 'scored', weight: 0.1 }));
const id = (rank) => `id-${rank}`;
const category = { key: 'products-food-chocolate', name_ko: '초콜릿 및 캔디', level: 3, geo_mode: 'country' };

function rankAt(rank, week) {
  if (rank === 15) return { '2026-11-22': 30, '2026-12-13': 18 }[week] ?? (week < '2026-11-22' ? 30 : week === WEEK ? 15 : 22);
  if (rank === 20) return { '2026-11-22': 21, '2026-12-13': 30 }[week] ?? 20;
  if (rank === 25) return week === '2026-12-13' ? 40 : week === WEEK ? 25 : null;
  return rank;
}

export function makeResponses({ week = WEEK, weeks = WEEKS, versions = null, brands = 40 } = {}) {
  const ranks = Array.from({ length: brands }, (_, i) => i + 1);
  const rankings = {
    meta: { methodology_version: '7.2', week_start: week },
    category, week_start: week, previous_week: weeks.at(-2) ?? null, methodology_version: '7.2', total: brands, offset: 0,
    rankings: ranks.map((r) => ({
      id: id(r), slug: `s-${r}`, name: NAMES[r - 1], rank: r, score: 100 - r,
      previous_rank: r === 25 ? null : rankAt(r, weeks.at(-2)) ?? r,
    })),
  };
  const history = {
    category,
    weeks: weeks.map((w, i) => ({ week_start: w, methodology_version: versions ? versions[i] : '7.1' })),
    entities: ranks.map((r) => ({ id: id(r), slug: `s-${r}`, name: NAMES[r - 1], current_rank: r })),
    points: ranks.flatMap((r) => weeks.map((w) => ({ week_start: w, entity_id: id(r), rank: rankAt(r, w), score: 1 })).filter((p) => p.rank != null)),
  };
  const on = (r) => (r <= 3 || r === 12 ? 6 : r === 4 ? 5 : r <= 10 ? 3 : 2);
  const matrix = {
    category, window: { from_week: weeks.at(-4) ?? week, to_week: week }, surfaces: SURFACES,
    rows: ranks.map((r) => {
      const cells = SURFACES.map((s, i) => ({ model_id: s.model_id, trials: 32, mentions: i < on(r) ? Math.max(1, 12 - Math.floor(r / 4)) : 0 }));
      return { id: id(r), slug: `s-${r}`, name: NAMES[r - 1], rank: r, pinned: false, cells, total: { trials: 192, mentions: cells.reduce((a, c) => a + c.mentions, 0) } };
    }),
  };
  const edge = (a, b, answers) => ({ a: id(a), b: id(b), answers, questions: 1, surfaces: 3 });
  const graph = {
    category, window: { from_week: weeks.at(-4) ?? week, to_week: week, weeks: 4 },
    nodes: ranks.map((r) => ({ id: id(r), slug: `s-${r}`, name: NAMES[r - 1], rank: r, answers: 50 - r })),
    edges: [edge(1, 12, 10), edge(1, 14, 5), edge(2, 16, 2), edge(16, 3, 2), edge(1, 17, 2), edge(1, 15, 9), edge(1, 2, 20)],
    sources: { domains: [], entities: [], links: [{ domain: 'blog.example', entity_id: id(14), answers: 4 }, { domain: 'shop.example', entity_id: id(14), answers: 7 }] },
  };
  const runs = { runs: [{ id: 'r1', week_start: week, scope: 'national', language: 'ko', status: 'completed' }, { id: 'r0', week_start: weeks.at(-2), scope: 'national', language: 'ko', status: 'completed' }] };
  return { rankings, history, matrix, graph, runs };
}

// 가짜 fetch: 경로로 응답을 고르고 호출을 기록한다. fail[name] = status 로 실패를 흉내 냄
export function fakeFetch(state) {
  const calls = [];
  const f = async (url, init) => {
    const u = new URL(url);
    const name = u.pathname.endsWith('/runs') ? 'runs' : u.pathname.split('/').at(-1);
    calls.push({ name, url: u.toString(), auth: init?.headers?.Authorization });
    const headers = new Headers({ 'x-quota-remaining': String(state.quotaLeft ?? 900) });
    if (state.stale?.[name]) headers.set('x-genrank-stale', state.stale[name]);
    const failStatus = state.fail?.[name];
    if (failStatus) {
      if (failStatus === 'network') throw new TypeError('fetch failed');
      if (state.retryAfter) headers.set('retry-after', String(state.retryAfter));
      return new Response(JSON.stringify({ error: 'x', code: failStatus === 429 ? 'RATE_LIMITED' : 'UNAVAILABLE' }), { status: failStatus, headers });
    }
    const body = state.responses[name === 'categories' ? 'rankings' : name];
    return new Response(JSON.stringify(body), { status: 200, headers });
  };
  f.calls = calls;
  return f;
}
