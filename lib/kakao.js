// 카카오(다음) 이미지 검색 API 클라이언트. 서버(Pages Functions)에서만 쓴다.
// - 주소는 하나(/v2/search/image)로 고정, 검색어는 서버가 브랜드 이름으로 만든다 (열린 프록시 아님)
// - 키는 Authorization 헤더에만 쓰고 반환값·오류 메시지에 넣지 않는다
// - 사진은 GenRank.com 데이터가 아니므로 화면에 출처(사이트 이름, 원문 링크)를 따로 적는다
export const KAKAO_IMAGE_URL = 'https://dapi.kakao.com/v2/search/image';
const TIMEOUT_MS = 8_000;

export class KakaoError extends Error {
  constructor(code, message, extra = {}) {
    super(message);
    this.code = code;
    Object.assign(this, extra);
  }
}

export function buildImageUrl(query) {
  const q = String(query ?? '').trim();
  if (q.length < 1 || q.length > 100) throw new KakaoError('BAD_QUERY', '검색어 길이가 맞지 않아요');
  const url = new URL(KAKAO_IMAGE_URL);
  url.searchParams.set('query', q);
  url.searchParams.set('sort', 'accuracy');
  url.searchParams.set('size', '80'); // 카카오 최대치. 쇼핑몰 사진 후보를 넓게
  return url;
}

/** @returns {Promise<object[]>} documents */
export async function searchImages({ kakaoKey, fetch: fetchImpl = fetch }, query) {
  if (!kakaoKey) throw new KakaoError('NO_KEY', '카카오 키가 설정되지 않았어요');
  const url = buildImageUrl(query);
  let res;
  try {
    res = await fetchImpl(url, {
      headers: { Authorization: `KakaoAK ${kakaoKey}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new KakaoError('NETWORK', '카카오 응답이 없거나 너무 느려요');
  }
  let body = null;
  try { body = await res.json(); } catch { /* 빈 본문 */ }
  if (res.status === 401 || res.status === 403) throw new KakaoError('KAKAO_AUTH', '카카오 키를 확인해 주세요', { status: res.status });
  if (res.status === 429) throw new KakaoError('KAKAO_RATE', '카카오 호출 한도에 걸렸어요', { status: 429 });
  if (!res.ok) throw new KakaoError('KAKAO_' + res.status, `카카오 오류 ${res.status}`, { status: res.status });
  if (!body || !Array.isArray(body.documents)) throw new KakaoError('BAD_BODY', '카카오 응답을 읽지 못했어요');
  return body.documents;
}

// ── 결과에서 사진 하나 고르기 ──
// 이미지 검색 결과에는 상품 이름이 없고 블로그·카페 사진은 엉뚱한 경우가 많아서(예: 브랜드 검색에 아기 사진),
// 쇼핑몰 상품 페이지의 사진만 쓴다. 없으면 사진을 비운다.
const SHOP_HOSTS = [
  'coupang.com', '11st.co.kr', 'gmarket.co.kr', 'auction.co.kr', 'ssg.com', 'lotteon.com', 'kurly.com',
  'oliveyoung.co.kr', 'musinsa.com', 'wconcept.co.kr', 'thehyundai.com', 'shinsegae.com', 'lotteimall.com',
  'gsshop.com', 'cjonstyle.com', 'hmall.com', 'interpark.com', 'tmon.co.kr', 'wemakeprice.com',
  'smartstore.naver.com', 'shopping.naver.com', 'brand.naver.com', 'kakao.com', 'idus.com', '29cm.co.kr',
];
const hostOf = (u) => { try { return new URL(String(u)).hostname.toLowerCase(); } catch { return ''; } };
const isShop = (u) => { const h = hostOf(u); return SHOP_HOSTS.some((s) => h === s || h.endsWith('.' + s)); };
const https = (u) => {
  try {
    const x = new URL(String(u));
    if (x.protocol === 'http:') x.protocol = 'https:';
    return x.protocol === 'https:' ? x.href : null;
  } catch { return null; }
};
const BAD = /\.(gif|svg)(\?|$)/i;

// 쇼핑몰 상품 사진은 대개 흰 바탕에 상품만 찍은 정사각형이고, 길쭉한 사진은 모델·연출·배너인 경우가 많다.
// 그래서 정사각형에 가까운 사진(가로세로 0.8~1.25)을 먼저, 없으면 0.6~1.6까지만 쓴다.
const SQUARE = [0.8, 1.25];
const LOOSE = [0.6, 1.6];
const ratioOf = (d) => Number(d.width) / Number(d.height);
const within = (r, [a, b]) => r >= a && r <= b;

/** 쇼핑몰 상품 페이지의, 큼직하고(긴 변 300px 이상) 정사각형에 가까운 사진. 없으면 null. */
export function pickImage(docs) {
  const ok = (docs ?? []).filter((d) => {
    const w = Number(d.width), h = Number(d.height);
    if (!(w >= 300 || h >= 300) || !w || !h) return false;
    if (!within(w / h, LOOSE)) return false;
    return https(d.thumbnail_url) && https(d.doc_url) && !BAD.test(String(d.image_url)) && isShop(d.doc_url);
  });
  const best = ok.find((d) => within(ratioOf(d), SQUARE)) ?? ok[0];
  if (!best) return null;
  return {
    image: https(best.image_url), // 원본(크고 선명). 막히면 화면에서 thumb로 바꿈
    thumb: https(best.thumbnail_url),
    link: https(best.doc_url),
    site: String(best.display_sitename ?? '').trim().slice(0, 40) || hostOf(best.doc_url),
    width: Number(best.width),
    height: Number(best.height),
  };
}
