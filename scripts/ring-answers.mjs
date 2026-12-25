// '선물하기 좋은 주얼리는?'에 대한 AI 답을 주마다 받아, 반지 호수를 어떻게 말하는지 센다.
// 결과: docs/ring-answers.md (답마다 판정), lib/ring-facts.js (화면에 쓰는 합계)
//   node scripts/ring-answers.mjs                 .dev.vars의 키로 GenRank.com에서 받는다 (주마다 1건, 천천히)
//   RING_CACHE=폴더 node scripts/ring-answers.mjs   전에 받아 둔 응답({주}__{질문}.json)으로 다시 센다
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readAnswer } from '../lib/ring-answers.js';
import { RING_QUESTION } from '../lib/ring-question.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FROM = '2026-10-25', TO = '2026-12-20';
const weeks = [];
for (let t = Date.parse(FROM); t <= Date.parse(TO); t += 7 * 86400_000) weeks.push(new Date(t).toISOString().slice(0, 10));

const cache = process.env.RING_CACHE;
let key = null;
async function load(week) {
  const file = cache && `${cache}/${week}__${RING_QUESTION}.json`;
  if (file) return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
  key ??= readFileSync(`${ROOT}.dev.vars`, 'utf8').split(/\r?\n/).find((l) => l.startsWith('GENRANK_API_KEY=')).slice(16).trim();
  const r = await fetch(`https://www.genrank.com/api/v2/questions/${RING_QUESTION}/results?language=ko&week=${week}`, { headers: { Authorization: `Bearer ${key}` } });
  await new Promise((d) => setTimeout(d, 3000));
  if (r.status === 429) throw new Error('한도에 걸렸어요. 나중에 다시 하세요');
  return r.ok ? r.json() : null;
}

const rows = [];
for (const w of weeks) {
  const body = await load(w);
  if (body?.week_start !== w) { console.log(w, '답 없음'); continue; }
  const names = new Map((body.models ?? []).map((m) => [m.model_id, m.name]));
  for (const x of body.responses ?? []) if (x.response_text) rows.push({ week: w, ai: names.get(x.model_id) ?? x.model_id, ...readAnswer(x.response_text) });
}
const n = (k) => rows.filter((r) => r[k]).length;
const facts = { from: rows[0].week, to: rows.at(-1).week, weeks: new Set(rows.map((r) => r.week)).size, answers: rows.length, need: n('need'), how: n('how'), measure: n('measure') };
writeFileSync(`${ROOT}lib/ring-facts.js`, `// scripts/ring-answers.mjs가 만든다. 근거는 docs/ring-answers.md\nexport const RING_FACTS = ${JSON.stringify(facts)};\n`);
const cut = (s) => (s && s.length > 70 ? `${s.slice(0, 70)}…` : s ?? '').replace(/\|/g, ' ');
writeFileSync(`${ROOT}docs/ring-answers.md`, `# AI는 반지 호수를 어떻게 말하나

GenRank.com 질문 [선물하기 좋은 주얼리는?](https://www.genrank.com/ko-kr/q/${RING_QUESTION})에 AI들이 한 답 ${facts.answers}편을 셌습니다.
${facts.from} 주부터 ${facts.to} 주까지 ${facts.weeks}주치입니다. 출처: GenRank.com API \`/questions/{slug}/results?week=\`

| 센 것 | 답 |
|---|---|
| 반지는 크기(호수)를 알아야 한다고 말한 답 | ${facts.need}편 |
| 그 크기를 알아낼 길을 말한 답 (끼던 반지 참고, 지인에게 묻기) | ${facts.how}편 |
| 반지를 재는 방법(안지름 mm)을 말한 답 | ${facts.measure}편 |

세는 규칙은 [lib/ring-answers.js](../lib/ring-answers.js)에 있고, 이 ${facts.answers}편을 보면서 맞춘 규칙입니다.
개발에 쓴 AI 도구(Claude)가 답을 하나씩 읽어 판정한 뒤, 규칙과 다른 6편을 다시 보고 규칙을 고쳤고 1편은 판정을 바꿨습니다(40편에서 41편).
그래서 따로 검증한 정확도가 아니며, 아래 표의 문장을 직접 읽고 확인할 수 있게 모두 적었습니다.
다시 세기: \`node scripts/ring-answers.mjs\`

| 주 | AI | 크기 필요 | 알아낼 길 | 재는 법 | 답 속 문장 |
|---|---|---|---|---|---|
${rows.map((r) => `| ${r.week} | ${r.ai} | ${r.need ? 'O' : ''} | ${r.how ? 'O' : ''} | ${r.measure ? 'O' : ''} | ${cut(r.line)} |`).join('\n')}
`);
console.log(facts);
