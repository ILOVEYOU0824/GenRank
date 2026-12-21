import { genrankBrandUrl } from '../../lib/catalog.js';
import { moveLabel, overlapLevel, RISK_TEXT, wa, kstDay, won } from '../lib.js';
import { IconImage, IconOut, IconBag } from '../icons.jsx';

// 상품 사진·가격: 네이버 쇼핑 검색 결과 (GenRank.com 데이터 아님, 추천·보증 아님)
function Product({ c, shop }) {
  if (!shop || shop.status === 'off') return null;
  if (shop.status === 'loading') return <div className="prod-img sk" aria-hidden="true" />;
  const it = shop.items?.[c.id];
  if (!it) return null;
  const p = it.product;
  if (!p) {
    return (
      <a className="prod none" href={it.search_url} target="_blank" rel="noopener noreferrer">
        <span className="prod-img"><IconBag /></span>
        <span className="prod-meta">
          <span className="prod-title">네이버 쇼핑에서 찾아보기<IconOut /></span>
          <span className="prod-src">{c.name} 상품을 바로 찾지 못했어요</span>
        </span>
      </a>
    );
  }
  return (
    <a className="prod" href={p.link} target="_blank" rel="noopener noreferrer">
      <span className="prod-img"><img src={p.image} alt="" width="300" height="300" loading="lazy" decoding="async" referrerPolicy="no-referrer" /></span>
      <span className="prod-meta">
        <span className="prod-title">{p.title}</span>
        {p.price ? <span className="prod-price">최저 <b className="num">{won(p.price)}</b>원</span> : null}
        <span className="prod-src">네이버 쇼핑 검색 결과{p.mall ? ` · ${p.mall}` : ''} · {kstDay(shop.fetched_at)} 기준</span>
      </span>
      <span className="sr-only"> (네이버 쇼핑, 새 창)</span>
    </a>
  );
}

function Mine({ c, onStory }) {
  if (!onStory || !c.coverage) return null;
  return (
    <button type="button" className="mini" onClick={() => onStory(c.id)}>
      <IconImage />이걸로 살 거라면? 위험도 이미지
    </button>
  );
}

function Top({ c }) {
  const mv = moveLabel(c.previous_rank, c.rank);
  return (
    <>
      <div className="card-top">
        <span className="rank">이번 주 <b className="num">{c.rank}위</b></span>
        <span className={`move ${mv.cls}`} aria-label={mv.aria} title={mv.aria}>{mv.text}</span>
      </div>
      <h3>
        <a href={genrankBrandUrl(c.slug)} target="_blank" rel="noopener">
          {c.name}<IconOut /><span className="sr-only"> (GenRank.com 브랜드 페이지, 새 창)</span>
        </a>
      </h3>
    </>
  );
}

export function Meter({ c, surfaces }) {
  const on = new Set(c.coverage?.on ?? []);
  const S = surfaces.length;
  const off = surfaces.filter((s) => !on.has(s.model_id)).map((s) => s.name);
  const yes = surfaces.filter((s) => on.has(s.model_id)).map((s) => s.name);
  return (
    <div className="meter">
      <div className="meter-bar" role="img" aria-label={`AI ${S}곳 중 ${on.size}곳 답변에 등장`}>
        {surfaces.map((s) => <i key={s.model_id} className={on.has(s.model_id) ? 'on' : ''} title={`${s.name}: ${on.has(s.model_id) ? '나옴' : '안 나옴'}`} />)}
      </div>
      <p className="meter-note">
        {off.length === 0 ? <><b>{S}곳 모두</b> 답변에 나왔어요</>
          : yes.length > off.length ? <>안 나온 곳: <b>{off.join(', ')}</b></>
          : <>나온 곳: <b>{yes.join(', ') || '없음'}</b></>}
      </p>
    </div>
  );
}

function Coverage({ c, surfaces }) {
  const lv = overlapLevel(c.coverage);
  if (!c.coverage) return null;
  return (
    <>
      <div className="stat">
        <span className="big num">{c.coverage.surfaces_on}<small>/{surfaces.length}곳</small></span>
        <span className="stat-side">
          <span className="lbl">AI 답변에 등장</span>
          {lv ? <span className={`risk ${lv}`}>{RISK_TEXT[lv]}</span> : null}
        </span>
      </div>
      <Meter c={c} surfaces={surfaces} />
    </>
  );
}

export function SafeCard({ c, surfaces, onStory, shop }) {
  return (
    <li className="card">
      <Product c={c} shop={shop} />
      <Top c={c} />
      <Coverage c={c} surfaces={surfaces} />
      <ul className="facts">
        <li>최근 4주 답변 <b className="num">{c.coverage.trials}</b>번 중 <b className="num">{c.coverage.mentions}</b>번 언급</li>
        {c.previous_rank != null ? <li>지난주 <b className="num">{c.previous_rank}</b>위</li> : null}
      </ul>
      <Mine c={c} onStory={onStory} />
    </li>
  );
}

export function Sparkline({ trend, outside = 50 }) {
  const pts = trend.map((t) => ({ ...t, y: t.rank == null ? null : Math.min(t.rank, outside + 1) }));
  const vals = pts.filter((p) => p.y != null).map((p) => p.y);
  if (vals.length < 2) return null;
  const W = 300, H = 72, pad = 7;
  const maxY = Math.max(...vals), minY = Math.min(...vals);
  const span = Math.max(1, maxY - minY);
  const x = (i) => pad + (i * (W - pad * 2)) / Math.max(1, pts.length - 1);
  const y = (v) => pad + ((v - minY) / span) * (H - pad * 2); // 1위가 위쪽
  const segs = [];
  let cur = [];
  pts.forEach((p, i) => {
    if (p.y == null) { if (cur.length) segs.push(cur); cur = []; } else cur.push(`${x(i).toFixed(1)},${y(p.y).toFixed(1)}`);
  });
  if (cur.length) segs.push(cur);
  const last = pts.length - 1;
  const lastPt = pts[last].y == null ? null : pts[last];
  const label = pts.map((p) => `${p.week_start.slice(5).replace('-', '.')} ${p.rank == null ? '순위 없음' : p.rank > outside ? `${outside}위 밖` : `${p.rank}위`}`).join(', ');
  return (
    <figure className="spark">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`주별 순위: ${label}`}>
        <line className="spark-base" x1={pad} x2={W - pad} y1={y(minY)} y2={y(minY)} vectorEffect="non-scaling-stroke" />
        {segs.map((s, i) => <polyline key={i} className="spark-line" points={s.join(' ')} vectorEffect="non-scaling-stroke" />)}
        {lastPt ? <circle className="spark-dot" cx={x(last)} cy={y(lastPt.y)} r="4.5" vectorEffect="non-scaling-stroke" /> : null}
      </svg>
      <figcaption className="axis"><span>{pts[0].week_start.slice(5).replace('-', '.')}</span><span>위로 갈수록 높은 순위</span><span>{pts[last].week_start.slice(5).replace('-', '.')}</span></figcaption>
    </figure>
  );
}

export function RisingCard({ c, surfaces, outside, onStory, shop }) {
  const from = c.is_new ? '새로 등장' : c.base_outside ? '4주 전 50위 밖' : `4주 전 ${c.base_rank}위`;
  return (
    <li className="card">
      <Product c={c} shop={shop} />
      <Top c={c} />
      <div className="climb">
        <span className="gain num">+{c.gain}<small>계단</small></span>
        <span className="from">{from}에서 <b className="num">{c.rank}위</b>로</span>
      </div>
      <Sparkline trend={c.trend} outside={outside} />
      {c.coverage ? <Meter c={c} surfaces={surfaces} /> : null}
      <ul className="facts">
        {c.coverage ? <li>AI {surfaces.length}곳 중 <b>{c.coverage.surfaces_on}</b>곳, 최근 4주 <b className="num">{c.coverage.mentions}</b>번 언급</li> : null}
      </ul>
      <Mine c={c} onStory={onStory} />
    </li>
  );
}

export function HiddenCard({ c, surfaces, onStory, shop }) {
  const [a, b] = c.co_with;
  return (
    <li className="card">
      <Product c={c} shop={shop} />
      <Top c={c} />
      <p className="with">
        {a.name}{wa(a.name)} 같은 답변에 <b className="num">{a.answers}번</b>
        {b ? <>, {b.name}{wa(b.name)} <b className="num">{b.answers}번</b></> : null} 함께 나왔어요.
      </p>
      <Coverage c={c} surfaces={surfaces} />
      <ul className="facts">
        <li>최근 4주 답변 <b className="num">{c.coverage.trials}</b>번 중 <b className="num">{c.coverage.mentions}</b>번 언급</li>
        {c.sources?.[0] ? <li>주로 인용된 곳: <b>{c.sources[0].domain}</b> ({c.sources[0].answers}번)</li> : null}
      </ul>
      <Mine c={c} onStory={onStory} />
    </li>
  );
}
