import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createRoom, getRoom, pickBrand, unpick, cleanText, newRoomId, ROOM_ID, ROOM_RULES, resetSchemaCache } from '../lib/room.js';
import { memoryKV } from '../lib/store.js';
import { readBody } from '../lib/room-http.js';

// D1과 같은 모양의 얇은 감싸개 (prepare → bind → first/all/run, batch)
function fakeD1() {
  const s = new DatabaseSync(':memory:');
  const stmt = (sql, args = []) => ({
    sql, args,
    bind: (...a) => stmt(sql, a),
    first: async () => s.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: s.prepare(sql).all(...args) }),
    run: async () => { s.prepare(sql).run(...args); return { success: true }; },
    exec: () => (/^\s*(SELECT|WITH)/i.test(sql) ? { results: s.prepare(sql).all(...args) } : (s.prepare(sql).run(...args), { results: [] })),
  });
  return { prepare: (sql) => stmt(sql), batch: async (list) => list.map((x) => x.exec()) };
}

const KEY = 'products-food-chocolate';
const T0 = Date.UTC(2026, 11, 22, 3);
const tok = (c) => c.repeat(20);

async function setup() {
  resetSchemaCache();
  const db = fakeD1();
  const kv = memoryKV(() => T0);
  await kv.putJSON(`groups:${KEY}:latest`, { week_start: '2026-12-20' });
  await kv.putJSON(`raw:${KEY}:2026-12-20`, { rankings: { rankings: [
    { id: 'a', name: '페레로 로쉐', rank: 1 }, { id: 'b', name: 'Godiva', rank: 2 }, { id: 'g', name: '식품안전나라', rank: 3 },
  ] } });
  const deps = (over = {}) => ({ db, kv, now: T0, ip: '1.2.3.4', salt: 's', ...over });
  return { db, kv, deps };
}

test('같은 사람이 계속 바꿔도 한 시간 횟수에 걸리고, 한 시간 뒤에는 다시 된다', async () => {
  const { db, deps } = await setup();
  const { id } = await createRoom(deps(), { key: KEY, title: '' });
  const pick = (i, now = T0) => pickBrand(deps({ now }), id, { brand_id: i % 2 ? 'a' : 'b', nick: '지수', token: tok('x') });
  for (let i = 0; i < ROOM_RULES.picksPerIpHour; i++) await pick(i);
  await assert.rejects(pick(1), { code: 'PICK_LIMIT', status: 429 });
  assert.equal((await db.prepare("SELECT n FROM tries WHERE who LIKE 'pick|%'").first()).n, ROOM_RULES.picksPerIpHour);
  assert.equal((await pick(1, T0 + 3600_000)).picks.length, 1);
  await pick(0, T0 + 26 * 3600_000);
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM tries WHERE who LIKE 'pick|%'").first()).n, 1); // 지난 날의 줄은 지운다
});

test('본문 상한은 글자 수가 아니라 바이트로 센다', async () => {
  const req = (title) => new Request('https://x.test/', { method: 'POST', body: JSON.stringify({ title }) });
  assert.equal((await readBody(req('가'.repeat(600)))).title.length, 600);
  assert.equal(await readBody(req('가'.repeat(1500))), null);
});

test('방 이름·별명 다듬기, 방 주소 모양', () => {
  assert.equal(cleanText('  민지\n생일 <b>파티</b>  ', 20), '민지 생일 b파티/b');
  assert.equal(cleanText('\u200b\u3164\u202e', 10), ''); // 보이지 않는 글자만 적은 별명
  assert.equal(cleanText('가나다라마바사아자차카', 10), '가나다라마바사아자차');
  assert.equal(cleanText(42, 10), '');
  assert.match(newRoomId(), ROOM_ID);
});

test('방 만들기 → 고르기 → 같은 브랜드는 다른 사람이 못 고름 → 내 선택 바꾸기·지우기', async () => {
  const { deps } = await setup();
  await assert.rejects(createRoom(deps(), { key: 'nope' }), { code: 'UNKNOWN_CATEGORY' });
  const { id } = await createRoom(deps(), { key: KEY, title: '민지 생일' });
  assert.match(id, ROOM_ID);

  let r = await pickBrand(deps(), id, { brand_id: 'a', nick: '지수', token: tok('x') });
  assert.deepEqual(r.picks.map((p) => [p.name, p.nick, p.mine]), [['페레로 로쉐', '지수', true]]);
  assert.equal(r.title, '민지 생일');
  assert.equal(r.category.label, '초콜릿');

  await assert.rejects(pickBrand(deps(), id, { brand_id: 'a', nick: '하늘', token: tok('y') }), { code: 'TAKEN', by: '지수' });
  await assert.rejects(pickBrand(deps(), id, { brand_id: 'zzz', nick: '하늘', token: tok('y') }), { code: 'UNKNOWN_BRAND' });
  await assert.rejects(pickBrand(deps(), id, { brand_id: 'g', nick: '하늘', token: tok('y') }), { code: 'UNKNOWN_BRAND' }); // 기관 이름
  await assert.rejects(pickBrand(deps(), id, { brand_id: 'b', nick: '  ', token: tok('y') }), { code: 'NO_NICK' });

  r = await pickBrand(deps(), id, { brand_id: 'b', nick: '하늘', token: tok('y') });
  assert.equal(r.picks.length, 2);
  assert.deepEqual(r.picks.map((p) => p.mine), [false, true]); // 다른 사람 것은 mine 아님, 토큰은 돌려주지 않음
  assert.ok(!JSON.stringify(r).includes(tok('x')));

  // 지수가 다시 고르면 바뀜 (한 사람 한 개). 하늘이 고른 Godiva는 못 고름
  await assert.rejects(pickBrand(deps(), id, { brand_id: 'b', nick: '지수', token: tok('x') }), { code: 'TAKEN' });
  r = await unpick(deps(), id, { token: tok('x') });
  assert.deepEqual(r.picks.map((p) => p.nick), ['하늘']);
  r = await pickBrand(deps(), id, { brand_id: 'a', nick: '지수2', token: tok('x') });
  assert.deepEqual(r.picks.map((p) => p.nick).sort(), ['지수2', '하늘']);
});

test('한 방에서 다른 종류도 고를 수 있고, 같은 종류의 같은 브랜드만 막음', async () => {
  const { deps, kv } = await setup();
  const LIGHT = 'products-home-lighting';
  await kv.putJSON(`groups:${LIGHT}:latest`, { week_start: '2026-12-20' });
  await kv.putJSON(`raw:${LIGHT}:2026-12-20`, { rankings: { rankings: [{ id: 'a', name: '다이슨', rank: 1 }, { id: 'l', name: '루이스폴센', rank: 2 }] } });
  const { id } = await createRoom(deps(), { key: KEY, title: '집들이' });
  await pickBrand(deps(), id, { brand_id: 'a', nick: '지수', token: tok('x') }); // key 없으면 방의 처음 종류
  let r = await pickBrand(deps(), id, { key: LIGHT, brand_id: 'a', nick: '하늘', token: tok('y') }); // 같은 회사라도 다른 종류면 다른 선물
  assert.deepEqual(r.picks.map((p) => [p.category.label, p.name]), [['초콜릿', '페레로 로쉐'], ['조명', '다이슨']]);
  await assert.rejects(pickBrand(deps(), id, { key: LIGHT, brand_id: 'a', nick: '민', token: tok('z') }), { code: 'TAKEN', by: '하늘' });
  await assert.rejects(pickBrand(deps(), id, { key: LIGHT, brand_id: 'b', nick: '민', token: tok('z') }), { code: 'UNKNOWN_BRAND' }); // 초콜릿 목록에만 있음
  await assert.rejects(pickBrand(deps(), id, { key: 'nope', brand_id: 'a', nick: '민', token: tok('z') }), { code: 'UNKNOWN_CATEGORY' });
  // 종류를 바꿔 다시 골라도 한 사람 한 개
  r = await pickBrand(deps(), id, { key: LIGHT, brand_id: 'l', nick: '지수', token: tok('x') });
  assert.equal(r.picks.length, 2);
  assert.deepEqual(r.picks.filter((p) => p.mine).map((p) => [p.category.slug, p.name]), [['lighting', '루이스폴센']]);
});

test('종류 칸이 없던 예전 표도 그대로 이어 씀', async () => {
  const { deps, db } = await setup();
  await db.batch([
    db.prepare('CREATE TABLE rooms (id TEXT PRIMARY KEY, cat_key TEXT NOT NULL, title TEXT NOT NULL, created_at INTEGER NOT NULL, ip_hash TEXT NOT NULL)'),
    db.prepare('CREATE TABLE picks (room_id TEXT NOT NULL, brand_id TEXT NOT NULL, brand_name TEXT NOT NULL, nick TEXT NOT NULL, token_hash TEXT NOT NULL, created_at INTEGER NOT NULL, ip_hash TEXT NOT NULL, PRIMARY KEY (room_id, token_hash))'),
    db.prepare('CREATE UNIQUE INDEX picks_brand ON picks (room_id, brand_id)'),
    db.prepare('INSERT INTO rooms VALUES (?, ?, ?, ?, ?)').bind('abcdefghjk', KEY, '예전 방', T0, 'h'),
    db.prepare('INSERT INTO picks VALUES (?, ?, ?, ?, ?, ?, ?)').bind('abcdefghjk', 'a', '페레로 로쉐', '지수', 'th', T0, 'h'),
  ]);
  const r = await getRoom(deps(), 'abcdefghjk');
  assert.deepEqual(r.picks.map((p) => [p.name, p.category.label]), [['페레로 로쉐', '초콜릿']]);
  await assert.rejects(pickBrand(deps(), 'abcdefghjk', { brand_id: 'a', nick: '하늘', token: tok('y') }), { code: 'TAKEN' });
  resetSchemaCache();
  assert.equal((await getRoom(deps(), 'abcdefghjk')).picks.length, 1); // 두 번째 시작에서도 문제없음
});

test('방은 30일 뒤 닫히고, 없는 주소·하루 만들기 상한', async () => {
  const { deps } = await setup();
  const { id } = await createRoom(deps(), { key: KEY });
  await assert.rejects(getRoom(deps(), 'BAD'), { code: 'ROOM_GONE' });
  await assert.rejects(getRoom(deps({ now: T0 + (ROOM_RULES.ttlDays + 1) * 86400000 }), id), { code: 'ROOM_GONE' });
  for (let i = 1; i < ROOM_RULES.roomsPerIpDay; i++) await createRoom(deps(), { key: KEY });
  await assert.rejects(createRoom(deps(), { key: KEY }), { code: 'ROOM_LIMIT' });
  await createRoom(deps({ ip: '5.6.7.8' }), { key: KEY }); // 다른 사람은 됨
});

test('방이 꽉 차면 새 사람은 못 고름', async () => {
  const { deps, kv } = await setup();
  const many = Array.from({ length: ROOM_RULES.maxPicks + 1 }, (_, i) => ({ id: `b${i}`, name: `브랜드${i}`, rank: i + 1 }));
  await kv.putJSON(`raw:${KEY}:2026-12-20`, { rankings: { rankings: many } });
  const { id } = await createRoom(deps(), { key: KEY });
  for (let i = 0; i < ROOM_RULES.maxPicks; i++) await pickBrand(deps({ ip: `10.0.0.${i}` }), id, { brand_id: `b${i}`, nick: `n${i}`, token: `tok${String(i).padStart(14, '0')}` });
  await assert.rejects(pickBrand(deps({ ip: '10.9.9.9' }), id, { brand_id: `b${ROOM_RULES.maxPicks}`, nick: 'late', token: tok('z') }), { code: 'ROOM_FULL' });
});

test('한꺼번에 여러 번 눌러도 방 만들기 한도와 정원을 넘지 않는다', async () => {
  const { db, deps } = await setup();
  const slow = { prepare: (q) => db.prepare(q), batch: async (l) => { const r = await db.batch(l); await new Promise((ok) => setTimeout(ok, 5)); return r; } };
  const made = await Promise.allSettled(Array.from({ length: 20 }, () => createRoom({ ...deps(), db: slow }, { key: KEY })));
  assert.equal(made.filter((r) => r.status === 'fulfilled').length, ROOM_RULES.roomsPerIpDay);
  const { id } = made.find((r) => r.status === 'fulfilled').value;
  await db.batch(Array.from({ length: ROOM_RULES.maxPicks - 1 }, (_, i) => db.prepare("INSERT INTO picks (room_id, cat_key, brand_id, brand_name, nick, token_hash, created_at, ip_hash) VALUES (?, ?, ?, 'x', 'n', ?, ?, 'h')").bind(id, KEY, `seed${i}`, `t${i}`, T0)));
  const picked = await Promise.allSettled(['a', 'b'].map((b, i) => pickBrand({ ...deps({ ip: `10.1.1.${i}` }), db: slow }, id, { brand_id: b, nick: 'n', token: tok(b) })));
  assert.deepEqual(picked.map((r) => r.reason?.code ?? 'ok').sort(), ['ROOM_FULL', 'ok']);
});
