import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeGroups, comparableWeeks, seriesOf, looksSameBrand, overlapLevel } from '../lib/groups.js';
import { makeResponses, NAMES } from './fixtures.js';

const names = (list) => list.map((c) => c.name);
const N = (rank) => NAMES[rank - 1];

test('가짜 데이터: 세 묶음이 규칙대로 나온다', () => {
  const g = computeGroups(makeResponses());
  assert.deepEqual(names(g.safe), [N(1), N(2), N(3)]);
  assert.deepEqual(names(g.rising), [N(25), N(15)], '새로 등장(+26)이 +15보다 앞, 떨어졌다 돌아온 20위는 빠짐');
  assert.equal(g.rising[0].is_new, true);
  assert.equal(g.rising[0].gain, 26);
  assert.equal(g.rising[1].base_rank, 30);
  assert.equal(g.rising[1].gain, 15);
  assert.deepEqual(names(g.hidden), [N(14), N(16)], '6곳 모두 나온 12위·3번 미만 17위·이미 뜨는 중인 15위는 빠짐');
  assert.equal(g.hidden[1].co_answers, 4);
  assert.deepEqual(g.hidden[0].sources.map((s) => s.domain), ['shop.example', 'blog.example']);
  assert.deepEqual(g.notes, []);
});

test('카드 숫자는 API 응답 숫자 그대로다', () => {
  const r = makeResponses();
  const g = computeGroups(r);
  for (const c of [...g.safe, ...g.rising, ...g.hidden]) {
    const row = r.rankings.rankings.find((x) => x.id === c.id);
    const m = r.matrix.rows.find((x) => x.id === c.id);
    assert.equal(c.rank, row.rank);
    assert.equal(c.previous_rank, row.previous_rank);
    assert.equal(c.coverage.mentions, m.total.mentions);
    assert.equal(c.coverage.trials, m.total.trials);
    assert.equal(c.coverage.surfaces_on, m.cells.filter((x) => x.mentions > 0).length);
  }
});

test('예외: 브랜드 3개 미만', () => {
  const g = computeGroups(makeResponses({ brands: 2 }));
  assert.deepEqual([g.safe.length, g.rising.length, g.hidden.length], [0, 0, 0]);
  assert.ok(g.notes.includes('TOO_FEW_BRANDS'));
});

test('예외: 메이저 버전이 바뀐 주에서 끊긴다', () => {
  const versions = ['7.0', '7.0', '7.1', '7.1', '7.1', '7.1', '7.1', '8.0'];
  const r = makeResponses({ versions });
  assert.deepEqual(comparableWeeks(r.history), ['2026-12-20']);
  const g = computeGroups(r);
  assert.equal(g.rising.length, 0);
  assert.ok(g.notes.includes('NO_COMPARABLE_HISTORY'));
  assert.ok(g.safe.length === 3 && g.hidden.length > 0, '다른 묶음은 그대로');
});

test('4.x~7.x는 같은 계열, 버전 없는 주는 끊김', () => {
  assert.equal(seriesOf('4.3'), seriesOf('7.2'));
  assert.notEqual(seriesOf('7.2'), seriesOf('8.0'));
  const r = makeResponses({ versions: [null, '4.0', '4.2', '4.3', '7.0', '7.1', '7.1', '7.2'] });
  assert.equal(comparableWeeks(r.history).length, 7);
});

test('예외: 데이터 없는 주 / 일부 응답 없음', () => {
  const r = makeResponses();
  assert.ok(computeGroups({ ...r, history: { weeks: [], points: [] } }).notes.includes('NO_COMPARABLE_HISTORY'));
  const noMatrix = computeGroups({ ...r, matrix: null });
  assert.equal(noMatrix.safe.length, 0);
  assert.equal(noMatrix.hidden.length, 0);
  assert.ok(noMatrix.rising.length > 0);
  assert.equal(computeGroups({ ...r, graph: null }).hidden.length, 0);
  assert.ok(computeGroups({}).notes.includes('TOO_FEW_BRANDS'));
});

test('같은 브랜드로 보이는 이름', () => {
  assert.ok(looksSameBrand('린트', '린트 엑설런스 다크 초콜릿'));
  assert.ok(looksSameBrand('조 말론 (Jo Malone) Wood Sage & Sea Salt', '조 말론 우드 세이지 & 씨 솔트'));
  assert.ok(looksSameBrand('정관장 (KGC인삼공사 브랜드)', 'KGC인삼공사 정관장'));
  assert.ok(looksSameBrand('Cartier', '러브 (LOVE) 컬렉션') && looksSameBrand('불가리', '비제로원 (B.zero1)') && looksSameBrand('Sanrio characters', '쿠로미'));
  assert.ok(!looksSameBrand('Cartier', '불가리'));
  assert.ok(!looksSameBrand('Godiva', '페레로 로쉐'));
  assert.ok(!looksSameBrand('메종 마르지엘라 - 레플리카', '메종 키츠네'));
});

test('겹침 위험도', () => {
  assert.equal(overlapLevel({ surfaces_on: 6, surfaces_total: 6 }), 'very_high');
  assert.equal(overlapLevel({ surfaces_on: 5, surfaces_total: 6 }), 'high');
  assert.equal(overlapLevel({ surfaces_on: 3, surfaces_total: 6 }), 'medium');
  assert.equal(overlapLevel({ surfaces_on: 2, surfaces_total: 6 }), 'low');
});

// 실제 샘플(scripts/samples, 커밋 안 함)이 있을 때만
const SAMPLES = join(dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'samples');
const sampleKeys = existsSync(SAMPLES)
  ? [...new Set(readdirSync(SAMPLES).filter((f) => f.endsWith('__rankings.json')).map((f) => f.split('__')[0]))]
  : [];
test('실제 샘플: 모든 카테고리에서 세 묶음이 채워지고 숫자가 응답과 일치', { skip: sampleKeys.length === 0 && '샘플 없음' }, () => {
  for (const key of sampleKeys) {
    const load = (p) => JSON.parse(readFileSync(join(SAMPLES, `${key}__${p}.json`), 'utf8')).body;
    const r = { rankings: load('rankings'), history: load('history'), matrix: load('matrix'), graph: load('graph') };
    const g = computeGroups(r);
    assert.equal(g.safe.length, 3, `${key} 안전빵`);
    assert.equal(g.rising.length, 3, `${key} 뜨는 중`);
    assert.equal(g.hidden.length, 3, `${key} 아는 사람만`);
    assert.equal(g.week_start, r.rankings.week_start);
    assert.equal(r.matrix.window.to_week, g.week_start, `${key} matrix 창이 같은 주로 끝남`);
    for (const c of [...g.safe, ...g.rising, ...g.hidden]) {
      const m = r.matrix.rows.find((x) => x.id === c.id);
      assert.equal(c.coverage.mentions, m.total.mentions);
      assert.equal(c.rank, r.rankings.rankings.find((x) => x.id === c.id).rank);
      const all = [...g.safe, ...g.rising, ...g.hidden];
      assert.equal(all.filter((x) => x.id === c.id).length, 1, '한 브랜드는 한 묶음에만');
    }
  }
});
