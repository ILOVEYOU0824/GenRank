// 받은 AI 답 붙여 넣기. 읽는 일은 lib/paste.js가 이 기기에서 한다. 글은 보내지도 저장하지도 않는다
import { useDeferredValue, useMemo } from 'react';
import { canSample, pastedBlock, readPasted, sampleText } from '../../lib/paste.js';

/** pick: 재기 전에 호수를 미는 칸, rest: 붙여 넣은 답이 없을 때 보여 줄 이번 주 반지. 잰 뒤에는 둘 다 없다(결과가 바로 위에 있다) */
export default function PasteAnswer({ s, data, value, onChange, pick = null, rest = '', children = null }) {
  const { text, sample } = value;
  const late = useDeferredValue(text);
  const html = useMemo(() => pastedBlock(late, s, data, sample), [late, s.mm, data, sample]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = useMemo(() => (late.trim() ? readPasted(late, s).ids.length : null), [late, s.mm]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="r-sec r-paste" id="answer" aria-labelledby="ps-h">
      <h2 id="ps-h" className="sec-title" tabIndex={-1}>AI가 추천한 반지, 몇으로 주문할까요?</h2>
      <p className="r-sub" id="ps-how">같은 손가락이라도 반지마다 숫자가 달라요. ChatGPT 같은 곳에서 받은 답을 붙여 넣으면 그 답의 반지로 보여 줘요.</p>
      <textarea className="ps-in" rows={3} maxLength={20000} value={text} aria-labelledby="ps-h" aria-describedby="ps-how" placeholder="받은 답을 여기에 붙여 넣으세요" onChange={(e) => onChange({ text: e.target.value, sample: false })} />
      <div className="ps-do">
        {text ? <button type="button" className="linkish" onClick={() => onChange({ text: '', sample: false })}>지우기</button> : canSample(data) ? <button type="button" className="linkish" onClick={() => onChange({ text: sampleText(data), sample: true })}>이번 주 AI 답으로 해 보기</button> : null}
        <span>글은 이 기기에서만 읽어요.</span>
      </div>
      <p className="sr-only" role="status">{n === null ? '' : n ? `반지 ${n}개를 찾았어요.` : '아는 반지 이름을 찾지 못했어요.'}</p>
      {pick || (html ? <h3 className="r-h3 ps-out num">{s.ho}호라면</h3> : null)}
      <div className="ps-out" data-slot={pick ? 'order' : undefined} dangerouslySetInnerHTML={{ __html: html || rest }} />
      {children}
    </section>
  );
}
