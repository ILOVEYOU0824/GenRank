// "내가 고른 브랜드는?"과 "지난주보다" 한 줄. 데이터: /api/picks/{key} (저장된 GenRank.com 응답만 읽음)
import { useEffect, useMemo, useRef, useState } from 'react';
import { genrankBrandUrl } from '../../lib/catalog.js';
import { focusOn, moveLabel, RISK_TEXT, ro, wa, shortDate, weekLabel } from '../lib.js';
import { Meter, ShopLink } from './Cards.jsx';
import { ShareBar } from './Share.jsx';
import { IconFind, IconOut, IconWeek } from '../icons.jsx';

const FIRST = 12; // 처음 보여 줄 브랜드 칩 수

// 겹침 위험도마다 한 문장. 계산식은 세 묶음과 같다 (설명 화면에 공개)
function sayLevel(b, S) {
  const n = b.coverage?.surfaces_on ?? 0;
  switch (b.level) {
    case 'very_high': return `AI ${S}곳 모두 답변에 꺼낸 브랜드예요. 받는 사람이 이미 받았을 수 있어요.`;
    case 'high': return `AI ${S}곳 중 ${n}곳이 꺼냈어요. 다른 사람과 겹칠 수 있어요.`;
    case 'medium': return `AI ${S}곳 중 ${n}곳만 꺼냈어요. 아주 흔하지는 않아요.`;
    case 'low': return `AI ${S}곳 중 ${n}곳만 꺼냈어요. 덜 흔한 편이에요.`;
    default: return '이 브랜드는 AI별로 나눈 언급 정보가 없어요.';
  }
}

const names = (list, max = 3) => {
  const shown = list.slice(0, max).map((x) => x.name).join(', ');
  return list.length > max ? `${shown} 외 ${list.length - max}개` : shown;
};

/** 지난주와 비교한 10위 안 변화 한 줄 (측정 방법이 바뀐 주는 비교하지 않음) */
export function WeeklyLine({ picks, label }) {
  const w = picks?.weekly;
  if (!w || !w.previous_week) return null;
  const lines = [];
  if (!w.comparable) lines.push(w.why === 'METHOD' ? <>측정 방법이 바뀌어 지난주 순위와는 비교하지 않아요.</> : <>지난주 순위 기록을 받지 못해 이번에는 비교하지 못했어요.</>);
  else {
    if (w.top) lines.push(<>1위가 <b>{w.top.from}</b>에서 <b>{w.top.to}</b>{ro(w.top.to)} 바뀌었어요.</>);
    if (w.entered.length) lines.push(<>{w.top_n}위 안에 새로 들어온 브랜드: <b>{names(w.entered)}</b></>);
    if (w.left.length) lines.push(<>{w.top_n}위 밖으로 나간 브랜드: <b>{names(w.left)}</b></>);
    if (!lines.length) lines.push(<>{w.top_n}위 안 브랜드는 지난주와 같아요.</>);
  }
  return (
    <section className="weekly" aria-label="지난주와 달라진 점">
      <p className="weekly-h"><IconWeek />지난주({shortDate(w.previous_week)} 주)보다</p>
      <ul>{lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
      <p className="v-src">출처: <a href={picks.attribution.url} target="_blank" rel="noopener">GenRank.com {label}</a>, {weekLabel(picks.week_start)} 측정</p>
    </section>
  );
}

function Panel({ b, S, surfaces, entry, toast, onStory, onPick, week, shop }) {
  const mv = moveLabel(b.previous_rank, b.rank, b.no_prev);
  const share = {
    ...entry,
    path: `/c/${entry.slug}?b=${encodeURIComponent(b.slug)}`,
    shareTitle: `내가 고른 ${b.name}, 겹칠까?`,
    shareText: `${entry.label} 선물로 ${b.name} 어때? AI ${S}곳 중 ${b.coverage?.surfaces_on ?? 0}곳 답변에 나왔대. 남들도 살 선물인지 확인해 봐`,
    shareDesc: b.coverage
      ? `${b.name}, AI ${S}곳 중 ${b.coverage.surfaces_on}곳 답변에 나왔어요. ${RISK_TEXT[b.level] ?? ''}. 출처: GenRank.com${week ? ` ${shortDate(week)} 주` : ''}`
      : `${b.name}, ${entry.label} 순위 ${b.rank}위. 출처: GenRank.com${week ? ` ${shortDate(week)} 주` : ''}`,
  };
  return (
    <div className="pick-panel g-safe">
      <div className="card-top">
        <span className="rank">순위 <b className="num">{b.rank}위</b></span>
        <span className={`move ${mv.cls}`} aria-label={mv.aria} title={mv.aria}>{mv.text}</span>
      </div>
      <h3 id="pick-h" tabIndex={-1}>
        <a href={genrankBrandUrl(b.slug)} target="_blank" rel="noopener">
          {b.name}<IconOut /><span className="sr-only"> (GenRank.com 브랜드 페이지, 새 창)</span>
        </a>
      </h3>
      {b.coverage ? (
        <>
          <div className="stat">
            <span className="big num">{b.coverage.surfaces_on}<small>/{S}곳</small></span>
            <span className="stat-side">
              <span className="lbl">AI 답변에 등장</span>
              {b.level ? <span className={`risk ${b.level}`}>{RISK_TEXT[b.level]}</span> : null}
            </span>
          </div>
          <Meter c={b} surfaces={surfaces} />
        </>
      ) : null}
      <p className="pick-say">{sayLevel(b, S)}</p>
      {b.coverage ? <p className="pick-fact">최근 4주 답변 <b className="num">{b.coverage.trials}</b>번 중 <b className="num">{b.coverage.mentions}</b>번 언급</p> : null}

      {b.alternatives?.length ? (
        <div className="alts">
          <p className="alts-h">대신 이건 어때요?</p>
          <p className="alts-sub">{b.name}{wa(b.name)} 같은 답변에 함께 나왔지만, AI {S}곳 중 {S - 2}곳 이하만 꺼낸 브랜드예요.</p>
          <ul>
            {b.alternatives.map((a) => (
              <li key={a.id}>
                <button type="button" className="alt" onClick={() => onPick(a.id, true)}>
                  <span className="alt-name">{a.name}</span>
                  <span className="alt-meta">AI {S}곳 중 <b className="num">{a.surfaces_on}</b>곳 · 함께 나온 답변 <b className="num">{a.co_answers}</b>번 · {a.rank}위</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <ShopLink c={b} shop={shop} />
      <ShareBar entry={share} toast={toast} surfaces={S} week={week} onStory={b.coverage ? onStory : null} storyId={b.id} storyLabel="위험도 이미지" />
    </div>
  );
}

/** 사려던 브랜드를 골라 겹침 위험도 확인 */
export function BrandCheck({ picks, entry, toast, onStory, initialSlug, shop }) {
  const brands = picks.brands;
  const S = picks.surfaces.length;
  const [sel, setSel] = useState(() => brands.find((b) => b.slug === initialSlug)?.id ?? null);
  const [all, setAll] = useState(false);
  const [q, setQ] = useState('');
  const panelRef = useRef(null);
  const ref = useRef(null);

  // 공유 링크(?b=브랜드)로 들어오면 이 칸으로 내려 준다
  useEffect(() => {
    if (initialSlug && sel) requestAnimationFrame(() => ref.current?.scrollIntoView({ block: 'start' }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const norm = (s) => s.toLowerCase().replace(/\s+/g, '');
  const shown = useMemo(() => {
    const list = q ? brands.filter((b) => norm(b.name).includes(norm(q))) : brands;
    const cut = q || all ? list : list.slice(0, FIRST);
    // 고른 브랜드는 접혀 있어도 보이게
    const chosen = brands.find((b) => b.id === sel);
    return chosen && !cut.includes(chosen) && !q ? [...cut, chosen] : cut;
  }, [brands, q, all, sel]);

  const pick = (id, fromAlt = false) => {
    setSel(id);
    if (fromAlt) { requestAnimationFrame(() => panelRef.current?.scrollIntoView({ block: 'nearest' })); focusOn('pick-h'); }
  };
  const b = brands.find((x) => x.id === sel);

  return (
    <section className="group screen g-safe pick" id="check" aria-labelledby="check-h" ref={ref}>
      <div className="group-head">
        <span className="badge-ico"><IconFind /></span>
        <h2 id="check-h">내가 고른 브랜드는?</h2>
        <p>사려던 브랜드를 누르면, AI {S}곳 중 몇 곳 답변에 나왔는지 보여 드려요. 순위 안 브랜드 {brands.length}개.</p>
        <p className="v-src">출처: <a href={picks.attribution.url} target="_blank" rel="noopener">GenRank.com {entry.label}</a>, {weekLabel(picks.week_start)} 측정</p>
      </div>
      <div className="pick-body">
        <label className="sr-only" htmlFor="pick-q">브랜드 이름으로 찾기</label>
        <input id="pick-q" className="pick-q" type="search" placeholder="브랜드 이름으로 찾기" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
        {shown.length ? (
          <ul className="pick-chips" aria-label="브랜드 고르기">
            {shown.map((x) => (
              <li key={x.id}>
                <button type="button" aria-pressed={x.id === sel} onClick={() => pick(x.id)}>
                  <span className="pc-rank num">{x.rank}<span className="sr-only">위</span></span>{x.name}
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="empty">&lsquo;{q}&rsquo; 브랜드는 이 목록에 없어요. 한글·영어 이름을 바꿔 찾아보세요.</p>}
        {!q && brands.length > FIRST ? (
          <button type="button" className="btn ghost pick-more" onClick={() => setAll((v) => !v)} aria-expanded={all}>
            {all ? '접기' : `전체 ${brands.length}개 보기`}
          </button>
        ) : null}
        <p className="sr-only" role="status">{b ? `${b.name}, ${sayLevel(b, S)}` : ''}</p>
        <div ref={panelRef}>
          {b ? <Panel b={b} S={S} surfaces={picks.surfaces} entry={entry} toast={toast} onStory={onStory} onPick={pick} week={picks.week_start} shop={shop} />
            : <p className="pick-hint">위에서 브랜드를 하나 눌러 보세요.</p>}
        </div>
      </div>
    </section>
  );
}
