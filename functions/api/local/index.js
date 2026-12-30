// GET /api/local → 우리 동네 꽃집: 꽃집 데이터를 공개한 지역 목록 (GenRank.com /regions, 주 1번)
import { getRegions } from '../../../lib/local.js';
import { kvStore } from '../../../lib/store.js';
import { json } from '../../../lib/http.js';

export async function onRequestGet({ env }) {
  const deps = { kv: kvStore(env.CACHE), apiKey: env.GENRANK_API_KEY, now: Date.now() };
  const data = await getRegions(deps);
  if (!data.available && data.reason === 'UPDATING') return json({ error: '지역 목록을 준비하고 있어요', code: 'WARMING', retry_after: 3 }, 202, { 'Cache-Control': 'no-store' }); // 다른 사람이 받고 있다
  if (!data.available) return json({ error: '지금은 지역 목록을 불러올 수 없어요', code: data.reason ?? 'UNAVAILABLE', retry_after: 600 }, 503, { 'Cache-Control': 'no-store' });
  return json(data, 200, { 'Cache-Control': data.state === 'fresh' ? 'public, max-age=3600' : 'no-store' });
}
