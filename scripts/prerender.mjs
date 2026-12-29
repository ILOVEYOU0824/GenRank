// 빌드 끝에 첫 화면·다른 선물·계산 방법 화면을 HTML로 그려 dist에 넣는다. 다른 주소의 본문은 요청 때 functions/_middleware.js가 채운다
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
try {
  const { render } = await vite.ssrLoadModule('/src/prerender.jsx');
  const shell = readFileSync('dist/index.html', 'utf8');
  const mark = '<div id="root"></div>';
  if (shell.split(mark).length !== 2) throw new Error('dist/index.html에 빈 #root가 하나 있어야 해요');
  for (const [path, file] of [['/', 'dist/index.html'], ['/gifts', 'dist/gifts.html'], ['/how', 'dist/how.html']]) {
    const html = await render(path);
    if (!html.includes('id="main"')) throw new Error(`${path}: 본문이 비었어요`);
    writeFileSync(file, shell.replace(mark, () => `<div id="root">${html}</div>`));
    console.log('prerender', path, `${Math.round(html.length / 1024)}KB`);
  }
} finally {
  await vite.close();
}
