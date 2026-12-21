// GET /api/groups/:key → 선물 종류 하나의 세 묶음 (안전빵 / 뜨는 중 / 아는 사람만)
import { getGroups } from '../../../lib/service.js';
import { kvStore } from '../../../lib/store.js';
import { json } from '../../../lib/http.js';

export async function onRequestGet({ params, env }) {
  const deps = { kv: kvStore(env.CACHE), apiKey: env.GENRANK_API_KEY, now: Date.now() };
  try {
    const data = await getGroups(deps, String(params.key ?? ''));
    const maxAge = data.cache.state === 'fresh' ? 300 : 60;
    return json(data, 200, { 'Cache-Control': `public, max-age=${maxAge}` });
  } catch (e) {
    if (e.status) {
      const headers = { 'Cache-Control': 'no-store' };
      if (e.retryAfter) headers['Retry-After'] = String(e.retryAfter);
      return json({ error: e.message, code: e.code, retry_after: e.retryAfter ?? null }, e.status, headers);
    }
    throw e;
  }
}
