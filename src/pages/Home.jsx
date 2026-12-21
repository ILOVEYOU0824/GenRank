import { useEffect } from 'react';
import { CATALOG } from '../../lib/catalog.js';

export default function Home() {
  useEffect(() => { document.title = '선물 겹침 방지기 — 남들도 AI한테 추천받은 선물인지 확인'; }, []);
  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <h1 id="hero-title">그 선물, 남들도 <mark>AI한테 추천받았을지</mark> 몰라요</h1>
        <p>요즘은 다들 AI한테 선물을 물어봐요. AI들이 입을 모아 추천하는 브랜드일수록 받는 사람이 이미 받았을 확률이 커요. 사기 전에 확인해 보세요.</p>
        <ol className="steps">
          <li><b>1</b>선물 종류 고르기</li>
          <li><b>2</b>겹칠 만한 브랜드 확인</li>
          <li><b>3</b>덜 흔한 대안 찾기</li>
        </ol>
      </section>

      <section className="pick" aria-labelledby="pick-title">
        <h2 id="pick-title">어떤 선물을 고르고 있나요?</h2>
        <ul className="tags">
          {CATALOG.map((c) => (
            <li key={c.key}>
              <a className="tag" href={`/c/${c.slug}`}>
                <strong>{c.label}</strong>
                <span>{c.hint}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
