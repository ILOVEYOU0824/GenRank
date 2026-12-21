// GET /api/local/:slug → 그 지역 "꽃집 추천해 줘" 질문에 AI들이 꼽은 꽃집 (GenRank.com 지역 질문 결과)
import { getLocal } from '../../../lib/local.js';
import { kvStore } from '../../../lib/store.js';
import { json } from '../../../lib/http.js';

export async function onRequestGet({ params, env }) {
  const deps = { kv: kvStore(env.CACHE), apiKey: env.GENRANK_API_KEY, now: Date.now() };
  try {
    const data = await getLocal(deps, String(params.slug ?? ''));
    return json(data, 200, { 'Cache-Control': data.state === 'fresh' ? 'public, max-age=600' : 'no-store' });
  } catch (e) {
    if (e.status) {
      const headers = { 'Cache-Control': 'no-store' };
      if (e.retryAfter) headers['Retry-After'] = String(e.retryAfter);
      return json({ error: e.message, code: e.code, retry_after: e.retryAfter ?? null }, e.status, headers);
    }
    throw e;
  }
}
