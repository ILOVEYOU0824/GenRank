// 빌드 때만 쓴다 (scripts/prerender.mjs)
import { renderToString } from 'react-dom/server';
import App from './App.jsx';
import { loadAll } from './pages.js';

export const render = async (path) => { await loadAll(); return renderToString(<App initialPath={path} />); };
