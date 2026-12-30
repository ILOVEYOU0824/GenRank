// 줄 날 네 주 전에 뜨는 캘린더 알림(.ics). 상대가 캘린더를 봐도 모르게 반지라는 말도, 누르면 반지 재는 화면이 열리는 링크도 넣지 않는다
const DAY = 86_400_000, KST = 9 * 3_600_000;
export const LEAD_DAYS = 28; // 주문하고 사이즈를 바꿀 시간
const ymd = (t) => new Date(t).toISOString().slice(0, 10);
const dayOf = (now) => Math.floor((now + KST) / DAY) * DAY;

/** 줄 날(YYYY-MM-DD) → 알림 날. 네 주가 안 남았으면 내일. 지난 날이거나 두 해 넘게 남았으면 null */
export function remindDate(date, now) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date))) return null;
  const at = Date.parse(`${date}T00:00:00Z`);
  if (!Number.isFinite(at) || ymd(at) !== date) return null;
  const today = dayOf(now);
  if (at <= today || at - today > 731 * DAY) return null;
  return ymd(Math.min(at, Math.max(today + DAY, at - LEAD_DAYS * DAY)));
}

/** 적어 둔 기념일이 지났으면 다음에 오는 같은 날. 2월 29일은 없는 해에 28일. 날짜가 아니면 null */
export function comingDay(date, today) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date)) || !Number.isFinite(Date.parse(date)) || ymd(Date.parse(date)) !== date) return null;
  if (date >= today) return date;
  const on = (y) => { const d = `${y}${date.slice(4)}`; return ymd(Date.parse(d)) === d ? d : `${y}-02-28`; };
  const y = Number(today.slice(0, 4));
  return on(y) >= today ? on(y) : on(y + 1);
}

export function remindICS(date, now) {
  const on = remindDate(date, now);
  if (!on) return null;
  const flat = (d) => d.replaceAll('-', '');
  const stamp = new Date(now).toISOString().replace(/[-:]|\.\d{3}/g, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//memo//memo//KO', 'BEGIN:VEVENT', `UID:memo-${flat(date)}@memo`, `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${flat(on)}`, `DTEND;VALUE=DATE:${flat(ymd(Date.parse(`${on}T00:00:00Z`) + DAY))}`, 'SUMMARY:메모 확인', 'TRANSP:TRANSPARENT',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:메모 확인', 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}
