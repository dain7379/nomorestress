/* =====================================================================
   메뉴 슬라이드 (모든 페이지 공통)
   - 선택된 메뉴의 검정 도형이 이전 페이지 메뉴 자리 → 지금 페이지 메뉴 자리로 미끄러져요.
   - 도형 폭은 글자 길이에 맞춰 같이 늘고 줄어요.
   - 메뉴 모양 세 가지를 모두 지원 : .gnb (메인 페이지) · .top__nav (게임 공통) · .snav-gnb (단독 게임 페이지)
   - 메뉴를 누를 때 지금 메뉴 이름을 sessionStorage 에 적어두고, 다음 페이지에서 읽어 출발점으로 써요.
   ===================================================================== */
(function () {
  var KEY = 'nms-nav-from';
  var SEL = 'nav.gnb, .top__nav, .snav-gnb';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var label = function (a) { return (a.textContent || '').trim().toUpperCase(); };

  /* <head> 에서 읽혀서, 첫 화면부터 도형은 .nav-pill 하나만 보여요 (메뉴 자체 배경은 끔) */
  var CUR = ':is(nav.gnb,.top__nav,.snav-gnb)>a[aria-current="page"]';
  var fresh = false;
  try { var s0 = JSON.parse(sessionStorage.getItem(KEY) || 'null'); fresh = !!(s0 && Date.now() - s0.t < 5000); } catch (e) {}
  if (fresh && !reduce) document.documentElement.classList.add('nav-from');   // 미끄러지기 전엔 보통 글자색
  var css = document.createElement('style');
  css.textContent =
    '.nav-slide{position:relative}' +
    '.nav-slide>a{position:relative;z-index:1}' +
    CUR + '{background:transparent!important}' +
    'html.nav-from ' + CUR + '{color:inherit!important}' +
    '.nav-pill{position:absolute;left:0;top:0;z-index:0;border-radius:999px;pointer-events:none;will-change:transform,width}' +
    '.nav-pill.nav-pill--go{transition:transform .5s cubic-bezier(.22,.8,.24,1),width .5s cubic-bezier(.22,.8,.24,1)}';
  (document.head || document.documentElement).appendChild(css);

  function setup(nav) {
    if (nav.__navSlide) return true;
    var cur = nav.querySelector('a[aria-current="page"]');
    if (!cur) return false;
    nav.__navSlide = true;

    var links = [].slice.call(nav.querySelectorAll('a'));
    /* 원래 도형 색 · 글자색은 스타일시트에서 읽어요 (위에서 배경을 꺼 두었으니 잠깐 규칙을 빼고 잼) */
    cur.style.transition = 'none'; css.sheet.disabled = true;
    var pillBg = getComputedStyle(cur).backgroundColor, onColor = getComputedStyle(cur).color;
    css.sheet.disabled = false; getComputedStyle(cur).color; cur.style.transition = '';
    var other = links.filter(function (a) { return a !== cur; })[0];
    var offColor = other ? getComputedStyle(other).color : onColor;

    var pill = document.createElement('span');
    pill.className = 'nav-pill'; pill.setAttribute('aria-hidden', 'true');
    pill.style.background = pillBg;
    nav.insertBefore(pill, nav.firstChild);
    nav.classList.add('nav-slide');

    var place = function (a) {
      pill.style.width = a.offsetWidth + 'px';
      pill.style.height = a.offsetHeight + 'px';
      pill.style.transform = 'translate(' + a.offsetLeft + 'px,' + a.offsetTop + 'px)';
    };

    /* 출발점 : 이전 페이지에서 누른 메뉴 (5초 안에 넘어온 경우만) */
    var from = null;
    try {
      var saved = JSON.parse(sessionStorage.getItem(KEY) || 'null');
      sessionStorage.removeItem(KEY);
      if (saved && Date.now() - saved.t < 5000) {
        from = links.filter(function (a) { return label(a) === saved.label; })[0] || null;
      }
    } catch (e) {}

    if (from && from !== cur && !reduce) {
      place(from);
      cur.style.color = offColor;                // 도형이 도착할 때까지는 보통 글자색
      from.style.color = onColor;                // 출발 메뉴 글자는 도형 위에 있으니 밝게
      pill.getBoundingClientRect();              // 출발 위치를 먼저 그려요
      requestAnimationFrame(function () {
        pill.classList.add('nav-pill--go');
        place(cur);
        from.style.color = '';
        var done = function () { cur.style.color = ''; document.documentElement.classList.remove('nav-from'); };
        setTimeout(done, 320);   // 도형이 거의 도착할 때 글자도 밝아져요 (글자색 전환 .2s)
      });
    } else {
      document.documentElement.classList.remove('nav-from');
      place(cur);
      requestAnimationFrame(function () { pill.classList.add('nav-pill--go'); });
    }

    /* 화면 크기 · 글꼴이 바뀌면 바로 다시 맞춰요 (미끄러지지 않게) */
    var snap = function () { pill.classList.remove('nav-pill--go'); place(cur); pill.getBoundingClientRect(); pill.classList.add('nav-pill--go'); };
    addEventListener('resize', snap);
    /* 늦게 붙는 스타일 · 글꼴 때문에 메뉴 자리가 움직이면 도형도 따라가요 (도형이 어긋나 그림자처럼 보이던 문제) */
    var last = '';
    var check = function () { var k = cur.offsetLeft + ',' + cur.offsetTop + ',' + cur.offsetWidth + ',' + cur.offsetHeight; if (k !== last) { last = k; if (pill.classList.contains('nav-pill--go')) snap(); } };
    if (window.ResizeObserver) { var ro = new ResizeObserver(check); ro.observe(nav); ro.observe(cur); var hd = nav.closest('header'); if (hd) ro.observe(hd); }
    var n = 0, iv = setInterval(function () { check(); if (++n > 20) clearInterval(iv); }, 250);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (pill.classList.contains('nav-pill--go')) place(cur); });   // 글꼴이 늦게 와도 미끄러지는 건 그대로

    /* 메뉴를 누르면 지금 메뉴 이름을 적어둬요 → 다음 페이지의 출발점 */
    nav.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a');
      if (!a || a === cur) return;
      try { sessionStorage.setItem(KEY, JSON.stringify({ label: label(cur), t: Date.now() })); } catch (err) {}
    });
    return true;
  }

  function scan() {
    var navs = document.querySelectorAll(SEL), ok = navs.length > 0;
    for (var i = 0; i < navs.length; i++) if (!setup(navs[i])) ok = false;
    return ok;
  }

  /* 메뉴를 스크립트로 그리는 페이지도 있어서, 생길 때까지 잠깐 기다려요 */
  function start() {
    if (scan()) return;
    var mo = new MutationObserver(function () { if (scan()) mo.disconnect(); });
    mo.observe(document.body, { childList: true, subtree: true });
    setTimeout(function () { mo.disconnect(); }, 4000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

/* =====================================================================
   모바일 메뉴 (화면 폭 1000px 이하)
   [☰]      SUNPLEWE      [👤]
   ☰ 를 누르면 바로 아래에 메뉴 한 줄이 내려와요 : HOME  ANALYZE  SOLUTION  GAME  CHART
   지금 페이지 메뉴는 진하고 크게, 나머지는 회색. 바깥을 누르거나 Esc 를 누르면 닫혀요.
   ===================================================================== */
(function () {
  var MQ = '(max-width:1000px)';
  var st = document.createElement('style');
  st.textContent = '@media ' + MQ + '{' +
    'html .nav{display:grid;grid-template-columns:44px 1fr 44px;gap:0;padding:0 14px;align-items:center}' +
    'html .nav .nav-burger{display:grid}' +
    'html .nav .logo{grid-column:2;justify-self:center;font-family:var(--ok);font-size:20px;letter-spacing:.06em;color:#6B6573;padding-top:2px;height:auto}' +
    'html .nav .login{grid-column:3;justify-self:end;margin:0;padding:0;width:44px;height:44px;justify-content:center;font-size:0;gap:0;background:none!important}' +
    'html .nav .login svg{width:24px;height:24px}' +
    'html .nav .login svg *{fill:#111}' +
    'html .nav .gnb{position:absolute;left:0;right:0;top:calc(100% + 1px);height:36px;margin:0;padding:0 6px;display:flex;justify-content:space-around;align-items:center;gap:0;' +
      'background:var(--bg,var(--cream,#F3F0E8));box-shadow:0 8px 16px rgba(57,51,68,.08);' +
      'visibility:hidden;opacity:0;transform:translateY(-6px);transition:opacity .22s,transform .22s,visibility 0s .22s;pointer-events:none}' +
    'html .nav{height:8rem}' +
    'html.nav-open{--nav-h:calc(8rem + 37px)}' +   /* 메뉴 줄이 열리면 그만큼 본문을 아래로 밀어서 글씨를 안 가려요 */
    'html.nav-open .nav .gnb{visibility:visible;opacity:1;transform:none;transition:opacity .22s,transform .22s;pointer-events:auto}' +
    'html .nav .gnb a{height:36px;padding:0 6px;border-radius:0;background:none!important;font-family:var(--ok);font-weight:700;font-size:12.5px;letter-spacing:.04em;color:#8B8693!important}' +
    'html .nav .gnb a[aria-current="page"]{font-size:16px;color:var(--ink,#393344)!important}' +
    'html .nav .gnb .nav-pill{display:none}' +
  '}' +
  '.nav-burger{display:none;grid-column:1;justify-self:start;place-items:center;width:44px;height:44px;margin-left:-8px;border:0;background:none;padding:0;cursor:pointer;color:#111}' +
  '.nav-burger i{display:block;width:20px;height:2px;border-radius:2px;background:currentColor;box-shadow:0 -6px 0 currentColor,0 6px 0 currentColor;transition:transform .2s}' +
  'html.nav-open .nav-burger i{box-shadow:none;transform:rotate(45deg)}' +
  'html.nav-open .nav-burger i::after{content:"";display:block;width:20px;height:2px;border-radius:2px;background:currentColor;transform:rotate(-90deg)}';
  (document.head || document.documentElement).appendChild(st);

  function init() {
    var nav = document.querySelector('header.nav'), gnb = nav && nav.querySelector('.gnb');
    if (!nav || !gnb || nav.querySelector('.nav-burger')) return;
    if (!gnb.id) gnb.id = 'gnb';
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'nav-burger';
    b.setAttribute('aria-label', '메뉴 열기'); b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', gnb.id);
    b.innerHTML = '<i aria-hidden="true"></i>';
    nav.insertBefore(b, nav.firstChild);
    var root = document.documentElement;
    var set = function (on) {
      root.classList.toggle('nav-open', on);
      b.setAttribute('aria-expanded', on ? 'true' : 'false');
      b.setAttribute('aria-label', on ? '메뉴 닫기' : '메뉴 열기');
    };
    b.addEventListener('click', function (e) { e.stopPropagation(); set(!root.classList.contains('nav-open')); });
    document.addEventListener('click', function (e) { if (root.classList.contains('nav-open') && !nav.contains(e.target)) set(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') set(false); });
    window.addEventListener('scroll', function () { set(false); }, { passive: true, capture: true });
    var mq = window.matchMedia(MQ);
    (mq.addEventListener ? mq.addEventListener.bind(mq, 'change') : mq.addListener.bind(mq))(function () { set(false); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
