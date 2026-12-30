// AI가 커플링·웨딩 밴드 답에서 이름을 말한 반지. 어떤 반지를 보여 줄지와 순서는 GenRank.com 답에서 센 수가 정하고,
// 숫자(사이즈)는 네 브랜드의 공식 표(lib/ring.js)에서 온다. 표를 확인하지 못한 브랜드는 숫자를 지어내지 않는다
import { tiffanySpan } from './ring.js';
const clean = (t) => String(t ?? '').replace(/\]\(https?:[^)]*\)/g, ']').replace(/[*_|`\\]/g, ' ');
// 이름만으로는 다른 반지와 헷갈리는 말을 먼저 지운다 (쇼메 '비 마이 러브', 로이드 'Love Me')
const noise = (t) => t.replace(/비\s?마이\s?러브|bee\s?my\s?love|love\s?me|러브\s?포에버|링크\s?투\s?(러브|love)|link\s?to\s?love/gi, ' ');
// '밀그레인'과 'T'는 다른 브랜드에도 쓰는 말이라, 티파니를 말한 뒤 다른 브랜드가 나오기 전까지만 센다
const OTHERS = '까르띠에|불가리|부쉐론|쇼메|샤넬|반\\s?클리프|다미아니|피아제|쇼파드|구찌|로이드|골든듀|종로|cartier|bvlgari|bulgari|boucheron|chaumet|chanel';
const nearTiffany = (name) => new RegExp(`(티파니|tiffany)((?!${OTHERS})[\\s\\S]){0,200}?${name}`, 'i');

export const LINES = [
  { id: 'love', name: '까르띠에 러브', table: 'cartier', of: ['러브 스몰', '러브 클래식'], brand: /까르띠에|cartier/i, re: /러브|\blove\b/i },
  { id: 'trinity', name: '까르띠에 트리니티', table: 'cartier', of: ['트리니티 라지', '트리니티 클래식 스몰'], brand: /까르띠에|cartier/i, re: /트리니티|trinity/i },
  { id: 'juste', name: '까르띠에 저스트 앵 끌루', table: 'cartier', of: ['저스트 앵 끌루'], re: /저스트\s?앵|juste\s?un/i },
  { id: 'clash', name: '까르띠에 클래쉬', table: 'cartier', of: ['클래쉬 스몰', '클래쉬 미디엄'], re: /클래쉬|클래시|clash/i },
  { id: 'milgrain', name: '티파니 밀그레인', table: 'tiffany', re: nearTiffany('(밀그레인|milgrain)') },
  { id: 't', name: '티파니 T', table: 'tiffany', re: nearTiffany('\\bT\\s?(트루|투루|true|투|two|와이어|wire|1(?!\\d)|원|스마일|smile|컬렉션)') },
  { id: 'bzero', name: '불가리 비제로원', table: 'bulgari', re: /비\.?\s?제로|b\.?\s?zero/i },
  { id: 'serpenti', name: '불가리 세르펜티', table: 'bulgari', re: /세르펜티|serpenti/i },
  { id: 'quatre', name: '부쉐론 콰트로', table: 'boucheron', re: /콰트로|quatre/i },
  { id: 'bee', name: '쇼메 비 마이 러브', re: /비\s?마이\s?러브|bee\s?my\s?love/i, raw: true },
  { id: 'coco', name: '샤넬 코코 크러쉬', re: /코코\s?크러|coco\s?crush/i },
];

/** 답 하나 → 이름이 나온 반지 id들 */
export function readRings(text) {
  const all = clean(text), quiet = noise(all);
  return LINES.filter((l) => (!l.brand || l.brand.test(all)) && l.re.test(l.raw ? all : quiet)).map((l) => l.id);
}

/** 답들의 id 목록 → { id: 편 수 } */
export function countRings(lists) {
  const out = {};
  for (const ids of lists) for (const id of ids) out[id] = (out[id] ?? 0) + 1;
  return out;
}

/** 답 하나가 말한 반지들을 같은 손가락(s)에 맞춰 주문할 때 숫자가 서로 다른가. 공식 표가 있는 반지가 둘이 안 되면 null, 모델에 따라 같은 숫자가 있을 수 있으면 false */
export function mixedSizes(ids, s) {
  const spans = ringsFor(s, Object.fromEntries((ids ?? []).map((id) => [id, 1]))).filter((r) => r.num).map((r) => r.num.split(', ').map(Number).sort((a, b) => a - b));
  return spans.length < 2 ? null : Math.max(...spans.map((x) => x[0])) > Math.min(...spans.map((x) => x.at(-1)));
}

/** 이 반지의 모델마다 숫자. 까르띠에는 AI 답이 폭을 거의 말하지 않아서, 표에 있는 모델을 모두 적는다 */
const sizesIn = (l, s) => (l.of ?? []).map((n) => s.cartier.find((c) => c.line === n)).filter(Boolean).map((c) => ({ model: l.name.endsWith(c.line) ? null : c.line.replace(/^\S+\s/, ''), size: c.size }));
export function modelNote(r) {
  if (r.usual) return `평소 ${r.usual}보다 하나 크게`;
  if (!r.models?.length || !r.models[0].model) return '';
  return r.models.length === 1 ? `${r.models[0].model} 모델 기준` : r.models.map((m) => `${m.model} ${m.size}`).join(', ');
}
/** 이름과 숫자를 한 줄로. 모델이 둘이면 어느 숫자가 어느 모델인지까지 */
export const ringLabel = (r) => (r.models?.length > 1 ? `${r.name}(${modelNote(r)})` : r.num ? `${r.name} ${r.num}` : r.name);
/** 화면에 크게 적는 숫자. 티파니 두 사이즈의 가운데면 둘 다 적어 문의 글과 같은 말이 되게 한다 */
export const numOf = (r, s) => (r.or ? tiffanySpan(s) : r.num);
/** 고른 반지 하나를 매장이나 판매자에게 묻는 글 */
export function askText(s, r, { finger = '' } = {}) {
  const note = modelNote(r);
  const size = r.or ? tiffanySpan(s, ' 또는 ') : r.models?.length > 1 ? note : `${r.num}${note ? `(${note})` : ''}`; // 뒤에 조사를 붙이지 않는다(50으로, 52로)
  return [`${r.name} 반지를 찾고 있어요. 사이즈: ${size}`,
    `끼던 ${finger ? `${finger} ` : ''}반지를 재니 안지름 ${s.id}mm, 둘레 ${s.around}mm, 국내 ${s.ho}호예요.`,
    r.id === 'quatre' ? '재고가 있나요? 콰트로는 사이즈 조절이 안 된다고 들었어요. 폰 화면으로 잰 값이라 한 호쯤 다를 수 있는데, 안 맞으면 교환되나요?' : '재고가 있나요? 폰 화면으로 잰 값이라 한 호쯤 다를 수 있는데, 사이즈 교환이나 조절도 되나요?'].filter(Boolean).join('\n');
}

/** 센 수가 많은 반지부터, 이 안지름에서 몇으로 주문하나. 표가 없으면 num은 null */
export function ringsFor(s, rings) {
  const num = (l) => {
    if (l.table === 'tiffany') return s.tiffany.inTable ? `${s.tiffany.size}` : null;
    if (l.table === 'bulgari') return `${s.bulgari}`;
    if (l.table === 'boucheron') return s.boucheron ? `${s.boucheron.quatre}` : null; // 표가 있는 부쉐론 반지는 콰트로뿐
    const sizes = sizesIn(l, s).map((m) => m.size);
    return sizes.length ? [...new Set(sizes)].join(', ') : null; // 모델 순서대로. '51~52'로 적으면 아무거나 골라도 되는 범위로 읽힌다
  };
  return LINES.filter((l) => rings?.[l.id]).map((l) => ({ ...l, n: rings[l.id], num: num(l), models: sizesIn(l, s), usual: l.table === 'boucheron' ? s.boucheron?.usual : undefined, or: l.table === 'tiffany' ? s.tiffany.or : undefined })).sort((a, b) => b.n - a.n);
}
