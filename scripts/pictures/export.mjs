// render.py가 만든 PNG → 화면용 webp. 그림자가 그림 끝에서 뚝 끊기지 않게 가장자리로 갈수록 지운다.
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = fileURLToPath(new URL('../../public/img/', import.meta.url));
const PHONE = { left: 70, top: 150, width: 890, height: 1030 }; // 1100×1210으로 그린 폰 그림에서 쓰는 자리
const JOBS = [
  // [render.py 출력 이름, webp 이름, 폭, 품질, 자를 자리, 그림자를 지우는 가장자리 비율]
  ['hero-gap', 'phone-gap', 760, 70, PHONE, 0.07], // 1.5초만 보이는 그림이라 작게
  ['hero-fit', 'phone-fit', 890, 76, PHONE, 0.07], // 화면 그림은 단추를 누르고 있는 중(제목 '반지를 빛 위에 올리세요.', 단추 '틈이 사라지면 떼세요')의 14호. 손을 뗀 뒤의 안내를 넣으면 재는 법이 거꾸로 보인다
  ['bands', 'bands', 1200, 80, null, 0.14],
  ['dish', 'dish', 1200, 78, null, 0.2],
  ['box', 'box', 1200, 78, null, 0.2],
  ['top', 'ring', 720, 84, null, 0],
];

for (const [from, to, width, quality, crop, edge] of JOBS) {
  const src = sharp(`${here}${from}.png`);
  const { data, info } = await (crop ? src.extract(crop) : src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  if (edge) {
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const e = Math.min(x, y, W - 1 - x, H - 1 - y) / (W * edge);
        const a = (y * W + x) * 4 + 3;
        if (e < 1 && data[a] < 200) data[a] *= e * e * (3 - 2 * e); // 물건은 두고 옅은 그림자만
      }
    }
  }
  const r = await sharp(data, { raw: { width: W, height: H, channels: 4 } }).resize(width)
    .webp({ quality, alphaQuality: 85, effort: 6, smartSubsample: true }).toFile(`${out}${to}.webp`);
  console.log(to, `${Math.round(r.size / 1024)}KB`);
}
