// 선물 방 API 공통: 쓰기는 같은 사이트에서 온 작은 JSON만 받는다
import { json } from './http.js';
import { kvStore } from './store.js';

const MAX_BODY = 2048;

export function roomDeps(env, request) {
  if (!env.ROOMS) return null;
  return {
    db: env.ROOMS,
    kv: kvStore(env.CACHE),
    now: Date.now(),
    ip: request.headers.get('CF-Connecting-IP') ?? '',
    salt: env.ROOM_SALT ?? '',
  };
}

export async function readBody(request) {
  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_BODY) return null; // 한글은 한 글자가 3바이트
  try { return JSON.parse(text); } catch { return null; }
}

export async function roomRespond(fn) {
  try {
    return json(await fn(), 200, { 'Cache-Control': 'no-store' });
  } catch (e) {
    if (e.status) return json({ error: e.message, code: e.code, ...(e.by ? { by: e.by } : {}) }, e.status, { 'Cache-Control': 'no-store' });
    throw e;
  }
}

export const roomOff = () => json({ error: '선물 방을 잠시 쓸 수 없어요', code: 'ROOM_OFF' }, 503, { 'Cache-Control': 'no-store' });
export const badBody = () => json({ error: '요청을 읽지 못했어요', code: 'BAD_REQUEST' }, 400, { 'Cache-Control': 'no-store' });
