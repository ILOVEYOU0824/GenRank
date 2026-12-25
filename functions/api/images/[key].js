// GET /api/images/:key → 결과 카드 브랜드별 사진 (카카오 이미지 검색). GenRank.com 데이터가 아님.
import { getImages } from '../../../lib/images.js';
import { kvStore } from '../../../lib/store.js';
import { json } from '../../../lib/http.js';

export async function onRequestGet({ request, params, env }) {
  const deps = { kv: kvStore(env.CACHE), apiKey: env.GENRANK_API_KEY, kakaoKey: env.KAKAO_REST_API_KEY, now: Date.now() };
  try {
    const data = await getImages(deps, String(params.key ?? ''), { refresh: new URL(request.url).searchParams.get('refresh') === '1' });
    // 다 받은 것만 잠깐 캐시. 받는 중(pending)·꺼짐은 화면이 곧 다시 물어야 하니 저장하지 않음
    const cc = data.available && data.state === 'fresh' ? 'public, max-age=600' : 'no-store';
    return json(data, 200, { 'Cache-Control': cc });
  } catch (e) {
    if (e.status) return json({ error: e.message, code: e.code }, e.status, { 'Cache-Control': 'no-store' });
    throw e;
  }
}
