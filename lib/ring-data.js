// 반지 화면에 쓰는 이번 주 데이터.
//   brands  AI가 주얼리 답에서 많이 꺼낸 브랜드. 저장해 둔 raw:{주얼리}:{week}의 matrix만 읽는다
//   talk    '선물하기 좋은 주얼리는?'에 이번 주 AI들이 반지 호수를 뭐라고 했는지
//   rings   이번 주 커플링·웨딩 밴드 답에 이름이 나온 반지 (lib/ring-lines.js)
//   facts   세어 둔 지난 주들(lib/ring-rows.js)에 이번 주를 더한 합계
//   prev    지난주에 나온 반지 (이번 주에 달라진 것을 말하려고)
// 이번 주 답은 늘 GenRank.com 응답에서 센다: 질문 셋을 주 1번, 3건(/questions/results). lib/ring-rows.js는 지난 주 기록이고,
// 이번 주 응답을 받지 못했을 때만 대신 쓴다. 센 결과는 ringw1에 따로 두어, 브랜드가 늦게 모여도 다시 부르지 않는다
// KV: ring7:{week} 8일(덜 받았으면 1시간), ring7:latest, lock:ring, ringw1:{week} 그 주 응답을 센 결과(400일)
import { callGenRank } from './genrank.js';
import { latestWeek } from './service.js';
import { NOT_A_GIFT } from './groups.js';
import { readWeek, sumFacts, sumWeek } from './ring-count.js';
import { RING_FACTS } from './ring-facts.js';
import { RING_ROWS } from './ring-rows.js';
import { JEWELRY, PAIR_QUESTIONS, QUESTIONS, RING_QUESTION } from './ring-question.js';
import { tableOf } from './ring.js';

const V = 'ring7';
const OLD = 'ring6'; // 배포돼 있던 버전의 저장본. 새 버전이 처음 모일 때까지 보여 준다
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

/** 지난 주 기록(lib/ring-rows.js)에서 한 주 */
function countedWeek(week) {
  const rows = Object.fromEntries(Object.entries(RING_ROWS).map(([slug, list]) => [slug, list.filter((r) => r.week === week).map(({ week: _, ...r }) => r)]));
  return Object.values(rows).every((l) => l.length) ? sumWeek(week, rows) : null;
}
const DAY = 86400_000;
const weeksTo = (week) => {
  const list = [];
  for (let t = Date.parse(RING_FACTS.from); t <= Date.parse(week); t += 7 * DAY) list.push(new Date(t).toISOString().slice(0, 10));
  return list;
};
/** 첫 주부터 이번 주까지. 이번 주는 응답에서 센 것이 먼저고, 지난 주는 기록이 먼저다 */
const allWeeks = (kv, week, now) => Promise.all(weeksTo(week).map(async (w) => (w === week ? now ?? await kv.getJSON(`ringw1:${w}`) ?? countedWeek(w) : countedWeek(w) ?? kv.getJSON(`ringw1:${w}`))));

/** /q/{질문}: 센 답을 하나씩, 새 주부터. KV만 읽는다 */
export async function getQuestion(kv, slug) {
  if (!Object.hasOwn(QUESTIONS, slug)) return null;
  const now = (await kv.getJSON('runs:state'))?.week_start ?? RING_FACTS.to;
  const weeks = (await allWeeks(kv, now)).filter(Boolean).reverse();
  if (!weeks.length) return null;
  return { slug, text: QUESTIONS[slug], from: weeks.at(-1).week, to: weeks[0].week, weeks: weeks.map((w) => ({ week: w.week, rows: w.rows[slug] })) };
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
  let read = await kv.getJSON(`ringw1:${week}`);
  if (read && !read.says) read = null; // 예전 버전이 센 결과라 반지마다의 문장이 없다. 한 번 새로 받는다
  let retry = TTL.fail;
  let stale = !!read?.stale; // GenRank.com이 X-GenRank-Stale로 '예전에 계산한 답'이라고 알려 준 답
  if (!read) {
    try {
      const res = await callGenRank(deps, 'qresults', { params: { slugs: [RING_QUESTION, ...PAIR_QUESTIONS.map((q) => q.slug)].join(',') } });
      read = readWeek(week, res.body?.results);
      stale = !!read && !!res.stale;
      if (read) await kv.putJSON(`ringw1:${week}`, stale ? { ...read, stale } : read, { ttl: stale ? TTL.part - 60 : TTL.count }); // 예전 답이면 한 시간 뒤 다시 받는다
      else retry = TTL.late; // 측정이 끝난 주의 답이 아니다(일요일에는 측정 중인 다음 주 답이 먼저 온다). 한 시간 쉰다
    } catch (e) { console.error('ring answers', e?.code ?? e?.name); } // 답을 못 받아도 브랜드와 기록은 보여 준다
  }
  const live = !!read;
  read ??= countedWeek(week); // 응답을 못 받았고 기록이 있는 주면 기록으로 보여 주고, 한 시간 뒤 다시 받는다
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
  const facts = sumFacts(await allWeeks(kv, week, read));
  const before = new Date(Date.parse(week) - 7 * DAY).toISOString().slice(0, 10);
  const last = countedWeek(before) ?? (await kv.getJSON(`ringw1:${before}`));
  await kv.putJSON(`${V}:${week}`, { week_start: week, window: raw?.matrix?.window ?? null, brands, talk, rings: read && { answers: read.pair.answers, n: read.rings, by: read.by, says: read.says ?? {}, live, stale }, prev: last && { answers: last.pair.answers, n: last.rings }, facts, whole }, { ttl: whole && live && !stale ? TTL.whole : TTL.part });
  if (whole) await kv.putJSON(`${V}:latest`, { week }, { ttl: TTL.latest });
  await kv.delete('lock:ring');
  return peekRing(kv, week);
}
