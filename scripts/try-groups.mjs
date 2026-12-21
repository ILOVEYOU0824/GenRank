// 저장된 샘플(scripts/samples)로 세 묶음 계산을 돌려 본다. API 호출 없음.
//   node scripts/try-groups.mjs [카테고리키...]
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeGroups, overlapLevel } from '../lib/groups.js';

const SAMPLES = join(dirname(fileURLToPath(import.meta.url)), 'samples');
const load = (key, part) => JSON.parse(readFileSync(join(SAMPLES, `${key}__${part}.json`), 'utf8')).body;
const keys = process.argv.slice(2).length
  ? process.argv.slice(2)
  : [...new Set(readdirSync(SAMPLES).filter((f) => f.includes('__')).map((f) => f.split('__')[0]))];

const LV = { very_high: '매우 높음', high: '높음', medium: '보통', low: '낮음' };
for (const key of keys) {
  const g = computeGroups({
    rankings: load(key, 'rankings'), history: load(key, 'history'),
    matrix: load(key, 'matrix'), graph: load(key, 'graph'),
  });
  const S = g.surfaces.length;
  console.log(`\n■ ${g.category?.name_ko} (${key}) · ${g.week_start} 주 · 브랜드 ${g.brands_total}개 · 비교 기준 ${g.rising_base_week}`);
  for (const c of g.safe)
    console.log(`  🛡️ ${c.rank}위 ${c.name} — AI ${S}곳 중 ${c.coverage.surfaces_on}곳, ${c.coverage.trials}번 중 ${c.coverage.mentions}번 언급, 위험 ${LV[overlapLevel(c.coverage)]}`);
  for (const c of g.rising)
    console.log(`  📈 ${c.rank}위 ${c.name} — ${c.is_new ? '새로 등장' : c.base_outside ? '4주 전 50위 밖' : `4주 전 ${c.base_rank}위`} → ${c.rank}위 (+${c.gain}), 지난주 ${c.previous_rank ?? '-'}위 · 선 ${c.trend.map((t) => t.rank ?? '·').join('>')}`);
  for (const c of g.hidden)
    console.log(`  💎 ${c.rank}위 ${c.name} — ${c.co_with.map((w) => `${w.name}와 ${w.answers}번`).join(', ')} 함께 · AI ${S}곳 중 ${c.coverage?.surfaces_on ?? '?'}곳${c.sources[0] ? ` · 출처 ${c.sources[0].domain}` : ''}`);
  if (g.notes.length) console.log(`  (notes: ${g.notes.join(', ')})`);
}
