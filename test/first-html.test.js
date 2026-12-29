import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootJSON, firstPage, plainPage, sitemap } from '../lib/first-html.js';
import { getGroups, weekStartMs } from '../lib/service.js';
import { getPicks } from '../lib/picks.js';
import { getOverview } from '../lib/overview.js';
import { homeKind } from '../lib/home.js';
import { memoryKV } from '../lib/store.js';
import { CATALOG } from '../lib/catalog.js';
import { makeResponses, fakeFetch, WEEK } from './fixtures.js';

const KEY = 'products-food-chocolate';
const O = 'https://x.test';
async function ready() {
  const now = weekStartMs(WEEK) + 26 * 3600_000;
  const kv = memoryKV(() => now);
  const fetch = fakeFetch({ responses: makeResponses() });
  const g = await getGroups({ kv, apiKey: 'k', fetch, now }, KEY);
  return { kv, now, g, fetch, calls: fetch.calls.length };
}

test('첫 HTML: 화면과 같은 숫자·측정 주·출처 링크가 들어 있고 GenRank.com을 부르지 않는다', async () => {
  const { kv, now, g, fetch, calls } = await ready();
  const p = await firstPage(kv, new URL(`${O}/c/chocolate`), now);
  const top = g.safe[0];
  assert.match(p.html, /<h1>초콜릿 선물, 겹칠까\?<\/h1>/);
  assert.ok(p.html.includes(`${top.name}`) && p.html.includes(`${top.coverage.surfaces_on}곳`));
  assert.ok(p.html.includes('2026년 12월 20일 주 측정'));
  assert.ok(p.html.includes(`https://www.genrank.com/ko-kr/c/${KEY}`) && p.html.includes(`https://www.genrank.com/ko-kr/e/${top.slug}`));
  assert.match(p.html, /출처: <a [^>]+>GenRank\.com<\/a>/);
  for (const b of [...g.safe, ...g.rising, ...g.hidden]) assert.ok(p.html.includes(b.name), b.name);
  assert.deepEqual(p.boot[`/api/groups/${KEY}`].safe, g.safe);
  assert.equal(fetch.calls.length, calls);
});

test('꽃집 주소: 지역 목록에 없으면 없는 페이지, 목록을 아직 못 받았으면 그대로 연다', async () => {
  const kv = memoryKV(() => 0);
  const at = (p) => firstPage(kv, new URL(`${O}${p}`), 0);
  assert.ok(!(await at('/local/nope')).missing);
  await kv.putJSON('reg1:latest', { week: WEEK });
  await kv.putJSON(`reg1:${WEEK}`, { week: WEEK, count: 1, groups: [{ sido: '서울', items: [{ slug: 'seoul-mapo', name: '마포구', label: '서울 마포구' }] }] });
  assert.ok((await at('/local/nope')).missing);
  assert.match((await at('/local/seoul-mapo')).html, /서울 마포구/);
  assert.ok((await at('/local')).boot['/api/local'].groups.length); // React가 이어받아 본문이 사라졌다 나오지 않게
});

test('첫 HTML: 브랜드 주소는 순위 안 브랜드만 제목이 바뀌고, 이상한 값은 무시', async () => {
  const { kv, now, g } = await ready();
  const ok = await firstPage(kv, new URL(`${O}/c/chocolate?b=${g.safe[0].slug}`), now);
  assert.ok(ok.title.startsWith(g.safe[0].name));
  assert.equal(ok.query, `?b=${g.safe[0].slug}`);
  for (const b of ['nope', '%3Cscript%3Ealert(1)%3C/script%3E', '']) {
    const p = await firstPage(kv, new URL(`${O}/c/chocolate?b=${b}`), now);
    assert.equal(p.title, undefined);
    assert.ok(!p.html.includes('alert(1)'));
  }
});

test('저장된 데이터가 없어도 제목은 나오고, 데이터 JSON은 태그를 닫을 수 없다', async () => {
  const p = await firstPage(memoryKV(), new URL(`${O}/c/coffee`), Date.now());
  assert.match(p.html, /커피 선물, 겹칠까\?/);
  assert.match(p.html, /genrank\.com\/ko-kr\/c\/products-food-coffee/);
  assert.deepEqual(p.boot, {});
  assert.ok(!bootJSON({ a: '</script><b>' }).includes('<'));
  assert.equal((await firstPage(memoryKV(), new URL(`${O}/room/aaaaaaaaaa`), Date.now())).html, '');
});

test('sitemap: 모든 종류와 카드에 오른 브랜드만, 순위 전체는 넣지 않는다', async () => {
  const { kv, g } = await ready();
  const xml = await sitemap(kv, O);
  for (const c of CATALOG) assert.ok(xml.includes(`<loc>${O}/c/${c.slug}</loc>`), c.slug);
  const cards = new Set([...g.safe, ...g.rising, ...g.hidden].map((b) => b.slug));
  assert.equal((xml.match(/\?b=/g) ?? []).length, cards.size);
  assert.ok(!xml.includes('/room/'));
});

test('카드에서 뺀 브랜드도 "가장 많이 나온", "가장 흔한" 문장에서는 사실대로 나온다', async () => {
  const { kv, now, g } = await ready();
  const top = g.safe[0];
  const p = await getPicks({ kv, now, apiKey: 'k', fetch: () => { throw new Error('no'); } }, KEY, { [KEY]: new Set([top.id]) });
  assert.ok(!p.brands.some((b) => b.id === top.id)); // 고르는 목록에서는 빠짐
  const raw = await kv.getJSON(`raw:${KEY}:${WEEK}`);
  for (const a of p.by_ai) {
    const max = Math.max(...raw.matrix.rows.map((r) => r.cells.find((c) => c.model_id === a.model_id)?.mentions ?? 0));
    assert.equal(a.mentions, max);
  }
  // 설 특집과 첫 화면(/gifts)은 '가장 많이 나온 브랜드'를 같은 기준(센 수)으로 말한다
  const most = (await getOverview({ kv, now })).kinds[0].top;
  assert.equal(most.mentions, Math.max(...raw.matrix.rows.map((r) => r.total.mentions)));
  assert.equal(most.name, homeKind(CATALOG.find((c) => c.key === KEY), raw).top.name);
});

test('첫 HTML: 1위 브랜드 사진이 있을 때만 사진 자리를 만들고 화면에도 알린다', async () => {
  const { kv, now } = await ready();
  const url = new URL(`${O}/c/chocolate`);
  const on = await firstPage(kv, url, now, Promise.resolve('https://x/a.jpg'));
  const off = await firstPage(kv, url, now, Promise.resolve(null));
  assert.deepEqual([on.html.includes('has-photo'), on.boot.hero, off.html.includes('has-photo'), off.boot.hero], [true, 'photo', false, 'none']);
});

test('저장소를 못 읽어도 반지 화면은 호수표와 출처가 있는 본문을 준다', async () => {
  const at = (p) => plainPage(new URL(`${O}${p}`), Date.now());
  for (const p of ['/ring/11', '/ring/cartier', '/q/jewelry-pieces-make-gifts-ko']) {
    const r = await at(p);
    assert.equal(r.kind, 'ring', p);
    assert.match(r.html, /<h1/, p);
    assert.match(r.html, /genrank\.com/, p);
    assert.deepEqual(r.boot, {}, p); // 화면은 데이터를 직접 새로 받는다
  }
  assert.equal((await at('/local/seoul-gangnam')).missing, undefined); // 목록을 못 읽은 것을 없는 주소로 보지 않는다
  assert.doesNotMatch((await at('/ask/aaaaaaaaaa')).html, /반지/);
});
