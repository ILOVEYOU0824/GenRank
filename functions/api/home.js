// GET /api/home → 첫 화면의 이번 주 결과 (저장해 둔 GenRank.com 응답만 읽음)
import { getHome } from '../../lib/home.js';
import { kvStore } from '../../lib/store.js';
import { json } from '../../lib/http.js';

export async function onRequestGet({ env }) {
  const data = await getHome({ kv: kvStore(env.CACHE), apiKey: env.GENRANK_API_KEY, now: Date.now() });
  if (!data) return json({ error: '아직 이번 주 결과를 모으지 못했어요', code: 'UNAVAILABLE', retry_after: 600 }, 503, { 'Cache-Control': 'no-store' });
  return json(data, 200, { 'Cache-Control': `public, max-age=${data.state === 'fresh' ? 1800 : 60}` });
}
