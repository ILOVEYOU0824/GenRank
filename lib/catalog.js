// 서비스가 다루는 선물 카테고리 (화이트리스트). 여기 없는 key는 서버가 GenRank.com에 요청하지 않는다.
// shop: 네이버 쇼핑 검색어 뒤에 붙일 말(q)과, 결과 상품의 분류 경로에 들어 있어야 하는 말(cats)
// 1단계 탐색에서 history 10주, AI 서비스 6/6, 세 묶음이 모두 채워지는 것을 확인한 카테고리만 넣는다.
export const CATALOG = [
  { key: 'products-food-chocolate', slug: 'chocolate', label: '초콜릿', hint: '발렌타인·답례', shop: { q: '초콜릿', cats: ['초콜릿', '초콜렛', '과자', '캔디'] } },
  { key: 'products-beauty-fragrance', slug: 'perfume', label: '향수', hint: '연인·친구', shop: { q: '향수', cats: ['향수', '퍼퓸', '프래그런스'] } },
  { key: 'products-fashion-jewelry', slug: 'jewelry', label: '주얼리', hint: '기념일', shop: { q: '주얼리', cats: ['주얼리', '쥬얼리', '귀금속', '반지', '목걸이', '귀걸이', '팔찌'] } },
  { key: 'products-fashion-accessories', slug: 'accessories', label: '패션잡화', hint: '지갑·벨트·모자', shop: { q: '', cats: ['패션잡화', '잡화', '지갑', '벨트', '모자', '가방'] } },
  { key: 'products-beauty-bath', slug: 'bodycare', label: '바디·핸드케어', hint: '부담 없는 선물', shop: { q: '바디', cats: ['바디', '핸드', '배스', '입욕', '샤워'] } },
  { key: 'products-food-wine', slug: 'wine', label: '와인', hint: '집들이·연말', shop: { q: '와인', cats: ['와인', '주류'] } },
  { key: 'products-food-spirits', slug: 'whisky', label: '위스키', hint: '부모님·상사', shop: { q: '위스키', cats: ['위스키', '양주', '주류'] } },
  { key: 'products-health-vitamins', slug: 'vitamins', label: '영양제', hint: '부모님·명절', shop: { q: '영양제', cats: ['건강식품', '영양제', '비타민', '홍삼'] } },
];

const KEYS = new Set(CATALOG.map((c) => c.key));
export const isCatalogKey = (key) => typeof key === 'string' && KEYS.has(key);
export const catalogEntry = (key) => CATALOG.find((c) => c.key === key) ?? null;
export const catalogBySlug = (slug) => CATALOG.find((c) => c.slug === slug) ?? null;

// GenRank.com 페이지 주소 (출처 링크)
export const GENRANK_SITE = 'https://www.genrank.com';
export const genrankCategoryUrl = (key) => `${GENRANK_SITE}/ko-kr/c/${encodeURIComponent(key)}`;
export const genrankBrandUrl = (slug) => `${GENRANK_SITE}/ko-kr/e/${encodeURIComponent(slug)}`;
