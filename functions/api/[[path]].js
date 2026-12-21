// 정해 둔 경로 말고는 모두 404 (열린 프록시가 되지 않게)
import { json } from '../../lib/http.js';

export const onRequest = () => json({ error: '없는 주소예요', code: 'NOT_FOUND' }, 404, { 'Cache-Control': 'no-store' });
