import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchCategories, categoryInfo, matchLocal, takeNewCategorySlot, DAILY_CAP, cleanQuery, isSundayKst } from '../lib/categories.js';
import { buildUrl } from '../lib/genrank.js';
import { shopHintFrom } from '../lib/catalog.js';
import { metaFor } from '../lib/meta.js';
import { memoryKV } from '../lib/store.js';

const GKEY = ['grk', 'test', '0'.repeat(40)].join('_');
const MONDAY = Date.UTC(2026, 11, 21, 3); // 2026-12-21 월 12:00 KST
const SUNDAY = Date.UTC(2026, 11, 20, 3);

const LIST = [
  { key: 'products', name_ko: '상품', level: 1, parent_key: null, brands: 9000 },
  { key: 'products-electronics', name_ko: '전자기기', level: 2, parent_key: 'products', brands: 3000 },
  { key: 'products-electronics-audio', name_ko: '오디오 및 헤드폰', name_en: 'Audio & Headphones', level: 3, parent_key: 'products-electronics', brands: 410 },
  { key: 'products-electronics-smartphones', name_ko: '스마트폰 및 태블릿', level: 3, parent_key: 'products-electronics', brands: 300 },
  { key: 'products-home-kitchen', name_ko: '소형 주방가전', level: 3, parent_key: 'products', brands: 200 },
  { key: 'products-tiny', name_ko: '이어폰 케이스', level: 3, parent_key: 'products', brands: 3 },
  { key: 'people-singers', name_ko: '가수', level: 2, parent_key: 'people', brands: 500 },
];

function api(handlers) {
  const calls = [];
  const fetch = async (url) => {
    const u = new URL(url);
    calls.push(u);
    const body = handlers(u);
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  return { fetch, calls };
}
const listBody = () => ({ meta: {}, total: LIST.length, categories: LIST });

test('categories 엔드포인트는 q·limit만, 카테고리 key는 상품 모양만 허용', () => {
  assert.equal(buildUrl('categories', { params: { q: '텀블러', limit: 30 } }).searchParams.get('language'), 'ko');
  assert.throws(() => buildUrl('categories', { params: { q: 'a' } }), /파라미터/);
  assert.throws(() => buildUrl('categories', { params: { offset: 5 } }), /파라미터/);
  assert.throws(() => buildUrl('rankings', { key: 'people-singers' }), /카테고리/);
  assert.throws(() => buildUrl('rankings', { key: 'products-../x' }), /카테고리/);
  assert.equal(buildUrl('rankings', { key: 'products-electronics-audio', params: { limit: 50 } }).pathname, '/api/v2/categories/products-electronics-audio/rankings');
});

test('이름으로 먼저 찾고, 브랜드가 너무 적은 카테고리와 사람 카테고리는 뺀다', async () => {
  const kv = memoryKV(() => MONDAY);
  const { fetch, calls } = api(() => listBody());
  const r = await searchCategories({ kv, apiKey: GKEY, fetch, now: MONDAY }, '헤드폰');
  assert.equal(r.source, 'list');
  assert.deepEqual(r.items.map((x) => x.key), ['products-electronics-audio']);
  assert.equal(r.items[0].href, '/c/products-electronics-audio');
  assert.equal(r.items[0].parent, '전자기기');
  assert.equal(calls.length, 1, '목록 1건만');
  // 같은 주에 또 찾으면 API 호출 없음
  await searchCategories({ kv, apiKey: GKEY, fetch, now: MONDAY + 3600_000 }, '스마트폰');
  assert.equal(calls.length, 1);
  assert.equal(matchLocal(LIST, '케이스').length, 0, '브랜드 3개짜리는 제외');
  assert.deepEqual(matchLocal(LIST, '무선 이어폰').map((c) => c.key), ['products-electronics-audio'], '흔한 낱말은 카테고리 이름으로');
  assert.equal(matchLocal(LIST, '가수').length, 0, '상품 카테고리만');
});

test('이름에 없으면 GenRank.com 검색, 같은 검색어는 저장해 둔 답', async () => {
  const kv = memoryKV(() => MONDAY);
  const { fetch, calls } = api((u) => (u.searchParams.get('q')
    ? { meta: {}, total: 2, categories: [
      { key: 'products-home-kitchen', match: { kind: 'question', score: 3 } },
      { key: 'people-singers', match: { kind: 'question', score: 2 } },
    ] }
    : listBody()));
  const deps = { kv, apiKey: GKEY, fetch, now: MONDAY };
  const r = await searchCategories(deps, '텀블러');
  assert.equal(r.source, 'search');
  assert.deepEqual(r.items.map((x) => x.key), ['products-home-kitchen'], '상품이 아닌 결과는 버림');
  assert.equal(calls.filter((u) => u.pathname.endsWith('/categories') && u.searchParams.get('q')).length, 1);
  await searchCategories(deps, ' 텀블러 ');
  assert.equal(calls.filter((u) => u.pathname.endsWith('/categories') && u.searchParams.get('q')).length, 1, '두 번째는 캐시');
});

test('하루 검색 상한을 넘으면 GenRank.com을 부르지 않는다 (일요일은 더 적게)', async () => {
  assert.ok(isSundayKst(SUNDAY));
  assert.ok(DAILY_CAP.search(SUNDAY) < DAILY_CAP.search(MONDAY));
  const kv = memoryKV(() => SUNDAY);
  await kv.putJSON('cap:q:2026-12-20', DAILY_CAP.search(SUNDAY));
  const { fetch, calls } = api((u) => (u.searchParams.get('q') ? { categories: [] } : listBody()));
  const r = await searchCategories({ kv, apiKey: GKEY, fetch, now: SUNDAY }, '무언가 특이한 선물');
  assert.equal(r.reason, 'DAILY_CAP');
  assert.equal(calls.filter((u) => u.pathname.endsWith('/categories') && u.searchParams.get('q')).length, 0);
});

test('처음 여는 카테고리는 하루 상한 안에서만', async () => {
  const kv = memoryKV(() => SUNDAY);
  const deps = { kv, now: SUNDAY };
  for (let i = 0; i < DAILY_CAP.newCategory(SUNDAY); i++) assert.equal(await takeNewCategorySlot(deps), true);
  assert.equal(await takeNewCategorySlot(deps), false);
});

test('카테고리 확인: 준비된 8개, 목록에 있는 상품 카테고리, 그 밖은 거절', async () => {
  const kv = memoryKV(() => MONDAY);
  const { fetch } = api(() => listBody());
  const deps = { kv, apiKey: GKEY, fetch, now: MONDAY };
  assert.equal((await categoryInfo(deps, 'products-food-chocolate')).curated, true);
  const a = await categoryInfo(deps, 'products-electronics-audio');
  assert.equal(a.label, '오디오 및 헤드폰');
  assert.equal(a.hint, '전자기기');
  assert.equal(await categoryInfo(deps, 'products-not-real'), null);
  assert.equal(await categoryInfo(deps, 'people-singers'), null);
});

test('검색어 정리와 쇼핑 검색어 만들기', () => {
  assert.equal(cleanQuery('  무선\n이어폰  '), '무선 이어폰');
  assert.equal(cleanQuery('가'.repeat(50)).length, 30);
  assert.equal(shopHintFrom('스마트폰 및 태블릿'), '스마트폰');
  assert.equal(shopHintFrom('차(티)'), '차');
  assert.equal(shopHintFrom('펜 및 필기구'), '펜');
});

test('직접 검색한 선물 주소도 링크 미리보기가 나온다', () => {
  const m = metaFor('/c/products-electronics-audio', 'https://x.test', '오디오 및 헤드폰');
  assert.equal(m.status, 200);
  assert.match(m.title, /^오디오 및 헤드폰 선물, 겹칠까\?/);
  assert.equal(m.preload, '/api/groups/products-electronics-audio');
  assert.equal(metaFor('/c/people-singers', 'https://x.test').status, 404);
});

test('브랜드 이름이면 그 브랜드가 들어 있는 선물 종류 (뜻만 비슷한 브랜드는 뺀다)', async () => {
  const kv = memoryKV(() => MONDAY);
  const LIST2 = [...LIST, { key: 'services-food', name_ko: '음식 배달 및 밀키트', level: 2, parent_key: 'services', brands: 199 }];
  const { fetch, calls } = api((u) => {
    if (u.pathname.endsWith('/entities/search')) {
      if (u.searchParams.get('q').includes(' ')) return { entities: [] }; // 띄어 쓰면 못 찾는 경우
      return { entities: [
        { id: 'e1', name: '배달의민족', match: { kind: 'name', score: 1 }, categories: [{ key: 'services-food' }, { key: 'organizations-companies' }] },
        { id: 'e2', name: '요기요', match: { kind: 'semantic', score: 0.6 }, categories: [{ key: 'products-home-kitchen' }] },
      ] };
    }
    return { meta: {}, total: LIST2.length, categories: LIST2 };
  });
  const deps = { kv, apiKey: GKEY, fetch, now: MONDAY };
  const r = await searchCategories(deps, '배달의 민족');
  assert.equal(r.source, 'brand');
  assert.deepEqual(r.items.map((x) => x.key), ['services-food']);
  assert.equal(r.items[0].href, '/c/services-food?b=e1');
  assert.equal(r.items[0].brand.name, '배달의민족');
  assert.equal(calls.filter((u) => u.pathname.endsWith('/categories') && u.searchParams.get('q')).length, 0, '브랜드로 찾으면 질문 검색은 안 함');
  await searchCategories(deps, '배달의민족');
  assert.equal(calls.filter((u) => u.pathname.endsWith('/entities/search')).length, 2, '띄어 쓴 이름은 붙여서 한 번 더, 그다음은 캐시');
});
