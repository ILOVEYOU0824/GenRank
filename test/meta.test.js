import { test } from 'node:test';
import assert from 'node:assert/strict';
import { metaFor } from '../lib/meta.js';

const O = 'https://example.pages.dev';

test('카테고리 주소는 그 카테고리의 미리보기 이미지와 데이터 미리 받기를 쓴다', () => {
  const m = metaFor('/c/chocolate', O);
  assert.equal(m.status, 200);
  assert.equal(m.image, `${O}/og/chocolate.png`);
  assert.equal(m.url, `${O}/c/chocolate`);
  assert.deepEqual(m.preload, ['/api/groups/products-food-chocolate', '/api/images/products-food-chocolate']);
  assert.equal(m.hero, 'products-food-chocolate');
  assert.match(m.title, /초콜릿 선물, 겹칠까\?/);
  assert.match(m.description, /출처: GenRank\.com/);
});

test('없는 카테고리와 없는 주소는 404, 기본 이미지', () => {
  for (const p of ['/c/socks', '/c/../api', '/foo']) {
    const m = metaFor(p, O);
    assert.equal(m.status, 404, p);
    assert.equal(m.image, `${O}/og/default.png`);
    assert.equal(m.preload, undefined);
  }
});

test('첫 화면과 계산 방법은 200', () => {
  assert.equal(metaFor('/', O).status, 200);
  assert.equal(metaFor('/how', O).status, 200);
  assert.equal(metaFor('/how', O).url, `${O}/how`);
});

test('동네 꽃집·설 특집 주소도 미리보기와 200', () => {
  const O2 = 'https://x.test';
  assert.equal(metaFor('/local', O2).status, 200);
  assert.equal(metaFor('/local', O2).image, `${O2}/og/local.png`);
  assert.equal(metaFor('/local/seoul-gangnam', O2).preload, '/api/local/seoul-gangnam');
  assert.equal(metaFor('/seollal', O2).image, `${O2}/og/seollal.png`);
  assert.equal(metaFor('/local/Bad_Slug', O2).status, 404);
});
