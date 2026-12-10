# SUNPLEWE — NO MORE STRESS

스트레스를 기록하고, 유형을 분석하고, 나에게 맞는 해소 방법을 추천해 주는 웹사이트입니다.
팡치 · 코지 · 도피 · 몰리 네 캐릭터가 스트레스 유형에 맞춰 3D로 등장합니다.

## 페이지

| 메뉴 | 내용 |
|---|---|
| **HOME** | 인트로 영상 → `NO MORE STRESS` 타이틀 (START → SOLUTION) |
| **SOLUTION** | 스트레스 분석 결과 · 상세 분석 01~04 · 추천 해소 유형 |
| **CHART** | 스트레스 캘린더 + 날짜별 분석 (TYPE · RELEASE · INDEX) |
| ANALYZE · GAME | 준비 중 |

## 스트레스 유형

| 유형 | 추천 해소 | 캐릭터 |
|---|---|---|
| 분노표출형 `smash` | SMASH | 팡치 |
| 감각집중형 `sensory` | SENSORY | 코지 |
| 기분전환형 `enjoy` | ENJOY | 도피 |
| 과민반응형 `restore` | RESTORE | 몰리 |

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
├── index.html              # 페이지 구조 (HOME · SOLUTION · CHART)
├── css/
│   └── style.css           # 전체 스타일
├── js/
│   ├── data.js             # 데이터: 기록 · 유형 · 문구 · 에셋 경로 (ASSETS)
│   ├── app.js              # 화면: 메뉴 · 인트로 · 캘린더 · 분석 · 결과
│   └── characters3d.js     # 3D 캐릭터 (Three.js)
└── assets/
    ├── fonts/okdandan-subset.woff2   # 옥단단 (사이트에 쓰는 글자만 담은 서브셋)
    ├── video/intro.mp4               # HOME 인트로 영상 (1920×1080, H.264)
    ├── models/                       # 3D 캐릭터 — {캐릭터}-stress(100%) / -relax(0%)
    │   ├── punchy-stress.glb  punchy-relax.glb   # 팡치
    │   ├── cozy-stress.glb    cozy-relax.glb     # 코지
    │   ├── dopi-stress.glb    dopi-relax.glb     # 도피
    │   └── molly-stress.glb   molly-relax.glb    # 몰리
    └── images/
        ├── title-characters.webp     # HOME 타이틀 캐릭터 그룹
        ├── result/*.webp             # SOLUTION 결과 캐릭터 애니메이션 (smash · sensory · enjoy · restore)
        └── bubbles/*.png             # 캐릭터 말풍선 (smash · sensory · enjoy · restore)
```

## 수정 가이드

- **결과 유형 바꾸기** — 주소로 `?type=sensory&name=홍길동#solution`,
  또는 코드에서 `SUNPLEWE_RESULT.render({ type: 'enjoy', name: '홍길동', score: 6.5 })`.
  지정하지 않으면 CHART의 가장 최근 기록 유형 · 점수를 보여 줍니다.
- **결과 문구** — `js/data.js`의 `RESULT_TYPES` (상세 01~04, 추천 제목 · 문구 · 버튼 · `href`).
- **에셋 교체 / 추가** — `js/data.js` 맨 아래 `ASSETS`의 경로만 바꾸면 됩니다.
  결과 캐릭터 애니메이션은 `ASSETS.resultGif` (경로를 지우면 3D 모델로 대체).
- **기록 데이터** — `js/data.js`의 `RAW_RECORDS` (예시 데이터). 실제 서비스에서는 `DataService`만 API 호출로 바꾸면 됩니다.
- **옥단단 폰트** — 현재 서브셋에 없는 글자는 기본 글꼴로 보입니다. 새 문구를 넣을 때는 원본 폰트로 서브셋을 다시 만들어 주세요.

## 외부 라이브러리 (CDN)

- [Three.js](https://threejs.org/) 0.160.0 — 3D 캐릭터
- [Pretendard](https://github.com/orioncactus/pretendard) — 본문 글꼴

© 2026 선플달기위원회. All rights reserved.
