// 인스타 스토리용 "내 선물 겹침 위험도" 이미지 (1080x1920, 기기 안 canvas에서 만듦)
// 숫자는 화면과 같은 API 응답 값만 쓴다. 출처와 측정 주를 반드시 넣는다.
import { overlapLevel, RISK_TEXT, weekLabel } from './lib.js';

const W = 1080, H = 1920;
const C = { bg: '#f5f5f7', card: '#ffffff', line: '#e8e8ed', ink: '#1d1d1f', ink2: '#6e6e73', accent: '#c4301f', accentInk: '#b42a1f', accentSoft: '#fdeceb', green: '#1e7a39', greenSoft: '#e4f3e8', blue: '#0066cc' };
const FONT = '"Gift Sans", "Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
const RISK_COLOR = { very_high: [C.accent, '#fff'], high: [C.accentSoft, C.accentInk], medium: [C.line, C.ink], low: [C.greenSoft, C.green] };
export const GROUP_TEXT = { pick: '내가 고른 브랜드', safe: '겹침 주의 브랜드', rising: '요즘 뜨는 브랜드', hidden: '아는 사람만 아는 브랜드' };

function wrap(ctx, text, maxW) {
  const words = String(text).split(/(\s+)/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur + w;
    if (ctx.measureText(next).width <= maxW) { cur = next; continue; }
    if (cur.trim()) lines.push(cur.trim());
    cur = w.trimStart();
    // 한 단어가 너무 길면 글자 단위로 자름
    while (ctx.measureText(cur).width > maxW) {
      let i = cur.length;
      while (i > 1 && ctx.measureText(cur.slice(0, i)).width > maxW) i--;
      lines.push(cur.slice(0, i));
      cur = cur.slice(i);
    }
  }
  if (cur.trim()) lines.push(cur.trim());
  return lines;
}
/** n줄까지만. 잘리면 마지막 줄 끝을 …로 드러낸다 */
function fit(ctx, text, maxW, n) {
  const lines = wrap(ctx, text, maxW);
  if (lines.length <= n) return lines;
  let last = lines[n - 1];
  while (last && ctx.measureText(`${last}…`).width > maxW) last = last.slice(0, -1);
  return [...lines.slice(0, n - 1), `${last.trimEnd()}…`];
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function loadImage(src) {
  return new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
}

/** @returns {Promise<Blob>} */
export async function makeStory({ label, card, group, surfaces, week, alternatives = [], host }) {
  const cov = card.coverage;
  const S = surfaces.length;
  const lv = overlapLevel(cov) ?? 'medium';
  const allText = `${label}${card.name}${RISK_TEXT[lv]}${alternatives.join('')}0123456789AI곳중답변에등장이번주위최근번언급출처측정덜흔한대안빼둔반지선물겹침내품질평가아님기준횟수속요즘뜨는아는사람만브랜드고른`;
  if (document.fonts?.load) {
    await Promise.all([500, 600, 700, 800].map((w) => document.fonts.load(`${w} 40px "Gift Sans", "Pretendard Variable"`, allText).catch(() => {})));
  }
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const font = (w, s) => { ctx.font = `${w} ${s}px ${FONT}`; };

  // 배경: 화면과 같은 연회색 한 장
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);

  const X = 90, MAXW = W - 180;
  let y = 150;
  font(700, 40); ctx.fillStyle = C.accentInk; ctx.textBaseline = 'alphabetic';
  ctx.fillText('빼 둔 반지', X, y);
  font(500, 40); ctx.fillStyle = C.ink2;
  ctx.fillText(`내 ${label} 선물`, X + ctx.measureText('빼 둔 반지').width + 80, y);

  // 카드 (높이는 내용에 맞춤)
  const cardTop = 210;
  font(800, 96);
  const nameLines = fit(ctx, card.name, MAXW - 60, 3);
  const cardH = 900 + (nameLines.length - 1) * 112;
  ctx.fillStyle = C.card; rr(ctx, 60, cardTop, W - 120, cardH, 56); ctx.fill();

  y = cardTop + 130;
  font(600, 40); ctx.fillStyle = C.ink2; ctx.fillText(GROUP_TEXT[group] ?? '', X + 30, y);
  font(800, 96); ctx.fillStyle = C.ink;
  y += 30;
  for (const l of nameLines) { y += 112; ctx.fillText(l, X + 30, y); }

  // 위험도 알약
  y += 70;
  font(800, 50);
  const rt = RISK_TEXT[lv];
  const pw = ctx.measureText(rt).width + 80;
  const [bg, fg] = RISK_COLOR[lv];
  ctx.fillStyle = bg; rr(ctx, X + 30, y, pw, 96, 48); ctx.fill();
  ctx.fillStyle = fg; ctx.fillText(rt, X + 70, y + 66);

  // 큰 숫자 + 막대
  y += 250;
  font(800, 170); ctx.fillStyle = C.accentInk;
  const big = `${cov.surfaces_on}`;
  ctx.fillText(big, X + 30, y);
  const bw = ctx.measureText(big).width;
  font(800, 64); ctx.fillStyle = C.ink2; ctx.fillText(`/${S}곳`, X + 40 + bw, y);
  font(600, 40); ctx.fillStyle = C.ink2; ctx.fillText('AI 답변에 등장', X + 30, y + 70);
  const on = new Set(cov.on ?? []);
  const segY = y + 120, gap = 14, segW = (MAXW - 60 - gap * (S - 1)) / S;
  surfaces.forEach((s, i) => {
    ctx.fillStyle = on.has(s.model_id) ? C.accent : C.line;
    rr(ctx, X + 30 + i * (segW + gap), segY, segW, 24, 12); ctx.fill();
  });

  y = segY + 120;
  font(500, 38); ctx.fillStyle = C.ink2;
  ctx.fillText(`순위 ${card.rank}위 · 최근 4주 답변 ${cov.trials}번 중 ${cov.mentions}번 언급`, X + 30, y);

  // 대안
  let bottom = cardTop + cardH;
  if (alternatives.length) {
    const ay = cardTop + cardH + 40;
    font(800, 46);
    const alt = fit(ctx, alternatives.join(' · '), MAXW - 20, 2);
    const ah = 144 + alt.length * 56; // 두 줄이면 칸도 한 줄만큼 높인다
    bottom = ay + ah;
    ctx.fillStyle = C.card; rr(ctx, 60, ay, W - 120, ah, 44); ctx.fill();
    font(700, 38); ctx.fillStyle = C.blue; ctx.fillText('덜 흔한 대안', X + 10, ay + 72);
    font(800, 46); ctx.fillStyle = C.ink;
    alt.forEach((l, i) => ctx.fillText(l, X + 10, ay + 138 + i * 56));
  }

  // 남은 자리에 첫 화면의 3D 선물 상자 (못 불러오면 그냥 비워 둠)
  const gift = await loadImage('/img/gift.png');
  const room = H - 250 - (bottom + 30);
  if (gift && room > 140) {
    const gh = Math.min(room, 440), gw = gh * (1000 / 440);
    ctx.drawImage(gift, (W - gw) / 2, bottom + 30 + (room - gh) / 2, gw, gh);
  }

  // 출처
  font(800, 40); ctx.fillStyle = C.ink; ctx.fillText('출처: GenRank.com', X, H - 190);
  font(500, 40); ctx.fillStyle = C.ink2; ctx.fillText(`${weekLabel(week)} 측정`, X + ctx.measureText('출처: GenRank.com ').width + 40, H - 190);
  font(500, 34); ctx.fillStyle = C.ink2; ctx.fillText('AI 답변 속 언급 횟수 기준이며 품질 평가가 아니에요', X, H - 138);
  font(700, 34); ctx.fillStyle = C.accentInk; ctx.fillText(host, X, H - 84);

  return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('이미지를 만들지 못했어요'))), 'image/png'));
}
