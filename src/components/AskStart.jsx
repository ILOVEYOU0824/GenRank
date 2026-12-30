// 친구에게 부탁하는 링크 만들기·보내기. 미리보기 글에는 반지라는 말을 넣지 않는다
import { useEffect, useRef, useState } from 'react';
import { postJSON, roomToken } from '../lib.js';
import { addAsk } from '../ring-store.js';
import { shareOrigin, useKakao } from '../kakao.js';
import { IconKakao, IconShare } from '../icons.jsx';

export function SendAsk({ id, toast }) {
  const kakao = useKakao();
  const text = '잠깐 하나만 도와줘. 1분이면 돼';
  async function link() {
    const url = `${window.location.origin}/ask/${id}`;
    if (navigator.share) { try { await navigator.share({ text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(`${text}\n${url}`); toast('링크를 복사했어요. 친구에게 보내세요'); } catch { window.prompt('아래 링크를 복사해 주세요', url); }
  }
  function talk() {
    const url = `${shareOrigin(window.location.origin)}/ask/${id}`;
    try { kakao.Share.sendDefault({ objectType: 'text', text, link: { mobileWebUrl: url, webUrl: url }, buttonTitle: '열어 보기' }); } catch { link(); }
  }
  return (
    <div className="btns">
      {kakao ? <button type="button" className="btn kakao" onClick={talk}><IconKakao />카카오톡으로 보내기</button> : null}
      <button type="button" className="btn ghost" onClick={link}><IconShare />링크 보내기</button>
    </div>
  );
}

export default function AskStart({ toast, asks, onMade }) {
  const [st, setSt] = useState({ id: null, busy: false, error: null });
  const made = useRef(null);
  useEffect(() => { if (st.id) made.current?.focus(); }, [st.id]); // 누른 단추가 사라지므로
  async function make() {
    if (st.busy) return;
    // 만든 사람을 알아보는 표를 저장하지 못하면, 친구가 재 줘도 결과를 볼 수 없다
    if (!roomToken()) { setSt({ id: null, busy: false, error: '이 브라우저는 저장이 막혀 있어서 친구가 재 줘도 호수를 볼 수 없어요. 다른 브라우저에서 만들어 주세요.' }); return; }
    setSt({ id: null, busy: true, error: null });
    try {
      const { id } = await postJSON('/api/ask', { token: roomToken() });
      const loose = !addAsk(id); // 목록에 못 적었어도 만든 링크는 보여 준다
      onMade();
      setSt({ id, loose, busy: false, error: null });
    } catch (e) { setSt({ id: null, busy: false, error: e.message }); }
  }
  if (st.id && (st.loose || asks.some((a) => a.id === st.id))) return <><p className="ask-made" ref={made} tabIndex={-1}>링크를 만들었어요. 친구가 재면 <a href={`/ask/${st.id}`}>이 화면</a>에 호수가 떠요. 지금 이 브라우저에서 열어야 보여요.</p><SendAsk id={st.id} toast={toast} /></>;
  return (
    <>
      <div className="btns"><button type="button" className="btn" onClick={make} aria-disabled={st.busy}>{st.busy ? '만드는 중' : '부탁 링크 만들기'}</button></div>
      {st.error ? <p className="form-err" role="alert">{st.error}</p> : null}
    </>
  );
}
