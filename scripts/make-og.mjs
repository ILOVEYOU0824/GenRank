// 링크 미리보기(OG) 이미지 만들기: public/og/{slug}.png, public/og/default.png (1200x630)
// 매주 바뀌는 숫자는 넣지 않는다 (미리보기가 지난 숫자를 퍼뜨리지 않게). 실행: npm run og
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { CATALOG } from '../lib/catalog.js';
import { QUESTIONS } from '../lib/ring-question.js';
import { HO_PAGES, idOfHo, sizesOf, tiffanySpan } from '../lib/ring.js';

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
  <text x="600" y="58" text-anchor="middle" font-family="Pretendard" font-weight="700" font-size="26" fill="${C.accent}">빼 둔 반지</text>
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
  lines: ['친구끼리 선물,', '안 겹치게.'],
  sub: '방을 만들어 단톡방에 보내면, 누가 뭘 골랐는지 보여요.',
  size: 76,
}));
// 반지: 첫 화면과 같은 그림. 폰 위에 올린 반지
const page = (inner, bg = '#f5f5f7') => `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="${bg}"/>${inner}</svg>`;
const pic = async (f) => `data:image/png;base64,${(await sharp(join(ROOT, 'public', 'img', f)).png().toBuffer()).toString('base64')}`;
const RING = await pic('ring.webp');
render('ring', page(`<image x="560" y="-60" width="700" height="770" href="${await pic('phone-fit.webp')}"/>
  <text font-family="Pretendard" font-weight="700" font-size="80" letter-spacing="-3" fill="#1d1d1f"><tspan x="80" y="250">상대 몰래,</tspan><tspan x="80" y="346">반지 호수 재기.</tspan></text>
  <text x="80" y="414" font-family="Pretendard" font-weight="500" font-size="30" fill="#6e6e73">빼 둔 반지를 폰 화면에 올려 보세요.</text>
  <text x="80" y="560" font-family="Pretendard" font-weight="700" font-size="24" fill="#b42a1f">빼 둔 반지</text>`));
// 호수와 브랜드 주소마다 다른 그림: 그 주소의 숫자를 크게
const ringPage = async (name, big, small, note) => {
  const s = page(`<image x="680" y="75" width="500" height="500" href="${RING}"/>
  <text x="74" y="262" font-family="Pretendard" font-weight="800" font-size="${big.length > 4 ? 104 : 176}" letter-spacing="-6" fill="#1d1d1f">${big}</text>
  <text x="80" y="340" font-family="Pretendard" font-weight="600" font-size="38" fill="#1d1d1f">${small}</text>
  <text x="80" y="396" font-family="Pretendard" font-weight="500" font-size="30" fill="#6e6e73">${note}</text>
  <text x="80" y="560" font-family="Pretendard" font-weight="700" font-size="24" fill="#b42a1f">빼 둔 반지</text>`);
  const png = await sharp(new Resvg(s, { font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'Pretendard' }, fitTo: { mode: 'width', value: 1200 } }).render().asPng()).png({ palette: true, quality: 85 }).toBuffer();
  writeFileSync(join(OUT, `ring-${name}.png`), png);
};
const cartierOf = (s, line) => s.cartier.find((c) => c.line === line)?.size;
for (const n of HO_PAGES) {
  const s = sizesOf(idOfHo(n));
  await ringPage(n, `${n}호`, `안지름 ${s.id}mm, 둘레 ${s.around}mm`, [`티파니 ${tiffanySpan(s)}`, `불가리 ${s.bulgari}`, cartierOf(s, '러브 스몰') && `까르띠에 러브 스몰 ${cartierOf(s, '러브 스몰')}`].filter(Boolean).join(', '));
}
const s11 = sizesOf(idOfHo(11));
await ringPage('cartier', '까르띠에', `러브 스몰 ${cartierOf(s11, '러브 스몰')}, 트리니티 라지 ${cartierOf(s11, '트리니티 라지')}`, '국내 11호. 같은 손가락도 라인마다 숫자가 달라요');
await ringPage('tiffany', '티파니', `국내 11호 반지는 ${tiffanySpan(s11)}`, '0.5 단위로 나가는 티파니 사이즈');
await ringPage('bulgari', '불가리', `국내 11호 반지는 ${s11.bulgari}`, '국내 호수에 40을 더한 숫자');
await ringPage('boucheron', '부쉐론', `국내 11호 반지는 콰트로 ${s11.boucheron.quatre}`, '구매 후 사이즈를 조절할 수 없는 반지');
for (const [slug, text] of Object.entries(QUESTIONS)) await ringPage(slug, 'AI 답 하나씩', `“${text}”`, '주마다 세고, 답 속 문장을 적었어요');
// 부탁 링크용: 무엇을 부탁하는지 드러나지 않게
render('ask', page('<text x="600" y="345" text-anchor="middle" font-family="Pretendard" font-weight="800" font-size="84" letter-spacing="-3" fill="#f5f5f7">잠깐 도와줘</text>', '#0b0b0c'));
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
