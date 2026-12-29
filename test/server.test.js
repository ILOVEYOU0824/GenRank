import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildUrl, callGenRank } from '../lib/genrank.js';
import { getGroups, latestWeek, weekStartMs, withoutHidden } from '../lib/service.js';
import { HIDDEN_BRANDS } from '../lib/hidden-brands.js';
import { memoryKV } from '../lib/store.js';
import { makeResponses, fakeFetch, WEEK } from './fixtures.js';
import { onRequestGet as groupsRoute } from '../functions/api/groups/[key].js';
import { onRequest as catchAll } from '../functions/api/[[path]].js';
import { onRequest as middleware } from '../functions/api/_middleware.js';

const PREFIX = ['grk', ''].join('_'); // 키 접두어를 소스에 그대로 쓰지 않으려고 실행 중에 만든 가짜 키
const KEY = PREFIX + 'test_' + '0'.repeat(40);
const CAT = 'products-food-chocolate';
const HOUR = 3600_000, DAY = 24 * HOUR;
const MONDAY = weekStartMs(WEEK) + DAY + 2 * HOUR; // 측정 주 다음 날 (월요일 오전)

function setup(over = {}) {
  let now = over.now ?? MONDAY;
  const state = { responses: makeResponses(), ...over.state };
  const kv = memoryKV(() => now);
  const fetch = fakeFetch(state);
  const deps = () => ({ kv, apiKey: KEY, fetch, now });
  return { state, kv, fetch, deps, tick: (ms) => { now += ms; }, get now() { return now; } };
}

test('허용된 엔드포인트·카테고리·파라미터만 URL로 만든다', () => {
  const u = buildUrl('rankings', { key: CAT, params: { limit: 50 } });
  assert.equal(u.searchParams.get('language'), 'ko');
  assert.throws(() => buildUrl('entities', { key: CAT }), /허용되지 않은/);
  assert.throws(() => buildUrl('rankings', { key: 'services-health-dental' }), /허용되지 않은/);
  assert.throws(() => buildUrl('rankings', { key: '../../x' }), /허용되지 않은/);
  assert.throws(() => buildUrl('rankings', { key: CAT, params: { limit: 500 } }), /허용되지 않은/);
  assert.throws(() => buildUrl('rankings', { key: CAT, params: { region_id: 'x' } }), /허용되지 않은/);
});

test('키는 Authorization 헤더로만 보내고 오류 메시지에 들어가지 않는다', async () => {
  const s = setup({ state: { fail: { rankings: 500 } } });
  await assert.rejects(callGenRank(s.deps(), 'rankings', { key: CAT }), (e) => !JSON.stringify({ m: e.message, ...e }).includes(PREFIX));
  assert.equal(s.fetch.calls[0].auth, `Bearer ${KEY}`);
  assert.ok(!s.fetch.calls[0].url.includes(PREFIX));
});

test('429면 Retry-After 동안 다시 호출하지 않는다', async () => {
  const s = setup({ state: { fail: { rankings: 429 }, retryAfter: 40 } });
  await assert.rejects(callGenRank(s.deps(), 'rankings', { key: CAT }), { code: 'RATE_LIMITED' });
  await assert.rejects(callGenRank(s.deps(), 'rankings', { key: CAT }), { code: 'COOLDOWN' });
  assert.equal(s.fetch.calls.length, 1, '쉬는 동안 호출 없음');
  s.tick(41_000);
  s.state.fail = {};
  await callGenRank(s.deps(), 'rankings', { key: CAT });
  assert.equal(s.fetch.calls.length, 2);
});

test('하루 남은 양이 바닥나면 KST 자정까지 쉰다', async () => {
  const s = setup({ state: { quotaLeft: 3 } });
  await callGenRank(s.deps(), 'rankings', { key: CAT });
  await assert.rejects(callGenRank(s.deps(), 'matrix', { key: CAT }), { code: 'COOLDOWN' });
  assert.equal((await s.kv.getJSON('cooldown')).code, 'QUOTA_RESERVE');
});

test('처음 한 번만 API 5건(runs+4), 그 뒤 방문 100번은 0건', async () => {
  const s = setup();
  const first = await getGroups(s.deps(), CAT);
  assert.equal(first.cache.state, 'fresh');
  assert.equal(first.week_start, WEEK);
  assert.deepEqual(s.fetch.calls.map((c) => c.name).sort(), ['graph', 'history', 'matrix', 'rankings', 'runs']);
  for (let i = 0; i < 100; i++) { s.tick(60_000); await getGroups(s.deps(), CAT); }
  assert.equal(s.fetch.calls.length, 5, '100분 동안 추가 호출 없음 (/runs 재확인은 6시간 간격)');
  assert.ok(await s.kv.getJSON(`raw:${CAT}:${WEEK}`), '원본 응답을 숫자 대조용으로 보관');
});

test('기록이 지난주에서 끝난 종류: 뜨는 중을 세고, 예전에 비교 못 함으로 저장된 결과는 원본으로 다시 센다', async () => {
  const whole = await getGroups(setup().deps(), CAT);
  const s = setup();
  const h = s.state.responses.history;
  h.weeks = h.weeks.slice(0, -1);
  h.points = h.points.filter((p) => p.week_start !== WEEK);
  const g = await getGroups(s.deps(), CAT);
  assert.ok(!g.notes.includes('NO_COMPARABLE_HISTORY'));
  assert.ok(g.rising.length > 0);
  assert.deepEqual(g.rising.map((c) => [c.id, c.gain, c.is_new]), whole.rising.map((c) => [c.id, c.gain, c.is_new]));

  const key = `groups:${CAT}:${WEEK}`;
  const { recount, ...old } = await s.kv.getJSON(key);
  await s.kv.putJSON(key, { ...old, rising: [], notes: ['NO_COMPARABLE_HISTORY', 'EMPTY_RISING'] });
  const calls = s.fetch.calls.length;
  assert.deepEqual((await getGroups(s.deps(), CAT)).rising, g.rising);
  assert.equal((await s.kv.getJSON(key)).recount, recount);
  assert.equal(s.fetch.calls.length, calls, 'GenRank.com을 새로 부르지 않는다');
});

test('다음 주 측정이 끝나기 전에는 /runs도 6시간에 한 번만', async () => {
  const s = setup();
  await latestWeek(s.deps());
  for (let i = 0; i < 5; i++) { s.tick(HOUR); await latestWeek(s.deps()); }
  assert.equal(s.fetch.calls.length, 1);
  s.tick(HOUR);
  await latestWeek(s.deps());
  assert.equal(s.fetch.calls.length, 2);
});

test('주가 바뀌면 새로 받는다 (그 전까지는 지난주 캐시)', async () => {
  const s = setup();
  await getGroups(s.deps(), CAT);
  s.tick(7 * DAY); // 다음 주 월요일, 아직 측정 안 끝남
  const next = '2026-12-27';
  const before = await getGroups(s.deps(), CAT);
  assert.equal(before.week_start, WEEK);
  s.state.responses = makeResponses({ week: next, weeks: ['2026-11-08', '2026-11-15', '2026-11-22', '2026-11-29', '2026-12-06', '2026-12-13', '2026-12-20', next] });
  s.tick(31 * 60_000);
  const n = s.fetch.calls.length;
  const after = await getGroups(s.deps(), CAT);
  assert.equal(after.week_start, next);
  assert.equal(s.fetch.calls.length - n, 5);
});

test('일요일: 새 주가 끝나도 지난 결과가 있는 종류는 새로 받지 않고, 월요일에 받는다', async () => {
  const s = setup();
  await getGroups(s.deps(), CAT);
  s.tick(6 * DAY);
  s.state.responses = makeResponses({ week: '2026-12-27', weeks: ['2026-12-13', '2026-12-20', '2026-12-27'] });
  const n = s.fetch.calls.length;
  const sunday = await getGroups(s.deps(), CAT);
  assert.deepEqual([sunday.week_start, sunday.cache.state], [WEEK, 'stale']);
  assert.deepEqual(s.fetch.calls.slice(n).map((c) => c.name), ['runs']);
  s.tick(DAY);
  assert.equal((await getGroups(s.deps(), CAT)).week_start, '2026-12-27');
});

test('확인할 때가 되어 100명이 같이 와도 /runs는 한 번, 실패하면 30분 쉰다', async () => {
  const s = setup();
  await latestWeek(s.deps());
  s.tick(7 * HOUR);
  await s.kv.putJSON('lock:runs', { until: s.now + 60_000 }, { ttl: 60 }); // 먼저 온 사람이 묻는 중
  const weeks = await Promise.all(Array.from({ length: 100 }, () => latestWeek(s.deps())));
  assert.ok(weeks.every((w) => w === WEEK));
  assert.equal(s.fetch.calls.length, 1);
  s.tick(61_000);
  s.state.fail = { runs: 500 };
  assert.equal(await latestWeek(s.deps()), WEEK);
  s.tick(29 * 60_000);
  assert.equal(await latestWeek(s.deps()), WEEK);
  assert.equal(s.fetch.calls.length, 2, '실패한 뒤 30분은 다시 묻지 않음');
  s.state.fail = {};
  s.tick(2 * 60_000);
  await latestWeek(s.deps());
  assert.equal(s.fetch.calls.length, 3);
});

test('KV에 쓰지 못해도 저장된 결과는 보여 주고, GenRank.com을 요청마다 부르지 않는다', async () => {
  const s = setup();
  await getGroups(s.deps(), CAT);
  s.tick(7 * DAY + HOUR);
  await s.kv.putJSON('runs:state', { week_start: '2026-12-27', checked_at: s.now });
  const deps = { ...s.deps(), kv: { ...s.kv, putJSON: async () => { throw new Error('KV put() limit exceeded for the day.'); } } };
  const n = s.fetch.calls.length;
  for (let i = 0; i < 10; i++) assert.equal((await getGroups(deps, CAT)).week_start, WEEK);
  s.tick(7 * HOUR);
  assert.equal((await getGroups({ ...deps, now: s.now }, CAT)).cache.state, 'stale');
  assert.equal(s.fetch.calls.length, n);
});

test('API 실패: 캐시가 있으면 오래된 캐시를 측정 주와 함께, 없으면 503', async () => {
  const s = setup({ state: { fail: { rankings: 500 } } });
  await assert.rejects(getGroups(s.deps(), CAT), (e) => e.status === 503 && e.retryAfter >= 60);
  const n = s.fetch.calls.length;
  await assert.rejects(getGroups(s.deps(), CAT), { status: 503 });
  assert.equal(s.fetch.calls.length, n, '실패 후 5분은 다시 호출하지 않음');

  const t = setup();
  await getGroups(t.deps(), CAT);
  t.tick(7 * DAY + HOUR);
  t.state.responses.runs = { runs: [{ week_start: '2026-12-27', scope: 'national', language: 'ko', status: 'completed' }] };
  t.state.fail = { rankings: 503 };
  t.state.retryAfter = 120;
  const r = await getGroups(t.deps(), CAT);
  assert.equal(r.cache.state, 'stale');
  assert.equal(r.week_start, WEEK);
  assert.equal(r.safe.length, 3);
});

test('일부 응답만 실패(캐시 없음): 받은 만큼 보여 주고 15분 뒤 다시', async () => {
  const s = setup({ state: { fail: { matrix: 500 } } });
  const r = await getGroups(s.deps(), CAT);
  assert.equal(r.cache.state, 'partial');
  assert.deepEqual(r.cache.missing, ['matrix']);
  assert.equal(r.safe.length, 0);
  assert.ok(r.rising.length > 0);
  s.state.fail = {};
  s.tick(16 * 60_000);
  assert.equal((await getGroups(s.deps(), CAT)).cache.state, 'fresh');
});

test('X-GenRank-Stale 응답은 표시하고 12시간 뒤 다시 받는다', async () => {
  const s = setup({ state: { stale: { rankings: '2026-12-20T10:00:00Z' } } });
  const r = await getGroups(s.deps(), CAT);
  assert.equal(r.cache.genrank_stale, '2026-12-20T10:00:00Z');
  assert.equal(r.cache.reason, 'GENRANK_STALE');
  assert.equal((await s.kv.getJSON(`groups:${CAT}:latest`)).week_start, WEEK); // 이번 주 것이 맞으면 저장해 두고 반나절 뒤에만 다시 받는다
  s.state.stale = {};
  s.tick(61 * 60_000);
  await getGroups(s.deps(), CAT);
  assert.equal(s.fetch.calls.filter((c) => c.name === 'rankings').length, 1);
  s.tick(12 * 60 * 60_000);
  assert.equal((await getGroups(s.deps(), CAT)).cache.state, 'fresh');
});

test('목록에 없는 카테고리는 GenRank.com을 부르지 않고 404', async () => {
  const s = setup();
  await assert.rejects(getGroups(s.deps(), 'services-health-dental'), { status: 404 });
  assert.equal(s.fetch.calls.length, 0);
});

// ── Functions 라우트 ──
function fakeEnv() {
  const m = new Map();
  return {
    GENRANK_API_KEY: KEY,
    CACHE: {
      get: async (k) => (m.has(k) ? JSON.parse(m.get(k)) : null),
      put: async (k, v) => { m.set(k, v); },
      delete: async (k) => { m.delete(k); },
    },
  };
}

test('라우트: 정상 응답에 출처가 있고 키가 없다', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = fakeFetch({ responses: makeResponses() });
  try {
    const res = await groupsRoute({ params: { key: CAT }, env: fakeEnv() });
    const text = await res.text();
    assert.equal(res.status, 200);
    assert.ok(!text.includes(PREFIX));
    const data = JSON.parse(text);
    assert.equal(data.attribution.text, '출처: GenRank.com');
    assert.equal(data.safe.length, 3);
    assert.match(res.headers.get('cache-control'), /max-age=/);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('라우트: 없는 카테고리 404, 없는 경로 404, POST 405', async () => {
  const res = await groupsRoute({ params: { key: 'nope' }, env: fakeEnv() });
  assert.equal(res.status, 404);
  assert.equal((await catchAll()).status, 404);
  const post = await middleware({ request: new Request('https://x/api/groups/a', { method: 'POST' }), next: () => assert.fail() });
  assert.equal(post.status, 405);
  const boom = await middleware({ request: new Request('https://x/api/status'), next: () => { throw new Error(`secret ${KEY}`); } });
  assert.equal(boom.status, 500);
  assert.ok(!(await boom.text()).includes(PREFIX));
});

test('빼기로 한 브랜드는 세 묶음에서 빠지고, 나머지는 순서 그대로', () => {
  const g = { safe: [{ id: 'a' }, { id: 'b' }], rising: [{ id: 'c' }], hidden: [], notes: [] };
  const r = withoutHidden('k', g, { k: new Set(['a', 'c']) });
  assert.deepEqual([r.safe.map((c) => c.id), r.rising, r.notes], [['b'], [], ['BRANDS_HIDDEN']]);
  assert.equal(withoutHidden('other', g, { k: new Set(['a']) }), g);
  assert.equal(Object.values(HIDDEN_BRANDS).reduce((n, s) => n + s.size, 0), 15);
});

test('예전에 계산된 답이 와도 지난 결과를 가리지 않고, 알던 주보다 뒤로 가지 않는다', async () => {
  const s = setup();
  await getGroups(s.deps(), CAT);
  await s.kv.putJSON('runs:state', { week_start: '2026-12-27', checked_at: s.now });
  s.state.stale = { rankings: '2026-12-20T10:00:00Z' };
  const r = await getGroups(s.deps(), CAT);
  assert.deepEqual([r.week_start, r.cache.state, r.cache.reason], [WEEK, 'stale', 'GENRANK_STALE']);
  assert.equal(await s.kv.getJSON(`groups:${CAT}:2026-12-27`), null);
  await s.kv.putJSON('runs:state', { week_start: '2027-01-03', checked_at: 0 }); // /runs는 아직 예전 주만 안다
  s.state.stale = { runs: '2026-12-20T10:00:00Z' };
  assert.equal(await latestWeek(s.deps()), '2027-01-03');
  await s.kv.putJSON('runs:state', { week_start: '2027-01-03', checked_at: 0 });
  await s.kv.delete('lock:runs');
  s.state.stale = {}; // 지금 답이 그 주를 거두면 그대로 따른다
  assert.equal(await latestWeek(s.deps()), WEEK);
});
