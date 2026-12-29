import { useEffect, useRef, useState } from 'react';
import { makeStory, GROUP_TEXT } from '../story.js';
import { IconShare, IconImage, IconKakao } from '../icons.jsx';
import { useKakao, kakaoFeed } from '../kakao.js';
import { shortDate } from '../lib.js';

export function useToast() {
  const [msg, setMsg] = useState('');
  useEffect(() => {
    if (!msg) return undefined;
    const t = setTimeout(() => setMsg(''), 2600);
    return () => clearTimeout(t);
  }, [msg]);
  const node = <p className="toast" role="status" aria-live="polite">{msg}</p>;
  return [node, setMsg];
}

export async function shareLink(entry, toast) {
  // 결과 화면 말고 다른 화면(동네 꽃집·설 특집)은 entry에 path·shareTitle·shareText를 넣어 보낸다
  const url = `${window.location.origin}${entry.path ?? `/c/${entry.slug}`}`;
  const title = entry.shareTitle ?? `${entry.label} 선물, 겹칠까?`;
  const text = entry.shareText ?? `${entry.label} 선물, 겹칠까? AI들이 입 모아 추천한 브랜드인지 사기 전에 확인해 봐`;
  if (navigator.share) {
    try { await navigator.share({ title, text, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    toast('링크를 복사했어요. 카톡에 붙여 넣어 보내세요');
  } catch {
    window.prompt('아래 링크를 복사해 주세요', url);
  }
}

export function ShareBar({ entry, onStory, toast, top, surfaces, week, storyId = null, storyLabel = "스토리 이미지", children = null }) {
  const kakao = useKakao();
  // 카카오 SDK가 준비됐으면 바로 공유 창을, 아니면 링크 보내기로
  function onKakao() {
    if (!kakao) { shareLink(entry, toast); return; }
    try {
      kakao.Share.sendDefault(kakaoFeed({ entry, top, surfaces, week: week ? shortDate(week) : null, origin: window.location.origin }));
    } catch {
      shareLink(entry, toast);
    }
  }
  return (
    <div className="share" aria-label="공유">
      <button type="button" className="btn kakao" onClick={onKakao}><IconKakao />카카오톡 공유</button>
      <button type="button" className="btn ghost" onClick={() => shareLink(entry, toast)}><IconShare />링크 보내기</button>
      {onStory ? <button type="button" className="btn ghost" onClick={() => onStory(storyId)}><IconImage />{storyLabel}</button> : null}
      {children}
    </div>
  );
}

/** 브랜드 하나를 골라 "내 선물 겹침 위험도" 이미지 만들기 */
export function StoryDialog({ open, initialId, onClose, entry, data, toast, brands = [] }) {
  const ref = useRef(null);
  const all = [
    ...data.safe.map((c) => ({ c, group: 'safe' })),
    ...data.rising.map((c) => ({ c, group: 'rising' })),
    ...data.hidden.map((c) => ({ c, group: 'hidden' })),
  ];
  // '내가 고른 브랜드'에서 고른 것: 세 묶음에 없으면 따로 넣는다
  const mine = brands.find((b) => b.id === initialId);
  if (mine && !all.some((x) => x.c.id === mine.id)) all.push({ c: mine, group: 'pick' });
  all.splice(0, all.length, ...all.filter((x) => x.c.coverage));
  const [pick, setPick] = useState(initialId ?? all[0]?.c.id);
  const [img, setImg] = useState({ url: null, blob: null, busy: false, error: null });

  useEffect(() => { if (open) setPick(initialId ?? all[0]?.c.id); }, [open, initialId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const chosen = all.find((x) => x.c.id === pick);
  // 화면의 '대신 이건 어때요?'와 같은 대안. 없으면 아는 사람만 아는 브랜드
  const same = brands.find((b) => b.id === pick)?.alternatives;
  const alts = (same?.length ? same : data.hidden.filter((h) => h.id !== pick)).slice(0, 2).map((h) => h.name);
  useEffect(() => {
    if (!open || !chosen) return undefined;
    let alive = true;
    let made = null;
    setImg((s) => ({ ...s, busy: true, error: null }));
    makeStory({
      label: entry.label, card: chosen.c, group: chosen.group, surfaces: data.surfaces, week: data.week_start,
      alternatives: alts,
      host: window.location.host,
    }).then((blob) => {
      if (!alive) return;
      made = URL.createObjectURL(blob);
      setImg({ url: made, blob, busy: false, error: null });
    }).catch(() => alive && setImg({ url: null, blob: null, busy: false, error: '이미지를 만들지 못했어요' }));
    return () => { alive = false; if (made) URL.revokeObjectURL(made); };
  }, [open, pick, alts.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps

  const fileName = `선물겹침-${entry.slug}-${chosen?.c.slug ?? 'story'}.png`;
  const file = img.blob ? new File([img.blob], fileName, { type: 'image/png' }) : null;
  const canShareFile = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));

  async function shareImage() {
    try { await navigator.share({ files: [file], title: '내 선물 겹침 위험도' }); } catch (e) { if (e.name !== 'AbortError') toast('공유하지 못했어요. 이미지 저장을 눌러 주세요'); }
  }

  return (
    <dialog ref={ref} className="sheet" aria-labelledby="story-title" onClose={onClose} onCancel={onClose}>
      <div className="sheet-head">
        <h2 id="story-title">내 선물 겹침 위험도</h2>
        <button type="button" className="x" onClick={onClose} aria-label="닫기">닫기</button>
      </div>
      <label className="picker" htmlFor="story-brand">어떤 걸 사려고 하나요?</label>
      <select id="story-brand" className="picker-select" value={pick ?? ''} onChange={(e) => setPick(e.target.value)}>
        {['pick', 'safe', 'rising', 'hidden'].filter((g) => all.some((x) => x.group === g)).map((g) => (
          <optgroup key={g} label={GROUP_TEXT[g]}>
            {all.filter((x) => x.group === g).map(({ c }) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </optgroup>
        ))}
      </select>
      <div className="story-preview" aria-busy={img.busy}>
        {img.url ? <img src={img.url} alt={`${chosen?.c.name} 겹침 위험도 이미지 미리보기`} width="1080" height="1920" /> : <div className="sk" style={{ aspectRatio: '9 / 16' }} />}
        {img.error ? <p className="empty">{img.error}</p> : null}
      </div>
      <div className="btns sheet-btns">
        {canShareFile ? <button type="button" className="btn" onClick={shareImage} disabled={!file}>인스타 등으로 공유</button> : null}
        {img.url
          ? <a className={`btn ${canShareFile ? 'ghost' : ''}`} href={img.url} download={fileName}>이미지 저장</a>
          : <button type="button" className="btn" disabled>이미지 만드는 중…</button>}
      </div>
      <p className="sheet-note">이미지에 출처(GenRank.com)와 측정 주가 함께 들어가요.</p>
    </dialog>
  );
}
