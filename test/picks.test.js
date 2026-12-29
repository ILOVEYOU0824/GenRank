import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeBrands, weeklyChange, getPicks, topByAI } from '../lib/picks.js';
import { getGroups, weekStartMs } from '../lib/service.js';
import { memoryKV } from '../lib/store.js';
import { CATALOG } from '../lib/catalog.js';
import { makeResponses, fakeFetch, WEEK } from './fixtures.js';

const S = 4;
const cells = (ons) => Array.from({ length: S }, (_, i) => ({ model_id: `m${i}`, trials: 8, mentions: i < ons ? 2 : 0 }));
const row = (id, ons) => ({ id, cells: cells(ons), total: { trials: 32, mentions: ons * 2 } });
const rk = (id, name, rank, previous_rank = rank) => ({ id, slug: id, name, rank, previous_rank });

const rankings = {
  week_start: '2026-12-20', previous_week: '2026-12-13',
  rankings: [rk('a', '가나', 1, 2), rk('b', '다라', 2, 1), rk('c', '마바', 3, null), rk('d', '사아', 4), rk('e', '자차', 5), rk('f', '가나 미니', 6), rk('g', '식품안전나라', 7)],
};
const matrix = { surfaces: cells(0).map((c) => ({ model_id: c.model_id, name: c.model_id })), rows: [row('a', 4), row('b', 3), row('c', 2), row('d', 1), row('e', 2), row('f', 1), row('g', 1)] };
const graph = { edges: [
  { a: 'a', b: 'd', answers: 5 }, { a: 'e', b: 'a', answers: 3 }, { a: 'a', b: 'b', answers: 9 }, // b는 위험도가 높아 대안 아님
  { a: 'a', b: 'f', answers: 7 }, // 같은 브랜드 계열
  { a: 'b', b: 'f', answers: 6 }, // 흔한 브랜드(가나)의 다른 제품은 다른 브랜드의 대안으로도 안 냄
  { a: 'a', b: 'c', answers: 1 }, // 함께 나온 횟수 모자람
] };

test('브랜드마다 겹침 위험도: 세 묶음과 같은 계산식, 기관 이름·뺀 브랜드 제외', () => {
  const b = computeBrands({ rankings, matrix, graph }, new Set(['e']));
  assert.deepEqual(b.map((x) => [x.id, x.level]), [['a', 'very_high'], ['b', 'high'], ['c', 'medium'], ['d', 'low'], ['f', 'low']]);
  assert.deepEqual(b.find((x) => x.id === 'c').change, null);
  assert.deepEqual(b.find((x) => x.id === 'a').change, 1);
});

test('위험이 높으면 함께 언급된 덜 흔한 브랜드를 대안으로 (같은 계열·흔한 브랜드·횟수 모자람 제외)', () => {
  const b = computeBrands({ rankings, matrix, graph });
  const a = b.find((x) => x.id === 'a');
  assert.deepEqual(a.alternatives.map((x) => [x.id, x.co_answers, x.surfaces_on]), [['d', 5, 1], ['e', 3, 2]]);
  assert.deepEqual(b.find((x) => x.id === 'd').alternatives, []); // 위험 낮으면 대안 없음
  assert.ok(!b.find((x) => x.id === 'b').alternatives.some((x) => x.id === 'f'));
  const hidden = computeBrands({ rankings, matrix, graph }, new Set(['d']));
  assert.deepEqual(hidden.find((x) => x.id === 'a').alternatives.map((x) => x.id), ['e']);
});

const history = {
  weeks: [{ week_start: '2026-12-13', methodology_version: '7.1' }, { week_start: '2026-12-20', methodology_version: '7.2' }],
  entities: [{ id: 'z', name: '빠진브랜드' }],
  points: [
    ...[['b', 1], ['a', 2], ['z', 3]].map(([id, rank]) => ({ week_start: '2026-12-13', entity_id: id, rank })),
    ...[['a', 1], ['b', 2], ['c', 3]].map(([id, rank]) => ({ week_start: '2026-12-20', entity_id: id, rank })),
  ],
};

test('이번 주 달라진 점: 1위 바뀜, 3위 안에 새로 들어온·빠진 브랜드', () => {
  const w = weeklyChange({ rankings, history }, new Set(), { topN: 3 });
  assert.equal(w.comparable, true);
  assert.deepEqual(w.top, { from: '다라', to: '가나' });
  assert.deepEqual(w.entered.map((x) => [x.name, x.rank, x.previous_rank]), [['마바', 3, null]]);
  assert.deepEqual(w.left.map((x) => [x.name, x.previous_rank, x.rank]), [['빠진브랜드', 3, null]]);
  assert.deepEqual(weeklyChange({ rankings, history }, new Set(['c', 'b']), { topN: 3 }).entered, []); // 뺀 브랜드는 말하지 않음
  assert.equal(weeklyChange({ rankings, history }, new Set(['b']), { topN: 3 }).top, null);
});

test('측정 방법 메이저 버전이 바뀐 주끼리는 비교하지 않음', () => {
  const h = { ...history, weeks: [{ week_start: '2026-12-13', methodology_version: '8.0' }, { week_start: '2026-12-20', methodology_version: '9.0' }] };
  const w = weeklyChange({ rankings, history: h });
  assert.deepEqual([w.comparable, w.top, w.entered.length], [false, null, 0]);
  assert.equal(weeklyChange({ rankings: { ...rankings, previous_week: null }, history }).comparable, false);
});

test('이번 주 순위는 있는데 주별 기록이 지난주에서 끝나도 비교한다. 못 하면 이유를 사실대로', () => {
  const short = { ...history, weeks: history.weeks.slice(0, 1), points: history.points.filter((p) => p.week_start === '2026-12-13') };
  const now = { ...rankings, methodology_version: '7.3' };
  const w = weeklyChange({ rankings: now, history: short }, new Set(), { topN: 3 });
  assert.deepEqual([w.comparable, w.why, w.top], [true, null, { from: '다라', to: '가나' }]);
  assert.deepEqual(w.entered.map((x) => [x.name, x.previous_rank]), [['마바', null]]);
  const why = (r, h) => weeklyChange({ rankings: r, history: h }).why;
  assert.equal(why({ ...rankings, methodology_version: '8.0' }, short), 'METHOD');
  assert.equal(why(now, { weeks: [], points: [] }), 'NO_RECORD');
  assert.equal(why(now, null), 'NO_RECORD');
});

test('저장된 원본만 읽음: 없으면 available:false, GenRank.com 순위 호출 없음', async () => {
  const now = weekStartMs(WEEK) + 26 * 3600_000;
  const kv = memoryKV(() => now);
  const fetch = fakeFetch({ responses: makeResponses() });
  const deps = { kv, apiKey: 'k', fetch, now };
  const key = CATALOG[0].key;
  assert.deepEqual(await getPicks(deps, key), { available: false, reason: 'NO_DATA' });
  await getGroups(deps, key);
  const before = fetch.calls.filter((c) => c.name !== 'runs').length;
  const p = await getPicks(deps, key);
  assert.equal(fetch.calls.filter((c) => c.name !== 'runs').length, before);
  assert.equal(p.available, true);
  assert.equal(p.week_start, WEEK);
  assert.ok(p.brands.length > 10);
  assert.ok(p.brands.every((b) => b.coverage == null || b.level));
  await assert.rejects(getPicks(deps, 'nope'), { code: 'UNKNOWN_CATEGORY' });
});

test('AI마다 1순위: 그 AI 답에 가장 많이 나온 브랜드, 같은 수면 함께, 뺀 브랜드·기관 이름 제외', () => {
  const m = {
    surfaces: [{ model_id: 'x', name: 'X' }, { model_id: 'y', name: 'Y' }, { model_id: 'z', name: 'Z' }],
    rows: [
      { id: 'a', name: '가나', cells: [{ model_id: 'x', trials: 8, mentions: 5 }, { model_id: 'y', trials: 8, mentions: 2 }, { model_id: 'z', trials: 8, mentions: 0 }] },
      { id: 'b', name: '다라', cells: [{ model_id: 'x', trials: 8, mentions: 1 }, { model_id: 'y', trials: 8, mentions: 2 }, { model_id: 'z', trials: 8, mentions: 0 }] },
      { id: 'e', name: '자차', cells: [{ model_id: 'x', trials: 8, mentions: 9 }, { model_id: 'y', trials: 8, mentions: 9 }, { model_id: 'z', trials: 8, mentions: 0 }] },
      { id: 'g', name: '식품안전나라', cells: [{ model_id: 'x', trials: 8, mentions: 9 }, { model_id: 'y', trials: 8, mentions: 9 }, { model_id: 'z', trials: 8, mentions: 0 }] },
    ],
  };
  const t = topByAI(m, rankings, new Set(['e']));
  assert.deepEqual(t.map((x) => [x.model_id, x.mentions, x.trials, x.brands.map((b) => b.id)]), [['x', 5, 8, ['a']], ['y', 2, 8, ['a', 'b']], ['z', 0, 8, []]]);
  assert.equal(t[0].brands[0].rank, 1);
});
