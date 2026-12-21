// 결과 화면에서 빼는 브랜드 (사진을 구하지 못해 사용자가 빼기로 함, 2026-12-21). 카테고리 key → 브랜드 id
// 순위·점수 계산은 그대로 두고 보여 줄 때만 뺀다. 빠진 칸은 다음 후보로 채우지 않는다
export const HIDDEN_BRANDS = {
  "products-food-wine": new Set([
    "720827e2-523a-4b1b-a62e-490787fcce95", // 음mmm! 까바
  ]),
  "products-beauty-fragrance": new Set([
    "20d416d2-405e-4f6f-be0b-53ae5efcb338", // 이솝 - 테싯
  ]),
  "products-beauty-devices": new Set([
    "f3d57d08-0cba-4d78-b2f7-0ad935c2895f", // 다이슨 에어랩 i.d.
  ]),
  "products-fashion-accessories": new Set([
    "d25d6b47-d01c-403f-bf56-ccb6eb0c53fe", // 칼하트
    "1d39ecec-db8f-46e9-bc77-23cbcca175cb", // 쿠어
  ]),
  "products-electronics-speakers": new Set([
    "300dc980-40cb-46bf-997c-c19af8fe48f9", // 오디오테크니카 AT-LP60X
  ]),
  "products-electronics-ereaders": new Set([
    "c1663ae2-bfda-4741-bb96-1cd93792e99d", // 리디페이퍼5
  ]),
  "products-home-decor": new Set([
    "38f64fe0-82f7-44c9-b50c-577814b2cb1b", // 헤이
  ]),
  "products-home-lighting": new Set([
    "38f64fe0-82f7-44c9-b50c-577814b2cb1b", // 헤이
  ]),
  "products-sports-camping": new Set([
    "e3bfa276-6b68-4580-96cd-8a632ee4587e", // Campline
    "2e78f5b6-a50b-4df1-9d29-e18a82e43855", // 토요토미 옴니230
  ]),
  "products-office-pens": new Set([
    "131741bc-f70e-4e29-8f3d-a6eb75ed384e", // 라미 사파리
  ]),
  "products-baby-dolls": new Set([
    "d9631a27-9e47-46e9-8dea-51cc24f561c1", // 젤리캣
  ]),
  "products-baby-toys": new Set([
    "406e1d7a-f9fd-4f26-8fe2-7f08475ec9e3", // 그림스 빅레인보우
  ]),
  "products-pets-toys": new Set([
    "34426c1d-6bc6-4fc8-98da-ac21eb124769", // 앱코 오엘라 스마트 롤링볼 비마이펫 라이프+2
  ]),
};
