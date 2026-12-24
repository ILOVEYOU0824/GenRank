// 모든 HTML 응답에 주소별 제목·설명·미리보기 이미지를 넣는다 (/api는 건드리지 않음)
import { metaFor } from '../lib/meta.js';
import { heroPhoto } from '../lib/images.js';
import { kvStore } from '../lib/store.js';

// 사진 주소를 찾느라 화면이 늦어지면 안 되므로 잠깐만 기다린다
const HERO_WAIT = 150;
const soon = (p) => Promise.race([p, new Promise((r) => setTimeout(() => r(null), HERO_WAIT))]);
const attr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

const setAttr = (attr, value) => ({ element(el) { el.setAttribute(attr, value); } });

export async function onRequest(context) {
  const { request } = context;
  const url = new URL(request.url);
  const m = metaFor(url.pathname, url.origin);
  const [res, hero] = await Promise.all([
    context.next(),
    m.hero && context.env.CACHE ? soon(heroPhoto(kvStore(context.env.CACHE), m.hero)) : null,
  ]);
  if (url.pathname.startsWith('/api/') || !(res.headers.get('content-type') || '').includes('text/html')) return res;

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
      for (const p of [m.preload ?? []].flat()) el.append(`<link rel="preload" href="${p}" as="fetch" crossorigin>`, { html: true });
      if (hero) el.append(`<link rel="preload" href="${attr(hero)}" as="image" fetchpriority="high" referrerpolicy="no-referrer">`, { html: true }); } })
    .transform(res);
  if (m.status === res.status) return out;
  return new Response(out.body, { status: m.status, headers: out.headers });
}
