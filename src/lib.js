// 라우터·API·표시 형식 도우미
import { useEffect, useState, useCallback } from 'react';

// ── 아주 작은 라우터 (History API) ──
export function usePath(initial) {
  const [path, setPath] = useState(() => initial ?? window.location.pathname);
  useEffect(() => {
    const on = () => setPath(window.location.pathname);
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, []);
  return path;
}
export function go(to, { hash } = {}) {
  if (to === window.location.pathname + window.location.search && !hash) { window.scrollTo(0, 0); focusAt(document.getElementById('main')); return; } // 지금 화면의 이름을 누르면 맨 위로
  window.history.pushState({}, '', to + (hash ? `#${hash}` : ''));
  window.dispatchEvent(new PopStateEvent('popstate'));
  if (!hash) window.scrollTo(0, 0);
  // 누른 링크는 사라졌다. 새 화면이 그려진 다음 초점을 옮겨야 키보드가 그 자리에서 이어진다
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (!hash || !jumpTo(hash)) focusAt(document.getElementById('main'));
  }));
}
/** 그 자리로 내려가고 초점도 같이 옮긴다 */
export function jumpTo(id) {
  const el = id && document.getElementById(id);
  if (!el) return false;
  el.scrollIntoView();
  focusAt(el);
  return true;
}
function focusAt(el) {
  if (!el) return;
  if (el.tabIndex < 0 && !el.hasAttribute('tabindex')) el.tabIndex = -1;
  el.focus({ preventScroll: true });
}
/** 누른 단추가 사라지는 자리에서 초점을 잃지 않게, 바뀐 화면이 그려진 뒤 옮긴다 */
export const focusOn = (id) => setTimeout(() => focusAt(document.getElementById(id)), 60);
// 같은 사이트 안 링크는 새로고침 없이 이동. 파일 저장(blob, download)은 브라우저에 맡긴다
export function onLinkClick(e) {
  const a = e.target.closest('a');
  if (!a || a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0 || a.hasAttribute('download')) return;
  const url = new URL(a.href);
  if (url.origin !== window.location.origin || url.pathname.startsWith('/api/')) return;
  if (url.pathname === window.location.pathname && (url.hash || url.search !== window.location.search)) return; // 같은 페이지 안 이동, 같은 화면을 다른 값(?b=)으로 새로 열기
  e.preventDefault();
  go(url.pathname + url.search, { hash: url.hash.slice(1) || undefined });
}

// ── API ──
export class ApiError extends Error {
  constructor(code, message, retryAfter) {
    super(message);
    this.code = code;
    this.retryAfter = retryAfter;
  }
}
export async function getJSON(url, { signal, cache, headers } = {}) {
  let res;
  try {
    res = await fetch(url, { signal, cache, headers: { Accept: 'application/json', ...headers } });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new ApiError('OFFLINE', '인터넷 연결을 확인해 주세요');
  }
  const body = await res.json().catch(() => null);
  if (res.status === 202) throw new ApiError('WARMING', body?.error ?? '준비 중이에요', body?.retry_after ?? 5);
  if (!res.ok) throw new ApiError(body?.code ?? `HTTP_${res.status}`, body?.error ?? '잠시 문제가 생겼어요', body?.retry_after ?? null);
  return body;
}

/** 선물 방 쓰기 (같은 사이트에서만, 작은 JSON) */
export async function postJSON(url, body) {
  let res;
  try {
    res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new ApiError('OFFLINE', '인터넷 연결을 확인해 주세요');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) { const e = new ApiError(data?.code ?? `HTTP_${res.status}`, data?.error ?? '잠시 문제가 생겼어요'); e.by = data?.by; throw e; }
  return data;
}

const newToken = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
// 이 기기를 알아보는 표 (선물 방에서 '내 선택'을 알아보는 용도). 서버에는 해시로만 남는다
export function roomToken() {
  try {
    let t = localStorage.getItem('gr-room-token');
    if (!t || !/^[A-Za-z0-9_-]{16,64}$/.test(t)) {
      t = newToken();
      localStorage.setItem('gr-room-token', t);
    }
    return t;
  } catch {
    return null;
  }
}
// 저장이 막힌 브라우저에서도 부탁받은 친구가 보낼 수 있게, 이 화면을 여는 동안만 쓰는 표
let visit = null;
export const visitToken = () => roomToken() ?? (visit ??= newToken());
// 마지막으로 연 선물 방 (이 기기에만). 첫 화면에서 이어서 볼 수 있게
export const saveRoom = (r) => { try { localStorage.setItem('gr-last-room', JSON.stringify({ id: r.id, title: r.title ?? '', until: r.expires_at })); } catch { /* 저장 못 해도 괜찮음 */ } };
export function lastRoom() {
  try {
    const r = JSON.parse(localStorage.getItem('gr-last-room'));
    return r && /^[a-z2-9]{10}$/.test(r.id) && Date.parse(r.until) > Date.now() ? r : null;
  } catch { return null; }
}
export const savedNick = () => { try { return localStorage.getItem('gr-nick') ?? ''; } catch { return ''; } };
export const saveNick = (n) => { try { localStorage.setItem('gr-nick', n); } catch { /* 저장 못 해도 괜찮음 */ } };

// 서버가 첫 HTML에 함께 넣어 준 데이터 (lib/first-html.js). 있으면 기다리지 않고 바로 그리고, 뒤에서 새 답을 받는다
let boot = null;
export function bootData(url) {
  if (typeof document === 'undefined') return null;
  if (!boot) { try { boot = JSON.parse(document.getElementById('boot')?.textContent ?? '{}'); } catch { boot = {}; } }
  return boot[url] ?? null;
}
const firstState = (url) => { const data = bootData(url); return { status: data ? 'done' : 'loading', data, error: null, slow: false }; };

/** 준비 중(202)이면 몇 번 기다렸다가 다시 묻는다 */
export function useApi(url) {
  const [state, setState] = useState(() => firstState(url));
  const [nonce, setNonce] = useState(0);
  const retry = useCallback(() => {
    // 누른 '다시 받기' 단추는 사라진다. 키보드 초점이 문서 맨 앞으로 튀지 않게 그 자리의 제목으로 옮긴다
    const h = document.activeElement?.closest('section')?.querySelector('h1, h2') ?? document.querySelector('main h1');
    if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
    setNonce((n) => n + 1);
  }, []);
  useEffect(() => {
    if (!url) return undefined;
    const ctrl = new AbortController();
    let alive = true;
    const ready = nonce === 0 && bootData(url);
    setState((s) => (ready ? (s.data === ready ? s : firstState(url)) : { status: 'loading', data: null, error: null, slow: false }));
    const slowTimer = setTimeout(() => alive && setState((s) => (s.status === 'loading' ? { ...s, slow: true } : s)), 3500);
    (async () => {
      for (let attempt = 0; attempt < 6; attempt++) {
        try {
          const data = await getJSON(url, { signal: ctrl.signal });
          if (alive) setState({ status: 'done', data, error: null, slow: false });
          return;
        } catch (e) {
          if (!alive || e.name === 'AbortError') return;
          if (e.code === 'WARMING' && attempt < 5) {
            setState((s) => ({ ...s, slow: true }));
            await new Promise((r) => setTimeout(r, Math.min(10, e.retryAfter || 5) * 1000));
            continue;
          }
          if (!ready) setState({ status: 'error', data: null, error: e, slow: false });
          return;
        }
      }
    })();
    return () => { alive = false; ctrl.abort(); clearTimeout(slowTimer); };
  }, [url, nonce]);
  return { ...state, retry };
}

// ── 표시 형식 ──
/** 카드에 붙일 브랜드 사진 (카카오 이미지 검색). 안 되면 status 'off'로 조용히 빠진다. */
export function useImages(key, enabled) {
  const [st, setSt] = useState({ status: 'loading' });
  useEffect(() => {
    if (!enabled) return undefined;
    const ctrl = new AbortController();
    let alive = true;
    setSt({ status: 'loading' });
    (async () => {
      // 서버가 브랜드 몇 개씩 나눠 검사하므로(pending) 다 될 때까지 몇 번 더 묻는다
      for (let i = 0; i < 12; i++) {
        try {
          const d = await getJSON(`/api/images/${key}`, { signal: ctrl.signal, cache: i ? 'no-store' : 'default' });
          if (!alive) return;
          if (d.available && d.state === 'pending') { setSt({ status: 'done', ...d }); await new Promise((r) => setTimeout(r, 2500)); continue; }
          setSt(d.available ? { status: 'done', ...d } : { status: 'off' });
          return;
        } catch (e) {
          if (alive && e.name !== 'AbortError') setSt((s) => (s.status === 'done' ? { ...s, state: 'fresh' } : { status: 'off' }));
          return;
        }
      }
      if (alive) setSt((s) => (s.status === 'done' ? { ...s, state: 'fresh' } : { status: 'off' }));
    })();
    return () => { alive = false; ctrl.abort(); };
  }, [key, enabled]);
  return st;
}

/** 실제 질문·인용 출처. 실패하면 조용히 'off' (결과 화면은 그대로) */
export function useInsights(key, enabled) {
  const [st, setSt] = useState({ status: 'loading' });
  useEffect(() => {
    if (!enabled) return undefined;
    const ctrl = new AbortController();
    setSt({ status: 'loading' });
    getJSON(`/api/insights/${key}`, { signal: ctrl.signal })
      .then((d) => setSt(d.available ? { status: 'done', ...d } : { status: 'off' }))
      .catch((e) => { if (e.name !== 'AbortError') setSt({ status: 'off' }); });
    return () => ctrl.abort();
  }, [key, enabled]);
  return st;
}

/** 내가 고른 브랜드 확인하기·지난주와 달라진 점 (저장된 데이터만 읽음). 실패하면 조용히 'off' */
export function usePicks(key, enabled) {
  const [st, setSt] = useState({ status: 'loading' });
  useEffect(() => {
    if (!enabled) return undefined;
    const ctrl = new AbortController();
    setSt({ status: 'loading' });
    getJSON(`/api/picks/${key}`, { signal: ctrl.signal })
      .then((d) => setSt(d.available ? { status: 'done', ...d } : { status: 'off' }))
      .catch((e) => { if (e.name !== 'AbortError') setSt({ status: 'off' }); });
    return () => ctrl.abort();
  }, [key, enabled]);
  return st;
}

/** 여러 종류의 겹침 위험도를 한 번에 (선물 방: 친구마다 고른 종류가 다름). key → 응답, 못 받은 종류는 빠진다 */
export function useManyPicks(keys) {
  const [map, setMap] = useState({});
  const want = [...new Set(keys)].sort().join(',');
  useEffect(() => {
    let alive = true;
    for (const key of want ? want.split(',') : []) {
      getJSON(`/api/picks/${key}`).then((d) => { if (alive && d.available) setMap((m) => ({ ...m, [key]: d })); }).catch(() => {});
    }
    return () => { alive = false; };
  }, [want]);
  return map;
}

export function moveLabel(prev, now, unknown = false) {
  if (prev == null && unknown) return { cls: 'same', text: '비교 못 함', aria: '지난주 순위와 비교할 수 없음' }; // 측정 방법이 바뀐 주
  if (prev == null) return { cls: 'new', text: 'NEW', aria: '지난주엔 순위 없음' };
  const d = prev - now;
  if (d > 0) return { cls: 'up', text: `▲${d}`, aria: `지난주 ${prev}위에서 ${d}계단 오름` };
  if (d < 0) return { cls: 'down', text: `▼${-d}`, aria: `지난주 ${prev}위에서 ${-d}계단 내림` };
  return { cls: 'same', text: '그대로', aria: `지난주와 같은 ${prev}위` };
}
export const RISK_TEXT = { very_high: '겹침 위험 매우 높음', high: '겹침 위험 높음', medium: '겹침 위험 보통', low: '겹침 위험 낮음' };
export { overlapLevel } from '../lib/groups.js'; // 서버와 같은 계산식
export * from '../lib/ko.js';
