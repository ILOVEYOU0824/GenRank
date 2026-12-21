// 직접 고른 카드 사진 넣기 (자동 검사로 사진을 못 찾은 카드용)
//
//   node scripts/brand-photos.mjs <사진 폴더> <카드 목록 cards.json>
//
// 사진 폴더: "01 초콜릿/로이스.jpg"처럼 선물 종류 폴더 + 브랜드 이름 파일, 그리고 "목록과 출처.csv"(종류,상품명,검색어,출처 페이지)
// cards.json: { [카테고리 key]: { cards: [{ id, name }] } } (로컬 서버 /api/groups 결과에서 만든 것)
// 결과: public/brand-photos/*.jpg (긴 변 640px) + lib/brand-photos.js ({ [카테고리 key]: { [브랜드 id]: 사진 } })
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { CATALOG } from '../lib/catalog.js';

const [dir, cardsFile] = process.argv.slice(2);
if (!dir || !cardsFile) throw new Error('사용법: node scripts/brand-photos.mjs <사진 폴더> <cards.json>');
const root = path.resolve(import.meta.dirname, '..');
const outDir = path.join(root, 'public', 'brand-photos');

// 보고 나서 뺀 사진: 같은 이름의 다른 브랜드이거나 브랜드 상품이 아님
const EXCLUDE = {
  'products-home-decor|헤이': 'GenRank.com의 헤이는 HAY(덴마크 디자인 브랜드). 사진은 헤이홈(스마트홈)',
  'products-home-lighting|헤이': '같은 이유 (헤이홈 스마트 조명 광고)',
  'products-sports-camping|Campline': 'Campline은 캠프라인(등산화). 사진은 같은 이름의 캠핑장',
  // 출처 링크를 열어 확인(2026-12-21): 상품이 다름
  'products-food-wine|음mmm! 까바': '출처 글과 사진이 같은 브랜드의 까베르네멜롯(레드)',
  'products-office-pens|라미 사파리': '출처가 삼성 라미 사파리 S펜(스타일러스)',
  'products-electronics-ereaders|리디페이퍼5': '출처 글이 예전 리디페이퍼 후기',
  // 출처 링크가 죽음 (매물 삭제·판매 종료·미노출)
  'products-fashion-accessories|칼하트': '당근 매물 없음',
  'products-fashion-accessories|쿠어': '당근 매물 없음',
  'products-sports-camping|토요토미 옴니230': '당근 매물 없음',
  'products-electronics-speakers|오디오테크니카 AT-LP60X': '중고나라 매물 없음',
  'products-beauty-fragrance|이솝 테싯': 'SSG 판매 종료',
  'products-baby-dolls|젤리캣': 'SSG 행사 기간 아님',
  'products-baby-toys|그림스 빅레인보우': '컬리 구매 불가',
  'products-pets-toys|앱코 오엘라 스마트 롤링볼': '새론장터 미노출 상품',
  'products-beauty-devices|다이슨 에어랩 i.d.': '핀터레스트 핀이 다른 핀으로 넘어감',
};

const SITES = {
  'coupang.com': '쿠팡', 'blog.naver.com': '네이버 블로그', 'ssg.com': 'SSG.COM', 'store.ohou.se': '오늘의집', 'ohou.se': '오늘의집',
  'daangn.com': '당근', 'dailyshot.co': '데일리샷', 'musinsa.com': '무신사', 'lotteon.com': '롯데ON', 'croket.co.kr': '크로켓',
  'facebook.com': '페이스북', 'pinterest.com': '핀터레스트', 'joongna.com': '중고나라', 'bunjang.com': '번개장터',
  'daisomall.co.kr': '다이소몰', 'feelway.com': '필웨이', '10x10.co.kr': '텐바이텐', '11st.co.kr': '11번가', 'gmarket.co.kr': 'G마켓',
  'kurly.com': '컬리', 'oliveyoung.co.kr': '올리브영', 'kakao.com': '카카오', 'naver.com': '네이버', 'yanolja.com': '야놀자',
  'tistory.com': '티스토리 블로그', 'aliexpress.com': '알리익스프레스', 'iherb.com': '아이허브', 'kream.co.kr': 'KREAM', 'yes24.com': '예스24',
  'kyobobook.co.kr': '교보문고', 'danawa.com': '다나와', 'elandmall.co.kr': '이랜드몰', 'nate.com': '네이트', 'ruliweb.com': '루리웹',
  'instiz.net': '인스티즈', 'samsung.com': '삼성전자', 'sony.co.kr': '소니코리아', 'osulloc.com': '오설록', 'compuzone.co.kr': '컴퓨존',
  'dyson.co.kr': '다이슨', 'nike.com': '나이키', 'dior.com': '디올', 'bulgari.com': '불가리', 'amazon.com.au': '아마존',
  'walmart.com': '월마트', 'bestbuy.com': '베스트바이', 'farfetch.com': '파페치', 'shopee.ph': '쇼피', 'carousell.sg': '캐러셀',
  'ssgdfs.com': '신세계면세점', 'shinsegaev.com': 'S.I.VILLAGE', 'hp.com': 'HP', 'msi.com': 'MSI', 'fujifilm-x.com': '후지필름',
  'iope.com': '아이오페', 'audio-technica.co.kr': '오디오테크니카', 'samsungsvc.co.kr': '삼성전자서비스', 'dexcom.com': '덱스콤',
  'globalbunjang.com': '번개장터', 'harrods.com': '해롯', 'trenbe.com': '트렌비', 'etnews.com': '전자신문', 'etoday.co.kr': '이투데이',
  'mt.co.kr': '머니투데이', 'asiatoday.co.kr': '아시아투데이', 'segyebiz.com': '세계비즈', 'esquirekorea.co.kr': '에스콰이어',
  'eyesmag.com': '아이즈매거진', 'marketb.kr': '마켓비', 'penshop.co.kr': '펜샵', 'zwiesel-glas.co.kr': '츠비젤 글라스',
  'lamarzoccousa.com': '라마르조코', 'starbucksathome.com': '스타벅스 앳홈', 'vestiairecollective.com': '베스티에르 콜렉티브',
  'cafe24.com': '카페24 쇼핑몰',
};
const siteOf = (u) => {
  const host = new URL(u).hostname;
  const k = Object.keys(SITES).sort((a, b) => b.length - a.length).find((s) => host === s || host.endsWith('.' + s));
  return k ? SITES[k] : host.replace(/^(www|m)\./, '');
};
const loose = (s) => String(s).normalize('NFC').toLowerCase().replace(/\.(jpe?g|png|webp)$/, '').replace(/[^0-9a-z\u00c0-\u024f\uac00-\ud7a3]/g, '');

const csv = fs.readFileSync(path.join(dir, '목록과 출처.csv'), 'utf8').replace(/^\uFEFF/, '');
const rows = csv.trim().split(/\r?\n/).slice(1)
  .map((l) => [...l.matchAll(/"((?:[^"]|"")*)"|([^,]+)/g)].map((m) => (m[1] ?? m[2]).replace(/""/g, '"')));
const cards = JSON.parse(fs.readFileSync(cardsFile, 'utf8'));

// fs.rmSync(폴더, { recursive })는 OneDrive 폴더에서 node가 죽는 일이 있어 파일만 하나씩 지운다
fs.mkdirSync(outDir, { recursive: true });
for (const f of fs.readdirSync(outDir)) fs.unlinkSync(path.join(outDir, f));
const table = {};
const skipped = [];
for (const [folder, name, , src] of rows) {
  const cat = CATALOG.find((c) => loose(c.label) === loose(folder.replace(/^\d+\s*/, '')));
  if (!cat) { skipped.push(`${folder}/${name}: 선물 종류 없음`); continue; }
  if (EXCLUDE[`${cat.key}|${name}`]) { skipped.push(`${folder}/${name}: ${EXCLUDE[`${cat.key}|${name}`]}`); continue; }
  // 이름이 똑같거나, 줄여 쓴 이름("조 말론 Wood Sage" ← "조 말론 (Jo Malone) Wood Sage")이 그 종류에서 한 카드에만 들어 있으면 그 카드
  const list = cards[cat.key]?.cards ?? [];
  const exact = list.filter((c) => loose(c.name) === loose(name));
  const part = list.filter((c) => loose(c.name).includes(loose(name)) || loose(c.name.replace(/\([^)]*\)/g, '')) === loose(name));
  const card = exact.length === 1 ? exact[0] : part.length === 1 ? part[0] : null;
  if (!card) { skipped.push(`${folder}/${name}: 이번 주 카드에 없음`); continue; }
  const sub = path.join(dir, folder);
  const file = fs.readdirSync(sub).find((f) => loose(f) === loose(name));
  if (!file) { skipped.push(`${folder}/${name}: 파일 없음`); continue; }
  let link;
  try { link = new URL(src); } catch { skipped.push(`${folder}/${name}: 출처 주소 이상`); continue; }
  if (link.protocol !== 'https:' && link.protocol !== 'http:') { skipped.push(`${folder}/${name}: 출처 주소 이상`); continue; }
  const out = `${cat.slug}-${card.id.slice(0, 8)}.jpg`;
  // 파일 경로를 sharp에 직접 주면 한글 경로에서 죽는 일이 있어, 읽고 쓰기는 fs로 한다
  const { data, info } = await sharp(fs.readFileSync(path.join(sub, file))).rotate()
    .resize(640, 640, { fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#ffffff' }).jpeg({ quality: 80, mozjpeg: true })
    .toBuffer({ resolveWithObject: true });
  fs.writeFileSync(path.join(outDir, out), data);
  const { width, height } = info;
  (table[cat.key] ??= {})[card.id] = {
    image: `/brand-photos/${out}`, thumb: null, link: link.href, site: siteOf(link.href), title: name, width, height, picked: true,
  };
}

const count = Object.values(table).reduce((n, t) => n + Object.keys(t).length, 0);
fs.writeFileSync(path.join(root, 'lib', 'brand-photos.js'),
  `// 직접 고른 카드 사진 (scripts/brand-photos.mjs로 만듦, 손으로 고치지 않음). 자동 검사로 사진을 못 찾은 카드에만 쓴다.\n` +
  `// { [카테고리 key]: { [GenRank.com 브랜드 id]: 사진 } }. 사진 파일은 public/brand-photos, 출처는 link\n` +
  `export const PICKED_PHOTOS = ${JSON.stringify(table, null, 1)};\n`);
const bytes = fs.readdirSync(outDir).reduce((n, f) => n + fs.statSync(path.join(outDir, f)).size, 0);
console.log(`사진 ${count}개, ${Math.round(bytes / 1024)}KB`);
if (skipped.length) console.log('뺀 것:\n  ' + skipped.join('\n  '));
