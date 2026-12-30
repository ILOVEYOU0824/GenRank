// 우리 동네 꽃집: "{지역} 꽃집 추천해 줘"를 AI들에게 물었을 때 같은 꽃집으로 몰리는지 (GenRank.com 지역 지수)
// /local          지역 고르기
// /local/{slug}   그 지역 결과
import { useEffect, useState } from 'react';
import { useApi, weekLabel, shortDate, eun, RISK_TEXT, overlapLevel } from '../lib.js';
import { IconBack, IconRetry, IconOut, IconFlower, IconPin } from '../icons.jsx';
import { ShareBar, useToast } from '../components/Share.jsx';
import Reveal from '../components/Reveal.jsx';

const TOP_IN_ANSWER = 5;
const mapUrl = (name, region) => `https://map.naver.com/p/search/${encodeURIComponent(`${region} ${name}`)}`;

function ErrorBox({ error, retry, back = true }) {
  const notFound = error.code === 'UNKNOWN_REGION';
  const title = error.code === 'OFFLINE' ? '인터넷 연결이 끊겼어요.' : notFound ? '꽃집 데이터가 없는 지역이에요.' : error.code === 'MEASURING' ? '새 주를 측정하고 있어요.' : '데이터를 불러오지 못했어요.';
  return (
    <div className="oops" role="alert">
      <h2>{title}</h2>
      <p>{notFound ? 'GenRank.com이 측정하고 공개한 지역만 볼 수 있어요.' : error.code === 'MEASURING' ? '아직 답이 다 모이지 않았어요. 내일 다시 열어 주세요.' : '조금 뒤에 다시 시도해 주세요.'}</p>
      <div className="btns">
        {notFound ? null : <button type="button" className="btn" onClick={retry}><IconRetry />다시 시도</button>}
        {back ? <a className={`btn${notFound ? '' : ' ghost'}`} href="/local">다른 지역 보기</a> : null}
      </div>
    </div>
  );
}

/** 지역 고르기 (첫 화면 소개 칸과 /local에서 같이 씀) */
export function RegionPicker({ compact = false, slug = null }) {
  const { status, data, error, retry } = useApi('/api/local');
  const [sido, setSido] = useState(null); // 고르기 전에는 지금 보는 지역의 시·도
  if (status === 'loading') return <div className="sk" style={{ height: compact ? 120 : 220 }} aria-hidden="true" />;
  if (status === 'error') return <ErrorBox error={error} retry={retry} back={false} />;
  const groups = data.groups;
  const cur = groups.find((g) => (sido ? g.sido === sido : g.items.some((r) => r.slug === slug))) ?? groups[0];
  return (
    <div className="lpick">
      <div className="seg" role="group" aria-label="시·도 고르기">
        {groups.map((g) => (
          <button key={g.sido} type="button" aria-pressed={g.sido === cur.sido} onClick={() => setSido(g.sido)}>{g.sido} <span className="seg-n">{g.items.length}</span></button>
        ))}
      </div>
      <ul className="lregions" aria-label={`${cur.sido} 지역`}>
        {cur.items.map((r) => <li key={r.slug}><a href={`/local/${r.slug}`}><IconPin />{r.level === 'sido' ? `${r.sido} 전체` : r.name}</a></li>)}
      </ul>
      {compact ? null : <p className="lpick-note">GenRank.com이 꽃집을 측정하고 공개한 {data.count}개 지역이에요. {weekLabel(data.week)} 기준.</p>}
    </div>
  );
}

export function LocalIndex() {
  useEffect(() => { document.title = '우리 동네 꽃집, 겹칠까? | 빼 둔 반지'; }, []);
  return (
    <>
      <header className="r-head">
        <span className="r-ico"><IconFlower /></span>
        <p className="eyebrow">꽃 선물</p>
        <h1>우리 동네 꽃집, 겹칠까?</h1>
        <p className="meta">&ldquo;강남 꽃집 추천해 줘&rdquo;처럼 AI한테 물으면, AI들이 같은 꽃집을 꼽는지 보여 드려요.</p>
      </header>
      <section className="lwrap" aria-label="지역 고르기"><RegionPicker /></section>
      <aside className="source" aria-label="데이터 출처">
        <p className="src">출처: <a href="https://www.genrank.com/ko-kr/c/services-events-florists" target="_blank" rel="noopener">GenRank.com<IconOut /></a></p>
        <p>GenRank.com 지역 지수에서 지역마다 따로 물어본 꽃집 질문의 답을 그대로 센 결과예요. 꽃집의 품질이나 가격을 평가한 게 아니에요.</p>
      </aside>
    </>
  );
}

export function LocalResult({ slug }) {
  const { status, data, error, retry, slow } = useApi(`/api/local/${slug}`);
  const [toastNode, toast] = useToast();
  const region = data?.region;
  useEffect(() => { document.title = `${region ? `${region.label} 꽃집` : '우리 동네 꽃집'}, 겹칠까? | 빼 둔 반지`; }, [region]);

  const S = data?.surfaces?.length ?? 0;
  const top = data?.shops?.[0];
  const half = Math.ceil(S / 2);
  const listed = data ? data.shops.filter((s) => s.surfaces_on >= half).length : 0;
  const cut = data ? data.shops_total > data.shops.length : false;
  const crowded = data?.crowded ?? listed;
  // 예전에 저장된 결과에는 센 수가 없다. 보이는 목록이 모두 해당하면 '이상'이라고만 말한다
  const atLeast = data?.crowded == null && cut && listed === data?.shops.length ? ' 이상' : '';
  const leaders = new Set((data?.shops ?? []).filter((s) => s.surfaces_on >= half).map((s) => s.id));
  const entry = region && top ? {
    slug: 'local', label: `${region.label} 꽃집`, path: `/local/${slug}`, image: '/og/local.png',
    shareTitle: `${region.label} 꽃집, 겹칠까?`,
    shareText: `${region.label} 꽃집, AI들이 다 같은 데 추천할까? 꽃 사기 전에 확인해 봐`,
    shareDesc: `${top.name}, 최근 4주 AI ${S}곳 중 ${top.surfaces_on}곳 답변에 나왔어요. 출처: GenRank.com`,
  } : null;

  return (
    <>
      <nav className="lnav" aria-label="꽃집 바로가기">
        <div className="lnav-in">
          <a className="lnav-title" href="/local" aria-label="다른 지역 고르기"><IconBack />{region ? region.label : '동네 꽃집'}</a>
          {status === 'done' ? <div className="lnav-links"><a href="#shops">꽃집</a><a href="#answers">AI별 답</a></div> : null}
        </div>
      </nav>

      <header className="r-head">
        <span className="r-ico"><IconFlower /></span>
        <p className="eyebrow">우리 동네 꽃집</p>
        <h1>{region ? `${region.label} 꽃집, 겹칠까?` : '동네 꽃집, 겹칠까?'}</h1>
        {data ? <p className="meta">{weekLabel(data.week_start)} 측정 · AI 서비스 {S}곳 · 4주 동안 나온 꽃집 이름 {data.shops_total}개</p> : null}
      </header>

      {status === 'loading' ? (
        <div className="loading" aria-busy="true" aria-live="polite">
          <p className="loading-msg">{slow ? '처음 불러오는 지역이라 몇 초 걸려요.' : 'AI 답변 속 꽃집을 세는 중이에요.'}</p>
          <div className="sk sk-verdict" />
        </div>
      ) : null}
      {status === 'error' ? <ErrorBox error={error} retry={retry} /> : null}

      {status === 'done' && data ? (
        <>
          {data.state === 'stale' ? <p className="notice" role="status">새 주 결과를 아직 준비하지 못해 <b>{weekLabel(data.week_start)}</b> 결과를 보여 드려요.</p> : null}
          <section className="verdict" aria-label="결론">
            {top ? (
              <>
                <p className="v-line">
                  <span className="v-name">{top.name}{eun(top.name)}</span>{' '}
                  <span className="v-of">최근 4주 AI {S}곳 중</span>{' '}
                  <span className="v-num num">{top.surfaces_on}곳</span>{' '}
                  <span className="v-tail">답변에 나왔어요.</span>
                </p>
                <p className="v-body">
                  AI {S}곳이 4주 동안 꼽은 {region.name} 꽃집 이름은 모두 {data.shops_total}개예요.
                  {crowded ? ` 그중 AI ${half}곳 이상이 함께 꼽은 곳은 ${crowded}곳${atLeast}이에요. 이런 곳은 남들도 AI 추천을 보고 갈 가능성이 커요.` : ` AI ${half}곳 이상이 함께 꼽은 꽃집은 없어서, 겹칠 걱정이 덜한 지역이에요.`}
                </p>
              </>
            ) : <p className="v-line"><span className="v-name">아직 AI 답변에 나온 꽃집이 없어요.</span></p>}
            <p className="v-src">출처: <a href={data.attribution.url} target="_blank" rel="noopener">GenRank.com {region.name} 꽃집</a>, {weekLabel(data.week_start)} 측정</p>
            {entry ? <ShareBar entry={entry} toast={toast} /> : null}
          </section>

          {data.shops.length ? (
            <section className="group g-safe" id="shops" aria-labelledby="shops-h">
              <Reveal className="group-head">
                <span className="badge-ico"><IconFlower /></span>
                <h2 id="shops-h">AI들이 꼽은 꽃집.</h2>
                <p>최근 4주 동안 AI {S}곳 중 몇 곳의 답에 한 번 이상 나왔는지 순서예요. 같으면 언급 수가 많은 순이에요.{cut ? ` ${data.shops_total}개 중 앞 ${data.shops.length}개만 보여 드려요.` : ''}</p>
                <p className="v-src">출처: <a href={data.attribution.url} target="_blank" rel="noopener">GenRank.com {region.name} 꽃집</a>, {weekLabel(data.week_start)}까지 4주</p>
              </Reveal>
              <ol className="lshops">
                {data.shops.map((s) => {
                  const lv = overlapLevel({ surfaces_on: s.surfaces_on, surfaces_total: s.surfaces_total });
                  return (
                    <li key={s.id} className="lshop">
                      <div className="lshop-top">
                        <h3>{s.name}</h3>
                        {lv ? <span className={`risk ${lv}`}>{RISK_TEXT[lv]}</span> : null}
                      </div>
                      <div className="meter-bar" role="img" aria-label={`AI ${S}곳 중 ${s.surfaces_on}곳 답변에 나옴`}>
                        {data.surfaces.map((m) => <i key={m.model_id} className={s.models.includes(m.model_id) ? 'on' : ''} title={m.name} />)}
                      </div>
                      <p className="lshop-note"><b className="num">AI {s.surfaces_on}곳</b> 답변에 나옴 · 답변 <b className="num">{s.trials}</b>번 중 <b className="num">{s.mentions}</b>번 언급{s.this_week ? ` · 마지막 주 AI ${s.this_week}곳` : ''}</p>
                      <a className="lshop-map" href={mapUrl(s.name, region.name)} target="_blank" rel="noopener">네이버 지도에서 찾기<IconOut /></a>
                    </li>
                  );
                })}
              </ol>
            </section>
          ) : null}

          <section className="group asked" id="answers" aria-labelledby="answers-h">
            <Reveal className="group-head">
              <span className="badge-ico"><IconPin /></span>
              <h2 id="answers-h">AI별 답.</h2>
              <p>GenRank.com이 AI {S}곳에 똑같이 물어본 &ldquo;{data.question.text}&rdquo;의 {shortDate(data.week_start)} 주 답이에요. AI가 꼽은 순서 그대로예요.</p>
            </Reveal>
            <div className="asked-body">
              <ul className="q-rows">
                {data.answers.map((a) => (
                  <li key={a.model_id} className="q-row">
                    <span className="q-ai">{a.name}</span>
                    {a.status === 'ok' && a.brands.length ? (
                      <ol className="q-brands">
                        {a.brands.slice(0, TOP_IN_ANSWER).map((b) => <li key={b.id} className={leaders.has(b.id) ? 'on g-safe' : ''}>{b.name}</li>)}
                        {a.brands.length > TOP_IN_ANSWER ? <li className="more">외 {a.brands.length - TOP_IN_ANSWER}곳</li> : null}
                      </ol>
                    ) : <p className="q-none">{a.status === 'ok' ? '답에 꽃집 이름이 없었어요.' : '답을 주지 않았어요.'}</p>}
                  </li>
                ))}
              </ul>
              {leaders.size ? <p className="q-legend">빨간 이름은 최근 4주 AI {half}곳 이상이 함께 꼽은 꽃집이에요.</p> : null}
            </div>
          </section>

          <aside className="source" aria-label="데이터 출처">
            <p className="src">출처: <a href={data.attribution.url} target="_blank" rel="noopener">GenRank.com<IconOut /></a></p>
            <p>{weekLabel(data.week_start)} 측정. GenRank.com 지역 지수에서 &ldquo;{data.question.text}&rdquo; 질문의 답을 센 숫자예요. 꽃집의 품질·가격·판매량을 평가한 게 아니에요.</p>
            {data.window ? <p>AI별 숫자는 {shortDate(data.window.from_week)}~{shortDate(data.window.to_week)} 주(4주) 합계예요. &lsquo;답변 N번 중 M번&rsquo;은 4주 동안 AI들이 이 질문에 답한 횟수 중 그 꽃집이 나온 횟수예요.</p> : null}
            <p>&lsquo;네이버 지도에서 찾기&rsquo;는 꽃집 이름으로 네이버 지도를 검색한 화면으로 연결돼요. GenRank.com 데이터가 아니고, 광고나 제휴 링크도 아니에요.</p>
            <p><a href="/how#local">계산 방법 보기</a></p>
          </aside>
        </>
      ) : null}
      {toastNode}
      {status !== 'loading' ? (
        <section className="others" aria-labelledby="others">
          <h2 id="others">다른 지역도 확인해 보세요.</h2>
          <div className="lwrap"><RegionPicker compact slug={slug} /></div>
        </section>
      ) : null}
    </>
  );
}
