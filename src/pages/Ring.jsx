import { useEffect, useRef, useState } from 'react';
import { useApi, shortDate } from '../lib.js';
import { BRANDS, FINGERS, HO_PAGES, START_MM, fingerNote, idOfHo, memoText, middle, sizesOf } from '../../lib/ring.js';
import { brandPageBlock, daysBlock, orderBlock, orderList, orderNote, pairBlock, questionBlock, questionTitle, ringFigure, sizesBlock, storesBlock, tableGaps, talkBlock, talkTitle } from '../../lib/ring-html.js';
import { ringDays } from '../../lib/dates.js';
import { QUESTIONS } from '../../lib/ring-question.js';
import RingTool from '../components/RingTool.jsx';
import Cover from '../components/Cover.jsx';
import AskStart from '../components/AskStart.jsx';
import { useToast } from '../components/Share.jsx';
import { addRing, clearRings, myAsks, savedRings } from '../ring-store.js';

export const RING_TITLE = '빼 둔 반지 | 상대 몰래 반지 호수 재기';
const START_HO = sizesOf(START_MM).ho;
const GAP = tableGaps.find((g) => g.mm === 54.4) ?? tableGaps[0];

/** /api/ring. 주소 끝 ?demo=empty|slow|error 로 데이터가 없을 때 화면을 볼 수 있다 */
export function useRing() {
  const api = useApi('/api/ring');
  const [demo, setDemo] = useState(null);
  useEffect(() => { setDemo(new URLSearchParams(window.location.search).get('demo')); }, []);
  if (demo === 'error') return { ...api, status: 'error', data: null };
  if (demo === 'slow') return { ...api, status: 'loading', data: null, slow: true };
  if (demo === 'empty') return { ...api, status: 'done', data: { week_start: api.data?.week_start, brands: [], talk: null } };
  return api;
}
export function DataNote({ api }) {
  if (api.status === 'loading' && api.slow) return <p className="r-note" role="status">AI가 꺼낸 브랜드를 받는 중이에요. 사이즈표는 먼저 볼 수 있어요.</p>;
  if (api.status === 'error') return <p className="r-note" role="status">AI가 꺼낸 브랜드를 지금 받지 못했어요. 사이즈표는 그대로 쓸 수 있어요. <button type="button" className="linkish" onClick={api.retry}>다시 받기</button></p>;
  if (api.status === 'done' && !api.data?.brands?.length) return <p className="r-note" role="status">이번 주에는 AI가 꺼낸 브랜드가 아직 없어요. 사이즈표만 보여 드려요.</p>;
  return null;
}

function Result({ runs, data, onAgain, onSaved, toast }) {
  const id = middle(runs.map((r) => r.mm));
  const s = sizesOf(id);
  const { demo, fitted } = runs.at(-1);
  const rough = !demo && !fitted; // 화면 크기를 안 맞춘 값은 주문에 쓰지 않게
  const [finger, setFinger] = useState('ring');
  const [saved, setSaved] = useState(false);
  const spread = Math.max(...runs.map((r) => r.mm)) - Math.min(...runs.map((r) => r.mm));
  async function copy() {
    const text = memoText(s, finger);
    try { await navigator.clipboard.writeText(text); toast('복사했어요. 문의할 때 붙여 넣으세요'); } catch { window.prompt('아래 메모를 복사해 주세요', text); }
  }
  return (
    <>
      <section className="r-out screen" id="result" aria-labelledby="out-h" tabIndex={-1}>
        <div className="r-top"><h2 id="out-h"><span className="r-ho num">{s.ho}호</span></h2><div dangerouslySetInnerHTML={{ __html: ringFigure(s) }} /></div>
        <p className="r-mm num">안지름 {s.id}mm, 둘레 {s.around}mm{runs.length > 1 ? `. ${runs.length}번 잰 값의 가운데` : ''}</p>
        {rough ? <p className="r-warn">화면 크기를 맞추지 않은 어림값이에요. 몇 호씩 틀릴 수 있으니, 카드로 맞추고 다시 잰 뒤에 주문하세요.</p> : null}
        {demo ? <p className="r-note">시범 반지의 안지름은 {demo}mm예요. {Math.abs(demo - id) < 0.05 ? '똑같이 쟀어요.' : `${Math.abs(demo - id).toFixed(1)}mm 다르게 쟀어요.`}</p> : null}
        {!demo && runs.length > 1 && spread > 0.4 ? <p className="r-warn">잴 때마다 {spread.toFixed(1)}mm 차이가 났어요. 반지 바로 위에서 내려다보고 한 번 더 재세요.</p> : null}
        <div dangerouslySetInnerHTML={{ __html: orderList(s, data) }} />
        <div className="btns">
          {demo || rough ? <button type="button" className="btn" onClick={onAgain}>{demo ? '진짜 반지 재기' : '카드로 맞추고 다시 재기'}</button> : null}
          <button type="button" className={demo || rough ? 'btn ghost' : 'btn'} onClick={copy}>주문 메모 복사</button>
          {demo || rough ? null : <button type="button" className="btn ghost" disabled={saved} onClick={() => { if (addRing({ id, ho: s.ho, finger, at: Date.now() })) { setSaved(true); onSaved(); } else toast('이 브라우저에는 저장할 수 없어요'); }}>{saved ? '저장했어요' : '이 폰에 저장'}</button>}
        </div>
      </section>
      <section className="r-sec r-before" aria-labelledby="bf-h">
        <h2 id="bf-h" className="sec-title">주문하기 전에.</h2>
        <fieldset className="r-finger">
          <legend>어느 손가락에 끼던 반지인가요?</legend>
          <div className="seg">{Object.entries(FINGERS).map(([k, t]) => <button type="button" key={k} aria-pressed={finger === k} onClick={() => setFinger(k)}>{t}</button>)}</div>
        </fieldset>
        <p className="r-note">{fingerNote[finger]} 폭이 넓은 반지는 더 끼어요.</p>
        {rough ? null : <p className="r-note">화면으로 잰 값이라 {Math.max(1, s.ho - 1)}호나 {s.ho + 1}호일 수도 있어요. 교환되는지 먼저 물어보세요.{demo ? null : <> <button type="button" className="linkish" onClick={onAgain}>한 번 더 재기</button></>}</p>}
        <div dangerouslySetInnerHTML={{ __html: storesBlock() + orderNote(s, data) }} />
      </section>
    </>
  );
}

/** 줄 날 네 주 전에 뜨는 캘린더 알림. 파일은 /api/remind가 만들고 아무것도 저장하지 않는다 */
function Remind({ days }) {
  const [date, setDate] = useState('');
  const tomorrow = new Date(Date.now() + 33 * 3600_000).toISOString().slice(0, 10);
  const ok = date >= tomorrow;
  return (
    <div className="r-remind">
      <ul className="r-days" data-slot="days" dangerouslySetInnerHTML={{ __html: daysBlock(days) }} />
      <div className="r-date">
        <label htmlFor="give">우리 기념일</label>
        <input id="give" type="date" min={tomorrow} value={date} onChange={(e) => setDate(e.target.value)} />
        <a className="btn ghost" href={ok ? `/api/remind?d=${date}` : undefined} aria-disabled={!ok}>캘린더에 넣기</a>
      </div>
      <p className="r-note">캘린더에는 ‘메모 확인’이라고만 보여요. 열면 이 사이트 주소가 있어요.</p>
    </div>
  );
}

export default function Ring() {
  useEffect(() => { document.title = RING_TITLE; }, []);
  const api = useRing();
  const [runs, setRuns] = useState([]);
  const [cover, setCover] = useState(false);
  const [round, setRound] = useState(0);
  const [mine, setMine] = useState({ rings: [], asks: [], days: [] });
  const [toastNode, toast] = useToast();
  const tool = useRef(null);
  useEffect(() => {
    setMine({ rings: savedRings(), asks: myAsks(), days: ringDays(Date.now()) });
  }, [runs]);
  const [pick, setPick] = useState(START_HO); // 재기 전에 밀어 보는 호수
  const s = sizesOf(runs.length ? middle(runs.map((r) => r.mm)) : pick === START_HO ? START_MM : idOfHo(pick));

  function done(mm, info) {
    // 시범으로 잰 값, 화면 크기를 다시 맞추기 전에 잰 값은 섞지 않는다
    setRuns((r) => [...r.filter((x) => x.demo === info.demo && x.fitted === info.fitted && x.scale === info.scale), { mm, at: Date.now(), ...info }]);
    requestAnimationFrame(() => requestAnimationFrame(() => { const el = document.getElementById('result'); el?.scrollIntoView(); el?.focus({ preventScroll: true }); }));
  }
  function again() {
    if (runs.at(-1)?.demo) setRuns([]);
    setRound((n) => n + 1);
    tool.current?.scrollIntoView();
  }

  const saved = mine.rings.length ? (
    <section className="r-sec r-keep" aria-labelledby="keep-h">
      <h2 id="keep-h" className="sec-title">저장한 호수.</h2>
      <ul className="r-saved">{mine.rings.map((r) => <li key={r.at}><a className="num" href={`/ring/${Math.min(25, Math.max(5, sizesOf(r.id).ho))}`}>{sizesOf(r.id).ho}호</a><span>{FINGERS[r.finger] ?? ''} 반지, {shortDate(new Date(r.at + 9 * 3600_000).toISOString().slice(0, 10))}에 잼</span></li>)}</ul>
      <p className="r-note">누르면 이번 주 AI가 많이 꺼낸 브랜드에서는 몇인지 보여요. 이 폰에만 있어요. <button type="button" className="linkish" onClick={() => { clearRings(); setMine((m) => ({ ...m, rings: [] })); }}>모두 지우기</button></p>
    </section>
  ) : null;

  return (
    <>
      <section className="r-hero screen" ref={tool} aria-label="반지 재기">
        <RingTool key={round} intro={round === 0} autoDemo={round === 0} onDone={done} onHide={() => setCover(true)}>
          <div className="rt-copy">
            <h1>상대 몰래, 반지 호수 재기.</h1>
            <p>빼 둔 반지를 폰 화면에 올리면 몇 호인지 나와요.</p>
          </div>
        </RingTool>
        <figure className="r-qr"><img src="/img/qr.svg" width="132" height="132" alt="이 주소를 폰으로 여는 QR 코드" loading="lazy" /><figcaption>반지는 폰 화면에 올려 재세요.</figcaption></figure>
      </section>
      {cover ? <Cover onBack={() => setCover(false)} /> : null}

      {runs.length ? <Result key={runs.at(-1).at} runs={runs} data={api.data} onAgain={again} onSaved={() => setMine((m) => ({ ...m, rings: savedRings() }))} toast={toast} /> : null}

      {saved}

      <section className="r-sec" aria-labelledby="sz-h">
        <h2 id="sz-h" className="sec-title">{runs.length ? `${s.ho}호 반지, 브랜드마다 숫자가 달라요.` : `${s.ho}호라면 이 숫자로 주문해요.`}</h2>
        {runs.length ? <p className="r-sub">방금 잰 반지는 이 숫자로 주문하세요.</p> : (
          <>
            <p className="r-sub">호수를 밀어 보세요. AI가 커플링 답에서 말한 반지마다 숫자가 바뀌어요.</p>
            <div className="r-pick"><label htmlFor="ho-pick" className="sr-only">호수</label><input id="ho-pick" type="range" min={HO_PAGES[0]} max={HO_PAGES.at(-1)} step="1" value={pick} aria-valuetext={`${pick}호`} onChange={(e) => setPick(Number(e.target.value))} /></div>
            <div data-slot="order" dangerouslySetInnerHTML={{ __html: orderBlock(s, api.data) }} />
          </>
        )}
        <DataNote api={api} />
        <div data-slot="sizes" dangerouslySetInnerHTML={{ __html: sizesBlock(s, api.data) }} />
        <p className="sz-foot">공식 표끼리도 호수가 달라요. 둘레 {GAP.mm}mm를 불가리 표는 {GAP.bulgari}호, 티파니 표는 {GAP.tiffany}호로 적어요. 불가리는 손가락, 티파니는 반지 안쪽을 잰 둘레예요. 여기서는 반지 안쪽을 재니, 불가리와 까르띠에는 한 호쯤 다를 수 있어요.</p>
      </section>

      <section className="r-tile r-pair" aria-labelledby="pr-h">
        <div className="r-pair-t">
          <h2 id="pr-h" className="sec-title">같은 손가락, 같은 까르띠에인데 숫자가 달라요.</h2>
          <div data-slot="pair" dangerouslySetInnerHTML={{ __html: pairBlock(s, api.data) }} />
        </div>
        <img src="/img/bands.webp" width="1200" height="1000" alt="폭이 넓은 금반지와 폭이 좁은 은색 반지" loading="lazy" decoding="async" />
      </section>

      <section className="r-sec r-talk" aria-labelledby="tk-h">
        <h2 id="tk-h" className="sec-title" data-slot="talk-h">{talkTitle(api.data)}</h2>
        <div data-slot="talk" dangerouslySetInnerHTML={{ __html: talkBlock(api.data) }} />
      </section>

      <div className="r-two">
        <section className="r-tile r-ask" id="ask" aria-labelledby="ask-h">
          <h2 id="ask-h" className="sec-title">직접 못 재면, 친구에게.</h2>
          <p className="r-sub">같이 사는 가족이나 친한 친구에게 링크를 보내세요. 잰 호수는 나와 그 친구만 볼 수 있어요.</p>
          <AskStart toast={toast} />
          {mine.asks.length ? <p className="r-note">{mine.asks.map((a, i) => <a key={a.id} href={`/ask/${a.id}`}>{mine.asks.length > 1 ? `부탁 ${i + 1} ` : '지난 부탁 '}확인하기</a>)}</p> : null}
          <img src="/img/dish.webp" width="1200" height="960" alt="하얀 접시에 빼 둔 금반지" loading="lazy" decoding="async" />
        </section>
        <section className="r-tile r-day" aria-labelledby="day-h">
          <h2 id="day-h" className="sec-title">줄 날을 정해 두세요.</h2>
          <p className="r-sub">네 주 전 아침에 캘린더가 알려 줘요. 주문하고 사이즈를 바꿀 시간이에요.</p>
          <Remind days={mine.days} />
          <img src="/img/box.webp" width="1200" height="1000" alt="빨간 상자에 담긴 반지" loading="lazy" decoding="async" />
        </section>
      </div>

      <nav className="r-sec r-nums" aria-labelledby="nums-h">
        <h2 id="nums-h" className="sec-title">호수를 이미 안다면.</h2>
        <ul>{HO_PAGES.map((n) => <li key={n}><a href={`/ring/${n}`}>{n}호</a></li>)}</ul>
      </nav>
      {toastNode}
    </>
  );
}

/** /ring/{브랜드}: 호수를 이 브랜드 숫자로 */
export function RingBrand({ table }) {
  const name = BRANDS[table];
  useEffect(() => { document.title = `${name} 반지 사이즈표와 한국 호수 | 빼 둔 반지`; }, [name]);
  const api = useRing();
  return (
    <>
      <section className="r-out r-brand" aria-labelledby="br-h">
        <h1 id="br-h" className="r-h">{name} 반지 사이즈.</h1>
        <p className="r-sub">상대가 끼던 반지의 호수를 {name} 숫자로 바꿔 보세요.</p>
        <div className="btns"><a className="btn" href="/">호수부터 재기</a></div>
        <DataNote api={api} />
        <img src="/img/dish.webp" width="1200" height="960" alt="하얀 접시에 빼 둔 금반지" />
      </section>
      <div dangerouslySetInnerHTML={{ __html: brandPageBlock(table, api.data) }} />
    </>
  );
}

/** /ring/{호수}: 이미 아는 호수를 브랜드별 숫자로 */
export function RingSize({ ho }) {
  useEffect(() => { document.title = `${ho}호 반지 안지름과 브랜드별 사이즈 | 빼 둔 반지`; }, [ho]);
  const api = useRing();
  const s = sizesOf(idOfHo(ho));
  return (
    <>
      <section className="r-out r-size" aria-labelledby="ho-h">
        <div className="r-top"><h1 id="ho-h"><span className="r-ho num">{ho}호</span></h1><div dangerouslySetInnerHTML={{ __html: ringFigure(s) }} /></div>
        <p className="r-mm num">안지름 {s.id}mm, 둘레 {s.around}mm</p>
        <div className="btns"><a className="btn" href="/">빼 둔 반지로 재기</a></div>
      </section>
      <section className="r-sec" aria-labelledby="sz-h">
        <h2 id="sz-h" className="sec-title">{ho}호 반지를 브랜드마다 이렇게 불러요.</h2>
        <DataNote api={api} />
        <div dangerouslySetInnerHTML={{ __html: orderBlock(s, api.data) + sizesBlock(s, api.data) }} />
      </section>
      <nav className="r-sec r-nums" aria-label="다른 호수"><ul>{HO_PAGES.map((n) => <li key={n}><a href={`/ring/${n}`} aria-current={n === ho ? 'page' : undefined}>{n}호</a></li>)}</ul></nav>
    </>
  );
}

/** /q/{질문}: 센 AI 답을 하나씩 */
export function RingQuestion({ slug }) {
  const api = useApi(`/api/ringq/${slug}`);
  const d = api.data;
  useEffect(() => { document.title = d ? questionTitle(d) : `AI 답 모두 보기 | 빼 둔 반지`; }, [d]);
  if (d) return <div dangerouslySetInnerHTML={{ __html: questionBlock(d) }} />;
  return (
    <section className="r-out screen" aria-busy={api.status === 'loading'}>
      <h1 className="r-h">“{QUESTIONS[slug]}”</h1>
      {api.status === 'error' ? <p className="r-note" role="alert">답을 지금 받지 못했어요. <button type="button" className="linkish" onClick={api.retry}>다시 받기</button></p> : <><div className="sk r-sk" /><span className="sr-only" role="status">불러오는 중</span></>}
    </section>
  );
}
