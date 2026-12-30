// 설 특집: 선물 종류마다 AI들이 같은 브랜드로 얼마나 몰리는지. 저장해 둔 GenRank.com 응답만으로 계산 (/api/overview)
import { useEffect, useState } from 'react';
import { genrankCategoryUrl, topLabels } from '../../lib/catalog.js';
import { focusOn, useApi, weekLabel, shortDate, eun } from '../lib.js';
import { IconRetry, IconOut, IconSeason, IconShield, IconGem, CatIcon } from '../icons.jsx';
import { ShareBar, useToast } from '../components/Share.jsx';
import Reveal from '../components/Reveal.jsx';

const SHOW = 6;

function KindRow({ k, S, n }) {
  return (
    <li className="ov-row">
      <a className="ov-go" href={`/c/${k.slug}`}>
        <span className="ov-n num" aria-hidden="true">{n}</span>
        <span className="ov-ico"><CatIcon k={k.slug} /></span>
        <span className="ov-main">
          <strong>{k.label}</strong>
          <span className="ov-sub">{k.top ? k.top.name : `AI ${S - 1}곳 이상이 꼽은 브랜드 ${k.most_on}개`}</span>
        </span>
      </a>
      <a className="ov-num" href={genrankCategoryUrl(k.key)} target="_blank" rel="noopener" aria-label={`${k.label}, AI ${S}곳 모두가 꼽은 브랜드 ${k.all_on}개. GenRank.com에서 보기 (새 창)`}><b className="num">{k.all_on}</b>개</a>
    </li>
  );
}

export default function Seollal() {
  useEffect(() => { document.title = '설 선물, AI 추천이 몰리는 종류는? | 빼 둔 반지'; }, []);
  const { status, data, error, retry } = useApi('/api/overview');
  const [all, setAll] = useState(false);
  const [toastNode, toast] = useToast();
  const kinds = data?.kinds ?? [];
  const S = data?.surfaces_total ?? 0;
  const most = kinds[0];
  const least = [...kinds].reverse();
  const zero = kinds.filter((k) => k.all_on === 0).length;
  const entry = most ? {
    slug: 'seollal', label: '설 선물', path: '/seollal', image: '/og/seollal.png',
    shareTitle: '설 선물, AI 추천이 몰리는 종류는?',
    shareText: '설 선물 고르기 전에, AI 추천이 한 브랜드로 몰리는 선물 종류인지 확인해 봐',
    shareDesc: `${most.label}${eun(most.label)} AI ${S}곳 모두가 꼽은 브랜드가 ${most.all_on}개예요. 출처: GenRank.com`,
  } : null;

  return (
    <>
      <header className="r-head">
        <span className="r-ico"><IconSeason /></span>
        <p className="eyebrow">설 특집</p>
        <h1>설 선물, AI 추천이 몰리는 종류는?</h1>
        {data ? <p className="meta">{weekLabel(data.week_start)} 측정 · 선물 종류 {kinds.length}개 비교</p> : null}
      </header>

      {status === 'loading' ? <div className="loading" aria-busy="true"><div className="sk sk-verdict" /></div> : null}
      {status === 'error' ? (
        <div className="oops" role="alert">
          <h2>{error.code === 'OFFLINE' ? '인터넷 연결이 끊겼어요.' : '비교 결과를 불러오지 못했어요.'}</h2>
          <p>조금 뒤에 다시 시도해 주세요.</p>
          <div className="btns"><button type="button" className="btn" onClick={retry}><IconRetry />다시 시도</button></div>
        </div>
      ) : null}

      {status === 'done' && data ? (
        <>
          {data.state === 'stale' ? <p className="notice" role="status">새 주 데이터를 아직 모으지 못해 <b>{weekLabel(data.week_start)}</b> 결과를 보여 드려요.</p> : null}
          {most ? (
            <section className="verdict" aria-label="결론">
              <p className="v-line">
                <span className="v-name">가장 몰리는 종류는 {topLabels(data.kinds)}.</span>{' '}
                <span className="v-of">AI {S}곳 모두가 꼽은 브랜드</span>{' '}
                <span className="v-num num">{most.all_on}개</span>
              </p>
              <p className="v-body">
                최근 4주 동안 AI {S}곳의 답변에 빠짐없이 나온 브랜드 수예요. 많을수록 어느 AI에게 물어도 나올 수 있는 브랜드가 여럿이에요.
                {' '}<a href={genrankCategoryUrl(most.key)} target="_blank" rel="noopener">GenRank.com에서 {most.label} 보기</a>.
                {zero ? ` 반대로 ${zero}개 종류는 AI ${S}곳 모두가 꼽은 브랜드가 하나도 없었어요.` : ''}
              </p>
              {entry ? <ShareBar entry={entry} toast={toast} /> : null}
            </section>
          ) : <p className="empty">아직 비교할 선물 종류가 모이지 않았어요. 잠시 뒤에 다시 와 주세요.</p>}

          {kinds.length ? (
            <>
              <section className="group g-safe" aria-labelledby="ov-most-h">
                <Reveal className="group-head">
                  <span className="badge-ico"><IconShield /></span>
                  <h2 id="ov-most-h">AI 추천이 몰리는 종류.</h2>
                  <p>오른쪽 숫자는 AI {S}곳 모두의 답에 나온 브랜드 수예요. 종류 아래 이름은 그 종류에서 가장 많이 나온 브랜드예요. 숫자를 누르면 GenRank.com의 그 종류가 열려요.</p>
                </Reveal>
                <ol className="ov-list">{(kinds.length > SHOW * 2 ? kinds.slice(0, SHOW) : kinds).map((k, i) => <KindRow key={k.slug} k={k} S={S} n={i + 1} />)}</ol>
              </section>

              {/* 종류가 적으면 두 목록이 겹치므로 위 목록 하나로 보여 준다 */}
              {kinds.length > SHOW * 2 ? (
              <section className="group g-hidden" aria-labelledby="ov-least-h">
                <Reveal className="group-head">
                  <span className="badge-ico"><IconGem /></span>
                  <h2 id="ov-least-h">덜 몰리는 종류.</h2>
                  <p>AI {S}곳 모두가 같이 꼽은 브랜드가 없거나 적은 종류예요. 그래도 한 브랜드가 답에 자주 나올 수는 있어서, 겹칠 가능성은 <a href="/gifts#pick">종류마다 따로 계산해요</a>. 종류 아래 이름은 그 종류에서 가장 많이 나온 브랜드예요.</p>
                </Reveal>
                <ol className="ov-list">{least.slice(0, SHOW).map((k) => <KindRow key={k.slug} k={k} S={S} n={kinds.indexOf(k) + 1} />)}</ol>
              </section>
              ) : null}

              {kinds.length > SHOW * 2 ? (
                <section className="group" aria-labelledby="ov-all-h">
                  <div className="group-head"><h2 id="ov-all-h">전체 {kinds.length}개 종류.</h2></div>
                  {all ? <ol className="ov-list">{kinds.map((k, i) => <KindRow key={k.slug} k={k} S={S} n={i + 1} />)}</ol>
                    : <div className="ov-more"><button type="button" className="btn ghost" onClick={() => { setAll(true); focusOn('ov-all-h'); }}>전체 순서 보기</button></div>}
                </section>
              ) : null}
            </>
          ) : null}

          <aside className="source" aria-label="데이터 출처">
            <p className="src">출처: <a href={data.attribution.url} target="_blank" rel="noopener">GenRank.com<IconOut /></a></p>
            <p>{weekLabel(data.week_start)} 측정. 종류마다 GenRank.com이 준 상위 브랜드(최대 50개)의 AI별 언급 수{kinds[0]?.window ? `(${shortDate(kinds[0].window.from_week)}~${shortDate(kinds[0].window.to_week)} 주, 4주 합계)` : ''}로 센 숫자예요. AI 답변 속 언급 기준이며 품질이나 판매 순위가 아니에요.</p>
            {data.waiting?.length ? <p>아직 이번 주 데이터를 모으지 못한 종류 {data.waiting.length}개({data.waiting.slice(0, 4).map((w) => w.label).join(', ')}{data.waiting.length > 4 ? ' 등' : ''})는 비교에서 빠졌어요.</p> : null}
            <p><a href="/how#seollal">계산 방법 보기</a></p>
          </aside>
        </>
      ) : null}
      {toastNode}
    </>
  );
}
