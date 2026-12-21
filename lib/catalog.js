// 서비스가 다루는 선물 카테고리 (화이트리스트). 여기 없는 key는 서버가 GenRank.com에 요청하지 않는다.
// group: 첫 화면 분야, shop: "네이버 쇼핑에서 가격 보기"·사진 검색어에서 브랜드 이름 뒤에 붙일 말
// 처음 8개는 1단계 탐색에서, 나머지는 실제 응답으로 세 묶음이 채워지는 것을 확인한 카테고리만 넣는다.
export const GROUPS = [
  { id: 'food', label: '먹거리' },
  { id: 'beauty', label: '뷰티' },
  { id: 'fashion', label: '패션' },
  { id: 'tech', label: '전자기기' },
  { id: 'health', label: '건강' },
  { id: 'living', label: '리빙' },
  { id: 'hobby', label: '취미·아이' },
];
const P = 'products-';
const e = (group, key, slug, label, hint, shop = '') => ({ key: P + key, slug, label, hint, shop, group });
export const CATALOG = [
  e('food', 'food-chocolate', 'chocolate', '초콜릿', '발렌타인·답례', '초콜릿'),
  e('food', 'food-coffee', 'coffee', '커피', '원두·드립백', '원두'),
  e('food', 'food-tea', 'tea', '차', '티 세트', '차'),
  e('food', 'food-wine', 'wine', '와인', '집들이·연말', '와인'),
  e('food', 'food-spirits', 'whisky', '위스키', '부모님·상사', '위스키'),
  e('food', 'food-makgeolli', 'makgeolli', '전통주', '명절·어른', '전통주'),

  e('beauty', 'beauty-fragrance', 'perfume', '향수', '연인·친구', '향수'),
  e('beauty', 'beauty-bath', 'bodycare', '바디·핸드케어', '부담 없는 선물'),
  e('beauty', 'beauty-skincare', 'skincare', '스킨케어', '기초 세트', '스킨케어'),
  e('beauty', 'beauty-lip', 'lip', '립 메이크업', '립스틱·틴트', '립'),
  e('beauty', 'beauty-devices', 'beauty-device', '뷰티 디바이스', '드라이어·고데기', '드라이어'),
  e('beauty', 'beauty-mens', 'mens', '남성 화장품', '남자친구·아빠', '남성 화장품'),

  e('fashion', 'fashion-jewelry', 'jewelry', '주얼리', '기념일', '주얼리'),
  e('fashion', 'fashion-accessories', 'accessories', '패션잡화', '벨트·모자·스카프'),
  e('fashion', 'fashion-bags', 'bags', '가방·지갑', '데일리·출근', '가방'),
  e('fashion', 'fashion-watches', 'watches', '시계', '입학·취업', '시계'),
  e('fashion', 'fashion-shoes', 'shoes', '신발', '스니커즈', '신발'),
  e('fashion', 'fashion-eyewear', 'eyewear', '선글라스·안경', '여름·여행', '선글라스'),

  e('tech', 'electronics-audio', 'audio', '이어폰·헤드폰', '출퇴근길', '이어폰'),
  e('tech', 'electronics-wearables', 'smartwatch', '스마트워치', '운동하는 사람', '스마트워치'),
  e('tech', 'electronics-speakers', 'speakers', '스피커', '집들이', '스피커'),
  e('tech', 'electronics-gaming', 'gaming', '게임기', '게이머 친구', '게임기'),
  e('tech', 'electronics-cameras', 'cameras', '카메라', '여행 좋아하는 사람', '카메라'),
  e('tech', 'electronics-ereaders', 'ereader', '전자책 리더기', '책 좋아하는 사람', '전자책'),

  e('health', 'health-vitamins', 'vitamins', '영양제', '부모님·명절', '영양제'),
  e('health', 'health-massage', 'massage', '마사지기', '부모님·효도', '마사지기'),
  e('health', 'health-sleep', 'sleep', '수면 용품', '꿀잠 선물', '수면'),
  e('health', 'health-monitors', 'health-monitor', '건강 측정기기', '혈압계·체중계', '측정기'),
  e('health', 'sports-fitness', 'fitness', '홈트 기구', '운동 시작', '운동기구'),

  e('living', 'home-coffee-machines', 'coffee-machine', '커피머신', '집들이·신혼', '커피머신'),
  e('living', 'home-appliances-small', 'kitchen', '주방가전', '자취·신혼', '주방가전'),
  e('living', 'home-tableware', 'tableware', '식기·텀블러', '집들이', '식기'),
  e('living', 'home-bedding', 'bedding', '침구·타월', '신혼·이사', '침구'),
  e('living', 'home-decor', 'decor', '홈 데코', '인테리어 소품', '인테리어'),
  e('living', 'home-lighting', 'lighting', '조명', '무드등', '조명'),

  e('hobby', 'sports-camping', 'camping', '캠핑 용품', '캠핑 좋아하는 사람', '캠핑'),
  e('hobby', 'sports-golf', 'golf', '골프 용품', '골프 입문', '골프'),
  e('hobby', 'office-notebooks', 'diary', '다이어리', '새해', '다이어리'),
  e('hobby', 'office-pens', 'pens', '필기구', '입학·취업', '만년필'),
  e('hobby', 'baby-dolls', 'figures', '인형·피규어', '덕질 친구', '피규어'),
  e('hobby', 'baby-boardgames', 'boardgames', '보드게임', '모임·가족', '보드게임'),
  e('hobby', 'baby-toys', 'toys', '장난감', '아이 선물', '장난감'),
  e('hobby', 'pets-toys', 'pet-toys', '반려동물 장난감', '반려인 친구', '반려동물 장난감'),
];

const KEYS = new Set(CATALOG.map((c) => c.key));
export const isCatalogKey = (key) => typeof key === 'string' && KEYS.has(key);
export const catalogEntry = (key) => CATALOG.find((c) => c.key === key) ?? null;
export const catalogBySlug = (slug) => CATALOG.find((c) => c.slug === slug) ?? null;

// GenRank.com 페이지 주소 (출처 링크)
export const GENRANK_SITE = 'https://www.genrank.com';
export const genrankCategoryUrl = (key) => `${GENRANK_SITE}/ko-kr/c/${encodeURIComponent(key)}`;
export const genrankBrandUrl = (slug) => `${GENRANK_SITE}/ko-kr/e/${encodeURIComponent(slug)}`;
