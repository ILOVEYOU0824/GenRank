// 첫 화면: 고민 중인 선물을 직접 적으면 GenRank.com 상품 카테고리를 찾아 준다
import { useRef, useState } from 'react';
import { getJSON } from '../lib.js';
import { IconSearch, IconNext } from '../icons.jsx';

const EXAMPLES = ['무선 이어폰', '안마기', '텀블러', '다이어리', '골프'];

/** 결과 화면이 이름을 바로 보여 줄 수 있게 잠깐 기억 (공유 링크로 들어오면 서버 응답에서 채움) */
export const rememberLabel = (key, label) => { try { sessionStorage.setItem(`cat:${key}`, label); } catch { /* 저장 못 해도 괜찮음 */ } };

export default function GiftSearch() {
  const [q, setQ] = useState('');
  const [st, setSt] = useState({ status: 'idle' });
  const seq = useRef(0);

  async function run(text) {
    const query = text.trim();
    if (!query) { setSt({ status: 'idle' }); return; }
    const my = ++seq.current;
    setSt({ status: 'loading', query });
    try {
      const data = await getJSON(`/api/search?q=${encodeURIComponent(query)}`);
      if (my === seq.current) setSt({ status: 'done', query, data });
    } catch (e) {
      if (my === seq.current) setSt({ status: 'error', query, error: e });
    }
  }
  const onSubmit = (e) => { e.preventDefault(); run(q); };
  const pick = (t) => { setQ(t); run(t); };

  return (
    <div className="gsearch">
      <form className="gs-form" role="search" onSubmit={onSubmit}>
        <label htmlFor="gs-q" className="gs-label">고민 중인 선물이나 브랜드를 적어 보세요</label>
        <div className="gs-row">
          <input id="gs-q" type="search" inputMode="search" enterKeyHint="search" autoComplete="off" maxLength={30}
            value={q} onChange={(e) => setQ(e.target.value)} placeholder="예: 무선 이어폰, 배달의민족" aria-describedby="gs-help" />
          <button type="submit" className="gs-go" aria-label="선물 종류 찾기"><IconSearch /></button>
        </div>
        <p id="gs-help" className="gs-help">선물 종류나 브랜드 이름으로 GenRank.com에서 찾아요.</p>
      </form>

      {st.status === 'idle' ? (
        <ul className="gs-examples" aria-label="예시">
          {EXAMPLES.map((t) => <li key={t}><button type="button" onClick={() => pick(t)}>{t}</button></li>)}
        </ul>
      ) : null}

      <div className="gs-out" aria-live="polite" aria-busy={st.status === 'loading'}>
        {st.status === 'loading' ? <p className="gs-msg">&lsquo;{st.query}&rsquo; 찾는 중이에요.</p> : null}
        {st.status === 'error' ? <p className="gs-msg">지금은 찾지 못했어요. 조금 뒤에 다시 해 보거나 아래 선물 중에서 골라 주세요.</p> : null}
        {st.status === 'done' ? <Results query={st.query} data={st.data} /> : null}
      </div>
    </div>
  );
}

function Results({ query, data }) {
  if (!data.items.length) {
    const msg = data.reason === 'DAILY_CAP'
      ? '오늘은 새로 찾을 수 있는 횟수를 다 썼어요. 아래 준비된 선물은 지금도 볼 수 있어요.'
      : `‘${query}’에 맞는 선물 종류를 GenRank.com에서 찾지 못했어요. 더 넓은 말(예: 이어폰 → 오디오)로 찾아보거나 아래 선물 중에서 골라 주세요.`;
    return <p className="gs-msg">{msg}</p>;
  }
  return (
    <>
      <p className="gs-msg">{data.source === 'brand' ? `‘${data.items[0].brand.name}’이(가) 들어 있는 선물 종류예요. 누르면 이 브랜드가 얼마나 흔한지 보여 드려요.` : data.source === 'search' ? `‘${query}’ 관련 질문이 있는 선물 종류예요.` : `‘${query}’에 맞는 선물 종류예요.`}</p>
      <ul className="gs-list">
        {data.items.map((c) => (
          <li key={c.key}>
            <a href={c.href} onClick={() => rememberLabel(c.key, c.label)}>
              <span className="gs-name">{c.label}</span>
              {c.brand || c.parent ? <span className="gs-sub">{[c.brand && c.brand.name !== data.items[0].brand?.name ? c.brand.name : null, c.parent, c.brands ? `브랜드 ${c.brands.toLocaleString('ko-KR')}개` : null].filter(Boolean).join(', ')}</span> : null}
              <IconNext />
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}
