// 반지 화면이 이 기기에만 저장하는 것: 화면 배율, 잰 호수와 고른 반지, 기념일, 부탁한 링크
import { okPxPerMm } from '../lib/ring.js';
import { ASK_ID } from '../lib/ask-rules.js';

const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

export const savedScale = () => { const v = read('gr-ring-scale'); return okPxPerMm(v) ? v : null; };
export const saveScale = (v) => write('gr-ring-scale', v);
export const savedRings = () => (Array.isArray(read('gr-ring-saved')) ? read('gr-ring-saved') : []).filter((r) => r?.id >= 13 && r.id <= 23);
/** 같은 때 잰 값(at)을 다시 저장하면 바꾼 반지와 손가락으로 덮는다 */
export const addRing = (r) => write('gr-ring-saved', [r, ...savedRings().filter((x) => x.at !== r.at)].slice(0, 5));
export const clearRings = () => write('gr-ring-day', null) && write('gr-ring-saved', []);
/** 적어 둔 기념일. 지난 날은 없는 것으로 본다 */
export const savedDay = (today) => { const v = read('gr-ring-day'); return /^\d{4}-\d{2}-\d{2}$/.test(v) && v >= today ? v : null; };
export const saveDay = (v) => write('gr-ring-day', v);
const MONTH = 30 * 86400_000;
export const myAsks = () => (Array.isArray(read('gr-ring-asks')) ? read('gr-ring-asks') : []).filter((a) => ASK_ID.test(a?.id) && a.at > Date.now() - MONTH);
export const addAsk = (id) => write('gr-ring-asks', [{ id, at: Date.now() }, ...myAsks()].slice(0, 5));
