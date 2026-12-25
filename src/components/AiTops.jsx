// AI마다 1순위: 최근 4주 그 AI 답에 가장 많이 나온 브랜드. 데이터: /api/picks/{key}의 by_ai (matrix 개수 그대로)
import { genrankBrandUrl } from '../../lib/catalog.js';
import { eul } from '../lib.js';
import { Photo } from './Cards.jsx';
import { IconRank } from '../icons.jsx';
import Reveal from './Reveal.jsx';

export default function AiTops({ picks, imgs, label }) {
  const rows = (picks?.by_ai ?? []).filter((a) => a.brands.length);
  if (rows.length < 2) return null;
  const S = picks.by_ai.length;
  const firsts = new Set(rows.map((a) => a.brands[0].id));
  const one = firsts.size === 1 && rows.length === S && rows.every((a) => a.brands.length === 1);
  const lead = one ? rows[0].brands[0].name : null;
  return (
    <section className="group screen ai-tops" id="ai" aria-labelledby="ai-h">
      <Reveal className="group-head">
        <span className="badge-ico"><IconRank /></span>
        <h2 id="ai-h">{one ? 'AI 모두 같은 1순위.' : 'AI마다 1순위가 달라요.'}</h2>
        <p>{one
          ? `AI ${S}곳 모두 ${label} 질문에 ${lead}${eul(lead)} 가장 많이 꺼냈어요. 어느 AI에 물어봐도 같은 답이 나오기 쉬워요.`
          : `최근 4주 AI마다 ${label} 질문 답에 가장 많이 꺼낸 브랜드예요. 1순위가 ${firsts.size}가지로 갈렸어요.`}</p>
      </Reveal>
      <ul className="ai-grid">
        {rows.map((a) => {
          const b = a.brands[0];
          return (
            <li key={a.model_id} className="ai-tile">
              <span className="ai-name">{a.name}</span>
              <div className="ai-row">
                <Photo c={b} imgs={imgs} />
                <div className="ai-txt">
                  <b className="ai-brand">{a.brands.map((x, i) => <span key={x.id}>{i ? ', ' : ''}{x.slug ? <a href={genrankBrandUrl(x.slug)} target="_blank" rel="noopener">{x.name}<span className="sr-only"> (GenRank.com, 새 창)</span></a> : x.name}</span>)}</b>
                  <span className="ai-n">답 {a.trials}번 중 <b className="num">{a.mentions}번</b>{a.brands.length > 1 ? ' (같은 수)' : ''}</span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="q-note ai-note">{picks.window ? `${picks.window.from_week.slice(5).replace('-', '.')}~${picks.window.to_week.slice(5).replace('-', '.')} 주(4주) ` : ''}AI마다 같은 질문 묶음에 답한 횟수와, 그중 이 브랜드가 나온 횟수예요. 출처: <a href={picks.attribution.url} target="_blank" rel="noopener">GenRank.com</a></p>
    </section>
  );
}
