# AI 답 붙여 넣기와 영점 맞추기 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. 이 세션에서 바로 만든다(Native).

**Goal:** 받은 AI 답을 붙여 넣으면 반지마다 주문할 숫자를 보여 주고, 호수를 아는 내 반지로 재는 오차를 바로잡는다.

**Architecture:** 새 계산은 `lib/paste.js`(글 읽기)와 `lib/ring.js`(`zeroOf`)에 두고 화면은 `src/components/PasteAnswer.jsx`, `src/components/ZeroRing.jsx`가 그린다. 잰 값(`runs[].mm`)은 그대로 두고 영점은 `sizeOf(runs, zero)`에서만 더한다. 카드로 다시 맞추면 영점은 지운다.

**Tech Stack:** React, node --test. 새 의존성 없음.

**Spec:** docs/superpowers/specs/2027-01-01-paste-and-zero-design.md

## Global Constraints
- 새 API 호출 없음. 붙여 넣은 글은 보내지도 저장하지도 않는다.
- 차이가 0.7mm를 넘으면 영점을 저장하지 않는다.
- '처음'이라고 말하지 않는다. 정확도를 숫자로 자랑하지 않는다. 0편을 말할 때 질문이 묻지 않았다고 적는다.
- 화면 코드 정규식에 lookbehind 금지. 360×740에서 잰 결과는 단추까지 한 화면.

## Review Focus
- 반지 이름이 없는 글을 붙여 넣음: 읽을 수 있는 이름을 알려 준다.
- 표에 없는 크기(티파니 밖)나 표가 없는 브랜드: 숫자를 지어내지 않고 이름만.
- 답이 이미 '브랜드마다 사이즈가 다르다'고 알려 준 글: 안 알려 줬다고 말하지 않는다.
- 붙여 넣은 글에 HTML이 있음: 글은 화면에 그대로 옮기지 않는다.
- 영점을 맞춘 뒤 카드로 크기를 다시 맞춤: 옛 영점을 쓰지 않는다.

### Task 1: 글 읽기
**Files:** Create `lib/paste.js`, `src/components/PasteAnswer.jsx`; Modify `lib/ring-answers.js`, `src/pages/Ring.jsx`, `src/ring.css`; Test `test/paste.test.js`
**Interfaces:** Produces `readPasted(text, s) → { ids, rings, bare, off, mixed, warned, fix }`, `pastedBlock(text, s, data, sample) → html`, `sampleText(data) → string`
- [ ] 테스트: 까르띠에 러브와 콰트로가 든 글에서 숫자 `52, 51`과 `52`, `mixed`, `warned=false`, `fix=false`. 샤넬만 든 글은 `bare`. '브랜드마다 사이즈가 달라요'가 든 글은 `warned=true`. 빈 글과 이름 없는 글. `<img onerror>`가 결과에 나오지 않음.
- [ ] 실패 확인 → 구현 → 통과 → 첫 화면에서 러브·트리니티 구역(`both` 슬롯, `pairLine`)을 빼고 그 그림은 `/ring/cartier`로 → 커밋

### Task 2: 영점
**Files:** Create `src/components/ZeroRing.jsx`; Modify `lib/ring.js`, `src/ring-store.js`, `src/components/RingTool.jsx`, `src/pages/Ring.jsx`; Test `test/ring.test.js`
**Interfaces:** Produces `zeroOf(mm, ho) → number | null`(0.7mm를 넘으면 null), `savedZero()`, `saveZero(d)`; `RingTool` prop `title`, `onExit`
- [ ] 테스트: 한 호 작게 잰 값은 `zeroOf(idOfHo(10), 11)`만큼 더하면 11호. 세 호 차이는 null.
- [ ] 실패 확인 → 구현(`saveScale`은 영점을 지운다) → 통과 → 커밋

### Task 3: 확인과 문서
- [ ] 320, 360, 390, 768, 1280px와 어두운 모드에서 두 기능을 눌러 본다. README, CLAUDE.md, 제출 글, 화면 사진을 고친다 → 커밋

### Task 4: 채점, 배포, 영상, 제출
- [ ] 예전 버전(0c9efeb)과 나란히 모의 채점 → 약점 고치기 → 배포 → 새 영상 → 재제출
