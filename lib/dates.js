// 다가오는 선물 날. 날짜 계산만 하고 GenRank.com 데이터는 쓰지 않는다. slugs = 그날 어울리는 선물 종류(만든 사람이 고름)
const DAY = 86_400_000, KST = 9 * 3_600_000;
const FIXED = [
  ['newyear', '새해', 1, 1, ['diary', 'tea', 'vitamins']],
  ['valentine', '밸런타인데이', 2, 14, ['chocolate', 'jewelry', 'perfume']],
  ['white', '화이트데이', 3, 14, ['jewelry', 'perfume', 'bodycare']],
  ['children', '어린이날', 5, 5, ['toys', 'boardgames', 'figures']],
  ['parents', '어버이날', 5, 8, ['vitamins', 'massage', 'health-monitor']],
  ['teachers', '스승의날', 5, 15, ['tea', 'coffee', 'pens']],
  ['pepero', '빼빼로데이', 11, 11, ['chocolate', 'coffee', 'lip']],
  ['christmas', '크리스마스', 12, 25, ['perfume', 'wine', 'audio']],
];
// 음력 명절 (한국 기준). 표가 끝나면 그 명절만 안 보인다. test/home.test.js가 달력과 맞는지 확인한다
export const LUNAR = {
  seollal: ['2027-02-07', '2028-01-27', '2029-02-13'],
  chuseok: ['2027-09-15', '2028-10-03', '2029-09-22'],
};
const LUNAR_INFO = [
  ['seollal', '설날', ['makgeolli', 'vitamins', 'tea']],
  ['chuseok', '추석', ['makgeolli', 'vitamins', 'whisky']],
];
const pad = (n) => String(n).padStart(2, '0');

export function upcoming(now, count = 3) {
  const t = new Date(now + KST);
  const today = Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate());
  const y = t.getUTCFullYear();
  const all = [
    ...FIXED.flatMap(([id, name, m, d, slugs]) => [y, y + 1].map((yy) => ({ id, name, date: `${yy}-${pad(m)}-${pad(d)}`, slugs }))),
    ...LUNAR_INFO.flatMap(([id, name, slugs]) => LUNAR[id].map((date) => ({ id, name, date, slugs }))),
  ];
  return all
    .map((o) => {
      const at = Date.parse(`${o.date}T00:00:00Z`);
      const x = new Date(at);
      return { ...o, left: Math.round((at - today) / DAY), when: `${x.getUTCMonth() + 1}월 ${x.getUTCDate()}일 ${'일월화수목금토'[x.getUTCDay()]}요일` };
    })
    .filter((o) => o.left >= 0)
    .sort((a, b) => a.left - b.left)
    .slice(0, count);
}

/** 반지 화면에 보여 줄 다음 두 날 */
export const ringDays = (now) => upcoming(now, 40).filter((d) => ['valentine', 'white', 'christmas'].includes(d.id)).slice(0, 2);
