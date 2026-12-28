// 화면에 실제로 쓰는 글자만 모아 글꼴 파일 하나로 만든다 (npm run font).
// Pretendard를 조각(글자 묶음 92개)으로 받으면 한 화면에 열몇 개가 따로 도착하고, 올 때마다 화면을 다시 그려서 휴대폰에서 버벅인다.
// 글자: 화면·서버 코드에 적힌 글자 + 이번 주 43개 종류의 브랜드 이름(배포 주소의 저장된 응답, GenRank.com은 부르지 않음).
// 여기 없는 글자(다음 주에 새로 나온 브랜드 등)는 원래 조각에서 받아 온다.
// 파일이 하나뿐이라 조금 늦게 와도 바꿔 그린다(fallback, 3초까지). 'optional'이면 처음 온 사람은 거의 기기 글꼴로 보고 줄이 밀렸다.
// Pretendard는 OFL 1.1 (길형진). 고친 글꼴에는 원래 이름을 쓸 수 없어 'Gift Sans'로 부른다.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';
import { CATALOG } from '../lib/catalog.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.argv[2] ?? 'https://gift-overlap.pages.dev';
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));

let text = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
for (const f of [...walk(join(ROOT, 'src')), ...walk(join(ROOT, 'lib'))]) if (/\.jsx?$/.test(f)) text += readFileSync(f, 'utf8');
const all = await Promise.all(CATALOG.map((c) => fetch(`${BASE}/api/picks/${c.key}`).then((r) => r.json()).catch(() => ({}))));
const got = all.filter((p) => p.brands?.length);
for (const p of got) text += p.brands.map((b) => b.name).join('');

const cps = [...new Set([...text].map((c) => c.codePointAt(0)))].filter((c) => c >= 32 && c < 0xfff0).sort((a, b) => a - b);
const src = readFileSync(join(ROOT, 'node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2'));
const out = await subsetFont(src, String.fromCodePoint(...cps), { targetFormat: 'woff2', variationAxes: { wght: { min: 400, max: 900 } } });

const ranges = [];
for (const c of cps) { const r = ranges.at(-1); if (r && c === r[1] + 1) r[1] = c; else ranges.push([c, c]); }
const hex = (n) => n.toString(16).toUpperCase();
mkdirSync(join(ROOT, 'src/fonts'), { recursive: true });
writeFileSync(join(ROOT, 'src/fonts/gift-sans.woff2'), out);
writeFileSync(join(ROOT, 'src/fonts/gift-sans.css'), `/* scripts/make-font.mjs로 만듦 (손으로 고치지 않음). Pretendard의 글자 일부, OFL 1.1 */
@font-face {
  font-family: 'Gift Sans'; font-style: normal; font-weight: 400 900; font-display: fallback;
  src: url('./gift-sans.woff2') format('woff2');
  unicode-range: ${ranges.map(([a, b]) => `U+${hex(a)}${a === b ? '' : `-${hex(b)}`}`).join(',')};
}
`);
console.log(`글자 ${cps.length}개 (브랜드 이름: ${got.length}/${CATALOG.length}종류), ${(out.length / 1024).toFixed(0)}KB`);
