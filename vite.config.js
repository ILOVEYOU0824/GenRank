import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';

// 한글 글꼴은 조각(subset)이 열몇 개라, 조각이 올 때마다 글꼴을 바꾸면 긴 결과 화면을 매번 다시 그린다.
// 'optional'이면 처음 잠깐 안에 온 글꼴만 쓰고 나머지는 다음 방문부터 쓴다 (화면 밀림·버벅임 방지).
const fontDisplayOptional = {
  name: 'font-display-optional',
  transform(code, id) {
    if (!/pretendard.*\.css/.test(id)) return null;
    return { code: code.replaceAll('font-display: swap', 'font-display: optional'), map: null };
  },
};

// Phosphor는 아이콘마다 굵기 여섯 벌을 다 싣는다. src/icons.jsx가 쓰는 굵기만 남긴다
const ICONS = readFileSync(new URL('./src/icons.jsx', import.meta.url), 'utf8');
const onlyUsedWeights = {
  name: 'only-used-icon-weights',
  apply: 'build',
  transform(code, id) {
    const name = id.replaceAll('\\', '/').match(/@phosphor-icons\/react\/dist\/defs\/(\w+)\.es\.js$/)?.[1];
    if (!name || !new RegExp(`\\b${name}Icon\\b`).test(ICONS.split('@phosphor-icons/react')[0])) return null; // 화면에 안 쓰는 아이콘은 어차피 빠진다
    const local = ICONS.match(new RegExp(`\\b${name}Icon as (\\w+)`))?.[1];
    const used = new Set([name + 'Icon', local].flatMap((n) => (n ? [...ICONS.matchAll(new RegExp(`<${n} [^>]*weight="(\\w+)"`, 'g'))].map((m) => m[1]) : [])));
    if (name === 'Gift' || new RegExp(`: ${name}Icon\\b`).test(ICONS)) used.add('duotone'); // CatIcon
    let list = null;
    const walk = (n) => { if (!n || typeof n !== 'object' || list) return; if (n.type === 'NewExpression' && n.callee?.name === 'Map') { list = n.arguments[0].elements; return; } for (const v of Object.values(n)) if (Array.isArray(v)) v.forEach(walk); else walk(v); };
    walk(this.parse(code));
    const keep = list?.filter((e) => used.has(e.elements[0].value));
    if (!keep?.length || keep.length !== used.size) throw new Error(`${name}: 쓰는 굵기를 찾지 못했어요`);
    return { code: `${code.slice(0, list[0].start)}${keep.map((e) => code.slice(e.start, e.end)).join(',')}${code.slice(list.at(-1).end)}`, map: null };
  },
};

export default defineConfig({
  plugins: [react(), fontDisplayOptional, onlyUsedWeights],
  build: {
    target: ['safari15', 'chrome87', 'edge88', 'firefox78'], // iOS 15까지. 정규식의 (?<! 같은 것은 바꿔 주지 않으니 화면 코드에 쓰지 않는다
    outDir: 'dist',
    // OneDrive 한글 경로에서 Node의 fs.rmSync가 죽는 문제가 있어 Vite가 비우지 않게 하고 scripts/clean-dist.mjs로 비운다
    emptyOutDir: false,
  },
  server: {
    port: 5173,
    // API는 wrangler pages dev(8788)가 맡는다
    proxy: { '/api': 'http://127.0.0.1:8788' },
  },
});
