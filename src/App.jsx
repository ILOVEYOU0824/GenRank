import { useEffect } from 'react';
import { usePath, onLinkClick } from './lib.js';
import { catalogBySlug, isKeyFormat } from '../lib/catalog.js';
import Home from './pages/Home.jsx';
import Result from './pages/Result.jsx';
import How from './pages/How.jsx';
import { Logo } from './icons.jsx';

function NotFound() {
  useEffect(() => { document.title = '없는 페이지 | 선물 겹침 방지기'; }, []);
  return (
    <section className="oops page-oops" role="alert">
      <h1>찾는 페이지가 없어요.</h1>
      <p>주소가 바뀌었거나 잘못 입력됐을 수 있어요.</p>
      <div className="btns"><a className="btn" href="/#pick">선물 고르기</a></div>
    </section>
  );
}

function searchedEntry(key) {
  let label = null;
  try { label = sessionStorage.getItem(`cat:${key}`); } catch { /* 없음 */ }
  return { key, slug: key, label, hint: '', shop: null, searched: true };
}

export default function App() {
  const path = usePath();
  let page;
  let kind = 'other';
  const m = path.match(/^\/c\/([a-z0-9-]+)\/?$/);
  if (path === '/' || path === '') { page = <Home />; kind = 'home'; }
  else if (m && catalogBySlug(m[1])) { page = <Result key={m[1]} entry={catalogBySlug(m[1])} />; kind = 'result'; }
  // 직접 검색해서 연 선물 종류: 이름은 검색 화면에서 기억해 둔 것, 없으면 서버 응답에서
  else if (m && isKeyFormat(m[1])) { page = <Result key={m[1]} entry={searchedEntry(m[1])} />; kind = 'result'; }
  else if (path === '/how' || path === '/how/') { page = <How />; kind = 'how'; }
  else page = <NotFound />;

  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events
    <div className={`app is-${kind}`} onClick={onLinkClick}>
      <a className="skip" href="#main">본문으로 건너뛰기</a>
      <header className="gnav">
        <div className="gnav-in">
          <a className="brand" href="/"><Logo />선물 겹침 방지기</a>
          <nav aria-label="사이트">
            <a href="/#pick">선물 고르기</a>
            <a href="/how" aria-current={kind === 'how' ? 'page' : undefined}>계산 방법</a>
          </nav>
        </div>
      </header>
      <main id="main">{page}</main>
      <footer className="footer">
        <div className="footer-in">
          <p className="footer-src">
            출처: <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a>. 숫자는 AI 답변 속 언급 횟수이며, 품질이나 판매 순위가 아닙니다.
            GenRank.com이 특정 브랜드를 보증하지 않아요.
          </p>
          <div className="footer-row">
            <span>GenRank.com 개발 공모전 2027 출품작</span>
            <a href="/how">계산 방법</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
