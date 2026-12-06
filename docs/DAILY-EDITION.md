# 매일 아침 판 만들기

땡이네 뉴스 하루치(원고 9개 분야 + 음원)를 만들어 `main`에 올리는 순서다. 가장 최근 날짜의 파일이 본보기다. 형식이 헷갈리면 `<분야>/briefings/`의 직전 날짜 파일을 연다.

## 지킬 것

- **마감은 그날 07:40(한국 시각).** 그 시각까지 나온 소식만 싣는다. 그날 열리는 경기·발표의 결과는 싣지 않는다.
- **확인한 사실만, 출처와 함께.** 숫자·논문·DOI·날짜·주소를 지어내지 않는다. 확인하지 못한 것은 "확인하지 못했다"고 적거나 뺀다. 매체마다 숫자가 다르면 그렇게 적는다.
- 맨 위 `> 정보 기준:` 줄에 무엇을 어떻게 확인했고 무엇을 확인하지 못했는지 한두 문장으로 적는다.
- **공개 저장소다.** 사람 이름, 직장, 금액, 계좌, 집안 사정을 쓰지 않는다. 검사할 낱말은 `EDITION_BANNED` 환경변수로 넘긴다. 코디의 사람 표시는 `남편`·`아내`, 대본에서는 `남편분`·`아내분`. 옷은 이름만 적고 값은 적지 않는다.
- 투자 면책 문구를 붙이지 않는다.
- 자연스러운 우리말로, 짧게. 화면은 자세히, 음원은 핵심만.
- 스포츠는 관심 팀만: NBA 샌안토니오·필라델피아·레이커스·골든스테이트·오클라호마시티, 삼성 라이온즈, 손흥민(LAFC), MLB 다저스·양키스.
- 앱 코드(`assets/*.js`, `*.css`, `*.html`, `sw.js`)는 고치지 않는다. 비밀값·구독 주소를 어디에도 적지 않는다. 팟캐스트 워커와 그 배포는 건드리지 않는다.

## 순서

1. **취재** (아래 '취재' 참고) — 날씨, 경제, 건강 논문 세 편, 리쿼, 기술, 의료 정책, 부동산, 스포츠, 육아.
2. **원고** — `<분야>/briefings/<날짜>.md` 9개.
3. **숫자·이어 보기** — `assets/key-numbers.json`에 그날 키로 4개 안팎, `assets/follow.json`에 이어지는 사안의 그날 소식.
4. **검사** — `node scripts/check-edition.cjs <날짜>` → `node scripts/update-briefing-index.cjs` → `for t in tests/*.cjs tests/index.js; do node $t; done`
5. **원고 먼저 올린다** — 커밋하고 `main`에 푸시. 음원이 늦어져도 글은 07:40 전에 보이게 한다.
6. **대본·음원** — 대본을 쓰고 `python3 scripts/podcast/check_script.py 대본.md`, `python3 scripts/podcast/build_episode.py 대본.md --out build --no-announce --cover icon-v3-512.png`, `python3 scripts/podcast/add_episode.py <날짜> build`. 필요한 것: `pip install edge-tts`, `ffmpeg`.
7. **음원 올린다** — `assets/daily-audio/`와 `assets/podcast-listen.json`을 커밋·푸시.

커밋 메시지는 영어 한 줄 제목(`Add the 2026-12-04 news edition`)과 짧은 본문. 대본과 `build/` 폴더는 저장소에 넣지 않는다.

## 오후판

아침 판이 올라간 뒤 고치는 판이다. 담당은 Claude.

- 뺀 내용이 있으면 `> 정보 기준:` 줄에 `삭제: <내용>`을 적는다.
- 뺀 내용이 없으면 같은 줄에 `삭제: 없음`을 적는다.
- `node scripts/check-edition.cjs <날짜>`는 직전 판보다 단락이나 표가 줄었는데 그 줄에 `삭제:`가 없으면 WARN을 낸다. WARN은 실패가 아니다.

## 원고 형식

```
# 2026-12-04

> 정보 기준: 2026-12-04 07:40 KST. …

## TODAYS_STORY
### 제목 — 부제
> 한 줄 결론.

본문 한두 문장.

(그림 한 장: ```visual … ```)

- 짧은 사실 한 줄
#### 나에게            ← 블록 제목: 왜 중요한가 / 나에게 / 우리 가족에 적용 / 임상 적용 / 내 셀러와 연결 /
#### 출처                 어떤 연구 / 주요 결과 / 주의할 점 / 기준 / 핵심 정리 / 출처(Source)
- [매체 (날짜 시각)](주소)

## 다음_섹션_키
### 항목 제목
…
## ONE_LINER
한 문장.

## AUTHOR
모델 이름 · 모델 ID · 날짜 KST · v1.8
```

분야별 섹션 키(TODAYS_STORY·ONE_LINER·AUTHOR는 공통):

| 분야 | 섹션 키 |
|---|---|
| weather | WEATHER(```weather JSON) → OUTFIT(```outfit JSON) → TODAYS_STORY → FORECAST |
| financial | POLICY, FX, EARNINGS, ASIA, SCHEDULE — **MARKETS는 앱이 숨기니 쓰지 않는다.** 지수 마감은 머리기사나 다른 항목 안에 |
| health | WELLNESS, EXERCISE_SLEEP, NUTRITION, PARENTING — 논문 세 편, 펍메드 번호와 DOI 링크 |
| liquor | WHISKY, SAKE, KNOWLEDGE — 소식이 없으면 머리기사를 '하루 지식 한 편'으로 |
| tech | AI, AI_TOOLS, CHIPS, BIGTECH, SECURITY |
| medpolicy | POLICY, FEES, DRUGS, EVALUATION |
| realestate | HOUSING, BUSAN, NAMCHEON, MOVING |
| sports | KBO, MLB, NBA, SOCCER, SCHEDULE |
| parenting | POLICY, SCHOOL, EDUCATION, CARE, CHILDCARE |

항목 주소(이어 보기·숫자·대본에서 쓴다): 머리기사는 `todays-story`, 그 밖은 `item-<섹션 순번>-<항목 순번>`. 섹션 순번은 TODAYS_STORY 뒤 섹션부터 0, 항목은 그 섹션의 `###`마다 0부터. SCHEDULE·ONE_LINER는 항목이 없다.

그림(`visual`)은 `docs/visual-schema.md`를 따른다. 자주 쓰는 것: `key-figures`, `comparison-bars`, `before-after`, `decision-brief`. 출처에 없는 값을 계산해 넣지 않는다. 휴대폰(360px)에서 설명은 24자쯤에 줄이 바뀌니, 설명은 24자 안쪽 문장 한두 개로 쓴다. 문장 끝 한두 마디만 아랫줄로 떨어지지 않게 한다.

그림 고르기:

| 내용 | 그림 |
|---|---|
| 두 군을 견준 무작위 시험 논문 | `trial-summary` — 대상, 두 군의 %, 효과와 신뢰구간, 한 줄 결론. 건강 분야 머리 논문이 이런 시험이면 이것부터 |
| 진단·치료 기준이 갈리는 연구 | `decision-flow` — 원문이 정한 기준일 때만 |
| 결정·발표가 여러 건 | `decision-brief` — 항목마다 숫자 타일. 각 줄을 14자 안쪽으로 쓰면 타일 옆에 나란히 놓인다 |
| 같은 항목의 전과 후 | `before-after` — 인상률 막대는 이름을 9자 안쪽으로 |
| 그 밖의 숫자 | `key-figures`, `comparison-bars` |

초록에 없는 사건 수나 차이를 계산해 넣지 않는다. 형식이 헷갈리면 `health/briefings/2026-12-05.md`(trial-summary)를 본다.

`weather`·`outfit` JSON은 직전 날짜 파일을 그대로 본뜬다. 코디는 사람마다 6개(겉옷·니트·셔츠·바지·신발·소품). 남편 옷은 작업 지시에 딸려 오는 옷장 목록에서 고르고 전날과 겹치지 않게 한다. 옷장 목록은 저장소에 두지 않는다. 아내는 옷장 자료가 없어 날씨 기준 일반 추천이며 `from`에 `옷장 자료 없음 · 날씨 기준`이라고 적는다.

## 숫자와 이어 보기

`assets/key-numbers.json` — 날짜 키 아래 배열. `{"label","value","note","tone"("up"|"down", 선택),"cat","id"}`. 다른 날짜는 건드리지 않는다.

`assets/follow.json` — 사안마다 `updates`에 `{"date","cat","id","text"}`를 더한다. `text`는 한두 문장, 핵심만 `**굵게**`. 다가오는 일정은 `next`에 `{"date","text"}`. 새로 이어질 사안이면 `{"key","title","cat","since","updates","next"}`로 추가한다. 지난 기록은 지우지 않는다.

## 취재

- 검색은 날짜와 그해에만 나오는 낱말을 넣어 자세한 방식으로 한다. 대충 검색하면 지난해 기사가 섞인다. 기사 날짜를 꼭 본다.
- 원문은 검색 결과에 나온 주소만 연다.
- 날씨: 기상청 예보를 전한 그날 새벽 기사 + 날씨 도구. 스포츠: 경기 결과 도구(전날 경기만) + 기사.
- 경제: 뉴욕 마감(지수 넷: 다우·S&P500·나스닥·필라델피아 반도체), 원·달러 주간 종가와 코스피, 그날 밤 일정.
- 건강: 펍메드에서 최근 1~2주 등재분을 찾아 초록을 직접 읽는다. 신장·투석, 운동·수면·영양, 아이 건강에서 세 편. 초록에 있는 수치만 쓴다.
- 의료 정책: 복지부·심평원·건정심 발표. 수가, 급여, 투석·신장 관련을 먼저.
- 부동산: 부산(해운대·수영·동래)과 남천, 목요일 오후에 나오는 한국부동산원 주간 통계는 금요일 판에.
- 육아: 아동수당·보육·초등 입학, 독감·RSV 유행.
- 리쿼 하루 지식은 법령·공식 자료에 근거가 있는 것만. 이미 쓴 주제: 통 크기, 산지 다섯 곳, 숙성 연수, 스카치 다섯 분류, 버번과 스카치, 캐스크 스트렝스, 색소와 냉각 여과.

## 대본

```
---
kind: news
date: 2026-12-04
title: 땡이네 뉴스 — 2026년 12월 4일
---

# weather | 날씨
## todays-story | 장 제목
읽을 글…

# financial | 경제
## todays-story | 장 제목
## item-0-0 | 장 제목
```

- 음원 장 순서(오늘 회차 듣기와 같다): 날씨 → 경제 → 건강 → 리쿼 → 기술 → 의료 → 부동산 → 스포츠 → 육아. 이 순서는 `assets/briefings.js`의 config 키 순서이고, `tests/category-order.test.cjs`가 같은 출처로 검사한다. 장의 주소는 원고의 항목 주소와 같게.
- 숫자는 읽는 대로 한글로 적는다("삼 점 구 퍼센트", "천삼백이십일 점 삼 원"). 영문 약어도 한글로("에스앤피 오백").
- 한 문장은 80자 안쪽. 맺음 인사를 넣지 않는다. "이상으로"라는 말을 쓰지 않는다.
- 전체 12~15분. 출처 이름과 주소는 읽지 않는다.
