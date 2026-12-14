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
  // 히어로 캐릭터 = 유형별 GIF(움직이는 webp) · 없으면 점수 단계 이미지
  const hero = $('#arHeroImg');
  hero.src = ASSETS.resultGif[type] || stageImg(kind, stage); hero.alt = `${S.ko} ${charName}`;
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

/* ---------- 상세 분석 : 무한으로 도는 카드 3장 ----------
   가운데 카드 + 양옆 카드가 살짝 보여요. 03 다음은 다시 01 (복제 없이 3장이 자리만 바꿔요)
   넘기기: 끌기(마우스 · 터치) · 점 · 옆 카드 클릭 · ← → · 5초마다 자동 (마우스를 올리거나 조작하면 멈춤) */
(() => {
  const box = $('.ar-details'), track = $('#arTrack'), slides = [...track.children], dots = [...$('#arDots').children];
  const N = slides.length, AUTO = 5000;
  let cur = 0, drag = null, timer = 0, hover = false, seen = false;
  const rel = i => { let d = (i - cur) % N; if (d < 0) d += N; return d > N / 2 ? d - N : d; };   // -1 · 0 · +1
  const step = () => slides[0].offsetWidth + parseFloat(getComputedStyle(track).columnGap || 0);
  function layout(dx = 0) {
    slides.forEach((s, i) => {
      const p = rel(i), prev = +(s.dataset.pos ?? p);
      if (Math.abs(p - prev) > 1) {   // 반대쪽 끝으로 넘어가는 카드: 순간 이동 후 서서히 나타나기
        s.classList.add('is-wrap');
        requestAnimationFrame(() => requestAnimationFrame(() => s.classList.remove('is-wrap')));
      }
      s.dataset.pos = p;
      s.style.transform = `translateX(calc(-50% + ${p * step() + dx}px))`;
      s.classList.toggle('is-active', p === 0);
      s.setAttribute('aria-hidden', p !== 0);
    });
    dots.forEach((d, i) => d.setAttribute('aria-selected', i === cur));
    track.style.height = Math.max(...slides.map(s => s.offsetHeight)) + 'px';
  }
  const go = i => { cur = ((i % N) + N) % N; layout(); restart(); };
  function restart() {
    clearTimeout(timer);
    if (!seen || hover || drag || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    timer = setTimeout(() => go(cur + 1), AUTO);
  }
  dots.forEach((d, i) => d.addEventListener('click', () => go(i)));
  slides.forEach((s, i) => s.addEventListener('click', e => { if (moved) return; if (i !== cur) { e.preventDefault(); go(i); } }));
  track.tabIndex = 0;
  track.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1); }
  });
  box.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hover = true; restart(); } });
  box.addEventListener('pointerleave', () => { hover = false; restart(); });
  // 끌어서 넘기기
  let moved = false;
  track.addEventListener('pointerdown', e => {
    if (e.button) return;
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId, lock: null }; moved = false; clearTimeout(timer);
  });
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (drag.lock === null && Math.hypot(dx, dy) > 6) drag.lock = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    if (drag.lock !== 'x') return;
    moved = true; track.classList.add('is-drag'); layout(dx);
  });
  const end = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, was = drag.lock === 'x'; drag = null;
    track.classList.remove('is-drag');
    if (was) go(cur + (dx < -60 ? 1 : dx > 60 ? -1 : 0)); else restart();
    setTimeout(() => { moved = false; }, 0);
  };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
  track.addEventListener('dragstart', e => e.preventDefault());
  addEventListener('resize', () => layout());
  // 화면에 보일 때만 자동으로 넘겨요
  new IntersectionObserver(([en]) => { seen = en.isIntersecting; restart(); }, { threshold: 0.35 }).observe(box);
  document.addEventListener('visibilitychange', () => document.hidden ? clearTimeout(timer) : restart());
  window.addEventListener('load', () => layout());
  track.classList.add('is-ready'); layout();
})();

/* ---------- 부드러운 스냅 ----------
   자유롭게 스크롤하다가 멈추면 히어로 · 상세 분석 · 추천 · 푸터 중 가까운 곳에 살짝 붙어요 (데스크톱 · 모바일 공통)
   SNAP_RANGE : 스크롤한 방향의 다음 파트가 이 거리(화면 높이 비율) 안이면 거기로 붙어요. 크게 = 더 뻑뻑, 작게 = 더 자유
   BACK_RANGE : 조금만 움직였을 때(이 비율 안) 원래 자리로 돌아가요. 크게 = 더 뻑뻑 */
{
  const sc = $('#solution'), SNAP_RANGE = 0.7, BACK_RANGE = 0.15;
  const reducedM = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  let timer = 0, auto = false, autoT = 0, lastY = 0;   // lastY : 지난번에 멈춘 위치 (스크롤 방향을 알기 위해)
  const points = () => { const max = sc.scrollHeight - sc.clientHeight; return (() => { const top = el => el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop; const center = el => top(el) + el.offsetHeight / 2 - sc.clientHeight / 2; return [0, center($('.ar-details')), center($('.ar-rec-inner')), max]; })().map(v => Math.max(0, Math.min(max, Math.round(v)))); };
  const settle = () => {
    if (auto) { lastY = sc.scrollTop; return; }
    const y = sc.scrollTop, p = points(), dir = Math.sign(y - lastY), vh = sc.clientHeight;
    lastY = y;
    // 멈춘 자리 바로 뒤(BACK_RANGE 안)에 파트가 있으면 거기에, 아니면 스크롤하던 방향의 다음 파트가 SNAP_RANGE 안일 때 거기에 붙어요
    const fwd = dir >= 0 ? 1 : -1;
    const behind = p.filter(v => (v - y) * fwd <= 0).sort((a, b) => Math.abs(a - y) - Math.abs(b - y))[0];
    const ahead = p.filter(v => (v - y) * fwd > 0).sort((a, b) => Math.abs(a - y) - Math.abs(b - y))[0];
    let near = null;
    if (behind !== undefined && Math.abs(behind - y) <= vh * BACK_RANGE) near = behind;
    else if (dir && ahead !== undefined && Math.abs(ahead - y) <= vh * SNAP_RANGE) near = ahead;
    if (near === null || Math.abs(near - y) < 3) return;
    auto = true; clearTimeout(autoT); autoT = setTimeout(() => { auto = false; }, 700);
    lastY = near; sc.scrollTo({ top: near, behavior: reducedM() ? "auto" : "smooth" });
  };
  if ("onscrollend" in window) sc.addEventListener("scrollend", () => { clearTimeout(timer); timer = setTimeout(settle, 60); });
  else sc.addEventListener("scroll", () => { clearTimeout(timer); timer = setTimeout(settle, 140); }, { passive: true });
}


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
