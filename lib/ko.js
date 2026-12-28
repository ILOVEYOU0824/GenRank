// 날짜·조사 표시 도우미. 화면(src)과 서버가 만드는 첫 HTML(lib/first-html.js)이 같이 쓴다
export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export function weekLabel(w) {
  if (!w) return '';
  const [y, m, d] = w.split('-').map(Number);
  return `${y}년 ${m}월 ${d}일 주`;
}
/** 결과 화면의 첫 결론. 카드 순서는 AI 곳 수가 먼저라 '가장'이라고 하지 않고 센 수로 말한다 */
export const verdictBody = (label, c) => `최근 4주 답 ${c.coverage.trials}번 중 ${c.coverage.mentions}번 나왔고, 이번 주 ${label} 순위는 ${c.rank}위예요. 덜 흔한 걸 찾는다면 아래 ‘아는 사람만 아는’ 브랜드를 보세요.`;
export const shortDate = (w) => {
  if (!w) return '';
  const [, m, d] = w.split('-').map(Number);
  return `${m}.${d}`;
};
// 조사 고르기: 끝의 괄호를 떼고 마지막 글자에 받침이 있는지 본다
const DIGIT_BATCHIM = { 0: true, 1: true, 2: false, 3: true, 4: false, 5: false, 6: true, 7: true, 8: true, 9: false };
export function hasBatchim(word) {
  const w = String(word).replace(/\s*[([][^)\]]*[)\]]\s*$/, '').replace(/[^\p{L}\p{N}]+$/u, '').trim();
  const ch = w.slice(-1);
  const code = ch.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
  if (/\d/.test(ch)) return DIGIT_BATCHIM[ch];
  return /[blmn]/i.test(ch); // 영어: b·l·m·n으로 끝나면 받침 소리로 봄 (대략)
}
export const wa = (word) => (hasBatchim(word) ? '과' : '와');
export const eun = (word) => (hasBatchim(word) ? '은' : '는');
export const iga = (word) => (hasBatchim(word) ? '이' : '가');
export const eul = (word) => (hasBatchim(word) ? '을' : '를');
// 로/으로: 받침이 없거나 ㄹ 받침이면 '로'
export function ro(word) {
  const w = String(word).replace(/\s*[([][^)\]]*[)\]]\s*$/, '').trim();
  const code = w.slice(-1).charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 === 8 ? '로' : hasBatchim(w) ? '으로' : '로';
  return hasBatchim(w) && !/l$/i.test(w) ? '으로' : '로';
}
