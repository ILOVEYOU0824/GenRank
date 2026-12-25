// 가리기: 누가 다가오면 평범한 장보기 메모로 덮는다. 두 번 누르거나 Esc로 돌아온다
import { useEffect, useRef } from 'react';

export default function Cover({ onBack }) {
  const ref = useRef(null);
  useEffect(() => {
    const before = document.title;
    document.title = '메모';
    const d = ref.current;
    d.showModal();
    return () => { document.title = before; };
  }, []);
  return (
    <dialog ref={ref} className="cover" onClose={onBack} onDoubleClick={() => ref.current.close()} aria-label="메모. 두 번 누르면 돌아갑니다">
      <h2>장보기</h2>
      <ul><li>우유</li><li>계란 한 판</li><li>대파</li><li>세탁 세제</li><li>휴지</li></ul>
      <button type="button" onClick={() => ref.current.close()} aria-label="돌아가기">완료</button>
    </dialog>
  );
}
