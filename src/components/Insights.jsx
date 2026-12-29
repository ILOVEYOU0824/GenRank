// 실제 질문(AI마다 답에 나온 이름)과 답이 인용한 출처. 둘 다 GenRank.com 데이터, 개수만 그대로 보여 준다
import { useState } from 'react';
import { genrankCategoryUrl, genrankQuestionUrl } from '../../lib/catalog.js';
import { shortDate, weekLabel, eun } from '../lib.js';
import { IconAsk, IconGlobe } from '../icons.jsx';
import Reveal from './Reveal.jsx';

const TOP_BRANDS = 3; // AI마다 앞 3개만 (나머지는 '외 N개'), 한 화면에 여섯 AI가 다 보이게

function Head({ id, icon, title, desc }) {
  return (
    <Reveal className="group-head">
      <span className="badge-ico">{icon}</span>
      <h2 id={`${id}-h`}>{title}</h2>
      <p>{desc}</p>
    </Reveal>
  );
}

// 결과 카드의 묶음: 질문 답에 나온 이름이 우리 카드 브랜드면 같은 색으로 표시
function groupOf(data) {
  const m = new Map();
  for (const g of ['safe', 'rising', 'hidden']) for (const c of data[g] ?? []) m.set(c.id, g);
  return m;
}
const GROUP_TEXT = { safe: '겹침 주의', rising: '뜨는 중', hidden: '아는 사람만' };

// 고른 질문에서 '몇 곳 답에 나왔나'를 말할 브랜드: 결론 브랜드가 나왔으면 그것, 아니면 가장 많이 나온 카드 브랜드
function headline(q, data, groups) {
  const count = (id) => q.answers.filter((a) => a.status === 'ok' && a.brands.some((b) => b.id === id)).length;
  const top = data.safe?.[0];
  if (top && count(top.id) > 0) return { name: top.name, n: count(top.id) };
  let best = null;
  for (const id of groups.keys()) {
    const n = count(id);
    if (n > 0 && (!best || n > best.n)) best = { name: [...data.safe, ...data.rising, ...data.hidden].find((c) => c.id === id).name, n };
  }
  return best;
}

export function AskedQuestions({ ins, data }) {
  const [i, setI] = useState(0);
  const qs = ins.questions ?? [];
  if (!qs.length) return null;
  const q = qs[Math.min(i, qs.length - 1)];
  const groups = groupOf(data);
  const head = headline(q, data, groups);
  return (
    <section className="group screen asked" id="asked" aria-labelledby="asked-h">
      <Head id="asked" icon={<IconAsk />} title="AI한테 실제로 물어봤어요."
        desc={`GenRank.com이 AI ${q.asked}곳에 똑같이 물어본 질문이에요. 답마다 앞 ${TOP_BRANDS}개 이름을 AI가 꼽은 순서대로 보여 줘요.`} />
      <div className="asked-body">
        {qs.length > 1 ? (
          <div className="seg qtabs" role="group" aria-label="질문 고르기">
            {qs.map((x, k) => (
              <button key={x.slug} type="button" aria-pressed={k === i} aria-label={`질문 ${k + 1}: ${x.text}`} onClick={() => setI(k)}>질문 {k + 1}</button>
            ))}
          </div>
        ) : null}
        <p className="q-text">&ldquo;{q.text}&rdquo;</p>
        {head ? (
          <p className="q-head"><b>{head.name}</b>{eun(head.name)} AI {q.asked}곳 중 <b className="num">{head.n}곳</b> 답에 나왔어요.</p>
        ) : <p className="q-head">이 질문의 답에는 아래 결과 카드 브랜드가 나오지 않았어요.</p>}
        <ul className="q-rows">
          {q.answers.map((a) => (
            <li key={a.model_id} className="q-row">
              <span className="q-ai"><span className="q-ai-n">{a.name}</span>{a.status === 'ok' && a.brands.length > TOP_BRANDS ? <span className="q-n"><span className="sr-only">, 이름 </span>{a.brands.length}개 중</span> : null}</span>
              {a.status !== 'ok' ? <span className="q-none">답 없음</span>
                : a.brands.length === 0 ? <span className="q-none">브랜드 이름 없이 답함</span>
                : (
                  <ol className="q-brands">
                    {a.brands.slice(0, TOP_BRANDS).map((b) => {
                      const g = groups.get(b.id);
                      return (
                        <li key={b.id} className={g ? `on g-${g}` : ''} title={b.name}>
                          {b.name}{g ? <span className="sr-only"> ({GROUP_TEXT[g]} 카드)</span> : null}
                        </li>
                      );
                    })}
                  </ol>
                )}
            </li>
          ))}
        </ul>
        <p className="q-legend">
          <span aria-hidden="true"><span className="dot g-safe" />겹침 주의 <span className="dot g-rising" />뜨는 중 <span className="dot g-hidden" />아는 사람만 카드 브랜드.</span>
          {' '}{shortDate(q.week_start)} 주 측정. 이름은 AI 답에 나온 그대로라 상품 이름일 때도 있어요. 출처: <a href={genrankQuestionUrl(q.slug)} target="_blank" rel="noopener">GenRank.com에서 이 질문 보기</a>
        </p>
      </div>
    </section>
  );
}

export function CitedSources({ ins, data }) {
  const [tab, setTab] = useState('sites');
  const c = ins.citations;
  if (!c || (!c.domains.length && !c.types.length)) return null;
  const names = new Map((data.surfaces ?? []).map((s) => [s.model_id, s.name]));
  // 설명 문장의 예시는 화면 첫 줄의 실제 숫자로
  const ex = (() => {
    for (const a of c.answers) {
      if (a.answers <= 0) continue;
      const t = c.types.map((x) => ({ label: x.label, n: x.by_model.find((m) => m.model_id === a.model_id)?.responses ?? 0 }))
        .filter((x) => x.n > 0).sort((x, y) => y.n - x.n)[0];
      if (t) return { ...t, of: a.answers };
    }
    return null;
  })();
  return (
    <section className="group screen sources" id="sources" aria-labelledby="sources-h">
      <Head id="sources" icon={<IconGlobe />} title="AI가 보고 답한 곳."
        desc="이 선물 종류 질문에 답하면서 AI들이 출처로 단 사이트예요. 같은 글을 보고 답했다면 추천도 비슷해지기 쉬워요." />
      {c.domains.length ? (
        <div className="seg src-tabs" role="group" aria-label="출처 보기">
          <button type="button" aria-pressed={tab === 'sites'} onClick={() => setTab('sites')}>많이 인용된 사이트</button>
          <button type="button" aria-pressed={tab === 'ai'} onClick={() => setTab('ai')}>AI마다 많이 본 곳</button>
        </div>
      ) : null}
      <div className="src-body">
        {c.domains.length ? (
          <div className={`src-card${tab === 'sites' ? '' : ' is-off'}`}>
            <h3>가장 많이 인용된 사이트</h3>
            <ol className="src-domains">
              {c.domains.slice(0, 6).map((d) => (
                <li key={d.domain}>
                  <span className="d-name" title={d.domain}>{d.domain}</span>
                  <span className="d-type">{d.label}</span>
                  <span className="d-n"><b className="num">{d.responses}</b>개 답 · AI {d.models}곳</span>
                </li>
              ))}
            </ol>
            <p className="q-note">{weekLabel(c.week_start)}에 이 선물 종류 질문에 나온 답 {c.answers_total}개 중에서 센 수예요. 출처: <a href={genrankCategoryUrl(data.category.key)} target="_blank" rel="noopener">GenRank.com</a></p>
          </div>
        ) : null}
        <div className={`src-card${tab === 'ai' || !c.domains.length ? '' : ' is-off'}`}>
          <h3>AI마다 많이 본 곳</h3>
          <ul className="src-ai">
            {c.answers.filter((a) => a.answers > 0).map((a) => {
              const top = c.types
                .map((t) => ({ label: t.label, n: t.by_model.find((m) => m.model_id === a.model_id)?.responses ?? 0 }))
                .filter((t) => t.n > 0).sort((x, y) => y.n - x.n).slice(0, 2);
              return (
                <li key={a.model_id}>
                  <span className="q-ai">{names.get(a.model_id) ?? a.model_id}</span>
                  <span className="src-top">
                    {top.length ? top.map((t) => <span key={t.label}>{t.label} <b className="num">{t.n}</b>/{a.answers}</span>) : <span>출처 없음</span>}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="q-note">{ex ? <>&lsquo;{ex.label} {ex.n}/{ex.of}&rsquo;은 그 AI의 답 {ex.of}개 중 {ex.n}개가 &lsquo;{ex.label}&rsquo; 유형을 인용했다는 뜻이에요. </> : null}{shortDate(c.week_start)} 주 기준.</p>
        </div>
      </div>
    </section>
  );
}
