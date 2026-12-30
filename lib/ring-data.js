// 반지 화면에 쓰는 이번 주 데이터.
//   brands  AI가 주얼리 답에서 많이 꺼낸 브랜드. 저장해 둔 raw:{주얼리}:{week}의 matrix만 읽는다
//   talk    '선물하기 좋은 주얼리는?'에 이번 주 AI들이 반지 호수를 뭐라고 했는지
//   rings   이번 주 커플링·웨딩 밴드 답에 이름이 나온 반지 (lib/ring-lines.js)
//   facts   첫 주부터 이번 주까지의 합계
//   prev    지난주에 나온 반지 (이번 주에 달라진 것을 말하려고)
// 답은 GenRank.com 응답에서 센다: 이번 주는 질문 셋을 주 1번, 3건(/questions/results), 지난 주들은 fillPast가 한 주씩 한 번만(/questions/{slug}/results?week=).
// lib/ring-rows.js는 아직 받지 못한 주에만 대신 쓰는 기록이다. 센 결과는 ringw1에 따로 두어, 브랜드가 늦게 모여도 다시 부르지 않는다
// KV: ring9:{week} 30일(덜 받았으면 1시간), ring9:latest, lock:ring, ringpast(지난 주 받기를 언제 다시 할지), ringw1:{week} 그 주 응답을 센 결과(400일)
import { callGenRank, isSundayKst } from './genrank.js';
import { stored } from './store.js';
import { latestWeek } from './service.js';
import { NOT_A_GIFT } from './groups.js';
import { readWeek, sumFacts, sumWeek } from './ring-count.js';
import { RING_FACTS } from './ring-facts.js';
import { RING_ROWS } from './ring-rows.js';
import { JEWELRY, PAIR_QUESTIONS, QUESTIONS, RING_QUESTION } from './ring-question.js';
import { tableOf } from './ring.js';

const V = 'ring9';
const OLD = 'ring8'; // 배포돼 있던 버전의 저장본. 새 버전이 처음 모일 때까지 보여 준다
const TTL = { whole: 30 * 24 * 3600, part: 3600, lock: 30, fail: 600, late: 3600, gap: 60, latest: 30 * 24 * 3600, count: 400 * 24 * 3600 };
const MAX_BRANDS = 8;
/** 이번 주 답을 제대로 받은 결과만 오래 둔다. 아니면 한 시간 뒤 다시 받는다 */
const settled = (x) => !!(x.whole && x.rings?.live && !x.rings.stale);
const ttlOf = (x) => (settled(x) ? TTL.whole : TTL.part);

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
  return Object.values(rows).every((l) => l.length) ? { ...sumWeek(week, rows), noted: true } : null;
}
const DAY = 86400_000;
const weeksTo = (week) => {
  const list = [];
  for (let t = Date.parse(RING_FACTS.from); t <= Date.parse(week); t += 7 * DAY) list.push(new Date(t).toISOString().slice(0, 10));
  return list;
};
/** 응답에서 센 결과. 답 목록(rows)이나 문장(says)이 없는 예전 형식은 쓰지 않는다 */
const readOf = async (kv, w) => { const x = await kv.getJSON(`ringw1:${w}`); return x?.rows && x.says ? x : null; };
/** 첫 주부터 이번 주까지. 응답에서 센 것이 먼저고, 아직 못 받은 주만 기록으로 센다 */
const allWeeks = (kv, week, have = {}) => Promise.all(weeksTo(week).map(async (w) => have[w] || (await readOf(kv, w)) || countedWeek(w)));
/** 합계. noted는 응답이 아니라 적어 둔 기록으로 센 주의 수 */
async function factsTo(kv, week, have) {
  const list = await allWeeks(kv, week, have);
  return { ...sumFacts(list), noted: list.filter((w) => w?.noted).length };
}

/** 지난주에 나온 반지. 지난주 답이 늦게 채워지면 recount가 그때 넣는다 */
async function prevOf(kv, week, have = {}) {
  const before = new Date(Date.parse(week) - 7 * DAY).toISOString().slice(0, 10);
  const last = have[before] ?? (await readOf(kv, before)) ?? countedWeek(before);
  return last && { answers: last.pair.answers, n: last.rings };
}
/** 지난 주 답을 새 주부터 한 번에 한 주(3건)씩 받아 센다. 센 주는 다시 받지 않는다. 받은 주를 돌려준다 */
export async function fillPast(deps) {
  const { kv, now } = deps;
  if (isSundayKst(now)) return null; // 일요일은 하루 100건뿐이다
  const st = await kv.getJSON('ringpast');
  if (st?.until > now) return null;
  const week = (await kv.getJSON('runs:state'))?.week_start;
  if (!week) return null;
  const skip = st?.skip ?? []; // 답이 모자라 세지 못한 주
  const rest = (sec, more = skip) => kv.putJSON('ringpast', { until: now + sec * 1000, skip: more }, { ttl: TTL.latest });
  const past = weeksTo(week).slice(0, -1).filter((w) => !skip.includes(w)).reverse();
  const got = await Promise.all(past.map((w) => readOf(kv, w)));
  const w = past.find((_, i) => !got[i]);
  // 화면의 합계를 받아 둔 답으로 다시 센다. 한 시간만 두는 결과는 건드리지 않는다(다시 쓰면 만료가 밀려 이번 주 답을 늦게 받는다). 그냥 두면 다음 주까지 기록으로 센 수가 남는다
  const recount = async (have) => {
    const shown = await kv.getJSON(`${V}:${week}`);
    if (shown?.facts && settled(shown) && (have || shown.facts.noted === undefined)) await kv.putJSON(`${V}:${week}`, { ...shown, prev: (await prevOf(kv, week, have)) ?? shown.prev, facts: await factsTo(kv, week, have) }, { ttl: ttlOf(shown) });
  };
  if (!w) { await recount(); await rest(DAY / 1000); return null; } // 모두 받았다. 예전 버전이 저장한 합계에는 어디서 셌는지(noted)가 없다
  if (!(await stored(rest(TTL.gap)))) return null; // 여럿이 같이 와도 한 사람만 받는다. 저장하지 못하면 부르지 않는다
  try {
    const results = [];
    for (const slug of Object.keys(QUESTIONS)) {
      const { body } = await callGenRank(deps, 'qweek', { key: slug, params: { week: w } });
      results.push({ ...body, question: { ...body?.question, slug } });
    }
    const read = readWeek(w, results);
    if (read) {
      await kv.putJSON(`ringw1:${w}`, read, { ttl: TTL.count });
      await recount({ [w]: read });
    } else await rest(TTL.gap, [...skip, w]);
    return read && w;
  } catch (e) {
    console.error('ring past', e?.code ?? e?.name);
    if (e?.apiCode === 'WEEK_NOT_MEASURED') await rest(TTL.gap, [...skip, w]); // 측정하지 않은 주는 다시 묻지 않는다
    else await rest(TTL.late);
    return null;
  }
}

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
  const hit = await kv.getJSON(`${V}:${week}`);
  // 답은 새 주인데 브랜드가 아직 지난 주 것이면, 이번 주 브랜드가 저장되는 대로 다시 계산한다(답은 ringw1에 있어 새로 부르지 않는다)
  if (hit && !(hit.whole === false && hit.rings?.live && !hit.rings.stale && ringBrands(await kv.getJSON(`raw:${JEWELRY}:${week}`)).length)) return peekRing(kv, week);
  const lock = await kv.getJSON('lock:ring');
  if (lock?.until > now) return peekRing(kv, week);
  if (!(await stored(kv.putJSON('lock:ring', { until: now + TTL.lock * 1000 }, { ttl: TTL.lock })))) return peekRing(kv, week);

  const raw = await kv.getJSON(`raw:${JEWELRY}:${week}`);
  let brands = ringBrands(raw), brandsWeek = week, window = raw?.matrix?.window ?? null;
  let read = await kv.getJSON(`ringw1:${week}`);
  if (read && !read.says) read = null; // 예전 버전이 센 결과라 반지마다의 문장이 없다. 한 번 새로 받는다
  let retry = isSundayKst(now) ? TTL.late : TTL.fail; // 일요일은 하루 100건뿐이라 드물게 다시 부른다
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
  // 새 주의 답이 아직 없으면 다 모인 지난 주를 계속 보여 준다. 답은 왔는데 브랜드(다른 화면이 받는 raw)만 늦으면, 브랜드는 지난 주 것을 그 주와 함께 쓴다
  if (!whole) {
    const old = await peekRing(kv, week);
    if (live && old?.brands?.length) { brands = old.brands; brandsWeek = old.brands_week ?? old.week_start; window = old.window ?? null; }
    if ((old && !live) || (!brands.length && !read)) {
      await kv.putJSON('lock:ring', { until: now + retry * 1000 }, { ttl: retry });
      return old;
    }
  }
  const talk = read && { ...read.talk, question: { slug: RING_QUESTION, text: QUESTIONS[RING_QUESTION] } };
  const facts = await factsTo(kv, week, { [week]: read });
  const next = { week_start: week, window, brands, brands_week: brandsWeek, talk, rings: read && { answers: read.pair.answers, n: read.rings, by: read.by, says: read.says ?? {}, live, stale }, prev: await prevOf(kv, week), facts, whole };
  const kept = await stored(kv.putJSON(`${V}:${week}`, next, { ttl: ttlOf(next) }));
  // 한 시간만 두는 결과를 가리키면, 그 뒤에 지난 주 결과까지 찾지 못해 화면이 빈다
  if (kept && settled(next)) await kv.putJSON(`${V}:latest`, { week }, { ttl: TTL.latest });
  await kv.delete('lock:ring');
  return peekRing(kv, week);
}
