// /api/* 공통: GET·HEAD만 받고(선물 방·친구 부탁 쓰기만 POST), 예상 못 한 오류도 키·내부 정보 없이 JSON으로 답한다.
import { json } from '../../lib/http.js';

const WRITES = /^\/api\/(room(\/[a-z2-9]{10}\/(pick|unpick))?|ask(\/[a-z2-9]{10}\/(answer|delete))?)\/?$/;

export async function onRequest(context) {
  const { request } = context;
  const url = new URL(request.url);
  if (request.method === 'POST' && WRITES.test(url.pathname)) {
    // 다른 사이트에서 보낸 쓰기는 받지 않음
    const origin = request.headers.get('Origin');
    const site = request.headers.get('Sec-Fetch-Site');
    if ((origin && origin !== url.origin) || (site && site !== 'same-origin')) {
      return json({ error: '이 사이트에서만 쓸 수 있어요', code: 'FORBIDDEN' }, 403, { 'Cache-Control': 'no-store' });
    }
    if (!(request.headers.get('Content-Type') ?? '').startsWith('application/json')) {
      return json({ error: '요청을 읽지 못했어요', code: 'BAD_REQUEST' }, 415, { 'Cache-Control': 'no-store' });
    }
  } else if (request.method !== 'GET' && request.method !== 'HEAD') {
    return json({ error: '읽기만 할 수 있어요', code: 'METHOD_NOT_ALLOWED' }, 405, { Allow: 'GET, HEAD', 'Cache-Control': 'no-store' });
  }
  try {
    return await context.next();
  } catch (e) {
    console.log('api error', e?.code ?? e?.name ?? 'Error'); // 메시지·스택은 남기지 않음 (키가 섞일 일을 원천 차단)
    return json({ error: '잠시 문제가 생겼어요. 조금 뒤 다시 시도해 주세요', code: 'INTERNAL' }, 500, { 'Cache-Control': 'no-store' });
  }
}
