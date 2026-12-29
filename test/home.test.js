import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chanceText, sameBrandChance } from '../lib/odds.js';
import { LUNAR, upcoming } from '../lib/dates.js';
import { getHome, homeKind, peekHome } from '../lib/home.js';
import { changesBlock, datesList, datesSource, featured, heroSource, oddsResult } from '../lib/home-html.js';
import { firstPage } from '../lib/first-html.js';
import { getGroups, weekStartMs } from '../lib/service.js';
import { memoryKV } from '../lib/store.js';
import { CATALOG, catalogBySlug } from '../lib/catalog.js';
import { makeResponses, fakeFetch, WEEK } from './fixtures.js';

const kst = (d) => Date.parse(`${d}T12:00:00+09:00`);

test('둘 이상이 같은 브랜드를 추천받을 가능성: 모든 경우를 세어 본 값과 같다', () => {
  for (const [m, t, n] of [[1, 3, 2], [2, 5, 3], [3, 4, 4]]) {
    let hit = 0;
    for (let i = 0; i < t ** n; i++) { let c = 0; for (let j = 0, x = i; j < n; j++, x = Math.floor(x / t)) if (x % t < m) c++; if (c >= 2) hit++; }
    assert.ok(Math.abs(sameBrandChance(m, t, n) - hit / t ** n) < 1e-12, `${m}/${t} ${n}명`);
  }
  assert.deepEqual([sameBrandChance(0, 10, 4), sameBrandChance(5, 0, 4), sameBrandChance(10, 10, 2), sameBrandChance(5, 10, 1)], [0, 0, 1, 0]);
  assert.deepEqual([0, 0.004, 0.536, 0.995, 1].map(chanceText), ['1% 미만', '1% 미만', '54%', '99% 이상', '99% 이상']);
});

test('다가오는 날: 한국 날짜 기준, 음력 명절은 단기력 달력과 같고 종류는 모두 있는 것', () => {
  assert.deepEqual(upcoming(kst('2026-12-26'), 3).map((o) => [o.name, o.left]), [['새해', 6], ['설날', 43], ['밸런타인데이', 50]]);
  assert.equal(upcoming(Date.parse('2026-12-31T15:30:00Z'), 1)[0].left, 0); // 한국은 이미 1월 1일
  const f = new Intl.DateTimeFormat('en-u-ca-dangi', { month: 'numeric', day: 'numeric', timeZone: 'Asia/Seoul' });
  for (const d of LUNAR.seollal) assert.equal(f.format(kst(d)), '1/1', d);
  for (const d of LUNAR.chuseok) assert.equal(f.format(kst(d)), '8/15', d);
  for (const o of upcoming(kst('2026-12-26'), 10)) for (const s of o.slugs) assert.ok(catalogBySlug(s), s);
});

async function ready(all = false) {
  let now = weekStartMs(WEEK) + 26 * 3600_000;
  const kv = memoryKV(() => now);
  const fetch = fakeFetch({ responses: makeResponses() });
  const deps = { kv, apiKey: 'k', fetch, now };
  for (const c of all ? CATALOG : [catalogBySlug('chocolate')]) await getGroups(deps, c.key);
  return { deps, kv, now, fetch };
}

test('첫 화면 결과: 저장된 응답의 개수 그대로, 순위 데이터는 새로 부르지 않는다', async () => {
  const { deps, kv, fetch } = await ready();
  const before = fetch.calls.filter((c) => c.name !== 'runs').length;
  const home = await getHome(deps);
  assert.equal(fetch.calls.filter((c) => c.name !== 'runs').length, before);
  const raw = await kv.getJSON(`raw:products-food-chocolate:${WEEK}`);
  const max = Math.max(...raw.matrix.rows.map((r) => r.total.mentions));
  const k = home.kinds[0];
  assert.deepEqual([home.state, home.kinds.length, home.waiting, k.top.mentions, k.trials], ['partial', 1, CATALOG.length - 1, max, 192]);
  for (const a of k.alts) assert.ok(a.on <= k.surfaces - 2 && a.mentions < k.top.mentions);
  assert.equal(homeKind(CATALOG[0], { matrix: { rows: [] } }), null);
});

test('새 주가 덜 모였으면 다 모인 지난 주를 보여 주고, 다 모이면 새 주로 바뀐다', async () => {
  const { deps, kv } = await ready(true);
  assert.equal((await getHome(deps)).state, 'fresh');
  const next = '2026-12-27';
  await kv.putJSON('runs:state', { week_start: next, checked_at: deps.now });
  assert.deepEqual([(await peekHome(kv)).week_start, (await peekHome(kv)).state], [WEEK, 'stale']);
  await kv.putJSON(`home3:${next}`, { week_start: next, kinds: [], waiting: 5 });
  assert.equal((await getHome(deps)).week_start, WEEK);
  await kv.putJSON(`home3:${next}`, { week_start: next, kinds: [], waiting: 0 });
  assert.equal((await getHome(deps)).week_start, next);
});

test('키 이름을 바꾸기 전에 저장한 지난 주도 보여 준다 (일요일에 배포해도 비지 않게)', async () => {
  const kv = memoryKV(() => 0);
  await kv.putJSON('runs:state', { week_start: '2027-01-03', checked_at: 0 });
  await kv.putJSON('home1:latest', { week: WEEK });
  await kv.putJSON(`home1:${WEEK}`, { week_start: WEEK, kinds: [], waiting: 0 });
  assert.deepEqual([(await peekHome(kv)).week_start, (await peekHome(kv)).state], [WEEK, 'stale']);
});

test('첫 HTML: 첫 화면에 실제 결과·출처·측정 주가 들어 있고 브랜드 이름은 글자로만 들어간다', async () => {
  const { deps, kv, now } = await ready(true);
  assert.equal((await firstPage(kv, new URL('https://x.test/gifts'), now)).slots, undefined);
  const home = await getHome(deps);
  const p = await firstPage(kv, new URL('https://x.test/gifts'), now);
  const k = featured(home, now);
  assert.ok(p.slots.odds.includes(k.top.name) && p.slots.odds.includes(`${k.trials}번 중 ${k.top.mentions}번`));
  assert.ok(p.slots['odds-src'].includes('GenRank.com') && p.slots['odds-src'].includes('2026년 12월 20일 주'));
  assert.ok(p.slots.dates.includes('설날') && p.slots.changes.includes('지난주') === false);
  const bad = { ...k, top: { ...k.top, name: '<img src=x>' }, alts: [{ ...k.top, name: '"><script>' }], change: { top: { from: '<b>', to: '<i>' }, entered: [], entered_n: 0 } };
  assert.match(heroSource(home, home.kinds[0]), /genrank\.com\/ko-kr\/.+ 주 측정/); // 첫 숫자 옆에도 출처와 주
  assert.ok((datesSource(home, now).match(/ko-kr\/c\//g) ?? []).length >= 3); // 종류마다 그 GenRank.com 페이지
  const html = oddsResult(bad) + changesBlock({ ...home, kinds: [bad] }) + datesList(home, now);
  assert.ok(!/<img|<script|<i>/.test(html));
});
