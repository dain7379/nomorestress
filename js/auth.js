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
   8. 날짜별 기록 모으기 (이 브라우저 — 로그인하지 않아도)
   9. 서버에 저장 · 불러오기 (로그인했을 때만 · Supabase 표 daily_records)
   10. 우클릭 · 복사 · 붙여넣기 막기 (모든 페이지 · PC · 휴대폰)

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
    return document.querySelector('header.nav .login, .home-login, header.snav .snav-login, #topLogin');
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
        // 기록 저장 · 불러오기 (9번 구역) — 이 안에서 바로 서버를 부르면 멈출 수 있어서 한 박자 뒤에 해요
        setTimeout(function () { if (currentUser) onLogin(currentUser); else onLogout(); }, 0);   // 로그인 정보가 없어졌으면(로그아웃 · 만료) 비워요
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


  /* ---------- 8. 날짜별 기록 모으기 (이 브라우저) ----------
     로그인하지 않아도 이 브라우저에 날짜별로 모아 둬요.
       'nms-daily-v1'  : 그날의 게임 · 스트레스 게이지 기록 (js/nms-stress.js 가 저장)
       'nms-reports'   : 그날의 분석 결과 (CHART 가 그려요)
       'nms-surveys'   : 날짜별 검사 결과 ← 여기서 모아요 (검사를 마치면 그날 칸에 저장)
     기록이 바뀐 날짜는 'nms-sync-dirty' 에 표시해 두고, 로그인하면 서버에 올려요 (9번 구역). */
  var K = {
    daily: 'nms-daily-v1', reports: 'nms-reports', surveys: 'nms-surveys', survey: 'nms-survey-v1', result: 'nms-survey-result',
    latest: 'nms-report-latest', todayChar: 'nms-today-char', dirty: 'nms-sync-dirty', owner: 'nms-data-owner'
  };
  var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
  var dayOf = function (d) { d = new Date(d); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
  var today = function () { return dayOf(Date.now()); };
  var isGamePage = /\/game\/game-[^/]+\.html$/.test(location.pathname);

  var rawSet = Storage.prototype.setItem;   // 원래의 저장 함수 (아래에서 '저장할 때 알려 주기'를 덧붙여요)
  function read(key, fallback) { try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch (e) { return fallback; } }
  function write(key, value) { try { rawSet.call(localStorage, key, JSON.stringify(value)); } catch (e) {} }
  function markDirty(day) { var d = read(K.dirty, {}); d[day] = Date.now(); write(K.dirty, d); schedulePush(); }

  // 오늘 마친 검사를 'nms-surveys' 의 그날 칸에 넣어요 (SOLUTION 에 보여 줄 결과도 함께)
  function recordSurvey() {
    var a = read(K.survey, null);
    if (!a || !a.doneAt || a.level == null) return;
    var day = a.day || dayOf(a.doneAt);
    var res = read(K.result, null);
    var entry = Object.assign({}, a, { day: day });
    if (res && res.type && res.surveyAt && dayOf(res.surveyAt) === day) { entry.type = res.type; entry.result = res; }
    var all = read(K.surveys, {});
    if (JSON.stringify(all[day]) === JSON.stringify(entry)) return;
    all[day] = entry; write(K.surveys, all); markDirty(day);
  }

  // 다른 파일이 기록을 저장할 때마다 알아채요 (그 파일은 고치지 않아도 돼요)
  Storage.prototype.setItem = function (key, value) {
    rawSet.call(this, key, value);
    if (this !== window.localStorage) return;
    if (key === K.daily || key === K.reports) markDirty(today());
    else if (key === K.survey || key === K.result) recordSurvey();
  };
  recordSurvey();

  function clearLocal() {
    [K.daily, K.reports, K.surveys, K.survey, K.result, K.latest, K.todayChar, K.dirty].forEach(function (k) {
      try { localStorage.removeItem(k); } catch (e) {}
    });
  }


  /* ---------- 9. 서버에 저장 · 불러오기 (로그인했을 때만) ----------
     Supabase 표 'daily_records' : 한 사람의 하루 = 한 줄 (user_id + day)
       session (게임 · 게이지) · report (분석 결과) · survey (검사 결과) · updated_at
     - RLS 로 "자기 기록만 읽고 쓰기" 가 켜져 있어야 해요. (표를 만드는 SQL 은 따로 드렸어요)
     - 처음 로그인: 이 브라우저에 있던 기록을 내 계정으로 옮겨요.
     - 다른 계정으로 로그인 / 로그아웃: 이 브라우저의 기록을 비워요. (내 기록은 서버에 남아 있어요)
     - 서버에서 새 기록을 받아 오면 페이지를 한 번 새로 고쳐서 CHART 에 바로 보여요. (게임 화면은 새로 고치지 않아요) */
  var TABLE = 'daily_records';
  var pushTimer = null, pushing = false, syncedUser = null;

  function schedulePush() {
    if (!syncedUser) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(push, isGamePage ? 15000 : 1500);   // 게임 중에는 15초에 한 번만
  }

  function push() {
    var user = syncedUser;
    if (!user || !window.supabaseClient) return Promise.resolve();
    if (pushing) { schedulePush(); return Promise.resolve(); }
    var dirty = read(K.dirty, {}), days = Object.keys(dirty);
    if (!days.length) return Promise.resolve();
    var daily = read(K.daily, {}), reports = read(K.reports, {}), surveys = read(K.surveys, {});
    var rows = days.map(function (day) {
      return {
        user_id: user.id, day: day,
        session: (daily.days && daily.days[day]) || null,
        report: reports[day] || null,
        survey: surveys[day] || null,
        updated_at: new Date().toISOString()
      };
    }).filter(function (r) { return r.session || r.report || r.survey; });
    if (!rows.length) { write(K.dirty, {}); return Promise.resolve(); }
    pushing = true;
    return window.supabaseClient.from(TABLE).upsert(rows, { onConflict: 'user_id,day' }).then(function (res) {
      pushing = false;
      if (res.error) { console.warn('[기록 저장 실패]', res.error.message); return; }
      var now = read(K.dirty, {});
      days.forEach(function (d) { if (now[d] === dirty[d]) delete now[d]; });   // 올리는 동안 또 바뀐 날짜는 다음에 다시 올려요
      write(K.dirty, now);
    }, function () { pushing = false; });
  }

  function pull() {
    var user = syncedUser;
    if (!user || !window.supabaseClient) return Promise.resolve(false);
    return window.supabaseClient.from(TABLE).select('day, session, report, survey, updated_at').eq('user_id', user.id).then(function (res) {
      if (res.error || !res.data) { if (res.error) console.warn('[기록 불러오기 실패]', res.error.message); return false; }
      var dirty = read(K.dirty, {}), daily = read(K.daily, { version: 1, days: {} }), reports = read(K.reports, {}), surveys = read(K.surveys, {});
      if (!daily.days) daily.days = {};
      var changed = { daily: false, reports: false, surveys: false, survey: false };
      var same = function (a, b) { return JSON.stringify(a) === JSON.stringify(b); };
      res.data.forEach(function (row) {
        var day = String(row.day).slice(0, 10);
        if (dirty[day]) return;   // 이 브라우저에 아직 안 올린 새 기록이 있으면 그걸 써요
        if (row.session && !isGamePage && !same(daily.days[day], row.session) &&
            (!daily.days[day] || (row.session.updatedAt || 0) >= (daily.days[day].updatedAt || 0))) { daily.days[day] = row.session; changed.daily = true; }
        if (row.report && !same(reports[day], row.report)) { reports[day] = row.report; changed.reports = true; }
        if (row.survey && !same(surveys[day], row.survey)) { surveys[day] = row.survey; changed.surveys = true; }
        // 오늘 검사를 다른 기기에서 했다면: 이 브라우저의 ANALYZE · SOLUTION · 게이지도 그 결과로
        if (day === today() && row.survey) {
          var cur = read(K.survey, null);
          if (!cur || !cur.doneAt) {
            var a = Object.assign({}, row.survey); delete a.type; delete a.result;
            write(K.survey, a); if (row.survey.result) write(K.result, row.survey.result);
            changed.survey = true;
          }
        }
      });
      if (changed.daily) write(K.daily, daily);
      if (changed.reports) write(K.reports, reports);
      if (changed.surveys) write(K.surveys, surveys);
      return changed.daily || changed.reports || changed.surveys || changed.survey;
    }, function () { return false; });
  }

  // 새 기록을 받아 왔을 때 한 번만 새로 고침 (계속 반복되지 않게 30초 안에는 다시 하지 않아요)
  function refreshOnce() {
    if (isGamePage) return;
    try {
      var last = +sessionStorage.getItem('nms-sync-reload') || 0;
      if (Date.now() - last < 30000) return;
      sessionStorage.setItem('nms-sync-reload', String(Date.now()));
    } catch (e) { return; }
    location.reload();
  }

  function onLogin(user) {
    if (syncedUser && syncedUser.id === user.id) return;
    syncedUser = user;
    var owner = null; try { owner = localStorage.getItem(K.owner); } catch (e) {}
    if (owner && owner !== user.id) clearLocal();          // 다른 계정의 기록이 남아 있으면 비워요
    if (!owner) {                                            // 처음 로그인: 이 브라우저의 기록을 내 계정으로 옮겨요
      var d = read(K.dirty, {}), daily = read(K.daily, {}), reports = read(K.reports, {}), surveys = read(K.surveys, {});
      Object.keys(daily.days || {}).concat(Object.keys(reports), Object.keys(surveys)).forEach(function (day) { d[day] = d[day] || Date.now(); });
      write(K.dirty, d);
    }
    try { rawSet.call(localStorage, K.owner, user.id); } catch (e) {}
    push().then(pull).then(function (changed) { if (changed) refreshOnce(); });
  }

  function onLogout() {
    var had = false; try { had = !!localStorage.getItem(K.owner); } catch (e) {}
    syncedUser = null;
    if (!had) return;
    clearLocal();
    try { localStorage.removeItem(K.owner); } catch (e) {}
    location.reload();   // 로그아웃하면 빈 상태로 보여요
  }

  // 페이지를 떠나거나 다른 탭으로 갈 때 남은 기록을 바로 올려요
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') push(); });
  window.addEventListener('pagehide', function () { push(); });


  /* ---------- 10. 우클릭 · 복사 · 붙여넣기 막기 ----------
     모든 페이지가 이 파일을 불러와서(게임은 js/game-common.js 가 자동으로) 사이트 전체에 적용돼요.
     막는 것
       - 우클릭 메뉴 · 휴대폰에서 길게 눌러 나오는 메뉴 (이미지 저장 · 링크 복사 등)
       - 글자를 드래그해서 선택하기 · 전체 선택
       - 복사 · 잘라내기 · 붙여넣기 (Ctrl / ⌘ + C · X · V · A 키 포함)
       - 이미지 · 링크를 끌어서 다른 곳에 놓기
       - 휴대폰에서 누를 때 잠깐 생기는 반투명 파란 칸 (탭 강조색)
     막지 않는 것
       - 닉네임 같은 입력칸 안 (입력칸에서는 복사 · 붙여넣기 · 선택 모두 그대로 돼요)
       - 게임의 클릭 · 길게 누르기 · 드래그 조작 (기본 메뉴만 안 뜨게 하고, 게임 동작은 그대로 전달돼요)
     ※ 이건 '쉽게 가져가지 못하게' 하는 장치예요. 페이지 소스 보기 · 개발자 도구까지 막을 수는 없어요.
       진짜 데이터 보안은 Supabase 의 RLS(자기 기록만 읽고 쓰기)가 지켜요. */
  (function guardCopy() {
    if (window.__nmsGuard) return;
    window.__nmsGuard = true;
    var editable = function (t) {
      return !!(t && t.closest && t.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""]'));
    };
    // 기본 동작만 막아요 (preventDefault). 게임이 듣고 있는 이벤트는 그대로 전달돼요.
    ['contextmenu', 'copy', 'cut', 'paste', 'selectstart'].forEach(function (type) {
      document.addEventListener(type, function (e) { if (!editable(e.target)) e.preventDefault(); }, true);
    });
    document.addEventListener('dragstart', function (e) {
      if (e.target && e.target.closest && e.target.closest('img, a, svg, video')) e.preventDefault();
    }, true);
    document.addEventListener('keydown', function (e) {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || editable(e.target)) return;
      var k = String(e.key || '').toLowerCase();
      if (k === 'c' || k === 'x' || k === 'v' || k === 'a') e.preventDefault();
    }, true);
    // 글자 선택 · 휴대폰 길게 누르기 메뉴 · 누를 때 생기는 반투명 파란 칸(탭 강조색) 끄기 (입력칸은 다시 켜요)
    var css = document.createElement('style');
    css.id = 'nmsGuardStyle';
    css.textContent =
      'html,body,body *{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}' +
      'img,a,video{-webkit-user-drag:none}' +
      'input,textarea,select,[contenteditable="true"],[contenteditable=""]{-webkit-user-select:text;user-select:text;-webkit-touch-callout:default}';
    (document.head || document.documentElement).appendChild(css);
    // 이미 선택돼 있던 글자가 있으면 풀어요
    try { if (window.getSelection && !editable(document.activeElement)) window.getSelection().removeAllRanges(); } catch (e) {}
  })();


  /* ---------- 7. 실행 ---------- */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
  else setup();
})();
