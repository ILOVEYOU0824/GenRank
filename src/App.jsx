import { useEffect, useState } from 'react';
import { jumpTo, usePath, onLinkClick } from './lib.js';
import { catalogBySlug } from '../lib/catalog.js';
import { loadPage, ready } from './pages.js';
import Ring, { RingBrand, RingQuestion, RingSize } from './pages/Ring.jsx';
import Ask from './pages/Ask.jsx';
import { BRANDS, HO_PAGES } from '../lib/ring.js';
import { QUESTIONS } from '../lib/ring-question.js';
import { LogoRing } from './icons.jsx';

function NotFound() {
  useEffect(() => { document.title = window.location.pathname.startsWith('/ask') ? '잠깐 도와줘' : '없는 페이지 | 빼 둔 반지'; }, []);
  // 부탁 링크가 메신저에서 잘려 온 사람에게는 무엇을 하면 되는지 알린다. 무엇을 재는지는 적지 않는다
  if (window.location.pathname.startsWith('/ask')) return <section className="oops page-oops" role="alert"><h1>링크가 잘렸어요.</h1><p>받은 메시지의 링크를 다시 누르거나, 보낸 사람에게 링크를 다시 받아 주세요.</p></section>;
  return (
    <section className="oops page-oops" role="alert">
      <h1>찾는 페이지가 없어요.</h1>
      <p>주소가 바뀌었거나 잘못 입력됐을 수 있어요.</p>
      <div className="btns"><a className="btn" href="/">첫 화면으로</a></div>
    </section>
  );
}

/** 열 때 받는 화면 (pages.js). 배포가 바뀌어 예전 파일이 없으면 다시 열게 한다 */
function Page({ name, ...props }) {
  const [state, set] = useState(null);
  useEffect(() => { if (!ready[name]) loadPage(name).then(() => set('ok'), () => set('fail')); }, [name]);
  useEffect(() => { if (state === 'ok') jumpTo(window.location.hash.slice(1)); }, [state]); // '/gifts#pick'처럼 자리까지 적힌 링크로 왔을 때
  const C = ready[name];
  if (C) return <C {...props} />;
  if (state !== 'fail') return <section className="page-oops" aria-busy="true"><span className="sr-only" role="status">불러오는 중</span></section>;
  return <section className="oops page-oops" role="alert"><h1>화면을 받지 못했어요.</h1><p>인터넷 연결을 확인하고 다시 열어 주세요.</p><div className="btns"><button type="button" className="btn" onClick={() => window.location.reload()}>다시 열기</button></div></section>;
}

/** 주소 → 화면. lazy는 먼저 받아야 하는 화면의 이름 */
export function routeOf(path) {
  let page, lazy = null;
  let kind = 'other';
  const later = (name, props = {}) => { lazy = name; return <Page key={props.k ?? name} name={name} {...props} />; };
  const m = path.match(/^\/c\/([a-z-]+)\/?$/);
  const ho = path.match(/^\/ring\/(\d{1,2})\/?$/);
  const brand = path.match(/^\/ring\/([a-z]+)\/?$/)?.[1];
  const question = path.match(/^\/q\/([a-z0-9-]+)\/?$/)?.[1];
  if (path === '/' || path === '') { page = <Ring />; kind = 'ring'; }
  else if (ho && HO_PAGES.includes(Number(ho[1]))) { page = <RingSize key={ho[1]} ho={Number(ho[1])} />; kind = 'ring'; }
  else if (Object.hasOwn(BRANDS, brand ?? '')) { page = <RingBrand key={brand} table={brand} />; kind = 'ring'; }
  else if (Object.hasOwn(QUESTIONS, question ?? '')) { page = <RingQuestion key={question} slug={question} />; kind = 'ring'; }
  else if (/^\/ask\/[a-z2-9]{10}\/?$/.test(path)) { const a = path.split('/')[2]; page = <Ask key={a} id={a} />; kind = 'ring'; }
  else if (/^\/gifts\/?$/.test(path)) { page = later('Home'); kind = 'home'; }
  else if (m && catalogBySlug(m[1])) { page = later('Result', { k: m[1], entry: catalogBySlug(m[1]) }); kind = 'result'; }
  else if (path === '/how' || path === '/how/') { page = later('How'); kind = 'how'; }
  else if (/^\/local\/?$/.test(path)) { page = later('LocalIndex'); kind = 'local'; }
  else if (/^\/local\/[a-z0-9-]{1,60}\/?$/.test(path)) { const s = path.split('/')[2]; page = later('LocalResult', { k: s, slug: s }); kind = 'result'; }
  else if (/^\/seollal\/?$/.test(path)) { page = later('Seollal'); kind = 'seollal'; }
  else if (/^\/room\/[a-z2-9]{10}\/?$/.test(path)) { const r = path.split('/')[2]; page = later('Room', { k: r, id: r }); kind = 'room'; }
  else page = <NotFound />;
  return { page, kind, lazy };
}

export default function App({ initialPath }) {
  const path = usePath(initialPath);
  const { page, kind } = routeOf(path);

  const ring = ['ring', 'how', 'other'].includes(kind); // 계산 방법과 없는 주소도 반지 이야기가 먼저다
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
      <main id="main" tabIndex={-1}>{page}</main>
      <footer className="footer">
        <div className="footer-in">
          <p className="footer-src">
            출처: <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a>. 숫자는 AI 답변 속 언급 횟수이며, 품질이나 판매 순위가 아니에요.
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
