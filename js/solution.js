/* =============================================================
   SUNPLEWE — SOLUTION (solution.html 전용)
   히어로(점수 단계별 캐릭터) · 상세 분석 카드 3장(가로 스크롤) · 추천 해소 유형 · 게임으로 가는 버튼
   어떤 결과를 보여 줄지는 js/site.js 의 SiteResult.current() 가 정해요.
   (주소 ?type=… → ANALYZE 설문 결과 → CHART 의 가장 최근 기록 순서)
   결과 문구는 js/data.js 의 RESULT_TYPES, 이미지 경로는 ASSETS.charStages · ASSETS.resultBg 에서 고쳐요.
   유형별 색은 css/solution.css 의 [data-type="…"] 에서 고쳐요.
   ============================================================= */
'use strict';

/* STRESS LEVEL 카드의 큰 제목 (RISK_LEVELS 단계별) */
const LEVEL_HEADLINE = {
  low:   '마음이\n가벼운 편이에요',
  mod:   '스트레스가\n조금 쌓였어요',
  high:  '스트레스가\n쌓이고 있어요',
  vhigh: '스트레스가\n가득 찼어요'
};

/* 점수(0~10) → 캐릭터 단계 (1 = 스트레스 가장 높음 … 6 = 스트레스 없음)
   0~1 → 6 · 2~3 → 5 · 4~5 → 4 · 6~7 → 3 · 8~9 → 2 · 10 → 1 */
const stageFor = score => Math.min(6, Math.max(1, 6 - Math.floor(score * 6 / (SCORE_MAX + 1))));
const stageImg = (kind, n) => (ASSETS.charStages[kind] || '').replace('{n}', n);

/* 긴 제목을 두 줄로 (가운데와 가장 가까운 띄어쓰기에서 줄바꿈) — '걱정 · 불안 · 답답함 · 긴장' 은 ' · ' 기준 */
function twoLines(str) {
  if (str.includes('\n')) return str;
  const parts = str.split(' · ');
  if (parts.length > 1) { const h = Math.ceil(parts.length / 2); return parts.slice(0, h).join(' · ') + '\n' + parts.slice(h).join(' · '); }
  const mid = str.length / 2; let best = -1;
  for (let i = 0; i < str.length; i++) if (str[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
  return best < 0 ? str : str.slice(0, best) + '\n' + str.slice(best + 1);
}

/* STRESS LEVEL 원형 게이지 (10칸) — 연두 = 남은 여유, 보라 = 쌓인 스트레스, 흰 점 = 경계 */
function drawGauge(svg, score) {
  const C = 200, R = 172, W = 44, GAP = 3.2;   // 각도 단위 간격
  const free = (SCORE_MAX - score) / SCORE_MAX * 360;   // 12시 방향부터 시계 방향으로 연두
  const pt = (deg, r) => { const a = (deg - 90) * Math.PI / 180; return [C + r * Math.cos(a), C + r * Math.sin(a)]; };
  const arc = (a0, a1) => {
    const ro = R + W / 2, ri = R - W / 2, big = a1 - a0 > 180 ? 1 : 0;
    const [x0, y0] = pt(a0, ro), [x1, y1] = pt(a1, ro), [x2, y2] = pt(a1, ri), [x3, y3] = pt(a0, ri);
    return `M${x0} ${y0}A${ro} ${ro} 0 ${big} 1 ${x1} ${y1}L${x2} ${y2}A${ri} ${ri} 0 ${big} 0 ${x3} ${y3}Z`;
  };
  let html = '';
  for (let i = 0; i < 10; i++) {
    const a0 = i * 36 + GAP / 2, a1 = (i + 1) * 36 - GAP / 2;
    if (free >= a1) html += `<path class="g-free" d="${arc(a0, a1)}"/>`;
    else if (free <= a0) html += `<path class="g-load" d="${arc(a0, a1)}"/>`;
    else html += `<path class="g-free" d="${arc(a0, free)}"/><path class="g-load" d="${arc(free, a1)}"/>`;
  }
  if (free > 0 && free < 360) { const [dx, dy] = pt(free, R); html += `<circle class="g-dot" cx="${dx}" cy="${dy}" r="${W / 2 + 2}"/>`; }
  svg.innerHTML = html;
}

let currentResult = null;
function renderResult({ type = 'smash', name = USER.name, score = null, assign = false, surveyAt = null } = {}) {
  type = RESULT_ALIAS[type] || type;
  const T = RESULT_TYPES[type], S = STRESS_TYPES[type];
  if (!T || !S) { console.error(`[result] 알 수 없는 유형: "${type}" — 사용 가능: ${Object.keys(RESULT_TYPES).join(', ')}`); return; }
  // 점수가 없으면 유형 기본 문구의 숫자(예: '7 / 10 - 높은편')를 사용
  const hasScore = score !== null && score !== undefined && !isNaN(score);
  const lv = hasScore ? Math.min(SCORE_MAX, Math.max(0, Number(score))) : (parseFloat(T.details.level.title) || 5);
  currentResult = { type, name, score };
  saveGamePrefs({ type, score, assign, surveyAt });   // [GAME 이식] 추천 유형 · 오늘의 캐릭터 저장 (js/site.js)
  const fill = str => String(str || '').replaceAll('{name}', name);
  const kind = S.char, stage = stageFor(lv), charName = CHARACTERS[kind].name;

  // 유형별 테마 (배경 · 색)
  const root = $('#solution');
  root.dataset.type = type;
  // 절대 주소로 넣어야 CSS(var) 안에서도 경로가 맞아요
  if (ASSETS.resultBg[type]) root.style.setProperty('--ar-bg', `url("${new URL(ASSETS.resultBg[type], location.href).href}")`);

  // 히어로
  $('#arName').textContent = name;
  $('#arType').textContent = S.ko;
  $('#arTypeDesc').textContent = fill(T.details.type.body);
  const hero = $('#arHeroImg');
  hero.src = stageImg(kind, stage); hero.alt = `${S.ko} ${charName}`;
  $('#arBubbleText').textContent = T.rec.bubble || '';
  $('#arBubble').hidden = !T.rec.bubble;

  // 상세 분석 카드
  const card = key => $(`.ar-slide[data-key="${key}"]`);
  const lvKey = riskLevel(lv).key;
  $('#arLevelScore').textContent = `${fmt(lv)}/${SCORE_MAX}`;
  card('level').querySelector('.ar-card-title').textContent = LEVEL_HEADLINE[lvKey];
  card('level').querySelector('.ar-card-body').textContent = fill(T.details.level.body);
  drawGauge($('#arGauge'), lv);
  const gImg = $('#arGaugeImg'); gImg.src = stageImg(kind, stage); gImg.alt = `스트레스 ${fmt(lv)}점의 ${charName}`;
  // 02 = 스트레스가 풀린 모습(3D relax · 대체 이미지 6단계) / 03 = 스트레스 상태(3D stress + 구름 · 대체 이미지 1단계)
  [['emotion', 6], ['behavior', 1]].forEach(([k, n]) => {
    card(k).querySelector('.ar-card-title').textContent = twoLines(fill(T.details[k].title));
    card(k).querySelector('.ar-card-body').textContent = fill(T.details[k].body);
    card(k).querySelector('.ar-card-art').style.setProperty('--fallback', `url("${stageImg(kind, n)}")`);
  });

  // 추천 해소 유형
  $('#arRecName').textContent = S.release;
  $('#arRecTitle').textContent = T.rec.title;
  $('#arRecLead').textContent = T.rec.lead.replace(/ 등 /, ' 등\n');   // '슬라임, 키캡, 팝잇 등' 다음에서 줄바꿈
  $('#arRecBody').textContent = T.rec.body;
  $('#arCtaText').textContent = T.rec.cta;
  $('#arCta').href = T.rec.href || '#';

  window.__RESULT = { kind, stage };
  window.dispatchEvent(new CustomEvent('result:type', { detail: window.__RESULT }));
}
$('#arCta').addEventListener('click', e => {
  const T = currentResult && RESULT_TYPES[currentResult.type];
  if (!T || !T.rec.href) { e.preventDefault(); location.href = 'game.html'; }   // 이동할 주소는 js/data.js 의 RESULT_TYPES → rec.href
});
window.SUNPLEWE_RESULT = { render: renderResult, TYPES: RESULT_TYPES };

/* ---------- 상세 분석 : 가로 스크롤 카드 ---------- */
(() => {
  const track = $('#arTrack'), slides = [...track.children], dots = [...$('#arDots').children];
  let cur = 0;
  const go = i => { const s = slides[i]; track.scrollTo({ left: s.offsetLeft - (track.clientWidth - s.offsetWidth) / 2, behavior: 'smooth' }); };
  const sync = () => {
    const mid = track.scrollLeft + track.clientWidth / 2;
    let best = 0, bd = Infinity;
    slides.forEach((s, i) => { const d = Math.abs(s.offsetLeft + s.offsetWidth / 2 - mid); if (d < bd) { bd = d; best = i; } });
    if (best === cur && dots[cur].getAttribute('aria-selected') === 'true') return;
    cur = best;
    dots.forEach((d, i) => d.setAttribute('aria-selected', i === cur));
    slides.forEach((s, i) => s.classList.toggle('is-active', i === cur));
  };
  dots.forEach((d, i) => d.addEventListener('click', () => go(i)));
  track.addEventListener('scroll', () => requestAnimationFrame(sync), { passive: true });
  addEventListener('resize', () => go(cur));
  // 옆 카드를 누르면 그 카드로
  slides.forEach((s, i) => s.addEventListener('click', e => { if (i !== cur && !moved) { e.preventDefault(); go(i); } }));
  // 키보드 ← →
  track.tabIndex = 0;
  track.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(Math.min(slides.length - 1, cur + 1)); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(Math.max(0, cur - 1)); }
  });
  // 마우스로 끌어서 넘기기 (터치는 기본 스크롤 사용)
  let down = null, moved = false;
  track.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; down = { x: e.clientX, left: track.scrollLeft, from: cur }; moved = false; });
  addEventListener('pointermove', e => {
    if (!down) return;
    const dx = e.clientX - down.x;
    if (Math.abs(dx) > 4) { moved = true; track.classList.add('is-drag'); }
    if (moved) track.scrollLeft = down.left - dx;
  });
  addEventListener('pointerup', e => {
    if (!down) return;
    const dx = e.clientX - down.x, from = down.from; down = null;
    track.classList.remove('is-drag');
    if (moved) go(Math.max(0, Math.min(slides.length - 1, from + (dx < -60 ? 1 : dx > 60 ? -1 : 0))));
    setTimeout(() => { moved = false; }, 0);
  });
  sync(); dots[0].setAttribute('aria-selected', 'true'); slides[0].classList.add('is-active');
})();

/* ---------- 스크롤 등장 ---------- */
const arIO = new IntersectionObserver(entries => {
  for (const en of entries) {
    if (!en.isIntersecting) continue;
    const el = en.target, d = +(el.dataset.delay || 0);
    el.style.transitionDelay = d ? d + 'ms' : '';
    el.classList.add('in'); arIO.unobserve(el);
  }
}, { root: $('#solution'), threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
document.querySelectorAll('.ar-reveal').forEach(el => arIO.observe(el));

/* ---------- 시작: 보여 줄 결과 그리기 ---------- */
renderResult(SiteResult.current());
/* 3D가 로드되지 않으면 2D 대체 캐릭터 표시 */
setTimeout(() => { if (!window.__3D_READY) document.documentElement.classList.add('no-3d'); }, 7000);
