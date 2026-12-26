// GET /api/remind?d=2027-02-14 → 네 주 전에 뜨는 캘린더 알림 파일. 아무것도 저장하지 않는다
import { remindICS } from '../../lib/remind.js';
import { json } from '../../lib/http.js';

export function onRequestGet({ request }) {
  const url = new URL(request.url);
  const ics = remindICS(url.searchParams.get('d'), Date.now(), url.origin);
  if (!ics) return json({ error: '오늘보다 뒤의 날짜를 골라 주세요', code: 'BAD_DATE' }, 400, { 'Cache-Control': 'no-store' });
  return new Response(ics, { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'inline; filename="memo.ics"', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
}
