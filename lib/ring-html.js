// 반지 화면에서 데이터가 들어가는 조각. 첫 HTML(functions/_middleware.js의 data-slot)과 화면(React)이 같이 쓴다
import { BRANDS as NAME, BULGARI, CARTIER, CHECKED, HO_PAGES, RESIZE, SOURCES, TIFFANY, cartierSpan, checkedOn, idOfHo, resizeOf, rulerOf, sizesOf } from './ring.js';
import { RING_FACTS } from './ring-facts.js';
import { genrankBrandUrl, genrankCategoryUrl } from './catalog.js';
import { shoppingSearchUrl } from './naver.js';
import { esc, shortDate, weekLabel, iga } from './ko.js';
import { JEWELRY, PAIR_QUESTIONS, QUESTIONS, RING_QUESTION } from './ring-question.js';
import { LINES, modelNote, ringsFor } from './ring-lines.js';

const out = (href, text) => `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(text)}</a>`;
const genrankQuestion = (slug) => `https://www.genrank.com/ko-kr/q/${slug}`;
export const questionUrl = genrankQuestion(RING_QUESTION);
export const pairQuestionUrls = PAIR_QUESTIONS.map((q) => ({ ...q, url: genrankQuestion(q.slug) }));
const storeUrl = (t) => `https://map.naver.com/p/search/${encodeURIComponent(`${NAME[t]} 매장`)}`;
/** 센 기간: 2026년 10월 25일 주부터 …까지 9주치 */
const period = (F) => `${weekLabel(F.from)}부터 ${weekLabel(F.to)}까지 ${F.weeks}주치${F.missed ? `(${F.missed}주는 답을 받지 못해 빠졌어요)` : ''}`;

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
  } else if (table === 'boucheron') {
    if (!s.boucheron) return '';
    num = `${s.boucheron.usual}`;
    note = `<p>콰트로는 한 사이즈 큰 ${s.boucheron.quatre}. ${out(RESIZE.quatre.url, '구매 후 조절할 수 없어요')}</p>`;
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
    return `<div class="ru-r"><h3>${t ? `<a href="/ring/${t}">${esc(r.name)}</a>` : esc(r.name)}${b ? ` ${out(genrankBrandUrl(b.slug), `GenRank.com ${NAME[t]}`)}` : ''}</h3><span class="sr-only">${on ? on.n : '표에 없음'}</span><p class="num" aria-hidden="true">${r.marks.map((m) => `<i${m.on ? ' class="on"' : m.tight ? ' class="tight"' : ''} style="left:${m.at.toFixed(1)}%">${m.n}</i>`).join('')}</p></div>`;
  };
  return `<div class="ru"><p class="ru-mm num">안지름 ${s.id}mm</p>${rulerOf(s.id).map(row).join('')}</div>`;
}

/** 이 반지를 브랜드마다 몇으로 주문하나. data가 없어도(아직·오류) 공식 표 세 개는 보여 준다 */
export function sizesBlock(s, data) {
  const brands = data?.brands ?? [];
  const rest = brands.filter((b) => !b.table);
  return `${rulerBlock(s, data)}<details class="sz-more"><summary>까르띠에 다른 라인과 공식 사이즈표</summary><ul class="sizes">${byMentions(data).map(({ t, b }) => card(t, s, b)).join('')}</ul></details>`
    + (rest.length ? `<div class="sz-rest"><h3>AI가 같이 꺼낸 다른 브랜드</h3><p>공식 사이즈표를 확인하지 못한 곳이에요. 안지름 ${s.id}mm라고 말하고 몇 호인지 물어보세요.</p><ul>${rest.map((b) => `<li><a href="/c/jewelry?b=${encodeURIComponent(b.slug)}">${esc(b.name)}</a> ${out(genrankBrandUrl(b.slug), `답 ${b.trials}번 중 ${b.mentions}번`)} ${out(shoppingSearchUrl(`${b.name} 반지 ${s.ho}호`), '네이버 쇼핑')}</li>`).join('')}</ul></div>` : '')
    + `<p class="sz-foot">사이즈표는 ${CHECKED}(부쉐론은 ${checkedOn('boucheron')})에 확인했어요. ${brands.length ? `브랜드 언급 수 출처: ${out(genrankCategoryUrl(JEWELRY), 'GenRank.com')}, ${weekLabel(data.week_start)} 측정${data.window ? `(${shortDate(data.window.from_week)}~${shortDate(data.window.to_week)} 주 합계)` : ''}. 품질이나 판매 순위가 아니에요.` : `출처: ${out(genrankCategoryUrl(JEWELRY), 'GenRank.com')}`}</p>`;
}

/** 재자마자 보는 답: AI가 커플링·웨딩 밴드 답에서 이름을 말한 반지마다, 이 호수면 몇으로 주문하나. 공식 표가 있는 반지만 */
const MAX_RINGS = 5;
const factsOf = (data) => (data?.facts?.rings ? data.facts : RING_FACTS);
export const orderRings = (s, data) => ringsFor(s, factsOf(data).rings).filter((r) => r.num).slice(0, MAX_RINGS).map((r) => ({ ...r, note: modelNote(r) }));
/** 잰 숫자까지 넣어 찾는다. 모델마다 숫자가 다르면 이름으로만 */
export const priceUrl = (r) => shoppingSearchUrl(`${r.name} 반지${r.models?.length > 1 ? '' : ` ${r.num}`}`);
const orderRows = (s, data) => `<ol class="od">${orderRings(s, data).map((r) => `<li><b class="num">${r.num}</b><div><a href="/ring/${r.table}">${esc(r.name)}</a><span class="num">${r.note ? `${esc(r.note)}. ` : ''}${out(pairQuestionUrls[0].url, `AI 답 ${r.n}편`)}</span></div><a href="${esc(priceUrl(r))}" target="_blank" rel="noopener" aria-label="${esc(`${r.name} ${r.num} 가격 보기`)}">가격 보기</a></li>`).join('')}</ol>`;
/** 재자마자 보는 한 화면용 짧은 설명과 출처 */
export const orderSource = (data) => `AI 답 ${factsOf(data).pair.answers}편에 많이 나온 순서예요. ${pairSource(data)}`;
/** 고른 반지를 산 뒤에 사이즈를 고칠 수 있나. 브랜드 공식 안내에서 확인한 말만 */
export function resizeLine(ring) {
  const r = resizeOf(ring);
  return r ? `${r.never ? `<b>${r.text}</b>` : r.text} ${out(r.url, r.source)}` : '';
}
export const pairSource = (data) => `출처: ${pairQuestionUrls.map((q, i) => out(q.url, i ? '웨딩 밴드' : 'GenRank.com 커플링')).join(', ')} 질문, ${weekLabel(factsOf(data).to)}까지`;
/** 이번 주 답에서 무엇이 달라졌나 (지난주와 견줌) */
export function weekLine(s, data) {
  const R = data?.rings, P = data?.prev;
  const now = R ? ringsFor(s, R.n) : [];
  if (!now.length) return '';
  const fresh = P ? now.filter((r) => !P.n[r.id]) : [];
  return `이번 주 답 ${R.answers}편에서는 ${esc(now[0].name)}${iga(now[0].name)} ${now[0].n}편으로 가장 많았어요${P ? `(지난주는 ${P.answers}편 중 ${P.n[now[0].id] ?? 0}편)` : ''}.${fresh.length ? ` 지난주에 없다가 나온 반지는 ${fresh.map((r) => esc(r.name)).join(', ')}예요.` : ''}`;
}
/** 사고 나면 사이즈를 고칠 수 없는 콰트로를 AI가 얼마나 말했고, 그렇다고 몇 번 알려 줬나 */
const NTH = ['가장 많이', '두 번째로 많이', '세 번째로 많이'];
const quatreOf = (data) => {
  const F = data?.facts?.pair?.fix === undefined ? RING_FACTS : data.facts; // 예전 저장본에는 fix가 없다
  return { F, n: F.rings.quatre, fix: F.pair.fix, nth: Object.values(F.rings).filter((x) => x > F.rings.quatre).length };
};
export const quatreTitle = (data) => `AI가 ${NTH[quatreOf(data).nth] ?? '자주'} 말한 반지, 사고 나면 사이즈를 못 고쳐요.`;
export function quatreBlock(data) {
  const { F, n, fix } = quatreOf(data);
  return `<dl class="pr"><div><dt>콰트로를 말한 답</dt><dd class="num">${n}편</dd></div><div><dt>못 고친다고 알린 답</dt><dd class="num">${fix}편</dd></div></dl>`
    + `<p class="tk-main">부쉐론은 콰트로 반지가 ${out(RESIZE.quatre.url, '구매 후 사이즈 조절이 안 된다')}고 안내해요. 사기 전에 재야 하는 반지예요.</p>`
    + `<p class="sz-foot">커플링과 웨딩 밴드를 물은 AI 답 ${F.pair.answers}편에서 셌어요. 고치기 어렵다고만 한 답도 알린 답에 넣었어요. 질문이 수선을 묻지는 않았어요. 답 모두 보기: ${PAIR_QUESTIONS.map((q) => `<a href="/q/${q.slug}">${esc(q.text)}</a>`).join(', ')}. 출처: ${pairQuestionUrls.map((q, i) => out(q.url, `GenRank.com 질문 ${i + 1}`)).join(', ')}, ${period(F)}</p>`;
}
/** 순서를 어떻게 정했는지, 이번 주에는 어땠는지, 표가 없는 반지는 어떻게 하는지 */
export function orderNote(s, data) {
  const F = factsOf(data);
  const none = ringsFor(s, F.rings).filter((r) => !r.table);
  return `<p class="od-src">커플링과 웨딩 밴드를 물은 AI 답 ${F.pair.answers}편에 많이 나온 순서예요. ${weekLine(s, data)} 품질이나 판매 순위가 아니에요. ${none.length ? `${none.map((r) => `${esc(r.name)}(${r.n}편)`).join(', ')}는 공식 표를 확인하지 못했어요. 안지름 ${s.id}mm라고 말하고 물어보세요. ` : ''}출처: ${pairQuestionUrls.map((q) => out(q.url, `GenRank.com “${q.text}”`)).join(', ')}, ${period(F)}</p>`;
}
export const orderBlock = (s, data) => orderRows(s, data) + orderNote(s, data);
/** 매장에 전화하거나 찾아가려는 사람에게 */
export const storesBlock = () => `<p class="od-shop">매장 찾기 ${Object.keys(NAME).map((t) => out(storeUrl(t), NAME[t])).join(' ')}</p>`;

/** AI가 한 답에서 함께 말하는 두 반지가 같은 손가락에서 다른 숫자라는 사실 */
export function pairBlock(s, data) {
  const F = data?.facts ?? RING_FACTS;
  const of = (line) => s.cartier.find((c) => c.line === line)?.size;
  const a = of('러브 스몰'), b = of('트리니티 라지'), small = of('트리니티 클래식 스몰');
  const P = F.pair;
  return `${a && b ? `<dl class="pr"><div><dt>러브 스몰</dt><dd class="num">${a}</dd></div><div><dt>트리니티 라지</dt><dd class="num">${b}</dd></div></dl>` : ''}`
    + `<p class="tk-main">커플링과 웨딩 밴드를 물은 답 <b class="num">${P.answers}편 중 ${P.both}편</b>이 러브와 트리니티를 함께 말했어요. 사이즈가 서로 다르다고 알려 준 답은 <b class="num">${P.warn}편</b>이에요.</p>`
    + `<p class="sz-foot">사이즈는 ${out(SOURCES.cartier, '까르띠에 공식 사이즈표')}.${small ? ` 트리니티 클래식 스몰은 ${small}이에요.` : ''} AI 답에는 어느 폭인지 나오지 않아요. 질문에서 사이즈를 묻지는 않았어요. 답 모두 보기: ${PAIR_QUESTIONS.map((q) => `<a href="/q/${q.slug}">${esc(q.text)}</a>`).join(', ')}. 출처: ${pairQuestionUrls.map((q, i) => out(q.url, `GenRank.com 질문 ${i + 1}`)).join(', ')}, ${period(F)}</p>`;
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
  } else if (table === 'boucheron') {
    lead = `<p class="r-sub">부쉐론은 손가락 둘레 mm가 그대로 사이즈예요. 콰트로는 ${out(RESIZE.quatre.url, '구매 후 조절할 수 없고')}, 평소보다 ${out('https://www.boucheron.com/us/choose-my-quatre-ring', '한 사이즈 크게')} 고르라고 안내해요.</p>`;
    head = ['국내 호수', '손가락 둘레', '평소 사이즈', '콰트로'];
    rows = HO_PAGES.map((n) => { const s = sizesOf(idOfHo(n)); return [link(n), `${s.around}mm`, s.boucheron?.usual ?? '표에 없음', s.boucheron?.quatre ?? '표에 없음']; });
  } else {
    lead = '<p class="r-sub">불가리 숫자는 국내 호수에 40을 더한 값과 같아요. 국내 11호는 51이에요.</p>';
    head = ['국내 호수', '불가리 사이즈', '손가락 둘레'];
    rows = BULGARI.filter((x) => HO_PAGES.includes(x.ho)).map((x) => [link(x.ho), x.eu, `${x.mm}mm`]);
  }
  return (b ? `<section class="r-sec br-ai"><h2 class="sec-title">AI는 ${name}를 얼마나 꺼냈나.</h2><p class="tk-main">AI 서비스 ${b.surfaces}곳 중 <b class="num">${b.on}곳</b>, 최근 4주 답 ${b.trials}번 중 <b class="num">${b.mentions}번</b>에 나왔어요.</p><p class="sz-foot">주얼리 추천 질문 전체에서 센 수예요. 품질이나 판매 순위가 아니에요. 출처: ${out(genrankBrandUrl(b.slug), `GenRank.com ${name}`)}, ${weekLabel(data.week_start)} 측정. <a href="/c/jewelry?b=${encodeURIComponent(b.slug)}">선물로 겹치기 쉬운지 보기</a></p></section>` : '')
    + `<section class="r-sec"><h2 class="sec-title">${name} 사이즈표.</h2>${lead}<table class="br-t"><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody class="num">${rows.map((r) => `<tr>${r.map((c, i) => (i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`)).join('')}</tr>`).join('')}</tbody></table><p class="sz-foot">${checkedOn(table)}에 ${out(SOURCES[table], `${name} 공식 사이즈표`)}에서 확인했어요. 폭이 넓은 반지는 더 끼니 교환되는지 먼저 물어보세요.</p></section>`
    + (table === 'boucheron' ? `<section class="r-sec br-ai"><h2 class="sec-title">${quatreTitle(data)}</h2>${quatreBlock(data)}</section>` : '')
    + (table === 'cartier' ? `<section class="r-sec br-ai"><h2 class="sec-title">같은 손가락, 같은 까르띠에인데 숫자가 달라요.</h2>${pairBlock(sizesOf(idOfHo(11)), data)}</section>` : '');
}

/** 센 수를 그대로 제목으로 쓴다. 결과가 바뀌면 제목도 바뀐다 */
export const talkTitle = (data) => {
  const F = data?.facts ?? RING_FACTS;
  return `AI 답 ${F.answers}편 중 ${F.away}편은 사이즈 때문에 다른 주얼리를 권했어요.`;
};
/** AI는 호수를 뭐라고 하나. 인용은 제목대로 사이즈를 이유로 다른 주얼리를 권한 문장만 */
export function talkBlock(data) {
  const F = data?.facts ?? RING_FACTS;
  const t = data?.talk;
  const lines = (t?.lines ?? []).filter((l) => l.away).slice(0, 2);
  return `<p class="tk-main">그중에 반지 재는 방법을 알려 준 답은 <b class="num">${F.measure}편</b>이에요.</p>`
    + (lines.length ? `<ul class="tk-lines">${lines.map((l) => `<li><q>${esc(l.line)}</q><span>${esc(l.ai)}, ${weekLabel(t.week_start)}</span></li>`).join('')}</ul>` : '')
    + `<p class="tk-all"><a href="/q/${RING_QUESTION}">답 ${F.answers}편 모두 보기</a></p><p class="sz-foot">질문은 “선물하기 좋은 주얼리는?”이고, 재는 방법을 묻지는 않았어요. 출처: ${out(questionUrl, 'GenRank.com')}, ${period(F)}. <a href="/how#ring">어떻게 셌나</a></p>`;
}

/** 줄 날까지 며칠 */
export const daysBlock = (days) => days.map((d) => `<li><span>${esc(d.name)}</span><b class="num">${d.left ? `${d.left}일 남음` : '오늘'}</b>${d.left ? `<a href="/api/remind?d=${d.date}">캘린더에 넣기</a>` : ''}</li>`).join('');

/** /q/{질문}: 센 답을 하나씩. d = lib/ring-data.js getQuestion() */
const nameOf = (id) => LINES.find((l) => l.id === id)?.name ?? id;
export function questionHead(d) {
  const all = d.weeks.flatMap((w) => w.rows);
  const n = (k) => all.filter((r) => r[k]).length;
  if (d.slug === RING_QUESTION) return { all, title: `AI 답 ${all.length}편 중 ${n('away')}편은 사이즈 때문에 다른 주얼리를 권했어요.`, sub: `반지를 재는 방법을 말한 답은 ${n('measure')}편이에요. 질문이 재는 방법을 묻지는 않았어요.` };
  const quatre = all.filter((r) => r.rings?.includes('quatre')).length;
  return { all, title: `AI 답 ${all.length}편 중 ${quatre}편이 부쉐론 콰트로를 말했어요.`, sub: `콰트로는 구매 후 사이즈를 조절할 수 없는 반지예요. 고칠 수 없거나 어렵다고 알려 준 답은 ${n('fix')}편이에요. 질문이 수선을 묻지는 않았어요.` };
}
export const questionTitle = (d) => `“${d.text}” AI 답 ${d.weeks.reduce((n, w) => n + w.rows.length, 0)}편 | 빼 둔 반지`;
export function questionBlock(d) {
  const ring = d.slug === RING_QUESTION;
  const h = questionHead(d);
  const count = {};
  for (const r of h.all) for (const id of r.rings ?? []) count[id] = (count[id] ?? 0) + 1;
  const top = Object.keys(count).sort((a, b) => count[b] - count[a]).slice(0, 3);
  const cols = ring ? [['다른 주얼리', (r) => r.away], ['크기 필요', (r) => r.need], ['재는 법', (r) => r.measure]] : top.map((id) => [nameOf(id), (r) => r.rings?.includes(id)]);
  const tag = (r) => (ring ? [r.away && '사이즈 때문에 다른 주얼리를 권함', !r.away && r.need && '크기를 알아야 한다고 함', r.how && '크기를 알아낼 길을 말함', r.measure && '재는 법을 말함'].filter(Boolean) : [r.fix && '콰트로는 고치기 어렵다고 알림', ...(r.rings ?? []).map(nameOf)].filter(Boolean)).join(', ');
  const week = (w, i) => {
    const said = w.rows.filter((r) => r.line), quiet = w.rows.filter((r) => !r.line);
    return `<details class="sz-more"${i ? '' : ' open'}><summary>${weekLabel(w.week)}, 답 ${w.rows.length}편</summary><ul class="qa">${said.map((r) => `<li><q>${esc(r.line)}</q><span>${esc(r.ai)}. ${esc(tag(r))}</span></li>`).join('')}</ul>${quiet.length ? `<p class="r-note">${ring ? '반지 크기를 말하지 않은 답' : '세는 반지 이름이 없는 답'}: ${quiet.map((r) => esc(r.ai)).join(', ')}</p>` : ''}</details>`;
  };
  return `<section class="r-out r-q"><p class="r-qt">“${esc(d.text)}”</p><h1 class="r-h">${esc(h.title)}</h1><p class="r-sub">${esc(h.sub)}</p><div class="btns"><a class="btn" href="/">빼 둔 반지로 재기</a></div></section>`
    + `<section class="r-sec r-qs"><h2 class="sec-title">주마다 센 수.</h2><table class="br-t"><thead><tr><th scope="col">측정한 주</th><th scope="col">답</th>${cols.map(([t]) => `<th scope="col">${esc(t)}</th>`).join('')}</tr></thead><tbody class="num">${d.weeks.map((w) => `<tr><th scope="row">${shortDate(w.week)}</th><td>${w.rows.length}</td>${cols.map(([, f]) => `<td>${w.rows.filter(f).length}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="sz-foot">GenRank.com이 주마다 AI 서비스 여러 곳에 같은 질문을 하고 받은 답이에요. AI 서비스 수가 달라져서 답 수도 주마다 달라요.</p></section>`
    + `<section class="r-sec r-qs"><h2 class="sec-title">답을 하나씩.</h2>${d.weeks.map(week).join('')}<p class="sz-foot">AI가 쓴 문장을 90자까지 옮겼어요. 문장 속 가격이나 인기 이야기가 맞는지는 확인하지 않았어요. 낱말로 세는 규칙이라 한두 편은 다르게 셀 수 있어요. 출처: ${out(genrankQuestion(d.slug), `GenRank.com “${d.text}”`)}, ${weekLabel(d.from)}부터 ${weekLabel(d.to)}까지. <a href="/how#ring">어떻게 셌나</a></p>`
    + `<p class="r-note">다른 질문: ${Object.entries(QUESTIONS).filter(([slug]) => slug !== d.slug).map(([slug, text]) => `<a href="/q/${slug}">${esc(text)}</a>`).join(' ')}</p></section>`;
}
