// 카테고리별 세 묶음 결과를 "카테고리 × 주" 단위로 KV에 저장하고 돌려준다.
// 방문자가 몇 명이든 GenRank.com 호출은 카테고리당 주 1번(4건) + 최신 주 확인(/runs)만 일어난다.
//
// KV 키
//   runs:state               { week_start, checked_at }    마지막으로 확인한 최신 완료 주
//   groups:{key}:{week}       계산 결과 (완전하면 만료 없음, 부분·stale이면 짧게)
//   groups:{key}:latest       { week_start }                마지막 완전한 결과의 주 (오래된 캐시로 보여 줄 때)
//   raw:{key}:{week}          API 응답 원본 4개 (숫자 대조용, 35일)
//   lock:runs                /runs를 동시에 여러 번 부르지 않게 / 실패 후 30분 쉼
//   lock:{key}                같은 카테고리를 동시에 받지 않게 / 실패 후 5분 쉼
//   cooldown                  429·503·한도 바닥 때 언제까지 호출하지 않을지
import { callGenRank, isSundayKst } from './genrank.js';
import { stored } from './store.js';
import { computeGroups, RULES } from './groups.js';
import { HIDDEN_BRANDS } from './hidden-brands.js';
import { catalogEntry, isCatalogKey, genrankCategoryUrl } from './catalog.js';

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const KST_MS = 9 * HOUR;
export const TIMING = {
  runsRecheckIdle: 6 * HOUR, // 이번 주 결과가 이미 나온 동안
  runsRecheckDue: 30 * MIN, // 다음 주 측정이 끝났을 수 있는 동안
  lock: 60, // 초
  failBackoff: 5 * 60, // 초
  partialTtl: 15 * 60, // 초
  staleTtl: 5 * 60 * 60, // 초 (X-GenRank-Stale로 다른 주가 오면 5시간 쉼. 온종일 그러면 새 주를 받는 월요일만 하루 한도 끝에서 멈추고 다른 날은 안에 든다. 월 06:20 미리 채우기 때는 다시 받는다)
  staleRecheck: 12 * HOUR, // X-GenRank-Stale이지만 이번 주 것이 맞으면 저장하고, 이만큼 지나면 다시 받아 봄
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

const locked = (kv, name, value, ttl) => stored(kv.putJSON(`lock:${name}`, value, { ttl }));

/** 최신 완료 주. /runs는 필요할 때만 부른다. */
export async function latestWeek(deps) {
  const { kv, now } = deps;
  const st = await kv.getJSON('runs:state');
  if (st) {
    const nextWeekMayBeDone = now >= weekStartMs(st.week_start) + 7 * DAY;
    const wait = nextWeekMayBeDone ? TIMING.runsRecheckDue : TIMING.runsRecheckIdle;
    if (now - st.checked_at < wait) return st.week_start;
    // 한 사람만 물어보고 나머지는 알던 주를 쓴다. 실패해도 이 잠금이 남아 30분 쉰다.
    // 잠금을 저장하지 못하면(KV 하루 쓰기 한도 등) 요청마다 부르게 되므로 아예 부르지 않는다
    if ((await kv.getJSON('lock:runs'))?.until > now) return st.week_start;
    if (!(await locked(kv, 'runs', { until: now + TIMING.runsRecheckDue }, TIMING.runsRecheckDue / 1000))) return st.week_start;
  }
  try {
    const { body, stale } = await callGenRank(deps, 'runs', { params: { weeks: 3 } });
    const done = (body.runs ?? [])
      .filter((r) => r.status === 'completed' && (r.scope ?? 'national') === 'national' && (r.language == null || r.language === 'ko'))
      .map((r) => r.week_start)
      .sort()
      .at(-1);
    // 예전에 계산된 답이면 알던 주보다 뒤로 가지 않는다. 지금 답이 앞선 주를 거두면(다시 측정 중) 그대로 따른다
    const week = (stale && st?.week_start > (done ?? '') ? null : done) ?? st?.week_start ?? null;
    if (week) await kv.putJSON('runs:state', { week_start: week, checked_at: now }).catch(() => {});
    return week;
  } catch {
    return st?.week_start ?? null; // 확인 실패: 알던 주를 그대로 쓴다
  }
}

/** 원본 응답 4건 → 세 묶음 */
function compute(bodies) {
  const groups = computeGroups(bodies);
  const wk = groups.week_start;
  for (const p of ['matrix', 'graph']) {
    const to = bodies[p]?.window?.to_week;
    if (to && wk && to !== wk) groups.notes.push(`WINDOW_MISMATCH_${p.toUpperCase()}`);
  }
  return groups;
}

const RECOUNT = 2; // 세 묶음 계산을 고치면 올린다. 비교를 못 했다고 저장된 예전 결과만 다시 계산한다

/** 계산을 고치기 전에 '비교할 기록이 없음'으로 저장된 결과는 저장된 원본으로 다시 계산한다 (GenRank.com 호출 없음) */
async function recount(kv, key, hit) {
  if (!hit?.complete || hit.recount === RECOUNT || !hit.notes?.includes('NO_COMPARABLE_HISTORY')) return hit;
  const raw = await kv.getJSON(`raw:${key}:${hit.week_start}`);
  return raw?.rankings ? { ...hit, ...compute(raw), recount: RECOUNT } : hit;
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
  return { groups: compute(bodies), bodies, missing, stale };
}

// 결과 화면에서 빼기로 한 브랜드를 걸러 낸다 (캐시된 결과에도 적용)
export function withoutHidden(key, groups, table = HIDDEN_BRANDS) {
  const hide = table[key];
  if (!hide) return groups;
  const keep = (list) => (list ?? []).filter((c) => !hide.has(c.id));
  const out = { ...groups, safe: keep(groups.safe), rising: keep(groups.rising), hidden: keep(groups.hidden) };
  const removed = ['safe', 'rising', 'hidden'].some((g) => out[g].length !== (groups[g] ?? []).length);
  return removed ? { ...out, notes: [...(groups.notes ?? []), 'BRANDS_HIDDEN'] } : out;
}

function present(key, rawEntry, state, reason = null, fetchedNow = false) {
  const entry = withoutHidden(key, rawEntry);
  const cat = catalogEntry(key);
  return {
    category: { key, slug: cat.slug, label: cat.label, hint: cat.hint, name_ko: entry.category?.name_ko ?? null },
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
    notes: entry.notes,
    rules: RULES,
    cache: {
      state, // fresh | partial | stale
      reason,
      fetched_at: new Date(entry.fetched_at).toISOString(),
      genrank_stale: entry.genrank_stale ?? null,
      missing: entry.missing ?? [],
      fetched_now: fetchedNow, // 이번 요청에서 GenRank.com을 불렀는지 (미리 채우기 스크립트가 속도 조절에 씀)
    },
    attribution: { text: '출처: GenRank.com', url: genrankCategoryUrl(key) },
  };
}

/** 저장된 결과만 읽는다 (첫 HTML·sitemap용, GenRank.com 호출 없음). 없으면 null */
export async function peekGroups(kv, key) {
  const week = (await kv.getJSON('runs:state'))?.week_start;
  const hit = await recount(kv, key, week ? await kv.getJSON(`groups:${key}:${week}`) : null);
  if (hit) return present(key, hit, hit.complete && !hit.genrank_stale ? 'fresh' : 'partial', hit.complete ? null : 'PARTIAL');
  const ptr = await kv.getJSON(`groups:${key}:latest`);
  const old = ptr ? await kv.getJSON(`groups:${key}:${ptr.week_start}`) : null;
  return old ? present(key, old, 'stale', 'UPDATING') : null;
}

/** 카테고리 하나의 세 묶음. 캐시 → (필요하면) API → 실패 시 오래된 캐시. */
export async function getGroups(deps, key) {
  if (!isCatalogKey(key)) throw new ServiceError('UNKNOWN_CATEGORY', 404, '없는 선물 종류예요');
  const { kv, now } = deps;

  const week = await latestWeek(deps);
  if (week) {
    const saved = await kv.getJSON(`groups:${key}:${week}`);
    let hit = await recount(kv, key, saved);
    if (hit?.genrank_stale && now - hit.fetched_at > TIMING.staleRecheck && !isSundayKst(now)) hit = null; // 예전에 계산된 답은 반나절 뒤 다시 받아 본다
    if (hit && hit !== saved && hit.complete && !hit.genrank_stale && hit.week_start === week) await kv.putJSON(`groups:${key}:${week}`, hit).catch(() => {});
    if (hit) return present(key, hit, hit.complete && !hit.genrank_stale ? 'fresh' : 'partial', hit.complete ? null : 'PARTIAL');
  }

  const ptr = await kv.getJSON(`groups:${key}:latest`);
  const fallback = ptr ? await kv.getJSON(`groups:${key}:${ptr.week_start}`) : null;

  // 가진 결과가 이미 이번 주 것이면 '새 주를 준비하지 못했다'고 하지 않는다
  const keep = (reason, fetchedNow = false) => present(key, fallback, fallback.week_start === week ? 'partial' : 'stale', reason, fetchedNow);

  const lock = await kv.getJSON(`lock:${key}`);
  if (lock && lock.until > now) {
    if (fallback) return keep(lock.failed ? lock.failed : 'UPDATING');
    if (lock.failed) throw new ServiceError(lock.failed, 503, '지금은 데이터를 불러올 수 없어요', { retryAfter: Math.ceil((lock.until - now) / 1000) });
    throw new ServiceError('WARMING', 202, '데이터를 준비하고 있어요', { retryAfter: 5 });
  }
  // 일요일은 하루 100건뿐이라 종류마다 4건씩 새로 받지 않는다. 월요일 00:20에 미리 채우기가 받는다
  if (fallback && isSundayKst(now)) return keep('SUNDAY');
  if (!(await locked(kv, key, { until: now + TIMING.lock * 1000 }, TIMING.lock))) {
    if (fallback) return keep('STORE');
    throw new ServiceError('STORE', 503, '지금은 데이터를 불러올 수 없어요', { retryAfter: TIMING.failBackoff });
  }

  let result;
  try {
    result = await fetchAndCompute(deps, key);
  } catch (e) {
    const code = e.code ?? 'ERROR';
    const backoff = e.until ? Math.max(60, Math.ceil((e.until - now) / 1000)) : e.retryAfter ? Math.max(60, e.retryAfter) : TIMING.failBackoff;
    await kv.putJSON(`lock:${key}`, { until: now + backoff * 1000, failed: code }, { ttl: backoff });
    if (fallback) return keep(code);
    throw new ServiceError(code, 503, '지금은 데이터를 불러올 수 없어요', { retryAfter: backoff });
  }

  const { groups, bodies, missing, stale } = result;
  const wk = groups.week_start;
  if (!wk) {
    await kv.putJSON(`lock:${key}`, { until: now + TIMING.failBackoff * 1000, failed: 'NO_WEEK' }, { ttl: TIMING.failBackoff });
    if (fallback) return keep('NO_WEEK');
    throw new ServiceError('NO_WEEK', 503, '이번 주 데이터가 아직 없어요', { retryAfter: TIMING.failBackoff });
  }
  const complete = missing.length === 0;
  const entry = { ...groups, complete, missing, genrank_stale: stale ?? null, fetched_at: now, recount: RECOUNT };

  const behind = stale && (wk !== week || groups.notes.some((n) => n.startsWith('WINDOW_MISMATCH')));
  if ((!complete || behind) && fallback) {
    // 일부만 받았거나 예전에 계산된 다른 주의 답이면, 완전한 지난 결과를 보여 주고 15분(예전 답은 5시간) 뒤 다시 시도. 저장하면 곧 사라질 값이 지난 결과를 가린다
    const rest = complete ? TIMING.staleTtl : TIMING.partialTtl, why = complete ? 'GENRANK_STALE' : 'PARTIAL';
    await kv.putJSON(`lock:${key}`, { until: now + rest * 1000, failed: why }, { ttl: rest });
    return keep(why, true);
  }

  const ttl = !complete ? TIMING.partialTtl : behind ? TIMING.staleTtl : undefined;
  // 원본을 먼저 둔다. 세 묶음만 남으면 다시 받지 않아, 원본으로 만드는 첫 화면과 설 특집이 그 종류를 한 주 내내 기다린다
  const kept = await stored(kv.putJSON(`raw:${key}:${wk}`, bodies, { ttl: TIMING.rawTtl })) && await stored(kv.putJSON(`groups:${key}:${wk}`, entry, { ttl }));
  if (complete && kept) { // 저장하지 못한 주를 가리키면 지난 결과까지 안 보인다
    await kv.putJSON(`groups:${key}:latest`, { week_start: wk });
    if ((await kv.getJSON('surfaces:latest'))?.week_start !== wk) await kv.putJSON('surfaces:latest', { week_start: wk, surfaces: entry.surfaces }); // 하루 쓰기 한도를 아낀다
  }
  // /runs의 최신 주보다 순위가 늦게 올라온 경우: 같은 결과를 그 주 이름으로도 잠시 두어 매 요청마다 다시 받지 않게 함
  if (week && week !== wk) await kv.putJSON(`groups:${key}:${week}`, { ...entry, notes: [...entry.notes, 'RANKINGS_BEHIND_RUNS'] }, { ttl: TIMING.partialTtl * 2 });
  await kv.delete(`lock:${key}`);
  return present(key, entry, complete && !stale ? 'fresh' : 'partial', complete ? (stale ? 'GENRANK_STALE' : null) : 'PARTIAL', true);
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
