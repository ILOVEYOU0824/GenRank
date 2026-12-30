// GenRank.com API v2 클라이언트. 서버(Pages Functions)에서만 쓴다.
// - 정해 둔 엔드포인트·파라미터만 허용 (열린 프록시 금지)
// - 429/503이면 Retry-After 동안 쉬는 상태(cooldown)를 KV에 남기고, 그동안은 호출하지 않는다
// - 키는 Authorization 헤더에만 쓰고 어떤 반환값·오류 메시지에도 넣지 않는다
import { isCatalogKey } from './catalog.js';
import { QUESTIONS } from './ring-question.js';

export const BASE = 'https://www.genrank.com/api/v2';
const TIMEOUT_MS = 10_000;
export const QUOTA_RESERVE = 5; // 하루 남은 요청이 이만큼 이하면 더 쓰지 않음 (수동 확인용 여유)

const int = (min, max) => (v) => /^\d{1,4}$/.test(String(v)) && Number(v) >= min && Number(v) <= max;
const week = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v));

// 이름 → { 경로, 허용 파라미터 검사기 }
export const ENDPOINTS = {
  runs: { path: () => '/runs', params: { weeks: int(1, 26) } },
  rankings: { path: (k) => `/categories/${k}/rankings`, params: { limit: int(1, 100), week } },
  history: { path: (k) => `/categories/${k}/history`, params: { weeks: int(1, 104), top: int(1, 50) } },
  matrix: { path: (k) => `/categories/${k}/matrix`, params: { limit: int(1, 50) } },
  graph: { path: (k) => `/categories/${k}/graph`, params: { nodes: int(5, 100), min_answers: int(1, 50) } },
  // 브랜드 하나의 다른 이름(aliases): 카드 사진이 그 브랜드 상품인지 검사할 때만 쓴다 (lib/images.js, 30일 보관)
  entity: { path: (id) => `/entities/${id}`, params: {} },
  // 실제 질문과 AI가 인용한 출처 (lib/insights.js, 카테고리 × 주 단위로 보관)
  questions: { path: (k) => `/categories/${k}/questions`, params: { limit: int(1, 200) } },
  citations: { path: (k) => `/categories/${k}/citations`, params: { limit: int(1, 50), urls: int(0, 10), week } },
  qresults: { path: () => '/questions/results', params: { slugs: (v) => /^[a-z0-9-]{1,120}(,[a-z0-9-]{1,120}){0,3}$/.test(String(v)) } },
  // 반지 질문 셋의 지난 주 답 (lib/ring-data.js fillPast, 주마다 한 번)
  qweek: { path: (slug) => `/questions/${slug}/results`, params: { week } },
  // 지역 목록과 지역마다 측정한 업종 (lib/local.js, 주 1번)
  regions: { path: () => '/regions', params: {} },
};
const NO_KEY = new Set(['runs', 'qresults', 'regions']); // 카테고리 key 없이 부르는 엔드포인트
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export class GenRankError extends Error {
  constructor(code, message, extra = {}) {
    super(message);
    this.code = code;
    Object.assign(this, extra);
  }
}

export function buildUrl(name, { key, params = {} } = {}) {
  const ep = ENDPOINTS[name];
  if (!ep) throw new GenRankError('NOT_ALLOWED', `허용되지 않은 엔드포인트: ${name}`);
  if (name === 'entity') {
    if (!UUID.test(String(key))) throw new GenRankError('NOT_ALLOWED', '허용되지 않은 브랜드 id');
  } else if (name === 'qweek') {
    if (!Object.hasOwn(QUESTIONS, String(key))) throw new GenRankError('NOT_ALLOWED', '허용되지 않은 질문');
  } else if (!NO_KEY.has(name) && !isCatalogKey(key)) throw new GenRankError('NOT_ALLOWED', '허용되지 않은 카테고리');
  const url = new URL(BASE + ep.path(key));
  url.searchParams.set('language', 'ko');
  for (const [k, v] of Object.entries(params)) {
    if (!ep.params[k] || !ep.params[k](v)) throw new GenRankError('NOT_ALLOWED', `허용되지 않은 파라미터: ${k}`);
    url.searchParams.set(k, String(v));
  }
  return url;
}

const KST_MS = 9 * 3600_000;
// 다음 KST 자정 (하루 한도 초기화 시각)
export const nextKstMidnight = (now) => {
  const k = new Date(now + KST_MS);
  return Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate() + 1) - KST_MS;
};
export const kstDay = (now) => new Date(now + KST_MS).toISOString().slice(0, 10);
/** 대회 키 한도가 분당 10, 하루 100으로 줄어드는 날 */
export const isSundayKst = (now) => new Date(now + KST_MS).getUTCDay() === 0;

/**
 * @param {object} deps { kv, apiKey, fetch, now }
 * @returns {Promise<{ body, stale: string|null, status }>}
 */
export async function callGenRank(deps, name, opts = {}) {
  const { kv, apiKey, now = Date.now() } = deps;
  const fetchImpl = deps.fetch ?? fetch;
  const url = buildUrl(name, opts);
  if (!apiKey) throw new GenRankError('NO_KEY', 'API 키가 설정되지 않았습니다');

  // 쉬는 중이면 호출하지 않음
  const cooldown = await kv.getJSON('cooldown');
  if (cooldown && cooldown.until > now) {
    throw new GenRankError('COOLDOWN', '요청 한도 때문에 잠시 쉬는 중', { until: cooldown.until, reason: cooldown.code });
  }

  let res;
  try {
    res = await fetchImpl(url, {
      headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new GenRankError('NETWORK', 'GenRank.com 응답이 없거나 너무 느립니다');
  }

  const h = (n) => res.headers.get(n);
  // 하루 남은 양을 기억해 두고, 바닥나면 자정까지 쉼
  const dayLeft = h('x-quota-remaining');
  const spent = dayLeft != null && Number(dayLeft) <= QUOTA_RESERVE;
  if (spent) {
    await kv.putJSON('cooldown', { until: nextKstMidnight(now), code: 'QUOTA_RESERVE', at: now });
  }

  let body = null;
  try { body = await res.json(); } catch { /* 빈 본문 */ }

  if (res.status === 429 || res.status === 503) {
    const wait = Math.max(1, Number(h('retry-after')) || 60);
    // 하루치를 다 썼으면 짧은 Retry-After가 자정까지 쉬는 기록을 덮지 않게
    if (!spent) await kv.putJSON('cooldown', { until: now + wait * 1000, code: body?.code ?? String(res.status), at: now });
    throw new GenRankError(res.status === 429 ? 'RATE_LIMITED' : 'UNAVAILABLE', 'GenRank.com이 잠시 쉬어 달라고 했습니다', {
      status: res.status, retryAfter: wait, apiCode: body?.code,
    });
  }
  if (!res.ok) {
    throw new GenRankError('HTTP_' + res.status, `GenRank.com 오류 ${res.status}`, { status: res.status, apiCode: body?.code });
  }
  if (!body || typeof body !== 'object') throw new GenRankError('BAD_BODY', 'GenRank.com 응답을 읽지 못했습니다');
  return { body, stale: h('x-genrank-stale'), status: res.status };
}
