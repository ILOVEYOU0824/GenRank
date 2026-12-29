import { useEffect, useState } from 'react';
import { CATALOG, genrankBrandUrl } from '../../lib/catalog.js';
import { verdictBody } from '../../lib/ko.js';
import { bootData, useApi, useImages, useInsights, usePicks, weekLabel, shortDate, eun } from '../lib.js';
import { SafeCard, RisingCard, HiddenCard, CardRail, Photo } from '../components/Cards.jsx';
import AiTops from '../components/AiTops.jsx';
import RoomStart from '../components/RoomStart.jsx';
import { IconShield, IconTrend, IconGem, IconBack, IconRetry, CatIcon, IconOut } from '../icons.jsx';
import { ShareBar, StoryDialog, useToast } from '../components/Share.jsx';
import Reveal from '../components/Reveal.jsx';
import { AskedQuestions, CitedSources } from '../components/Insights.jsx';
import Safe from '../components/Safe.jsx';
import { BrandCheck, WeeklyLine } from '../components/Picks.jsx';

const EMPTY = {
  safe: '이 주에는 겹침 주의로 보여 줄 브랜드가 없어요.',
  safe_missing: 'AI별 언급 수를 받지 못해 이번에는 판단하지 못했어요.',
  rising: '이 주에는 4주 전보다 크게 오른 브랜드가 없어요.',
  rising_nohist: '4주 전과 비교할 순위 기록이 모자라 이번 주에는 보여 드리지 못해요.',
  hidden: '이 주에는 겹침 주의 브랜드와 함께 나오면서 덜 흔한 브랜드를 찾지 못했어요.',
  hidden_missing: '이 주에는 함께 언급된 브랜드 정보를 받지 못했어요.',
};

function Group({ id, cls, icon, title, desc, children, empty }) {
  return (
    <section className={`group screen ${cls}`} id={id} aria-labelledby={`${id}-h`}>
      <Reveal className="group-head">
        <span className="badge-ico">{icon}</span>
        <h2 id={`${id}-h`}>{title}</h2>
        <p>{desc}</p>
      </Reveal>
      {children ?? <p className="empty">{empty}</p>}
    </section>
  );
}

function Loading({ slow, label }) {
  return (
    <div className="loading" aria-busy="true" aria-live="polite">
      <p className="loading-msg">{slow ? `처음 불러오는 ${label} 데이터라 몇 초 걸려요.` : 'AI 답변 속 언급을 세는 중이에요.'}</p>
      <div className="sk sk-verdict" />
      <div className="sk-row"><div className="sk sk-card" /><div className="sk sk-card" /></div>
    </div>
  );
}

function ErrorBox({ error, retry }) {
  const cooling = ['RATE_LIMITED', 'COOLDOWN', 'QUOTA_EXCEEDED', 'QUOTA_RESERVE', 'UNAVAILABLE'].includes(error.code);
  const title = error.code === 'OFFLINE' ? '인터넷 연결이 끊겼어요.' : cooling ? '지금은 새 결과를 받을 수 없어요.' : '데이터를 불러오지 못했어요.';
  const mins = error.retryAfter ? Math.max(1, Math.ceil(error.retryAfter / 60)) : null;
  return (
    <div className="oops" role="alert">
      <h2>{title}</h2>
      <p>{error.code === 'OFFLINE' ? '연결을 확인한 뒤 다시 시도해 주세요.' : mins ? `약 ${mins}분 뒤에 다시 시도해 주세요.` : '조금 뒤에 다시 시도해 주세요.'}</p>
      <div className="btns">
        <button type="button" className="btn" onClick={retry}><IconRetry />다시 시도</button>
        <a className="btn ghost" href="/gifts#pick">다른 선물 보기</a>
      </div>
    </div>
  );
}

export default function Result({ entry }) {
  const { status, data, error, slow, retry } = useApi(`/api/groups/${entry.key}`);
  useEffect(() => {
    // 브랜드를 적은 주소로 바로 들어오면 서버가 넣은 브랜드 제목을 그대로 둔다
    if (new URLSearchParams(window.location.search).get('b') && document.title.includes(`, ${entry.label} 선물로 겹칠까?`)) return;
    document.title = `${entry.label} 선물, 겹칠까? | 빼 둔 반지`;
  }, [entry]);
  const [story, setStory] = useState({ open: false, id: null });
  const onStory = (id) => setStory({ open: true, id });
  const [toastNode, toast] = useToast();

  const S = data?.surfaces?.length ?? 0;
  const top = data?.safe?.[0];
  const notes = new Set(data?.notes ?? []);
  const missing = new Set(data?.cache?.missing ?? []);
  const ok = status === 'done' && data && !notes.has('TOO_FEW_BRANDS');
  const imgs = { ...useImages(entry.key, ok), slug: entry.slug };
  // 1위 브랜드 사진 자리. 서버가 사진이 없다고 알려 줬으면 처음부터 자리를 만들지 않는다
  const heroPhoto = top && (imgs.status === 'loading' ? bootData('hero') !== 'none' : !!imgs.items?.[top.id]?.photo);
  const ins = useInsights(entry.key, ok);
  const picks = usePicks(entry.key, ok);
  const [initialSlug] = useState(() => new URLSearchParams(window.location.search).get('b'));
  const storyExtra = picks.status === 'done' && story.id ? picks.brands.filter((b) => b.id === story.id) : [];

  return (
    <>
      <nav className="lnav" aria-label="결과 바로가기">
        <div className="lnav-in">
          <a className="lnav-title" href="/gifts#pick" aria-label={`${entry.label}, 다른 선물 고르기`}><IconBack />{entry.label}</a>
          {ok ? (
            <div className="lnav-links">
              {picks.status === 'done' ? <a href="#check">내 브랜드</a> : null}<a href="#safe">겹침 주의</a><a href="#rising">뜨는 중</a><a href="#hidden">아는 사람만</a>
            </div>
          ) : null}
        </div>
      </nav>

      <div className="screen r-first">
      <header className="r-head">
        <span className="r-ico"><CatIcon k={entry.slug} /></span>
        <p className="eyebrow">{entry.hint}</p>
        <h1>{entry.label} 선물, 겹칠까?</h1>
        {data ? <p className="meta">{weekLabel(data.week_start)} 측정 · AI 서비스 {S}곳 · 브랜드 {data.brands_total}개</p> : null}
      </header>

      {status === 'loading' ? <Loading slow={slow} label={entry.label} /> : null}
      {status === 'error' ? <ErrorBox error={error} retry={retry} /> : null}

      {status === 'done' && data ? (
        <>
          {data.cache.state === 'stale' ? (
            <p className="notice" role="status">{data.cache.reason === 'SUNDAY' ? '새 주 결과는 월요일에 받아요. 지금은' : '새 주 결과를 아직 준비하지 못해'} <b>{weekLabel(data.week_start)}</b> 결과를 보여 드려요.</p>
          ) : null}
          {data.cache.genrank_stale ? <p className="notice" role="status">GenRank.com이 미리 계산해 둔 답을 보여 드려요. 숫자는 {weekLabel(data.week_start)} 측정이에요.</p> : null}
          {data.cache.state === 'partial' && missing.size ? <p className="notice" role="status">일부 데이터를 받지 못해 비어 있는 묶음이 있어요. 잠시 뒤 다시 확인해 주세요.</p> : null}

          {notes.has('TOO_FEW_BRANDS') ? (
            <div className="oops"><h2>아직 AI 답변에 나온 브랜드가 적어요.</h2><p>이 선물 종류는 다음 주에 다시 확인해 주세요.</p><div className="btns"><a className="btn ghost" href="/gifts#pick">다른 선물 보기</a></div></div>
          ) : (
            <>
              <section className={`verdict${heroPhoto ? ' has-photo' : ''}`} aria-label="결론">
                {heroPhoto ? <Photo c={top} imgs={imgs} bare eager /> : null}
                <div className="v-main">
                {top ? (
                  <>
                    <p className="v-line">
                      <span className="v-name">{top.name}{eun(top.name)}</span>{' '}
                      <span className="v-of">AI {S}곳 중</span>{' '}
                      <span className="v-num num">{top.coverage.surfaces_on}곳</span>{' '}
                      <span className="v-tail">답변에 나왔어요.</span>
                    </p>
                    <p className="v-body">{verdictBody(entry.label, top)}</p>
                    <p className="v-src">출처: <a href={genrankBrandUrl(top.slug)} target="_blank" rel="noopener">GenRank.com {top.name}</a>, {weekLabel(data.week_start)} 측정</p>
                  </>
                ) : (
                  <p className="v-line"><span className="v-name">{entry.label}{eun(entry.label)}</span> <span className="v-tail">{notes.has('NO_SURFACES') ? '얼마나 겹칠지 판단하지 못했어요. AI별 언급 수를 받지 못했어요.' : '겹침 주의로 보여 줄 브랜드가 없어요.'}</span></p>
                )}
                <ShareBar entry={entry} onStory={onStory} toast={toast} top={top} surfaces={S} week={data.week_start}><RoomStart entry={entry} /></ShareBar>
                </div>
              </section>

              {picks.status === 'done' ? <WeeklyLine picks={picks} label={entry.label} /> : null}
            </>
          )}
        </>
      ) : null}
      </div>

      {status === 'done' && data ? (
        <>
          {!notes.has('TOO_FEW_BRANDS') ? (
            <>
              {picks.status === 'done' && picks.brands.length ? <BrandCheck picks={picks} entry={entry} toast={toast} onStory={onStory} initialSlug={initialSlug} shop={entry.shop} /> : null}

              <Group id="safe" cls="g-safe" icon={<IconShield />} title="겹침 주의."
                desc={`AI ${S}곳 중 ${Math.max(1, S - data.rules.safe.missAllowed)}곳 이상이 답변에 꺼낸 ${data.rules.safe.maxRank}위 안 브랜드. 무난하지만 받는 사람도 이미 받았을 수 있어요.`}
                empty={notes.has('NO_SURFACES') ? EMPTY.safe_missing : EMPTY.safe}>
                {data.safe.length ? <CardRail label="겹침 주의 브랜드">{data.safe.map((c) => <SafeCard key={c.id} c={c} surfaces={data.surfaces} onStory={onStory} shop={entry.shop} imgs={imgs} />)}</CardRail> : null}
              </Group>

              <Group id="rising" cls="g-rising" icon={<IconTrend />} title="요즘 뜨는 중."
                desc={`${data.rising_base_week ? `${shortDate(data.rising_base_week)} 주(${Math.round((Date.parse(data.week_start) - Date.parse(data.rising_base_week)) / 604_800_000)}주 전)` : '4주 전'}보다 ${data.rules.rising.minGain}계단 이상 오른 ${data.rules.rising.maxRank}위 안 브랜드.`}
                empty={notes.has('NO_COMPARABLE_HISTORY') ? EMPTY.rising_nohist : EMPTY.rising}>
                {data.rising.length ? <CardRail label="요즘 뜨는 중 브랜드">{data.rising.map((c) => <RisingCard key={c.id} c={c} surfaces={data.surfaces} outside={data.rules.rising.outside} onStory={onStory} shop={entry.shop} imgs={imgs} />)}</CardRail> : null}
              </Group>

              <Group id="hidden" cls="g-hidden" icon={<IconGem />} title="아는 사람만 아는."
                desc={`겹침 주의 브랜드와 같은 답변에 자주 나오지만, AI ${S}곳 중 ${Math.max(0, S - 2)}곳 이하에서만 나온 ${data.rules.hidden.minRank}~${data.rules.hidden.maxRank}위 브랜드.`}
                empty={missing.has('graph') ? EMPTY.hidden_missing : EMPTY.hidden}>
                {data.hidden.length ? <CardRail label="아는 사람만 아는 브랜드">{data.hidden.map((c) => <HiddenCard key={c.id} c={c} surfaces={data.surfaces} onStory={onStory} shop={entry.shop} imgs={imgs} />)}</CardRail> : null}
              </Group>

              {picks.status === 'done' ? <AiTops picks={picks} imgs={imgs} label={entry.label} /> : null}
              {ins.status === 'done' ? <Safe quiet><AskedQuestions ins={ins} data={data} /></Safe> : null}
              {ins.status === 'done' ? <Safe quiet><CitedSources ins={ins} data={data} /></Safe> : null}
            </>
          ) : null}

          <aside className="source" aria-label="데이터 출처">
            <p className="src">출처: <a href={data.attribution.url} target="_blank" rel="noopener">GenRank.com<IconOut /></a></p>
            <p>{weekLabel(data.week_start)} 측정. AI 답변 속 언급 횟수 기준이고 품질 평가가 아니에요. 판매 순위나 브랜드에 대한 평가도 아니에요.</p>
            {notes.has('BRANDS_HIDDEN') ? <p>일부 브랜드는 이 화면의 카드에서 뺐어요. 순위 숫자는 GenRank.com 그대로예요.</p> : null}
            {data.window ? <p>순위는 {shortDate(data.week_start)} 주, AI별 언급 수는 {shortDate(data.window.from_week)}~{shortDate(data.window.to_week)} 주(4주) 합계예요.</p> : null}
            {imgs.status === 'done' ? <p>카드 사진은 GenRank.com 데이터가 아니에요. 카카오 이미지 검색에서 상품 이름이 그 브랜드와 선물 종류에 맞는 쇼핑몰 사진만 쓰고, 없으면 선물 종류 아이콘을 보여 줘요. 사진 아래 사이트 이름을 누르면 원래 페이지가 열려요.</p> : null}
            <p>&lsquo;네이버 쇼핑&rsquo; 버튼은 브랜드 이름으로 네이버 쇼핑을 검색한 화면으로 연결돼요. GenRank.com 데이터가 아니고, 광고나 제휴 링크도 아니에요.</p>
            <p><a href="/how">계산 방법 보기</a></p>
          </aside>
          <StoryDialog open={story.open} initialId={story.id} onClose={() => setStory({ open: false, id: null })} entry={entry} data={data} toast={toast} extra={storyExtra} />
        </>
      ) : null}

      {toastNode}
      {status !== 'loading' ? (
        <section className="others" aria-labelledby="others">
          <h2 id="others">다른 선물도 확인해 보세요.</h2>
          <p className="others-sub"><a href="/gifts#pick">분야별로 전체 보기</a></p>
          <ul className="chips-scroll">
            {CATALOG.filter((c) => c.group === entry.group && c.key !== entry.key).map((c) => (
              <li key={c.key}><a href={`/c/${c.slug}`}><CatIcon k={c.slug} />{c.label}</a></li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
