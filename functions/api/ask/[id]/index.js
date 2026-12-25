// GET /api/ask/:id  (부탁한 사람인지는 X-Room-Token 머리글로 알아본다. 주소에는 넣지 않음)
import { getAsk } from '../../../../lib/ask.js';
import { roomDeps, roomRespond, roomOff } from '../../../../lib/room-http.js';

export async function onRequestGet({ request, params, env }) {
  const deps = roomDeps(env, request);
  return deps ? roomRespond(() => getAsk(deps, String(params.id ?? ''), request.headers.get('X-Room-Token'))) : roomOff();
}
