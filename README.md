# 빼 둔 반지

**연인에게 몰래 반지를 사 주려는데 호수를 모르는 20~30대가, 상대가 빼 둔 반지를 자기 폰 화면에 올려 호수를 재고 브랜드마다 몇으로 주문할지 확인하는 도구예요.**

배포 주소: https://gift-overlap.pages.dev  
시연 영상(58초): https://youtu.be/xk-W8YRYwCg  
데이터 출처: [GenRank.com](https://www.genrank.com) (GenRank.com 개발·영상 공모전 2027 개발 트랙 출품작)

| 첫 화면 | 카드로 화면 맞추기 | 반지 없이 해 보기 | 잰 결과 |
|---|---|---|---|
| ![첫 화면](docs/screenshots/ring-home.png) | ![카드 맞추기](docs/screenshots/ring-fit.png) | ![시범 반지](docs/screenshots/ring-demo.png) | ![잰 결과](docs/screenshots/ring-result.png) |

360 × 740 휴대폰 크기에서 찍은 화면이에요. 320px 폭까지 가로로 넘치지 않고, 재는 단추가 한 화면 안에 있어요([docs/phone-check.md](docs/phone-check.md)).

## 데이터에서 찾은 것

- **AI는 반지 말고 목걸이를 권해요.** "선물하기 좋은 주얼리는?"에 AI들이 9주 동안 한 답 66편 중 39편이 사이즈 때문에 반지보다 목걸이 같은 다른 주얼리가 낫다고 했어요. 반지를 재는 방법을 말한 답은 0편이에요.
- **AI가 함께 권하는 까르띠에 두 반지는 같은 손가락인데 숫자가 달라요.** 커플링과 웨딩 밴드를 물은 답 132편 중 32편이 러브와 트리니티를 함께 권했는데, 사이즈가 다르다고 알려 준 답은 0편이에요. 까르띠에 공식 표에서 러브 스몰은 트리니티 라지보다 3 커요. ([그 화면](docs/screenshots/ring-pair.png), [까르띠에 화면](docs/screenshots/ring-cartier.png))
- **둘레 54.4mm를 불가리 표는 14호, 티파니 표는 15호로 적어요.** 불가리는 손가락에 줄자를 감은 둘레, 티파니는 반지 안쪽 둘레라 재는 기준도 달라요.

답마다의 판정, 센 문장, 규칙의 한계는 [docs/ring-answers.md](docs/ring-answers.md)에 모두 적었어요. 사이즈표는 세 브랜드의 한국 공식 안내를 2026-12-26에 확인한 거예요.

## 실행하기

Node.js 20 이상이 필요해요.

프로젝트 폴더에 `.dev.vars` 파일을 만들고 이 한 줄을 넣어요.

```
GENRANK_API_KEY=GenRank.com에서 받은 키
```

그다음 두 명령을 차례로 실행해요.

```
npm install
npm run preview
```

http://localhost:8788 에서 열려요. 테스트는 `npm test`예요. `.dev.vars`는 커밋되지 않아요. 카드 사진(`KAKAO_REST_API_KEY`)과 카카오톡 공유(`.env.local`의 `VITE_KAKAO_JS_KEY`)는 없어도 되고, 없으면 아이콘과 링크 보내기로 대신해요.

## 쓰는 데이터 (GenRank.com API v2)

화면의 AI 숫자는 모두 같은 주 API 응답 그대로예요. 브라우저가 아니라 Cloudflare Pages Functions(`functions/api/`)에서만 불러요.

| 엔드포인트 | 화면에서 쓰는 곳 |
|---|---|
| `/runs` | 측정이 끝난 최신 주 확인 |
| `/categories/{key}/matrix` | 잰 결과에서 브랜드를 세우는 순서와 "AI 답 192번 중 78번", AI 서비스별 언급 (AI별 차이) |
| `/questions/results` | 이번 주 AI가 반지 호수를 뭐라고 했는지 (AI 답 원문) |
| `/questions/{slug}/results?week=` | 위의 66편과 132편. 화면이 아니라 `scripts/ring-answers.mjs`가 불러 세고, 결과를 `lib/ring-facts.js`에 적어요 |
| `/categories/{key}/rankings`, `/history` | `/gifts`: 이번 주 순위, 4주 변화 그래프 (순위 변화) |
| `/categories/{key}/graph` | `/gifts`: 같은 답에 함께 나온 덜 흔한 브랜드 |
| `/categories/{key}/questions`, `/citations` | `/gifts`: 실제 질문, AI가 인용한 사이트 (출처) |
| `/regions` | `/local`: 지역마다 AI가 꼽은 꽃집 (지역) |
| `/entities/{id}` | 브랜드의 다른 이름 |

### 저장하고, 새 주가 되면 갱신하기

- `lib/service.js`의 `latestWeek()`가 `/runs`를 보고 최신 완료 주를 정해요. 주가 바뀌었을 때만 새로 받아요.
- `lib/ring-data.js`의 `getRing()`이 반지 화면 데이터를 `ring1:{측정 주}` 키로 Cloudflare KV에 저장해요. 새 주를 덜 받았으면 다 받은 지난 주를 측정 주와 함께 보여 줘요. 다른 선물은 `lib/service.js`의 `getGroups()`가 "종류 × 주"로 저장해요. 방문자가 늘어도 API 호출은 늘지 않아요.
- `lib/genrank.js`의 `callGenRank()`가 `429`의 `Retry-After`를 지키고 바로 다시 부르지 않아요. 쓰는 엔드포인트만 부를 수 있어요.
- GitHub Actions(`.github/workflows/warm.yml`)가 월~토 새벽에 `scripts/warm.mjs`로 저장소를 미리 채워요. 한도가 작은 일요일에는 쉬어요.
- 이 동작은 `test/ring.test.js`와 `test/server.test.js`가 확인해요.

### 주소마다 제목과 본문

`functions/_middleware.js`가 주소마다 제목, 설명, 미리보기 그림(og), canonical을 넣고(`lib/meta.js`), 저장해 둔 결과를 첫 HTML 본문에 써요(`lib/first-html.js`). 자바스크립트를 실행하지 않는 검색엔진도 읽을 수 있어요. 목록은 [/sitemap.xml](https://gift-overlap.pages.dev/sitemap.xml)에 있어요.

| 주소 | 화면 |
|---|---|
| `/ring/cartier`, `/ring/tiffany`, `/ring/bulgari` | 브랜드마다 호수를 바꾸는 표와 AI 언급 수 |
| `/ring/5` ~ `/ring/25` | 호수마다 안지름과 브랜드별 숫자 |
| `/c/{종류}`, `/c/{종류}?b={브랜드}` | 선물 43개 종류와 브랜드마다 겹치기 쉬운지 |
| `/local/{지역}` | 지역마다 꽃집 |

## 왜 만들었나요

- **지금은**: 상대의 반지를 몰래 들고 나가 매장에 가져가거나, 눈대중으로 사고 교환해요. AI에게 주얼리 선물을 물으면 사이즈를 모르면 어렵다거나 목걸이가 낫다는 답이 많고, 재는 방법은 알려 주지 않았어요(위의 66편).
- **이 서비스로는**: 상대가 씻는 동안 빼 둔 반지를 폰에 올리고, 안쪽의 어두운 틈이 사라질 때까지 빛을 키우면 호수가 나와요. 까르띠에·티파니·불가리에서 몇을 달라고 할지도 바로 봐요.

## 쓰는 법

1. **반지 재기**를 누르고, 처음 한 번만 신용카드나 500원 동전에 화면 크기를 맞춰요. 이 폰에만 저장해요.
2. 반지를 올리고 빛을 키우다가 틈이 막 사라졌을 때 멈춰요. 여러 번 재면 가운데 값을 써요. 누가 오면 **가리기**를 눌러 장보기 메모로 덮어요.
3. 호수와 함께, 이번 주 AI가 많이 꺼낸 브랜드 순서로 주문할 숫자가 나와요. 공식 표를 확인하지 못한 브랜드는 그렇다고 적어요.
4. 직접 못 재면 친구에게 부탁 링크를 보내요. 미리보기에는 "잠깐 도와줘"만 나오고, 잰 호수는 부탁한 사람과 잰 친구에게만 보여요.
5. 저장한 호수는 다음에 열 때 첫 화면 바로 아래에 있어요. 밸런타인데이까지 남은 날과, 매주 바뀌는 브랜드 언급 수를 함께 볼 수 있어요.

화면으로 잰 값이라 한 호쯤 다를 수 있다고 화면에도 적었어요. 만든 사람이 진짜 반지로 재 봤을 때는 한 호 안쪽이었지만, 여러 반지와 폰으로 잰 정확도는 아니에요.

데이터가 없거나 느리거나 받지 못할 때의 화면은 [?demo=empty](https://gift-overlap.pages.dev/?demo=empty), [?demo=slow](https://gift-overlap.pages.dev/?demo=slow), [?demo=error](https://gift-overlap.pages.dev/?demo=error)로 볼 수 있어요.

## 다른 선물도: 선물 겹침 방지기

반지가 아닌 선물은 `/gifts`에서 봐요. 4명이 각자 AI에게 주얼리 선물을 물으면 둘 이상이 Cartier를 추천받을 가능성은 54%예요(2026년 12월 20일 주, 최근 4주 AI 답 192번 중 78번으로 계산. 실제 구매 조사가 아니에요). 친구끼리 겹치지 않게 고르는 선물 방, 43개 종류의 규칙과 화면은 [docs/gifts.md](docs/gifts.md)에 있어요.

## 만든 방법

- Cloudflare Pages + Pages Functions, KV(응답 저장), D1(부탁 링크와 선물 방, 30일), Vite + React, `node:test`
- 화면(`src/`), 서버(`functions/api/`), 계산 규칙과 저장(`lib/`), 테스트(`test/`), 다시 세기(`scripts/ring-answers.mjs`)
- 반지 그림과 선물 상자는 three.js로 직접 만든 3D예요. 아이콘은 Phosphor, 글꼴은 Pretendard에서 쓰는 글자만 모은 'Gift Sans'(OFL 1.1)예요.
- AI 도구: 코드와 화면 문구는 Claude Code(Anthropic)와 함께 썼어요. 선물 겹침 방지기의 아이디어, 기능과 디자인 방향, 화면 확인은 만든 사람이 했어요. 반지 재기는 만든 사람의 요청으로 Claude가 후보를 견줘 제안하고 만들었어요.
- API 키는 서버 비밀 값으로만 들어가고, 저장소와 화면 어디에도 없어요.

## 출처

순위, 언급 수, 질문, AI 답, 인용 출처, 지역 데이터는 모두 [GenRank.com](https://www.genrank.com) API에서 나와요. AI 답변에 얼마나 자주 나왔는지를 센 것이고, 제품의 품질이나 판매 순위가 아니에요.

GenRank.com 데이터가 아닌 것: 반지 사이즈표([불가리](https://www.bulgari.com/ko-kr/others/ring), [티파니](https://www.tiffany.kr/client-services/size-guide.html), 까르띠에 한국 공식 안내), 동전 크기([한국은행](https://www.bok.or.kr/portal/main/contents.do?menuNo=200367)), 카드 크기(ISO/IEC 7810), 카드 사진(카카오 이미지 검색, 사진마다 원문 링크), 네이버 쇼핑 검색 링크. 광고나 제휴는 없어요.
