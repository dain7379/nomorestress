/* =============================================================
   SUNPLEWE — CHART (chart.html 전용)
   위: 연도 · 월 + 한 주 달력 / 아래 패널: 고른 날의 분석 (01 TYPE · 02 RELEASE · 03 INDEX)
   도우미(fmt · josa · riskLevel …)는 js/site.js, 기록 데이터는 js/data.js 에 있어요.
   ============================================================= */
'use strict';

/* 미리보기: chart.html?demo=1 이면 예시 기록(js/data.js 의 RAW_RECORDS)을 넣어서 도장 · 분석 화면을 확인할 수 있어요 (실제 기록은 그대로) */
if (new URLSearchParams(location.search).has('demo') && typeof RAW_RECORDS !== 'undefined')
  RAW_RECORDS.forEach(r => { const rec = buildRecord(r); if (!DataService.getRecord(rec.date)) DataService.put(rec); });

const state = {
  y: TODAY.getFullYear(),
  m: TODAY.getMonth(),
  selected: DataService.latestUntil(TODAY_KEY) || TODAY_KEY,
  prev: { score: 0, before: 0, after: 0 }
};

/* ---------- 숫자 카운트 애니메이션 ---------- */
const counters = new WeakMap();
function countTo(el, to, { dur = 900, prefix = '', suffix = '' } = {}) {
  const from = counters.has(el) ? counters.get(el) : 0;
  counters.set(el, to);
  const t0 = performance.now();
  cancelAnimationFrame(el._raf);
  const step = now => {
    const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
    el.textContent = prefix + fmt(from + (to - from) * e) + suffix;
    if (p < 1) el._raf = requestAnimationFrame(step);
  };
  el._raf = requestAnimationFrame(step);
}

/* =========================================================
   CALENDAR — 위: 연도 · 월 / 오른쪽: 주간 · 월간 · 연간 달력
   칸 색 = 그날 스트레스 (높음 · 보통 · 낮음), 검사한 날에는 결과 유형 캐릭터 도장이 찍혀요
   ◀ ▶ 는 월(연간은 해)을 넘기고, 주간 달력은 옆으로 밀어서 이전 · 다음 주로 넘겨요
   ========================================================= */
const weekDaysEl = $('#weekDays'), yearEl = $('#yearView'), calBox = $('.cal-box'), leftEl = $('.cal');
const LV_KO = { low: '낮음', mid: '보통', high: '높음' };
const STAMP = t => `assets/images/stamps/${t}.webp`;               // smash · sensory · enjoy · restore
const weekStart = d => new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay());   // 그 주 일요일
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
state.view = (() => { try { return localStorage.getItem('nms-chart-view2') || 'week'; } catch (e) { return 'week'; } })();
if (!['week', 'month', 'year'].includes(state.view)) state.view = 'week';
state.wk = weekStart(keyToDate(state.selected));
{ const d = keyToDate(state.selected); state.y = d.getFullYear(); state.m = d.getMonth(); }
let stampAnim = true;   // 기간이 바뀌어 새로 그릴 때만 도장을 '쾅' 찍어요

/* 도장: 날짜마다 기울기가 조금씩 달라요 (같은 날은 늘 같은 각도) */
function stampHTML(rec, key, i) {
  const n = Number(key.slice(-2)) + Number(key.slice(5, 7)) * 3;
  const rot = ((n * 37) % 27) - 13;
  return `<img class="stamp${stampAnim ? ' is-new' : ''}" src="${STAMP(rec.stype)}" alt="" style="--r:${rot}deg;--d:${i * 45}ms">`;
}
function dayCell(d, i, opts = {}) {
  const key = toKey(d), rec = DataService.getRecord(key), lv = rec ? calLevel(rec.score) : '';
  const out = opts.month != null && d.getMonth() !== opts.month;
  if (out && opts.hideOut) return '<span class="ws-blank" aria-hidden="true"></span>';
  return `<button class="ws-day${out ? ' is-out' : ''}" data-key="${key}" ${lv ? `data-level="${lv}"` : ''} role="gridcell"
    aria-label="${d.getMonth() + 1}월 ${d.getDate()}일 ${rec ? `${STRESS_TYPES[rec.stype].ko} 스트레스 ${fmt(rec.score)}점 ${LV_KO[lv]}` : '기록 없음'}">
    <span class="num">${out && d.getDate() === 1 ? `${d.getMonth() + 1}.` : ''}${d.getDate()}</span>
    ${key === TODAY_KEY ? '<span class="today-dot">TODAY</span>' : ''}
    ${rec ? `<span class="ws-score">${fmt(rec.score)}<small>점</small></span>${stampHTML(rec, key, i)}` : ''}
  </button>`;
}

function renderCalendar() {
  const v = state.view;
  leftEl.dataset.view = v;
  document.querySelectorAll('.view-seg [data-view]').forEach(b => { const on = b.dataset.view === v; b.classList.toggle('is-active', on); b.setAttribute('aria-selected', on); });
  const lbl = { week: ['이전 달', '다음 달'], month: ['이전 달', '다음 달'], year: ['이전 해', '다음 해'] }[v];
  $('#prevMonth').setAttribute('aria-label', lbl[0]); $('#nextMonth').setAttribute('aria-label', lbl[1]);
  weekDaysEl.hidden = v === 'year'; yearEl.hidden = v !== 'year';
  $('.ws-dow').hidden = v === 'year';
  if (v === 'week') {
    const s0 = state.wk, mid = addDays(s0, 3);
    state.y = mid.getFullYear(); state.m = mid.getMonth();
    $('#yearPill').textContent = state.y;
    $('#monthName').textContent = `${state.m + 1}월`;
    weekDaysEl.style.removeProperty('--rows');
    weekDaysEl.innerHTML = [...Array(7)].map((_, i) => dayCell(addDays(s0, i), i, { month: state.m })).join('');
  } else if (v === 'month') {
    const { y, m } = state, first = new Date(y, m, 1), s0 = weekStart(first);
    const rows = Math.ceil((first.getDay() + new Date(y, m + 1, 0).getDate()) / 7);
    $('#yearPill').textContent = y;
    $('#monthName').textContent = `${m + 1}월`;
    weekDaysEl.style.setProperty('--rows', rows);
    weekDaysEl.innerHTML = [...Array(rows * 7)].map((_, i) => dayCell(addDays(s0, i), i, { month: m, hideOut: true })).join('');
  } else renderYear();
  stampAnim = false;
  markSelected();
  updateWeekBar();
}

/* ---------- 주간 스크롤바: 이 달의 주 개수만큼 칸, 지금 보는 주에 손잡이 ---------- */
const wkBar = $('#wkScroll');
function monthWeeks() {
  const out = []; let w = firstWeekOf(state.y, state.m);
  while (addDays(w, 3).getMonth() === state.m) { out.push(w); w = addDays(w, 7); }
  return out;
}
function updateWeekBar() {
  wkBar.hidden = state.view !== 'week';
  if (wkBar.hidden) return;
  const weeks = monthWeeks(), i = Math.max(0, weeks.findIndex(w => w.getTime() === state.wk.getTime()));
  const thumb = wkBar.querySelector('i');
  thumb.style.width = 100 / weeks.length + '%';
  thumb.style.left = i * 100 / weeks.length + '%';
  wkBar.setAttribute('aria-valuemin', 1); wkBar.setAttribute('aria-valuemax', weeks.length); wkBar.setAttribute('aria-valuenow', i + 1);
  wkBar.setAttribute('aria-valuetext', `${state.m + 1}월 ${i + 1}째 주`);
}
{
  const pick = x => {                      // 누르거나 끈 위치의 주로 이동
    const r = wkBar.getBoundingClientRect(), weeks = monthWeeks();
    const i = Math.max(0, Math.min(weeks.length - 1, Math.floor((x - r.left) / r.width * weeks.length)));
    if (weeks[i].getTime() !== state.wk.getTime()) { state.wk = weeks[i]; stampAnim = true; renderCalendar(); }
  };
  let drag = false;
  wkBar.addEventListener('pointerdown', e => { drag = true; wkBar.setPointerCapture(e.pointerId); wkBar.classList.add('is-drag'); pick(e.clientX); });
  wkBar.addEventListener('pointermove', e => { if (drag) pick(e.clientX); });
  const end = () => { drag = false; wkBar.classList.remove('is-drag'); };
  wkBar.addEventListener('pointerup', end); wkBar.addEventListener('pointercancel', end);
  wkBar.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); shiftWeek(-1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); shiftWeek(1); }
  });
}

/* ---------- 연간 : 12달 미니 달력 (달마다 가장 많이 나온 결과 도장) ---------- */
function renderYear() {
  const y = state.y;
  $('#yearPill').textContent = '연간';
  $('#monthName').textContent = `${y}`;
  let html = '';
  for (let m = 0; m < 12; m++) {
    const startDow = new Date(y, m, 1).getDay(), total = new Date(y, m + 1, 0).getDate();
    let cnt = 0, sum = 0, cells = '';
    const types = {};
    for (let i = 0; i < startDow; i++) cells += '<span></span>';
    for (let d = 1; d <= total; d++) {
      const key = toKey(new Date(y, m, d)), rec = DataService.getRecord(key);
      if (rec) { cnt++; sum += rec.score; types[rec.stype] = (types[rec.stype] || 0) + 1; }
      cells += `<button class="yr-dot${key === TODAY_KEY ? ' is-today' : ''}" data-key="${key}" ${rec ? `data-level="${calLevel(rec.score)}"` : ''} aria-label="${m + 1}월 ${d}일 ${rec ? `스트레스 ${fmt(rec.score)}점` : '기록 없음'}"></button>`;
    }
    const top = Object.entries(types).sort((a, b) => b[1] - a[1])[0];
    html += `<section class="yr-month${m === TODAY.getMonth() && y === TODAY.getFullYear() ? ' is-now' : ''}">
      <button class="yr-head" data-month="${m}" aria-label="${m + 1}월 달력으로 보기"><b>${m + 1}월</b><span>${cnt ? `기록 ${cnt}일 · 평균 ${fmt(sum / cnt)}점` : '기록 없음'}</span></button>
      ${top ? `<img class="yr-stamp${stampAnim ? ' is-new' : ''}" src="${STAMP(top[0])}" alt="${m + 1}월에 가장 많았던 결과: ${STRESS_TYPES[top[0]].ko}" title="${STRESS_TYPES[top[0]].ko}" style="--r:${(m * 29) % 21 - 10}deg;--d:${m * 40}ms">` : ''}
      <div class="yr-dow" aria-hidden="true">${DOW_KO.map(d => `<i>${d}</i>`).join('')}</div>
      <div class="yr-days">${cells}</div>
    </section>`;
  }
  yearEl.innerHTML = html;
}

function markSelected() {
  calBox.querySelectorAll('[data-key]').forEach(b => {
    const on = b.dataset.key === state.selected;
    b.classList.toggle('is-selected', on);
    b.setAttribute('aria-selected', on);
  });
}
calBox.addEventListener('click', e => {
  const head = e.target.closest('.yr-head');
  if (head) { state.m = +head.dataset.month; setView('month'); return; }
  const b = e.target.closest('[data-key]'); if (b) selectDate(b.dataset.key);
});
function setView(v) {
  state.view = v;
  try { localStorage.setItem('nms-chart-view2', v); } catch (e) {}
  const d = keyToDate(state.selected);
  const inCur = d.getFullYear() === state.y && d.getMonth() === state.m;   // 고른 날이 보고 있던 달 안이면 그 주, 아니면 그 달 첫 주
  if (v === 'week') state.wk = weekStart(inCur ? d : new Date(state.y, state.m, 1));
  stampAnim = true;
  renderCalendar();
}
document.querySelectorAll('.view-seg [data-view]').forEach(b => b.addEventListener('click', () => setView(b.dataset.view)));
/* 그 달의 '첫 주' = 수요일이 그 달에 들어가는 첫 주 (주간 제목이 수요일 기준이라 제목이 딱 그 달로 나와요) */
function firstWeekOf(y, m) {
  let s0 = weekStart(new Date(y, m, 1));
  if (addDays(s0, 3).getMonth() !== m) s0 = addDays(s0, 7);
  return s0;
}
/* ◀ ▶ (월 옆 화살표): 주간 · 월간은 한 달씩, 연간은 한 해씩 */
function shiftPeriod(dir) {
  if (state.view === 'year') state.y += dir;
  else {
    const d = new Date(state.y, state.m + dir, 1); state.y = d.getFullYear(); state.m = d.getMonth();
    if (state.view === 'week') {
      // 고른 날이 그 달 안이면 그 주로, 아니면 그 달 첫 주로
      const sel = keyToDate(state.selected);
      state.wk = sel.getFullYear() === state.y && sel.getMonth() === state.m ? weekStart(sel) : firstWeekOf(state.y, state.m);
    }
  }
  stampAnim = true;
  renderCalendar();
}
/* 주간 달력을 옆으로 밀면(트랙패드 가로 스크롤 · Shift+휠 · 손가락 · 마우스 끌기) 이전 주 / 다음 주 */
let weekBusy = false;
function shiftWeek(dir, fromX = 0) {
  if (weekBusy) return; weekBusy = true;
  state.wk = addDays(state.wk, 7 * dir);
  stampAnim = true;
  renderCalendar();
  const w = weekDaysEl.offsetWidth;
  weekDaysEl.animate([{ transform: `translateX(${dir * w * .35 + fromX * 0}px)`, opacity: .2 }, { transform: 'none', opacity: 1 }],
    { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
  setTimeout(() => { weekBusy = false; }, 420);
}
{
  const box = calBox;
  // 1) 트랙패드 가로 스크롤 · Shift+휠
  let acc = 0, accT = 0;
  box.addEventListener('wheel', e => {
    if (state.view !== 'week') return;
    const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : (e.shiftKey ? e.deltaY : 0);
    if (!dx) return;
    e.preventDefault();                         // 브라우저 '뒤로 가기' 스와이프 막기
    const now = performance.now();
    if (now - accT > 250) acc = 0;
    accT = now; acc += dx;
    if (Math.abs(acc) > 60 && !weekBusy) { shiftWeek(acc > 0 ? 1 : -1); acc = 0; }
  }, { passive: false });
  // 2) 손가락 · 마우스로 끌기 — 끄는 동안 칸이 따라오고, 충분히 밀면 넘어가요
  let drag = null, dragged = false;
  weekDaysEl.addEventListener('pointerdown', e => {
    if (state.view !== 'week' || e.button) return;
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId, dx: 0, on: false }; dragged = false;
  });
  weekDaysEl.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.on) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) { if (Math.abs(dy) > 12) drag = null; return; }
      drag.on = true; weekDaysEl.setPointerCapture(e.pointerId); weekDaysEl.classList.add('is-dragging');
    }
    drag.dx = dx;
    weekDaysEl.style.transform = `translateX(${dx * .55}px)`;
  });
  const end = () => {
    if (!drag) return;
    const { dx, on } = drag; drag = null;
    weekDaysEl.classList.remove('is-dragging');
    if (!on) return;
    dragged = true;
    weekDaysEl.style.transform = '';
    if (Math.abs(dx) > 70) shiftWeek(dx < 0 ? 1 : -1);
    else weekDaysEl.animate([{ transform: `translateX(${dx * .55}px)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
  };
  weekDaysEl.addEventListener('pointerup', end);
  weekDaysEl.addEventListener('pointercancel', end);
  // 끌어서 넘긴 직후의 클릭은 날짜 선택으로 치지 않아요
  weekDaysEl.addEventListener('click', e => { if (dragged) { e.stopPropagation(); e.preventDefault(); dragged = false; } }, true);
}
$('#prevMonth').addEventListener('click', () => shiftPeriod(-1));
$('#nextMonth').addEventListener('click', () => shiftPeriod(1));
document.addEventListener('keydown', e => {
  if (e.target.closest('input,textarea')) return;
  if (e.key === 'ArrowLeft' && e.altKey) state.view === 'week' ? shiftWeek(-1) : shiftPeriod(-1);
  if (e.key === 'ArrowRight' && e.altKey) state.view === 'week' ? shiftWeek(1) : shiftPeriod(1);
});

let toastTimer;
function toast() {
  const t = $('#toast');
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

/* =========================================================
   SELECTION → RIGHT PANEL
   ========================================================= */
const right = $('#right');
let swapTimer;
/* ---------- 모바일 : 내 캐릭터 화면 (들어오면 먼저 뜨고 · "내 캐릭터 보기"로 다시 열어요) ---------- */
let myCharRec = null, myCharShown = false;
function MC_PHONE() { return matchMedia('(max-width:1000px)').matches; }
const MC_GRAD = { punchy: '#F2AEBB', cozy: '#C9B8EC', dopi: '#D9EC8C', holly: '#A9C7EA' };   // 캐릭터별 위쪽 색
const MC_POS = { punchy: [104, 30], cozy: [118, 38], dopi: [90, 24], holly: [92, 22] };   // [폭(vw), 오른쪽으로 넘기는 정도(%)]
function openMyChar(rec = myCharRec) {
  if (!rec) return;
  const c = characterFor(rec), st = STRESS_TYPES[rec.stype], cs = CHARACTER_STATES[rec.state];
  const PF = { punchy: 'punchy', cozy: 'cozy', dopi: 'dopi', holly: 'molly' };
  const box = $('#myChar');
  box.style.setProperty('--mc-top', MC_GRAD[c.kind]);
  box.style.setProperty('--mc-w', MC_POS[c.kind][0] + 'vw');
  box.style.setProperty('--mc-x', MC_POS[c.kind][1] + '%');
  box.dataset.kind = c.kind;
  const img = $('#mcImg');
  img.src = `assets/images/char/${PF[c.kind]}/1.webp`;   // 스트레스 100% 3D 캐릭터 (전신)
  img.alt = `${CHARACTERS[c.kind].name}`;
  $('#mcType').textContent = st.ko;
  $('#mcType').style.color = st.color;
  $('#mcScore').textContent = fmt(rec.score);
  $('#mcMsg').innerHTML = cs.message.split(/(?<=[.!?])\s+/).map(t => `<span>${t}</span>`).join('');
  window.__MYCHAR = { kind: c.kind };
  window.dispatchEvent(new CustomEvent('mychar:show', { detail: window.__MYCHAR }));   // 3D 캐릭터 (js/characters3d.js)
  box.hidden = false;
  document.documentElement.classList.add('mc-on');
  requestAnimationFrame(() => box.classList.add('is-in'));
}
function closeMyChar() {
  const box = $('#myChar');
  box.classList.remove('is-in');
  document.documentElement.classList.remove('mc-on');
  window.scrollTo(0, 0);
  setTimeout(() => { if (!box.classList.contains('is-in')) box.hidden = true; }, 380);
}
$('#mcGo').addEventListener('click', closeMyChar);
$('#mcOpen').addEventListener('click', () => openMyChar());
window.__openMyChar = openMyChar;

function selectDate(key, { instant = false } = {}) {
  state.selected = key;
  const d = keyToDate(key);
  // 보고 있는 기간(주 · 달 · 해) 밖의 날짜면 그 기간으로 이동
  const ws = weekStart(d);
  const outside = state.view === 'week' ? ws.getTime() !== state.wk.getTime()
    : state.view === 'year' ? d.getFullYear() !== state.y
    : d.getFullYear() !== state.y || d.getMonth() !== state.m;
  state.wk = ws;
  if (outside) { state.y = d.getFullYear(); state.m = d.getMonth(); stampAnim = true; renderCalendar(); } else markSelected();
  $('#saveSheet').disabled = !DataService.getRecord(key);
  const rec = DataService.getRecord(key);
  if (!rec) toast();
  setCharacter(rec);
  if (instant) { renderPanel(rec, key); return; }
  right.classList.add('is-swapping');
  clearTimeout(swapTimer);
  swapTimer = setTimeout(() => {
    renderPanel(rec, key);
    requestAnimationFrame(() => right.classList.remove('is-swapping'));
  }, 220);
}

function setCharacter(rec) {
  myCharRec = rec;
  if (rec && !myCharShown && MC_PHONE()) { myCharShown = true; openMyChar(); }
  $('#mcOpen').disabled = !rec;
  const c = rec ? characterFor(rec) : { kind: 'cozy', form: 'relax' };
  const info = CHARACTERS[c.kind];
  window.__CHAR = { ...c, empty: !rec };
  window.dispatchEvent(new CustomEvent('character:state', { detail: window.__CHAR }));
  // 프로필 카드 배경: 캐릭터마다 다른 색 (게임 목록 그라데이션 색 기준)
  const TINT = { punchy: ['#F9D6DC', '#F2AEBB'], cozy: ['#E6DDF6', '#C9B8EC'], dopi: ['#F1F8C4', '#D9EC8C'], holly: ['#DAE7F8', '#A6C6EC'] };
  const tint = rec ? TINT[c.kind] : ['#ECEBEE', '#CFCDD4'];
  $('#hero').style.setProperty('--pf-l', tint[0]); $('#hero').style.setProperty('--pf-d', tint[1]);
  // 프로필 사진: 캐릭터 2D 그림 (기록 없는 날은 스트레스 구름)
  const PF = { punchy: 'punchy', cozy: 'cozy', dopi: 'dopi', holly: 'molly' };
  const img = $('#pfImg');
  img.src = rec ? `assets/images/profile/${PF[c.kind]}.webp` : 'assets/images/char/stress/6.webp';
  img.alt = rec ? `${info.name} 프로필` : '기록을 기다리는 스트레스 구름';
  img.classList.toggle('is-empty', !rec);
  // 증명사진: 머리 끝이 칸 위에서 6% 아래에 오게 놓고, 얼굴이 크게 보이도록 적당히 확대 [배율(칸 폭 대비), 가로 가운데]
  const FACE = { punchy: [1, .44], cozy: [1.12, .5], dopi: [.86, .52], holly: [.86, .5] };
  const f = rec ? FACE[c.kind] : [.62, .5];
  img.style.setProperty('--pz', f[0]); img.style.setProperty('--px', f[1]); img.style.setProperty('--pt', rec ? '6%' : '18%');
  const stage = $('#stage');
  stage.dataset.deco = rec ? info.deco[c.form] : 'q';
  const pill = $('#charName');
  pill.style.setProperty('--cbg', rec ? info.tint : '#E4E2E0');
  pill.title = info.about;
  pill.innerHTML = `<b>${info.name}</b><span>${!rec ? '기록을 기다리는 중' : c.form === 'stress' ? '스트레스 100% 모드' : '해소 0% 모드'}</span>`;
  $('#morph').style.setProperty('--cc', info.color);
  $('#morph').style.setProperty('--cbg', info.tint);
  $('#morphName').textContent = info.name;
}

function renderPanel(rec, key) {
  const d = keyToDate(key);
  $('#selDate').textContent = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} ${DOW_EN[d.getDay()]}`;

  right.classList.toggle('is-empty-view', !rec);
  document.querySelectorAll('.tab').forEach(t => { if (t.dataset.target !== 'sec-type') t.disabled = !rec; });
  if (!rec) { right.style.removeProperty('--rc-top'); renderEmpty(key); return; }
  right.style.setProperty('--rc-top', MC_GRAD[characterFor(rec).kind]);   // 캐릭터별 색 그라데이션 (내 캐릭터 화면과 같은 색)
  renderHero(rec);
  renderAreas(rec);
  renderRelease(rec);
  renderIndex(rec);
  renderSolutions(rec);
  state.prev = rec;
}

/* ---------- 01. HERO ---------- */
function monthCompare(rec) {
  const d = keyToDate(rec.date);
  const cur = avg(DataService.getMonth(d.getFullYear(), d.getMonth()));
  const p = new Date(d.getFullYear(), d.getMonth() - 1, 1);
  const prev = avg(DataService.getMonth(p.getFullYear(), p.getMonth()));
  if (prev === null) return '지난 달 기록이 없어 아직 비교할 수 없어요.';
  const diff = Math.round((prev - cur) * 10) / 10;
  if (diff > 0) return `이번 달 평균 스트레스,<br>지난 달보다 <b>${fmt(diff)}점</b> 줄었어요.`;
  if (diff < 0) return `이번 달 평균 스트레스,<br>지난 달보다 <b>${fmt(-diff)}점</b> 늘었어요.`;
  return '이번 달 평균 스트레스는<br>지난 달과 <b>비슷해요</b>.';
}
function renderHero(rec) {
  const cs = CHARACTER_STATES[rec.state];
  $('#hero').classList.remove('is-empty');
  const st = STRESS_TYPES[rec.stype], lv = riskLevel(rec.score);
  $('#stateWord').textContent = st.ko;
  $('#stateWord').style.setProperty('--sw', st.color);
  $('#stateWord').title = `${st.desc} · 추천 해소 ${st.release}`;
  $('#bigScore').innerHTML = `<span id="scoreNum"></span><small>점</small><em class="of">/ 10</em>`;   // 10점 만점
  const n = $('#scoreNum'); counters.set(n, state.prev.score || 0); countTo(n, rec.score);
  const pill = $('#railLv'); pill.hidden = false;
  pill.style.setProperty('--c', lv.color);
  pill.querySelector('span').textContent = `스트레스 ${lv.ko}`;
  $('#heroCopy').innerHTML = cs.message.split(/(?<=[.!?])\s+/).map(t => `<span>${t}</span>`).join('');   // 문장마다 한 줄
}

/* ---------- 01. 원인 : 스트레스 영역 버블 (큰 원 = 가장 큰 영역) ---------- */
const bubbleEls = {};
TYPE_ORDER.forEach(k => {
  const b = document.createElement('div');
  b.className = 'bubble'; b.dataset.k = k;
  b.innerHTML = '<span class="b-label"></span><span class="b-val"></span>';
  $('#bubbles').appendChild(b); bubbleEls[k] = b;
});
const BUBBLE_SLOTS = [192, 322, 34, 150, 258, 96];   // 큰 원 주변 배치 각도(도)
function renderAreas(rec) {
  const box = $('#bubbles');
  const W = box.clientWidth, H = box.clientHeight;
  const entries = Object.entries(rec.types).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const max = entries[0][1];
  /* 1) 기준 크기(큰 원 = 1)로 버블을 서로 맞닿게 배치 */
  const GAP = 0.05, MIN = 0.3;
  const items = entries.map(([k, v], i) => i === 0 ? { k, v, i, d: 1, x: 0, y: 0 } : { k, v, i, d: Math.max(MIN, Math.sqrt(v / max) * 0.88) });
  const placed = [items[0]];
  items.slice(1).forEach(it => {
    let a = BUBBLE_SLOTS[(it.i - 1) % BUBBLE_SLOTS.length] * Math.PI / 180;
    let dist = 0.5 + it.d / 2 + GAP;
    for (let tries = 0; tries < 60; tries++) {
      it.x = Math.cos(a) * dist; it.y = Math.sin(a) * dist;
      if (!placed.some(o => Math.hypot(o.x - it.x, o.y - it.y) < (o.d + it.d) / 2 + GAP * 0.8)) break;
      dist += 0.02; a += 0.03;
    }
    placed.push(it);
  });
  /* 2) 전체 묶음을 칸 가운데에 비율대로 맞춤 */
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  placed.forEach(o => { x0 = Math.min(x0, o.x - o.d / 2); x1 = Math.max(x1, o.x + o.d / 2); y0 = Math.min(y0, o.y - o.d / 2); y1 = Math.max(y1, o.y + o.d / 2); });
  const pad = rem(1);
  const scale = Math.min((W - pad * 2) / (x1 - x0), (H - pad * 2) / (y1 - y0), rem(32));
  const ox = W / 2 - (x0 + x1) / 2 * scale, oy = H / 2 - (y0 + y1) / 2 * scale;
  const used = new Set();
  placed.forEach(o => {
    const el = bubbleEls[o.k]; used.add(o.k);
    const d = o.d * scale, x = ox + o.x * scale, y = oy + o.y * scale;
    const info = TYPE_INFO[o.k];
    const label = d >= rem(15) ? info.bubble : info.small;
    const longest = Math.max(...label.split('<br>').map(t => t.length));
    const fs = Math.min(d * (o.i === 0 ? 0.2 : 0.21), (d * 0.7) / longest);
    el.dataset.rank = o.i;
    el.classList.add('on');
    Object.assign(el.style, { width: d + 'px', height: d + 'px', left: x + 'px', top: y + 'px' });
    const lab = el.querySelector('.b-label');
    lab.innerHTML = label; lab.style.fontSize = fs + 'px';
    const val = el.querySelector('.b-val');
    val.textContent = o.v + '%';
    val.style.fontSize = Math.max(rem(1.4), Math.min(rem(2), d * 0.09)) + 'px';
    el.title = `${info.label} ${o.v}%`;
  });
  TYPE_ORDER.filter(k => !used.has(k)).forEach(k => {
    const el = bubbleEls[k];
    el.classList.remove('on');
    Object.assign(el.style, { width: '0px', height: '0px', left: W / 2 + 'px', top: H / 2 + 'px' });
  });
  // 분석 문장
  const top = TYPE_INFO[entries[0][0]].label;
  const d = keyToDate(rec.date);
  const monthSum = {};
  DataService.getMonth(d.getFullYear(), d.getMonth()).forEach(r => Object.entries(r.types).forEach(([k, v]) => monthSum[k] = (monthSum[k] || 0) + v));
  const monthTop = TYPE_INFO[Object.entries(monthSum).sort((a, b) => b[1] - a[1])[0][0]].label;
  // 큰 제목: ○○님은 / ○○ 고민이 있으시네요 (로그인하면 닉네임)
  const who = (typeof window.getNickname === 'function' && window.getNickname()) || USER.name;
  const worry = /고민$/.test(top) ? top : `${top} 고민`;
  $('#areaHead').innerHTML = `<span>${who}님은</span><span>${worry}이 있으시네요</span>`;
  $('#bubbleCopy').innerHTML = `<span>이날은 주로 <b>${top} 영역</b>에서 스트레스를 받았어요.</span><span>이번 달 전체로는 <b>${monthTop} 영역</b>이 가장 많았어요.</span>`;
}
/* 창 크기가 바뀌면 버블을 다시 맞춰요 */
let bubbleRaf;
window.addEventListener('auth:change', () => { const r = DataService.getRecord(state.selected); if (r) renderAreas(r); });
window.addEventListener('resize', () => { cancelAnimationFrame(bubbleRaf); bubbleRaf = requestAnimationFrame(() => { const r = DataService.getRecord(state.selected); if (r) renderAreas(r); }); });

/* ---------- 02. RELEASE ---------- */
function bestMethod(rec) { return METHOD_ORDER.slice().sort((a, b) => rec.methods[b] - rec.methods[a])[0]; }
function renderRelease(rec) {
  const best = bestMethod(rec);
  const used = METHOD_ORDER.filter(m => rec.methods[m] > 0).sort((a, b) => rec.methods[b] - rec.methods[a]);
  $('#relTags').innerHTML = used.map(m => `<span class="tag">${METHOD_INFO[m].tag}</span>`).join('');
  const topAct = rec.activities.slice().sort((a, b) => b.effect - a.effect)[0];
  const actName = topAct && ACTIVITY_INFO[topAct.id] ? ACTIVITY_INFO[topAct.id].name : '';
  const st = STRESS_TYPES[rec.stype], linked = st.release;
  $('#relTitle').textContent = linked;   // 스트레스 유형과 연결된 해소 유형
  $('#relTitle').title = `${st.ko} → ${linked}`;
  $('#relCopy').innerHTML = !actName   // 검사만 하고 해소 게임은 하지 않은 날
    ? `이날은 검사만 하고 아직 해소 활동 기록이 없어요.<br><b>${st.ko}</b>에게 맞는 <b>${linked} 방식</b>으로 스트레스를 풀어 보세요.`
    : best === linked
    ? `${USER.name}님은 <b>${st.ko}</b>이라 <b>${linked} 방식</b>이 잘 맞아요.<br>그중에서도 특히 <b>${josa(actName, '이', '가')}</b><br>스트레스 완화에 효과적이었어요.`
    : `${USER.name}님은 <b>${best} 방식</b>, 특히 <b>${josa(actName, '이', '가')}</b><br>스트레스 완화에 효과적이었어요.<br><b>${st.ko}</b>에게 맞는 <b>${linked} 방식</b>도 함께 시도해 보세요.`;

  // 해소 전 · 후
  countTo($('#baBeforeVal'), rec.before);
  countTo($('#mBefore'), rec.before);
  countTo($('#mAfter'), rec.after);
  countTo($('#baAfterVal'), rec.after);
  const drop = rec.before - rec.after;
  countTo($('#baDrop'), drop, { prefix: '−' });
  $('#baPct').textContent = `${Math.round(drop / rec.before * 100)}% 줄었어요`;
  $('#segAfter').style.width = rec.after / SCORE_MAX * 100 + '%';
  Object.assign($('#segDrop').style, { left: rec.after / SCORE_MAX * 100 + '%', width: drop / SCORE_MAX * 100 + '%' });

  // 효과적인 방법
  const sorted = METHOD_ORDER.slice().sort((a, b) => rec.methods[b] - rec.methods[a]);
  $('#methods').innerHTML = sorted.map(m => {
    const v = rec.methods[m], isBest = m === best && v > 0;
    return `<li class="method${isBest ? ' is-best' : ''}${v === 0 ? ' is-zero' : ''}">
      <span class="kr">${METHOD_INFO[m].ko}${isBest ? '<span class="best-pill">효과적</span>' : ''}</span>
      <span class="en">${m}</span>
      <span class="track"><span class="fill" data-w="${v}"></span></span>
      <span class="v">${v === 0 ? '안 했어요' : `${v}<small>%</small>`}</span>
    </li>`;
  }).join('');
  requestAnimationFrame(() => requestAnimationFrame(() => document.querySelectorAll('#methods .fill').forEach(f => f.style.width = f.dataset.w + '%')));

  // 해소 기록
  // 효과가 큰 3개만 (시간 순서대로) 보이고, 나머지는 '더 보기'로 펼쳐요
  const LOG_SHOW = 3;
  const shown = new Set(rec.activities.slice().sort((x, y) => y.effect - x.effect).slice(0, LOG_SHOW));
  const logRest = rec.activities.length - shown.size;
  $('#logs').classList.remove('is-open');
  const logsMore = $('#logsMore');
  logsMore.hidden = logRest <= 0; logsMore.setAttribute('aria-expanded', 'false');
  logsMore.querySelector('span').textContent = `나머지 기록 ${logRest}개 더 보기`;
  $('#logs').innerHTML = rec.activities.map(a => {
    const info = ACTIVITY_INFO[a.id];
    return `<li class="log${a === topAct ? ' is-top' : ''}${shown.has(a) ? '' : ' more'}">
      <time>${a.time}</time>
      <div><h4>${info.name}<span>${info.method}</span></h4><p>${info.desc} 스트레스가 <b>${fmt(a.effect)}점</b> 줄었어요.</p></div>
      <span class="eff">−${fmt(a.effect)}</span>
    </li>`;
  }).join('');
  $('#insight').innerHTML = `${METHOD_INFO[best].insight} <span class="mark"><b>${best}</b> 방식</span>이 스트레스 완화에 가장 효과적이었어요.`
    + (best === linked ? `<br><b>${st.ko}</b>에게 딱 맞는 해소 유형이에요.` : `<br><b>${st.ko}</b>에게 맞는 <b>${linked}</b> 방식도 다음에 시도해 보세요.`);
}

/* ---------- 03. INDEX ---------- */
const C = 2 * Math.PI * 110;
const gBar = $('#gBar');
gBar.style.strokeDasharray = C; gBar.style.strokeDashoffset = C;
$('#gTicks').innerHTML = [3, 6, 8].map(v => {
  const a = v / SCORE_MAX * Math.PI * 2;
  return `<line class="g-tick" x1="${130 + Math.cos(a) * 98}" y1="${130 + Math.sin(a) * 98}" x2="${130 + Math.cos(a) * 122}" y2="${130 + Math.sin(a) * 122}"/>`;
}).join('');
function renderIndex(rec) {
  const lv = riskLevel(rec.score);
  gBar.style.stroke = lv.color;
  gBar.style.strokeDashoffset = C * (1 - rec.score / SCORE_MAX);
  countTo($('#gNum'), rec.score, { dur: 1200 });
  $('#gaugeWrap').setAttribute('aria-label', `스트레스 위험 지수 ${fmt(rec.score)}점(10점 만점), ${lv.label}`);
  const name = $('#lvName');
  name.style.setProperty('--c', lv.color);
  name.querySelector('span').textContent = `${lv.ko} 단계`;
  $('#lvDesc').innerHTML = `${lv.desc}<br><span class="cmp">${monthCompare(rec).replace('<br>', ' ')}</span>`;
  $('#scaleMark').style.left = rec.score / SCORE_MAX * 100 + '%';
  const idx = RISK_LEVELS.indexOf(lv);
  document.querySelectorAll('#scaleBar span').forEach((s, i) => s.classList.toggle('on', i === idx));

  // 누적 기록
  const d = keyToDate(rec.date);
  const month = DataService.getMonth(d.getFullYear(), d.getMonth());
  const from = toKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 6));
  const week = DataService.getBetween(from, rec.date);
  $('#stats').innerHTML = [
    ['이번 달 기록', month.length, '일'],
    ['이번 달 평균', fmt(avg(month)), '점'],
    ['최근 7일 평균', fmt(avg(week)), '점'],
    ['높음 이상인 날', month.filter(r => r.score > 6).length, '일']
  ].map(([t, v, u]) => `<div class="stat"><dt>${t}</dt><dd>${v}<small>${u}</small></dd></div>`).join('');

  // 최근 기록 흐름
  const recent = DataService.getUntil(rec.date, 7);
  $('#recentRow').innerHTML = recent.map(r => {
    const rd = keyToDate(r.date), size = 4.6 + r.score / SCORE_MAX * 3.8;
    const bg = { low: 'var(--lime)', mid: 'var(--lav-l)', high: 'var(--lav-d)' }[calLevel(r.score)];
    return `<button class="dot-btn${r.date === rec.date ? ' is-cur' : ''}" data-key="${r.date}" aria-label="${rd.getMonth() + 1}월 ${rd.getDate()}일 ${fmt(r.score)}점">
      <span class="c" style="width:${size}rem;height:${size}rem;background:${bg}">${fmt(r.score)}</span><small>${rd.getMonth() + 1}.${rd.getDate()}</small></button>`;
  }).join('');
}
$('#recentRow').addEventListener('click', e => { const b = e.target.closest('.dot-btn'); if (b) selectDate(b.dataset.key); });

/* ---------- 줄바꿈 도우미 ----------
   '끝낼 수 있는' · '쉬운 것' 처럼 떨어지면 어색한 말은 붙여 두고(줄바꿈 안 되는 띄어쓰기),
   문장마다 새 줄에서 시작해요 */
function keepKo(t) {
  return String(t)
    .replace(/ (수|것|때|줄|만큼|뿐) /g, '\u00A0$1\u00A0')   // 앞뒤 낱말과 붙이기: '끝낼 수 있는', '쉬운 것 하나'
    .replace(/(^|\s)(\S) /g, '$1$2\u00A0')                  // 한 글자 낱말은 다음 낱말과
    .replace(/ (\S+)$/, '\u00A0$1');                         // 마지막 낱말이 혼자 줄에 남지 않게
}
function sentenceSpans(t) {
  return String(t).trim().split(/(?<=[.!?])\s+/).map(x => `<span class="sent">${keepKo(x)}</span>`).join('');
}

/* ---------- 03. SOLUTIONS ---------- */
function renderSolutions(rec) {
  const topType = Object.entries(rec.types).sort((a, b) => b[1] - a[1])[0][0];
  const list = SOLUTIONS[topType].map(s => ({ ...s, kind: TYPE_INFO[topType].label }));
  const lv = riskLevel(rec.score).key;
  if (lv === 'high') list.push(LEVEL_SOLUTIONS.high);
  if (lv === 'vhigh') list.push(LEVEL_SOLUTIONS.vhigh);
  $('#sols').innerHTML = list.map((s, i) => `
    <li class="sol">
      <button class="sol-btn" aria-expanded="false" aria-controls="sol-p${i}">
        <span class="sol-no">${String(i + 1).padStart(2, '0')}</span>
        <span class="sol-title"><span class="mq">${s.title}</span></span>
        <span class="sol-kind">${s.kind}</span>
        <span class="sol-plus" aria-hidden="true"></span>
      </button>
      <div class="sol-panel" id="sol-p${i}" role="region"><div>
        <div class="sol-detail">
          <section class="sd-how"><h5>구체적인 실천 방법</h5><ol>${s.steps.map(t => `<li><span>${keepKo(t)}</span></li>`).join('')}</ol></section>
          <section class="sd-why"><h5>추천하는 이유</h5><p>${sentenceSpans(s.reason)}</p></section>
          <section class="sd-time"><h5>예상 소요 시간</h5><p class="time">${s.time}</p></section>
          <section class="sd-change"><h5>기대할 수 있는 변화</h5><p>${sentenceSpans(s.effect)}</p></section>
        </div>
      </div></div>
    </li>`).join('');
  fitSolTitles();
}
/* 추천 제목은 한 줄로만 — 칸보다 길면 옆으로 천천히 흘러가며 보여 줘요 (카드 모양이 안 깨지게) */
function fitSolTitles() {
  requestAnimationFrame(() => document.querySelectorAll('#sols .sol-title').forEach(t => {
    const mq = t.firstElementChild; if (!mq) return;
    const text = mq.dataset.t || (mq.dataset.t = mq.textContent);
    t.classList.remove('is-mq'); mq.textContent = text;
    const w = mq.scrollWidth;
    if (w - t.clientWidth > 2) {   // 넘치면 같은 글을 하나 더 붙여서 한 방향으로 끝없이 흘려요
      const gap = 40;
      mq.innerHTML = `<span>${text}</span><span aria-hidden="true">${text}</span>`;
      mq.style.setProperty('--mq-gap', gap + 'px');
      t.style.setProperty('--mq-d', -(w + gap) + 'px');
      t.style.setProperty('--mq-t', ((w + gap) / 38).toFixed(1) + 's');   // 초당 38px
      t.classList.add('is-mq');
    }
  }));
}
window.addEventListener('resize', fitSolTitles);
/* 해소 전/후 글씨를 3D 캐릭터 바로 아래 가운데에 (캐릭터는 x=±1.95, 카메라 fov 26° · 거리 8.6 → 화면 비율에 따라 위치가 달라져요) */
(() => {
  const stage = document.querySelector('#morph .morph-stage'); if (!stage || !window.ResizeObserver) return;
  const place = () => {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    const asp = w / h, t = Math.max(Math.tan(13 * Math.PI / 180), 3.4 / (8.6 * asp)), off = 50 * 1.95 / (8.6 * t * asp);   // characters3d.js createMorph 과 같은 계산
    const l = document.querySelector('#morph .morph-lbl.l'), r = document.querySelector('#morph .morph-lbl.r');
    if (l) l.style.left = (50 - off) + '%'; if (r) r.style.left = (50 + off) + '%';
  };
  new ResizeObserver(place).observe(stage); place();
})();
if (document.fonts) document.fonts.ready.then(fitSolTitles);
$('#sols').addEventListener('click', e => {
  const btn = e.target.closest('.sol-btn'); if (!btn) return;
  const item = btn.parentElement, open = !item.classList.contains('open');
  document.querySelectorAll('#sols .sol.open').forEach(o => { o.classList.remove('open'); o.querySelector('.sol-btn').setAttribute('aria-expanded', 'false'); });
  if (open) { item.classList.add('open'); btn.setAttribute('aria-expanded', 'true'); }
});

/* ---------- EMPTY ---------- */
function renderEmpty(key) {
  const d = keyToDate(key);
  $('#hero').classList.add('is-empty');
  $('#stateWord').textContent = '기록 없음';
  $('#stateWord').style.setProperty('--sw', CHARACTER_STATES.empty.color);
  $('#bigScore').innerHTML = '<span>?</span><small>점</small><em class="of">/ 10</em>';
  $('#railLv').hidden = true;
  state.prev = { score: 0 };
  const future = key > TODAY_KEY;
  $('#heroCopy').innerHTML = `<span>${d.getMonth() + 1}월 ${d.getDate()}일 ${DOW_KO[d.getDay()]}요일은</span><span>아직 기록이 없어요.</span>`;
  $('#emptyCopy').innerHTML = future
    ? '아직 오지 않은 날이에요.<br>이날 NO MORE STRESS을 이용하면 이곳에 분석 결과가 채워져요.'
    : '이날은 스트레스 기록이 남아 있지 않아요.<br>NO MORE STRESS에서 감정을 기록하면 분석 결과를 확인할 수 있어요.';
  const near = DataService.nearest(key);
  const monthRecs = DataService.getMonth(d.getFullYear(), d.getMonth()).filter(r => r.date !== near).slice(0, 3);
  const btn = (k, label) => { const r = DataService.getRecord(k), kd = keyToDate(k); return `<button class="jump-btn" data-key="${k}"><i style="background:${{ low: 'var(--lime)', mid: 'var(--lav-l)', high: 'var(--lav-d)' }[calLevel(r.score)]}">${kd.getDate()}</i>${label || `${kd.getMonth() + 1}월 ${kd.getDate()}일 보기`}</button>`; };
  $('#emptyJump').innerHTML = near   // 기록이 하나도 없으면 버튼 없이 비워 둬요
    ? btn(near, `가장 가까운 기록 · ${keyToDate(near).getMonth() + 1}월 ${keyToDate(near).getDate()}일`) + monthRecs.map(r => btn(r.date)).join('')
    : '';
}
$('#emptyJump').addEventListener('click', e => { const b = e.target.closest('.jump-btn'); if (b) selectDate(b.dataset.key); });

/* =========================================================
   TABS · SCROLLSPY
   ========================================================= */
/* 페이지 전체가 스크롤돼요 (PC: .main 이 스크롤 · 모바일: 창이 스크롤). 탭을 누르면 그 섹션이 날짜 줄 바로 아래로 */
const scroller = () => matchMedia('(max-width:1000px)').matches ? null : $('.main');
const mGap = () => parseFloat(getComputedStyle($('.main')).paddingBottom) || 0;   // 모바일: 날짜 줄 위 간격 = 페이지 아래 간격
/* 파트(원인 · 해소 · 상태 · 추천)마다 스크롤이 멈춰요 — PC 만.
   화면보다 긴 파트는 그 안에서는 자유롭게 읽고, 파트 끝이 화면 아래에 닿으면 다음 파트로 넘어가요 */
const SNAP_SECS = ['sec-type', 'sec-release', 'sec-index', 'sec-sol'];
function snapRanges() {
  const el = $('.main'), top0 = el.getBoundingClientRect().top - el.scrollTop, bar = $('.subbar').offsetHeight, vh = el.clientHeight;
  return SNAP_SECS.map(id => document.getElementById(id)).filter(sec => sec && sec.offsetParent).map(sec => {
    const r = sec.getBoundingClientRect();
    const S = Math.round(r.top - top0 - bar - rem(3.2) - rem(2.4)), E = Math.round(r.bottom - top0 - vh);   // 파트 제목이 날짜 줄 아래로 조금 띄워져 보이게
    return { S, E: Math.max(S, E) };
  });
}
const chartSnap = !matchMedia('(max-width:1000px)').matches && window.SoftSnap ? SoftSnap({
  el: $('.main'),
  points: () => [0, ...snapRanges().flatMap(r => r.E > r.S + 4 ? [r.S, r.E] : [r.S])],
  free: y => snapRanges().some(r => y > r.S + 4 && y < r.E - 4)
}) : null;
document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => {
  const sec = document.getElementById(t.dataset.target), sc = scroller();
  const bar = $('.subbar').getBoundingClientRect().height + (sc ? rem(3.2) : $('.nav').offsetHeight + mGap());
  const top = sec.getBoundingClientRect().top - (sc ? sc.getBoundingClientRect().top : 0) - bar + 1;
  chartSnap && chartSnap.hold(1000);
  if (sc) sc.scrollBy({ top, behavior: 'smooth' }); else window.scrollBy({ top, behavior: 'smooth' });
}));
function spy() {
  const line = $('.subbar').getBoundingClientRect().bottom + 40;
  let cur = 'sec-type';
  ['sec-type', 'sec-release', 'sec-index', 'sec-sol'].forEach(id => { const s = document.getElementById(id); if (s.offsetParent && s.getBoundingClientRect().top <= line) cur = id; });
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('is-active', t.dataset.target === cur));
}
$('.main').addEventListener('scroll', spy, { passive: true });
/* 날짜 줄이 위에 붙으면 둥근 모서리를 없애요 (붙기 전에는 패널 모서리와 똑같이 둥글게) */
function stuckBar() {
  const bar = $('.subbar'), sc = scroller();
  const top = sc ? sc.getBoundingClientRect().top : $('.nav').offsetHeight;
  const gap = sc ? rem(3.2) : mGap();   // PC: 상단 바 아래 3.2rem 에 붙어요
  bar.classList.toggle('is-stuck', bar.getBoundingClientRect().top <= top + gap + 1 && $('#right').getBoundingClientRect().top < top + gap - 1);
}
$('.main').addEventListener('scroll', stuckBar, { passive: true });
window.addEventListener('scroll', stuckBar, { passive: true });
window.addEventListener('scroll', spy, { passive: true });

/* ---------- 해소 기록 : 더 보기 / 접기 ---------- */
$('#logsMore').addEventListener('click', () => {
  const list = $('#logs'), more = $('#logsMore'), open = !list.classList.contains('is-open');
  list.classList.toggle('is-open', open); more.setAttribute('aria-expanded', open);
  const rest = list.querySelectorAll('.log.more').length;
  more.querySelector('span').textContent = open ? '접기' : `나머지 기록 ${rest}개 더 보기`;
});

/* ---------- INIT ---------- */
renderCalendar();
selectDate(state.selected, { instant: true });
/* 3D가 로드되지 않으면 2D 대체 캐릭터 표시 */
setTimeout(() => { if (!window.__3D_READY) document.documentElement.classList.add('no-3d'); }, 7000);

