// 주소별 링크 미리보기(OG) 정보. 카카오톡·인스타 등은 자바스크립트를 실행하지 않으므로 서버가 HTML에 넣어 준다.
import { catalogBySlug } from './catalog.js';

const SITE = '선물 겹침 방지기';

export function metaFor(pathname, origin) {
  const base = {
    title: `${SITE} | 친구끼리 선물, 안 겹치게`,
    description: '선물 방을 만들어 단톡방에 보내면 누가 뭘 골랐는지 보여요. 몇 명이 AI에게 물으면 같은 브랜드를 추천받는지, 덜 흔한 대안은 무엇인지 실제 AI 답변 수로 계산해요. 출처: GenRank.com',
    image: `${origin}/og/default.png`,
    url: `${origin}${pathname}`,
    status: 200,
  };
  const m = pathname.match(/^\/c\/([a-z-]+)\/?$/);
  if (m) {
    const c = catalogBySlug(m[1]);
    if (!c) return { ...base, title: `없는 페이지 | ${SITE}`, status: 404 };
    return {
      ...base,
      title: `${c.label} 선물, 겹칠까? | ${SITE}`,
      description: `${c.label} 선물 사기 전에 확인하세요. AI들이 입 모아 추천해서 겹치기 쉬운 브랜드, 요즘 뜨는 브랜드, 아는 사람만 아는 대안. 출처: GenRank.com`,
      image: `${origin}/og/${c.slug}.png`,
      url: `${origin}/c/${c.slug}`,
      hero: c.key, // 1위 브랜드 사진도 미리 받는다 (functions/_middleware.js)
      preload: [`/api/groups/${c.key}`, `/api/images/${c.key}`],
    };
  }
  if (/^\/local\/?$/.test(pathname)) {
    return { ...base, title: `우리 동네 꽃집, 겹칠까? | ${SITE}`, description: '"강남 꽃집 추천해 줘"처럼 AI한테 물으면 AI들이 같은 꽃집을 꼽을까요? 지역별로 확인하세요. 출처: GenRank.com', image: `${origin}/og/local.png`, url: `${origin}/local`, preload: '/api/local' };
  }
  const lm = pathname.match(/^\/local\/([a-z0-9-]{1,60})\/?$/);
  if (lm) {
    // 지역 이름은 목록(KV)을 읽어야 알 수 있어 미리보기는 공통 문구로
    return { ...base, title: `동네 꽃집, 겹칠까? | ${SITE}`, description: '이 지역 꽃집을 AI들이 똑같이 추천하는지 확인하세요. AI 답변 속 언급 횟수 기준. 출처: GenRank.com', image: `${origin}/og/local.png`, url: `${origin}/local/${lm[1]}`, preload: `/api/local/${lm[1]}` };
  }
  if (/^\/seollal\/?$/.test(pathname)) {
    return { ...base, title: `설 선물, 어떤 종류가 겹칠까? | ${SITE}`, description: '선물 종류마다 AI들이 같은 브랜드로 몰리는지 43개를 나란히 견줘 보세요. 출처: GenRank.com', image: `${origin}/og/seollal.png`, url: `${origin}/seollal`, preload: '/api/overview' };
  }
  const rm = pathname.match(/^\/room\/([a-z2-9]{10})\/?$/);
  if (rm) {
    // 방 이름은 사람이 적은 글이라 미리보기에는 넣지 않는다
    return { ...base, title: `함께 고르는 선물 방 | ${SITE}`, description: '각자 살 선물 브랜드를 골라 두세요. 이미 누가 고른 브랜드가 보여서 같은 선물을 두 번 사지 않아요.', noindex: true, url: `${origin}/room/${rm[1]}` };
  }
  if (/^\/how\/?$/.test(pathname)) return { ...base, title: `계산 방법 | ${SITE}`, description: '겹침 위험도와 세 묶음(겹침 주의, 요즘 뜨는 중, 아는 사람만 아는)을 GenRank.com의 AI 답변 언급 횟수로 어떻게 계산하는지 모두 공개해요.', url: `${origin}/how` };
  if (pathname === '/' || pathname === '/index.html') return { ...base, url: `${origin}/` };
  return { ...base, title: `없는 페이지 | ${SITE}`, status: 404 };
}
