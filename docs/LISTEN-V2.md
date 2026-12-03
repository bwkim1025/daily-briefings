# 땡이네 듣기 v2 — 한 회차 한 파일, 장(챕터)으로 이동

뉴스·공부 공용. 회차 음원은 한 파일로 만들고 그 안에 장을 넣는다. 앱에서는 분야·과목·항목으로, 팟캐스트 앱에서는 장 목록으로 원하는 곳을 골라 듣는다.

## 1. 만드는 법

```
python3 tools/check_script.py 대본.md          # 숫자 읽기·기호·군더더기·반복 검사
python3 tools/build_episode.py 대본.md --out 출력 \
  --base-url https://ddang-podcast.bwkim1025.workers.dev/listen \
  --app-url https://bwkim1025.github.io/daily-briefings \
  --cover 표지.jpg
```

대본 형식과 쓰는 법은 `AUDIO-SCRIPT-GUIDE.md`. 검사에 오류가 있으면 음원을 만들지 않는다.

| 출력 | 쓰는 곳 |
| --- | --- |
| `<날짜>.mp3` | 앱·팟캐스트 공용 음원. ID3 장(CHAP·CTOC)과 표지가 들어 있다 |
| `<날짜>.json` | 앱 재생기(`listen/<종류>/<날짜>.json`) |
| `<날짜>.chapters.json` | 팟캐스트 장 파일(팟캐스팅 2.0) |
| `<날짜>.rss-item.xml` | RSS `<item>` 견본. 설명란에 시각 목차 포함 |
| `<날짜>.notes.txt` | 시각 목차 글 |
| `<날짜>/all-<분류>.mp3` | `--clips`일 때만. 예전 재생기 호환용 |

## 2. 앱 재생기용 JSON

기존 `podcast-listen.json` 형식에 세 칸이 늘었다. `items`·`clips`는 그대로 두어도 된다.

```json
{
  "kind": "news", "labelPrefix": "뉴스", "listenBase": "https://…/listen",
  "episode": {
    "date": "2026-11-30", "title": "땡이네 뉴스 — 2026년 11월 30일",
    "audio": "https://…/listen/news/2026-11-30.mp3",
    "durationSec": 626,
    "chaptersUrl": "https://…/listen/news/2026-11-30.chapters.json",
    "chapters": [
      { "start": 0, "title": "부산 아침 6도·낮 19도, 강풍·건조", "group": "weather", "label": "날씨", "cat": "weather", "id": "todays-story" }
    ],
    "items": [ … ]
  }
}
```

- `start`: 초. `group`: 분야 키(뉴스) 또는 과목 키(공부). `label`: 칩·목차에 보일 이름.
- `id`: 앱 화면의 항목 id. 뉴스는 `cat` 분야 화면의 `todays-story`, `item-0-0` …, 공부는 `item-<과목키>-<번호>`.
- `chapters`가 없으면 재생기는 예전 방식(분야별 클립)으로 동작한다.

## 3. 재생기(podcast-listen.js v22)

- 분야·과목 칩: 한 음원 안에서 그 구간 처음으로 이동해 계속 재생. "고른 분야만 듣고 멈춤"을 켜면 그 구간 끝에서 멈춘다.
- 이전·다음 장, 15초 앞뒤. 잠금 화면·블루투스 이어폰·차량의 이전/다음 단추는 장 이동으로 연결된다.
- 목차: 장마다 시각·분야·제목, "읽기"로 화면의 해당 항목으로 간다.
- 분야·과목 화면의 각 항목 머리에 "듣기 m:ss" 단추. 누르면 그 장부터 재생된다.
- 이어 듣기: 듣던 위치를 회차별로 이 기기에 저장한다. 출근길에 멈춘 곳부터 퇴근길에 이어 듣는다.
- 속도: 0.85~1.25배, 기기에 기억.

## 4. 팟캐스트 앱(RSS) 쪽 — 워커에서 바꿀 것

1. 음원은 빌더가 만든 장 포함 MP3를 그대로 올린다. 다시 인코딩하면 장 정보가 지워질 수 있다.
2. `<날짜>.chapters.json`을 같은 경로에 올리고 `Content-Type: application/json+chapters`(또는 `application/json`)로 내보낸다.
3. RSS `<rss>`에 `xmlns:podcast="https://podcastindex.org/namespace/1.0"`와 `xmlns:content="http://purl.org/rss/1.0/modules/content/"`를 추가한다. 회차마다 `<podcast:chapters url="…chapters.json" type="application/json+chapters"/>`를 넣고, 설명란은 `rss-item.xml`의 시각 목차를 쓴다.
4. 분야별 클립 파일은 더 만들지 않아도 된다. 예전 앱 호환이 필요할 때만 `--clips`로 만든다.

앱마다 읽는 방식이 달라 세 가지를 함께 넣는다. MP3 안의 ID3 장, 장 파일(JSON), 설명란 시각 목차다. 안드로이드 오토처럼 장을 지원하지 않는 화면에서는 장 이동 대신 15초 건너뛰기만 된다. 차 안에서 장 단위로 넘기려면 웹앱 재생기를 블루투스로 쓰면 된다.

## 5. 길이 기준

- 뉴스: 장 하나 30초~2분, 회차 15~30분. 출근(40~50분) 안에 끝나는 길이.
- 공부: 장(논문·질환 하나) 3~6분, 회차 30~60분. 퇴근길(1시간 20분)에 한 회차.
- 장이 길어지면 숫자·세부를 화면으로 넘기고 귀로는 결론과 판단 근거만 남긴다.
