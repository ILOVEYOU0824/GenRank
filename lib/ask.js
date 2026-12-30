// 친구에게 반지 재기를 부탁하는 링크. 부탁한 사람만 결과를 본다.
//   ring_asks(id, owner_hash, helper_hash, mm, created_at, answered_at, ip_hash)
// 이름·연락처·메모는 받지 않는다. 숫자(안지름 mm) 하나만 30일 동안 보여 주고, 그 뒤 새 링크가 만들어질 때 지운다.
import { ServiceError } from './service.js';
import { countTry, triesTable } from './tries.js';
import { newRoomId, ipHash, tokenHash } from './room.js';
import { ASK_ID, ASK_RULES } from './ask-rules.js';
import { MAX_MM, MIN_MM } from './ring.js';

const DAY = 24 * 3600 * 1000;
const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;
let ready = null;
async function ensure(db) {
  ready ??= db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS ring_asks (id TEXT PRIMARY KEY, owner_hash TEXT NOT NULL, helper_hash TEXT, mm REAL, created_at INTEGER NOT NULL, answered_at INTEGER, ip_hash TEXT NOT NULL, helper_ip TEXT)'),
    db.prepare('CREATE INDEX IF NOT EXISTS ring_asks_ip ON ring_asks (ip_hash, created_at)'),
    db.prepare('CREATE INDEX IF NOT EXISTS ring_asks_created ON ring_asks (created_at)'),
    db.prepare('CREATE INDEX IF NOT EXISTS ring_asks_helper ON ring_asks (helper_ip, answered_at)'),
    triesTable(db),
  ]).catch((e) => { ready = null; throw e; });
  return ready;
}
export const resetAskSchema = () => { ready = null; }; // 테스트용

const needToken = (t) => { if (!TOKEN.test(t ?? '')) throw new ServiceError('BAD_TOKEN', 400, '다시 시도해 주세요'); };

export async function createAsk({ db, now, ip, salt }, body) {
  await ensure(db);
  needToken(body?.token);
  const ih = await ipHash(ip, now, salt);
  const [mine, all] = await db.batch([
    db.prepare('SELECT COUNT(*) AS n FROM ring_asks WHERE ip_hash = ? AND created_at > ?').bind(ih, now - DAY),
    db.prepare('SELECT COUNT(*) AS n FROM ring_asks WHERE created_at > ?').bind(now - DAY),
  ]);
  if ((mine.results[0]?.n ?? 0) >= ASK_RULES.perIpDay) throw new ServiceError('ASK_LIMIT', 429, '오늘은 부탁 링크를 더 만들 수 없어요. 내일 다시 만들어 주세요');
  if ((all.results[0]?.n ?? 0) >= ASK_RULES.perDay) throw new ServiceError('ASK_BUSY', 503, '오늘 만든 링크가 너무 많아요. 내일 다시 시도해 주세요');
  // 지운 링크는 위의 수에 남지 않는다. 만들고 지우기를 되풀이해도 한도에 닿게 만든 횟수를 따로 센다
  const today = Math.floor(now / DAY) * DAY;
  if (!(await countTry(db, `askmake|${ih}`, today, ASK_RULES.perIpDay))) throw new ServiceError('ASK_LIMIT', 429, '오늘은 부탁 링크를 더 만들 수 없어요. 내일 다시 만들어 주세요');
  if (!(await countTry(db, 'askmake', today, ASK_RULES.perDay))) throw new ServiceError('ASK_BUSY', 503, '오늘 만든 링크가 너무 많아요. 내일 다시 시도해 주세요');
  const id = newRoomId();
  await db.batch([
    db.prepare('DELETE FROM ring_asks WHERE created_at < ?').bind(now - ASK_RULES.ttlDays * DAY),
    db.prepare('INSERT INTO ring_asks (id, owner_hash, created_at, ip_hash) VALUES (?, ?, ?, ?)').bind(id, await tokenHash(body.token), now, ih),
  ]);
  return { id };
}

async function live(db, id, now) {
  const row = ASK_ID.test(id) ? await db.prepare('SELECT * FROM ring_asks WHERE id = ?').bind(id).first() : null;
  if (!row || row.created_at < now - ASK_RULES.ttlDays * DAY) throw new ServiceError('ASK_GONE', 404, '없거나 30일이 지난 부탁이에요');
  return row;
}

/** 재 준 값은 부탁한 사람과 잰 사람에게만 돌려준다. 링크만 아는 다른 사람은 '끝났다'까지만 안다 */
export async function getAsk({ db, now }, id, token) {
  await ensure(db);
  const row = await live(db, id, now);
  const th = TOKEN.test(token ?? '') ? await tokenHash(token) : null;
  const mine = th !== null && th === row.owner_hash;
  const helper = th !== null && th === row.helper_hash;
  return {
    id, mine, helper, answered: row.mm != null,
    ...((mine || helper) && row.mm != null ? { mm: row.mm, answered_at: new Date(row.answered_at).toISOString() } : {}),
    expires_at: new Date(row.created_at + ASK_RULES.ttlDays * DAY).toISOString(),
  };
}

/** 부탁한 사람만 지울 수 있다. 이미 없거나 남의 링크여도 같은 답을 준다 */
export async function removeAsk({ db }, id, body) {
  await ensure(db);
  needToken(body?.token);
  if (ASK_ID.test(id)) await db.prepare('DELETE FROM ring_asks WHERE id = ? AND owner_hash = ?').bind(id, await tokenHash(body.token)).run();
  return { ok: true };
}

/** 처음 잰 사람만 고칠 수 있다 */
export async function answerAsk({ db, now, ip, salt }, id, body) {
  await ensure(db);
  needToken(body?.token);
  const mm = Math.round(Number(body?.mm) * 100) / 100;
  if (typeof body?.mm !== 'number' || !(mm >= MIN_MM && mm <= MAX_MM)) throw new ServiceError('BAD_SIZE', 400, '잰 값이 반지 크기 범위를 벗어났어요');
  const before = await live(db, id, now);
  const ih = await ipHash(ip, now, salt);
  const th = await tokenHash(body.token);
  if (before.helper_hash && before.helper_hash !== th) throw new ServiceError('ASK_DONE', 409, '다른 친구가 먼저 재 줬어요');
  if (!(await countTry(db, `ask|${ih}`, now, ASK_RULES.answersPerIpHour))) throw new ServiceError('ASK_LIMIT', 429, '잠시 뒤 다시 보내 주세요');
  // 조건을 UPDATE 안에 두어 두 사람이 같은 순간에 보내도 먼저 온 값만 남는다
  await db.prepare('UPDATE ring_asks SET mm = ?, helper_hash = ?, helper_ip = ?, answered_at = ? WHERE id = ? AND (helper_hash IS NULL OR helper_hash = ?)').bind(mm, th, ih, now, id, th).run();
  const row = await live(db, id, now);
  if (row.helper_hash !== th) throw new ServiceError('ASK_DONE', 409, '다른 친구가 먼저 재 줬어요');
  return getAsk({ db, now }, id, body.token);
}
