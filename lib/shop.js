// 결과 카드에 붙일 상품 사진·가격 (네이버 쇼핑 검색). GenRank.com 데이터와 섞지 않고 따로 저장·응답한다.
//
// KV 키
//   shop:{key}:{week}     { fetched_at, items: { [브랜드 id]: { query, search_url, product|null } } }  3일 보관
//   lock:shop:{key}       같은 카테고리를 동시에 받지 않게 / 실패 후 쉼
//   naver:cooldown        키 오류·호출 한도 때 언제까지 부르지 않을지
// 카테고리 하나에 카드 브랜드 수(최대 9)만큼 검색 → 8개 카테고리 모두 받아도 3일에 72건 남짓.
import { getGroups, ServiceError } from './service.js';
import { catalogEntry, isCatalogKey } from './catalog.js';
import { searchShop, pickProduct, shopQuery, shoppingSearchUrl } from './naver.js';

export const SHOP_TIMING = {
  ttl: 3 * 24 * 3600, // 초. 가격은 바뀌니 3일마다 다시 받음
  lock: 60, // 초
  failBackoff: 10 * 60, // 초
  authBackoff: 6 * 3600, // 초. 키가 틀렸으면 자주 두드리지 않음
  concurrency: 3,
};
export const SHOP_ATTRIBUTION = { text: '사진·가격: 네이버 쇼핑 검색 결과', url: 'https://shopping.naver.com' };

const unavailable = (reason, retryAfter = null) => ({ available: false, reason, retry_after: retryAfter, items: {}, attribution: SHOP_ATTRIBUTION });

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
  attribution: SHOP_ATTRIBUTION,
});

/** 카테고리 하나의 카드 브랜드별 상품. 네이버가 안 되면 available:false (결과 화면은 그대로 동작). */
export async function getShop(deps, key) {
  if (!isCatalogKey(key)) throw new ServiceError('UNKNOWN_CATEGORY', 404, '없는 선물 종류예요');
  const { kv, now } = deps;
  if (!deps.naver?.id || !deps.naver?.secret) return unavailable('NO_KEY');

  let groups;
  try {
    groups = await getGroups(deps, key); // 보통 캐시에서 바로 나옴
  } catch (e) {
    return unavailable(e.code ?? 'GROUPS', e.retryAfter ?? 30);
  }
  const week = groups.week_start;
  const ck = `shop:${key}:${week}`;
  const hit = await kv.getJSON(ck);
  if (hit) return present(hit, week, 'fresh');

  const cool = await kv.getJSON('naver:cooldown');
  if (cool && cool.until > now) return unavailable(cool.code, Math.ceil((cool.until - now) / 1000));
  const lock = await kv.getJSON(`lock:shop:${key}`);
  if (lock && lock.until > now) {
    return lock.failed ? unavailable(lock.failed, Math.ceil((lock.until - now) / 1000)) : present(null, week, 'pending');
  }
  await kv.putJSON(`lock:shop:${key}`, { until: now + SHOP_TIMING.lock * 1000 }, { ttl: SHOP_TIMING.lock });

  const hint = catalogEntry(key).shop ?? { q: '', cats: [] };
  const brands = brandsOf(groups);
  let fatal = null;
  const found = await pool(brands, SHOP_TIMING.concurrency, async (b) => {
    const query = shopQuery(b.name, hint.q);
    if (fatal) return { id: b.id, query, failed: true };
    try {
      const list = await searchShop(deps, query);
      return { id: b.id, query, product: pickProduct(list, b.name, hint.cats) };
    } catch (e) {
      if (['NO_KEY', 'NAVER_AUTH', 'NAVER_RATE'].includes(e.code)) fatal = e;
      return { id: b.id, query, failed: true };
    }
  });

  if (fatal) {
    const wait = fatal.code === 'NAVER_AUTH' ? SHOP_TIMING.authBackoff : SHOP_TIMING.failBackoff;
    await kv.putJSON('naver:cooldown', { until: now + wait * 1000, code: fatal.code }, { ttl: wait });
    await kv.delete(`lock:shop:${key}`);
    return unavailable(fatal.code, wait);
  }
  const failed = found.filter((f) => f.failed).length;
  if (brands.length && failed === brands.length) {
    await kv.putJSON(`lock:shop:${key}`, { until: now + SHOP_TIMING.failBackoff * 1000, failed: 'NAVER_DOWN' }, { ttl: SHOP_TIMING.failBackoff });
    return unavailable('NAVER_DOWN', SHOP_TIMING.failBackoff);
  }

  const items = {};
  for (const f of found) {
    items[f.id] = { query: f.query, search_url: shoppingSearchUrl(f.query), product: f.failed ? null : f.product };
  }
  const entry = { fetched_at: now, items };
  // 일부만 실패했으면 짧게 두고 다시 받음
  await kv.putJSON(ck, entry, { ttl: failed ? SHOP_TIMING.failBackoff : SHOP_TIMING.ttl });
  await kv.delete(`lock:shop:${key}`);
  return present(entry, week, 'fresh');
}
