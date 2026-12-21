// 링크 미리보기(OG) 이미지 만들기: public/og/{slug}.png, public/og/default.png (1200x630)
// 매주 바뀌는 숫자는 넣지 않는다 (미리보기가 지난 숫자를 퍼뜨리지 않게). 실행: npm run og
import { Resvg } from '@resvg/resvg-js';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { CATALOG } from '../lib/catalog.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', 'og');
mkdirSync(OUT, { recursive: true });
const require = createRequire(import.meta.url);
const fontDir = join(dirname(require.resolve('pretendard/package.json')), 'dist', 'public', 'static');
const fontFiles = ['Regular', 'SemiBold', 'Bold', 'ExtraBold', 'Black'].map((w) => join(fontDir, `Pretendard-${w}.otf`));

const C = { paper: '#FBF6EE', card: '#FFFDF9', kraft: '#EFE2CD', kraftDeep: '#D9C19D', ink: '#2A2119', ink2: '#66584B', ribbon: '#C8402B', ribbonSoft: '#FBE5DD', leaf: '#2B6E4C', gem: '#235F8A' };
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function giftTag() {
  // 오른쪽: 선물 상자 + 겹침 위험도 게이지 태그
  return `
  <g transform="translate(812 120)">
    <rect x="0" y="120" width="300" height="250" rx="18" fill="${C.kraft}" stroke="${C.ink}" stroke-width="5"/>
    <rect x="-16" y="70" width="332" height="70" rx="12" fill="#F2E2CA" stroke="${C.ink}" stroke-width="5"/>
    <rect x="126" y="72" width="48" height="296" fill="${C.ribbon}"/>
    <path d="M150 70c-36-62-104-52-92-14s68 14 92 14zm0 0c36-62 104-52 92-14s-68 14-92 14z" fill="${C.ribbon}" stroke="${C.ink}" stroke-width="5" stroke-linejoin="round"/>
  </g>
  <g transform="translate(700 360) rotate(-8)">
    <rect x="0" y="0" width="250" height="170" rx="16" fill="${C.card}" stroke="${C.ink}" stroke-width="5"/>
    <circle cx="28" cy="85" r="10" fill="${C.paper}" stroke="${C.ink}" stroke-width="4"/>
    <text x="56" y="52" font-family="Pretendard" font-weight="700" font-size="24" fill="${C.ink2}">겹침 위험도</text>
    <path d="M70 140 A70 70 0 0 1 210 140" fill="none" stroke="${C.kraft}" stroke-width="22" stroke-linecap="round"/>
    <path d="M70 140 A70 70 0 0 1 185 90" fill="none" stroke="${C.ribbon}" stroke-width="22" stroke-linecap="round"/>
    <line x1="140" y1="140" x2="176" y2="102" stroke="${C.ink}" stroke-width="6" stroke-linecap="round"/>
    <circle cx="140" cy="140" r="9" fill="${C.ink}"/>
  </g>`;
}

function svg({ kicker, lines, sub, size = 96 }) {
  const lh = Math.round(size * 1.18);
  const top = 200;
  const head = lines.map((l, i) => `<tspan x="80" y="${top + i * lh}">${l}</tspan>`).join('');
  const subY = top + (lines.length - 1) * lh + 76;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${C.paper}"/>
  <rect x="0" y="0" width="1200" height="14" fill="${C.ribbon}"/>
  ${giftTag()}
  <text x="80" y="104" font-family="Pretendard" font-weight="700" font-size="30" fill="${C.ribbon}">${esc(kicker)}</text>
  <text font-family="Pretendard" font-weight="900" font-size="${size}" letter-spacing="-3" fill="${C.ink}">${head}</text>
  <text x="80" y="${subY}" font-family="Pretendard" font-weight="600" font-size="32" fill="${C.ink2}">${esc(sub)}</text>
  <text x="80" y="574" font-family="Pretendard" font-weight="700" font-size="26" fill="${C.ink}">출처: GenRank.com</text>
  <text x="330" y="574" font-family="Pretendard" font-weight="400" font-size="24" fill="${C.ink2}">AI 답변 속 언급 횟수 기준 · 품질 평가 아님</text>
</svg>`;
}

function render(name, s) {
  const png = new Resvg(s, { font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'Pretendard' }, fitTo: { mode: 'width', value: 1200 } }).render().asPng();
  writeFileSync(join(OUT, `${name}.png`), png);
  console.log(`og/${name}.png ${(png.length / 1024).toFixed(0)}KB`);
}

render('default', svg({
  kicker: '선물 겹침 방지기',
  lines: ['그 선물, 남들도', 'AI한테', '추천받았을지 몰라요'].map(esc),
  sub: '사기 전에, 겹칠 만한 브랜드인지 확인',
  size: 74,
}));
for (const c of CATALOG) {
  render(c.slug, svg({
    kicker: '선물 겹침 방지기 · 내 선물 겹침 위험도는?',
    lines: [`${esc(c.label)} 선물,`, '겹칠까?'],
    sub: 'AI들이 입 모아 추천한 브랜드인지 확인해 보세요',
  }));
}
export const _url = pathToFileURL(OUT).href;
