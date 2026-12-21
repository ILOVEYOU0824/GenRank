import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mainName, shopQuery, shoppingSearchUrl, plain } from '../lib/naver.js';

test('네이버 쇼핑 검색어: 괄호 설명은 빼고 선물 종류를 붙인다', () => {
  assert.equal(mainName('정관장 (KGC인삼공사 브랜드)'), '정관장');
  assert.equal(shopQuery('정관장 (KGC인삼공사 브랜드)', '영양제'), '정관장 영양제');
  assert.equal(shopQuery('Lindt 초콜릿', '초콜릿'), 'Lindt 초콜릿', '이미 들어 있으면 붙이지 않음');
  assert.equal(shopQuery('몽블랑', ''), '몽블랑');
  assert.equal(plain('<b>A</b> &amp; B'), 'A & B');
});

test('링크는 네이버 쇼핑 검색 주소이고 검색어는 인코딩된다', () => {
  const u = new URL(shoppingSearchUrl('조 말론 런던', '향수'));
  assert.equal(u.origin + u.pathname, 'https://search.shopping.naver.com/search/all');
  assert.equal(u.searchParams.get('query'), '조 말론 런던 향수');
  assert.equal(new URL(shoppingSearchUrl('A&B', '')).searchParams.get('query'), 'A&B');
});

test('숫자가 든 모델 이름에는 선물 종류를 붙이지 않는다', () => {
  assert.equal(shopQuery('소니 WH-1000XM6', '이어폰'), '소니 WH-1000XM6');
  assert.equal(shopQuery('Tory Burch', '가방'), 'Tory Burch 가방');
});
