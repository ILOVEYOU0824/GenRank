// 주소별 링크 미리보기(OG) 정보. 카카오톡·인스타 등은 자바스크립트를 실행하지 않으므로 서버가 HTML에 넣어 준다.
import { catalogBySlug, isKeyFormat } from './catalog.js';

const SITE = '선물 겹침 방지기';

/** searchedName: 직접 검색한 선물 종류의 이름 (미들웨어가 KV 목록에서 찾아 넘김) */
export function metaFor(pathname, origin, searchedName = null) {
  const base = {
    title: `${SITE} | 남들도 AI한테 추천받은 선물인지 확인`,
    description: '선물 사기 전에, 남들도 AI한테 물어보고 똑같이 살 선물인지 확인하세요. AI 답변 속 언급 횟수로 겹칠 만한 브랜드와 덜 흔한 대안을 보여 드려요. 출처: GenRank.com',
    image: `${origin}/og/default.png`,
    url: `${origin}${pathname}`,
    status: 200,
  };
  const m = pathname.match(/^\/c\/([a-z0-9-]+)\/?$/);
  if (m) {
    const c = catalogBySlug(m[1]);
    if (!c && isKeyFormat(m[1])) {
      const label = searchedName ?? '이 선물';
      return {
        ...base,
        title: `${searchedName ? `${label} 선물` : label}, 겹칠까? | ${SITE}`,
        description: `${label} 선물 사기 전에 확인하세요. AI들이 입 모아 추천해서 겹치기 쉬운 브랜드, 요즘 뜨는 브랜드, 아는 사람만 아는 대안. 출처: GenRank.com`,
        url: `${origin}/c/${m[1]}`,
        preload: `/api/groups/${m[1]}`,
      };
    }
    if (!c) return { ...base, title: `없는 페이지 | ${SITE}`, status: 404 };
    return {
      ...base,
      title: `${c.label} 선물, 겹칠까? | ${SITE}`,
      description: `${c.label} 선물 사기 전에 확인하세요. AI들이 입 모아 추천해서 겹치기 쉬운 브랜드, 요즘 뜨는 브랜드, 아는 사람만 아는 대안. 출처: GenRank.com`,
      image: `${origin}/og/${c.slug}.png`,
      url: `${origin}/c/${c.slug}`,
      preload: `/api/groups/${c.key}`,
    };
  }
  if (/^\/how\/?$/.test(pathname)) return { ...base, title: `계산 방법 | ${SITE}`, url: `${origin}/how` };
  if (pathname === '/' || pathname === '/index.html') return { ...base, url: `${origin}/` };
  return { ...base, title: `없는 페이지 | ${SITE}`, status: 404 };
}
