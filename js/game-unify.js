/* =============================================================
   NO MORE STRESS — 게임 화면 통일 (모든 게임 페이지가 같이 써요)
   -------------------------------------------------------------
   css/game-unify.css 와 짝꿍. 게임 HTML 의 <head> 맨 끝에서 불러와요. (games-data.js 다음, 게임 스크립트보다 먼저)

   모든 게임에서 같은 것
   - 시작 화면 : ← 게임 목록 · 제목 · 태그라인 · 한 줄 설명 · (게임별 선택) · START
   - CAM 버튼  : 화면 아래 가운데 하나. 누를 때마다 CAM ON ↔ CAM OFF. 시작 화면에서도, 게임 중에도 같은 자리.
                 (NORMAL / WEBCAM 모드 고르기는 없어요 — CAM 을 켜면 웹캠, 끄면 마우스 · 터치)
   - 스트레스 게이지 : 오른쪽 위 그대로, 항상 맨 위

   목차
   1. 지금 게임 · 카테고리
   2. 카메라 상태 알아내기 (실제로 켜진 카메라가 있는지)
   3. 게임별 연결표 — CAM 을 켜고 끌 때 게임의 원래 버튼을 대신 눌러요
   4. 공통 부품 (← 게임 목록 · 태그라인 · START · CAM 버튼)
   5. 시작 화면 붙이기 (SENSORY · ENJOY / SMASH · HIDDEN / RESTORE / 노래 듣기)
   6. 실행
   ============================================================= */
(function () {
  'use strict';
  var m = location.pathname.match(/game-([\w]+)\.html/);
  if (!m) return;
  var ID = m[1];
  var ROOT = (function () {
    var me = document.currentScript && document.currentScript.src;
    return me ? new URL('../', me).href : new URL('../', location.href).href;
  })();


  /* ---------- 1. 지금 게임 · 카테고리 ---------- */
  var HIDDEN = { nosehair: '코털뽑기', pimple: '압출하기', ear: '귀파기' };
  var info = { name: HIDDEN[ID] || '', desc: '', cat: HIDDEN[ID] ? 'HIDDEN' : '' };
  if (window.CATEGORIES) CATEGORIES.forEach(function (c) {
    c.games.forEach(function (g) {
      if (g.href && g.href.indexOf('game-' + ID + '.html') >= 0) { info.name = g.name; info.desc = g.desc || ''; info.cat = c.id; }
    });
  });
  var DARK = { boxing: 1, pimple: 1, noise: 1, tea: 1, prayer: 1 };   // 어두운 장면 → 제목을 밝게
  var html = document.documentElement;
  html.setAttribute('data-gx', ID);
  /* 처음 열 때 '수정 전 화면'이 잠깐 번쩍이지 않게 : 정리(시작 화면 · 메뉴 버튼 · 자리 맞춤)가 끝날 때까지
     상단바만 보이고 나머지는 숨겼다가 한 번에 부드럽게 보여 줘요 (css: html.gx-booting) — 스크립트가 멈춰도 3초 뒤엔 보여요 */
  html.classList.add('gx-booting');
  setTimeout(function () { reveal(); }, 3000);   // 무슨 일이 있어도 3초 뒤엔 보여요
  function reveal() {
    if (!html.classList.contains('gx-booting')) return;
    try { tick(); } catch (e) {}
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      html.classList.add('gx-revealing'); html.classList.remove('gx-booting');
      setTimeout(function () { html.classList.remove('gx-revealing'); }, 400);
    }); });
  }
  // 메인 메뉴 바 글꼴을 메인 페이지와 같게 (Pretendard Variable)
  if (!document.querySelector('link[href*="pretendardvariable"]')) {
    var pv = document.createElement('link'); pv.rel = 'stylesheet';
    pv.href = 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css';
    document.head.appendChild(pv);
  }
  html.setAttribute('data-gx-cat', info.cat);
  if (DARK[ID]) html.classList.add('gx-dark');

  var TAG = {
    bubblewrap: 'POP POP POP.', slime: 'SQUISH IT. STRETCH IT.', slangi: 'CRUNCH THE WAX.',
    pet: 'PET YOUR FRIEND.', popit: 'PUSH. POP. FLIP.', origami: 'FOLD IT SLOWLY.',
    eat: 'EAT WHAT YOU LOVE.', rock: 'TURN IT UP.', shop: 'JUST BROWSING.',
    clean: 'CLEAN IT UP.', bubbles: 'BLOW IT AWAY.', tennis: 'KEEP THE RALLY.',
    meditation: 'BREATHE IN. BREATHE OUT.', noise: 'FIND YOUR QUIET.', stretch: 'SLOW STRETCH.',
    tea: 'TAKE A TEA BREAK.', prayer: 'QUIET YOUR MIND.'
  };


  /* ---------- 2. 카메라 상태 ----------
     게임이 카메라를 켜면(getUserMedia) 그 영상을 기억해 두고, 지금 살아 있는 영상이 있는지로 ON / OFF 를 판단해요.
     (영상 자체는 건드리지 않아요) */
  var STREAMS = [];
  (function watchCamera() {
    var md = navigator.mediaDevices;
    if (!md || !md.getUserMedia) return;
    var orig = md.getUserMedia.bind(md);
    md.getUserMedia = function (c) {
      return orig(c).then(function (s) { if (s.getVideoTracks().length) { s._gxC = c; STREAMS.push(s); } return s; });
    };
  })();
  /* 우리가 직접 끈 카메라를 다시 켤 때: 같은 설정으로 새로 열어서 게임의 <video> 에 다시 넣어 줘요 */
  var STOPPED = [];
  function stopCamera() {
    STREAMS.forEach(function (st) {
      if (st.getVideoTracks().some(function (t) { return t.readyState === 'live'; })) {
        st.getVideoTracks().forEach(function (t) { t.stop(); });
        STOPPED.push(st);
      }
    });
  }
  function reopenCamera() {
    var vids = [].slice.call(document.querySelectorAll('video')).filter(function (v) { return STOPPED.indexOf(v.srcObject) >= 0; });
    if (!vids.length) return false;
    var c = vids[0].srcObject._gxC || { video: true };
    navigator.mediaDevices.getUserMedia(c).then(function (ns) {
      vids.forEach(function (v) { v.srcObject = ns; var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); });
      STOPPED = [];
    }).catch(function () {});
    return true;
  }
  function cameraLive() {
    return STREAMS.some(function (s) { return s.getVideoTracks().some(function (t) { return t.readyState === 'live'; }); });
  }


  /* ---------- 3. 게임별 연결표 ----------
     toggle : 누를 때마다 켜고 끄는 원래 버튼
     on/off : 켜는 버튼 · 끄는 버튼이 따로 있을 때 (SMASH · HIDDEN 은 원래 시작 화면의 모드 버튼)
     hide   : 화면에서 숨길 원래 카메라 버튼 (공통 CAM 버튼 하나만 보이게) */
  var R_CAM = '.cam-dock .cam-btn';
  var DRV = {
    bubblewrap: { toggle: '#btnWebcam' }, popit: { toggle: '#btnWebcam' },
    slime: { toggle: '#btnCam' }, slangi: { toggle: '#btnCam' }, pet: { toggle: '#btnCam' },
    origami: { on: '#orCamOn', off: '#orCamOff', hide: ['#orCamOn', '#orCamOff'] },
    eat: { toggle: '#camBtn' }, shop: { toggle: '#camBtn' }, clean: { toggle: '#camBtn' },
    bubbles: { toggle: '#camBtn' }, tennis: { toggle: '#camBtn' }, rock: { toggle: '#camBtn' },
    meditation: { toggle: R_CAM, hide: ['.cam-dock'] }, noise: { toggle: R_CAM, hide: ['.cam-dock'] },
    stretch: { toggle: R_CAM, hide: ['.cam-dock'] }, tea: { toggle: R_CAM, hide: ['.cam-dock'] },
    prayer: { toggle: R_CAM, hide: ['.cam-dock'] },
    boxing: { on: '#mainScreen .modes [data-mode="webcam"]', off: '#mainScreen .modes [data-mode="normal"]', toggle: '#camToggle', direct: true, hide: ['#camToggle'] },
    shred: { on: '#startScr .modes [data-mode="webcam"]', off: '#startScr .modes [data-mode="normal"]', toggle: '#modeBtn', direct: true, hide: ['#modeBtn'] },
    pimple: { on: '#startCam', off: '#startNormal', direct: true },
    smash: { on: '#startBox .modes [data-mode="webcam"]', off: '#startBox .modes [data-mode="normal"]' },
    scream: { on: '.modesel [data-mode="webcam"]', off: '.modesel [data-mode="normal"]' },
    paper: { on: '#pick .modes [data-mode="webcam"]', off: '#pick .modes [data-mode="normal"]' },
    graffiti: { on: '#pick .modes [data-mode="cam"]', off: '#pick .modes [data-mode="normal"]' },
    nosehair: { on: '.nh-title__modesel [data-tcam="webcam"]', off: '.nh-title__modesel [data-tcam="normal"]', playOn: '#btnWebcam', playOff: '#btnNormal', hide: ['#btnWebcam', '#btnNormal'] },
    ear: { on: '.ec-title__modesel [data-tcam="webcam"]', off: '.ec-title__modesel [data-tcam="normal"]' }
  };
  var drv = DRV[ID] || {};
  if (drv.toggle && !drv.hide) drv.hide = [drv.toggle];
  /* 카메라를 켠 뒤 게임이 한 번 더 묻는 확인창은 대신 "켜기"를 눌러요 (CAM 을 켠 것이 곧 허락이니까) */
  var CONFIRM = '#camAllow, #ecCamGo';

  function q(s) { return s ? document.querySelector(s) : null; }
  function press(s) { var b = q(s); if (b && !b.disabled) { b.click(); return true; } return false; }
  function autoConfirm() {
    var t0 = Date.now();
    (function poll() {
      var b = document.querySelector(CONFIRM);
      if (b && b.getClientRects().length && !b.disabled) { b.click(); return; }
      if (Date.now() - t0 < 4000) setTimeout(poll, 80);
    })();
  }
  /* 예전 "캠을 켜고 할까요?" 창이 또 뜨면 CAM 상태대로 대신 답해요 (코털뽑기) */
  function skipOldGate() {
    var t0 = Date.now();
    (function poll() {
      var box = document.getElementById('gameStart');
      if (box && !box.hidden && box.getClientRects().length && !box.classList.contains('gx-intro')) {
        var b = box.querySelector('button[data-mode="' + (CAM.want ? 'cam' : 'screen') + '"]');
        if (b && !b.disabled) { b.click(); return; }
      }
      if (Date.now() - t0 < 4000) setTimeout(poll, 60);
    })();
  }


  /* ---------- 4. 공통 부품 ---------- */
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function addBack(screen) {
    if (!screen || screen.querySelector(':scope > .gx-back')) return;
    var a = el('a', 'gx-back', '← 게임 목록');
    a.href = new URL('game.html', ROOT).href;
    if (getComputedStyle(screen).position === 'static') screen.classList.add('gx-has-back');
    screen.insertBefore(a, screen.firstChild);
  }

  function addTag(after) {
    if (!TAG[ID] || !after || after.parentNode.querySelector('.gx-tag')) return;
    after.insertAdjacentElement('afterend', el('p', 'gx-tag', TAG[ID]));
  }

  /* [CAM ON] [ START ] 한 줄 + (CAM 을 켰을 때만) 카메라 안내 한 줄
     CAM 버튼은 하나뿐이라, 시작 화면에서는 이 줄 맨 앞으로 옮겨 와요 (placeCam) */
  var NOTES = [];
  function buildPlay(onStart) {
    var wrap = el('div', 'gx-play');
    var start = el('button', 'gx-start', 'START');
    start.type = 'button';
    start.addEventListener('click', function () { if (!start.disabled) { intro.open = false; placeCam(); onStart(CAM.want); renderCam(); } });
    var note = el('p', 'gx-privacy', '카메라 영상은 이 브라우저 안에서만 쓰고, 녹화하거나 저장 · 전송하지 않아요.');
    note.hidden = !CAM.want;
    NOTES.push(note);
    wrap.appendChild(start);
    wrap.appendChild(note);
    wrap._start = start;
    return wrap;
  }

  /* CAM 버튼 (시작 화면: START 왼쪽 / 게임 중: 화면 아래 가운데 — 모든 게임 같은 자리)
     - 시작 화면에서 누르면 : 켤지 끌지만 정해 둬요 → START 를 누를 때 그대로 시작
     - 게임 중에 누르면     : 바로 켜고 꺼요 */
  var CAM = { want: false, live: false, btn: null };
  /* 모바일(휴대폰 · 태블릿)은 캠 없이만 — CAM 버튼 · 캠 안내 등 캠 관련 요소를 모두 숨겨요 */
  var NOCAM = !!(window.matchMedia && (matchMedia('(pointer: coarse) and (max-width: 1024px)').matches || matchMedia('(pointer: coarse) and (max-height: 600px)').matches));
  if (NOCAM) html.classList.add('gx-nocam');
  var intro = { open: true };   // 시작 화면이 떠 있는 동안 true
  function buildCam() {
    var b = el('button', 'gx-cam');
    b.type = 'button';
    b.appendChild(el('i', 'gx-cam__dot'));
    b.appendChild(el('span', 'gx-cam__label', 'CAM ON'));
    b.addEventListener('click', function () {
      if (NOCAM) return;
      CAM.want = !CAM.want;
      if (!intro.open) applyCam(CAM.want);
      renderCam();
    });
    document.body.appendChild(b);
    CAM.btn = b;
    renderCam();
  }
  function renderCam() {
    if (!CAM.btn) return;
    CAM.btn.setAttribute('aria-pressed', String(CAM.want));
    CAM.btn.querySelector('.gx-cam__label').textContent = CAM.want ? 'CAM OFF' : 'CAM ON';
    CAM.btn.title = CAM.want ? '카메라 끄기' : '카메라 켜기';
    NOTES.forEach(function (n) { n.hidden = !CAM.want; });
  }
  /* 게임 중 켜기 · 끄기 → 게임의 원래 버튼을 대신 눌러요 */
  function applyCam(on) {
    var live = cameraLive();
    if (drv.toggle && q(drv.toggle)) {
      // RESTORE 버튼은 꺼져 있을 때 cam-btn--on, 노래 듣기 · ENJOY 는 글자로 상태를 알 수 있어요
      if (on !== live) press(drv.toggle);
    } else if (on) {
      press(drv.playOn || drv.on);
    } else {
      press(drv.playOff || drv.off);
    }
    if (on) {
      autoConfirm(); skipOldGate();
      // 켜지지 않았으면 한 번 더: 모드를 껐다가 다시 켜서 게임이 카메라를 새로 열게 해요
      if (!drv.toggle && drv.on) setTimeout(function () {
        if (!CAM.want || cameraLive()) return;
        if (reopenCamera()) return;                       // 우리가 껐던 카메라면 그대로 다시 연결
        press(drv.playOff || drv.off);
        setTimeout(function () { press(drv.playOn || drv.on); autoConfirm(); }, 250);
      }, 2000);
    }
    else setTimeout(function () {
      // 게임에 "끄기" 동작이 없어 카메라가 그대로 켜져 있으면, 카메라만 직접 꺼요 (게임은 마우스 · 터치로 계속)
      if (!CAM.want && cameraLive()) stopCamera();
    }, 1200);
  }
  /* 게임이 스스로 카메라를 켜거나 껐으면(오류 · 게임 안 버튼) CAM 버튼도 따라가요 */
  function syncCam() {
    var live = cameraLive();
    if (live !== CAM.live) {
      CAM.live = live;
      if (!intro.open && CAM.want !== live) { CAM.want = live; renderCam(); }
    }
  }


  /* ---------- 5. 시작 화면 ---------- */
  /* 5-1. SENSORY · ENJOY (+ 노래 듣기) : 공통 시작창 → 시작 화면 */
  function fillIntro(box, onStart) {
    var card = box.querySelector('.game-start__card');
    if (!card || card.querySelector('.gx-title')) return;
    box.classList.add('gx-intro');
    addBack(box);
    var title = el('h2', 'gx-title', info.name);
    title.id = 'gxTitle';
    card.setAttribute('aria-labelledby', 'gxTitle');
    card.appendChild(title);
    addTag(title);
    if (info.desc) card.appendChild(el('p', 'gx-desc', info.desc));
    card.appendChild(buildPlay(onStart));
    var items = card.querySelectorAll('.game-start__list li');
    if (items.length) {
      var how = el('details', 'gx-how');
      how.appendChild(el('summary', '', '조작 방법'));
      var ul = el('ul');
      items.forEach(function (li) { ul.appendChild(li.cloneNode(true)); });
      how.appendChild(ul);
      card.appendChild(how);
    }
  }
  function setupGameStart() {
    var box = document.getElementById('gameStart');
    if (!box) return;
    var cam = box.querySelector('button[data-mode="cam"]');
    var screen = box.querySelector('button[data-mode="screen"]');
    fillIntro(box, function (want) { (want && cam && !cam.disabled ? cam : screen).click(); });
  }
  function setupRock() {
    if (document.getElementById('gameStart')) return;
    var box = el('div', 'game-start');
    box.id = 'gameStart';
    box.appendChild(el('div', 'game-start__card'));
    (document.querySelector('main') || document.body).appendChild(box);
    fillIntro(box, function (want) {
      box.hidden = true;
      if (want) press('#camBtn');
    });
  }

  /* 5-2. SMASH · HIDDEN : 원래 시작 화면의 모드 버튼 · START 만 공통 START 로 */
  var ADAPT = {
    scream:   { screen: '#titleBox', hide: ['#titleBox .start-row'], after: '#titleBox .start-row', start: '#startBtn' },
    smash:    { screen: '#startBox', hide: ['#startBox .start-in > .modes', '#startBox #startBtn'], after: '#startBox .start-in > .modes', start: '#startBox #startBtn' },
    paper:    { screen: '#pick', hide: ['#pick > .modes', '#pick > #startBtn'], after: '#pick > .modes', start: '#pick #startBtn' },
    graffiti: { screen: '#pick', hide: ['#pick > .modes', '#pick > #startBtn'], after: '#pick > .modes', start: '#pick #startBtn' },
    nosehair: { screen: '#nhTitle', hide: ['.nh-title__row'], after: '.nh-title__row', start: '#nhTitleStart' },
    ear:      { screen: '#ecTitle', hide: ['.ec-title__row'], after: '.ec-title__row', start: '#ecStart' },
    shred:    { screen: '#startScr', hide: ['#startScr .modes'], after: '#startScr .modes' },
    boxing:   { screen: '#mainScreen', hide: ['#mainScreen > .modes'], after: '#mainScreen > .modes' },
    pimple:   { screen: '#title', hide: ['#title .modes'], after: '#title .modes' }
  };
  function visible(n) { return !!n && n.getClientRects().length > 0 && getComputedStyle(n).visibility !== 'hidden'; }
  /* 정말 눈에 보이는지 (밀려 나가거나 투명해진 화면 제외): 가운데 지점이 그 요소 안을 가리키는지로 확인 */
  function onScreen(n) {
    if (!visible(n)) return false;
    var r = n.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return false;
    var x = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2));
    var hit = document.elementFromPoint(x, y);
    if (hit && CAM.btn && (hit === CAM.btn || CAM.btn.contains(hit))) hit = n;   // CAM 버튼이 잠깐 덮고 있는 건 괜찮아요
    if (!hit || !(n === hit || n.contains(hit))) return false;
    for (var p = n; p && p !== document.body; p = p.parentElement) if (+getComputedStyle(p).opacity < 0.05) return false;
    return true;
  }
  function ensureAdapter(a) {
    var screen = q(a.screen);
    if (!screen) return;
    a.hide.forEach(function (s) { document.querySelectorAll(s).forEach(function (n) { n.classList.add('gx-hide'); }); });
    var anchor = q(a.after);
    var wrap = screen.querySelector('.gx-play');
    if (!wrap && anchor) {
      wrap = buildPlay(function (want) {
        press(want ? drv.on : drv.off);                 // 원래 모드 버튼으로 CAM 상태를 알려 주고
        if (!drv.direct) press(a.start);                // 원래 START 를 눌러요 (복싱 · 분쇄 · 압출은 모드 버튼이 곧 시작)
        if (want) autoConfirm();
        skipOldGate();
      });
      anchor.insertAdjacentElement('afterend', wrap);
    }
    if (wrap && a.start) { var s = q(a.start); wrap._start.disabled = !!(s && s.disabled); }   // 종이 · 벽을 고르기 전에는 START 잠금 (원래 규칙)
    addBack(screen);
    // 게임이 시작 화면으로 돌아오면 다시 "시작 화면" 상태로
    intro.open = !!wrap && (onScreen(wrap._start) || onScreen(screen));   // 시작 화면 자체가 보이는지로 (스크롤로 START 가 잠깐 안 보여도 시작 화면이에요)
  }

  /* 5-3. RESTORE : 원래 시작 화면(.hero) 에 공통 START */
  function ensureRestore() {
    var center = q('.hero__center');
    if (!center) { intro.open = false; return; }
    var orig = center.querySelector('.hero__start');
    if (!orig) return;
    orig.classList.add('gx-hide');
    addTag(center.querySelector('.hero__title'));
    if (!center.querySelector('.gx-play')) {
      center.appendChild(buildPlay(function (want) {
        if (want) { var c = q('.cam-btn--on'); if (c) c.click(); }
        orig.click();
      }));
    }
    addBack(center.closest('.hero') || center.parentNode);
    intro.open = onScreen(center.querySelector('.gx-start'));
  }

  function ensureGameStart() {
    var box = document.getElementById('gameStart');
    intro.open = !!box && box.classList.contains('gx-intro') && !box.hidden && visible(box);
  }

  /* 원래 카메라 버튼 숨기기 (공통 CAM 버튼 하나만) */
  function hideOriginals() {
    (drv.hide || []).forEach(function (s) { document.querySelectorAll(s).forEach(function (n) { n.classList.add('gx-hide'); }); });
  }


  /* ---------- 6. 실행 ----------
     게임이 화면을 다시 그려도 공통 부품이 다시 붙도록 잠깐마다 확인해요 (가벼운 확인이에요) */
  /* CAM 버튼 자리: 시작 화면에서는 START 왼쪽 (한 줄로), 게임 중에는 화면 아래 가운데 */
  function placeCam() {
    if (!CAM.btn) return;
    var row = null;
    if (intro.open) {
      var rows = document.querySelectorAll('.gx-play');
      for (var i = 0; i < rows.length; i++) if (visible(rows[i])) { row = rows[i]; break; }
    }
    var target = row || document.body;
    if (CAM.btn.parentNode !== target) {
      if (row) row.insertBefore(CAM.btn, row.firstChild); else document.body.appendChild(CAM.btn);
    }
    html.classList.toggle('gx-playing', !row);
    // SMASH: 카메라는 시작 화면에서만 고르고, 게임 중에는 CAM 버튼을 두지 않아요
    html.classList.toggle('gx-cam-intro-only', info.cat === 'SMASH' && !row);
  }
  /* 게임 중: CAM 버튼 자리에 걸친 게임 안내 · 카드는 그 위로 살짝 올려요 (숨기지 않아요)
     CAM 버튼 둘레 몇 군데를 찍어 보고, 그 밑에 있는 "작은 떠 있는 요소"만 옮겨요 */
  function clearCamSpot() {
    if (!CAM.btn || !html.classList.contains('gx-playing') || !CAM.btn.getClientRects().length) return;
    var c = CAM.btn.getBoundingClientRect(), area = innerWidth * innerHeight;
    var seen = [];
    // CAM 버튼 위치부터 화면 맨 아래까지 (버튼 밑에 깔린 안내도 버튼 위로)
    for (var ix = 0; ix <= 4; ix++) for (var iy = 0; iy <= 4; iy++) {
      var x = c.left - 6 + (c.width + 12) * ix / 4, y = c.top - 4 + (innerHeight - 2 - (c.top - 4)) * iy / 4;
      document.elementsFromPoint(x, y).forEach(function (e) {
        if (seen.indexOf(e) >= 0 || e === CAM.btn || CAM.btn.contains(e) || e === html || e === document.body) return;
        seen.push(e);
        if (e.closest('.nms-ui, header.top, .gx-cam, #micBtn')) return;
        lift(e);
      });
    }
    // 클릭을 통과시키는 안내 문구(hint · tip)는 위 방법으로 안 잡혀서 이름으로 한 번 더 찾아요
    document.querySelectorAll('[class*="hint" i], [id*="hint" i], [class*="tip" i]').forEach(function (e) {
      if (e.closest('.nms-ui, header.top, .gx-cam, .gx-intro')) return;
      var r = e.getBoundingClientRect();
      if (!r.width || r.right < c.left - 6 || r.left > c.right + 6 || r.bottom < c.top - 4) return;
      lift(e);
    });
    function lift(e) {
        // 가장 가까운 "떠 있는" 조상 (absolute · fixed)
        for (var p = e; p && p !== document.body; p = p.parentElement) {
          var cs = getComputedStyle(p);
          if (cs.position !== 'absolute' && cs.position !== 'fixed') continue;
          var r = p.getBoundingClientRect();
          if (r.width * r.height > area * 0.25 || r.width > innerWidth * 0.7) return;     // 큰 배경 · 게임 판은 건드리지 않아요
          if (p.hasAttribute('data-gx-lift') || /^(CANVAS|VIDEO)$/.test(p.tagName)) return;
          var dy = Math.ceil(r.bottom - c.top + 12);
          if (dy > 0 && dy < innerHeight * 0.4) { p.style.translate = '0 ' + (-dy) + 'px'; p.setAttribute('data-gx-lift', dy); }
          return;
        }
    }
  }
  /* 좁은 화면에서 아래 가운데 CAM 이 오른쪽 아래 MENU 와 겹치면 → CAM 을 왼쪽 아래(MENU 와 같은 높이)로.
     MENU 가 화면을 거의 다 덮도록 열려 있으면 그동안은 CAM 을 잠깐 숨겨요. */
  function avoidMenu() {
    var cz = document.querySelector('.nms-cz');
    var side = false, hide = false;
    if (cz && CAM.btn && html.classList.contains('gx-playing') && cz.getClientRects().length) {
      var r = cz.getBoundingClientRect(), w = CAM.btn.offsetWidth || 132;
      var camRight = innerWidth / 2 + w / 2;
      side = r.left < camRight + 10;
      if (side && r.left < 24 + w + 10) hide = true;     // 열린 MENU 가 왼쪽 끝까지 왔을 때
    }
    html.classList.toggle('gx-cam-side', side);
    html.classList.toggle('gx-cam-hidden', hide);
  }
  /* 휴대폰 가로(높이가 낮은 화면): 처음 게임이 시작될 때 열려 있는 MENU 패널을 한 번 접어 둬요 (게임 화면이 보이게) */
  var SHORT = window.matchMedia ? matchMedia('(orientation: landscape) and (max-height: 500px)') : { matches: false };
  var PHONE_P = window.matchMedia ? matchMedia('(orientation: portrait) and (max-width: 600px)') : { matches: false };   // 세로 휴대폰
  var menuFolded = false;
  function foldMenuOnce() {
    if (menuFolded || !(SHORT.matches || PHONE_P.matches) || !html.classList.contains('gx-playing')) return;
    var gui = document.querySelector('.nms-gui[data-open="cz"]');
    if (!gui) return;
    var b = gui.querySelector('#nmsCzBtn, .nms-cz-btn');
    if (b) { b.click(); menuFolded = true; }
  }
  /* 아래 가운데 CAM 자리에 게임 버튼이 있으면, CAM 을 그 버튼 줄 왼쪽 끝에 붙여요 (같은 높이 · 12px 간격)
     버튼이 사라지면 다시 아래 가운데로 */
  var OURS = '.gx-cam, .gx-play, .gx-back, .gx-menu, .gx-menu-pop, .nms-ui, .nms-hud, #nmsAnalysis, header.top, .snav';
  function clearDock() {
    if (!CAM.btn || !CAM.btn.classList.contains('gx-cam-docked')) return;
    CAM.btn.classList.remove('gx-cam-docked');
    ['left', 'top', 'bottom', 'transform'].forEach(function (k) { CAM.btn.style.removeProperty(k); });
  }
  function dockToButtons() {
    if (!CAM.btn || CAM.btn.parentNode !== document.body || !html.classList.contains('gx-playing') ||
        html.classList.contains('gx-cam-side') || SHORT.matches || !CAM.btn.getClientRects().length) { clearDock(); return; }
    var w = CAM.btn.offsetWidth, h = CAM.btn.offsetHeight;
    var bottom = parseFloat(getComputedStyle(html).getPropertyValue('--gx-cam-bottom')) || 56;
    var r = { left: innerWidth / 2 - w / 2, right: innerWidth / 2 + w / 2, top: innerHeight - bottom - h, bottom: innerHeight - bottom };
    var hits = [];
    for (var ix = 0; ix <= 4; ix++) for (var iy = 0; iy <= 2; iy++) {
      var x = r.left - 6 + (r.right - r.left + 12) * ix / 4, y = r.top - 6 + (r.bottom - r.top + 12) * iy / 2;
      document.elementsFromPoint(x, y).forEach(function (e) {
        var b = e.closest && e.closest('button, a[href], [role="button"]');
        if (!b || hits.indexOf(b) >= 0 || b.closest(OURS) || !visible(b)) return;
        hits.push(b);
      });
    }
    if (!hits.length) { clearDock(); return; }
    var u = hits.map(function (b) { return b.getBoundingClientRect(); }).reduce(function (a, q) {
      return { left: Math.min(a.left, q.left), right: Math.max(a.right, q.right), top: Math.min(a.top, q.top), bottom: Math.max(a.bottom, q.bottom) };
    });
    [].slice.call((hits[0].parentElement || document.body).querySelectorAll('button, a[href], [role="button"]')).forEach(function (b) {
      if (b.closest(OURS) || !visible(b)) return;
      var q = b.getBoundingClientRect(), cy = (q.top + q.bottom) / 2;
      if (cy > u.top && cy < u.bottom) { u.left = Math.min(u.left, q.left); u.right = Math.max(u.right, q.right); }
    });
    var left = u.left - 12 - w;
    if (left < 12) left = u.right + 12;
    CAM.btn.classList.add('gx-cam-docked');
    CAM.btn.style.left = Math.round(left) + 'px';
    CAM.btn.style.top = Math.round((u.top + u.bottom) / 2 - h / 2) + 'px';
    CAM.btn.style.bottom = 'auto';
    CAM.btn.style.transform = 'none';
  }

  function tick() {
    try { dockPlay(); } catch (e) {}
    try { wrapResults(); } catch (e) {}
    try { czMax(); } catch (e) {}
    try { var it = html.dataset.gx === 'shred' && document.getElementById('items'); if (it && it.getClientRects().length) { var v = Math.round(innerHeight - it.getBoundingClientRect().top) + 'px'; if (html.style.getPropertyValue('--gx-items-top') !== v) html.style.setProperty('--gx-items-top', v); } } catch (e) {}   // 분쇄하기 : 아래 물건 줄의 윗선
    try { syncTabs(); placeMenu(); rowAlign(); } catch (e) {}
    if (NOCAM) lvPopSetup();
    // 아래 MENU 에 소리 켜기/끄기 말고는 바꿀 게 없으면 MENU 자체를 숨겨요
    var gui = document.querySelector('.nms-gui');
    if (gui && !gui._gxChecked) {
      var bs = [].slice.call(gui.querySelectorAll('button, input, select, a')).filter(function (b) {
        if (b.closest('.nms-cz-btn, #nmsCzBtn') || b.matches('.nms-cz-btn, #nmsCzBtn')) return false;
        var t = (b.textContent || b.getAttribute('aria-label') || '').trim();
        return t && !/^MENU$/i.test(t) && !/닫기|close/i.test(t);
      });
      if (bs.length || gui.textContent.indexOf('설정') >= 0) {
        gui._gxChecked = true;
        var onlySound = bs.every(function (b) { return /SOUND|소리|사운드/i.test(b.textContent || b.getAttribute('aria-label') || ''); });
        html.classList.toggle('gx-gui-sound-only', onlySound);
      }
    }
    if (NOCAM) {   // 모바일: 예전 '캠을 켜고 할까요?' 창은 보이지 않게 — 늘 '캠 없이 하기'로 대신 답해요
      var gs = document.getElementById('gameStart');
      if (gs && !gs.hidden && !gs.classList.contains('gx-intro')) { var sb = gs.querySelector('button[data-mode="screen"]'); if (sb && !sb.disabled && !gs._gxAuto) { gs._gxAuto = true; sb.click(); setTimeout(function () { gs._gxAuto = false; }, 800); } }
    }
    if (ADAPT[ID]) ensureAdapter(ADAPT[ID]);
    else if (info.cat === 'RESTORE') ensureRestore();
    else ensureGameStart();
    hideOriginals();
    syncCam();
    placeCam();
    avoidMenu();
    foldMenuOnce();
    dockToButtons();
    clearCamSpot();
  }
  /* ---------- 휴대폰: 게임은 가로 화면 ----------
     휴대폰(터치 · 좁은 화면)을 세로로 들고 있으면 게임 위에 "가로로 돌려 주세요" 화면을 덮어요.
     안드로이드 크롬처럼 화면 방향을 고정할 수 있는 브라우저에서는 [가로로 보기] 버튼도 보여 줘요.
     (아이폰 사파리는 웹페이지가 방향을 바꿀 수 없어서 돌려 달라는 안내만 보여요)
     홈 · 분석 · 솔루션 · 차트 페이지는 이 파일을 쓰지 않으니 그대로 세로예요. */
  /* 연두 메뉴 버튼 (모든 게임 · 왼쪽 위) — 누르면 [게임 목록 / 나의 분석 차트] 
     자리는 왼쪽 위에서 비어 있는 곳 (다른 버튼 · 글씨와 겹치면 한 칸씩 아래로) */
  var GM = { btn: null, pop: null, chart: null, t: 0 };
  function buildMenu() {
    if (GM.btn) return;
    var b = el('button', 'gx-menu'); b.type = 'button';
    b.setAttribute('aria-label', '게임 메뉴'); b.setAttribute('aria-expanded', 'false');
    b.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2" y="2" width="6.5" height="6.5" rx="1.6"/><rect x="11.5" y="2" width="6.5" height="6.5" rx="1.6"/><rect x="2" y="11.5" width="6.5" height="6.5" rx="1.6"/><rect x="11.5" y="11.5" width="6.5" height="6.5" rx="1.6"/></svg><span>MENU</span>';
    var pop = el('div', 'gx-menu-pop'); pop.hidden = true; pop.setAttribute('role', 'menu');
    var back = el('a', 'gx-mi', ''); back.href = new URL('game.html', ROOT).href; back.setAttribute('role', 'menuitem');
    back.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6"/></svg>게임 목록';
    var chart = el('button', 'gx-mi', ''); chart.type = 'button'; chart.setAttribute('role', 'menuitem');
    chart.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 17V9M8.5 17V3M14 17v-6M19 17H1"/></svg>나의 분석 차트 보러가기';
    chart.addEventListener('click', function () { setOpen(false); if (window.NMS && NMS.askAnalysis) NMS.askAnalysis(); else location.href = new URL('analysis-loading.html', ROOT).href; });   // 웹 · 모바일 모두 [묻기 → 분석 로딩 → 차트]
    pop.appendChild(back); pop.appendChild(chart);
    var setOpen = function (on) { pop.hidden = !on; b.setAttribute('aria-expanded', on ? 'true' : 'false'); b.classList.toggle('is-open', on); };
    b.addEventListener('click', function (e) { e.stopPropagation(); setOpen(pop.hidden); });
    document.addEventListener('pointerdown', function (e) { if (!pop.hidden && !b.contains(e.target) && !pop.contains(e.target)) setOpen(false); }, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });
    document.body.appendChild(b); document.body.appendChild(pop);
    GM.btn = b; GM.pop = pop; GM.chart = chart;
  }
  /* 세로 휴대폰 : 위쪽 장소 · 사운드 글자 줄(.top-tabs)이 게이지와 겹쳐서 숨기고,
     [메뉴] [‹ 지금 이름 ›] [게이지] 한 줄의 작은 알약 + 화면을 옆으로 밀어서 바꿔요 */
  var TT = { pill: null, sx: 0, sy: 0, on: false };
  function tabsNow() {
    var nav = document.querySelector('.top-tabs');
    if (!nav) return null;   // 웹 · 모바일 모두 알약으로
    var bs = [].slice.call(nav.querySelectorAll('button'));
    if (!bs.length) return null;
    // 알약을 켜면서 우리가 숨긴 것까지 '안 보임'으로 읽으면 켜고 끄기를 반복해 깜빡여요 → 잠깐 우리 숨김을 빼고 원래 상태를 읽어요 (그리기 전이라 화면엔 안 보여요)
    var ours = html.classList.contains('gx-tabs-pill');
    if (ours) html.classList.remove('gx-tabs-pill');
    var cs = getComputedStyle(nav);
    var vis = !!nav.getClientRects().length && cs.visibility !== 'hidden' && cs.display !== 'none' && parseFloat(cs.opacity) > .05;
    if (ours) html.classList.add('gx-tabs-pill');
    return { nav: nav, bs: bs, vis: vis, i: Math.max(0, bs.findIndex(function (b) { return b.classList.contains('is-on') || b.getAttribute('aria-selected') === 'true' || b.getAttribute('aria-pressed') === 'true'; })) };
  }
  function stepTab(d) { var t = tabsNow(); if (!t) return; var n = t.bs[(t.i + d + t.bs.length) % t.bs.length]; n.click(); setTimeout(syncTabs, 60); }
  function syncTabs() {
    var t = tabsNow();
    html.classList.toggle('gx-tabs-pill', !!(t && t.vis));
    if (!t || !t.vis) { if (TT.pill) TT.pill.hidden = true; return; }
    if (!TT.pill) {
      var p = el('div', 'gx-tabpill'); p.innerHTML = '<button type="button" class="gx-tp-prev" aria-label="이전">‹</button><b class="gx-tp-name"></b><button type="button" class="gx-tp-next" aria-label="다음">›</button><i class="gx-tp-dots"></i>';
      p.querySelector('.gx-tp-prev').addEventListener('click', function (e) { e.stopPropagation(); stepTab(-1); });
      p.querySelector('.gx-tp-next').addEventListener('click', function (e) { e.stopPropagation(); stepTab(1); });
      document.body.appendChild(p); TT.pill = p;
      addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse') return; TT.sx = e.clientX; TT.sy = e.clientY; TT.on = !e.target.closest('button, a, input, .gx-menu-pop'); }, true);
      addEventListener('pointerup', function (e) {
        if (!TT.on) return; TT.on = false;
        var dx = e.clientX - TT.sx, dy = e.clientY - TT.sy, tt = tabsNow();
        if (tt && tt.vis && Math.abs(dx) > 50 && Math.abs(dy) < Math.abs(dx) * .6) stepTab(dx < 0 ? 1 : -1);
      }, true);
    }
    TT.pill.hidden = false;
    TT.pill.querySelector('.gx-tp-name').textContent = (t.bs[t.i].textContent || '').trim();
    TT.pill.querySelector('.gx-tp-dots').innerHTML = t.bs.map(function (b, k) { return '<span' + (k === t.i ? ' class="on"' : '') + '></span>'; }).join('');
    var hdr = document.querySelector('body > header.top, body > header.snav');
    var top = (hdr && hdr.getClientRects().length ? hdr.getBoundingClientRect().bottom : 0) + 14;
    var mb = GM.btn && GM.btn.getClientRects().length ? GM.btn.getBoundingClientRect() : null;
    if (mb && mb.top < innerHeight / 2 && mb.left < innerWidth / 2) top = mb.top + (mb.height - (TT.pill.offsetHeight || 44)) / 2;   // 메뉴 버튼과 같은 줄 가운데
    top = Math.round(top);
    if (TT.pill.style.top !== top + 'px') TT.pill.style.top = top + 'px';
  }

  /* 모바일 게이지 : 아래 회색 손잡이(STRESS LEVEL)는 숨기고, 캐릭터 원을 누르면 수치를 말풍선으로 잠깐 보여 줘요 */
  var LV = { pop: null, t: 0 };
  function lvPopSetup() {
    var g = document.getElementById('nmsGauge');
    if (!g || g._gxLv) return; g._gxLv = true;
    var pop = el('div', 'gx-lvpop'); pop.hidden = true; pop.setAttribute('role', 'status'); document.body.appendChild(pop); LV.pop = pop;
    var show = function (e) {
      if (e) { e.stopPropagation(); e.preventDefault(); }
      if (!pop.hidden) { clearTimeout(LV.t); pop.hidden = true; return; }   // 한 번 더 누르면 닫혀요
      var lvl = document.querySelector('#nmsLevel b'), n = lvl ? lvl.textContent.trim() : '-';
      pop.innerHTML = '<small>STRESS LEVEL</small><b>' + n + '</b><i>/10</i>';
      var r = g.getBoundingClientRect();
      pop.style.top = (r.bottom + 10) + 'px'; pop.style.right = Math.max(8, innerWidth - r.right - 6) + 'px';
      pop.hidden = false; pop.classList.remove('is-on'); void pop.offsetWidth; pop.classList.add('is-on');
      clearTimeout(LV.t); LV.t = setTimeout(function () { pop.hidden = true; }, 2200);
    };
    g.addEventListener('click', show, true);
    g.style.cursor = 'pointer';
    pop.addEventListener('click', function () { clearTimeout(LV.t); pop.hidden = true; });
    document.addEventListener('pointerdown', function (e) { if (!pop.hidden && !g.contains(e.target) && !pop.contains(e.target)) { clearTimeout(LV.t); pop.hidden = true; } }, true);
  }

  /* 게임 화면은 페이지 자체가 밀려 올라가지 않게 (상단 메뉴가 늘 보이도록) */
  addEventListener('scroll', function () { if (scrollY !== 0 || scrollX !== 0) scrollTo(0, 0); }, { passive: true });

  /* 웹 : 오른쪽 아래 MENU 판이 위로 펼쳐질 때 오른쪽 위 게이지 아래에서 멈춰요 (게이지를 덮지 않게) */
  function czMax() {
    var gz = document.getElementById('nmsGauge'), btn = document.querySelector('.nms-cz-btn');
    if (!gz || !btn || !gz.getClientRects().length) return;
    var dp = document.getElementById('nmsDrop'), gb = gz.getBoundingClientRect().bottom;
    if (dp && dp.getClientRects().length && !dp.classList.contains('is-open')) gb = Math.max(gb, dp.getBoundingClientRect().bottom);   // 아래 STRESS LEVEL 손잡이까지
    var v = Math.max(160, Math.floor(innerHeight - 24 - (gb + 12) - btn.offsetHeight)) + 'px';
    if (html.style.getPropertyValue('--gx-cz-max') !== v) html.style.setProperty('--gx-cz-max', v);
  }
  /* 결과 화면 통일 : 카드 틀이 없는 결과(테니스 승패 · 쇼핑 구매 완료)는 제목+버튼을 카드 하나로 묶어요 (id 는 그대로) */
  function wrapResults() {
    [['.win', ['.winT', '.winBtns']], ['.done', ['.doneT', '.doneBtns']]].forEach(function (q) {
      [].forEach.call(document.querySelectorAll(q[0]), function (box) {
        if (box.querySelector(':scope > .gx-rcard')) return;
        var kids = [].filter.call(box.children, function (k) { return q[1].some(function (sel) { return k.matches(sel); }); });
        if (!kids.length) return;
        var c = el('div', 'gx-rcard'); box.appendChild(c);
        kids.forEach(function (k) { c.appendChild(k); });
      });
    });
  }
  /* 세로 휴대폰 : START 줄(.gx-play)을 화면 아래 '시작하기' 선에 고정 — 부모에 transform 이 있으면 fixed 가 안 먹어서 body 로 옮겨요.
     원래 자리가 안 보이면(시작 화면이 닫히면) 같이 숨겨요 */
  var DOCK = [];
  function hiddenUp(el) {
    for (var p = el; p && p !== document.body; p = p.parentElement) {
      if (p.hidden) return true;
      var cs = getComputedStyle(p);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < .05) return true;
    }
    return false;
  }
  /* 원래 START 는 그 자리에 두고(게임 코드가 찾을 수 있게) 보이지만 않게 하고,
     body 에 같은 모양의 대신 버튼을 두어 누르면 원래 버튼을 눌러요 */
  function dockPlay() {
    if (!PHONE_P.matches || !NOCAM) return;
    [].forEach.call(document.querySelectorAll('.gx-play'), function (pl) {
      if (pl._gxProxy) return;
      var src = pl.querySelector('.gx-start'); if (!src) return;
      var box = el('div', 'gx-dock'), b = el('button', 'gx-start');
      b.type = 'button'; box.appendChild(b); document.body.appendChild(box);
      b.addEventListener('click', function (e) { e.preventDefault(); var s2 = pl.querySelector('.gx-start'); if (s2 && !s2.disabled) s2.click(); });
      pl._gxProxy = box; pl.classList.add('gx-play--src'); DOCK.push(pl);
    });
    DOCK.forEach(function (pl) {
      var box = pl._gxProxy, b = box.firstChild, src = pl.querySelector('.gx-start');
      var off = !document.contains(pl) || !src || hiddenUp(pl.parentElement);
      if (box.hidden !== off) box.hidden = off;
      if (src) { var t = src.textContent.trim(); if (b.textContent !== t) b.textContent = t; if (b.disabled !== !!src.disabled) b.disabled = !!src.disabled; }
    });
  }
  /* 메뉴 버튼 줄의 세로 가운데를 CSS 변수로 (청소 진행 바 등 위 가운데 요소를 같은 줄에) */
  function rowAlign() {
    if (!GM.btn || !GM.btn.getClientRects().length) return;
    var r = GM.btn.getBoundingClientRect(); if (r.top > innerHeight / 2) return;
    var v = Math.round(r.top + r.height / 2) + 'px';
    if (html.style.getPropertyValue('--gx-row-cy') !== v) html.style.setProperty('--gx-row-cy', v);
  }
  function placeMenu() {
    if (!GM.btn) return;
    var now = Date.now(); if (now - GM.t < 900 || !GM.pop.hidden || html.classList.contains('gx-nav-open')) return; GM.t = now;   // 햄버거 메뉴를 연 동안에는 자리 고정
    var hdr = document.querySelector('body > header.top, body > header.snav');
    var hb = hdr && hdr.getClientRects().length ? hdr.getBoundingClientRect().bottom : 0;
    var b = GM.btn, bw = b.offsetWidth || 44, bh = b.offsetHeight || 44, M = innerWidth <= 600 ? 12 : 24, top = Math.max(hb, 0) + 14;
    var gz = document.getElementById('nmsGauge'), gb = gz && gz.getClientRects().length ? gz.getBoundingClientRect().bottom + 12 : top;
    // 자리는 왼쪽 위 고정. 겹칠 때만 모서리로: 왼쪽 아래 → 오른쪽 아래 → 오른쪽 위(게이지 아래)
    var LINE = PHONE_P.matches ? 30 : 24;   // 웹: 아래 줄은 24px (CAM · 상품 추가 · 아래 MENU 와 같은 선)   // 세로 휴대폰: 아래 버튼은 게임 목록 '시작하기' 선(아래 30px)까지만
    var spots = [{ k: 'tl', x: M, y: top }, { k: "bl", x: M, y: innerHeight - bh - LINE }, { k: "br", x: innerWidth - bw - M, y: innerHeight - bh - LINE }, { k: 'tr', x: innerWidth - bw - M, y: gb }];
    var busy = function (sp) {
      b.style.left = sp.x + 'px'; b.style.top = sp.y + 'px';
      var r = b.getBoundingClientRect(), c = 0;
      [[r.left + 5, r.top + 5], [r.right - 5, r.top + 5], [r.left + 5, r.bottom - 5], [r.right - 5, r.bottom - 5], [(r.left + r.right) / 2, (r.top + r.bottom) / 2]].forEach(function (p) {
        var u = document.elementFromPoint(p[0], p[1]); if (!u) return;
        if (/^(CANVAS|BODY|HTML|MAIN|VIDEO)$/.test(u.tagName) || u.closest('.gx-menu-pop')) return;
        if (u.hasAttribute('data-gx-menu-slot')) return;   // 메뉴 버튼 자리로 비워 둔 칸
        var ur = u.getBoundingClientRect(); if (ur.width * ur.height > innerWidth * innerHeight * 0.3) return;
        var bgc = getComputedStyle(u).backgroundColor, solid = /rgba?\(/.test(bgc) && !/,\s*0\)$/.test(bgc);
        // 글자 덩어리(제목 · 문단)는 상자 전체가 아니라 실제 글자가 있는 곳만 겹침으로 봐요
        var txt = u.matches('h1, h2, h3, h4, p, span, b, small, li') && !u.closest('button, a, label, [role="button"]');
        if (txt) {
          var rg = document.createRange(), hitTxt = false;
          [].forEach.call(u.querySelectorAll('*').length ? [u] : [u], function (node) {
            rg.selectNodeContents(node);
            [].forEach.call(rg.getClientRects(), function (q) { if (p[0] >= q.left - 4 && p[0] <= q.right + 4 && p[1] >= q.top - 4 && p[1] <= q.bottom + 4) hitTxt = true; });
          });
          if (hitTxt) c++;
          return;
        }
        if (solid || u.closest('button, a, input, select, label, [role], img, svg, .gx-progress') || [].some.call(u.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim(); })) c++;
      });
      return c;
    };
    b.style.visibility = 'hidden';
    var pick = spots[0];
    for (var k = 0; k < spots.length; k++) { if (busy(spots[k]) === 0) { pick = spots[k]; break; } }
    b.style.left = pick.x + 'px'; b.style.top = pick.y + 'px'; b.style.visibility = '';
    GM.corner = pick.k;
    var p = GM.pop, pw = 230;
    p.style.left = (pick.k === 'tl' || pick.k === 'bl' ? pick.x : Math.max(8, pick.x + bw - pw)) + 'px';
    if (pick.k === 'bl' || pick.k === 'br') { p.style.top = 'auto'; p.style.bottom = (innerHeight - pick.y + 8) + 'px'; }
    else { p.style.bottom = 'auto'; p.style.top = (pick.y + bh + 8) + 'px'; }
  }


  /* 세로 휴대폰 : 게임 페이지 상단바도 메인과 같은 [☰  SUNPLEWE  👤] — ☰ 누르면 아래로 메뉴 한 줄 */
  function buildBurger() {
    var top = document.querySelector('header.top, header.snav'), nav = top && top.querySelector('.top__nav, .snav-gnb');
    if (!top || !nav || top.querySelector('.gx-burger')) { if (!top) setTimeout(buildBurger, 300); return; }
    var b = el('button', 'gx-burger'); b.type = 'button';
    b.setAttribute('aria-label', '메뉴 열기'); b.setAttribute('aria-expanded', 'false');
    b.innerHTML = '<i aria-hidden="true"></i>';
    top.insertBefore(b, top.firstChild);
    var set = function (on) { html.classList.toggle('gx-nav-open', on); b.setAttribute('aria-expanded', on ? 'true' : 'false'); b.setAttribute('aria-label', on ? '메뉴 닫기' : '메뉴 열기'); };
    b.addEventListener('click', function (e) { e.stopPropagation(); set(!html.classList.contains('gx-nav-open')); });
    document.addEventListener('pointerdown', function (e) { if (html.classList.contains('gx-nav-open') && !top.contains(e.target)) set(false); }, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') set(false); });
  }
  function buildRotate() {
    var o = el('div', 'gx-rotate');
    o.setAttribute('role', 'dialog');
    o.setAttribute('aria-modal', 'true');
    o.setAttribute('aria-labelledby', 'gxRotateTitle');
    o.innerHTML =
      '<svg class="gx-rotate__icon" viewBox="0 0 120 120" aria-hidden="true">' +
      '<g class="gx-rotate__phone"><rect x="38" y="18" width="44" height="84" rx="9" fill="#fff" stroke="#3A3345" stroke-width="4"/>' +
      '<rect x="46" y="28" width="28" height="56" rx="3" fill="#BDF162"/><circle cx="60" cy="93" r="3.5" fill="#3A3345"/></g>' +
      '<path d="M18 52a44 44 0 0 1 22-30" fill="none" stroke="#ACA0CC" stroke-width="5" stroke-linecap="round"/>' +
      '<path d="M34 16l8 6-9 5" fill="none" stroke="#ACA0CC" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
      '<h2 class="gx-rotate__title" id="gxRotateTitle">화면을 가로로 돌려 주세요</h2>' +
      '<p class="gx-rotate__text">게임은 가로 화면에서 할 수 있어요.</p>' +
      '<div class="gx-rotate__btns"></div>';
    var btns = o.querySelector('.gx-rotate__btns');
    var de = document.documentElement;
    var canLock = !!(screen.orientation && screen.orientation.lock && (de.requestFullscreen || de.webkitRequestFullscreen));
    if (canLock) {
      var go = el('button', 'gx-start gx-rotate__go', '가로로 보기');
      go.type = 'button';
      go.addEventListener('click', function () {
        var fs = de.requestFullscreen ? de.requestFullscreen() : de.webkitRequestFullscreen();
        Promise.resolve(fs).then(function () { return screen.orientation.lock('landscape'); }).catch(function () {
          o.querySelector('.gx-rotate__text').textContent = '이 브라우저에서는 직접 휴대폰을 가로로 돌려 주세요.';
          go.remove();
        });
      });
      btns.appendChild(go);
    }
    var back = el('a', 'gx-back gx-rotate__back', '← 게임 목록');
    back.href = new URL('game.html', ROOT).href;
    btns.appendChild(back);
    document.body.appendChild(o);
  }

  function boot() {
    if (!ADAPT[ID] && info.cat !== 'RESTORE') {
      if (ID === 'rock') setupRock(); else setupGameStart();
    }
    buildCam();
    buildBurger();
    buildMenu();
    // buildRotate();   // 2026-12-18: 모바일 게임도 세로로 (가로 안내 끔)
    tick();
    setInterval(tick, 300);
    // 첫 정리 + 한 번 더 자리 맞춤(약 0.35초) 뒤에 보여요. 리액트로 그리는 게임(명상 · 스트레칭 · 백색소음 · 다도 · 기도)은 화면이 생길 때까지 조금 더 기다려요
    var t0 = Date.now();
    (function waitReady() {
      var react = document.getElementById('root');
      if (react && !react.children.length && Date.now() - t0 < 1500) { setTimeout(waitReady, 60); return; }
      setTimeout(reveal, 350);
    })();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  /* 다른 스크립트에서 쓸 수 있게 (예: 청소하기 진행 바) */
  window.GX = { cameraLive: cameraLive };
})();
