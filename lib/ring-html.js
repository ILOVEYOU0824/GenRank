// 반지 화면에서 데이터가 들어가는 조각. 첫 HTML(functions/_middleware.js의 data-slot)과 화면(React)이 같이 쓴다
import { BRANDS as NAME, BULGARI, CARTIER, CHECKED, HO_PAGES, RESIZE, SOURCES, TIFFANY, cartierSpan, checkedOn, idOfHo, resizeOf, rulerOf, sampleCode, sizesOf, tiffanySpan } from './ring.js';
import { RING_FACTS } from './ring-facts.js';
import { genrankBrandUrl, genrankCategoryUrl } from './catalog.js';
import { shoppingSearchUrl } from './naver.js';
import { esc, shortDate, weekLabel, iga, eul, eun, hasBatchim } from './ko.js';
import { JEWELRY, PAIR_QUESTIONS, QUESTIONS, RING_QUESTION } from './ring-question.js';
import { LINES, modelNote, numOf, ringsFor } from './ring-lines.js';

const out = (href, text) => `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(text)}</a>`;
const genrankQuestion = (slug) => `https://www.genrank.com/ko-kr/q/${slug}`;
export const questionUrl = genrankQuestion(RING_QUESTION);
export const pairQuestionUrls = PAIR_QUESTIONS.map((q) => ({ ...q, url: genrankQuestion(q.slug) }));
export const storeUrl = (t) => `https://map.naver.com/p/search/${encodeURIComponent(`${NAME[t]} 매장`)}`;
/** 센 기간: 2026년 10월 25일 주부터 …까지 10주치 */
const period = (F) => `${weekLabel(F.from)}부터 ${weekLabel(F.to)}까지 ${F.weeks}주치${F.missed ? `(${F.missed}주는 답을 받지 못해 빠졌어요)` : ''}`;

/** 두 공식 표가 같은 둘레를 다른 한국 호수로 적은 곳 (둘레가 똑같이 적힌 줄만 견준다) */
export const tableGaps = TIFFANY.flatMap((t) => {
  const b = BULGARI.find((x) => x.mm === t.mm);
  return b && b.ho !== t.kr ? [{ mm: t.mm, bulgari: b.ho, tiffany: t.kr }] : [];
});

/** 브랜드 수를 측정한 주. 새 주의 답이 먼저 오면 브랜드는 지난 주 것이라 답의 주와 다를 수 있다 */
const brandsWeek = (data) => data?.brands_week ?? data?.week_start;
const fourWeeks = (data) => (data?.week_start ? `${weekLabel(data.window?.to_week ?? brandsWeek(data))}까지 4주 동안` : '최근 4주');
const said = (b, data) => (b ? `<p class="sz-said">${fourWeeks(data)} AI 답 ${b.trials}번 중 ${b.mentions}번에 나온 브랜드. ${out(genrankBrandUrl(b.slug), 'GenRank.com에서 보기')}</p>` : '');

function card(table, s, b, data) {
  let num = '', note = '';
  if (table === 'cartier') {
    const span = cartierSpan(s);
    if (!span) return '';
    num = span.min === span.max ? `${span.min}` : `${span.min}~${span.max}`;
    note = `<ul class="sz-lines">${s.cartier.map((c) => `<li>${esc(c.line)} <b class="num">${c.size}</b></li>`).join('')}</ul>`;
  } else if (table === 'tiffany') {
    if (!s.tiffany.inTable) return '';
    num = tiffanySpan(s);
    note = `<p>${s.tiffany.or ? `두 사이즈의 사이라 매장에서 껴 보세요. ` : ''}티파니 공식 표는 ${s.tiffany.size}${eul(`${s.tiffany.size}`)} 한국 ${s.tiffany.kr}호로 적어요. 표마다 재는 기준이 달라요.</p>`;
  } else if (table === 'boucheron') {
    if (!s.boucheron) return '';
    num = `${s.boucheron.usual}`;
    note = `<p>콰트로가 아닌 반지는 ${s.boucheron.usual}, 콰트로는 ${out(QUATRE_UP, '부쉐론 미국 안내')}대로 한 사이즈 큰 ${s.boucheron.quatre}. ${out(RESIZE.quatre.url, '콰트로는 구매 후 조절할 수 없어요')}</p>`;
  } else {
    num = `${s.bulgari}`;
    note = `<p>불가리 표의 한국 호수로는 ${s.ho}호예요.</p>`;
  }
  return `<li class="sz sz-${table}"><div><h3><a href="/ring/${table}">${NAME[table]}</a></h3><p class="sz-num num">${num}</p></div><div>${note}${said(b, data)}<p class="sz-src">${out(SOURCES[table], `${NAME[table]} 공식 사이즈표`)}</p></div></li>`;
}

const byMentions = (data) => {
  const of = (t) => (data?.brands ?? []).find((b) => b.table === t);
  return Object.keys(NAME).map((t) => ({ t, b: of(t) })).sort((x, y) => (y.b?.mentions ?? 0) - (x.b?.mentions ?? 0));
};

/** GenRank.com에 영어로 적힌 브랜드를 한국 매장 이름으로. 모르는 이름은 온 그대로 */
const KO = { 'Stone Henge': '스톤헨지', Lloyd: '로이드', 'Golden Dew': '골든듀', 'Didier Dubot': '디디에 두보', 'J.Estina': '제이에스티나' };
const koName = (n) => KO[n] ?? n;

/** 위에서 본 반지 그림. 안쪽 선의 길이가 안지름이다 (그림 한 변 30mm, 안지름 17.3mm 비율) */
export const ringFigure = (s) => `<div class="fig" aria-hidden="true"><img src="/img/ring.webp" width="720" height="720" alt=""><span class="num">${s.id}mm</span></div>`;

/** 눈금자: 반지는 하나인데 줄마다 걸리는 숫자가 다르다. 숫자 자리는 공식 표의 둘레 그대로. 숫자가 GenRank.com 데이터가 아니라 옆에는 공식 표를 링크한다 */
const SCALE_OF = { 티파니: 'tiffany', 불가리: 'bulgari', '까르띠에 러브 스몰': 'cartier', '까르띠에 트리니티 라지': 'cartier', '부쉐론 콰트로': 'boucheron' };
export function rulerBlock(s) {
  const row = (r) => {
    const t = SCALE_OF[r.name], on = r.marks.find((m) => m.on);
    const both = (m) => m.on || (t === 'tiffany' && m.n === s.tiffany.or); // 두 사이즈의 가운데면 둘 다 굵게
    return `<div class="ru-r"><h3>${t ? `<a href="/ring/${t}">${esc(r.name)}</a>` : esc(r.name)}${t === 'tiffany' && s.tiffany.or ? `<small class="num">${tiffanySpan(s)} 사이</small>` : ''}${t ? ` ${out(SOURCES[t], `${NAME[t]} 공식 표${t === 'boucheron' ? '보다 하나 크게' : ''}`)}` : ''}</h3><span class="sr-only">${!on ? '표에 없음' : t === 'tiffany' && s.tiffany.or ? `${tiffanySpan(s)} 사이` : on.n}</span><p class="num" aria-hidden="true">${r.marks.map((m) => `<i${both(m) ? ' class="on"' : m.tight ? ' class="tight"' : ''} style="left:${m.at.toFixed(1)}%">${m.n}</i>`).join('')}</p></div>`;
  };
  return `<div class="ru"><p class="ru-mm num">안지름 ${s.id}mm</p>${rulerOf(s.mm).map(row).join('')}</div>`;
}

/** 브랜드 화면: 이 호수면 그 브랜드에서 몇인지. 줄마다 [이름, 숫자] */
export function brandNums(table, s) {
  const rows = table === 'cartier' ? s.cartier.map((c) => [c.line, c.size]) : table === 'tiffany' ? (s.tiffany.inTable ? [['티파니 사이즈', tiffanySpan(s)]] : []) : table === 'bulgari' ? [['불가리 사이즈', s.bulgari]] : s.boucheron ? [['평소 사이즈', s.boucheron.usual], ['콰트로', s.boucheron.quatre]] : [];
  return rows.length ? `<dl class="bn">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd class="num">${v}</dd></div>`).join('')}</dl>` : `<p class="r-note">${NAME[table]} 공식 표에 없는 크기예요. 안지름 ${s.id}mm라고 말하고 물어보세요.</p>`;
}

/** 이 반지를 브랜드마다 몇으로 주문하나. data가 없어도(아직·오류) 공식 표 세 개는 보여 준다 */
export function sizesBlock(s, data) {
  const brands = data?.brands ?? [];
  const rest = brands.filter((b) => !b.table);
  return `${rulerBlock(s)}<details class="sz-more"><summary>까르띠에 다른 라인과 공식 사이즈표</summary><ul class="sizes">${byMentions(data).map(({ t, b }) => card(t, s, b, data)).join('')}</ul></details>`
    + (rest.length ? `<div class="sz-rest"><h3>패션 주얼리 답에 나온 다른 브랜드</h3><p class="r-note">공식 사이즈표를 확인하지 못한 곳이에요. 안지름 ${s.id}mm라고 말하고 몇 호인지 물어보세요. 답 수는 반지만이 아니라 패션 주얼리 질문 전체에서 ${fourWeeks(data)} 센 수예요.</p><ul>${rest.map((b) => `<li><span>${esc(koName(b.name))}</span> ${out(genrankBrandUrl(b.slug), `GenRank.com 답 ${b.trials}번 중 ${b.mentions}번`)} ${out(shoppingSearchUrl(`${koName(b.name)} 반지 ${s.ho}호`), '네이버 쇼핑')}</li>`).join('')}</ul></div>` : '')
    + `<p class="sz-foot">사이즈표는 ${CHECKED}(부쉐론은 ${checkedOn('boucheron')}, 까르띠에는 ${checkedOn('cartier')})에 확인했어요. ${brands.length ? `브랜드 언급 수 출처: ${out(genrankCategoryUrl(JEWELRY), 'GenRank.com')}, ${weekLabel(brandsWeek(data))} 측정${data.window ? `(${shortDate(data.window.from_week)}~${shortDate(data.window.to_week)} 주 합계)` : ''}. 품질이나 판매 순위가 아니에요.` : `출처: ${out(genrankCategoryUrl(JEWELRY), 'GenRank.com')}`}</p>`;
}

/** 재자마자 보는 답: AI가 커플링·웨딩 밴드 답에서 이름을 말한 반지마다, 이 호수면 몇으로 주문하나. 공식 표가 있는 반지만 */
const MAX_RINGS = 5;
/** 친구에게 보내는 글. 잰 호수는 넣지 않는다 (잰 값은 이 폰에만 있다) */
export const shareTry = { path: '/?demo=ring', shareTitle: '빼 둔 반지', shareText: '이 반지 몇 호 같아? 눈으로 먼저 맞혀 보고 폰으로 재서 확인해 봐' };
/** 시범 결과에서 보내면 친구에게도 같은 크기의 시범 반지가 나온다 */
export const shareSame = (ho) => ({ ...shareTry, path: `${shareTry.path}&r=${sampleCode(ho)}` });
export function shareQuatre(data) {
  const F = factsOf(data);
  return { path: '/ring/boucheron', shareTitle: '부쉐론 콰트로, 사기 전에', shareText: `커플링과 웨딩 밴드를 물은 AI 답 ${F.pair.answers}편 중 ${F.rings.quatre ?? 0}편이 부쉐론 콰트로를 말했어. 부쉐론 안내로는 산 뒤에 사이즈를 조절할 수 없대. 편수 출처: GenRank.com, ${weekLabel(F.to)}까지` };
}
/** 저장해 둔 지난 주를 보여 주는 동안에는 '이번 주'라고 하지 않는다 */
const thisWeek = (data) => (data?.state === 'stale' ? weekLabel(data.week_start).slice(6) : '이번 주');
/** 콰트로는 '한 사이즈 크게'라고 적은 부쉐론 미국 안내 */
const QUATRE_UP = 'https://www.boucheron.com/us/choose-my-quatre-ring';
const lastWeek = (data) => (data?.state === 'stale' ? '그 전주' : '지난주');
export const factsOf = (data) => (data?.facts?.by && data.facts.pair.multi >= 0 && data.facts.ai.every((a) => a.asked) ? data.facts : RING_FACTS); // 예전 저장본에는 질문마다 센 수나 숫자가 다른 답의 수가 없다
/** 이번 주 답에 많이 나온 반지부터(같으면 여러 주 합계). ai를 고르면 그 AI가 많이 말한 반지부터 */
export function orderRings(s, data, ai = null, keep = '') { // keep: 이미 고른 반지. 순서에서 밀려도 맨 끝에 남겨, 고른 것과 보이는 것이 달라지지 않게 한다
  const F = factsOf(data), week = data?.rings?.n;
  const one = ai && F.ai.find((a) => a.name === ai);
  const of = (r) => (one ? one.rings[r.id] ?? 0 : week ? week[r.id] ?? 0 : r.n);
  const all = ringsFor(s, F.rings).filter((r) => r.num).map((r) => ({ ...r, num: numOf(r, s), note: r.table === 'tiffany' ? (r.or ? '두 사이즈의 사이' : '국내 호수와 다른 숫자') : modelNote(r), now: of(r) }))
    .sort((a, b) => b.now - a.now || b.n - a.n);
  const top = all.filter((r) => !one || r.now).slice(0, MAX_RINGS);
  const kept = all.find((r) => r.id === keep && !top.includes(r));
  return (kept ? [...top, kept] : top)
    .map((r) => ({ ...r, said: one ? `${one.answers}편 중 ${r.now}편` : week ? `${thisWeek(data)} ${r.now}편` : `${r.n}편` }));
}
/** 고를 수 있는 AI: 마지막 주에도 측정한 곳 */
export const askedAIs = (data) => factsOf(data).ai.map((a) => a.name);
/** 잰 숫자까지 넣어 찾는다. 모델마다 숫자가 다르거나 두 사이즈의 사이면 이름으로만 */
export const priceUrl = (r) => shoppingSearchUrl(`${r.name} 반지${r.models?.length > 1 || r.or ? '' : ` ${r.num}`}`);
const SHORT = ['커플링', '웨딩 밴드'];
const TAG = ['커플링', '웨딩']; // 좁은 줄에서
/** 답 한 편을 반지 하나로 그린다. on편만 빨갛게. 같은 수를 글로도 적으니 화면 읽기에는 넘긴다 */
const tally = (n, on, note) => `<span class="ty" aria-hidden="true">${'<i class="on"></i>'.repeat(on)}${'<i></i>'.repeat(Math.max(0, n - on))}</span><span class="ty-n">${note}</span>`;
/** 질문마다 [말한 답, 받은 답]. AI를 골랐으면 그 AI가, 아니면 이번 주(없으면 여러 주 합계) 답. 예전 저장본처럼 질문마다 센 수가 없으면 null */
function saidOf(id, data, ai) {
  const F = factsOf(data), one = ai && F.ai.find((a) => a.name === ai), by = data?.rings ? data.rings.by : F.by;
  if (one) return pairQuestionUrls.map((q) => [one.by[q.slug][id] ?? 0, one.asked[q.slug]]);
  return by ? pairQuestionUrls.map((q) => [by[q.slug].rings[id] ?? 0, by[q.slug].answers]) : null;
}
/** 줄마다 질문별 편수. 누르면 GenRank.com의 그 질문이 열린다. 받은 답 수는 목록 위에 한 번만(eachOf) */
export function rowSaid(r, data, ai = null) {
  return saidOf(r.id, data, ai)?.map(([n], i) => out(pairQuestionUrls[i].url, `${TAG[i]} ${n}편`)).join(', ') ?? r.said;
}
/** '(질문마다 6편)' */
const eachOf = (data, ai) => { const c = saidOf('', data, ai); return c && c[0][1] === c[1][1] ? `(질문마다 ${c[0][1]}편)` : ''; };
/** 잰 결과의 이름 아래에 적는 질문별 편수. 받은 답 수는 목록 위에 한 번만(saidHead) */
export function saidCells(r, data, ai = null) {
  return saidOf(r.id, data, ai)?.map(([n, of], i) => `<a href="${esc(pairQuestionUrls[i].url)}" target="_blank" rel="noopener" aria-label="${esc(r.name)}, ${SHORT[i]} 답 ${of}편 중 ${n}편 (GenRank.com, 새 창)">${TAG[i]} ${n}편</a>`).join(' ') ?? '';
}
export function saidHead(data, ai = null) {
  const c = saidOf('', data, ai), F = factsOf(data), weeks = F.ai.find((a) => a.name === ai)?.weeks ?? F.weeks; // AI마다 받은 주 수가 다르다
  return c ? `${!ai && data?.rings ? thisWeek(data) : `${weeks}주`} AI 답(${c[0][1] === c[1][1] ? `질문마다 ${c[0][1]}편` : `${TAG[0]} ${c[0][1]}편, ${TAG[1]} ${c[1][1]}편`})에 많이 나온 순서` : 'AI 답에 많이 나온 순서';
}
/** 모델마다 숫자가 다르면 숫자 바로 옆에 모델 이름을 붙여 두 줄로. '52, 51'로 적으면 어느 쪽을 주문할지 한 번 더 읽어야 한다 */
const twoNums = (r) => r.num.includes(', ');
export const numHtml = (r) => (twoNums(r) ? r.models.map((m) => `<span>${m.size} <i>${esc(m.model)}</i></span>`).join('') : r.num);
export const rowNote = (r) => (twoNums(r) ? '' : r.note);
/** first: 첫 화면. 질문마다 센 수와 링크는 잰 결과에 두고, 여기서는 받은 답 가운데 몇 편인지만. 출처 링크는 목록 바로 아래에 있다 */
const orderRows = (s, data, ai, first = false) => `<ol class="od">${orderRings(s, data, ai).map((r) => `<li><b class="num${twoNums(r) ? ' od-two' : ''}">${numHtml(r)}</b><div><a href="/ring/${r.table}">${esc(r.name)}</a><span class="num">${rowNote(r) ? `${esc(rowNote(r))}<br>` : ''}${first ? r.said : rowSaid(r, data, ai)}</span></div>${first ? '' : `<a href="${esc(priceUrl(r))}" target="_blank" rel="noopener" aria-label="${esc(`${r.name}${twoNums(r) ? '' : ` ${r.num}`} 가격 보기`)}">가격 보기</a>`}</li>`).join('')}</ol>`;
/** 고른 반지를 여러 주 동안 AI가 얼마나 말했나. 이번 주 편수는 목록의 줄마다 있다 */
export function ringSource(ring, data, ai = null) {
  const F = factsOf(data), R = data?.rings;
  if (!ring) return '';
  const one = ai && F.ai.find((a) => a.name === ai);
  if (one) return `이 AI의 ${one.weeks}주치 답 ${one.answers}편 중 ${one.rings[ring.id] ?? 0}편. 출처: GenRank.com ${pairQuestionUrls.map((q, i) => out(q.url, `${TAG[i]} 질문`)).join(', ')}, ${weekLabel(F.to).slice(6)}까지`;
  return `${esc(ring.name)}${eun(ring.name)} ${F.weeks}주 동안 AI 답 ${F.pair.answers}편 중 ${F.rings[ring.id] ?? 0}편에 나왔어요. 출처: GenRank.com ${pairQuestionUrls.map((q, i) => out(q.url, `${TAG[i]} 질문`)).join(', ')}, ${weekLabel(R?.by ? data.week_start : F.to).slice(6)}까지`;
}
/** 고른 반지를 두고 이번 주 AI가 한 말 */
export function saysBlock(ring, data) {
  const x = ring && data?.rings?.says?.[ring.id];
  return x ? `<ul class="tk-lines od-says"><li><q>${quoted(x.line)}</q><span>${out(genrankQuestion(x.slug), `${x.ai}, ${weekLabel(data.week_start)} 답`)}</span></li></ul>` : '';
}
/** 화면 크기를 모르고 쟀을 때: 숫자는 아직 못 주지만, 어떤 반지를 보게 될지는 먼저 */
export function roughLine(s, data) {
  const top = orderRings(s, data).slice(0, 3).map((r) => r.name);
  return top.length ? `바로잡으면 AI가 많이 말한 ${top.map(esc).join(', ')} 같은 반지를 몇으로 주문할지 나와요. ${pairSource(data)}` : '';
}
/** 고른 반지를 산 뒤에 사이즈를 고칠 수 있나. 브랜드 공식 안내에서 확인한 말만 */
export function resizeLine(ring) {
  const r = resizeOf(ring);
  return r ? `${r.never ? `<b>${r.text}</b>` : r.text} ${out(r.url, r.source)}` : '';
}
/** '출처: GenRank.com 커플링 질문, 웨딩 밴드 질문'. 뒤에 센 기간을 붙여 쓴다 */
const askedOn = () => `<span class="r-asked">${out(pairQuestionUrls[0].url, '커플링')}과 ${out(pairQuestionUrls[1].url, '웨딩 밴드')}</span>`; // 편수 바로 앞에서 그 질문으로 잇는다
const pairFrom = () => `출처: GenRank.com ${pairQuestionUrls.map((q, i) => out(q.url, `${SHORT[i]} 질문`)).join(', ')}`;
export const pairSource = (data) => `${pairFrom()}, ${weekLabel(factsOf(data).to)}`;
/** 첫 화면: 브랜드도 단위도 같은 두 반지인데 숫자가 다르다. AI가 함께 말하면서 그렇다고 알려 준 답은 몇 편인가 */
export const pairLine = (data) => { const F = factsOf(data), { pair, weeks } = F; return `${askedOn()}를 물은 AI 답 <b class="num">${pair.answers}편 중 ${pair.both}편</b>이 두 반지를 함께 말했어요. 두 반지의 숫자가 다르다고 알려 준 답은 <b class="num">${pair.warn}편</b>이에요. ${tally(pair.both, pair.warn, '동그라미 하나가 두 반지를 함께 말한 답 한 편. 알려 준 답은 빨간색이에요.')}<span class="r-from">질문이 사이즈를 묻지는 않았어요. 출처: GenRank.com(${weekLabel(F.to).slice(6)}까지 ${weeks}주), 숫자는 ${out(SOURCES.cartier, '까르띠에 공식 사이즈표')}. <a href="/ring/cartier">두 반지 견줘 보기</a></span>`; };
/** 같은 손가락일 때 러브와 트리니티의 숫자를 나란히. 표에 없는 호수면 비운다 */
export function pairNums(s) {
  const of = (line) => s.cartier.find((c) => c.line === line)?.size, a = of('러브 스몰'), b = of('트리니티 라지');
  return a && b ? `<p class="pr-for num">국내 ${s.ho}호(안지름 ${s.id}mm)라면 주문할 숫자</p><dl class="pr"><div><dt>러브 스몰</dt><dd class="num">${a}</dd></div><div><dt>트리니티 라지</dt><dd class="num">${b}</dd></div></dl><p class="pr-more num">${[['러브 클래식', of('러브 클래식')], ['트리니티 클래식 스몰', of('트리니티 클래식 스몰')]].filter((x) => x[1]).map((x) => x.join(' ')).join(', ')}</p>` : '';
}
/** 한 답이 말한 반지들인데 같은 손가락에서 숫자가 다르다: AI 답과 브랜드 공식 표를 겹쳐야 보이는 사실 */
export const mixedLine = (data) => { const { pair } = factsOf(data); return `${askedOn()} 답 가운데 사이즈표 있는 반지를 둘 이상 말한 <b class="num">${pair.multi}편 중 ${pair.mixed}편</b>은 같은 손가락(국내 11호)인데 숫자가 서로 달랐어요.${pair.multiUnit ? ` 단위가 다른 티파니를 빼도 <span class="num">${pair.multiUnit}편 중 ${pair.mixedUnit}편</span>이에요.` : ''}`; };
/** 앞선 주들에는 한 편도 없다가 이번 주에 처음 나온 반지. 한 주에 12편뿐이라 지난주에만 빠졌던 반지는 새 소식이 아니다 */
const firstSeen = (data) => { const F = factsOf(data), n = data?.rings?.n ?? {}; return F.weeks > 1 && F.to === data?.week_start ? Object.keys(n).filter((id) => n[id] && F.rings[id] === n[id]).sort((a, b) => n[b] - n[a]) : []; };
const firstText = (data) => `앞선 ${factsOf(data).weeks - 1}주 답에 없다가 처음 나온 반지는`;
/** 이번 주 답에서 무엇이 달라졌나 (지난주와 견줌) */
export function weekLine(s, data) {
  const R = data?.rings, P = data?.prev;
  const now = R ? ringsFor(s, R.n) : [];
  if (!now.length) return '';
  const seen = firstSeen(data), fresh = now.filter((r) => seen.includes(r.id));
  const top = now.filter((r) => r.n === now[0].n), last = top.at(-1).name; // 편수가 같으면 모두 적는다
  return `${weekLabel(data.week_start) || '이번 주'} 답 ${R.answers}편에서는 ${top.map((r) => esc(r.name)).join(', ')}${iga(last)} ${top.length > 1 ? '똑같이 ' : ''}${now[0].n}편으로 가장 많았어요${P && top.length === 1 ? `(${lastWeek(data)}는 ${P.answers}편 중 ${P.n[now[0].id] ?? 0}편)` : ''}.${fresh.length ? ` ${firstText(data)} ${fresh.map((r) => esc(r.name)).join(', ')}${yeyo(fresh.at(-1).name)}.` : ''}`;
}
const yeyo = (name) => (hasBatchim(name) ? '이에요' : '예요');
/** 지난주와 편수가 가장 크게 달라진 반지. 한 주에 답이 12편뿐이라 두 편 이상 달라졌을 때만 */
function moved(data) {
  const n = data.rings.n, P = data.prev;
  if (!P || P.answers !== data.rings.answers) return ''; // 답 수가 다르면 편수를 바로 견줄 수 없다
  const gap = (l) => Math.abs((n[l.id] ?? 0) - (P.n[l.id] ?? 0)), most = Math.max(...LINES.map(gap)), [top, ...same] = LINES.filter((l) => gap(l) === most);
  const was = P.n[top.id] ?? 0, is = n[top.id] ?? 0;
  if (most > 1 && same.length) return ` ${lastWeek(data)}와 가장 달라진 반지는 ${[top, ...same].map((l) => `<b>${esc(l.name)}</b>(${P.n[l.id] ?? 0}편에서 ${n[l.id] ?? 0}편)`).join(', ')}이에요.`;
  return most > 1 ? ` ${lastWeek(data)}와 가장 달라진 반지는 <b>${esc(top.name)}</b>, ${was}편에서 ${is}편으로 ${is > was ? '늘었어요' : '줄었어요'}.` : '';
}
/** 첫 화면: 이번 주 답에서 처음 나온 반지, 없으면 가장 많이 나온 반지. 매주 바뀐다 */
export function freshLine(data) {
  const R = data?.rings;
  if (!R) return '';
  const name = (id) => LINES.find((l) => l.id === id).name;
  const ids = Object.keys(R.n).sort((a, b) => R.n[b] - R.n[a]);
  const fresh = firstSeen(data), top = ids.filter((id) => R.n[id] === R.n[ids[0]]);
  const said = fresh.length ? `${firstText(data)} <b>${fresh.map((id) => esc(name(id))).join(', ')}${yeyo(name(fresh.at(-1)))}.</b>` : ids.length ? `가장 많이 나온 반지는 <b>${top.map((id) => esc(name(id))).join(', ')}${yeyo(name(top.at(-1)))}.</b> ${top.length > 1 ? '각각 ' : ''}${R.n[ids[0]]}편이 말했어요.` : '';
  return said ? `${thisWeek(data)}${data.state === 'stale' ? '' : `(${weekLabel(data.week_start).slice(6)})`} AI 답 ${R.answers}편(${pairQuestionUrls.map((q, i) => out(q.url, SHORT[i])).join(', ')})에서 ${said}${moved(data)}` : '';
}
/** 두 질문에서 나온 비율이 가장 크게 다른 반지. 차이가 30%p보다 작거나, table을 주었는데 그 브랜드의 반지가 아니면 말하지 않는다 */
export function wordLine(data, table = null) {
  const F = factsOf(data);
  if (!F.by) return '';
  const [a, b] = PAIR_QUESTIONS.map((q) => F.by[q.slug]), gap = (l) => Math.abs((b.rings[l.id] ?? 0) / b.answers - (a.rings[l.id] ?? 0) / a.answers);
  const top = LINES.reduce((x, y) => (gap(y) > gap(x) ? y : x));
  if (!(gap(top) >= 0.3) || (table && top.table !== table)) return '';
  return `${F.weeks}주 동안 ${esc(top.name)}${eun(top.name)} ${[a, b].map((x, i) => `${out(pairQuestionUrls[i].url, `“${esc(PAIR_QUESTIONS[i].text)}”`)} 답 ${x.answers}편 중 <b class="num">${x.rings[top.id] ?? 0}편</b>`).join(', ')}에 나왔어요(${weekLabel(F.to).slice(6)}까지).`;
}
/** 첫 화면: 질문의 낱말이 달라지면 나오는 반지도 달라진다. 공식 표나 안내에는 없고 GenRank.com의 답을 세어야 보인다 */
export const wordBlock = (data) => { const line = wordLine(data); return line && `<h3 class="r-h3">커플링 대신 웨딩 밴드라고 물으면, 많이 나오는 반지가 달라져요.</h3><p class="r-fresh">${line}</p>`; };
/** 첫 화면: 매주 바뀌는 소식. 제목까지 한 덩어리라 셀 것이 없으면 제목도 없다 */
export const freshBlock = (data) => { const line = freshLine(data); return line && `<h3 class="r-h3">이번 주 반지 소식</h3><p class="r-fresh">${line}</p>`; };
/** 저장한 반지를 이번 주 AI가 얼마나 말했나, 고칠 수는 있나 */
export function keptLine(saved, data) {
  const l = LINES.find((x) => x.id === saved?.ring), R = data?.rings, P = data?.prev;
  if (!l || !R) return '';
  return `저장한 ${esc(l.name)}${eun(l.name)} ${thisWeek(data)} 답 ${R.answers}편 중 ${R.n[l.id] ?? 0}편이 말했어요${P ? `(${lastWeek(data)}는 ${P.answers}편 중 ${P.n[l.id] ?? 0}편)` : ''}. ${resizeLine(l)}`;
}
/** 산 뒤에 사이즈를 고칠 수 없는 콰트로를 AI가 얼마나 말했고, 그렇다고 몇 번 알려 줬나 */
const quatreOf = (data) => {
  const F = factsOf(data);
  return { F, n: F.rings.quatre, fix: F.pair.fix };
};
/** 첫 장면의 말. 어떻게 재는지 한 줄, 재면 무엇이 나오는지 한 줄. 콰트로 사실은 아래 타일에서만 말한다 */
export function heroLine() {
  return '<span>반지를 올리고 단추를 누르고 있다가 떼면 몇 호쯤인지 나와요.</span> <span>신용카드를 대면 주문할 숫자까지 나와요.</span>';
}
/** 첫 장면의 출처: 반지는 GenRank.com 답에서, 숫자는 브랜드 공식 표에서 */
export const heroFrom = (data) => { const F = factsOf(data); return `${pairFrom()}(${weekLabel(F.to).slice(6)}까지 ${F.weeks}주). 숫자는 <a href="/how#ring">브랜드 공식 사이즈표</a>`; };
export const quatreSource = (data) => {
  const { F } = quatreOf(data);
  return `출처: GenRank.com ${pairQuestionUrls.map((q, i) => out(q.url, `${SHORT[i]} 질문`)).join(', ')}(${weekLabel(F.to).slice(6)}까지 ${F.weeks}주), ${out(RESIZE.quatre.url, '부쉐론 공식 안내')}`;
};
/** 시범을 크게 틀리게 쟀을 때: 틀린 호수로 사면 어떻게 되는지. 주문 숫자는 보여 주지 않는다 */
export function missLine(data) {
  const { F, n, fix } = quatreOf(data);
  return `<p><b>살 반지가 콰트로라면 산 뒤에는 못 고쳐요.</b> ${F.weeks}주 동안 AI 답 ${F.pair.answers}편 중 ${n}편이 이 반지를 말했고, 고치기 어렵다고 적은 답은 ${fix}편이에요.</p><p class="sz-foot">질문이 사이즈 조절을 묻지는 않았어요. ${quatreSource(data)}</p>`;
}
export const quatreTitle = () => 'AI가 많이 말한 콰트로, 산 뒤에는 못 고쳐요.';
/** 첫 화면. 센 수는 바로 아래 quatreBlock의 첫 줄에 둔다 */
export const quatreFixTitle = () => '콰트로는 산 뒤에 사이즈를 못 고쳐요.';
/** 가장 많이 말한 AI와 가장 적게 말한 AI를 주마다 본 수. 한 번 그런 것인지, 되풀이되는지 */
function weekly(F, id) {
  const list = gapList(F, id), hi = list[0], lo = list.at(-1);
  return list.length > 1 && hi.on && lo.on ? `<p class="qt-ai">주마다 봐도 ${esc(hi.name)}${eun(hi.name)} ${hi.weeks}주 중 ${hi.on[id] ?? 0}주, ${esc(lo.name)}${eun(lo.name)} ${lo.weeks}주 중 ${lo.on[id] ?? 0}주에 말했어요.</p>` : '';
}
const gapRows = (list) => `<ul class="ag">${list.map((a) => `<li><span>${esc(a.name)}</span><b class="num">${a.answers}편 중 ${a.n}편</b><i style="--w:${Math.round((a.n / a.answers) * 100)}%"></i></li>`).join('')}</ul>`;
const gapList = (F, id) => F.ai.filter((a) => a.answers >= 8).map((a) => ({ ...a, n: a.rings[id] ?? 0 })).sort((a, b) => b.n / b.answers - a.n / a.answers);
/** 가장 적게 말한 AI가 반지 이름을 아예 말하지 않은 질문 */
function muteLine(F, id) {
  const lo = gapList(F, id).at(-1);
  const mute = PAIR_QUESTIONS.map((q, i) => (lo?.asked?.[q.slug] && !Object.keys(lo.by[q.slug]).length ? `${SHORT[i]} 답 ${lo.asked[q.slug]}편` : null)).filter(Boolean);
  return mute.length ? `${esc(lo.name)}${eun(lo.name)} ${mute.join('과 ')}에서 콰트로뿐 아니라 이 서비스가 이름을 세는 반지 ${LINES.length}개를 하나도 말하지 않았어요. ` : '';
}
/** 옮겨도 되는 문장인가. 답의 표에서 칸이 이어 붙은 조각, 출처 표시가 섞인 조각, 상품 이름은 빼고, 끝맺은 문장이나 '대표 모델: …'만 */
const whole = (r) => !!r.line && !/^\[|^\p{Extended_Pictographic}|네이버|\+\d| \d$|:$/u.test(r.line) && (!r.rings?.length || /[.!?…다요]$|^[^.]{2,24}( ?:| —)/.test(r.line));
/** home: 첫 장면과 제목에서 이미 말한 수를 되풀이하지 않는다. AI마다 견준 수는 접어 둔다 (AI끼리 견주는 화면은 이미 흔해서 앞세우지 않는다) */
export function quatreBlock(data, home = false) {
  const { F, n, fix } = quatreOf(data);
  return `<p class="tk-main">부쉐론이 ${out(RESIZE.quatre.url, '구매 후 사이즈 조절이 안 된다')}고 안내해요. 사기 전에 재세요.</p>`
    + (home ? `<p class="tk-main">콰트로를 말한 AI 답(${pairQuestionUrls.map((q, i) => out(q.url, SHORT[i])).join(', ')})은 <b class="num">${F.rings.quatre}편</b>, 그중 고치기 어렵다고 적은 답은 <b class="num">${fix}편</b>이에요.</p>${tally(F.rings.quatre, fix, '동그라미 하나가 콰트로를 말한 답 한 편, 빨간 것이 고치기 어렵다고 적은 답이에요.')}` :  `<p class="tk-main">${F.weeks}주 동안 받은 커플링과 웨딩 밴드 답 ${F.pair.answers}편 중 <b class="num">${n}편</b>이 콰트로를 말했고, 고치기 어렵다고 적은 답은 <b class="num">${fix}편</b>이에요.</p>`)
    + `<p class="sz-foot">${home ? `답 ${F.pair.answers}편에서 셌고, 질문이 사이즈 조절을 묻지는 않았어요. 출처: ${out('https://www.genrank.com', 'GenRank.com')}, ${weekLabel(F.to).slice(6)}까지 ${F.weeks}주` : `질문이 사이즈 조절을 묻지는 않았어요. ${pairFrom()}, ${period(F)}`}</p>`
    + `<details class="sz-more"><summary>어느 AI가 콰트로를 말했나</summary>${data?.rings ? `<p class="qt-ai">${thisWeek(data)}에는 답 ${data.rings.answers}편 중 ${data.rings.n.quatre ?? 0}편이 콰트로를 말했어요. 아래는 ${F.weeks}주를 더한 수예요.</p>` : ''}${gapRows(gapList(F, 'quatre'))}${weekly(F, 'quatre')}<p class="sz-foot">${muteLine(F, 'quatre')}${F.ai.reduce((k, a) => k + (a.rings.quatre ?? 0), 0) < n ? `지금은 측정하지 않는 AI의 답은 여기 없어서, 더하면 ${n}편보다 적어요. ` : ''}측정한 주가 AI마다 달라서 답 수도 다르고, 몇 편 차이는 우연일 수 있어요. 답 모두 보기: ${PAIR_QUESTIONS.map((q) => `<a href="/q/${q.slug}">${esc(q.text)}</a>`).join(', ')}. ${pairFrom()}, ${period(F)}</p></details>`;
}
/** 공식 표가 없는 반지는 어떻게 하는지 */
function noTable(s, data) {
  const none = ringsFor(s, factsOf(data).rings).filter((r) => !r.table);
  return none.length ? `${none.map((r) => `${esc(r.name)}(${factsOf(data).weeks}주 합계 ${r.n}편)`).join(', ')}${eun(none.at(-1).name)} 공식 표를 확인하지 못했어요. 안지름 ${s.id}mm라고 말하고 물어보세요. ` : '';
}
/** 합계를 GenRank.com 응답에서 셌는지, 적어 둔 기록으로 센 주가 있는지. noted가 없는 예전 저장본에서는 어느 쪽인지 알 수 없어 둘 다 적는다 */
function countedFrom(data) {
  const F = factsOf(data);
  if (!data?.rings?.live) return '';
  if (F.noted === 0) return `${F.weeks}주 모두 GenRank.com에서 받은 답을 셌어요. `;
  return F.noted ? `${F.weeks}주 중 ${F.noted}주는 전에 받아 세어 둔 기록이고, 나머지는 GenRank.com에서 새로 받은 답이에요. ` : 'GenRank.com에서 받은 답을 세고, 아직 다시 받지 못한 주만 전에 세어 둔 기록을 써요. ';
}
/** 순서와 편수를 어떻게 셌는지 */
export function orderNote(s, data, lead = '', ai = null) {
  const late = data?.rings?.live === false ? `${thisWeek(data)} 답을 받지 못해 적어 둔 기록으로 셌어요. ` : data?.rings?.stale ? `GenRank.com이 예전에 계산해 둔 답을 받아서 셌어요. ${data.state === 'stale' ? '' : '한 시간 뒤에 다시 받아요. '}` : '';
  const F = factsOf(data), [a, b] = F.services;
  const one = ai && F.ai.find((x) => x.name === ai);
  const span = one ? `${weekLabel(F.to)}까지 이 AI의 ${one.weeks}주치` : data?.rings ? `${weekLabel(data.week_start) || '이번 주'} 답` : period(F); // 줄마다 적은 편수를 센 기간
  return `<p class="r-note od-none">${lead}${late}${lead ? '' : noTable(s, data)}${pairFrom()}, ${span}</p><details class="sz-more od-how"><summary>편수를 어떻게 셌나</summary><p class="r-note od-none">${lead ? noTable(s, data) : ''}${period(F)} 커플링과 웨딩 밴드 답은 모두 ${F.pair.answers}편이에요. 낱말로 세어서 한두 편은 다르게 셀 수 있어요. ${a !== b ? `GenRank.com이 답을 받는 AI가 ${a}곳에서 ${b}곳으로 바뀌어 주마다 답 수가 달라요. ` : ''}${countedFrom(data)}${lead ? `${pairFrom()}. ` : ''}<a href="/how#count">자세히</a></p></details>`;
}
/** home: 호수 화면(true)과 첫 화면('first')은 이번 주 줄을 따로 두지 않는다. 첫 화면은 아직 호수를 모를 때라 가격 링크도 없다 */
export const orderBlock = (s, data, asked = null, home = false) => {
  const ai = asked && orderRings(s, data, asked).length ? asked : null; // 고른 AI가 표 있는 반지를 말하지 않았으면 모든 AI로
  const week = weekLine(s, data), F = factsOf(data), one = ai && F.ai.find((a) => a.name === ai);
  const head = one ? `${esc(ai)}의 답 ${one.answers}편` : week ? `${weekLabel(data.week_start) || '이번 주'} AI 답 ${data.rings.answers}편` : `AI 답 ${F.pair.answers}편`;
  return `<p class="od-head">${home === 'first' ? `${head}에 많이 나온 반지부터, 주문할 숫자예요.` : `${head}${eachOf(data, ai)}에 많이 나온 순서예요. 공식 사이즈표가 있는 반지만, 주문할 숫자로 적었어요.`}</p>${orderRows(s, data, ai, home === 'first')}${week && !one && !home ? `<p class="od-week">${week} ${pairSource(data)}</p>` : ''}${orderNote(s, data, home ? '표마다 재는 기준이 달라 한 호쯤 다를 수 있어요. ' : '', ai)}${home === 'first' ? '' : naverNote()}`;
};
/** 가격과 매장 링크는 네이버 검색 화면으로 보낸다 */
export const naverNote = () => '<p class="r-note od-none">가격 보기와 매장 찾기는 네이버 검색 화면으로 가요. 광고가 아니고, GenRank.com 데이터도 아니에요.</p>';
/** 매장에 전화하거나 찾아가려는 사람에게 */
export const storesBlock = () => `<p class="od-shop">매장 찾기 ${Object.keys(NAME).map((t) => out(storeUrl(t), NAME[t])).join(' ')}</p>`;

/** AI가 한 답에서 함께 말하는 두 반지가 같은 손가락에서 다른 숫자라는 사실 */
export function pairBlock(s, data) {
  const F = factsOf(data);
  const P = F.pair;
  return pairNums(s)
    + `<p class="tk-main">${askedOn()}를 물은 답 <b class="num">${P.answers}편 중 ${P.both}편</b>이 러브와 트리니티를 함께 말했고, 둘의 사이즈가 다르다고 알려 준 답은 <b class="num">${P.warn}편</b>이에요. 살 반지를 바꾸면 주문 숫자도 다시 확인하세요.</p><p class="tk-main">까르띠에만이 아니에요. ${mixedLine(data)}</p>`
    + `<p class="sz-foot">사이즈는 ${out(SOURCES.cartier, '까르띠에 공식 사이즈표')}에서 옮겼어요. 표의 러브 줄은 스몰만이고, 클래식은 '다른 컬렉션' 줄의 숫자예요. AI 답이 폭을 말하지 않을 때가 있으니, 살 모델을 먼저 정하세요. 질문이 사이즈를 묻지는 않았어요. 답 모두 보기: ${PAIR_QUESTIONS.map((q) => `<a href="/q/${q.slug}">${esc(q.text)}</a>`).join(', ')}. 출처: ${pairQuestionUrls.map((q, i) => out(q.url, `GenRank.com ${SHORT[i]} 질문`)).join(', ')}, ${period(F)}</p>`;
}

/** /ring/{브랜드}: 호수마다 이 브랜드에서는 몇인지. 공식 표를 확인한 세 곳만 */
export function brandPageBlock(table, data) {
  const b = byMentions(data).find((x) => x.t === table)?.b;
  const name = NAME[table];
  const link = (n) => `<a href="/ring/${n}">${n}호</a>`;
  let lead = '', head = [], rows = [];
  if (table === 'cartier') {
    const base = '다른 컬렉션';
    lead = `<p class="r-sub">같은 손가락이라도 라인마다 숫자가 달라요. 라인별 숫자는 위에 있고, 이 표에는 기본 사이즈만 있어요.</p>`;
    head = ['국내 호수', '손가락 둘레', '기본 사이즈'];
    rows = HO_PAGES.map((n) => { const s = sizesOf(idOfHo(n)); return [link(n), `${s.around}mm`, s.cartier.find((c) => c.line === base)?.size ?? '표에 없음']; });
  } else if (table === 'tiffany') {
    lead = '<p class="r-sub">티파니는 0.5 단위로 나가요. 한국 호수도 티파니 표에 적힌 숫자라, 다른 매장의 호수와 한두 호 다를 수 있어요.</p>';
    head = ['티파니 사이즈', '한국 호수', '안지름'];
    rows = TIFFANY.map((t) => [t.size, `${t.kr}호`, `${t.id}mm`]);
  } else if (table === 'boucheron') {
    lead = `<p class="r-sub">부쉐론은 손가락 둘레 mm가 그대로 사이즈예요. 콰트로는 ${out(RESIZE.quatre.url, '구매 후 조절할 수 없어요')}. 한국 안내는 평소보다 크게 고르라고만 해서, 콰트로 숫자는 ${out(QUATRE_UP, '미국 안내')}대로 한 사이즈를 더한 값이에요.</p>`;
    head = ['국내 호수', '손가락 둘레', '평소 사이즈', '콰트로'];
    rows = HO_PAGES.map((n) => { const s = sizesOf(idOfHo(n)); return [link(n), `${s.around}mm`, s.boucheron?.usual ?? '표에 없음', s.boucheron?.quatre ?? '표에 없음']; });
  } else {
    lead = '<p class="r-sub">불가리 숫자는 국내 호수에 40을 더한 값과 같아요. 국내 11호는 51이에요.</p>';
    head = ['국내 호수', '불가리 사이즈', '손가락 둘레'];
    rows = BULGARI.filter((x) => HO_PAGES.includes(x.ho)).map((x) => [link(x.ho), x.eu, `${x.mm}mm`]);
  }
  const said = b ? `<section class="r-sec br-ai"><h2 class="sec-title">AI는 ${name}${eul(name)} 얼마나 말했나.</h2><p class="tk-main">AI 서비스 ${b.surfaces}곳 중 <b class="num">${b.on}곳</b>, 최근 4주 답 ${b.trials}번 중 <b class="num">${b.mentions}번</b>에 나왔어요.</p><p class="sz-foot">주얼리 추천 질문 전체에서 센 수예요. 출처: ${out(genrankBrandUrl(b.slug), `GenRank.com ${name}`)}, ${weekLabel(brandsWeek(data))} 측정.</p></section>` : '';
  // 사이즈표를 찾아온 사람이 많으니 표부터
  return `<section class="r-sec"><h2 class="sec-title">${name} 사이즈표.</h2>${lead}<details class="sz-more"><summary>표 모두 보기</summary><table class="br-t"><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody class="num">${rows.map((r) => `<tr>${r.map((c, i) => (i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`)).join('')}</tr>`).join('')}</tbody></table></details><p class="sz-foot">${checkedOn(table)}에 ${out(SOURCES[table], `${name} 공식 사이즈표`)}에서 확인했어요. 폭이 넓은 반지는 더 꽉 끼어요. 교환되는지 먼저 물어보세요.</p></section>`
    + (table === 'boucheron' ? `<section class="r-sec br-ai"><h2 class="sec-title">${quatreTitle(data)}</h2>${quatreBlock(data)}</section>` : '')
    + (wordLine(data, table) ? `<section class="r-sec br-ai"><h2 class="sec-title">커플링인지 웨딩 밴드인지에 따라 AI 답이 달라요.</h2><p class="tk-main">${wordLine(data, table)}</p></section>` : '')
    + (table === 'cartier' ? `<section class="r-sec br-ai"><h2 class="sec-title">같은 손가락, 같은 까르띠에인데 숫자가 달라요.</h2>${pairBlock(sizesOf(idOfHo(11)), data)}</section>` : '')
    + said;
}

/** 센 수를 그대로 제목으로 쓴다. 결과가 바뀌면 제목도 바뀐다 */
export const talkTitle = (data) => {
  const F = factsOf(data);
  return `AI 답 ${F.answers}편 중 ${F.away}편은 사이즈 이야기를 하며 반지 대신 다른 주얼리를 권했어요.`;
};
/** AI는 호수를 뭐라고 하나. 답 속 문장은 /q 화면에서 하나씩. before: 아직 재지 않았으면 재는 단추로 이어 준다 */
export function talkBlock(data, before = true) {
  const F = factsOf(data);
  return `<p class="tk-main">“선물하기 좋은 주얼리는?”이라고 물은 답이에요. 그래도 반지가 좋다면, 호수부터 재세요.</p>${before ? '<p class="tk-go"><a class="btn" href="#rt-copy">지금 재기</a></p>' : ''}`
    + `<p class="tk-all"><a href="/q/${RING_QUESTION}">답 ${F.answers}편 모두 보기</a></p><p class="sz-foot">질문이 사이즈를 묻지는 않았어요. 낱말로 세어서 한두 편은 다르게 셀 수 있어요. 출처: ${out(questionUrl, 'GenRank.com')}, ${period(F)}. <a href="/how#count">어떻게 셌나</a></p>`;
}

/** 계산 방법의 표: 센 것마다 편수. 첫 HTML과 화면이 같이 쓴다 */
export function howCounts(data) {
  const F = factsOf(data), row = (t, n) => `<tr><td>${t}</td><td>${n}편</td></tr>`, head = (t) => `<tr><td colspan="2"><b>${t}</b></td></tr>`;
  return head(`${out(questionUrl, '선물하기 좋은 주얼리는?')} 답 ${F.answers}편`)
    + row('반지와 사이즈를 한 문장에서 같이 말함', F.need) + row('사이즈 이야기를 하며 목걸이 같은 다른 주얼리를 권함', F.away)
    + row('알아낼 길을 말함(끼던 반지 참고, 지인에게 묻기)', F.how) + row('안지름을 재는 방법을 말함', F.measure)
    + head(`${pairQuestionUrls.map((q) => out(q.url, esc(q.text))).join(', ')} 답 ${F.pair.answers}편`)
    + row('공식 사이즈표를 확인한 반지를 둘 이상 말함', F.pair.multi) + row('그중 같은 손가락(11호)인데 반지마다 숫자가 다름. 티파니처럼 단위가 다른 것도 셈', F.pair.mixed)
    + row('부쉐론 콰트로를 말함', F.rings.quatre) + row('콰트로의 사이즈를 고칠 수 없거나 어렵다고 말함', F.pair.fix)
    + row('까르띠에 러브와 트리니티를 함께 말함', F.pair.both) + row('까르띠에는 라인마다 사이즈가 다르다고 말함', F.pair.warn);
}
export const howWeeks = (data) => { const F = factsOf(data); return `${weekLabel(F.from)}부터 ${weekLabel(F.to)}까지 ${F.weeks}주치`; };

/** 줄 날까지 며칠 */
export const daysBlock = (days) => days.map((d) => `<li><span>${esc(d.name)}</span><b class="num">${d.left ? `${d.left}일 남음` : '오늘'}</b>${d.left ? `<a href="/api/remind?d=${d.date}">캘린더에 넣기</a>` : ''}</li>`).join('');

/** /q/{질문}: 센 답을 하나씩. d = lib/ring-data.js getQuestion() */
/** 답에서 잘라 온 문장. 앞이 잘린 것은 …로 드러내고, 기호 앞의 빈칸만 붙인다 */
const quoted = (line) => { const t = String(line).replace(/ +([:,)])/g, '$1'); return esc(/^[(:,)]/.test(t) ? `… ${t.replace(/^[:,)]\s*/, '')}` : t); };
const nameOf = (id) => LINES.find((l) => l.id === id)?.name ?? id;
export function questionHead(d) {
  const all = d.weeks.flatMap((w) => w.rows);
  const n = (k) => all.filter((r) => r[k]).length;
  if (d.slug === RING_QUESTION) return { all, title: `AI 답 ${all.length}편 중 ${n('away')}편은 사이즈 이야기를 하며 다른 주얼리를 권했어요.`, sub: `반지를 재는 방법을 말한 답은 ${n('measure')}편이에요. 질문이 재는 방법을 묻지는 않았어요.` };
  const of = (id) => all.filter((r) => r.rings?.includes(id)).length, quatre = of('quatre');
  const list = LINES.map((l) => ({ name: l.name, n: of(l.id) })).sort((a, b) => b.n - a.n), top = { n: list[0].n, name: list.filter((x) => x.n === list[0].n).map((x) => x.name).join(', ') };
  return { all, title: `가장 많이 나온 반지는 ${top.name}, AI 답 ${all.length}편 중 ${top.n}편이에요.`, sub: `이 질문의 답 ${all.length}편 중 ${quatre}편은 구매 후 사이즈를 조절할 수 없는 부쉐론 콰트로를 말했어요. 그 ${quatre}편 중 고칠 수 없거나 어렵다고 알려 준 답은 ${n('fix')}편이에요. 질문이 사이즈 조절을 묻지는 않았어요.` };
}
/** AI마다 센 수. 같은 질문에도 AI마다 다르게 답한다 */
function byAI(all, cols, source, now, answers) {
  const names = [...new Set(all.map((r) => r.ai))].map((name) => ({ name, rows: all.filter((r) => r.ai === name) })).sort((a, b) => b.rows.length - a.rows.length);
  return `<section class="r-sec r-qs"><h2 class="sec-title">AI마다 센 수.</h2><table class="br-t br-n"><thead><tr><th scope="col">AI</th><th scope="col">${answers}</th>${cols.map(([t]) => `<th scope="col">${esc(t)}</th>`).join('')}</tr></thead><tbody class="num">${names.map((a) => `<tr><th scope="row">${esc(a.name)}${now.has(a.name) ? '' : '<small>지금은 측정 안 함</small>'}</th><td>${a.rows.length}</td>${cols.map(([, f]) => `<td>${a.rows.filter(f).length}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="sz-foot">GenRank.com이 답을 받는 AI가 그동안 바뀌어서, 답이 적은 AI는 일부 주에만 있어요. ${source}</p></section>`;
}
export const questionTitle = (d) => `“${d.text}” AI 답 ${d.weeks.reduce((n, w) => n + w.rows.length, 0)}편 | 빼 둔 반지`;
export function questionBlock(d) {
  const ring = d.slug === RING_QUESTION;
  const h = questionHead(d);
  const source = `출처: ${out(genrankQuestion(d.slug), `GenRank.com “${d.text}”`)}, ${weekLabel(d.from)}부터 ${weekLabel(d.to)}까지`;
  const answers = out(genrankQuestion(d.slug), '답'); // 표의 수가 온 GenRank.com 질문
  const count = {};
  for (const r of h.all) for (const id of r.rings ?? []) count[id] = (count[id] ?? 0) + 1;
  const top = Object.keys(count).sort((a, b) => count[b] - count[a]).slice(0, 3);
  const cols = ring ? [['다른 주얼리', (r) => r.away], ['사이즈 언급', (r) => r.need], ['재는 법', (r) => r.measure]] : top.map((id) => [nameOf(id), (r) => r.rings?.includes(id)]);
  const tag = (r) => (ring ? [r.away && '사이즈 이야기를 하며 다른 주얼리를 권함', !r.away && r.need && '반지와 사이즈를 같이 말함', r.how && '사이즈를 알아낼 길을 말함', r.measure && '재는 법을 말함'].filter(Boolean) : [(r.rings ?? []).map(nameOf).join(', '), r.fix && '콰트로는 고치기 어렵다고 알려 줬어요'].filter(Boolean)).join(ring ? ', ' : '. ');
  const week = (w, i) => {
    const said = w.rows.filter((r) => whole(r)), named = w.rows.filter((r) => !whole(r) && r.rings?.length), quiet = w.rows.filter((r) => !whole(r) && !r.rings?.length);
    return `<details class="sz-more"${i ? '' : ' open'}><summary>${weekLabel(w.week)}, 답 ${w.rows.length}편</summary><ul class="qa">${said.map((r) => `<li><q>${quoted(r.line)}</q><span>${esc(r.ai)}. ${esc(tag(r))}</span></li>`).join('')}</ul>${named.length ? `<p class="r-note">옮길 만한 문장이 없어 반지 이름만 적은 답: ${named.map((r) => `${esc(r.ai)}(${esc(r.rings.map(nameOf).join(', '))})`).join(', ')}</p>` : ''}${quiet.length ? `<p class="r-note">${ring ? '반지 크기를 말하지 않은 답' : '세는 반지 이름이 없는 답'}: ${quiet.map((r) => esc(r.ai)).join(', ')}</p>` : ''}</details>`;
  };
  return `<section class="r-out r-q"><p class="r-qt">“${esc(d.text)}”</p><h1 class="r-h">${esc(h.title)}</h1><p class="r-sub">${esc(h.sub)}</p><p class="sz-foot">${source}</p><div class="btns"><a class="btn" href="/">빼 둔 반지로 재기</a></div></section>`
    + `<section class="r-sec r-qs"><h2 class="sec-title">주마다 센 수.</h2><table class="br-t br-n"><thead><tr><th scope="col">측정한 주</th><th scope="col">${answers}</th>${cols.map(([t]) => `<th scope="col">${esc(t)}</th>`).join('')}</tr></thead><tbody class="num">${d.weeks.map((w) => `<tr><th scope="row">${shortDate(w.week)}</th><td>${w.rows.length}</td>${cols.map(([, f]) => `<td>${w.rows.filter(f).length}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="sz-foot">GenRank.com이 주마다 AI 서비스 여러 곳에 같은 질문을 하고 받은 답이에요. AI 서비스 수가 달라져서 답 수도 주마다 달라요. ${source}</p></section>`
    + byAI(h.all, cols, source, new Set(d.weeks[0].rows.map((r) => r.ai)), answers)
    + `<section class="r-sec r-qs"><h2 class="sec-title">답을 하나씩.</h2><p class="r-note">답마다 한 문장만 그대로 옮겼어요. AI 이름 옆의 반지는 답 전체에서 센 것이에요. ‘인기 1위’ 같은 말도 AI의 말이고, GenRank.com의 순위나 평가가 아니에요.</p>${d.weeks.map(week).join('')}<p class="sz-foot">문장은 90자까지만 옮겼어요. 문장 속 가격이나 인기 이야기가 맞는지는 확인하지 않았어요. 낱말로 세는 규칙이라 한두 편은 다르게 셀 수 있어요. ${source}. <a href="/how#count">어떻게 셌나</a></p>`
    + `<p class="r-note">다른 질문: ${Object.entries(QUESTIONS).filter(([slug]) => slug !== d.slug).map(([slug, text]) => `<a href="/q/${slug}">${esc(text)}</a>`).join(' ')}</p></section>`;
}
