// 선물 방 만들기 버튼 + 아래에서 올라오는 시트. 여럿이 각자 선물을 살 때 겹치지 않게
// 결과 화면에서는 공유 버튼 옆(entry = 보고 있던 종류), 첫 화면에서는 큰 카드(entry 없음, children = 카드 내용)
import { useEffect, useRef, useState } from 'react';
import { go, postJSON } from '../lib.js';
import { CATALOG } from '../../lib/catalog.js';
import { IconRoom } from '../icons.jsx';

export default function RoomStart({ entry, className = 'btn ghost', children }) {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [st, setSt] = useState({ busy: false, error: null });
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  async function make(e) {
    e.preventDefault();
    setSt({ busy: true, error: null });
    try {
      const { id } = await postJSON('/api/room', { key: (entry ?? CATALOG[0]).key, title: title.trim() });
      setOpen(false);
      go(`/room/${id}`);
    } catch (err) {
      setSt({ busy: false, error: err.message });
    }
  }
  return (
    <>
      <button type="button" className={className} aria-haspopup="dialog" onClick={() => setOpen(true)}>{children ?? <><IconRoom />선물 방</>}</button>
      <dialog ref={ref} className="sheet room-sheet" aria-labelledby="rs-h" onClose={() => setOpen(false)} onCancel={() => setOpen(false)}>
        <div className="sheet-head">
          <h2 id="rs-h">함께 고르는 선물 방</h2>
          <button type="button" className="x" onClick={() => setOpen(false)}>닫기</button>
        </div>
        <p className="rs-sub">여럿이 각자 선물한다면, 방을 만들어 단톡방에 보내세요. 누가 뭘 골랐는지 보여서 같은 선물을 두 번 사지 않아요. {entry ? `친구마다 ${entry.label} 말고 다른 종류를 골라도 돼요.` : `선물 종류 ${CATALOG.length}개 가운데서 각자 고를 수 있어요.`}</p>
        <form className="rs-form" onSubmit={make}>
          <label htmlFor="rs-title">방 이름 <span className="opt">(적지 않아도 돼요)</span></label>
          <input id="rs-title" className="pick-q" maxLength={20} placeholder="예: 민지 생일" value={title} onChange={(e) => setTitle(e.target.value)} autoComplete="off" />
          {st.error ? <p className="form-err" role="alert">{st.error}</p> : null}
          <button className="btn" type="submit" disabled={st.busy}>{st.busy ? '만드는 중' : '방 만들기'}</button>
        </form>
        <p className="sheet-note">방에는 방 이름, 별명, 고른 브랜드만 저장하고 30일 뒤 지워요.</p>
      </dialog>
    </>
  );
}
