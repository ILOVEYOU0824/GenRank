// 직접 입력한 선물로 GenRank.com 상품 카테고리를 찾는다.
//
// KV 키
//   cats:list            { fetched_at, items: [{ key, name_ko, name_en, level, parent_key, brands, questions }] }  상품 카테고리 전체, 7일마다 새로
//   q:{검색어}            { at, items }   GenRank.com 검색(/categories?q=) 결과, 7일 보관 (결과가 없어도 저장)
//   cap:q:{날짜}          그날 GenRank.com 검색을 몇 번 했는지
//   cap:new:{날짜}        그날 처음 연 카테고리(세 묶음 계산) 수 → service.js
// 목록 안에서 먼저 이름으로 맞춰 보고, 없을 때만 GenRank.com 검색을 쓴다.
import { callGenRank, kstDay } from './genrank.js';
import { CATALOG, isCatalogKey, isKeyFormat, catalogEntry } from './catalog.js';

const DAY = 24 * 3600_000;
export const CAT_TIMING = { listTtl: 7 * DAY, queryTtl: 7 * 24 * 3600, minBrands: 10 };
// 일요일(KST)은 GenRank.com 한도가 하루 100건이라 훨씬 적게
export const DAILY_CAP = {
  search: (now) => (isSundayKst(now) ? 15 : 150),
  newCategory: (now) => (isSundayKst(now) ? 8 : 120),
};
export const isSundayKst = (now) => new Date(now + 9 * 3600_000).getUTCDay() === 0;

const norm = (s) => String(s ?? '').toLowerCase().normalize('NFC').replace(/[^0-9a-z\u3131-\u318e\uac00-\ud7a3]/g, '');
export const cleanQuery = (q) => String(q ?? '').normalize('NFC').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 30);

const slim = (c) => ({
  key: c.key, name_ko: c.name_ko, name_en: c.name_en ?? null, level: c.level, parent_key: c.parent_key ?? null,
  brands: c.brands ?? 0, questions: c.questions ?? 0,
});

/** 상품 카테고리 목록 (7일 캐시, 못 받으면 예전 목록, 그것도 없으면 null) */
export async function categoryList(deps) {
  const { kv, now } = deps;
  const st = await kv.getJSON('cats:list');
  if (st && now - st.fetched_at < CAT_TIMING.listTtl) return st.items;
  try {
    const { body } = await callGenRank(deps, 'categories', { params: { limit: 1000 } });
    const items = (body.categories ?? []).filter((c) => isKeyFormat(c.key)).map(slim);
    if (items.length) {
      await kv.putJSON('cats:list', { fetched_at: now, items });
      return items;
    }
  } catch { /* 아래에서 예전 목록 */ }
  if (st) await kv.putJSON('cats:list', { ...st, fetched_at: now - CAT_TIMING.listTtl + 3600_000 }); // 1시간 뒤 다시 시도
  return st?.items ?? null;
}

/** 이 key로 세 묶음을 계산해도 되나: 준비된 8개이거나, GenRank.com 상품 카테고리 목록에 있는 것 */
export async function categoryInfo(deps, key) {
  if (isCatalogKey(key)) {
    const c = catalogEntry(key);
    return { key, name_ko: c.label, label: c.label, hint: c.hint, shop: c.shop, slug: c.slug, curated: true };
  }
  if (!isKeyFormat(key)) return null;
  const list = await categoryList(deps);
  const c = list?.find((x) => x.key === key);
  if (!c) return null;
  return { key, name_ko: c.name_ko, label: c.name_ko, hint: parentName(list, c), shop: null, slug: key, curated: false };
}

const parentName = (list, c) => list.find((x) => x.key === c.parent_key)?.name_ko ?? '';

function present(list, c, match) {
  const cur = CATALOG.find((x) => x.key === c.key);
  return {
    key: c.key,
    href: `/c/${cur ? cur.slug : c.key}`,
    label: cur ? cur.label : c.name_ko,
    parent: parentName(list, c),
    brands: c.brands,
    match,
  };
}

// 카테고리 이름과 다르게 부르는 흔한 선물 낱말 → 이름에 들어 있는 말 (GenRank.com 목록에서 확인한 이름만)
const ALIASES = {
  안마기: '마사지', 안마의자: '마사지', 마사지기: '마사지', 마사지건: '마사지',
  이어폰: '오디오', 에어팟: '오디오', 헤드셋: '오디오', 스피커: '오디오',
  텀블러: '드링크웨어', 머그컵: '드링크웨어', 컵: '드링크웨어',
  레고: '장난감', 피규어: '인형', 립스틱: '립', 틴트: '립', 화장품: '스킨케어',
  지갑: '지갑', 가방: '핸드백', 운동화: '스니커즈', 스마트워치: '웨어러블', 애플워치: '웨어러블',
};

/** 목록 안에서 이름으로 맞춰 보기. 점수 높은 순. */
export function matchLocal(list, q) {
  const raw = norm(q);
  const alias = Object.entries(ALIASES).find(([w]) => raw.endsWith(norm(w)));
  const nq = alias ? norm(alias[1]) : raw;
  if (nq.length < 1) return [];
  const out = [];
  for (const c of list) {
    if (!isKeyFormat(c.key) || c.brands < CAT_TIMING.minBrands) continue;
    const parts = [c.name_ko, ...String(c.name_ko).split(/\s*(?:및|,|·|\/)\s*/)].map(norm).filter(Boolean);
    const en = norm(c.name_en);
    let score = 0;
    for (const p of parts) {
      if (p === nq) score = Math.max(score, 100);
      else if (p.includes(nq) && nq.length >= 2) score = Math.max(score, 80);
      else if (nq.includes(p) && p.length >= 2) score = Math.max(score, 70);
    }
    if (!score && en && nq.length >= 3 && en.includes(nq)) score = 60;
    if (!score) continue;
    out.push({ c, score: score + (c.level >= 3 ? 5 : 0) + Math.min(4, c.brands / 200) });
  }
  return out.sort((a, b) => b.score - a.score).map((x) => x.c);
}

async function bump(kv, key, ttl = 2 * 24 * 3600) {
  const n = ((await kv.getJSON(key)) ?? 0) + 1;
  await kv.putJSON(key, n, { ttl });
  return n;
}

/**
 * 입력한 선물 → 상품 카테고리 후보 (최대 8개).
 * @returns {{ query, source: 'list'|'search'|'none', items, reason? }}
 */
export async function searchCategories(deps, raw) {
  const { kv, now } = deps;
  const query = cleanQuery(raw);
  if (norm(query).length < 1) return { query, source: 'none', items: [], reason: 'EMPTY' };

  const list = await categoryList(deps);
  if (!list) {
    // 목록을 못 받았으면 준비된 8개 안에서만
    const local = CATALOG.filter((c) => norm(c.label).includes(norm(query)) || norm(query).includes(norm(c.label)));
    return { query, source: 'list', items: local.map((c) => ({ key: c.key, href: `/c/${c.slug}`, label: c.label, parent: '', brands: null, match: 'name' })), reason: 'NO_LIST' };
  }

  const local = matchLocal(list, query).slice(0, 8);
  if (local.length) return { query, source: 'list', items: local.map((c) => present(list, c, 'name')) };

  // 이름에 없으면 GenRank.com 검색 (질문 문장까지 찾아 줌). 같은 검색어는 7일 동안 저장해 둔 답
  if (norm(query).length < 2) return { query, source: 'none', items: [] };
  const ck = `q:${norm(query)}`;
  let hit = await kv.getJSON(ck);
  if (!hit) {
    const day = kstDay(now);
    const used = (await kv.getJSON(`cap:q:${day}`)) ?? 0;
    if (used >= DAILY_CAP.search(now)) return { query, source: 'none', items: [], reason: 'DAILY_CAP' };
    await bump(kv, `cap:q:${day}`);
    try {
      const { body } = await callGenRank(deps, 'categories', { params: { q: query, limit: 30 } });
      const byKey = new Map(list.map((c) => [c.key, c]));
      const items = (body.categories ?? [])
        .filter((c) => byKey.has(c.key) && byKey.get(c.key).brands >= CAT_TIMING.minBrands)
        .map((c) => ({ key: c.key, kind: c.match?.kind ?? 'question', score: c.match?.score ?? 0 }));
      hit = { at: now, items };
      await kv.putJSON(ck, hit, { ttl: CAT_TIMING.queryTtl });
    } catch (e) {
      return { query, source: 'none', items: [], reason: e.code ?? 'SEARCH_FAILED' };
    }
  }
  const byKey = new Map(list.map((c) => [c.key, c]));
  const items = hit.items.filter((x) => byKey.has(x.key)).slice(0, 8).map((x) => present(list, byKey.get(x.key), x.kind));
  return { query, source: items.length ? 'search' : 'none', items };
}

/** 처음 여는(캐시에 없는) 비큐레이션 카테고리 하루 상한. 넘으면 false */
export async function takeNewCategorySlot(deps) {
  const { kv, now } = deps;
  const key = `cap:new:${kstDay(now)}`;
  const used = (await kv.getJSON(key)) ?? 0;
  if (used >= DAILY_CAP.newCategory(now)) return false;
  await bump(kv, key);
  return true;
}
