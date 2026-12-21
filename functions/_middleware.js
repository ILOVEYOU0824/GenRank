// 모든 HTML 응답에 주소별 제목·설명·미리보기 이미지를 넣는다 (/api는 건드리지 않음)
import { metaFor } from '../lib/meta.js';
import { isKeyFormat, catalogBySlug } from '../lib/catalog.js';

// 직접 검색한 선물 종류 주소면 저장해 둔 카테고리 목록에서 이름을 찾는다 (API 호출 없음)
async function searchedName(env, pathname) {
  const m = pathname.match(/^\/c\/([a-z0-9-]+)\/?$/);
  if (!m || catalogBySlug(m[1]) || !isKeyFormat(m[1]) || !env.CACHE) return null;
  try {
    const list = await env.CACHE.get('cats:list', 'json');
    return list?.items?.find((c) => c.key === m[1])?.name_ko ?? null;
  } catch { return null; }
}

const setAttr = (attr, value) => ({ element(el) { el.setAttribute(attr, value); } });

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const res = await context.next();
  if (url.pathname.startsWith('/api/') || !(res.headers.get('content-type') || '').includes('text/html')) return res;

  const m = metaFor(url.pathname, url.origin, await searchedName(env, url.pathname));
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
