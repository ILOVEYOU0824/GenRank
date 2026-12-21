// 카테고리별 세 묶음 결과를 "카테고리 × 주" 단위로 KV에 저장하고 돌려준다.
// 방문자가 몇 명이든 GenRank.com 호출은 카테고리당 주 1번(4건) + 최신 주 확인(/runs)만 일어난다.
//
// KV 키
//   runs:state               { week_start, checked_at }    마지막으로 확인한 최신 완료 주
//   groups:{key}:{week}       계산 결과 (완전하면 만료 없음, 부분·stale이면 짧게)
//   groups:{key}:latest       { week_start }                마지막 완전한 결과의 주 (오래된 캐시로 보여 줄 때)
//   raw:{key}:{week}          API 응답 원본 4개 (숫자 대조용, 35일)
//   lock:{key}                같은 카테고리를 동시에 받지 않게 / 실패 후 5분 쉼
//   cooldown                  429·503·한도 바닥 때 언제까지 호출하지 않을지
import { callGenRank } from './genrank.js';
import { computeGroups, RULES } from './groups.js';
import { genrankCategoryUrl, shopHintFrom } from './catalog.js';
import { categoryInfo, takeNewCategorySlot } from './categories.js';

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const KST_MS = 9 * HOUR;
export const TIMING = {
  runsRecheckIdle: 6 * HOUR, // 이번 주 결과가 이미 나온 동안
  runsRecheckDue: 30 * MIN, // 다음 주 측정이 끝났을 수 있는 동안
  lock: 60, // 초
  failBackoff: 5 * 60, // 초
  partialTtl: 15 * 60, // 초
  staleTtl: 60 * 60, // 초 (X-GenRank-Stale로 받은 결과는 1시간 뒤 다시 받아 봄)
  rawTtl: 35 * 24 * 3600, // 초
};

// 일요일 00:00 KST (YYYY-MM-DD) → epoch ms
export const weekStartMs = (w) => {
  const [y, m, d] = w.split('-').map(Number);
  return Date.UTC(y, m - 1, d) - KST_MS;
};

export const FETCH_PARAMS = {
  rankings: { limit: 50 },
  history: { weeks: 12, top: 50 },
  matrix: { limit: 50 },
  graph: { nodes: 50 },
};

export class ServiceError extends Error {
  constructor(code, status, message, extra = {}) {
    super(message);
    Object.assign(this, { code, status }, extra);
  }
}

/** 최신 완료 주. /runs는 필요할 때만 부른다. */
export async function latestWeek(deps) {
  const { kv, now } = deps;
  const st = await kv.getJSON('runs:state');
  if (st) {
    const nextWeekMayBeDone = now >= weekStartMs(st.week_start) + 7 * DAY;
    const wait = nextWeekMayBeDone ? TIMING.runsRecheckDue : TIMING.runsRecheckIdle;
    if (now - st.checked_at < wait) return st.week_start;
  }
  try {
    const { body } = await callGenRank(deps, 'runs', { params: { weeks: 3 } });
    const done = (body.runs ?? [])
      .filter((r) => r.status === 'completed' && (r.scope ?? 'national') === 'national' && (r.language == null || r.language === 'ko'))
      .map((r) => r.week_start)
      .sort()
      .at(-1);
    const week = done ?? st?.week_start ?? null;
    if (week) await kv.putJSON('runs:state', { week_start: week, checked_at: now });
    return week;
  } catch {
    // 확인 실패: 알던 주를 그대로 쓰고, 바로 다시 묻지 않도록 확인 시각만 갱신 (30분 또는 6시간 뒤 다시)
    if (st) await kv.putJSON('runs:state', { ...st, checked_at: now });
    return st?.week_start ?? null;
  }
}

/** API 4건을 받아 계산. rankings가 없으면 실패, 나머지는 빠져도 부분 결과. */
async function fetchAndCompute(deps, key) {
  const rankings = await callGenRank(deps, 'rankings', { key, params: FETCH_PARAMS.rankings });
  const parts = ['history', 'matrix', 'graph'];
  const settled = await Promise.allSettled(parts.map((p) => callGenRank(deps, p, { key, params: FETCH_PARAMS[p] })));
  const bodies = { rankings: rankings.body };
  const missing = [];
  let stale = rankings.stale;
  settled.forEach((s, i) => {
    if (s.status === 'fulfilled') {
      bodies[parts[i]] = s.value.body;
      stale = stale ?? s.value.stale;
    } else {
      bodies[parts[i]] = null;
      missing.push(parts[i]);
    }
  });
  const groups = computeGroups(bodies);
  const wk = groups.week_start;
  for (const p of ['matrix', 'graph']) {
    const to = bodies[p]?.window?.to_week;
    if (to && wk && to !== wk) groups.notes.push(`WINDOW_MISMATCH_${p.toUpperCase()}`);
  }
  return { groups, bodies, missing, stale };
}

function present(key, entry, state, reason = null, info = null) {
  const name = entry.category?.name_ko ?? info?.name_ko ?? null;
  const cat = info ?? { slug: key, label: name, hint: '', shop: null, curated: false };
  return {
    category: {
      key, slug: cat.slug, label: cat.label ?? name, hint: cat.hint ?? '', name_ko: name,
      // 네이버 쇼핑 링크는 상품 카테고리에만 (서비스·장소 등은 null)
      shop: cat.shop ?? (key.startsWith('products-') ? shopHintFrom(name) : null), curated: !!cat.curated,
    },
    week_start: entry.week_start,
    previous_week: entry.previous_week,
    methodology_version: entry.methodology_version,
    window: entry.window,
    rising_base_week: entry.rising_base_week ?? null,
    surfaces: entry.surfaces,
    brands_total: entry.brands_total,
    safe: entry.safe,
    rising: entry.rising,
    hidden: entry.hidden,
    lookup: entry.lookup ?? null,
    notes: entry.notes,
    rules: RULES,
    cache: {
      state, // fresh | partial | stale
      reason,
      fetched_at: new Date(entry.fetched_at).toISOString(),
      genrank_stale: entry.genrank_stale ?? null,
      missing: entry.missing ?? [],
    },
    attribution: { text: '출처: GenRank.com', url: genrankCategoryUrl(key) },
  };
}

/** 카테고리 하나의 세 묶음. 캐시 → (필요하면) API → 실패 시 오래된 캐시. */
export async function getGroups(deps, key) {
  const info = await categoryInfo(deps, key);
  if (!info) throw new ServiceError('UNKNOWN_CATEGORY', 404, '없는 선물 종류예요');
  const { kv, now } = deps;
  const show = (entry, state, reason = null) => present(key, entry, state, reason, info);

  const week = await latestWeek(deps);
  if (week) {
    const hit = await kv.getJSON(`groups:${key}:${week}`);
    // lookup이 없는 예전 계산은 한 번 다시 계산 (실패하면 아래에서 예전 것을 보여 줌)
    if (hit && hit.lookup) return show(hit, hit.complete && !hit.genrank_stale ? 'fresh' : 'partial', hit.complete ? null : 'PARTIAL');
  }

  const ptr = await kv.getJSON(`groups:${key}:latest`);
  const fallback = ptr ? await kv.getJSON(`groups:${key}:${ptr.week_start}`) : null;

  const lock = await kv.getJSON(`lock:${key}`);
  if (lock && lock.until > now) {
    if (fallback) return show(fallback, 'stale', lock.failed ? lock.failed : 'UPDATING');
    if (lock.failed) throw new ServiceError(lock.failed, 503, '지금은 데이터를 불러올 수 없어요', { retryAfter: Math.ceil((lock.until - now) / 1000) });
    throw new ServiceError('WARMING', 202, '데이터를 준비하고 있어요', { retryAfter: 5 });
  }
  // 준비된 8개가 아닌 카테고리를 처음 여는 건 하루 상한 안에서만 (일요일은 한도가 작음)
  if (!info.curated && !fallback && !(await takeNewCategorySlot(deps))) {
    throw new ServiceError('DAILY_CAP', 429, '오늘은 새 선물 종류를 더 불러올 수 없어요', { retryAfter: 3600 });
  }
  await kv.putJSON(`lock:${key}`, { until: now + TIMING.lock * 1000 }, { ttl: TIMING.lock });

  let result;
  try {
    result = await fetchAndCompute(deps, key);
  } catch (e) {
    const code = e.code ?? 'ERROR';
    const backoff = e.until ? Math.max(60, Math.ceil((e.until - now) / 1000)) : e.retryAfter ? Math.max(60, e.retryAfter) : TIMING.failBackoff;
    await kv.putJSON(`lock:${key}`, { until: now + backoff * 1000, failed: code }, { ttl: backoff });
    if (fallback) return show(fallback, 'stale', code);
    throw new ServiceError(code, 503, '지금은 데이터를 불러올 수 없어요', { retryAfter: backoff });
  }

  const { groups, bodies, missing, stale } = result;
  const wk = groups.week_start;
  if (!wk) {
    await kv.putJSON(`lock:${key}`, { until: now + TIMING.failBackoff * 1000, failed: 'NO_WEEK' }, { ttl: TIMING.failBackoff });
    if (fallback) return show(fallback, 'stale', 'NO_WEEK');
    throw new ServiceError('NO_WEEK', 503, '이번 주 데이터가 아직 없어요', { retryAfter: TIMING.failBackoff });
  }
  const complete = missing.length === 0;
  const entry = { ...groups, complete, missing, genrank_stale: stale ?? null, fetched_at: now };

  if (!complete && fallback) {
    // 일부만 받았으면, 완전한 예전 결과를 보여 주고 15분 뒤 다시 시도
    await kv.putJSON(`lock:${key}`, { until: now + TIMING.partialTtl * 1000, failed: 'PARTIAL' }, { ttl: TIMING.partialTtl });
    return show(fallback, 'stale', 'PARTIAL');
  }

  const ttl = !complete ? TIMING.partialTtl : stale ? TIMING.staleTtl : undefined;
  await kv.putJSON(`groups:${key}:${wk}`, entry, { ttl });
  if (complete) {
    await kv.putJSON(`groups:${key}:latest`, { week_start: wk });
    await kv.putJSON('surfaces:latest', { week_start: wk, surfaces: entry.surfaces });
  }
  await kv.putJSON(`raw:${key}:${wk}`, bodies, { ttl: TIMING.rawTtl });
  // /runs의 최신 주보다 순위가 늦게 올라온 경우: 같은 결과를 그 주 이름으로도 잠시 두어 매 요청마다 다시 받지 않게 함
  if (week && week !== wk) await kv.putJSON(`groups:${key}:${week}`, { ...entry, notes: [...entry.notes, 'RANKINGS_BEHIND_RUNS'] }, { ttl: TIMING.partialTtl * 2 });
  await kv.delete(`lock:${key}`);
  return show(entry, complete && !stale ? 'fresh' : 'partial', complete ? (stale ? 'GENRANK_STALE' : null) : 'PARTIAL');
}

/** 상태 확인 (API 호출 없음) */
export async function getStatus(deps) {
  const { kv, now } = deps;
  const [runs, cooldown, surfaces] = await Promise.all([kv.getJSON('runs:state'), kv.getJSON('cooldown'), kv.getJSON('surfaces:latest')]);
  return {
    latest_week: runs?.week_start ?? null,
    runs_checked_at: runs ? new Date(runs.checked_at).toISOString() : null,
    cooling_down: cooldown && cooldown.until > now ? { until: new Date(cooldown.until).toISOString(), reason: cooldown.code } : null,
    surfaces: surfaces?.surfaces ?? null,
    surfaces_week: surfaces?.week_start ?? null,
  };
}
