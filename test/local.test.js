import { test } from 'node:test';
import assert from 'node:assert/strict';
import { regionList, summarizeLocal, getRegions, getLocal, LOCAL_LEAF, LOCAL_CAP, localGenrankUrl } from '../lib/local.js';
import { buildUrl } from '../lib/genrank.js';
import { weekStartMs } from '../lib/service.js';
import { memoryKV } from '../lib/store.js';
import { makeResponses, fakeFetch, WEEK } from './fixtures.js';

const MONDAY = weekStartMs(WEEK) + 26 * 3600_000;
const leaf = (published = true, key = LOCAL_LEAF) => ({ key, published, weeks_measured: 4 });
const REGIONS = { regions: [
  { id: 's', slug: 'seoul', level: 'sido', parent_id: null, name_ko: '서울특별시', leaves: [] },
  { id: 'g', slug: 'seoul-gangnam', level: 'sigungu', parent_id: 's', name_ko: '강남구', leaves: [leaf()] },
  { id: 'm', slug: 'seoul-mapo', level: 'sigungu', parent_id: 's', name_ko: '마포구', leaves: [leaf()] },
  { id: 'h', slug: 'seoul-hidden', level: 'sigungu', parent_id: 's', name_ko: '비공개구', leaves: [leaf(false)] },
  { id: 'c', slug: 'seoul-cafe', level: 'sigungu', parent_id: 's', name_ko: '카페만구', leaves: [leaf(true, 'places-cafes')] },
  { id: 'b', slug: 'busan', level: 'sido', parent_id: null, name_ko: '부산광역시', leaves: [leaf()] },
  { id: 'bh', slug: 'busan-haeundae', level: 'sigungu', parent_id: 'b', name_ko: '해운대구', leaves: [leaf()] },
] };
const ent = (id, name, rank) => ({ id, name, rank, role: 'answer' });
const cell = (entity_id, model_id, mentions, trials = 4) => ({ entity_id, model_id, mentions, trials, mean_rank: null, cited: null });
const RESULT = {
  question: { slug: `${LOCAL_LEAF}--seoul-gangnam`, text: '강남 꽃집 추천해 줘' },
  week_start: WEEK, methodology_version: '7.2',
  models: [{ model_id: 'm1', name: 'AI 하나' }, { model_id: 'm2', name: 'AI 둘' }, { model_id: 'm3', name: 'AI 셋' }],
  responses: [
    { model_id: 'm1', status: 'ok', entities: [ent('a', '가꽃', 1), ent('b', '나꽃', 2)] },
    { model_id: 'm2', status: 'ok', entities: [ent('a', '가꽃', 3)] },
    { model_id: 'm3', status: 'empty', entities: [] },
  ],
  entities: [{ id: 'a', name: '가꽃' }, { id: 'b', name: '나꽃' }, { id: 'c', name: '다꽃' }, { id: 'z', name: '안나온꽃' }],
  cells_4w: { from_week: '2026-11-29', to_week: WEEK, cells: [
    cell('a', 'm1', 3), cell('a', 'm2', 1), cell('a', 'm3', 2),
    cell('b', 'm1', 1), cell('b', 'm2', 0), cell('b', 'm3', 0),
    cell('c', 'm1', 0), cell('c', 'm2', 2), cell('c', 'm3', 1),
    cell('z', 'm1', 0), cell('z', 'm2', 0), cell('z', 'm3', 0),
  ] },
};

test('지역 목록: 꽃집을 공개한 지역만, 시·도별로 묶고 이름은 짧게', () => {
  const g = regionList(REGIONS);
  assert.deepEqual(g.map((x) => x.sido), ['서울', '부산']);
  assert.deepEqual(g[0].items.map((i) => i.label), ['서울 강남구', '서울 마포구']);
  assert.deepEqual(g[1].items.map((i) => i.label), ['부산', '부산 해운대구']); // 시·도 전체가 먼저
  assert.deepEqual(regionList({}), []);
});

test('지역 꽃집 요약: 4주 동안 나온 AI 수 → 언급 수 순, 개수는 API 그대로', () => {
  const s = summarizeLocal(RESULT);
  assert.equal(s.question.text, '강남 꽃집 추천해 줘');
  assert.deepEqual(s.shops.map((x) => [x.name, x.surfaces_on, x.surfaces_total, x.mentions, x.trials, x.this_week]), [
    ['가꽃', 3, 3, 6, 12, 2], ['다꽃', 2, 3, 3, 12, 0], ['나꽃', 1, 3, 1, 12, 1],
  ]);
  assert.equal(s.shops_total, 3); // 한 번도 안 나온 곳은 빼고 셈
  // 4주 사이에 빠진 AI는 세지 않는다 (3곳 중 4곳이 되지 않게)
  const gone = { ...RESULT, cells_4w: { ...RESULT.cells_4w, cells: [...RESULT.cells_4w.cells, cell('a', 'm9', 4)] } };
  assert.deepEqual(summarizeLocal(gone).shops[0], s.shops[0]);
  const cut = summarizeLocal(RESULT, 1);
  assert.deepEqual([cut.shops.length, cut.shops_total, cut.crowded], [1, 3, 2]); // 목록을 잘라도 센 수는 그대로
  assert.deepEqual(s.window, { from_week: '2026-11-29', to_week: WEEK });
  assert.deepEqual([s.answered, s.answers.length], [2, 3]);
});

test('허용 목록: /regions는 파라미터 없이만', () => {
  assert.match(buildUrl('regions').href, /\/regions\?language=ko$/);
  assert.throws(() => buildUrl('regions', { params: { x: 1 } }), /허용되지 않은 파라미터/);
});

function setup(over = {}) {
  let now = MONDAY;
  const kv = memoryKV(() => now);
  const fetch = fakeFetch({ responses: { ...makeResponses(), regions: REGIONS, results: { results: [RESULT], missing: [] }, ...over.responses }, fail: over.fail });
  return { kv, fetch, deps: () => ({ kv, apiKey: 'k', fetch, now }), count: (n) => fetch.calls.filter((c) => c.name === n).length };
}

test('지역 결과는 지역 × 주로 저장: 두 번째부터는 GenRank.com을 부르지 않음', async () => {
  const s = setup();
  const r = await getLocal(s.deps(), 'seoul-gangnam');
  assert.deepEqual([r.state, r.region.label, r.shops[0].name, r.attribution.url], ['fresh', '서울 강남구', '가꽃', localGenrankUrl('seoul-gangnam')]);
  assert.match(s.fetch.calls.find((c) => c.name === 'results').url, /slugs=services-events-florists--seoul-gangnam/);
  await getLocal(s.deps(), 'seoul-gangnam');
  await getRegions(s.deps());
  assert.deepEqual([s.count('regions'), s.count('results')], [1, 1]);
});

test('측정 중인 다음 주의 덜 모인 답은 쓰지 않는다', async () => {
  const s = setup({ responses: { results: { results: [{ ...RESULT, week_start: '2099-01-04' }], missing: [] } } });
  await assert.rejects(getLocal(s.deps(), 'seoul-gangnam'), { code: 'MEASURING' });
  assert.equal(await s.kv.getJSON(`loc1:seoul-gangnam:${WEEK}`), null);
});

test('목록에 없는 지역·비공개 지역·이상한 주소는 404, GenRank.com 질문은 부르지 않음', async () => {
  const s = setup();
  for (const slug of ['seoul-hidden', 'seoul-cafe', 'nowhere', '../x', 'a--b']) {
    await assert.rejects(getLocal(s.deps(), slug), (e) => e.status === 404, slug);
  }
  assert.equal(s.count('results'), 0);
});

test('하루 상한을 넘기면 부르지 않고, 받은 적 없으면 503', async () => {
  const s = setup();
  await getRegions(s.deps());
  await s.kv.putJSON(`cap:loc:${new Date(MONDAY + 9 * 3600_000).toISOString().slice(0, 10)}`, { n: LOCAL_CAP.weekday });
  await assert.rejects(getLocal(s.deps(), 'seoul-mapo'), (e) => e.status === 503 && e.code === 'DAILY_CAP');
  assert.equal(s.count('results'), 0);
});

test('질문 결과를 못 받으면 쉬고, 다음 요청도 바로 다시 부르지 않음', async () => {
  const s = setup({ fail: { results: 500 } });
  await assert.rejects(getLocal(s.deps(), 'seoul-gangnam'), (e) => e.status === 503);
  await assert.rejects(getLocal(s.deps(), 'seoul-gangnam'), (e) => e.status === 503);
  assert.equal(s.count('results'), 1);
});

test('다른 사람이 지역 목록을 받는 중이면 오류가 아니라 잠시 뒤 다시 묻게 한다', async () => {
  const kv = memoryKV(() => MONDAY), fetch = fakeFetch({ responses: { ...makeResponses(), regions: REGIONS } });
  await kv.putJSON('lock:reg', { until: MONDAY + 20_000 });
  await assert.rejects(getLocal({ kv, apiKey: 'k', fetch, now: MONDAY }, 'seoul-gangnam'), { code: 'WARMING', status: 202 });
});
