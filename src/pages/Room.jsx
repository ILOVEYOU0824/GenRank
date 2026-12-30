// 함께 고르는 선물 방: /room/:id
// 방 정보는 /api/room (D1), 브랜드 목록·겹침 위험도는 /api/picks/{key} (저장된 GenRank.com 응답)
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, focusOn, getJSON, postJSON, roomToken, visitToken, savedNick, saveNick, saveRoom, usePicks, useManyPicks, RISK_TEXT, eul, shortDate } from '../lib.js';
import { CATALOG, GROUPS, catalogEntry, genrankCategoryUrl } from '../../lib/catalog.js';
import { ShareBar, useToast } from '../components/Share.jsx';
import { CatIcon, IconRoom, IconDone, IconClose, IconOut, IconFind } from '../icons.jsx';

const POLL = 15000;
const FIRST = 16;
const NAME = '함께 고르는 선물 방';
const BY_GROUP = GROUPS.map((g) => ({ ...g, items: CATALOG.filter((c) => c.group === g.id) }));

function useRoom(id, token) {
  const [st, setSt] = useState({ status: 'loading', room: null, error: null });
  const seq = useRef(0); // 늦게 도착한 옛 응답이 방금 고른 것을 덮지 않게
  const load = useCallback(async (quiet = false) => {
    const n = ++seq.current;
    if (!quiet) setSt((s) => ({ ...s, status: s.room ? 'done' : 'loading' }));
    try {
      const res = await fetch(`/api/room/${id}`, { headers: { Accept: 'application/json', ...(token ? { 'X-Room-Token': token } : {}) }, cache: 'no-store' });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new ApiError(body?.code ?? 'HTTP', body?.error ?? '방을 불러오지 못했어요');
      if (n === seq.current) setSt({ status: 'done', room: body, error: null });
    } catch (e) {
      if (n === seq.current) setSt((s) => (s.room && quiet && e.code !== 'ROOM_GONE' ? s : { status: 'error', room: null, error: e }));
    }
  }, [id, token]);
  useEffect(() => {
    load();
    const t = setInterval(() => { if (document.visibilityState === 'visible') load(true); }, POLL);
    const on = () => { if (document.visibilityState === 'visible') load(true); };
    document.addEventListener('visibilitychange', on);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', on); };
  }, [load]);
  return [st, (v) => { seq.current += 1; setSt(v); }, load];
}

/** 서버의 시각(UTC)을 한국 날짜로 */
const kstDay = (iso) => new Date(Date.parse(iso) + 9 * 3600_000).toISOString().slice(0, 10);

export default function Room({ id }) {
  const token = useMemo(() => visitToken(), []);
  const kept = useMemo(() => !!roomToken(), []); // 저장이 막힌 브라우저면 닫은 뒤 내 선택을 알아보지 못한다
  const [st, setSt, load] = useRoom(id, token);
  const room = st.room;
  // 지금 보고 있는 선물 종류: 직접 고른 것 → 내가 전에 고른 것 → 방을 만들 때 보던 것
  const [kind, setKind] = useState(null);
  const key = kind ?? room?.picks.find((p) => p.mine)?.category.key ?? room?.category.key;
  const entry = key ? catalogEntry(key) : null;
  const picks = usePicks(key, !!room);
  const many = useManyPicks(room ? room.picks.map((p) => p.category.key) : []);
  const [toastNode, toast] = useToast();
  const [nick, setNick] = useState(savedNick);
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  const [sel, setSel] = useState(null);
  const [changing, setChanging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  const name = room?.title || NAME;
  useEffect(() => { document.title = `${name} | 빼 둔 반지`; }, [name]);

  useEffect(() => { if (room) saveRoom({ id, title: room.title, expires_at: room.expires_at }); }, [id, room?.title, room?.expires_at]);

  if (st.status === 'loading') {
    return <div className="room"><div className="room-head"><div className="sk sk-line" /><div className="sk sk-title" /></div><div className="sk sk-verdict" /></div>;
  }
  if (st.status === 'error') {
    const gone = st.error?.code === 'ROOM_GONE';
    return (
      <section className="oops page-oops" role="alert">
        <h1>{gone ? '없거나 닫힌 방이에요.' : '방을 불러오지 못했어요.'}</h1>
        <p>{gone ? '선물 방은 만든 날부터 30일 동안 열려 있어요. 주소가 맞는지 확인해 주세요.' : st.error?.message}</p>
        <div className="btns">{gone ? null : <button type="button" className="btn" onClick={() => load()}>다시 시도</button>}<a className="btn ghost" href="/gifts#pick">선물 고르기</a></div>
      </section>
    );
  }

  const brands = picks.status === 'done' ? picks.brands : [];
  const S = picks.status === 'done' ? picks.surfaces.length : 0;
  const byId = new Map(brands.map((b) => [b.id, b]));
  const takenBy = new Map(room.picks.filter((p) => p.category.key === key).map((p) => [p.brand_id, p]));
  const sameKind = room.picks.filter((p) => p.category.key === key && !p.mine);
  const others = [...new Set(room.picks.map((p) => p.category.key))].filter((k) => k !== key).map(catalogEntry).filter(Boolean);
  const countOf = (k) => room.picks.filter((p) => p.category.key === k).length;
  const mine = room.picks.find((p) => p.mine);
  const choosing = !mine || changing;
  const norm = (s) => s.toLowerCase().replace(/\s+/g, '');
  const list = q ? brands.filter((b) => norm(b.name).includes(norm(q))) : brands;
  const shown = q || all ? list : list.slice(0, FIRST);
  const chosen = sel ? byId.get(sel) : null;

  function changeKind(k) { setKind(k); setSel(null); setQ(''); setAll(false); setErr(null); }

  async function confirm() {
    if (busy) return;
    const n = nick.trim();
    if (!n) { setErr('별명을 먼저 적어 주세요'); document.getElementById('room-nick')?.focus(); return; }
    setBusy(true); setErr(null);
    try {
      const r = await postJSON(`/api/room/${id}/pick`, { key, brand_id: sel, nick: n, token });
      saveNick(n);
      setSt({ status: 'done', room: r, error: null });
      setSel(null); setChanging(false); setQ('');
      focusOn('rp-mine');
      toast(`${chosen.name}${eul(chosen.name)} 골랐어요`);
    } catch (e) {
      setErr(e.message);
      if (e.code === 'TAKEN') load(true);
    } finally { setBusy(false); }
  }
  async function cancel() {
    if (busy) return;
    setBusy(true); setErr(null);
    try {
      const r = await postJSON(`/api/room/${id}/unpick`, { token });
      setSt({ status: 'done', room: r, error: null });
      setChanging(false);
      focusOn('rc-h');
      toast('내 선택을 지웠어요');
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }

  const share = {
    image: '/og/default.png',
    shareButton: '내 선물 고르기',
    path: `/room/${id}`,
    shareTitle: `${name}: 각자 살 선물 골라 줘`,
    shareText: `${name}. 각자 살 선물을 골라 두면, 이미 누가 고른 건 겹치지 않게 보여 줘`,
    shareDesc: '각자 살 선물을 골라 두세요. 이미 고른 브랜드가 보여서 같은 선물을 두 번 사지 않아요.',
  };

  return (
    <div className="room">
      <header className="room-head">
        <span className="r-ico"><IconRoom /></span>
        {room.title ? <p className="eyebrow">{NAME}</p> : null}
        <h1>{name}</h1>
        <p className="meta"><b className="num">{room.picks.length}명</b>이 골랐어요 · {shortDate(kstDay(room.expires_at))}까지 열려 있어요</p>
        <ShareBar entry={share} toast={toast} />
      </header>

      <section className="room-picks" aria-labelledby="rp-h">
        <h2 id="rp-h">지금까지 고른 선물</h2>
        {room.picks.length ? (
          <ul className="rp-list">
            {room.picks.map((p) => {
              const b = many[p.category.key]?.brands.find((x) => x.id === p.brand_id);
              return (
                <li key={`${p.category.key}:${p.brand_id}`} className={p.mine ? 'is-mine' : ''}>
                  <span className="rp-nick">{p.nick}{p.mine ? <span className="rp-me">나</span> : null}</span>
                  <span className="rp-what"><span className="rp-kind"><CatIcon k={p.category.slug} />{p.category.label}</span><b className="rp-brand">{p.name}</b></span>
                  {b?.level ? <span className={`risk ${b.level}`}>{RISK_TEXT[b.level]}</span> : null}
                </li>
              );
            })}
          </ul>
        ) : <p className="empty">아직 아무도 고르지 않았어요. 먼저 골라 보세요.</p>}
        {mine && !changing ? (
          <div className="rp-mine">
            <p id="rp-mine" tabIndex={-1}><IconDone /><span>나는 <b>{mine.name}</b>{eul(mine.name)} 골랐어요.{kept ? '' : ' 이 브라우저는 저장이 막혀 있어서, 화면을 닫으면 바꾸거나 지울 수 없어요.'}</span></p>
            <div className="btns">
              <button type="button" className="btn ghost" onClick={() => { setErr(null); setChanging(true); focusOn('rc-h'); }}>다른 걸로 바꾸기</button>
              <button type="button" className="btn ghost" onClick={cancel} aria-disabled={busy}><IconClose />지우기</button>
            </div>
            {err ? <p className="form-err" role="alert">{err}</p> : null}
          </div>
        ) : null}
      </section>

      {choosing ? (
        <section className="room-choose" aria-labelledby="rc-h">
          <h2 id="rc-h" tabIndex={-1}>{mine ? '다른 선물로 바꾸기' : '나는 뭘 살까?'}</h2>
          <div className="rc-field">
            <label htmlFor="room-nick">내 별명</label>
            <input id="room-nick" className="pick-q" maxLength={room.rules.nick_max} placeholder="예: 지수" value={nick} onChange={(e) => setNick(e.target.value)} autoComplete="nickname" />
          </div>
          <div className="rc-field">
            <label htmlFor="room-kind"><CatIcon k={entry.slug} />선물 종류 <span className="opt">{CATALOG.length}가지 중에서</span></label>
            <select id="room-kind" className="picker-select" value={key} onChange={(e) => changeKind(e.target.value)}>
              {BY_GROUP.map((g) => (
                <optgroup key={g.id} label={g.label}>
                  {g.items.map((c) => <option key={c.key} value={c.key}>{c.label}{countOf(c.key) ? ` (${countOf(c.key)}명이 골랐어요)` : ''}</option>)}
                </optgroup>
              ))}
            </select>
            {sameKind.length ? <p className="rc-same">{sameKind.map((p) => `${p.nick}님(${p.name})`).join(', ')}도 {entry.label} 선물이에요. 겹치는 게 싫다면 다른 종류를 골라 보세요.</p> : null}
          </div>
          {picks.status === 'loading' ? <div className="sk rc-wait" /> : null}
          {picks.status === 'off' ? <p className="empty">이번 주 브랜드 목록을 아직 받지 못했어요. 잠시 뒤 다시 열어 주세요.</p> : null}
          {picks.status === 'done' ? (
            <>
              <div className="rc-field">
                <label htmlFor="room-q"><IconFind />브랜드 찾기 <span className="opt">순위 안 {brands.length}개</span></label>
                <input id="room-q" className="pick-q" type="search" placeholder="브랜드 이름" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
              </div>
              {shown.length ? (
                <ul className="pick-chips rc-chips" aria-label="브랜드 고르기">
                  {shown.map((b) => {
                    const t = takenBy.get(b.id);
                    const other = t && !t.mine;
                    return (
                      <li key={b.id}>
                        <button type="button" aria-pressed={b.id === sel} disabled={other} onClick={() => { setSel(b.id); setErr(null); }}
                          aria-label={other ? `${b.name}, ${t.nick}님이 이미 고름` : undefined}>
                          <span className="pc-rank num">{b.rank}<span className="sr-only">위</span></span>{b.name}
                          {other ? <span className="rc-taken">{t.nick}</span> : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : <p className="empty">&lsquo;{q}&rsquo; 브랜드는 이 목록에 없어요.</p>}
              {!q && brands.length > FIRST ? (
                <button type="button" className="btn ghost pick-more" onClick={() => setAll((v) => !v)} aria-expanded={all}>{all ? '접기' : `전체 ${brands.length}개 보기`}</button>
              ) : null}
              {chosen ? (
                <div className="rc-confirm" aria-live="polite">
                  <p className="rc-name"><b>{chosen.name}</b> <span className="rc-rank">순위 {chosen.rank}위</span></p>
                  {chosen.coverage ? <p className="rc-say">AI {S}곳 중 <b className="num">{chosen.coverage.surfaces_on}곳</b> 답변에 나왔어요. {chosen.level ? <span className={`risk ${chosen.level}`}>{RISK_TEXT[chosen.level]}</span> : null}</p> : null}
                  {chosen.alternatives?.length ? <p className="rc-alt">덜 흔한 대안: {chosen.alternatives.map((a) => a.name).join(', ')}</p> : null}
                  <button type="button" className="btn" onClick={confirm} aria-disabled={busy}>{busy ? '고르는 중' : '이걸로 할게요'}</button>
                </div>
              ) : <p className="pick-hint">살 브랜드를 눌러 보세요. 이미 누가 고른 브랜드는 회색이에요.</p>}
              {err ? <p className="form-err" role="alert">{err}</p> : null}
              {mine ? <button type="button" className="btn ghost" onClick={() => { setChanging(false); setSel(null); setErr(null); focusOn('rp-mine'); }}>그대로 둘게요</button> : null}
            </>
          ) : null}
        </section>
      ) : null}

      <aside className="source" aria-label="데이터 출처">
        <p className="src">출처: <a href={genrankCategoryUrl(key)} target="_blank" rel="noopener">GenRank.com<IconOut /></a></p>
        {others.length ? <p>고른 다른 종류의 출처: {others.map((c, i) => <span key={c.key}>{i ? ', ' : ''}<a href={genrankCategoryUrl(c.key)} target="_blank" rel="noopener">GenRank.com {c.label}</a></span>)}</p> : null}
        <p>{picks.status === 'done' ? `${shortDate(picks.week_start)} 주 측정. ` : ''}순위와 겹침 위험도는 AI 답변 속 언급 횟수 기준이며 품질 평가가 아니에요.</p>
        <p>선물 방에는 방 이름, 별명, 고른 브랜드를 저장하고, 30일이 지나면 아무도 볼 수 없어요. 링크를 아는 사람은 누구나 볼 수 있어요.</p>
        <p><a href={`/c/${entry.slug}`}>{entry.label} 겹침 결과 보기</a> · <a href="/how#room">선물 방 규칙</a></p>
      </aside>
      {toastNode}
    </div>
  );
}
