import { useEffect, useState } from 'react';
import { CATALOG } from '../../lib/catalog.js';
import { useApi, useImages, weekLabel, shortDate, eun } from '../lib.js';
import { SafeCard, RisingCard, HiddenCard } from '../components/Cards.jsx';
import { IconShield, IconTrend, IconGem, IconBack, IconRetry, CatIcon, IconOut } from '../icons.jsx';
import { ShareBar, StoryDialog, useToast } from '../components/Share.jsx';
import Reveal from '../components/Reveal.jsx';

const EMPTY = {
  safe: '이번 주에는 AI 대부분이 같이 꼽은 브랜드가 없어요. 겹칠 걱정이 덜한 카테고리예요.',
  rising: '이번 주에는 4주 전보다 크게 오른 브랜드가 없어요.',
  rising_nohist: '측정 방식이 바뀌었거나 기록이 부족해서 순위 변화는 다음 주부터 보여 드려요.',
  hidden: '이번 주에는 겹침 주의 브랜드와 함께 나오면서 덜 흔한 브랜드를 찾지 못했어요.',
  hidden_missing: '이번 주에는 함께 언급된 브랜드 정보를 받지 못했어요.',
};

function Group({ id, cls, icon, title, desc, children, empty }) {
  return (
    <section className={`group ${cls}`} id={id} aria-labelledby={`${id}-h`}>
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
  if (error.code === 'UNKNOWN_CATEGORY' || error.code === 'DAILY_CAP') {
    return (
      <div className="oops" role="alert">
        <h2>{error.code === 'DAILY_CAP' ? '오늘은 새 선물 종류를 더 불러올 수 없어요.' : 'GenRank.com에 없는 선물 종류예요.'}</h2>
        <p>{error.code === 'DAILY_CAP' ? 'GenRank.com 하루 이용 한도를 지키려고 막아 뒀어요. 준비된 선물은 지금도 볼 수 있고, 내일 다시 열려요.' : '주소가 바뀌었거나 잘못 입력됐을 수 있어요.'}</p>
        <div className="btns"><a className="btn" href="/#pick">다른 선물 보기</a></div>
      </div>
    );
  }
  const cooling = ['RATE_LIMITED', 'COOLDOWN', 'QUOTA_EXCEEDED', 'QUOTA_RESERVE', 'UNAVAILABLE'].includes(error.code);
  const title = error.code === 'OFFLINE' ? '인터넷 연결이 끊겼어요.' : cooling ? 'GenRank.com이 잠시 쉬는 중이에요.' : '데이터를 불러오지 못했어요.';
  const mins = error.retryAfter ? Math.max(1, Math.ceil(error.retryAfter / 60)) : null;
  return (
    <div className="oops" role="alert">
      <h2>{title}</h2>
      <p>{error.code === 'OFFLINE' ? '연결을 확인한 뒤 다시 시도해 주세요.' : mins ? `약 ${mins}분 뒤에 다시 시도해 주세요.` : '조금 뒤에 다시 시도해 주세요.'}</p>
      <div className="btns">
        <button type="button" className="btn" onClick={retry}><IconRetry />다시 시도</button>
        <a className="btn ghost" href="/#pick">다른 선물 보기</a>
      </div>
    </div>
  );
}

const GROUP_NAME = { safe: '겹침 주의', rising: '요즘 뜨는 중', hidden: '아는 사람만 아는' };

/** 브랜드 이름으로 찾아 들어왔을 때: 그 브랜드가 이번 주 어디쯤인지 (받은 순위 안에서) */
function BrandSpot({ id, data, label }) {
  const S = data.surfaces.length;
  const group = ['safe', 'rising', 'hidden'].find((g) => data[g].some((c) => c.id === id));
  const card = group ? data[group].find((c) => c.id === id) : null;
  const row = data.lookup?.find((r) => r.id === id) ?? null;
  const name = card?.name ?? row?.name;
  if (!name) {
    return (
      <div className="spot" role="status">
        <p className="spot-title">찾은 브랜드는 이번 주 {label} 순위({data.lookup?.length ?? 0}위까지)에 없어요.</p>
        <p>이 선물 종류에서는 AI 답변에 자주 나오지 않았어요. 남들과 겹칠 가능성은 위에 나온 브랜드보다 낮은 편이에요.</p>
      </div>
    );
  }
  const on = card?.coverage?.surfaces_on ?? row?.on;
  const rank = card?.rank ?? row?.rank;
  return (
    <div className={`spot${group ? ` g-${group}` : ''}`} role="status">
      <p className="spot-title"><b>{name}</b>{eun(name)} 이번 주 {label}에서 <b className="num">{rank}</b>위{on != null ? <>, AI {S}곳 중 <b className="num">{on}</b>곳 답변에 나왔어요.</> : '예요.'}</p>
      {group
        ? <p>&lsquo;{GROUP_NAME[group]}&rsquo; 묶음에 있어요. <a href={`#card-${id}`}>카드 보기</a></p>
        : <p>세 묶음에는 들지 않았어요. 묶음 기준은 <a href="/how">계산 방법</a>에 있어요.</p>}
    </div>
  );
}

export default function Result({ entry: base }) {
  const brandId = (() => { try { return new URLSearchParams(window.location.search).get('b'); } catch { return null; } })();
  const { status, data, error, slow, retry } = useApi(`/api/groups/${base.key}`);
  // 직접 검색한 선물 종류는 이름·분류·쇼핑 검색어를 서버 응답에서 채운다
  const dc = data?.category;
  const entry = dc ? { ...base, label: base.label ?? dc.label, hint: base.hint || dc.hint, shop: base.shop ?? dc.shop } : { ...base, label: base.label ?? '이 선물' };
  const titleText = entry.label === '이 선물' ? '이 선물' : `${entry.label} 선물`;
  useEffect(() => { document.title = `${titleText}, 겹칠까? | 선물 겹침 방지기`; }, [titleText]);
  const [story, setStory] = useState({ open: false, id: null });
  const onStory = (id) => setStory({ open: true, id });
  const [toastNode, toast] = useToast();

  const S = data?.surfaces?.length ?? 0;
  const top = data?.safe?.[0];
  const notes = new Set(data?.notes ?? []);
  const missing = new Set(data?.cache?.missing ?? []);
  const ok = status === 'done' && data && !notes.has('TOO_FEW_BRANDS');
  const imgs = useImages(entry.key, ok);

  return (
    <>
      <nav className="lnav" aria-label="결과 바로가기">
        <div className="lnav-in">
          <a className="lnav-title" href="/#pick" aria-label={`${entry.label}, 다른 선물 고르기`}><IconBack /><span className="lnav-t">{entry.label}</span></a>
          {ok ? (
            <div className="lnav-links">
              <a href="#safe">겹침 주의</a><a href="#rising">뜨는 중</a><a href="#hidden">아는 사람만</a>
            </div>
          ) : null}
        </div>
      </nav>

      <header className="r-head">
        <span className="r-ico"><CatIcon k={entry.slug} /></span>
        <p className="eyebrow">{entry.hint}</p>
        <h1>{titleText}, 겹칠까?</h1>
        {data ? <p className="meta">{weekLabel(data.week_start)} 측정 · AI 서비스 {S}곳 · 브랜드 {data.brands_total}개</p> : null}
      </header>

      {status === 'loading' ? <Loading slow={slow} label={entry.label} /> : null}
      {status === 'error' ? <ErrorBox error={error} retry={retry} /> : null}

      {status === 'done' && data ? (
        <>
          {brandId ? <BrandSpot id={brandId} data={data} label={entry.label} /> : null}
          {data.cache.state === 'stale' ? (
            <p className="notice" role="status">GenRank.com에서 새 데이터를 받지 못해 <b>{weekLabel(data.week_start)}</b> 결과를 보여 드려요.</p>
          ) : null}
          {data.cache.genrank_stale ? <p className="notice" role="status">GenRank.com이 미리 계산해 둔 답을 보여 드려요. 숫자는 {weekLabel(data.week_start)} 측정이에요.</p> : null}
          {data.cache.state === 'partial' && missing.size ? <p className="notice" role="status">일부 데이터를 받지 못해 비어 있는 묶음이 있어요. 잠시 뒤 다시 확인해 주세요.</p> : null}

          {notes.has('TOO_FEW_BRANDS') ? (
            <div className="oops"><h2>아직 AI 답변에 나온 브랜드가 적어요.</h2><p>이 선물 종류는 다음 주에 다시 확인해 주세요.</p><div className="btns"><a className="btn ghost" href="/#pick">다른 선물 보기</a></div></div>
          ) : (
            <>
              <section className="verdict" aria-label="이번 주 결론">
                {top ? (
                  <>
                    <p className="v-line">
                      <span className="v-name">{top.name}{eun(top.name)}</span>{' '}
                      <span className="v-of">AI {S}곳 중</span>{' '}
                      <span className="v-num num">{top.coverage.surfaces_on}곳</span>{' '}
                      <span className="v-tail">답변에 나왔어요.</span>
                    </p>
                    <p className="v-body">이번 주 {entry.label} 선물로 가장 겹치기 쉬운 브랜드예요. 덜 흔한 걸 찾는다면 아래 &lsquo;아는 사람만 아는&rsquo; 브랜드를 보세요.</p>
                  </>
                ) : (
                  <p className="v-line"><span className="v-name">이번 주 {entry.label}{eun(entry.label)}</span> <span className="v-tail">AI들이 한 브랜드로 몰리지 않았어요.</span></p>
                )}
                <ShareBar entry={entry} onStory={onStory} toast={toast} />
              </section>

              <Group id="safe" cls="g-safe" icon={<IconShield />} title="겹침 주의."
                desc={`AI ${S}곳 중 ${Math.max(1, S - data.rules.safe.missAllowed)}곳 이상이 답변에 꺼낸 ${data.rules.safe.maxRank}위 안 브랜드. 무난하지만 받는 사람도 이미 받았을 수 있어요.`}
                empty={EMPTY.safe}>
                {data.safe.length ? <ul className="cards">{data.safe.map((c) => <SafeCard key={c.id} c={c} surfaces={data.surfaces} onStory={onStory} shop={entry.shop} imgs={imgs} />)}</ul> : null}
              </Group>

              <Group id="rising" cls="g-rising" icon={<IconTrend />} title="요즘 뜨는 중."
                desc={`${data.rising_base_week ? `${shortDate(data.rising_base_week)} 주(4주 전)` : '4주 전'}보다 ${data.rules.rising.minGain}계단 이상 오른 ${data.rules.rising.maxRank}위 안 브랜드.`}
                empty={notes.has('NO_COMPARABLE_HISTORY') ? EMPTY.rising_nohist : EMPTY.rising}>
                {data.rising.length ? <ul className="cards">{data.rising.map((c) => <RisingCard key={c.id} c={c} surfaces={data.surfaces} outside={data.rules.rising.outside} onStory={onStory} shop={entry.shop} imgs={imgs} />)}</ul> : null}
              </Group>

              <Group id="hidden" cls="g-hidden" icon={<IconGem />} title="아는 사람만 아는."
                desc={`겹침 주의 브랜드와 같은 답변에 자주 나오지만, AI ${S}곳 중 ${Math.max(0, S - 2)}곳 이하에서만 나온 ${data.rules.hidden.minRank}~${data.rules.hidden.maxRank}위 브랜드.`}
                empty={missing.has('graph') ? EMPTY.hidden_missing : EMPTY.hidden}>
                {data.hidden.length ? <ul className="cards">{data.hidden.map((c) => <HiddenCard key={c.id} c={c} surfaces={data.surfaces} onStory={onStory} shop={entry.shop} imgs={imgs} />)}</ul> : null}
              </Group>
            </>
          )}

          <aside className="source" aria-label="데이터 출처">
            <p className="src">출처: <a href={data.attribution.url} target="_blank" rel="noopener">GenRank.com<IconOut /></a></p>
            <p>{weekLabel(data.week_start)} 측정. AI 답변 속 언급 횟수 기준이며 품질 평가가 아닙니다. 판매 순위나 브랜드에 대한 평가도 아니에요.</p>
            {data.window ? <p>순위는 {shortDate(data.week_start)} 주, AI별 언급 수는 {shortDate(data.window.from_week)}~{shortDate(data.window.to_week)} 주(4주) 합계예요.</p> : null}
            {imgs.status === 'done' ? <p>카드 사진은 GenRank.com 데이터가 아니라 &lsquo;브랜드 이름 + 선물 종류&rsquo;로 찾은 카카오 이미지 검색 결과예요. 사진 아래 사이트 이름을 누르면 원래 글이 열려요.</p> : null}
            <p>&lsquo;네이버 쇼핑에서 가격 보기&rsquo;는 브랜드 이름으로 네이버 쇼핑을 검색한 화면으로 연결돼요. GenRank.com 데이터가 아니고, 광고나 제휴 링크도 아니에요.</p>
            <p><a href="/how">계산 방법 보기</a></p>
          </aside>
          <StoryDialog open={story.open} initialId={story.id} onClose={() => setStory({ open: false, id: null })} entry={entry} data={data} toast={toast} />
        </>
      ) : null}

      {toastNode}
      {status !== 'loading' ? (
        <section className="others" aria-labelledby="others">
          <h2 id="others">다른 선물도 확인해 보세요.</h2>
          <ul className="chips-scroll">
            {CATALOG.filter((c) => c.key !== entry.key).map((c) => (
              <li key={c.key}><a href={`/c/${c.slug}`}><CatIcon k={c.slug} />{c.label}</a></li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
