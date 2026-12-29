// POST /api/ask/:id/delete { token }  부탁한 사람이 링크와 잰 값을 지우기
import { removeAsk } from '../../../../lib/ask.js';
import { roomDeps, readBody, roomRespond, roomOff, badBody } from '../../../../lib/room-http.js';

export async function onRequestPost({ request, params, env }) {
  const deps = roomDeps(env, request);
  if (!deps) return roomOff();
  const body = await readBody(request);
  return body ? roomRespond(() => removeAsk(deps, String(params.id ?? ''), body)) : badBody();
}
