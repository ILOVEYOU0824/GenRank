import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createRoom, getRoom, pickBrand, unpick, cleanText, newRoomId, ROOM_ID, ROOM_RULES, resetSchemaCache } from '../lib/room.js';
import { memoryKV } from '../lib/store.js';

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

test('방 이름·별명 다듬기, 방 주소 모양', () => {
  assert.equal(cleanText('  민지\n생일 <b>파티</b>  ', 20), '민지 생일 b파티/b');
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
