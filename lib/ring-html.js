// 반지 화면에서 데이터가 들어가는 조각. 첫 HTML(functions/_middleware.js의 data-slot)과 화면(React)이 같이 쓴다
import { BULGARI, CHECKED, SOURCES, TIFFANY, cartierSpan } from './ring.js';
import { RING_FACTS as F } from './ring-facts.js';
import { genrankBrandUrl, genrankCategoryUrl } from './catalog.js';
import { shoppingSearchUrl } from './naver.js';
import { esc, shortDate, weekLabel } from './ko.js';
import { JEWELRY, RING_QUESTION } from './ring-question.js';

const out = (href, text) => `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(text)}</a>`;
export const questionUrl = `https://www.genrank.com/ko-kr/q/${RING_QUESTION}`;
const NAME = { cartier: '까르띠에', tiffany: '티파니', bulgari: '불가리' };

/** 두 공식 표가 같은 둘레를 다른 한국 호수로 적은 곳 (둘레가 똑같이 적힌 줄만 견준다) */
export const tableGaps = TIFFANY.flatMap((t) => {
  const b = BULGARI.find((x) => x.mm === t.mm);
  return b && b.ho !== t.kr ? [{ mm: t.mm, bulgari: b.ho, tiffany: t.kr }] : [];
});

const said = (b) => (b ? `<p class="sz-said">최근 4주 AI 답 ${b.trials}번 중 ${b.mentions}번에 나온 브랜드. ${out(genrankBrandUrl(b.slug), 'GenRank.com에서 보기')}</p>` : '');

function card(table, s, b) {
  let num = '', note = '';
  if (table === 'cartier') {
    const span = cartierSpan(s);
    if (!span) return '';
    num = span.min === span.max ? `${span.min}` : `${span.min}~${span.max}`;
    note = `<ul class="sz-lines">${s.cartier.map((c) => `<li>${esc(c.line)} <b class="num">${c.size}</b></li>`).join('')}</ul>`;
  } else if (table === 'tiffany') {
    if (!s.tiffany.inTable) return '';
    num = `${s.tiffany.size}`;
    note = `<p>티파니 표의 한국 호수로는 ${s.tiffany.kr}호예요.</p>`;
  } else {
    num = `${s.bulgari}`;
    note = `<p>불가리 표의 한국 호수로는 ${s.ho}호예요.</p>`;
  }
  return `<li class="sz sz-${table}"><h3>${NAME[table]}</h3><p class="sz-num num">${num}</p>${note}${said(b)}<p class="sz-src">${out(SOURCES[table], `${NAME[table]} 공식 사이즈표`)}</p></li>`;
}

/** 이 반지를 브랜드마다 몇으로 주문하나. data가 없어도(아직·오류) 공식 표 세 개는 보여 준다 */
export function sizesBlock(s, data) {
  const brands = data?.brands ?? [];
  const of = (t) => brands.find((b) => b.table === t);
  const order = ['cartier', 'tiffany', 'bulgari'].sort((a, b) => (of(b)?.mentions ?? 0) - (of(a)?.mentions ?? 0));
  const rest = brands.filter((b) => !b.table);
  return `<ul class="sizes">${order.map((t) => card(t, s, of(t))).join('')}</ul>`
    + (rest.length ? `<div class="sz-rest"><h3>AI가 같이 꺼낸 다른 브랜드</h3><p>공식 사이즈표를 확인하지 못한 곳이에요. 안지름 ${s.id}mm라고 말하고 몇 호인지 물어보세요.</p><ul>${rest.map((b) => `<li>${out(genrankBrandUrl(b.slug), b.name)} <span class="num">답 ${b.trials}번 중 ${b.mentions}번</span> ${out(shoppingSearchUrl(`${b.name} 반지 ${s.ho}호`), '네이버 쇼핑')}</li>`).join('')}</ul></div>` : '')
    + `<p class="sz-foot">사이즈표는 ${CHECKED}에 확인했어요. ${brands.length ? `브랜드 언급 수 출처: ${out(genrankCategoryUrl(JEWELRY), 'GenRank.com')}, ${weekLabel(data.week_start)} 측정${data.window ? `(${shortDate(data.window.from_week)}~${shortDate(data.window.to_week)} 주 합계)` : ''}. 품질이나 판매 순위가 아니에요.` : `출처: ${out(genrankCategoryUrl(JEWELRY), 'GenRank.com')}`}</p>`;
}

/** AI는 호수를 뭐라고 하나 */
export function talkBlock(data) {
  const t = data?.talk;
  return `<p class="tk-main"><b class="num">${F.answers}편 중 ${F.need}편</b>이 반지는 사이즈를 알아야 한다고 했어요. 재는 방법을 알려 준 답은 <b class="num">${F.measure}편</b>이에요.</p>`
    + (t?.lines?.length ? `<ul class="tk-lines">${t.lines.slice(0, 2).map((l) => `<li><q>${esc(l.line)}</q><span>${esc(l.ai)}, ${weekLabel(t.week_start)}</span></li>`).join('')}</ul>` : '')
    + `<p class="sz-foot">질문 ${out(questionUrl, '선물하기 좋은 주얼리는?')}의 답, ${weekLabel(F.from)}부터 ${weekLabel(F.to)}까지 ${F.weeks}주치. 출처: GenRank.com. <a href="/how#ring">어떻게 셌나</a></p>`;
}
