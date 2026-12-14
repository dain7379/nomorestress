/* =============================================================
   NO MORE STRESS — 게임 공통 스크립트 (game.html 과 game 폴더의 게임 페이지가 같이 써요)
   -------------------------------------------------------------
   HTML 에서 게임 스크립트보다 먼저 불러와요.
   (디자인은 css/game-common.css)

   목차
   1. 메뉴 목록 · 주소 도우미 (siteURL · escapeHTML)   ← 메뉴 이름 · 주소는 여기서 바꿔요
   2. 헤더 그리기 (SUNPLEWE · 메뉴 · LOGIN)
   3. 게임 시작 선택창 (캠 켜고 / 캠 없이)
   ============================================================= */


/* ---------- 1. 메뉴 목록 · 주소 도우미 ----------
   메인(index.html)은 한 페이지 안에서 #home · #analyze 처럼 화면을 바꿔요.
   그래서 메뉴 주소도 index.html#○○ 로 연결해요. GAME 만 따로 된 페이지(game.html)예요. */
var MENU = [
  { label: 'HOME',     href: 'index.html#home' },
  { label: 'ANALYZE',  href: 'index.html#analyze' },
  { label: 'SOLUTION', href: 'index.html#solution' },
  { label: 'GAME',     href: 'game.html', current: true },
  { label: 'CHART',    href: 'index.html#chart' }
];
var LOGO_HREF = 'index.html#home';

/* 사이트 맨 바깥 폴더 주소: 이 파일(js/game-common.js)의 위치로 계산해요.
   그래서 game 폴더 안의 게임 페이지에서도 주소가 맞게 연결돼요. */
var SITE_ROOT = (function () {
  var me = document.currentScript && document.currentScript.src;
  return me ? new URL('../', me).href : new URL('./', location.href).href;
})();

/* 사이트 안의 주소 만들기 (예: siteURL('game.html') → 맨 바깥의 game.html) */
function siteURL(path) {
  return new URL(path, SITE_ROOT).href;
}

/* 사용자가 입력한 글자를 화면에 안전하게 넣기 위한 변환 */
function escapeHTML(text) {
  return String(text).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}


/* ---------- 2. 헤더 그리기 ----------
   LOGIN 버튼은 js/auth.js (구글 로그인) 가 연결해요. */
(function renderTop() {
  var nav = MENU.map(function (m) {
    return '<a href="' + escapeHTML(siteURL(m.href)) + '"' + (m.current ? ' aria-current="page"' : '') + '>' + escapeHTML(m.label) + '</a>';
  }).join('');
  var html =
    '<header class="top">' +
    '  <a class="top__logo" href="' + escapeHTML(siteURL(LOGO_HREF)) + '" aria-label="SUNPLEWE 홈">SUNPLEWE</a>' +
    '  <nav class="top__nav" aria-label="주요 메뉴">' + nav + '</nav>' +
    '  <a class="top__login" href="#" id="topLogin">' +
    '    <svg width="18" height="20" viewBox="0 0 28 30" fill="currentColor" aria-hidden="true"><circle cx="14" cy="8" r="7.5"/><path d="M0 30c0-8 6-12.5 14-12.5S28 22 28 30z"/></svg>' +
    '    <span>LOGIN</span>' +
    '  </a>' +
    '</header>';
  document.body.insertAdjacentHTML('afterbegin', html);
  document.getElementById('topLogin').addEventListener('click', function (e) { e.preventDefault(); });
  // 구글 로그인: js/auth.js 를 불러와서 LOGIN 버튼을 연결해요
  var auth = document.createElement('script');
  auth.src = siteURL('js/auth.js?v=20261214a');
  document.body.appendChild(auth);
})();


/* ---------- 3. 게임 시작 선택창 (캠 켜고 / 캠 없이) ----------
   - 게임 HTML 의 <div class="game-start" id="gameStart"> 카드에서 동작해요. (디자인: css/game-common.css 4번 구역)
   - 버튼의 data-mode 로 구분해요.
       data-mode="screen" : 캠 없이 하기 → 창만 닫아요
       data-mode="cam"    : 캠 켜고 하기 → 창을 닫고, 게임의 CAM ON 버튼을 대신 눌러요
                            (어떤 버튼을 누를지는 카드의 data-cam-click 에 적어요)
   - 아직 없는 버전은 버튼에 disabled 를 붙여 "준비 중"으로 보여줘요.
   - 게임 스크립트보다 먼저 실행되니까, 카드가 아직 없으면 페이지를 다 읽은 뒤에 연결해요. */
(function setupGameStart() {
  function bind() {
    var box = document.getElementById('gameStart');
    if (!box || box.dataset.bound) return;
    box.dataset.bound = '1';
    box.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-mode]');
      if (!btn || btn.disabled) return;
      box.hidden = true;
      if (btn.dataset.mode === 'cam' && box.dataset.camClick) {
        var camOnBtn = document.querySelector(box.dataset.camClick);
        if (camOnBtn) camOnBtn.click();
      }
    });
  }
  bind();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
})();
