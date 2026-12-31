import test from 'node:test';
import assert from 'node:assert/strict';
import { sizesOf } from '../lib/ring.js';
import { readWarn } from '../lib/ring-answers.js';
import { pastedBlock, readPasted, sampleText } from '../lib/paste.js';

const s = sizesOf(16.3); // 국내 11호
const TEXT = '커플링으로는 까르띠에 러브 링이 가장 유명해요.\n부쉐론 콰트로도 인기가 많습니다. 예산에 맞춰 고르세요.';

test('붙여 넣은 답: 반지마다 주문할 숫자를 내고, 답이 빠뜨린 것을 짚는다', () => {
  const x = readPasted(TEXT, s);
  assert.deepEqual(x.rings.map((r) => [r.id, r.num]), [['love', '52, 51'], ['quatre', '52']]);
  assert.equal(readPasted('까르띠에 트리니티와 부쉐론 콰트로를 추천해요.', s).mixed, true);
  assert.deepEqual([x.warned, x.fix], [false, false]);
  const html = pastedBlock(TEXT, s, null);
  assert.ok(html.includes('콰트로는 산 뒤에 사이즈를 못 고쳐요') && html.includes('이 답에서 그 말은 찾지 못했어요') && html.includes('GenRank.com'));
});

test('붙여 넣은 답: 이미 알려 준 답에는 안 알려 줬다고 하지 않는다', () => {
  const t = '까르띠에 트리니티와 부쉐론 콰트로를 추천해요. 브랜드마다 사이즈가 다르니 확인하세요. 콰트로는 사이즈 조절이 어렵습니다.';
  const x = readPasted(t, s), html = pastedBlock(t, s, null);
  assert.deepEqual([x.mixed, x.warned, x.fix], [true, true, true]);
  assert.ok(!html.includes('찾지 못했어요'));
  assert.equal(readWarn('티파니는 모델에 따라 가격이 다르고 사이즈 재고를 확인하세요.'), false);
});

test('붙여 넣은 답: 표가 없는 반지는 이름만, 아는 이름이 없으면 무엇을 읽는지 알려 준다', () => {
  assert.deepEqual(readPasted('샤넬 코코 크러쉬를 추천해요.', s).bare.map((r) => r.id), ['coco']);
  assert.ok(pastedBlock('샤넬 코코 크러쉬를 추천해요.', s, null).includes('공식 사이즈표를 확인하지 못했어요'));
  const none = pastedBlock('목걸이를 고르세요. <img src=x onerror=alert(1)>', s, null);
  assert.ok(none.includes('찾지 못했어요') && none.includes('까르띠에 러브') && !none.includes('<img'));
  assert.equal(pastedBlock('  \n', s, null), '');
  assert.ok(readPasted('티파니 밀그레인을 추천해요.', sizesOf(22.9)).off.length === 1); // 티파니 표 밖
});

test('붙여 넣은 답: 옮긴 문장으로 해 볼 때는 답이 빠뜨렸다고 말하지 않는다', () => {
  const d = { rings: { answers: 12, n: { love: 10, quatre: 8 }, says: { love: { ai: 'A', slug: 'fashion-jewelry-best-couple-ring', line: '까르띠에 러브링이 대표 모델입니다.' }, quatre: { ai: 'B', slug: 'fashion-jewelry-best-couple-ring-2', line: '부쉐론 콰트로가 잘 알려져 있습니다.' } } }, week_start: '2026-12-27' };
  const t = sampleText(d);
  assert.deepEqual(readPasted(t, s).ids, ['love', 'quatre']);
  const html = pastedBlock(t, s, d, true);
  assert.ok(!html.includes('이 답') && html.includes('못 고쳐요') && html.includes('문장'));
  assert.equal(sampleText(null), '');
});

test('붙여 넣은 답: 팔찌와 목걸이는 반지로 읽지 않고, 브랜드 없이 적은 러브링과 트리니티는 읽는다', () => {
  const ids = (t) => readPasted(t, s).ids;
  assert.deepEqual(ids('까르띠에 러브 팔찌와 불가리 비제로원 목걸이를 추천해요.'), []);
  assert.deepEqual(ids('까르띠에 러브 브레이슬릿도 좋지만 까르띠에 러브 링이 더 무난해요.'), ['love']);
  assert.deepEqual(ids('러브링, 트리니티, 콰트로가 인기예요.'), ['love', 'trinity', 'quatre']);
  assert.deepEqual(ids('로이드 러브링이 저렴해요.'), []);
});

test('붙여 넣은 답: 다른 문장이나 영어로 알려 준 말도 찾고, 다른 반지 이야기는 세지 않는다', () => {
  const x = (t) => readPasted(t, s);
  assert.equal(x('부쉐론 콰트로가 예뻐요. 다만 구매 후 사이즈 조절이 불가능합니다.').fix, true);
  assert.equal(x('Boucheron Quatre is iconic. The ring cannot be resized.').fix, true);
  assert.equal(x('부쉐론 콰트로가 예뻐요. 까르띠에 러브는 사이즈 조절이 어렵습니다.').fix, false);
  assert.equal(x('까르띠에 트리니티와 부쉐론 콰트로는 사이즈 체계가 서로 다릅니다.').warned, true);
  assert.equal(x('까르띠에 트리니티와 부쉐론 콰트로는 느낌이 다릅니다.').warned, false);
});

test('붙여 넣은 답: 못 고친다는 여러 말투를 읽고, 뜻이 반대인 말은 세지 않는다', () => {
  for (const t of ['콰트로는 구매 후 사이즈를 조절할 수 없어요.', '콰트로는 사이즈 조절이 안 됩니다.', '콰트로는 사이즈 조절이 안 된다는 점을 확인하세요.', '꽈트로는 수선이 불가합니다.']) assert.equal(readPasted(t, s).fix, true, t);
  for (const t of ['콰트로는 호수 조절이 어렵지 않아요.', '콰트로는 사이즈 걱정 없이 못지않게 예뻐요.']) assert.equal(readPasted(t, s).fix, false, t);
  assert.equal(readWarn('모든 브랜드마다 사이즈 표기가 같아요.'), false);
  assert.deepEqual(readPasted('We love minimalist bands. Try Cartier Trinity.', s).ids, ['trinity']);
});
