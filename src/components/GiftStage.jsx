import { useEffect, useRef, useState } from 'react';

// 첫 화면의 3D 선물 상자.
// PC: 화면이 다 그려진 뒤 한가할 때 three.js 장면을 불러와 상자가 갈라지는 장면부터 보여 준다.
// 휴대폰: 같은 장면을 찍어 둔 이미지(public/img/gift.webp, npm run og 로 만듦)를 바로 보여 주고,
//   글자·버튼을 쓸 수 있게 된 뒤에 3D가 그 자리에서 조용히 이어받는다 (느린 기기에서 첫 화면이 멈칫하지 않게).
// WebGL이 없거나 소프트웨어로만 그리면(느림) 이미지를 그대로 둔다.
const PHONE_WAIT = 1500;

export default function GiftStage() {
  const ref = useRef(null);
  const [phone] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 899px)').matches);
  const [state, setState] = useState('wait'); // wait | ready | still
  useEffect(() => {
    let api = null;
    let alive = true;
    let timer = 0;
    let id = 0;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const force = new URLSearchParams(location.search).get('gl') === 'force'; // 이미지 다시 찍을 때만
    const idle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 200));
    const cancel = window.cancelIdleCallback ?? clearTimeout;
    async function mount() {
      try {
        const { mountGiftScene } = await import('../three/giftScene.js');
        if (!alive || !ref.current) return;
        const made = await mountGiftScene(ref.current, { reduced, allowSoftware: force, settled: phone });
        if (!alive) { made.dispose(); return; }
        api = made;
        window.__giftSnapshot = () => api?.snapshot();
        setState('ready');
      } catch {
        if (alive) setState('still');
      }
    }
    const later = () => { timer = setTimeout(() => { id = idle(mount); }, PHONE_WAIT); };
    // 휴대폰에서 움직임 줄이기를 켰다면 이미지로 충분하다
    if (phone && reduced && !force) setState('still');
    else if (!phone || force) id = idle(mount);
    else if (document.readyState === 'complete') later();
    else window.addEventListener('load', later, { once: true });
    return () => { alive = false; window.removeEventListener('load', later); clearTimeout(timer); cancel(id); api?.dispose(); delete window.__giftSnapshot; };
  }, [phone]);
  const still = phone || state === 'still';
  return (
    <div ref={ref} className={`stage ${state === 'wait' && !phone ? '' : 'on'}`} aria-hidden="true">
      {still ? <img className={`stage-still${state === 'ready' ? ' out' : ''}`} src="/img/gift.webp" width="1000" height="440" alt="" decoding="async" fetchPriority="high" /> : null}
    </div>
  );
}
