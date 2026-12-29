// 선물 방 만들기. 첫 화면에서는 바로 적는 칸(RoomForm), 다른 곳에서는 버튼 + 아래에서 올라오는 시트. 여럿이 각자 선물을 살 때 겹치지 않게
import { useEffect, useRef, useState } from 'react';
import { go, postJSON } from '../lib.js';
import { CATALOG } from '../../lib/catalog.js';
import { IconRoom } from '../icons.jsx';

/** entry: 방을 열었을 때 처음 보여 줄 종류 (방 안에서 모든 종류를 고를 수 있다) */
export function RoomForm({ entry, id, label, className = 'rs-form', onMade }) {
  const [title, setTitle] = useState('');
  const [st, setSt] = useState({ busy: false, error: null });
  async function make(e) {
    e.preventDefault();
    if (st.busy) return;
    setSt({ busy: true, error: null });
    try {
      const { id: room } = await postJSON('/api/room', { key: (entry ?? CATALOG[0]).key, title: title.trim() });
      onMade?.();
      go(`/room/${room}`);
    } catch (err) {
      setSt({ busy: false, error: err.message });
    }
  }
  return (
    <form className={className} onSubmit={make}>
      <label htmlFor={id}>{label ?? '방 이름'} <span className="opt">(적지 않아도 돼요)</span></label>
      <input id={id} className="pick-q" maxLength={20} placeholder="예: 민지 생일" value={title} onChange={(e) => setTitle(e.target.value)} autoComplete="off" />
      <button className="btn" type="submit" aria-disabled={st.busy}>{st.busy ? '만드는 중' : '선물 방 만들기'}</button>
      {st.error ? <p className="form-err" role="alert">{st.error}</p> : null}
    </form>
  );
}

export default function RoomStart({ entry, className = 'btn ghost', children }) {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <>
      <button type="button" className={className} aria-haspopup="dialog" onClick={() => setOpen(true)}>{children ?? <><IconRoom />선물 방</>}</button>
      <dialog ref={ref} className="sheet room-sheet" aria-labelledby="rs-h" onClose={() => setOpen(false)} onCancel={() => setOpen(false)}>
        <div className="sheet-head">
          <h2 id="rs-h">함께 고르는 선물 방</h2>
          <button type="button" className="x" onClick={() => setOpen(false)}>닫기</button>
        </div>
        <p className="rs-sub">여럿이 각자 선물한다면, 방을 만들어 단톡방에 보내세요. 누가 뭘 골랐는지 보여서 같은 선물을 두 번 사지 않아요. 친구마다 {entry.label} 말고 다른 종류를 골라도 돼요.</p>
        <RoomForm entry={entry} id="rs-title" onMade={() => setOpen(false)} />
        <p className="sheet-note">방에는 방 이름, 별명, 고른 브랜드를 저장하고, 30일이 지나면 아무도 볼 수 없어요.</p>
      </dialog>
    </>
  );
}
