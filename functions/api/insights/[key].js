// GET /api/insights/:key → 실제 질문(AI별로 답에 나온 이름)과 답이 인용한 출처. GenRank.com 데이터
import { getInsights } from '../../../lib/insights.js';
import { kvStore } from '../../../lib/store.js';
import { json } from '../../../lib/http.js';

export async function onRequestGet({ params, env }) {
  const deps = { kv: kvStore(env.CACHE), apiKey: env.GENRANK_API_KEY, now: Date.now() };
  try {
    const data = await getInsights(deps, String(params.key ?? ''));
    const cc = data.available && data.state === 'fresh' ? 'public, max-age=600' : 'no-store';
    return json(data, 200, { 'Cache-Control': cc });
  } catch (e) {
    if (e.status) return json({ error: e.message, code: e.code }, e.status, { 'Cache-Control': 'no-store' });
    throw e;
  }
}
