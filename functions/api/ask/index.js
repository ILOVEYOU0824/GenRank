// POST /api/ask { token } → { id }  친구에게 보낼 부탁 링크 만들기
import { createAsk } from '../../../lib/ask.js';
import { roomDeps, readBody, roomRespond, roomOff, badBody } from '../../../lib/room-http.js';

export async function onRequestPost({ request, env }) {
  const deps = roomDeps(env, request);
  if (!deps) return roomOff();
  const body = await readBody(request);
  return body ? roomRespond(() => createAsk(deps, body)) : badBody();
}
