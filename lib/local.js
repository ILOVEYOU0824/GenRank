// 우리 동네 꽃집: GenRank.com 지역 지수에서 "{지역} 꽃집 추천해 줘" 질문에 AI들이 어느 꽃집을 꼽았는지.
// 순위·matrix 같은 카테고리 엔드포인트는 전국만 되므로, 지역 질문 하나(질문 결과 + 최근 4주 cells)를 읽는다.
//
// KV 키
//   reg1:{week}            꽃집을 측정·공개한 지역 목록 (/regions, 주 1번)
//   reg1:latest            마지막으로 받은 목록의 주
//   loc1:{slug}:{week}     지역 하나의 요약 (질문 결과 1건)
//   loc1:{slug}:latest     마지막으로 받은 주
//   cap:loc:{day}          하루에 이 기능으로 쓴 GenRank.com 요청 수
//   lock:loc:{slug}, lock:reg   동시에 받지 않게 / 실패 후 쉼
import { callGenRank, kstDay, isSundayKst } from './genrank.js';
import { stored } from './store.js';
import { latestWeek, ServiceError } from './service.js';
import { summarizeQuestion } from './insights.js';
import { GENRANK_SITE } from './catalog.js';

export const LOCAL_LEAF = 'services-events-florists';
export const LOCAL_CAP = { weekday: 150, sunday: 10 };
export const LOCAL_TIMING = { ttl: 30 * 24 * 3600, lateTtl: 6 * 3600, pointerTtl: 30 * 24 * 3600, lock: 30, failBackoff: 600 };
export const MAX_SHOPS = 8;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+){0,5}$/;

export const localGenrankUrl = (slug) => `${GENRANK_SITE}/ko-kr/c/${LOCAL_LEAF}/r/${encodeURIComponent(slug)}`;

// 시·도 이름 줄이기 (화면 표시용)
const SIDO = [
  ['서울특별시', '서울'], ['경기도', '경기'], ['인천광역시', '인천'], ['부산광역시', '부산'], ['대구광역시', '대구'],
  ['대전광역시', '대전'], ['광주광역시', '광주'], ['울산광역시', '울산'], ['세종특별자치시', '세종'], ['강원특별자치도', '강원'],
  ['충청북도', '충북'], ['충청남도', '충남'], ['전북특별자치도', '전북'], ['전라남도', '전남'], ['경상북도', '경북'],
  ['경상남도', '경남'], ['제주특별자치도', '제주'],
];
const SIDO_SHORT = new Map(SIDO);
const SIDO_ORDER = new Map(SIDO.map(([, s], i) => [s, i]));
const shortSido = (name) => SIDO_SHORT.get(name) ?? String(name).replace(/(특별자치시|특별자치도|특별시|광역시|도)$/, '');

/** /regions 응답 → 꽃집을 공개한 지역만, 시·도별로 묶은 목록 */
export function regionList(body) {
  const regions = body?.regions ?? [];
  const byId = new Map(regions.map((r) => [r.id, r]));
  const items = [];
  for (const r of regions) {
    const leaf = (r.leaves ?? []).find((l) => l.key === LOCAL_LEAF);
    if (!leaf || !leaf.published || !r.slug || !SLUG.test(r.slug)) continue;
    const sidoRegion = r.level === 'sido' ? r : byId.get(r.parent_id);
    const sido = sidoRegion ? shortSido(sidoRegion.name_ko) : '기타';
    const isSido = r.level === 'sido';
    items.push({
      slug: r.slug, id: r.id, sido, name: r.name_ko,
      label: isSido ? sido : `${sido} ${r.name_ko}`,
      level: r.level, weeks_measured: leaf.weeks_measured ?? null,
    });
  }
  const groups = new Map();
  for (const it of items) {
    if (!groups.has(it.sido)) groups.set(it.sido, []);
    groups.get(it.sido).push(it);
  }
  return [...groups].map(([sido, list]) => ({
    sido,
    // 시·도 전체가 먼저, 그다음 가나다순
    items: list.sort((a, b) => (a.level === 'sido' ? -1 : b.level === 'sido' ? 1 : a.name.localeCompare(b.name, 'ko'))),
  })).sort((a, b) => (SIDO_ORDER.get(a.sido) ?? 99) - (SIDO_ORDER.get(b.sido) ?? 99) || a.sido.localeCompare(b.sido, 'ko'));
}

/**
 * 지역 질문 하나의 결과 요약
 * - 이번 주: AI마다 답에 나온 꽃집 (AI가 꼽은 순서)
 * - 최근 4주(cells_4w): 꽃집마다 몇 곳의 AI 답에 한 번 이상 나왔는지, 답변 몇 번 중 몇 번 나왔는지
 */
export function summarizeLocal(result, max = MAX_SHOPS) {
  const surfaces = (result.models ?? []).map((m) => ({ model_id: m.model_id, name: m.name }));
  const S = surfaces.length;
  const q = summarizeQuestion(result);
  const names = new Map((result.entities ?? []).map((e) => [e.id, e.name]));
  const slugs = new Map((result.entities ?? []).map((e) => [e.id, e.slug ?? null]));
  for (const a of q.answers) for (const b of a.brands) if (!names.has(b.id)) names.set(b.id, b.name);
  const thisWeek = new Map(); // 이번 주에 그 꽃집을 꼽은 AI 수
  for (const a of q.answers) for (const b of a.brands) thisWeek.set(b.id, (thisWeek.get(b.id) ?? 0) + 1);

  const per = new Map();
  for (const c of result.cells_4w?.cells ?? []) {
    if (!c?.entity_id || (S && !surfaces.some((s) => s.model_id === c.model_id))) continue; // 4주 사이에 빠진 AI까지 세면 '6곳 중 7곳'이 된다
    const p = per.get(c.entity_id) ?? { on: new Set(), mentions: 0, trials: 0 };
    p.mentions += c.mentions ?? 0;
    p.trials += c.trials ?? 0;
    if ((c.mentions ?? 0) > 0) p.on.add(c.model_id);
    per.set(c.entity_id, p);
  }
  const all = [...per].filter(([id, p]) => p.on.size > 0 && names.has(id)).map(([id, p]) => ({
    id, name: names.get(id), slug: slugs.get(id) ?? null,
    surfaces_on: p.on.size, surfaces_total: S,
    models: surfaces.filter((s) => p.on.has(s.model_id)).map((s) => s.model_id),
    mentions: p.mentions, trials: p.trials,
    this_week: thisWeek.get(id) ?? 0,
  }));
  all.sort((a, b) => b.surfaces_on - a.surfaces_on || b.mentions - a.mentions || b.this_week - a.this_week || a.name.localeCompare(b.name, 'ko'));
  return {
    question: { slug: q.slug, text: q.text },
    week_start: result.week_start ?? null,
    methodology_version: result.methodology_version ?? null,
    window: result.cells_4w ? { from_week: result.cells_4w.from_week, to_week: result.cells_4w.to_week } : null,
    surfaces,
    answers: q.answers,
    answered: q.answered,
    shops_total: all.length,
    crowded: all.filter((s) => s.surfaces_on >= Math.ceil(S / 2)).length, // 목록을 자르기 전에 센다
    shops: all.slice(0, max),
  };
}

async function capOk(kv, now, cost) {
  const capKey = `cap:loc:${kstDay(now)}`;
  const used = (await kv.getJSON(capKey))?.n ?? 0;
  if (used + cost > (isSundayKst(now) ? LOCAL_CAP.sunday : LOCAL_CAP.weekday)) return false;
  return stored(kv.putJSON(capKey, { n: used + cost }, { ttl: 2 * 24 * 3600 }));
}

/** 꽃집을 공개한 지역 목록 (주 1번 /regions) */
export async function getRegions(deps) {
  const { kv, now } = deps;
  const week = await latestWeek(deps).catch(() => null);
  if (week) {
    const hit = await kv.getJSON(`reg1:${week}`);
    if (hit) return { available: true, state: 'fresh', ...hit };
  }
  const ptr = await kv.getJSON('reg1:latest');
  const fallback = ptr ? await kv.getJSON(`reg1:${ptr.week}`) : null;
  const old = (reason) => (fallback ? { available: true, state: 'stale', reason, ...fallback } : { available: false, reason });
  if (!week) return old('NO_WEEK');
  const lock = await kv.getJSON('lock:reg');
  if (lock && lock.until > now) return old(lock.failed ?? 'UPDATING');
  if (!(await capOk(kv, now, 1))) return old('DAILY_CAP');
  if (!(await stored(kv.putJSON('lock:reg', { until: now + LOCAL_TIMING.lock * 1000 }, { ttl: LOCAL_TIMING.lock })))) return old('STORE');
  try {
    const { body } = await callGenRank(deps, 'regions');
    const groups = regionList(body);
    const entry = { week, groups, count: groups.reduce((n, g) => n + g.items.length, 0), fetched_at: now };
    if (!entry.count) throw Object.assign(new Error('empty'), { code: 'EMPTY' });
    if (await stored(kv.putJSON(`reg1:${week}`, entry, { ttl: LOCAL_TIMING.ttl }))) await kv.putJSON('reg1:latest', { week }, { ttl: LOCAL_TIMING.pointerTtl });
    await kv.delete('lock:reg');
    return { available: true, state: 'fresh', ...entry };
  } catch (e) {
    await kv.putJSON('lock:reg', { until: now + LOCAL_TIMING.failBackoff * 1000, failed: e.code ?? 'ERROR' }, { ttl: LOCAL_TIMING.failBackoff });
    return old(e.code ?? 'ERROR');
  }
}

/** 지역 하나의 꽃집 결과 */
export async function getLocal(deps, slug) {
  if (!SLUG.test(String(slug))) throw new ServiceError('UNKNOWN_REGION', 404, '없는 지역이에요');
  const { kv, now } = deps;
  const regions = await getRegions(deps);
  if (regions.reason === 'UPDATING' && !regions.available) throw new ServiceError('WARMING', 202, '지역 목록을 준비하고 있어요', { retryAfter: 3 });
  if (!regions.available) throw new ServiceError(regions.reason ?? 'UNAVAILABLE', 503, '지금은 지역 목록을 불러올 수 없어요', { retryAfter: 600 });
  const region = regions.groups.flatMap((g) => g.items).find((r) => r.slug === slug);
  if (!region) throw new ServiceError('UNKNOWN_REGION', 404, '꽃집 데이터가 없는 지역이에요');
  const base = { region, attribution: { text: '출처: GenRank.com', url: localGenrankUrl(slug) } };

  const week = await latestWeek(deps).catch(() => null);
  if (week) {
    const hit = await kv.getJSON(`loc1:${slug}:${week}`);
    if (hit) return { ...base, state: 'fresh', ...hit };
  }
  const ptr = await kv.getJSON(`loc1:${slug}:latest`);
  const fallback = ptr ? await kv.getJSON(`loc1:${slug}:${ptr.week}`) : null;
  const old = (code) => {
    if (fallback) return { ...base, state: 'stale', reason: code, ...fallback };
    throw new ServiceError(code, 503, code === 'MEASURING' ? '이 지역은 새 주를 측정하고 있어요. 내일 다시 열어 주세요' : '지금은 이 지역 데이터를 불러올 수 없어요', { retryAfter: 600 });
  };
  if (!week) return old('NO_WEEK');
  const lock = await kv.getJSON(`lock:loc:${slug}`);
  if (lock && lock.until > now) {
    if (!lock.failed && !fallback) throw new ServiceError('WARMING', 202, '데이터를 준비하고 있어요', { retryAfter: 3 });
    return old(lock.failed ?? 'UPDATING');
  }
  if (!(await capOk(kv, now, 1))) return old('DAILY_CAP');
  if (!(await stored(kv.putJSON(`lock:loc:${slug}`, { until: now + LOCAL_TIMING.lock * 1000 }, { ttl: LOCAL_TIMING.lock })))) return old('STORE');
  try {
    const { body } = await callGenRank(deps, 'qresults', { params: { slugs: `${LOCAL_LEAF}--${slug}` } });
    const result = (body?.results ?? [])[0];
    if (!result) throw Object.assign(new Error('missing'), { code: 'EMPTY' });
    const entry = { week, ...summarizeLocal(result), fetched_at: now };
    const late = entry.week_start < week || entry.answers.length < entry.surfaces.length; // 아직 지난 주 것이거나 답이 덜 모였다
    // 측정 중인 다음 주의 답이 먼저 올 때가 있다. 덜 모였으면 쓰지 않는다. 지역이 전국보다 늦으면 잠시만 두고 다시 받는다
    if (entry.week_start > week && (fallback || entry.answered < entry.surfaces.length)) throw Object.assign(new Error('measuring'), { code: 'MEASURING' });
    const kept = await stored(kv.putJSON(`loc1:${slug}:${week}`, entry, { ttl: late ? LOCAL_TIMING.lateTtl : LOCAL_TIMING.ttl }));
    if (kept && (!late || !fallback)) await kv.putJSON(`loc1:${slug}:latest`, { week }, { ttl: LOCAL_TIMING.pointerTtl }); // 곧 사라질 것을 가리키지 않는다
    await kv.delete(`lock:loc:${slug}`);
    return { ...base, state: 'fresh', fetched_now: true, ...entry };
  } catch (e) {
    const code = e.code ?? 'ERROR';
    const rest = code === 'MEASURING' ? LOCAL_TIMING.lateTtl : LOCAL_TIMING.failBackoff;
    await kv.putJSON(`lock:loc:${slug}`, { until: now + rest * 1000, failed: code }, { ttl: rest });
    return old(code);
  }
}
