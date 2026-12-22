// GET /api/picks/:key → 순위 안 브랜드마다 겹침 위험도·대안, 지난주와 달라진 점. 저장해 둔 GenRank.com 응답만 읽는다
import { getPicks } from '../../../lib/picks.js';
import { kvStore } from '../../../lib/store.js';
import { json } from '../../../lib/http.js';

export async function onRequestGet({ params, env }) {
  const deps = { kv: kvStore(env.CACHE), apiKey: env.GENRANK_API_KEY, now: Date.now() };
  try {
    const data = await getPicks(deps, String(params.key ?? ''));
    return json(data, 200, { 'Cache-Control': data.available ? 'public, max-age=600' : 'no-store' });
  } catch (e) {
    if (e.status) return json({ error: e.message, code: e.code }, e.status, { 'Cache-Control': 'no-store' });
    throw e;
  }
}
