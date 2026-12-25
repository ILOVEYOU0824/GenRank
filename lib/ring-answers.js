// AI 답에서 '반지 호수'를 어떻게 말하는지 세는 규칙. 서버(이번 주)와 scripts/ring-answers.mjs(지난 9주)가 같이 쓴다.
const clean = (t) => String(t ?? '').replace(/\]\(https?:[^)]*\)/g, ']').replace(/[*#|`>\\]/g, ' ');
const sentences = (t) => clean(t).split(/(?<=[.!?])\s|\n/).map((s) => s.replace(/^\s*[-•\d.]+\s+/, '').replace(/\s+/g, ' ').trim()).filter(Boolean);
const SIZE = /호수|사이즈|치수|핏과/;
// 반지 크기를 알아낼 길을 한 가지라도 말한 문장
const HOW = /기존 ?반지를 참고|(기존에|평소) ?끼(고 있)?는 반지|반지의 호수를 확인|지인에게 물어|링 ?게이지|손가락을? ?둘레를? ?재/;
// 반지를 어떻게 재는지(안지름 몇 mm, 지름, 자로 재기)를 말한 문장
const MEASURE = /(반지|안쪽|안)\s?의?\s?(지름|직경)[^.]{0,20}(mm|밀리|재|측정)|내경|반지를? ?(종이|자)에/;

/** 답 하나 → { need, how, measure, line } */
export function readAnswer(text) {
  const all = sentences(text);
  // 반지(또는 손가락·호수)와 크기를 한 문장에서 같이 말해야 센다. 팔찌·목걸이 길이만 말한 문장은 세지 않는다
  const own = all.find((s) => SIZE.test(s) && /반지|손가락|호수/.test(s)) ?? null;
  return { need: !!own, how: all.some((s) => HOW.test(s)), measure: all.some((s) => MEASURE.test(s)), line: own };
}
