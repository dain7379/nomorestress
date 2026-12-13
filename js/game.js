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
   목록은 js/games-data.js 로 옮겼어요. (게임 · 카테고리 · 캐릭터를 한 곳에서 관리) */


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
