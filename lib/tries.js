// 한 시간에 몇 번 쓰는지 센다. 같은 사람이 자기 것을 계속 바꾸면 남은 줄 수로는 세어지지 않아서 횟수를 따로 둔다.
//   tries(who, hour, n): who는 그날의 IP 해시(다음 날이면 이어지지 않음)
const HOUR = 3600 * 1000;

export const triesTable = (db) => db.prepare('CREATE TABLE IF NOT EXISTS tries (who TEXT NOT NULL, hour INTEGER NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (who, hour))');

/** 한 번 더 써도 되면 true. 한도에 닿은 뒤에는 표에 아무것도 쓰지 않는다 */
export async function countTry(db, who, now, max) {
  const hour = Math.floor(now / HOUR);
  const row = await db.prepare('INSERT INTO tries (who, hour, n) VALUES (?, ?, 1) ON CONFLICT (who, hour) DO UPDATE SET n = n + 1 WHERE n < ? RETURNING n').bind(who, hour, max).first();
  if (row?.n === 1) await db.prepare('DELETE FROM tries WHERE hour < ?').bind(hour - 24).run().catch(() => {}); // 청소가 안 돼도 쓰기는 된다
  return !!row;
}
