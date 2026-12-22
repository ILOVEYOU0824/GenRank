// GET /api/room/:id  (내 선택 표시용 토큰은 X-Room-Token 머리글로, 주소에는 넣지 않음)
import { getRoom } from '../../../lib/room.js';
import { roomDeps, roomRespond, roomOff } from '../../../lib/room-http.js';

export async function onRequestGet({ request, params, env }) {
  const deps = roomDeps(env, request);
  if (!deps) return roomOff();
  return roomRespond(() => getRoom(deps, String(params.id ?? ''), request.headers.get('X-Room-Token')));
}
