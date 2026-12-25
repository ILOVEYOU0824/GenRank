// POST /api/ask/:id/answer { token, mm }  친구가 잰 안지름 보내기
import { answerAsk } from '../../../../lib/ask.js';
import { roomDeps, readBody, roomRespond, roomOff, badBody } from '../../../../lib/room-http.js';

export async function onRequestPost({ request, params, env }) {
  const deps = roomDeps(env, request);
  if (!deps) return roomOff();
  const body = await readBody(request);
  return body ? roomRespond(() => answerAsk(deps, String(params.id ?? ''), body)) : badBody();
}
