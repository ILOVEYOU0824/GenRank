import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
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
