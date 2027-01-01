# 선물 겹침 방지기 — 작업 규칙

GenRank.com 개발·영상 공모전 2027 개발 트랙 출품작. 마감 2027-01-11 23:59 KST.
한 줄 소개: "선물 사기 전에, 남들도 AI한테 물어보고 똑같이 살 선물인지 확인하는 도구"

## 대회 예선 조건 (하나라도 빠지면 탈락)
- 배포 주소가 열린다
- GenRank.com API를 실제로 호출한다
- 모든 결과 화면에 "출처: GenRank.com" (가능하면 해당 GenRank.com 페이지 링크)

## 심사 기준 (2026-12-26 공식 페이지 https://www.genrank.com/ko-kr/contest 확인, 항목마다 10점)
- 독창성 / 데이터의 새 쓰임 / 사용자와 문제 / 핵심 기능 / 디자인과 만듦새 / 검색 노출 / GenRank.com 연결 / 안정성 / 확산 2개(스타·포크, 소개 글·영상 반응: 2027-01-15 집계)
- 예선: 배포 주소·커밋 주소·공개 시연 영상이 열림, API 사용, 화면에 "출처: GenRank.com"
- 'AI 기반', '한눈에', '인사이트', '스마트한' 같은 빈말 금지. 데이터를 보여 주는 곳마다 해당 GenRank.com 페이지(카테고리·브랜드·질문 `/ko-kr/q/{slug}`) 링크

- README는 앞 6,000자쯤까지만 심사위원에게 가는 것으로 보인다. 2027-01-01 제출에서 API 표가 6,047자로 밀리자 "API 경로가 없다"로 6명 모두 0점(69.6 → 65.1, 바로 앞 5,938자의 실행 방법은 있다고 했다). 실행 방법·API 경로·확인할 곳·다시 여는 까닭은 5,500자 안에 둔다(test/readme.test.js)

## 표현 규칙
- AI 추천 순위 = "AI 답변에 얼마나 자주 나왔나"일 뿐. 품질·판매 순위처럼 말하지 않는다
- 우리 관점: AI가 많이 추천 = 남들도 고를 가능성이 큼(흔함). 좋다/나쁘다 판단 없음
- 브랜드를 근거 없이 깎아내리지 않는다 ("흔하다"는 표현은 개수 근거와 함께)
- 가공·부분·지난 데이터를 GenRank.com의 결론처럼 보이게 하지 않는다. GenRank.com이 브랜드를 보증하는 듯한 표현 금지
- 지수를 통째로 다시 제공하는 순위 사이트/DB처럼 만들지 않는다 (선물 겹침 판단이라는 자체 기능이 중심)

## API (문서: https://www.genrank.com/api/v2/docs.md, 로컬 사본 scripts/samples/docs.md)
- Base `https://www.genrank.com/api/v2`, 전부 GET, `Authorization: Bearer ${GENRANK_API_KEY}`, 모든 요청에 `language=ko`
- CORS 없음 → 브라우저에서 직접 호출 금지. Pages Functions에서만 호출
- 오류 본문은 항상 `{ error, code }`. 301(브랜드 병합: `redirected_to`), 404 `WEEK_NOT_MEASURED`, 410 `GONE`
- 주로 쓰는 엔드포인트
  - `/runs` : 주별 측정 상태. `status=completed`인 최신 주가 확정 데이터
  - `/models` : AI 서비스(surface) 목록과 가중치. **개수·이름 하드코딩 금지**
  - `/categories?q=` , `/categories/{key}` (`rollup.weeks_measured`, `latest_week`, `methodology_version`)
  - `/categories/{key}/rankings` : `week_start`, `previous_week`, `rankings[].rank/score/previous_rank`(신규·비교불가면 null). limit ≤100
  - `/categories/{key}/history` : `weeks[]`(주별 methodology_version), `points[]`(week_start, entity_id, rank, score). top ≤50
  - `/categories/{key}/matrix` : 최근 4주 창. `surfaces[]`, `rows[].cells[]` = {model_id, trials, mentions}. trials는 같은 카테고리에서 행마다 동일
  - `/categories/{key}/graph` : 최근 4주 함께 언급 그래프. `nodes[].answers`, `edges[]`{a,b,answers,questions,surfaces}, `sources`(도메인)
  - `/categories/{key}/citations` : 주별 인용 출처 도메인 . `answers[]`(AI별 답 수), `types[].by_model`, `domains[]`
  - `/categories/{key}/questions`, `/questions/results?slugs=` (질문 하나 = 1건) : 실제 질문과 AI별 답에 나온 브랜드
- 실제 질문·인용 출처 (lib/insights.js, /api/insights/{key}): 카테고리 × 주 한 번, 최대 6건(질문 목록 1 + 질문 4 + 출처 1)
  - `ins1:{key}:{week}` KV 30일 보관, 하루 상한 `cap:ins:{day}` 평일 300·일요일 12 (세 묶음 몫을 남김)
  - 실패해도 결과 화면은 그대로, 두 섹션만 안 보임
- 동네 꽃집 (lib/local.js, /api/local, /api/local/{slug}, 화면 /local): GenRank.com 지역 지수 중 선물과 맞는 건 `services-events-florists`(꽃집)뿐
  - 지역 데이터는 질문 경로로만 읽힘(순위·matrix는 전국만). 질문 slug `{leaf}--{지역 slug}`, `/questions/results`의 `cells_4w`로 4주 AI별 언급
  - `/regions` 주 1번(`reg1:{week}`), 지역 결과 `loc1:{slug}:{week}` 30일, 하루 상한 `cap:loc:{day}` 평일 150·일요일 10. 목록에 없는 지역은 GenRank.com을 부르지 않음
  - 출처 링크 `/ko-kr/c/services-events-florists/r/{지역 slug}`. '네이버 지도에서 찾기'는 검색 링크만(GenRank.com 데이터 아님)
- 내가 고른 브랜드·지난주보다 (lib/picks.js, /api/picks/{key}, 결과 화면 #check): API를 새로 부르지 않음. `raw:{key}:{week}`의 rankings·matrix·graph·history만 읽음
  - 50위 안 브랜드마다 overlapLevel(세 묶음과 같은 식), 위험 높음 이상이면 graph로 대안(함께 2번+, AI S-2곳 이하, 흔한 브랜드 변형 제외) 최대 3개. HIDDEN_BRANDS·NOT_A_GIFT 제외(지난주 비교는 NOT_A_GIFT만)
  - 지난주 비교는 10위 안만(1위 변화·들어옴·나감), 메이저 버전 끊기면 비교 안 함(이유는 why: METHOD·NO_RECORD, 화면 문구도 다름). 이번 주 순위는 있는데 history가 지난주에서 끝난 종류가 있어 withThisWeek(groups.js)가 이번 주 순위를 기록 끝에 붙인다. 공유 링크 `/c/{slug}?b={brand slug}`
- 첫 HTML·검색 노출 (lib/first-html.js, functions/_middleware.js, functions/sitemap.xml.js, scripts/prerender.mjs): 심사 기준 '검색 노출'. 첫 화면·계산 방법은 빌드 때 HTML로, 나머지는 KV만 읽어 본문과 `#boot` JSON을 넣음(useApi가 바로 이어받고 뒤에서 새로 받음). GenRank.com 호출 없음. 화면 문구를 바꾸면 여기 문구도 같이. sitemap엔 카드 브랜드만(순위 전체 금지). 선물 방은 noindex
- 사실 규칙: '1위', '가장 많이', '가장 흔한'이라고 말하는 곳(by_ai, weekly, 설 특집 top)은 HIDDEN_BRANDS를 빼지 않는다. 카드·고르기 목록에서만 뺀다
- 첫 화면 결과 (lib/home.js, home-html.js, odds.js, dates.js, /api/home): API를 새로 부르지 않음. `groups:`·`raw:`만 읽어 `home3:{week}`(43개 다 모이면 30일, 모자라면 10분)와 `home3:latest`에 저장. 새 주가 덜 모였으면 다 모인 지난 주를 보여 줌
  - 몇 명이면 겹칠까: p = mentions/trials, `1−(1−p)^N−N·p·(1−p)^(N−1)`. 실제 구매가 아니라 '추천받을 가능성'이라고만 말한다. 계산식은 /how#odds
  - 문구는 home-html.js 한곳(첫 HTML의 [data-slot]과 React가 같이 씀). 음력 명절 날짜는 dates.js LUNAR 표(2029년까지)
- AI마다 1순위 (lib/picks.js topByAI, 결과 화면 #ai): picks 응답의 by_ai. matrix cells 그대로(mentions/trials), 같은 수면 최대 3개
- 선물 방 (lib/room.js, /api/room, 화면 /room/{id}, 만들기는 첫 화면 입력칸 RoomForm·결과 화면 버튼 RoomStart): Cloudflare D1 바인딩 ROOMS (KV는 하루 쓰기 한도가 작아 캐시와 나누지 않음). 표는 코드가 처음 쓸 때 만듦
  - 쓰기만 POST 허용(_middleware: 같은 사이트 Origin·JSON·2KB), 브랜드는 저장된 이번 주 순위 목록에 있는 것만, 한 기기 한 개, 이미 고른 브랜드는 409 TAKEN
  - 한 방에서 43개 종류를 모두 고름(picks.cat_key, POST pick의 key). 같은 종류 + 같은 브랜드만 막음. rooms.cat_key는 처음 보여 줄 종류일 뿐. 예전 표에는 코드가 cat_key를 붙이고 채움(addKindColumn)
  - 방 이름·별명·브랜드만 30일. 하루 방 만들기 IP 해시(날짜 섞음)당 10개·전체 2000개, 고르기는 바꾸기까지 IP당 시간 120번(lib/tries.js가 횟수를 셈, 부탁 링크 답은 20번), 방당 30명
- 설 특집 (lib/overview.js, /api/overview, 화면 /seollal): API를 새로 부르지 않음. 결과 화면이 저장한 `groups:{key}:{week}`·`raw:{key}:{week}`의 matrix만 읽음
  - 종류별 "AI 모두의 답에 나온 브랜드 수" → 같으면 "S-1곳 이상" 순. 종류끼리 score 비교 금지. 이번 주 데이터 없는 종류는 빼고 화면에 적음
  - `ov5:{week}`: 43개 다 모이면 30일, 모자라면 10분. 키 버전을 올려 배포한 뒤에는 `/api/overview`를 한 번 연다(그 전까지 /seollal 첫 HTML에 본문이 없다)
- 비교 규칙
  - score는 같은 카테고리·같은 주 안에서만 비교
  - methodology 메이저 버전이 바뀐 주끼리는 순위 비교 금지(그래프·변화 계산을 거기서 끊음).
    단, 문서상 4.x·5.x·6.x → 7.x 는 끊김이 아님(2.9.4). 그 이후 새 메이저 번호가 나오면 끊김
  - API는 개수만 줌. 화면엔 "N곳 중 M곳", "Y번 언급"처럼 실제 개수. 비율을 쓰면 계산식을 설명 화면에 공개
- 주: 일요일 00:00 KST 시작, `YYYY-MM-DD`

## 빼 둔 반지 (첫 화면 `/`, 예전 첫 화면은 `/gifts`)
- 재기: src/components/RingTool.jsx. 원의 지름(mm) = 픽셀 ÷ 화면 1mm 픽셀(카드 53.98mm·500원 26.5mm로 맞춤, `gr-ring-scale`. 맞춘 때의 devicePixelRatio를 `gr-ring-dpr`에 같이 두고, 브라우저를 확대하면 scaleAt으로 바로잡음). 틈이 막 사라진 순간의 지름이 안지름
- 카드 맞추기 그림은 세운 카드의 아래쪽(칩, 둥근 아래 끝, 위는 흐림)으로 그린다. 가로로 긴 네모로 두면 카드를 눕혀 올리게 되고, 위 끝을 그리면 작은 폰에서 진짜 카드가 단추를 덮는다. 처음에는 양옆이 화면 안에 다 보이는 크기에서 시작한다(fitStart)
- 재는 동작: 단추를 누르고 있으면 growBy(lib/ring.js)대로 빛이 커지고 떼면 멈춤(Hold). 13.9mm 전에 떼면 톡 누른 것으로 보고 처음으로. 뗀 터치가 '결과 보기'를 누르지 않게 0.5초 막음(letGo). 재는 동안 안내 글 자리를 가장 긴 말에 맞춰 두어(Steady) 빛의 중심이 움직이지 않게 한다. 좌표 없는 click(음성·스위치 조작)은 한 번에 시작하고 한 번 더에 멈춘다. ±와 밀기는 고칠 때만
- 사고 나서 고칠 수 있나: lib/ring.js RESIZE(브랜드 공식 안내에서 확인한 말만). 콰트로는 구매 후 조절 불가·평소보다 한 사이즈 크게. 답에서 센 수는 pairRow의 fix(readFix), 첫 화면 quatreBlock(AI마다 센 수는 부쉐론 화면에만 둔다: AI끼리 견주는 화면은 심사 기준이 '이미 많이 나온 것'으로 적었다). 말할 때 '질문이 수선을 묻지는 않았다'를 같이 적음
- 서비스 이름은 모든 화면·제목·미리보기에서 '빼 둔 반지' 하나. '선물 겹침 방지기'는 카카오 앱 이름으로만 남아 있다
- 재는 동안 화면이 밀리거나 확대되지 않게 잠근다(rt-lock). 이미 확대돼 있으면 재지 못하게 하고 되돌리라고 알린다(rt-zoomed). 누르던 손가락만 보고, 알림 같은 것에 끊기면 그 크기에서 이어서 누른다
- 화면 크기를 맞춘 뒤 잰 값은 `gr-ring-last`(sessionStorage)에 두어 새로고침해도 남고 탭을 닫으면 사라진다. 지우는 단추는 모두 이것도 지운다. 되살린 값(`old`)은 새로 잰 값과 섞지 않는다(다른 반지일 수 있다)
- 잰 값에는 그때의 devicePixelRatio(`dpr`)를 같이 둔다. 카드로 바로잡을 때 scaleAt을 먼저 적용한다
- 화면 크기를 안 맞춘 값은 `gr-ring-rough`에 7일(savedRough). 다시 열면 이어서 카드·500원으로 바로잡고, 바로잡거나 지우면 없앤다
- 첫 장면의 말(heroLine)은 재는 법 한 줄과 재면 나오는 것 한 줄. 콰트로 사실은 콰트로 타일에서만(첫 장면에도 두니 심사평이 갑자기 나오고 두 번 나온다고 했다). 화면에 올려 재기·몰래 재기는 이미 있는 앱이 여럿이라 '처음'이라고 쓰지 않는다. 시범 결과는 콰트로를 먼저 골라 두고, 크게 틀리면 missLine. 콰트로 타일은 제목(quatreFixTitle)에 사실 한 줄만, 81편과 3편은 바로 아래 본문에 나란히(3편만 적으면 무엇을 센 수인지 한 번에 안 읽히고, 제목에 다 넣으면 네 줄이 된다). 출처(heroFrom)는 단추 아래(RingTool의 foot). 다시 온 사람은 index.html의 작은 스크립트가 .back을 붙여 첫 장면 자리를 미리 맞춘다. 저장 키를 바꾸면 거기도 바꾼다
- 받은 AI 답 붙여 넣기: lib/paste.js, PasteAnswer.jsx(첫 화면은 재기 바로 아래, 잰 뒤에는 결과 아래, `/?demo=answer`). GenRank.com 답을 셀 때와 같은 readRings로 반지를 찾고(팔찌·목걸이는 onlyRings가 뺀다), 말투는 붙여 넣기에서만 쓰는 saysNoFix·readWarn으로 넓게 읽고(공개 편수를 세는 readFix·readPair는 그대로 둔다: 바꾸려면 지난 주 답까지 다시 세야 한다) 새 호출은 없다. 글은 보내지도 저장하지도 않고, 화면에 글을 HTML로 옮기지 않는다. 이번 주 답으로 해 보기(sample)는 여러 답의 문장을 모은 글이라 '이 답은 안 알려 줬다'고 말하지 않는다. 답을 붙여 넣는 방식은 다른 참가작(0369)에도 있으니 '처음'이라고 쓰지 않는다
- 내 반지로 맞추기(영점): lib/ring.js zeroOf, ZeroRing.jsx, `gr-ring-zero`. runs의 mm는 잰 그대로 두고 sizeOf(결과)와 RingTool의 읽는 값에만 더한다. 0.7mm를 넘으면 저장하지 않고, 화면 크기를 다시 맞추면(saveScale) 지운다. 시범·친구 부탁·안 맞춘 값에는 쓰지 않는다
- 첫 화면 순서: 재기 → (저장한 호수) → 받은 AI 답 붙여 넣기와 호수 밀기(#answer 한 구역: 비어 있으면 이번 주 답에 많이 나온 반지 셋. 2027-01-01 모의 채점에서 첫 화면이 길다고 해 둘을 합쳤다) → 상대가 반지를 빼기 전에(화면 크기 미리 맞추기, 가리기 메모 보기, 기념일 적기: 다시 올 이유가 스크롤 한참 아래에 있다는 지적이 여럿이라 바로 다음으로 올림)(러브와 트리니티 구역은 /ring/cartier로 옮겼다: 붙여 넣은 답이 같은 말을 자기 답으로 보여 준다) → 이번 주 처음 나온 반지(앞선 주 모두 0편일 때만, 아니면 가장 많이 나온 반지)와 지난주와 가장 달라진 반지 freshLine(기념일 적기 바로 아래. 이번 주 반지 목록에 가격 링크는 없음, 눈금자·다른 브랜드는 싣지 않고 `/ring/{호수}`로 링크. 심사평이 첫 화면 글이 길다고 했다) → 콰트로 사실(AI마다 센 수는 /ring/boucheron 링크로) → 답을 세어 찾은 것 둘(factsBlock: 72편 중 42편, 커플링과 웨딩 밴드의 차이) → 친구 부탁. 2027-01-01에 첫 화면을 줄이면서 구역 둘을 factsBlock 하나로 합치고 접시·상자 그림을 뺐다. 첫 화면에 구역을 더하지 않는다. 시범을 두 호 이상 다르게 쟀으면(MissedResult) 주문 숫자를 보여 주지 않는다. 대신 '정답 크기로 결과 보기'를 누르면 정답 크기로 문의 글까지 볼 수 있다(심사위원이 한 번에 못 맞혀도 끝까지 보게). 기념일 적는 칸(dayTile)은 잰 결과 바로 아래에(주문할 날까지 그 자리에서 보이고, 저장한 호수 구역은 같은 말을 되풀이하지 않는다), 재기 전에는 '기념일 적기'를 눌렀을 때만, 적어 두면 첫 장면과 #keep에 남은 날
- 재는 화면 하나가 '한 번'이다(info.take). ±로 고쳐 '결과 보기'를 다시 누르면 앞의 값을 바꾸고 at을 이어 쓴다. '한 번 더 재기'만 가운데 값에 더한다. 결과가 있을 때 재는 화면에서 크기를 다시 맞추면 onRefit이 결과도 바로잡는다. refitAll은 지금의 dpr을 같이 담는다(안 담으면 두 번 곱한다)
- 저장한 줄은 at(잰 때)이나 ask(부탁)로 찾아 덮는다. 새로고침 뒤에도 Result·Ask는 저장한 반지와 손가락에서 이어 간다. 시범을 해 본 뒤 '진짜 반지 재기'를 누르면 앞서 진짜로 잰 값을 되돌린다(measuredBefore)
- 부탁 링크 한도는 남은 줄 수와 만든 횟수(tries의 askmake) 둘 다로 센다. 지우고 다시 만들어도 한도에 닿게
- 까르띠에 러브는 스몰(+1)과 클래식(+0) 둘을 보여 준다. 공식 표의 러브 줄은 스몰 제품 번호뿐이고 클래식(B40846)은 '다른 컬렉션 전체 모델' 줄이다(2026-12-30 확인). AI 답에도 '러브링 클래식 모델'이 나온다
- 표: lib/ring.js. 불가리·티파니·까르띠에·부쉐론 한국 공식 표를 옮긴 값만. 식으로 지어낸 호수를 넣지 않는다. 표를 확인하지 못한 브랜드는 그렇게 적는다. 티파니는 한 칸이 둘레 1.3mm라 두 사이즈의 가운데면 '5.5~6 사이'를 같이 적는다(sizesOf의 or)
- 데이터: lib/ring-data.js(`/api/ring`, `ring9:{week}`, 배포 직후엔 예전 `ring8`을 보여 줌). 브랜드는 `raw:` matrix만, 질문 셋(주얼리·커플링·웨딩 밴드)만 주 1번 3건 새로 받음. 읽은 답은 `ringw1:{week}`(400일)에 두고 다시 받지 않음(`says`가 없는 예전 형식만 한 번 새로 받음).
  - `/questions/results`는 일요일에 측정 중인 다음 주 답을 먼저 준다. `/runs`의 측정이 끝난 주와 셋 다 같을 때만 쓴다(readWeek, lib/ring-count.js). 다르면 한 시간 쉼. 모든 주를 응답에서 세고(지난 주는 fillPast가 /questions/{slug}/results?week=로 한 번에 한 주, 주마다 한 번, 일요일 제외), ring-rows.js 기록은 아직 못 받은 주와 이번 주 응답을 못 받았을 때(rings.live=false, 1시간)만 쓴다
  - 새 주는 ring-facts.js 합계에 더함(sumFacts, 빠진 주는 화면에 적음). 편수마다 그 질문의 링크를 따로 단다(ringSource). AI마다 센 수는 facts.ai, 잰 결과의 AI 고르기(askedAIs)에 씀. 그 AI가 표 있는 반지를 말하지 않았으면 모든 AI로 보여 준다. talkTitle은 센 결과에 따라 바뀜. 화면 조각은 lib/ring-html.js 한곳(첫 HTML의 data-slot과 React가 같이 씀)
- 반지 이름: lib/ring-lines.js(11개. 러브·트리니티·밀그레인·T는 브랜드까지 맞을 때만, 나머지는 이름으로 셈). 잰 결과(orderList·orderBlock)는 이 편수 순서, 최대 5개. 공식 표가 없는 반지는 숫자 없이 이름만
- 질문 주소 `/q/{slug}` 3개(questionBlock, /api/ringq): 센 답을 하나씩. lib/ring-rows.js는 서버에서만 import(화면 번들에 넣지 않음)
- 말하기: "AI는 반지 말고 목걸이를 권해요"처럼 뭉뚱그리지 않고 "72편 중 42편"으로. 0편을 말할 때는 질문이 사이즈·재는 법을 묻지 않았다고 같이 적음. 42편은 '사이즈 때문에'라고 쓰지 않는다: 사이즈를 말한 문장이나 바로 옆 문장에서 권한 답을 센 것이고, 2편은 권한 문장이 취향을 까닭으로 든다('사이즈 이야기를 하며')
- 재는 순서: 첫 장면(intro, 폰 위의 반지 phone-gap.webp가 걷히며 phone-fit.webp) → 바로 재기 → 처음이면 결과에서 카드로 바로잡기(친구 부탁 화면만 카드 먼저, cardFirst). 그림(public/img의 phone-*, bands, dish, box, ring)은 scripts/pictures/render.py(Blender) → export.mjs로 만든다. ring.webp는 한 변 30mm, 안지름 17.3mm 비율을 지킨다(시범 재기에 그대로 씀). og도 이 그림을 쓴다
- 결과가 있으면 메뉴를 고정하지 않는다(ring.css `:has(#result)`). 고정하면 카드로 맞춘 뒤 결과가 64px 밀려 단추가 화면 밖으로 나간다. 폰을 가로로 돌리면 빛은 왼쪽, 단추는 오른쪽
- 폰(<760px)에서는 첫 장면 아래 구역을 모두 왼쪽에 맞춘다. 결과 목록은 이름이 왼쪽, 주문할 숫자가 오른쪽 끝이고 머리글 줄은 없다. 답 편수 그림은 tally(답 한 편 = 동그라미 하나) 하나만, 콰트로와 러브·트리니티 두 곳에만 쓴다
- 결과: 폰 한 화면(360×740)에 호수·반지 다섯 줄·단추 둘, 손가락·매장·자세한 출처는 그 아래 '주문하기 전에'. 화면 크기를 안 맞춘 값은 'N호쯤'만 보여 주고 주문 숫자·복사·저장은 없음. 카드로 맞추면 refit()이 잰 값을 바로잡음(다시 안 재도 됨, 재던 중에 맞춰도 같음). 반지 줄은 고르는 단추(라디오)이고 문의 글·가격 보기가 고른 반지로 움직임. 문의 글을 복사하면 단추 아래(#od-next)에 복사한 글과 매장 찾기가 이어짐. 브라우저가 복사를 막으면 복사했다고 하지 않고 글을 길게 눌러 복사하라고 한다. 시범 결과에서는 '매장 문의 글 보기'로 같은 자리에 보여 주기만 하고 복사하지 않는다(시범 숫자가 매장에 가면 안 된다. 반지 없는 심사위원도 끝까지 볼 수 있게). 같은 11호라도 16.3mm와 16.5mm는 숫자가 하나 달라서, 보통과 다르면 까닭을 적음(sideLine). 화면 사진은 README 글과 같은 16.3mm로 찍는다. 이름은 AI가 말한 그대로('까르띠에 러브'), 모델은 따로 작게. 재기 전에도 첫 화면 #ho-pick을 밀면 숫자가 바뀜. 브랜드별 숫자는 눈금자(rulerOf/rulerBlock, 자리는 공식 표 둘레 그대로)와 한 줄씩, 카드 격자로 되돌리지 않는다. 호수·브랜드마다 og 그림(`npm run og`)
- 캘린더 알림: lib/remind.js, `/api/remind?d=`. 저장 안 함, 네 주 전, 제목·본문에 반지라는 말도 사이트 링크도 넣지 않는다(누르면 반지 재는 화면이 열린다)
- 매장 문의 글(StoreAsk, Ring.jsx)은 잰 결과·저장한 호수·부탁한 사람의 결과가 같이 쓴다. '모두 지우기'는 저장한 것뿐 아니라 화면에 남은 잰 값과 기념일 칸까지 지운다. 기념일 칸을 비우고 나오면 저장한 날도 지운다. 지난 기념일은 다음 해 같은 날로 넘긴다(comingDay). 호수가 크게 뜨는 결과 화면에도 '가리기'를 둔다
- 저장한 호수의 숫자는 늘 그때 잰 안지름으로 낸다(keptId, #kept-nums). 호수의 대표값(idOfHo)으로 다시 계산하면 같은 호수라도 브랜드 숫자가 하나 어긋날 수 있어 `/ring/N`으로 보내지 않는다
- 시범 반지(sampleRing, lib/ring.js): 할 때마다 8~16호 중 하나. 재기 전에 보기 넷에서 눈으로 맞혀 보고(RingTool quiz, 첫 화면만), 결과에서 눈·잰 값·정답을 견준다. 첫 화면 그림에 14호가 적혀 있으니 크기를 고정하지 않는다. 진짜 반지와 부탁 화면에는 넣지 않는다
- 컴퓨터(넓은 화면 + 마우스)에서는 시범 반지 단추를 빨갛게 앞세운다(ring.css의 .rt-two). 편수 옆에는 그 편수를 센 기간만 적는다(orderNote의 span)
- 친구에게 보내기: 시범 결과(shareSame: 같은 크기의 시범 반지가 열린다. 정답은 주소에 글자 하나로만)와 콰트로 사실(shareQuatre, `/ring/boucheron`). 보내는 글에 잰 호수를 넣지 않는다
- 주소: `/ring/{5~25}` 호수별, `/ring/{cartier|tiffany|bulgari|boucheron}` 브랜드별(brandPageBlock). 새 주소는 lib/meta.js·first-html.js·sitemap·App.jsx를 같이 고친다
- 질문 셋의 합계(lib/ring-facts.js)와 docs/ring-answers.md는 `node scripts/ring-answers.mjs`가 만든다(질문 셋: 주얼리 선물, 커플링, 웨딩 밴드). 세는 규칙은 그 답들을 보며 맞춘 것이라 '검증된 정확도'라고 쓰지 않는다
- 부탁 링크: lib/ask.js(D1 ring_asks, 30일). 지우는 단추는 서버의 값까지 지운다(removeAsk, 부탁한 사람만). 목록에서만 빼면 주소를 다시 열었을 때 호수가 보인다. 결과에 언제까지 보이는지와 저장 단추를 둔다. 저장이 막힌 브라우저에서 친구는 보낼 수 있고(visitToken), 만드는 것은 막는다. 잘린 주소의 미리보기도 중립. 미리보기·제목에 반지라는 말을 넣지 않는다. 숫자는 부탁한 사람과 잰 사람에게만
- 디자인(src/ring.css, README의 '화면 디자인'. 심사위원은 README를 먼저 읽어 근거를 다른 문서로 옮기지 않는다: 옮긴 뒤 공식 디자인 점수가 9.2에서 6으로 내려갔다): 흰색·#f5f5f7 바탕, 기기의 어두운 모드를 따름. 재는 동안만(.rt-dark) 늘 까맣고 무채색. 강조색은 styles.css의 빨강 하나, 단추 알약·타일 28px·입력칸 12px. 정확도는 진짜 반지로 재 보기 전까지 숫자로 자랑하지 않는다

## 선물 종류 (lib/catalog.js)
- 7개 분야(GROUPS) 43개. 첫 화면은 분야 칩 + 분야별 한 줄 타일(GiftPicker). 새로 넣을 땐 실제 응답에서 세 묶음이 채워지는지 먼저 확인, 아이콘(src/icons.jsx CAT)·OG(npm run og)도 함께

## 네이버 쇼핑 링크
- 카드마다 "네이버 쇼핑에서 가격 보기" = search.shopping.naver.com 검색 결과로 보내는 링크만 (lib/naver.js). API 호출·키 없음
- 네이버 검색 API는 새로 신청할 수 없어(2026-12 확인) 상품 사진·가격을 직접 받지 않음
- 광고·제휴 아님, GenRank.com 데이터 아님을 화면에 표기

## 카카오톡 공유
- 카카오 앱 '선물 겹침 방지기'(이미지 검색용 앱과 별개). JavaScript 키는 .env.local의 VITE_KAKAO_JS_KEY(빌드 때 들어감, 커밋 안 함)
- SDK 2.8.5 + integrity 고정(src/kakao.js), 결과 화면 열릴 때 미리 받음. 등록 도메인: localhost:8788, gift-overlap.pages.dev
- 메시지 안 링크·사진은 항상 배포 주소(로컬에서 보내도). SDK·키가 없으면 링크 보내기로 대신
- 배포 주소가 바뀌면 카카오 콘솔 도메인과 SITE_ORIGIN을 같이 바꾼다

## 카카오 이미지 검색 (카드 사진)
- `https://dapi.kakao.com/v2/search/image` 하나만, 서버(lib/kakao.js)에서만. 헤더 `Authorization: KakaoAK {KAKAO_REST_API_KEY}` (.dev.vars)
- 카드 브랜드만 검색, `img13:{key}` KV에 브랜드 id마다 보관(규칙 바꾸면 버전 올림). 지우고 다시 받지 않음: warm.mjs가 `?refresh=1`로 부르면 이틀 지난 사진의 상품 페이지를 다시 확인해 맞으면 그대로, 아니면 새로 검색. 페이지가 안 열리면 14일까지 전 사진. 401·403·429면 쉼. /api/images 따로 응답
- 정확도: 상품 이름을 읽을 수 있는 쇼핑몰(톡스토어·선물하기·11번가 등) 사진만 후보 → 상품 페이지 og:title 검사(lib/verify.js)를 통과한 사진만. 통과 못 하면 사진 없이 아이콘
  - 브랜드 이름(+GenRank.com aliases, /entities/{id} 30일 보관)이 첫 세 낱말 안에서 시작, 선물 종류 낱말(catalog WORDS) 포함, 부속품·중고 낱말 없음
  - Cloudflare 함수 바깥 호출 한도 때문에 요청당 브랜드 3개씩 나눠 검사(pending), 화면이 다시 물어 채움
  - 블로그·뉴스·쇼핑하우 사진은 검사할 수 없어서 쓰지 않음 (그래서 와인·향수·주얼리·스마트워치는 사진이 거의 없음)
- 화면에 "사진: 사이트 이름"(원문 링크)과 "카카오 이미지 검색 결과, GenRank.com 데이터 아님" 표기
- 검사 통과 사진이 없는 카드는 선물 종류 아이콘. 직접 고른 사진(public/brand-photos)은 저작권 때문에 2026-12-26에 모두 뺌. 남의 사진을 저장소에 넣지 않는다

## 한도와 캐싱
- 대회 키: 분당 30, 하루 1,000, 월 10,000 (2027-01-19까지). **일요일(KST)은 분당 10, 하루 100**
- 429: `Retry-After` 만큼 기다림. 즉시 재시도 금지(재시도도 분당 카운트에 들어감). `RATE_LIMITED` / `QUOTA_EXCEEDED` 구분
- 503 또는 `X-GenRank-Stale` 헤더: 예전에 계산된 답. 화면에 측정 주 표시
- 응답 ETag → `If-None-Match`로 304 받기 가능
- KV 캐시 키에 week_start 포함. `/runs`로 최신 완료 주를 보고 주가 바뀐 경우에만 새로 받기
- 일요일에는 지난 결과가 있는 종류를 새로 받지 않는다(getGroups·getInsights). `/runs`는 `lock:runs`로 한 번만, 실패하면 30분 쉼. 잠금을 KV에 못 쓰면 GenRank.com을 부르지 않고 지난 결과를 보여 준다
- 저장 기간은 가리키는 `:latest` 키와 같은 30일로 둔다. 짧으면 새 주가 늦을 때 지난 결과까지 사라져 화면이 빈다. 측정 중인 다음 주의 답(`week_start`가 더 큰 것)과 예전에 계산된 답(stale)은 지난 결과를 덮지 않는다
- `kv.putJSON`은 저장이 거부되면(무료 하루 쓰기 1,000번 등) 오류 대신 false. GenRank.com을 부르기 전의 잠금·하루 상한은 `stored()`로 확인하고, `:latest`는 결과가 저장된 뒤에만 옮긴다. `raw:`를 `groups:`보다 먼저 저장한다
- 세 묶음 계산 결과도 "카테고리 × 주" 단위로 KV 저장 → 방문자가 늘어도 API 호출은 늘지 않음
- 캐시가 있으면 오래된 캐시라도 보여 주고 측정 주 표시
- 미리 채우기: `scripts/warm.mjs`(GitHub Actions `.github/workflows/warm.yml`, 월~토 00:20 KST, 월요일은 06:20에 한 번 더). 배포 주소의 /api를 종류마다 차례로 불러 KV를 채움. 새로 받은 종류 뒤에만 25초 쉼, 503이면 멈춤. 일요일은 한도가 작아 돌리지 않음
  - 로컬 시험은 `WARM_ONLY=coffee,pens node scripts/warm.mjs http://localhost:8788`처럼 몇 개만 (로컬·배포를 같은 날 전부 돌리면 하루 한도를 넘김)

## 휴대폰 속도
- 글꼴: src/fonts/gift-sans.woff2 ('Gift Sans' = Pretendard에서 쓰는 글자만, OFL이라 이름을 바꿈). 화면 문구를 많이 바꾸거나 주가 바뀌면 `npm run font`(배포 주소의 /api/picks만 읽음). 없는 글자는 Pretendard 조각이 채움
- 카드 사진은 카카오 600px 주소 먼저(lib/photo-sources.js). 결과 화면 1위 사진은 _middleware가 KV만 읽어 미리 받기로 적음(heroPhoto, 최대 150ms 기다림)
- 반지 화면만 처음에 받고 나머지 화면은 열 때 받는다(src/pages.js). main.jsx는 그 화면을 받은 뒤에 그린다(첫 HTML이 사라졌다 나오지 않게). 아이콘은 빌드 때 쓰는 굵기만 남긴다(vite.config.js)
- 화면 코드의 정규식에 `(?<!`, `(?<=`를 쓰지 않는다: iOS 16.3 이하에서 앱이 아예 켜지지 않는다(test/ring.test.js가 검사). iOS 15.0~15.3에 없는 at·hasOwn·dialog는 src/old-browsers.js가 채운다. main.jsx의 첫 import여야 한다
- 초점: 누르면 사라지는 단추 뒤에는 `focusOn(id)`, 화면 이동과 '#…' 링크는 `go`·`jumpTo`(src/lib.js)가 초점을 옮긴다. 누르는 동안 막을 단추는 `disabled` 대신 `aria-disabled`와 함수 안 확인(disabled면 초점이 사라진다). 바뀐 결과는 늘 있는 `role="status"`에 한 문장으로만 알린다
- 휴대폰 첫 화면은 public/img/gift.webp를 먼저 보여 주고 다 뜬 뒤 3D로 바뀜. 결과 화면 아래 묶음은 content-visibility: auto
- wrangler는 OneDrive 폴더에서 자주 꺼짐: 복사본에서 배포·로컬 서버를 돌림

## 보안
- 키는 로컬 `.dev.vars`(GENRANK_API_KEY=...)에만. 배포는 `wrangler pages secret put GENRANK_API_KEY`
- `.dev.vars` 내용을 출력·표시하지 않는다
- 키를 코드·로그·에러 메시지·커밋·화면 어디에도 넣지 않는다. 커밋 전 `grk_` 문자열 검사
- 열린 프록시 금지: 쓰는 엔드포인트만 화이트리스트, 파라미터 검증

## 구조
- Cloudflare Pages + Pages Functions, Vite + React (JavaScript)
- `/src` 프론트, `/functions/api` 서버, `/scripts` 데이터 탐색 (`scripts/samples`는 커밋 안 함)

## 진행 방식
- 단계마다 멈추고 보고, 확인 후 다음 단계. 단계 끝에 한국어 짧은 커밋
- push와 배포는 사용자 OK 후
- 디자인: apple.com/kr 원리(무채색 바탕·큰 글자·유리 내비·알약 버튼·회색 타일)를 옮긴 깔끔한 톤 + three.js 선물 상자. 강조색은 리본 빨강 하나, Apple 로고·사진·코드 복제 금지. 라이트·다크 모두. 보라 그라데이션·이모지 금지. 모바일 360px 우선, 숫자는 크게
