// 재는 무대. 반지를 화면에 올리고 안쪽 빛을 키워 어두운 틈이 사라질 때의 지름을 읽는다.
// 반지 테가 빛의 가장자리를 가리므로, 작은 빛에서 시작해 '틈이 막 사라진 순간'에 멈춰야 맞다.
// 단추를 누르고 있으면 빛이 저절로 커지고, 틈이 사라질 때 손을 떼면 그 크기에서 멈춘다. 눈은 반지에 두면 된다. ±와 밀기는 고칠 때만 쓴다.
// 상대가 자리를 비운 시간은 짧다. 그래서 반지부터 재게 하고, 카드는 나중에 대도 잰 값이 바로잡힌다(lib/ring.js refit).
//   cardFirst  친구가 재서 보내는 화면: 보낸 뒤에는 바로잡을 수 없으니 카드부터 맞춘다
//   quiz       시범 반지를 재기 전에 몇 호인지 눈으로 먼저 맞혀 본다
//   onFit      잰 뒤에 카드만 맞추러 온 것. 맞춘 배율(그만두면 null)을 돌려준다
import { useEffect, useRef, useState } from 'react';
import { CARD_LONG_MM, CARD_MM, COIN_MM, FAST_MM, MAX_MM, MIN_MM, clampMm, growBy, guessPxPerMm, okPxPerMm, refit, sampleRing, scaleAt, sizesOf } from '../../lib/ring.js';
import { saveScale, savedScale } from '../ring-store.js';
import { IconMinus, IconPlus } from '../icons.jsx';

// public/img/ring.webp: 위에서 본 반지 그림(직접 만든 3D). 한 변이 30mm, 반지 안지름이 17.3mm
const DEMO_MM = 17.3;
const IMG_MM = 30;
const ZOOMED = '화면이 확대돼 있어요. 두 손가락을 오므려 원래 크기로 돌려 주세요.';
const LONGEST = '눈으로 먼저 맞혀 보세요. 화면 크기를 안 맞춰서 조금 다르게 보일 수 있어요.';

/** 누르고 있기 단추. 손가락·마우스·스페이스·엔터 모두 누르는 동안만 움직인다. 누르고 있을 수 없는 음성·스위치·화면 읽기 조작(좌표 없는 click)은 한 번에 시작하고 한 번 더에 멈춘다 */
function Hold({ mm, onGrow, onEnd, disabled }) {
  const run = useRef(null);
  const now = useRef(mm);
  const [on, setOn] = useState(false); // false | 'hold' | 'tap'
  const finger = useRef(null); // 누르기 시작한 손가락. 반지나 다른 손가락이 닿았다 떨어져도 멈추지 않게
  const other = (e) => e?.pointerId !== undefined && e.pointerId !== finger.current;
  const halt = () => { if (!run.current) return false; cancelAnimationFrame(run.current); run.current = null; finger.current = null; setOn(false); return true; };
  const stop = (e) => { if (!other(e) && halt()) onEnd(now.current); };
  const pause = (e) => { if (!other(e)) halt(); }; // 알림 같은 것이 끊었다. 손을 뗀 것이 아니니 그 크기에서 이어서 누를 수 있게 둔다
  const start = (how = 'hold') => {
    if (run.current || disabled) return;
    now.current = mm;
    let last = performance.now();
    const step = (t) => {
      now.current = growBy(now.current, Math.max(0, Math.min(0.1, (t - last) / 1000)));
      last = t;
      onGrow(now.current);
      run.current = requestAnimationFrame(step);
    };
    setOn(how);
    run.current = requestAnimationFrame(step);
  };
  useEffect(() => () => cancelAnimationFrame(run.current), []);
  const key = (e) => e.key === ' ' || e.key === 'Enter';
  return (
    <button type="button" className="btn rt-hold" aria-describedby="rt-how" disabled={disabled}
      onPointerDown={(e) => { if (on === 'tap') { if (halt()) onEnd(now.current); return; } if (e.button || run.current) return; e.currentTarget.setPointerCapture?.(e.pointerId); finger.current = e.pointerId; start(); }} onPointerUp={stop} onPointerCancel={pause} onLostPointerCapture={stop}
      onKeyDown={(e) => { if (key(e)) { e.preventDefault(); start(); } }} onKeyUp={(e) => { if (key(e)) { e.preventDefault(); stop(); } }} onBlur={stop} onClick={(e) => { if (e.detail === 0) { if (run.current) stop(); else start('tap'); } }} onContextMenu={(e) => e.preventDefault()}>
      {on === 'tap' ? '사라지면 또 누르세요' : on ? '틈이 사라지면 떼세요' : mm > MIN_MM ? '이어서 누르고 있기' : '누르고 있기'}
    </button>
  );
}

/** 안내 글. 말이 바뀌어도 자리를 가장 긴 말에 맞춰 두어, 글자를 키운 폰에서도 올려 둔 반지와 빛이 어긋나지 않는다 */
function Steady({ as: Tag, longest, children, ...rest }) {
  return <Tag className="rt-steady" {...rest}><span>{children}</span><span className="rt-ghost" aria-hidden="true">{longest}</span></Tag>;
}

function Range({ id, label, value, min, max, step, onChange, text }) {
  // 톡 누르면 한 칸, 누르고 있으면 계속 바뀐다. 두 번째 값은 '손을 뗐다'(화면 읽기 프로그램에는 그때만 알린다)
  const cur = useRef(value), timer = useRef(null), long = useRef(false);
  cur.current = value;
  useEffect(() => () => clearTimeout(timer.current), []);
  const nudge = (d, end = true) => { cur.current = Math.min(max, Math.max(min, Math.round((cur.current + d) * 100) / 100)); onChange(cur.current, end); };
  const lift = () => { clearTimeout(timer.current); if (long.current) onChange(cur.current, true); };
  const press = (d) => ({
    onPointerDown: (e) => { if (e.button) return; long.current = false; clearTimeout(timer.current); const tick = () => { long.current = true; nudge(d, false); timer.current = setTimeout(tick, 180); }; timer.current = setTimeout(tick, 400); },
    onPointerUp: lift, onPointerCancel: lift, onPointerLeave: lift, onContextMenu: (e) => e.preventDefault(),
    onClick: (e) => { const held = long.current && e.detail > 0; long.current = false; if (!held) nudge(d); },
  });
  return (
    <div className="rt-range">
      <button type="button" {...press(-step)} aria-disabled={value <= min} aria-label="조금 작게"><IconMinus /></button>
      <label className="sr-only" htmlFor={id}>{label}</label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={text} onChange={(e) => onChange(Number(e.target.value))} />
      <button type="button" {...press(step)} aria-disabled={value >= max} aria-label="조금 크게"><IconPlus /></button>
    </div>
  );
}

export default function RingTool({ children, foot = null, doneLabel = '결과 보기', onDone, onHide, busy = false, autoDemo = false, startDemo = false, intro = false, startLabel = '반지 재기', cardFirst = false, quiz = false, onFit = null, onRefit = null, fitWith = 'card', zero = 0, cardAgain = false, own = null }) {
  const [scale, setScale] = useState(guessPxPerMm()); // 화면 1mm가 몇 px인지
  const [fitted, setFitted] = useState(false);
  const [mode, setMode] = useState(onFit ? fitWith : intro ? 'intro' : 'measure'); // intro | card | coin | measure
  const copy = useRef(null);
  const moved = useRef(!intro); // 결과에서 다시 들어왔으면 안내로 초점을 옮긴다. 누른 단추는 이미 사라졌다
  const [mm, setMm] = useState(MIN_MM);
  const [demo, setDemo] = useState(() => (startDemo ? sampleRing() : null)); // 시범 반지. 할 때마다 크기가 다르다
  const [guess, setGuess] = useState(undefined); // 눈으로 맞힌 호수. 아직 안 물었으면 undefined, 건너뛰면 null
  const [held, setHeld] = useState(false); // 손을 뗐거나 숫자를 고쳤다: 이제 결과를 볼 수 있다
  const [tapped, setTapped] = useState(false); // 누르고 있지 않고 톡 눌렀다
  const [said, setSaid] = useState(''); // 화면 읽기 프로그램에 알리는 호수
  const [draft, setDraft] = useState(null);
  const lastHo = useRef(null);
  const [take] = useState(() => Date.now()); // 이 화면에서 잰 한 번. 고쳐서 '결과 보기'를 다시 눌러도 두 번 잰 것으로 세지 않게
  const fixMm = (v) => (fitted && !demo ? clampMm(v + zero) : v); // 내 반지로 맞춘 영점. 원의 크기는 그대로 두고 읽는 값에만 더한다
  const s = sizesOf(fixMm(mm));

  useEffect(() => {
    const v = savedScale();
    if (v) { setScale(v); setFitted(true); }
    else if (!window.matchMedia('(pointer: coarse)').matches) setScale(96 / 25.4); // 컴퓨터 화면의 어림값
    if ((!v && !intro && cardFirst) || cardAgain) setMode('card');
    const q = new URLSearchParams(window.location.search);
    if (autoDemo && q.get('demo') === 'ring') { setDemo(sampleRing(Math.random, q.get('r') ?? '')); setMode('measure'); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // 두 손가락으로 벌려 확대하면 빛이 실제보다 커 보인다. 되돌릴 때까지 재지 않는다
  const [zoomed, setZoomed] = useState(false);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return undefined;
    const on = () => setZoomed(vv.scale > 1.01);
    on();
    vv.addEventListener('resize', on);
    return () => vv.removeEventListener('resize', on);
  }, []);
  // 재기 시작하면 반지가 올라가 있으니 화면이 밀리지 않게 잠근다. 재는 화면이 한눈에 다 들어올 때만, 결과로 내려가면 푼다
  const root = useRef(null);
  const [lock, setLock] = useState(false);
  useEffect(() => {
    if (!lock) return undefined;
    const on = () => { if (window.scrollY > 40) setLock(false); };
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, [lock]);
  // 재는 화면을 연 채 브라우저를 확대하면 1mm의 픽셀 수도 따라 바꾼다
  const dpr = useRef(null);
  useEffect(() => {
    dpr.current = window.devicePixelRatio;
    const on = () => {
      const was = dpr.current, now = window.devicePixelRatio;
      if (was === now) return;
      dpr.current = now;
      setScale((v) => scaleAt(v, was, now));
      setDraft((v) => (v === null ? null : scaleAt(v, was, now)));
    };
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  const asking = Boolean(quiz && demo && guess === undefined && mode === 'measure'); // 재기 전에 눈으로 먼저 맞혀 보기
  // 단계가 바뀌면 새 안내부터 읽히게
  useEffect(() => { if (moved.current) copy.current?.focus({ preventScroll: true }); moved.current = true; }, [mode, asking]);
  // 재는 동안 화면이 꺼지지 않게 (지원하는 브라우저만). 다른 앱에 다녀오면 풀리므로 돌아올 때 다시 요청한다
  const working = mode !== 'intro';
  useEffect(() => {
    if (!working) return undefined;
    let lock = null, gone = false;
    const ask = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then((l) => { if (gone) l.release(); else lock = l; }).catch(() => {}); };
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => { gone = true; document.removeEventListener('visibilitychange', ask); lock?.release().catch(() => {}); };
  }, [working]);

  function change(v) {
    const next = clampMm(v);
    setMm(next);
    if (root.current && window.scrollY <= 40 && root.current.getBoundingClientRect().bottom <= window.innerHeight + 2) setLock(true);
    const ho = sizesOf(fixMm(next)).ho;
    if (lastHo.current !== null && lastHo.current !== ho) navigator.vibrate?.(8);
    lastHo.current = ho;
  }
  // 손을 뗀 다음에는 단추가 '결과 보기'로 바뀐다. 키보드로 쟀을 때 초점이 사라지지 않게 옮긴다
  const doneBtn = useRef(null);
  const byHold = useRef(false);
  const letGo = useRef(-Infinity); // 손을 뗀 터치가 같은 자리에 새로 나온 '결과 보기'까지 누르지 않게
  useEffect(() => { if (held && byHold.current) doneBtn.current?.focus({ preventScroll: true }); byHold.current = false; }, [held]);
  function tell(v) { const now = sizesOf(fixMm(clampMm(v))); setSaid(`${now.ho}호, 안지름 ${now.id.toFixed(1)}mm`); }
  function release(v) {
    if (v <= FAST_MM) { change(MIN_MM); setTapped(true); setLock(false); return; } // 반지보다 작을 때 뗐다
    setTapped(false);
    tell(v);
    byHold.current = true;
    letGo.current = performance.now();
    setHeld(true);
  }
  const adjust = (v, byButton) => { change(v); setHeld(v > MIN_MM); if (byButton === true) tell(v); };
  const first = mode === 'intro';
  const fitting = mode === 'card' || mode === 'coin';
  const ref = mode === 'coin' ? COIN_MM : CARD_MM;
  // 처음 맞출 때는 카드의 양옆이 화면 안에 다 보이는 크기에서 시작한다
  const fitStart = (m) => (m === 'coin' ? Math.min(scale, 9) : fitted ? Math.min(scale, 7.5) : Math.min(scale, (Math.min(window.innerWidth, 560) - 40) / CARD_MM));
  const px = draft ?? (fitting ? fitStart(mode) : scale);
  const pxMax = mode === 'coin' ? 9 : 7.5;
  const tooSmall = scale > 9; // 브라우저를 절반쯤으로 축소했다. 카드가 화면의 재는 자리보다 커서 맞출 수 없다
  function openFit(m) { setDraft(fitStart(m)); setMode(m); }
  function saveFit() {
    if (!okPxPerMm(px)) return;
    // 재던 중에 맞추면, 화면에 보이던 원의 실제 크기는 그대로이므로 잰 값을 새 배율로 바로잡는다 (시범 반지는 그림도 같이 커져서 그대로)
    if (!demo && mm > MIN_MM && px !== scale) {
      const next = refit({ mm, scale }, px);
      if (next) change(next.mm); else { change(MIN_MM); setHeld(false); }
    }
    setScale(px); setFitted(true); saveScale(px);
    setDraft(null);
    if (onFit) onFit(px); else { setMode('measure'); onRefit?.(px); }
  }

  // 첫 장면: 폰 위에 올린 반지. 덜 찬 그림이 걷히면서 틈이 사라진 그림이 나온다 (쓰는 법을 한 번 보여 주는 움직임)
  if (first) {
    return (
      <div className="rt rt-intro">
        {children}
        <div className={quiz ? 'btns rt-two' : 'btns'}>
          <button type="button" className="btn" onClick={() => (cardFirst && !fitted ? openFit('card') : setMode('measure'))}>{startLabel}</button>
          <button type="button" className="linkish rt-try" onClick={() => { setDemo(sampleRing()); setMode('measure'); }}>{quiz ? '시범 반지, 몇 호인지 맞혀 보기' : '시범 반지로 해 보기'}</button>
        </div>
        {foot}
        <div className="rt-photo">
          <img src="/img/phone-fit.webp" width="890" height="1030" fetchPriority="high" alt="폰 화면의 밝은 원 위에 금반지를 올린 모습. 원이 반지 안쪽을 꽉 채우자 화면에 14호라고 나온다" />
          <img className="rt-gap" src="/img/phone-gap.webp" width="890" height="1030" alt="" fetchPriority="high" />
        </div>
      </div>
    );
  }

  return (
    <div ref={root} className={`rt${fitting ? ' rt-fit' : ''} rt-dark${zoomed ? ' rt-zoomed' : lock && !fitting ? ' rt-lock' : ''}`}>
      {fitting ? (
        <div className="rt-copy" ref={copy} tabIndex={-1}>
          <h1>{mode === 'card' ? cardFirst ? '먼저, 카드로 화면 크기를 맞춰요.' : '카드로 화면 크기를 맞춰요.' : '500원 동전에 맞추세요.'}</h1>
          <p>{mode === 'card' ? '신용카드나 교통카드를 그림처럼 세워서 올리고, 밝은 면의 양옆이 카드와 같아질 때까지 움직이세요.' : '동전을 올리고, 밝은 원이 동전 밖으로 막 보이기 직전까지 움직이세요.'}</p>
        </div>
      ) : (
        <div className="rt-copy" ref={copy} tabIndex={-1}><Steady as="h1" longest={own ? '내 반지를 빛 위에 올리세요.' : '반지를 빛 위에 올리세요.'}>{asking ? '이 반지, 몇 호 같아요?' : held ? '틈이 사라졌나요?' : quiz && demo ? '이제 재서 확인해요.' : own ? '내 반지를 빛 위에 올리세요.' : '반지를 빛 위에 올리세요.'}</Steady><Steady as="p" id="rt-how" aria-live="polite" longest={LONGEST}>{zoomed ? ZOOMED : asking ? `눈으로 먼저 맞혀 보세요. ${fitted ? '그다음에 재서 확인해요.' : '화면 크기를 안 맞춰서 조금 다르게 보일 수 있어요.'}` : held ? '아직 틈이 보이면 + 단추로, 너무 커졌으면 - 단추로 고치세요.' : tapped ? '계속 누르고 있어야 빛이 커져요. 아주 작은 반지는 + 단추로 재세요.' : '단추를 누르고 있다가, 안쪽의 어두운 틈이 사라지면 손을 떼세요.'}</Steady><p className="sr-only" role="status">{held ? said : ''}</p></div>
      )}

      <div className="rt-stage">
        {fitting
          ? <div className={`rt-ref rt-${mode}`} style={mode === 'card' ? { width: ref * px, height: `min(${CARD_LONG_MM * px}px, 100%)`, borderRadius: `0 0 ${3.2 * px}px ${3.2 * px}px` } : { width: ref * px, height: ref * px }} />
          : <>
            <div className="rt-disc" style={{ width: mm * scale, height: mm * scale }} />
            {demo ? <img className="rt-demo" src="/img/ring.webp" alt="" style={{ width: IMG_MM * scale * (demo.mm / DEMO_MM), height: IMG_MM * scale * (demo.mm / DEMO_MM) }} /> : null}
          </>}
      </div>

      {fitting ? (
        <div className="rt-ctl">
          <Range id="rt-fit" label="맞출 크기" min={2} max={pxMax} step={0.02} value={px} onChange={setDraft} text={`1mm에 ${px.toFixed(2)}픽셀`} />
          <div className="rt-btns">
            <button type="button" className="btn" onClick={saveFit} disabled={tooSmall || zoomed}>크기가 같아요</button>
            <button type="button" className="btn ghost" onClick={() => { const m = mode === 'card' ? 'coin' : 'card'; setDraft(Math.min(px, m === 'coin' ? 9 : 7.5)); setMode(m); }}>{mode === 'card' ? '500원으로' : '카드로'}</button>
          </div>
          {zoomed ? <p className="rt-later" role="status">{ZOOMED}</p> : null}
          {tooSmall ? <p className="rt-later" role="status">화면을 너무 작게 줄여 놓아서 맞출 수 없어요. 브라우저 확대를 100%로 되돌려 주세요.</p> : null}
          {cardFirst && !fitted && !own ? <p className="rt-later">카드도 500원도 없으면 나중에 이 링크를 다시 여세요. 맞추지 않고 재면 몇 호씩 틀릴 수 있어요.</p> : null}
          {own && !fitted ? <div className="rt-links"><button type="button" onClick={own}>그만두기</button></div> : cardFirst && !fitted ? null : <div className="rt-links"><button type="button" onClick={() => { setDraft(null); if (onFit) onFit(null); else setMode('measure'); }}>{fitted ? '바꾸지 않고 나가기' : '나중에 맞추기'}</button></div>}
        </div>
      ) : (
        <div className={`rt-ctl${asking ? ' rt-asking' : ''}`}>
          <p className={`rt-now${mm === MIN_MM ? ' idle' : ''}`}>{mm === MIN_MM ? <><b aria-hidden="true">–</b><span>아직 재기 전이에요</span></> : <><b className="num">{s.ho}호</b><span className="num">안지름 {s.id.toFixed(1)}mm{fitted || demo ? '' : ', 어림값'}</span></>}</p>
          <Range id="rt-mm" label="빛의 지름" min={MIN_MM} max={MAX_MM} step={0.1} value={mm} onChange={adjust} text={mm === MIN_MM ? '아직 재기 전이에요' : `${s.ho}호, 안지름 ${s.id.toFixed(1)}mm`} />
          <div className="rt-btns">
            {asking ? demo.options.map((n) => <button key={n} type="button" className="btn ghost num" onClick={() => setGuess(n)}>{n}호</button>) : <>{held
              ? <button key="done" ref={doneBtn} type="button" className="btn" disabled={busy || zoomed} onClick={(e) => { if (e.detail && performance.now() - letGo.current < 500) return; setLock(false); onDone(mm, { demo: demo ? demo.mm : null, guess: demo ? guess ?? null : null, fitted, scale, take }); }}>{doneLabel}</button>
              : <Hold key="hold" mm={mm} onGrow={change} onEnd={release} disabled={busy || zoomed} />}
            {onHide ? <button type="button" className="btn ghost" onClick={onHide}>가리기</button> : null}</>}
          </div>
          <div className="rt-links">
            {asking ? <button type="button" onClick={() => setGuess(null)}>바로 재기</button> : <button type="button" onClick={() => openFit('card')}>{fitted ? '화면 크기 다시 맞추기' : '카드로 화면 크기 맞추기'}</button>}
            {own ? <button type="button" onClick={own}>그만두기</button> : <button type="button" onClick={() => { setDemo(demo ? null : sampleRing()); setGuess(undefined); change(MIN_MM); setHeld(false); if (demo && !fitted && cardFirst) openFit('card'); }}>{demo ? '시범 반지 치우기' : '시범 반지로 해 보기'}</button>}
          </div>
        </div>
      )}
    </div>
  );
}
