// 반지 화면이 이 기기에만 저장하는 것: 화면 배율, 잰 호수와 고른 반지, 기념일, 부탁한 링크
import { ZERO_MAX, okPxPerMm, scaleAt } from '../lib/ring.js';
import { comingDay } from '../lib/remind.js';
import { ASK_ID } from '../lib/ask-rules.js';

const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

export const savedScale = () => { const v = read('gr-ring-scale'); if (!okPxPerMm(v)) return null; const now = scaleAt(v, read('gr-ring-dpr'), window.devicePixelRatio); return okPxPerMm(now) ? now : null; };
/** 화면 크기를 다시 맞추면 영점은 버린다. 예전 배율에서 잰 차이라 새 배율에 맞지 않는다 */
export const saveScale = (v) => write('gr-ring-zero', 0) && write('gr-ring-scale', v) && write('gr-ring-dpr', window.devicePixelRatio);
/** 내 반지로 맞춘 영점(mm). 화면 크기를 맞춘 폰에서만 쓴다 */
export const savedZero = () => { const v = read('gr-ring-zero'); return savedScale() && Number.isFinite(v) && Math.abs(v) <= ZERO_MAX ? v : 0; };
export const saveZero = (v) => write('gr-ring-zero', v);
export const savedRings = () => (Array.isArray(read('gr-ring-saved')) ? read('gr-ring-saved') : []).filter((r) => r?.id >= 13 && r.id <= 23);
/** 같은 때 잰 값(at)이나 같은 부탁(ask)의 값을 다시 저장하면 바꾼 것으로 덮는다. 친구가 다시 재서 고치면 at이 달라진다 */
export const addRing = (r) => write('gr-ring-saved', [r, ...savedRings().filter((x) => x.at !== r.at && !(r.ask && x.ask === r.ask))].slice(0, 5));
/* 되살린 값에는 old를 붙인다. 그 뒤에 재는 것은 다른 반지일 수 있어 섞지 않는다 */
/** 화면 크기를 맞추기 전에 잰 값. 카드가 없어 탭을 닫아도 일주일 안에 다시 열면 이어서 바로잡는다 */
const ROUGH_KEEP = 7 * 86400_000;
export const savedRough = () => (Array.isArray(read('gr-ring-rough')) ? read('gr-ring-rough') : []).filter((r) => r?.mm >= 13 && r.mm <= 23 && okPxPerMm(r.scale) && r.at > Date.now() - ROUGH_KEEP).map(({ mm, at, scale, dpr }) => ({ mm, at, scale, dpr, demo: null, fitted: false, old: true }));
export const saveRough = (runs) => write('gr-ring-rough', runs);
/** 맞춘 뒤에 잰 값. 새로고침해도 결과가 남게 이 탭에만 두고, 탭을 닫으면 사라진다 */
export const savedLast = () => { try { const v = JSON.parse(sessionStorage.getItem('gr-ring-last')); return (Array.isArray(v) ? v : []).filter((r) => r?.mm >= 13 && r.mm <= 23 && r.at > 0).map(({ mm, at, scale, dpr }) => ({ mm, at, scale, dpr, demo: null, guess: null, fitted: true, old: true })); } catch { return []; } };
export const saveLast = (runs) => { try { sessionStorage.setItem('gr-ring-last', JSON.stringify(runs)); } catch { /* 저장이 막힌 브라우저 */ } };
/** 서버에서 지운 부탁(gone)만 뺀다. 지우지 못한 것은 남겨 다시 지울 수 있게 한다 */
export const forgetAsks = (gone) => write('gr-ring-asks', myAsks().filter((a) => !gone.includes(a.id)));
export const clearRings = () => { saveLast([]); return write('gr-ring-rough', []) && write('gr-ring-day', null) && write('gr-ring-zero', 0) && write('gr-ring-saved', []); };
/** 적어 둔 기념일. 지났으면 다음 해 같은 날. 해마다 돌아오는 날이라 다시 적지 않아도 된다 */
export const savedDay = (today) => comingDay(read('gr-ring-day'), today);
export const saveDay = (v) => write('gr-ring-day', v);
const MONTH = 30 * 86400_000;
export const myAsks = () => (Array.isArray(read('gr-ring-asks')) ? read('gr-ring-asks') : []).filter((a) => ASK_ID.test(a?.id) && a.at > Date.now() - MONTH);
/** 30일이 지나지 않은 링크는 모두 둔다. 목록에서 빠지면 서버에 남은 호수를 지울 길이 없다 */
export const addAsk = (id) => write('gr-ring-asks', [{ id, at: Date.now() }, ...myAsks()]);
