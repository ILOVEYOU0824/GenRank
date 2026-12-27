// 재는 무대. 반지를 화면에 올리고 안쪽 빛을 키워 어두운 틈이 사라질 때의 지름을 읽는다.
// 반지 테가 빛의 가장자리를 가리므로, 작은 빛에서 시작해 '틈이 막 사라진 순간'에 멈춰야 맞다.
// 상대가 자리를 비운 시간은 짧다. 그래서 반지부터 재게 하고, 카드는 나중에 대도 잰 값이 바로잡힌다(lib/ring.js refit).
//   cardFirst  친구가 재서 보내는 화면: 보낸 뒤에는 바로잡을 수 없으니 카드부터 맞춘다
//   onFit      잰 뒤에 카드만 맞추러 온 것. 맞춘 배율(그만두면 null)을 돌려준다
import { useEffect, useRef, useState } from 'react';
import { CARD_MM, COIN_MM, MAX_MM, MIN_MM, clampMm, guessPxPerMm, okPxPerMm, sizesOf } from '../../lib/ring.js';
import { saveScale, savedScale } from '../ring-store.js';
import { IconMinus, IconPlus } from '../icons.jsx';

// public/img/ring.webp: 위에서 본 반지 그림(직접 만든 3D). 한 변이 30mm, 반지 안지름이 17.3mm
const DEMO_MM = 17.3;
const IMG_MM = 30;

function Range({ id, label, value, min, max, step, onChange, text }) {
  const nudge = (d) => onChange(Math.min(max, Math.max(min, Math.round((value + d) * 100) / 100)));
  return (
    <div className="rt-range">
      <button type="button" onClick={() => nudge(-step)} disabled={value <= min} aria-label="조금 작게"><IconMinus /></button>
      <label className="sr-only" htmlFor={id}>{label}</label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={text} onChange={(e) => onChange(Number(e.target.value))} />
      <button type="button" onClick={() => nudge(step)} disabled={value >= max} aria-label="조금 크게"><IconPlus /></button>
    </div>
  );
}

export default function RingTool({ children, doneLabel = '틈이 사라졌어요', onDone, onHide, busy = false, autoDemo = false, intro = false, startLabel = '반지 재기', cardFirst = false, onFit = null }) {
  const [scale, setScale] = useState(guessPxPerMm()); // 화면 1mm가 몇 px인지
  const [fitted, setFitted] = useState(false);
  const [mode, setMode] = useState(onFit ? 'card' : intro ? 'intro' : 'measure'); // intro | card | coin | measure
  const copy = useRef(null);
  const moved = useRef(false);
  const [mm, setMm] = useState(MIN_MM);
  const [demo, setDemo] = useState(false);
  const [draft, setDraft] = useState(null);
  const lastHo = useRef(null);
  const s = sizesOf(mm);

  useEffect(() => {
    const v = savedScale();
    if (v) { setScale(v); setFitted(true); }
    else if (!window.matchMedia('(pointer: coarse)').matches) setScale(96 / 25.4); // 컴퓨터 화면의 어림값
    if (!v && !intro && cardFirst) setMode('card');
    if (autoDemo && new URLSearchParams(window.location.search).get('demo') === 'ring') { setDemo(true); setMode('measure'); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // 단계가 바뀌면 새 안내부터 읽히게
  useEffect(() => { if (moved.current) copy.current?.focus({ preventScroll: true }); moved.current = true; }, [mode]);
  // 재는 동안 화면이 꺼지지 않게 (지원하는 브라우저만)
  useEffect(() => {
    let lock = null, gone = false;
    navigator.wakeLock?.request('screen').then((l) => { if (gone) l.release(); else lock = l; }).catch(() => {});
    return () => { gone = true; lock?.release().catch(() => {}); };
  }, []);

  function change(v) {
    const next = clampMm(v);
    setMm(next);
    const ho = sizesOf(next).ho;
    if (lastHo.current !== null && lastHo.current !== ho) navigator.vibrate?.(8);
    lastHo.current = ho;
  }
  const first = mode === 'intro';
  const fitting = mode === 'card' || mode === 'coin';
  const ref = mode === 'coin' ? COIN_MM : CARD_MM;
  const px = draft ?? scale;
  function openFit(m) { setDraft(scale); setMode(m); }
  function saveFit() {
    if (okPxPerMm(px)) { setScale(px); setFitted(true); saveScale(px); }
    setDraft(null);
    if (onFit) onFit(px); else setMode('measure');
  }

  // 첫 장면: 폰 위에 올린 반지. 덜 찬 그림이 걷히면서 틈이 사라진 그림이 나온다 (쓰는 법을 한 번 보여 주는 움직임)
  if (first) {
    return (
      <div className="rt rt-intro">
        {children}
        <div className="btns">
          <button type="button" className="btn" onClick={() => (cardFirst && !fitted ? openFit('card') : setMode('measure'))}>{startLabel}</button>
          <button type="button" className="btn ghost" onClick={() => { setDemo(true); setMode('measure'); }}>반지 없이 해 보기</button>
        </div>
        <div className="rt-photo">
          <img src="/img/phone-fit.webp" width="890" height="1030" fetchPriority="high" alt="폰 화면의 밝은 원 위에 금반지를 올린 모습. 원이 반지 안쪽을 꽉 채우자 화면에 14호라고 나온다" />
          <img className="rt-gap" src="/img/phone-gap.webp" width="890" height="1030" alt="" fetchPriority="high" />
        </div>
      </div>
    );
  }

  return (
    <div className={`rt${fitting ? ' rt-fit' : ''} rt-dark`}>
      {fitting ? (
        <div className="rt-copy" ref={copy} tabIndex={-1}>
          <h1>{mode === 'card' ? cardFirst ? '먼저, 카드로 화면 크기를 맞춰요.' : '카드로 화면 크기를 맞춰요.' : '500원 동전에 맞추세요.'}</h1>
          <p>{mode === 'card' ? '신용카드나 교통카드를 세워서 올리고, 밝은 면의 양옆이 카드와 같아질 때까지 움직이세요.' : '동전을 올리고, 밝은 원이 동전 밖으로 막 보이기 직전까지 움직이세요.'}</p>
        </div>
      ) : (
        <div className="rt-copy" ref={copy} tabIndex={-1}><h1>반지를 빛 위에 올리세요.</h1><p>안쪽의 어두운 틈이 막 사라질 때까지 빛을 키우세요.</p></div>
      )}

      <div className="rt-stage">
        {fitting
          ? <div className={`rt-ref rt-${mode}`} style={{ width: ref * px, height: (mode === 'card' ? 34 : ref) * px }} />
          : <>
            <div className="rt-disc" style={{ width: mm * scale, height: mm * scale }} />
            {demo ? <img className="rt-demo" src="/img/ring.webp" alt="" style={{ width: IMG_MM * scale, height: IMG_MM * scale }} /> : null}
          </>}
      </div>

      {fitting ? (
        <div className="rt-ctl">
          <Range id="rt-fit" label="맞출 크기" min={3} max={mode === 'card' ? 7.5 : 9} step={0.02} value={px} onChange={setDraft} text={`1mm에 ${px.toFixed(2)}픽셀`} />
          <div className="rt-btns">
            <button type="button" className="btn" onClick={saveFit}>크기가 같아요</button>
            <button type="button" className="btn ghost" onClick={() => setMode(mode === 'card' ? 'coin' : 'card')}>{mode === 'card' ? '500원으로' : '카드로'}</button>
          </div>
          {fitted || cardFirst ? null : <div className="rt-links"><button type="button" onClick={() => { setDraft(null); if (onFit) onFit(null); else setMode('measure'); }}>나중에 맞추기</button></div>}
        </div>
      ) : (
        <div className="rt-ctl">
          <p className={`rt-now${mm === MIN_MM ? ' idle' : ''}`}><b className="num">{s.ho}호</b><span className="num">안지름 {mm.toFixed(1)}mm{fitted || demo ? '' : ', 어림값'}</span></p>
          <Range id="rt-mm" label="빛의 지름" min={MIN_MM} max={MAX_MM} step={0.1} value={mm} onChange={change} text={`${s.ho}호, 안지름 ${mm.toFixed(1)}mm`} />
          <div className="rt-btns">
            <button type="button" className="btn" disabled={busy || mm === MIN_MM} onClick={() => onDone(mm, { demo: demo ? DEMO_MM : null, fitted, scale })}>{doneLabel}</button>
            {onHide ? <button type="button" className="btn ghost" onClick={onHide}>가리기</button> : null}
          </div>
          <div className="rt-links">
            <button type="button" onClick={() => openFit('card')}>{fitted ? '화면 크기 다시 맞추기' : '카드로 화면 크기 맞추기'}</button>
            <button type="button" onClick={() => { setDemo(!demo); change(MIN_MM); if (demo && !fitted && cardFirst) openFit('card'); }}>{demo ? '시범 반지 치우기' : '반지 없이 해 보기'}</button>
          </div>
        </div>
      )}
    </div>
  );
}
