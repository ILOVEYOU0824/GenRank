import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getInsights, pickQuestions, summarizeQuestion, summarizeCitations, MAX_Q, INS_CAP } from '../lib/insights.js';
import { buildUrl } from '../lib/genrank.js';
import { weekStartMs } from '../lib/service.js';
import { memoryKV } from '../lib/store.js';
import { makeResponses, fakeFetch, WEEK } from './fixtures.js';

const CAT = 'products-food-chocolate';
const MONDAY = weekStartMs(WEEK) + 26 * 3600_000;
const q = (slug, text, score, status = 'active') => ({ slug, text, status, rank: { score } });
const QUESTIONS = { questions: [
  q('a', '맛있는 젤리 추천해 줘', 90), q('b', '선물용으로 가장 좋은 초콜릿은?', 60), q('c', '가성비 좋은 초콜릿은?', 40),
  q('d', '다크 초콜릿 추천', 70), q('e', '무설탕', 30), q('old', '선물 옛 질문', 99, 'retired'),
] };
const resp = (model_id, ents, status = 'ok') => ({ model_id, status, entities: ents.map(([id, name, rank]) => ({ id, name, rank, role: 'answer' })), citations: [{ url: 'https://x', domain: 'x' }] });
const RESULT = (slug, text) => ({
  question: { slug, text }, week_start: WEEK,
  models: [{ model_id: 'm1', name: 'AI 하나' }, { model_id: 'm2', name: 'AI 둘' }],
  responses: [resp('m1', [['g', 'Godiva', 2], ['f', '페레로 로쉐', 1], ['g', 'Godiva', 5]]), resp('m2', [], 'empty')],
});
const CITATIONS = {
  week_start: WEEK,
  answers: [{ model_id: 'm1', asked: 8, answers: 8, cited_answers: 7 }, { model_id: 'm2', asked: 8, answers: 6, cited_answers: 6 }],
  types: [
    { type: 'portal', by_model: [{ model_id: 'm1', responses: 5, answers: 8 }, { model_id: 'm2', responses: 0, answers: 6 }] },
    { type: 'public', by_model: [{ model_id: 'm1', responses: 0, answers: 8 }, { model_id: 'm2', responses: 0, answers: 6 }] },
    { type: 'shopping', by_model: [{ model_id: 'm1', responses: 2, answers: 8 }, { model_id: 'm2', responses: 6, answers: 6 }] },
  ],
  domains: [{ domain: 'blog.naver.com', type: 'portal', responses: 5, questions: 4, models: 1 }, { domain: 'kurly.com', type: 'shopping', responses: 3, questions: 2, models: 2 }],
};

test('질문 고르기: 측정 중인 것만, 선물 질문 먼저, 그다음 점수 순, 최대 MAX_Q개', () => {
  assert.deepEqual(pickQuestions(QUESTIONS).map((x) => x.slug), ['b', 'a', 'd', 'c'].slice(0, MAX_Q));
  assert.deepEqual(pickQuestions({}), []);
});

test('질문 결과 요약: AI가 꼽은 순서대로, 같은 브랜드는 한 번만, 답 없는 AI도 남김', () => {
  const s = summarizeQuestion(RESULT('b', '선물용'));
  assert.deepEqual(s.answers[0].brands.map((b) => b.name), ['페레로 로쉐', 'Godiva']);
  assert.equal(s.answers[0].name, 'AI 하나');
  assert.deepEqual([s.answered, s.asked, s.answers[1].status, s.answers[1].brands.length], [1, 2, 'empty', 0]);
});

test('출처 요약: 인용이 없는 유형은 빼고, 개수는 API 그대로', () => {
  const c = summarizeCitations(CITATIONS);
  assert.deepEqual(c.types.map((t) => [t.type, t.total]), [['portal', 5], ['shopping', 8]]);
  assert.deepEqual(c.answers[0], { model_id: 'm1', asked: 8, answers: 8, cited: 7 });
  assert.equal(c.answers_total, 14);
  assert.equal(c.domains[0].label, '포털·블로그');
  assert.equal(summarizeCitations({ week_start: null }), null);
});

test('허용 목록: 질문 결과는 slug 형식·개수를 검사하고, 출처는 카테고리 key만', () => {
  assert.match(buildUrl('qresults', { params: { slugs: 'a-1,b-2' } }).href, /questions\/results\?language=ko&slugs=a-1%2Cb-2/);
  assert.throws(() => buildUrl('qresults', { params: { slugs: 'a,b,c,d,e' } }), /허용되지 않은 파라미터/);
  assert.throws(() => buildUrl('qresults', { params: { slugs: '../x' } }), /허용되지 않은 파라미터/);
  assert.throws(() => buildUrl('citations', { key: 'evil' }), /허용되지 않은 카테고리/);
});

function setup(over = {}) {
  let now = MONDAY;
  const kv = memoryKV(() => now);
  const responses = { ...makeResponses(), questions: QUESTIONS, citations: CITATIONS,
    results: { results: ['b', 'a', 'd', 'c'].map((s) => RESULT(s, s)), missing: [] }, ...over.responses };
  const fetch = fakeFetch({ responses, fail: over.fail });
  return { kv, fetch, deps: () => ({ kv, apiKey: 'k', fetch, now }), tick: (ms) => { now += ms; } };
}

test('카테고리 × 주로 저장: 두 번째부터는 GenRank.com을 부르지 않음', async () => {
  const s = setup();
  const r = await getInsights(s.deps(), CAT);
  assert.deepEqual([r.available, r.state, r.questions.length, r.citations.domains.length], [true, 'fresh', 4, 2]);
  const n = s.fetch.calls.filter((c) => c.name !== 'runs').length;
  assert.equal(n, 3); // 질문 목록 + 질문 결과(한 번에) + 출처
  await getInsights(s.deps(), CAT);
  assert.equal(s.fetch.calls.filter((c) => c.name !== 'runs').length, n);
});

test('출처만 실패하면 질문은 보여 주고 partial (짧게 보관)', async () => {
  const s = setup({ fail: { citations: 500 } });
  const r = await getInsights(s.deps(), CAT);
  assert.deepEqual([r.available, r.state, r.citations, r.missing], [true, 'partial', null, ['citations']]);
});

test('하루 상한을 넘기면 부르지 않고, 받은 적 없으면 available:false', async () => {
  const s = setup();
  await s.kv.putJSON(`cap:ins:${new Date(MONDAY + 9 * 3600_000).toISOString().slice(0, 10)}`, { n: INS_CAP.weekday });
  const r = await getInsights(s.deps(), CAT);
  assert.deepEqual([r.available, r.reason], [false, 'DAILY_CAP']);
  assert.equal(s.fetch.calls.filter((c) => c.name !== 'runs').length, 0);
});

test('429면 쉬고, 전에 받은 주가 있으면 그걸 stale로', async () => {
  const s = setup();
  await getInsights(s.deps(), CAT);
  s.tick(7 * 24 * 3600_000); // 다음 주
  const s2Fetch = fakeFetch({ responses: { ...makeResponses({ week: '2026-12-27', weeks: ['2026-12-20', '2026-12-27'] }) }, fail: { questions: 429, citations: 429 }, retryAfter: 30 });
  const r = await getInsights({ kv: s.kv, apiKey: 'k', fetch: s2Fetch, now: MONDAY + 7 * 24 * 3600_000 }, CAT);
  assert.equal(r.available, true);
  assert.equal(r.state, 'stale');
  assert.equal(r.week, WEEK);
});

test('측정 중인 다음 주의 답이 먼저 와도 이번 주 것으로 저장하지 않는다', async () => {
  const late = { results: ['a', 'b', 'c', 'd'].map((x) => ({ ...RESULT(x, x), week_start: '2099-01-04' })), missing: [] };
  const s = setup({ responses: { results: late, citations: { ...CITATIONS, week_start: '2099-01-04' } } });
  assert.equal((await getInsights(s.deps(), CAT)).available, false);
  assert.equal(await s.kv.getJSON(`ins1:${CAT}:${WEEK}`), null);
});

test('없는 선물 종류는 404', async () => {
  const s = setup();
  await assert.rejects(getInsights(s.deps(), 'nope'), (e) => e.status === 404);
});

test('새 주에 지난 주 답이 오면 한 달 두지 않고 다음 날 다시 받는다', async () => {
  const asked = (s) => s.fetch.calls.filter((c) => c.name === 'results').length;
  for (const [week, times] of [['2020-01-05', 2], [WEEK, 1]]) {
    const s = setup({ responses: { results: { results: ['b', 'a', 'd', 'c'].map((x) => ({ ...RESULT(x, x), week_start: week })) } } });
    assert.equal((await getInsights(s.deps(), CAT)).available, true);
    s.tick(21 * 3600_000);
    await getInsights(s.deps(), CAT);
    assert.equal(asked(s), times, week);
    s.tick(21 * 3600_000);
    assert.equal((await getInsights({ ...s.deps(), fetch: async () => { throw new TypeError('down'); } }, CAT)).available, true); // 다시 받지 못해도 가진 것은 보인다
  }
});

test('지난 주 답이 섞인 온전한 결과는, 다시 받다가 일부만 와도 지킨다', async () => {
  const s = setup({ responses: { citations: undefined } });
  const whole = { week: WEEK, questions: [{ slug: 'b', week_start: '2020-01-05' }], citations: { domains: [1] }, missing: [], complete: true, behind: true, fetched_at: MONDAY - 21 * 3600_000 };
  await s.kv.putJSON(`ins1:${CAT}:${WEEK}`, whole);
  const day = new Date(MONDAY + 9 * 3600_000).toISOString().slice(0, 10);
  await s.kv.putJSON(`cap:ins:${day}`, { n: 9999 });
  assert.equal((await getInsights(s.deps(), CAT)).state, 'fresh', '하루 상한에 걸려도 이번 주 결과다');
  await s.kv.putJSON(`cap:ins:${day}`, { n: 0 });
  const r = await getInsights(s.deps(), CAT);
  assert.deepEqual([r.state, r.citations, r.fetched_at], ['fresh', whole.citations, MONDAY]);
  assert.deepEqual((await s.kv.getJSON(`ins1:${CAT}:${WEEK}`)).citations, whole.citations);
  assert.equal(await s.kv.getJSON(`lock:ins:${CAT}`), null);
});
