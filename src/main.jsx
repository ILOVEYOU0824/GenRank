import './old-browsers.js';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import './fonts/gift-sans.css';
import App, { routeOf } from './App.jsx';
import Safe from './components/Safe.jsx';
import { loadPage } from './pages.js';
import './styles.css';
import './ring.css';

const draw = () => createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Safe><App /></Safe>
  </StrictMode>,
);
const { lazy } = routeOf(window.location.pathname);
if (lazy) loadPage(lazy).then(draw, draw); else draw();
