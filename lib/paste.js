// 받은 AI 답을 붙여 넣으면: 어떤 반지를 말했나, 그 호수면 몇으로 주문하나, 답이 빠뜨린 것은 무엇인가.
// 이름과 문장을 읽는 규칙은 GenRank.com 답을 셀 때와 같다. 글은 이 폰에서만 읽고 보내지 않는다
import { esc, eun } from './ko.js';
import { LINES, mixedSizes, numOf, readRings, ringsFor } from './ring-lines.js';
import { readFix, readWarn } from './ring-answers.js';
import { factsOf, noteOf, numHtml, pairSource, priceUrl, rowNote, rowSaid } from './ring-html.js';

/** bare: 공식 표를 확인하지 못한 반지, off: 이 크기가 표에 없는 반지 */
export function readPasted(text, s) {
  const ids = readRings(text), all = ringsFor(s, Object.fromEntries(ids.map((id) => [id, 1])));
  return {
    ids,
    rings: all.filter((r) => r.num).map((r) => ({ ...r, num: numOf(r, s), note: noteOf(r) })),
    bare: all.filter((r) => !r.table),
    off: all.filter((r) => r.table && !r.num),
    mixed: mixedSizes(ids, s),
    warned: readWarn(text),
    fix: !!readFix(text),
  };
}

const says = (data) => LINES.filter((l) => l.table && data?.rings?.says?.[l.id]).map((l) => ({ id: l.id, ...data.rings.says[l.id] }));
/** 붙여 넣을 답이 없는 사람에게: 이번 주 답에서 반지마다 한 문장씩 */
export const sampleText = (data) => says(data).map((x) => x.line).join('\n');

const names = (list) => list.map((r) => esc(r.name)).join(', ');
/** sample: 여러 답에서 한 문장씩 옮긴 글. 답 전체가 아니라서 '이 답은 안 알려 줬다'고 말할 수 없다 */
export function pastedBlock(text, s, data, sample = false) {
  if (!text.trim()) return '';
  const x = readPasted(text, s), F = factsOf(data), n = data?.rings?.n ?? F.rings;
  if (!x.ids.length) return `<p class="ps-none"><b>아는 반지 이름을 찾지 못했어요.</b> 답에 반지 이름이 들어 있는지 보세요. 읽을 수 있는 이름: ${names(LINES)}</p>`;
  const rows = [...x.rings].sort((a, b) => (n[b.id] ?? 0) - (n[a.id] ?? 0));
  const quatre = x.ids.includes('quatre'), tell = [];
  if (x.mixed) tell.push(`<b>같은 손가락인데 주문할 숫자가 서로 달라요.</b> ${sample ? '' : x.warned ? '이 답도 다를 수 있다고 알려 줬어요. ' : '이 답은 그렇다고 알려 주지 않았어요. '}<span class="num">${F.weeks}주 동안 받은 AI 답도 반지를 둘 이상 말한 ${F.pair.multi}편 중 ${F.pair.mixed}편에서 반지끼리 숫자가 달라요(11호 기준).</span>`);
  if (quatre) tell.push(`<b>콰트로는 산 뒤에 사이즈를 못 고쳐요.</b> ${sample || x.fix ? '' : '이 답에는 그 말이 없어요. '}<span class="num">콰트로를 말한 AI 답 ${F.rings.quatre}편 중 고치기 어렵다고 적은 답은 ${F.pair.fix}편이에요.</span>`);
  return (rows.length ? `<ol class="od">${rows.map((r) => `<li><b class="num${r.num.includes(', ') ? ' od-two' : ''}">${numHtml(r)}</b><div><a href="/ring/${r.table}">${esc(r.name)}</a><span class="num">${rowNote(r) ? `${esc(rowNote(r))}<br>` : ''}${rowSaid({ ...r, said: '' }, data)}</span></div><a href="${esc(priceUrl(r))}" target="_blank" rel="noopener" aria-label="${esc(`${r.name} 가격 보기`)}">가격 보기</a></li>`).join('')}</ol>` : '')
    + (tell.length ? `<ul class="ps-tell">${tell.map((t) => `<li>${t}</li>`).join('')}</ul>` : '')
    + (x.bare.length ? `<p class="r-note">${names(x.bare)}${eun(x.bare.at(-1).name)} 공식 사이즈표를 확인하지 못했어요. 안지름 ${s.id}mm라고 말하고 물어보세요.</p>` : '')
    + (x.off.length ? `<p class="r-note">${names(x.off)}${eun(x.off.at(-1).name)} 공식 표에 이 크기가 없어요. 매장에 물어보세요.</p>` : '')
    + `<p class="sz-foot">${sample ? `이번 주 AI 답 여러 편에서 문장 하나씩 옮긴 글이에요(${[...new Set(says(data).map((q) => esc(q.ai)))].join(', ')}). ` : ''}이름 아래는 ${data?.rings ? '이번 주' : `${F.weeks}주 동안`} 그 반지를 말한 AI 답의 수예요. 질문이 사이즈를 묻지는 않았어요. ${pairSource(data)}</p>`;
}
export const canSample = (data) => says(data).length > 1;
