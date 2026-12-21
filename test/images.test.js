import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickImage, buildImageUrl } from '../lib/kakao.js';
import { getImages, IMG_TIMING } from '../lib/images.js';
import { getGroups, weekStartMs } from '../lib/service.js';
import { memoryKV } from '../lib/store.js';
import { makeResponses, fakeFetch, WEEK } from './fixtures.js';

const CAT = 'products-food-chocolate';
const GKEY = ['grk', 'test', '0'.repeat(40)].join('_');
const KKEY = 'kakao-test-key-0000000000';
const MONDAY = weekStartMs(WEEK) + 26 * 3600_000;

const doc = (over = {}) => ({
  collection: 'blog', thumbnail_url: 'https://search1.kakaocdn.net/argon/130x130_85_c/abc', image_url: 'https://img.example.com/a.jpg',
  width: 800, height: 800, display_sitename: '네이버블로그', doc_url: 'https://blog.naver.com/x/1', datetime: '2026-12-01T00:00:00.000+09:00', ...over,
});

test('작거나 길쭉한 사진은 빼고, 쇼핑몰 상품 사진만 고른다', () => {
  const docs = [
    doc({ width: 120, height: 120 }), // 작음
    doc({ width: 1200, height: 300 }), // 너무 길쭉
    doc({ image_url: 'https://img.example.com/b.jpg' }), // 블로그
    doc({ image_url: 'https://img.example.com/c.jpg', doc_url: 'https://www.coupang.com/vp/products/1', display_sitename: '쿠팡' }),
  ];
  const p = pickImage(docs);
  assert.equal(p.image, 'https://img.example.com/c.jpg');
  assert.equal(p.site, '쿠팡');
  assert.equal(pickImage(docs.slice(0, 3)), null, '블로그 사진뿐이면 비운다');
});

const shop = (o) => doc({ doc_url: 'https://shoppinghow.kakao.com/in/product?prodid=1', display_sitename: '쇼핑하우', ...o });
test('http는 https로 올리고, gif·자바스크립트 주소는 버린다', () => {
  assert.equal(pickImage([shop({ image_url: 'http://img.example.com/a.jpg' })]).image, 'https://img.example.com/a.jpg');
  assert.equal(pickImage([shop({ image_url: 'https://x/a.gif' })]), null);
  assert.equal(pickImage([shop({ doc_url: 'javascript:alert(1)' })]), null);
});

test('검색 주소는 하나로 고정되고 검색어 길이를 검사한다', () => {
  const u = buildImageUrl('로이스 초콜릿');
  assert.equal(u.origin + u.pathname, 'https://dapi.kakao.com/v2/search/image');
  assert.throws(() => buildImageUrl(''), /검색어/);
  assert.throws(() => buildImageUrl('x'.repeat(101)), /검색어/);
});

function setup({ status = 200, kakaoKey = KKEY } = {}) {
  let now = MONDAY;
  const kv = memoryKV(() => now);
  const genrank = fakeFetch({ responses: makeResponses() });
  const kakaoCalls = [];
  const fetch = async (url, init) => {
    const u = new URL(url);
    if (u.hostname !== 'dapi.kakao.com') return genrank(url, init);
    kakaoCalls.push({ q: u.searchParams.get('query'), auth: init.headers.Authorization });
    if (status !== 200) return new Response(JSON.stringify({ errorType: 'AccessDeniedError', message: 'x' }), { status });
    return Response.json({ meta: { total_count: 1 }, documents: [doc({ doc_url: 'https://store.kakao.com/x/products/1', image_url: `https://img.example.com/${encodeURIComponent(u.searchParams.get('query'))}.jpg` })] });
  };
  const deps = () => ({ kv, apiKey: GKEY, kakaoKey, fetch, now });
  return { kv, deps, kakaoCalls, genrank, tick: (ms) => { now += ms; } };
}

test('카드 브랜드마다 한 번씩 찾고, 같은 주에는 캐시에서 준다', async () => {
  const s = setup();
  const g = await getGroups(s.deps(), CAT);
  const ids = new Set([...g.safe, ...g.rising, ...g.hidden].map((c) => c.id));
  const a = await getImages(s.deps(), CAT);
  assert.equal(a.available, true);
  assert.equal(s.kakaoCalls.length, ids.size);
  assert.deepEqual(new Set(Object.keys(a.items)), ids);
  assert.equal(a.items[g.safe[0].id].query, `${g.safe[0].name} 초콜릿`);
  assert.equal(s.kakaoCalls[0].auth, `KakaoAK ${KKEY}`);

  const before = s.genrank.calls.length;
  const b = await getImages(s.deps(), CAT);
  assert.equal(s.kakaoCalls.length, ids.size, '두 번째는 카카오 호출 없음');
  assert.equal(s.genrank.calls.length, before, 'GenRank.com 호출도 없음');
  assert.deepEqual(b.items, a.items);
  assert.ok(!JSON.stringify(b).includes(KKEY));
});

test('카카오 키가 없으면 부르지 않고 available:false', async () => {
  const s = setup({ kakaoKey: '' });
  const r = await getImages(s.deps(), CAT);
  assert.deepEqual([r.available, r.reason], [false, 'NO_KEY']);
  assert.equal(s.kakaoCalls.length, 0);
});

test('키 오류면 6시간 쉬고, 그동안 다시 부르지 않는다. 오류에 키가 없다', async () => {
  const s = setup({ status: 401 });
  const r = await getImages(s.deps(), CAT);
  assert.deepEqual([r.available, r.reason], [false, 'KAKAO_AUTH']);
  const calls = s.kakaoCalls.length;
  assert.ok(calls <= IMG_TIMING.concurrency);
  assert.ok(!JSON.stringify(r).includes(KKEY));
  s.tick(3600_000);
  await getImages(s.deps(), CAT);
  assert.equal(s.kakaoCalls.length, calls);
});

test('없는 선물 종류는 404', async () => {
  const s = setup();
  await assert.rejects(getImages(s.deps(), 'services-health-dental'), { status: 404 });
});

test('정사각형에 가까운 상품 사진을 먼저 고르고, 모델·배너처럼 길쭉한 사진은 뺀다', () => {
  const wide = shop({ image_url: 'https://img.example.com/wide.jpg', width: 1500, height: 800 }); // 1.88
  const tall = shop({ image_url: 'https://img.example.com/tall.jpg', width: 700, height: 1000 }); // 0.7
  const sq = shop({ image_url: 'https://img.example.com/sq.jpg', width: 900, height: 860 });
  assert.equal(pickImage([wide, tall, sq]).image, 'https://img.example.com/sq.jpg');
  assert.equal(pickImage([wide, tall]).image, 'https://img.example.com/tall.jpg', '정사각형이 없으면 0.6~1.6 안의 사진');
  assert.equal(pickImage([wide]), null);
});
