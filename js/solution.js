/* =============================================================
   SUNPLEWE — SOLUTION (solution.html 전용)
   스트레스 분석 결과(01~04) · 추천 해소 유형 · 게임으로 가는 버튼
   어떤 결과를 보여 줄지는 js/site.js 의 SiteResult.current() 가 정해요.
   (주소 ?type=… → ANALYZE 설문 결과 → CHART 의 가장 최근 기록 순서)
   결과 문구는 js/data.js 의 RESULT_TYPES 에서 고쳐요.
   ============================================================= */
'use strict';

const LEVEL_WORD = { low: '낮은편', mod: '보통', high: '높은편', vhigh: '매우 높은편' };
let currentResult = null;
function renderResult({ type = 'smash', name = USER.name, score = null, assign = false, surveyAt = null } = {}) {
  type = RESULT_ALIAS[type] || type;
  const T = RESULT_TYPES[type], S = STRESS_TYPES[type];
  if (!T || !S) { console.error(`[result] 알 수 없는 유형: "${type}" — 사용 가능: ${Object.keys(RESULT_TYPES).join(', ')}`); return; }
  currentResult = { type, name, score };
  saveGamePrefs({ type, score, assign, surveyAt });   // [GAME 이식] 추천 유형 · 오늘의 캐릭터 저장 (js/site.js)
  const fill = str => String(str || '').replaceAll('{name}', name);
  $('#arName').textContent = name;
  $('#arType').textContent = S.ko;
  const gif = ASSETS.resultGif[type], img = $('#arGif');
  $('#arHeroChar').classList.toggle('no-gif', !gif);
  if (gif) { img.src = gif; img.alt = `${S.ko} ${CHARACTERS[S.char].name}`; } else img.removeAttribute('src');
  document.querySelectorAll('.ar-item').forEach(el => {
    const d = T.details[el.dataset.key];
    let title = d.title;
    if (el.dataset.key === 'level' && score !== null && score !== undefined && !isNaN(score)) title = `${fmt(score)} / 10 - ${LEVEL_WORD[riskLevel(score).key]}`;
    el.querySelector('h4').textContent = fill(title);
    el.querySelector('p').textContent = fill(d.body);
  });
  $('#arRecName').textContent = S.release;
  $('#arRecTitle').textContent = T.rec.title;
  $('#arRecLead').textContent = T.rec.lead;
  $('#arRecBody').textContent = T.rec.body;
  $('#arCtaText').textContent = T.rec.cta;
  const bubImg = ASSETS.bubbles[type];
  $('#arBubble').innerHTML = bubImg ? `<img src="${bubImg}" alt="${(T.rec.bubble || '').replace(/\n/g, ' ')}">` : '';
  $('#arCta').href = T.rec.href || '#';
  window.__RESULT = { kind: S.char, gif: !!gif };
  window.dispatchEvent(new CustomEvent('result:type', { detail: window.__RESULT }));
}
$('#arCta').addEventListener('click', e => {
  const T = currentResult && RESULT_TYPES[currentResult.type];
  if (!T || !T.rec.href) { e.preventDefault(); location.href = 'game.html'; }   // 이동할 주소는 js/data.js 의 RESULT_TYPES → rec.href
});
window.SUNPLEWE_RESULT = { render: renderResult, TYPES: RESULT_TYPES };
/* 스크롤 등장 */
const arIO = new IntersectionObserver(entries => {
  for (const en of entries) {
    if (!en.isIntersecting) continue;
    const el = en.target, d = +(el.dataset.delay || 0);
    el.style.transitionDelay = d ? d + 'ms' : '';
    el.classList.add('in'); arIO.unobserve(el);
  }
}, { threshold: 0.18, rootMargin: '0px 0px -6% 0px' });
document.querySelectorAll('.ar-reveal').forEach(el => arIO.observe(el));
const arRecIO = new IntersectionObserver(entries => {
  if (!entries.some(e => e.isIntersecting)) return;
  document.querySelectorAll('.ar-char, .ar-bubble').forEach(el => el.classList.add('in'));
  arRecIO.disconnect();
}, { threshold: 0.12 });
arRecIO.observe($('#arRec'));

/* ---------- 시작: 보여 줄 결과 그리기 ---------- */
renderResult(SiteResult.current());
/* 3D가 로드되지 않으면 2D 대체 캐릭터 표시 */
setTimeout(() => { if (!window.__3D_READY) document.documentElement.classList.add('no-3d'); }, 7000);
