// 함께 고르는 선물 방. 친구들이 각자 살 브랜드를 골라 두면, 이미 누가 고른 브랜드는 다른 사람이 고를 수 없다.
//
// 저장: Cloudflare D1 (KV는 하루 쓰기 한도가 작아 응답 캐시와 나눠 쓰면 캐시가 멈출 수 있어서 따로 둔다)
//   rooms(id, cat_key, title, created_at, ip_hash)
//   picks(room_id, brand_id, brand_name, nick, token_hash, created_at, ip_hash, cat_key)
//   rooms.cat_key는 방을 만들 때 보던 종류(처음 보여 줄 종류)일 뿐, 고르는 사람은 43개 종류 어디서든 고를 수 있다.
//   같은 종류의 같은 브랜드만 막는다 (예: 다이슨 드라이어와 다이슨 조명은 다른 선물)
// 방에는 방 이름·별명·고른 브랜드만 둔다. 30일 지난 방은 읽지 않고, 새 방을 만들 때 지운다.
// IP는 그날 날짜와 함께 해시로만 남겨(다음 날이면 이어지지 않음) 하루 만들기 횟수를 센다.
//
// 브랜드는 그 선물 종류의 이번 주 순위 목록(GenRank.com 응답을 저장해 둔 KV raw)에 있는 것만 고를 수 있다.
// GenRank.com을 새로 부르지 않는다.
import { catalogEntry, isCatalogKey } from './catalog.js';
import { NOT_A_GIFT } from './groups.js';
import { HIDDEN_BRANDS } from './hidden-brands.js';
import { ServiceError } from './service.js';
import { countTry, triesTable } from './tries.js';

import { ROOM_RULES } from './room-rules.js';
export { ROOM_RULES };

const DAY = 24 * 3600 * 1000;
const ID_CHARS = 'abcdefghijkmnpqrstuvwxyz23456789'; // 헷갈리는 l·o·0·1 뺌
export const ROOM_ID = /^[a-z2-9]{10}$/;
const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;

const kstDay = (now) => new Date(now + 9 * 3600 * 1000).toISOString().slice(0, 10);

export function newRoomId(rand = (n) => crypto.getRandomValues(new Uint8Array(n))) {
  return [...rand(10)].map((b) => ID_CHARS[b % ID_CHARS.length]).join('');
}

/** 화면에 보일 짧은 글: 제어 문자·꺾쇠·보이지 않는 글자(너비 없는 칸, 글 방향 바꾸기, 한글 채움)를 빼고, 공백을 하나로, 길이 자르기 */
export function cleanText(v, max) {
  if (typeof v !== 'string') return '';
  return [...v.replace(/\s+/g, ' ').replace(/[\u0000-\u001f\u007f-\u009f<>\u00ad\u115f\u1160\u200b-\u200f\u202a-\u202e\u2060-\u2069\u3164\ufeff\uffa0]/g, '').trim()].slice(0, max).join('').trim();
}

async function sha(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}
export const ipHash = (ip, now, salt = '') => sha(`${kstDay(now)}|${salt}|${ip || 'unknown'}`);
export const tokenHash = (token) => sha(`t|${token}`);

// 처음 만든 표에는 picks.cat_key가 없었다: 없으면 붙이고, 그 전에 고른 것은 방의 종류로 채운다
async function addKindColumn(db) {
  try {
    await db.prepare('ALTER TABLE picks ADD COLUMN cat_key TEXT').run();
  } catch (e) {
    if (!/duplicate column/i.test(String(e?.message))) throw e;
  }
  await db.batch([
    db.prepare('UPDATE picks SET cat_key = (SELECT cat_key FROM rooms WHERE rooms.id = picks.room_id) WHERE cat_key IS NULL'),
    db.prepare('DROP INDEX IF EXISTS picks_brand'),
    db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS picks_kind_brand ON picks (room_id, cat_key, brand_id)'),
  ]);
}

let ready = null;
async function ensureSchema(db) {
  ready ??= db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS rooms (id TEXT PRIMARY KEY, cat_key TEXT NOT NULL, title TEXT NOT NULL, created_at INTEGER NOT NULL, ip_hash TEXT NOT NULL)'),
    db.prepare('CREATE INDEX IF NOT EXISTS rooms_created ON rooms (created_at)'),
    db.prepare('CREATE INDEX IF NOT EXISTS rooms_ip ON rooms (ip_hash, created_at)'),
    db.prepare('CREATE TABLE IF NOT EXISTS picks (room_id TEXT NOT NULL, brand_id TEXT NOT NULL, brand_name TEXT NOT NULL, nick TEXT NOT NULL, token_hash TEXT NOT NULL, created_at INTEGER NOT NULL, ip_hash TEXT NOT NULL, PRIMARY KEY (room_id, token_hash))'),
    db.prepare('CREATE INDEX IF NOT EXISTS picks_ip ON picks (ip_hash, created_at)'),
    triesTable(db),
  ]).then(() => addKindColumn(db)).catch((e) => { ready = null; throw e; });
  return ready;
}
export const resetSchemaCache = () => { ready = null; }; // 테스트용

/** 이 선물 종류에서 고를 수 있는 브랜드: 저장해 둔 이번 주 순위 (기관 이름·화면에서 뺀 브랜드 제외) */
export async function brandsFor(kv, key) {
  // 화면이 보여 주는 목록(getPicks)과 같은 주를 본다. 다르면 보이는 브랜드가 거절된다
  const week = (await kv.getJSON('runs:state'))?.week_start;
  let raw = week ? await kv.getJSON(`raw:${key}:${week}`) : null;
  if (!raw) {
    const ptr = await kv.getJSON(`groups:${key}:latest`);
    raw = ptr ? await kv.getJSON(`raw:${key}:${ptr.week_start}`) : null;
  }
  const hide = HIDDEN_BRANDS[key] ?? new Set();
  return (raw?.rankings?.rankings ?? [])
    .filter((r) => !NOT_A_GIFT.has(r.name) && !hide.has(r.id))
    .map((r) => ({ id: r.id, name: r.name }));
}

const gone = () => new ServiceError('ROOM_GONE', 404, '없거나 30일이 지나 닫힌 방이에요');

async function liveRoom(db, id, now) {
  if (!ROOM_ID.test(id)) throw gone();
  const room = await db.prepare('SELECT id, cat_key, title, created_at FROM rooms WHERE id = ?').bind(id).first();
  if (!room || room.created_at < now - ROOM_RULES.ttlDays * DAY) throw gone();
  return room;
}

/** 방 만들기 */
export async function createRoom({ db, now, ip, salt }, body) {
  await ensureSchema(db);
  const key = body?.key;
  if (!isCatalogKey(key)) throw new ServiceError('UNKNOWN_CATEGORY', 400, '없는 선물 종류예요');
  const title = cleanText(body?.title, ROOM_RULES.titleMax);
  const ih = await ipHash(ip, now, salt);
  const dayStart = now - DAY;
  const [mine, all] = await db.batch([
    db.prepare('SELECT COUNT(*) AS n FROM rooms WHERE ip_hash = ? AND created_at > ?').bind(ih, dayStart),
    db.prepare('SELECT COUNT(*) AS n FROM rooms WHERE created_at > ?').bind(dayStart),
  ]);
  if ((mine.results[0]?.n ?? 0) >= ROOM_RULES.roomsPerIpDay) throw new ServiceError('ROOM_LIMIT', 429, '오늘은 방을 더 만들 수 없어요. 내일 다시 만들어 주세요');
  if ((all.results[0]?.n ?? 0) >= ROOM_RULES.roomsPerDay) throw new ServiceError('ROOM_BUSY', 503, '오늘 만든 방이 너무 많아요. 내일 다시 시도해 주세요');
  // 한꺼번에 여러 번 눌러도 한도를 넘지 않게, 만든 횟수를 한 문장으로 센다
  const today = Math.floor(now / DAY) * DAY;
  if (!(await countTry(db, `roommake|${ih}`, today, ROOM_RULES.roomsPerIpDay))) throw new ServiceError('ROOM_LIMIT', 429, '오늘은 방을 더 만들 수 없어요. 내일 다시 만들어 주세요');
  // 30일 지난 방 정리 (새 방을 만들 때만, 몇 줄 안 됨)
  const cutoff = now - ROOM_RULES.ttlDays * DAY;
  const id = newRoomId();
  await db.batch([
    db.prepare('DELETE FROM picks WHERE room_id IN (SELECT id FROM rooms WHERE created_at < ?)').bind(cutoff),
    db.prepare('DELETE FROM rooms WHERE created_at < ?').bind(cutoff),
    db.prepare('INSERT INTO rooms (id, cat_key, title, created_at, ip_hash) VALUES (?, ?, ?, ?, ?)').bind(id, key, title, now, ih),
  ]);
  return { id };
}

/** 방 보기. token을 주면 내가 고른 것에 mine 표시 (다른 사람 토큰은 돌려주지 않음) */
export async function getRoom({ db, now }, id, token) {
  await ensureSchema(db);
  const room = await liveRoom(db, id, now);
  const th = TOKEN.test(token ?? '') ? await tokenHash(token) : null;
  const { results } = await db.prepare('SELECT brand_id, brand_name, nick, token_hash, created_at, cat_key FROM picks WHERE room_id = ? ORDER BY created_at').bind(id).all();
  const kind = (key) => { const c = catalogEntry(key) ?? catalogEntry(room.cat_key); return { key: c.key, slug: c.slug, label: c.label }; };
  return {
    id: room.id,
    title: room.title,
    category: kind(room.cat_key),
    created_at: new Date(room.created_at).toISOString(),
    expires_at: new Date(room.created_at + ROOM_RULES.ttlDays * DAY).toISOString(),
    picks: results.map((p) => ({ category: kind(p.cat_key), brand_id: p.brand_id, name: p.brand_name, nick: p.nick, at: new Date(p.created_at).toISOString(), mine: th !== null && p.token_hash === th })),
    rules: { max_picks: ROOM_RULES.maxPicks, nick_max: ROOM_RULES.nickMax },
  };
}

const full = () => new ServiceError('ROOM_FULL', 409, `이 방은 ${ROOM_RULES.maxPicks}명이 다 골랐어요`);
/** 브랜드 고르기 (한 사람 한 개, 다시 고르면 바뀜). 같은 종류에서 이미 다른 사람이 고른 브랜드는 안 됨. body.key가 없으면 방의 처음 종류 */
export async function pickBrand({ db, kv, now, ip, salt }, id, body) {
  await ensureSchema(db);
  const room = await liveRoom(db, id, now);
  const token = body?.token;
  if (!TOKEN.test(token ?? '')) throw new ServiceError('BAD_TOKEN', 400, '다시 시도해 주세요');
  const nick = cleanText(body?.nick, ROOM_RULES.nickMax);
  if (!nick) throw new ServiceError('NO_NICK', 400, '별명을 적어 주세요');
  const key = body?.key ?? room.cat_key;
  if (!isCatalogKey(key)) throw new ServiceError('UNKNOWN_CATEGORY', 400, '없는 선물 종류예요');
  const brand = (await brandsFor(kv, key)).find((b) => b.id === body?.brand_id);
  if (!brand) throw new ServiceError('UNKNOWN_BRAND', 400, '이 선물 종류 목록에 없는 브랜드예요');
  const ih = await ipHash(ip, now, salt);
  const th = await tokenHash(token);
  const [taken, count] = await db.batch([
    db.prepare('SELECT nick, token_hash FROM picks WHERE room_id = ? AND cat_key = ? AND brand_id = ?').bind(id, key, brand.id),
    db.prepare('SELECT COUNT(*) AS n, SUM(token_hash = ?) AS me FROM picks WHERE room_id = ?').bind(th, id),
  ]);
  const other = taken.results[0];
  if (other && other.token_hash !== th) {
    throw new ServiceError('TAKEN', 409, `${other.nick}님이 이미 고른 브랜드예요`, { by: other.nick });
  }
  const c = count.results[0] ?? {};
  if (!c.me && (c.n ?? 0) >= ROOM_RULES.maxPicks) throw full();
  if (!(await countTry(db, `pick|${ih}`, now, ROOM_RULES.picksPerIpHour))) throw new ServiceError('PICK_LIMIT', 429, '잠시 뒤 다시 골라 주세요');
  try {
    // 인원은 쓰는 순간에 다시 센다. 같은 순간에 여럿이 골라도 정원을 넘지 않게
    const row = await db.prepare(`INSERT INTO picks (room_id, cat_key, brand_id, brand_name, nick, token_hash, created_at, ip_hash) SELECT ?, ?, ?, ?, ?, ?, ?, ?
      WHERE (SELECT COUNT(*) FROM picks WHERE room_id = ? AND token_hash <> ?) < ?
      ON CONFLICT (room_id, token_hash) DO UPDATE SET cat_key = excluded.cat_key, brand_id = excluded.brand_id, brand_name = excluded.brand_name, nick = excluded.nick, created_at = excluded.created_at, ip_hash = excluded.ip_hash RETURNING room_id`)
      .bind(id, key, brand.id, brand.name, nick, th, now, ih, id, th, ROOM_RULES.maxPicks).first();
    if (!row) throw full();
  } catch (e) {
    // 같은 순간 두 사람이 같은 브랜드를 누른 경우 (picks_kind_brand 고유 색인)
    if (/UNIQUE/i.test(String(e?.message))) throw new ServiceError('TAKEN', 409, '방금 다른 사람이 고른 브랜드예요');
    throw e;
  }
  return getRoom({ db, now }, id, token);
}

/** 내 선택 지우기 */
export async function unpick({ db, now }, id, body) {
  await ensureSchema(db);
  await liveRoom(db, id, now);
  const token = body?.token;
  if (!TOKEN.test(token ?? '')) throw new ServiceError('BAD_TOKEN', 400, '다시 시도해 주세요');
  await db.prepare('DELETE FROM picks WHERE room_id = ? AND token_hash = ?').bind(id, await tokenHash(token)).run();
  return getRoom({ db, now }, id, token);
}
