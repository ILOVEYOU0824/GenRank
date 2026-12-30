// 주소별 링크 미리보기(OG) 정보. 여기는 저장소(KV) 없이 정할 수 있는 기본값이고, 브랜드 주소(/c/{종류}?b=)·지역 주소(/local/{지역})·질문 주소(/q/{질문})의
// 제목과 설명은 lib/first-html.js의 firstPage()가 이번 주 데이터로 바꿔 준다 (title, description, query).
// 카카오톡·인스타 등은 자바스크립트를 실행하지 않으므로 서버가 HTML에 넣어 준다.
import { catalogBySlug } from './catalog.js';

import { BRANDS, HO_PAGES, idOfHo, sizesOf, tiffanySpan } from './ring.js';
import { QUESTIONS } from './ring-question.js';
import { eul } from './ko.js';

const RING = '빼 둔 반지';

export function metaFor(pathname, origin) {
  const base = {
    title: `친구끼리 선물, 안 겹치게 | ${RING}`,
    description: '선물 방을 만들어 단톡방에 보내면 누가 뭘 골랐는지 보여요. 몇 명이 AI에게 물으면 같은 브랜드를 추천받는지, 덜 흔한 대안은 무엇인지 실제 AI 답변 수로 계산해요. 출처: GenRank.com',
    image: `${origin}/og/default.png`,
    url: `${origin}${pathname}`,
    status: 200,
    site: RING,
  };
  const ho = pathname.match(/^\/ring\/(\d{1,2})\/?$/);
  if (ho && HO_PAGES.includes(Number(ho[1]))) {
    const s = sizesOf(idOfHo(Number(ho[1])));
    return { ...base, title: `${s.ho}호 반지 안지름과 브랜드별 사이즈 | ${RING}`, description: `${s.ho}호 반지는 안지름 ${s.id}mm, 둘레 ${s.around}mm. 티파니 ${tiffanySpan(s)}, 불가리 ${s.bulgari}, 까르띠에는 라인마다 몇으로 주문하는지 공식 사이즈표로 견줘 보세요.`, image: `${origin}/og/ring-${s.ho}.png`, url: `${origin}/ring/${s.ho}` };
  }
  const brand = pathname.match(/^\/ring\/(cartier|tiffany|bulgari|boucheron)\/?$/)?.[1];
  if (brand) return { ...base, title: `${BRANDS[brand]} 반지 사이즈표와 한국 호수 | ${RING}`, description: brand === 'boucheron' ? '콰트로는 산 뒤에는 사이즈를 조절할 수 없어요. 한국 호수를 부쉐론 사이즈로 바꾸는 공식 표와 한 사이즈 크게 고르는 콰트로 숫자, AI가 커플링 답에서 콰트로를 얼마나 말하는지. 출처: GenRank.com' : `한국 호수를 ${BRANDS[brand]} 사이즈로 바꾸는 공식 표와, AI가 최근 4주 답에서 ${BRANDS[brand]}${eul(BRANDS[brand])} 몇 번 꺼냈는지. 빼 둔 반지를 폰에 올려 재는 법도 있어요. 출처: GenRank.com`, image: `${origin}/og/ring-${brand}.png`, url: `${origin}/ring/${brand}` };
  const q = pathname.match(/^\/q\/([a-z0-9-]+)\/?$/)?.[1];
  if (Object.hasOwn(QUESTIONS, q ?? '')) return { ...base, title: `“${QUESTIONS[q]}” AI 답 모두 보기 | ${RING}`, description: `“${QUESTIONS[q]}”에 AI들이 한 답을 주마다 세고, 답 속 문장을 하나씩 적었어요. 출처: GenRank.com`, image: `${origin}/og/ring-${q}.png`, url: `${origin}/q/${q}` };
  // 부탁 링크는 상대가 옆에서 봐도 모르게, 반지라는 말과 그림을 넣지 않는다
  const ask = pathname.match(/^\/ask\/([a-z2-9]{10})\/?$/);
  if (ask) return { ...base, site: '부탁', title: '잠깐 도와줘', description: '1분이면 돼요.', image: `${origin}/og/ask.png`, url: `${origin}/ask/${ask[1]}`, noindex: true };
  // 옮겨 적다 잘린 부탁 링크도 미리보기에서 무엇인지 드러나지 않게
  if (/^\/ask(\/|$)/.test(pathname)) return { ...base, site: '부탁', title: '잠깐 도와줘', description: '링크가 잘렸어요. 다시 받아 주세요.', image: `${origin}/og/ask.png`, url: `${origin}/ask`, noindex: true, status: 404 };
  if (/^\/gifts\/?$/.test(pathname)) return { ...base, url: `${origin}/gifts` };
  const m = pathname.match(/^\/c\/([a-z-]+)\/?$/);
  if (m) {
    const c = catalogBySlug(m[1]);
    if (!c) return { ...base, title: `없는 페이지 | ${RING}`, status: 404 };
    return {
      ...base,
      title: `${c.label} 선물, 겹칠까? | ${RING}`,
      description: `${c.label} 선물 사기 전에 확인하세요. AI들이 입 모아 추천해서 겹치기 쉬운 브랜드, 요즘 뜨는 브랜드, 아는 사람만 아는 대안. 출처: GenRank.com`,
      image: `${origin}/og/${c.slug}.png`,
      url: `${origin}/c/${c.slug}`,
      hero: c.key, // 1위 브랜드 사진도 미리 받는다 (functions/_middleware.js)
      preload: [`/api/groups/${c.key}`, `/api/images/${c.key}`],
    };
  }
  if (/^\/local\/?$/.test(pathname)) {
    return { ...base, title: `우리 동네 꽃집, 겹칠까? | ${RING}`, description: '"강남 꽃집 추천해 줘"처럼 AI한테 물으면 AI들이 같은 꽃집을 꼽을까요? 지역별로 확인하세요. 출처: GenRank.com', image: `${origin}/og/local.png`, url: `${origin}/local`, preload: '/api/local' };
  }
  const lm = pathname.match(/^\/local\/([a-z0-9-]{1,60})\/?$/);
  if (lm) {
    // 지역 이름은 목록(KV)을 읽어야 알 수 있어 미리보기는 공통 문구로
    return { ...base, title: `동네 꽃집, 겹칠까? | ${RING}`, description: '이 지역 꽃집을 AI들이 똑같이 추천하는지 확인하세요. AI 답변 속 언급 횟수 기준. 출처: GenRank.com', image: `${origin}/og/local.png`, url: `${origin}/local/${lm[1]}`, preload: `/api/local/${lm[1]}` };
  }
  if (/^\/seollal\/?$/.test(pathname)) {
    return { ...base, title: `설 선물, AI 추천이 몰리는 종류는? | ${RING}`, description: '선물 종류마다 AI들이 같은 브랜드로 몰리는지 43개를 나란히 견줘 보세요. 출처: GenRank.com', image: `${origin}/og/seollal.png`, url: `${origin}/seollal`, preload: '/api/overview' };
  }
  const rm = pathname.match(/^\/room\/([a-z2-9]{10})\/?$/);
  if (rm) {
    // 방 이름은 사람이 적은 글이라 미리보기에는 넣지 않는다
    return { ...base, title: `함께 고르는 선물 방 | ${RING}`, description: '각자 살 선물 브랜드를 골라 두세요. 이미 누가 고른 브랜드가 보여서 같은 선물을 두 번 사지 않아요.', noindex: true, url: `${origin}/room/${rm[1]}` };
  }
  if (/^\/how\/?$/.test(pathname)) return { ...base, title: `계산 방법 | ${RING}`, description: '폰 화면으로 반지 호수를 재는 방법을 적었어요. 선물의 겹침 위험도와 세 묶음(겹침 주의, 요즘 뜨는 중, 아는 사람만 아는)을 GenRank.com의 AI 답변 언급 횟수로 계산하는 방법도 모두 공개해요.', url: `${origin}/how` };
  if (pathname === '/' || pathname === '/index.html') return { ...base, title: `${RING} | 상대 몰래 반지 호수 재기`, description: '몰래 반지를 사려는데 호수를 모를 때, 상대가 빼 둔 반지를 폰 화면에 올려 재세요. 까르띠에·부쉐론·티파니·불가리에서 몇으로 주문하는지는 공식 표로, AI가 많이 말한 반지는 GenRank.com 데이터로 알려 드려요.', image: `${origin}/og/ring.png`, url: `${origin}/` };
  return { ...base, title: `없는 페이지 | ${RING}`, status: 404 };
}
