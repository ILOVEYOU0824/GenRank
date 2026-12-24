// 카카오톡 공유 (Kakao SDK for JavaScript, 카카오 앱 '선물 겹침 방지기')
// - JavaScript 키는 브라우저용 공개 키라 화면 코드에 들어가지만, 저장소에는 두지 않고 빌드할 때 .env.local에서 넣는다
// - 카카오 콘솔에 등록한 도메인(localhost:8788, gift-overlap.pages.dev)에서만 동작한다
// - SDK를 못 받거나 키가 없으면 링크 보내기(공유 시트·복사)로 대신한다
import { useEffect, useState } from 'react';

const SDK = 'https://t1.kakaocdn.net/kakao_js_sdk/2.8.5/kakao.min.js';
const SRI = 'sha384-v6JKY3z4FUkWq21oZDHZe74YvuPk/WUrVLrDHTBojHXClOSa3iXy7sCXPY1jkFbj';
const KEY = import.meta.env?.VITE_KAKAO_JS_KEY ?? '';
// 공유 메시지 안 링크·사진은 카카오에 등록한 배포 주소로 (로컬에서 보내도 받는 사람이 열 수 있게)
export const SITE_ORIGIN = 'https://gift-overlap.pages.dev';

let loading = null;
export function loadKakao() {
  if (!KEY || typeof window === 'undefined') return Promise.resolve(null);
  if (window.Kakao?.isInitialized?.()) return Promise.resolve(window.Kakao);
  if (loading) return loading;
  loading = new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = SDK;
    s.integrity = SRI;
    s.crossOrigin = 'anonymous';
    s.async = true;
    s.onload = () => {
      try {
        if (!window.Kakao.isInitialized()) window.Kakao.init(KEY);
        resolve(window.Kakao);
      } catch { resolve(null); }
    };
    s.onerror = () => { loading = null; s.remove(); resolve(null); };
    document.head.appendChild(s);
  });
  return loading;
}

/** 결과 화면이 열리면 미리 받아 둔다 (버튼을 누른 순간 바로 공유 창이 떠야 팝업 차단에 안 걸림) */
export function useKakao() {
  const [kakao, setKakao] = useState(() => (typeof window !== 'undefined' && window.Kakao?.isInitialized?.() ? window.Kakao : null));
  useEffect(() => {
    if (kakao || !KEY) return undefined;
    let alive = true;
    const go = () => loadKakao().then((k) => alive && setKakao(k));
    const id = 'requestIdleCallback' in window ? window.requestIdleCallback(go, { timeout: 2500 }) : setTimeout(go, 800);
    return () => { alive = false; if ('cancelIdleCallback' in window) window.cancelIdleCallback(id); else clearTimeout(id); };
  }, [kakao]);
  return kakao;
}

const isLocal = (origin) => /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin);
export const shareOrigin = (origin) => (!origin || isLocal(origin) ? SITE_ORIGIN : origin);

/** 공유 메시지 (피드형). 숫자는 화면 결론과 같은 값만 쓴다 */
export function kakaoFeed({ entry, top, surfaces, week, origin }) {
  const base = shareOrigin(origin);
  const url = `${base}${entry.path ?? `/c/${entry.slug}`}`;
  const link = { mobileWebUrl: url, webUrl: url };
  const desc = entry.shareDesc ?? (top
    ? `${top.name}, AI ${surfaces}곳 중 ${top.coverage.surfaces_on}곳 답변에 나왔어요. 출처: GenRank.com${week ? ` ${week} 주` : ''}`
    : `AI들이 많이 추천해서 남들도 살 만한 브랜드인지 확인해 보세요. 출처: GenRank.com`);
  return {
    objectType: 'feed',
    content: {
      title: entry.shareTitle ?? `${entry.label} 선물, 겹칠까?`,
      description: desc,
      imageUrl: `${base}${entry.image ?? `/og/${entry.slug}.png`}`,
      imageWidth: 1200,
      imageHeight: 630,
      link,
    },
    buttons: [{ title: entry.shareButton ?? '겹침 확인하기', link }],
  };
}
