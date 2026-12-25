import { test } from 'node:test';
import assert from 'node:assert/strict';
import { photoCandidates, buildImageUrl } from '../lib/kakao.js';
import { titleOf, titleMatches, brandKeys, NEG_TECH, NEG_KIND } from '../lib/verify.js';
import { getImages, heroPhoto, IMG_TIMING, withPicked } from '../lib/images.js';
import { photoSources } from '../lib/photo-sources.js';
import { PICKED_PHOTOS } from '../lib/brand-photos.js';
import { getGroups, weekStartMs } from '../lib/service.js';
import { memoryKV } from '../lib/store.js';
import { buildUrl } from '../lib/genrank.js';
import { catalogEntry } from '../lib/catalog.js';
import { makeResponses, fakeFetch, WEEK } from './fixtures.js';

const CAT = 'products-food-chocolate';
const GKEY = ['grk', 'test', '0'.repeat(40)].join('_');
const KKEY = 'kakao-test-key-0000000000';
const MONDAY = weekStartMs(WEEK) + 26 * 3600_000;

const doc = (over = {}) => ({
  collection: 'blog', thumbnail_url: 'https://search1.kakaocdn.net/argon/130x130_85_c/abc', image_url: 'https://img.example.com/a.jpg',
  width: 800, height: 800, display_sitename: '톡스토어', doc_url: 'https://store.kakao.com/x/products/1', datetime: '2026-12-01T00:00:00.000+09:00', ...over,
});

test('후보: 상품 이름을 읽을 수 있는 쇼핑몰의 큼직한 사진만, 정사각형을 앞에', () => {
  const docs = [
    doc({ doc_url: 'https://blog.naver.com/x/1' }), // 블로그
    doc({ doc_url: 'https://shoppinghow.kakao.com/in/product?prodid=1' }), // 이름을 못 읽는 곳
    doc({ width: 120, height: 120 }), // 작음
    doc({ width: 1500, height: 800 }), // 길쭉 (1.88)
    doc({ image_url: 'https://img.example.com/tall.jpg', width: 700, height: 1000 }), // 0.7
    doc({ image_url: 'https://img.example.com/sq.jpg', width: 900, height: 860 }),
    doc({ image_url: 'https://x/a.gif' }),
    doc({ doc_url: 'javascript:alert(1)' }),
    doc({ image_url: 'http://img.example.com/h.jpg', doc_url: 'https://www.11st.co.kr/products/9' }),
  ];
  const c = photoCandidates(docs);
  assert.deepEqual(c.map((d) => d.image_url), ['https://img.example.com/sq.jpg', 'http://img.example.com/h.jpg', 'https://img.example.com/tall.jpg']);
});

test('상품 이름: og:title을 먼저, 없으면 title. 특수문자 풀기', () => {
  assert.equal(titleOf('<meta property="og:title" content="린트 초콜릿 &amp; 트러플"><title>x</title>'), '린트 초콜릿 & 트러플');
  assert.equal(titleOf('<title>[드롱기] 뉴데디카 커피머신</title>'), '[드롱기] 뉴데디카 커피머신');
  assert.equal(titleOf(''), '');
});

test('검사: 브랜드(다른 이름 포함)와 선물 종류 낱말이 둘 다 있어야 통과', () => {
  const choco = catalogEntry('products-food-chocolate');
  const kind = { words: choco.words };
  const godiva = brandKeys(['Godiva', '고디바']);
  assert.equal(titleMatches('고디바 골드 컬렉션 초콜릿 12구', godiva, kind), true, '다른 이름으로도 맞음');
  assert.equal(titleMatches('Godiva 마스터피스 초콜렛 트러플', godiva, kind), true);
  assert.equal(titleMatches('커클랜드 하우스 블렌드 원두', brandKeys(['스타벅스']), { words: catalogEntry('products-food-coffee').words }), false, '다른 브랜드');
  assert.equal(titleMatches('고디바 텀블러 500ml', godiva, kind), false, '다른 종류');
  assert.equal(titleMatches('[중고] 고디바 초콜릿', godiva, kind), false, '중고');
  // 짧은 영문 이름은 다른 낱말 속에 있으면 안 됨
  const cos = brandKeys(['COS']);
  const bag = { words: catalogEntry('products-fashion-bags').words };
  assert.equal(titleMatches('코스알엑스 COSRX 파우치 가방', cos, bag), false);
  assert.equal(titleMatches('COS 퀼팅 미니 토트백 가방', cos, bag), true);
  // 이름이 곧 모델이면 모델 토큰만 맞아도 되고, 전자기기는 케이스를 뺀다
  const sony = brandKeys(['Sony WF-1000XM5']);
  const audio = { words: catalogEntry('products-electronics-audio').words, neg: NEG_TECH, needWord: false };
  assert.equal(titleMatches('소니 WF-1000XM5 노이즈캔슬링 이어폰', sony, audio), true);
  assert.equal(titleMatches('WF-1000XM5 실리콘 케이스', sony, audio), false);
  // 실제로 잘못 통과했던 사진들
  const cam = { words: catalogEntry('products-electronics-cameras').words, neg: [...NEG_TECH, ...NEG_KIND.cameras], needWord: false };
  assert.equal(titleMatches('SMDV T815 인터벌 타이머 릴리즈 니콘 Z50 II Z5 II ZR', brandKeys(['Nikon Z50 II', '니콘 Z50 II']), cam), false, '카메라 부속품');
  const golf = { words: catalogEntry('products-sports-golf').words, neg: NEG_KIND.golf };
  assert.equal(titleMatches('골프피팅 드라이버 캘러웨이 슬리브어댑터', brandKeys(['Callaway', '캘러웨이']), golf), false, '골프 부속품');
  assert.equal(titleMatches('캘러웨이 엘리트 드라이버 10.5도', brandKeys(['Callaway', '캘러웨이']), golf), true);
  const sleep = { words: catalogEntry('products-health-sleep').words };
  assert.equal(titleMatches('수면공감 우유러그 발매트 욕실', brandKeys(['수면공감']), sleep), false, '브랜드 이름 속 낱말은 종류 낱말로 치지 않음');
  assert.equal(titleMatches('수면공감 메모리폼 경추 베개', brandKeys(['수면공감']), sleep), true);
  const light = { words: catalogEntry('products-home-lighting').words };
  assert.equal(titleMatches('헤이홈 조명 스마트 싱크라이트', brandKeys(['헤이']), light), false, '짧은 한글 이름이 다른 브랜드 속에');
  assert.equal(titleMatches('[헤이] 포트어블 램프 조명', brandKeys(['헤이']), light), true);
  const pens = { words: catalogEntry('products-office-pens').words, neg: NEG_KIND.pens };
  assert.equal(titleMatches('블렌 에멀전 3색 볼펜 리필심 0.7', brandKeys(['블렌']), pens), false, '리필심은 펜이 아님');
  assert.equal(titleMatches('만년필 제브라 짐노크 볼펜 적색 클립온 흑색 에멀젼 블렌 0.7mm 10개', brandKeys(['블렌', '제브라 블렌']), pens), false, '끝에 붙인 다른 브랜드 이름 (제조사 이름이 앞에 있어도)');
  assert.equal(titleMatches('블렌 에멀젼 볼펜 0.7mm 흑색', brandKeys(['블렌']), pens), true);
  const bed = { words: catalogEntry('products-home-bedding').words };
  assert.equal(titleMatches('HSP 구름 푹신한 빨아쓰는 호텔 베개 가누다 기절 목베개', brandKeys(['가누다']), bed), false, '앞쪽에 다른 브랜드');
  assert.equal(titleMatches('[롯데백화점/니콘]니콘 Z50 II BODY 단품', brandKeys(['Nikon Z50 II', '니콘 Z50 II']), cam), true, '대괄호 속 판매처 뒤 브랜드');
  const bg = { words: catalogEntry('products-baby-boardgames').words };
  assert.equal(titleMatches('버티고타워 블록쌓기 젠가 보드게임', brandKeys(['젠가']), bg), false, '흔한 낱말로 쓰인 브랜드 이름');
  assert.equal(titleMatches('젠가 클래식 보드게임 해즈브로', brandKeys(['젠가']), bg), true);
  assert.equal(titleMatches('파나소닉 루믹스 LUMIX DC-TZ99 광학 30배줌', brandKeys(['파나소닉 Lumix TZ99']), cam), true, '브랜드 첫 낱말이 앞에 있으면 모델명이 뒤에 있어도 됨');
  assert.equal(titleMatches('[갤러리아] DCWA6F403R2 닥스 레드 3단 중지갑', brandKeys(['닥스']), { words: catalogEntry('products-fashion-accessories').words }), true, '셋째 낱말');
});

test('GenRank.com 브랜드 조회는 UUID 모양 id만 허용', () => {
  assert.match(buildUrl('entity', { key: '6f7a9572-000e-4c68-8f8a-46cb8a8f74fb' }).href, /\/entities\/6f7a9572-000e-4c68-8f8a-46cb8a8f74fb\?language=ko$/);
  assert.throws(() => buildUrl('entity', { key: '../categories' }), /브랜드 id/);
  assert.throws(() => buildUrl('entity', { key: 'products-food-chocolate' }), /브랜드 id/);
});

test('검색 주소는 하나로 고정되고 검색어 길이를 검사한다', () => {
  const u = buildImageUrl('로이스 초콜릿');
  assert.equal(u.origin + u.pathname, 'https://dapi.kakao.com/v2/search/image');
  assert.throws(() => buildImageUrl(''), /검색어/);
  assert.throws(() => buildImageUrl('x'.repeat(101)), /검색어/);
});

// 가짜 카카오 + 가짜 상품 페이지: 브랜드 "가리"만 상품 이름이 다른 브랜드라 검사에서 떨어진다
function setup({ status = 200, kakaoKey = KKEY } = {}) {
  let now = MONDAY;
  const kv = memoryKV(() => now);
  const genrank = fakeFetch({ responses: makeResponses() });
  const kakaoCalls = [];
  const pageCalls = [];
  const fetch = async (url, init) => {
    const u = new URL(url);
    if (u.hostname === 'store.kakao.com') {
      pageCalls.push(u.href);
      const q = decodeURIComponent(u.pathname.split('/').at(-1));
      const brand = q.split(' ')[0];
      const name = brand === '가리' ? '나소 초콜릿 선물세트' : `${brand} 초콜릿 선물세트`;
      return new Response(`<html><head><meta property="og:title" content="${name}"></head></html>`, { status: 200 });
    }
    if (u.hostname !== 'dapi.kakao.com') return genrank(url, init);
    kakaoCalls.push({ q: u.searchParams.get('query'), auth: init.headers.Authorization });
    if (status !== 200) return new Response(JSON.stringify({ errorType: 'AccessDeniedError', message: 'x' }), { status });
    const q = u.searchParams.get('query');
    return Response.json({ meta: { total_count: 2 }, documents: [
      doc({ doc_url: 'https://shoppinghow.kakao.com/in/product?prodid=1' }),
      doc({ doc_url: `https://store.kakao.com/x/products/${encodeURIComponent(q)}`, image_url: `https://img.example.com/${encodeURIComponent(q)}.jpg` }),
    ] });
  };
  const deps = () => ({ kv, apiKey: GKEY, kakaoKey, fetch, now, picked: {} }); // 직접 고른 사진은 따로 시험
  return { kv, deps, kakaoCalls, pageCalls, genrank, tick: (ms) => { now += ms; } };
}

async function untilDone(s) {
  for (let i = 0; i < 10; i++) {
    const r = await getImages(s.deps(), CAT);
    if (!r.available || r.state === 'fresh') return { r, rounds: i + 1 };
  }
  throw new Error('끝나지 않음');
}

test('브랜드 몇 개씩 나눠 검사하고, 상품 이름이 맞는 사진만 남긴다. 같은 주에는 캐시', async () => {
  const s = setup();
  const g = await getGroups(s.deps(), CAT);
  const cards = [...g.safe, ...g.rising, ...g.hidden];
  const ids = new Set(cards.map((c) => c.id));

  const first = await getImages(s.deps(), CAT);
  assert.equal(first.state, 'pending', '한 번에 다 하지 않음');
  assert.ok(s.kakaoCalls.length <= IMG_TIMING.batch * 2);

  const { r, rounds } = await untilDone(s);
  assert.equal(rounds, Math.ceil(ids.size / IMG_TIMING.batch) - 1);
  assert.deepEqual(new Set(Object.keys(r.items)), ids);
  const ok = cards.find((c) => c.name !== '가리');
  assert.equal(r.items[ok.id].photo.title, `${ok.name} 초콜릿 선물세트`);
  assert.equal(r.items[ok.id].photo.link.startsWith('https://store.kakao.com/'), true, '쇼핑하우 사진은 쓰지 않음');
  assert.equal(r.items[ok.id].photo.site, '카카오 톡스토어');
  const bad = cards.find((c) => c.name === '가리');
  if (bad) assert.equal(r.items[bad.id].photo, null, '다른 브랜드 상품이면 비움');
  assert.equal(s.kakaoCalls[0].auth, `KakaoAK ${KKEY}`);

  const calls = [s.kakaoCalls.length, s.pageCalls.length, s.genrank.calls.length];
  const again = await getImages(s.deps(), CAT);
  assert.deepEqual([s.kakaoCalls.length, s.pageCalls.length, s.genrank.calls.length], calls, '두 번째는 바깥 호출 없음');
  assert.deepEqual(again.items, r.items);
  assert.ok(!JSON.stringify(again).includes(KKEY));
});

test('오래돼도 사진이 사라지지 않는다: 자동 작업(refresh)만 다시 검사하고, 상품 페이지가 맞으면 그대로 쓴다', async () => {
  const s = setup();
  const { r } = await untilDone(s);
  const calls = () => [s.kakaoCalls.length, s.pageCalls.length];
  const n = calls();
  // 닷새 뒤 방문자: 그대로 보이고 바깥 호출 없음
  s.tick(5 * 24 * 3600_000);
  const later = await getImages(s.deps(), CAT);
  assert.equal(later.state, 'fresh');
  assert.deepEqual(later.items, r.items);
  assert.deepEqual(calls(), n);
  // 자동 작업: 검사하는 동안에도 모든 사진이 그대로
  let last;
  for (let i = 0; i < 10; i++) {
    last = await getImages(s.deps(), CAT, { refresh: true });
    for (const id of Object.keys(r.items)) assert.deepEqual(last.items[id].photo, r.items[id].photo);
    if (last.state === 'fresh') break;
  }
  assert.equal(last.state, 'fresh');
  const m = calls();
  assert.ok(m[1] > n[1], '상품 페이지를 다시 확인함');
  assert.ok(m[0] - n[0] <= 2, '맞는 사진은 새로 검색하지 않음 (사진이 없던 브랜드만)');
  await getImages(s.deps(), CAT, { refresh: true });
  assert.deepEqual(calls(), m, '이틀 안에는 다시 검사하지 않음');
});

test('상품 페이지가 잠깐 안 열리고 새로도 못 찾으면 전에 쓰던 사진을 2주까지만 더 쓴다', async () => {
  const s = setup();
  const { r } = await untilDone(s);
  const [id, it] = Object.entries(r.items).find(([, i]) => i.photo);
  const down = () => { const d = s.deps(); return { ...d, fetch: async (u, init) => {
    const h = new URL(u).hostname;
    if (h === 'store.kakao.com') return new Response('', { status: 500 });
    if (h === 'dapi.kakao.com') return Response.json({ documents: [] });
    return d.fetch(u, init);
  } }; };
  const run = async () => { for (let i = 0; i < 10; i++) { const x = await getImages(down(), CAT, { refresh: true }); if (x.items[id].photo === null || i === 9) return x; } };
  s.tick(5 * 24 * 3600_000);
  assert.deepEqual((await run()).items[id].photo, it.photo);
  s.tick(12 * 24 * 3600_000);
  assert.equal((await run()).items[id].photo, null);
});

test('새 브랜드를 찾다가 카카오가 막혀도 이미 가진 사진은 보인다', async () => {
  const s = setup({ status: 429 });
  const g = await getGroups(s.deps(), CAT);
  const photo = { image: 'https://x/a.jpg', thumb: null, link: 'https://store.kakao.com/x/products/1' };
  await s.kv.putJSON(`img13:${CAT}`, { fetched_at: MONDAY, items: { [g.safe[0].id]: { query: 'q', photo, at: MONDAY } } });
  for (let i = 0; i < 2; i++) { // 막힌 그 순간과 쉬는 동안
    const r = await getImages(s.deps(), CAT);
    assert.deepEqual([r.available, r.state, r.kakao, r.items[g.safe[0].id].photo.image], [true, 'fresh', 'KAKAO_RATE', 'https://x/a.jpg']);
  }
});

test('예전 방식으로 저장된 사진도 이어 쓴다', async () => {
  const s = setup();
  const g = await getGroups(s.deps(), CAT);
  const ids = [...new Set([...g.safe, ...g.rising, ...g.hidden].map((c) => c.id))];
  const photo = { image: 'https://x/old.jpg', thumb: null, link: 'https://store.kakao.com/x/products/1' };
  await s.kv.putJSON(`img12:${CAT}:${WEEK}`, { fetched_at: MONDAY, items: Object.fromEntries(ids.map((i) => [i, { query: 'q', photo }])), todo: [] });
  const r = await getImages(s.deps(), CAT);
  assert.equal(r.state, 'fresh');
  assert.equal(r.items[ids[0]].photo.image, 'https://x/old.jpg');
  assert.equal(s.kakaoCalls.length, 0);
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
  assert.ok(calls <= IMG_TIMING.batch);
  assert.ok(!JSON.stringify(r).includes(KKEY));
  s.tick(3600_000);
  await getImages(s.deps(), CAT);
  assert.equal(s.kakaoCalls.length, calls);
});

test('없는 선물 종류는 404', async () => {
  const s = setup();
  await assert.rejects(getImages(s.deps(), 'services-health-dental'), { status: 404 });
});

test('직접 고른 사진: 검사한 사진이 없는 카드에만 붙고, 카카오가 꺼져 있어도 나온다', () => {
  const key = 'products-food-chocolate';
  const [id, picked] = Object.entries(PICKED_PHOTOS[key])[0];
  const auto = { image: 'https://img.example.com/a.jpg', link: 'https://store.kakao.com/x/products/1', site: '카카오 톡스토어' };
  const on = withPicked(key, { available: true, state: 'fresh', items: { [id]: { query: 'q', photo: null }, other: { query: 'q', photo: auto } } });
  assert.equal(on.items[id].photo, picked);
  assert.equal(on.items.other.photo, auto, '검사한 사진은 그대로');
  const kept = withPicked(key, { available: true, state: 'fresh', items: { [id]: { query: 'q', photo: auto } } });
  assert.equal(kept.items[id].photo, auto, '검사한 사진이 있으면 직접 고른 사진보다 먼저');
  const off = withPicked(key, { available: false, reason: 'NO_KEY', items: {} });
  assert.deepEqual([off.available, off.state, off.items[id].photo.image.startsWith('/brand-photos/')], [true, 'fresh', true]);
  assert.equal(withPicked('products-unknown', { available: false, items: {} }).available, false);
  // 모든 직접 고른 사진: 파일이 있고 출처가 http(s)
  for (const m of Object.values(PICKED_PHOTOS)) for (const p of Object.values(m)) {
    assert.match(p.link, /^https?:\/\//);
    assert.ok(p.site && p.title);
  }
});

test('사진 주소: 카카오 사진은 가로 600px를 먼저, 안 되면 원본 → 썸네일', () => {
  const thumb = 'https://search1.kakaocdn.net/argon/130x130_85_c/abc';
  assert.deepEqual(photoSources({ image: 'https://x/a.jpg', thumb }), ['https://search1.kakaocdn.net/argon/600x0_65_wr/abc', 'https://x/a.jpg', thumb]);
  assert.deepEqual(photoSources({ image: '/brand-photos/a.jpg', thumb: null }), ['/brand-photos/a.jpg']);
  assert.deepEqual(photoSources(null), []);
});

test('결론 카드 사진 미리 받기: 저장된 것만 읽고, 없으면 null', async () => {
  const kv = memoryKV(() => MONDAY);
  assert.equal(await heroPhoto(kv, CAT, {}), null);
  await kv.putJSON(`groups:${CAT}:latest`, { week_start: WEEK });
  await kv.putJSON(`groups:${CAT}:${WEEK}`, { safe: [{ id: 'top', name: '가' }], rising: [], hidden: [] });
  assert.equal(await heroPhoto(kv, CAT, {}), null); // 사진이 아직 없음
  assert.equal(await heroPhoto(kv, CAT, { [CAT]: { top: { image: '/brand-photos/a.jpg', thumb: null } } }), '/brand-photos/a.jpg');
  await kv.putJSON(`img13:${CAT}`, { items: { top: { photo: { image: 'https://x/b.jpg', thumb: null } } } });
  assert.equal(await heroPhoto(kv, CAT, { [CAT]: { top: { image: '/brand-photos/a.jpg', thumb: null } } }), 'https://x/b.jpg'); // 화면과 같은 순서: 검사 통과 사진 먼저
  assert.equal(await heroPhoto({ getJSON: async () => { throw new Error('kv down'); } }, CAT), null);
});
