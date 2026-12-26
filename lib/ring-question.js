// 반지 호수를 어떻게 말하는지 볼 GenRank.com 질문 (주얼리 카테고리)
export const RING_QUESTION = 'jewelry-pieces-make-gifts-ko';
export const JEWELRY = 'products-fashion-jewelry';
// 반지 이름을 직접 말하는 질문 (까르띠에 러브·트리니티를 함께 권하는지 센다)
export const PAIR_QUESTIONS = [
  { slug: 'fashion-jewelry-best-couple-ring', text: '커플링 인기 있는 브랜드 추천해 줘' },
  { slug: 'fashion-jewelry-best-couple-ring-2', text: '웨딩 밴드 유명한 브랜드 추천해 줘' },
];
/** 답을 하나씩 볼 수 있는 질문 (주소 /q/{slug}) */
export const QUESTIONS = { [RING_QUESTION]: '선물하기 좋은 주얼리는?', ...Object.fromEntries(PAIR_QUESTIONS.map((q) => [q.slug, q.text])) };
