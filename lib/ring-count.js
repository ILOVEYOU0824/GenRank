// 질문 셋의 답을 세는 곳. 서버(이번 주 응답)와 scripts/ring-answers.mjs(지난 주들)가 같은 함수로 센다
import { LINES, countRings, mixedSizes, readRings } from './ring-lines.js';
import { START_MM, sizesOf } from './ring.js';
import { answerRow, pairRow, sentences } from './ring-answers.js';
import { PAIR_QUESTIONS, RING_QUESTION } from './ring-question.js';

export const COUNTS = ['need', 'away', 'how', 'measure'];
const PAIR_COUNTS = [['both', 'pair'], ['warn', 'warn'], ['fix', 'fix']];
const count = (list, k) => list.filter((r) => r[k]).length;
const add = (to, from) => { for (const [id, n] of Object.entries(from ?? {})) to[id] = (to[id] ?? 0) + n; return to; };

/** /questions/results 응답 하나 → [{ ai, text }]. 답이 빈 AI는 뺀다 */
const answersOf = (result) => {
  const names = new Map((result.models ?? []).map((m) => [m.model_id, m.name]));
  return (result.responses ?? []).filter((r) => r.response_text).map((r) => ({ ai: names.get(r.model_id) ?? r.model_id, text: r.response_text }));
};
/** 그 주 답이고, 물어본 AI가 거의 다 답했나 (두 곳까지는 빠져도 된다) */
const complete = (result, week) => { const n = result?.week_start === week ? answersOf(result).length : 0; return n > 0 && n >= (result.models?.length ?? 0) - 2; };

/** 반지마다 이번 주 답 속 문장 하나. 다른 반지를 덜 섞어 말한 문장부터 */
function saysOf(pairs) {
  const best = {};
  pairs.forEach((result, i) => {
    for (const { ai, text } of answersOf(result)) {
      for (const line of sentences(text.replace(/^.*\|.*$/gm, ""))) { // 표의 줄은 칸이 이어 붙어 문장이 아니다
        if (line.length < 24 || line.length > 110 || !/[다요]\.$/.test(line) || /^["(]|https?:/.test(line)) continue;
        const ids = readRings(line);
        for (const id of ids) if (!best[id] || ids.length < best[id].with) best[id] = { ai, slug: PAIR_QUESTIONS[i].slug, line: line.replace(/ +([:,])/g, '$1'), with: ids.length };
      }
    }
  });
  return Object.fromEntries(Object.entries(best).map(([id, { with: _, ...x }]) => [id, x]));
}

/** GenRank.com 응답 셋 → 그 주에 센 것. 하나라도 그 주 답이 아니거나 덜 왔으면 null. 문서가 응답 순서를 약속하지 않으므로 질문은 slug로 찾는다 */
export function readWeek(week, results) {
  const bySlug = new Map((results ?? []).map((r) => [r?.question?.slug, r]));
  const [first, ...pairs] = [RING_QUESTION, ...PAIR_QUESTIONS.map((q) => q.slug)].map((slug) => bySlug.get(slug));
  if (![first, ...pairs].every((r) => complete(r, week))) return null;
  const rows = { [RING_QUESTION]: answersOf(first).map((a) => answerRow(a.ai, a.text)) };
  PAIR_QUESTIONS.forEach((q, i) => { rows[q.slug] = answersOf(pairs[i]).map((a) => pairRow(a.ai, a.text)); });
  return { ...sumWeek(week, rows), says: saysOf(pairs) };
}

const said = (r) => (r.away ? 2 : 0) + (/반지|호수/.test(r.line) ? 1 : 0);
/** 한 주의 줄(답 하나씩) → 합계 */
export function sumWeek(week, rows) {
  const mine = rows[RING_QUESTION];
  const both = PAIR_QUESTIONS.flatMap((q) => rows[q.slug]);
  const ringsIn = (list) => countRings(list.map((r) => r.rings ?? []));
  return {
    week, rows,
    talk: {
      week_start: week, answers: mine.length, ...Object.fromEntries(COUNTS.map((k) => [k, count(mine, k)])),
      // 다른 주얼리가 낫다고 한 문장부터, 그중에서도 반지와 견준 문장부터
      lines: mine.filter((r) => r.line).sort((a, b) => said(b) - said(a)).slice(0, 4).map(({ ai, line, away }) => ({ ai, line, away: !!away })),
    },
    pair: { answers: both.length, ...Object.fromEntries(PAIR_COUNTS.map(([k, from]) => [k, count(both, from)])) },
    rings: ringsIn(both),
    by: Object.fromEntries(PAIR_QUESTIONS.map((q) => [q.slug, { answers: rows[q.slug].length, rings: ringsIn(rows[q.slug]) }])),
  };
}

const DAY = 86400_000;
/** 여러 주(sumWeek 결과) → 화면에 쓰는 합계. 사이에 빠진 주가 있으면 missed로 알린다 */
export function sumFacts(list) {
  const weeks = list.filter(Boolean).sort((a, b) => (a.week < b.week ? -1 : 1));
  const from = weeks[0].week, to = weeks.at(-1).week;
  const sum = (f) => weeks.reduce((n, w) => n + f(w), 0);
  const pairRows = (w) => PAIR_QUESTIONS.flatMap((q) => w.rows[q.slug]);
  const asked = (w) => new Set(pairRows(w).map((r) => r.ai));
  const mix = (skip) => { // 공식 표가 있는 반지를 둘 이상 말한 답과, 그중 숫자가 서로 다른 답. skip은 빼고 볼 브랜드
    const all = weeks.flatMap(pairRows).map((r) => mixedSizes((r.rings ?? []).filter((id) => LINES.find((l) => l.id === id)?.table !== skip), sizesOf(START_MM))).filter((x) => x !== null);
    return [all.length, all.filter(Boolean).length];
  };
  const [multi, mixed] = mix(null), [multiUnit, mixedUnit] = mix('tiffany'); // 티파니만 숫자의 단위가 다르다(5.5)
  const out = {
    from, to, weeks: weeks.length, answers: sum((w) => w.talk.answers), ...Object.fromEntries(COUNTS.map((k) => [k, sum((w) => w.talk[k])])),
    pair: { ...Object.fromEntries(['answers', 'both', 'warn', 'fix'].map((k) => [k, sum((w) => w.pair[k])])), multi, mixed, multiUnit, mixedUnit },
    rings: weeks.reduce((o, w) => add(o, w.rings), {}),
    by: Object.fromEntries(PAIR_QUESTIONS.map((q) => [q.slug, { answers: sum((w) => w.by[q.slug].answers), rings: weeks.reduce((o, w) => add(o, w.by[q.slug].rings), {}) }])),
    // 마지막 주에도 측정한 AI마다: 두 질문에 한 답 수와, 반지마다 몇 편에서 말했나. weeks는 측정한 주 수, on은 그 반지를 한 편이라도 말한 주 수, by는 질문마다 말한 편수, asked는 질문마다 받은 답 수
    ai: [...asked(weeks.at(-1))].map((name) => {
      const byWeek = weeks.map((w) => pairRows(w).filter((r) => r.ai === name)).filter((l) => l.length), mine = byWeek.flat();
      return { name, answers: mine.length, rings: countRings(mine.map((r) => r.rings ?? [])), weeks: byWeek.length, on: countRings(byWeek.map((l) => [...new Set(l.flatMap((r) => r.rings ?? []))])),
        asked: Object.fromEntries(PAIR_QUESTIONS.map((q) => [q.slug, weeks.flatMap((w) => w.rows[q.slug]).filter((r) => r.ai === name).length])),
        by: Object.fromEntries(PAIR_QUESTIONS.map((q) => [q.slug, countRings(weeks.flatMap((w) => w.rows[q.slug]).filter((r) => r.ai === name).map((r) => r.rings ?? []))])) };
    }),
    services: [asked(weeks[0]).size, asked(weeks.at(-1)).size],
  };
  const missed = (Date.parse(to) - Date.parse(from)) / (7 * DAY) + 1 - weeks.length;
  return missed > 0 ? { ...out, missed } : out;
}
