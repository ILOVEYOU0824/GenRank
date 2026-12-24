// 결과 카드에 붙일 브랜드 사진 (카카오 이미지 검색). GenRank.com 데이터와 섞지 않고 따로 저장·응답한다.
//
// 정확도: 사진마다 실린 쇼핑몰 상품 페이지의 상품 이름을 읽어, 브랜드 이름과 선물 종류 낱말이 둘 다 들어 있을 때만 쓴다
// (lib/verify.js). 통과한 사진이 없으면 그 카드는 사진 없이 둔다.
//
// KV 키
//   img12:{key}:{week}     { fetched_at, items: { [브랜드 id]: { query, photo|null } }, todo: [브랜드 id...] }  다 받으면 3일 보관
//   alias:{브랜드 id}      GenRank.com 브랜드의 다른 이름 (검사용). 30일 보관
//   cap:alias:{day}       다른 이름을 GenRank.com에 묻는 하루 횟수 (API 한도 보호)
//   lock:img:{key}        같은 카테고리를 동시에 받지 않게 / 실패 후 쉼
//   kakao:cooldown        키 오류·호출 한도 때 언제까지 부르지 않을지
//
// Cloudflare 함수 한 번에 바깥 호출을 50번까지만 할 수 있어서, 한 요청에 브랜드 BATCH개씩만 처리하고
// 나머지는 todo로 남겨 다음 요청(화면이 2.5초마다 다시 물음)에서 이어서 한다.
import { getGroups, ServiceError, withoutHidden } from './service.js';
import { photoSources } from './photo-sources.js';
import { catalogEntry, isCatalogKey } from './catalog.js';
import { callGenRank, kstDay } from './genrank.js';
import { searchImages, photoCandidates, toPhoto, fetchPage } from './kakao.js';
import { shopQuery, mainName } from './naver.js';
import { PICKED_PHOTOS } from './brand-photos.js';
import { titleOf, titleMatches, brandKeys, norm, NEG_TECH, NEG_KIND } from './verify.js';

export const IMG_TIMING = {
  ttl: 3 * 24 * 3600, // 초
  partialTtl: 3600, // 초. 다 못 받았을 때
  lock: 40, // 초
  failBackoff: 10 * 60, // 초
  authBackoff: 6 * 3600, // 초. 키가 틀렸으면 자주 두드리지 않음
  aliasTtl: 30 * 24 * 3600, // 초
  batch: 3, // 한 요청에 처리할 브랜드 수 (브랜드당 바깥 호출 최대 1 + 2 + pages)
  pages: 4, // 브랜드 하나에 읽어 볼 상품 페이지 수
};
// 다른 이름을 GenRank.com에 묻는 하루 상한 (일요일은 API 한도가 하루 100건이라 조금만)
export const ALIAS_CAP = { weekday: 400, sunday: 10 }; // 브랜드 다른 이름은 30일 보관이라 처음 한 번만 많이 씀
export const IMG_ATTRIBUTION = { text: '사진: 카카오 이미지 검색 결과', url: 'https://search.daum.net' };
const VERSION = 'img12';

const off = (reason, retryAfter = null) => ({ available: false, reason, retry_after: retryAfter, items: {}, attribution: IMG_ATTRIBUTION });
const isSundayKst = (now) => new Date(now + 9 * 3600_000).getUTCDay() === 0;

function brandsOf(groups) {
  const seen = new Map();
  for (const c of [...groups.safe, ...groups.rising, ...groups.hidden]) if (!seen.has(c.id)) seen.set(c.id, c.name);
  return [...seen].map(([id, name]) => ({ id, name }));
}

const present = (entry, week, state) => ({
  available: true,
  state, // fresh | pending
  week_start: week,
  fetched_at: entry ? new Date(entry.fetched_at).toISOString() : null,
  items: entry?.items ?? {},
  attribution: IMG_ATTRIBUTION,
});

/** 브랜드의 다른 이름. 캐시 → 하루 상한 안에서 GenRank.com → 안 되면 빈 목록 */
async function aliasesOf(deps, id) {
  const { kv, now } = deps;
  const hit = await kv.getJSON(`alias:${id}`);
  if (hit) return hit.aliases ?? [];
  const capKey = `cap:alias:${kstDay(now)}`;
  const used = (await kv.getJSON(capKey))?.n ?? 0;
  if (used >= (isSundayKst(now) ? ALIAS_CAP.sunday : ALIAS_CAP.weekday)) return [];
  await kv.putJSON(capKey, { n: used + 1 }, { ttl: 2 * 24 * 3600 });
  try {
    const { body } = await callGenRank(deps, 'entity', { key: id });
    const aliases = (body?.entity?.aliases ?? []).filter((a) => typeof a === 'string').slice(0, 20);
    await kv.putJSON(`alias:${id}`, { aliases }, { ttl: IMG_TIMING.aliasTtl });
    return aliases;
  } catch {
    return []; // 쉬는 중·오류면 이름만으로 검사
  }
}

/** 브랜드 하나: 검색 → 검사할 수 있는 후보 → 상품 이름 검사를 통과한 첫 사진 */
async function findPhoto(deps, b, cat) {
  const fetchImpl = deps.fetch ?? fetch;
  const brand = brandKeys([b.name, ...(await aliasesOf(deps, b.id))]);
  // 이름이 곧 상품이면("WH-1000XM6", "페리페라 잉크 무드 글로이 틴트") 브랜드 이름만 맞으면 그 상품으로 본다
  // 첫 낱말(브랜드) 뒤 낱말에서만 본다: "수면공감"의 '수면'은 브랜드 이름일 뿐
  const rest = mainName(b.name).split(/\s+/).slice(1).map(norm);
  const named = /\d/.test(mainName(b.name)) || rest.some((t) => cat.words.some((w) => t.endsWith(norm(w))));
  const kind = { words: cat.words, neg: [...(cat.tech ? NEG_TECH : []), ...(NEG_KIND[cat.slug] ?? [])], needWord: !named };
  const queries = [...new Set([shopQuery(b.name, cat.shop ?? ''), mainName(b.name)])];
  let pages = 0;
  for (const query of queries) {
    const cands = photoCandidates(await searchImages(deps, query)); // 키 오류 등은 위로 던짐
    for (const d of cands) {
      if (pages >= IMG_TIMING.pages) return { query: queries[0], photo: null };
      pages++;
      let title = '';
      try { title = titleOf(await fetchPage(fetchImpl, d.doc_url)); } catch { continue; }
      if (titleMatches(title, brand, kind)) return { query, photo: toPhoto(d, title) };
    }
  }
  return { query: queries[0], photo: null };
}

/**
 * 카테고리 하나의 카드 브랜드별 사진. 검사를 통과한 쇼핑몰 사진이 먼저, 없으면 직접 고른 사진(lib/brand-photos.js).
 * 둘 다 없으면 available:false (결과 화면은 그대로 동작).
 */
export async function getImages(deps, key) {
  return withPicked(key, await findImages(deps, key), deps.picked);
}

/**
 * 결과 화면 결론 카드(1위 브랜드)의 사진 주소. HTML에 '미리 받기'로 적어 사진이 바로 뜨게 한다.
 * 저장된 것만 읽고 바깥은 부르지 않는다. 없거나 읽기에 실패하면 null (화면이 원래대로 받아 옴)
 */
export async function heroPhoto(kv, key, picked = PICKED_PHOTOS) {
  try {
    const week = (await kv.getJSON(`groups:${key}:latest`))?.week_start;
    if (!week) return null;
    const [groups, images] = await Promise.all([kv.getJSON(`groups:${key}:${week}`), kv.getJSON(`${VERSION}:${key}:${week}`)]);
    const top = groups ? withoutHidden(key, groups).safe[0] : null;
    if (!top) return null;
    return photoSources(images?.items?.[top.id]?.photo ?? picked[key]?.[top.id])[0] ?? null;
  } catch {
    return null;
  }
}

// 직접 고른 사진은 바깥 호출 없이 붙는다. 카카오가 꺼져 있어도 보여 준다
export function withPicked(key, r, table = PICKED_PHOTOS) {
  const picked = table[key];
  if (!picked) return r;
  const items = { ...r.items };
  for (const [id, photo] of Object.entries(picked)) if (!items[id]?.photo) items[id] = { query: null, photo };
  if (r.available) return { ...r, items };
  return { available: true, state: 'fresh', week_start: null, fetched_at: null, items, attribution: r.attribution, kakao: r.reason };
}

async function findImages(deps, key) {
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
  const ck = `${VERSION}:${key}:${week}`;
  const brands = brandsOf(groups);
  let entry = await kv.getJSON(ck);
  if (entry && !entry.todo?.length) return present(entry, week, 'fresh');

  const cool = await kv.getJSON('kakao:cooldown');
  if (cool && cool.until > now) return off(cool.code, Math.ceil((cool.until - now) / 1000));
  const lock = await kv.getJSON(`lock:img:${key}`);
  if (lock && lock.until > now) {
    return lock.failed ? off(lock.failed, Math.ceil((lock.until - now) / 1000)) : present(entry, week, 'pending');
  }
  await kv.putJSON(`lock:img:${key}`, { until: now + IMG_TIMING.lock * 1000 }, { ttl: IMG_TIMING.lock });

  entry ??= { fetched_at: now, items: {}, todo: brands.map((b) => b.id) };
  const cat = catalogEntry(key);
  const batch = brands.filter((b) => entry.todo.includes(b.id)).slice(0, IMG_TIMING.batch);
  let fatal = null;
  const found = await Promise.all(batch.map(async (b) => {
    try {
      return { id: b.id, ...(await findPhoto(deps, b, cat)) };
    } catch (e) {
      if (['NO_KEY', 'KAKAO_AUTH', 'KAKAO_RATE'].includes(e.code)) fatal = e;
      return { id: b.id, failed: true };
    }
  }));

  if (fatal) {
    const wait = fatal.code === 'KAKAO_AUTH' ? IMG_TIMING.authBackoff : IMG_TIMING.failBackoff;
    await kv.putJSON('kakao:cooldown', { until: now + wait * 1000, code: fatal.code }, { ttl: wait });
    await kv.delete(`lock:img:${key}`);
    return off(fatal.code, wait);
  }
  if (batch.length && found.every((f) => f.failed)) {
    await kv.putJSON(`lock:img:${key}`, { until: now + IMG_TIMING.failBackoff * 1000, failed: 'KAKAO_DOWN' }, { ttl: IMG_TIMING.failBackoff });
    return off('KAKAO_DOWN', IMG_TIMING.failBackoff);
  }

  for (const f of found) {
    if (f.failed) continue; // 이번에 실패한 브랜드는 todo에 남겨 다음에 다시
    entry.items[f.id] = { query: f.query, photo: f.photo };
    entry.todo = entry.todo.filter((id) => id !== f.id);
  }
  // 이번 주 카드에 없는 브랜드는 할 일에서 뺀다
  entry.todo = entry.todo.filter((id) => brands.some((b) => b.id === id));
  const done = !entry.todo.length;
  await kv.putJSON(ck, entry, { ttl: done ? IMG_TIMING.ttl : IMG_TIMING.partialTtl });
  await kv.delete(`lock:img:${key}`);
  return present(entry, week, done ? 'fresh' : 'pending');
}
