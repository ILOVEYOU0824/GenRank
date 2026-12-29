// 첫 화면의 데이터 부분을 HTML 글자로. 서버(첫 HTML)와 화면(React)이 같은 글자를 쓰므로 숫자와 문구가 갈라지지 않는다
import { catalogBySlug, genrankBrandUrl, genrankCategoryUrl } from './catalog.js';
import { upcoming } from './dates.js';
import { esc, eul, shortDate, weekLabel } from './ko.js';
import { chanceText, PEOPLE, sameBrandChance } from './odds.js';

const chance = (b, k, n) => chanceText(sameBrandChance(b.mentions, k.trials, n));
const out = (href, text) => `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(text)}</a>`;

/** 첫 화면이 먼저 보여 줄 종류: 다가오는 선물 날 세 개에 어울리는 종류 가운데 가장 잘 겹치는 것 */
export function featured(home, now) {
  const slugs = new Set(upcoming(now, 3).flatMap((o) => o.slugs));
  const score = (k) => sameBrandChance(k.top.mentions, k.trials, PEOPLE.base);
  const pool = home.kinds.filter((k) => slugs.has(k.slug));
  return [...(pool.length ? pool : home.kinds)].sort((a, b) => score(b) - score(a))[0] ?? null;
}

export function heroFact(k, n = PEOPLE.base) {
  return `${n}명이 각자 AI에게 ${esc(k.label)} 선물을 물으면, <span class="nw">둘 이상이</span> ${esc(k.top.name)}${eul(k.top.name)} 추천받을 가능성 <b class="num">${chance(k.top, k, n)}</b>`;
}

/** 종류나 사람 수를 바꿨을 때 화면 읽기에 알릴 한 문장 */
export const oddsLine = (k, n) => `${k.label}, ${n}명이면 둘 이상이 ${k.top.name}${eul(k.top.name)} 추천받을 가능성 ${chance(k.top, k, n)}`;

/** 위 숫자가 나온 GenRank.com 페이지와 주 */
export const heroSource = (home, k) => `출처: ${out(genrankBrandUrl(k.top.slug), `GenRank.com ${k.top.name}`)}, ${weekLabel(home.week_start)} 측정`;

/** 몇 명이면 겹칠까: 결과 부분 (고르는 칸은 화면이 만든다) */
export function oddsResult(k, n = PEOPLE.base) {
  const alts = k.alts.length
    ? `<div class="odds-alts"><h3>덜 흔한 브랜드라면</h3><ul>${k.alts.map((a) => `<li><a href="/c/${k.slug}?b=${encodeURIComponent(a.slug)}">${esc(a.name)}</a><b class="num">${chance(a, k, n)}</b><span>AI 답 ${k.trials}번 중 ${a.mentions}번</span></li>`).join('')}</ul></div>`
    : `<div class="odds-alts"><h3>덜 흔한 브랜드라면</h3><p>이번 주에는 견줄 만한 브랜드를 찾지 못했어요.</p></div>`;
  return `<div class="odds-main"><p class="odds-say">${n}명이 각자 AI에게 물으면, <span class="nw">둘 이상이</span> <b>${esc(k.top.name)}</b>${eul(k.top.name)} 추천받을 가능성</p>`
    + `<p class="odds-num num">${chance(k.top, k, n)}</p>`
    + `<p class="odds-fact">최근 4주 ${esc(k.label)} 질문에서 가장 많이 나온 브랜드예요. AI 답 ${k.trials}번 중 ${k.top.mentions}번, AI ${k.surfaces}곳 중 ${k.top.on}곳. ${out(genrankBrandUrl(k.top.slug), 'GenRank.com에서 보기')}</p></div>${alts}`;
}

export function oddsSource(home, k) {
  return `출처: ${out(genrankCategoryUrl(catalogBySlug(k.slug).key), 'GenRank.com')}. ${weekLabel(home.week_start)} 측정, ${shortDate(home.window.from_week)}~${shortDate(home.window.to_week)} 주(4주) AI 답 기준. 실제 구매를 조사한 숫자가 아니라 언급 횟수로 한 계산이에요. <a href="/how#odds">계산 방법</a>`;
}

export function datesList(home, now, n = PEOPLE.base) {
  const by = new Map((home?.kinds ?? []).map((k) => [k.slug, k]));
  return upcoming(now, 3).map((o) => `<li class="day"><p class="day-left num">${o.left ? `D-${o.left}` : '오늘'}</p><h3>${esc(o.name)}</h3><p class="day-when">${o.when}</p><ul>${o.slugs.map((s) => {
    const k = by.get(s);
    return `<li><a href="/c/${s}"><span>${esc(catalogBySlug(s).label)}</span>${k ? `<b class="num">${chance(k.top, k, n)}</b>` : ''}</a></li>`;
  }).join('')}</ul></li>`).join('');
}

/** 위에 나온 종류마다 그 GenRank.com 페이지 */
export const datesSource = (home, now) => `출처: GenRank.com ${[...new Set(upcoming(now, 3).flatMap((o) => o.slugs))].map((s) => out(genrankCategoryUrl(catalogBySlug(s).key), catalogBySlug(s).label)).join(', ')}. ${weekLabel(home.week_start)} 측정, 최근 4주 AI 답 기준. <a href="/how#odds">계산 방법</a>`;

const nextWeek = (w) => new Date(Date.parse(`${w}T00:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10);

export function changesBlock(home) {
  const comparable = home.kinds.filter((k) => k.change);
  const tops = comparable.filter((k) => k.change.top);
  const total = comparable.reduce((s, k) => s + k.change.entered_n, 0);
  const news = comparable.flatMap((k) => k.change.entered.slice(0, 1).map((b) => ({ k, b }))).sort((a, b) => a.b.rank - b.b.rank).slice(0, tops.length ? 4 : 8);
  const kind = (k) => `<a href="/c/${k.slug}">${esc(k.label)}</a>`;
  const source = (k) => genrankCategoryUrl(catalogBySlug(k.slug).key); // 순위가 나온 GenRank.com의 그 종류
  const sub = home.previous_week && comparable.length
    ? `${shortDate(home.previous_week)} 주와 ${shortDate(home.week_start)} 주의 AI 추천 순위를 비교했어요.${Date.parse(nextWeek(home.week_start)) > Date.now() ? ` 다음 측정은 ${shortDate(nextWeek(home.week_start))} 주예요.` : ''}${comparable.length < home.kinds.length ? ` 지난주와 비교할 수 없는 종류 ${home.kinds.length - comparable.length}개는 뺐어요.` : ''}`
    : '이번 주는 지난주와 비교할 수 없어요. 다음 주에 다시 보여 드려요.';
  return `<p class="ch-sub">${sub}</p><div class="ch-cols">`
    + (tops.length ? `<div class="ch"><h3>1위가 바뀐 종류 <b class="num">${tops.length}</b>개${tops.length > 4 ? ' 중 4개' : ''}</h3><ul>${tops.slice(0, 4).map((k) => `<li>${kind(k)}<span>${esc(k.change.top.from)} → <b>${out(source(k), k.change.top.to)}</b></span></li>`).join('')}</ul></div>` : '')
    + (news.length ? `<div class="ch"><h3>10위 안에 새로 온 브랜드 <b class="num">${total}</b>개${total > news.length ? ` 중 ${news.length}개` : ''}</h3><ul>${news.map(({ k, b }) => `<li>${kind(k)}<span><b>${esc(b.name)}</b> <a href="${esc(source(k))}" target="_blank" rel="noopener" aria-label="${esc(catalogBySlug(k.slug).label)} ${b.rank}위, GenRank.com에서 보기">${b.rank}위</a></span></li>`).join('')}</ul></div>` : '')
    + `</div><p class="odds-src">출처: ${out('https://www.genrank.com/ko-kr', 'GenRank.com')}. AI 답변 속 언급으로 매긴 순위이며 품질이나 판매 순위가 아니에요.</p>`;
}
