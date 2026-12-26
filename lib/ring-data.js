// 첫 화면(빼 둔 반지)에 쓰는 이번 주 데이터.
//   brands  AI가 주얼리 답에서 많이 꺼낸 브랜드. 저장해 둔 raw:{주얼리}:{week}의 matrix만 읽는다
//   talk    '선물하기 좋은 주얼리는?'에 이번 주 AI들이 반지 호수를 뭐라고 했는지
//   facts   66편·132편 합계(lib/ring-facts.js)에, 그 뒤 새로 측정된 주의 답을 같은 규칙으로 세어 더한 값
// 질문 셋을 주 1번만 받는다 (GenRank.com 3건)
// KV: ring1:{week} 8일(덜 받았으면 1시간), ring1:latest, lock:ring, ringc:{week} 그 주에 센 수(400일)
import { callGenRank } from './genrank.js';
import { latestWeek } from './service.js';
import { NOT_A_GIFT } from './groups.js';
import { readAnswer, readPair } from './ring-answers.js';
import { RING_FACTS } from './ring-facts.js';
import { JEWELRY, PAIR_QUESTIONS, RING_QUESTION } from './ring-question.js';
import { tableOf } from './ring.js';

const V = 'ring1';
const TTL = { whole: 8 * 24 * 3600, part: 3600, lock: 30, fail: 600, latest: 30 * 24 * 3600, count: 400 * 24 * 3600 };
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

export function ringTalk(result) {
  const names = new Map((result?.models ?? []).map((m) => [m.model_id, m.name]));
  const rows = (result?.responses ?? []).filter((r) => r.response_text).map((r) => ({ ai: names.get(r.model_id) ?? r.model_id, ...readAnswer(r.response_text) }));
  if (!rows.length) return null;
  const n = (k) => rows.filter((r) => r[k]).length;
  return {
    week_start: result.week_start, question: { slug: result.question?.slug, text: result.question?.text },
    answers: rows.length, need: n('need'), away: n('away'), how: n('how'), measure: n('measure'),
    lines: rows.filter((r) => r.line).map(({ ai, line }) => ({ ai, line: line.length > 90 ? `${line.slice(0, 90)}…` : line })).slice(0, 4),
  };
}

/** 커플링·웨딩 밴드 답에서 러브와 트리니티를 함께 권한 답 */
export function ringPairs(results) {
  const rows = results.flatMap((r) => (r?.responses ?? []).filter((x) => x.response_text).map((x) => readPair(x.response_text)));
  return { answers: rows.length, both: rows.filter((r) => r.pair).length, warn: rows.filter((r) => r.warn).length };
}

/** 미리 세어 둔 합계 + 그 뒤에 센 주. weeks = [{ week, talk, pair }] */
export function addFacts(base, weeks) {
  const out = { ...base, pair: { ...base.pair } };
  for (const w of weeks.filter((x) => x?.week > base.to).sort((a, b) => (a.week < b.week ? -1 : 1))) {
    for (const k of ['answers', 'need', 'away', 'how', 'measure']) out[k] += w.talk[k];
    for (const k of ['answers', 'both', 'warn']) out.pair[k] += w.pair[k];
    out.weeks += 1;
    out.to = w.week;
  }
  return out;
}
async function factsUntil(kv, week) {
  const list = [];
  for (let t = Date.parse(RING_FACTS.to) + 7 * 86400_000; t <= Date.parse(week); t += 7 * 86400_000) list.push(new Date(t).toISOString().slice(0, 10));
  return addFacts(RING_FACTS, await Promise.all(list.map((w) => kv.getJSON(`ringc:${w}`))));
}

/** 저장된 것만 읽는다 (첫 HTML용) */
export async function peekRing(kv, week = null) {
  const now = week ?? (await kv.getJSON('runs:state'))?.week_start;
  const hit = now ? await kv.getJSON(`${V}:${now}`) : null;
  if (hit) return { ...hit, state: hit.whole ? 'fresh' : 'partial' };
  const ptr = await kv.getJSON(`${V}:latest`);
  const old = ptr ? await kv.getJSON(`${V}:${ptr.week}`) : null;
  return old ? { ...old, state: 'stale' } : null;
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
  let talk = null;
  try {
    const { body } = await callGenRank(deps, 'qresults', { params: { slugs: [RING_QUESTION, ...PAIR_QUESTIONS.map((q) => q.slug)].join(',') } });
    const [first, ...pairs] = body?.results ?? [];
    talk = ringTalk(first);
    // 세 질문이 모두 이번 주 답일 때만 합계에 더한다
    if (talk && pairs.length === PAIR_QUESTIONS.length && [first, ...pairs].every((r) => r?.week_start === week)) {
      const { answers, need, away, how, measure } = talk;
      await kv.putJSON(`ringc:${week}`, { week, talk: { answers, need, away, how, measure }, pair: ringPairs(pairs) }, { ttl: TTL.count });
    }
  } catch { /* 답을 못 받아도 브랜드는 보여 준다 */ }
  if (!brands.length && !talk) {
    await kv.putJSON('lock:ring', { until: now + TTL.fail * 1000 }, { ttl: TTL.fail });
    return peekRing(kv, week);
  }
  const whole = brands.length > 0 && !!talk;
  // 새 주가 덜 모였으면 다 모인 지난 주를 계속 보여 준다
  if (!whole) {
    const ptr = await kv.getJSON(`${V}:latest`);
    if (ptr && (await kv.getJSON(`${V}:${ptr.week}`))) {
      await kv.putJSON('lock:ring', { until: now + TTL.fail * 1000 }, { ttl: TTL.fail });
      return peekRing(kv, week);
    }
  }
  await kv.putJSON(`${V}:${week}`, { week_start: week, window: raw?.matrix?.window ?? null, brands, talk, facts: await factsUntil(kv, week), whole }, { ttl: whole ? TTL.whole : TTL.part });
  if (whole) await kv.putJSON(`${V}:latest`, { week }, { ttl: TTL.latest });
  await kv.delete('lock:ring');
  return peekRing(kv, week);
}
