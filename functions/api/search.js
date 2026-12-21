// GET /api/search?q=텀블러 → 입력한 선물에 맞는 GenRank.com 상품 카테고리 후보
import { searchCategories } from '../../lib/categories.js';
import { kvStore } from '../../lib/store.js';
import { json } from '../../lib/http.js';

export async function onRequestGet({ request, env }) {
  const q = new URL(request.url).searchParams.get('q') ?? '';
  if (q.length > 60) return json({ error: '검색어가 너무 길어요', code: 'BAD_QUERY' }, 400, { 'Cache-Control': 'no-store' });
  const deps = { kv: kvStore(env.CACHE), apiKey: env.GENRANK_API_KEY, now: Date.now() };
  const data = await searchCategories(deps, q);
  return json(data, 200, { 'Cache-Control': data.reason || !data.items.length ? 'no-store' : 'public, max-age=600' });
}
