/* =============================================================
   SUNPLEWE — 공통 스크립트 (index · analyze · solution · chart 네 페이지가 같이 써요)
   -------------------------------------------------------------
   js/data.js 다음, 페이지 전용 스크립트(home.js · chart.js · solution.js · analyze.js) 앞에 불러와요.

   목차
   1. 작은 도우미 (선택자 · 날짜 · 숫자 형식 · 단계 계산)
   2. 설문 결과 저장 / 불러오기  ← ANALYZE → SOLUTION 으로 결과를 넘겨줘요
   3. 게임 화면이 쓰는 값 저장 (추천 유형 · 오늘의 캐릭터)
   ============================================================= */
'use strict';

/* ---------- 1. 작은 도우미 ---------- */
const $ = (s, el = document) => el.querySelector(s);
const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
const DOW_EN = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const DOW_KO = ['일', '월', '화', '수', '목', '금', '토'];
const rem = v => v * parseFloat(getComputedStyle(document.documentElement).fontSize);

const TODAY = new Date();
const TODAY_KEY = toKey(TODAY);

const calLevel = s => CALENDAR_LEVELS.find(l => s <= l.max).key;
const riskLevel = s => RISK_LEVELS.find(l => s <= l.max);
const hasBatchim = w => { const c = w.charCodeAt(w.length - 1); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0; };
const josa = (w, a, b) => w + (hasBatchim(w) ? a : b);
const fmt = v => { const r = Math.round(v * 10) / 10; return Number.isInteger(r) ? String(r) : r.toFixed(1); };   // 10점 만점 · 소수점 한 자리
const avg = arr => arr.length ? arr.reduce((s, r) => s + r.score, 0) / arr.length : null;


/* ---------- 2. 설문 결과 저장 / 불러오기 ----------
   ANALYZE 에서 '검사결과 확인하러가기'를 누르면 결과를 localStorage 'nms-survey-result' 에 저장하고
   solution.html 로 이동해요. SOLUTION 은 이 값을 읽어서 화면을 그려요.
   어떤 결과를 보여 줄지 정하는 순서:
     ① 주소의 ?type=sensory&name=홍길동&score=6.5   (테스트용)
     ② 저장된 설문 결과
     ③ CHART 의 오늘 기록
     ④ 셋 다 없으면 { empty: true } → SOLUTION 은 '아직 검사하지 않았어요' 화면  */
const SURVEY_RESULT_KEY = 'nms-survey-result';
/* 검사 결과는 검사한 날에만 보여요. 날짜가 바뀌면 검사 답변과 결과를 지워서 처음 상태로 돌아가요.
   (지난 날의 결과는 CHART 에 그대로 남아 있어요) */
const surveyDay = a => a && (a.day || (a.doneAt ? toKey(new Date(a.doneAt)) : null));
(function resetOldSurvey() {
  try {
    const a = JSON.parse(localStorage.getItem('nms-survey-v1'));
    const r = JSON.parse(localStorage.getItem(SURVEY_RESULT_KEY));
    if (a && surveyDay(a) !== TODAY_KEY) {
      // 지우기 전에, 마친 검사라면 그날 기록(CHART 용 'nms-surveys')에 남겨 둬요
      if (a.doneAt && a.level != null) {
        const day = surveyDay(a), all = JSON.parse(localStorage.getItem('nms-surveys') || '{}') || {};
        if (!all[day]) {
          all[day] = Object.assign({}, a, { day }, r && r.type && r.surveyAt && toKey(new Date(r.surveyAt)) === day ? { type: r.type, result: r } : {});
          localStorage.setItem('nms-surveys', JSON.stringify(all));
        }
      }
      localStorage.removeItem('nms-survey-v1');
    }
    if (r && (!r.surveyAt || toKey(new Date(r.surveyAt)) !== TODAY_KEY)) localStorage.removeItem(SURVEY_RESULT_KEY);
  } catch (e) {}
})();
const SiteResult = {
  save(r) { try { localStorage.setItem(SURVEY_RESULT_KEY, JSON.stringify(r)); } catch (e) {} },
  load() { try { return JSON.parse(localStorage.getItem(SURVEY_RESULT_KEY)); } catch (e) { return null; } },
  clear() { try { localStorage.removeItem(SURVEY_RESULT_KEY); } catch (e) {} },
  /* 지금 보여 줄 결과 → { type, name, score, assign, surveyAt } */
  current() {
    const q = new URLSearchParams(location.search);
    if (q.get('type')) return {
      type: q.get('type'), name: q.get('name') || USER.name,
      score: q.get('score') !== null ? Number(q.get('score')) : null, assign: false
    };
    const saved = this.load();
    if (saved && saved.type) return { type: saved.type, name: saved.name || USER.name, score: saved.score, assign: true, surveyAt: saved.surveyAt || null };
    const latestKey = DataService.latestUntil(TODAY_KEY) === TODAY_KEY ? TODAY_KEY : null;   // 오늘 기록만 (지난 날 결과는 보여 주지 않아요)
    const latest = DataService.getRecord(latestKey || '');
    if (!latest) return { empty: true };   // 오늘 검사도 기록도 없음 → SOLUTION 은 '아직 검사하지 않았어요' 화면
    return {
      type: latest.stype, name: USER.name, score: latest.score,
      assign: latest && !latest.fromGames && latestKey === TODAY_KEY ? 'ifEmpty' : false   // 오늘 기록이 있으면 오늘의 캐릭터로
    };
  }
};


/* ---------- 3. 게임 화면이 쓰는 값 저장 ----------
   - 'nms-rec-type'   : GAME 목록이 추천 유형(SMASH 등)을 먼저 보여 줘요
   - 'nms-today-char' : 게임 화면의 스트레스 게이지가 하루 동안 이 캐릭터를 보여 줘요
   assign = true      : 설문을 마쳐 결과를 받았을 때 → 오늘의 캐릭터를 새로 배정
   assign = 'ifEmpty' : 오늘 배정이 아직 없을 때만 배정
   예전 한 페이지 시절처럼, 네 페이지 중 어디를 열어도 한 번씩 맞춰 둬요. */
function saveGamePrefs({ type, score = null, assign = false, surveyAt = null } = {}) {
  type = RESULT_ALIAS[type] || type;
  const S = STRESS_TYPES[type];
  if (!S) return;
  try { localStorage.setItem('nms-rec-type', S.release); } catch (e) {}
  try {
    const GAUGE_CHAR = { punchy: 'pangchi', cozy: 'kozi', dopi: 'dopi', holly: 'molly' };
    const d = new Date(), p = n => (n < 10 ? '0' : '') + n;
    const today = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
    let had = null; try { had = JSON.parse(localStorage.getItem('nms-today-char')); } catch (e) {}
    if (GAUGE_CHAR[S.char] && (assign === true || (assign === 'ifEmpty' && !(had && had.date === today))))
      localStorage.setItem('nms-today-char', JSON.stringify({
        date: today, char: GAUGE_CHAR[S.char], type,
        level: assign === true ? score : (had && had.level),
        surveyAt: assign === true ? surveyAt : (had && had.surveyAt)
      }));
  } catch (e) {}
}
saveGamePrefs(SiteResult.current());
