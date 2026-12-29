import { useEffect, useState } from 'react';
import { lastRoom, useApi } from '../lib.js';
import { IconNext, IconShield, IconTrend, IconGem, IconSeason, IconFlower } from '../icons.jsx';
import GiftStage from '../components/GiftStage.jsx';
import Reveal from '../components/Reveal.jsx';
import GiftPicker from '../components/GiftPicker.jsx';
import OddsTool from '../components/OddsTool.jsx';
import { RoomForm } from '../components/RoomStart.jsx';
import { CATALOG } from '../../lib/catalog.js';
import { changesBlock, datesList, datesSource, featured, heroFact, heroSource } from '../../lib/home-html.js';

const KINDS = [
  { cls: 'g-safe', icon: <IconShield />, title: '겹침 주의', body: 'AI 대부분이 같이 꺼낸 브랜드예요. 무난하지만 받는 사람도 이미 받았을 수 있어요.' },
  { cls: 'g-rising', icon: <IconTrend />, title: '요즘 뜨는 중', body: '4주 사이 AI 추천 순위가 크게 오른 브랜드예요.' },
  { cls: 'g-hidden', icon: <IconGem />, title: '아는 사람만 아는', body: '같은 답변에 함께 나오지만 덜 흔하게 추천된 대안이에요.' },
];

// 저장된 결과가 들어갈 자리. 데이터가 오기 전에는 서버(functions/_middleware.js)가 data-slot을 채워 둔다
function Slot({ as: Tag = 'div', name, html, wait, ...rest }) {
  return html ? <Tag {...rest} dangerouslySetInnerHTML={{ __html: html }} /> : <Tag {...rest} data-slot={name}>{wait}</Tag>;
}

export default function Home() {
  useEffect(() => { document.title = '친구끼리 선물, 안 겹치게 | 빼 둔 반지'; }, []);
  const { data: home, status } = useApi('/api/home');
  const { data: st } = useApi('/api/status');
  const S = st?.surfaces?.length;
  const [room, setRoom] = useState(null);
  useEffect(() => { setRoom(lastRoom()); }, []);
  const now = Date.now();
  const off = status === 'error';
  return (
    <>
      <section className="hero screen" aria-labelledby="hero-title">
        <div className="hero-copy">
          <h1 id="hero-title"><span>친구끼리 선물,</span> <span>안 겹치게.</span></h1>
          <p className="sub">방을 만들어 단톡방에 보내면, 누가 뭘 골랐는지 보여요.</p>
          <RoomForm id="hero-room" label="누구 선물인가요?" className="hero-form" />
          {room ? <p className="hero-last"><a className="more" href={`/room/${room.id}`}>{room.title || '지난번 선물 방'} 이어서 보기<IconNext /></a></p>
            : off ? null : <>
              <Slot as="a" name="fact" className="hero-fact" href="#odds" html={home ? heroFact(featured(home, now)) : null} wait="몇 명이면 선물이 겹칠지 계산해 보세요" />
              <Slot as="p" name="fact-src" className="v-src" html={home ? heroSource(home, featured(home, now)) : null} wait={'\u00a0'} />
            </>}
        </div>
        <GiftStage />
      </section>

      {off ? null : (
        <section className="odds screen" id="odds" aria-labelledby="odds-title">
          <h2 id="odds-title" className="sec-title">몇 명이면 겹칠까?</h2>
          <OddsTool home={home} />
        </section>
      )}

      <section className="home-pick screen" id="pick" aria-labelledby="pick-title">
        <Reveal as="h2" id="pick-title" className="sec-title">어떤 선물을 고르고 있나요?</Reveal>
        <GiftPicker />
      </section>

      <section className="dates screen" aria-labelledby="dates-title">
        <h2 id="dates-title" className="sec-title">다가오는 선물 날.</h2>
        {off ? null : <p className="dates-sub">숫자는 4명이 각자 AI에게 물었을 때 둘 이상이 그 종류에서 가장 많이 나온 브랜드를 추천받을 가능성이에요.</p>}
        <Slot as="ul" name="dates" className="days" html={home || off ? datesList(home, now) : null} />
        {off ? null : <Slot as="p" name="dates-src" className="odds-src" html={home ? datesSource(home, now) : null} />}
      </section>

      {off ? null : (
        <section className="changes screen" aria-labelledby="ch-title">
          <h2 id="ch-title" className="sec-title">지난주와 달라졌어요.</h2>
          <Slot name="changes" html={home ? changesBlock(home) : null} wait={<div className="sk odds-sk" />} />
        </section>
      )}

      <section className="kinds screen" aria-labelledby="kinds-title">
        <Reveal as="h2" id="kinds-title" className="sec-title">결과는 세 묶음으로 보여 드려요.</Reveal>
        <p className="dates-sub">{S ? `AI ${S}곳에` : '여러 AI에'} 매주 같은 질문을 하고 받은 답을 그대로 센 결과예요. 좋다 나쁘다는 판단하지 않아요.</p>
        <ul className="gallery">
          {KINDS.map((k, i) => (
            <Reveal as="li" key={k.title} className={`kind ${k.cls}`} delay={i * 80}>
              <span className="kind-ico">{k.icon}</span>
              <h3>{k.title}</h3>
              <p>{k.body}</p>
            </Reveal>
          ))}
        </ul>
      </section>

      <section className="more-ways screen" aria-label="다른 방법으로 보기">
        <a className="mw mw-season" href="/seollal">
          <span className="mw-ico"><IconSeason /></span>
          <strong>설 선물, AI 추천이 몰리는 종류는?</strong>
          <span>선물 종류 {CATALOG.length}개를 나란히 비교해요.</span>
          <span className="mw-go">설 특집 보기<IconNext /></span>
        </a>
        <a className="mw mw-local" href="/local">
          <span className="mw-ico"><IconFlower /></span>
          <strong>꽃 선물이라면, 우리 동네 꽃집도.</strong>
          <span>AI들이 같은 꽃집만 추천하는지 지역별로 확인해요.</span>
          <span className="mw-go">동네 꽃집 보기<IconNext /></span>
        </a>
      </section>
    </>
  );
}
