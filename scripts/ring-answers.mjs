// 주얼리 질문 세 개의 AI 답을 주마다 받아, 반지 호수를 어떻게 말하는지 센다.
// 결과: docs/ring-answers.md (답마다 판정), lib/ring-facts.js (화면에 쓰는 합계), lib/ring-rows.js (질문마다 답 목록, /q/{질문})
//   node scripts/ring-answers.mjs                 .dev.vars의 키로 GenRank.com에서 받는다 (주마다 1건, 천천히)
//   RING_CACHE=폴더 node scripts/ring-answers.mjs   전에 받아 둔 응답({주}__{질문}.json)으로 다시 센다
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { answerRow, pairRow } from '../lib/ring-answers.js';
import { countRings } from '../lib/ring-lines.js';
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
const n = (k) => rows.filter((r) => r[k]).length;
const facts = {
  from: rows[0].week, to: rows.at(-1).week, weeks: new Set(rows.map((r) => r.week)).size, answers: rows.length,
  need: n('need'), away: n('away'), how: n('how'), measure: n('measure'),
  pair: { answers: pairs.length, both: both.length, warn: both.filter((r) => r.warn).length, fix: pairs.filter((r) => r.fix).length },
  rings: countRings(pairs.map((r) => r.rings)),
};
writeFileSync(`${ROOT}lib/ring-facts.js`, `// scripts/ring-answers.mjs가 만든다. 근거는 docs/ring-answers.md\nexport const RING_FACTS = ${JSON.stringify(facts)};\n`);
const slim = ({ q, ...r }) => Object.fromEntries(Object.entries(r).filter(([, v]) => v && v.length !== 0));
const bySlug = { [RING_QUESTION]: rows.map(slim), ...Object.fromEntries(PAIR_QUESTIONS.map((q) => [q.slug, pairs.filter((r) => r.q === q).map(slim)])) };
writeFileSync(`${ROOT}lib/ring-rows.js`, `// scripts/ring-answers.mjs가 만든다. 질문마다 답 하나씩: 주, AI, 판정, 답 속 문장(90자까지)\nexport const RING_ROWS = ${JSON.stringify(bySlug, null, 0).replace(/\},\{/g, '},\n{')};\n`);
const cut = (s) => (s && s.length > 70 ? `${s.slice(0, 70)}…` : s ?? '').replace(/\|/g, ' ');
writeFileSync(`${ROOT}docs/ring-answers.md`, `# AI는 반지 호수를 어떻게 말하나

GenRank.com 질문 [선물하기 좋은 주얼리는?](https://www.genrank.com/ko-kr/q/${RING_QUESTION})에 AI들이 한 답 ${facts.answers}편을 셌습니다.
${facts.from} 주부터 ${facts.to} 주까지 ${facts.weeks}주치입니다. 출처: GenRank.com API \`/questions/{slug}/results?week=\`

| 센 것 | 답 |
|---|---|
| 반지는 크기(호수)를 알아야 한다고 말한 답 | ${facts.need}편 |
| 크기 때문에 목걸이·귀걸이 같은 다른 주얼리를 권한 답 | ${facts.away}편 |
| 그 크기를 알아낼 길을 말한 답 (끼던 반지 참고, 지인에게 묻기) | ${facts.how}편 |
| 반지를 재는 방법(안지름 mm)을 말한 답 | ${facts.measure}편 |

세는 규칙은 [lib/ring-answers.js](../lib/ring-answers.js)에 있고, ${facts.from}~2026-12-20 주의 66편을 보면서 맞춘 규칙입니다. 그 뒤에 더한 주는 같은 규칙으로 세기만 했습니다.
개발에 쓴 AI 도구(Claude)가 답을 하나씩 읽어 판정한 뒤, 규칙과 다른 6편을 다시 보고 규칙을 고쳤고 1편은 판정을 바꿨습니다(그 66편 가운데 40편에서 41편).
그래서 따로 검증한 정확도가 아니며, 아래 표의 문장을 직접 읽고 확인할 수 있게 모두 적었습니다.
다시 세기: \`node scripts/ring-answers.mjs\`

| 주 | AI | 크기 필요 | 다른 주얼리 권함 | 알아낼 길 | 재는 법 | 답 속 문장 |
|---|---|---|---|---|---|---|
${rows.map((r) => `| ${r.week} | ${r.ai} | ${r.need ? 'O' : ''} | ${r.away ? 'O' : ''} | ${r.how ? 'O' : ''} | ${r.measure ? 'O' : ''} | ${cut(r.line)} |`).join('\n')}

## 까르띠에 러브와 트리니티를 함께 말한 답

까르띠에 공식 표에서는 같은 손가락이라도 러브 스몰이 트리니티 라지보다 3 큰 숫자입니다([lib/ring.js](../lib/ring.js)).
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
