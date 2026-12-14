/* =============================================================
   NO MORE STRESS — 공통 스크립트 (모든 페이지에서 사용)
   -------------------------------------------------------------
   1. 메뉴 목록        ← 메뉴 추가/이름 변경은 여기서
   2. 헤더 + 메뉴 그리기  (게임 페이지에서는 GAME HOME 버튼도 같이 그려요)
   3. 햄버거 버튼 → 왼쪽 메뉴 열기/닫기
   4. 팝업(모달) 열기/닫기
   5. 구글 로그인 (Supabase)  ← URL·키 붙여넣기는 여기서
   6. 게임 시작 선택창 (캠 켜고 / 캠 없이) — 게임 페이지에서만 동작
   ============================================================= */


/* -------------------------------------------------------------
   1. 메뉴 목록
   ------------------------------------------------------------- */
var MENU = [
  { label: 'HOME',     href: 'index.html' },
  { label: 'ANALYZE',  href: 'analyze.html' },
  { label: 'SOLUTION', href: 'solution.html' },
  { label: 'GAME',     href: 'game.html' },
  { label: 'CHART',    href: 'chart.html' }
];


/* 글자 하나하나를 <span>으로 감싸서 호버 시 흔들리게 만드는 함수 */
/* 사용자가 입력한 글자(닉네임 등)를 화면에 안전하게 넣기 위한 변환 */
function escapeHTML(text) {
  return String(text).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function hoverText(text) {
  var chars = Array.from(text);
  var html = '<span class="hover-text" aria-label="' + escapeHTML(text) + '">';
  for (var i = 0; i < chars.length; i++) {
    var ch = chars[i] === ' ' ? '&nbsp;' : escapeHTML(chars[i]);
    var dir = i % 2 === 0 ? 1 : -1;
    html += '<span class="hover-text__char" aria-hidden="true" style="--i:' + i + ';--dir:' + dir + '">' + ch + '</span>';
  }
  return html + '</span>';
}

/* 사이트 맨 바깥 폴더 주소
   이 파일(js/common.js)의 위치로 계산해요.
   game 폴더 안의 페이지(예: game/game-rock.html)에서도 메뉴 링크가 맞게 연결돼요. */
var SITE_ROOT = (function () {
  var me = document.currentScript && document.currentScript.src;
  return me ? new URL('../', me).href : new URL('./', location.href).href;
})();

/* 사이트 안의 주소 만들기 (예: siteURL('game.html') → 맨 바깥의 game.html) */
function siteURL(path) {
  return new URL(path, SITE_ROOT).href;
}

/* 지금 보고 있는 페이지 (메뉴에서 굵게 표시할 항목)
   game 폴더 안의 게임 페이지에서는 GAME 메뉴가 굵게 표시돼요. */
function currentPage() {
  var rest = location.href.split('#')[0].split('?')[0].slice(SITE_ROOT.length);
  if (rest.indexOf('game/') === 0) return 'game.html';
  return rest === '' ? 'index.html' : rest;
}

/* 지금 페이지가 게임 페이지(game 폴더 안)인지 */
function isGamePage() {
  return location.href.split('#')[0].split('?')[0].slice(SITE_ROOT.length).indexOf('game/') === 0;
}


/* -------------------------------------------------------------
   2. 헤더 + 메뉴 그리기
   ------------------------------------------------------------- */
function renderHeader() {
  var page = currentPage();

  var headerHTML =
    '<header class="header">' +
    '  <div class="header__left">' +
    '    <button type="button" class="header__burger" id="burger" aria-label="메뉴 열기" aria-expanded="false">' +
    '      <span></span><span></span><span></span>' +
    '    </button>' +
    // 게임 페이지에서만: GAME 목록으로 바로 돌아가는 버튼
    (isGamePage()
      ? '    <a href="' + siteURL('game.html') + '" class="header__game-home hover-target" aria-label="게임 목록으로 돌아가기">' +
        '<span aria-hidden="true">←</span>' + hoverText('GAME') +
        '<span class="header__game-home-more">' + hoverText('HOME') + '</span></a>'
      : '') +
    '  </div>' +
    '  <a href="' + siteURL('index.html') + '" class="header__logo">SUNPLEWE</a>' +
    '  <button type="button" class="header__login hover-target" id="loginOpen">' +
    '    <svg class="header__person" viewBox="0 0 24 24" aria-hidden="true">' +
    '      <circle cx="12" cy="7.2" r="4.6"/><path d="M3 21.5c0-4.6 4-7.6 9-7.6s9 3 9 7.6v.5H3z"/>' +
    '    </svg>' +
    '    <span class="header__login-text">' + hoverText('LOGIN') + '</span>' +
    '  </button>' +
    '</header>';

  // 왼쪽 메뉴: 평소엔 숨어 있다가 햄버거 버튼을 누르면 나타남
  var navItems = '';
  MENU.forEach(function (item, i) {
    var active = item.href === page ? ' is-active' : '';
    navItems += '<li><a href="' + siteURL(item.href) + '" class="side-nav__link hover-target' + active + '" style="--i:' + i + '" tabindex="-1">' + hoverText(item.label) + '</a></li>';
  });
  var navHTML = '<nav class="side-nav" id="sideNav" aria-label="메뉴"><ul>' + navItems + '</ul></nav>';

  // 로그인 팝업 (구글 로그인 전용)
  var loginHTML =
    '<div class="modal" id="loginModal">' +
    '  <div class="modal__panel modal__panel--md" role="dialog" aria-modal="true" aria-labelledby="loginTitle">' +
    '    <button type="button" class="modal__close" data-close aria-label="닫기"><span></span><span></span></button>' +
    '    <h2 class="modal__title" id="loginTitle">LOGIN</h2>' +
    '    <p class="login-desc">구글 계정으로 로그인할 수 있어요.</p>' +
    '    <button type="button" class="google-btn" id="googleLogin">Google 계정으로 계속하기</button>' +
    '    <p class="login-form__notice" id="loginNotice"></p>' +
    '  </div>' +
    '</div>' +

    // 내 계정 팝업 (최초 로그인 시 닉네임 정하기 / 이후 닉네임 변경 · 로그아웃)
    '<div class="modal" id="accountModal">' +
    '  <div class="modal__panel modal__panel--md" role="dialog" aria-modal="true" aria-labelledby="accountTitle">' +
    '    <button type="button" class="modal__close" data-close aria-label="닫기"><span></span><span></span></button>' +
    '    <h2 class="modal__title" id="accountTitle">MY ACCOUNT</h2>' +
    '    <p class="login-desc" id="accountDesc"></p>' +
    '    <form class="nickname-form" id="nicknameForm" novalidate>' +
    '      <label class="nickname-field">' +
    '        <span class="nickname-field__label">NICKNAME</span>' +
    '        <input name="nickname" type="text" maxlength="' + NICKNAME_MAX + '" autocomplete="nickname" placeholder="' + NICKNAME_MIN + '~' + NICKNAME_MAX + '자">' +
    '      </label>' +
    '      <p class="nickname-error" id="nicknameError"></p>' +
    '      <button type="submit" class="google-btn" id="nicknameSave">저장하기</button>' +
    '    </form>' +
    '    <div class="account-foot" id="accountFoot">' +
    '      <span class="account-email" id="accountEmail"></span>' +
    '      <button type="button" class="account-logout" id="logoutBtn">LOGOUT</button>' +
    '    </div>' +
    '  </div>' +
    '</div>';

  document.body.insertAdjacentHTML('afterbegin', headerHTML + navHTML);
  document.body.insertAdjacentHTML('beforeend', loginHTML);
}


/* -------------------------------------------------------------
   3. 햄버거 버튼 → 왼쪽 메뉴 열기/닫기
   ------------------------------------------------------------- */
function setupMenu() {
  var burger = document.getElementById('burger');
  var nav = document.getElementById('sideNav');
  var links = nav.querySelectorAll('a');

  function setMenu(open) {
    burger.classList.toggle('is-open', open);
    nav.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    links.forEach(function (a) { a.tabIndex = open ? 0 : -1; });
  }

  burger.addEventListener('click', function () {
    setMenu(!nav.classList.contains('is-open'));
  });

  // 메뉴 바깥을 클릭하거나 ESC 를 누르면 닫힘
  document.addEventListener('click', function (e) {
    if (!nav.contains(e.target) && !burger.contains(e.target)) setMenu(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') setMenu(false);
  });
}


/* -------------------------------------------------------------
   4. 팝업(모달) 열기/닫기 — 로그인 · 내 계정 팝업이 같이 사용
      - 바깥(어두운 배경) 클릭, ESC, X 버튼으로 닫힘
   ------------------------------------------------------------- */
function openModal(modal) {
  modal.classList.add('is-visible');
  document.body.classList.add('is-scroll-locked');
  var first = modal.querySelector('input, .modal__panel > button:not(.modal__close)');
  if (first) setTimeout(function () { first.focus(); }, 50);
}

function closeModal(modal) {
  modal.classList.remove('is-visible');
  if (!document.querySelector('.modal.is-visible')) {
    document.body.classList.remove('is-scroll-locked');
  }
}

function setupModals() {
  document.querySelectorAll('.modal').forEach(function (modal) {
    modal.addEventListener('mousedown', function (e) {
      if (e.target === modal) closeModal(modal);           // 바깥 클릭
    });
    modal.querySelectorAll('[data-close]').forEach(function (btn) {
      btn.addEventListener('click', function () { closeModal(modal); });
    });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    document.querySelectorAll('.modal.is-visible').forEach(closeModal);
  });
}


/* -------------------------------------------------------------
   5. 구글 로그인 (Supabase)
   - 아래 두 줄에 Supabase 의 Project URL 과 anon(또는 publishable) key 를 붙여넣으세요.
   - 이 키는 "공개용"이라 사이트 코드에 보여도 괜찮습니다.
     ※ service_role / secret 이라고 적힌 키는 절대 여기에 넣지 마세요.
   ------------------------------------------------------------- */
var SUPABASE_URL = 'https://jnscsmypimduaanyxdef.supabase.co';
var SUPABASE_KEY = 'sb_publishable_iRDC3NqvYnlvbR7zv7tZlg_bklq30hb';

var supabaseClient = null;  // 다른 페이지(차트 등)에서도 이 이름으로 사용
var currentUser = null;     // 로그인한 사용자 정보 (로그아웃 상태면 null)

/* 다른 페이지에서 "지금 로그인한 사람"이 필요할 때 쓰는 함수
   (닉네임만 필요하면 getNickname()) */
function getCurrentUser() {
  return currentUser;
}

/* Supabase 프로그램을 인터넷에서 불러오기 (HTML 파일은 건드릴 필요 없음) */
function loadSupabase(done) {
  if (SUPABASE_URL.indexOf('여기에') !== -1 || SUPABASE_KEY.indexOf('여기에') !== -1) {
    done('Supabase 주소와 키가 아직 입력되지 않았습니다. (js/common.js 5번 구역)');
    return;
  }
  var script = document.createElement('script');
  // 버전을 고정하고(2.120.0), 파일 지문(integrity)이 맞을 때만 실행 → 중간에 바꿔치기된 코드는 실행되지 않음
  // ※ 버전을 올릴 땐 integrity 값도 같이 바꿔야 합니다.
  script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';
  script.integrity = 'sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV';
  script.crossOrigin = 'anonymous';
  script.onload = function () {
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
    done(null);
  };
  script.onerror = function () {
    done('로그인 서비스를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
  };
  document.head.appendChild(script);
}

/* 닉네임 규칙 */
var NICKNAME_MIN = 2;
var NICKNAME_MAX = 12;

/* 로그인한 사람의 닉네임 (아직 안 정했으면 빈 글자) */
function getNickname() {
  return (currentUser && currentUser.user_metadata && currentUser.user_metadata.nickname) || '';
}

function checkNickname(name) {
  if (name.length < NICKNAME_MIN) return '닉네임은 ' + NICKNAME_MIN + '자 이상으로 정해 주세요.';
  if (name.length > NICKNAME_MAX) return '닉네임은 ' + NICKNAME_MAX + '자까지 쓸 수 있어요.';
  if (/[<>"'&\/\\]/.test(name)) return '닉네임에는 < > " \' & / \\ 기호를 쓸 수 없어요.';
  return '';
}

function setupLogin() {
  var loginModal = document.getElementById('loginModal');
  var accountModal = document.getElementById('accountModal');
  var headerBtn = document.getElementById('loginOpen');
  var headerText = headerBtn.querySelector('.header__login-text');
  var notice = document.getElementById('loginNotice');
  var googleBtn = document.getElementById('googleLogin');
  var form = document.getElementById('nicknameForm');
  var input = form.elements['nickname'];
  var errorText = document.getElementById('nicknameError');
  var saveBtn = document.getElementById('nicknameSave');
  var loadError = null;
  var askedNickname = false;   // 한 페이지에서 닉네임 창을 여러 번 띄우지 않도록

  // 헤더 글자: 로그아웃 → LOGIN / 로그인 → 닉네임 (닉네임 전이면 MY)
  // 다른 페이지(차트 등)도 알 수 있도록 'auth:change' 신호를 함께 보냄
  function updateHeader() {
    var label = currentUser ? (getNickname() || 'MY') : 'LOGIN';
    headerText.innerHTML = hoverText(label);
    headerBtn.title = currentUser ? '내 계정' : '';
    window.dispatchEvent(new CustomEvent('auth:change', { detail: { user: currentUser } }));
  }

  // 내 계정 팝업 열기 (firstTime: 최초 로그인 닉네임 정하기 모드)
  function openAccount(firstTime) {
    document.getElementById('accountTitle').textContent = firstTime ? 'WELCOME' : 'MY ACCOUNT';
    document.getElementById('accountDesc').textContent = firstTime
      ? '처음 오셨네요! 사이트에서 사용할 닉네임을 정해 주세요.'
      : '닉네임을 바꾸거나 로그아웃할 수 있어요.';
    document.getElementById('accountEmail').textContent = currentUser.email || '';
    input.value = getNickname();
    errorText.textContent = '';
    saveBtn.textContent = firstTime ? '시작하기' : '저장하기';
    openModal(accountModal);
  }

  loadSupabase(function (error) {
    if (error) {
      loadError = error;
      return;
    }
    // 로그인/로그아웃/정보변경이 일어날 때마다 자동으로 호출됨 (구글에서 돌아왔을 때 포함)
    supabaseClient.auth.onAuthStateChange(function (event, session) {
      currentUser = session ? session.user : null;
      updateHeader();
      if (!currentUser) return;
      closeModal(loginModal);
      // 최초 로그인: 닉네임이 없으면 정하기 창 띄우기
      if (!getNickname() && !askedNickname) {
        askedNickname = true;
        setTimeout(function () { openAccount(true); }, 300);
      }
    });
  });

  // 헤더 버튼: 로그아웃 상태 → 로그인 팝업 / 로그인 상태 → 내 계정 팝업
  headerBtn.addEventListener('click', function () {
    if (currentUser) {
      openAccount(!getNickname());
      return;
    }
    notice.textContent = loadError || '';
    openModal(loginModal);
  });

  // 구글 로그인 버튼 → 구글 로그인 화면으로 이동했다가 이 페이지로 돌아옴
  googleBtn.addEventListener('click', function () {
    if (!supabaseClient) {
      notice.textContent = loadError || '로그인 서비스를 불러오는 중입니다. 잠시 후 다시 눌러 주세요.';
      return;
    }
    googleBtn.disabled = true;
    supabaseClient.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: location.origin + location.pathname }
    }).then(function (result) {
      if (result.error) {
        notice.textContent = '구글 로그인을 시작하지 못했습니다: ' + result.error.message;
        googleBtn.disabled = false;
      }
    });
  });

  // 닉네임 저장
  input.addEventListener('input', function () { errorText.textContent = ''; });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = input.value.trim();
    var problem = checkNickname(name);
    if (problem) {
      errorText.textContent = problem;
      return;
    }
    saveBtn.disabled = true;
    supabaseClient.auth.updateUser({ data: { nickname: name } }).then(function (result) {
      saveBtn.disabled = false;
      if (result.error) {
        errorText.textContent = '저장하지 못했습니다: ' + result.error.message;
        return;
      }
      currentUser = result.data.user;
      updateHeader();
      closeModal(accountModal);
    });
  });

  // 로그아웃
  document.getElementById('logoutBtn').addEventListener('click', function () {
    supabaseClient.auth.signOut();
    closeModal(accountModal);
  });
}


/* -------------------------------------------------------------
   6. 게임 시작 선택창 (캠 켜고 / 캠 없이)
   - 게임 HTML 의 <div class="game-start" id="gameStart"> 카드에서 동작해요.
     (디자인: css/style.css 11번 구역)
   - 버튼의 data-mode 로 구분해요.
       data-mode="screen" : 캠 없이 하기 → 창만 닫아요
       data-mode="cam"    : 캠 켜고 하기 → 창을 닫고, 게임의 CAM ON 버튼을 대신 눌러요
                            (어떤 버튼을 누를지는 카드의 data-cam-click 에 적어요)
   - 아직 없는 버전은 버튼에 disabled 를 붙여 "준비 중"으로 보여줘요.
   ------------------------------------------------------------- */
function setupGameStart() {
  var box = document.getElementById('gameStart');
  if (!box) return;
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


/* -------------------------------------------------------------
   실행
   ------------------------------------------------------------- */
renderHeader();
setupMenu();
setupModals();
setupLogin();
setupGameStart();
