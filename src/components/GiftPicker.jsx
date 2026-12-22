// 첫 화면 선물 고르기: 분야 칩을 누르면 그 분야 타일만 한 화면에 보인다 (옆으로 넘기는 줄 없음)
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
  const [sel, setSel] = useState(byGroup[0].id);
  const g = byGroup.find((x) => x.id === sel) ?? byGroup[0];
  return (
    <div className="picker-wrap">
      <div className="seg" role="group" aria-label={`분야 고르기, 모두 ${CATALOG.length}종류`}>
        {byGroup.map((x) => (
          <button key={x.id} type="button" aria-pressed={sel === x.id} onClick={() => setSel(x.id)}>
            {x.label} <span className="seg-n">{x.items.length}</span>
          </button>
        ))}
      </div>
      <ul className="ktiles" key={g.id} style={{ '--cols': g.items.length % 4 === 0 ? 4 : g.items.length === 5 ? 5 : 3 }} aria-label={`${g.label} 선물 ${g.items.length}종류`}>
        {g.items.map((c) => <Tile key={c.key} c={c} />)}
      </ul>
    </div>
  );
}
