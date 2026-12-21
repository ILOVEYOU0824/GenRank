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

// ── 결과에서 사진 후보 고르기 ──
// 이미지 검색 결과에는 상품 이름이 없다. 그래서 상품 이름을 페이지에서 읽을 수 있는 쇼핑몰의 상품 사진만 후보로 두고,
// 그 이름이 브랜드·선물 종류와 맞는지 lib/verify.js로 검사한 사진만 쓴다.
// (쇼핑하우는 페이지를 나중에 그려서 이름을 읽을 수 없고, 블로그·뉴스 사진은 사람·행사 사진이 많아서 뺀다)
export const VERIFY_HOSTS = [
  'store.kakao.com', 'gift.kakao.com', '11st.co.kr', 'gmarket.co.kr', 'auction.co.kr', 'ssg.com', 'lotteon.com',
  'oliveyoung.co.kr', 'musinsa.com', '29cm.co.kr', 'wconcept.co.kr', 'thehyundai.com', 'hmall.com', 'gsshop.com',
  'kurly.com', 'smartstore.naver.com', 'brand.naver.com',
];
const hostOf = (u) => { try { return new URL(String(u)).hostname.toLowerCase(); } catch { return ''; } };
const verifiable = (u) => { const h = hostOf(u); return VERIFY_HOSTS.some((s) => h === s || h.endsWith('.' + s)); };
export const https = (u) => {
  try {
    const x = new URL(String(u));
    if (x.protocol === 'http:') x.protocol = 'https:';
    return x.protocol === 'https:' ? x.href : null;
  } catch { return null; }
};
const BAD = /\.(gif|svg)(\?|$)/i;
// 쇼핑몰 상품 사진은 대개 흰 바탕에 상품만 찍은 정사각형. 길쭉한 사진은 모델·연출·배너가 많다
const SQUARE = [0.8, 1.25];
const LOOSE = [0.6, 1.6];
const within = (r, [a, b]) => r >= a && r <= b;

/** 검사할 수 있는 쇼핑몰의, 큼직하고(긴 변 300px 이상) 정사각형에 가까운 사진들. 정사각형을 앞에 둔다 */
export function photoCandidates(docs) {
  const ok = (docs ?? []).filter((d) => {
    const w = Number(d.width), h = Number(d.height);
    if (!(w >= 300 || h >= 300) || !w || !h) return false;
    if (!within(w / h, LOOSE)) return false;
    return https(d.image_url) && https(d.doc_url) && !BAD.test(String(d.image_url)) && verifiable(d.doc_url);
  });
  const sq = ok.filter((d) => within(Number(d.width) / Number(d.height), SQUARE));
  return [...sq, ...ok.filter((d) => !sq.includes(d))];
}

// 사진 아래 "사진: 사이트 이름". 카카오가 주는 이름(display_sitename)은 톡스토어 상품도 '쇼핑하우'라고 해서, 아는 곳은 주소로 이름을 붙인다
const SITE_NAMES = {
  'store.kakao.com': '카카오 톡스토어', 'gift.kakao.com': '카카오톡 선물하기', '11st.co.kr': '11번가', 'gmarket.co.kr': 'G마켓',
  'auction.co.kr': '옥션', 'ssg.com': 'SSG.COM', 'lotteon.com': '롯데ON', 'oliveyoung.co.kr': '올리브영', 'musinsa.com': '무신사',
  '29cm.co.kr': '29CM', 'wconcept.co.kr': 'W컨셉', 'thehyundai.com': '더현대닷컴', 'hmall.com': '현대Hmall', 'gsshop.com': 'GS SHOP',
  'kurly.com': '컬리', 'smartstore.naver.com': '네이버 스마트스토어', 'brand.naver.com': '네이버 브랜드스토어',
};
const siteName = (u, fallback) => {
  const h = hostOf(u);
  const k = Object.keys(SITE_NAMES).find((s) => h === s || h.endsWith('.' + s));
  return k ? SITE_NAMES[k] : String(fallback ?? '').trim().slice(0, 40) || h;
};

/** 후보 사진 → 화면에 줄 모양 */
export function toPhoto(d, title) {
  return {
    image: https(d.image_url), // 원본(크고 선명). 막히면 화면에서 thumb로 바꿈
    thumb: https(d.thumbnail_url),
    link: https(d.doc_url),
    site: siteName(d.doc_url, d.display_sitename),
    title: String(title ?? '').slice(0, 120), // 검사에 쓴 상품 이름
    width: Number(d.width),
    height: Number(d.height),
  };
}

/** 상품 페이지 앞부분(최대 200KB)만 읽는다 */
export async function fetchPage(fetchImpl, url) {
  const res = await fetchImpl(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; GiftOverlapCheck/1.0)', Accept: 'text/html' },
    redirect: 'follow',
    signal: AbortSignal.timeout(6_000),
  });
  if (!res.ok || !res.body) return '';
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let out = '';
  while (out.length < 200_000) {
    const { done, value } = await reader.read();
    if (done) break;
    out += dec.decode(value, { stream: true });
  }
  reader.cancel().catch(() => {});
  return out;
}
