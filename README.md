# SUNPLEWE — NO MORE STRESS

스트레스를 기록하고, 유형을 분석하고, 나에게 맞는 해소 방법을 추천해 주는 웹사이트입니다.
팡치 · 코지 · 도피 · 몰리 네 캐릭터가 스트레스 유형에 맞춰 3D로 등장합니다.

## 페이지

메뉴마다 HTML 파일이 따로 있어요. (예전 주소 `index.html#chart` 처럼 들어와도 새 파일로 보내 줘요)

| 메뉴 | 파일 | CSS | JS | 내용 |
|---|---|---|---|---|
| **HOME** | `index.html` | `home.css` | `home.js` | 인트로 영상 → `NO MORE STRESS` 타이틀 (START → ANALYZE) |
| **ANALYZE** | `analyze.html` | `analyze.css` | `analyze.js` | 스트레스 체크 설문 7단계 → `검사결과 확인하러가기` → solution.html |
| **SOLUTION** | `solution.html` | `solution.css` | `solution.js` | 설문 결과 유형 · 상세 분석 01~04 · 추천 해소 유형 |
| **GAME** | `game.html` | (파일 안) | (파일 안) | 유형별 게임 목록 → `game/` 폴더의 게임 (모바일: 제목 아래 '선택한 게임' 줄 → 썸네일을 눌러 고르고 시작하기) |
| **CHART** | `chart.html` | `chart.css` | `chart.js` | 스트레스 캘린더 + 날짜별 분석 (TYPE · RELEASE · INDEX) |

- 네 페이지(HOME · ANALYZE · SOLUTION · CHART)는 공통으로 `css/common.css`(글꼴 · 색 · 상단바 · 푸터)와 `js/site.js`(도우미 · 설문 결과 저장)를 불러와요.
- 상단바는 각 HTML 에 들어 있어요. 메뉴를 바꾸면 다섯 파일 + `js/game-common.js` + `game/` 의 상단바 게임 6개를 같이 고쳐 주세요.
- ANALYZE → SOLUTION: 설문을 마치면 결과를 localStorage `nms-survey-result` 에 저장하고 solution.html 로 이동해요.
- HOME 인트로 영상은 같은 탭에서 한 번만 나와요. (`js/home.js` 의 `INTRO_ONCE`)
- 휴대폰(세로 · 폭 760px 이하)에서는 HOME 인트로 영상 없이 바로 타이틀이 나오고, 배경은 세로 그림 `assets/images/home/bg-mobile.webp` 를 써요. (`js/home.js` 의 `IS_PHONE` · `css/home.css` 맨 아래)

## 스트레스 유형

| 유형 | 추천 해소 | 캐릭터 |
|---|---|---|
| 분노표출형 `smash` | SMASH | 팡치 |
| 감각집중형 `sensory` | SENSORY | 코지 |
| 기분전환형 `enjoy` | ENJOY | 도피 |
| 과민반응형 `restore` | RESTORE | 몰리 |

### 설문 → 결과 유형

설문 답변마다 해소 성향 점수(tags)가 붙고, 이를 4가지 유형으로 모아 가장 높은 유형이 결과가 됩니다 (`js/analyze.js`).

| 결과 유형 | 모이는 성향 |
|---|---|
| 분노표출형 `smash` | release (에너지 발산) |
| 감각집중형 `sensory` | touch (감각 집중) + organize (생각 정리) |
| 기분전환형 `enjoy` | fun (기분 전환) |
| 과민반응형 `restore` | calm (휴식·진정) + comfort (위로·충전) |

STRESS LEVEL은 설문 6단계 점수를 그대로 씁니다. 답변은 브라우저에 저장되어 새로고침해도 결과가 유지됩니다.
설문을 하지 않았다면 CHART의 가장 최근 기록을 보여 줍니다.

## 실행

3D 모델(`.glb`)은 브라우저 보안 정책상 **파일을 더블클릭해서 열면 불러올 수 없습니다.** 로컬 서버로 열어 주세요.

```bash
# 이 폴더에서
python3 -m http.server 8000
# → http://localhost:8000
```

VS Code를 쓴다면 **Live Server** 확장으로 `index.html`을 열어도 됩니다.
(서버 없이 열면 3D 대신 코드로 만든 기본 캐릭터가 나옵니다.)

### GitHub Pages 배포

1. 저장소에 이 폴더 내용을 그대로 올립니다 (`index.html`이 저장소 최상단에 오도록).
2. **Settings → Pages → Build and deployment**에서 Source를 `Deploy from a branch`, 브랜치를 `main` / `/ (root)`로 지정합니다.
3. 잠시 후 `https://<계정>.github.io/<저장소>/`에서 확인할 수 있습니다.

## 폴더 구조

```
.
├── index.html              # HOME
├── analyze.html            # ANALYZE
├── solution.html           # SOLUTION
├── game.html               # GAME (게임 목록)
├── chart.html              # CHART
├── css/
│   ├── common.css          # 네 페이지 공통: 글꼴 · 색 토큰 · 상단바 · 푸터
│   ├── home.css            # HOME
│   ├── analyze.css         # ANALYZE 설문 (#analyze 안에서만 적용)
│   ├── solution.css        # SOLUTION
│   └── chart.css           # CHART
├── js/
│   ├── data.js             # 데이터: 기록 · 유형 · 문구 · 에셋 경로 (ASSETS)
│   ├── site.js             # 네 페이지 공통: 도우미 · 설문 결과 저장 · 게임용 값 저장
│   ├── home.js             # HOME: 인트로 · 타이틀
│   ├── analyze.js          # ANALYZE 설문: 질문 · 선택지 · 추천 로직 · 결과 유형 계산
│   ├── solution.js         # SOLUTION: 결과 화면
│   ├── chart.js            # CHART: 캘린더 · 날짜별 분석
│   └── characters3d.js     # 3D 캐릭터 (Three.js) — 페이지에 있는 캔버스만 그려요
└── assets/
    ├── fonts/OkDanDan.woff2          # 옥단단 (한글 11,172자 전체)
    ├── video/intro.mp4               # HOME 인트로 영상 (1920×1080, H.264)
    ├── models/                       # 3D 캐릭터 — {캐릭터}-stress(100%) / -relax(0%)
    │   ├── punchy-stress.glb  punchy-relax.glb   # 팡치
    │   ├── cozy-stress.glb    cozy-relax.glb     # 코지
    │   ├── dopi-stress.glb    dopi-relax.glb     # 도피
    │   └── molly-stress.glb   molly-relax.glb    # 몰리
    └── images/
        ├── title-characters.webp     # HOME 타이틀 캐릭터 그룹
        ├── analyze-character.webp    # ANALYZE 마지막 카드 캐릭터
        ├── result/*.webp             # SOLUTION 결과 캐릭터 애니메이션 (smash · sensory · enjoy · restore)
        └── bubbles/*.png             # 캐릭터 말풍선 (smash · sensory · enjoy · restore)
```

## 수정 가이드

- **결과 유형 바꾸기** — 주소로 `solution.html?type=sensory&name=홍길동&score=6.5`,
  또는 solution.html 에서 `SUNPLEWE_RESULT.render({ type: 'enjoy', name: '홍길동', score: 6.5 })`.
  지정하지 않으면 설문 결과 → 없으면 CHART의 가장 최근 기록 유형 · 점수를 보여 줍니다.
- **결과 문구** — `js/data.js`의 `RESULT_TYPES` (상세 01~04, 추천 제목 · 문구 · 버튼 · `href`).
- **에셋 교체 / 추가** — `js/data.js` 맨 아래 `ASSETS`의 경로만 바꾸면 됩니다.
  결과 캐릭터 애니메이션은 `ASSETS.resultGif` (경로를 지우면 3D 모델로 대체).
- **기록 데이터** — `js/data.js`의 `RAW_RECORDS` (예시 데이터). 실제 서비스에서는 `DataService`만 API 호출로 바꾸면 됩니다.
- **설문 질문 · 선택지 · 추천 활동** — `js/analyze.js` 위쪽 데이터 블록 (`STEPS`, `LEVELS`, `ACTIVITIES`, `COMFORT`).

## 외부 라이브러리 (CDN)

- [Three.js](https://threejs.org/) 0.160.0 — 3D 캐릭터
- [Pretendard](https://github.com/orioncactus/pretendard) — 본문 글꼴

© 2026 선플달기위원회. All rights reserved.

## 하루 스트레스 게이지 · 게임 이동 메뉴 (2026-12 추가)
- `js/games-data.js` — 게임 · 카테고리 · 캐릭터 등록부 (게임 id → 카테고리 → 캐릭터 → 변신 영상). game.js 와 게임 화면이 같이 써요.
- `js/nms-stress.js` + `css/nms-stress.css` — 모든 게임 페이지 `<head>` 에서 불러와요 (nosehair 제외).
  - 하루 한 번 첫 점수(0~10)를 묻고, localStorage `nms-daily-v1` 에 날짜별로 저장해요.
  - 점수 조절 숫자는 파일 맨 위 `CONFIG` 에 모여 있어요. 마우스를 움직이기만 해서는 내려가지 않아요.
  - 오른쪽 위 원형 게이지(10칸) + 캐릭터 변신 영상(10점 = 첫 장면, 0점 = 마지막 장면), 아래 ▼ 로 게임 이동 메뉴.
  - 게임이 겹치는 자리는 `css/nms-stress.css` 맨 아래 '게임별 자리 조정' 에서 고쳐요.
  - 게임에서 직접 알리고 싶으면 `NMS.track('progress')` / `NMS.track('complete')`.
  - 캠은 게임이 이미 켠 영상만 64×48 로 줄여 움직임 양만 계산해요. 영상은 저장 · 전송하지 않아요.
- 오늘의 캐릭터: 설문 결과(SOLUTION)를 받으면 `js/site.js` 의 `saveGamePrefs` 가 localStorage `nms-today-char` 에 저장하고, 게이지는 하루 동안 그 캐릭터를 보여 줘요. (오늘 검사를 안 했으면 가장 최근 결과의 추천 유형 캐릭터, 그것도 없으면 그날 처음 플레이한 게임의 캐릭터로 고정)
- `analysis-loading.html` — 플레이한 캐릭터 영상 + 데이터가 준비되면 `analysis.html` 로 이동.
- 분석 결과는 CHART(chart.html)와 합쳤어요. `js/nms-chart-bridge.js` 가 게임 기록(localStorage `nms-reports`)을 CHART 기록으로 바꿔 넣어요. (`analysis.html` 은 CHART 로 보내 주는 주소만 남겼어요)
- 캐릭터 영상: `assets/video/char/{pangchi,kozi,dopi,molly}-{gauge,full}.mp4`

## 게임 화면 통일 (`css/game-unify.css` · `js/game-unify.js`)

모든 게임(`game/` 26개)이 `<head>` 맨 끝에서 두 파일을 불러와요. 장면은 게임마다 그대로 두고, 그 위의 틀만 같게 맞춰요.

- 시작 화면: `← 게임 목록` · 제목 · 태그라인 · 한 줄 설명 · (게임별 선택) · `[CAM ON] [START]`
- CAM 버튼 하나: NORMAL / WEBCAM 모드 고르기는 없어요. CAM 을 켜면 웹캠, 끄면 마우스 · 터치.
  - SMASH 게임(소리지르기 · 복싱 · 분쇄하기 · 물건 부수기 · 종이 찢기 · 그래피티)은 시작 화면에서만 CAM 을 고르고, 게임 중에는 CAM 버튼이 없어요.
  - 소리지르기는 시작 화면에서 MIC 버튼을 숨기고(START 뒤에 물어봐요), 카메라를 켜면 카메라 화면이 테두리 없이 게임 영역 전체에 깔려요.
  - 시작 화면에서는 START 왼쪽, 게임 중에는 화면 아래 가운데. 좁은 화면에서 MENU 와 겹치면 왼쪽 아래로 옮겨 가요.
  - 게임 중에 누르면 게임의 원래 카메라 버튼을 대신 눌러요 (`js/game-unify.js` 의 `DRV` 표).
  - CAM 버튼 자리에 걸친 게임 안내 · 카드는 그 위로 살짝 올려요.
- 스트레스 게이지는 자리 그대로이고, 어떤 화면보다도 위에 보여요.
- 휴대폰은 가로 화면: 휴대폰을 세로로 들면 게임 위에 "화면을 가로로 돌려 주세요" 화면이 덮여요 (홈 · 분석 · 솔루션 · 차트 · 게임 목록은 세로 그대로).
  - 안드로이드 크롬은 [가로로 보기] 버튼으로 전체 화면 + 가로 고정. 아이폰 사파리는 방향을 바꿀 수 없어서 안내만 보여요.
  - 휴대폰 가로(높이 500px 이하)에서는 게이지를 작게, CAM 버튼은 왼쪽 아래 구석, 시작 화면은 작게(넘치면 스크롤), MENU 패널은 접힌 채로 시작해요.
- 진행 바 `.gx-progress` (위쪽 가운데): 청소하기에서 써요. 다른 게임에도 같은 모양으로 붙일 수 있어요.
- 게임을 추가하면 `js/game-unify.js` 의 `TAG`(태그라인) · `DRV`(카메라 버튼 연결)에 한 줄씩 넣어 주세요. 원래 시작 화면이 있는 게임이면 `ADAPT` 에도 넣어 주세요.
