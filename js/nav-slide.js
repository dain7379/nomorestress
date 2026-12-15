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
    '.nav-pill.go{transition:transform .5s cubic-bezier(.22,.8,.24,1),width .5s cubic-bezier(.22,.8,.24,1)}';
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
        pill.classList.add('go');
        place(cur);
        from.style.color = '';
        var done = function () { cur.style.color = ''; document.documentElement.classList.remove('nav-from'); };
        setTimeout(done, 320);   // 도형이 거의 도착할 때 글자도 밝아져요 (글자색 전환 .2s)
      });
    } else {
      document.documentElement.classList.remove('nav-from');
      place(cur);
      requestAnimationFrame(function () { pill.classList.add('go'); });
    }

    /* 화면 크기 · 글꼴이 바뀌면 바로 다시 맞춰요 (미끄러지지 않게) */
    var snap = function () { pill.classList.remove('go'); place(cur); pill.getBoundingClientRect(); pill.classList.add('go'); };
    addEventListener('resize', snap);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (pill.classList.contains('go')) place(cur); });   // 글꼴이 늦게 와도 미끄러지는 건 그대로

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
