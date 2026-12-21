// GET /api/images/:key → 결과 카드 브랜드별 사진 (카카오 이미지 검색). GenRank.com 데이터가 아님.
import { getImages } from '../../../lib/images.js';
import { kvStore } from '../../../lib/store.js';
import { json } from '../../../lib/http.js';

export async function onRequestGet({ params, env }) {
  const deps = { kv: kvStore(env.CACHE), apiKey: env.GENRANK_API_KEY, kakaoKey: env.KAKAO_REST_API_KEY, now: Date.now() };
  try {
    const data = await getImages(deps, String(params.key ?? ''));
    const maxAge = data.available && data.state === 'fresh' ? 600 : 30;
    return json(data, 200, { 'Cache-Control': `public, max-age=${maxAge}` });
  } catch (e) {
    if (e.status) return json({ error: e.message, code: e.code }, e.status, { 'Cache-Control': 'no-store' });
    throw e;
  }
}
