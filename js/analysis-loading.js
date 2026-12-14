/* =============================================================
   분석 로딩 화면 (analysis-loading.html)
   1. 오늘 플레이한 캐릭터 고르기 (플레이한 순서대로, 없으면 4명 모두)
   2. 캐릭터 영상을 차례로 재생 (스트레스 → 편안)
   3. 문구 돌리기
   4. 데이터가 준비되고 + 영상이 한 바퀴 돌면 analysis.html 로 이동
   ============================================================= */
(function () {
  'use strict';
  var stage = document.getElementById('stage');
  var msg = document.getElementById('msg');
  var bar = document.getElementById('bar');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* 안전장치: 아래 코드에서 문제가 생겨도 8초 뒤에는 꼭 CHART 로 넘어가요 */
  setTimeout(function () { if (/analysis-loading\.html$/.test(location.pathname)) location.replace(siteURL('chart.html')); }, 8000);

  /* 1. 캐릭터 */
  var s = window.NMS && NMS.getSession();
  var ids = [];
  if (s) s.order.forEach(function (o) { var c = GAMES[o.game] && GAMES[o.game].character; if (c && ids.indexOf(c) < 0) ids.push(c); });
  if (s && s.character) ids = [s.character];            // 오늘의 캐릭터 (하루 동안 같은 캐릭터)
  ids = ids.filter(function (id) { return window.GAUGE_CHARACTERS && GAUGE_CHARACTERS[id]; });   // 이름이 바뀐 예전 캐릭터는 빼요
  if (!ids.length) ids = ['pangchi', 'kozi', 'dopi', 'molly'];

  /* 2. 영상 */
  var cards = ids.map(function (id, i) {
    var ch = GAUGE_CHARACTERS[id];
    var d = document.createElement('div');
    d.className = 'al-char' + (i === 0 ? ' is-on' : '');
    d.innerHTML = '<div class="al-char__face"><video muted playsinline preload="auto" src="' + siteURL(ch.full) + '"></video></div><p class="al-char__name font-display">' + escapeHTML(ch.name) + '</p>';
    stage.appendChild(d);
    return { el: d, v: d.querySelector('video') };
  });
  var watched = 0, idx = 0;
  function playAt(i) {
    cards.forEach(function (c, k) { c.el.classList.toggle('is-on', k === i); if (k !== i) c.v.pause(); });
    var v = cards[i].v;
    try { v.currentTime = 0; } catch (e) {}
    v.playbackRate = reduce ? 1.5 : (cards.length > 1 ? 3.5 : 2.6);   // 빠르게 한 바퀴 (약 4초)
    var p = v.play(); if (p && p.catch) p.catch(function () { onEnded(); });
  }
  function onEnded() {
    watched = Math.max(watched, idx + 1);
    progress();
    if (ready && watched >= cards.length) return go();
    idx = (idx + 1) % cards.length;
    playAt(idx);
  }
  cards.forEach(function (c) {
    c.v.addEventListener('ended', onEnded);
    c.v.addEventListener('error', onEnded);
  });
  playAt(0);

  /* 3. 문구 */
  var lines = ['오늘의 플레이 기록을 모으고 있어요', '스트레스 지수의 변화를 정리하고 있어요', '움직임과 활동량을 살펴보고 있어요', '캐릭터들이 편안해지는 중이에요', '나만의 분석 차트를 준비하고 있어요'];
  var li = 0;
  setInterval(function () {
    li = (li + 1) % lines.length;
    msg.classList.remove('is-in'); void msg.offsetWidth;
    msg.textContent = lines[li]; msg.classList.add('is-in');
  }, 1100);

  /* 4. 데이터 준비 */
  var ready = false, report = null;
  function progress() {
    var p = Math.round(((ready ? 1 : 0) * 0.4 + Math.min(1, watched / cards.length) * 0.6) * 100);
    bar.setAttribute('aria-valuenow', p);
    bar.firstElementChild.style.width = p + '%';
  }
  function prepare() {
    try { report = window.NMS && NMS.finalizeForAnalysis(); } catch (e) { report = null; }
    if (!report) { try { report = JSON.parse(localStorage.getItem('nms-report-latest')); } catch (e) {} }
    ready = true;   // 기록이 없어도 분석 화면에서 안내해요
    progress();
    if (watched >= cards.length) go();
  }
  var gone = false;
  function go() {
    if (gone) return; gone = true;
    document.body.classList.add('is-leaving');
    setTimeout(function () { location.replace(siteURL('chart.html')); }, reduce ? 0 : 300);   // 분석 결과는 CHART 에서 함께 봐요
  }
  (window.requestIdleCallback || setTimeout)(prepare);
  /* 영상이 느리게 받아지거나 재생이 멈춰도 계속 기다리지 않게: 6초가 지나면 CHART 로 넘어가요 */
  setTimeout(function () { if (!ready) prepare(); go(); }, 6000);
  progress();
})();
