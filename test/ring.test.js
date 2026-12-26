import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { BRANDS, BULGARI, HO_PAGES, RULER_MM, TIFFANY, cartierSpan, idOfHo, memoText, middle, rulerOf, sizesOf } from '../lib/ring.js';
import { brandPageBlock, orderBlock, pairBlock, rulerBlock, sizesBlock, tableGaps, talkBlock, talkTitle } from '../lib/ring-html.js';
import { RING_FACTS } from '../lib/ring-facts.js';
import { readAnswer, readPair } from '../lib/ring-answers.js';
import { addFacts, getRing, ringBrands } from '../lib/ring-data.js';
import { remindDate, remindICS } from '../lib/remind.js';
import { createAsk, getAsk, answerAsk, resetAskSchema } from '../lib/ask.js';
import { metaFor } from '../lib/meta.js';
import { firstPage, sitemap } from '../lib/first-html.js';
import { memoryKV } from '../lib/store.js';

function fakeD1() {
  const s = new DatabaseSync(':memory:');
  const stmt = (sql, args = []) => ({ sql, args, bind: (...a) => stmt(sql, a), first: async () => s.prepare(sql).get(...args) ?? null, all: async () => ({ results: s.prepare(sql).all(...args) }), run: async () => s.prepare(sql).run(...args) });
  return { prepare: (sql) => stmt(sql), batch: async (list) => list.map((x) => (/^SELECT/.test(x.sql) ? { results: s.prepare(x.sql).all(...x.args) } : s.prepare(x.sql).run(...x.args))) };
}
const NOW = Date.parse('2026-12-27T03:00:00Z');
const A = 'owner-token-aaaaaaaa', B = 'helper-token-bbbbbbb', C = 'third-token-cccccccc';
beforeEach(() => resetAskSchema());

test('안지름 → 사이즈: 공식 표의 줄 그대로', () => {
  assert.deepEqual([BULGARI.length, BULGARI[10].mm, BULGARI[10].eu], [30, 51.2, 51]);
  const s = sizesOf(idOfHo(11));
  assert.deepEqual([s.ho, s.id, s.around, s.bulgari], [11, 16.3, 51.2, 51]);
  // 둘레 52에 맞는 손: 러브 스몰 53, 저스트 앵 끌루 51, 트리니티 라지 50 (까르띠에 표)
  const c = Object.fromEntries(sizesOf(52 / Math.PI).cartier.map((x) => [x.line, x.size]));
  assert.deepEqual([c['러브 스몰'], c['저스트 앵 끌루'], c['트리니티 라지']], [53, 51, 50]);
  for (const t of TIFFANY) assert.equal(sizesOf(t.mm / Math.PI).tiffany.size, t.size);
  for (const n of HO_PAGES) assert.equal(sizesOf(idOfHo(n)).ho, n);
  assert.deepEqual(cartierSpan(sizesOf(52 / Math.PI)), { min: 50, max: 53 });
});

test('공식 표끼리 다른 곳은 둘레가 똑같이 적힌 줄에서만 말한다', () => {
  const g = tableGaps.find((x) => x.mm === 54.4);
  assert.deepEqual(g, { mm: 54.4, bulgari: 14, tiffany: 15 });
  for (const x of tableGaps) assert.ok(BULGARI.some((b) => b.mm === x.mm) && TIFFANY.some((t) => t.mm === x.mm));
});

test('가운데 값', () => { assert.equal(middle([16, 17, 16.2]), 16.2); assert.equal(middle([16, 17]), 16.5); assert.equal(middle([]), null); });

test('AI 답 읽기: 반지와 크기를 같이 말한 문장만 센다', () => {
  assert.equal(readAnswer('반지는 사이즈를 모르면 어려워요.').need, true);
  assert.equal(readAnswer('팔찌는 손목 사이즈를 확인하세요.').need, false);
  assert.equal(readAnswer('기존에 끼고 있는 반지의 호수를 확인하세요.').how, true);
  assert.equal(readAnswer('반지 안쪽 지름을 재서 16.3mm면 11호예요.').measure, true);
});

test('브랜드는 언급 수 순, 화면 숫자는 matrix 그대로, 이름은 이스케이프', () => {
  const raw = { matrix: { surfaces: [{}, {}], rows: [
    { name: '<b>x', slug: 'x', rank: 1, total: { mentions: 3, trials: 40 }, cells: [{ mentions: 3 }, { mentions: 0 }] },
    { name: 'Cartier', slug: 'cartier', rank: 2, total: { mentions: 9, trials: 40 }, cells: [{ mentions: 4 }, { mentions: 5 }] },
  ] } };
  const brands = ringBrands(raw);
  assert.deepEqual(brands.map((b) => [b.table, b.mentions, b.on]), [['cartier', 9, 2], [null, 3, 1]]);
  const html = sizesBlock(sizesOf(16.3), { week_start: '2026-12-20', brands });
  assert.ok(html.includes('답 40번 중 9번') && html.includes('GenRank.com') && html.includes('2026년 12월 20일 주 측정'));
  assert.ok(!html.includes('<b>x'));
  assert.ok(sizesBlock(sizesOf(16.3), null).includes('출처'));
  assert.ok(talkBlock(null).includes('출처: GenRank.com'));
});

test('이번 주 데이터: 주 1번만 받고, 실패하면 지난 주를 보여 준다', async () => {
  let calls = 0;
  const kv = memoryKV(() => NOW);
  await kv.putJSON('runs:state', { week_start: '2026-12-20', checked_at: NOW });
  await kv.putJSON('raw:products-fashion-jewelry:2026-12-20', { matrix: { surfaces: [{}], window: { from_week: '2026-11-29', to_week: '2026-12-20' }, rows: [{ name: '티파니', slug: 't', rank: 1, total: { mentions: 2, trials: 8 }, cells: [{ mentions: 2 }] }] } });
  const body = { results: [{ week_start: '2026-12-20', question: { slug: 'q', text: 'q' }, models: [{ model_id: 'a', name: 'AI 하나' }], responses: [{ model_id: 'a', response_text: '반지는 사이즈를 알아야 해요.' }] }] };
  const fetch = async (url) => { if (String(url).includes('/runs')) return Response.json({ runs: [{ week_start: '2026-12-20', status: 'completed' }] }); calls += 1; return Response.json(body); };
  const deps = { kv, apiKey: 'k', fetch, now: NOW };
  const one = await getRing(deps);
  assert.deepEqual([one.state, one.talk.need, one.brands.length], ['fresh', 1, 1]);
  await getRing(deps);
  assert.equal(calls, 1);
  await kv.putJSON('runs:state', { week_start: '2026-12-27', checked_at: NOW });
  const next = await getRing({ ...deps, fetch: async () => new Response('{}', { status: 500 }) });
  assert.equal(next.week_start, '2026-12-20');
  assert.equal(next.state, 'stale');
});

test('부탁 링크: 숫자는 부탁한 사람과 잰 사람만 보고, 먼저 잰 사람만 고친다', async () => {
  const d = { db: fakeD1(), now: NOW, ip: '1.1.1.1', salt: 's' };
  const { id } = await createAsk(d, { token: A });
  assert.deepEqual((({ mine, answered }) => ({ mine, answered }))(await getAsk(d, id, A)), { mine: true, answered: false });
  await assert.rejects(answerAsk(d, id, { token: B, mm: 50 }), { code: 'BAD_SIZE' });
  await assert.rejects(answerAsk(d, id, { token: B, mm: '16' }), { code: 'BAD_SIZE' });
  await answerAsk(d, id, { token: B, mm: 16.34 });
  await assert.rejects(answerAsk(d, id, { token: C, mm: 18 }), { code: 'ASK_DONE' });
  assert.equal((await answerAsk(d, id, { token: B, mm: 16.5 })).mm, 16.5);
  assert.equal((await getAsk(d, id, A)).mm, 16.5);
  for (const t of [C, null, 'x']) { const r = await getAsk(d, id, t); assert.equal('mm' in r, false); assert.equal(r.answered, true); }
  await assert.rejects(getAsk({ ...d, now: NOW + 31 * 86400_000 }, id, A), { code: 'ASK_GONE' });
  await assert.rejects(getAsk(d, 'zzzzzzzzzz', A), { code: 'ASK_GONE' });
});

test('부탁 링크 미리보기에는 반지라는 말이 없고 검색에도 안 나온다', () => {
  const m = metaFor('/ask/abcdefghjk', 'https://x.test');
  assert.ok(!/반지|선물/.test(m.title + m.description + m.site));
  assert.equal(m.noindex, true);
  assert.equal(metaFor('/ring/11', 'https://x.test').status, 200);
  assert.equal(metaFor('/ring/99', 'https://x.test').status, 404);
});

test('첫 HTML: 첫 화면과 호수 화면에 이번 주 숫자와 출처가 들어가고 GenRank.com은 부르지 않는다', async () => {
  const kv = memoryKV(() => NOW);
  assert.deepEqual((await firstPage(kv, new URL('https://x.test/'), NOW)).boot, {});
  await kv.putJSON('runs:state', { week_start: '2026-12-20', checked_at: NOW });
  await kv.putJSON('ring1:2026-12-20', { week_start: '2026-12-20', whole: true, window: null, talk: null, brands: [{ name: 'Cartier', slug: 'cartier', mentions: 78, trials: 192, on: 6, surfaces: 6, table: 'cartier' }] });
  const home = await firstPage(kv, new URL('https://x.test/'), NOW);
  assert.ok(home.slots.sizes.includes('답 192번 중 78번') && home.slots.talk.includes('출처: GenRank.com'));
  const p = await firstPage(kv, new URL('https://x.test/ring/14'), NOW);
  assert.equal(p.kind, 'ring');
  assert.ok(p.html.includes('14호') && p.html.includes('답 192번 중 78번') && p.html.includes('15호예요'));
});

test('AI 답 읽기: 사이즈 때문에 다른 주얼리를 권한 답, 러브와 트리니티를 함께 권한 답', () => {
  assert.equal(readAnswer('반지는 호수를 모르면 실패하기 쉽습니다. 조절 가능한 목걸이를 고르세요.').away, true);
  assert.equal(readAnswer('반지는 호수를 확인하세요. 색도 중요해요.').away, false);
  assert.equal(readAnswer('목걸이가 가장 무난해요.').away, false);
  assert.deepEqual((({ pair, warn }) => [pair, warn])(readPair('까르띠에: 러브 링, 트리니티 링')), [true, false]);
  assert.equal(readPair('까르띠에는 러브와 트리니티처럼 라인마다 사이즈가 달라요.').warn, true);
  assert.equal(readPair('까르띠에 러브 링').pair, false);
});

test('재자마자 보는 답: 언급 수가 많은 브랜드부터, 표 밖이면 뺀다', () => {
  const data = { week_start: '2026-12-20', brands: [{ slug: 't', table: 'tiffany', mentions: 90, trials: 192, on: 5, surfaces: 6 }, { slug: 'c', table: 'cartier', mentions: 78, trials: 192, on: 6, surfaces: 6 }] };
  const html = orderBlock(sizesOf(idOfHo(11)), data);
  assert.ok(html.indexOf('티파니') < html.indexOf('까르띠에') && html.indexOf('까르띠에') < html.indexOf('불가리'));
  assert.ok(html.includes('49~52') && html.includes('AI 답 90번') && html.includes('192번') && html.includes('GenRank.com'));
  assert.ok(!orderBlock(sizesOf(13), data).includes('티파니'));
  assert.ok(orderBlock(sizesOf(16.3), null).includes('51'));
});

test('러브와 트리니티: 화면 숫자는 까르띠에 표와 센 결과 그대로', () => {
  const html = pairBlock(sizesOf(idOfHo(11)));
  assert.ok(html.includes('>52<') && html.includes('>49<'));
  assert.ok(html.includes(`${RING_FACTS.pair.answers}편 중 ${RING_FACTS.pair.both}편`) && html.includes('GenRank.com'));
});

test('브랜드 주소: 표를 확인한 세 곳만, 제목·첫 HTML·sitemap에 있다', async () => {
  const kv = memoryKV(() => NOW);
  await kv.putJSON('runs:state', { week_start: '2026-12-20', checked_at: NOW });
  await kv.putJSON('ring1:2026-12-20', { week_start: '2026-12-20', whole: true, window: null, talk: null, brands: [{ name: 'Cartier', slug: 'cartier', mentions: 78, trials: 192, on: 6, surfaces: 6, table: 'cartier' }] });
  const map = await sitemap(kv, 'https://x.test');
  for (const [t, name] of Object.entries(BRANDS)) {
    assert.ok(metaFor(`/ring/${t}`, 'https://x.test').title.startsWith(name));
    const p = await firstPage(kv, new URL(`https://x.test/ring/${t}`), NOW);
    assert.ok(p.kind === 'ring' && p.html.includes(`${name} 공식 사이즈표`));
    assert.ok(map.includes(`/ring/${t}<`));
  }
  assert.ok(brandPageBlock('cartier', await kv.getJSON('ring1:2026-12-20')).includes('답 192번 중 <b class="num">78번</b>'));
  assert.equal(metaFor('/ring/chanel', 'https://x.test').status, 404);
  assert.equal(metaFor('/ring/constructor', 'https://x.test').status, 404);
});

test('눈금자: 숫자 자리는 공식 표의 둘레 그대로이고, 줄마다 하나만 걸린다', () => {
  const rows = rulerOf(16.3);
  assert.deepEqual(rows.map((r) => r.marks.filter((m) => m.on).map((m) => m.n)), [[11], [5.5], [51], [52], [49]]);
  const b = rows[0].marks.find((m) => m.n === 14);
  assert.ok(Math.abs(b.at - (50 + ((54.4 / Math.PI - 16.3) / RULER_MM) * 100)) < 1e-9);
  // 작은 글씨 숫자와 큰 숫자가 겹치지 않게 순서가 지켜진다
  for (const id of [13, 14.2, 17.3, 20, 22.4]) for (const r of rulerOf(id)) assert.deepEqual(r.marks.map((m) => m.at), r.marks.map((m) => m.at).toSorted((x, y) => x - y));
  assert.ok(rulerBlock(sizesOf(16.3)).includes('까르띠에 러브 스몰'));
});

test('주문 메모: 잰 값과 브랜드 숫자가 들어가고 손가락을 모르면 적지 않는다', () => {
  const m = memoText(sizesOf(16.3), 'ring');
  assert.ok(m.startsWith('약지 반지, 국내 11호 (안지름 16.3mm') && m.includes('티파니 5.5') && m.includes('불가리 51') && m.includes('러브 스몰 52'));
  assert.ok(memoText(sizesOf(16.3), 'unknown').startsWith('국내 11호'));
});

test('캘린더 알림: 네 주 전, 가까우면 내일. 틀린 날은 거절하고 반지라는 말이 없다', () => {
  const now = Date.parse('2026-12-27T03:00:00+09:00');
  assert.equal(remindDate('2027-02-14', now), '2027-01-17');
  assert.equal(remindDate('2027-01-02', now), '2026-12-28');
  assert.equal(remindDate('2026-12-28', now), '2026-12-28');
  for (const d of ['2026-12-27', '2026-02-30', '2030-01-01', 'x', null, '2027-02-14\r\nX:1']) assert.equal(remindDate(d, now), null);
  const ics = remindICS('2027-02-14', now, 'https://x.test');
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20270117\r\n') && ics.includes('DTEND;VALUE=DATE:20270118\r\n') && ics.includes('SUMMARY:메모 확인') && !/반지|선물|ring/.test(ics));
});

test('새 주 답을 세어 합계에 더한다. 같은 주를 두 번 세지 않는다', async () => {
  const one = { week: '2026-12-27', talk: { answers: 7, need: 5, away: 4, how: 1, measure: 1 }, pair: { answers: 14, both: 3, warn: 1 } };
  const f = addFacts(RING_FACTS, [one, null, { ...one, week: RING_FACTS.to }]);
  assert.deepEqual([f.answers, f.away, f.measure, f.weeks, f.to, f.pair.answers, f.pair.warn], [RING_FACTS.answers + 7, RING_FACTS.away + 4, RING_FACTS.measure + 1, RING_FACTS.weeks + 1, '2026-12-27', RING_FACTS.pair.answers + 14, RING_FACTS.pair.warn + 1]);

  const kv = memoryKV(() => NOW), week = '2026-12-27';
  await kv.putJSON('runs:state', { week_start: week, checked_at: NOW });
  await kv.putJSON(`raw:products-fashion-jewelry:${week}`, { matrix: { surfaces: [{}], rows: [{ name: '티파니', slug: 't', rank: 1, total: { mentions: 2, trials: 8 }, cells: [{ mentions: 2 }] }] } });
  const answer = (text) => ({ week_start: week, question: {}, models: [], responses: [{ model_id: 'a', response_text: text }] });
  const asked = [];
  const fetch = async (url) => {
    if (String(url).includes('/runs')) return Response.json({ runs: [{ week_start: week, status: 'completed' }] });
    asked.push(new URL(url).searchParams.get('slugs').split(',').length);
    return Response.json({ results: [answer('반지는 사이즈를 알아야 해요.'), answer('까르띠에 러브와 트리니티가 인기예요.'), answer('티파니가 좋아요.')] });
  };
  const got = await getRing({ kv, apiKey: 'k', fetch, now: NOW });
  assert.deepEqual(asked, [3]);
  assert.deepEqual([got.facts.answers, got.facts.need, got.facts.pair.answers, got.facts.pair.both, got.facts.to], [RING_FACTS.answers + 1, RING_FACTS.need + 1, RING_FACTS.pair.answers + 2, RING_FACTS.pair.both + 1, week]);
  assert.ok(talkBlock(got).includes(`${RING_FACTS.answers + 1}편 중`));
  assert.equal(talkTitle({ facts: { ...RING_FACTS, away: 1, measure: 2 } }), 'AI는 반지 호수를 이렇게 말해요.');
});

test('주소마다 공유 그림이 다르고 파일이 있다', () => {
  const all = ['/', ...HO_PAGES.map((n) => `/ring/${n}`), '/ring/cartier', '/ring/tiffany', '/ring/bulgari'].map((p) => metaFor(p, 'https://x.test').image);
  assert.equal(new Set(all).size, all.length);
  for (const u of all) assert.ok(existsSync(new URL(`../public${new URL(u).pathname}`, import.meta.url)), u);
});
