// /ask/{id}: 친구가 여는 화면(재서 보내기)과 부탁한 사람이 여는 화면(결과 보기)
import { useCallback, useEffect, useState } from 'react';
import { getJSON, postJSON, visitToken } from '../lib.js';
import { sizesOf } from '../../lib/ring.js';
import { ringLabel } from '../../lib/ring-lines.js';
import { orderBlock, orderRings, ringFigure, sizesBlock, storesBlock } from '../../lib/ring-html.js';
import RingTool from '../components/RingTool.jsx';
import Cover from '../components/Cover.jsx';
import { SendAsk } from '../components/AskStart.jsx';
import { useToast } from '../components/Share.jsx';
import { addRing, savedRings } from '../ring-store.js';
import { DataNote, StoreAsk, koDay, kstDay, useRing } from './Ring.jsx';

export default function Ask({ id }) {
  const [st, setSt] = useState({ status: 'loading' });
  const [again, setAgain] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cover, setCover] = useState(false);
  const [toastNode, toast] = useToast();
  const [sent, setSent] = useState(false); // 방금 보냈다. 화면 읽어 주기가 결과를 읽게 제목으로 초점을 옮긴다
  const [kept, setKept] = useState(null); // 저장한 반지와 안지름. 반지를 바꾸거나 친구가 다시 재면 다시 저장할 수 있다
  const [buy, setBuy] = useState(''); // 살 반지. 고르기 전에는 AI 답에 가장 많이 나온 것
  const ring = useRing();
  const load = useCallback(() => getJSON(`/api/ask/${id}`, { cache: 'no-store', headers: { 'X-Room-Token': visitToken() } })
    .then((ask) => { setSt({ status: 'done', ask }); return ask; })
    .catch((e) => { setSt((s) => (s.ask && e.code !== 'ASK_GONE' ? s : { status: 'error', error: e })); return e.code === 'ASK_GONE' ? 'gone' : null; }), [id]); // 부탁한 사람이 지웠으면 열어 둔 화면에서도 호수를 거둔다
  async function check() {
    const ask = await load();
    if (!ask) toast('확인하지 못했어요. 인터넷 연결을 보고 다시 눌러 주세요'); else if (ask !== 'gone' && !ask.answered) toast('아직 안 왔어요');
  }
  useEffect(() => { if (sent) document.getElementById('sent-h')?.focus(); }, [sent]);
  const at = st.ask?.mine && st.ask.answered ? Date.parse(st.ask.answered_at) : null;
  useEffect(() => { const old = at && savedRings().find((r) => r.at === at || r.ask === id); if (old) { setKept(`${old.ring} ${old.id}`); if (old.ring) setBuy(old.ring); } }, [at, id]);
  useEffect(() => {
    document.title = '잠깐 도와줘';
    load();
    // 다른 앱에 갔다 돌아오면 새로 확인한다
    const on = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, [load]);

  async function send(mm, info) {
    if (info.demo) { toast('시범 반지예요. 치우고 진짜 반지를 재 주세요'); return; }
    setBusy(true);
    try { setSt({ status: 'done', ask: await postJSON(`/api/ask/${id}/answer`, { token: visitToken(), mm }) }); setAgain(false); setSent(true); } catch (e) { toast(e.message); if (e.code === 'ASK_DONE' || e.code === 'ASK_GONE') load(); }
    setBusy(false);
  }

  if (st.status === 'loading') return <section className="r-out screen" aria-busy="true"><div className="sk r-sk" /><span className="sr-only" role="status">불러오는 중</span></section>;
  if (st.status === 'error') {
    const gone = st.error.code === 'ASK_GONE';
    return <section className="oops page-oops" role="alert"><h1>{gone ? '끝난 부탁이에요.' : '지금은 열 수 없어요.'}</h1><p>{st.error.message}</p><div className="btns">{gone ? null : <button type="button" className="btn" onClick={load}>다시 시도</button>}<a className="btn ghost" href="/">직접 재기</a></div></section>;
  }
  const { ask } = st;
  if (ask.mine) {
    if (!ask.answered) {
      return <section className="r-out screen"><h1 className="r-h">아직 재기 전이에요.</h1><p className="r-sub">친구가 재서 보내면 여기에 호수가 떠요.</p><SendAsk id={id} toast={toast} /><p className="r-note"><button type="button" className="linkish" onClick={check}>지금 확인하기</button></p>{toastNode}</section>;
    }
    const s = sizesOf(ask.mm);
    const rings = orderRings(s, ring.data), want = rings.find((r) => r.id === buy) ?? rings[0], now = `${want?.id} ${ask.mm}`;
    return (
      <>
        {cover ? <Cover onBack={() => setCover(false)} /> : null}
        <section className="r-out"><button type="button" className="linkish r-hide" onClick={() => setCover(true)}>가리기</button><div className="r-top"><h1><span className="r-ho num">{s.ho}호</span></h1><div dangerouslySetInnerHTML={{ __html: ringFigure(s) }} /></div><p className="r-mm num">친구가 잰 안지름 {s.id}mm, 둘레 {s.around}mm <button type="button" className="linkish" aria-disabled={kept === now} onClick={() => { if (kept === now) return; if (addRing({ id: ask.mm, ho: s.ho, at, ask: id, ring: want?.id })) { setKept(now); if (want) setBuy(want.id); } else toast('이 브라우저에는 저장할 수 없어요'); }}>{kept === now ? '저장했어요' : kept ? '바꾼 대로 저장' : '이 폰에 저장'}</button></p><p className="r-note">이 링크에서는 {koDay(kstDay(Date.parse(ask.expires_at)))}까지만 보여요.</p><p className="r-note">화면으로 잰 값이라 한 호쯤 다를 수 있어요. 교환되는지 먼저 확인하고 사세요.</p></section>
        <section className="r-sec"><h2 className="sec-title">반지마다 이 숫자로 주문하세요.</h2><DataNote api={ring} /><div dangerouslySetInnerHTML={{ __html: orderBlock(s, ring.data) }} />
          {want ? <div className="r-kept"><p className="od-ai"><label htmlFor="buy">살 반지</label><select id="buy" value={want.id} onChange={(e) => setBuy(e.target.value)}>{rings.map((r) => <option key={r.id} value={r.id}>{ringLabel(r)}</option>)}</select></p><StoreAsk key={want.id} id="ask-next" s={s} ring={want} /></div> : null}
          <div dangerouslySetInnerHTML={{ __html: storesBlock() + sizesBlock(s, ring.data) }} /></section>
        {toastNode}
      </>
    );
  }
  if (ask.answered && !again) {
    return <section className="r-out screen"><h1 className="r-h" id="sent-h" tabIndex={-1}>{ask.helper ? '보냈어요. 고마워요.' : '다른 친구가 먼저 재 줬어요.'}</h1><p className="r-sub">{ask.helper ? '호수는 부탁한 사람에게만 보여요. 반지는 있던 자리에 두세요.' : '이제 안 재도 돼요. 링크를 만든 분은 만들 때 쓴 브라우저에서 열어야 호수가 보여요.'}</p>{ask.helper ? <div className="btns"><button type="button" className="btn ghost" onClick={() => { setSent(false); setAgain(true); }}>다시 재서 고치기</button></div> : null}</section>;
  }
  return (
    <>
      <section className="r-hero screen" aria-label="친구 반지 재기">
        <RingTool intro={!again} cardFirst startLabel="재 볼게" onDone={send} onHide={() => setCover(true)} doneLabel={busy ? '보내는 중' : '이 크기로 보내기'} busy={busy}>
          <div className="rt-copy"><h1>반지 하나만 몰래 재 줘.</h1><p>빼 둔 반지를 이 화면에 올리면 돼요. 1분이면 끝나요.</p></div>
        </RingTool>
      </section>
      <p className="r-note r-owner">링크를 만든 분은 만들 때 쓴 브라우저에서 여세요.</p>
      {cover ? <Cover onBack={() => setCover(false)} /> : null}
      {toastNode}
    </>
  );
}
