// 빼 둔 반지의 안지름(mm)을 브랜드마다 쓰는 사이즈로 바꾼다. 화면·서버·테스트가 같이 쓴다.
// 표는 네 브랜드의 한국 공식 사이즈 안내를 열어 옮긴 것이고(부쉐론은 2026-12-28, 나머지는 26일), 식으로 지어낸 값은 없다. 콰트로만 표의 값에 1을 더한다(부쉐론 미국 안내).
export const CHECKED = '2026-12-26';
export const checkedOn = (table) => ({ boucheron: '2026-12-28', cartier: '2026-12-30' })[table] ?? CHECKED;
export const SOURCES = {
  bulgari: 'https://www.bulgari.com/ko-kr/others/ring',
  tiffany: 'https://www.tiffany.kr/client-services/size-guide.html',
  cartier: 'https://www.cartier.com/ko-kr/%EC%84%9C%EB%B9%84%EC%8A%A4/%EC%A3%BC%EC%96%BC%EB%A6%AC/%EC%82%AC%EC%9D%B4%EC%A6%88-%EA%B0%80%EC%9D%B4%EB%93%9C/%EB%A7%81/',
  boucheron: 'https://www.boucheron.com/ko/size-guide',
  coin: 'https://www.bok.or.kr/portal/main/contents.do?menuNo=200367',
  card: 'https://en.wikipedia.org/wiki/ISO/IEC_7810',
};

// 불가리: 둘레 mm → 유럽 사이즈. 한국/일본 호수는 1호부터 차례대로 (국내 호수의 기준으로 쓴다)
const BULGARI_MM = [41, 42.3, 43.6, 44.2, 45.5, 46.1, 47.4, 48, 49.3, 50.6, 51.2, 52.5, 53.1, 54.4, 55, 56.3, 57.6, 58.2, 59.5, 60.1, 61.4, 62.1, 63.3, 64, 65.2, 66.5, 67.2, 68.4, 69.1, 70.3];
export const BULGARI = BULGARI_MM.map((mm, i) => ({ ho: i + 1, mm, eu: 41 + i }));

// 티파니: [티파니 사이즈, 대한민국 사이즈, 안쪽 직경 mm, 둘레 mm]
export const TIFFANY = [
  [3, 4.5, 14.1, 44.2], [3.5, 5.5, 14.5, 45.5], [4, 7, 14.9, 46.8], [4.5, 8, 15.3, 48], [5, 9.75, 15.7, 49.3], [5.5, 10.75, 16.1, 50.6], [6, 12, 16.5, 51.9],
  [6.5, 14, 16.9, 53.1], [7, 15, 17.3, 54.4], [7.5, 16, 17.7, 55.7], [8, 17.5, 18.1, 57], [8.5, 18.75, 18.5, 58.3], [9, 20, 18.9, 59.5], [9.5, 21, 19.4, 60.8],
  [10, 22.25, 19.8, 62.1], [10.5, 24, 20.2, 63.4], [11, 25.25, 20.6, 64.6], [11.5, 26.25, 21, 65.9], [12, 27.75, 21.4, 67.2], [12.5, 29, 21.8, 68.5], [13, 30.25, 22.2, 69.7],
].map(([size, kr, id, mm]) => ({ size, kr, id, mm }));

// 까르띠에: 맞는 둘레(mm)에 라인마다 권하는 사이즈. 표의 모든 줄이 둘레에서 일정하게 더하거나 뺀 값이라 차이와 범위로 적는다
export const CARTIER = [
  { line: '러브 스몰', add: 1, from: 45, to: 71 },
  { line: '러브 클래식', add: 0, from: 45, to: 71 }, // 표의 러브 줄은 스몰 제품 번호뿐이고, 클래식(B40846)은 '다른 컬렉션 전체 모델' 줄이다 (2026-12-30 확인)
  { line: '저스트 앵 끌루', add: -1, from: 47, to: 71 },
  { line: '트리니티 클래식 스몰', add: -1, from: 45, to: 71 },
  { line: '트리니티 라지', add: -2, from: 46, to: 71 },
  { line: '클래쉬 스몰', add: -2, from: 47, to: 66 },
  { line: '클래쉬 미디엄', add: -1, from: 46, to: 65 },
  { line: '다른 컬렉션', add: 0, from: 45, to: 71 },
];

export const CARD_MM = 53.98; // 신용카드·교통카드 짧은 변 (ISO/IEC 7810 ID-1)
export const CARD_LONG_MM = 85.6; // 긴 변. 맞추는 그림을 세운 카드로 그릴 때만 쓴다
export const COIN_MM = 26.5; // 500원 (한국은행)
export const MIN_MM = 13; // 1호
export const MAX_MM = 22.4; // 30호
export const START_MM = 16.3; // 11호
// 카드로 맞추기 전의 어림값(CSS 1mm의 픽셀). 맞추기 전이라고 화면에 적는다. 아이폰은 6.03~6.06이다.
// 안드로이드는 갤럭시 S23~S24 울트라가 5.31~5.69라 5.5로 둔다(화면 대각선·해상도·CSS 폭으로 계산). 6.04로 두면 갤럭시에서 11호가 5~8호로 나온다.
// shortcut: 기종을 가리지 않아 픽셀(6.38) 같은 폰은 크게 나온다. 카드로 맞추면 바로잡힌다
export const guessPxPerMm = (ua = globalThis.navigator?.userAgent ?? '') => (/Android/.test(ua) ? 5.5 : 6.04);
export const okPxPerMm = (v) => Number.isFinite(v) && v >= 2 && v <= 9; // 브라우저를 200%로 확대하면 약 3
/** 브라우저 확대나 폰의 '화면 크기' 설정을 바꾸면 CSS 1px의 실제 크기가 달라진다. 맞춘 때(was)와 지금(now)의 devicePixelRatio로 바로잡는다 */
export const scaleAt = (v, was, now) => (was > 0 && now > 0 ? (v * was) / now : v);

export const clampMm = (mm) => Math.min(MAX_MM, Math.max(MIN_MM, Math.round(mm * 100) / 100));
const near = (rows, mm) => rows.reduce((a, b) => (Math.abs(b.mm - mm) < Math.abs(a.mm - mm) ? b : a));

// 부쉐론: 손가락 둘레 mm가 그대로 사이즈(44~71). 콰트로는 평소보다 크게 고르라고 안내한다(한국 공식 '크게', 미국 공식 'one size larger')
const BOUCHERON = { from: 44, to: 71 };
// 누르고 있는 동안: 가장 작은 반지(약 3호)까지는 빨리, 그다음은 천천히. 손을 떼는 데 0.2초쯤 걸려도 0.1mm(3분의 1호)만 넘친다
export const FAST_MM = 13.9, FAST = 3, SLOW = 0.5; // mm, mm/초
export const growBy = (mm, sec) => { const quick = Math.max(0, Math.min(sec, (FAST_MM - mm) / FAST)); return Math.min(MAX_MM, mm + quick * FAST + (sec - quick) * SLOW); };

/** 산 뒤에 사이즈를 고칠 수 있나. 2026-12-28에 브랜드 공식 안내에서 확인한 것만(까르띠에는 12-30에 다시 봤다: '기술적으로 가능한 범위에서', 파베 세팅은 안 됨) (반지 이름이 먼저, 없으면 브랜드) */
export const RESIZE = {
  quatre: { never: true, text: '콰트로는 구매 후 사이즈를 조절할 수 없어요. 매장에서 한 번 더 재고 사세요.', url: 'https://www.boucheron.com/ko/choose-my-quatre-ring', source: '부쉐론 공식 안내' },
  cartier: { text: '까르띠에는 모델에 따라 사이즈를 고쳐 줘요. 첫 번은 무료, 다음부터 35만원이에요.', url: 'https://www.cartier.com/ko-kr/jewelry-adjust-repair.html', source: '까르띠에 공식 안내' },
  bulgari: { text: '불가리 사이즈 조절은 모델마다 달라요. 되는지 매장에서 확인해야 해요.', url: 'https://www.bulgari.com/ko-kr/faq/care-services/what-should-i-do-if-i-need-to-resize-my-bvlgari-jewel', source: '불가리 공식 안내' },
  tiffany: { text: '티파니는 일부 제품만 사이즈를 조절해 줘요.', url: 'https://www.tiffany.com/faq/shopping-faq/does-tiffany-offer-resizing/', source: '티파니 미국 공식 안내' },
};
export const resizeOf = (ring) => RESIZE[ring?.id] ?? RESIZE[ring?.table] ?? null;

const OUT_TIFFANY = 0.7; // 표의 양 끝에서 둘레가 이보다 벗어나면 표에 없는 크기
const NEARLY = 0.5; // 두 사이즈까지의 둘레 차이가 이보다 작으면 어느 쪽일지 모른다고 적는다. 티파니는 한 칸이 둘레 1.3mm라 국내 11호(16.3mm)가 5.5와 6의 한가운데다
function nextTiffany(t, mm) {
  const o = near(TIFFANY.filter((x) => x !== t), mm);
  return Math.abs(o.mm - mm) - Math.abs(t.mm - mm) < NEARLY ? o.size : null;
}
/** 티파니 숫자. 두 사이즈의 가운데면 둘 다 */
export const tiffanySpan = (s, sep = '~') => [s.tiffany.size, s.tiffany.or].filter(Boolean).sort((a, b) => a - b).join(sep);
/** 안지름(mm) → 모든 사이즈 */
export function sizesOf(id) {
  const mm = Math.PI * id;
  const b = near(BULGARI, mm);
  const t = near(TIFFANY, mm);
  const whole = Math.round(+mm.toFixed(3)); // 표의 52.5mm를 원주율로 나눴다 곱하면 52.4999…가 되어 혼자 내려간다
  return {
    mm: id, // 잰 그대로. 숫자를 다시 계산할 때는 이 값으로
    id: Math.round(id * 10) / 10, // 화면에 적는 값. 이 값으로 다시 계산하면 호수가 하나 어긋날 수 있다
    around: Math.round(mm * 10) / 10,
    ho: b.ho,
    bulgari: b.eu,
    tiffany: { size: t.size, kr: t.kr, or: nextTiffany(t, mm), inTable: mm >= TIFFANY[0].mm - OUT_TIFFANY && mm <= TIFFANY.at(-1).mm + OUT_TIFFANY },
    boucheron: whole >= BOUCHERON.from && whole < BOUCHERON.to ? { usual: whole, quatre: whole + 1 } : null,
    cartier: CARTIER.filter((c) => whole >= c.from && whole <= c.to).map((c) => ({ line: c.line, size: whole + c.add })),
  };
}

/** 호수 → 안지름(mm): 불가리 표의 둘레를 원주율로 나눈 값 */
export const idOfHo = (ho) => BULGARI[ho - 1].mm / Math.PI;
export const HO_PAGES = Array.from({ length: 21 }, (_, i) => i + 5); // /ring/5 ~ /ring/25
/** 시범 반지 하나: 8~16호 가운데 아무거나와, 눈으로 맞혀 볼 보기 넷(3호 간격, 하나가 정답) */
// same: 친구가 보낸 링크의 글자(a~i = 8~16호). 같은 반지를 연다. 주소에 정답 호수가 보이지 않게 글자로 적는다
export const sampleCode = (ho) => String.fromCharCode(89 + ho);
export function sampleRing(rand = Math.random, same = '') {
  const pick = 8 + Math.floor(rand() * 9), ho = /^[a-i]$/.test(same) ? same.charCodeAt(0) - 89 : pick;
  const before = Math.floor(rand() * (Math.min(3, Math.floor((ho - HO_PAGES[0]) / 3)) + 1)); // 정답보다 작은 보기의 수
  return { ho, mm: idOfHo(ho), options: [0, 1, 2, 3].map((i) => ho + (i - before) * 3) };
}
/** 같은 반지를 부르는 숫자의 폭 (까르띠에 안에서) */
export const cartierSpan = (s) => (s.cartier.length ? { min: Math.min(...s.cartier.map((c) => c.size)), max: Math.max(...s.cartier.map((c) => c.size)) } : null);

/** 같은 안지름 위에 나란히 놓은 브랜드별 눈금 (눈금자 그림). 자리는 공식 표의 둘레를 원주율로 나눈 안지름 */
const RULER_CARTIER = ['러브 스몰', '트리니티 라지'];
const span = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
// out: 둘레가 표의 숫자에서 이보다 멀면 걸린 숫자가 없다. sizesOf와 같은 기준
const SCALES = [
  { name: '국내 호수', marks: BULGARI.map((b) => [b.ho, b.mm]) },
  { name: '티파니', marks: TIFFANY.map((t) => [t.size, t.mm]), out: OUT_TIFFANY },
  { name: '불가리', marks: BULGARI.map((b) => [b.eu, b.mm]) },
  ...CARTIER.filter((c) => RULER_CARTIER.includes(c.line)).map((c) => ({ name: `까르띠에 ${c.line}`, marks: span(c.from, c.to).map((mm) => [mm + c.add, mm]), out: 0.5 })),
  { name: '부쉐론 콰트로', marks: span(BOUCHERON.from, BOUCHERON.to - 1).map((mm) => [mm + 1, mm]), out: 0.5 },
];
export const RULER_MM = 2.4; // 눈금자에 보이는 안지름 폭
export function rulerOf(id) {
  const around = Math.PI * id;
  return SCALES.map(({ name, marks, out = 1 }) => {
    const best = marks.reduce((a, b) => (Math.abs(b[1] - around) < Math.abs(a[1] - around) ? b : a));
    const list = marks.map((m) => ({ n: m[0], at: 50 + ((m[1] / Math.PI - id) / RULER_MM) * 100, on: m === best && Math.abs(m[1] - around) <= out }))
      .filter((m) => m.at > 3 && m.at < 97);
    const big = list.find((m) => m.on);
    // 큰 숫자 바로 옆 숫자는 좁은 화면에서 겹치므로 작게 적는다
    return { name, marks: list.map((m) => ({ ...m, tight: !!big && !m.on && Math.abs(m.at - big.at) < 11 })) };
  });
}

/**
 * 화면 크기를 모르는 채로 잰 값을, 나중에 카드로 맞춘 배율(px)로 바로잡는다.
 * 잰 순간의 원은 화면에서 mm × scale 픽셀이었으므로, 반지를 다시 올리지 않아도 된다.
 * 바로잡은 값이 반지 크기를 벗어나면 null (다시 재야 한다)
 */
export function refit(run, px) {
  const mm = Math.round(((run.mm * run.scale) / px) * 100) / 100;
  return mm > MIN_MM && mm < MAX_MM ? { ...run, mm, fitted: true, scale: px } : null;
}

/** 매장이나 쇼핑몰에 물어볼 때 붙여 넣는 메모 */
export function memoText(s, finger) {
  const who = finger && finger !== 'unknown' ? `${FINGERS[finger]} 반지, ` : '';
  const love = s.cartier.map((c) => `${c.line} ${c.size}`).join(', ');
  return [`${who}국내 ${s.ho}호 (안지름 ${s.id}mm, 둘레 ${s.around}mm)`, s.tiffany.inTable ? `티파니 ${tiffanySpan(s, ' 또는 ')}` : null, `불가리 ${s.bulgari}`, love ? `까르띠에 ${love}` : null, s.boucheron ? `부쉐론 ${s.boucheron.usual}, 콰트로 ${s.boucheron.quatre}` : null, '폰 화면으로 잰 값이라 한 호쯤 다를 수 있어요. 사이즈 교환이 되나요?'].filter(Boolean).join('\n');
}

/** 호수를 아는 반지를 잰 값(mm) → 다음에 잰 값에 더할 차이. 같은 호수로 나왔으면 0, 두 호를 넘게 다르면 화면 크기를 잘못 맞춘 것이라 null */
export const ZERO_MAX = 0.7;
export function zeroOf(mm, ho) {
  if (!(mm > MIN_MM && mm < MAX_MM)) return null;
  const d = sizesOf(mm).ho === ho ? 0 : idOfHo(ho) - mm;
  return Math.abs(d) <= ZERO_MAX ? d : null;
}

/** 여러 번 잰 값의 가운데 값 */
export function middle(list) {
  const a = [...list].sort((x, y) => x - y);
  if (!a.length) return null;
  const h = a.length >> 1;
  return a.length % 2 ? a[h] : (a[h - 1] + a[h]) / 2;
}

// 공식 표를 확인한 브랜드만 주소가 있다: /ring/{브랜드}
export const BRANDS = { cartier: '까르띠에', tiffany: '티파니', bulgari: '불가리', boucheron: '부쉐론' };

export const FINGERS = { ring: '약지', middle: '중지', index: '검지', unknown: '모름' };
export const fingerNote = {
  none: '커플링을 낄 손가락과 다른 손가락 반지면 호수가 달라져요.',
  ring: '약지에 끼던 반지라면 이 호수 그대로 찾으면 돼요.',
  middle: '중지는 보통 약지보다 굵어요. 약지에 낄 반지라면 한두 호 작을 수 있으니, 교환되는 곳에서 사세요.',
  index: '검지는 보통 약지보다 굵어요. 약지에 낄 반지라면 더 작을 수 있으니, 교환되는 곳에서 사세요.',
  unknown: '어느 손가락 반지인지 모르면 틀리기 쉬워요. 손 사진이 있는지 먼저 찾아보세요.',
};

// AI 이름으로 온 브랜드가 표가 있는 브랜드인지
export function tableOf(name) {
  if (/cartier|까르띠에/i.test(name)) return 'cartier';
  if (/tiffany|티파니/i.test(name)) return 'tiffany';
  if (/bulgari|bvlgari|불가리/i.test(name)) return 'bulgari';
  if (/boucheron|부쉐론/i.test(name)) return 'boucheron';
  return null;
}
