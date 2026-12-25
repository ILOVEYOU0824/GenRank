import { useEffect } from 'react';
import { useApi, weekLabel } from '../lib.js';
import { IconNext, IconShield, IconTrend, IconGem, IconSeason, IconFlower, IconRoom } from '../icons.jsx';
import GiftStage from '../components/GiftStage.jsx';
import Reveal from '../components/Reveal.jsx';
import GiftPicker from '../components/GiftPicker.jsx';
import RoomStart from '../components/RoomStart.jsx';
import { CATALOG } from '../../lib/catalog.js';

const KINDS = [
  { cls: 'g-safe', icon: <IconShield />, title: '겹침 주의', body: 'AI 대부분이 같이 꺼낸 브랜드예요. 무난하지만 받는 사람도 이미 받았을 수 있어요.' },
  { cls: 'g-rising', icon: <IconTrend />, title: '요즘 뜨는 중', body: '4주 사이 AI 추천 순위가 크게 오른 브랜드예요.' },
  { cls: 'g-hidden', icon: <IconGem />, title: '아는 사람만 아는', body: '같은 답변에 함께 나오지만 덜 흔하게 추천된 대안이에요.' },
];

export default function Home() {
  useEffect(() => { document.title = '선물 겹침 방지기 | 남들도 AI한테 추천받은 선물인지 확인'; }, []);
  const { data } = useApi('/api/status');
  const surfaces = data?.surfaces ?? [];
  return (
    <>
      <section className="hero screen" aria-labelledby="hero-title">
        <div className="hero-copy">
          <h1 id="hero-title"><span>그 선물, 남들도</span> <span>AI한테 추천받았을지 몰라요.</span></h1>
          <p className="sub">사기 전에, 겹칠 만한 브랜드인지 확인하세요.</p>
          <div className="cta">
            <a className="btn" href="#pick">선물 고르기</a>
            <a className="more" href="/how">계산 방법 보기<IconNext /></a>
          </div>
        </div>
        <GiftStage />
      </section>

      <section className="home-pick screen" id="pick" aria-labelledby="pick-title">
        <Reveal as="h2" id="pick-title" className="sec-title">어떤 선물을 고르고 있나요?</Reveal>
        <GiftPicker />
      </section>

      <section className="more-ways screen" aria-label="다른 방법으로 보기">
        <RoomStart className="mw mw-room">
          <span className="mw-ico"><IconRoom /></span>
          <strong>친구들과 선물, 서로 겹치지 않게.</strong>
          <span>방을 만들어 단톡방에 보내세요. 누가 뭘 골랐는지 바로 보여요.</span>
          <span className="mw-go">선물 방 만들기<IconNext /></span>
        </RoomStart>
        <a className="mw mw-season" href="/seollal">
          <span className="mw-ico"><IconSeason /></span>
          <strong>설 선물, 어떤 종류가 겹칠까?</strong>
          <span>선물 종류 {CATALOG.length}개를 한 번에 비교해요.</span>
          <span className="mw-go">설 특집 보기<IconNext /></span>
        </a>
        <a className="mw mw-local" href="/local">
          <span className="mw-ico"><IconFlower /></span>
          <strong>꽃 선물이라면, 우리 동네 꽃집도.</strong>
          <span>AI들이 같은 꽃집만 추천하는지 지역별로 확인해요.</span>
          <span className="mw-go">동네 꽃집 보기<IconNext /></span>
        </a>
      </section>

      <section className="statement screen" aria-labelledby="st-title">
        <Reveal as="h2" id="st-title" className="st-big">
          {surfaces.length ? <>AI {surfaces.length}곳에 매주 물어본 답을<br />그대로 셉니다.</> : <>여러 AI에 매주 물어본 답을<br />그대로 셉니다.</>}
        </Reveal>
        <Reveal as="p" className="st-sub">
          {data?.latest_week ? `${weekLabel(data.latest_week)} 측정 기준. ` : ''}AI가 많이 추천할수록 남들도 고를 가능성이 커요. 좋다 나쁘다는 판단하지 않아요.
        </Reveal>
        {surfaces.length ? (
          <Reveal as="ul" className="chips" aria-label="측정한 AI 서비스">
            {surfaces.map((s) => <li key={s.model_id}>{s.name}</li>)}
          </Reveal>
        ) : null}
      </section>

      <section className="kinds screen" aria-labelledby="kinds-title">
        <Reveal as="h2" id="kinds-title" className="sec-title">결과는 세 묶음으로 보여 드려요.</Reveal>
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
    </>
  );
}
