import { genrankBrandUrl } from '../../lib/catalog.js';
import { moveLabel, overlapLevel, RISK_TEXT, wa } from '../lib.js';

function Mine({ c, onStory }) {
  if (!onStory || !c.coverage) return null;
  return <button type="button" className="mini" onClick={() => onStory(c.id)}>이걸로 살 거라면? 겹침 위험도 이미지</button>;
}

function Top({ c }) {
  const mv = moveLabel(c.previous_rank, c.rank);
  return (
    <div className="card-top">
      <div className="rank num" aria-label={`이번 주 ${c.rank}위`}><small>이번 주</small>{c.rank}위</div>
      <h3><a href={genrankBrandUrl(c.slug)} target="_blank" rel="noopener">{c.name}<span className="sr-only"> (GenRank.com 브랜드 페이지, 새 창)</span></a></h3>
      <span className={`move ${mv.cls}`} aria-label={mv.aria} title={mv.aria}>{mv.text}</span>
    </div>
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
      <ul className="facts">
        {off.length === 0 ? <li><b>{S}곳 모두</b> 답변에 나왔어요</li>
          : yes.length > off.length ? <li>안 나온 곳: <b>{off.join(', ')}</b></li>
          : <li>나온 곳: <b>{yes.join(', ') || '없음'}</b></li>}
      </ul>
    </div>
  );
}

function Coverage({ c, surfaces, big = true }) {
  const lv = overlapLevel(c.coverage);
  if (!c.coverage) return null;
  return (
    <>
      <div className="stat">
        {big ? <span className="big num">{c.coverage.surfaces_on}<small>/{surfaces.length}곳</small></span> : null}
        <span className="lbl">AI 답변에 등장</span>
        {lv ? <span className={`risk ${lv}`}>{RISK_TEXT[lv]}</span> : null}
      </div>
      <Meter c={c} surfaces={surfaces} />
    </>
  );
}

export function SafeCard({ c, surfaces, onStory }) {
  return (
    <li className="card">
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
  const W = 300, H = 64, pad = 6;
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
  const label = pts.map((p) => `${p.week_start.slice(5).replace('-', '.')} ${p.rank == null ? '순위 없음' : p.rank > outside ? `${outside}위 밖` : `${p.rank}위`}`).join(', ');
  return (
    <figure className="spark" style={{ margin: '12px 0 2px' }}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`주별 순위: ${label}`}>
        <line x1={pad} x2={W - pad} y1={y(minY)} y2={y(minY)} stroke="#e6d8c3" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
        {segs.map((s, i) => (
          <polyline key={i} points={s.join(' ')} fill="none" stroke="#2b6e4c" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        ))}
        {pts.map((p, i) => (p.y == null ? null : (
          <circle key={i} cx={x(i)} cy={y(p.y)} r={i === last ? 4.5 : 2.5} fill={i === last ? '#2b6e4c' : '#fffdf9'} stroke="#2b6e4c" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        )))}
      </svg>
      <figcaption className="axis"><span>{pts[0].week_start.slice(5).replace('-', '.')}</span><span>위로 갈수록 높은 순위</span><span>{pts[last].week_start.slice(5).replace('-', '.')}</span></figcaption>
    </figure>
  );
}

export function RisingCard({ c, surfaces, outside, onStory }) {
  const from = c.is_new ? '새로 등장' : c.base_outside ? '4주 전 50위 밖' : `4주 전 ${c.base_rank}위`;
  return (
    <li className="card">
      <Top c={c} />
      <div className="climb">
        <span className="from num">{from} →</span>
        <span className="to num">{c.rank}위</span>
        <span className="gain num">+{c.gain}계단</span>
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

export function HiddenCard({ c, surfaces, onStory }) {
  const [a, b] = c.co_with;
  return (
    <li className="card">
      <Top c={c} />
      <p className="with">
        {a.name}{wa(a.name)} 같은 답변에 <b className="num">{a.answers}번</b>
        {b ? <>, {b.name}{wa(b.name)} <b className="num">{b.answers}번</b></> : null} 함께 나왔어요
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
