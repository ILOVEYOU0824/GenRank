import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { focusOn, postJSON, roomToken, useApi, shortDate } from '../lib.js';
import { BRANDS, FINGERS, HO_PAGES, START_MM, fingerNote, idOfHo, memoText, middle, refit, scaleAt, sizesOf } from '../../lib/ring.js';
import { askText, numOf, ringLabel, ringsFor } from '../../lib/ring-lines.js';
import { annivDay, LEAD_DAYS, remindDate } from '../../lib/remind.js';
import { numHtml, rowNote, roughLine, brandNums, brandPageBlock, daysBlock, freshBlock, heroLine, keptLine, missLine, orderBlock, askedAIs, orderNote, orderRings, pairSource, priceUrl, quatreBlock, quatreFixTitle, heroFrom, wordBlock, naverNote, questionBlock, questionTitle, resizeLine, ringFigure, ringSource, saidCells, saidHead, saysBlock, shareQuatre, shareSame, sizesBlock, storeUrl, storesBlock, tableGaps, talkBlock, talkTitle, weekLine } from '../../lib/ring-html.js';
import { canSample, sampleText } from '../../lib/paste.js';
import { ringDays } from '../../lib/dates.js';
import { weekLabel } from '../../lib/ko.js';
import { RING_FACTS } from '../../lib/ring-facts.js';
import { QUESTIONS } from '../../lib/ring-question.js';
import RingTool from '../components/RingTool.jsx';
import Cover from '../components/Cover.jsx';
import PasteAnswer from '../components/PasteAnswer.jsx';
import ZeroRing from '../components/ZeroRing.jsx';
import AskStart from '../components/AskStart.jsx';
import { shareLink, useToast } from '../components/Share.jsx';
import { addRing, clearRings, forgetAsks, myAsks, saveDay, savedDay, savedRings, savedLast, savedRough, savedScale, saveLast, saveRough, savedZero, saveZero } from '../ring-store.js';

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
const RECORD = `${weekLabel(RING_FACTS.to)}까지 적어 둔 기록`;
export function DataNote({ api }) {
  if (api.status === 'loading' && api.slow) return <p className="r-note" role="status">이번 주 AI 답을 받는 중이에요. 먼저 {RECORD}과 사이즈표로 보여 드려요.</p>;
  if (api.status === 'error') return <p className="r-note" role="status">이번 주 AI 답을 지금 받지 못했어요. {RECORD}과 사이즈표로 보여 드려요. <button type="button" className="linkish" onClick={api.retry}>다시 받기</button></p>;
  if (api.status === 'done' && !api.data?.rings) return <p className="r-note" role="status">이번 주 AI 답이 아직 없어요. {RECORD}과 사이즈표로 보여 드려요.</p>;
  return null;
}

/** 화면 크기를 모르고 잰 값: 주문할 숫자는 아직 보여 주지 않고, 카드부터 대게 한다 */
function RoughResult({ runs, data, onFit, onRedo, onDrop, onHide }) {
  const s = sizesOf(middle(runs.map((r) => r.mm)));
  return (
    <section className="r-out screen" id="result" aria-labelledby="out-h" tabIndex={-1}>
      <div className="r-hide"><button type="button" className="linkish" onClick={onHide}>가리기</button><button type="button" className="linkish" onClick={onRedo}>다시 재기</button></div>
      <div className="r-top r-guess"><h2 id="out-h"><span className="r-ho num">{s.ho}호<small>쯤</small></span></h2><div><div className="fig" aria-hidden="true"><img src="/img/ring.webp" width="720" height="720" alt="" /></div></div></div>
      <p className="r-mm">반지는 원래 있던 곳에 돌려놓으세요.</p>
      <p className="r-sub">폰마다 화면 크기가 달라서 아직 몇 호씩 다를 수 있어요. 카드나 500원 동전을 한 번 대면 잰 값이 바로잡혀요. 반지를 다시 올리지 않아도 돼요.</p>
      <div className="btns"><button type="button" className="btn" onClick={() => onFit('card')}>카드로 바로잡기</button><button type="button" className="btn ghost" onClick={() => onFit('coin')}>500원으로</button></div>
      <p className="sz-foot num" dangerouslySetInnerHTML={{ __html: roughLine(s, data) }} />
      <p className="r-note">지금 카드가 없으면 닫아도 돼요. 잰 값은 이 폰에 일주일 동안 남아 있어요. <button type="button" className="linkish" onClick={onDrop}>지우기</button></p>
    </section>
  );
}

/** 시범 반지를 두 호 이상 다르게 쟀나. 그러면 주문할 숫자를 보여 주지 않고 한 번 더 해 보게 한다. 한 호 차이는 진짜로 잴 때도 나는 차이라 통과 */
const isMissed = (runs) => { const { demo } = runs.at(-1) ?? {}; return Boolean(demo) && Math.abs(sizesOf(middle(runs.map((r) => r.mm))).ho - sizesOf(demo).ho) > 1; };
/** 결과에 쓰는 안지름: 시범은 정답 크기, 진짜 반지는 잰 값의 가운데에 내 반지로 맞춘 영점을 더한 값 */
const sizeOf = (runs, zero) => runs.at(-1).demo ?? middle(runs.map((r) => r.mm)) + zero;

function MissedResult({ runs, data, onDemo, onAgain, onPeek }) {
  const s = sizesOf(middle(runs.map((r) => r.mm)));
  const { demo, guess } = runs.at(-1), { ho } = sizesOf(demo);
  return (
    <section className="r-out screen" id="result" aria-labelledby="out-h" tabIndex={-1}>
      <div className="r-top"><h2 id="out-h"><span className="r-ho num">{ho}호</span></h2><div dangerouslySetInnerHTML={{ __html: ringFigure(sizesOf(demo)) }} /></div>
      <p className="r-mm r-demo num">정답은 {ho}호예요. {guess ? `눈으로는 ${guess}호, ` : ''}재서는 {s.ho}호가 나왔어요.</p>
      <p className="r-sub">{s.ho < ho ? '일찍 뗐어요. 안쪽의 어두운 틈이 다 사라진 순간에 떼세요.' : '늦게 뗐어요. 안쪽의 어두운 틈이 막 사라진 순간에 떼세요.'}</p>
      <div className="btns"><button type="button" className="btn" onClick={onDemo}>한 번 더 해 보기</button><button type="button" className="btn ghost" onClick={onAgain}>진짜 반지 재기</button><button type="button" className="linkish" onClick={onPeek}>정답 크기로 결과 보기</button></div>
      <div className="r-miss num" dangerouslySetInnerHTML={{ __html: missLine(data) }} />
    </section>
  );
}

/** 시범 반지를 맞게 쟀거나 한 호 차이로 쟀을 때 */
const hitLine = (ho, guess, got) => (got !== ho ? `시범 반지 정답 ${ho}호. ${guess ? `눈으로 ${guess}호, ` : ''}재서 ${got}호였어요.` : !guess ? `시범 반지 정답 ${ho}호. 맞게 쟀어요.` : guess === ho ? `시범 반지 정답 ${ho}호. 눈으로도, 재서도 맞았어요.` : `시범 반지 정답 ${ho}호. 눈으로는 ${guess}호였는데, 재니까 맞았어요.`);

/** 같은 호수라도 안지름이 크거나 작은 쪽이면 주문할 숫자가 하나 달라진다. 첫 화면이나 표에서 본 숫자와 달라 틀린 것으로 보이지 않게 까닭을 적는다 */
function sideLine(s, ring) {
  const mid = s.ho === START_HO ? START_MM : idOfHo(s.ho);
  const at = mid && ring ? sizesOf(mid) : null, r = at && ringsFor(at, { [ring.id]: 1 })[0];
  const usual = r ? numOf(r, at) : null;
  return usual && usual !== ring.num ? `${s.ho}호 중 ${s.mm > mid ? '큰' : '작은'} 쪽이라 보통${usual.includes(', ') ? '과 숫자가 하나 ' : `(${usual})과 숫자가 `}달라요.` : '';
}

/** 고른 반지를 매장에 묻는 글. 복사하면 그 글과 매장 찾기가 바로 아래에 이어진다. 잰 결과, 저장한 호수, 친구가 재 준 결과가 같이 쓴다 */
export function StoreAsk({ id, s, ring, finger = '', demo = false, label = '매장 문의 글 복사', first = null, end = null }) {
  const [sent, setSent] = useState('');
  const [copied, setCopied] = useState(true); // 브라우저가 복사를 막았으면 복사했다고 말하지 않는다
  const ask = askText(s, ring, { finger: !finger || finger === 'unknown' ? '' : FINGERS[finger] });
  async function copyAsk() {
    // 시범으로 잰 숫자는 복사하지 않고 어떤 글인지만 보여 준다. 가짜 호수가 매장에 가면 안 된다
    if (!demo) try { await navigator.clipboard.writeText(ask); setCopied(true); } catch { setCopied(false); }
    setSent(ask);
    requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'nearest' })));
  }
  const price = <a className="btn ghost" href={priceUrl(ring)} target="_blank" rel="noopener" aria-label={`${demo ? ring.name : ringLabel(ring)} 가격 보기`}>가격 보기</a>;
  return (
    <>
      <div className="btns">{first}{demo ? <button type="button" className="btn ghost" onClick={copyAsk}>매장 문의 글 보기</button> : <><button type="button" className="btn" onClick={copyAsk}>{label}</button>{price}</>}{end}</div>
      <div id={id} className="od-next" role="status">{sent && sent === ask ? <><p>{demo ? <><b>진짜 반지를 재면 이 글이 복사돼요.</b> 지금은 시범 숫자예요.</> : copied ? <><b>문의 글을 복사했어요.</b> 매장 채팅이나 문자에 붙여 넣으세요.</> : <><b>이 브라우저에서는 바로 복사할 수 없어요.</b> 아래 글을 길게 눌러 복사해 주세요.</>}</p><blockquote>{sent.replace(/(스몰|라지|클래식) (\d)/g, '$1\u00a0$2')}</blockquote><a className="btn ghost" href={storeUrl(ring.table)} target="_blank" rel="noopener">{BRANDS[ring.table]} 매장 찾기</a>{demo ? price : null}<small>네이버 검색으로 열려요. 광고가 아니에요.</small></> : null}</div>
    </>
  );
}

function Result({ runs, zero, onZero, onZeroOff, api, ai, onAi, onAgain, isSaved, onSaved, toast, day, onHide, choice }) {
  const id = sizeOf(runs, zero);
  const s = sizesOf(id);
  const { demo, guess } = runs.at(-1);
  const { data } = api;
  // 물어본 AI를 고르면 그 AI가 답에서 말한 반지만, 많이 말한 순서로. 표가 있는 반지를 하나도 말하지 않았으면 모든 AI로 보여 준다
  const own = ai ? orderRings(s, data, ai) : [];
  const by = own.length ? ai : '';
  const [saved] = useState(() => (isSaved ? savedRings().find((r) => r.at === runs.at(-1).at) : null)); // 새로고침해도 저장한 반지와 손가락에서 이어 간다. 안 그러면 다시 저장할 때 지워진다
  // 같은 반지를 '한 번 더 재기'로 다시 쟀으면 앞에서 고른 반지와 손가락을 이어 간다. 섞지 않는 값(시범, 되살린 값)이면 처음부터
  const [was] = useState(() => saved ?? (!demo && runs.some((r) => r.at === choice.current?.at) ? choice.current : null));
  const [pick, setPick] = useState(was?.ring ?? null);
  const rings = orderRings(s, data, by || null, pick);
  // 살 반지. 아래 단추 둘이 이 반지로 움직인다. 시범에서는 산 뒤에 못 고치는 콰트로를 먼저 보여 준다
  const ring = rings.find((r) => r.id === pick) ?? (demo && rings.find((r) => r.id === 'quatre')) ?? rings[0];
  const [finger, setFinger] = useState(was?.finger ?? null); // 고르기 전에는 넘겨짚지 않는다
  useEffect(() => { if (!demo) choice.current = { at: runs.at(-1).at, ring: pick, finger }; }, [demo, runs, pick, finger, choice]);
  const [last, setKept] = useState(saved ? `${saved.ring} ${saved.finger ?? null} ${saved.id}` : null); // 저장한 반지와 손가락. 저장한 뒤에 바꾸면 다시 저장할 수 있다
  const kept = isSaved ? last : null; // '모두 지우기'를 누르면 다시 저장할 수 있다
  const now = `${ring?.id} ${finger} ${id}`; // 잰 값을 고쳤거나 바로잡았으면 다시 저장할 수 있다
  const spread = Math.max(...runs.map((r) => r.mm)) - Math.min(...runs.map((r) => r.mm));
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); toast('복사했어요. 문의할 때 붙여 넣으세요'); } catch { window.prompt('아래 글을 복사해 주세요', text); }
  }
  return (
    <>
      <section className="r-out screen" id="result" aria-labelledby="out-h" tabIndex={-1}>
        <div className="r-hide"><button type="button" className="linkish" onClick={onHide}>가리기</button>{demo ? null : <button type="button" className="linkish" onClick={onAgain}>한 번 더 재기</button>}</div>
        <div className="r-top"><h2 id="out-h"><span className="r-ho num">{s.ho}호</span></h2><div dangerouslySetInnerHTML={{ __html: ringFigure(s) }} /></div>
        <p className={`r-mm num${demo ? ' r-demo' : ''}`}><span>{demo ? hitLine(s.ho, guess, sizesOf(runs.at(-1).mm).ho) : zero ? `바로잡은 안지름 ${s.id}mm` : `안지름 ${s.id}mm, 둘레 ${s.around}mm`}{runs.length > 1 ? `. ${runs.length}번 잰 값의 가운데` : ''}</span>
          {demo ? null : <button type="button" className="linkish" aria-disabled={kept === now} onClick={() => { if (kept === now) return; if (addRing({ id, ho: s.ho, finger, ring: ring?.id, at: runs.at(-1).at })) { setPick(ring?.id ?? null); setKept(`${ring?.id} ${finger} ${id}`); onSaved(); toast('이 폰에 저장했어요'); } else toast('이 브라우저에는 저장할 수 없어요'); }}>{kept === now ? '저장했어요' : kept ? '바꾼 대로 저장' : '이 폰에 저장'}</button>}
        </p>
        {!demo && runs.length > 1 && spread > 0.4 ? <p className="r-warn">잴 때마다 {spread.toFixed(1)}mm 차이가 났어요. 반지 바로 위에서 내려다보고 한 번 더 재세요.</p> : null}
        <h3 id="od-h" className="od-h">살 반지를 고르세요.</h3>
        <DataNote api={api} />
        <p className="od-note">{ai && !by ? `${ai} 답에는 사이즈표를 확인한 반지가 없어서 모든 AI로 보여 드려요. ` : ''}{demo ? `진짜 반지라면 이 숫자로 주문해요. ${saidHead(data, by)}예요.` : <>{saidHead(data, by)}, 숫자는 공식 안내예요. <span>{sideLine(s, ring) || '한 호쯤 다를 수 있어요.'}</span></>}</p>
        <div className="od-pick" role="radiogroup" aria-labelledby="od-h">
          {rings.map((r) => (
            <label key={r.id} className={r === ring ? 'on' : undefined}>
              <input type="radio" name="ring" checked={r === ring} onChange={() => setPick(r.id)} aria-label={`${r.name}, ${r.num}${rowNote(r) ? `, ${rowNote(r)}` : ''}`} />
              <span className="od-name">{r.name}<small className="num" dangerouslySetInnerHTML={{ __html: saidCells(r, data, by) }} /></span>
              <span className="od-num"><b className={r.num.includes(', ') ? 'num od-two' : 'num'} dangerouslySetInnerHTML={{ __html: numHtml(r) }} />{rowNote(r) ? <small className="num">{rowNote(r)}</small> : null}</span>
            </label>
          ))}
        </div>
        <p className="od-fix" aria-live="polite" dangerouslySetInnerHTML={{ __html: resizeLine(ring) }} />
        <p className="od-src" dangerouslySetInnerHTML={{ __html: ringSource(ring, data, by) }} />
        <StoreAsk id="od-next" s={s} ring={ring} finger={finger} demo={!!demo} first={demo ? <button type="button" className="btn" onClick={onAgain}>진짜 반지 재기</button> : null} end={demo ? <button type="button" className="linkish" onClick={() => shareLink(shareSame(sizesOf(demo).ho), toast)}>친구도 맞혀 보기</button> : null} />
        <AskedAI id="od-ai" label="AI 하나의 답만 골라 보기" data={data} ai={ai} onAi={onAi} />
      </section>
      <section className="r-sec r-before" aria-labelledby="bf-h">
        <h2 id="bf-h" className="sec-title" tabIndex={-1}>{demo ? '이 숫자의 근거.' : '주문하기 전에.'}</h2>
        {demo ? null : <><fieldset className="r-finger">
          <legend>어느 손가락에 끼던 반지인가요?</legend>
          <div className="seg">{Object.entries(FINGERS).map(([k, t]) => <button type="button" key={k} aria-pressed={finger === k} onClick={() => setFinger(k)}>{t}</button>)}</div>
        </fieldset>
        <p className="r-note">{fingerNote[finger ?? 'none']} 폭이 넓은 반지는 같은 호수라도 더 꽉 끼어요.</p>
        <p className="r-note">화면으로 잰 값이라 {Math.max(1, s.ho - 1)}호나 {s.ho + 1}호일 수도 있어요. 교환되는지 먼저 물어보세요. <button type="button" className="linkish" onClick={onAgain}>한 번 더 재기</button> <button type="button" className="linkish" onClick={() => copy(memoText(s, finger))}>모든 브랜드 숫자 복사</button></p>
        <p className="r-note">{zero ? <>내 반지로 맞춘 차이 {Math.abs(zero).toFixed(1)}mm를 {zero > 0 ? '더한' : '뺀'} 값이에요. <button type="button" className="linkish" onClick={onZeroOff}>바로잡지 않기</button></> : <>잴 때마다 같은 쪽으로 틀리는 것 같으면, <button type="button" className="linkish" onClick={onZero}>호수를 아는 내 반지로 맞추세요</button></>}</p></>}
        <div dangerouslySetInnerHTML={{ __html: saysBlock(ring, data) + (demo ? '' : storesBlock()) + naverNote() + orderNote(s, data, demo ? '시범 반지로 잰 숫자예요. ' : '', by) }} />
      </section>
      {day}
    </>
  );
}

/** 커플링을 물어본 AI 고르기. AI마다 말하는 반지가 달라서, 고르면 그 AI가 센 순서로 바뀐다 */
const AskedAI = ({ id, label, data, ai, onAi }) => <p className="od-ai"><label htmlFor={id}>{label}</label><select id={id} value={ai} onChange={(e) => onAi(e.target.value)}><option value="">모든 AI</option>{askedAIs(data).map((n) => <option key={n}>{n}</option>)}</select></p>;

/** 줄 날 네 주 전에 뜨는 캘린더 알림. 파일은 /api/remind가 만들고 아무것도 저장하지 않는다 */
function Remind({ days, day, onDay }) {
  const [date, setDate] = useState('');
  // 날짜를 치는 동안에는 칸을 바꾸지 않는다: '1'에서 저장되며 칸이 바뀌면 '15'가 '5'로 들어간다
  useEffect(() => { if (document.activeElement?.id !== 'give') setDate(day ?? ''); }, [day]);
  const today = kstDay(Date.now()), next = annivDay(date, today); // 지난 해의 날짜를 적으면 다음에 오는 그날로 센다
  const on = remindDate(next, Date.now()); // 알림이 뜨는 날. 오늘이면 null
  return (
    <div className="r-remind">
      <ul className="r-days" dangerouslySetInnerHTML={{ __html: daysBlock(days) }} />
      <div className="r-date">
        <label htmlFor="give">우리 기념일</label>
        <input id="give" type="date" min="1950-01-01" max={kstDay(Date.now() + 731 * 86400_000)} value={date} aria-describedby="give-on" onChange={(e) => { setDate(e.target.value); if (annivDay(e.target.value, kstDay(Date.now()))) onDay(e.target.value); }} onBlur={() => { if (!date && day) onDay(null); }} />
        {on ? <a className="btn ghost" href={`/api/remind?d=${next}`}>캘린더에 넣기</a> : <button type="button" className="btn ghost" onClick={() => document.getElementById('give').focus()}>캘린더에 넣기</button>}
      </div>
      <p className="r-note" id="give-on" role="status">{on ? `${koDay(on)} 아침 9시에 알려 줘요.` : next ? '오늘이 우리 기념일이에요.' : date ? `2년 뒤까지 적을 수 있어요. 날짜를 다시 확인해 주세요.${day ? ` 전에 적은 ${koDay(day)}은 그대로 있어요.` : ''}` : ''}</p>
      <p className="r-note">캘린더에는 ‘메모 확인’이라고만 보여요. 우리 기념일은 이 폰에만 적어 두고, 다음에 열면 며칠 남았는지 먼저 보여 줘요.</p>
    </div>
  );
}

export const kstDay = (t) => new Date(t + 9 * 3600_000).toISOString().slice(0, 10);
export const koDay = (d) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일`;
/** 기념일까지 며칠, 언제까지 주문하면 사이즈를 바꿀 수 있나 */
const daysLeft = (day) => Math.round((Date.parse(day) - Date.parse(kstDay(Date.now()))) / 86400_000);
const dday = (day) => { const left = daysLeft(day); return left === 0 ? '오늘이 우리 기념일이에요.' : `우리 기념일까지 ${left}일 남았어요.`; };
function dayLine(day) {
  const left = daysLeft(day);
  const by = new Date(Date.parse(day) - LEAD_DAYS * 86400_000).toISOString().slice(0, 10);
  if (left < 0) return ''; // 지난 날은 savedDay가 다음 해로 넘긴다
  if (left === 0) return dday(day);
  return `${dday(day)} ${left > LEAD_DAYS ? `${koDay(by)}까지 주문하면 안 맞을 때 교환할 시간이 있어요.` : '안 맞으면 교환할 시간이 짧으니 지금 주문하세요.'}`;
}
/** 다시 온 사람의 첫 문장: 저장한 호수와 주문할 숫자. 데이터를 기다리지 않는 말만 둔다(늦게 붙으면 단추가 밀린다) */
function keptHello(r, day) {
  const name = ringName(r).replace(day ? /(\(| [\d.]).*/ : /\(.*/, ''); // 모델이 둘이거나 기념일까지 적으면 숫자는 바로 아래 저장한 호수에서. 길어지면 단추가 밀린다
  return `저장한 ${sizesOf(r.id).ho}호${name ? `, ${name}` : ''}.`;
}
/** 저장할 때 고른 반지 → '까르띠에 러브 52' */
const ringName = (r) => { const x = ringsFor(sizesOf(r.id), { [r.ring]: 1 })[0]; return x ? ringLabel({ ...x, num: numOf(x, sizesOf(r.id)) }) : ''; };

export default function Ring() {
  useEffect(() => { document.title = RING_TITLE; }, []);
  useLayoutEffect(() => { document.documentElement.classList.remove('back', 'back-day'); }, []);
  const api = useRing();
  const [runs, setRuns] = useState([]);
  const [cover, setCover] = useState(false);
  const [round, setRound] = useState(0);
  const [tryDemo, setTry] = useState(false); // 시범 반지로 한 번 더
  const [wiped, setWiped] = useState(0); // 잰 값을 지우면 재는 화면을 처음부터
  const choice = useRef(null); // 결과에서 고른 반지와 손가락
  const [mine, setMine] = useState({ rings: [], asks: [], days: [], day: null });
  const [tuned, setTuned] = useState(false); // 이 폰의 화면 크기를 맞춰 뒀나
  const [zero, setZero] = useState(0); // 내 반지로 맞춘 영점(mm)
  const [zeroing, setZeroing] = useState(false); // 내 반지로 맞추는 동안
  const [fix, setFix] = useState(false); // 잰 뒤에 카드만 맞추러 온 동안
  const [toastNode, toast] = useToast();
  useLayoutEffect(() => { // 그리기 전에 읽는다. 그린 뒤에 읽으면 첫 장면의 말이 바뀌며 단추가 밀린다
    setMine({ rings: savedRings(), asks: myAsks(), days: ringDays(Date.now()), day: savedDay(kstDay(Date.now())) });
    setTuned(!!savedScale());
    setZero(savedZero());
    const kept = savedRings()[0];
    if (kept && HO_PAGES.includes(sizesOf(kept.id).ho)) setPick(sizesOf(kept.id).ho); // 저장한 호수에서 이어서
  }, [runs, round, zeroing]);
  const [pick, setPick] = useState(START_HO); // 재기 전에 밀어 보는 호수
  const [dating, setDating] = useState(false); // 재기 전에 기념일 칸을 열었나
  const [look, setLook] = useState(null); // 저장한 호수 중 숫자를 펼쳐 본 것
  const [ai, setAi] = useState(''); // 이미 물어본 AI. 결과에서만 고르고, 다시 재도 이어진다. 고르는 칸이 없는 첫 화면은 늘 모든 AI로
  const moved = useRef(false); // 재는 화면을 한 번이라도 다시 열었나. ?demo=ring 주소는 처음 한 번만 시범을 연다
  useEffect(() => { if (round || wiped) moved.current = true; }, [round, wiped]);
  const last = runs.at(-1);
  const measuredBefore = () => { const rest = savedRough(); return rest.length ? rest : savedLast(); };
  useEffect(() => { const old = measuredBefore(); if (old.length && new URLSearchParams(window.location.search).get('demo') !== 'ring') setRuns(old); }, []);
  const rough = !!last && !last.demo && !last.fitted; // 화면 크기를 안 맞춘 값은 주문에 쓰지 않게
  const [peek, setPeek] = useState(null); // 크게 틀린 시범에서 '정답 크기로 결과 보기'를 누른 때. 다시 재면 at이 달라져 저절로 풀린다
  const missed = isMissed(runs) && runs.at(-1).at !== peek;
  const measured = runs.length > 0 && !rough;
  useEffect(() => { if (last && !last.demo) { saveRough(rough ? runs : []); saveLast(rough ? [] : runs); } }, [runs]); // eslint-disable-line react-hooks/exhaustive-deps
  const drop = () => { setFix(false); setPick(START_HO); saveRough([]); saveLast([]); setTry(false); setRuns([]); setRound(0); setWiped((n) => n + 1); window.scrollTo(0, 0); focusOn('rt-copy'); };
  // 저장한 호수에 맞춰져 있는 동안은 그때 잰 안지름으로. 호수의 대표값으로 하면 저장한 숫자와 하나 어긋날 수 있다
  const keptId = mine.rings.length && sizesOf(mine.rings[0].id).ho === pick ? mine.rings[0].id : 0;
  const s = sizesOf(measured ? sizeOf(runs, zero) : keptId || (pick === START_HO ? START_MM : idOfHo(pick)));

  const redo = useRef(false); // 어림값을 버리고 다시 재는 중. 보관한 값은 새로 재거나 크기를 맞출 때까지만 둔다
  function done(mm, info) {
    if (!info.demo) {
      redo.current = false;
      // 시범 링크로 들어와 진짜 반지를 쟀으면 주소에서 시범 표시를 뗀다. 남아 있으면 새로고침할 때 잰 값 대신 시범이 열린다
      if (new URLSearchParams(window.location.search).has('demo')) window.history.replaceState(window.history.state, '', window.location.pathname);
    }
    // 시범으로 잰 값, 화면 크기를 다시 맞추기 전에 잰 값은 섞지 않는다
    // 시범은 마지막에 잰 값만 정답과 견준다. 가운데 값을 내는 것은 진짜 반지를 여러 번 쟀을 때뿐
    // 같은 화면에서 ±로 고쳐 다시 누른 값(take가 같다)은 앞의 값을 바꾼다. at을 이어 써서 고른 반지와 손가락, 저장한 줄도 그대로 간다
    setRuns((r) => {
      const same = info.demo ? null : r.find((x) => x.take === info.take && !x.demo);
      return [...r.filter((x) => x !== same && !x.old && !info.demo && !x.demo && x.fitted === info.fitted && Math.abs(scaleAt(x.scale, x.dpr, window.devicePixelRatio) - info.scale) < 1e-6), { mm, at: same?.at ?? Date.now(), dpr: window.devicePixelRatio, ...info }];
    });
    showResult();
  }
  const showResult = () => requestAnimationFrame(() => requestAnimationFrame(() => { const el = document.getElementById('result'); el?.scrollIntoView(); el?.focus({ preventScroll: true }); }));
  /** 부탁한 링크를 서버에서도 지운다. 목록에서만 빼면 그 주소를 다시 열었을 때 호수가 보인다 */
  async function dropAsks() {
    // 다른 탭에서 만든 링크도 지우게 저장된 목록을 새로 읽는다
    const gone = await Promise.all(myAsks().map((a) => postJSON(`/api/ask/${a.id}/delete`, { token: roomToken() }).then(() => a.id, () => null)));
    forgetAsks(gone);
    const left = myAsks();
    setMine((m) => ({ ...m, asks: left }));
    toast(left.length ? '부탁한 링크를 지우지 못했어요. 인터넷 연결을 보고 다시 눌러 주세요' : '지웠어요');
    return !left.length;
  }
  function openFix(by = 'card') { setFix(by); setRound((n) => n + 1); window.scrollTo(0, 0); }
  // 잰 뒤에 브라우저나 폰의 화면 배율이 바뀌었을 수 있다. 새 배율과 함께 지금의 dpr로 바꿔 두어야 다음에 또 맞출 때 두 번 곱하지 않는다
  const refitAll = (px, list = runs) => { const dpr = window.devicePixelRatio; return list.map((r) => refit({ ...r, dpr, scale: scaleAt(r.scale, r.dpr, dpr) }, px)); };
  /** 화면에는 시범 결과가 있어도, 그 전에 진짜로 잰 값을 새 배율로 바로잡아 둔다 */
  function refitKept(px) {
    const next = redo.current ? [] : refitAll(px, measuredBefore());
    saveRough([]);
    saveLast(next.filter(Boolean));
  }
  /** 결과가 나와 있는데 재는 화면에서 크기를 다시 맞췄다: 아래 결과도 같이 바로잡는다 */
  function refitted(px) {
    setZero(0); // 화면 크기를 맞추면 저장한 영점도 버린다(saveScale)
    if (!runs.length || last.demo) { refitKept(px); return; }
    const next = refitAll(px);
    if (next.every(Boolean)) { setRuns(next); toast('아래 결과도 바로잡았어요'); } else { drop(); toast('화면 크기를 맞췄어요. 반지를 한 번만 다시 재 주세요'); }
  }
  /** 카드로 맞춘 배율로 이미 잰 값을 바로잡는다 */
  function fixed(px) {
    setFix(false);
    setTry(false);
    setRound((n) => n + 1);
    if (px && (!runs.length || last.demo)) refitKept(px);
    if (!runs.length) { setRound(0); if (px) toast('화면 크기를 맞췄어요'); focusOn('rt-copy'); return; } // 반지 없이 미리 맞추러 왔다
    if (!px) { showResult(); return; }
    const next = refitAll(px);
    if (next.every(Boolean)) { setRuns(next); if (!next.at(-1).demo) setRound(0); showResult(); } // 위의 재기 화면이 '아직 재기 전'으로 돌아가지 않고 잰 호수를 말하게
    else { saveRough([]); saveLast([]); setRuns([]); toast('화면 크기를 맞췄어요. 반지를 한 번만 다시 재 주세요'); }
  }
  function openZero() { moved.current = true; setFix(false); setZeroing(true); window.scrollTo(0, 0); }
  function closeZero(d) {
    if (d !== undefined) toast(!saveZero(d) ? '이 브라우저에는 저장할 수 없어요' : d ? `다음부터 ${Math.abs(d).toFixed(1)}mm ${d > 0 ? '크게' : '작게'} 바로잡아요` : '원래 호수로 나왔어요. 바로잡을 것이 없어요');
    setZeroing(false);
    if (measured && !last.demo) showResult(); else focusOn('rt-copy');
  }
  function again(demo = false) {
    if (runs.at(-1)?.demo) setRuns(redo.current ? [] : measuredBefore()); // 시범을 해 보기 전에 진짜로 잰 값이 있으면 되돌린다
    setTry(demo);
    setRound((n) => n + 1);
    window.scrollTo(0, 0);
  }

  const openDay = () => { setDating(true); focusOn('day-h'); requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById('day-h')?.scrollIntoView({ block: 'center' }))); };
  const lookRing = mine.rings.find((r) => r.at === look);
  const askKept = lookRing ?? mine.rings[0]; // 저장할 때 고른 반지로 매장에 묻는다
  const askRing = askKept?.ring ? ringsFor(sizesOf(askKept.id), { [askKept.ring]: 1 }).find((r) => r.num) : null;
  if (askRing) askRing.num = numOf(askRing, sizesOf(askKept.id));
  const saved = mine.rings.length || mine.day ? (
    <section className="r-sec r-keep" id="keep" aria-labelledby="keep-h">
      <h2 id="keep-h" className="sec-title">{mine.rings.length ? '저장한 호수.' : '적어 둔 기념일.'}</h2>
      {mine.day ? <p className="r-sub">{dayLine(mine.day)}</p> : null}
      <ul className="r-saved">{mine.rings.map((r) => <li key={r.at}><button type="button" className="num" aria-expanded={look === r.at} aria-controls="kept-nums" onClick={() => setLook(look === r.at ? null : r.at)}>{sizesOf(r.id).ho}호</button><span>{FINGERS[r.finger] && r.finger !== 'unknown' ? `${FINGERS[r.finger]} ` : ''}반지{ringName(r) ? `, ${ringName(r)}` : ''}, {shortDate(kstDay(r.at))}에 잼</span></li>)}</ul>
      <div id="kept-nums" className="r-kept">{lookRing ? <div dangerouslySetInnerHTML={{ __html: orderBlock(sizesOf(lookRing.id), api.data, '', 'kept') }} /> : null}</div>
      {!runs.length && askRing ? <StoreAsk key={askKept.at} id="keep-next" s={sizesOf(askKept.id)} ring={askRing} finger={askKept.finger} label={`${askRing.name} 문의 글 복사`} /> : null}
      {mine.rings.length && api.data?.rings ? <p className="r-note" dangerouslySetInnerHTML={{ __html: `${keptLine(askKept, api.data) || weekLine(s, api.data)} ${pairSource(api.data)}` }} /> : null}
      {mine.rings.length ? <div className="r-says" dangerouslySetInnerHTML={{ __html: saysBlock({ id: askKept.ring }, api.data) }} /> : null}
      <p className="r-note">{mine.rings.length ? '호수를 누르면 반지마다 몇인지 보여요. ' : ''}이 폰에만 있어요. 오래 안 열면 브라우저가 지울 수 있으니 숫자를 따로 적어 두세요. <button type="button" className="linkish" onClick={() => { clearRings(); setZero(0); setPick(START_HO); setMine((m) => ({ ...m, rings: [], day: null })); dropAsks(); if (runs.length) drop(); else setTimeout(() => document.getElementById('ho-h')?.focus(), 60); }}>{mine.asks.length ? '부탁한 링크까지 모두 지우기' : '모두 지우기'}</button></p>
    </section>
  ) : null;

  // 이 호수면 반지마다 몇인지. 재기 전에는 첫 장면 바로 아래에서 밀어 보고, 잰 뒤에는 결과 아래에서 눈금자로 본다
  const sizes = (
    <>
    {measured ? <section className="r-sec" aria-labelledby="sz-h">
      <h2 id="sz-h" className="sec-title" tabIndex={-1}>{s.ho}호 반지, 브랜드마다 숫자가 달라요.</h2>
      <p className="r-sub">굵은 숫자가 그 브랜드에서 부르는 사이즈예요.</p>
      <DataNote api={api} />
      {/* 재기 전에는 싣지 않는다: 첫 화면은 재기와 붙여 넣은 답, 바꿔 보는 호수만. 눈금자는 /ring/{호수}에 있다 */}
      <details className="sz-more sz-all" open><summary>눈금자와 다른 브랜드 보기</summary><div dangerouslySetInnerHTML={{ __html: sizesBlock(s, api.data) }} />
      <details className="sz-more r-nums"><summary>5호부터 25호까지 따로 보기</summary><ul>{HO_PAGES.map((n) => <li key={n}><a href={`/ring/${n}`}>{n}호</a></li>)}</ul></details>
      <p className="sz-foot">공식 표끼리도 호수가 달라요. 둘레 {GAP.mm}mm를 불가리 표는 {GAP.bulgari}호, 티파니 표는 {GAP.tiffany}호로 적어요. 불가리는 손가락, 티파니는 반지 안쪽을 잰 둘레예요. 여기서는 반지 안쪽을 재니, 불가리와 까르띠에는 한 호쯤 다를 수 있어요.</p></details>
    </section> : null}
    {measured ? null : <section className="r-sec" aria-labelledby="ho-h">
      <h2 id="ho-h" className="sec-title" tabIndex={-1}>호수를 이미 알면, 밀어서 바꿔 보세요.</h2>
      <div className="r-pick"><label htmlFor="ho-pick" className="num"><b>{keptId ? '저장한 ' : ''}{s.ho}호라면</b> <span>안지름 {s.id}mm</span></label><input id="ho-pick" type="range" min={HO_PAGES[0]} max={HO_PAGES.at(-1)} step="1" value={pick} aria-valuetext={`${pick}호`} onChange={(e) => setPick(Number(e.target.value))} /><p className="num" aria-hidden="true"><span>{HO_PAGES[0]}호</span><span>{HO_PAGES.at(-1)}호</span></p></div>
      <div data-slot="order" dangerouslySetInnerHTML={{ __html: orderBlock(s, api.data, '', 'first') }} />
      {/* 저장한 호수는 그때 잰 안지름으로 낸 숫자다. /ring/{호수}의 대표값과 하나 다를 수 있어 여기서 편다 */}
      {keptId ? <details className="sz-more"><summary>눈금자와 다른 브랜드 보기</summary><div dangerouslySetInnerHTML={{ __html: sizesBlock(s, api.data) }} /></details> : <p className="r-note"><a href={`/ring/${HO_PAGES.includes(s.ho) ? s.ho : START_HO}`}>{s.ho}호를 눈금자와 다른 브랜드로 보기</a></p>}
      <div data-slot="word" dangerouslySetInnerHTML={{ __html: wordBlock(api.data) }} />
    </section>}
    </>
  );

  // 받은 AI 답. 재기 전에는 첫 장면 바로 아래, 잰 뒤에는 결과 아래에서 잰 호수로 이어진다. ?demo=answer 주소는 이번 주 답으로 열어 둔다
  const [answer, setAnswer] = useState({ text: '', sample: false });
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current || !canSample(api.data) || new URLSearchParams(window.location.search).get('demo') !== 'answer') return;
    opened.current = true;
    setAnswer({ text: sampleText(api.data), sample: true });
    requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById('answer')?.scrollIntoView()));
  }, [api.data]);
  const paste = <PasteAnswer s={s} data={api.data} value={answer} onChange={setAnswer} measured={(measured && !missed && !last.demo) || !!keptId} onMeasure={() => again()} />;

  // 왜 직접 재야 하나. 잰 뒤에는 맨 끝
  const talk = (
    <section className="r-sec r-talk" aria-labelledby="tk-h">
      <h2 id="tk-h" className="sec-title" data-slot="talk-h">{talkTitle(api.data)}</h2>
      <div data-slot="talk" dangerouslySetInnerHTML={{ __html: talkBlock(api.data, !runs.length) }} />
    </section>
  );

  // 줄 날은 잰 뒤에 보인다. 재기 전에는 '기념일 적기'를 눌렀을 때만
  const dayTile = (
    <section className="r-tile r-solo" aria-labelledby="day-h">
      <h2 id="day-h" className="sec-title" tabIndex={-1}>선물할 날을 정해 두세요.</h2>
      <p className="r-sub">네 주 전 아침에 캘린더가 알려 줘요. 네 주가 안 남은 기념일은 내일 아침에 알려 줘요.</p>
      <Remind days={mine.days} day={mine.day} onDay={(d) => { if (saveDay(d)) { setMine((m) => ({ ...m, day: savedDay(kstDay(Date.now())) })); if (!d) toast('적어 둔 기념일을 지웠어요'); } else toast('이 브라우저에는 적어 둘 수 없어요. 캘린더에는 넣을 수 있어요'); }} />
      <img src="/img/box.webp" width="1200" height="1000" alt="빨간 상자에 담긴 반지" loading="lazy" decoding="async" />
    </section>
  );

  return (
    <>
      <section className="r-hero screen" aria-label="반지 재기">
        {zeroing ? <ZeroRing onExit={() => closeZero()} onSave={closeZero} onRefit={refitted} onHide={() => setCover(true)} /> : <RingTool key={`${wiped}-${round}`} zero={zero} quiz intro={round === 0} autoDemo={round === 0 && !wiped && !moved.current} startDemo={tryDemo && !fix} onFit={fix ? fixed : null} onRefit={refitted} fitWith={fix || 'card'} onDone={done} onHide={() => setCover(true)} foot={runs.length ? null : <><DataNote api={api} />{mine.rings.length || mine.day ? null : <><p className="rt-src"><a href="#rd-h" onClick={(e) => { e.preventDefault(); e.stopPropagation(); openDay(); }}>기념일을 적어 두면</a> 며칠 남았는지 보여 줘요.</p><p className="rt-src num" data-slot="hero-src" dangerouslySetInnerHTML={{ __html: heroFrom(api.data) }} /></>}</>}>
          <div className="rt-copy" id="rt-copy" tabIndex={-1}>
            <h1>상대 몰래, 반지 호수 재기.</h1>
            {rough ? <p>{sizesOf(middle(runs.map((r) => r.mm))).ho}호쯤으로 잰 값이 남아 있어요. <a href="#result">바로잡기</a></p> : last && !last.demo ? <p>{s.ho}호로 잰 값이 남아 있어요. <a href="#result">다시 보기</a> <button type="button" className="linkish" onClick={drop}>지우기</button></p> : mine.rings.length ? <p>{keptHello(mine.rings[0], mine.day)}{mine.day ? ` ${dday(mine.day)}` : ''} <a href="#keep">다시 보기</a></p> : mine.day ? <p>{dday(mine.day)} 반지가 보이면 지금 재세요.</p> : <><p className="num" data-slot="hero" dangerouslySetInnerHTML={{ __html: heroLine(api.data) }} /></>}
          </div>
        </RingTool>}
        <figure className="r-qr"><img src="/img/qr.svg" width="132" height="132" alt="이 주소를 폰으로 여는 QR 코드" loading="lazy" /><figcaption>진짜 반지는 이 QR 코드를 찍어 폰에서 재세요.</figcaption></figure>
      </section>
      {cover ? <Cover onBack={() => setCover(false)} /> : null}

      {rough ? <RoughResult runs={runs} data={api.data} onFit={openFix} onRedo={() => { redo.current = true; setFix(false); setRuns([]); again(); }} onDrop={drop} onHide={() => setCover(true)} /> : null}
      {missed ? <MissedResult runs={runs} data={api.data} onDemo={() => again(true)} onAgain={() => again()} onPeek={() => { setPeek(last.at); showResult(); }} /> : measured ? <Result key={last.at} runs={runs} zero={zero} onZero={openZero} onZeroOff={() => { saveZero(0); setZero(0); focusOn('bf-h'); }} api={api} ai={ai} onAi={setAi} onAgain={() => again()} isSaved={mine.rings.some((r) => r.at === last.at)} onSaved={() => setMine((m) => ({ ...m, rings: savedRings() }))} toast={toast} day={dayTile} onHide={() => setCover(true)} choice={choice} /> : null}

      {saved}

      {missed || rough ? null : paste}

      {runs.length ? null : (
        <section className="r-sec r-ready" aria-labelledby="rd-h">
          <h2 id="rd-h" className="sec-title">상대가 반지를 빼기 전에.</h2>
          <ul>
            <li><div><b>화면 크기</b><span>{tuned ? '맞춰 뒀어요. 바로 재면 돼요.' : '신용카드로 한 번 맞춰 두면, 잰 뒤 주문할 숫자까지 바로 나와요.'}</span></div><button type="button" className="btn ghost" onClick={() => openFix()}>{tuned ? '다시 맞추기' : '카드로 맞추기'}</button></li>
            <li><div><b>내 반지</b><span>{zero ? `잰 값을 ${Math.abs(zero).toFixed(1)}mm ${zero > 0 ? '크게' : '작게'} 바로잡고 있어요.` : '호수를 아는 내 반지를 먼저 재면, 다르게 나온 만큼 다음부터 바로잡아요.'}</span></div><button type="button" className="btn ghost" onClick={openZero}>{zero ? '다시 맞추기' : '내 반지로 맞추기'}</button></li>
            <li><div><b>누가 오면</b><span>가리기를 누르면 장보기 메모로 바뀌어요. 완료를 누르면 돌아와요.</span></div><button type="button" className="btn ghost" onClick={() => setCover(true)}>메모 보기</button></li>
            <li><div><b>기념일</b><span>적어 두면, 다음에 열 때 남은 날부터 보여요.</span></div><button type="button" className="btn ghost" aria-expanded={dating} onClick={openDay}>{mine.day ? '기념일 바꾸기' : '기념일 적기'}</button></li>
          </ul>
          <div data-slot="fresh" dangerouslySetInnerHTML={{ __html: freshBlock(api.data) }} />
        </section>
      )}

      {!runs.length && dating ? dayTile : null}

      {runs.length ? null : sizes}

      <section className="r-tile r-pair" aria-labelledby="qt-h">
        <div className="r-pair-t">
          <h2 id="qt-h" className="sec-title" data-slot="quatre-h">{quatreFixTitle(api.data)}</h2>
          <div data-slot="quatre" dangerouslySetInnerHTML={{ __html: quatreBlock(api.data, true) }} />
          <button type="button" className="btn ghost r-send" onClick={() => shareLink(shareQuatre(api.data), toast)}>커플링 고르는 친구에게 보내기</button>
        </div>
        <img src="/img/bands.webp" width="1200" height="1000" alt="폭이 넓은 금반지와 폭이 좁은 은색 반지" loading="lazy" decoding="async" />
      </section>

      {runs.length ? null : talk}

      {runs.length && !missed && !rough ? sizes : null}

      <section className="r-tile r-solo" id="ask" aria-labelledby="ask-h">
        <h2 id="ask-h" className="sec-title">직접 못 재면 친구에게 부탁하세요.</h2>
        <p className="r-sub">같이 사는 가족이나 친한 친구에게 링크를 보내세요. 호수는 친구가 재는 동안에만 보이고, 보낸 뒤에는 나만 30일 동안 볼 수 있어요.</p>
        <AskStart toast={toast} asks={mine.asks} onMade={() => setMine((m) => ({ ...m, asks: myAsks() }))} />
        {mine.asks.length ? <p className="r-note">{mine.asks.map((a, i) => <a key={a.id} href={`/ask/${a.id}`}>{mine.asks.length > 1 ? `부탁 ${i + 1} ` : '지난 부탁 '}확인하기</a>)}<button type="button" className="linkish" onClick={() => dropAsks().then((gone) => { if (gone) focusOn('ask-h'); })}>부탁 링크 지우기</button></p> : null}
        <img src="/img/dish.webp" width="1200" height="960" alt="하얀 접시에 빼 둔 금반지" loading="lazy" decoding="async" />
      </section>
      {runs.length ? talk : null}

      {toastNode}
    </>
  );
}

/** /ring/{브랜드}: 호수를 이 브랜드 숫자로 */
export function RingBrand({ table }) {
  const name = BRANDS[table];
  useEffect(() => { document.title = `${name} 반지 사이즈표와 한국 호수 | 빼 둔 반지`; }, [name]);
  const [ho, setHo] = useState(START_HO);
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
      <section className="r-sec" aria-labelledby="bn-h">
        <h2 id="bn-h" className="sec-title">국내 {ho}호라면.</h2>
        <div className="r-pick"><label htmlFor="bn-pick" className="sr-only">호수</label><input id="bn-pick" type="range" min={HO_PAGES[0]} max={HO_PAGES.at(-1)} step="1" value={ho} aria-valuetext={`${ho}호`} onChange={(e) => setHo(Number(e.target.value))} /><p className="num" aria-hidden="true"><span>{HO_PAGES[0]}호</span><span>{HO_PAGES.at(-1)}호</span></p></div>
        <div aria-live="polite" dangerouslySetInnerHTML={{ __html: brandNums(table, sizesOf(ho === START_HO ? START_MM : idOfHo(ho))) }} />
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
        <h2 id="sz-h" className="sec-title">{ho}호는 브랜드마다 이 숫자로 주문해요.</h2>
        <DataNote api={api} />
        <div dangerouslySetInnerHTML={{ __html: `${orderBlock(s, api.data, null, true)}<details class="sz-more sz-all"><summary>눈금자와 다른 브랜드 보기</summary>${sizesBlock(s, api.data)}</details>` }} />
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
      {api.status === 'error' ? <p className="r-note" role="alert">답을 지금 받지 못했어요. <button type="button" className="linkish" onClick={api.retry}>다시 받기</button></p> : <>{api.slow ? <p className="r-note" role="status">GenRank.com에서 답을 받는 중이에요. 조금만 기다려 주세요.</p> : <span className="sr-only" role="status">불러오는 중</span>}<div className="sk r-sk" /></>}
    </section>
  );
}
