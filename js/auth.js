/* =============================================================
   NO MORE STRESS — 구글 로그인 (모든 페이지 공통)
   -------------------------------------------------------------
   상단바의 LOGIN 버튼을 진짜 로그인 버튼으로 바꿔요.
   (메인 · 게임 목록 · 모든 게임 페이지가 같이 써요)

   목차
   1. Supabase 주소 · 공개용 키        ← URL · 키 바꾸기는 여기서
   2. 다른 파일에서 쓸 수 있는 것 (getCurrentUser · getNickname · supabaseClient · 'auth:change')
   3. 팝업 디자인 (로그인 · 내 계정)
   4. 팝업 그리기 · 열기 · 닫기
   5. 상단바 LOGIN 버튼 찾기 · 글자 바꾸기
   6. 로그인 · 닉네임 · 로그아웃
   7. 실행

   ※ 불러오는 곳
     - index · analyze · solution · chart · game.html, game 폴더의 메인 모양 상단바 게임 6개: HTML 맨 아래 <script src=".../js/auth.js">
     - 나머지 게임 · 분석 로딩 화면: js/game-common.js 가 자동으로 불러와요
   ============================================================= */
(function () {
  'use strict';
  if (window.__nmsAuthLoaded) return;   // 두 번 불러와도 한 번만 실행
  window.__nmsAuthLoaded = true;


  /* ---------- 1. Supabase 주소 · 공개용 키 ----------
     이 키는 "공개용(publishable)"이라 사이트 코드에 보여도 괜찮아요.
     ※ service_role / secret 이라고 적힌 키는 절대 여기에 넣지 마세요. */
  var SUPABASE_URL = 'https://jnscsmypimduaanyxdef.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_iRDC3NqvYnlvbR7zv7tZlg_bklq30hb';

  /* 닉네임 규칙 */
  var NICKNAME_MIN = 2;
  var NICKNAME_MAX = 12;


  /* ---------- 2. 다른 파일에서 쓸 수 있는 것 ----------
     getCurrentUser() : 로그인한 사람 정보 (로그아웃이면 null)
     getNickname()    : 닉네임 (아직 없으면 빈 글자)
     supabaseClient   : Supabase 연결 (나중에 CHART 기록 저장에 사용)
     window 의 'auth:change' 이벤트 : 로그인 · 로그아웃 · 닉네임 변경 때 발생 */
  var currentUser = null;
  window.supabaseClient = null;
  window.getCurrentUser = function () { return currentUser; };
  window.getNickname = function () {
    return (currentUser && currentUser.user_metadata && currentUser.user_metadata.nickname) || '';
  };


  /* ---------- 3. 팝업 디자인 ----------
     게임 페이지마다 쓰는 CSS 가 달라서, 로그인 팝업 디자인은 여기서 직접 넣어요.
     이름이 겹치지 않게 모두 .nms-auth 로 시작해요. */
  var CSS =
    '.nms-auth{position:fixed;inset:0;z-index:2147483600;display:none;align-items:center;justify-content:center;padding:20px;background:rgba(58,51,69,.5);font-family:"Pretendard",-apple-system,"Apple SD Gothic Neo",sans-serif;color:#3A3345;-webkit-font-smoothing:antialiased}' +
    '.nms-auth.is-on{display:flex}' +
    '.nms-auth *{box-sizing:border-box}' +
    '.nms-auth__panel{position:relative;width:min(420px,100%);padding:36px 32px 30px;background:#F2F0E8;border:1.5px solid #3A3345;border-radius:22px;text-align:center;animation:nms-auth-in .3s cubic-bezier(.2,.9,.3,1.2)}' +
    '@keyframes nms-auth-in{from{opacity:0;transform:translateY(10px) scale(.97)}}' +
    '.nms-auth__close{position:absolute;top:14px;right:14px;width:36px;height:36px;border:0;border-radius:50%;background:transparent;color:#3A3345;font-size:24px;line-height:1;cursor:pointer}' +
    '.nms-auth__close:hover{background:rgba(58,51,69,.08)}' +
    '.nms-auth__title{margin:0;font-family:"OkDanDan","OkDandan",sans-serif;font-weight:400;font-size:30px;letter-spacing:.06em;line-height:1.1}' +
    '.nms-auth__desc{margin:12px 0 22px;font-size:15px;line-height:1.55;word-break:keep-all}' +
    '.nms-auth__btn{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;height:52px;border:1.5px solid #3A3345;border-radius:999px;background:#3A3345;color:#F2F0E8;font:inherit;font-size:16px;font-weight:600;cursor:pointer;transition:background .2s,color .2s,transform .2s}' +
    '.nms-auth__btn:hover{background:#BDF162;color:#3A3345}' +
    '.nms-auth__btn:active{transform:scale(.97)}' +
    '.nms-auth__btn:disabled{opacity:.5;pointer-events:none}' +
    '.nms-auth__btn svg{width:20px;height:20px;flex:none}' +
    '.nms-auth__notice{min-height:20px;margin:12px 0 0;font-size:13px;line-height:1.5;color:#3A3345}' +
    '.nms-auth__field{display:block;text-align:left;margin:0 0 6px}' +
    '.nms-auth__label{display:block;margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:.12em}' +
    '.nms-auth__input{width:100%;height:50px;padding:0 16px;border:1.5px solid #3A3345;border-radius:14px;background:#fff;color:#3A3345;font:inherit;font-size:16px}' +
    '.nms-auth__input:focus{outline:3px solid #ACA0CC;outline-offset:2px}' +
    '.nms-auth__error{min-height:20px;margin:4px 0 12px;font-size:13px;text-align:left;color:#3A3345}' +
    '.nms-auth__foot{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:20px;padding-top:16px;border-top:1px solid rgba(58,51,69,.2)}' +
    '.nms-auth__email{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;opacity:.7}' +
    '.nms-auth__logout{flex:none;height:36px;padding:0 16px;border:1.5px solid #3A3345;border-radius:999px;background:transparent;color:#3A3345;font:inherit;font-size:13px;font-weight:600;letter-spacing:.06em;cursor:pointer}' +
    '.nms-auth__logout:hover{background:#ACA0CC}' +
    '.nms-auth [hidden]{display:none!important}' +
    '@media (prefers-reduced-motion:reduce){.nms-auth__panel{animation:none}}';


  /* ---------- 4. 팝업 그리기 · 열기 · 닫기 ---------- */
  var GOOGLE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#F2F0E8" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z"/><path fill="#F2F0E8" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z" opacity=".8"/><path fill="#F2F0E8" d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2L6.4 14z" opacity=".6"/><path fill="#F2F0E8" d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10c.8-2.3 3-4.1 5.6-4.1z" opacity=".9"/></svg>';
  var loginBox, accountBox, el = {};

  function buildPopups() {
    var style = document.createElement('style');
    style.id = 'nms-auth-css';
    style.textContent = CSS;
    document.head.appendChild(style);

    loginBox = document.createElement('div');
    loginBox.className = 'nms-auth';
    loginBox.innerHTML =
      '<div class="nms-auth__panel" role="dialog" aria-modal="true" aria-labelledby="nmsAuthLoginT">' +
      '  <button type="button" class="nms-auth__close" data-close aria-label="닫기">×</button>' +
      '  <h2 class="nms-auth__title" id="nmsAuthLoginT">LOGIN</h2>' +
      '  <p class="nms-auth__desc">구글 계정으로 로그인할 수 있어요.</p>' +
      '  <button type="button" class="nms-auth__btn" id="nmsAuthGoogle">' + GOOGLE_ICON + 'Google 계정으로 계속하기</button>' +
      '  <p class="nms-auth__notice" id="nmsAuthNotice" role="status"></p>' +
      '</div>';

    accountBox = document.createElement('div');
    accountBox.className = 'nms-auth';
    accountBox.innerHTML =
      '<div class="nms-auth__panel" role="dialog" aria-modal="true" aria-labelledby="nmsAuthAccT">' +
      '  <button type="button" class="nms-auth__close" data-close aria-label="닫기">×</button>' +
      '  <h2 class="nms-auth__title" id="nmsAuthAccT">MY ACCOUNT</h2>' +
      '  <p class="nms-auth__desc" id="nmsAuthAccDesc"></p>' +
      '  <form id="nmsAuthForm" novalidate>' +
      '    <label class="nms-auth__field"><span class="nms-auth__label">NICKNAME</span>' +
      '      <input class="nms-auth__input" name="nickname" type="text" maxlength="' + NICKNAME_MAX + '" autocomplete="nickname" placeholder="' + NICKNAME_MIN + '~' + NICKNAME_MAX + '자"></label>' +
      '    <p class="nms-auth__error" id="nmsAuthError" role="status"></p>' +
      '    <button type="submit" class="nms-auth__btn" id="nmsAuthSave">저장하기</button>' +
      '  </form>' +
      '  <div class="nms-auth__foot">' +
      '    <span class="nms-auth__email" id="nmsAuthEmail"></span>' +
      '    <button type="button" class="nms-auth__logout" id="nmsAuthLogout">LOGOUT</button>' +
      '  </div>' +
      '</div>';

    document.body.appendChild(loginBox);
    document.body.appendChild(accountBox);

    el.google = loginBox.querySelector('#nmsAuthGoogle');
    el.notice = loginBox.querySelector('#nmsAuthNotice');
    el.accTitle = accountBox.querySelector('#nmsAuthAccT');
    el.accDesc = accountBox.querySelector('#nmsAuthAccDesc');
    el.form = accountBox.querySelector('#nmsAuthForm');
    el.input = el.form.elements['nickname'];
    el.error = accountBox.querySelector('#nmsAuthError');
    el.save = accountBox.querySelector('#nmsAuthSave');
    el.email = accountBox.querySelector('#nmsAuthEmail');
    el.logout = accountBox.querySelector('#nmsAuthLogout');

    // 닫기: × 버튼 · 바깥(어두운 배경) 클릭 · ESC
    [loginBox, accountBox].forEach(function (box) {
      box.addEventListener('mousedown', function (e) { if (e.target === box) closePopup(box); });
      box.querySelector('[data-close]').addEventListener('click', function () { closePopup(box); });
      // 팝업 안에서 누르거나 입력한 것이 게임 조작으로 새어 나가지 않게
      ['pointerdown', 'mousedown', 'touchstart', 'wheel'].forEach(function (t) {
        box.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true });
      });
      box.addEventListener('keydown', function (e) { if (e.key !== 'Escape') e.stopPropagation(); });
      box.addEventListener('keyup', function (e) { e.stopPropagation(); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { closePopup(loginBox); closePopup(accountBox); }
    });
  }

  function openPopup(box) {
    box.classList.add('is-on');
    var first = box.querySelector('input, .nms-auth__btn');
    if (first) setTimeout(function () { first.focus(); }, 50);
  }
  function closePopup(box) { box.classList.remove('is-on'); }


  /* ---------- 5. 상단바 LOGIN 버튼 찾기 · 글자 바꾸기 ----------
     메인 4페이지(index·analyze·solution·chart): header.nav 의 .login
     게임 목록 · 메인 모양 게임 : header.snav 의 .snav-login
     나머지 게임 (game-common)  : #topLogin */
  var loginBtn = null;
  function findLoginButton() {
    return document.querySelector('header.nav .login, header.snav .snav-login, #topLogin');
  }
  // 버튼 안의 글자만 바꿔요 (사람 아이콘은 그대로)
  function setButtonLabel(text) {
    if (!loginBtn) return;
    var span = loginBtn.querySelector('span');
    if (span) { span.textContent = text; return; }
    var nodes = Array.prototype.filter.call(loginBtn.childNodes, function (n) { return n.nodeType === 3 && n.nodeValue.trim(); });
    if (nodes.length) nodes[nodes.length - 1].nodeValue = ' ' + text + ' ';
    else loginBtn.appendChild(document.createTextNode(' ' + text));
  }
  // 로그아웃 → LOGIN / 로그인 → 닉네임 (닉네임 전이면 MY)
  function updateHeader() {
    setButtonLabel(currentUser ? (window.getNickname() || 'MY') : 'LOGIN');
    if (loginBtn) {
      loginBtn.title = currentUser ? '내 계정' : '';
      loginBtn.setAttribute('aria-label', currentUser ? '내 계정' : '로그인');
    }
    window.dispatchEvent(new CustomEvent('auth:change', { detail: { user: currentUser } }));
  }


  /* ---------- 6. 로그인 · 닉네임 · 로그아웃 ---------- */
  var loadError = null, askedNickname = false;

  /* Supabase 프로그램 불러오기 — 버전 고정(2.120.0) + 파일 지문(integrity)이 맞을 때만 실행 */
  function loadSupabase(done) {
    if (window.supabase && window.supabase.createClient) return done(null);
    var s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';
    s.integrity = 'sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV';
    s.crossOrigin = 'anonymous';
    s.onload = function () { done(null); };
    s.onerror = function () { done('로그인 서비스를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'); };
    document.head.appendChild(s);
  }

  function checkNickname(name) {
    if (name.length < NICKNAME_MIN) return '닉네임은 ' + NICKNAME_MIN + '자 이상으로 정해 주세요.';
    if (name.length > NICKNAME_MAX) return '닉네임은 ' + NICKNAME_MAX + '자까지 쓸 수 있어요.';
    if (/[<>"'&\/\\]/.test(name)) return '닉네임에는 < > " \' & / \\ 기호를 쓸 수 없어요.';
    return '';
  }

  // 내 계정 팝업 (firstTime: 처음 로그인해서 닉네임 정하기)
  function openAccount(firstTime) {
    el.accTitle.textContent = firstTime ? 'WELCOME' : 'MY ACCOUNT';
    el.accDesc.textContent = firstTime
      ? '처음 오셨네요! 사이트에서 사용할 닉네임을 정해 주세요.'
      : '닉네임을 바꾸거나 로그아웃할 수 있어요.';
    el.email.textContent = (currentUser && currentUser.email) || '';
    el.input.value = window.getNickname();
    el.error.textContent = '';
    el.save.textContent = firstTime ? '시작하기' : '저장하기';
    openPopup(accountBox);
  }

  function setup() {
    loginBtn = findLoginButton();
    buildPopups();
    updateHeader();

    // 상단바 버튼: 로그아웃 상태 → 로그인 팝업 / 로그인 상태 → 내 계정 팝업
    if (loginBtn) {
      loginBtn.removeAttribute('onclick');
      loginBtn.addEventListener('click', function (e) {
        e.preventDefault();
        if (currentUser) { openAccount(!window.getNickname()); return; }
        el.notice.textContent = loadError || '';
        openPopup(loginBox);
      });
    }

    loadSupabase(function (error) {
      if (error) { loadError = error; return; }
      // flowType 'pkce': 구글에서 돌아올 때 주소 뒤에 ?code= 가 붙어요 (메인의 #chart 같은 화면 주소와 겹치지 않게)
      window.supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: { flowType: 'pkce', persistSession: true, detectSessionInUrl: true }
      });
      // 로그인 · 로그아웃 · 정보 변경 때마다 자동으로 불려요 (구글에서 돌아왔을 때 포함)
      window.supabaseClient.auth.onAuthStateChange(function (event, session) {
        currentUser = session ? session.user : null;
        updateHeader();
        if (!currentUser) return;
        closePopup(loginBox);
        if (!window.getNickname() && !askedNickname) {   // 처음 로그인: 닉네임 정하기
          askedNickname = true;
          setTimeout(function () { openAccount(true); }, 300);
        }
      });
    });

    // 구글 로그인 → 구글 화면에 갔다가 지금 보던 페이지로 돌아와요
    el.google.addEventListener('click', function () {
      if (!window.supabaseClient) {
        el.notice.textContent = loadError || '로그인 서비스를 불러오는 중이에요. 잠시 후 다시 눌러 주세요.';
        return;
      }
      el.google.disabled = true;
      // 게임 화면이면: 스트레스 게이지가 '여기까지 할까요?' 로 이동을 막지 않게 알려 줘요
      if (window.NMS && typeof window.NMS.allowLeave === 'function') window.NMS.allowLeave();
      window.supabaseClient.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: location.origin + location.pathname + location.search + location.hash }
      }).then(function (result) {
        if (result.error) {
          el.notice.textContent = '구글 로그인을 시작하지 못했어요: ' + result.error.message;
          el.google.disabled = false;
        }
      });
    });

    // 닉네임 저장
    el.input.addEventListener('input', function () { el.error.textContent = ''; });
    el.form.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = el.input.value.trim();
      var problem = checkNickname(name);
      if (problem) { el.error.textContent = problem; return; }
      el.save.disabled = true;
      window.supabaseClient.auth.updateUser({ data: { nickname: name } }).then(function (result) {
        el.save.disabled = false;
        if (result.error) { el.error.textContent = '저장하지 못했어요: ' + result.error.message; return; }
        currentUser = result.data.user;
        updateHeader();
        closePopup(accountBox);
      });
    });

    // 로그아웃
    el.logout.addEventListener('click', function () {
      if (window.supabaseClient) window.supabaseClient.auth.signOut();
      closePopup(accountBox);
    });
  }


  /* ---------- 7. 실행 ---------- */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
  else setup();
})();
