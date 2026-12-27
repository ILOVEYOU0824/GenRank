// 반지 화면에 쓰는 이번 주 데이터.
//   brands  AI가 주얼리 답에서 많이 꺼낸 브랜드. 저장해 둔 raw:{주얼리}:{week}의 matrix만 읽는다
//   talk    '선물하기 좋은 주얼리는?'에 이번 주 AI들이 반지 호수를 뭐라고 했는지
//   rings   이번 주 커플링·웨딩 밴드 답에 이름이 나온 반지 (lib/ring-lines.js)
//   facts   세어 둔 주의 합계(lib/ring-facts.js)에, 그 뒤 새로 측정된 주의 답을 같은 규칙으로 세어 더한 값
// 질문 셋을 주 1번만 받는다 (GenRank.com 3건). 이미 세어 둔 주는 lib/ring-rows.js에서 읽는다. 받은 답은 ringw1에 따로 두어, 브랜드가 늦게 모여도 다시 부르지 않는다
//   prev    지난주에 나온 반지 (이번 주에 달라진 것을 말하려고. 저장해 둔 것만 읽는다)
// KV: ring4:{week} 8일(덜 받았으면 1시간), ring4:latest, lock:ring, ringw1:{week} 그 주 답을 읽은 결과(400일)
import { callGenRank } from './genrank.js';
import { latestWeek } from './service.js';
import { NOT_A_GIFT } from './groups.js';
import { answerRow, pairRow } from './ring-answers.js';
import { countRings } from './ring-lines.js';
import { RING_FACTS } from './ring-facts.js';
import { RING_ROWS } from './ring-rows.js';
import { JEWELRY, PAIR_QUESTIONS, QUESTIONS, RING_QUESTION } from './ring-question.js';
import { tableOf } from './ring.js';

const V = 'ring4';
const OLD = 'ring3'; // 새 버전이 처음 모일 때까지 보여 줄 예전 저장본
const TTL = { whole: 8 * 24 * 3600, part: 3600, lock: 30, fail: 600, late: 3600, latest: 30 * 24 * 3600, count: 400 * 24 * 3600 };
const MAX_BRANDS = 8;

/** 이번 주 matrix → 많이 나온 순서. 순위가 아니라 언급 수로 세운다 */
export function ringBrands(raw) {
  const S = raw?.matrix?.surfaces?.length ?? 0;
  return (raw?.matrix?.rows ?? [])
    .filter((r) => r.total?.mentions > 0 && !NOT_A_GIFT.has(r.name))
    .sort((a, b) => b.total.mentions - a.total.mentions || (a.rank ?? 999) - (b.rank ?? 999))
    .slice(0, MAX_BRANDS)
    .map((r) => ({ name: r.name, slug: r.slug, mentions: r.total.mentions, trials: r.total.trials, on: r.cells.filter((c) => c.mentions > 0).length, surfaces: S, table: tableOf(r.name) }));
}

const COUNTS = ['need', 'away', 'how', 'measure'];
const rowsOf = (result, judge) => {
  const names = new Map((result?.models ?? []).map((m) => [m.model_id, m.name]));
  return (result?.responses ?? []).filter((r) => r.response_text).map((r) => judge(names.get(r.model_id) ?? r.model_id, r.response_text));
};

/** 세 질문의 이번 주 답 → 판정한 줄과 센 수. 하나라도 그 주 답이 아니면 null */
export function readWeek(week, results) {
  const [first, ...pairs] = results ?? [];
  if (!first || pairs.length !== PAIR_QUESTIONS.length || ![first, ...pairs].every((r) => r?.week_start === week && r.responses?.some((x) => x.response_text))) return null;
  const rows = { [RING_QUESTION]: rowsOf(first, answerRow) };
  PAIR_QUESTIONS.forEach((q, i) => { rows[q.slug] = rowsOf(pairs[i], pairRow); });
  return sumWeek(week, rows);
}
const said = (r) => (r.away ? 2 : 0) + (/반지|호수/.test(r.line) ? 1 : 0);
function sumWeek(week, rows) {
  const mine = rows[RING_QUESTION];
  const both = PAIR_QUESTIONS.flatMap((q) => rows[q.slug]);
  const n = (list, k) => list.filter((r) => r[k]).length;
  return {
    week, rows,
    talk: {
      week_start: week, answers: mine.length, ...Object.fromEntries(COUNTS.map((k) => [k, n(mine, k)])),
      // 다른 주얼리가 낫다고 한 문장부터, 그중에서도 반지와 견준 문장부터
      lines: mine.filter((r) => r.line).sort((a, b) => said(b) - said(a)).slice(0, 4).map(({ ai, line, away }) => ({ ai, line, away: !!away })),
    },
    pair: { answers: both.length, both: n(both, 'pair'), warn: n(both, 'warn'), fix: n(both, 'fix') },
    rings: countRings(both.map((r) => r.rings ?? [])),
  };
}
/** 이미 세어 둔 주(lib/ring-rows.js)는 다시 받지 않는다 */
function countedWeek(week) {
  const rows = Object.fromEntries(Object.entries(RING_ROWS).map(([slug, list]) => [slug, list.filter((r) => r.week === week).map(({ week: _, ...r }) => r)]));
  return Object.values(rows).every((l) => l.length) ? sumWeek(week, rows) : null;
}

const DAY = 86400_000;
/** 미리 세어 둔 주(lib/ring-facts.js) 뒤로 이번 주까지 */
const weeksAfter = (week) => {
  const list = [];
  for (let t = Date.parse(RING_FACTS.to) + 7 * DAY; t <= Date.parse(week); t += 7 * DAY) list.push(new Date(t).toISOString().slice(0, 10));
  return list;
};
const readWeeks = (kv, week) => Promise.all(weeksAfter(week).map((w) => kv.getJSON(`ringw1:${w}`)));

/** 미리 세어 둔 합계 + 그 뒤에 센 주. 답을 못 받은 주가 끼어 있으면 missed로 알린다 */
export function addFacts(base, weeks) {
  const out = { ...base, pair: { ...base.pair }, rings: { ...base.rings } };
  for (const w of weeks.filter((x) => x?.week > base.to).sort((a, b) => (a.week < b.week ? -1 : 1))) {
    for (const k of ['answers', ...COUNTS]) out[k] += w.talk[k];
    for (const k of ['answers', 'both', 'warn', 'fix']) out.pair[k] += w.pair[k] ?? 0;
    for (const [id, n] of Object.entries(w.rings ?? {})) out.rings[id] = (out.rings[id] ?? 0) + n;
    out.weeks += 1;
    out.to = w.week;
  }
  const missed = (Date.parse(out.to) - Date.parse(out.from)) / (7 * DAY) + 1 - out.weeks;
  return missed > 0 ? { ...out, missed } : out;
}

/** /q/{질문}: 센 답을 하나씩, 새 주부터. KV만 읽는다 */
export async function getQuestion(kv, slug) {
  if (!Object.hasOwn(QUESTIONS, slug)) return null;
  const now = (await kv.getJSON('runs:state'))?.week_start ?? RING_FACTS.to;
  const later = (await readWeeks(kv, now)).filter(Boolean);
  const rows = [...RING_ROWS[slug], ...later.flatMap((w) => w.rows[slug].map((r) => ({ week: w.week, ...r })))];
  const weeks = [...new Set(rows.map((r) => r.week))].sort().reverse();
  return { slug, text: QUESTIONS[slug], from: weeks.at(-1), to: weeks[0], weeks: weeks.map((week) => ({ week, rows: rows.filter((r) => r.week === week).map(({ week: _, ...r }) => r) })) };
}

/** 저장된 것만 읽는다 (첫 HTML용) */
export async function peekRing(kv, week = null) {
  const now = week ?? (await kv.getJSON('runs:state'))?.week_start;
  const hit = now ? await kv.getJSON(`${V}:${now}`) : null;
  if (hit) return { ...hit, state: hit.whole ? 'fresh' : 'partial' };
  for (const v of [V, OLD]) {
    const ptr = await kv.getJSON(`${v}:latest`);
    const old = ptr ? await kv.getJSON(`${v}:${ptr.week}`) : null;
    if (old) return { ...old, state: 'stale' };
  }
  return null;
}

export async function getRing(deps) {
  const { kv, now } = deps;
  const week = await latestWeek(deps).catch(() => null);
  if (!week) return peekRing(kv);
  if (await kv.getJSON(`${V}:${week}`)) return peekRing(kv, week);
  const lock = await kv.getJSON('lock:ring');
  if (lock?.until > now) return peekRing(kv, week);
  await kv.putJSON('lock:ring', { until: now + TTL.lock * 1000 }, { ttl: TTL.lock });

  const raw = await kv.getJSON(`raw:${JEWELRY}:${week}`);
  const brands = ringBrands(raw);
  let read = countedWeek(week) ?? (await kv.getJSON(`ringw1:${week}`));
  let retry = TTL.fail;
  if (!read) {
    try {
      const { body } = await callGenRank(deps, 'qresults', { params: { slugs: [RING_QUESTION, ...PAIR_QUESTIONS.map((q) => q.slug)].join(',') } });
      read = readWeek(week, body?.results);
      if (read) await kv.putJSON(`ringw1:${week}`, read, { ttl: TTL.count });
      else retry = TTL.late; // 측정이 끝난 주의 답이 아니다(일요일에는 측정 중인 다음 주 답이 먼저 온다). 한 시간 쉰다
    } catch { /* 답을 못 받아도 브랜드는 보여 준다 */ }
  }
  const whole = brands.length > 0 && !!read;
  // 새 주가 덜 모였으면 다 모인 지난 주를 계속 보여 준다
  if (!whole) {
    const old = await peekRing(kv, week);
    if (old || (!brands.length && !read)) {
      await kv.putJSON('lock:ring', { until: now + retry * 1000 }, { ttl: retry });
      return old;
    }
  }
  const talk = read && { ...read.talk, question: { slug: RING_QUESTION, text: QUESTIONS[RING_QUESTION] } };
  const facts = addFacts(RING_FACTS, await readWeeks(kv, week));
  const before = new Date(Date.parse(week) - 7 * DAY).toISOString().slice(0, 10);
  const last = countedWeek(before) ?? (await kv.getJSON(`ringw1:${before}`));
  await kv.putJSON(`${V}:${week}`, { week_start: week, window: raw?.matrix?.window ?? null, brands, talk, rings: read && { answers: read.pair.answers, n: read.rings }, prev: last && { answers: last.pair.answers, n: last.rings }, facts, whole }, { ttl: whole ? TTL.whole : TTL.part });
  if (whole) await kv.putJSON(`${V}:latest`, { week }, { ttl: TTL.latest });
  await kv.delete('lock:ring');
  return peekRing(kv, week);
}
