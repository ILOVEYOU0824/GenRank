// 하루 쓰기 한도를 넘겨 KV가 저장을 거부하는 날에도 화면은 지난 결과를 보여 주고, GenRank.com은 더 부르지 않는다
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getGroups, weekStartMs } from '../lib/service.js';
import { getInsights } from '../lib/insights.js';
import { getRegions } from '../lib/local.js';
import { getHome } from '../lib/home.js';
import { getOverview } from '../lib/overview.js';
import { getRing, fillPast } from '../lib/ring-data.js';
import { kvStore, memoryKV } from '../lib/store.js';
import { makeResponses, fakeFetch, WEEK } from './fixtures.js';

const CAT = 'products-food-chocolate';
const MONDAY = weekStartMs(WEEK) + 26 * 3600_000;

function setup() {
  const s = { now: MONDAY, full: false, state: { responses: makeResponses() } };
  const mem = memoryKV(() => s.now);
  s.kv = kvStore({
    get: (k) => mem.getJSON(k),
    put: async (k, v, o) => { if (s.full) throw new Error('KV put() limit exceeded for the day.'); await mem.putJSON(k, JSON.parse(v), { ttl: o?.expirationTtl }); },
    delete: async (k) => { if (s.full) throw new Error('limit'); await mem.delete(k); },
  });
  s.fetch = fakeFetch(s.state);
  s.deps = () => ({ kv: s.kv, apiKey: 'test', fetch: s.fetch, now: s.now });
  return s;
}

test('저장이 거부돼도 오류를 내지 않고, 잠금을 못 남기면 GenRank.com을 부르지 않는다', async () => {
  const s = setup();
  await getGroups(s.deps(), CAT);
  const before = s.fetch.calls.length;
  s.full = true;
  assert.equal((await getGroups(s.deps(), CAT)).week_start, WEEK);
  assert.deepEqual(await getInsights(s.deps(), CAT), { available: false, reason: 'STORE' });
  assert.equal((await getRegions(s.deps())).available, false);
  for (const f of [getHome, getOverview, getRing, fillPast]) await f(s.deps());
  assert.equal(s.fetch.calls.length, before);
});

test('이번 주 결과를 다시 받다 실패하면 새 주가 아직이라고 하지 않는다', async () => {
  const s = setup();
  s.state.stale = { rankings: '1' };
  await getGroups(s.deps(), CAT);
  s.now += 13 * 3600_000;
  s.state.fail = { rankings: 503 };
  const r = await getGroups(s.deps(), CAT);
  assert.deepEqual([r.week_start, r.cache.state], [WEEK, 'partial']);
  assert.equal((await getGroups(s.deps(), CAT)).cache.state, 'partial'); // 쉬는 동안에도
});
