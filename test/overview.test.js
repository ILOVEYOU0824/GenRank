import { test } from 'node:test';
import assert from 'node:assert/strict';
import { topLabels } from '../lib/catalog.js';
import { concentration, rankKinds, getOverview, peekOverview } from '../lib/overview.js';
import { getGroups, weekStartMs } from '../lib/service.js';
import { memoryKV } from '../lib/store.js';
import { CATALOG } from '../lib/catalog.js';
import { makeResponses, fakeFetch, WEEK } from './fixtures.js';

const cells = (ons, S = 3) => Array.from({ length: S }, (_, i) => ({ model_id: `m${i}`, trials: 8, mentions: i < ons ? 2 : 0 }));

test('몰림 숫자: AI 모두 / S-1곳 이상 / 브랜드 수', () => {
  const m = { surfaces: [{}, {}, {}], rows: [{ cells: cells(3) }, { cells: cells(3) }, { cells: cells(2) }, { cells: cells(1) }] };
  assert.deepEqual(concentration(m), { surfaces_total: 3, all_on: 2, most_on: 3, rows: 4 });
  assert.deepEqual([[3, 3, 1], [3, 2, 2]].map((x) => topLabels(x.map((n, i) => ({ all_on: n, label: '가나다'[i] })))), ['가, 나', '가']); // 같은 수면 함께 부른다
  assert.equal(concentration({ ...m, rows: [...m.rows, { name: '식품안전나라', cells: m.surfaces.map((x) => ({ model_id: x.id ?? x.model_id ?? x, mentions: 1 })) }] }).rows, 4); // 상품이 아닌 이름은 세지 않는다
  assert.deepEqual(concentration(null), { surfaces_total: 0, all_on: 0, most_on: 0, rows: 0 });
});

test('순서: AI 모두가 꼽은 브랜드 많은 순, 같으면 S-1곳 이상 많은 순, 준비 안 된 종류는 따로', () => {
  const r = rankKinds([
    { label: '가', ready: true, all_on: 1, most_on: 5 }, { label: '나', ready: true, all_on: 3, most_on: 3 },
    { label: '다', ready: true, all_on: 1, most_on: 9 }, { label: '라', ready: false },
  ]);
  assert.deepEqual(r.ready.map((x) => x.label), ['나', '다', '가']);
  assert.deepEqual(r.waiting.map((x) => x.label), ['라']);
});

test('새 주가 덜 모였으면 다 모인 지난 결과를 보여 준다', async () => {
  const now = weekStartMs(WEEK) + 26 * 3600_000, past = '2026-12-13';
  const kv = memoryKV(() => now);
  const fetch = fakeFetch({ responses: makeResponses() });
  const deps = { kv, apiKey: 'k', fetch, now };
  await kv.putJSON('ov5:latest', { week: past });
  await kv.putJSON(`ov5:${past}`, { available: true, week_start: past, kinds: [{ slug: 'x' }], waiting: [] });
  assert.deepEqual(await getOverview(deps).then((o) => [o.week_start, o.state]), [past, 'stale']);
  await getGroups(deps, CATALOG[0].key);
  assert.equal(await kv.getJSON(`ov5:${WEEK}`), null, '덜 모인 결과를 저장해 새 결과를 막지 않는다');
  for (const o of [await getOverview(deps), await getOverview(deps), await peekOverview(kv)]) assert.deepEqual([o.week_start, o.state], [past, 'stale']);
});

test('저장된 결과만 읽고 GenRank.com은 순위 데이터로 부르지 않음, 모자라면 준비 중으로', async () => {
  let now = weekStartMs(WEEK) + 26 * 3600_000;
  const kv = memoryKV(() => now);
  const fetch = fakeFetch({ responses: makeResponses() });
  const deps = { kv, apiKey: 'k', fetch, now };
  await getGroups(deps, CATALOG[0].key);
  const before = fetch.calls.filter((c) => c.name !== 'runs').length;
  const o = await getOverview(deps);
  assert.equal(fetch.calls.filter((c) => c.name !== 'runs').length, before);
  assert.deepEqual([o.available, o.week_start, o.kinds.length, o.waiting.length], [true, WEEK, 1, CATALOG.length - 1]);
  assert.equal(o.kinds[0].slug, CATALOG[0].slug);
  assert.ok(o.kinds[0].rows > 0);
});
