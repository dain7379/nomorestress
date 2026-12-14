/* =============================================================
   게임 기록 → CHART 연결
   -------------------------------------------------------------
   게임에서 모은 하루 기록(localStorage 'nms-reports', js/nms-stress.js 가 저장)을
   CHART 화면이 쓰는 기록 모양으로 바꿔서 DataService 에 넣어요.
   그러면 캘린더 · BEFORE/AFTER · 해소 방식 · 해소 기록에 오늘 플레이한 게임 결과가 그대로 나와요.
   index · analyze · solution · chart.html 에서 js/data.js 다음, js/site.js 앞에 불러와요.
   - 검사만 한 날도 기록이 돼요 (검사 점수 · 유형 · 스트레스 영역). 날짜별 검사 결과는 localStorage 'nms-surveys'
     (js/auth.js 8번 구역이 저장 · 로그인하면 서버에도 저장)
   - 예시 기록은 없어요. 검사도 게임도 하지 않은 날은 비어 있어요.
   ============================================================= */
(function () {
  'use strict';
  if (typeof DataService === 'undefined' || !DataService.put) return;
  var reports = {};
  try { reports = JSON.parse(localStorage.getItem('nms-reports') || '{}') || {}; } catch (e) {}
  // 분석 버튼을 누르지 않고 CHART 로 와도, 게임 기록을 바로 반영해요 (가장 최신 기록 사용)
  try {
    if (window.NMS && NMS.getStore) {
      var days = NMS.getStore().days || {};
      Object.keys(days).forEach(function (d) { var r = NMS.buildReport(days[d]); if (r) reports[d] = r; });
    }
  } catch (e) {}
  // 날짜별 검사 결과 { '2026-12-14': { level, stressZones, type, doneAt, ... } }
  var surveys = {};
  try { surveys = JSON.parse(localStorage.getItem('nms-surveys') || '{}') || {}; } catch (e) {}
  try {   // 오늘 마친 검사는 바로 반영 (아직 'nms-surveys' 에 안 들어갔어도)
    var cur = JSON.parse(localStorage.getItem('nms-survey-v1')), res = JSON.parse(localStorage.getItem('nms-survey-result'));
    if (cur && cur.doneAt && cur.level != null) {
      var cd = new Date(cur.doneAt), ck = cd.getFullYear() + '-' + pad2(cd.getMonth() + 1) + '-' + pad2(cd.getDate());
      surveys[ck] = Object.assign({}, surveys[ck], cur, res && res.type ? { type: res.type } : {});
    }
  } catch (e) {}
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  var survey = null;   // 지금 계산 중인 날짜의 검사 결과
  var todayChar = null;
  try { todayChar = JSON.parse(localStorage.getItem('nms-today-char')); } catch (e) {}

  var CAT_STYPE = { SMASH: 'smash', SENSORY: 'sensory', ENJOY: 'enjoy', RESTORE: 'restore' };
  var CAT_DESC = {
    SMASH: '마음껏 부수고 터뜨리며 쌓인 화를 밖으로 내보냈어요.',
    SENSORY: '손끝 감각에 집중하며 마음을 가라앉혔어요.',
    ENJOY: '즐거운 놀이로 기분을 바꿨어요.',
    RESTORE: '천천히 쉬며 몸과 마음을 회복했어요.'
  };
  var ZONE = { relationships: 'relation', relation: 'relation', work: 'work', self: 'self', career: 'career', money: 'etc', health: 'etc', etc: 'etc' };
  var round1 = function (n) { return Math.round(n * 10) / 10; };
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };

  function stateOf(score, drop) {
    if (drop >= 3) return ['release', '후련함'];
    if (score <= 3) return ['calm', '안정'];
    if (score <= 6) return ['stuffy', '답답함'];
    if (score <= 8) return ['tired', '지침'];
    return ['heavy', '무거움'];
  }
  function typesFromSurvey(old) {
    var z = survey && survey.stressZones, out = {}, sum = 0, k;
    if (z) for (k in z) { var key = ZONE[k]; if (key && +z[k] > 0) { out[key] = (out[key] || 0) + (+z[k]); sum += +z[k]; } }
    if (sum > 0) { for (k in out) out[k] = Math.max(1, Math.round(out[k] / sum * 100)); return out; }
    return old && old.types ? old.types : { etc: 100 };
  }

  Object.keys(reports).forEach(function (date) {
    var r = reports[date];
    survey = surveys[date] || null;
    if (!r || !r.games || !r.games.length || !r.stress) return;
    var per = r.reliefPerPoint || 150;
    var games = r.games.filter(function (g) { return g.played || g.relief > 0; });
    if (!games.length) return;
    var old = DataService.getRecord(date);
    var before = round1(r.stress.initial), after = round1(r.stress.final);

    // 해소 방식: 카테고리별로 얼마나 풀었는지 (가장 많이 푼 방식 = 100)
    var byCat = {}, maxCat = 0;
    games.forEach(function (g) { byCat[g.category] = (byCat[g.category] || 0) + (g.relief || 0); });
    Object.keys(byCat).forEach(function (c) { maxCat = Math.max(maxCat, byCat[c]); });
    var methods = {};
    METHOD_ORDER.forEach(function (m) { methods[m] = byCat[m] && maxCat ? Math.max(5, Math.round(byCat[m] / maxCat * 95)) : 0; });

    // 해소 기록: 플레이한 게임마다 한 줄 (줄어든 점수 = 그 게임에서 쌓은 휴식 점수)
    var drop = Math.max(0, before - after), sumRelief = games.reduce(function (s, g) { return s + (g.relief || 0); }, 0) || 1;
    var activities = games.slice().sort(function (a, b) { return (a.firstAt || 0) - (b.firstAt || 0); }).map(function (g) {
      var id = 'game-' + g.id;
      var mins = Math.max(1, Math.round((g.durationMs || 0) / 60000));
      ACTIVITY_INFO[id] = {
        name: g.name, method: g.category,
        desc: CAT_DESC[g.category] + ' ' + mins + '분 동안 플레이' + (g.completed ? '하고 끝까지 완료했어요.' : '했어요.')
      };
      var t = g.firstAt ? new Date(g.firstAt) : null;
      return { id: id, effect: round1(drop * (g.relief || 0) / sumRelief), time: t ? pad(t.getHours()) + ':' + pad(t.getMinutes()) : '--:--' };
    });

    // 스트레스 유형: 오늘 배정받은 유형 → 기존 기록 → 최근 분석 결과(SOLUTION) → 가장 많이 푼 카테고리
    var recType = null; try { recType = CAT_STYPE[localStorage.getItem('nms-rec-type')]; } catch (e) {}
    var stype = (todayChar && todayChar.date === date && todayChar.type) || (survey && survey.type) || (old && old.stype) || recType;
    if (!STRESS_TYPES[stype]) {
      var top = Object.keys(byCat).sort(function (a, b) { return byCat[b] - byCat[a]; })[0];
      stype = CAT_STYPE[top] || 'smash';
    }
    var st = stateOf(before, drop);
    DataService.put({
      date: date, score: before, state: st[0], mood: st[1], stype: stype,
      types: typesFromSurvey(old), before: before, after: after, methods: methods, activities: activities,
      fromGames: true, games: r      // 원본 게임 분석 데이터 (나중에 차트를 더 그릴 때 사용)
    });
  });

  // 검사만 하고 게임은 하지 않은 날: 검사 점수 · 유형 · 스트레스 영역만 보여요 (해소 기록은 비어 있어요)
  Object.keys(surveys).forEach(function (date) {
    survey = surveys[date];
    if (!survey || survey.level == null || DataService.getRecord(date)) return;
    var score = round1(+survey.level), st = stateOf(score, 0);
    var type = RESULT_ALIAS && RESULT_ALIAS[survey.type] || survey.type;
    var methods = {}; METHOD_ORDER.forEach(function (m) { methods[m] = 0; });
    DataService.put({
      date: date, score: score, state: st[0], mood: st[1], stype: STRESS_TYPES[type] ? type : 'smash',
      types: typesFromSurvey(null), before: score, after: score, methods: methods, activities: [],
      fromSurvey: true
    });
  });
})();
