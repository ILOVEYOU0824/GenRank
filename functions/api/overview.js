// GET /api/overview → 설 특집: 선물 종류마다 AI들이 같은 브랜드로 얼마나 몰리는지 (저장해 둔 GenRank.com 응답만 읽음)
import { getOverview } from '../../lib/overview.js';
import { kvStore } from '../../lib/store.js';
import { json } from '../../lib/http.js';

export async function onRequestGet({ env }) {
  const deps = { kv: kvStore(env.CACHE), apiKey: env.GENRANK_API_KEY, now: Date.now() };
  const data = await getOverview(deps);
  if (!data.available) return json({ error: '지금은 비교 결과를 만들 수 없어요', code: data.reason ?? 'UNAVAILABLE', retry_after: 600 }, 503, { 'Cache-Control': 'no-store' });
  const done = !data.waiting?.length;
  const cc = !data.kinds?.length ? 'no-store' : done && data.state === 'fresh' ? 'public, max-age=1800' : 'public, max-age=60';
  return json(data, 200, { 'Cache-Control': cc });
}
