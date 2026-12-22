// POST /api/room/:id/unpick { token }  내 선택 지우기
import { unpick } from '../../../../lib/room.js';
import { roomDeps, readBody, roomRespond, roomOff, badBody } from '../../../../lib/room-http.js';

export async function onRequestPost({ request, params, env }) {
  const deps = roomDeps(env, request);
  if (!deps) return roomOff();
  const body = await readBody(request);
  if (!body) return badBody();
  return roomRespond(() => unpick(deps, String(params.id ?? ''), body));
}
