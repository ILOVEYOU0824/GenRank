import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kakaoFeed, shareOrigin, SITE_ORIGIN } from '../src/kakao.js';

const entry = { slug: 'chocolate', label: '초콜릿' };
const top = { name: '페레로 로쉐', coverage: { surfaces_on: 5 } };

test('카카오톡 공유: 로컬에서 보내도 링크·사진은 배포 주소로', () => {
  assert.equal(shareOrigin('http://localhost:8788'), SITE_ORIGIN);
  assert.equal(shareOrigin('https://gift-overlap.pages.dev'), 'https://gift-overlap.pages.dev');
  const f = kakaoFeed({ entry, top, surfaces: 6, week: '12.20', origin: 'http://localhost:8788' });
  assert.equal(f.content.link.webUrl, `${SITE_ORIGIN}/c/chocolate`);
  assert.equal(f.content.imageUrl, `${SITE_ORIGIN}/og/chocolate.png`);
  assert.equal(f.buttons[0].link.mobileWebUrl, `${SITE_ORIGIN}/c/chocolate`);
});

test('카카오톡 공유: 문구는 화면 결론과 같은 숫자 + 출처', () => {
  const f = kakaoFeed({ entry, top, surfaces: 6, week: '12.20', origin: SITE_ORIGIN });
  assert.equal(f.content.title, '초콜릿 선물, 겹칠까?');
  assert.equal(f.content.description, '페레로 로쉐, AI 6곳 중 5곳 답변에 나왔어요. 출처: GenRank.com 12.20 주');
  const none = kakaoFeed({ entry, top: null, surfaces: 6, week: null, origin: SITE_ORIGIN });
  assert.match(none.content.description, /출처: GenRank\.com$/);
});
