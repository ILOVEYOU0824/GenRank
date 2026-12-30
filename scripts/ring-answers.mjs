// 주얼리 질문 세 개의 AI 답을 주마다 받아, 반지 호수를 어떻게 말하는지 센다.
// 결과: docs/ring-answers.md (답마다 판정), lib/ring-facts.js (화면에 쓰는 합계), lib/ring-rows.js (질문마다 답 목록, /q/{질문})
//   node scripts/ring-answers.mjs                 .dev.vars의 키로 GenRank.com에서 받는다 (주마다 1건, 천천히)
//   RING_CACHE=폴더 node scripts/ring-answers.mjs   전에 받아 둔 응답({주}__{질문}.json)으로 다시 센다
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { answerRow, pairRow } from '../lib/ring-answers.js';
import { sumFacts, sumWeek } from '../lib/ring-count.js';
import { PAIR_QUESTIONS, RING_QUESTION } from '../lib/ring-question.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FROM = '2026-10-25', TO = '2026-12-27';
const weeks = [];
for (let t = Date.parse(FROM); t <= Date.parse(TO); t += 7 * 86400_000) weeks.push(new Date(t).toISOString().slice(0, 10));

const cache = process.env.RING_CACHE;
let key = null;
async function load(week, slug) {
  const file = cache && `${cache}/${week}__${slug}.json`;
  if (file) return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
  key ??= readFileSync(`${ROOT}.dev.vars`, 'utf8').split(/\r?\n/).find((l) => l.startsWith('GENRANK_API_KEY=')).slice(16).trim();
  const r = await fetch(`https://www.genrank.com/api/v2/questions/${slug}/results?language=ko&week=${week}`, { headers: { Authorization: `Bearer ${key}` } });
  await new Promise((d) => setTimeout(d, 3000));
  if (r.status === 429) throw new Error('한도에 걸렸어요. 나중에 다시 하세요');
  return r.ok ? r.json() : null;
}

async function read(slug, judge) {
  const rows = [];
  for (const w of weeks) {
    const body = await load(w, slug);
    if (body?.week_start !== w) { console.log(w, slug, '답 없음'); continue; }
    const names = new Map((body.models ?? []).map((m) => [m.model_id, m.name]));
    for (const x of body.responses ?? []) if (x.response_text) rows.push({ week: w, ...judge(names.get(x.model_id) ?? x.model_id, x.response_text) });
  }
  return rows;
}
const rows = await read(RING_QUESTION, answerRow);
const pairs = [];
for (const q of PAIR_QUESTIONS) pairs.push(...(await read(q.slug, pairRow)).map((r) => ({ ...r, q })));
const both = pairs.filter((r) => r.pair);
const slim = ({ q, ...r }) => Object.fromEntries(Object.entries(r).filter(([, v]) => v && v.length !== 0));
const bySlug = { [RING_QUESTION]: rows.map(slim), ...Object.fromEntries(PAIR_QUESTIONS.map((q) => [q.slug, pairs.filter((r) => r.q === q).map(slim)])) };
const facts = sumFacts(weeks.map((w) => { const of = Object.fromEntries(Object.entries(bySlug).map(([slug, l]) => [slug, l.filter((r) => r.week === w)])); return Object.values(of).every((l) => l.length) ? sumWeek(w, of) : null; }));
writeFileSync(`${ROOT}lib/ring-facts.js`, `// scripts/ring-answers.mjs가 만든다. 근거는 docs/ring-answers.md\n// 화면의 합계는 이 값이 아니라 서버가 GenRank.com 응답에서 센 값이다(lib/ring-data.js → /api/ring의 facts). 여기 값은 그 응답을 받지 못했을 때만 쓰고, 화면에 어느 주까지의 기록인지 적는다\nexport const RING_FACTS = ${JSON.stringify(facts)};\n`);
writeFileSync(`${ROOT}lib/ring-rows.js`, `// scripts/ring-answers.mjs가 만든다. 질문마다 답 하나씩: 주, AI, 판정, 답 속 문장(90자까지)\nexport const RING_ROWS = ${JSON.stringify(bySlug, null, 0).replace(/\},\{/g, '},\n{')};\n`);
const cut = (s) => (s && s.length > 70 ? `${s.slice(0, 70)}…` : s ?? '').replace(/\|/g, ' ');
writeFileSync(`${ROOT}docs/ring-answers.md`, `# AI는 반지 호수를 어떻게 말하나

GenRank.com 질문 [선물하기 좋은 주얼리는?](https://www.genrank.com/ko-kr/q/${RING_QUESTION})에 AI들이 한 답 ${facts.answers}편을 셌습니다.
${facts.from} 주부터 ${facts.to} 주까지 ${facts.weeks}주치입니다. 출처: GenRank.com API \`/questions/{slug}/results?week=\`

| 센 것 | 답 |
|---|---|
| 반지는 크기(호수)를 알아야 한다고 말한 답 | ${facts.need}편 |
| 반지 크기 이야기를 하며 목걸이·귀걸이 같은 다른 주얼리를 권한 답 | ${facts.away}편 |
| 그 크기를 알아낼 길을 말한 답 (끼던 반지 참고, 지인에게 묻기) | ${facts.how}편 |
| 반지를 재는 방법(안지름 mm)을 말한 답 | ${facts.measure}편 |

세는 규칙은 [lib/ring-answers.js](../lib/ring-answers.js)에 있고, ${facts.from}~2026-12-20 주의 66편을 보면서 맞춘 규칙입니다. 그 뒤에 더한 주는 같은 규칙으로 세기만 했습니다.
개발에 쓴 AI 도구(Claude)가 답을 하나씩 읽어 판정한 뒤, 규칙과 다른 6편을 다시 보고 규칙을 고쳤고 1편은 판정을 바꿨습니다('크기를 알아야 한다고 말한 답'이 그 66편 가운데 40편에서 41편이 됐습니다).
다른 주얼리를 권한 답은 크기를 말한 문장이나 바로 옆 문장에서 권한 답입니다. 그래서 적힌 문장이 크기가 아니라 취향을 까닭으로 드는 답도 있습니다(2026-11-15 Gemini 3.5 Flash-Lite, 2026-11-22 GPT-6 Luna).
따로 검증한 정확도가 아니며, 아래 표의 문장을 직접 읽고 확인할 수 있게 모두 적었습니다.
다시 세기: \`node scripts/ring-answers.mjs\`

| 주 | AI | 크기 필요 | 다른 주얼리 권함 | 알아낼 길 | 재는 법 | 답 속 문장 |
|---|---|---|---|---|---|---|
${rows.map((r) => `| ${r.week} | ${r.ai} | ${r.need ? 'O' : ''} | ${r.away ? 'O' : ''} | ${r.how ? 'O' : ''} | ${r.measure ? 'O' : ''} | ${cut(r.line)} |`).join('\n')}

## 한 답이 말한 반지들의 숫자가 서로 다른 답

같은 답 ${facts.pair.answers}편 중 공식 사이즈표를 확인한 반지를 둘 이상 말한 답은 ${facts.pair.multi}편이고, 그중 ${facts.pair.mixed}편은 같은 손가락(국내 11호)인데 반지마다 주문할 숫자가 다릅니다.
답에서 이름이 나온 반지([lib/ring-rows.js](../lib/ring-rows.js))를 네 브랜드 공식 표([lib/ring.js](../lib/ring.js))와 겹쳐 셌습니다(\`mixedSizes()\`). 모델에 따라 같은 숫자가 있을 수 있으면 다르다고 세지 않았습니다. 브랜드마다 사이즈를 적는 단위가 다른 것(티파니 5.5, 까르띠에 52)도 다른 숫자로 셌습니다.

## 까르띠에 러브와 트리니티를 함께 말한 답

까르띠에 공식 표에서는 같은 손가락이라도 러브 스몰이 트리니티 라지보다 3 큰 숫자입니다([lib/ring.js](../lib/ring.js)). 러브 클래식은 표의 '다른 컬렉션' 줄이라 2 큰 숫자입니다.
${PAIR_QUESTIONS.map((q) => `[${q.text}](https://www.genrank.com/ko-kr/q/${q.slug})`).join(', ')}에 AI들이 한 답 ${facts.pair.answers}편 중 ${facts.pair.both}편이 두 반지를 함께 말했고,
라인마다 사이즈가 다르다고 알려 준 답은 ${facts.pair.warn}편입니다.

| 주 | AI | 질문 | 답 속 문장 |
|---|---|---|---|
${both.map((r) => `| ${r.week} | ${r.ai} | ${r.q.text} | ${cut(r.line)} |`).join('\n')}

## 사이즈를 고칠 수 없는 반지, 부쉐론 콰트로

부쉐론 한국 공식 안내는 "콰트로 링은 구매 후 사이즈 조절이 불가합니다"라고 적습니다([링 선택하기](https://www.boucheron.com/ko/choose-my-quatre-ring), 2026-12-28 확인).
같은 답 ${facts.pair.answers}편 중 ${facts.rings.quatre}편이 콰트로를 말했고, 콰트로의 사이즈를 고칠 수 없거나 어렵다고 알려 준 답은 ${facts.pair.fix}편입니다.
질문이 수선을 묻지는 않았습니다. 콰트로를 이름으로 말하지 않고 "사이즈 조절이 되는지 확인하라"고만 한 답은 세지 않았습니다. 콰트로와 사이즈를 함께 말한 문장은 개발에 쓴 AI 도구(Claude)가 모두 읽어 확인했습니다.

| 주 | AI | 질문 | 답 속 문장 |
|---|---|---|---|
${pairs.filter((r) => r.fix).map((r) => `| ${r.week} | ${r.ai} | ${r.q.text} | ${cut(r.line)} |`).join('\n')}
`);
console.log(facts);
