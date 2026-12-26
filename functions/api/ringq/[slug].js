// GET /api/ringq/{질문} → 센 AI 답을 하나씩 (주, AI, 판정, 답 속 문장). KV만 읽고 GenRank.com은 부르지 않는다
import { getQuestion } from '../../../lib/ring-data.js';
import { kvStore } from '../../../lib/store.js';
import { json } from '../../../lib/http.js';

export async function onRequestGet({ env, params }) {
  const data = await getQuestion(kvStore(env.CACHE), String(params.slug));
  if (!data) return json({ error: '없는 질문이에요', code: 'NOT_FOUND' }, 404);
  return json(data, 200, { 'Cache-Control': 'public, max-age=1800' });
}
