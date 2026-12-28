import { useEffect } from 'react';
import { usePath, onLinkClick } from './lib.js';
import { catalogBySlug } from '../lib/catalog.js';
import Home from './pages/Home.jsx';
import Ring, { RingBrand, RingQuestion, RingSize } from './pages/Ring.jsx';
import Ask from './pages/Ask.jsx';
import { BRANDS, HO_PAGES } from '../lib/ring.js';
import { QUESTIONS } from '../lib/ring-question.js';
import Result from './pages/Result.jsx';
import How from './pages/How.jsx';
import { LocalIndex, LocalResult } from './pages/Local.jsx';
import Seollal from './pages/Seollal.jsx';
import Room from './pages/Room.jsx';
import { LogoRing } from './icons.jsx';

function NotFound() {
  useEffect(() => { document.title = window.location.pathname.startsWith('/ask') ? '잠깐 도와줘' : '없는 페이지 | 빼 둔 반지'; }, []);
  return (
    <section className="oops page-oops" role="alert">
      <h1>찾는 페이지가 없어요.</h1>
      <p>주소가 바뀌었거나 잘못 입력됐을 수 있어요.</p>
      <div className="btns"><a className="btn" href="/">첫 화면으로</a></div>
    </section>
  );
}

export default function App({ initialPath }) {
  const path = usePath(initialPath);
  let page;
  let kind = 'other';
  const m = path.match(/^\/c\/([a-z-]+)\/?$/);
  const ho = path.match(/^\/ring\/(\d{1,2})\/?$/);
  const brand = path.match(/^\/ring\/([a-z]+)\/?$/)?.[1];
  const question = path.match(/^\/q\/([a-z0-9-]+)\/?$/)?.[1];
  if (path === '/' || path === '') { page = <Ring />; kind = 'ring'; }
  else if (ho && HO_PAGES.includes(Number(ho[1]))) { page = <RingSize key={ho[1]} ho={Number(ho[1])} />; kind = 'ring'; }
  else if (Object.hasOwn(BRANDS, brand ?? '')) { page = <RingBrand key={brand} table={brand} />; kind = 'ring'; }
  else if (Object.hasOwn(QUESTIONS, question ?? '')) { page = <RingQuestion key={question} slug={question} />; kind = 'ring'; }
  else if (/^\/ask\/[a-z2-9]{10}\/?$/.test(path)) { const a = path.split('/')[2]; page = <Ask key={a} id={a} />; kind = 'ring'; }
  else if (/^\/gifts\/?$/.test(path)) { page = <Home />; kind = 'home'; }
  else if (m && catalogBySlug(m[1])) { page = <Result key={m[1]} entry={catalogBySlug(m[1])} />; kind = 'result'; }
  else if (path === '/how' || path === '/how/') { page = <How />; kind = 'how'; }
  else if (/^\/local\/?$/.test(path)) { page = <LocalIndex />; kind = 'local'; }
  else if (/^\/local\/[a-z0-9-]{1,60}\/?$/.test(path)) { const s = path.split('/')[2]; page = <LocalResult key={s} slug={s} />; kind = 'result'; }
  else if (/^\/seollal\/?$/.test(path)) { page = <Seollal />; kind = 'seollal'; }
  else if (/^\/room\/[a-z2-9]{10}\/?$/.test(path)) { const r = path.split('/')[2]; page = <Room key={r} id={r} />; kind = 'room'; }
  else page = <NotFound />;

  const ring = kind === 'ring' || kind === 'how'; // 계산 방법도 반지 이야기가 먼저다
  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events
    <div className={`app is-${kind}`} onClick={onLinkClick}>
      <a className="skip" href="#main">본문으로 건너뛰기</a>
      <header className="gnav">
        <div className="gnav-in">
          <a className="brand" href="/"><LogoRing />빼 둔 반지</a>
          <nav aria-label="사이트">
            {ring ? <a href="/#ask">친구에게 부탁</a> : null}
            {ring ? null : <a href="/gifts" aria-current={kind === 'home' ? 'page' : undefined}>다른 선물</a>}
            {ring ? null : <a href="/seollal" aria-current={kind === 'seollal' ? 'page' : undefined}>설 특집</a>}
            <a className="nav-how" href="/how" aria-current={kind === 'how' ? 'page' : undefined}>계산 방법</a>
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
            {ring ? <a href="/gifts">다른 선물</a> : <a href="/">반지 재기</a>}
            <a href={ring ? '/how#ring' : '/how'}>계산 방법</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
