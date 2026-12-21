// 결과 카드에 붙일 브랜드 사진 (카카오 이미지 검색). GenRank.com 데이터와 섞지 않고 따로 저장·응답한다.
//
// KV 키
//   img3:{key}:{week}     { fetched_at, items: { [브랜드 id]: { query, photo|null } } }  3일 보관 (3: 후보 80장·정사각형 우선)
//   lock:img:{key}        같은 카테고리를 동시에 받지 않게 / 실패 후 쉼
//   kakao:cooldown        키 오류·호출 한도 때 언제까지 부르지 않을지
// 카테고리 하나에 카드 브랜드 수(최대 9)만큼 검색, 누가 그 결과 화면을 열었을 때만 → 43개를 다 열어도 3일에 400건 남짓.
import { getGroups, ServiceError } from './service.js';
import { catalogEntry, isCatalogKey } from './catalog.js';
import { searchImages, pickImage } from './kakao.js';
import { shopQuery } from './naver.js';

export const IMG_TIMING = {
  ttl: 3 * 24 * 3600, // 초
  lock: 60, // 초
  failBackoff: 10 * 60, // 초
  authBackoff: 6 * 3600, // 초. 키가 틀렸으면 자주 두드리지 않음
  concurrency: 3,
};
export const IMG_ATTRIBUTION = { text: '사진: 카카오 이미지 검색 결과', url: 'https://search.daum.net' };

const off = (reason, retryAfter = null) => ({ available: false, reason, retry_after: retryAfter, items: {}, attribution: IMG_ATTRIBUTION });

function brandsOf(groups) {
  const seen = new Map();
  for (const c of [...groups.safe, ...groups.rising, ...groups.hidden]) if (!seen.has(c.id)) seen.set(c.id, c.name);
  return [...seen].map(([id, name]) => ({ id, name }));
}

async function pool(list, n, fn) {
  const out = new Array(list.length);
  let i = 0;
  const run = async () => { while (i < list.length) { const k = i++; out[k] = await fn(list[k]); } };
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, run));
  return out;
}

const present = (entry, week, state) => ({
  available: true,
  state, // fresh | pending
  week_start: week,
  fetched_at: entry ? new Date(entry.fetched_at).toISOString() : null,
  items: entry?.items ?? {},
  attribution: IMG_ATTRIBUTION,
});

/** 카테고리 하나의 카드 브랜드별 사진. 카카오가 안 되면 available:false (결과 화면은 그대로 동작). */
export async function getImages(deps, key) {
  if (!isCatalogKey(key)) throw new ServiceError('UNKNOWN_CATEGORY', 404, '없는 선물 종류예요');
  const { kv, now } = deps;
  if (!deps.kakaoKey) return off('NO_KEY');

  let groups;
  try {
    groups = await getGroups(deps, key); // 보통 캐시에서 바로 나옴
  } catch (e) {
    return off(e.code ?? 'GROUPS', e.retryAfter ?? 30);
  }
  const week = groups.week_start;
  const ck = `img3:${key}:${week}`;
  const hit = await kv.getJSON(ck);
  if (hit) return present(hit, week, 'fresh');

  const cool = await kv.getJSON('kakao:cooldown');
  if (cool && cool.until > now) return off(cool.code, Math.ceil((cool.until - now) / 1000));
  const lock = await kv.getJSON(`lock:img:${key}`);
  if (lock && lock.until > now) {
    return lock.failed ? off(lock.failed, Math.ceil((lock.until - now) / 1000)) : present(null, week, 'pending');
  }
  await kv.putJSON(`lock:img:${key}`, { until: now + IMG_TIMING.lock * 1000 }, { ttl: IMG_TIMING.lock });

  const hint = catalogEntry(key).shop ?? '';
  const brands = brandsOf(groups);
  let fatal = null;
  const found = await pool(brands, IMG_TIMING.concurrency, async (b) => {
    const query = shopQuery(b.name, hint);
    if (fatal) return { id: b.id, query, failed: true };
    try {
      return { id: b.id, query, photo: pickImage(await searchImages(deps, query)) };
    } catch (e) {
      if (['NO_KEY', 'KAKAO_AUTH', 'KAKAO_RATE'].includes(e.code)) fatal = e;
      return { id: b.id, query, failed: true };
    }
  });

  if (fatal) {
    const wait = fatal.code === 'KAKAO_AUTH' ? IMG_TIMING.authBackoff : IMG_TIMING.failBackoff;
    await kv.putJSON('kakao:cooldown', { until: now + wait * 1000, code: fatal.code }, { ttl: wait });
    await kv.delete(`lock:img:${key}`);
    return off(fatal.code, wait);
  }
  const failed = found.filter((f) => f.failed).length;
  if (brands.length && failed === brands.length) {
    await kv.putJSON(`lock:img:${key}`, { until: now + IMG_TIMING.failBackoff * 1000, failed: 'KAKAO_DOWN' }, { ttl: IMG_TIMING.failBackoff });
    return off('KAKAO_DOWN', IMG_TIMING.failBackoff);
  }

  const items = {};
  for (const f of found) items[f.id] = { query: f.query, photo: f.failed ? null : f.photo };
  const entry = { fetched_at: now, items };
  // 일부만 실패했으면 짧게 두고 다시 받음
  await kv.putJSON(ck, entry, { ttl: failed ? IMG_TIMING.failBackoff : IMG_TIMING.ttl });
  await kv.delete(`lock:img:${key}`);
  return present(entry, week, 'fresh');
}
