// 첫 화면 선물 고르기: 분야 칩으로 거르고, 분야마다 한 줄씩 넘겨 보는 타일
import { useState } from 'react';
import { CATALOG, GROUPS } from '../../lib/catalog.js';
import { CatIcon } from '../icons.jsx';

const byGroup = GROUPS.map((g) => ({ ...g, items: CATALOG.filter((c) => c.group === g.id) })).filter((g) => g.items.length);

function Tile({ c }) {
  return (
    <li>
      <a className="ktile" href={`/c/${c.slug}`}>
        <span className="ktile-ico"><CatIcon k={c.slug} /></span>
        <strong>{c.label}</strong>
        <span className="ktile-hint">{c.hint}</span>
      </a>
    </li>
  );
}

export default function GiftPicker() {
  const [sel, setSel] = useState('all');
  const shown = sel === 'all' ? byGroup : byGroup.filter((g) => g.id === sel);
  return (
    <div className="picker-wrap">
      <div className="seg" role="group" aria-label="분야 고르기">
        <button type="button" aria-pressed={sel === 'all'} onClick={() => setSel('all')}>전체 <span className="seg-n">{CATALOG.length}</span></button>
        {byGroup.map((g) => (
          <button key={g.id} type="button" aria-pressed={sel === g.id} onClick={() => setSel(g.id)}>{g.label}</button>
        ))}
      </div>

      {shown.map((g) => (
        <section key={g.id} className={`krow${sel === 'all' ? '' : ' is-one'}`} aria-labelledby={`krow-${g.id}`}>
          <h3 id={`krow-${g.id}`}>{g.label}<span>{g.items.length}</span></h3>
          <ul className="ktiles">
            {g.items.map((c) => <Tile key={c.key} c={c} />)}
          </ul>
        </section>
      ))}
    </div>
  );
}
