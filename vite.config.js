import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 한글 글꼴은 조각(subset)이 열몇 개라, 조각이 올 때마다 글꼴을 바꾸면 긴 결과 화면을 매번 다시 그린다.
// 'optional'이면 처음 잠깐 안에 온 글꼴만 쓰고 나머지는 다음 방문부터 쓴다 (화면 밀림·버벅임 방지).
const fontDisplayOptional = {
  name: 'font-display-optional',
  transform(code, id) {
    if (!/pretendard.*\.css/.test(id)) return null;
    return { code: code.replaceAll('font-display: swap', 'font-display: optional'), map: null };
  },
};

export default defineConfig({
  plugins: [react(), fontDisplayOptional],
  build: {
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
