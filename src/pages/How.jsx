import { useEffect } from 'react';
import { ROOM_RULES } from '../../lib/room-rules.js';
import { CATALOG } from '../../lib/catalog.js';
import { RULES, PICK_RULES, NOT_A_GIFT } from '../../lib/groups.js';
import { MAX_Q } from '../../lib/insights.js';
import { CARD_MM, CHECKED, COIN_MM, FAST, FAST_MM, RESIZE, SLOW, SOURCES, checkedOn } from '../../lib/ring.js';
import { QUESTIONS } from '../../lib/ring-question.js';
import { factsOf, pairQuestionUrls, questionUrl } from '../../lib/ring-html.js';
import { jumpTo, useApi, weekLabel } from '../lib.js';

export default function How() {
  const { data, status } = useApi('/api/status');
  const F = factsOf(useApi('/api/ring').data); // 첫 화면과 같은 합계. 응답이 오기 전에는 적어 둔 기록
  const waiting = status === 'loading';
  useEffect(() => {
    document.title = '계산 방법 | 빼 둔 반지';
    const id = window.location.hash.slice(1); // 다른 화면의 '어떻게 셌나'에서 오면 그 자리부터
    const at = id && document.getElementById(id);
    if (!at) return;
    const fold = at.closest('details');
    if (fold) fold.open = true;
    jumpTo(id);
  }, [waiting]); // AI 목록이 늦게 채워지면 자리가 밀리므로 그때 한 번 더 맞춘다
  const surfaces = data?.surfaces;
  const S = surfaces?.length;
  const Sx = S ?? 'S';
  return (
    <article className="doc">
      <h1>계산 방법</h1>
      <p>
        빼 둔 반지는 <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a>이 매주 AI 서비스들에게
        실제로 묻는 추천 질문과 그 답변 집계를 가져와 써요. 브랜드 언급 수는 GenRank.com API 응답의 개수를 그대로 옮기고, 반지마다의 편수는 응답으로 받은 AI 답 원문을 이 서비스가 낱말 규칙으로 센 수예요. 비율로 바꾸는 곳은 계산식을 아래에 적어 두었어요.
      </p>
      <p className="warn">
        <b>품질 평가가 아니에요.</b> 편수가 많다는 것은 AI 답변에 자주 나왔다는 뜻일 뿐이에요.
        제품이 좋거나 나쁘다는 뜻도, 많이 팔렸다는 뜻도 아니에요.
      </p>

      <h2 id="ring">반지 호수를 어떻게 재나요</h2>
      <p>
        반지를 화면에 올리면 반지 안쪽으로 화면이 보여요. 단추를 누르고 있으면 가운데 밝은 원이 저절로 커져요. 반지와 원 사이의 어두운 틈이 막 사라졌을 때 손을 떼면, 그 원의 지름이 반지 안지름이에요.
        더 키워도 반지 테에 가려 보이지 않으니, 틈이 사라진 순간에 손을 떼야 해요. 원은 지름 {FAST_MM}mm까지는 1초에 {FAST}mm씩, 그다음은 {SLOW}mm씩 커지고, 한 호는 약 0.3mm예요.
      </p>
      <p className="formula">안지름 = 원의 픽셀 수 ÷ 화면 1mm의 픽셀 수. 둘레 = 안지름 × 3.14159</p>
      <ul>
        <li>화면 1mm가 몇 픽셀인지는 폰마다 달라요. 카드 짧은 쪽({CARD_MM}mm)이나 500원 동전({COIN_MM}mm)에 한 번 맞추면 그 값을 이 폰에 저장해요. 맞추기 전에는 어림값이라 호수가 틀릴 수 있어요.</li>
        <li>호수는 불가리 한국 공식 표에서 둘레가 가장 가까운 줄이에요. 불가리 표의 둘레는 손가락에 줄자를 감아 잰 값이고 티파니 표는 반지 안쪽 값이라, 두 표의 호수가 다르게 나오는 곳이 있어요.</li>
        <li>까르띠에는 라인마다 권하는 사이즈가 달라요. 공식 표에 적힌 만큼 더하거나 뺐어요.</li>
        <li>사이즈표 확인일 {CHECKED}: <a href={SOURCES.bulgari} target="_blank" rel="noopener">불가리</a>, <a href={SOURCES.tiffany} target="_blank" rel="noopener">티파니</a>, <a href={SOURCES.cartier} target="_blank" rel="noopener">까르띠에</a>. 부쉐론은 {checkedOn('boucheron')}에 <a href={SOURCES.boucheron} target="_blank" rel="noopener">공식 안내</a>에서 확인했어요. 동전 크기: <a href={SOURCES.coin} target="_blank" rel="noopener">한국은행</a>. 카드 크기: <a href={SOURCES.card} target="_blank" rel="noopener">ISO/IEC 7810</a>.</li>
      </ul>
      <h2 id="count">AI 답을 어떻게 셌나요</h2>
      <p>GenRank.com에 있는 질문 셋의 AI 답을 {weekLabel(F.from)}부터 {weekLabel(F.to)}까지 {F.weeks}주치 읽고, 낱말 규칙으로 한 편씩 셌어요. 새 주가 측정되면 서버가 같은 규칙으로 세어 첫 화면의 합계에 더해요.</p>
      <table>
        <thead><tr><th>센 것</th><th>편수</th></tr></thead>
        <tbody>
          <tr><td colSpan={2}><b><a href={questionUrl} target="_blank" rel="noopener">선물하기 좋은 주얼리는?</a> 답 {F.answers}편</b></td></tr>
          <tr><td>반지와 사이즈를 한 문장에서 같이 말함</td><td>{F.need}편</td></tr>
          <tr><td>사이즈 때문에 목걸이 같은 다른 주얼리를 권함</td><td>{F.away}편</td></tr>
          <tr><td>알아낼 길을 말함(끼던 반지 참고, 지인에게 묻기)</td><td>{F.how}편</td></tr>
          <tr><td>안지름을 재는 방법을 말함</td><td>{F.measure}편</td></tr>
          <tr><td colSpan={2}><b>{pairQuestionUrls.map((q, i) => <span key={q.slug}>{i ? ', ' : ''}<a href={q.url} target="_blank" rel="noopener">{q.text}</a></span>)} 답 {F.pair.answers}편</b></td></tr>
          <tr><td>공식 사이즈표를 확인한 반지를 둘 이상 말함</td><td>{F.pair.multi}편</td></tr>
          <tr><td>그중 같은 손가락(11호)인데 반지마다 숫자가 다름. 티파니처럼 단위가 다른 것도 셈</td><td>{F.pair.mixed}편</td></tr>
          <tr><td>부쉐론 콰트로를 말함</td><td>{F.rings.quatre}편</td></tr>
          <tr><td>콰트로의 사이즈를 고칠 수 없거나 어렵다고 말함</td><td>{F.pair.fix}편</td></tr>
          <tr><td>까르띠에 러브와 트리니티를 함께 말함</td><td>{F.pair.both}편</td></tr>
          <tr><td>까르띠에는 라인마다 사이즈가 다르다고 말함</td><td>{F.pair.warn}편</td></tr>
        </tbody>
      </table>
      <p className="formula">AI마다 센 줄의 길이 = 그 반지를 말한 답 수 ÷ 그 AI에게 받은 답 수</p>
      <ul>
        <li>질문들은 사이즈나 재는 방법, 수선을 묻지 않았어요. 적게 말했다고 AI가 모른다는 뜻은 아니에요.</li>
        <li>이 답들을 보면서 맞춘 규칙이라 한두 편은 다르게 셀 수 있어요. 하나씩 보기: {Object.entries(QUESTIONS).map(([slug, t], i) => <span key={slug}>{i ? ', ' : ''}<a href={`/q/${slug}`}>{t}</a></span>)}.</li>
        <li>반지 이름 11개(까르띠에 러브, 티파니 T 등)를 낱말로 세고, 잰 결과의 순서로 써요. 다른 브랜드에도 쓰는 말인 ‘러브’와 ‘트리니티’는 답이 까르띠에를, ‘밀그레인’과 ‘T’는 티파니를 함께 말했을 때만 세요. 표를 확인한 네 브랜드만 숫자를 적어요.</li>
        <li>콰트로 숫자만은 표의 값이 아니에요. 평소보다 한 사이즈 크게 고르라는 <a href="https://www.boucheron.com/us/choose-my-quatre-ring" target="_blank" rel="noopener">부쉐론 미국 안내</a>대로 1을 더했어요. 한국 안내는 ‘크게’라고만 해요.</li>
        <li>산 뒤에 고칠 수 있는지는 <a href={RESIZE.quatre.url} target="_blank" rel="noopener">부쉐론</a>, <a href={RESIZE.cartier.url} target="_blank" rel="noopener">까르띠에</a>, <a href={RESIZE.bulgari.url} target="_blank" rel="noopener">불가리</a>, <a href={RESIZE.tiffany.url} target="_blank" rel="noopener">티파니(미국)</a> 공식 안내에서 확인했어요.</li>
      </ul>
      <p>친구 부탁 링크에는 잰 숫자와 만들고 잰 때, 부탁한 사람과 잰 사람의 기기를 알아보는 해시를 저장해요. 너무 많이 만들지 못하게 접속 주소도 그날 날짜와 섞은 해시로만 남겨요. 숫자는 부탁한 사람과 잰 사람에게만 보여요. 부탁한 사람이 첫 화면에서 지우면 바로 지워지고, 30일이 지나면 아무도 볼 수 없고, 그 뒤 새 링크가 만들어질 때 지워져요.</p>

      <h2>어떤 AI에게 물었나요</h2>
      {status === 'loading' ? <div className="sk" style={{ height: 230 }} aria-hidden="true" /> : surfaces ? (
        <>
          <p>{weekLabel(data.surfaces_week)} 측정 기준, AI 서비스 {S}곳이에요. 목록은 GenRank.com이 정한 대로 매번 API에서 읽어 와요.</p>
          <ul>{surfaces.map((s) => <li key={s.model_id}>{s.name}</li>)}</ul>
        </>
      ) : (
        <p>GenRank.com이 정한 AI 서비스 목록을 API에서 읽어 와요. 결과 화면을 한 번 열면 여기에도 목록이 보여요.</p>
      )}

      <details className="sz-more how-more"><summary>GenRank.com API에서 무엇을 쓰나요</summary>
      <table>
        <thead><tr><th>GenRank.com API</th><th>쓰는 곳</th></tr></thead>
        <tbody>
          <tr><td>카테고리 순위 (rankings)</td><td>이번 주 순위, 지난주 순위</td></tr>
          <tr><td>순위 기록 (history)</td><td>요즘 뜨는 중, 순위 그래프</td></tr>
          <tr><td>AI 서비스별 언급 (matrix)</td><td>몇 곳의 AI 답변에 나왔는지, 언급 수 (최근 4주)</td></tr>
          <tr><td>함께 언급 (graph)</td><td>아는 사람만 아는, 주로 인용된 출처</td></tr>
          <tr><td>질문·질문별 결과 (questions, questions/results)</td><td>AI한테 실제로 물어본 질문과 AI별 답에 나온 브랜드</td></tr>
          <tr><td>질문 하나의 주별 결과 (questions/results, questions/&#123;slug&#125;/results)</td><td>반지: 주얼리·커플링·웨딩 밴드 질문의 AI 답에서 반지 이름과 사이즈 이야기를 셈</td></tr>
          <tr><td>인용 출처 (citations)</td><td>AI가 보고 답한 사이트와 사이트 유형</td></tr>
          <tr><td>지역 목록 (regions)</td><td>동네 꽃집: 꽃집을 측정한 지역</td></tr>
          <tr><td>지역 질문 결과 (questions/results)</td><td>동네 꽃집: 지역마다 AI가 꼽은 꽃집, 최근 4주 AI별 언급 수</td></tr>
        </tbody>
      </table>
      </details>

      {/* 반지로 들어온 사람에게는 다른 화면 이야기라 접어 둔다. 주소에 #…가 있으면 위의 effect가 펼친다 */}
      <details className="sz-more how-more"><summary>다른 선물, 선물 방, 설 특집, 꽃집은 어떻게 계산하나요</summary>
      <h2>겹침 주의</h2>
      <p className="formula">
        이번 주 <b>{RULES.safe.maxRank}위 안</b> 이고, 최근 4주 동안 AI {Sx}곳 중 <b>{S ? S - RULES.safe.missAllowed : 'S − 1'}곳 이상</b>의 답변에 한 번 이상 나온 브랜드.
        나온 곳 수 → 언급 수 → 순위 순으로 최대 {RULES.safe.max}개.
      </p>
      <p>겹침 위험도는 나온 AI 수로만 정해요.</p>
      <table>
        <thead><tr><th>나온 AI 수</th><th>겹침 위험도</th></tr></thead>
        <tbody>
          <tr><td>{Sx}곳 전부</td><td>매우 높음</td></tr>
          <tr><td>1곳만 빠짐</td><td>높음</td></tr>
          <tr><td>절반 이상</td><td>보통</td></tr>
          <tr><td>절반 미만</td><td>낮음</td></tr>
        </tbody>
      </table>

      <h2>요즘 뜨는 중</h2>
      <p className="formula">
        이번 주 <b>{RULES.rising.maxRank}위 안</b>, <b>4주 전보다 {RULES.rising.minGain}계단 이상</b> 오르고, 지난주보다 떨어지지 않은 브랜드.
        오른 계단 = 4주 전 순위 − 이번 주 순위. 최대 {RULES.rising.max}개.
      </p>
      <ul>
        <li>지난주와만 비교하면 떨어졌다 돌아온 브랜드도 &lsquo;상승&rsquo;으로 보여서 4주 전과 비교해요.</li>
        <li>4주 전 순위가 없으면 그 전 가장 가까운 주의 순위를 쓰고, 그것도 없거나 {RULES.rising.outside}위 밖이면 {RULES.rising.outside + 1}위로 쳐요. 아주 낮은 순위에서 튄 값이 과장되지 않게 하려는 거예요.</li>
        <li>GenRank.com의 측정 방식 큰 버전이 바뀐 주끼리는 비교하지 않고 그래프를 끊어요. (4.x~7.x는 GenRank.com 안내에 따라 이어지는 것으로 봐요.)</li>
      </ul>

      <h2>아는 사람만 아는</h2>
      <p className="formula">
        <b>{RULES.hidden.minRank}~{RULES.hidden.maxRank}위</b> 브랜드 중, 겹침 주의 브랜드와 <b>같은 답변에 {RULES.hidden.minCoAnswers}번 이상</b> 함께 나왔지만
        AI {Sx}곳 중 <b>{S ? S - 2 : 'S − 2'}곳 이하</b>에서만 나온 브랜드. 함께 나온 횟수 순으로 최대 {RULES.hidden.max}개.
      </p>
      <p>함께 나온 횟수는 겹침 주의 브랜드마다 센 것을 더한 수예요. 한 답에 겹침 주의 브랜드가 둘 나오면 두 번으로 세요. 겹침 주의 브랜드가 없는 주에는 1~3위 브랜드와 견줘요.</p>
      <p>같은 질문에 대한 답에서 같이 거론될 만큼 비슷한 선택지인데, 덜 흔하게 추천된다는 뜻이에요.</p>

      <h2 id="odds">몇 명이면 겹칠까</h2>
      <p>여러 명이 각자 AI에게 같은 종류의 선물을 물었을 때, 둘 이상이 그 종류에서 가장 많이 나온 브랜드를 추천받을 가능성이에요. 다른 브랜드가 겹치는 경우는 넣지 않았어요. GenRank.com matrix의 최근 4주 개수로 이 서비스가 직접 계산해요. GenRank.com이 낸 숫자가 아니에요.</p>
      <p className="formula">
        p = 그 브랜드가 나온 답 수(mentions) ÷ AI 답 수(trials)<br />
        N명 가운데 둘 이상이 추천받을 가능성 = <b>1 − (1 − p)<sup>N</sup> − N × p × (1 − p)<sup>N−1</sup></b>
      </p>
      <ul>
        <li>예: AI 답 192번 중 78번에 나온 브랜드라면 p = 78 ÷ 192이고, 4명이 물으면 약 54%예요.</li>
        <li>한 사람이 받는 답은 GenRank.com이 모은 답 가운데 하나를 고르게 뽑은 것으로, 사람마다 따로 묻는 것으로 봐요. 실제로는 쓰는 AI와 질문이 달라서 다를 수 있어요.</li>
        <li>크게 보이는 브랜드는 그 종류에서 받은 상위 50개 가운데 나온 답이 가장 많은 브랜드예요. 그 브랜드 하나만 셌으니, 다른 브랜드까지 넣으면 겹칠 가능성은 더 커요.</li>
        <li>추천을 함께 받을 가능성이지, 실제로 살 가능성이 아니에요. 덜 흔한 브랜드는 AI {Sx}곳 중 {S ? S - 2 : 'S − 2'}곳 이하에서만 나온 브랜드예요. 크게 보이는 브랜드와 같은 답변에 나온 것부터, 모자라면 순위 순으로 최대 3개를 같은 식으로 계산해요. 같은 회사의 제품 라인(예: Cartier와 러브 컬렉션)은 대안으로 치지 않아요.</li>
        <li><a href="/gifts">다른 선물 화면</a>은 다가오는 선물 날 세 개에 어울리는 종류 가운데 이 숫자가 가장 큰 종류부터 보여 줘요. 날마다 어울리는 종류는 만든 사람이 골랐어요.</li>
      </ul>

      <h2 id="check">내가 고른 브랜드는?</h2>
      <p>결과 화면이 이미 받아 둔 같은 주 응답(순위·AI별 언급·함께 언급)만 써요. GenRank.com을 새로 부르지 않아요.</p>
      <ul>
        <li>이번 주 순위 50위 안 브랜드를 골라 볼 수 있어요(카드에서 뺀 브랜드는 여기서도 빠져요). 겹침 위험도는 위 표와 같은 계산식이에요.</li>
        <li><b>대신 이건 어때요?</b>: 겹침 위험이 높음·매우 높음일 때만 보여요. 고른 브랜드와 <b>같은 답변에 {PICK_RULES.minCoAnswers}번 이상</b> 함께 나왔고, AI {Sx}곳 중 <b>{S ? S - 2 : 'S − 2'}곳 이하</b>에서만 나온 브랜드를 함께 나온 횟수 순으로 최대 {PICK_RULES.alternatives}개.</li>
        <li>흔한 브랜드의 다른 제품 이름(예: &lsquo;카쿠노&rsquo;와 &lsquo;파이롯트 카쿠노 F촉&rsquo;)은 대안으로 내지 않아요.</li>
      </ul>

      <h2 id="weekly">지난주보다</h2>
      <p>이번 주 순위와 GenRank.com 기록(history)의 지난주 순위를 비교해 <b>{PICK_RULES.topN}위 안</b>에서 달라진 것만 적어요: 1위가 바뀌었는지, {PICK_RULES.topN}위 안에 새로 들어오거나 밖으로 나간 브랜드. 측정 방식 큰 버전이 바뀐 주끼리는 비교하지 않아요.</p>

      <h2 id="ai">AI마다 1순위</h2>
      <p>matrix 응답(최근 4주)에서 AI마다 그 AI 답에 가장 많이 나온 브랜드를 골라요. &lsquo;답 32번 중 13번&rsquo;은 그 AI가 이 선물 종류 질문에 답한 횟수(trials)와 그중 이 브랜드가 나온 횟수(mentions)를 그대로 옮긴 거예요. 같은 수면 함께 적어요(최대 3개). 선물로 살 수 없는 이름만 건너뛰어요. 카드에서 뺀 브랜드도 여기에는 그대로 나와요.</p>

      <h2 id="room">선물 방</h2>
      <p>여럿이 각자 선물할 때 쓰는 방이에요. 다른 선물 화면이나 결과 화면의 &lsquo;선물 방&rsquo;으로 만들고, 링크를 단톡방에 보내면 친구들이 각자 살 브랜드를 골라요.</p>
      <ul>
        <li>한 방에서 {CATALOG.length}개 선물 종류를 모두 고를 수 있어요. 브랜드는 그 종류의 이번 주 순위 안 브랜드 가운데서 골라요.</li>
        <li>같은 종류에서 이미 누가 고른 브랜드는 다른 사람이 고를 수 없어요. 회사가 같아도 종류가 다르면(예: 드라이어와 조명) 다른 선물로 봐요.</li>
        <li>한 사람(기기)이 한 개를 골라요. 다시 고르면 바뀌고, 지울 수도 있어요. 방 하나에 {ROOM_RULES.maxPicks}명까지예요.</li>
        <li>방에는 방 이름, 별명, 고른 브랜드와 그때, 내 선택을 알아보는 기기 해시를 저장해요. 만든 날부터 {ROOM_RULES.ttlDays}일이 지나면 아무도 볼 수 없고, 그 뒤 새 방이 만들어질 때 지워져요. 링크를 아는 사람은 누구나 볼 수 있으니 실명이나 연락처는 적지 마세요.</li>
        <li>같은 사람이 방을 너무 많이 만들지 못하게 하루 {ROOM_RULES.roomsPerIpDay}개까지만 만들 수 있어요. 만들고 고른 횟수를 세려고 접속 주소를 그날 날짜와 섞은 해시로만 남겨요(다음 날이면 이어지지 않아요).</li>
        <li>선물 방은 GenRank.com 데이터가 아니에요. 방 안의 순위와 겹침 위험도만 GenRank.com 응답에서 나와요.</li>
      </ul>

      <h2>화면에 보여 줄 때 정리하는 것</h2>
      <ul>
        <li>&lsquo;지난주보다&rsquo;, &lsquo;AI마다 1순위&rsquo;, 설 특집의 &lsquo;가장 많이 나온 브랜드&rsquo;는 브랜드가 아닌 이름(식품안전나라, USP Verified Mark)만 빼고 GenRank.com 순위와 개수 그대로 말해요.</li>
        <li>한 브랜드는 한 묶음에만 보여요 (겹침 주의 → 뜨는 중 → 아는 사람만 순서).</li>
        <li>같은 브랜드로 보이는 이름(예: &lsquo;린트&rsquo;와 &lsquo;린트 엑설런스&rsquo;)은 한 번만 보여요. 숫자는 바꾸지 않아요.</li>
        <li>선물로 살 수 없는 이름은 빼요: {[...NOT_A_GIFT].join(', ')}</li>
        <li>브랜드 몇 개는 만든 사람이 골라 결과 화면의 카드에서 뺐어요. GenRank.com의 판단이 아니에요. 빠진 자리는 다른 브랜드로 채우지 않고, 남은 브랜드의 순위 숫자도 바꾸지 않아요.</li>
      </ul>

      <h2>AI한테 실제로 물어본 질문</h2>
      <p>GenRank.com은 매주 같은 질문을 AI 서비스마다 똑같이 물어봐요. 그 선물 종류의 질문 중 최대 {MAX_Q}개를 보여 줘요.</p>
      <ul>
        <li>지금 측정 중인 질문만 써요. &lsquo;선물&rsquo;이 들어간 질문을 먼저, 그다음 GenRank.com 질문 점수가 높은 순서로 골라요.</li>
        <li>AI마다 답에 나온 이름을 AI가 꼽은 순서대로 앞 3개를 보여 주고, 나머지는 몇 개인지만 적어요. 이름은 AI가 답한 그대로라 상품 이름일 때도 있어요.</li>
        <li>결과 카드에 있는 브랜드면 그 묶음 색으로 칠해요. &lsquo;N곳 중 M곳 답에 나왔어요&rsquo;에서 N은 그 질문을 물어본 AI 수예요. 답을 주지 않은 AI도 들어 있어요.</li>
      </ul>

      <h2>AI가 보고 답한 곳</h2>
      <p>그 선물 종류 질문의 AI 답들이 출처로 단 사이트예요(GenRank.com citations). 비율로 바꾸지 않고 개수 그대로 보여 줘요.</p>
      <ul>
        <li>&lsquo;N개 답&rsquo;: 그 주에 그 사이트를 인용한 답의 수. &lsquo;AI M곳&rsquo;: 그 사이트를 인용한 AI 서비스 수.</li>
        <li>&lsquo;포털·블로그 5/8&rsquo;: 그 AI가 그 주에 한 답 8개 중 5개가 포털·블로그 유형 사이트를 인용했다는 뜻이에요. 한 답이 여러 유형을 인용할 수 있어서 더하면 답 수보다 클 수 있어요.</li>
        <li>사이트 유형(포털·블로그, 쇼핑몰, 소셜·영상 등)은 GenRank.com이 나눈 그대로예요.</li>
      </ul>

      <h2 id="seollal">설 특집: 어떤 종류가 몰리나</h2>
      <p>선물 종류마다 GenRank.com이 준 상위 브랜드(최대 50개)의 AI 서비스별 언급 수(matrix, 최근 4주 합계)를 봐요. 새로 API를 부르지 않고 결과 화면이 이미 받아 둔 같은 주 응답만 써요.</p>
      <ul>
        <li><b>몰림 숫자</b> = AI 서비스 모두의 답에 한 번 이상 나온 브랜드 수. 이 숫자가 큰 종류부터 줄 세워요.</li>
        <li>같으면 AI 서비스 하나만 빼고 모두의 답에 나온 브랜드 수(겹침 주의 묶음과 같은 기준)가 큰 순서예요.</li>
        <li>브랜드 점수(score)는 종류끼리 비교하지 않아요. 종류 사이에는 &lsquo;몇 곳의 AI가 같은 브랜드를 꼽았나&rsquo;라는 개수만 비교해요.</li>
        <li>새 주는 {CATALOG.length}개 종류가 다 모인 뒤에 보여 주고, 그때까지는 다 모인 지난 주를 보여 줘요. 보여 줄 지난 주가 없으면 모인 종류만 비교하고 빠진 종류를 화면에 적어요.</li>
      </ul>

      <h2 id="local">동네 꽃집</h2>
      <p>GenRank.com 지역 지수는 지역마다 &lsquo;강남 꽃집 추천해 줘&rsquo; 같은 질문을 AI 서비스마다 똑같이 물어요. 그 질문 하나의 결과(questions/results)를 그대로 써요.</p>
      <ul>
        <li>꽃집 순서 = 최근 4주 동안 몇 곳의 AI 답에 한 번 이상 나왔는지 → 같으면 언급 수가 많은 순이에요.</li>
        <li>&lsquo;답변 N번 중 M번&rsquo;: 4주 동안 AI들이 그 질문에 답한 횟수(N) 중 그 꽃집이 나온 횟수(M)예요.</li>
        <li>겹침 표시는 선물 카드와 같은 기준이에요. AI 서비스 모두면 &lsquo;매우 높음&rsquo;, 하나만 빠지면 &lsquo;높음&rsquo;, 절반 이상이면 &lsquo;보통&rsquo;.</li>
        <li>GenRank.com이 꽃집을 측정하고 공개한 지역만 고를 수 있어요. 지역 목록은 매주 한 번, 지역 결과는 지역마다 매주 한 번 받아요. 답이 덜 모였으면 몇 시간 뒤에 다시 받아요.</li>
        <li>&lsquo;네이버 지도에서 찾기&rsquo;는 꽃집 이름으로 네이버 지도를 검색한 화면이에요. GenRank.com 데이터가 아니고 광고·제휴도 아니에요.</li>
      </ul>

      <h2>카드 사진</h2>
      <p>카드 위 사진은 GenRank.com 데이터가 아니에요. &lsquo;브랜드 이름 + 선물 종류&rsquo;로 찾은 <b>카카오 이미지 검색 결과</b>만 쓰고, 맞는 사진이 없으면 선물 종류 아이콘을 보여 줘요. 겹침 판단에는 쓰지 않아요.</p>
      <ul>
        <li>상품 이름을 읽을 수 있는 쇼핑몰(카카오 톡스토어·선물하기, 11번가, SSG 등) 상품 페이지의 사진만 후보로 둬요. 블로그·뉴스 사진은 쓰지 않아요.</li>
        <li>그 상품 이름에 <b>브랜드 이름</b>(GenRank.com에 등록된 다른 이름 포함)과 <b>선물 종류 낱말</b>(예: 원두·커피)이 둘 다 있을 때만 써요. 브랜드 이름에 모델 번호나 상품 이름이 들어 있으면 그 이름만 맞아도 써요. 케이스·중고 같은 말이 들어간 상품은 빼요.</li>
        <li>검사를 통과한 사진이 없으면 선물 종류 아이콘만 보여요. 며칠마다 상품 페이지를 다시 확인하고, 맞지 않으면 새로 찾아요.</li>
        <li>그 브랜드의 대표 상품이 아닐 수도 있어요. 사진 아래 사이트 이름을 누르면 사진이 실린 원래 페이지가 열려요.</li>
      </ul>
      </details>

      <h2>네이버 쇼핑 (가격 보기)</h2>
      <p>&lsquo;가격 보기&rsquo;는 반지 이름과 숫자(예: 티파니 밀그레인 반지 5.5)로 네이버 쇼핑을 검색한 화면을 새 창으로 열어요. 모델마다 숫자가 다른 반지는 이름으로만 찾아요. 이 서비스는 가격을 받아 오거나 상품을 고르지 않고, 광고·제휴 링크도 아니에요.</p>

      <h2>얼마나 자주 바뀌나요</h2>
      <p>GenRank.com은 한국 지수를 매주(일요일 시작) 측정해요. 새 주 측정이 끝나면 대개 월요일에 새 결과로 바뀌어요. 새 데이터를 받지 못하면 지난 결과를 측정 주와 함께 보여 드려요.</p>

      <p className="source">출처: <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a>. 이 서비스는 GenRank.com의 데이터를 반지와 선물 고르기에 맞게 다시 묶어 보여 주며, GenRank.com이 특정 브랜드를 보증하지 않아요.</p>
    </article>
  );
}
