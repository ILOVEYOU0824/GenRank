// 모든 HTML 응답에 주소별 제목·설명·미리보기 이미지를 넣는다 (/api는 건드리지 않음)
import { metaFor } from '../lib/meta.js';
import { bootJSON, firstPage, plainPage } from '../lib/first-html.js';
import { heroPhoto } from '../lib/images.js';
import { kvStore } from '../lib/store.js';

const FIRST_WAIT = 700; // 저장된 결과(KV)를 첫 HTML에 넣느라 기다리는 최대 시간. 넘으면 화면이 직접 받는다
// 사진 주소를 찾느라 화면이 늦어지면 안 되므로 잠깐만 기다린다
const HERO_WAIT = 150;
const soon = (p, ms = HERO_WAIT) => Promise.race([p.catch(() => null), new Promise((r) => setTimeout(() => r(null), ms))]);
const attr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

const NOT_FOUND = '<section class="oops page-oops"><h1>찾는 페이지가 없어요.</h1><p>주소가 바뀌었거나 잘못 입력됐을 수 있어요.</p><div class="btns"><a class="btn" href="/">첫 화면으로</a></div></section>';
const setAttr = (attr, value) => ({ element(el) { el.setAttribute(attr, value); } });

export async function onRequest(context) {
  const { request } = context;
  const url = new URL(request.url);
  // 데이터·글꼴·그림 같은 파일은 그대로
  if (url.pathname.startsWith('/api/')) return context.next();
  let shell = null;
  if (/\.[a-z0-9]+$/i.test(url.pathname) && url.pathname !== '/index.html') {
    const file = await context.next();
    // 없는 파일이면 Pages가 첫 화면을 200으로 준다. 없는 페이지로 바꿔 보낸다
    if (file.status !== 200 || !(file.headers.get('content-type') || '').includes('text/html')) return file;
    shell = file;
  }
  const own = /^\/(index\.html|how\/?|gifts\/?)?$/.test(url.pathname); // 빌드 때 그려 둔 화면
  const ringPath = /^\/(ring|ask|q)\//.test(url.pathname);
  const m = metaFor(url.pathname, url.origin);
  if (shell) m.status = 404;
  const kv = context.env.CACHE ? kvStore(context.env.CACHE) : null;
  const photo = m.hero && kv ? soon(heroPhoto(kv, m.hero)) : null;
  const [res, hero, saved] = await Promise.all([
    // 다른 선물 쪽 화면은 그쪽 머리말이 든 틀을 쓴다(없는 주소는 첫 화면 틀)
    shell ? shell : own || ringPath || m.status === 404 || !context.env.ASSETS ? context.next() : context.env.ASSETS.fetch(new URL('/gifts', url)),
    photo,
    m.status === 200 && kv ? soon(firstPage(kv, url, Date.now(), photo), FIRST_WAIT) : null,
  ]);
  if (!(res.headers.get('content-type') || '').includes('text/html')) return res;
  // 저장된 결과를 제때 못 읽으면 빈 화면 대신 호수표처럼 늘 있는 본문을 넣는다
  const first = saved ?? (m.status === 200 && !own ? await plainPage(url, Date.now()).catch(() => null) : null);

  if (first?.title) Object.assign(m, { title: first.title, description: first.description, url: m.url + (first.query ?? '') });

  if (first?.missing) Object.assign(m, { status: 404, title: '없는 페이지 | 빼 둔 반지' });

  const rw = new HTMLRewriter();
  if (!own) {
    // 틀(머리·꼬리)은 첫 화면 것을 쓰고 본문만 바꾼다
    // React가 틀에 넣어 둔 첫 화면 그림 미리 받기는 다른 화면에서 쓰지 않는다
    rw.on('#root > link[rel="preload"]', { element(el) { el.remove(); } })
      .on('#root > .app', setAttr('class', `app is-${first?.kind ?? 'other'}`))
      .on('main#main', { element(el) { el.setInnerContent(first?.html ?? (m.status === 404 ? NOT_FOUND : ''), { html: true }); } });
  }
  for (const [name, html] of Object.entries(first?.slots ?? {})) rw.on(`[data-slot="${name}"]`, { element(el) { el.setInnerContent(html, { html: true }); } });
  if (first && Object.keys(first.boot).length) {
    rw.on('body', { element(el) { el.append(`<script type="application/json" id="boot">${bootJSON(first.boot)}</script>`, { html: true }); } });
  }
  const out = rw
    .on('title', { element(el) { el.setInnerContent(m.title); } })
    .on('meta[name="description"]', setAttr('content', m.description))
    .on('meta[property="og:title"]', setAttr('content', m.title))
    .on('meta[property="og:description"]', setAttr('content', m.description))
    .on('meta[property="og:image"]', setAttr('content', m.image))
    .on('meta[property="og:site_name"]', setAttr('content', m.site))
    .on('meta[property="og:url"]', setAttr('content', m.url))
    .on('meta[name="twitter:title"]', setAttr('content', m.title))
    .on('meta[name="twitter:description"]', setAttr('content', m.description))
    .on('meta[name="twitter:image"]', setAttr('content', m.image))
    .on('head', { element(el) { el.append(`<link rel="canonical" href="${m.url.replace(/"/g, '')}">`, { html: true });
      if (m.noindex || m.status === 404) el.append('<meta name="robots" content="noindex">', { html: true });
      // 결과 화면은 JS를 받는 동안 데이터도 함께 받아 둔다
      for (const p of [m.preload ?? []].flat()) el.append(`<link rel="preload" href="${p}" as="fetch" crossorigin>`, { html: true });
      if (hero) el.append(`<link rel="preload" href="${attr(hero)}" as="image" fetchpriority="high" referrerpolicy="no-referrer">`, { html: true }); } })
    .transform(res);
  // 본문이 매주 바뀌므로 파일의 ETag를 그대로 두면 옛 화면이 남는다
  const headers = new Headers(out.headers);
  headers.delete('ETag');
  return new Response(out.body, { status: m.status, headers });
}
