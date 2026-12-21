// 카드의 "네이버 쇼핑에서 가격 보기" 링크. 네이버 API는 부르지 않고 검색 결과 페이지로 보내기만 한다.
// (네이버 검색 API는 새로 신청할 수 없어 상품 사진·가격을 직접 받지 않음)
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", apos: "'" };
export const plain = (s) => String(s ?? '').replace(/<[^>]*>/g, '').replace(/&(amp|lt|gt|quot|#39|apos);/g, (_, k) => ENT[k]).trim();
const norm = (s) => plain(s).toLowerCase().replace(/[^0-9a-z\u3131-\u318e\uac00-\ud7a3]/g, '');

/** "정관장 (KGC인삼공사 브랜드)" → "정관장" */
export const mainName = (name) => {
  const raw = plain(name);
  return raw.replace(/\s*[([].*?[)\]]\s*/g, ' ').replace(/\s+/g, ' ').trim() || raw;
};

/** 브랜드 이름 + 선물 종류 (이름에 이미 들어 있거나, "WH-1000XM6"처럼 숫자가 든 모델 이름이면 붙이지 않음) */
export function shopQuery(name, hint) {
  const main = mainName(name);
  if (!hint || /\d/.test(main) || norm(main).includes(norm(hint))) return main;
  return `${main} ${hint}`;
}

export const shoppingSearchUrl = (name, hint) =>
  `https://search.shopping.naver.com/search/all?query=${encodeURIComponent(shopQuery(name, hint))}`;
