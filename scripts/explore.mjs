// 데이터 탐색용 스크립트 (1단계). API 호출 수를 세고, 응답은 scripts/samples/ 에 저장한다.
//   node scripts/explore.mjs base            → /runs, /models, /categories 전체 목록
//   node scripts/explore.mjs find 선물 와인   → /categories?q= 검색
//   node scripts/explore.mjs cat <key> ...    → rankings, history, matrix, graph
//   node scripts/explore.mjs summary          → 저장된 샘플로 표 출력 (API 호출 없음)
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SAMPLES = join(ROOT, 'scripts', 'samples');
const COUNTER = join(SAMPLES, '_calls.json');
const BASE = 'https://www.genrank.com/api/v2';
const CALL_BUDGET = 40;
mkdirSync(SAMPLES, { recursive: true });

function loadKey() {
  const text = readFileSync(join(ROOT, '.dev.vars'), 'utf8');
  const line = text.split(/\r?\n/).find((l) => l.startsWith('GENRANK_API_KEY='));
  if (!line) throw new Error('.dev.vars 에 GENRANK_API_KEY 가 없습니다');
  return line.slice('GENRANK_API_KEY='.length).trim();
}

const counter = existsSync(COUNTER) ? JSON.parse(readFileSync(COUNTER, 'utf8')) : { calls: 0 };
const safeName = (s) => s.replace(/[^\w가-힣.-]+/g, '_').slice(0, 120);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(path, params = {}, name) {
  if (counter.calls >= CALL_BUDGET) throw new Error(`호출 예산 ${CALL_BUDGET}건을 다 썼습니다`);
  const url = new URL(BASE + path);
  url.searchParams.set('language', 'ko');
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  counter.calls += 1;
  writeFileSync(COUNTER, JSON.stringify(counter));
  const res = await fetch(url, { headers: { Authorization: `Bearer ${loadKey()}` } });
  const body = await res.json().catch(() => null);
  const h = (n) => res.headers.get(n);
  console.log(
    `[${counter.calls}/${CALL_BUDGET}] ${res.status} ${path}${url.search.replace(/language=ko&?/, '')}` +
      ` | 분 ${h('x-ratelimit-remaining')}/${h('x-ratelimit-limit')} 일 ${h('x-quota-remaining')}/${h('x-quota-limit')}` +
      (h('x-genrank-stale') ? ` | STALE ${h('x-genrank-stale')}` : ''),
  );
  if (res.status === 429) {
    const wait = Number(h('retry-after') || 60);
    console.log(`  429 ${body?.code}: ${wait}초 기다린 뒤 다시 실행하세요`);
    process.exit(1);
  }
  writeFileSync(join(SAMPLES, safeName(name) + '.json'), JSON.stringify({ status: res.status, body }, null, 2));
  return { status: res.status, body };
}

const read = (name) => {
  const p = join(SAMPLES, safeName(name) + '.json');
  return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null;
};

const [mode, ...args] = process.argv.slice(2);

if (mode === 'base') {
  await get('/runs', { weeks: 8 }, 'runs');
  await get('/models', {}, 'models');
  await get('/categories', { limit: 1000 }, 'categories_all');
} else if (mode === 'find') {
  for (const q of args) await get('/categories', { q, limit: 30 }, `find_${q}`);
} else if (mode === 'cat') {
  for (const key of args) {
    await get(`/categories/${key}/rankings`, { limit: 100 }, `${key}__rankings`);
    await get(`/categories/${key}/history`, { weeks: 26, top: 20 }, `${key}__history`);
    await get(`/categories/${key}/matrix`, { limit: 30 }, `${key}__matrix`);
    await get(`/categories/${key}/graph`, { nodes: 50, min_answers: 1 }, `${key}__graph`);
    await sleep(500);
  }
} else if (mode === 'summary') {
  const keys = [...new Set(readdirSync(SAMPLES).filter((f) => f.includes('__')).map((f) => f.split('__')[0]))];
  const all = read('categories_all')?.body?.categories ?? [];
  const rows = keys.map((key) => {
    const cat = all.find((c) => c.key === key);
    const r = read(`${key}__rankings`)?.body;
    const h = read(`${key}__history`)?.body;
    const m = read(`${key}__matrix`)?.body;
    const g = read(`${key}__graph`)?.body;
    const surfacesWithMentions = m?.surfaces?.filter((s) =>
      m.rows.some((row) => row.cells.find((c) => c.model_id === s.model_id)?.mentions > 0),
    ).length;
    return {
      key,
      이름: cat?.name_ko ?? r?.category?.name_ko,
      브랜드수: cat?.brands,
      질문수: cat?.questions,
      순위행: r?.rankings?.length ?? 0,
      이번주: r?.week_start,
      prev있음: r?.rankings?.filter((x) => x.previous_rank != null).length ?? 0,
      history주: h?.weeks?.length ?? 0,
      버전: [...new Set(h?.weeks?.map((w) => w.methodology_version) ?? [])].join(','),
      matrix서비스: `${surfacesWithMentions ?? 0}/${m?.surfaces?.length ?? 0}`,
      trials: m?.rows?.[0]?.total?.trials,
      graph노드: g?.nodes?.length ?? 0,
      graph엣지: g?.edges?.length ?? 0,
    };
  });
  console.table(rows);
  console.log(`지금까지 API 호출: ${counter.calls}건`);
} else {
  console.log('사용법: node scripts/explore.mjs base | find <검색어...> | cat <key...> | summary');
}
