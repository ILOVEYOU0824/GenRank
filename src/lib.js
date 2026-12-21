// 라우터·API·표시 형식 도우미
import { useEffect, useState, useCallback } from 'react';

// ── 아주 작은 라우터 (History API) ──
export function usePath() {
  const [path, setPath] = useState(() => window.location.pathname);
  useEffect(() => {
    const on = () => setPath(window.location.pathname);
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, []);
  return path;
}
export function go(to, { hash } = {}) {
  if (to === window.location.pathname && !hash) return;
  window.history.pushState({}, '', to + (hash ? `#${hash}` : ''));
  window.dispatchEvent(new PopStateEvent('popstate'));
  if (!hash) { window.scrollTo(0, 0); return; }
  // 다른 화면에서 온 '#…' 링크: 새 화면이 그려진 다음 그 위치로
  requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(hash)?.scrollIntoView()));
}
// 같은 사이트 안 링크는 새로고침 없이 이동
export function onLinkClick(e) {
  const a = e.target.closest('a');
  if (!a || a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  const url = new URL(a.href);
  if (url.origin !== window.location.origin || url.pathname.startsWith('/api/')) return;
  if (url.pathname === window.location.pathname && url.hash) return; // 같은 페이지 안 이동
  e.preventDefault();
  go(url.pathname, { hash: url.hash.slice(1) || undefined });
}

// ── API ──
export class ApiError extends Error {
  constructor(code, message, retryAfter) {
    super(message);
    this.code = code;
    this.retryAfter = retryAfter;
  }
}
export async function getJSON(url, { signal } = {}) {
  let res;
  try {
    res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new ApiError('OFFLINE', '인터넷 연결을 확인해 주세요');
  }
  const body = await res.json().catch(() => null);
  if (res.status === 202) throw new ApiError('WARMING', body?.error ?? '준비 중이에요', body?.retry_after ?? 5);
  if (!res.ok) throw new ApiError(body?.code ?? `HTTP_${res.status}`, body?.error ?? '잠시 문제가 생겼어요', body?.retry_after ?? null);
  return body;
}

/** 준비 중(202)이면 몇 번 기다렸다가 다시 묻는다 */
export function useApi(url) {
  const [state, setState] = useState({ status: 'loading', data: null, error: null, slow: false });
  const [nonce, setNonce] = useState(0);
  const retry = useCallback(() => setNonce((n) => n + 1), []);
  useEffect(() => {
    if (!url) return undefined;
    const ctrl = new AbortController();
    let alive = true;
    setState({ status: 'loading', data: null, error: null, slow: false });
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
          setState({ status: 'error', data: null, error: e, slow: false });
          return;
        }
      }
    })();
    return () => { alive = false; ctrl.abort(); clearTimeout(slowTimer); };
  }, [url, nonce]);
  return { ...state, retry };
}

// ── 표시 형식 ──
export function weekLabel(w) {
  if (!w) return '';
  const [y, m, d] = w.split('-').map(Number);
  return `${y}년 ${m}월 ${d}일 주`;
}
export const shortDate = (w) => {
  if (!w) return '';
  const [, m, d] = w.split('-').map(Number);
  return `${m}.${d}`;
};
// ISO 시각 → "12.21" (한국 시간)
export const kstDay = (iso) => {
  if (!iso) return '';
  const d = new Date(new Date(iso).getTime() + 9 * 3600_000);
  return `${d.getUTCMonth() + 1}.${d.getUTCDate()}`;
};
export const won = (n) => Number(n).toLocaleString('ko-KR');

/** 카드에 붙일 상품 사진·가격 (네이버 쇼핑). 안 되면 status 'off'로 조용히 빠진다. */
export function useShop(key, enabled) {
  const [shop, setShop] = useState({ status: 'loading' });
  useEffect(() => {
    if (!enabled) return undefined;
    const ctrl = new AbortController();
    let alive = true;
    setShop({ status: 'loading' });
    (async () => {
      for (let i = 0; i < 4; i++) {
        try {
          const d = await getJSON(`/api/shop/${key}`, { signal: ctrl.signal });
          if (!alive) return;
          if (d.available && d.state === 'pending') { await new Promise((r) => setTimeout(r, 2500)); continue; }
          setShop(d.available ? { status: 'done', ...d } : { status: 'off' });
          return;
        } catch (e) {
          if (alive && e.name !== 'AbortError') setShop({ status: 'off' });
          return;
        }
      }
      if (alive) setShop({ status: 'off' });
    })();
    return () => { alive = false; ctrl.abort(); };
  }, [key, enabled]);
  return shop;
}

export function moveLabel(prev, now) {
  if (prev == null) return { cls: 'new', text: 'NEW', aria: '지난주엔 순위 없음' };
  const d = prev - now;
  if (d > 0) return { cls: 'up', text: `▲${d}`, aria: `지난주 ${prev}위에서 ${d}계단 오름` };
  if (d < 0) return { cls: 'down', text: `▼${-d}`, aria: `지난주 ${prev}위에서 ${-d}계단 내림` };
  return { cls: 'same', text: '그대로', aria: `지난주와 같은 ${prev}위` };
}
export const RISK_TEXT = { very_high: '겹침 위험 매우 높음', high: '겹침 위험 높음', medium: '겹침 위험 보통', low: '겹침 위험 낮음' };
export { overlapLevel } from '../lib/groups.js'; // 서버와 같은 계산식
// 조사 고르기: 끝의 괄호를 떼고 마지막 글자에 받침이 있는지 본다
const DIGIT_BATCHIM = { 0: true, 1: true, 2: false, 3: true, 4: false, 5: false, 6: true, 7: true, 8: true, 9: false };
export function hasBatchim(word) {
  const w = String(word).replace(/\s*[([][^)\]]*[)\]]\s*$/, '').replace(/[^\p{L}\p{N}]+$/u, '').trim();
  const ch = w.slice(-1);
  const code = ch.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
  if (/\d/.test(ch)) return DIGIT_BATCHIM[ch];
  return /[lmn]/i.test(ch); // 영어: l·m·n으로 끝나면 받침 소리로 봄 (대략)
}
export const wa = (word) => (hasBatchim(word) ? '과' : '와');
export const eun = (word) => (hasBatchim(word) ? '은' : '는');
