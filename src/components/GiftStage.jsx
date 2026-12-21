import { useEffect, useRef, useState } from 'react';

// 첫 화면의 3D 선물 상자.
// 그래픽 칩이 있으면 three.js 장면을 첫 화면이 다 그려진 뒤 한가할 때 불러온다 (LCP에 영향 없게).
// WebGL이 없거나 소프트웨어로만 그리면(느림) 같은 장면을 미리 찍어 둔 이미지(public/img/gift.png, npm run og 로 만듦)를 보여 준다.
export default function GiftStage() {
  const ref = useRef(null);
  const [state, setState] = useState('wait'); // wait | ready | still
  useEffect(() => {
    let api = null;
    let alive = true;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const idle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 200));
    const cancel = window.cancelIdleCallback ?? clearTimeout;
    const id = idle(async () => {
      try {
        const { mountGiftScene } = await import('../three/giftScene.js');
        if (!alive || !ref.current) return;
        const force = new URLSearchParams(location.search).get('gl') === 'force'; // 이미지 다시 찍을 때만
        const made = await mountGiftScene(ref.current, { reduced, allowSoftware: force });
        if (!alive) { made.dispose(); return; }
        api = made;
        window.__giftSnapshot = () => api?.snapshot();
        setState('ready');
      } catch {
        if (alive) setState('still');
      }
    });
    return () => { alive = false; cancel(id); api?.dispose(); delete window.__giftSnapshot; };
  }, []);
  return (
    <div ref={ref} className={`stage ${state === 'wait' ? '' : 'on'}`} aria-hidden="true">
      {state === 'still' ? <img className="stage-still" src="/img/gift.png" width="1000" height="440" alt="" decoding="async" /> : null}
    </div>
  );
}
