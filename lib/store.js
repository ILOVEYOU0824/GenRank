// Cloudflare KV를 JSON으로 읽고 쓰는 얇은 감싸개. 테스트에서는 memoryKV()를 쓴다.
// 저장이 거부되면(하루 쓰기 한도 등) 오류 대신 false를 돌려준다. 이미 만든 결과는 그대로 보여 줄 수 있어야 한다
export function kvStore(binding) {
  if (!binding) throw new Error('KV 바인딩(CACHE)이 없습니다');
  return {
    async getJSON(key) {
      return binding.get(key, { type: 'json' });
    },
    async putJSON(key, value, { ttl } = {}) {
      const opts = ttl ? { expirationTtl: Math.max(60, Math.round(ttl)) } : undefined; // KV 최소 TTL 60초
      try { await binding.put(key, JSON.stringify(value), opts); return true; } catch (e) { console.error('kv put', key.split(':')[0], e?.message); return false; }
    },
    async delete(key) {
      await binding.delete(key).catch(() => {}); // 잠금은 못 지워도 곧 스스로 사라진다
    },
  };
}

/** 잠금·하루 상한을 정말 저장했는지. 저장하지 못했으면 부르는 쪽에서 GenRank.com을 부르지 않는다 (요청마다 부르게 된다) */
export const stored = (put) => put.then((ok) => ok !== false, () => false);

// 테스트용 메모리 KV (만료 시간도 흉내 냄)
export function memoryKV(clock = () => Date.now()) {
  const m = new Map();
  return {
    raw: m,
    async getJSON(key) {
      const v = m.get(key);
      if (!v) return null;
      if (v.exp && v.exp <= clock()) { m.delete(key); return null; }
      return JSON.parse(v.json);
    },
    async putJSON(key, value, { ttl } = {}) {
      m.set(key, { json: JSON.stringify(value), exp: ttl ? clock() + Math.max(60, ttl) * 1000 : null });
    },
    async delete(key) { m.delete(key); },
  };
}
