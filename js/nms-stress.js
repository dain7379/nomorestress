/* =============================================================
   NO MORE STRESS — 하루 스트레스 게이지 (모든 게임이 같이 써요)
   -------------------------------------------------------------
   게임 페이지 <head> 에서 js/games-data.js 다음에 불러와요. (게임 스크립트보다 먼저!)
   분석 로딩 화면 · 분석 화면도 데이터를 읽으려고 이 파일을 불러와요. (그때는 게이지를 그리지 않아요)

   하는 일
   1. 설정값 (점수가 얼마나 빨리 줄고 늘어나는지)     ← 숫자만 바꿔서 조절할 수 있어요
   2. 하루 기록 저장소 (localStorage · 날짜가 바뀌면 새 기록, 지난 기록은 그대로 보관)
   3. 플레이 기록 모으기 (클릭 · 터치 · 드래그 · 키 · 활동 시간 · 쉬는 시간 · 캠 움직임)
   4. 스트레스 점수 계산 (활동하면 조금씩 내려가고, 오래 가만히 있으면 천천히 올라가요)
   5. 화면: 원형 게이지 + 캐릭터 영상 · 게임 이동 메뉴 · 첫 점수 묻기 · 끝내기 팝업 · VIEW MY ANALYSIS 버튼
   6. 다른 UI 와 겹치지 않게 피하기
   7. 분석용 데이터 정리 (NMS.buildReport)

   다른 스크립트에서 쓰는 방법
   - NMS.track('progress')  : 게임이 '의미 있는 진행'을 했을 때 (예: 한 단계 완료)
   - NMS.track('complete')  : 게임을 끝까지 마쳤을 때
   - NMS.getSession()       : 오늘 기록 보기
   - NMS.buildReport()      : 분석 화면용 데이터 만들기
   ※ 이 점수는 스스로 고른 점수와 게임 활동으로 추정한 '휴식 지표'예요. 의학적인 측정값이 아니에요.
   ============================================================= */
(function () {
  'use strict';
  if (window.NMS) return;

  /* 사이트 맨 바깥 폴더 주소 (이 파일 위치로 계산) */
  var ROOT = (function () {
    var me = document.currentScript && document.currentScript.src;
    return me ? new URL('../', me).href : new URL('./', location.href).href;
  })();
  var url = function (p) { return new URL(p, ROOT).href; };


  /* ---------- 1. 설정값 ----------
     relief(휴식 점수)가 reliefPerPoint 만큼 쌓이면 스트레스가 1점 내려가요.
     기본값으로는 꾸준히 플레이하면 1점에 약 1분 정도 걸려요. */
  var CONFIG = {
    reliefPerPoint: 110,
    clickUnits: 2,            // 게임 화면을 누를 때마다
    clickGapMs: 350,          //   너무 빠른 연타는 이 간격마다 한 번만 쳐요
    dragUnitsPer100px: 0.6,   // 누른 채로 끌기 100px 마다
    dragUnitsCapPerSec: 3,
    keyUnits: 1, keyGapMs: 300,
    engagedWindowMs: 6000,    // 마지막 활동 뒤 이 시간 안이면 '플레이 중'
    engagedUnitsPerSec: 0.5,  // 플레이 중인 1초마다
    camUnitsPerSec: 1.0,      // 캠 앞에서 움직이는 1초마다
    camMotionThreshold: 0.018,
    trackUnits: { progress: 10, complete: 45 },
    idleGraceMs: 60000,       // 이만큼은 가만히 있어도 괜찮아요
    idleRisePerMin: 0.4,      // 그 뒤로는 1분에 이만큼 천천히 올라가요 (처음 점수보다 높아지지는 않아요)
    inactivePeriodMs: 10000,  // 이보다 길게 멈춘 시간을 '쉬는 구간'으로 기록
    playedMs: 10000,          // 한 게임에서 이만큼 플레이하면 '플레이한 게임'으로 쳐요
    playedInteractions: 8,
    endPopupDelayMs: 1500,
    playedAskAfterMs: 30000,  // (이번에 들어온 게임에서) 이만큼 플레이하면 '분석 차트 볼까요?' 를 물어봐요
    visitPlayedMs: 8000, visitPlayedInteractions: 5,   // 이번 게임을 '플레이했다'고 보는 기준  // 한 게임을 이만큼(활동 시간) 하면 '분석 차트 볼까요?' 를 한 번 물어봐요    // 게임이 끝나고 이만큼 뒤에 '여기까지 할까요?' 팝업
    perCategory: {
      SMASH:   { clickUnits: 2.4 },
      SENSORY: { clickUnits: 2, dragUnitsPer100px: 0.8 },
      ENJOY:   { clickUnits: 2 },
      RESTORE: { clickUnits: 1.6, engagedUnitsPerSec: 0.9, camUnitsPerSec: 1.3, engagedWindowMs: 12000 }
    },
    perGame: {},              // 예: { boxing: { clickUnits: 3 } }
    keepLayout: ['boxing', 'paper', 'origami']   // 이 게임들은 게이지와 겹쳐도 게임 버튼을 옮기지 않아요 (원래 자리 유지)
  };
  var STORE_KEY = 'nms-daily-v1';
  var REPORT_KEY = 'nms-report-latest';

  var pageGame = (function () {
    var m = location.pathname.match(/game-([a-z0-9]+)\.html$/i);
    var id = m && m[1];
    return id && window.GAMES && GAMES[id] ? GAMES[id] : null;
  })();
  var cfg = (function () {
    var c = {}, k;
    for (k in CONFIG) c[k] = CONFIG[k];
    var extra = [pageGame && CONFIG.perCategory[pageGame.category], pageGame && CONFIG.perGame[pageGame.id]];
    extra.forEach(function (o) { if (o) for (k in o) c[k] = o[k]; });
    return c;
  })();


  /* ---------- 2. 하루 기록 저장소 ---------- */
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function loadStore() {
    try { var s = JSON.parse(localStorage.getItem(STORE_KEY)); if (s && s.days) return s; } catch (e) {}
    return { version: 1, days: {} };
  }
  var store = loadStore();
  var session = store.days[today()] || null;
  var dirty = false;
  function save() {
    if (!session) return;
    session.updatedAt = Date.now();
    store.days[session.date] = session;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) {}
    dirty = false;
  }
  function newSession(initial) {
    var now = Date.now(), d = today();
    return {
      id: 'nms-' + d + '-' + Math.random().toString(36).slice(2, 8),
      date: d, startedAt: now, updatedAt: now, endedAt: null,
      initialScore: initial, score: initial, finalScore: null,
      history: [{ t: now, score: initial, level: Math.round(initial), reason: 'start' }],
      levelTime: {},                        // 레벨(0~10)별 머문 초
      categories: [], order: [], games: {},
      time: { totalMs: 0, activeMs: 0, inactiveMs: 0 },
      interaction: { clicks: 0, touches: 0, keys: 0, moveDist: 0, moveMs: 0, dragDist: 0, intervals: { count: 0, sumMs: 0, minMs: null, maxMs: 0 }, inactivePeriods: [] },
      cam: { used: false, sampledSec: 0, movingSec: 0, bursts: 0, intensitySum: 0, intensityMax: 0, range: null },
      popup: { shown: false, dismissed: false, trigger: null, at: null },
      surveyAt: null,                        // ANALYZE 검사 점수로 시작했다면 그 검사 시각
      played: false, reliefCarry: 0,
      character: assignedChar() || (pageGame && pageGame.character) || 'pangchi',   // 오늘의 캐릭터 (하루 동안 유지)
      characters: {},                        // 캐릭터별 마지막 변신 상태
      analysisViews: []
    };
  }
  function ensureGame(id) {
    var g = session.games[id];
    if (!g) {
      var meta = window.GAMES && GAMES[id] || {};
      g = session.games[id] = { id: id, name: meta.name || id, category: meta.category || null, character: meta.character || null,
        visits: 0, firstAt: Date.now(), lastAt: Date.now(), totalMs: 0, activeMs: 0, inactiveMs: 0,
        clicks: 0, touches: 0, keys: 0, dragDist: 0, progress: 0, completed: false, played: false, relief: 0, camMovingSec: 0 };
    }
    return g;
  }
  /* 오늘의 캐릭터: SOLUTION(분석 결과)에서 배정받은 캐릭터를 하루 동안 그대로 써요.
     (js/app.js 가 결과를 보여 줄 때 localStorage 'nms-today-char' 에 저장해요)
     아직 배정받지 않았다면, 그날 처음 들어간 게임 카테고리의 캐릭터로 정해서 하루 동안 유지해요. */
  function assignedChar() {
    // ANALYZE → SOLUTION 에서 받은 캐릭터. 새로 검사하기 전까지 그대로 유지돼요. (게임 카테고리와 상관없어요)
    try { var a = JSON.parse(localStorage.getItem('nms-today-char')); if (a && GAUGE_CHARACTERS[a.char]) return a.char; } catch (e) {}
    return null;
  }
  /* 오늘 ANALYZE 검사에서 고른 스트레스 점수 (오늘 검사했을 때만) */
  function surveyToday() {
    try {
      var a = JSON.parse(localStorage.getItem('nms-today-char'));
      if (a && a.surveyAt && a.level != null) {
        var d = new Date(a.surveyAt);
        if (d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) === today()) return { level: Math.max(0, Math.min(10, Math.round(+a.level))), at: a.surveyAt };
      }
    } catch (e) {}
    return null;
  }
  /* 게임 도중에 새로 검사했다면, 새 점수에서 다시 시작해요 */
  function syncSurvey() {
    var sv = surveyToday();
    if (!session || !sv || sv.at <= (session.surveyAt || 0)) return;
    session.initialScore = sv.level; session.score = sv.level; session.surveyAt = sv.at;
    pushHistory('survey'); dirty = true; shown.score = null; vid.current = null;
  }
  function todayChar() {
    var a = assignedChar();
    if (session) { if (a && session.character !== a) { session.character = a; dirty = true; } return session.character || a || (pageGame && pageGame.character) || 'pangchi'; }
    return a || (pageGame && pageGame.character) || 'pangchi';
  }
  var level = function (s) { return Math.max(0, Math.min(10, Math.round(s))); };
  function pushHistory(reason) {
    var h = session.history, last = h[h.length - 1], lv = level(session.score);
    if (!last || last.level !== lv || reason !== 'tick' || Date.now() - last.t > 60000) {
      h.push({ t: Date.now(), score: Math.round(session.score * 100) / 100, level: lv, reason: reason });
      if (h.length > 2000) h.splice(1, h.length - 2000);
    }
  }


  /* ---------- 3 · 4. 플레이 기록 · 점수 ---------- */
  var listeners = [];
  function emit() { listeners.forEach(function (f) { try { f(session); } catch (e) {} }); }
  /* 이번에 들어온 게임 화면에서의 플레이 (팝업은 게임 화면마다 새로 물어봐요) */
  var visit = { activeMs: 0, inter: 0, completed: false, asked: false, zeroAsked: false };
  function visitPlayed() { return visit.completed || visit.activeMs >= cfg.visitPlayedMs || visit.inter >= cfg.visitPlayedInteractions; }
  var lastMeaningful = Date.now(), lastClickAt = 0, lastKeyAt = 0, lastInteractAt = 0, dragAcc = 0, dragSecStart = 0;
  var inactiveStart = null;

  function relieve(units, why) {
    if (!session || !pageGame || units <= 0) return;
    var g = ensureGame(pageGame.id);
    g.relief += units;
    var before = level(session.score);
    session.score = Math.max(0, session.score - units / cfg.reliefPerPoint);
    if (level(session.score) !== before) pushHistory(why || 'play');
    dirty = true;
    if (level(session.score) === 0) maybeShowPopup('zero');   // 게이지가 모두 초록색이 되면 한 번 더 물어봐요
  }
  function meaningful(kind) {
    if (!session || !pageGame) return;
    var now = Date.now(), I = session.interaction, g = ensureGame(pageGame.id);
    if (lastInteractAt) {
      var gap = now - lastInteractAt, iv = I.intervals;
      iv.count++; iv.sumMs += gap; iv.minMs = iv.minMs == null ? gap : Math.min(iv.minMs, gap); iv.maxMs = Math.max(iv.maxMs, gap);
    }
    lastInteractAt = now;
    if (inactiveStart && now - inactiveStart >= cfg.inactivePeriodMs) {
      I.inactivePeriods.push({ start: inactiveStart, end: now, ms: now - inactiveStart, game: pageGame.id });
      if (I.inactivePeriods.length > 500) I.inactivePeriods.shift();
    }
    inactiveStart = null;
    lastMeaningful = now;
    if (kind !== 'event') visit.inter++;
    if (visitPlayed()) armBackTrap();
    if (kind === 'click') { I.clicks++; g.clicks++; }
    if (kind === 'touch') { I.touches++; g.touches++; }
    if (kind === 'key') { I.keys++; g.keys++; }
    markPlayed(g);
    dirty = true;
  }
  function markPlayed(g) {
    if (g.played) return;
    if (g.activeMs >= cfg.playedMs || g.clicks + g.touches + g.keys >= cfg.playedInteractions || g.completed) {
      g.played = true; session.played = true; dirty = true; updateAnalysisButton();
    }
  }
  var ourUI = function (el) { return el && el.closest && el.closest('.nms-ui'); };

  function bindTracking() {
    var lastMove = null;
    window.addEventListener('pointerdown', function (e) {
      if (!session || ourUI(e.target)) return;
      var touch = e.pointerType === 'touch' || e.pointerType === 'pen';
      meaningful(touch ? 'touch' : 'click');
      var now = Date.now();
      if (now - lastClickAt >= cfg.clickGapMs) { lastClickAt = now; relieve(cfg.clickUnits, 'play'); }
    }, true);
    window.addEventListener('pointermove', function (e) {
      if (!session) return;
      var now = performance.now();
      if (lastMove) {
        var d = Math.hypot(e.clientX - lastMove.x, e.clientY - lastMove.y), dt = now - lastMove.t;
        if (d < 400) {
          session.interaction.moveDist += d;
          if (dt < 120) session.interaction.moveMs += dt;
          // 누른 채로 끄는 움직임만 '활동'으로 쳐요 (마우스를 빨리 흔드는 것만으로는 점수가 내려가지 않아요)
          if (e.buttons && !ourUI(e.target)) {
            session.interaction.dragDist += d;
            if (pageGame) ensureGame(pageGame.id).dragDist += d;
            dragAcc += d;
            var sec = Math.floor(Date.now() / 1000);
            if (sec !== dragSecStart) { dragSecStart = sec; dragGiven = 0; }
            if (dragAcc >= 100 && dragGiven < cfg.dragUnitsCapPerSec) {
              var u = Math.min(cfg.dragUnitsPer100px * Math.floor(dragAcc / 100), cfg.dragUnitsCapPerSec - dragGiven);
              dragGiven += u; dragAcc %= 100; relieve(u, 'play');
              lastMeaningful = Date.now(); lastInteractAt = Date.now();
            }
          }
        }
      }
      lastMove = { x: e.clientX, y: e.clientY, t: now };
      dirty = true;
    }, { passive: true, capture: true });
    var dragGiven = 0;
    window.addEventListener('keydown', function (e) {
      if (!session || e.repeat || ourUI(e.target)) return;
      meaningful('key');
      var now = Date.now();
      if (now - lastKeyAt >= cfg.keyGapMs) { lastKeyAt = now; relieve(cfg.keyUnits, 'play'); }
    }, true);
  }

  /* 1초마다: 시간 기록 · 활동 보너스 · 오래 멈추면 천천히 다시 올라가기 */
  var lastTick = Date.now();
  function tick() {
    var now = Date.now(), dt = Math.min(now - lastTick, 5000); lastTick = now;
    if (!session || !pageGame) return;
    if (session.date !== today()) { save(); session = null; askInitial(); return; }   // 자정이 지나면 새 하루
    if (document.visibilityState !== 'visible') return;                               // 다른 탭이면 멈춰요
    var g = ensureGame(pageGame.id);
    var camMoving = cam.movingNow && now - cam.movingNow < 1500;
    var engaged = now - lastMeaningful < cfg.engagedWindowMs || camMoving;
    session.time.totalMs += dt; g.totalMs += dt; g.lastAt = now;
    if (engaged) { visit.activeMs += dt; session.time.activeMs += dt; g.activeMs += dt; relieve(cfg.engagedUnitsPerSec * dt / 1000, 'play'); }
    else { session.time.inactiveMs += dt; g.inactiveMs += dt; if (!inactiveStart) inactiveStart = lastMeaningful; }
    if (camMoving) { relieve(cfg.camUnitsPerSec * dt / 1000, 'move'); lastMeaningful = Math.max(lastMeaningful, now - cfg.engagedWindowMs + 1500); }
    var idleFor = now - Math.max(lastMeaningful, camMoving ? now : 0);
    if (idleFor > cfg.idleGraceMs && session.score < session.initialScore) {
      var before = level(session.score);
      session.score = Math.min(session.initialScore, session.score + cfg.idleRisePerMin * dt / 60000);
      if (level(session.score) !== before) pushHistory('idle');
    }
    var lv = level(session.score);
    session.levelTime[lv] = (session.levelTime[lv] || 0) + dt / 1000;
    if (pageGame) session.characters[todayChar()] = { progress: Math.round((1 - session.score / 10) * 1000) / 1000, at: now, game: pageGame.id };
    markPlayed(g);
    if (!visit.asked && visit.activeMs >= cfg.playedAskAfterMs) maybeShowPopup('played');
    if (!visit.zeroAsked && level(session.score) === 0 && visit.inter > 0) maybeShowPopup('zero');
    pushHistory('tick');
    dirty = true;
    emit();
  }


  /* ---------- 캠 움직임 (이미 캠을 쓰는 게임에서만) ----------
     게임이 카메라를 켤 때 같은 영상을 아주 작게(64×48) 읽어서 '얼마나 움직였는지'만 계산해요.
     영상 자체는 저장하거나 보내지 않아요. 얼굴이나 사람을 알아보지도 않아요. */
  var cam = { streams: [], movingNow: 0, wasMoving: false };
  (function tapCamera() {
    var md = navigator.mediaDevices;
    if (!md || !md.getUserMedia || md.__nmsTapped) return;
    var orig = md.getUserMedia.bind(md);
    md.getUserMedia = function (constraints) {
      return orig(constraints).then(function (stream) {
        try { if (stream.getVideoTracks().length) watchStream(stream); } catch (e) {}
        return stream;
      });
    };
    md.__nmsTapped = true;
  })();
  function watchStream(stream) {
    cam.streams.push(stream);
    if (session) { session.cam.used = true; dirty = true; }
    var v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.srcObject = new MediaStream(stream.getVideoTracks());
    v.play().catch(function () {});
    var c = document.createElement('canvas'); c.width = 64; c.height = 48;
    var x = c.getContext('2d', { willReadFrequently: true }), prev = null, lastSec = 0;
    var id = setInterval(function () {
      var live = stream.getVideoTracks().some(function (t) { return t.readyState === 'live' && t.enabled; });
      updateCamDot();
      if (!live) { clearInterval(id); v.srcObject = null; return; }
      if (v.readyState < 2 || !session || document.visibilityState !== 'visible') return;
      x.drawImage(v, 0, 0, 64, 48);
      var d = x.getImageData(0, 0, 64, 48).data, g = new Uint8Array(64 * 48), diff = 0, n = 0, sx = 0, sy = 0;
      for (var i = 0, j = 0; i < g.length; i++, j += 4) {
        g[i] = (d[j] * 3 + d[j + 1] * 4 + d[j + 2]) >> 3;
        if (prev) { var dd = Math.abs(g[i] - prev[i]); if (dd > 22) { diff++; sx += i % 64; sy += (i / 64) | 0; } }
      }
      if (prev) {
        var amount = diff / g.length, C = session.cam;
        var sec = Math.floor(Date.now() / 1000);
        if (sec !== lastSec) { lastSec = sec; C.sampledSec++; }
        C.intensitySum += amount; C.intensityMax = Math.max(C.intensityMax, amount);
        if (amount > cfg.camMotionThreshold) {
          if (!cam.wasMoving) C.bursts++;
          cam.wasMoving = true; cam.movingNow = Date.now();
          if (sec === lastSec) C.movingSec += 0.2;
          if (pageGame) ensureGame(pageGame.id).camMovingSec += 0.2;
          var mx = sx / diff / 64, my = sy / diff / 48;
          C.range = C.range ? { x0: Math.min(C.range.x0, mx), x1: Math.max(C.range.x1, mx), y0: Math.min(C.range.y0, my), y1: Math.max(C.range.y1, my) } : { x0: mx, x1: mx, y0: my, y1: my };
        } else cam.wasMoving = false;
      }
      prev = g;
    }, 200);
  }
  function stopCameras() {
    cam.streams.forEach(function (s) { s.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} }); });
  }
  function camLive() {
    return cam.streams.some(function (s) { return s.getVideoTracks().some(function (t) { return t.readyState === 'live'; }); });
  }


  /* ---------- 게임이 알려 주는 '끝났어요' 신호 ----------
     게임들은 한 판이 끝나면 onGameResult() 로 sessionStorage 'nms:lastGame' 에 결과를 남겨요.
     그 순간을 그대로 받아서 '완료'로 쳐요. (게임 코드는 고치지 않아요)
     RESTORE 게임은 끝 화면(.clear · .bl-final · .wn-done)이 나타나면 완료로 쳐요. */
  (function listenResults() {
    try {
      var orig = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        var r = orig.apply(this, arguments);
        if (k === 'nms:lastGame' && window.NMS) {
          var res = null; try { res = JSON.parse(v); } catch (e) {}
          var done = !res || (res.cleared !== false && res.done !== false && res.completed !== false);
          try { NMS.track(done ? 'complete' : 'progress'); } catch (e) {}
          if (session && pageGame && res) { var g = ensureGame(pageGame.id); g.lastResult = res; dirty = true; }
        }
        return r;
      };
    } catch (e) {}
  })();
  var COMPLETE_SELECTORS = '.clear .clear__title, .bl-final, .wn-done';
  function watchCompletion() {
    if (!pageGame || pageGame.category !== 'RESTORE') return;
    var seen = false;
    new MutationObserver(function () {
      var on = !!document.querySelector(COMPLETE_SELECTORS);
      if (on && !seen) { seen = true; window.NMS.track('complete'); }
      if (!on) seen = false;
    }).observe(document.body, { childList: true, subtree: true });
  }


  /* ---------- 5. 화면 ---------- */
  var el = {};
  var shown = { score: null };
  var ink = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  function ringSVG() {
    var R = 46, out = '';
    for (var i = 0; i < 10; i++) {
      var a0 = (i * 36 + 1.4 - 90) * Math.PI / 180, a1 = ((i + 1) * 36 - 1.4 - 90) * Math.PI / 180;
      var x0 = 50 + R * Math.cos(a0), y0 = 50 + R * Math.sin(a0), x1 = 50 + R * Math.cos(a1), y1 = 50 + R * Math.sin(a1);
      var d = 'M' + x0.toFixed(2) + ' ' + y0.toFixed(2) + ' A' + R + ' ' + R + ' 0 0 1 ' + x1.toFixed(2) + ' ' + y1.toFixed(2);
      out += '<path class="nms-seg" data-i="' + i + '" d="' + d + '"/>' +
             '<path class="nms-segfill" pathLength="1" stroke-dasharray="0 1" d="' + d + '"/>';   // 조금씩 차오르는 초록
    }
    return '<svg class="nms-ring" viewBox="0 0 100 100" aria-hidden="true">' + out + '<circle class="nms-knob" cx="50" cy="4" r="4.2"/></svg>';
  }

  function buildHUD() {
    var cat = (window.CATEGORIES || []).find(function (c) { return c.id === pageGame.category; });
    var others = (window.CATEGORIES || []).filter(function (c) { return c.id !== pageGame.category; });
    var ch = GAUGE_CHARACTERS[todayChar()];
    var wrap = document.createElement('div');
    wrap.className = 'nms-ui nms-hud';
    wrap.innerHTML =
      '<div class="nms-drop" id="nmsDrop">' +
      '  <div class="nms-drop__body" id="nmsDropBody" aria-hidden="true">' +
      '    <p class="nms-drop__cat nms-display">' + ink(cat ? cat.id : '') + '</p>' +
      '    <ul class="nms-drop__games">' + (cat ? cat.games.filter(function (g) { return g.href; }).map(function (g) {
             var cur = g.id === pageGame.id;
             return '<li><a href="' + ink(url(g.href)) + '" data-nms-nav="game"' + (cur ? ' aria-current="page" class="is-cur"' : '') + '>' + ink(g.name) + '</a></li>';
           }).join('') : '') + '</ul>' +
      '    <ul class="nms-drop__cats">' + others.map(function (c) {
             return '<li><a class="nms-display" href="' + ink(url('game.html?type=' + c.id)) + '" data-nms-nav="category">' + ink(c.id) + '</a></li>';
           }).join('') + '</ul>' +
      '  </div>' +
      '  <button type="button" class="nms-drop__toggle" id="nmsToggle" aria-expanded="false" aria-controls="nmsDropBody">' +
      '    <span class="nms-drop__level" id="nmsLevel"><small>STRESS LEVEL</small><b>-</b><i>/10</i></span>' +
      '    <svg class="nms-tri" viewBox="0 0 20 16" aria-hidden="true"><path d="M0 0h20L10 16z"/></svg>' +
      '    <span class="nms-sr" id="nmsToggleLabel">게임 이동 메뉴 열기</span>' +
      '  </button>' +
      '</div>' +
      '<div class="nms-gauge" role="img" id="nmsGauge" aria-label="스트레스 게이지">' +
      '  <div class="nms-face"><video id="nmsVideo" muted playsinline preload="auto" src="' + ink(url(ch.gauge)) + '"></video></div>' +
      ringSVG() +
      '  <span class="nms-cam" id="nmsCam" hidden>CAM</span>' +
      '</div>';
    document.body.appendChild(wrap);
    el.hud = wrap; el.drop = wrap.querySelector('#nmsDrop'); el.toggle = wrap.querySelector('#nmsToggle');
    el.body = wrap.querySelector('#nmsDropBody'); el.level = wrap.querySelector('#nmsLevel'); el.gauge = wrap.querySelector('#nmsGauge');
    el.video = wrap.querySelector('#nmsVideo'); el.segs = wrap.querySelectorAll('.nms-seg'); el.fills = wrap.querySelectorAll('.nms-segfill'); el.knob = wrap.querySelector('.nms-knob'); el.cam = wrap.querySelector('#nmsCam');

    el.toggle.addEventListener('click', function () { setOpen(!el.drop.classList.contains('is-open')); });
    el.gauge.addEventListener('click', function () { setOpen(!el.drop.classList.contains('is-open')); });   // 원을 눌러도 메뉴가 열려요
    document.addEventListener('pointerdown', function (e) { if (el.drop.classList.contains('is-open') && !e.target.closest('.nms-hud')) setOpen(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });
    wrap.addEventListener('click', function (e) {
      var a = e.target.closest('a[data-nms-nav]'); if (!a) return;
      e.preventDefault(); setOpen(false);
      if (a.getAttribute('aria-current') === 'page') return;
      if (a.dataset.nmsNav === 'game' && maybeShowPopup('played', a.href)) return;   // 첫 게임을 마치고 다른 게임으로 갈 때 한 번 물어봐요
      goTo(a.href);
    });
    setupVideo();
    placeHUD();
    window.addEventListener('resize', placeHUD);
  }
  function setOpen(on) {
    if (on && window.matchMedia && matchMedia('(pointer: coarse) and (max-width: 1024px)').matches) on = false;   // 모바일: 게이지 메뉴는 펼치지 않아요 (화살표도 숨김)
    el.drop.classList.toggle('is-open', on);
    el.toggle.setAttribute('aria-expanded', on ? 'true' : 'false');
    el.body.setAttribute('aria-hidden', on ? 'false' : 'true');
    el.toggle.querySelector('#nmsToggleLabel').textContent = on ? '게임 이동 메뉴 닫기' : '게임 이동 메뉴 열기';
  }
  /* 헤더 바로 아래에 오도록 위치 잡기 (게임마다 헤더 높이가 달라요) */
  /* 맨 위 고정 칸(사이트 헤더 · 게임 자체 상단 바)은 절대 가리지 않도록, 그 아래에서 시작해요.
     맨 위에 붙어 있는 가로로 긴 헤더들을 위에서부터 차례로 따라 내려가요. */
  function placeHUD() {
    if (document.documentElement.classList.contains('gx-nav-open')) return;   // 위 메뉴(햄버거)를 연 동안에는 게이지 자리를 그대로 둬요
    var top = 0, W = innerWidth;
    var cands = Array.prototype.filter.call(document.querySelectorAll('header, .top'), function (h) {
      if (h.closest('.nms-ui')) return false;
      var r = h.getBoundingClientRect(), cs = getComputedStyle(h);
      return r.height > 0 && r.height < 220 && r.width > W * 0.6 && cs.display !== 'none' && cs.visibility !== 'hidden';
    }).map(function (h) { return h.getBoundingClientRect(); }).sort(function (a, b) { return a.top - b.top; });
    cands.forEach(function (r) { if (r.top <= top + 2 && r.bottom > top) top = r.bottom; });
    document.documentElement.style.setProperty('--nms-top', Math.round(top) + 'px');
  }

  /* 캐릭터 영상: 스트레스 10 = 첫 장면, 0 = 마지막 장면 (부드럽게 따라가요) */
  var vid = { target: 0, current: null, seeking: false, ready: false };
  function setupVideo() {
    var v = el.video;
    var onReady = function () { vid.ready = true; seekVideo(); };
    v.addEventListener('loadedmetadata', onReady);
    v.addEventListener('seeked', function () { vid.seeking = false; seekVideo(); });
    try { v.load(); } catch (e) {}
    (function loop() {
      if (session && vid.ready) {
        var t = 1 - session.score / 10;
        if (vid.current == null) vid.current = t;
        vid.current += (t - vid.current) * 0.08;
        if (Math.abs(t - vid.current) < 0.002) vid.current = t;
        seekVideo();
      }
      requestAnimationFrame(loop);
    })();
  }
  function seekVideo() {
    var v = el.video;
    if (!vid.ready || vid.seeking || vid.current == null || !v.duration) return;
    var tt = Math.max(0, Math.min(v.duration - 0.06, vid.current * (v.duration - 0.06)));
    if (Math.abs(v.currentTime - tt) < 1 / 30) return;
    vid.seeking = true;
    try { v.currentTime = tt; } catch (e) { vid.seeking = false; }
  }

  function render() {
    if (!el.hud || !session) return;
    // 링: 줄어든 만큼 칸이 조금씩 초록으로 차올라요 (한 칸 = 1점)
    var greenF = Math.max(0, Math.min(10, 10 - session.score));
    el.fills.forEach(function (p, i) { var f = Math.max(0, Math.min(1, greenF - i)); p.setAttribute('stroke-dasharray', f.toFixed(3) + ' 1'); });
    var a = (greenF * 36 - 90) * Math.PI / 180;
    el.knob.setAttribute('cx', (50 + 46 * Math.cos(a)).toFixed(2));
    el.knob.setAttribute('cy', (50 + 46 * Math.sin(a)).toFixed(2));
    var lv = level(session.score);
    if (shown.score === lv) { updateCamDot(); return; }
    shown.score = lv;
    el.level.innerHTML = '<small>STRESS LEVEL</small><b>' + lv + '</b><i>/10</i>';
    el.gauge.setAttribute('aria-label', '스트레스 게이지 STRESS LEVEL ' + lv + '/10 · ' + GAUGE_CHARACTERS[todayChar()].name);
    el.gauge.classList.remove('is-bump'); void el.gauge.offsetWidth; el.gauge.classList.add('is-bump');
    updateCamDot();
  }
  function updateCamDot() { if (el.cam) el.cam.hidden = !camLive(); }

  /* 첫 점수 (하루에 한 번 · 설문 점수 또는 5점) */
  function surveyLevel() {
    try {
      var a = JSON.parse(localStorage.getItem('nms-survey-v1'));
      var d = a && (a.day || (a.doneAt ? new Date(a.doneAt) : null));
      if (d && typeof d !== 'string') d = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
      if (a && a.level != null && d === today()) return Math.max(0, Math.min(10, Math.round(+a.level)));   // 오늘 한 검사만
    } catch (e) {}
    return null;
  }
  /* 점수를 묻는 창 없이 바로 시작해요: 오늘 설문 점수가 있으면 그 점수, 없으면 5점 */
  function askInitial() {
    var pre = surveyLevel();
    session = newSession(pre == null ? 5 : pre);
    startGameVisit();
    save();
    shown.score = null; vid.current = null; render();
  }

  /* 끝내기 팝업 */
  var pendingLeave = null;
  /* 히든 게임 잠금 해제 — 스트레스 게이지가 처음 0 이 되면 열려요 (game.html 의 HIDDEN 목록이 이 값을 읽어요) */
  var HIDDEN_KEY = 'nms-hidden-unlocked';
  function unlockHidden() {
    try { if (localStorage.getItem(HIDDEN_KEY) === '1') return false; localStorage.setItem(HIDDEN_KEY, '1'); return true; }
    catch (e) { return false; }
  }
  function hiddenNoteStyle() {
    if (document.getElementById('nmsHiddenCss')) return;
    var st = document.createElement('style'); st.id = 'nmsHiddenCss';
    st.textContent =
      '.nms-hidden-note{display:flex;flex-direction:column;gap:6px;align-items:center;margin:clamp(18px,2.2vw,28px) auto 0;padding:14px 18px;max-width:30em;border:2px dashed var(--nms-ink);border-radius:18px;' +
      'background:linear-gradient(90deg,#FBD3DA,#FBF3B5,#CDF2EC,#D6DBFB);animation:nmsHiddenPop .6s cubic-bezier(.2,.9,.3,1.4) both .25s}' +
      '.nms-hidden-note b{font-size:clamp(18px,1.7vw,24px);line-height:1.2}' +
      '.nms-hidden-note span{font-size:clamp(13px,1vw,15px);font-weight:500;color:#4d4658;word-break:keep-all}' +
      '@keyframes nmsHiddenPop{from{opacity:0;transform:scale(.85) rotate(-2deg)}}';
    document.head.appendChild(st);
  }

  function maybeShowPopup(trigger, href) {
    var hiddenNew = trigger === 'zero' && !!session && level(session.score) === 0 && unlockHidden();
    if (!session || !pageGame || document.getElementById('nmsPop') || document.getElementById('nmsAsk')) return false;
    /* 언제 뜨나요?
       button : 왼쪽 아래 '나의 분석 차트 보러가기' 를 눌렀을 때 — 항상 한 번 더 물어봐요
       played : 게임을 하나 플레이했을 때 — 게임 화면마다 한 번
                (한 판이 끝났을 때 · 다른 게임/목록/메인으로 갈 때 · 뒤로 가기 · 30초 넘게 플레이했을 때)
       zero   : 스트레스가 0 이 되었을 때 — 하루에 한 번만 (다른 게임으로 가도 다시 뜨지 않아요) */
    if (trigger === 'leave') trigger = 'played';
    if (trigger === 'zero' && !hiddenNew && (visit.zeroAsked || session.popup.zeroShown)) return false;   // 히든 게임이 처음 열릴 때는 한 번 더 알려요   // 오늘 이미 봤으면 다시 안 띄워요
    if (trigger === 'played' && (visit.asked || !visitPlayed() || firstGameAsked())) return false;
    if (trigger === 'zero') { visit.zeroAsked = true; visit.asked = true; session.popup.zeroShown = true; }   // 오늘 기록에 '봤음' 표시
    if (trigger === 'played') { visit.asked = true; markFirstGameAsked(); }
    session.popup.shown = true; session.popup.trigger = trigger; session.popup.at = Date.now(); dirty = true; save();
    pendingLeave = href || null;
    var title = trigger === 'zero' ? '오늘의 스트레스를 모두 풀었어요!' : '오늘의 스트레스 풀기 여기까지 할까요?';
    var lead = trigger === 'zero'
      ? '게이지가 모두 초록색이 됐어요. 오늘의 플레이 기록과 스트레스 지수를 분석해 볼 수 있어요. 조금 더 놀고 싶다면 게임을 이어서 진행해 보세요!'
      : '오늘의 플레이 기록과 현재 스트레스 지수를 분석해 볼 수 있어요. 조금 더 스트레스를 풀고 싶다면 게임을 이어서 진행해 보세요!';
    if (hiddenNew) hiddenNoteStyle();
    var box = document.createElement('div');
    box.className = 'nms-ui nms-modal'; box.id = 'nmsPop';
    box.innerHTML =
      '<div class="nms-card nms-card--pop" role="dialog" aria-modal="true" aria-labelledby="nmsPopT">' +
      '  <h2 class="nms-display" id="nmsPopT">' + title + '</h2>' +
      '  <p class="nms-card__lead">' + lead + '</p>' +
      (hiddenNew
        ? '  <div class="nms-hidden-note"><b class="nms-display">히든 게임이 열렸어요!</b><span>숨겨져 있던 게임을 지금 플레이할 수 있어요.</span></div>' +
          '  <button type="button" class="nms-btn nms-btn--lime nms-display" id="nmsPopHidden">히든 게임 하러 가기</button>' +
          '  <button type="button" class="nms-btn nms-btn--white nms-display" id="nmsPopGo">나의 분석 차트 보러가기</button>'
        : '  <button type="button" class="nms-btn nms-btn--lime nms-display" id="nmsPopGo">나의 분석 차트 보러가기</button>') +
      '  <button type="button" class="nms-btn nms-btn--white nms-display" id="nmsPopStay">게임 이어서 플레이하기</button>' +
      '  <button type="button" class="nms-btn nms-btn--white nms-display" id="nmsPopList">게임 목록으로 돌아가기</button>' +
      '</div>';
    document.body.appendChild(box);
    // 게임을 빠르게 누르던 손가락에 팝업이 바로 닫히지 않도록, 뜬 직후 0.7초는 버튼이 눌리지 않아요
    var openedAt = Date.now(), ready = function () { return Date.now() - openedAt > 700; };
    box.querySelector('#nmsPopGo').addEventListener('click', function () { if (ready()) openAnalysis(); });
    var hb = box.querySelector('#nmsPopHidden');
    if (hb) hb.addEventListener('click', function () { if (ready()) goTo(url('game.html?type=HIDDEN')); });
    box.querySelector('#nmsPopList').addEventListener('click', function () {   // 지금 게임의 유형 목록으로
      if (!ready()) return;
      var cat = document.documentElement.getAttribute('data-gx-cat');
      goTo(url('game.html' + (cat ? '?type=' + encodeURIComponent(cat) : '')));
    });
    box.querySelector('#nmsPopStay').addEventListener('click', function () {
      if (!ready()) return;
      session.popup.dismissed = true; dirty = true; save();
      box.remove(); updateAnalysisButton();
      // 다른 게임으로 가던 중이었다면 그 게임으로 이어서 가요
      var next = pendingLeave; pendingLeave = null;
      if (next && next !== 'back' && !isLeaving(new URL(next))) goTo(next);
    });
    setTimeout(function () { var b = box.querySelector('#nmsPopHidden') || box.querySelector('#nmsPopGo'); if (b) b.focus(); }, 50);
    return true;
  }

  /* VIEW MY ANALYSIS 버튼 (팝업을 닫은 뒤, 한 게임 이상 플레이했을 때) */
  function updateAnalysisButton() {
    if (!pageGame || !session) return;
    var want = session.played || session.popup.dismissed;   // 게임을 하나라도 플레이했으면 계속 보여요
    var b = document.getElementById('nmsAnalysis');
    if (want && !b) {
      b = document.createElement('button');
      b.type = 'button'; b.id = 'nmsAnalysis'; b.className = 'nms-ui nms-analysis';
      b.className += ' nms-display';
      b.setAttribute('aria-label', '나의 분석 차트 보러가기 (VIEW MY ANALYSIS)');
      b.textContent = '나의 분석 차트 보러가기';
      b.addEventListener('click', function () { maybeShowPopup('button'); });   // 바로 가지 않고 한 번 더 물어봐요
      document.body.appendChild(b);
      placeAnalysis();
    }
  }
  function openAnalysis() {
    // 기록을 남기다 문제가 생겨도 분석 화면으로는 꼭 넘어가요
    try {
      if (session) {
        if (!Array.isArray(session.analysisViews)) session.analysisViews = [];
        session.analysisViews.push({ at: Date.now(), from: pageGame && pageGame.id, score: session.score });
      }
    } catch (e) {}
    goTo(url('analysis-loading.html'));
  }

  /* 이동할 때: 기록 저장 → 카메라 끄기 → 이동 */
  var allowNav = false;
  function goTo(href) {
    allowNav = true;                                   // '여기까지 할까요?' 로 다시 막지 않아요
    try { if (session) save(); } catch (e) {}
    try { stopCameras(); } catch (e) {}
    location.href = href;
    // 게임 쪽 코드가 이동을 붙잡아 두더라도 1.5초 뒤 한 번 더 이동해요
    setTimeout(function () { if (location.href.split('#')[0] !== href.split('#')[0]) location.assign(href); }, 1500);
  }
  /* 어디로 가는지: 다른 게임(이어서 플레이) / 분석 화면 / 그 밖(게임 목록 · 메인 등 = 게임을 떠나는 것) */
  function isLeaving(u) {
    if (u.origin !== location.origin) return true;
    if (u.pathname === location.pathname) return false;
    return !(/\/game\/game-[^/]+\.html$/.test(u.pathname) || /analysis(-loading)?\.html$/.test(u.pathname));
  }
  /* 게임을 떠나려 할 때(헤더 메뉴 · 로고 등) 한 번은 팝업으로 물어봐요 */
  function bindLeave() {
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || ourUI(a) || e.defaultPrevented || a.target === '_blank' || e.metaKey || e.ctrlKey) return;
      var u; try { u = new URL(a.getAttribute('href'), location.href); } catch (er) { return; }
      if (u.origin !== location.origin || u.href.split('#')[0] === location.href.split('#')[0]) return;
      if (!isLeaving(u)) {
        if (/\/game\/game-/.test(u.pathname) && maybeShowPopup('played', u.href)) { e.preventDefault(); return; }
        if (session) save(); return;
      }
      if (maybeShowPopup('played', u.href) || maybeShowPopup('leave', u.href)) e.preventDefault();
      else if (session) save();
    }, true);
    /* 게임 안의 '게임 목록으로' 처럼 스크립트로 이동하는 경우도 한 번 붙잡아요 (지원하는 브라우저: Chrome · Edge) */
    if (window.navigation && navigation.addEventListener) {
      navigation.addEventListener('navigate', function (e) {
        if (allowNav || !e.cancelable || e.hashChange || e.downloadRequest || e.navigationType === 'reload' || e.navigationType === 'traverse') return;
        var u; try { u = new URL(e.destination.url); } catch (er) { return; }
        if (u.pathname === location.pathname) return;
        if (!isLeaving(u)) {
          if (/\/game\/game-/.test(u.pathname) && maybeShowPopup('played', u.href)) { e.preventDefault(); return; }
          if (session) save(); return;
        }
        if (maybeShowPopup('played', u.href) || maybeShowPopup('leave', u.href)) e.preventDefault();
        else { if (session) save(); stopCameras(); }
      });
    }
  }

  /* 브라우저 '뒤로' 버튼으로 나갈 때도 한 번 물어봐요 */
  var trapArmed = false;
  /* '분석 차트 볼까요?' 는 솔루션(검사 결과)을 받고 처음 끝낸 게임에서만 한 번 물어봐요.
     새로 검사해서 솔루션을 다시 받으면 그다음 첫 게임에서 다시 한 번 물어봐요.
     (솔루션을 받은 기록이 없으면 하루에 한 번) */
  function solutionKey() {
    try {
      var a = JSON.parse(localStorage.getItem('nms-today-char'));
      if (a && a.surveyAt) return 'survey-' + a.surveyAt;
      if (a && a.char) return 'sol-' + a.date + '-' + a.char;
    } catch (e) {}
    return 'day-' + today();
  }
  function firstGameAsked() {
    try { return localStorage.getItem('nms-first-game-asked') === solutionKey(); } catch (e) { return false; }
  }
  function markFirstGameAsked() {
    try { localStorage.setItem('nms-first-game-asked', solutionKey()); } catch (e) {}
  }

  function armBackTrap() {
    if (trapArmed || !session || visit.asked || firstGameAsked()) return;
    trapArmed = true;
    try { history.pushState({ nmsTrap: 1 }, '', location.href); } catch (e) { trapArmed = false; }
  }
  window.addEventListener('popstate', function () {
    if (!trapArmed) return;
    trapArmed = false;
    if (!maybeShowPopup('played', 'back')) { allowNav = true; history.back(); }
  });

  function startGameVisit() {
    if (!session || !pageGame) return;
    var g = ensureGame(pageGame.id);
    g.visits++; g.lastAt = Date.now();
    session.order.push({ game: pageGame.id, category: pageGame.category, at: Date.now() });
    if (session.order.length > 500) session.order.shift();
    if (session.categories.indexOf(pageGame.category) < 0) session.categories.push(pageGame.category);
    if (cam.streams.length) session.cam.used = true;
    lastMeaningful = Date.now() - cfg.engagedWindowMs;   // 들어오자마자 '플레이 중'으로 치지 않아요
    dirty = true;
  }


  /* ---------- 6. 다른 UI 와 겹치지 않게 ----------
     게이지(오른쪽 위)와 VIEW MY ANALYSIS 버튼이 게임의 버튼 · 안내 문구와 겹치면
     게임 쪽 요소를 옆(왼쪽)이나 아래로 살짝 옮겨요. 숨기거나 없애지는 않아요.
     큰 게임 화면(캔버스 · 전체 화면 레이어)은 건드리지 않아요. */
  function rectOf(n) { return n && n.getBoundingClientRect(); }
  function hit(a, b, m) { return a.left < b.right + m && a.right > b.left - m && a.top < b.bottom + m && a.bottom > b.top - m; }
  function protectedRects() {
    var out = [];
    if (el.gauge) {
      var g = rectOf(el.gauge), t = rectOf(el.toggle);
      out.push({ left: Math.min(g.left, t.left), right: Math.max(g.right, t.right), top: g.top, bottom: Math.max(g.bottom, t.bottom) });
    }
    var b = document.getElementById('nmsAnalysis'); if (b) out.push(rectOf(b));
    return out;
  }
  function resolveCollisions() {
    if (!el.hud) return;
    if (pageGame && CONFIG.keepLayout.indexOf(pageGame.id) >= 0) return;   // 원래 자리를 지키는 게임
    var guard = protectedRects(); if (!guard.length) return;
    var VW = innerWidth, VH = innerHeight, area = VW * VH;
    document.querySelectorAll('[data-nms-moved]').forEach(function (n) { n.style.translate = n.dataset.nmsOrig || ''; n.removeAttribute('data-nms-moved'); });
    var nodes = document.body.querySelectorAll('body *');
    var moved = [];
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.closest('.nms-ui') || n.closest('header.top') || n.closest('.game-start') || moved.some(function (m) { return m.contains(n); })) continue;
      var tag = n.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'CANVAS' || tag === 'VIDEO' || n instanceof SVGElement && tag !== 'svg') continue;
      if (n.closest && n.closest('.gx-tabpill,.gx-menu,.gx-menu-pop,.gx-lvpop,.gx-progress')) continue;   // 통일 UI 는 자리가 정해져 있어요
      var r = n.getBoundingClientRect();
      if (!r.width || !r.height || r.width * r.height > area * 0.12) continue;
      var g = guard.find(function (q) { return hit(r, q, 8); });
      if (!g) continue;
      var cs = getComputedStyle(n);
      if (cs.visibility === 'hidden' || +cs.opacity === 0 || cs.display === 'none') continue;
      if (cs.position !== 'absolute' && cs.position !== 'fixed' && cs.position !== 'sticky') continue;
      if (!n.textContent.trim() && !/^(BUTTON|A|INPUT|SELECT|IMG|svg)$/.test(tag) && !n.querySelector('button,a,input,img,svg')) continue;
      // 왼쪽으로 비켜 줄 수 있으면 왼쪽, 아니면 아래로
      var dx = r.right - (g.left - 14), dy = (g.bottom + 14) - r.top;
      var orig = n.style.translate || '';
      n.dataset.nmsOrig = orig;
      if (r.left - dx >= 8 && dx < VW * 0.5) n.style.translate = (-dx) + 'px 0px';
      else if (r.bottom + dy <= VH - 8) n.style.translate = '0px ' + dy + 'px';
      else continue;
      n.setAttribute('data-nms-moved', '1');
      moved.push(n);
    }
  }
  /* VIEW MY ANALYSIS 버튼: 왼쪽 아래 → 왼쪽 위 순서로 비어 있는 곳에 둬요 */
  function placeAnalysis() {
    var b = document.getElementById('nmsAnalysis'); if (!b) return;
    var top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nms-top')) || 0;
    // 왼쪽 위에서 비어 있는 곳 (겹치는 게 있으면 한 칸씩 아래로) — 모든 게임 같은 자리
    var hdr = document.querySelector('body > header.top, body > header.snav'), hb = hdr && hdr.getClientRects().length ? hdr.getBoundingClientRect().bottom : top;
    var y0 = Math.max(hb, 0) + 14, L = innerWidth <= 600 ? 12 : 20;
    var spots = [0, 1, 2, 3, 4].map(function (k) { return { left: L, top: y0 + k * 60 }; });
    var best = spots[0], bestScore = Infinity;
    spots.forEach(function (s) {
      b.style.left = s.left + 'px'; b.style.top = s.top != null ? s.top + 'px' : 'auto'; b.style.bottom = s.bottom != null ? s.bottom + 'px' : 'auto';
      var r = b.getBoundingClientRect(), cover = 0;
      var pts = [[r.left + 6, r.top + 6], [r.right - 6, r.top + 6], [r.left + 6, r.bottom - 6], [r.right - 6, r.bottom - 6], [(r.left + r.right) / 2, (r.top + r.bottom) / 2]];
      b.style.visibility = 'hidden';
      pts.forEach(function (p) {
        var under = document.elementFromPoint(p[0], p[1]);
        if (under && !under.closest('.nms-ui') && under.tagName !== 'CANVAS' && under.tagName !== 'BODY' && under.tagName !== 'HTML' && under.tagName !== 'MAIN') {
          var ur = under.getBoundingClientRect();
          if (ur.width * ur.height < innerWidth * innerHeight * 0.3) cover++;
        }
      });
      b.style.visibility = '';
      if (cover < bestScore) { bestScore = cover; best = s; }
    });
    b.style.left = best.left + 'px'; b.style.top = best.top != null ? best.top + 'px' : 'auto'; b.style.bottom = best.bottom != null ? best.bottom + 'px' : 'auto';
  }


  /* ---------- 7. 분석용 데이터 ---------- */
  function buildReport(s) {
    s = s || session;
    if (!s) return null;
    var games = Object.keys(s.games).map(function (k) { return s.games[k]; });
    var played = games.filter(function (g) { return g.played; });
    var I = s.interaction, T = s.time;
    var minutes = Math.max(T.totalMs / 60000, 1 / 60);
    var report = {
      version: 1, reliefPerPoint: CONFIG.reliefPerPoint,
      sessionId: s.id, date: s.date,
      timestamps: { start: s.startedAt, end: s.endedAt || s.updatedAt, generated: Date.now() },
      stress: {
        initial: s.initialScore, current: Math.round(s.score * 100) / 100, final: s.finalScore != null ? s.finalScore : Math.round(s.score * 100) / 100,
        change: Math.round((s.initialScore - s.score) * 100) / 100,
        history: s.history,
        timeAtLevelSec: s.levelTime
      },
      categories: s.categories.slice(),
      gamesPlayed: played.length,
      gamesSelected: games.map(function (g) { return g.id; }),
      games: games.map(function (g) {
        return { id: g.id, name: g.name, category: g.category, character: g.character, visits: g.visits, durationMs: g.totalMs, activeMs: g.activeMs,
          inactiveMs: g.inactiveMs, completed: g.completed, played: g.played, progressEvents: g.progress, clicks: g.clicks, touches: g.touches, keys: g.keys,
          dragDistancePx: Math.round(g.dragDist), relief: Math.round(g.relief), camMovingSec: Math.round(g.camMovingSec), firstAt: g.firstAt, lastAt: g.lastAt };
      }),
      gamesCompleted: games.filter(function (g) { return g.completed; }).length,
      sequence: s.order,
      time: { totalMs: T.totalMs, activeMs: T.activeMs, inactiveMs: T.inactiveMs },
      interaction: {
        clicks: I.clicks, touches: I.touches, keys: I.keys,
        moveDistancePx: Math.round(I.moveDist), dragDistancePx: Math.round(I.dragDist),
        avgMoveSpeedPxPerSec: I.moveMs ? Math.round(I.moveDist / (I.moveMs / 1000)) : 0,
        perMinute: Math.round((I.clicks + I.touches + I.keys) / minutes * 10) / 10,
        intervals: { count: I.intervals.count, avgMs: I.intervals.count ? Math.round(I.intervals.sumMs / I.intervals.count) : null, minMs: I.intervals.minMs, maxMs: I.intervals.maxMs },
        inactivePeriods: I.inactivePeriods
      },
      webcam: s.cam.used ? {
        used: true, sampledSec: s.cam.sampledSec, movingSec: Math.round(s.cam.movingSec),
        frequencyPerMin: s.cam.sampledSec ? Math.round(s.cam.bursts / (s.cam.sampledSec / 60) * 10) / 10 : 0,
        intensityAvg: s.cam.sampledSec ? Math.round(s.cam.intensitySum / (s.cam.sampledSec * 5) * 1000) / 1000 : 0,
        intensityMax: Math.round(s.cam.intensityMax * 1000) / 1000,
        range: s.cam.range, activity: s.cam.movingSec > 120 ? 'high' : s.cam.movingSec > 30 ? 'medium' : 'low'
      } : { used: false },
      characters: Object.keys(s.characters).map(function (k) { return { id: k, name: GAUGE_CHARACTERS[k] && GAUGE_CHARACTERS[k].name, progress: s.characters[k].progress, lastGame: s.characters[k].game }; }),
      todayCharacter: s.character ? { id: s.character, name: GAUGE_CHARACTERS[s.character] && GAUGE_CHARACTERS[s.character].name } : null,
      characterProgress: Math.round((1 - s.score / 10) * 1000) / 1000,
      note: '스스로 고른 점수와 플레이 활동으로 추정한 휴식 지표이며, 의학적인 측정값이 아닙니다.'
    };
    return report;
  }
  function finalizeForAnalysis() {
    if (!session) return null;
    session.finalScore = Math.round(session.score * 100) / 100;
    session.endedAt = Date.now();
    save();
    var r = buildReport(session);
    try {
      localStorage.setItem(REPORT_KEY, JSON.stringify(r));
      var all = JSON.parse(localStorage.getItem('nms-reports') || '{}');
      all[r.date] = r; localStorage.setItem('nms-reports', JSON.stringify(all));
    } catch (e) {}
    return r;
  }


  /* ---------- 공개 API ---------- */
  window.NMS = {
    config: CONFIG, game: pageGame,
    getSession: function () { return session; },
    getStore: function () { return loadStore(); },
    track: function (type, weight) {
      if (!session || !pageGame) return;
      var g = ensureGame(pageGame.id);
      if (type === 'complete') {
        g.completions = (g.completions || 0) + 1;
        relieve(weight || (g.completed ? cfg.trackUnits.complete / 2 : cfg.trackUnits.complete), 'complete');
        g.completed = true; visit.completed = true;
        markPlayed(g);
        setTimeout(function () { maybeShowPopup('played'); }, cfg.endPopupDelayMs);   // 한 판이 끝나면 '여기까지 할까요?'
      }
      else { g.progress++; relieve(weight || cfg.trackUnits.progress, 'progress'); }
      meaningful('event'); markPlayed(g); save(); emit();
    },
    onChange: function (f) { listeners.push(f); },
    buildReport: buildReport, finalizeForAnalysis: finalizeForAnalysis,
    url: url,
    // 메뉴의 '나의 분석 차트 보러가기' : 한 번 더 묻고(여기까지 할까요?) → 분석 로딩 화면 → 차트. 물을 수 없으면 바로 로딩 화면으로
    askAnalysis: function () { var shown = false; try { shown = maybeShowPopup('button'); } catch (e) {} if (!shown) openAnalysis(); },
    openAnalysis: openAnalysis,
    allowLeave: function () { allowNav = true; if (session) save(); }   // 로그인하러 구글 화면에 갈 때 (js/auth.js) — '여기까지 할까요?' 로 막지 않아요
  };


  /* ---------- 시작 ---------- */
  if (!pageGame) return;                       // 게임 화면이 아니면 데이터만 제공해요 (게이지 없음)
  bindTracking();
  bindLeave();
  function boot() {
    document.documentElement.classList.add('nms-on');
    document.documentElement.setAttribute('data-nms-game', pageGame.id);
    if (session && !session.character) { session.character = assignedChar() || pageGame.character; dirty = true; }
    buildHUD();
    watchCompletion();
    var sv = surveyToday();
    if (!session && sv) { session = newSession(sv.level); session.surveyAt = sv.at; startGameVisit(); save(); }   // 오늘 검사한 점수로 바로 시작
    else if (!session) askInitial();
    else { syncSurvey(); startGameVisit(); }
    shown.score = null; render(); updateAnalysisButton();
    setInterval(function () { tick(); render(); }, 1000);
    setInterval(function () { if (dirty) save(); }, CONFIG.saveEveryMs || 3000);
    var runs = 0;
    var fix = function () { placeHUD(); resolveCollisions(); placeAnalysis(); };
    var iv = setInterval(function () { fix(); if (++runs > 12) { clearInterval(iv); setInterval(fix, 4000); } }, 1000);
    window.addEventListener('resize', function () { clearTimeout(fix.t); fix.t = setTimeout(fix, 150); });
    window.addEventListener('pagehide', function () { save(); stopCameras(); });
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') save(); lastTick = Date.now(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
