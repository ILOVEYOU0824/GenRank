// 모든 HTML 응답에 주소별 제목·설명·미리보기 이미지를 넣는다 (/api는 건드리지 않음)
import { metaFor } from '../lib/meta.js';

const setAttr = (attr, value) => ({ element(el) { el.setAttribute(attr, value); } });

export async function onRequest(context) {
  const { request } = context;
  const url = new URL(request.url);
  const res = await context.next();
  if (url.pathname.startsWith('/api/') || !(res.headers.get('content-type') || '').includes('text/html')) return res;

  const m = metaFor(url.pathname, url.origin);
  const out = new HTMLRewriter()
    .on('title', { element(el) { el.setInnerContent(m.title); } })
    .on('meta[name="description"]', setAttr('content', m.description))
    .on('meta[property="og:title"]', setAttr('content', m.title))
    .on('meta[property="og:description"]', setAttr('content', m.description))
    .on('meta[property="og:image"]', setAttr('content', m.image))
    .on('meta[property="og:url"]', setAttr('content', m.url))
    .on('meta[name="twitter:title"]', setAttr('content', m.title))
    .on('meta[name="twitter:description"]', setAttr('content', m.description))
    .on('meta[name="twitter:image"]', setAttr('content', m.image))
    .on('head', { element(el) { el.append(`<link rel="canonical" href="${m.url.replace(/"/g, '')}">`, { html: true });
      // 결과 화면은 JS를 받는 동안 데이터도 함께 받아 둔다
      if (m.preload) el.append(`<link rel="preload" href="${m.preload}" as="fetch" crossorigin>`, { html: true }); } })
    .transform(res);
  if (m.status === res.status) return out;
  return new Response(out.body, { status: m.status, headers: out.headers });
}
