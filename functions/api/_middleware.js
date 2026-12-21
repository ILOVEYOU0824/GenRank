// /api/* 공통: GET·HEAD만 받고, 예상 못 한 오류도 키·내부 정보 없이 JSON으로 답한다.
import { json } from '../../lib/http.js';

export async function onRequest(context) {
  const { request } = context;
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return json({ error: '읽기만 할 수 있어요', code: 'METHOD_NOT_ALLOWED' }, 405, { Allow: 'GET, HEAD', 'Cache-Control': 'no-store' });
  }
  try {
    return await context.next();
  } catch (e) {
    console.log('api error', e?.code ?? e?.name ?? 'Error'); // 메시지·스택은 남기지 않음 (키가 섞일 일을 원천 차단)
    return json({ error: '잠시 문제가 생겼어요. 조금 뒤 다시 시도해 주세요', code: 'INTERNAL' }, 500, { 'Cache-Control': 'no-store' });
  }
}
