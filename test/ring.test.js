import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { BRANDS, BULGARI, HO_PAGES, MAX_MM, MIN_MM, RULER_MM, TIFFANY, cartierSpan, growBy, zeroOf, guessPxPerMm, idOfHo, memoText, middle, okPxPerMm, refit, rulerOf, sampleRing, scaleAt, sizesOf, tiffanySpan } from '../lib/ring.js';
import { brandNums, brandPageBlock, askedAIs, freshLine, heroLine, keptLine, missLine, orderBlock, orderNote, orderRings, priceUrl, ringSource, rowSaid, saidHead, saysBlock, shareQuatre, shareSame, shareTry, quatreBlock, quatreFixTitle, mixedLine, questionBlock, pairBlock, rulerBlock, sizesBlock, tableGaps, factsBlock, talkTitle, weekLine, wordLine } from '../lib/ring-html.js';
import { RING_FACTS } from '../lib/ring-facts.js';
import { readAnswer, readFix, readPair } from '../lib/ring-answers.js';
import { buildUrl } from '../lib/genrank.js';
import { fillPast, getQuestion, getRing, peekRing, ringBrands } from '../lib/ring-data.js';
import { readWeek, sumFacts, sumWeek } from '../lib/ring-count.js';
import { askText, mixedSizes, readRings, ringsFor } from '../lib/ring-lines.js';
import { PAIR_QUESTIONS, QUESTIONS, RING_QUESTION } from '../lib/ring-question.js';
import { RING_ROWS } from '../lib/ring-rows.js';
import { annivDay, comingDay, remindDate, remindICS } from '../lib/remind.js';
import { removeAsk, createAsk, getAsk, answerAsk, resetAskSchema } from '../lib/ask.js';
import { ASK_RULES } from '../lib/ask-rules.js';
import { metaFor } from '../lib/meta.js';
import { firstPage, sitemap } from '../lib/first-html.js';
import { memoryKV } from '../lib/store.js';
import { weekLabel } from '../lib/ko.js';

function fakeD1() {
  const s = new DatabaseSync(':memory:');
  const stmt = (sql, args = []) => ({ sql, args, bind: (...a) => stmt(sql, a), first: async () => s.prepare(sql).get(...args) ?? null, all: async () => ({ results: s.prepare(sql).all(...args) }), run: async () => s.prepare(sql).run(...args) });
  return { prepare: (sql) => stmt(sql), batch: async (list) => list.map((x) => (/^SELECT/.test(x.sql) ? { results: s.prepare(x.sql).all(...x.args) } : s.prepare(x.sql).run(...x.args))) };
}
const NOW = Date.parse('2026-12-27T03:00:00Z');
const A = 'owner-token-aaaaaaaa', B = 'helper-token-bbbbbbb', C = 'third-token-cccccccc';
// 세어 둔 마지막 주(lib/ring-facts.js)의 다음 주와 그다음 주. 다시 세어 주가 늘어도 테스트가 그대로 돈다
const after = (n) => new Date(Date.parse(RING_FACTS.to) + n * 7 * 86400_000).toISOString().slice(0, 10);
const NEXT = after(1), NEXT2 = after(2);
beforeEach(() => resetAskSchema());

/** 질문 셋(주얼리, 커플링, 웨딩 밴드)의 응답. 일부러 거꾸로 돌려준다: 순서가 아니라 질문의 slug로 읽어야 한다 */
const three = (list) => list.map((r, i) => ({ ...r, question: { slug: [RING_QUESTION, ...PAIR_QUESTIONS.map((q) => q.slug)][i] } })).reverse();

test('안지름 → 사이즈: 공식 표의 줄 그대로', () => {
  assert.deepEqual([BULGARI.length, BULGARI[10].mm, BULGARI[10].eu], [30, 51.2, 51]);
  const s = sizesOf(idOfHo(11));
  assert.deepEqual([s.ho, s.id, s.around, s.bulgari], [11, 16.3, 51.2, 51]);
  // 둘레 52에 맞는 손: 러브 스몰 53, 저스트 앵 끌루 51, 트리니티 라지 50 (까르띠에 표)
  const c = Object.fromEntries(sizesOf(52 / Math.PI).cartier.map((x) => [x.line, x.size]));
  assert.deepEqual([c['러브 스몰'], c['저스트 앵 끌루'], c['트리니티 라지']], [53, 51, 50]);
  for (const t of TIFFANY) assert.equal(sizesOf(t.mm / Math.PI).tiffany.size, t.size);
  for (const n of HO_PAGES) assert.equal(sizesOf(idOfHo(n)).ho, n);
  assert.deepEqual([12, 19].map((n) => sizesOf(idOfHo(n)).boucheron.usual), [53, 60]); // 둘레 52.5, 59.5는 같은 쪽으로 반올림
  assert.deepEqual(cartierSpan(sizesOf(52 / Math.PI)), { min: 50, max: 53 });
});

test('지난 주 답도 응답에서 센다: 한 번에 한 주, 한 번만. 못 받은 주는 기록으로', async () => {
  let at = Date.parse('2026-12-29T03:00:00Z'), short = null, down = false;
  const kv = memoryKV(() => at), week = RING_FACTS.to, asked = [];
  const fetch = async (u) => {
    const url = new URL(u), w = url.searchParams.get('week');
    asked.push([url.pathname.split('/').at(-2), w]);
    if (down) return new Response('{}', { status: 500 });
    return Response.json({ week_start: w, models: [{ model_id: 'a', name: 'AI' }], responses: w === short ? [] : [{ model_id: 'a', response_text: '까르띠에 러브가 좋아요.' }] });
  };
  const go = () => fillPast({ kv, apiKey: 'k', fetch, now: at });
  assert.equal(await go(), null); // 측정이 끝난 주를 아직 모른다
  await kv.putJSON('runs:state', { week_start: week, checked_at: at });
  const back = (n) => new Date(Date.parse(week) - n * 7 * 86400_000).toISOString().slice(0, 10);
  await kv.putJSON(`ring9:${week}`, { week_start: week, whole: true, rings: { live: true }, facts: RING_FACTS });
  assert.equal(await go(), back(1));
  const shown = (await kv.getJSON(`ring9:${week}`)).facts, wasRows = RING_ROWS[RING_QUESTION].filter((r) => r.week === back(1)).length;
  assert.equal(shown.answers, RING_FACTS.answers - wasRows + 1, '받은 주는 화면의 합계에도 바로 들어간다');
  assert.equal((await kv.getJSON(`ring9:${week}`)).prev.answers, 2, '늦게 받은 지난주도 지난주 비교에 들어간다');
  assert.equal(shown.noted, RING_FACTS.weeks - 1); // 방금 받은 한 주만 응답에서, 나머지는 기록으로 셌다
  assert.deepEqual(asked, Object.keys(QUESTIONS).map((slug) => [slug, back(1)]));
  assert.equal(await go(), null); // 1분 안에는 다시 부르지 않는다
  assert.equal(asked.length, 3);
  const d = await getQuestion(kv, RING_QUESTION);
  assert.deepEqual([d.weeks.length, d.weeks[1].rows.length, d.weeks[2].rows.length], [RING_FACTS.weeks, 1, RING_ROWS[RING_QUESTION].filter((r) => r.week === back(2)).length]);

  short = back(2); at += 61_000;
  assert.ok(!(await go())); // 답이 모자란 주는 건너뛰고 기록을 쓴다
  down = true; at += 61_000; await go();
  const n = asked.length; at += 61_000; await go();
  assert.equal(asked.length, n, '실패하면 한 시간 쉰다');
  down = false;
  for (let i = 0; i < 30; i++) { at += 3600_000; if (new Date(at + 9 * 3600_000).getUTCDay() !== 0) await go(); }
  for (let i = 1; i < RING_FACTS.weeks; i++) assert.equal(!!(await kv.getJSON(`ringw1:${back(i)}`)), i !== 2);
  const all = asked.length; at += 25 * 3600_000; await go();
  assert.equal(asked.length, all, '다 받은 뒤에는 부르지 않는다');
  assert.throws(() => buildUrl('qweek', { key: 'other-question', params: { week } }), /허용되지 않은 질문/);
});

test('맞춘 뒤에 브라우저를 확대해도 1mm는 그대로다', () => {
  assert.equal(scaleAt(6.2, 3, 6), 3.1); // 200% 확대: CSS 1px이 두 배로 커진다
  assert.equal(scaleAt(6.2, null, 3), 6.2); // 예전에 맞춘 값에는 배율이 없다
  assert.ok(okPxPerMm(3.02 / 1.25) && !okPxPerMm(1));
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
  assert.ok(/출처: <a [^>]+>GenRank\.com/.test(factsBlock(null)));
});

test('이번 주 데이터: 주 1번만 받고, 실패하면 지난 주를 보여 준다', async () => {
  let calls = 0;
  const kv = memoryKV(() => NOW);
  await kv.putJSON('runs:state', { week_start: NEXT, checked_at: NOW });
  await kv.putJSON(`raw:products-fashion-jewelry:${NEXT}`, { matrix: { surfaces: [{}], window: { from_week: '2026-11-29', to_week: NEXT }, rows: [{ name: '티파니', slug: 't', rank: 1, total: { mentions: 2, trials: 8 }, cells: [{ mentions: 2 }] }] } });
  const res = (text) => ({ week_start: NEXT, question: { slug: 'q', text: 'q' }, models: [{ model_id: 'a', name: 'AI 하나' }], responses: [{ model_id: 'a', response_text: text }] });
  const body = { results: three([res('반지는 사이즈를 알아야 해요.'), res('까르띠에 러브 링'), res('불가리 비제로원')]) };
  const fetch = async (url) => { if (String(url).includes('/runs')) return Response.json({ runs: [{ week_start: NEXT, status: 'completed' }] }); calls += 1; return Response.json(body); };
  const deps = { kv, apiKey: 'k', fetch, now: NOW };
  const one = await getRing(deps);
  assert.deepEqual([one.state, one.talk.need, one.brands.length], ['fresh', 1, 1]);
  await getRing(deps);
  assert.equal(calls, 1);
  await kv.putJSON('runs:state', { week_start: NEXT2, checked_at: NOW });
  assert.equal((await kv.getJSON(`ringw1:${NEXT}`)).talk.answers, 1);
  const next = await getRing({ ...deps, fetch: async () => new Response('{}', { status: 500 }) });
  assert.equal(next.week_start, NEXT);
  assert.equal(next.state, 'stale');
});

test('이번 주 응답을 못 받으면 기록으로 보여 주고 한 시간 뒤 다시 받는다', async () => {
  const kv = memoryKV(() => NOW), week = RING_FACTS.to;
  await kv.putJSON('runs:state', { week_start: week, checked_at: NOW });
  await kv.putJSON(`raw:products-fashion-jewelry:${week}`, { matrix: { surfaces: [{}], rows: [{ name: '티파니', slug: 't', rank: 1, total: { mentions: 2, trials: 8 }, cells: [{ mentions: 2 }] }] } });
  const got = await getRing({ kv, apiKey: 'k', fetch: async () => { throw new Error('막힘'); }, now: NOW });
  assert.deepEqual([got.state, got.talk.week_start, got.facts.answers, got.rings.live], ['fresh', week, RING_FACTS.answers, false]);
  assert.equal(got.talk.answers, RING_ROWS[RING_QUESTION].filter((r) => r.week === week).length);
  assert.ok(got.talk.lines[0].away && got.rings.n.love > 0);
});

test('GenRank.com이 예전에 계산한 답이라고 하면 화면에 알리고 한 시간 뒤 다시 받는다', async () => {
  let at = NOW, calls = 0, old = '1';
  const kv = memoryKV(() => at), week = RING_FACTS.to;
  const res = (text) => ({ week_start: week, models: [{ model_id: 'a', name: '새 AI' }], responses: [{ model_id: 'a', response_text: text }] });
  const get = async () => {
    await kv.putJSON('runs:state', { week_start: week, checked_at: at });
    await kv.putJSON(`raw:products-fashion-jewelry:${week}`, { matrix: { surfaces: [{}], rows: [{ name: '티파니', slug: 't', rank: 1, total: { mentions: 2, trials: 8 }, cells: [{ mentions: 2 }] }] } });
    return getRing({ kv, apiKey: 'k', now: at, fetch: async () => { calls += 1; return Response.json({ results: three([res('목걸이가 좋아요.'), res('쇼메가 좋아요.'), res('까르띠에 러브 반지가 좋아요.')]) }, { headers: old ? { 'X-GenRank-Stale': old } : {} }); } });
  };
  await kv.putJSON(`ringw1:${week}`, { talk: {}, pair: { answers: 12 }, rings: { love: 10 } }); // 예전 버전이 센 결과(says 없음)는 한 번 새로 받는다
  const first = await get();
  assert.ok(first.rings.stale && orderNote(sizesOf(16.3), first).includes('예전에 계산해 둔 답'));
  await get();
  assert.equal(calls, 1);
  at += 3601_000; old = null;
  const next = await get();
  assert.deepEqual([next.rings.stale, calls, orderNote(sizesOf(16.3), next).includes('예전에')], [false, 2, false]);
});

test('기록이 있는 주라도 이번 주 수는 응답에서 센다', async () => {
  const kv = memoryKV(() => NOW), week = RING_FACTS.to;
  await kv.putJSON('runs:state', { week_start: week, checked_at: NOW });
  await kv.putJSON(`raw:products-fashion-jewelry:${week}`, { matrix: { surfaces: [{}], rows: [{ name: '티파니', slug: 't', rank: 1, total: { mentions: 2, trials: 8 }, cells: [{ mentions: 2 }] }] } });
  const res = (text) => ({ week_start: week, models: [{ model_id: 'a', name: '새 AI' }], responses: [{ model_id: 'a', response_text: text }] });
  let calls = 0;
  const deps = { kv, apiKey: 'k', now: NOW, fetch: async () => { calls += 1; return Response.json({ results: three([res('목걸이가 좋아요.'), res('쇼메가 좋아요.'), res('불가리 비제로원 반지는 굵은 띠가 겹친 모양이라 눈에 띄어요.')]) }); } };
  const got = await getRing(deps);
  assert.deepEqual([got.rings.n, got.rings.answers, got.rings.live, calls], [{ bzero: 1 }, 2, true, 1]);
  const was = RING_ROWS[RING_QUESTION].filter((r) => r.week === week).length;
  assert.equal(got.facts.answers, RING_FACTS.answers - was + 1);
  assert.equal(got.rings.says.bzero.ai, '새 AI');
  const s = sizesOf(idOfHo(11)), first = orderRings(s, got)[0];
  assert.deepEqual([first.id, first.said], ['bzero', '이번 주 1편']);
  const src = ringSource(first, got);
  for (const q of PAIR_QUESTIONS) assert.ok(src.includes(`/ko-kr/q/${q.slug}"`)); // 편수마다 그 질문으로
  assert.ok(rowSaid(first, got).includes('커플링 0편') && rowSaid(first, got).includes('웨딩 1편') && saysBlock(first, got).includes(`/ko-kr/q/${PAIR_QUESTIONS[1].slug}`));
  assert.deepEqual(askedAIs(got), ['새 AI']);
  await getRing(deps);
  assert.equal(calls, 1);
});

test('편수가 같은 반지가 여럿이면 모두 적는다', () => {
  const d = { week_start: NEXT, facts: { ...RING_FACTS, to: NEXT }, rings: { answers: 12, n: { love: 9, quatre: 9, bzero: 2 } }, prev: { week_start: RING_FACTS.to, answers: 12, n: { love: 6, quatre: 9, bzero: 5 } } };
  const text = freshLine(d);
  assert.ok(text.includes('가장 많이 나온 반지는 <b>까르띠에 러브, 부쉐론 콰트로예요.</b> 각각 9편이 말했어요.'), text);
  assert.ok(text.includes('<b>까르띠에 러브</b>(6편에서 9편)') && text.includes('<b>불가리 비제로원</b>(5편에서 2편)'), text);
  assert.ok(brandNums('tiffany', sizesOf(16.3)).includes('5.5~6'));
});

test('티파니에서 두 사이즈의 한가운데면 어느 쪽일지 모른다고 적는다', () => {
  assert.deepEqual([16.1, 16.3, 16.5, 16.34].map((mm) => [sizesOf(mm).tiffany.size, sizesOf(mm).tiffany.or]), [[5.5, null], [5.5, 6], [6, null], [6, 5.5]]);
  assert.ok(orderBlock(sizesOf(16.3), null).includes('>5.5~6</b>') && !orderBlock(sizesOf(16.1), null).includes('사이<'));
  const milgrain = ringsFor(sizesOf(16.3), { milgrain: 1 })[0];
  assert.ok(askText(sizesOf(16.3), milgrain).includes('사이즈: 5.5 또는 6\n'));
});

test('AI를 고르면 그 AI가 말한 반지와 편수만 나온다', () => {
  const s = sizesOf(idOfHo(11));
  for (const a of RING_FACTS.ai) for (const r of orderRings(s, null, a.name)) assert.equal(r.said, `${a.answers}편 중 ${a.rings[r.id]}편`);
  const all = PAIR_QUESTIONS.flatMap((q) => RING_ROWS[q.slug]);
  for (const a of RING_FACTS.ai) assert.equal(a.rings.quatre ?? 0, all.filter((r) => r.ai === a.name && r.rings?.includes('quatre')).length);
  for (const id of Object.keys(RING_FACTS.rings)) assert.equal(PAIR_QUESTIONS.reduce((n, q) => n + (RING_FACTS.by[q.slug].rings[id] ?? 0), 0), RING_FACTS.rings[id]);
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
  await removeAsk(d, id, { token: B });
  assert.equal((await getAsk(d, id, A)).mm, 16.5); // 부탁한 사람만 지운다
  await assert.rejects(removeAsk(d, id, {}), { code: 'BAD_TOKEN' });
  await removeAsk(d, id, { token: A });
  for (const t of [A, B]) await assert.rejects(getAsk(d, id, t), { code: 'ASK_GONE' });
  await assert.rejects(answerAsk(d, id, { token: B, mm: 16 }), { code: 'ASK_GONE' });
});

test('부탁 링크: 만들고 지우기를 되풀이해도 하루 한도에 닿고, 다음 날에는 다시 만들 수 있다', async () => {
  const d = { db: fakeD1(), now: NOW, ip: '1.1.1.9', salt: 's' };
  for (let i = 0; i < ASK_RULES.perIpDay; i++) await removeAsk(d, (await createAsk(d, { token: A })).id, { token: A });
  await assert.rejects(createAsk(d, { token: A }), { code: 'ASK_LIMIT' });
  assert.ok((await createAsk({ ...d, ip: '2.2.2.2' }, { token: B })).id);
  assert.ok((await createAsk({ ...d, now: NOW + 86400_000 }, { token: A })).id);
});

test('부탁 링크 미리보기에는 반지라는 말이 없고 검색에도 안 나온다', () => {
  const m = metaFor('/ask/abcdefghjk', 'https://x.test');
  assert.ok(!/반지|선물/.test(m.title + m.description + m.site));
  assert.equal(m.noindex, true);
  for (const cut of ['/ask/abcdefghj', '/ask/abcdefghjk.', '/ask/']) {
    const c = metaFor(cut, 'https://x.test');
    assert.ok(!/반지|선물/.test(c.title + c.description + c.site) && c.image.endsWith('/og/ask.png'));
    assert.deepEqual([c.status, c.noindex], [404, true]);
  }
  assert.equal(metaFor('/ring/11', 'https://x.test').status, 200);
  assert.equal(metaFor('/ring/99', 'https://x.test').status, 404);
});

test('첫 HTML: 첫 화면과 호수 화면에 이번 주 숫자와 출처가 들어가고 GenRank.com은 부르지 않는다', async () => {
  const kv = memoryKV(() => NOW);
  assert.deepEqual((await firstPage(kv, new URL('https://x.test/'), NOW)).boot, {});
  await kv.putJSON('runs:state', { week_start: '2026-12-20', checked_at: NOW });
  await kv.putJSON('ring9:2026-12-20', { week_start: '2026-12-20', whole: true, window: null, talk: null, brands: [{ name: 'Cartier', slug: 'cartier', mentions: 78, trials: 192, on: 6, surfaces: 6, table: 'cartier' }] });
  const home = await firstPage(kv, new URL('https://x.test/'), NOW);
  assert.ok(!('both' in home.slots) && !home.slots.sizes && /출처: <a [^>]+>GenRank\.com/.test(home.slots.facts) && home.slots.order.includes('까르띠에 러브') && home.slots.hero.includes('주문할 숫자까지 나와요') && home.slots['hero-src'].includes('genrank.com/ko-kr/q/') && home.slots.quatre.includes('81편</b>, 그중 고치기 어렵다고 적은 답은 <b class="num">3편') && home.slots.hero.includes('누르고\u00a0있다가 떼면 몇 호쯤인지 나와요') && !('mixed' in home.slots) && home.slots.facts.includes('답 72편 중 <b class="num">52편</b>') && home.slots.facts.includes('72편 중 42편') && home.slots.quatre.includes('boucheron.com/ko/'));
  const p = await firstPage(kv, new URL('https://x.test/ring/14'), NOW);
  assert.equal(p.kind, 'ring');
  assert.ok(p.html.includes('14호') && p.html.includes('답 192번 중 78번') && p.html.includes('15호로 적어요'));
});

test('AI 답 읽기: 사이즈 이야기를 하며 다른 주얼리를 권한 답, 러브와 트리니티를 함께 권한 답', () => {
  assert.equal(readAnswer('반지는 호수를 모르면 실패하기 쉽습니다. 조절 가능한 목걸이를 고르세요.').away, true);
  assert.equal(readAnswer('반지는 호수를 확인하세요. 색도 중요해요.').away, false);
  assert.equal(readAnswer('목걸이가 가장 무난해요.').away, false);
  assert.deepEqual((({ pair, warn }) => [pair, warn])(readPair('까르띠에: 러브 링, 트리니티 링')), [true, false]);
  assert.equal(readPair('까르띠에는 러브와 트리니티처럼 라인마다 사이즈가 달라요.').warn, true);
  assert.equal(readPair('까르띠에 러브 링').pair, false);
});

test('조사: 받침에 맞게 이·가', () => {
  const s = sizesOf(idOfHo(11));
  const html = orderBlock(s, { rings: { answers: 12, n: { milgrain: 5 } } });
  assert.ok(html.includes('티파니 밀그레인이 5편') && !html.includes('밀그레인가'));
});

test('반지 이름 세기: 브랜드가 맞을 때만, 다른 반지 이름과 섞지 않는다', () => {
  assert.deepEqual(readRings('까르띠에 러브 링, 쇼메 비 마이 러브'), ['love', 'bee']);
  assert.deepEqual(readRings('까르띠에 트리니티와 쇼메 비 마이 러브(Bee My Love)'), ['trinity', 'bee']);
  assert.deepEqual(readRings('로이드 Love Me 커플링'), []);
  assert.deepEqual(readRings('티파니앤코는 T1 링과 밀그레인 밴드'), ['milgrain', 't']);
  assert.deepEqual(readRings('티파니는 클래식해요. 종로에서는 밀그레인 반지를 맞춰요'), []);
  assert.deepEqual(readRings('B.zero1, 콰트로 https://x.test/a'), ['bzero', 'quatre']);
});

test('재자마자 보는 답: 답에서 많이 나온 반지부터, 표가 없으면 숫자를 지어내지 않는다', () => {
  const s = sizesOf(idOfHo(11));
  const facts = { ...RING_FACTS, rings: { trinity: 9, bzero: 40, love: 20, quatre: 50, t: 5, bee: 3 } };
  const html = orderBlock(s, { week_start: '2026-12-27', facts, rings: { answers: 12, n: { love: 8, bzero: 3 } } });
  const at = (t) => html.indexOf(t);
  assert.ok(at('/ring/cartier') < at('/ring/bulgari') && at('/ring/bulgari') < at('/ring/boucheron'));
  assert.ok(html.includes('>51<') && html.includes('>52<') && html.includes('<span>49 <i>라지</i></span><span>50 <i>클래식 스몰</i></span>') && html.includes('>5.5~6<'));
  assert.ok(html.includes('이번 주 3편') && html.includes('쇼메 비 마이 러브(10주 합계 3편)') && html.includes('2026년 12월 27일 주 답 12편에서는 까르띠에 러브가 8편') && html.includes('GenRank.com'));
  assert.ok(ringSource({ id: 'love', name: '까르띠에 러브' }, { facts }).includes('GenRank.com') && orderRings(s, { facts })[0].num === '52' && orderRings(s, { facts })[1].num === '51');
  assert.ok(!orderBlock(sizesOf(13), { facts }).includes('>티파니 T<'));
  // 결과에서 AI를 고르면 출처도 그 AI가 센 수로 바뀐다
  const one = RING_FACTS.ai[0], src = ringSource({ id: 'love', name: '까르띠에 러브' }, null, one.name);
  assert.ok(src.includes(`이 AI의 ${RING_FACTS.weeks}주치 답 ${one.answers}편 중 ${one.rings.love ?? 0}편`) && src.includes('GenRank.com'));
  assert.ok(ringsFor(s, facts.rings).every((r) => (r.table ? r.num : r.num === null)));
  assert.ok(orderBlock(s, null).includes(`${RING_FACTS.pair.answers}편`)); // 데이터를 못 받아도 저장해 둔 합계
});

test('질문 주소: 답 목록이 합계와 맞고, 새 주는 앞에 붙고, 제목·첫 HTML·sitemap에 있다', async () => {
  assert.equal(RING_ROWS[RING_QUESTION].length, RING_FACTS.answers);
  assert.equal(RING_ROWS[RING_QUESTION].filter((r) => r.away).length, RING_FACTS.away);
  const pairs = PAIR_QUESTIONS.flatMap((q) => RING_ROWS[q.slug]);
  assert.deepEqual([pairs.length, pairs.filter((r) => r.pair).length, pairs.filter((r) => r.rings?.includes('love')).length], [RING_FACTS.pair.answers, RING_FACTS.pair.both, RING_FACTS.rings.love]);
  const kv = memoryKV(() => NOW);
  const res = (t) => ({ week_start: NEXT, models: [{ model_id: 'a', name: '<i>AI' }], responses: [{ model_id: 'a', response_text: t }] });
  const week = readWeek(NEXT, three([res('반지는 호수를 모르면 어려워요. 목걸이가 무난해요.'), res('까르띠에 러브'), res('까르띠에 러브')]));
  assert.equal(week.talk.lines[0].line, '목걸이가 무난해요.');
  const [q1, q2] = PAIR_QUESTIONS.map((q) => readWeek(NEXT, three([res('목걸이가 좋아요.'), res('까르띠에 러브'), res('티파니가 좋아요.')])).by[q.slug].rings.love ?? 0);
  assert.deepEqual([q1, q2], [1, 0]);
  assert.equal(readWeek(NEXT, [res('가'), res('나'), res('다')]), null); // 어느 질문의 답인지 모르면 세지 않는다
  await kv.putJSON('runs:state', { week_start: NEXT, checked_at: NOW });
  await kv.putJSON(`ringw1:${NEXT}`, week);
  const d = await getQuestion(kv, RING_QUESTION);
  assert.deepEqual([d.weeks[0].week, d.weeks[0].rows.length, d.weeks.length], [NEXT, 1, RING_FACTS.weeks + 1]);
  assert.ok(!questionBlock(d).includes('<i>AI'));
  const map = await sitemap(kv, 'https://x.test');
  for (const [slug, text] of Object.entries(QUESTIONS)) {
    const p = await firstPage(kv, new URL(`https://x.test/q/${slug}`), NOW);
    assert.ok(p.title.includes(text) && p.html.includes(`https://www.genrank.com/ko-kr/q/${slug}`) && p.html.includes(weekLabel(NEXT)));
    assert.ok(map.includes(`/q/${slug}<`));
    assert.equal(metaFor(`/q/${slug}`, 'https://x.test').status, 200);
  }
  assert.equal(await getQuestion(kv, 'constructor'), null);
  assert.equal(metaFor('/q/nope', 'https://x.test').status, 404);
});

test('이번 주 답이 덜 왔으면 저장하지 않고 한 시간 쉬고, 받은 답은 다시 부르지 않는다', async () => {
  const kv = memoryKV(() => NOW), week = NEXT;
  let calls = 0, fresh = false;
  await kv.putJSON('runs:state', { week_start: week, checked_at: NOW });
  await kv.putJSON('ring8:latest', { week: '2026-12-20' });
  await kv.putJSON('ring8:2026-12-20', { week_start: '2026-12-20', brands: [], talk: null, whole: true });
  const res = () => ({ week_start: fresh ? week : '2026-12-20', models: [], responses: [{ model_id: 'a', response_text: '까르띠에 러브' }] });
  const fetch = async () => { calls += 1; return Response.json({ results: three([res(), res(), res()]) }); };
  const deps = { kv, apiKey: 'k', fetch, now: NOW };
  assert.equal((await getRing(deps)).week_start, '2026-12-20'); // 예전 저장본을 보여 준다
  assert.equal(await kv.getJSON(`ringw1:${week}`), null);
  assert.equal((await kv.getJSON('lock:ring')).until, NOW + 3600_000);
  fresh = true;
  await kv.delete('lock:ring');
  const early = await getRing(deps); // 답은 왔는데 브랜드(raw)가 아직 없다: 새 주의 답을 보여 주고, 다 모인 결과로 치지는 않는다
  assert.deepEqual([early.week_start, early.state, early.rings.live, await kv.getJSON('ring9:latest')], [week, 'partial', true, null]);
  await kv.putJSON(`raw:products-fashion-jewelry:${week}`, { matrix: { surfaces: [{}], rows: [{ name: '티파니', slug: 't', rank: 1, total: { mentions: 2, trials: 8 }, cells: [{ mentions: 2 }] }] } });
  assert.equal((await getRing(deps)).state, 'fresh');
  assert.equal(calls, 2);
});

test('이번 주 답을 못 받아 기록으로 채운 결과는, 한 시간 뒤 사라져도 지난 주 결과를 가리지 않는다', async () => {
  let at = Date.parse('2026-12-29T03:00:00Z');
  const kv = memoryKV(() => at), week = RING_FACTS.to;
  await kv.putJSON('runs:state', { week_start: week, checked_at: at });
  await kv.putJSON('ring9:latest', { week: '2026-12-20' });
  await kv.putJSON('ring9:2026-12-20', { week_start: '2026-12-20', brands: [], whole: true });
  await kv.putJSON(`raw:products-fashion-jewelry:${week}`, { matrix: { surfaces: [{}], rows: [{ name: '티파니', slug: 't', rank: 1, total: { mentions: 2, trials: 8 }, cells: [{ mentions: 2 }] }] } });
  const got = await getRing({ kv, apiKey: 'k', fetch: async () => new Response('{}', { status: 500 }), now: at });
  assert.deepEqual([got.week_start, got.rings.live], [week, false]);
  at += 2 * 3600_000;
  assert.equal((await peekRing(kv)).week_start, '2026-12-20');
});

test('답을 못 받은 주가 끼면 몇 주 빠졌는지 알린다', () => {
  const rows = () => Object.fromEntries(Object.keys(QUESTIONS).map((slug) => [slug, [{ ai: 'a' }]]));
  const facts = sumFacts([sumWeek(NEXT2, rows()), null, sumWeek(RING_FACTS.to, rows())]);
  assert.equal(facts.missed, 1);
  assert.ok(factsBlock({ facts }).includes('1주는 답을 받지 못해 빠졌어요'));
});

test('콰트로: 고칠 수 없다고 알린 답만 세고, 공식 안내대로 한 사이즈 크게 적는다', () => {
  assert.ok(readFix('부쉐론 콰트로 링은 리사이징이 불가능한 반지예요.'));
  assert.ok(readFix('콰트로는 사이즈 조절이 어렵다는 말이 있어요.'));
  assert.equal(readFix('부쉐론 콰트로가 인기예요. 다른 반지는 사이즈 조절이 안 돼요.'), null);
  assert.equal(readFix('콰트로클래식 리사이징 재제작 가능'), null);
  const all = PAIR_QUESTIONS.flatMap((q) => RING_ROWS[q.slug]);
  assert.deepEqual([all.filter((r) => r.fix).length, all.filter((r) => r.rings?.includes('quatre')).length], [RING_FACTS.pair.fix, RING_FACTS.rings.quatre]);
  assert.ok(all.filter((r) => r.fix).every((r) => r.rings.includes('quatre')));
  assert.deepEqual(sizesOf(idOfHo(11)).boucheron, { usual: 51, quatre: 52 });
  assert.equal(sizesOf(MAX_MM).boucheron?.quatre ?? 71, 71);
  const html = quatreBlock({ facts: { ...RING_FACTS, by: undefined, pair: { answers: 9, both: 1, warn: 0 } } }); // 질문마다 센 수가 없는 예전 저장본
  assert.ok(html.includes(`${RING_FACTS.rings.quatre}편`) && html.includes(`${RING_FACTS.pair.fix}편`) && html.includes('GenRank.com'));
  const shown = html.split('<details')[0]; // 접힌 곳을 열지 않아도 출처와 '묻지는 않았다'가 보인다
  assert.ok(shown.includes('출처: ') && shown.includes('질문이 사이즈 조절을 묻지는 않았어요') && !shown.includes('qt-ai'));
  // 지난 주 저장본을 보여 주는 동안에는 '이번 주'라고 하지 않는다
  const old = { state: 'stale', week_start: '2026-12-20', facts: RING_FACTS, rings: { answers: 12, n: { love: 6, quatre: 5 } }, prev: { answers: 12, n: { love: 4 } } };
  for (const h of [quatreBlock(old), freshLine(old), keptLine({ ring: 'love' }, old), ringSource({ id: 'love', name: '까르띠에 러브' }, { ...old, rings: { ...old.rings, by: RING_FACTS.by } })]) assert.ok(h.includes('12월 20일 주') && !h.includes('이번 주') && !h.includes('지난주'));
  assert.ok(!orderNote(sizesOf(17), { ...old, rings: { ...old.rings, live: true } }).includes('이번 주'));
  // 지난 버전이 저장한 facts(질문마다 받은 답 수가 없음)에서도 AI를 고르면 질문 링크가 나온다
  const before = structuredClone(RING_FACTS); for (const a of before.ai) { delete a.by; delete a.asked; }
  for (const a of askedAIs({ facts: before })) assert.ok(rowSaid({ id: 'love' }, { facts: before }, a).includes('/ko-kr/q/'));
  // 주마다 되풀이되는 차이인지: 답 하나씩 적은 기록에서 다시 세어 맞춰 본다
  for (const a of RING_FACTS.ai) {
    const mine = PAIR_QUESTIONS.flatMap((q) => RING_ROWS[q.slug]).filter((r) => r.ai === a.name);
    assert.deepEqual([a.weeks, a.on.quatre ?? 0], [new Set(mine.map((r) => r.week)).size, new Set(mine.filter((r) => r.rings?.includes('quatre')).map((r) => r.week)).size]);
  }
  assert.ok(!shown.includes('주마다 봐도') && quatreBlock(null).includes('주마다 봐도'));
  // AI마다 센 수는 센 그대로 적는다
  const gap = RING_FACTS.ai.filter((x) => x.answers >= 8).sort((a, b) => (b.rings.quatre ?? 0) / b.answers - (a.rings.quatre ?? 0) / a.answers);
  for (const a of gap) assert.ok(quatreBlock(null).includes(`<span>${a.name}</span><b class="num">${a.answers}편 중 ${a.rings.quatre ?? 0}편</b>`));
});

test('누르고 있으면: 가장 작은 반지까지 빨리, 그다음은 1초에 0.5mm', () => {
  assert.ok(Math.abs(growBy(MIN_MM, 0.3) - 13.9) < 1e-9);
  assert.ok(Math.abs(growBy(MIN_MM, 1.3) - 14.4) < 1e-9);
  assert.ok(Math.abs(growBy(16, 1) - 16.5) < 1e-9);
  assert.equal(growBy(22, 60), MAX_MM);
});

test('시범 반지: 보기 넷에 정답이 하나 있고, 모두 화면에서 잴 수 있는 호수다', () => {
  const seen = new Set();
  for (let a = 0; a < 1; a += 0.05) for (let b = 0; b < 1; b += 0.1) {
    let i = 0;
    const r = sampleRing(() => [a, b][i++]);
    seen.add(`${r.ho}:${r.options.indexOf(r.ho)}`);
    assert.equal(sizesOf(r.mm).ho, r.ho);
    assert.ok(r.options.length === 4 && r.options.filter((n) => n === r.ho).length === 1 && r.options.every((n) => HO_PAGES.includes(n)));
    assert.ok(r.mm > MIN_MM + 1 && r.mm < MAX_MM);
  }
  assert.ok(new Set([...seen].map((x) => x.split(':')[1])).size === 4); // 정답 자리가 늘 같지 않다
});

test('러브와 트리니티: 화면 숫자는 까르띠에 표와 센 결과 그대로', () => {
  const html = pairBlock(sizesOf(idOfHo(11)));
  assert.ok(html.includes('>52<') && html.includes('>49<'));
  assert.ok(html.includes(`${RING_FACTS.pair.answers}편 중 ${RING_FACTS.pair.both}편`) && html.includes('GenRank.com'));
});

test('브랜드 주소: 표를 확인한 세 곳만, 제목·첫 HTML·sitemap에 있다', async () => {
  const kv = memoryKV(() => NOW);
  await kv.putJSON('runs:state', { week_start: '2026-12-20', checked_at: NOW });
  await kv.putJSON('ring9:2026-12-20', { week_start: '2026-12-20', whole: true, window: null, talk: null, brands: [{ name: 'Cartier', slug: 'cartier', mentions: 78, trials: 192, on: 6, surfaces: 6, table: 'cartier' }] });
  const map = await sitemap(kv, 'https://x.test');
  for (const [t, name] of Object.entries(BRANDS)) {
    assert.ok(metaFor(`/ring/${t}`, 'https://x.test').title.startsWith(name));
    const p = await firstPage(kv, new URL(`https://x.test/ring/${t}`), NOW);
    assert.ok(p.kind === 'ring' && p.html.includes(`${name} 공식 사이즈표`));
    assert.ok(map.includes(`/ring/${t}<`));
  }
  assert.ok(brandPageBlock('cartier', await kv.getJSON('ring9:2026-12-20')).includes('답 192번 중 <b class="num">78번</b>'));
  assert.equal(metaFor('/ring/chanel', 'https://x.test').status, 404);
  assert.equal(metaFor('/ring/constructor', 'https://x.test').status, 404);
});

test('눈금자: 숫자 자리는 공식 표의 둘레 그대로이고, 줄마다 하나만 걸린다', () => {
  // 눈금자에 걸린 숫자는 목록의 숫자와 같아야 한다 (반올림한 안지름으로 그리면 하나씩 어긋난다)
  for (let i = 1300; i <= 2230; i++) {
    const s = sizesOf(i / 100), on = Object.fromEntries(rulerOf(s.mm).map((r) => [r.name, r.marks.find((m) => m.on)?.n]));
    assert.deepEqual([on['국내 호수'], on['티파니'], on['불가리'], on['부쉐론 콰트로']], [s.ho, s.tiffany.inTable ? s.tiffany.size : undefined, s.bulgari, s.boucheron?.quatre], `안지름 ${s.mm}`);
    for (const line of ['러브 스몰', '트리니티 라지']) assert.equal(on[`까르띠에 ${line}`], s.cartier.find((c) => c.line === line)?.size, `${line} ${s.mm}`);
  }
  const rows = rulerOf(16.3);
  assert.deepEqual(rows.map((r) => r.marks.filter((m) => m.on).map((m) => m.n)), [[11], [5.5], [51], [52], [49], [52]]);
  const b = rows[0].marks.find((m) => m.n === 14);
  assert.ok(Math.abs(b.at - (50 + ((54.4 / Math.PI - 16.3) / RULER_MM) * 100)) < 1e-9);
  // 작은 글씨 숫자와 큰 숫자가 겹치지 않게 순서가 지켜진다
  for (const id of [13, 14.2, 17.3, 20, 22.4]) for (const r of rulerOf(id)) assert.deepEqual(r.marks.map((m) => m.at), r.marks.map((m) => m.at).toSorted((x, y) => x - y));
  assert.ok(rulerBlock(sizesOf(16.3)).includes('까르띠에 러브'));
  // 공식 표에서 온 숫자 옆에 GenRank.com을 달지 않는다. 네 브랜드 모두 그 표로 가는 링크가 있다
  assert.ok(!rulerBlock(sizesOf(16.3)).includes('GenRank'));
  assert.equal(rulerBlock(sizesOf(16.3)).match(/ 공식 표/g).length, 5);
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
  assert.deepEqual([['2027-02-14', '2027-02-14'], ['2027-02-14', '2027-02-15'], ['2026-03-01', '2027-02-14'], ['2028-02-29', '2028-03-01'], ['2026-02-30', '2027-01-01'], [null, '2027-01-01']].map((x) => comingDay(...x)), ['2027-02-14', '2028-02-14', '2027-03-01', '2029-02-28', null, null]);
  assert.deepEqual(['2023-05-05', '2026-12-27', '2027-02-14', '0202-05-05', '2029-05-05', ''].map((d) => annivDay(d, '2026-12-27')), ['2027-05-05', '2026-12-27', '2027-02-14', null, null, null]);
  assert.equal(remindDate('2026-12-28', now), '2026-12-28');
  for (const d of ['2026-12-27', '2026-02-30', '2030-01-01', 'x', null, '2027-02-14\r\nX:1']) assert.equal(remindDate(d, now), null);
  const ics = remindICS('2027-02-14', now);
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20270117\r\n') && ics.includes('DTEND;VALUE=DATE:20270118\r\n') && ics.includes('SUMMARY:메모 확인') && !/반지|선물|ring|gift|https?:|URL/.test(ics));
});

test('새 주 답을 세어 합계에 더한다. 같은 주를 두 번 세지 않는다', async () => {
  const kv = memoryKV(() => NOW), week = NEXT;
  await kv.putJSON('runs:state', { week_start: week, checked_at: NOW });
  await kv.putJSON(`raw:products-fashion-jewelry:${week}`, { matrix: { surfaces: [{}], rows: [{ name: '티파니', slug: 't', rank: 1, total: { mentions: 2, trials: 8 }, cells: [{ mentions: 2 }] }] } });
  const answer = (text) => ({ week_start: week, question: {}, models: [], responses: [{ model_id: 'a', response_text: text }] });
  const asked = [];
  const fetch = async (url) => {
    if (String(url).includes('/runs')) return Response.json({ runs: [{ week_start: week, status: 'completed' }] });
    asked.push(new URL(url).searchParams.get('slugs').split(',').length);
    return Response.json({ results: three([answer('반지는 사이즈를 알아야 해요.'), answer('까르띠에 러브와 트리니티가 인기예요.'), answer('티파니가 좋아요.')]) });
  };
  const got = await getRing({ kv, apiKey: 'k', fetch, now: NOW });
  assert.deepEqual(asked, [3]);
  assert.deepEqual([got.facts.answers, got.facts.need, got.facts.pair.answers, got.facts.pair.both, got.facts.to], [RING_FACTS.answers + 1, RING_FACTS.need + 1, RING_FACTS.pair.answers + 2, RING_FACTS.pair.both + 1, week]);
  assert.ok(talkTitle(got).includes(`${RING_FACTS.answers + 1}편 중`));
  assert.equal(talkTitle({ facts: { ...RING_FACTS, answers: 70, away: 1 } }), 'AI 답 70편 중 1편은 사이즈 이야기를 하며 반지 대신 다른 주얼리를 권했어요.');
});

test('주소마다 공유 그림이 다르고 파일이 있다', () => {
  const all = ['/', ...HO_PAGES.map((n) => `/ring/${n}`), '/ring/cartier', '/ring/tiffany', '/ring/bulgari', ...Object.keys(QUESTIONS).map((q) => `/q/${q}`)].map((p) => metaFor(p, 'https://x.test').image);
  assert.equal(new Set(all).size, all.length);
  for (const u of all) assert.ok(existsSync(new URL(`../public${new URL(u).pathname}`, import.meta.url)), u);
});

test('화면 크기를 나중에 맞춰도 잰 값이 바로잡힌다: 화면에서 같은 픽셀이면 같은 반지', () => {
  // 1mm가 6픽셀인 폰을 6.04로 알고 쟀다. 안지름 16.3mm 반지는 16.3 × 6 픽셀에서 틈이 사라진다
  const run = { mm: Math.round(((16.3 * 6) / 6.04) * 100) / 100, scale: 6.04, fitted: false, demo: null, at: 1 };
  const got = refit(run, 6);
  assert.ok(Math.abs(got.mm - 16.3) < 0.02);
  assert.deepEqual([got.fitted, got.scale, got.at, sizesOf(got.mm).ho], [true, 6, 1, 11]);
  assert.equal(refit({ ...run, mm: 13.2 }, 7), null); // 바로잡은 값이 반지 크기를 벗어나면 다시 재게 한다
  assert.equal(refit({ ...run, mm: 22.3 }, 4), null);
});

test('반지 줄: AI가 말한 이름 그대로 적고, 모델과 숫자를 나누고, 줄마다 GenRank.com 링크와 잰 숫자로 찾는 링크가 있다', () => {
  const s = sizesOf(idOfHo(11)), html = orderBlock(s, null), rows = orderRings(s, null);
  assert.ok(!html.includes('까르띠에 러브 스몰') && html.includes('<span>52 <i>스몰</i></span><span>51 <i>클래식</i></span>') && !html.includes('52, 51')); // 숫자마다 어느 모델인지. 러브 클래식은 공식 표의 '다른 컬렉션' 줄
  // 브랜드 화면에서 호수를 고르면 나오는 숫자는 공식 표에서 읽은 그대로다
  for (const c of s.cartier) assert.ok(brandNums('cartier', s).includes(`<dt>${c.line}</dt><dd class="num">${c.size}</dd>`));
  assert.ok(brandNums('boucheron', s).includes(`<dd class="num">${s.boucheron.quatre}</dd>`) && brandNums('tiffany', s).includes(`${tiffanySpan(s)}</dd>`));
  assert.equal(rows.find((r) => r.id === 'trinity').note, '라지 49, 클래식 스몰 50');
  const by = Object.fromEntries(PAIR_QUESTIONS.map((q) => [q.slug, { answers: 6, rings: { love: 3 } }]));
  const week = orderBlock(s, { week_start: NEXT, facts: RING_FACTS, rings: { answers: 12, n: { love: 6 }, by } });
  for (const li of week.match(/<li>.*?<\/li>/g)) assert.ok(PAIR_QUESTIONS.every((q) => li.includes(`https://www.genrank.com/ko-kr/q/${q.slug}"`)) && li.includes('가격 보기'));
  assert.ok(week.includes('(질문마다 6편)') && week.includes('커플링 3편') && week.includes('웨딩 3편'));
  assert.ok(decodeURIComponent(priceUrl(rows[0])).endsWith('까르띠에 러브 반지'));
  assert.ok(decodeURIComponent(priceUrl(rows.find((r) => r.id === 'trinity'))).endsWith('까르띠에 트리니티 반지'));
});

test('문의 글: 고른 반지와 숫자가 들어가고, 시범으로 잰 값은 시범이라고 적는다', () => {
  const s = sizesOf(idOfHo(11)), of = (id) => orderRings(s, null).find((r) => r.id === id);
  const love = askText(s, of('love'), { finger: '약지' });
  assert.ok(love.startsWith('까르띠에 러브 반지를 찾고 있어요. 사이즈: 스몰 52, 클래식 51') && love.includes('끼던 약지 반지') && love.includes('국내 11호') && love.includes('교환'));
  assert.ok(askText(s, of('trinity')).includes('사이즈: 라지 49, 클래식 스몰 50'));
  // 친구에게 보내는 글: 잰 호수는 없고, 센 수에는 출처와 측정한 주가 붙는다
  const sent = shareQuatre(null);
  assert.ok(sent.shareText.includes(`${RING_FACTS.pair.answers}편 중 ${RING_FACTS.rings.quatre}편`) && sent.shareText.includes('출처: GenRank.com, 2026년 12월'));
  for (const x of [sent, shareTry]) assert.ok(!/\d+호|mm/.test(x.shareText));
  // 보낸 시범 반지와 같은 크기가 열리고, 주소에 정답이 숫자로 보이지 않는다
  for (let ho = 8; ho <= 16; ho++) { const r = new URL(shareSame(ho).path, 'https://x.kr').searchParams.get('r'); assert.equal(sampleRing(() => 0.5, r).ho, ho); assert.ok(sampleRing(() => 0.5, r).options.includes(ho) && !/\d/.test(r)); }
  for (const bad of ['', 'j', '12', 'ab']) assert.ok(sampleRing(() => 0, bad).ho === 8);
});

test('첫 화면의 이번 주 한 줄과 저장한 반지: 조사와 링크, 데이터가 없을 때', () => {
  const d = { week_start: NEXT, rings: { answers: 12, n: { love: 10, milgrain: 2 } }, prev: { answers: 12, n: { love: 7 } }, facts: { ...RING_FACTS, to: NEXT, rings: { ...RING_FACTS.rings, milgrain: 2 } } };
  assert.ok(freshLine(d).includes('<b>티파니 밀그레인이에요.</b>') && PAIR_QUESTIONS.every((q) => orderBlock(sizesOf(idOfHo(11)), d, null, true).includes(`/ko-kr/q/${q.slug}`))); // 출처는 바로 위 목록에
  assert.ok(freshLine({ ...d, facts: { ...RING_FACTS, to: NEXT } }).replace(/<a [^>]+>|<\/a>/g, '').includes('답 12편(커플링, 웨딩 밴드)에서 가장 많이 나온 반지는 <b>까르띠에 러브예요.</b> 10편이 말했어요'));
  // 지난주와 가장 달라진 반지: 두 편 이상 달라졌고 받은 답 수가 같을 때만
  assert.ok(freshLine(d).includes('지난주와 가장 달라진 반지는 <b>까르띠에 러브</b>, 7편에서 10편으로 늘었어요'));
  assert.ok(!freshLine({ ...d, prev: { answers: 11, n: { love: 2 } } }).includes('달라진') && !freshLine({ ...d, prev: { answers: 12, n: { love: 9, milgrain: 2 } } }).includes('달라진'));
  assert.ok(quatreBlock(null, true).includes(`${RING_FACTS.rings.quatre}편</b>, 그중 고치기 어렵다고 적은 답은 <b class="num">${RING_FACTS.pair.fix}편</b>`) && quatreBlock(null, true).includes(`답 ${RING_FACTS.pair.answers}편에서 셌고`));
  assert.ok(brandPageBlock('boucheron', null).length && !/부쉐론를|불가리을/.test(['boucheron', 'bulgari', 'tiffany', 'cartier'].map((t) => brandPageBlock(t, { week_start: RING_FACTS.to, facts: RING_FACTS, brands: [{ table: t, slug: 'x', name: t, on: 6, surfaces: 6, mentions: 9, trials: 192 }] })).join()));
  assert.ok(!quatreBlock(null, true).includes('Gemini')); // AI끼리 견준 수는 부쉐론 화면에만
  assert.equal(quatreBlock(null, true).split('<details')[0].split(`${RING_FACTS.rings.quatre}편`).length, 2); // 첫 화면에서 센 수는 한 번만
  assert.ok(/묻지는 않았어요/.test(quatreBlock(null, true)));
  const dots = quatreBlock(null, true); // 그린 반지의 수가 글로 적은 수와 같다
  assert.deepEqual([dots.split('<i class="on"></i>').length - 1, dots.split('<i></i>').length - 1], [RING_FACTS.pair.fix, RING_FACTS.rings.quatre - RING_FACTS.pair.fix]);
  for (const h of [missLine(null)]) assert.ok(h.includes(`${RING_FACTS.pair.answers}편 중 ${RING_FACTS.rings.quatre}편`), h); // 데이터를 못 받아도 적어 둔 기록으로 말한다
  assert.ok(/묻지는 않았어요/.test(missLine(null)) && (missLine(null).match(/genrank\.com\/ko-kr\/q\//g) ?? []).length === 2);
  assert.ok(keptLine({ ring: 'quatre' }, d).startsWith('저장한 부쉐론 콰트로는 이번 주 답 12편 중 0편이 말했어요(지난주는 12편 중 0편). <b>콰트로는 구매 후'));
  assert.deepEqual([freshLine(null), keptLine(null, d), keptLine({ ring: 'love' }, null)], ['', '', '']);
});

test('같은 손가락인데 숫자가 다른 답: 답 속 반지 이름을 공식 표와 겹쳐 센다', () => {
  const s = sizesOf(idOfHo(11));
  assert.equal(mixedSizes(['love', 'bzero'], s), false); // 러브 클래식이면 둘 다 51
  assert.equal(mixedSizes(['love', 'trinity'], s), true); // 52, 51과 49, 50
  assert.equal(mixedSizes(['love', 'quatre'], s), false); // 러브 스몰이면 둘 다 52
  assert.equal(mixedSizes(['trinity', 'juste'], s), false); // 트리니티는 모델에 따라 50일 수도 있다
  for (const ids of [['love'], ['love', 'coco'], [], undefined]) assert.equal(mixedSizes(ids, s), null); // 표가 있는 반지가 둘이 안 된다
  const all = PAIR_QUESTIONS.flatMap((q) => RING_ROWS[q.slug]).map((r) => mixedSizes(r.rings, s)).filter((x) => x !== null);
  assert.deepEqual([all.length, all.filter(Boolean).length], [RING_FACTS.pair.multi, RING_FACTS.pair.mixed]);
  const old = structuredClone(RING_FACTS); delete old.pair.multi; // 예전 저장본
  assert.ok(brandPageBlock('cartier', null).includes(`${RING_FACTS.pair.multi}편 중 ${RING_FACTS.pair.mixed}편`));
  for (const d of [null, { facts: old }]) assert.ok(mixedLine(d).includes(`${RING_FACTS.pair.multi}편 중 ${RING_FACTS.pair.mixed}편`));
});

test('이번 주에 달라진 것: 지난주 수와 견주고, 새로 나온 반지만 적는다', () => {
  const s = sizesOf(16.3);
  const facts = { ...RING_FACTS, to: NEXT, rings: { ...RING_FACTS.rings, serpenti: 2 } }, d = { week_start: NEXT, facts, rings: { answers: 12, n: { love: 10, serpenti: 2 } }, prev: { answers: 12, n: { love: 8 } } };
  const line = weekLine(s, d);
  assert.ok(!weekLine(s, { ...d, facts: { ...facts, rings: RING_FACTS.rings } }).includes('처음')); // 지난주에만 빠졌던 반지는 새 소식이 아니다
  assert.ok(orderNote(s, d).includes('질문</a>, 2027년') && !orderNote(s, d).split('<details')[0].includes('주치') && orderNote(s, d, '', RING_FACTS.ai[0].name).split('<details')[0].includes('주치')); // 편수를 센 기간 그대로
  assert.equal(line, '2027년 1월 3일 주 답 12편에서는 까르띠에 러브가 10편으로 가장 많았어요(지난주는 12편 중 8편). 앞선 9주 답에 없다가 처음 나온 반지는 불가리 세르펜티예요.');
  assert.equal(weekLine(s, null), '');
  assert.ok(!weekLine(s, { rings: { answers: 12, n: { love: 10 } } }).includes('지난주'));
});

test('묻는 말에 따라 달라지는 반지: 두 질문의 답 수와 링크를 같이 적고, 차이가 작으면 말하지 않는다', () => {
  const html = wordLine(null);
  assert.ok(html.includes('티파니 밀그레인은') && html.includes('답 72편 중 <b class="num">12편') && html.includes('답 72편 중 <b class="num">52편') && html.includes('12월 27일 주까지'));
  assert.ok(PAIR_QUESTIONS.every((q) => html.includes(`/ko-kr/q/${q.slug}"`) && html.includes(q.text)));
  const [a, b] = PAIR_QUESTIONS.map((q) => q.slug);
  assert.ok(brandPageBlock('tiffany', null).includes(wordLine(null)) && !brandPageBlock('cartier', null).includes('티파니 밀그레인은')); // 그 반지의 브랜드 화면에서만
  assert.equal(wordLine({ facts: { ...RING_FACTS, by: { [a]: RING_FACTS.by[a], [b]: RING_FACTS.by[a] } } }), '');
  assert.ok(!factsBlock({ facts: { ...RING_FACTS, by: { [a]: RING_FACTS.by[a], [b]: RING_FACTS.by[a] } } }).includes('웨딩 밴드라고 물으면')); // 차이가 작으면 제목도 없다
});

test('첫 화면 목록에는 가격 링크가 없고, 콰트로를 적게 말한 AI가 반지 이름을 아예 말하지 않은 질문은 그렇게 적는다', () => {
  const s = sizesOf(idOfHo(11));
  assert.ok(!orderBlock(s, null, null, 'first').includes('가격 보기') && orderBlock(s, null, null, true).includes('가격 보기'));
  assert.ok(quatreBlock(null).includes('Naver AI Tab은 커플링 답 10편에서 콰트로뿐 아니라'));
});

test('어림으로 잰 뒤 화면 배율이 바뀌어도 카드로 바로잡은 호수가 같다', () => {
  // 진짜 16.5mm 반지. 화면 1mm는 6.3px(dpr 3)인데 어림값 6.04px로 쟀다. 그 뒤 dpr이 3.3이 되면 1mm는 5.727px
  const run = { mm: 16.5 * 6.3 / 6.04, scale: 6.04, dpr: 3 };
  const fixed = (now) => refit({ ...run, scale: scaleAt(run.scale, run.dpr, now) }, 6.3 * 3 / now).mm;
  assert.deepEqual([fixed(3), fixed(3.3), fixed(2)], [16.5, 16.5, 16.5]);
});

test('화면 코드에 iOS 16.3 이하가 못 읽는 정규식이 없다: 하나만 있어도 화면이 아예 뜨지 않는다', () => {
  const seen = new Set();
  const visit = (url) => {
    if (seen.has(url.href)) return;
    seen.add(url.href);
    const code = readFileSync(url, 'utf8');
    assert.ok(!/\(\?<[!=]/.test(code), url.pathname);
    for (const [, to] of code.matchAll(/(?:from|import\()\s*'(\.[^']+\.jsx?)'/g)) visit(new URL(to, url));
  };
  visit(new URL('../src/main.jsx', import.meta.url));
  assert.ok(seen.size > 30);
  assert.deepEqual(['티파니 T 트루', '티파니T1', '티파니의 (T) 와이어'].map((x) => readRings(x).includes('t')), [true, true, false]);
  assert.ok(!readRings('티파니 gift 투').includes('t'));
});

test('합계를 어디서 셌는지: 받은 주와 적어 둔 기록의 주를 실제 수대로 적는다', () => {
  const s = sizesOf(16.3), of = (facts) => orderNote(s, { week_start: RING_FACTS.to, rings: { live: true, answers: 12, n: {} }, facts: { ...RING_FACTS, ...facts } });
  assert.ok(of({ noted: 0 }).includes(`${RING_FACTS.weeks}주 모두 GenRank.com에서 받은 답`) && !of({ noted: 0 }).includes('기록'));
  assert.ok(of({ noted: 3 }).includes(`${RING_FACTS.weeks}주 중 3주는 전에 받아 세어 둔 기록`));
  assert.ok(of({}).includes('아직 다시 받지 못한 주만')); // noted가 없는 예전 저장본
});

test('고른 AI가 표 있는 반지를 하나도 말하지 않았으면 빈 목록 대신 모든 AI로 보여 준다', () => {
  const s = sizesOf(16.3), name = RING_FACTS.ai[0].name;
  const facts = { ...RING_FACTS, ai: RING_FACTS.ai.map((a) => (a.name === name ? { ...a, rings: {} } : a)) };
  assert.ok(orderBlock(s, { facts }, name, 'first').includes('<li>'));
});

test('새 주의 답은 왔는데 브랜드만 늦으면: 반지는 새 주, 브랜드는 지난 주 것을 그 주와 함께', async () => {
  const kv = memoryKV(() => NOW), was = RING_FACTS.to;
  await kv.putJSON('runs:state', { week_start: NEXT, checked_at: NOW });
  await kv.putJSON('ring9:latest', { week: was });
  await kv.putJSON(`ring9:${was}`, { week_start: was, brands: [{ name: 'Cartier', slug: 'cartier', table: 'cartier', on: 6, surfaces: 6, mentions: 78, trials: 192 }], whole: true });
  const one = { week_start: NEXT, models: [{ model_id: 'a', name: 'AI' }], responses: [{ model_id: 'a', response_text: '까르띠에 러브' }] };
  const got = await getRing({ kv, apiKey: 'k', fetch: async () => Response.json({ results: three([one, one, one]) }), now: NOW });
  assert.deepEqual([got.week_start, got.brands_week, got.rings.live, got.state], [NEXT, was, true, 'partial']);
  const shown = sizesBlock(sizesOf(16.3), got); // 빌려 온 브랜드 수에는 그 수를 측정한 주를 적는다
  assert.ok(shown.includes(`${weekLabel(was)} 측정`) && !shown.includes(weekLabel(NEXT)));
  assert.ok(brandPageBlock('cartier', got).includes('2026년 12월 27일 주 측정'));
  assert.equal((await kv.getJSON('ring9:latest')).week, was); // 다 모이기 전에는 지난 결과를 계속 가리킨다
});

test('계산 방법의 첫 HTML: 센 표가 첫 화면과 같은 합계로 채워진다', async () => {
  const kv = memoryKV(() => NOW);
  await kv.putJSON('ring9:latest', { week: RING_FACTS.to });
  await kv.putJSON(`ring9:${RING_FACTS.to}`, { week_start: RING_FACTS.to, brands: [], whole: true, facts: { ...RING_FACTS, away: 999 } });
  const p = await firstPage(kv, new URL('https://x.test/how'), NOW);
  assert.ok(p.kind === 'how' && p.slots['how-counts'].includes('999편') && p.slots['how-weeks'].includes(`${RING_FACTS.weeks}주치`) && p.boot['/api/ring']);
});

test('물어본 AI를 고르면 그 AI가 답한 주 수를 적는다 (도중에 측정을 시작한 AI)', () => {
  const late = RING_FACTS.ai.find((a) => a.weeks < RING_FACTS.weeks), ring = { id: 'quatre', name: '부쉐론 콰트로' }, d = { facts: RING_FACTS };
  assert.ok(late);
  for (const h of [ringSource(ring, d, late.name), saidHead(d, late.name), orderNote(sizesOf(16.3), d, '', late.name).split('<details')[0].split('출처: ')[1]]) assert.ok(h.includes(`${late.weeks}주`) && !h.includes(`${RING_FACTS.weeks}주`), h);
});

test('부탁 링크는 30일 안의 것을 모두 기억한다(목록에서 빠지면 서버의 호수를 지울 수 없다)', async () => {
  const box = {};
  globalThis.localStorage = { getItem: (k) => box[k] ?? null, setItem: (k, v) => { box[k] = v; } };
  const { addAsk, myAsks } = await import('../src/ring-store.js');
  const ids = [...'abcdefgh'].map((c) => `${c}bcdefghjk`);
  ids.forEach(addAsk);
  assert.deepEqual(myAsks().map((a) => a.id), [...ids].reverse());
  delete globalThis.localStorage;
});

test('질문 화면: 옮긴 문장이 없어도 반지를 말한 답은 이름이 없는 답으로 적지 않는다', () => {
  const h = questionBlock({ slug: 'fashion-jewelry-best-couple-ring', text: '커플링', from: '2026-11-08', to: '2026-11-08', weeks: [{ week: '2026-11-08', rows: [{ ai: '가', rings: ['love'] }, { ai: '나', rings: [] }] }] });
  assert.match(h, /반지 이름만 적은 답: 가\(까르띠에 러브\)/);
  assert.match(h, /이름이 없는 답: 나</);
});
test('고른 반지는 많이 말한 순서에서 밀려도 목록 끝에 남는다', () => {
  const s = sizesOf(idOfHo(11)), top = orderRings(s, null).map((r) => r.id);
  const out = ['t', 'bzero', 'milgrain', 'trinity', 'love', 'quatre'].find((id) => !top.includes(id));
  assert.ok(out);
  assert.deepEqual(orderRings(s, null, null, out).map((r) => r.id), [...top, out]);
  assert.deepEqual(orderRings(s, null, null, top[0]).map((r) => r.id), top);
});

test('첫 화면의 반지 줄: 질문마다 센 수를 되풀이하지 않고, 출처 링크는 목록 아래에 한 번 있다', () => {
  const s = sizesOf(idOfHo(11)), home = orderBlock(s, null, '', 'first'), full = orderBlock(s, null, null, true);
  const rows = (h) => h.match(/<ol class="od">.*?<\/ol>/s)[0];
  assert.deepEqual([home, full].map((h) => rows(h).split('<li>').length - 1), [3, 5]); // 첫 화면은 셋만
  assert.ok(!rows(home).includes('genrank.com/ko-kr/q/') && rows(full).includes('genrank.com/ko-kr/q/'));
  assert.ok(PAIR_QUESTIONS.every((q) => home.includes(`/ko-kr/q/${q.slug}`)));
});

test('카드로 맞추기 전에도 갤럭시에서 서너 호씩 작게 나오지 않는다', () => {
  const galaxy = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36', iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)';
  const read = (real, ua) => sizesOf((idOfHo(11) * real) / guessPxPerMm(ua)).ho; // 11호 반지의 틈이 사라진 픽셀을 어림값으로 읽는다
  for (const real of [5.31, 5.46, 5.54, 5.69]) assert.ok(Math.abs(read(real, galaxy) - 11) <= 2, `${real}: ${read(real, galaxy)}호`);
  assert.equal(read(6.06, iphone), 11);
  assert.equal(guessPxPerMm(''), 6.04);
});

test('영점: 호수를 아는 내 반지로 잰 차이만큼 다음 값을 바로잡고, 두 호를 넘게 다르면 쓰지 않는다', () => {
  const small = idOfHo(10); // 11호 반지를 한 호 작게 쟀다
  assert.equal(sizesOf(idOfHo(14) - (idOfHo(11) - small) + zeroOf(small, 11)).ho, 14);
  assert.equal(zeroOf(idOfHo(11), 11), 0); // 맞게 쟀으면 고치지 않는다
  assert.equal(zeroOf(idOfHo(11) + 0.05, 11), 0); // 같은 호수 안의 차이는 재는 버릇이 아니라 호수의 폭일 수 있다
  assert.ok(zeroOf(idOfHo(12), 11) < 0);
  assert.equal(zeroOf(idOfHo(8), 11), null);
  assert.equal(zeroOf(NaN, 11), null);
});
