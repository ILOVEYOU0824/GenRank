// 카드 사진 검사: 사진이 실린 쇼핑몰 상품 페이지의 "상품 이름"에
//   1) 브랜드 이름(또는 GenRank.com에 등록된 다른 이름)이 들어 있고
//   2) 그 선물 종류를 가리키는 낱말이 들어 있고
//   3) 케이스·중고처럼 다른 물건이라는 낱말이 없을 때만 통과시킨다.
// 이미지 검색 결과에는 상품 이름이 없어서, 이 검사를 통과한 사진만 화면에 쓴다.
import { plain, mainName } from './naver.js';

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", '#039': "'", '#045': '-' };
export const decode = (s) => String(s ?? '').replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, k) => {
  if (ENT[k.toLowerCase()] != null) return ENT[k.toLowerCase()];
  if (k[0] === '#') {
    const n = k[1] === 'x' || k[1] === 'X' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
    return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ' ';
  }
  return ' ';
});
export const norm = (s) => decode(s).toLowerCase().replace(/[^0-9a-z\u3131-\u318e\uac00-\ud7a3]/g, '');

/** 상품 페이지 HTML에서 상품 이름 (og:title → title) */
export function titleOf(html) {
  const h = String(html ?? '');
  const og = h.match(/<meta[^>]+property=["']og:title["'][^>]*>/i)?.[0]?.match(/content=(["'])(.*?)\1/is)?.[2]; // 여는 따옴표와 같은 것까지 (Levi's처럼 이름 속 따옴표에서 끊지 않게)
  const t = og || h.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] || '';
  return plain(decode(t)).replace(/\s+/g, ' ').trim().slice(0, 200);
}

// 어느 종류든 다른 물건·상태를 뜻하는 낱말
const NEG = ['중고', '렌탈', '대여', '리퍼', '호환', '교체용', '부품', '보호필름', '강화유리', '스티커', '거치대', '공병', '샘플', '견본'];
// 전자기기는 본품 대신 액세서리가 잡히기 쉬움
export const NEG_TECH = ['케이스', '커버', '파우치', '필름', '스트랩', '충전독', '이어팁', '릴리즈', '리모컨', '타이머', '충전기', '어댑터', '케이블', '삼각대', '렌즈캡', '배터리그립', '거치'];
// 종류마다 본품 대신 잡히기 쉬운 부속품
export const NEG_KIND = {
  golf: ['샤프트', '슬리브', '어댑터', '헤드커버', '그립교체'],
  cameras: ['배터리', '충전', '렌즈후드', '셔터'],
  smartwatch: ['밴드교체', '줄', '스트랩'],
  pens: ['리필', '리필심'],
  figures: ['휴지통', '연필', '보호캡', '필통', '머그'],
};

/** 브랜드 이름 목록 → 비교용 조각 (정규화, 2글자 이상). 숫자가 든 모델 토큰(예: wf1000xm5)도 따로 */
export function brandKeys(names) {
  const keys = new Set();
  const models = new Set();
  // 첫 낱말(브랜드 부분). "파나소닉 Lumix TZ99" → 파나소닉. 위치를 볼 때만 쓴다.
  // 카드에 나온 이름에서만 뽑는다: 다른 이름 "제브라 블렌"의 '제브라'는 제조사라 다른 제브라 펜까지 통과시킨다
  const heads = new Set();
  for (const [i, raw] of (names ?? []).entries()) {
    const n = norm(mainName(raw));
    if (n.length >= 2) keys.add(n);
    const h = norm(mainName(raw).trim().split(/\s+/)[0]);
    if (i === 0 && h.length >= 2 && h !== n) heads.add(h);
    for (const tok of decode(mainName(raw)).toLowerCase().split(/[\s/]+/)) {
      const t = tok.replace(/[^0-9a-z]/g, '');
      if (t.length >= 4 && /\d/.test(t) && /[a-z]/.test(t)) models.add(t);
    }
  }
  return { keys: [...keys], models: [...models], heads: [...heads] };
}

const GENERIC = new Set(['젠가', 'jenga']);
// 짧은 이름은 다른 낱말 속에 섞여 있기 쉬워서(COS → cosrx, 헤이 → 헤이홈) 앞뒤가 끊겨 있을 때만 인정
const LATIN_SHORT = (k) => /^[a-z0-9]+$/.test(k) && k.length <= 5;
const HANGUL_SHORT = (k) => /^[\uac00-\ud7a3]+$/.test(k) && k.length <= 2;
const esc = (k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function hasKey(title, key) {
  const t = decode(title).toLowerCase();
  if (LATIN_SHORT(key)) return new RegExp(`(^|[^a-z0-9])${esc(key)}([^a-z0-9]|$)`).test(t);
  if (HANGUL_SHORT(key)) return new RegExp(`(^|[^\uac00-\ud7a3])${esc(key)}([^\uac00-\ud7a3]|$)`).test(t);
  return norm(title).includes(key);
}
// 종류 낱말은 브랜드 이름을 뺀 나머지에서 찾는다 (수면공감 → '수면'이 브랜드 이름 속에 있어 발매트가 통과하던 일)
function withoutBrand(title, keys) {
  let t = norm(title);
  for (const k of [...keys].sort((a, b) => b.length - a.length)) t = t.split(k).join(' ');
  return t;
}

/**
 * @param {string} title 상품 이름
 * @param {{keys:string[], models:string[]}} brand brandKeys() 결과
 * @param {{words?:string[], neg?:string[], needWord?:boolean}} kind 선물 종류 낱말
 */
export function titleMatches(title, brand, kind = {}) {
  const t = String(title ?? '');
  if (!t) return false;
  const nt = norm(t);
  if ([...NEG, ...(kind.neg ?? [])].some((w) => nt.includes(norm(w)))) return false;
  const hits = [...brand.keys.filter((k) => hasKey(t, k)), ...brand.models.filter((m) => nt.includes(m))];
  if (!hits.length) return false;
  // 브랜드 이름은 상품 이름 앞쪽(첫 세 낱말 안)에서 시작해야 한다. 뒤쪽에 검색용으로 붙여 둔 다른 브랜드 이름
  // ("HSP 구름 … 호텔 베개 가누다 …", "… 제브라 짐노크 볼펜 … 블렌")이면 그 브랜드 상품이 아니다
  // 브랜드 이름이 흔한 낱말로도 쓰이면(젠가 = 블록 쌓기 놀이) 맨 앞에 올 때만 그 브랜드로 본다
  const words = hits.some((k) => GENERIC.has(k)) ? 1 : 3;
  const head = norm(decode(t).trim().split(/\s+/).slice(0, words).join(' ')).length;
  const anchors = [...hits, ...(brand.heads ?? []).filter((h) => hasKey(t, h))];
  const first = Math.min(...anchors.map((k) => nt.indexOf(k)).filter((i) => i >= 0));
  if (!(first < head)) return false;
  if (kind.needWord === false || !kind.words?.length) return true;
  const rest = withoutBrand(t, brand.keys);
  return kind.words.some((w) => rest.includes(norm(w)));
}
