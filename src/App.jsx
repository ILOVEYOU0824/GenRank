import { useEffect } from 'react';
import { usePath, onLinkClick } from './lib.js';
import { catalogBySlug } from '../lib/catalog.js';
import Home from './pages/Home.jsx';
import Result from './pages/Result.jsx';
import How from './pages/How.jsx';
import { Logo } from './icons.jsx';

function NotFound() {
  useEffect(() => { document.title = '없는 페이지 — 선물 겹침 방지기'; }, []);
  return (
    <div className="oops" role="alert">
      <h1>찾는 페이지가 없어요</h1>
      <p>주소가 바뀌었거나 잘못 입력됐을 수 있어요.</p>
      <div className="btns"><a className="btn" href="/">선물 종류 고르기</a></div>
    </div>
  );
}

export default function App() {
  const path = usePath();
  let page;
  const m = path.match(/^\/c\/([a-z-]+)\/?$/);
  if (path === '/' || path === '') page = <Home />;
  else if (m) page = catalogBySlug(m[1]) ? <Result key={m[1]} entry={catalogBySlug(m[1])} /> : <NotFound />;
  else if (path === '/how' || path === '/how/') page = <How />;
  else page = <NotFound />;

  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events
    <div className="wrap" onClick={onLinkClick}>
      <a className="skip" href="#main">본문으로 건너뛰기</a>
      <header className="topbar">
        <a className="brand" href="/"><Logo />선물 겹침 방지기</a>
        <a className="toplink" href="/how">계산 방법</a>
      </header>
      <main id="main">{page}</main>
      <footer className="footer">
        <p>출처: <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a> · AI 답변 속 언급 횟수 기준이며 품질·판매 순위가 아닙니다.</p>
        <p>GenRank.com 개발 공모전 2027 출품작</p>
      </footer>
    </div>
  );
}
