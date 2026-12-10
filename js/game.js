/* =============================================================
   NO MORE STRESS — GAME 메인 (game.html 전용)
   -------------------------------------------------------------
   왼쪽에 유형별 게임 썸네일을 그리고, 고른 게임을 오른쪽 패널에 보여줘요.
   헤더는 js/game-common.js 가 그려요. (디자인: css/game.css)

   목차
   1. 게임 목록  ← 게임 추가 · 이름 · 설명 · 연결 주소 · 썸네일은 여기만 바꾸면 돼요
   2. 목록 그리기
   3. 오른쪽 패널 (깜빡임 없이 바꾸기)
   4. 클릭 · 추천 유형 먼저 보여주기
   ============================================================= */


/* ---------- 1. 게임 목록 ----------
   href : 게임 페이지 주소 ("" 이면 '준비 중'으로 보여요)
   img  : 썸네일 이름 → assets/images/games/이름.webp
   char : 패널에 나오는 캐릭터 → assets/images/games/char-이름.webp
   SMASH · SENSORY · ENJOY · RESTORE 는 메인 SOLUTION 의 추천 유형과 같은 이름이에요. */
const GAME_IMG = 'assets/images/games/';
const CATEGORIES = [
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
    { name: '슬라임 왁뿌',     href: 'game/game-slangi.html',     img: 'sensory-03', desc: '바삭하게 부서지는 소리에 귀 기울이는 활동' },
    { name: '동물 쓰다듬기',   href: 'game/game-pet.html',        img: 'sensory-04', desc: '부드러운 털을 쓰다듬으며 마음을 진정시키는 활동' },
    { name: '팝잇',            href: 'game/game-popit.html',      img: 'sensory-05', desc: '하나씩 눌러 터뜨리며 리듬에 집중하는 활동' },
    { name: '종이접기 + ASMR', href: 'game/game-origami.html',    img: 'sensory-06', desc: '종이 소리를 들으며 차분히 접어 보는 활동' }
  ]},
  { id: 'ENJOY', no: '03', ko: '즐겁게 기분 전환', color: '#6E9A1E', char: 'dopi', games: [
    { name: '뭐 먹기',          href: 'game/game-eat.html',     img: 'enjoy-01', desc: '먹고 싶은 메뉴를 골라 즐기며 기분을 바꾸는 활동' },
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


/* ---------- 2. 목록 그리기 ---------- */
{
const $ = s => document.querySelector(s);
const esc = escapeHTML;                                    // js/game-common.js 1번 구역
const img = name => GAME_IMG + name + '.webp';

$('#list').innerHTML = CATEGORIES.map((c, ci) => `
  <section class="cat" id="${c.id.toLowerCase()}" style="--cat:${c.color}" aria-labelledby="h-${c.id}">
    <div class="cat-head"><span class="no font-display">${c.no}</span><h2 class="font-display" id="h-${c.id}">${c.id}</h2><p>${esc(c.ko)}</p></div>
    <div class="grid">${c.games.map((g, gi) => `
      <a class="card" href="${esc(g.href || '#')}" data-ci="${ci}" data-gi="${gi}">
        <span class="th"><img src="${img(g.img)}" alt="${esc(g.name)} 썸네일" loading="${ci ? 'lazy' : 'eager'}" width="640" height="400"></span>
        <span class="name">${esc(g.name)}</span>
      </a>`).join('')}
    </div>
  </section>`).join('');


/* ---------- 3. 오른쪽 패널 ----------
   예전에는 고를 때마다 패널 전체를 투명하게 했다가 다시 보여줘서 '깜빡'였어요.
   지금은
   - 새 사진을 먼저 다 불러온 다음(decode), 두 장 겹친 사진 중 뒤쪽에 넣고 부드럽게 바꿔요.
   - 글자는 그 순간 바로 바꿔요. (투명해지지 않아요)
   - 같은 유형 안에서 고르면 캐릭터 · 유형 제목은 건드리지 않아요.
   - 빠르게 여러 번 눌러도 마지막에 누른 게임만 보여요. */
const panel = $('#panel');
const shots = panel.querySelectorAll('.p-shot img');      // 겹쳐 둔 사진 두 장
let front = 0, cur = null, curCat = -1, token = 0;

const ready = src => {                                    // 사진을 미리 불러와서 바로 그릴 수 있게
  const im = new Image(); im.src = src;
  return (im.decode ? im.decode() : Promise.resolve()).catch(() => {});
};

async function show(ci, gi) {
  const key = ci + ':' + gi; if (key === cur) return; cur = key;
  const my = ++token;
  const c = CATEGORIES[ci], g = c.games[gi];
  document.querySelectorAll('.gl .card.on').forEach(e => e.classList.remove('on'));
  document.querySelector(`.gl .card[data-ci="${ci}"][data-gi="${gi}"]`)?.classList.add('on');

  const shotSrc = img(g.img), charSrc = img('char-' + c.char);
  await Promise.all([ready(shotSrc), ci !== curCat ? ready(charSrc) : null]);
  if (my !== token) return;                               // 그 사이 다른 게임을 눌렀으면 그만

  if (ci !== curCat) {
    $('#pChar').src = charSrc; $('#pCat').textContent = c.id; curCat = ci;
  }
  $('#pName').textContent = g.name;
  $('#pDesc').textContent = g.desc;
  $('#pSub').textContent = g.href ? (g.sub || '') : '준비 중인 게임이에요.';
  const go = $('#pGo'); go.href = g.href || '#'; go.setAttribute('aria-disabled', g.href ? 'false' : 'true');
  go.firstChild.nodeValue = g.href ? '시작하기 ' : '준비 중 ';

  // 새 사진을 옛 사진 '위'에 올려서 서서히 보이게 → 옛 사진은 끝까지 그대로 있다가 다 덮인 뒤에 치워요
  const old = shots[front], nw = shots[1 - front];
  nw.src = shotSrc; nw.alt = g.name;
  old.style.zIndex = 1; nw.style.zIndex = 2;
  requestAnimationFrame(() => nw.classList.add('is-on'));
  front = 1 - front;
  setTimeout(() => { if (my === token) old.classList.remove('is-on'); }, 320);
}


/* ---------- 4. 클릭 · 추천 유형 먼저 보여주기 ---------- */
const toast = $('#toast'); let toastT;
const hasPanel = () => getComputedStyle(panel).display !== 'none';
/* 데스크톱: 카드를 누르면 오른쪽 패널에 보여주고, 패널의 '시작하기'로 들어가요.
   패널이 없는 태블릿 · 휴대폰: 카드를 누르면 바로 게임으로 들어가요. */
document.addEventListener('click', e => {
  const a = e.target.closest('.gl .card'); if (!a) return;
  const ci = +a.dataset.ci, gi = +a.dataset.gi, g = CATEGORIES[ci].games[gi];
  if (hasPanel()) { e.preventDefault(); show(ci, gi); return; }
  if (!g.href) {
    e.preventDefault();
    toast.textContent = `‘${g.name}’은(는) 준비 중이에요.`;
    toast.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('show'), 1800);
  }
});

/* 메인 SOLUTION 에서 넘어온 추천 유형(주소의 ?type=SMASH, 또는 메인이 저장해 둔 값)을 먼저 보여줘요 */
let want = new URLSearchParams(location.search).get('type');
if (!want) try { want = localStorage.getItem('nms-rec-type'); } catch (e) {}
const wi = CATEGORIES.findIndex(c => c.id === String(want || '').toUpperCase());
show(wi < 0 ? 0 : wi, 0);
if (wi > 0) requestAnimationFrame(() => document.getElementById(CATEGORIES[wi].id.toLowerCase()).scrollIntoView({ behavior: 'instant', block: 'start' }));
}
