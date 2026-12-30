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
// 카드 사진 검사에 쓰는 선물 종류 낱말: 상품 이름에 이 가운데 하나가 있어야 그 종류의 상품으로 본다 (lib/verify.js)
const WORDS = {
  chocolate: ['초콜릿', '초코', '프랄린', '트러플', '캔디', '사탕', '젤리', '구미', '봉봉'],
  coffee: ['원두', '커피', '드립백', '홀빈', '분쇄', '캡슐', '콜드브루'],
  tea: ['티백', '홍차', '녹차', '허브티', '블렌딩티', '잎차', '보이차', '우롱', '루이보스', '말차', 'tea', '티세트', '차세트', '밀크티', '얼그레이'],
  wine: ['와인', 'wine', '레드', '화이트', '샴페인', '스파클링', '로제'],
  whisky: ['위스키', 'whisky', 'whiskey', '버번', '스카치', '싱글몰트', '보드카', '코냑', '브랜디', '리큐르', '데킬라'],
  makgeolli: ['막걸리', '전통주', '약주', '청주', '소주', '증류주', '탁주', '과실주'],
  perfume: ['향수', '퍼퓸', '오드퍼퓸', '오드뚜왈렛', '코롱', 'edp', 'edt', 'perfume', '프래그런스'],
  bodycare: ['바디', '핸드', '로션', '워시', '샤워', '입욕', '배스', '스크럽', '오일', '미스트', '크림', '버터'],
  skincare: ['스킨', '토너', '세럼', '앰플', '에센스', '크림', '로션', '클렌', '선크림', '마스크', '패드', '스킨케어', '수분'],
  lip: ['립', '틴트', '립스틱', '글로스', '립밤'],
  'beauty-device': ['드라이어', '드라이기', '고데기', '스타일러', '에어랩', '매직기', '디바이스', '미용기기', '피부관리기', '고주파', '헤어'],
  mens: ['남성', '맨즈', '옴므', 'homme', '올인원', '쉐이빙', '애프터'],
  jewelry: ['목걸이', '반지', '귀걸이', '팔찌', '주얼리', '쥬얼리', '펜던트', '이어링', '네크리스', '발찌'],
  accessories: ['벨트', '모자', '볼캡', '비니', '스카프', '머플러', '장갑', '넥타이', '지갑', '키링', '양말', '헤어', '선글라스', '손수건'],
  bags: ['가방', '토트', '숄더', '크로스백', '클러치', '백팩', '지갑', 'bag', '미니백', '호보', '버킷백', '핸드백'],
  watches: ['시계', '워치', 'watch', '손목시계', '크로노'],
  shoes: ['신발', '운동화', '스니커즈', '슈즈', '로퍼', '구두', '부츠', '샌들', '러닝화', '뮬'],
  eyewear: ['선글라스', '안경', '안경테', '아이웨어', '고글'],
  audio: ['이어폰', '헤드폰', '헤드셋', '버즈', '에어팟', '이어버드', '블루투스'],
  smartwatch: ['스마트링', '갤럭시링', '밴드', '스마트워치', '워치', '스마트밴드', '갤럭시워치', '애플워치', '핏빗'],
  speakers: ['스피커', '사운드바', '오디오'],
  gaming: ['게이밍', '그래픽카드', '그래픽', '지포스', 'rtx', '라데온', '라이젠', 'cpu', '프로세서', '게이밍마우스', '키보드', '모니터', '게임기', '콘솔', '닌텐도', '스위치', '플레이스테이션', 'ps5', 'xbox', '엑스박스', '컨트롤러', '게임패드', '휴대용게임'],
  cameras: ['카메라', '미러리스', 'dslr', '액션캠', '즉석', '디카', '캠코더'],
  ereader: ['전자책', '이북', '리더기', '킨들', '크레마', '오닉스', '리디페이퍼'],
  vitamins: ['영양제', '비타민', '오메가', '유산균', '프로바이오틱스', '홍삼', '루테인', '마그네슘', '밀크씨슬', '콜라겐', '아연', '철분', '멀티'],
  massage: ['마사지', '안마'],
  sleep: ['베개', '수면', '안대', '매트리스', '토퍼', '이불', '침구', '귀마개', '슬립', '수면등'],
  'health-monitor': ['혈압계', '체중계', '체지방', '체온계', '혈당', '측정기', '인바디', '산소포화도', '스마트링'],
  fitness: ['운동', '덤벨', '아령', '케틀벨', '요가', '매트', '실내자전거', '러닝머신', '트레드밀', '폼롤러', '홈트', '스텝퍼', '로잉'],
  'coffee-machine': ['커피머신', '커피메이커', '머신', '에스프레소', '캡슐', '그라인더'],
  kitchen: ['에어프라이어', '밥솥', '토스터', '블렌더', '믹서기', '전기포트', '커피포트', '오븐', '전자레인지', '와플', '착즙기', '주서기', '쿠커', '반죽기', '전기그릴', '식기세척기'],
  tableware: ['그릇', '접시', '식기', '머그', '텀블러', '보틀', '커트러리', '수저', '글라스', '와인잔', '찻잔', '컵', '볼'],
  bedding: ['이불', '침구', '베개', '차렵', '토퍼', '타월', '수건', '담요', '블랭킷', '시트', '패드'],
  decor: ['디퓨저', '캔들', '액자', '화병', '꽃병', '쿠션', '러그', '오브제', '인테리어', '포스터', '향초', '소품', '거울'],
  lighting: ['조명', '램프', '스탠드', '무드등', '전구', '조명등', '펜던트', 'led', '라이트'],
  camping: ['캠핑', '텐트', '타프', '체어', '테이블', '랜턴', '침낭', '버너', '코펠', '쿨러', '등산', '배낭'],
  golf: ['골프', '드라이버', '아이언', '퍼터', '웨지', '골프공', '캐디백', '우드', '볼마커'],
  diary: ['다이어리', '노트', '플래너', '수첩', '스케줄러', '메모'],
  pens: ['펜', '만년필', '볼펜', '샤프', '필기구', '잉크', '연필', '마커'],
  figures: ['피규어', '인형', '봉제', '굿즈', '키링', '토이', '아트토이', '플러시'],
  boardgames: ['보드게임', '퍼즐', '카드게임', '게임'],
  toys: ['장난감', '완구', '블록', '레고', '토이', '놀이'],
  'pet-toys': ['장난감', '노즈워크', '터그', '낚싯대', '스크래쳐', '캣닢', '강아지', '고양이', '반려', '펫'],
};
// 본품 대신 케이스·커버 같은 액세서리가 잡히기 쉬운 종류
const TECH = new Set(['audio', 'smartwatch', 'speakers', 'gaming', 'cameras', 'ereader', 'health-monitor', 'beauty-device', 'coffee-machine', 'kitchen']);
const P = 'products-';
const e = (group, key, slug, label, hint, shop = '') => ({ key: P + key, slug, label, hint, shop, group, words: WORDS[slug] ?? [], tech: TECH.has(slug) });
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
  e('tech', 'electronics-gaming', 'gaming', '게이밍 기기', '게이머 친구', '게이밍'),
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
export const genrankQuestionUrl = (slug) => `${GENRANK_SITE}/ko-kr/q/${encodeURIComponent(slug)}`;
export const genrankBrandUrl = (slug) => `${GENRANK_SITE}/ko-kr/e/${encodeURIComponent(slug)}`;

/** 설 특집에서 가장 몰리는 종류의 이름. 같은 수면 함께 부른다 */
export const topLabels = (kinds) => kinds.filter((k) => k.all_on === kinds[0].all_on).map((k) => k.label).join(', ');
