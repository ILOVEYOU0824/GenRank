// 링크 미리보기(OG) 이미지 만들기: public/og/{slug}.png, public/og/default.png (1200x630)
// 매주 바뀌는 숫자는 넣지 않는다 (미리보기가 지난 숫자를 퍼뜨리지 않게). 실행: npm run og
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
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

const C = { bg: '#f5f5f7', ink: '#1d1d1f', ink2: '#6e6e73', accent: '#b42a1f' };
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
// 첫 화면 three.js 선물 상자를 투명 PNG로 찍어 둔 것 (scripts/assets/gift-3d.png).
// 다시 찍을 때: 로컬 서버에서 /?gl=force 를 열고 window.__giftSnapshot() 결과를 저장.
const giftBuf = readFileSync(join(ROOT, 'scripts', 'assets', 'gift-3d.png'));
const GW = giftBuf.readUInt32BE(16), GH = giftBuf.readUInt32BE(20);
const GIFT = 'data:image/png;base64,' + giftBuf.toString('base64');
// 상자 셋만 남기는 자르기 틀 (그림 크기에 대한 비율)
const CROP = `${GW * 0.092} ${GH * 0.17} ${GW * 0.765} ${GH * 0.657}`;

function svg({ lines, sub, size }) {
  const lh = Math.round(size * 1.12);
  const y0 = Math.round(76 + size * 0.95);
  const head = lines.map((l, i) => `<tspan x="600" y="${y0 + i * lh}">${l}</tspan>`).join('');
  const subY = y0 + (lines.length - 1) * lh + 58;
  const giftTop = subY + 18;
  const giftH = 586 - giftTop;
  const giftW = Math.round(giftH * 2.27);
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${C.bg}"/>
  <text x="600" y="58" text-anchor="middle" font-family="Pretendard" font-weight="700" font-size="26" fill="${C.accent}">선물 겹침 방지기</text>
  <text text-anchor="middle" font-family="Pretendard" font-weight="800" font-size="${size}" letter-spacing="-2" fill="${C.ink}">${head}</text>
  <text x="600" y="${subY}" text-anchor="middle" font-family="Pretendard" font-weight="500" font-size="30" fill="${C.ink2}">${esc(sub)}</text>
  <svg x="${600 - giftW / 2}" y="${giftTop}" width="${giftW}" height="${giftH}" viewBox="${CROP}" preserveAspectRatio="xMidYMid meet">
    <image width="${GW}" height="${GH}" xlink:href="${GIFT}" href="${GIFT}"/>
  </svg>
  <text x="600" y="612" text-anchor="middle" font-family="Pretendard" font-weight="500" font-size="21" fill="${C.ink2}"><tspan font-weight="700" fill="${C.ink}">출처: GenRank.com</tspan>  AI 답변 속 언급 횟수 기준이며 품질 평가가 아니에요</text>
</svg>`;
}

function render(name, s) {
  const png = new Resvg(s, { font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'Pretendard' }, fitTo: { mode: 'width', value: 1200 } }).render().asPng();
  writeFileSync(join(OUT, `${name}.png`), png);
  console.log(`og/${name}.png ${(png.length / 1024).toFixed(0)}KB`);
}

render('default', svg({
  lines: ['그 선물, 남들도 AI한테', '추천받았을지 몰라요.'],
  sub: '사기 전에, 겹칠 만한 브랜드인지 확인하세요.',
  size: 62,
}));
for (const c of CATALOG) {
  render(c.slug, svg({
    lines: [`${esc(c.label)} 선물, 겹칠까?`],
    sub: 'AI들이 입 모아 추천한 브랜드인지 확인해 보세요.',
    size: 76,
  }));
}
render('local', svg({
  lines: ['우리 동네 꽃집, 겹칠까?'],
  sub: 'AI들이 같은 꽃집만 추천하는지 확인해 보세요.',
  size: 70,
}));
render('seollal', svg({
  lines: ['설 선물, 어떤 종류가', 'AI 추천이 몰릴까?'],
  sub: '선물 종류마다 AI들이 같은 브랜드로 몰리는지 비교해 보세요.',
  size: 62,
}));
export const _url = pathToFileURL(OUT).href;

// 스토리 이미지 아래쪽에 쓰는 선물 상자 그림 (상자만 잘라 낸 투명 PNG, 1000x440)
{
  const s = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1000" height="440" viewBox="${CROP}"><image width="${GW}" height="${GH}" xlink:href="${GIFT}" href="${GIFT}"/></svg>`;
  const png = new Resvg(s, { fitTo: { mode: 'width', value: 1000 } }).render().asPng();
  mkdirSync(join(ROOT, 'public', 'img'), { recursive: true });
  writeFileSync(join(ROOT, 'public', 'img', 'gift.png'), png);
  await sharp(png).webp({ quality: 82 }).toFile(join(ROOT, 'public', 'img', 'gift.webp')); // 휴대폰 첫 화면용
  console.log(`img/gift.png ${(png.length / 1024).toFixed(0)}KB`);
}
