// GET /api/ring → 이번 주 AI가 꺼낸 주얼리 브랜드와, 반지 호수를 뭐라고 했는지
import { getRing } from '../../lib/ring-data.js';
import { kvStore } from '../../lib/store.js';
import { json } from '../../lib/http.js';

export async function onRequestGet({ env }) {
  const data = await getRing({ kv: kvStore(env.CACHE), apiKey: env.GENRANK_API_KEY, now: Date.now() });
  if (!data) return json({ error: '아직 이번 주 답을 모으지 못했어요', code: 'UNAVAILABLE', retry_after: 600 }, 503, { 'Cache-Control': 'no-store' });
  return json(data, 200, { 'Cache-Control': `public, max-age=${data.state === 'fresh' ? 1800 : 60}` });
}
