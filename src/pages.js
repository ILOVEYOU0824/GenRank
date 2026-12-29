// 반지 화면이 먼저 뜨게, 선물 쪽 화면은 열 때 받는다. 첫 HTML의 본문이 잠깐 사라지지 않도록 main.jsx가 그 주소의 화면을 받은 뒤에 그린다
const LOAD = {
  Home: () => import('./pages/Home.jsx').then((m) => m.default),
  Result: () => import('./pages/Result.jsx').then((m) => m.default),
  How: () => import('./pages/How.jsx').then((m) => m.default),
  LocalIndex: () => import('./pages/Local.jsx').then((m) => m.LocalIndex),
  LocalResult: () => import('./pages/Local.jsx').then((m) => m.LocalResult),
  Seollal: () => import('./pages/Seollal.jsx').then((m) => m.default),
  Room: () => import('./pages/Room.jsx').then((m) => m.default),
};
export const ready = {};
export const loadPage = async (name) => { ready[name] ??= await LOAD[name](); return ready[name]; };
export const loadAll = () => Promise.all(Object.keys(LOAD).map(loadPage));
