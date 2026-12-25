// GET /sitemap.xml → 검색엔진에 알려 줄 주소 목록 (KV만 읽음)
import { sitemap } from '../lib/first-html.js';
import { kvStore } from '../lib/store.js';

export async function onRequestGet({ env, request }) {
  return new Response(await sitemap(kvStore(env.CACHE), new URL(request.url).origin), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=21600' },
  });
}
