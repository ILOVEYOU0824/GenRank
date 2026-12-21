// 네이버 쇼핑 검색 API 클라이언트. 서버(Pages Functions)에서만 쓴다.
// - 주소는 하나(/v1/search/shop.json)로 고정, 검색어는 서버가 브랜드 이름으로 만든다 (열린 프록시 아님)
// - 키(Client ID/Secret)는 요청 헤더에만 쓰고 반환값·오류 메시지에 넣지 않는다
// - 사진·가격은 GenRank.com 데이터가 아니므로 화면에서 출처를 따로 적는다
export const NAVER_SHOP_URL = 'https://openapi.naver.com/v1/search/shop.json';
const TIMEOUT_MS = 8_000;

export class NaverError extends Error {
  constructor(code, message, extra = {}) {
    super(message);
    this.code = code;
    Object.assign(this, extra);
  }
}

export function buildShopUrl(query) {
  const q = String(query ?? '').trim();
  if (q.length < 1 || q.length > 100) throw new NaverError('BAD_QUERY', '검색어 길이가 맞지 않아요');
  const url = new URL(NAVER_SHOP_URL);
  url.searchParams.set('query', q);
  url.searchParams.set('display', '10');
  url.searchParams.set('sort', 'sim');
  url.searchParams.set('exclude', 'used:rental:cbshop'); // 중고·렌탈·해외직구 제외
  return url;
}

/** @returns {Promise<object[]>} items */
export async function searchShop({ naver, fetch: fetchImpl = fetch }, query) {
  if (!naver?.id || !naver?.secret) throw new NaverError('NO_KEY', '네이버 키가 설정되지 않았어요');
  const url = buildShopUrl(query);
  let res;
  try {
    res = await fetchImpl(url, {
      headers: { 'X-Naver-Client-Id': naver.id, 'X-Naver-Client-Secret': naver.secret, Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new NaverError('NETWORK', '네이버 쇼핑 응답이 없거나 너무 느려요');
  }
  let body = null;
  try { body = await res.json(); } catch { /* 빈 본문 */ }
  if (res.status === 401 || res.status === 403) throw new NaverError('NAVER_AUTH', '네이버 키를 확인해 주세요', { status: res.status });
  if (res.status === 429) throw new NaverError('NAVER_RATE', '네이버 쇼핑 호출 한도에 걸렸어요', { status: 429 });
  if (!res.ok) throw new NaverError('NAVER_' + res.status, `네이버 쇼핑 오류 ${res.status}`, { status: res.status });
  if (!body || !Array.isArray(body.items)) throw new NaverError('BAD_BODY', '네이버 쇼핑 응답을 읽지 못했어요');
  return body.items;
}

// ── 결과에서 상품 하나 고르기 ──
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", apos: "'" };
export const plain = (s) => String(s ?? '').replace(/<[^>]*>/g, '').replace(/&(amp|lt|gt|quot|#39|apos);/g, (_, k) => ENT[k]).trim();
export const norm = (s) => plain(s).toLowerCase().replace(/[^0-9a-z\u3131-\u318e\uac00-\ud7a3]/g, '');

/** "정관장 (KGC인삼공사 브랜드)" → 검색에 쓸 이름 "정관장", 맞춰 볼 이름 ["정관장", "kgc인삼공사"] */
export function nameParts(name) {
  const raw = plain(name);
  const main = raw.replace(/\s*[([].*?[)\]]\s*/g, ' ').replace(/\s+/g, ' ').trim() || raw;
  const inner = [...raw.matchAll(/[([](.*?)[)\]]/g)].map((m) => m[1].replace(/브랜드|제품|공식/g, '').trim());
  const tokens = [main, ...inner].map(norm).filter((t) => t.length >= 2);
  return { main, tokens: [...new Set(tokens)] };
}

export function shopQuery(name, hint) {
  const { main } = nameParts(name);
  return hint && !norm(main).includes(norm(hint)) ? `${main} ${hint}` : main;
}

export const shoppingSearchUrl = (q) => `https://search.shopping.naver.com/search/all?query=${encodeURIComponent(q)}`;

// 문서 예시처럼 http:// 주소가 올 수 있어 https로 올려 쓴다 (네이버 이미지·링크 서버는 https 지원)
const httpsUrl = (u) => {
  try {
    const x = new URL(String(u));
    if (x.protocol === 'http:') x.protocol = 'https:';
    return x.protocol === 'https:' ? x.href : null;
  } catch { return null; }
};
// productType 1~3: 일반상품, 10~12: 판매예정. 4~9(중고·단종)는 고르지 않는다
const okType = (t) => t == null || t === '' || [1, 2, 3, 10, 11, 12].includes(Number(t));

/**
 * 브랜드 이름이 제목·브랜드·제조사에 들어 있고, 분류 경로가 선물 종류와 맞는 첫 상품.
 * 못 찾으면 null (엉뚱한 상품을 보여 주느니 비워 둔다).
 */
export function pickProduct(items, name, cats = []) {
  const { tokens } = nameParts(name);
  if (!tokens.length) return null;
  const catWords = cats.map(norm).filter(Boolean);
  for (const it of items ?? []) {
    if (!okType(it.productType)) continue;
    const hay = norm(`${it.title} ${it.brand ?? ''} ${it.maker ?? ''}`);
    if (!tokens.some((t) => hay.includes(t))) continue;
    const path = norm([it.category1, it.category2, it.category3, it.category4].filter(Boolean).join(' '));
    if (catWords.length && !catWords.some((w) => path.includes(w))) continue;
    const image = httpsUrl(it.image);
    const link = httpsUrl(it.link);
    const price = Number(it.lprice);
    if (!image || !link) continue;
    return {
      title: plain(it.title).slice(0, 120),
      image,
      link,
      price: Number.isFinite(price) && price > 0 ? price : null,
      mall: plain(it.mallName).slice(0, 40) || null,
    };
  }
  return null;
}
