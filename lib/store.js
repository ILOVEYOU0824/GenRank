// Cloudflare KV를 JSON으로 읽고 쓰는 얇은 감싸개. 테스트에서는 memoryKV()를 쓴다.
export function kvStore(binding) {
  if (!binding) throw new Error('KV 바인딩(CACHE)이 없습니다');
  return {
    async getJSON(key) {
      return binding.get(key, { type: 'json' });
    },
    async putJSON(key, value, { ttl } = {}) {
      const opts = ttl ? { expirationTtl: Math.max(60, Math.round(ttl)) } : undefined; // KV 최소 TTL 60초
      await binding.put(key, JSON.stringify(value), opts);
    },
    async delete(key) {
      await binding.delete(key);
    },
  };
}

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
