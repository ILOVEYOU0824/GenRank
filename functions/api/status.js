// GET /api/status → 최신 측정 주와 쉬는 중인지 (GenRank.com 호출 없음)
import { getStatus } from '../../lib/service.js';
import { kvStore } from '../../lib/store.js';
import { CATALOG } from '../../lib/catalog.js';
import { json } from '../../lib/http.js';

export async function onRequestGet({ env }) {
  const status = await getStatus({ kv: kvStore(env.CACHE), now: Date.now() });
  return json({ ...status, categories: CATALOG, attribution: { text: '출처: GenRank.com', url: 'https://www.genrank.com/ko-kr' } }, 200, {
    'Cache-Control': 'public, max-age=60',
  });
}
