// POST /api/room { key, title? } → { id }  선물 방 만들기
import { createRoom } from '../../../lib/room.js';
import { roomDeps, readBody, roomRespond, roomOff, badBody } from '../../../lib/room-http.js';

export async function onRequestPost({ request, env }) {
  const deps = roomDeps(env, request);
  if (!deps) return roomOff();
  const body = await readBody(request);
  if (!body) return badBody();
  return roomRespond(() => createRoom(deps, body));
}
