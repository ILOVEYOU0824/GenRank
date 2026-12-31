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
  assert.ok(html.includes('콰트로는 산 뒤에 사이즈를 못 고쳐요') && html.includes('이 답에는 그 말이 없어요') && html.includes('GenRank.com'));
});

test('붙여 넣은 답: 이미 알려 준 답에는 안 알려 줬다고 하지 않는다', () => {
  const t = '까르띠에 트리니티와 부쉐론 콰트로를 추천해요. 브랜드마다 사이즈가 다르니 확인하세요. 콰트로는 사이즈 조절이 어렵습니다.';
  const x = readPasted(t, s), html = pastedBlock(t, s, null);
  assert.deepEqual([x.mixed, x.warned, x.fix], [true, true, true]);
  assert.ok(!html.includes('그 말이 없어요') && !html.includes('알려 주지 않았어요'));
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
