# 선물 겹침 방지기 — 작업 규칙

GenRank.com 개발·영상 공모전 2027 개발 트랙 출품작. 마감 2027-01-11 23:59 KST.
한 줄 소개: "선물 사기 전에, 남들도 AI한테 물어보고 똑같이 살 선물인지 확인하는 도구"

## 대회 예선 조건 (하나라도 빠지면 탈락)
- 배포 주소가 열린다
- GenRank.com API를 실제로 호출한다
- 모든 결과 화면에 "출처: GenRank.com" (가능하면 해당 GenRank.com 페이지 링크)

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
  - `/categories/{key}/citations` : 주별 인용 출처 도메인 (출처 묶음에 쓸 수 있음)
- 비교 규칙
  - score는 같은 카테고리·같은 주 안에서만 비교
  - methodology 메이저 버전이 바뀐 주끼리는 순위 비교 금지(그래프·변화 계산을 거기서 끊음).
    단, 문서상 4.x·5.x·6.x → 7.x 는 끊김이 아님(2.9.4). 그 이후 새 메이저 번호가 나오면 끊김
  - API는 개수만 줌. 화면엔 "N곳 중 M곳", "Y번 언급"처럼 실제 개수. 비율을 쓰면 계산식을 설명 화면에 공개
- 주: 일요일 00:00 KST 시작, `YYYY-MM-DD`

## 네이버 쇼핑 (상품 사진·가격)
- `https://openapi.naver.com/v1/search/shop.json` 하나만, 서버(lib/naver.js)에서만. 헤더 X-Naver-Client-Id / X-Naver-Client-Secret, 키는 .dev.vars의 NAVER_CLIENT_ID / NAVER_CLIENT_SECRET
- 하루 25,000회. 카드 브랜드만 검색, `shop:{key}:{week}` KV에 3일 보관. 401·403·429면 쉼
- GenRank.com 데이터와 섞지 않음(/api/shop 따로). 화면에 "네이버 쇼핑 검색 결과 · 날짜 기준" 따로 표기, 추천·보증 아님
- 이름이 안 맞으면 사진을 비우고 검색 링크만 (엉뚱한 상품 금지)

## 한도와 캐싱
- 대회 키: 분당 30, 하루 1,000, 월 10,000 (2027-01-19까지). **일요일(KST)은 분당 10, 하루 100**
- 429: `Retry-After` 만큼 기다림. 즉시 재시도 금지(재시도도 분당 카운트에 들어감). `RATE_LIMITED` / `QUOTA_EXCEEDED` 구분
- 503 또는 `X-GenRank-Stale` 헤더: 예전에 계산된 답. 화면에 측정 주 표시
- 응답 ETag → `If-None-Match`로 304 받기 가능
- KV 캐시 키에 week_start 포함. `/runs`로 최신 완료 주를 보고 주가 바뀐 경우에만 새로 받기
- 세 묶음 계산 결과도 "카테고리 × 주" 단위로 KV 저장 → 방문자가 늘어도 API 호출은 늘지 않음
- 캐시가 있으면 오래된 캐시라도 보여 주고 측정 주 표시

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
