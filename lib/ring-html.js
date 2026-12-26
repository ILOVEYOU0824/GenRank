// 반지 화면에서 데이터가 들어가는 조각. 첫 HTML(functions/_middleware.js의 data-slot)과 화면(React)이 같이 쓴다
import { BRANDS as NAME, BULGARI, CARTIER, CHECKED, HO_PAGES, SOURCES, TIFFANY, cartierSpan, idOfHo, rulerOf, sizesOf } from './ring.js';
import { RING_FACTS } from './ring-facts.js';
import { genrankBrandUrl, genrankCategoryUrl } from './catalog.js';
import { shoppingSearchUrl } from './naver.js';
import { esc, shortDate, weekLabel } from './ko.js';
import { JEWELRY, PAIR_QUESTIONS, RING_QUESTION } from './ring-question.js';

const out = (href, text) => `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(text)}</a>`;
export const questionUrl = `https://www.genrank.com/ko-kr/q/${RING_QUESTION}`;
export const pairQuestionUrls = PAIR_QUESTIONS.map((q) => ({ ...q, url: `https://www.genrank.com/ko-kr/q/${q.slug}` }));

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
  return `<li class="sz sz-${table}"><div><h3><a href="/ring/${table}">${NAME[table]}</a></h3><p class="sz-num num">${num}</p></div><div>${note}${said(b)}<p class="sz-src">${out(SOURCES[table], `${NAME[table]} 공식 사이즈표`)}</p></div></li>`;
}

const byMentions = (data) => {
  const of = (t) => (data?.brands ?? []).find((b) => b.table === t);
  return Object.keys(NAME).map((t) => ({ t, b: of(t) })).sort((x, y) => (y.b?.mentions ?? 0) - (x.b?.mentions ?? 0));
};

/** 위에서 본 반지 그림. 안쪽 선의 길이가 안지름이다 (그림 한 변 30mm, 안지름 17.3mm 비율) */
export const ringFigure = (s) => `<div class="fig" aria-hidden="true"><img src="/img/ring.webp" width="720" height="720" alt=""><span class="num">${s.id}mm</span></div>`;

/** 눈금자: 반지는 하나인데 줄마다 걸리는 숫자가 다르다. 숫자 자리는 공식 표의 둘레 그대로 */
const SCALE_OF = { 티파니: 'tiffany', 불가리: 'bulgari', '까르띠에 러브 스몰': 'cartier' };
export function rulerBlock(s, data) {
  const row = (r) => {
    const t = SCALE_OF[r.name], b = (data?.brands ?? []).find((x) => t && x.table === t), on = r.marks.find((m) => m.on);
    return `<div class="ru-r"><h3>${t ? `<a href="/ring/${t}">${esc(r.name)}</a>` : esc(r.name)}${b ? ` ${out(genrankBrandUrl(b.slug), `AI 답 ${b.mentions}번`)}` : ''}</h3><span class="sr-only">${on ? on.n : '표에 없음'}</span><p class="num" aria-hidden="true">${r.marks.map((m) => `<i${m.on ? ' class="on"' : m.tight ? ' class="tight"' : ''} style="left:${m.at.toFixed(1)}%">${m.n}</i>`).join('')}</p></div>`;
  };
  return `<div class="ru"><p class="ru-mm num">안지름 ${s.id}mm</p>${rulerOf(s.id).map(row).join('')}</div>`;
}

/** 이 반지를 브랜드마다 몇으로 주문하나. data가 없어도(아직·오류) 공식 표 세 개는 보여 준다 */
export function sizesBlock(s, data) {
  const brands = data?.brands ?? [];
  const rest = brands.filter((b) => !b.table);
  return `${rulerBlock(s, data)}<details class="sz-more"><summary>까르띠에 다른 라인과 공식 사이즈표</summary><ul class="sizes">${byMentions(data).map(({ t, b }) => card(t, s, b)).join('')}</ul></details>`
    + (rest.length ? `<div class="sz-rest"><h3>AI가 같이 꺼낸 다른 브랜드</h3><p>공식 사이즈표를 확인하지 못한 곳이에요. 안지름 ${s.id}mm라고 말하고 몇 호인지 물어보세요.</p><ul>${rest.map((b) => `<li><a href="/c/jewelry?b=${encodeURIComponent(b.slug)}">${esc(b.name)}</a> ${out(genrankBrandUrl(b.slug), `답 ${b.trials}번 중 ${b.mentions}번`)} ${out(shoppingSearchUrl(`${b.name} 반지 ${s.ho}호`), '네이버 쇼핑')}</li>`).join('')}</ul></div>` : '')
    + `<p class="sz-foot">사이즈표는 ${CHECKED}에 확인했어요. ${brands.length ? `브랜드 언급 수 출처: ${out(genrankCategoryUrl(JEWELRY), 'GenRank.com')}, ${weekLabel(data.week_start)} 측정${data.window ? `(${shortDate(data.window.from_week)}~${shortDate(data.window.to_week)} 주 합계)` : ''}. 품질이나 판매 순위가 아니에요.` : `출처: ${out(genrankCategoryUrl(JEWELRY), 'GenRank.com')}`}</p>`;
}

/** 재자마자 보는 답: AI가 많이 꺼낸 브랜드 순서로, 몇으로 주문하나 */
export function orderBlock(s, data) {
  const num = (t) => {
    if (t === 'tiffany') return s.tiffany.inTable ? `${s.tiffany.size}` : null;
    if (t === 'bulgari') return `${s.bulgari}`;
    const c = cartierSpan(s);
    return c && (c.min === c.max ? `${c.min}` : `${c.min}~${c.max}`);
  };
  const rows = byMentions(data).map((x) => ({ ...x, n: num(x.t) })).filter((x) => x.n);
  const some = rows.some((x) => x.b);
  return `<ul class="od">${rows.map(({ t, b, n }) => `<li><a href="/ring/${t}">${NAME[t]}</a><b class="num">${n}</b>${b ? `<span class="num">${out(genrankBrandUrl(b.slug), `AI 답 ${b.mentions}번`)}</span>` : ''}</li>`).join('')}</ul>`
    + (some ? `<p class="od-src">최근 4주 AI 답 ${data.brands[0].trials}번에서 많이 나온 브랜드 순서예요. 출처: ${out(genrankCategoryUrl(JEWELRY), 'GenRank.com')}, ${weekLabel(data.week_start)} 측정</p>` : '');
}

/** AI가 함께 권하는 두 반지가 같은 손가락에서 다른 숫자라는 사실 */
export function pairBlock(s, data) {
  const F = data?.facts ?? RING_FACTS;
  const of = (line) => s.cartier.find((c) => c.line === line)?.size;
  const a = of('러브 스몰'), b = of('트리니티 라지');
  const P = F.pair;
  return `${a && b ? `<dl class="pr"><div><dt>러브 스몰</dt><dd class="num">${a}</dd></div><div><dt>트리니티 라지</dt><dd class="num">${b}</dd></div></dl>` : ''}`
    + `<p class="tk-main">커플링과 웨딩 밴드를 물은 답 <b class="num">${P.answers}편 중 ${P.both}편</b>이 러브와 트리니티를 함께 권했어요. 사이즈가 서로 다르다고 알려 준 답은 <b class="num">${P.warn}편</b>이에요.</p>`
    + `<p class="sz-foot">사이즈는 ${out(SOURCES.cartier, '까르띠에 공식 사이즈표')}. 답은 GenRank.com 질문 ${pairQuestionUrls.map((q) => out(q.url, q.text)).join(', ')}에서 ${weekLabel(F.from)}부터 ${weekLabel(F.to)}까지 ${F.weeks}주치를 셌어요. <a href="/how#ring">어떻게 셌나</a></p>`;
}

/** /ring/{브랜드}: 호수마다 이 브랜드에서는 몇인지. 공식 표를 확인한 세 곳만 */
export function brandPageBlock(table, data) {
  const b = byMentions(data).find((x) => x.t === table)?.b;
  const name = NAME[table];
  const link = (n) => `<a href="/ring/${n}">${n}호</a>`;
  let lead = '', head = [], rows = [];
  if (table === 'cartier') {
    const base = '다른 컬렉션';
    lead = `<p class="r-sub">같은 손가락이라도 라인마다 숫자가 달라요. 아래 기본 사이즈에서 이만큼 바꾸세요.</p><ul class="br-add">${CARTIER.filter((c) => c.line !== base).map((c) => `<li><span>${esc(c.line)}</span><b class="num">${c.add > 0 ? `${c.add} 크게` : `${-c.add} 작게`}</b></li>`).join('')}</ul>`;
    head = ['국내 호수', '손가락 둘레', '기본 사이즈'];
    rows = HO_PAGES.map((n) => { const s = sizesOf(idOfHo(n)); return [link(n), `${s.around}mm`, s.cartier.find((c) => c.line === base)?.size ?? '표에 없음']; });
  } else if (table === 'tiffany') {
    lead = '<p class="r-sub">티파니는 0.5 단위로 나가요. 한국 호수도 티파니 표에 적힌 숫자라, 다른 매장의 호수와 한 호쯤 다를 수 있어요.</p>';
    head = ['티파니 사이즈', '한국 호수', '안지름'];
    rows = TIFFANY.map((t) => [t.size, `${t.kr}호`, `${t.id}mm`]);
  } else {
    lead = '<p class="r-sub">불가리 숫자는 국내 호수에 40을 더한 값과 같아요. 국내 11호는 51이에요.</p>';
    head = ['국내 호수', '불가리 사이즈', '손가락 둘레'];
    rows = BULGARI.filter((x) => HO_PAGES.includes(x.ho)).map((x) => [link(x.ho), x.eu, `${x.mm}mm`]);
  }
  return (b ? `<section class="r-sec br-ai"><h2 class="sec-title">AI는 ${name}를 얼마나 꺼냈나.</h2><p class="tk-main">AI 서비스 ${b.surfaces}곳 중 <b class="num">${b.on}곳</b>, 최근 4주 답 ${b.trials}번 중 <b class="num">${b.mentions}번</b>에 나왔어요.</p><p class="sz-foot">주얼리 추천 질문 전체에서 센 수예요. 품질이나 판매 순위가 아니에요. 출처: ${out(genrankBrandUrl(b.slug), `GenRank.com ${name}`)}, ${weekLabel(data.week_start)} 측정. <a href="/c/jewelry?b=${encodeURIComponent(b.slug)}">선물로 겹치기 쉬운지 보기</a></p></section>` : '')
    + `<section class="r-sec"><h2 class="sec-title">${name} 사이즈표.</h2>${lead}<table class="br-t"><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody class="num">${rows.map((r) => `<tr>${r.map((c, i) => (i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`)).join('')}</tr>`).join('')}</tbody></table><p class="sz-foot">${CHECKED}에 ${out(SOURCES[table], `${name} 공식 사이즈표`)}에서 확인했어요. 폭이 넓은 반지는 더 끼니 교환되는지 먼저 물어보세요.</p></section>`;
}

/** 센 결과가 바뀌면 제목도 바뀐다 */
export const talkTitle = (data) => {
  const F = data?.facts ?? RING_FACTS;
  if (F.away * 2 > F.answers) return 'AI는 반지 말고 목걸이를 권해요.';
  return F.measure ? 'AI는 반지 호수를 이렇게 말해요.' : 'AI는 반지 재는 법을 말하지 않아요.';
};
/** AI는 호수를 뭐라고 하나 */
export function talkBlock(data) {
  const F = data?.facts ?? RING_FACTS;
  const t = data?.talk;
  return `<p class="tk-main"><b class="num">${F.answers}편 중 ${F.away}편</b>이 사이즈 때문에 반지보다 목걸이 같은 다른 주얼리가 낫다고 했어요. 반지 재는 방법을 알려 준 답은 <b class="num">${F.measure}편</b>이에요.</p>`
    + (t?.lines?.length ? `<ul class="tk-lines">${t.lines.slice(0, 2).map((l) => `<li><q>${esc(l.line)}</q><span>${esc(l.ai)}, ${weekLabel(t.week_start)}</span></li>`).join('')}</ul>` : '')
    + `<p class="sz-foot">질문 ${out(questionUrl, '선물하기 좋은 주얼리는?')}의 답, ${weekLabel(F.from)}부터 ${weekLabel(F.to)}까지 ${F.weeks}주치. 출처: GenRank.com. <a href="/how#ring">어떻게 셌나</a></p>`;
}
