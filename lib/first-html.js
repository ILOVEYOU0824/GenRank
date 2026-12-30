// 주소마다 첫 HTML에 들어갈 본문. 자바스크립트를 실행하지 않는 검색엔진·AI 검색도 결과를 읽을 수 있고,
// 화면(React)은 같은 데이터(boot)를 바로 이어받아 기다리지 않고 그린다.
// KV에 저장된 응답만 읽는다. 여기서 GenRank.com을 부르는 일은 없다 (페이지를 많이 열어도 한도와 무관).
import { CATALOG, catalogBySlug, genrankBrandUrl, genrankCategoryUrl } from './catalog.js';
import { getStatus, peekGroups } from './service.js';
import { peekOverview } from './overview.js';
import { LOCAL_LEAF, localGenrankUrl } from './local.js';
import { coverageMap } from './picks.js';
import { HIDDEN_BRANDS } from './hidden-brands.js';
import { NOT_A_GIFT } from './groups.js';
import { esc, eun, shortDate, verdictBody, weekLabel } from './ko.js';
import { peekHome } from './home.js';
import { getQuestion, peekRing } from './ring-data.js';
import { BRANDS, HO_PAGES, START_MM, idOfHo, sizesOf } from './ring.js';
import { brandNums, brandPageBlock, freshLine, heroLine, pairLine, orderBlock, quatreBlock, quatreFixTitle, mixedLine, howCounts, howWeeks, wordBlock, quatreSource, questionBlock, questionHead, questionTitle, ringFigure, sizesBlock, talkBlock, talkTitle } from './ring-html.js';
import { QUESTIONS } from './ring-question.js';
import { changesBlock, datesList, datesSource, featured, heroFact, heroSource, oddsResult, oddsSource } from './home-html.js';

export { esc };
/** <script type="application/json"> 안에 안전하게 */
export const bootJSON = (boot) => JSON.stringify(boot).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

const out = (href, text) => `<a href="${esc(href)}" rel="noopener">${esc(text)}</a>`;
const brandPath = (slug, b) => `/c/${slug}?b=${encodeURIComponent(b)}`;
const head = (eyebrow, h1, meta) => `<header class="r-head"><span class="r-ico"></span><p class="eyebrow">${esc(eyebrow)}</p><h1>${esc(h1)}</h1>${meta ? `<p class="meta">${esc(meta)}</p>` : ''}</header>`;
const verdict = (name, of, num, tail, body, photo = false, src = '') => `<section class="verdict${photo ? ' has-photo' : ''}" aria-label="결론">${photo ? '<div class="photo sk" aria-hidden="true"></div>' : ''}<div class="v-main"><p class="v-line"><span class="v-name">${esc(name)}</span> <span class="v-of">${esc(of)}</span> <span class="v-num num">${esc(num)}</span> <span class="v-tail">${esc(tail)}</span></p><p class="v-body">${esc(body)}</p>${src ? `<p class="v-src">${src}</p>` : ''}</div></section>`;
const group = (title, desc, items) => (items.length ? `<section class="group"><div class="group-head"><h2>${esc(title)}</h2><p>${esc(desc)}</p></div><ul class="first-list">${items.map((x) => `<li>${x}</li>`).join('')}</ul></section>` : '');
const source = (href, text) => `<aside class="source" aria-label="데이터 출처"><p class="src">출처: ${out(href, 'GenRank.com')}</p>${text ? `<p>${esc(text)}</p>` : ''}<p><a href="/how">계산 방법 보기</a></p></aside>`;

function resultPage(entry, g, photo) {
  const S = g.surfaces?.length ?? 0;
  const top = g.safe?.[0];
  const line = (c, extra = '') => `<a href="${esc(brandPath(entry.slug, c.slug))}">${esc(c.name)}</a> ${c.rank}위${c.coverage ? `, AI ${S}곳 중 ${c.coverage.surfaces_on}곳 답변에 나옴 (답변 ${c.coverage.trials}번 중 ${c.coverage.mentions}번)` : ''}${esc(extra)}. ${out(genrankBrandUrl(c.slug), 'GenRank.com에서 보기')}`;
  const body = top ? verdictBody(entry.label, top) : '';
  const near = CATALOG.filter((c) => c.group === entry.group && c.key !== entry.key);
  return `<nav class="lnav" aria-label="결과 바로가기"><div class="lnav-in"><a class="lnav-title" href="/gifts#pick">${esc(entry.label)}</a></div></nav>`
    + `<div class="screen r-first">${head(entry.hint, `${entry.label} 선물, 겹칠까?`, `${weekLabel(g.week_start)} 측정 · AI 서비스 ${S}곳 · 브랜드 ${g.brands_total}개`)}`
    + `${top ? verdict(`${top.name}${eun(top.name)}`, `AI ${S}곳 중`, `${top.coverage?.surfaces_on ?? 0}곳`, '답변에 나왔어요.', body, photo, `출처: ${out(genrankBrandUrl(top.slug), `GenRank.com ${top.name}`)}, ${weekLabel(g.week_start)} 측정`) : ''}</div>`
    + group('겹침 주의.', 'AI 대부분이 답변에 꺼낸 브랜드. 받는 사람도 이미 받았을 수 있어요.', (g.safe ?? []).map((c) => line(c)))
    + group('요즘 뜨는 중.', '4주 전보다 AI 추천 순위가 오른 브랜드.', (g.rising ?? []).map((c) => line(c, `, ${c.gain}계단${c.base_outside ? ' 이상' : ''} 오름`)))
    + group('아는 사람만 아는.', '겹침 주의 브랜드와 같은 답변에 나오지만 덜 흔한 브랜드.', (g.hidden ?? []).map((c) => line(c)))
    + source(genrankCategoryUrl(entry.key), `${weekLabel(g.week_start)} 측정. AI 답변 속 언급 횟수 기준이고 품질 평가가 아니에요.${g.window ? ` AI별 언급 수는 ${shortDate(g.window.from_week)}~${shortDate(g.window.to_week)} 주(4주) 합계예요.` : ''}`)
    + `<section class="others"><h2>다른 선물도 확인해 보세요.</h2><ul class="chips-scroll">${near.map((c) => `<li><a href="/c/${c.slug}">${esc(c.label)}</a></li>`).join('')}</ul></section>`;
}

/** /c/{slug}?b={brand}: 저장된 이번 주 순위 안에 있는 브랜드일 때만 */
async function brandPage(kv, entry, week, slug) {
  if (!slug || slug.length > 200) return null;
  const raw = await kv.getJSON(`raw:${entry.key}:${week}`);
  const r = (raw?.rankings?.rankings ?? []).find((x) => x.slug === slug);
  if (!r || NOT_A_GIFT.has(r.name) || HIDDEN_BRANDS[entry.key]?.has(r.id)) return null;
  const cov = coverageMap(raw.matrix).get(r.id);
  const said = cov ? `AI ${cov.surfaces_total}곳 중 ${cov.surfaces_on}곳 답변에 나왔어요(최근 4주 답변 ${cov.trials}번 중 ${cov.mentions}번). ` : '';
  return {
    title: `${r.name}, ${entry.label} 선물로 겹칠까? | 빼 둔 반지`,
    description: `${r.name}${eun(r.name)} ${said}${weekLabel(week)} ${entry.label} 순위 ${r.rank}위. 남들도 살 선물인지 확인하세요. 출처: GenRank.com`,
    query: `?b=${encodeURIComponent(r.slug)}`,
    html: `<section class="group"><div class="group-head"><h2>${esc(`${r.name}, 겹칠까?`)}</h2><p>${esc(`${said}${weekLabel(week)} ${entry.label} 순위는 ${r.rank}위예요.`)} ${out(genrankBrandUrl(r.slug), `GenRank.com에서 ${r.name} 보기`)}</p></div></section>`,
  };
}

function seollalPage(o) {
  const S = o.surfaces_total;
  const most = o.kinds[0];
  return `<div>${head('설 특집', '설 선물, AI 추천이 몰리는 종류는?', `${weekLabel(o.week_start)} 측정 · 선물 종류 ${o.kinds.length}개 비교`)}</div>`
    + verdict(`가장 몰리는 종류는 ${most.label}.`, `AI ${S}곳 모두가 꼽은 브랜드`, `${most.all_on}개`, '', `최근 4주 동안 AI ${S}곳의 답변에 빠짐없이 나온 브랜드 수예요. 많을수록 어느 AI에게 물어도 나올 수 있는 브랜드가 여럿이에요.`)
    + group(`선물 종류 ${o.kinds.length}개.`, `AI ${S}곳 모두의 답에 나온 브랜드 수가 많은 순서예요.`, o.kinds.map((k) => `<a href="/c/${k.slug}">${esc(k.label)}</a> ${k.all_on}개${k.top ? `, 가장 많이 나온 브랜드 ${esc(k.top.name)}` : ''}. ${out(genrankCategoryUrl(k.key), 'GenRank.com에서 보기')}`))
    + source('https://www.genrank.com/ko-kr', `${weekLabel(o.week_start)} 측정. AI 답변 속 언급 기준이며 품질이나 판매 순위가 아니에요.`);
}

function ringPage(ho, data) {
  const s = sizesOf(idOfHo(ho));
  return `<section class="r-out r-size"><div class="r-top"><h1><span class="r-ho num">${ho}호</span></h1>${ringFigure(s)}</div><p class="r-mm num">안지름 ${s.id}mm, 둘레 ${s.around}mm</p><div class="btns"><a class="btn" href="/">빼 둔 반지로 재기</a></div></section>`
    + `<section class="r-sec"><h2 class="sec-title">${ho}호 반지를 브랜드마다 이렇게 불러요.</h2>${orderBlock(s, data, null, true)}<details class="sz-more sz-all"><summary>눈금자와 다른 브랜드 보기</summary>${sizesBlock(s, data)}</details></section>`
    + `<nav class="r-sec r-nums" aria-label="다른 호수"><ul>${HO_PAGES.map((n) => `<li><a href="/ring/${n}">${n}호</a></li>`).join('')}</ul></nav>`;
}

const ringBrandPage = (table, data) => `<section class="r-out r-brand"><h1 class="r-h">${BRANDS[table]} 반지 사이즈.</h1><p class="r-sub">상대가 끼던 반지의 호수를 ${BRANDS[table]} 숫자로 바꿔 보세요.</p><div class="btns"><a class="btn" href="/">호수부터 재기</a></div><img src="/img/dish.webp" width="1200" height="960" alt="하얀 접시에 빼 둔 금반지"></section><section class="r-sec"><h2 class="sec-title">국내 ${sizesOf(START_MM).ho}호라면.</h2>${brandNums(table, sizesOf(START_MM))}</section>${brandPageBlock(table, data)}`;

function localIndexPage(reg) {
  return head('꽃 선물', '우리 동네 꽃집, 겹칠까?', '“강남 꽃집 추천해 줘”처럼 AI한테 물으면, AI들이 같은 꽃집을 꼽는지 보여 드려요.')
    + (reg ? group(`${reg.count}개 지역.`, `GenRank.com이 꽃집을 측정하고 공개한 지역이에요. ${weekLabel(reg.week)} 기준.`, reg.groups.flatMap((g) => g.items).map((r) => `<a href="/local/${r.slug}">${esc(r.label)} 꽃집</a>`)) : '')
    + source(genrankCategoryUrl(LOCAL_LEAF), 'AI 답변 속 언급 횟수 기준이고 품질 평가가 아니에요.');
}

function localPage(region, d) {
  const S = d?.surfaces?.length ?? 0;
  const top = d?.shops?.[0];
  return head('우리 동네 꽃집', `${region.label} 꽃집, 겹칠까?`, d ? `${weekLabel(d.week_start)} 측정 · AI 서비스 ${S}곳 · 4주 동안 나온 꽃집 이름 ${d.shops_total}개` : '')
    + (top ? verdict(`${top.name}${eun(top.name)}`, `최근 4주 AI ${S}곳 중`, `${top.surfaces_on}곳`, '답변에 나왔어요.', `AI ${S}곳이 4주 동안 꼽은 ${region.name} 꽃집 이름은 모두 ${d.shops_total}개예요.`, false, `출처: ${out(localGenrankUrl(region.slug), `GenRank.com ${region.name} 꽃집`)}, ${weekLabel(d.week_start)} 측정`) : '')
    + (d ? group('AI들이 꼽은 꽃집.', `최근 4주 동안 “${d.question.text}” 질문의 답에 나온 순서예요.`, d.shops.map((s) => `${esc(s.name)}, AI ${S}곳 중 ${s.surfaces_on}곳 답변에 나옴 (답변 ${s.trials}번 중 ${s.mentions}번)`)) : '')
    + source(localGenrankUrl(region.slug), `${d ? `${weekLabel(d.week_start)} 측정. ` : ''}AI 답변 속 언급 횟수 기준이고 품질 평가가 아니에요.`);
}

const newest = async (kv, prefix) => {
  const ptr = await kv.getJSON(`${prefix}:latest`);
  return ptr ? kv.getJSON(`${prefix}:${ptr.week}`) : null;
};
const weekNow = async (kv) => (await kv.getJSON('runs:state'))?.week_start;
const stateOf = (x, week) => (week && x.week !== week ? 'stale' : 'fresh'); // 지난 주 결과면 안내 줄도 처음부터 보인다

/**
 * 주소 하나의 첫 본문. { kind, html, boot, title?, description?, query? }
 * html이 null이면 빌드 때 만들어 둔 화면(첫 화면·계산 방법)을 그대로 두고, slots가 있으면 [data-slot] 자리만 채운다
 * photo: 1위 브랜드 사진 주소(약속). 사진이 없으면 화면도 사진 자리를 비워 두지 않게 boot.hero로 알린다
 */
export async function firstPage(kv, url, now, photo = null) {
  const path = url.pathname.replace(/\/$/, '') || '/';
  if (path === '/' || path === '/index.html') {
    const ring = await peekRing(kv);
    return { kind: 'ring', html: null, boot: ring ? { '/api/ring': ring } : {}, slots: ring ? { hero: heroLine(ring), 'hero-src': quatreSource(ring), fresh: freshLine(ring), word: wordBlock(ring), mixed: `까르띠에만이 아니에요. ${mixedLine(ring)}`, order: orderBlock(sizesOf(START_MM), ring, null, 'first'), both: pairLine(ring), quatre: quatreBlock(ring, true), 'quatre-h': quatreFixTitle(ring), talk: talkBlock(ring), 'talk-h': talkTitle(ring) } : {} };
  }
  const ho = path.match(/^\/ring\/(\d{1,2})$/);
  if (ho && HO_PAGES.includes(Number(ho[1]))) {
    const ring = await peekRing(kv);
    return { kind: 'ring', html: ringPage(Number(ho[1]), ring), boot: ring ? { '/api/ring': ring } : {} };
  }
  const table = path.match(/^\/ring\/([a-z]+)$/)?.[1];
  if (Object.hasOwn(BRANDS, table ?? '')) {
    const ring = await peekRing(kv);
    return { kind: 'ring', html: ringBrandPage(table, ring), boot: ring ? { '/api/ring': ring } : {} };
  }
  const q = path.match(/^\/q\/([a-z0-9-]+)$/)?.[1];
  if (Object.hasOwn(QUESTIONS, q ?? '')) {
    const d = await getQuestion(kv, q);
    return { kind: 'ring', html: questionBlock(d), boot: { [`/api/ringq/${q}`]: d }, title: questionTitle(d), description: `${questionHead(d).title} 주마다 센 수와 답 속 문장을 하나씩 볼 수 있어요. 출처: GenRank.com` };
  }
  if (path === '/gifts' || path === '/how') {
    const how = path === '/how';
    const [status, home, ring] = await Promise.all([getStatus({ kv, now }), how ? null : peekHome(kv), how ? peekRing(kv) : null]);
    if (ring) return { kind: 'how', html: null, boot: { '/api/status': status, '/api/ring': ring }, slots: { 'how-counts': howCounts(ring), 'how-weeks': howWeeks(ring) } };
    if (!home) return { kind: how ? 'how' : 'home', html: null, boot: { '/api/status': status } };
    const k = featured(home, now);
    return {
      kind: 'home', html: null, boot: { '/api/status': status, '/api/home': home },
      slots: { fact: heroFact(k), 'fact-src': heroSource(home, k), 'odds-kind': `<option>${esc(k.label)}</option>`, odds: oddsResult(k), 'odds-src': oddsSource(home, k), dates: datesList(home, now), 'dates-src': datesSource(home, now), changes: changesBlock(home) },
    };
  }
  const c = path.match(/^\/c\/([a-z-]+)$/);
  const entry = c && catalogBySlug(c[1]);
  if (entry) {
    const g = await peekGroups(kv, entry.key);
    if (!g || (g.notes ?? []).includes('TOO_FEW_BRANDS')) return { kind: 'result', html: head(entry.hint, `${entry.label} 선물, 겹칠까?`, '') + source(genrankCategoryUrl(entry.key), ''), boot: {} };
    const hasPhoto = !!(await photo);
    const b = await brandPage(kv, entry, g.week_start, url.searchParams.get('b'));
    return { kind: 'result', ...b, html: resultPage(entry, g, hasPhoto) + (b?.html ?? ''), boot: { [`/api/groups/${entry.key}`]: g, hero: hasPhoto ? 'photo' : 'none' } };
  }
  if (path === '/seollal') {
    const o = await peekOverview(kv);
    return o?.kinds?.length ? { kind: 'seollal', html: seollalPage(o), boot: { '/api/overview': o } } : { kind: 'seollal', html: head('설 특집', '설 선물, AI 추천이 몰리는 종류는?', ''), boot: {} };
  }
  if (path === '/local') {
    const [reg, week] = await Promise.all([newest(kv, 'reg1'), weekNow(kv)]);
    return { kind: 'local', html: localIndexPage(reg), boot: reg ? { '/api/local': { available: true, state: stateOf(reg, week), ...reg } } : {} };
  }
  const l = path.match(/^\/local\/([a-z0-9-]{1,60})$/);
  if (l) {
    const [reg, d, week] = await Promise.all([newest(kv, 'reg1'), newest(kv, `loc1:${l[1]}`), weekNow(kv)]);
    const region = reg?.groups.flatMap((g) => g.items).find((r) => r.slug === l[1]);
    if (!region) return reg ? { kind: 'result', missing: true, boot: {} } : { kind: 'result', html: '', boot: {} }; // 지역 목록이 있는데 거기 없으면 없는 주소
    const top = d?.shops?.[0];
    return {
      kind: 'result', html: localPage(region, d),
      boot: d ? { [`/api/local/${l[1]}`]: { region, attribution: { text: '출처: GenRank.com', url: localGenrankUrl(l[1]) }, state: stateOf(d, week), ...d } } : {},
      title: `${region.label} 꽃집, 겹칠까? | 빼 둔 반지`,
      description: `${top ? `${top.name}${eun(top.name)} 최근 4주 AI ${d.surfaces.length}곳 중 ${top.surfaces_on}곳 답변에 나왔어요. ` : ''}${region.label} 꽃집을 AI들이 똑같이 추천하는지 확인하세요. 출처: GenRank.com`,
    };
  }
  if (path.startsWith('/ask/')) return { kind: 'ring', html: '<section class="r-out screen" aria-busy="true"><div class="sk r-sk"></div></section>', boot: {} }; // 무엇을 하는 화면인지는 적지 않는다
  return { kind: path.startsWith('/room/') ? 'room' : 'other', html: '', boot: {} };
}

/** 저장소가 늦거나 멈췄을 때의 본문: 저장된 결과 없이 그릴 수 있는 것만. 제목과 404 여부는 정하지 않는다 */
const NO_KV = { getJSON: async () => null };
export async function plainPage(url, now) {
  const { kind, html } = await firstPage(NO_KV, url, now);
  return { kind, html, boot: {} };
}

/** sitemap.xml: 화면 주소와, 이번 주 카드에 오른 브랜드 주소만 (순위 전체를 늘어놓지 않는다) */
export async function sitemap(kv, origin) {
  const reg = await newest(kv, 'reg1');
  const kinds = await Promise.all(CATALOG.map(async (c) => ({ c, g: await peekGroups(kv, c.key) })));
  const ringWeek = (await peekRing(kv))?.week_start;
  const urls = [['/'], ...Object.keys(BRANDS).map((t) => [`/ring/${t}`]), ...Object.keys(QUESTIONS).map((slug) => [`/q/${slug}`, ringWeek]), ...HO_PAGES.map((n) => [`/ring/${n}`]), ['/gifts'], ['/seollal'], ['/local'], ['/how']];
  for (const { c, g } of kinds) {
    urls.push([`/c/${c.slug}`, g?.week_start]);
    const seen = new Set();
    for (const b of [...(g?.safe ?? []), ...(g?.rising ?? []), ...(g?.hidden ?? [])]) {
      if (b.slug && !seen.has(b.slug)) { seen.add(b.slug); urls.push([brandPath(c.slug, b.slug), g.week_start]); }
    }
  }
  for (const r of reg?.groups.flatMap((x) => x.items) ?? []) urls.push([`/local/${r.slug}`, reg.week]);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([p, w]) => `<url><loc>${esc(origin + p)}</loc>${w ? `<lastmod>${w}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`;
}
