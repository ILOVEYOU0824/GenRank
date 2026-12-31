// 내 반지로 영점 맞추기: 호수를 아는 반지를 재 보고, 다르게 나온 만큼을 다음에 잰 값에 더한다
import { useEffect, useRef, useState } from 'react';
import { HO_PAGES, sizesOf, zeroOf } from '../../lib/ring.js';
import RingTool from './RingTool.jsx';

export default function ZeroRing({ onExit, onSave, onRefit, onHide }) {
  const [mm, setMm] = useState(null);
  const [ho, setHo] = useState('');
  const [far, setFar] = useState(false); // 차이가 너무 크다: 재는 버릇이 아니라 화면 크기나 반지를 잘못 본 것
  const copy = useRef(null);
  useEffect(() => { if (mm !== null) copy.current?.focus({ preventScroll: true }); }, [mm, far]);
  if (mm === null) return <RingTool key={String(far)} cardFirst cardAgain={far} own={onExit} doneLabel="호수 고르기" onDone={(v) => { setFar(false); setHo(''); setMm(v); }} onRefit={onRefit} onHide={onHide} />;
  function save() {
    const d = zeroOf(mm, Number(ho));
    if (d === null) setFar(true); else onSave(d);
  }
  return (
    <div className="rt rt-dark rt-zero">
      <div className="rt-copy" ref={copy} tabIndex={-1}>
        <h1>{far ? '두 호 넘게 달라요.' : '이 반지, 원래 몇 호예요?'}</h1>
        <p className="num">{far ? `${ho}호 반지인데 화면에서는 ${sizesOf(mm).ho}호로 나왔어요. 호수를 잘못 골랐거나 화면 크기가 안 맞을 때 이렇게 돼요.` : '다르게 나온 만큼을 이 폰에 적어 두고, 다음에 잰 값에 더해요.'}</p>
      </div>
      {far ? <div className="btns"><button type="button" className="btn" onClick={() => setMm(null)}>카드부터 다시 맞추기</button><button type="button" className="btn ghost" onClick={() => setFar(false)}>호수 다시 고르기</button></div> : <div className="btns">
        <label className="sr-only" htmlFor="zero-ho">내 반지 호수</label>
        <select id="zero-ho" value={ho} onChange={(e) => setHo(e.target.value)}><option value="">호수 고르기</option>{HO_PAGES.map((n) => <option key={n} value={n}>{n}호</option>)}</select>
        <button type="button" className="btn" aria-disabled={!ho} onClick={() => { if (ho) save(); else document.getElementById('zero-ho').focus(); }}>이 폰에 맞추기</button>
      </div>}
      <div className="rt-links"><button type="button" onClick={onExit}>그만두기</button></div>
    </div>
  );
}
