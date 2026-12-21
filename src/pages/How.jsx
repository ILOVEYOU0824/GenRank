import { useEffect } from 'react';
import { RULES, NOT_A_GIFT } from '../../lib/groups.js';
import { useApi, weekLabel } from '../lib.js';

export default function How() {
  useEffect(() => { document.title = '계산 방법 | 선물 겹침 방지기'; }, []);
  const { data, status } = useApi('/api/status');
  const surfaces = data?.surfaces;
  const S = surfaces?.length;
  const Sx = S ?? 'S';
  return (
    <article className="doc">
      <h1>계산 방법</h1>
      <p>
        선물 겹침 방지기는 <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a>이 매주 AI 서비스들에게
        실제로 묻는 추천 질문과 그 답변 집계를 가져와 씁니다. 숫자는 GenRank.com API 응답의 개수를 그대로 옮기고, 비율로 바꾸지 않습니다.
      </p>
      <p className="warn">
        <b>품질 평가가 아닙니다.</b> 여기서 말하는 &lsquo;흔하다&rsquo;는 AI 답변에 자주 나왔다는 뜻일 뿐이에요.
        제품이 좋거나 나쁘다는 뜻도, 많이 팔렸다는 뜻도 아닙니다.
      </p>

      <h2>어떤 AI에게 물었나요</h2>
      {status === 'loading' ? <div className="sk" style={{ height: 230 }} aria-hidden="true" /> : surfaces ? (
        <>
          <p>{weekLabel(data.surfaces_week)} 측정 기준, AI 서비스 {S}곳입니다. 목록은 GenRank.com이 정한 대로 매번 API에서 읽어 와요.</p>
          <ul>{surfaces.map((s) => <li key={s.model_id}>{s.name}</li>)}</ul>
        </>
      ) : (
        <p>GenRank.com이 정한 AI 서비스 목록을 API에서 읽어 와요. 결과 화면을 한 번 열면 여기에도 목록이 보여요.</p>
      )}

      <h2>쓰는 데이터</h2>
      <table>
        <thead><tr><th>GenRank.com API</th><th>쓰는 곳</th></tr></thead>
        <tbody>
          <tr><td>카테고리 목록·검색 (categories)</td><td>직접 적은 선물에 맞는 선물 종류 찾기</td></tr>
          <tr><td>브랜드 검색 (entities/search)</td><td>브랜드 이름으로 찾을 때, 그 브랜드가 들어 있는 선물 종류</td></tr>
          <tr><td>카테고리 순위 (rankings)</td><td>이번 주 순위, 지난주 순위</td></tr>
          <tr><td>순위 기록 (history)</td><td>요즘 뜨는 중, 순위 그래프</td></tr>
          <tr><td>AI 서비스별 언급 (matrix)</td><td>몇 곳의 AI 답변에 나왔는지, 언급 수 (최근 4주)</td></tr>
          <tr><td>함께 언급 (graph)</td><td>아는 사람만 아는, 주로 인용된 출처</td></tr>
        </tbody>
      </table>

      <h2>겹침 주의 · 안전빵</h2>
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
        <li>4주 전 순위가 {RULES.rising.outside}위 밖이거나 없었으면 {RULES.rising.outside + 1}위로 쳐요. 아주 낮은 순위에서 튄 값이 과장되지 않게 하려는 거예요.</li>
        <li>GenRank.com의 측정 방식 큰 버전이 바뀐 주끼리는 비교하지 않고 그래프를 끊어요. (4.x~7.x는 GenRank.com 안내에 따라 이어지는 것으로 봐요.)</li>
      </ul>

      <h2>아는 사람만 아는</h2>
      <p className="formula">
        <b>{RULES.hidden.minRank}~{RULES.hidden.maxRank}위</b> 브랜드 중, 겹침 주의 브랜드와 <b>같은 답변에 {RULES.hidden.minCoAnswers}번 이상</b> 함께 나왔지만
        AI {Sx}곳 중 <b>{S ? S - 2 : 'S − 2'}곳 이하</b>에서만 나온 브랜드. 함께 나온 횟수 순으로 최대 {RULES.hidden.max}개.
      </p>
      <p>같은 질문에 대한 답에서 같이 거론될 만큼 비슷한 선택지인데, 덜 흔하게 추천된다는 뜻이에요.</p>

      <h2>화면에 보여 줄 때 정리하는 것</h2>
      <ul>
        <li>한 브랜드는 한 묶음에만 보여요 (겹침 주의 → 뜨는 중 → 아는 사람만 순서).</li>
        <li>같은 브랜드로 보이는 이름(예: &lsquo;린트&rsquo;와 &lsquo;린트 엑설런스&rsquo;)은 한 번만 보여요. 숫자는 바꾸지 않아요.</li>
        <li>선물로 살 수 없는 이름은 빼요: {[...NOT_A_GIFT].join(', ')}</li>
      </ul>

      <h2>카드 사진</h2>
      <p>카드 위 사진은 GenRank.com 데이터가 아니라 &lsquo;브랜드 이름 + 선물 종류&rsquo;로 찾은 <b>카카오 이미지 검색 결과</b>예요. 겹침 판단에는 쓰지 않아요.</p>
      <ul>
        <li>쇼핑몰 상품 페이지의 사진만 써요. 블로그·카페 사진은 엉뚱한 경우가 많아 쓰지 않고, 쇼핑몰 사진이 없으면 사진 칸을 비워 둬요. 3일마다 새로 찾아요.</li>
        <li>검색 결과라 그 브랜드의 대표 상품이 아닐 수도 있어요. 사진 아래 사이트 이름을 누르면 원래 상품 페이지가 열려요.</li>
      </ul>

      <h2>네이버 쇼핑에서 가격 보기</h2>
      <p>카드의 &lsquo;네이버 쇼핑에서 가격 보기&rsquo;는 &lsquo;브랜드 이름 + 선물 종류&rsquo;(예: 로이스 초콜릿)로 네이버 쇼핑을 검색한 화면을 새 창으로 열어요. 이 서비스는 가격을 받아 오거나 상품을 고르지 않고, 광고·제휴 링크도 아니에요.</p>

      <h2>선물 직접 찾기</h2>
      <p>첫 화면에 적은 말로 GenRank.com 상품 카테고리를 찾아요. 먼저 카테고리 이름에서 찾고(이어폰처럼 흔한 말은 &lsquo;오디오&rsquo;로 바꿔 찾아요), 없으면 GenRank.com 검색으로 그 말이 들어간 질문이 있는 카테고리를 찾아요. 브랜드가 10개보다 적은 카테고리는 빼요.</p>
      <p>&lsquo;배달의민족&rsquo;처럼 브랜드 이름을 적으면 GenRank.com 브랜드 검색으로 그 브랜드가 들어 있는 선물 종류를 보여 드려요. 결과 화면 맨 위에 그 브랜드의 이번 주 순위와 &lsquo;AI 몇 곳 중 몇 곳 답변에 나왔는지&rsquo;를 적어요. 순위는 받은 상위 50위 안에서만 찾아요.</p>
      <p>GenRank.com 이용 한도를 지키려고 하루에 처음 여는 선물 종류 수에 상한을 뒀어요. 한 번 연 선물 종류는 그 주 내내 저장해 둔 결과로 바로 보여 드려요.</p>

      <h2>얼마나 자주 바뀌나요</h2>
      <p>GenRank.com은 한국 지수를 매주(일요일 시작) 측정해요. 새 주 측정이 끝나면 다음 방문 때 새 결과로 바뀌어요. 새 데이터를 받지 못하면 지난 결과를 측정 주와 함께 보여 드려요.</p>

      <p className="source">출처: <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a> · 이 서비스는 GenRank.com의 데이터를 선물 고르기에 맞게 다시 묶어 보여 주며, GenRank.com이 특정 브랜드를 보증하지 않아요.</p>
    </article>
  );
}
