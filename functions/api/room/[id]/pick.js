// POST /api/room/:id/pick { key, brand_id, nick, token }
import { pickBrand } from '../../../../lib/room.js';
import { roomDeps, readBody, roomRespond, roomOff, badBody } from '../../../../lib/room-http.js';

export async function onRequestPost({ request, params, env }) {
  const deps = roomDeps(env, request);
  if (!deps) return roomOff();
  const body = await readBody(request);
  if (!body) return badBody();
  return roomRespond(() => pickBrand(deps, String(params.id ?? ''), body));
}
