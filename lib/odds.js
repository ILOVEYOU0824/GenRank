// "N명이 각자 AI에게 물으면 둘 이상이 같은 브랜드를 추천받을 가능성"
// 근거는 GenRank.com matrix의 실제 개수뿐이다: 최근 4주 AI 답 trials번 중 그 브랜드가 나온 답 mentions번.
// 한 사람이 받는 답을 그 답들 가운데 하나를 고르게 뽑는 것으로 보고(p = mentions / trials), 서로 따로 묻는다고 본다.
// 가능성 = 1 − (아무도 못 들음) − (한 명만 들음) = 1 − (1−p)^n − n·p·(1−p)^(n−1)
export const PEOPLE = { min: 2, max: 10, base: 4 };

export function sameBrandChance(mentions, trials, n) {
  if (!(trials > 0) || !(mentions > 0) || n < 2) return 0;
  const p = Math.min(1, mentions / trials);
  const q = 1 - p;
  return 1 - q ** n - n * p * q ** (n - 1);
}

/** 화면 글자. 0%·100%처럼 단정하지 않는다 */
export function chanceText(x) {
  const v = Math.round(x * 100);
  if (x < 0.01) return '1% 미만';
  if (x > 0.99) return '99% 이상';
  return `${v}%`;
}
