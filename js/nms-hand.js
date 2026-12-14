/* =============================================================
   NO MORE STRESS — 3D 손 커서 (웹캠 모드 공통 · SENSORY 게임 6개가 같이 써요)
   -------------------------------------------------------------
   팝잇 · 슬라임 · 동물 쓰다듬기 · 종이접기 · 뾱뾱이 · 슬랑이 왁뿌
   게임 페이지에서 게임 스크립트보다 먼저 불러와요:
     <script src="../js/nms-hand.js"></script>

   목차
   1. 손 모양 6가지 (그림 파일 · 기준점)      ← 그림을 바꾸면 여기 숫자만 고쳐요
   2. 크기 · 전환 속도 설정
   3. 화면에 손 붙이기 (스타일 · 그림 미리 불러오기)
   4. 손 하나 만들기
   5. 게임에서 쓰는 함수 (NMSHand.update / hide / hideAll / flash)

   게임에서 쓰는 법
   - NMSHand.update(손번호, { x, y, pose, flip, anchor })
       x, y   : 손 인식 좌표 (브라우저 화면 기준 px · clientX / clientY 와 같아요)
                → 커서 그림의 '기준점'이 이 좌표에 정확히 놓여요
       pose   : 'point'(기본) · 'press'(누르기) · 'pinch'(집기) · 'grab'(잡고 이동) · 'pet'(쓰다듬기) · 'release'(놓기)
       flip   : true 면 좌우를 뒤집어요 (두 손을 쓸 때 왼손 쪽)
       anchor : 'pet' 모양일 때 기준점 — 'palm'(손바닥 가운데 · 기본) 또는 'tip'(검지 끝)
   - NMSHand.flash(손번호, 'press', 220) : 잠깐 그 모양을 보여 주고 원래 모양으로 돌아가요
   - NMSHand.hide(손번호) / NMSHand.hideAll() : 숨기기 (캠을 끄면 꼭 hideAll)
   ※ 집기 · 잡고 이동 → 기본 · 쓰다듬기로 바뀌면 '놓기' 모양이 저절로 잠깐 보여요.
   ※ 한동안(0.4초) update 가 없으면 손을 놓친 것으로 보고 저절로 숨겨져요.
   ※ 커서는 마우스 · 터치 입력을 막지 않고(pointer-events: none), 게임 화면 배치에도 영향을 주지 않아요.
   ============================================================= */
(function () {
  'use strict';
  if (window.NMSHand) return;

  /* ---------- 1. 손 모양 6가지 ----------
     w, h : 그림 크기 (px)
     x, y : 기준점 — 실제 손 인식 좌표가 놓일 자리 (그림 왼쪽 위에서부터 px)
            point · press · release : 검지 끝 / pinch · grab : 엄지와 검지가 만나는 곳
            pet : 손바닥 가운데 (tx, ty 는 검지 끝) */
  var POSES = {
    point:   { file: 'hand-point.webp',   w: 140, h: 154, x: 19, y: 11 },
    press:   { file: 'hand-press.webp',   w: 140, h: 133, x: 10, y: 116 },
    pinch:   { file: 'hand-pinch.webp',   w: 158, h: 150, x: 15, y: 61 },
    grab:    { file: 'hand-grab.webp',    w: 154, h: 144, x: 17, y: 69 },
    pet:     { file: 'hand-pet.webp',     w: 146, h: 160, x: 80, y: 90, tx: 27, ty: 22 },
    release: { file: 'hand-release.webp', w: 171, h: 138, x: 9,  y: 27 }
  };
  var NAMES = Object.keys(POSES);

  /* ---------- 2. 크기 · 전환 속도 ---------- */
  var CFG = {
    scale: 0.5,          // 그림 크기 × 0.5 로 보여요 (기본 커서 약 70 × 77px · 선명하게 2배 그림을 써요)
    scaleMobile: 0.4,    // 휴대폰 (화면 너비 860px 이하)
    fadeMs: 140,         // 손 모양이 바뀔 때 겹쳐 사라지는 시간
    releaseMs: 280,      // '놓기' 모양을 보여 주는 시간
    lostMs: 400          // 이만큼 update 가 없으면 숨겨요
  };

  /* 그림 폴더: 이 파일(js/nms-hand.js) 위치 기준으로 ../assets/images/hand/ */
  var BASE = (function () {
    var me = document.currentScript && document.currentScript.src;
    return new URL('../assets/images/hand/', me || location.href).href;
  })();

  /* ---------- 3. 화면에 손 붙이기 ---------- */
  var root = null, hands = {};
  function setup() {
    if (root) return;
    var css = document.createElement('style');
    css.textContent =
      '.nms-hand-root{position:fixed;left:0;top:0;width:0;height:0;z-index:2147483000;pointer-events:none}' +   // 커서는 메뉴 · 팝업보다 늘 위에
      '.nms-hand{position:absolute;left:0;top:0;width:0;height:0;visibility:hidden}' +   // 보이기 · 숨기기는 5번 구역에서 바로 (손 모양 전환만 부드럽게)
      '.nms-hand__flip{position:absolute;left:0;top:0;width:0;height:0}' +
      '.nms-hand.is-flip .nms-hand__flip{transform:scaleX(-1)}' +
      '.nms-hand img{position:absolute;max-width:none;user-select:none;-webkit-user-drag:none;opacity:0;' +
        'transform:scale(.88);transition:opacity ' + CFG.fadeMs + 'ms ease,transform .22s cubic-bezier(.3,1.5,.5,1);' +
        'filter:drop-shadow(0 2px 3px rgba(58,51,69,.16))}' +
      '.nms-hand img.is-cur{opacity:1;transform:scale(1)}' +
      '.nms-hand.is-tap img.is-cur{transform:scale(.92)}';
    document.head.appendChild(css);
    root = document.createElement('div');
    root.className = 'nms-hand-root';
    root.setAttribute('aria-hidden', 'true');
    document.body.appendChild(root);
    NAMES.forEach(function (n) { var i = new Image(); i.src = BASE + POSES[n].file; });   // 미리 불러오기 (처음 바뀔 때 깜빡이지 않게)
  }
  function scaleNow() { return window.innerWidth <= 860 ? CFG.scaleMobile : CFG.scale; }

  /* ---------- 4. 손 하나 만들기 ----------
     바깥 상자를 손 인식 좌표로 옮기고, 그 안의 그림들은 '기준점'이 상자 (0, 0) 에 오도록 놓아요.
     그래서 그림 크기 · 확대 애니메이션 · 좌우 뒤집기가 기준점 위치를 바꾸지 않아요. */
  function makeHand(id) {
    setup();
    var el = document.createElement('div');
    el.className = 'nms-hand';
    var flip = document.createElement('div');
    flip.className = 'nms-hand__flip';
    el.appendChild(flip);
    var imgs = {};
    NAMES.forEach(function (n) {
      var img = document.createElement('img');
      img.src = BASE + POSES[n].file; img.alt = ''; img.draggable = false;
      flip.appendChild(img); imgs[n] = img;
    });
    root.appendChild(el);
    var h = { id: id, el: el, imgs: imgs, pose: null, shown: null, anchor: 'palm', scale: 0, lastT: 0, releaseUntil: 0, flashPose: null, flashUntil: 0, lostTimer: 0 };
    hands[id] = h;
    return h;
  }
  // 그림 크기 · 기준점 맞추기 (모양 · 기준 · 화면 크기가 바뀔 때만)
  function layout(h, anchor) {
    var s = scaleNow();
    if (h.scale === s && h.anchor === anchor) return;
    h.scale = s; h.anchor = anchor;
    NAMES.forEach(function (n) {
      var p = POSES[n], img = h.imgs[n];
      var ax = (n === 'pet' && anchor === 'tip') ? p.tx : p.x, ay = (n === 'pet' && anchor === 'tip') ? p.ty : p.y;
      img.style.width = (p.w * s) + 'px'; img.style.height = (p.h * s) + 'px';
      img.style.left = (-ax * s) + 'px'; img.style.top = (-ay * s) + 'px';
      img.style.transformOrigin = (ax * s) + 'px ' + (ay * s) + 'px';   // 커지고 작아져도 기준점은 그대로
    });
  }
  function showPose(h, pose) {
    if (h.shown === pose) return;
    if (h.shown) h.imgs[h.shown].classList.remove('is-cur');
    h.imgs[pose].classList.add('is-cur');
    h.shown = pose;
  }

  /* ---------- 5. 게임에서 쓰는 함수 ---------- */
  function update(id, o) {
    if (!o || !isFinite(o.x) || !isFinite(o.y)) return;
    var h = hands[id] || makeHand(id), now = performance.now();
    var pose = POSES[o.pose] ? o.pose : 'point';
    // 집기 · 잡고 이동이 끝나면 → '놓기' 를 잠깐 보여 줘요
    if ((h.pose === 'pinch' || h.pose === 'grab') && (pose === 'point' || pose === 'pet')) h.releaseUntil = now + CFG.releaseMs;
    if (pose === 'pinch' || pose === 'grab' || pose === 'press') h.releaseUntil = 0;
    h.pose = pose;
    var show = pose;
    if (now < h.releaseUntil) show = 'release';
    if (h.flashPose && now < h.flashUntil) show = h.flashPose;
    layout(h, o.anchor === 'tip' ? 'tip' : 'palm');
    showPose(h, show);
    h.el.classList.toggle('is-flip', !!o.flip);
    h.el.style.transform = 'translate3d(' + o.x.toFixed(1) + 'px,' + o.y.toFixed(1) + 'px,0)';
    // 보이기 (숨기기는 아래 hide · 손을 놓쳤을 때)
    if (h.el.style.visibility !== 'visible') h.el.style.visibility = 'visible';
    h.el.classList.add('is-on'); h.el.classList.remove('is-lost');
    h.lastT = now;
    clearTimeout(h.lostTimer);
    h.lostTimer = setTimeout(function () { h.el.style.visibility = 'hidden'; h.el.classList.add('is-lost'); }, CFG.lostMs);
  }
  function flash(id, pose, ms) {
    var h = hands[id]; if (!h || !POSES[pose]) return;
    h.flashPose = pose; h.flashUntil = performance.now() + (ms || 220);
    showPose(h, pose);
    h.el.classList.add('is-tap');
    setTimeout(function () {
      h.el.classList.remove('is-tap');
      if (performance.now() >= h.flashUntil && h.pose) showPose(h, h.pose);
    }, ms || 220);
  }
  function hide(id) {
    var h = hands[id]; if (!h) return;
    clearTimeout(h.lostTimer);
    h.el.style.visibility = 'hidden';
    h.el.classList.remove('is-on', 'is-lost');
    h.pose = null; h.releaseUntil = 0;
  }
  function hideAll() { Object.keys(hands).forEach(hide); }
  window.addEventListener('resize', function () { Object.keys(hands).forEach(function (k) { hands[k].scale = 0; layout(hands[k], hands[k].anchor); }); });

  window.NMSHand = { update: update, flash: flash, hide: hide, hideAll: hideAll, POSES: POSES, CFG: CFG };
})();
