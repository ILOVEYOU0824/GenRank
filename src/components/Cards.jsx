import { Children, useEffect, useRef, useState } from 'react';
import { genrankBrandUrl } from '../../lib/catalog.js';
import { photoSources } from '../../lib/photo-sources.js';
import { shoppingSearchUrl } from '../../lib/naver.js';
import { moveLabel, overlapLevel, RISK_TEXT, wa } from '../lib.js';
import { IconImage, IconOut, IconBag, CatIcon } from '../icons.jsx';

// 브랜드 사진: 카카오 이미지 검색 결과 (GenRank.com 데이터 아님). 원본이 막히면 카카오 썸네일, 그것도 안 되면 빈 칸
// eager: 첫 화면에 바로 보이는 사진(결론 카드)은 미루지 않고 가장 먼저 받는다
export function Photo({ c, imgs, bare = false, eager = false }) {
  const [src, setSrc] = useState(0);
  if (!imgs || imgs.status === 'off') return null;
  if (imgs.status === 'loading') return <div className="photo sk" aria-hidden="true" />;
  const p = imgs.items?.[c.id]?.photo;
  const list = photoSources(p);
  if (!p && imgs.state === 'pending' && !imgs.items?.[c.id]) return <div className="photo sk" aria-hidden="true" />; // 이 브랜드만 아직 찾는 중
  // 이 선물 종류에 쇼핑몰 사진이 하나도 없으면 사진 칸을 통째로 빼고, 일부만 있으면 빈 판으로 높이를 맞춘다
  if (!list[src] && bare) return null; // 결론 카드처럼 사진이 덤인 곳은 빈 판을 두지 않음
  if (!list[src]) return <div className="photo none" aria-hidden="true"><CatIcon k={imgs.slug} /></div>;
  return (
    <figure className="photo">
      <img src={list[src]} alt={p.title ? `${p.title} (상품 사진)` : `${c.name} 상품 사진`} width={p.width || 600} height={p.height || 600} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : undefined} decoding="async"
        referrerPolicy="no-referrer" onError={() => setSrc((n) => n + 1)} />
      <figcaption><a href={p.link} target="_blank" rel="noopener noreferrer nofollow">사진: {p.site}<span className="sr-only"> (원문, 새 창)</span></a></figcaption>
    </figure>
  );
}

// 네이버 쇼핑 검색 결과로 보내는 링크 (API 호출 없음, 광고·제휴 아님)
export function ShopLink({ c, shop }) {
  return (
    <a className="mini shop" href={shoppingSearchUrl(c.name, shop)} target="_blank" rel="noopener noreferrer">
      <IconBag />네이버 쇼핑<span className="sr-only">에서 가격 보기</span><IconOut /><span className="sr-only"> (새 창)</span>
    </a>
  );
}

function Mine({ c, onStory }) {
  if (!onStory || !c.coverage) return null;
  return (
    <button type="button" className="mini" onClick={() => onStory(c.id)}>
      <IconImage /><span className="sr-only">이걸로 살 거라면? </span>위험도 이미지
    </button>
  );
}

function Top({ c }) {
  const mv = moveLabel(c.previous_rank, c.rank, c.no_prev);
  return (
    <>
      <div className="card-top">
        <span className="rank">순위 <b className="num">{c.rank}위</b></span>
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

export function SafeCard({ c, surfaces, onStory, shop, imgs }) {
  return (
    <li className="card">
      <Photo c={c} imgs={imgs} />
      <Top c={c} />
      <Coverage c={c} surfaces={surfaces} />
      <ul className="facts">
        <li>최근 4주 답변 <b className="num">{c.coverage.trials}</b>번 중 <b className="num">{c.coverage.mentions}</b>번 언급</li>
        {c.previous_rank != null ? <li className="f-prev">지난주 <b className="num">{c.previous_rank}</b>위</li> : null}
      </ul>
      <div className="acts">
        <ShopLink c={c} shop={shop} />
        <Mine c={c} onStory={onStory} />
      </div>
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

export function RisingCard({ c, surfaces, outside, onStory, shop, imgs }) {
  const from = c.base_outside ? '4주 전 50위 밖' : `4주 전 ${c.base_rank}위`;
  return (
    <li className="card">
      <Photo c={c} imgs={imgs} />
      <Top c={c} />
      <div className="climb">
        <span className="gain num">+{c.gain}<small>계단{c.base_outside ? ' 이상' : ''}</small></span>
        <span className="from">{c.is_new ? <>새로 등장해 <b className="num">{c.rank}위</b></> : <>{from}에서 <b className="num">{c.rank}위</b>로</>}</span>
      </div>
      <Sparkline trend={c.trend} outside={outside} />
      {c.coverage ? <Meter c={c} surfaces={surfaces} /> : null}
      <ul className="facts">
        {c.coverage ? <li>AI {surfaces.length}곳 중 <b>{c.coverage.surfaces_on}</b>곳, 최근 4주 <b className="num">{c.coverage.mentions}</b>번 언급</li> : null}
      </ul>
      <div className="acts">
        <ShopLink c={c} shop={shop} />
        <Mine c={c} onStory={onStory} />
      </div>
    </li>
  );
}

export function HiddenCard({ c, surfaces, onStory, shop, imgs }) {
  const [a, b] = c.co_with;
  return (
    <li className="card">
      <Photo c={c} imgs={imgs} />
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
      <div className="acts">
        <ShopLink c={c} shop={shop} />
        <Mine c={c} onStory={onStory} />
      </div>
    </li>
  );
}

// 휴대폰: 카드를 화면 폭에 한 장씩(옆 카드가 잘려 보이지 않게) 넘기고, 아래 점으로 몇 번째인지 보여 준다.
// 넓은 화면(900px 이상)은 세 장을 한 줄에 다 보여 주므로 점을 숨긴다.
export function CardRail({ label, children }) {
  const ref = useRef(null);
  const n = Children.count(children);
  const [at, setAt] = useState(0);
  useEffect(() => {
    const ul = ref.current;
    if (!ul || n < 2 || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver((es) => {
      for (const e of es) if (e.isIntersecting) setAt([...ul.children].indexOf(e.target));
    }, { root: ul, threshold: 0.6 });
    [...ul.children].forEach((li) => io.observe(li));
    return () => io.disconnect();
  }, [n]);
  const go = (i) => {
    const ul = ref.current;
    const li = ul?.children[i];
    if (!li) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    ul.scrollTo({ left: li.offsetLeft - ul.offsetLeft - parseFloat(getComputedStyle(ul).paddingLeft), behavior: reduce ? 'auto' : 'smooth' });
  };
  return (
    <div className="rail">
      <ul className="cards" ref={ref} aria-label={label}>{children}</ul>
      {n > 1 ? (
        <div className="dots" role="group" aria-label={`${label} 넘겨 보기`}>
          {Array.from({ length: n }, (_, i) => (
            <button key={i} type="button" aria-label={`${n}장 중 ${i + 1}번째 카드`} aria-current={at === i ? 'true' : undefined} onClick={() => go(i)}><i /></button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
