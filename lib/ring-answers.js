// AI 답에서 '반지 호수'를 어떻게 말하는지 세는 규칙. 서버(이번 주)와 scripts/ring-answers.mjs(지난 주들)가 같이 쓴다.
import { readRings } from './ring-lines.js';

const clean = (t) => String(t ?? '').replace(/\]\(https?:[^)]*\)/g, ']').replace(/\[\d+(?:, ?\d+)*\]/g, ' ').replace(/[*#|`>\\]/g, ' ');
export const sentences = (t) => clean(t).replace(/([.!?])\s/g, '$1\n').split('\n').map((s) => s.replace(/^\s*[-•\d.]+\s+/, '').replace(/\s+/g, ' ').trim()).filter(Boolean);
const SIZE = /호수|사이즈|치수|핏과/;
// 반지 크기를 알아낼 길을 한 가지라도 말한 문장
const HOW = /기존 ?반지를 참고|(기존에|평소) ?끼(고 있)?는 반지|반지의 호수를 확인|지인에게 물어|링 ?게이지|손가락을? ?둘레를? ?재/;
// 반지를 어떻게 재는지(안지름 몇 mm, 지름, 자로 재기)를 말한 문장
const MEASURE = /(반지|안쪽|안)\s?의?\s?(지름|직경)[^.]{0,20}(mm|밀리|재|측정)|내경|반지를? ?(종이|자)에/;

// 호수를 모르면 반지 말고 다른 주얼리가 낫다고 한 문장
const OTHER = /목걸이|귀걸이|팔찌|오픈형/;
const BETTER = /안전|무난|유리|편해|편합|편이|실패 확률|고르세요|고르거나/;
const FREE = /(사이즈|호수|치수)[^.]{0,22}(몰라도|못해도|없|적|않아도|피하기)/;
const AVOID = /반지[^.]{0,40}(피하|알 때만)|(피하|알 때만)[^.]{0,25}반지/;

/** 답 하나 → { need, how, measure, away, line, why } */
export function readAnswer(text) {
  const all = sentences(text);
  // 반지(또는 손가락·호수)와 크기를 한 문장에서 같이 말해야 센다. 팔찌·목걸이 길이만 말한 문장은 세지 않는다
  const own = all.find((s) => SIZE.test(s) && /반지|손가락|호수/.test(s)) ?? null;
  // 다른 주얼리가 낫다고 말한 바로 그 문장 (화면에 인용한다)
  let why = null;
  if (own) for (let i = 0; i < all.length && !why; i += 1) {
    const s = all[i];
    if (!SIZE.test(s)) continue;
    if (AVOID.test(s) || (FREE.test(s) && /선물|안전|매치|옷|착용|어울|목걸이|귀걸이/.test(s))) why = s;
    else if (/반지|손가락|호수|링/.test(s)) why = [s, all[i + 1], all[i - 1]].find((x) => x && OTHER.test(x) && BETTER.test(x)) ?? null;
  }
  return { need: !!own, how: all.some((s) => HOW.test(s)), measure: all.some((s) => MEASURE.test(s)), away: !!why, line: own, why };
}

/** 답에서 센 반지 이름이 처음 나온 문장 */
export const ringLine = (text) => sentences(text).find((s) => readRings(s).length) ?? null;

/** 까르띠에 러브와 트리니티를 함께 말한 답인지, 둘의 사이즈가 다르다고 알려 줬는지 */
export function readPair(text) {
  const all = sentences(text);
  const pair = /까르띠에|cartier/i.test(text) && /러브|love/i.test(text) && /트리니티|trinity/i.test(text);
  const warn = pair && all.some((s) => /사이즈|호수|치수/.test(s) && !/조절|재고|가격/.test(s) && /(라인|모델|컬렉션|디자인|제품)(마다|별로|에 따라)|러브[^.]*트리니티/.test(s));
  return { pair, warn, line: pair ? all.find((s) => /러브|love/i.test(s) && /트리니티|trinity/i.test(s)) ?? all.find((s) => /트리니티|trinity/i.test(s)) : null };
}

/** 브랜드나 모델마다 사이즈가 다르다고 알려 준 답인가 */
const EACH = '(브랜드|모델|라인|컬렉션|디자인|제품|반지)(마다|별로|별|에 따라)', SIZES = '(사이즈|호수|치수)';
const WARN = new RegExp(`${EACH}[^.]*${SIZES}|${SIZES}[^.]*${EACH}`), DIFFER = new RegExp(`${SIZES}[^.]{0,20}(다르|다릅|달라|차이)|siz(e|es|ing)[^.]{0,40}(differ|var(y|ies))`, 'i');
export const readWarn = (text) => sentences(text).some((s) => (WARN.test(s) || DIFFER.test(s)) && !/조절|재고|가격|같(아|은|습|다)/.test(s));

/** 부쉐론 콰트로를 말한 답이 '사이즈를 고칠 수 없거나 어렵다'고 알려 준 문장. 콰트로를 이름으로 말한 문장만 */
const NO_FIX = /(사이즈|리사이[징즈]|호수)[^.]{0,30}(불가|어렵|못|안 ?[되돼])/;
export const readFix = (text) => sentences(text).find((s) => /콰트로|quatre/i.test(s) && NO_FIX.test(s)) ?? null;
/** 붙여 넣은 답 하나를 읽을 때만 쓴다: 더 여러 말투와, 반지 이름 없이 다음 문장에서 알려 준 말도 찾는다. 다른 반지를 두고 한 말은 뺀다.
 * 공개한 편수(readFix)는 이 규칙으로 세지 않는다. 바꾸려면 지난 주 답까지 모두 다시 세야 한다 */
const SAYS_NO_FIX = /(사이즈|리사이[징즈]|호수|수선)[^.]{0,30}(불가|어렵(?!지)|못(?!지)|안 ?[되돼된됩]|할 수 없)|(can(no|')t|not|never|difficult|hard)[^.]{0,25}resiz/i;
export const saysNoFix = (text) => sentences(text).some((s) => SAYS_NO_FIX.test(s) && (/콰트로|quatre/i.test(s) || !readRings(`까르띠에 ${s}`).length));

const short = (s) => (s && s.length > 90 ? `${s.slice(0, 90)}…` : s);
/** 화면과 문서에 적는 한 줄. 다른 주얼리가 낫다고 한 답은 그렇게 말한 문장을 적는다 */
export function answerRow(ai, text) {
  const { need, how, measure, away, line, why } = readAnswer(text);
  return { ai, need, how, measure, away, line: short(why ?? line) };
}
export function pairRow(ai, text) {
  const { pair, warn, line } = readPair(text);
  const fix = readFix(text);
  return { ai, rings: readRings(text), pair, warn, fix: !!fix, line: short(fix ?? line ?? ringLine(text)) };
}
