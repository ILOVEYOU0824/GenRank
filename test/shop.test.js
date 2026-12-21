import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickProduct, nameParts, shopQuery, plain, buildShopUrl } from '../lib/naver.js';
import { getShop, SHOP_TIMING } from '../lib/shop.js';
import { getGroups, weekStartMs } from '../lib/service.js';
import { memoryKV } from '../lib/store.js';
import { makeResponses, fakeFetch, WEEK, NAMES } from './fixtures.js';

const CAT = 'products-food-chocolate';
const GKEY = ['grk', 'test', '0'.repeat(40)].join('_');
const NAVER = { id: 'naver-test-id', secret: 'naver-test-secret-0000' };
const MONDAY = weekStartMs(WEEK) + 26 * 3600_000;

const item = (title, over = {}) => ({
  title, link: 'https://smartstore.naver.com/x/products/1', image: 'https://shopping-phinf.pstatic.net/a.jpg',
  lprice: '12900', mallName: '테스트몰', brand: '', maker: '', category1: '식품', category2: '과자/베이커리', category3: '초콜릿', ...over,
});

test('브랜드 이름이 들어 있고 분류가 맞는 첫 상품을 고른다', () => {
  const items = [
    item('<b>로이스</b> 립밤', { category1: '화장품/미용', category2: '립케어', category3: '' }), // 분류가 다름
    item('다른 브랜드 초콜릿'), // 이름이 없음
    item('<b>로이스</b> 생초콜릿 마일드 &amp; 비터', { lprice: '23000' }),
  ];
  const p = pickProduct(items, '로이스', ['초콜릿']);
  assert.equal(p.title, '로이스 생초콜릿 마일드 & 비터');
  assert.equal(p.price, 23000);
  assert.equal(pickProduct(items.slice(0, 2), '로이스', ['초콜릿']), null, '맞는 게 없으면 비운다');
});

test('브랜드 필드·괄호 안 이름으로도 맞추고, https가 아니면 버린다', () => {
  assert.deepEqual(nameParts('정관장 (KGC인삼공사 브랜드)').tokens, ['정관장', 'kgc인삼공사']);
  assert.equal(shopQuery('정관장 (KGC인삼공사 브랜드)', '영양제'), '정관장 영양제');
  assert.equal(shopQuery('Lindt 초콜릿', '초콜릿'), 'Lindt 초콜릿', '이미 들어 있으면 붙이지 않음');
  const viaBrand = pickProduct([item('생초콜릿 선물세트', { brand: 'GODIVA' })], 'Godiva', ['초콜릿']);
  assert.ok(viaBrand);
  assert.equal(pickProduct([item('Godiva 트러플', { image: 'http://x.pstatic.net/a.jpg' })], 'Godiva', ['초콜릿']).image, 'https://x.pstatic.net/a.jpg', 'http는 https로');
  assert.equal(pickProduct([item('Godiva 트러플', { image: 'javascript:alert(1)' })], 'Godiva', ['초콜릿']), null);
  assert.equal(pickProduct([item('Godiva 트러플', { productType: '5' })], 'Godiva', ['초콜릿']), null, '중고는 빼기');
  assert.equal(plain('<b>A</b> &lt;B&gt;'), 'A <B>');
});

test('검색 주소는 하나로 고정되고 검색어 길이를 검사한다', () => {
  const u = buildShopUrl('로이스 초콜릿');
  assert.equal(u.origin + u.pathname, 'https://openapi.naver.com/v1/search/shop.json');
  assert.equal(u.searchParams.get('exclude'), 'used:rental:cbshop');
  assert.throws(() => buildShopUrl(''), /검색어/);
  assert.throws(() => buildShopUrl('x'.repeat(101)), /검색어/);
});

// 가짜 fetch: GenRank.com은 fixtures, 네이버는 검색어 그대로 상품 이름을 돌려줌
function setup({ naverStatus = 200, naver = NAVER } = {}) {
  let now = MONDAY;
  const kv = memoryKV(() => now);
  const genrank = fakeFetch({ responses: makeResponses() });
  const naverCalls = [];
  const fetch = async (url, init) => {
    const u = new URL(url);
    if (u.hostname !== 'openapi.naver.com') return genrank(url, init);
    naverCalls.push({ q: u.searchParams.get('query'), headers: init.headers });
    if (naverStatus !== 200) return new Response(JSON.stringify({ errorMessage: 'x', errorCode: '024' }), { status: naverStatus });
    const brand = u.searchParams.get('query').split(' ')[0];
    return Response.json({ items: [item(`${brand} 선물세트`)] });
  };
  const deps = () => ({ kv, apiKey: GKEY, naver, fetch, now });
  return { kv, deps, naverCalls, genrank, tick: (ms) => { now += ms; } };
}

test('카드 브랜드마다 한 번씩 찾고, 같은 주에는 캐시에서 준다', async () => {
  const s = setup();
  const g = await getGroups(s.deps(), CAT);
  const ids = new Set([...g.safe, ...g.rising, ...g.hidden].map((c) => c.id));
  const a = await getShop(s.deps(), CAT);
  assert.equal(a.available, true);
  assert.equal(s.naverCalls.length, ids.size);
  assert.deepEqual(new Set(Object.keys(a.items)), ids);
  const first = a.items[g.safe[0].id];
  assert.equal(first.product.title, `${g.safe[0].name} 선물세트`);
  assert.match(first.search_url, /^https:\/\/search\.shopping\.naver\.com\/search\/all\?query=/);
  assert.equal(s.naverCalls[0].headers['X-Naver-Client-Id'], NAVER.id);

  const genrankBefore = s.genrank.calls.length;
  const b = await getShop(s.deps(), CAT);
  assert.equal(s.naverCalls.length, ids.size, '두 번째는 네이버 호출 없음');
  assert.equal(s.genrank.calls.length, genrankBefore, 'GenRank.com 호출도 없음');
  assert.deepEqual(b.items, a.items);
  assert.ok(!JSON.stringify(b).includes(NAVER.secret) && !JSON.stringify(b).includes(NAMES[0] + '\u0000'));
});

test('네이버 키가 없으면 부르지 않고 available:false', async () => {
  const s = setup({ naver: {} });
  const r = await getShop(s.deps(), CAT);
  assert.deepEqual([r.available, r.reason], [false, 'NO_KEY']);
  assert.equal(s.naverCalls.length, 0);
});

test('키 오류면 6시간 쉬고, 그동안 다시 부르지 않는다. 오류에 키가 없다', async () => {
  const s = setup({ naverStatus: 401 });
  const r = await getShop(s.deps(), CAT);
  assert.deepEqual([r.available, r.reason], [false, 'NAVER_AUTH']);
  const calls = s.naverCalls.length;
  assert.ok(calls <= SHOP_TIMING.concurrency, '첫 오류 뒤로는 더 부르지 않음');
  assert.ok(!JSON.stringify(r).includes(NAVER.secret));
  s.tick(3600_000);
  await getShop(s.deps(), CAT);
  assert.equal(s.naverCalls.length, calls);
});

test('없는 선물 종류는 404', async () => {
  const s = setup();
  await assert.rejects(getShop(s.deps(), 'services-health-dental'), { status: 404 });
});
