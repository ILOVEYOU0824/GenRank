// 첫 화면(빼 둔 반지)에 쓰는 이번 주 데이터.
//   brands  AI가 주얼리 답에서 많이 꺼낸 브랜드. 저장해 둔 raw:{주얼리}:{week}의 matrix만 읽는다
//   talk    '선물하기 좋은 주얼리는?'에 이번 주 AI들이 반지 호수를 뭐라고 했는지. GenRank.com 1건, 주 1번
// KV: ring1:{week} 8일(덜 받았으면 1시간), ring1:latest, lock:ring
import { callGenRank } from './genrank.js';
import { latestWeek } from './service.js';
import { NOT_A_GIFT } from './groups.js';
import { readAnswer } from './ring-answers.js';
import { JEWELRY, RING_QUESTION } from './ring-question.js';
import { tableOf } from './ring.js';

const V = 'ring1';
const TTL = { whole: 8 * 24 * 3600, part: 3600, lock: 30, fail: 600, latest: 30 * 24 * 3600 };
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
    answers: rows.length, need: n('need'), how: n('how'), measure: n('measure'),
    lines: rows.filter((r) => r.line).map(({ ai, line }) => ({ ai, line: line.length > 90 ? `${line.slice(0, 90)}…` : line })).slice(0, 4),
  };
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
    const { body } = await callGenRank(deps, 'qresults', { params: { slugs: RING_QUESTION } });
    talk = ringTalk(body?.results?.[0]);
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
  await kv.putJSON(`${V}:${week}`, { week_start: week, window: raw?.matrix?.window ?? null, brands, talk, whole }, { ttl: whole ? TTL.whole : TTL.part });
  if (whole) await kv.putJSON(`${V}:latest`, { week }, { ttl: TTL.latest });
  await kv.delete('lock:ring');
  return peekRing(kv, week);
}
