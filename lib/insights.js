// 실제 질문과 인용 출처: GenRank.com이 AI들에게 실제로 한 질문과 답에 나온 브랜드, 답이 인용한 사이트.
// 결과 화면의 세 묶음과 따로 받는다(실패해도 결과 화면은 그대로).
//
// KV 키
//   ins1:{key}:{week}     요약 결과 (week = /runs의 최신 완료 주). 같은 주에는 다시 받지 않음
//   ins1:{key}:latest     마지막으로 다 받은 주 (새 주를 못 받으면 이걸 보여 줌)
//   cap:ins:{day}         하루에 이 기능으로 쓴 GenRank.com 요청 수 (세 묶음 몫을 남겨 둠)
//   lock:ins:{key}        같은 카테고리를 동시에 받지 않게 / 실패 후 쉼
//
// 요청 수: 질문 목록 1 + 질문 결과 MAX_Q(질문 하나 = 1건) + 출처 1 = 카테고리 하나에 주 1번, 최대 6건
import { callGenRank, kstDay, isSundayKst } from './genrank.js';
import { stored } from './store.js';
import { latestWeek, ServiceError } from './service.js';
import { isCatalogKey } from './catalog.js';

export const MAX_Q = 4;
export const INS_CAP = { weekday: 300, sunday: 12 }; // 일요일은 하루 한도가 100이라 아주 조금만
export const INS_TIMING = { ttl: 30 * 24 * 3600, partialTtl: 3600, behindRecheck: 20 * 3600_000, lock: 30, failBackoff: 600 };
const VERSION = 'ins1';
const COST = 2 + MAX_Q;

// GenRank.com 출처 유형 → 화면 이름
export const SOURCE_TYPES = {
  portal: '포털·블로그', shopping: '쇼핑몰', social: '소셜·영상', community: '커뮤니티', media: '언론',
  reference: '백과·참고', directory: '업체 목록', public: '공공기관', other: '기타 사이트',
};
const TYPE_ORDER = Object.keys(SOURCE_TYPES);


/** 보여 줄 질문 고르기: 측정 중인 질문 중 '선물'이 들어간 것 먼저, 그다음 GenRank.com 질문 점수 순 */
export function pickQuestions(body, n = MAX_Q) {
  const list = (body?.questions ?? []).filter((q) => q && q.slug && q.text && q.status !== 'retired');
  const gift = (q) => (/선물/.test(q.text) ? 1 : 0);
  return [...list].sort((a, b) => gift(b) - gift(a) || (b.rank?.score ?? 0) - (a.rank?.score ?? 0)).slice(0, n);
}

/** 질문 하나의 결과 요약: AI마다 답에 나온 이름(AI가 꼽은 순서), 답이 없거나 실패한 AI */
export function summarizeQuestion(result) {
  const names = new Map((result.models ?? []).map((m) => [m.model_id, m.name]));
  const answers = (result.responses ?? []).map((r) => {
    const seen = new Set();
    const brands = [...(r.entities ?? [])]
      .filter((e) => e && e.id && e.name && !seen.has(e.id) && seen.add(e.id))
      .sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))
      .map((e) => ({ id: e.id, name: e.name, rank: e.rank ?? null }));
    return { model_id: r.model_id, name: names.get(r.model_id) ?? r.model_id, status: r.status, brands, sources: (r.citations ?? []).length };
  });
  return {
    slug: result.question?.slug, text: result.question?.text, week_start: result.week_start ?? null,
    answered: answers.filter((a) => a.status === 'ok').length, asked: answers.length, answers,
  };
}

/** 인용 출처 요약: AI마다 답 수와 출처를 단 답 수, 유형별로 그 유형을 인용한 답 수, 많이 인용된 사이트 */
export function summarizeCitations(body, topDomains = 8) {
  if (!body?.week_start) return null;
  const answers = (body.answers ?? []).map((a) => ({ model_id: a.model_id, asked: a.asked ?? 0, answers: a.answers ?? 0, cited: a.cited_answers ?? 0 }));
  const types = TYPE_ORDER.map((t) => {
    const row = (body.types ?? []).find((x) => x.type === t);
    const by_model = (row?.by_model ?? []).map((m) => ({ model_id: m.model_id, responses: m.responses ?? 0, answers: m.answers ?? 0 }));
    return { type: t, label: SOURCE_TYPES[t], by_model, total: by_model.reduce((n, m) => n + m.responses, 0) };
  }).filter((t) => t.total > 0);
  const domains = (body.domains ?? []).slice(0, topDomains).map((d) => ({
    domain: d.domain, type: d.type ?? 'other', label: SOURCE_TYPES[d.type] ?? SOURCE_TYPES.other,
    responses: d.responses ?? 0, questions: d.questions ?? 0, models: d.models ?? 0,
  }));
  return { week_start: body.week_start, answers, types, domains, answers_total: answers.reduce((n, a) => n + a.answers, 0) };
}

const off = (reason) => ({ available: false, reason });

/** 카테고리 하나의 질문·출처. 같은 주에는 KV에서, 없으면 GenRank.com에서(하루 상한 안에서) */
export async function getInsights(deps, key) {
  if (!isCatalogKey(key)) throw new ServiceError('UNKNOWN_CATEGORY', 404, '없는 선물 종류예요');
  const { kv, now } = deps;
  const week = await latestWeek(deps).catch(() => null);
  let whole = null; // 이 주의 온전한 결과(지난 주 답이 섞임). 다시 받다가 일부만 오면 이것을 지킨다
  if (week) {
    const hit = await kv.getJSON(`${VERSION}:${key}:${week}`);
    const again = hit?.behind && now - hit.fetched_at > INS_TIMING.behindRecheck && !isSundayKst(now); // 지난 주 답이 섞여 있던 결과는 다음 날 다시 받아 본다
    if (hit && !again) return { available: true, state: hit.complete ? 'fresh' : 'partial', ...hit };
    if (hit?.complete) whole = hit;
  }
  const ptr = await kv.getJSON(`${VERSION}:${key}:latest`);
  const fallback = ptr ? await kv.getJSON(`${VERSION}:${key}:${ptr.week}`) : null;
  const old = (reason) => (whole ? { available: true, state: 'fresh', ...whole } : fallback ? { available: true, state: 'stale', reason, ...fallback } : off(reason));

  if (!week) return old('NO_WEEK');
  const lock = await kv.getJSON(`lock:ins:${key}`);
  if (lock && lock.until > now) return old(lock.failed ?? 'UPDATING');

  if (fallback && isSundayKst(now)) return old('SUNDAY'); // 일요일에는 지난 결과가 없는 종류만 새로 받는다
  const capKey = `cap:ins:${kstDay(now)}`;
  const used = (await kv.getJSON(capKey))?.n ?? 0;
  if (used + COST > (isSundayKst(now) ? INS_CAP.sunday : INS_CAP.weekday)) return old('DAILY_CAP');
  if (!(await stored(kv.putJSON(capKey, { n: used + COST }, { ttl: 2 * 24 * 3600 })))
    || !(await stored(kv.putJSON(`lock:ins:${key}`, { until: now + INS_TIMING.lock * 1000 }, { ttl: INS_TIMING.lock })))) return old('STORE');

  const entry = { week, questions: [], citations: null, missing: [], fetched_at: now };
  let fatal = null;
  try {
    const { body } = await callGenRank(deps, 'questions', { key, params: { limit: 100 } });
    const picked = pickQuestions(body);
    if (picked.length) {
      const { body: bulk } = await callGenRank(deps, 'qresults', { params: { slugs: picked.map((q) => q.slug).join(',') } });
      const bySlug = new Map((bulk?.results ?? []).map((r) => [r.question?.slug, r]));
      entry.questions = picked.map((q) => bySlug.get(q.slug)).filter(Boolean).map(summarizeQuestion).filter((q) => q.asked > 0);
      // 측정 중인 다음 주의 답이 먼저 올 때가 있다. 아직 덜 모인 답이라 쓰지 않는다
      if (entry.questions.some((q) => q.week_start > week)) { entry.questions = []; entry.missing.push('questions'); }
    }
  } catch (e) {
    entry.missing.push('questions');
    if (['COOLDOWN', 'RATE_LIMITED', 'UNAVAILABLE', 'NO_KEY'].includes(e.code)) fatal = e.code;
  }
  if (!fatal) {
    try {
      const { body } = await callGenRank(deps, 'citations', { key, params: { limit: 20, urls: 0 } });
      if (body?.week_start > week) entry.missing.push('citations');
      else entry.citations = summarizeCitations(body);
    } catch (e) {
      entry.missing.push('citations');
      if (['COOLDOWN', 'RATE_LIMITED', 'UNAVAILABLE', 'NO_KEY'].includes(e.code)) fatal = e.code;
    }
  } else entry.missing.push('citations');

  if (!entry.questions.length && !entry.citations) {
    await kv.putJSON(`lock:ins:${key}`, { until: now + INS_TIMING.failBackoff * 1000, failed: fatal ?? 'EMPTY' }, { ttl: INS_TIMING.failBackoff });
    return old(fatal ?? 'EMPTY');
  }
  entry.complete = entry.missing.length === 0;
  if (whole && !entry.complete) {
    const keep = { ...whole, fetched_at: now };
    await kv.putJSON(`${VERSION}:${key}:${week}`, keep, { ttl: INS_TIMING.ttl });
    await kv.delete(`lock:ins:${key}`);
    return { available: true, state: 'fresh', ...keep };
  }
  entry.behind = entry.questions.some((q) => q.week_start < week) || entry.citations?.week_start < week;
  const kept = await stored(kv.putJSON(`${VERSION}:${key}:${week}`, entry, { ttl: entry.complete ? INS_TIMING.ttl : INS_TIMING.partialTtl }));
  if (kept && entry.complete) await kv.putJSON(`${VERSION}:${key}:latest`, { week }, { ttl: 30 * 24 * 3600 });
  await kv.delete(`lock:ins:${key}`);
  return { available: true, state: entry.complete ? 'fresh' : 'partial', fetched_now: true, ...entry };
}
