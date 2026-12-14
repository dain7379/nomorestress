/* =============================================================
   NO MORE STRESS — 게임 · 카테고리 · 캐릭터 등록부 (한 곳에서 관리해요)
   -------------------------------------------------------------
   game.html(게임 목록)과 game 폴더의 모든 게임 페이지, 분석 화면이 같이 써요.
   게임을 추가하거나 이름을 바꿀 때는 이 파일만 고치면 돼요.

   연결 구조:  gameId → categoryId → characterId → transformationVideo
   - gameId      : 게임 페이지 파일 이름 (예: game/game-boxing.html → 'boxing')
   - categoryId  : SMASH · SENSORY · ENJOY · RESTORE
   - characterId : 카테고리마다 정해진 캐릭터 (게임별로 바꾸고 싶으면 GAME_CHARACTER_OVERRIDE 에 적어요)
   - 영상        : 스트레스 10 = 첫 프레임(스트레스 받은 모습) → 0 = 마지막 프레임(편안한 모습)
   ============================================================= */

/* ---------- 1. 게임 목록 ----------
   href : 게임 페이지 주소 ("" 이면 '준비 중'으로 보여요)
   img  : 썸네일 이름 → assets/images/games/이름.webp
   char : 패널에 나오는 캐릭터 → assets/images/games/char-이름.webp
   SMASH · SENSORY · ENJOY · RESTORE 는 메인 SOLUTION 의 추천 유형과 같은 이름이에요. */
var GAME_IMG = 'assets/images/games/';
var CATEGORIES = [
  { id: 'SMASH', no: '01', ko: '마음껏 털어내기', color: '#E9785F', char: 'pangchi', games: [
    { name: '소리지르기',  href: 'game/game-scream.html',   img: 'smash-01', desc: '목소리로 쌓인 감정을 시원하게 내보내는 활동', sub: '소리를 지를수록 에너지가 차오르다가 한 번에 터져요.' },
    { name: '복싱',        href: 'game/game-boxing.html',   img: 'smash-02', desc: '샌드백을 두드리며 답답함을 털어내는 활동', sub: '마우스나 손 동작으로 펀치를 날려 보세요.' },
    { name: '분쇄하기',    href: 'game/game-shred.html',    img: 'smash-03', desc: '신경 쓰이는 것들을 분쇄기에 넣어 갈아 버리는 활동', sub: '물건을 끌어다 넣으면 잘게 잘려 나가요.' },
    { name: '물건 부수기', href: 'game/game-smash.html',    img: 'smash-04', desc: '쏟아지는 물건을 마음껏 부수는 활동', sub: '클릭하거나 드래그해서 부숴 보세요.' },
    { name: '종이 찢기',   href: 'game/game-paper.html',    img: 'smash-05', desc: '찢고 싶은 종이를 쫙 찢어 버리는 ASMR 활동', sub: '직접 쓴 글이나 이미지도 찢을 수 있어요.' },
    { name: '그래피티',    href: 'game/game-graffiti.html', img: 'smash-06', desc: '벽에 마음껏 뿌리고 칠하며 감정을 표현하는 활동', sub: '스프레이, 붓, 스티커로 나만의 벽을 꾸며요.' }
  ]},
  { id: 'SENSORY', no: '02', ko: '감각에 집중하기', color: '#9483C9', char: 'kozi', games: [
    { name: '뽁뽁이',          href: 'game/game-bubblewrap.html', img: 'sensory-01', desc: '뽁뽁 터지는 소리와 손맛에 집중하는 활동' },
    { name: '슬라임',          href: 'game/game-slime.html',      img: 'sensory-02', desc: '말랑한 촉감을 주무르며 생각을 내려놓는 활동' },
    { name: '슬랑이 왁뿌',     href: 'game/game-slangi.html',     img: 'sensory-03', desc: '바삭하게 부서지는 소리에 귀 기울이는 활동' },
    { name: '동물 쓰다듬기',   href: 'game/game-pet.html',        img: 'sensory-04', desc: '부드러운 털을 쓰다듬으며 마음을 진정시키는 활동' },
    { name: '팝잇',            href: 'game/game-popit.html',      img: 'sensory-05', desc: '하나씩 눌러 터뜨리며 리듬에 집중하는 활동' },
    { name: '종이접기 + ASMR', href: 'game/game-origami.html',    img: 'sensory-06', desc: '종이 소리를 들으며 차분히 접어 보는 활동' }
  ]},
  { id: 'ENJOY', no: '03', ko: '즐겁게 기분 전환', color: '#6E9A1E', char: 'dopi', games: [
    { name: '음식 먹기',          href: 'game/game-eat.html',     img: 'enjoy-01', desc: '먹고 싶은 메뉴를 골라 즐기며 기분을 바꾸는 활동' },
    { name: '노래 듣기',        href: 'game/game-rock.html',    img: 'enjoy-02', desc: '좋아하는 음악에 몸을 맡기는 활동' },
    { name: '쇼핑하기',         href: 'game/game-shop.html',    img: 'enjoy-03', desc: '구경하고 고르는 재미로 기분을 전환하는 활동' },
    { name: '정리 및 청소하기', href: 'game/game-clean.html',   img: 'enjoy-04', desc: '주변을 깔끔하게 정리하며 개운함을 느끼는 활동' },
    { name: '비눗방울 불기',    href: 'game/game-bubbles.html', img: 'enjoy-05', desc: '둥실 떠오르는 비눗방울을 불며 숨을 고르는 활동' },
    { name: '탁구',             href: 'game/game-tennis.html',  img: 'enjoy-06', desc: '통통 튀는 랠리로 가볍게 몸을 움직이는 활동' }
  ]},
  { id: 'RESTORE', no: '04', ko: '조용히 쉬어가기', color: '#5E4A6E', char: 'holi', games: [
    { name: '명상',             href: 'game/game-meditation.html', img: 'restore-01', desc: '호흡에 집중하며 마음을 가라앉히는 활동' },
    { name: '백색소음',         href: 'game/game-noise.html',      img: 'restore-02', desc: '잔잔한 소리로 긴장을 천천히 푸는 활동' },
    { name: '스트레칭',         href: 'game/game-stretch.html',    img: 'restore-03', desc: '굳은 몸을 천천히 늘려 주는 활동' },
    { name: '차 마시기 (다도)', href: 'game/game-tea.html',        img: 'restore-04', desc: '따뜻한 차를 우리며 천천히 쉬어 가는 활동' },
    { name: '기도',             href: 'game/game-prayer.html',     img: 'restore-05', desc: '조용히 마음을 모으고 정리하는 활동' }
  ]}
];


/* ---------- 캐릭터 · 변신 영상 ----------
   gauge : 게임 화면 오른쪽 위 원형 게이지 속 영상 (작고, 원하는 장면으로 바로 넘길 수 있게 만든 파일)
   full  : 분석 로딩 화면에서 크게 재생하는 영상 */
var GAUGE_CHARACTERS = {
  pangchi: { name: '팡치', gauge: 'assets/video/char/pangchi-gauge.mp4?v=4', full: 'assets/video/char/pangchi-full.mp4?v=4' },
  kozi:    { name: '코지', gauge: 'assets/video/char/kozi-gauge.mp4?v=6',    full: 'assets/video/char/kozi-full.mp4?v=6' },
  dopi:    { name: '도피', gauge: 'assets/video/char/dopi-gauge.mp4?v=4',    full: 'assets/video/char/dopi-full.mp4?v=4' },
  molly:   { name: '몰리', gauge: 'assets/video/char/molly-gauge.mp4?v=4',   full: 'assets/video/char/molly-full.mp4?v=4' }
};
/* 카테고리마다 기본 캐릭터 */
var CATEGORY_CHARACTER = { SMASH: 'pangchi', SENSORY: 'kozi', ENJOY: 'dopi', RESTORE: 'molly' };
/* 특정 게임만 다른 캐릭터로 바꾸고 싶을 때: { 'boxing': 'pangchi' } 처럼 적어요 */
var GAME_CHARACTER_OVERRIDE = {};

/* 게임 목록을 gameId 로 찾기 쉽게 풀어 둔 표 */
var GAMES = (function () {
  var out = {};
  CATEGORIES.forEach(function (c) {
    c.games.forEach(function (g) {
      if (!g.href) return;
      var id = g.href.replace(/^.*game-/, '').replace(/\.html$/, '');
      g.id = id;
      out[id] = { id: id, name: g.name, href: g.href, category: c.id, character: GAME_CHARACTER_OVERRIDE[id] || CATEGORY_CHARACTER[c.id] };
    });
  });
  return out;
})();
