// 몇 명이면 겹칠까: 종류와 사람 수를 바꾸면 바로 다시 계산한다. 숫자·문구는 lib/home-html.js (첫 HTML과 같은 글자)
import { useState } from 'react';
import { CATALOG, GROUPS, catalogBySlug } from '../../lib/catalog.js';
import { PEOPLE } from '../../lib/odds.js';
import { featured, oddsLine, oddsResult, oddsSource } from '../../lib/home-html.js';
import { IconMinus, IconNext, IconPerson, IconPlus, IconRoom } from '../icons.jsx';
import RoomStart from './RoomStart.jsx';

export default function OddsTool({ home }) {
  const [slug, setSlug] = useState(null);
  const [n, setN] = useState(PEOPLE.base);
  const [changed, setChanged] = useState(false);
  const step = (to) => { if (!k || to < PEOPLE.min || to > PEOPLE.max) return; setN(to); setChanged(true); };
  const kinds = home?.kinds ?? [];
  const k = home ? kinds.find((x) => x.slug === slug) ?? featured(home, Date.now()) : null;
  const has = new Set(kinds.map((x) => x.slug));
  return (
    <>
      <div className="odds-card">
        <div className="odds-ctl">
          <div>
            <label htmlFor="odds-kind">선물 종류</label>
            {k ? (
              <select id="odds-kind" className="picker-select" value={k.slug} onChange={(e) => { setSlug(e.target.value); setChanged(true); }}>
                {GROUPS.map((g) => (
                  <optgroup key={g.id} label={g.label}>
                    {CATALOG.filter((c) => c.group === g.id && has.has(c.slug)).map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}
                  </optgroup>
                ))}
              </select>
            ) : <select id="odds-kind" className="picker-select" disabled data-slot="odds-kind"><option>불러오는 중</option></select>}
          </div>
          <div>
            <span className="odds-lb" id="odds-n">선물하는 사람</span>
            <div className="odds-step" role="group" aria-labelledby="odds-n">
              <button type="button" aria-label="한 명 줄이기" aria-disabled={!k || n <= PEOPLE.min} onClick={() => step(n - 1)}><IconMinus /></button>
              <output className="num" aria-live="off">{n}명</output>
              <button type="button" aria-label="한 명 늘리기" aria-disabled={!k || n >= PEOPLE.max} onClick={() => step(n + 1)}><IconPlus /></button>
            </div>
          </div>
        </div>
        <p className="sr-only" role="status">{changed && k ? oddsLine(k, n) : ''}</p>
        <div className="odds-people" aria-hidden="true">{Array.from({ length: PEOPLE.max }, (_, i) => <span key={i} className={i < n ? 'on' : ''}><IconPerson /></span>)}</div>
        {k ? <div className="odds-out" dangerouslySetInnerHTML={{ __html: oddsResult(k, n) }} />
          : <div className="odds-out" data-slot="odds"><div className="sk odds-sk" /></div>}
        <div className="btns odds-btns">
          {k ? <RoomStart entry={catalogBySlug(k.slug)} className="btn"><IconRoom />안 겹치게 방 만들기</RoomStart> : null}
          {k ? <a className="more" href={`/c/${k.slug}`} aria-label={`${k.label} 결과 보기`}>결과 보기<IconNext /></a> : null}
        </div>
      </div>
      {k ? <p className="odds-src" dangerouslySetInnerHTML={{ __html: oddsSource(home, k) }} /> : <p className="odds-src" data-slot="odds-src" />}
    </>
  );
}
