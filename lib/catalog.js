// 서비스가 다루는 선물 카테고리 (화이트리스트). 여기 없는 key는 서버가 GenRank.com에 요청하지 않는다.
// shop: "네이버 쇼핑에서 가격 보기" 검색어에서 브랜드 이름 뒤에 붙일 말
// 1단계 탐색에서 history 10주, AI 서비스 6/6, 세 묶음이 모두 채워지는 것을 확인한 카테고리만 넣는다.
export const CATALOG = [
  { key: 'products-food-chocolate', slug: 'chocolate', label: '초콜릿', hint: '발렌타인·답례', shop: '초콜릿' },
  { key: 'products-beauty-fragrance', slug: 'perfume', label: '향수', hint: '연인·친구', shop: '향수' },
  { key: 'products-fashion-jewelry', slug: 'jewelry', label: '주얼리', hint: '기념일', shop: '주얼리' },
  { key: 'products-fashion-accessories', slug: 'accessories', label: '패션잡화', hint: '지갑·벨트·모자', shop: '' },
  { key: 'products-beauty-bath', slug: 'bodycare', label: '바디·핸드케어', hint: '부담 없는 선물', shop: '' },
  { key: 'products-food-wine', slug: 'wine', label: '와인', hint: '집들이·연말', shop: '와인' },
  { key: 'products-food-spirits', slug: 'whisky', label: '위스키', hint: '부모님·상사', shop: '위스키' },
  { key: 'products-health-vitamins', slug: 'vitamins', label: '영양제', hint: '부모님·명절', shop: '영양제' },
];

const KEYS = new Set(CATALOG.map((c) => c.key));
// 직접 검색으로 여는 카테고리 key 모양 (예: products-electronics-smartphones)
// 상품뿐 아니라 배달·외식·숙박·구독·콘텐츠처럼 선물이 될 수 있는 분류까지 (인물·조직·개념 등은 제외)
export const GIFT_ROOTS = ['products', 'services', 'places', 'software', 'content', 'events'];
const KEY_RE = new RegExp('^(?:' + GIFT_ROOTS.join('|') + ')-[a-z0-9]+(?:-[a-z0-9]+)*$');
export const isKeyFormat = (key) => typeof key === 'string' && key.length <= 100 && KEY_RE.test(key);
/** "스마트폰 및 태블릿" → 쇼핑 검색에 붙일 말 "스마트폰", "차(티)" → "차" */
export const shopHintFrom = (nameKo) => String(nameKo ?? '').split(/\s*(?:및|,|·|\/)\s*/)[0].replace(/\s*[([].*?[)\]]/g, '').trim();
export const isCatalogKey = (key) => typeof key === 'string' && KEYS.has(key);
export const catalogEntry = (key) => CATALOG.find((c) => c.key === key) ?? null;
export const catalogBySlug = (slug) => CATALOG.find((c) => c.slug === slug) ?? null;

// GenRank.com 페이지 주소 (출처 링크)
export const GENRANK_SITE = 'https://www.genrank.com';
export const genrankCategoryUrl = (key) => `${GENRANK_SITE}/ko-kr/c/${encodeURIComponent(key)}`;
export const genrankBrandUrl = (slug) => `${GENRANK_SITE}/ko-kr/e/${encodeURIComponent(slug)}`;
