/* =============================================================
   SUNPLEWE — CHART (chart.html 전용)
   왼쪽: 스트레스 캘린더 / 오른쪽: 날짜별 분석 (01 TYPE · 02 RELEASE · 03 INDEX)
   도우미(fmt · josa · riskLevel …)는 js/site.js, 기록 데이터는 js/data.js 에 있어요.
   ============================================================= */
'use strict';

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
   CALENDAR — 주간 · 월간 · 연간
   ========================================================= */
const daysEl = $('#days'), dayEl = $('#dayView'), weekEl = $('#weekView'), yearEl = $('#yearView'), leftEl = $('.left');
const LV_KO = { low: '낮음', mid: '보통', high: '높음' };
const weekStart = d => new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay());   // 그 주 일요일
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
state.view = (() => { try { return localStorage.getItem('nms-chart-view') || 'month'; } catch (e) { return 'month'; } })();
if (!['week', 'month', 'year'].includes(state.view)) state.view = 'month';   // 일간 보기는 없앴어요 (예전에 저장된 'day' 는 월간으로)
state.wk = weekStart(keyToDate(state.selected));

/* 제목(달 · 주 · 해) 폭에 맞춰 다음 화살표가 따라와요 — 폭이 부드럽게 바뀌어서 확 튀지 않아요 */
/* 제목 글자 폭에 맞춰 오른쪽 화살표가 따라와요. 짧은 제목에서도 너무 붙지 않게 TITLE_MIN(rem) 은 유지 */
const TITLE_MIN = 19;
function fitTitle() {
  const h = $('#monthName'), span = h.querySelector('span');
  h.style.width = Math.max(rem(TITLE_MIN), Math.ceil(span.getBoundingClientRect().width)) + 'px';
}
function setTitle(text) { $('#monthName').querySelector('span').textContent = text; fitTitle(); }
document.fonts?.ready.then(fitTitle);

function renderCalendar() {
  const v = state.view;
  leftEl.dataset.view = v;
  daysEl.hidden = v !== 'month'; dayEl.hidden = v !== 'day'; weekEl.hidden = v !== 'week'; yearEl.hidden = v !== 'year';
  $('.weekdays').hidden = v === 'year' || v === 'day';
  document.querySelectorAll('.view-seg [data-view]').forEach(b => { const on = b.dataset.view === v; b.classList.toggle('is-active', on); b.setAttribute('aria-selected', on); });
  const lbl = { day: ['전날', '다음 날'], week: ['이전 주', '다음 주'], month: ['이전 달', '다음 달'], year: ['이전 해', '다음 해'] }[v];
  $('#prevMonth').setAttribute('aria-label', lbl[0]); $('#nextMonth').setAttribute('aria-label', lbl[1]);
  if (v === 'day') renderDay(); else if (v === 'week') renderWeek(); else if (v === 'year') renderYear(); else renderMonth();
  markSelected();
}

/* ---------- 월간 ---------- */
function renderMonth() {
  const { y, m } = state;
  $('#yearPill').hidden = false;
  $('#yearPill').textContent = y;
  setTitle(MONTHS[m]);
  const startDow = new Date(y, m, 1).getDay();
  const total = new Date(y, m + 1, 0).getDate();
  const rows = Math.ceil((startDow + total) / 7);
  daysEl.style.setProperty('--rows', rows);
  const frag = document.createDocumentFragment();
  for (let i = 0; i < rows * 7; i++) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.setAttribute('role', 'gridcell');
    const d = i - startDow + 1;
    if (d >= 1 && d <= total) {
      const key = toKey(new Date(y, m, d));
      const rec = DataService.getRecord(key);
      const btn = document.createElement('button');
      btn.className = 'day';
      btn.dataset.key = key;
      if (rec) btn.dataset.level = calLevel(rec.score);
      btn.setAttribute('aria-label', `${m + 1}월 ${d}일 ${rec ? `스트레스 ${fmt(rec.score)}점` : '기록 없음'}`);
      btn.innerHTML = `<span class="num">${d}</span>${key === TODAY_KEY ? '<span class="today-dot">TODAY</span>' : ''}`;
      cell.appendChild(btn);
    }
    frag.appendChild(cell);
  }
  daysEl.replaceChildren(frag);
  layoutCalendar();
}

/* ---------- 일간 : 그날 하루 (큰 원 · 해소 전후 · 해소 기록 · 앞뒤 날짜) ---------- */
function renderDay() {
  const key = state.selected, d = keyToDate(key), rec = DataService.getRecord(key);
  $('#yearPill').hidden = false;
  $('#yearPill').textContent = d.getFullYear();
  setTitle(`${d.getMonth() + 1}.${d.getDate()} ${DOW_KO[d.getDay()]}요일`);
  const lv = rec ? calLevel(rec.score) : '';
  const strip = [-3, -2, -1, 0, 1, 2, 3].map(n => {
    const dd = addDays(d, n), k = toKey(dd), r = DataService.getRecord(k);
    return `<button class="dy-mini${n === 0 ? ' is-cur' : ''}" data-key="${k}" ${r ? `data-level="${calLevel(r.score)}"` : ''} aria-label="${dd.getMonth() + 1}월 ${dd.getDate()}일 ${r ? `스트레스 ${fmt(r.score)}점` : '기록 없음'}">
      <i>${DOW_KO[dd.getDay()]}</i><b>${dd.getDate()}</b></button>`;
  }).join('');
  dayEl.innerHTML = `
    <div class="dy-main">
      <div class="dy-circle" ${lv ? `data-level="${lv}"` : ''}>
        <span class="num">${d.getDate()}</span>${key === TODAY_KEY ? '<span class="today-dot">TODAY</span>' : ''}
        <span class="dy-score">${rec ? `<b>${fmt(rec.score)}</b>점` : '기록 없음'}</span>
      </div>
      <div class="dy-info">
        ${rec ? `
        <p class="dy-lv"><i data-level="${lv}"></i>스트레스 ${LV_KO[lv]} · ${STRESS_TYPES[rec.stype].ko}</p>
        <div class="dy-ba"><span>해소 전 <b>${fmt(rec.before)}</b></span><svg viewBox="0 0 40 14" aria-hidden="true"><path d="M1 7h36M31 1.5 37.5 7 31 12.5"/></svg><span>해소 후 <b>${fmt(rec.after)}</b></span><em>−${fmt(rec.before - rec.after)}점</em></div>
        <ol class="dy-acts">${rec.activities.map(a => `<li><time>${a.time}</time><span>${ACTIVITY_INFO[a.id].name}</span><em>−${fmt(a.effect)}</em></li>`).join('')}</ol>`
        : `<p class="dy-empty">이날은 스트레스 기록이 남아 있지 않아요.<br>게임으로 오늘의 감정을 풀면 여기에 기록돼요.</p>`}
      </div>
    </div>
    <div class="dy-strip" aria-label="앞뒤 날짜">${strip}</div>`;
}

/* ---------- 주간 : 7일 원 + 점수 막대 ---------- */
function renderWeek() {
  const s0 = state.wk, s6 = addDays(s0, 6);
  $('#yearPill').hidden = false;
  $('#yearPill').textContent = s0.getFullYear();
  setTitle(`${s0.getMonth() + 1}.${s0.getDate()} – ${s6.getMonth() + 1}.${s6.getDate()}`);
  const days = [...Array(7)].map((_, i) => { const d = addDays(s0, i), key = toKey(d); return { d, key, rec: DataService.getRecord(key) }; });
  const recs = days.filter(x => x.rec);
  const avg = recs.length ? recs.reduce((t, x) => t + x.rec.score, 0) / recs.length : 0;
  weekEl.innerHTML = `
    <div class="wk-row">${days.map(({ d, key, rec }) => {
      const lv = rec ? calLevel(rec.score) : '';
      return `<div class="wk-col">
        <button class="wk-day" data-key="${key}" ${lv ? `data-level="${lv}"` : ''} aria-label="${d.getMonth() + 1}월 ${d.getDate()}일 ${rec ? `스트레스 ${fmt(rec.score)}점` : '기록 없음'}">
          <span class="num">${d.getDate()}</span>${key === TODAY_KEY ? '<span class="today-dot">TODAY</span>' : ''}
        </button>
        <p class="wk-score">${rec ? `<b>${fmt(rec.score)}</b>점 · ${LV_KO[lv]}` : '<span>기록 없음</span>'}</p>
      </div>`; }).join('')}
    </div>
    <div class="wk-chart">
      <p class="wk-sum">${recs.length ? `이번 주 기록 <b>${recs.length}일</b> · 평균 <b>${fmt(avg)}점</b>` : '이번 주에는 아직 기록이 없어요.'}</p>
      <div class="wk-bars">
        <div class="wk-grid" aria-hidden="true">${[10, 7.5, 5, 2.5, 0].map(v => `<span><i>${v}</i></span>`).join('')}</div>
        ${days.map(({ key, rec }) => `<button class="wk-bar" data-key="${key}" tabindex="-1" aria-hidden="true">${rec ? `<span class="b" data-level="${calLevel(rec.score)}" style="--h:${rec.score / SCORE_MAX * 100}%"><em>${fmt(rec.score)}</em></span>` : ''}</button>`).join('')}
      </div>
    </div>`;
}

/* ---------- 연간 : 12달 미니 달력 ---------- */
function renderYear() {
  const y = state.y;
  $('#yearPill').hidden = true;
  setTitle(`${y}`);
  let html = '';
  for (let m = 0; m < 12; m++) {
    const startDow = new Date(y, m, 1).getDay(), total = new Date(y, m + 1, 0).getDate();
    let cnt = 0, sum = 0, cells = '';
    for (let i = 0; i < startDow; i++) cells += '<span></span>';
    for (let d = 1; d <= total; d++) {
      const key = toKey(new Date(y, m, d)), rec = DataService.getRecord(key);
      if (rec) { cnt++; sum += rec.score; }
      cells += `<button class="yr-dot${key === TODAY_KEY ? ' is-today' : ''}" data-key="${key}" ${rec ? `data-level="${calLevel(rec.score)}"` : ''} aria-label="${m + 1}월 ${d}일 ${rec ? `스트레스 ${fmt(rec.score)}점` : '기록 없음'}"></button>`;
    }
    html += `<section class="yr-month">
      <button class="yr-head" data-month="${m}" aria-label="${m + 1}월 달력으로 보기"><b>${m + 1}월</b><span>${cnt ? `기록 ${cnt}일 · 평균 ${fmt(sum / cnt)}점` : '기록 없음'}</span></button>
      <div class="yr-dow" aria-hidden="true">${DOW_KO.map(d => `<i>${d}</i>`).join('')}</div>
      <div class="yr-days">${cells}</div>
    </section>`;
  }
  yearEl.innerHTML = html;
}

function markSelected() {
  document.querySelectorAll('.left [data-key]').forEach(b => {
    const on = b.dataset.key === state.selected;
    b.classList.toggle('is-selected', on);
    if (!b.classList.contains('wk-bar')) b.setAttribute('aria-pressed', on);
  });
}
/* 원 크기를 행 높이 / 열 너비에 맞춰 일정하게 유지 (월간) */
function layoutCalendar() {
  if (state.view !== 'month' || !daysEl.clientWidth) return;
  const rows = Number(daysEl.style.getPropertyValue('--rows')) || 5;
  const mobile = matchMedia('(max-width:1000px)').matches;
  const colW = daysEl.clientWidth / 7;
  let circ;
  if (mobile) circ = Math.min(colW * 0.86, rem(10.2));
  else {
    const avail = daysEl.parentElement.clientHeight - daysEl.offsetTop - rem(3.2);
    const rowH = Math.min(rem(14.8), avail / rows);
    circ = Math.min(rem(10.2), rowH * 0.8, colW * 0.74);
  }
  daysEl.style.setProperty('--circ', circ + 'px');
  daysEl.style.setProperty('--numsize', Math.min(rem(3.6), circ * 0.36) + 'px');
}
leftEl.addEventListener('click', e => {
  const head = e.target.closest('.yr-head');
  if (head) { state.m = +head.dataset.month; setView('month'); return; }
  const btn = e.target.closest('[data-key]');
  if (btn && btn.closest('#days, #dayView, #weekView, #yearView')) selectDate(btn.dataset.key);
});
function setView(v) {
  state.view = v;
  try { localStorage.setItem('nms-chart-view', v); } catch (e) {}
  if (v === 'week') state.wk = weekStart(keyToDate(state.selected));
  renderCalendar();
}
document.querySelectorAll('.view-seg [data-view]').forEach(b => b.addEventListener('click', () => setView(b.dataset.view)));
$('#prevMonth').addEventListener('click', () => shiftPeriod(-1));
$('#nextMonth').addEventListener('click', () => shiftPeriod(1));
$('#todayBtn').addEventListener('click', () => { state.y = TODAY.getFullYear(); state.m = TODAY.getMonth(); state.wk = weekStart(TODAY); renderCalendar(); selectDate(TODAY_KEY); });
function shiftPeriod(dir) {
  if (state.view === 'day') return selectDate(toKey(addDays(keyToDate(state.selected), dir)));
  if (state.view === 'week') state.wk = addDays(state.wk, 7 * dir);
  else if (state.view === 'year') state.y += dir;
  else { const d = new Date(state.y, state.m + dir, 1); state.y = d.getFullYear(); state.m = d.getMonth(); }
  renderCalendar();
}
const shiftMonth = shiftPeriod;   // 예전 이름
document.addEventListener('keydown', e => {
  if (e.target.closest('input,textarea')) return;
  if (e.key === 'ArrowLeft' && e.altKey) shiftPeriod(-1);
  if (e.key === 'ArrowRight' && e.altKey) shiftPeriod(1);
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
function selectDate(key, { instant = false } = {}) {
  state.selected = key;
  const d = keyToDate(key);
  // 보고 있는 기간 밖의 날짜면 그 기간으로 이동 (주간 · 월간 · 연간)
  const ws = weekStart(d), outside =
    state.view === 'day' ? true :
    state.view === 'week' ? ws.getTime() !== state.wk.getTime() :
    state.view === 'year' ? d.getFullYear() !== state.y :
    d.getFullYear() !== state.y || d.getMonth() !== state.m;
  state.wk = state.view === 'week' && !outside ? state.wk : ws;
  if (state.view !== 'year' || outside) { state.y = d.getFullYear(); state.m = d.getMonth(); }
  if (outside) renderCalendar(); else markSelected();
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
  const c = rec ? characterFor(rec) : { kind: 'cozy', form: 'relax' };
  const info = CHARACTERS[c.kind];
  window.__CHAR = { ...c, empty: !rec };
  window.dispatchEvent(new CustomEvent('character:state', { detail: window.__CHAR }));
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
  if (!rec) { renderEmpty(key); return; }
  renderHero(rec);
  renderBubbles(rec);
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
  const st = STRESS_TYPES[rec.stype];
  $('#stateWord').textContent = st.ko;
  $('#stateWord').style.setProperty('--sw', st.color);
  $('#stateWord').title = `${st.desc} · 추천 해소 ${st.release}`;
  $('#bigScore').innerHTML = `<span id="scoreNum"></span><small>점</small>`;
  const n = $('#scoreNum'); counters.set(n, state.prev.score || 0); countTo(n, rec.score);
  $('#heroCopy').innerHTML = `<p>${cs.message}</p><p style="margin-top:1.2rem">${monthCompare(rec)}</p>`;
}

/* ---------- 01. BUBBLES ---------- */
const bubbleEls = {};
TYPE_ORDER.forEach(k => {
  const b = document.createElement('div');
  b.className = 'bubble'; b.dataset.k = k;
  b.innerHTML = '<span class="b-label"></span><span class="b-val"></span>';
  $('#bubbles').appendChild(b); bubbleEls[k] = b;
});
const BUBBLE_SLOTS = [192, 322, 34, 150, 258, 96];   // 큰 원 주변 배치 각도(도) — 시안 배치 기준
function renderBubbles(rec) {
  const box = $('#bubbles');
  const W = box.clientWidth, H = box.clientHeight;
  const entries = Object.entries(rec.types).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const max = entries[0][1];
  /* 1) 기준 크기(큰 원 = 1)로 버블을 서로 맞닿게 배치 */
  const GAP = 0.05, MIN = 0.3;
  const items = entries.map(([k, v], i) => {
    if (i === 0) return { k, v, i, d: 1, x: 0, y: 0 };
    const d = Math.max(MIN, Math.sqrt(v / max) * 0.88);
    return { k, v, i, d };
  });
  const placed = [items[0]];
  items.slice(1).forEach(it => {
    let a = BUBBLE_SLOTS[(it.i - 1) % BUBBLE_SLOTS.length] * Math.PI / 180;
    let dist = 0.5 + it.d / 2 + GAP;
    // 이미 놓인 원과 겹치면 바깥으로 조금씩 밀어냄
    for (let tries = 0; tries < 60; tries++) {
      it.x = Math.cos(a) * dist; it.y = Math.sin(a) * dist;
      const hit = placed.some(o => Math.hypot(o.x - it.x, o.y - it.y) < (o.d + it.d) / 2 + GAP * 0.8);
      if (!hit) break;
      dist += 0.02; a += 0.03;
    }
    placed.push(it);
  });
  /* 2) 전체 묶음을 칸에 비율대로 맞춤 (가로·세로 여백 동일, 중앙 정렬) */
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  placed.forEach(o => { x0 = Math.min(x0, o.x - o.d / 2); x1 = Math.max(x1, o.x + o.d / 2); y0 = Math.min(y0, o.y - o.d / 2); y1 = Math.max(y1, o.y + o.d / 2); });
  const pad = rem(1);
  const scale = Math.min((W - pad * 2) / (x1 - x0), (H - pad * 2) / (y1 - y0), rem(26));
  const ox = W / 2 - (x0 + x1) / 2 * scale, oy = H / 2 - (y0 + y1) / 2 * scale;
  const cx = W / 2, cy = H / 2;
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
    val.style.fontSize = Math.max(rem(1.2), Math.min(rem(1.6), d * 0.09)) + 'px';
    el.title = `${info.label} ${o.v}%`;
  });
  TYPE_ORDER.filter(k => !used.has(k)).forEach(k => {
    const el = bubbleEls[k];
    el.classList.remove('on');
    Object.assign(el.style, { width: '0px', height: '0px', left: cx + 'px', top: cy + 'px' });
  });
  // 분석 문장
  const top = TYPE_INFO[entries[0][0]].label;
  const d = keyToDate(rec.date);
  const monthSum = {};
  DataService.getMonth(d.getFullYear(), d.getMonth()).forEach(r => Object.entries(r.types).forEach(([k, v]) => monthSum[k] = (monthSum[k] || 0) + v));
  const monthTop = TYPE_INFO[Object.entries(monthSum).sort((a, b) => b[1] - a[1])[0][0]].label;
  $('#bubbleCopy').innerHTML = `이날은 주로 <b>${top} 영역</b>에서 스트레스를 받으셨어요.<br>이번 달에는 <b>${monthTop} 영역</b>에서 스트레스를 가장 많이 받으셨네요.`;
}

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

  // BEFORE / AFTER
  const G = $('#baGraphic'), gw = G.clientWidth, gh = G.clientHeight;
  /* AFTER(해소 후)를 크게 강조하고, BEFORE는 작은 원으로 뒤에 배치 */
  const dA = Math.min(gh * 0.94, gw * 0.7);
  const dB = Math.max(rem(9), dA * (0.5 + 0.12 * Math.min(1, rec.before / SCORE_MAX)));
  Object.assign($('#baBefore').style, { width: dB + 'px', height: dB + 'px', left: '0px', top: '0px' });
  Object.assign($('#baAfter').style, { width: dA + 'px', height: dA + 'px', left: Math.min(gw - dA, dB * 0.62) + 'px', top: (gh - dA) + 'px' });
  countTo($('#baBeforeVal'), rec.before);
  countTo($('#mBefore'), rec.before);
  countTo($('#mAfter'), rec.after);
  countTo($('#baAfterVal'), rec.after);
  const drop = rec.before - rec.after;
  countTo($('#baDrop'), drop, { prefix: '−' });
  $('#baPct').textContent = `스트레스 ${Math.round(drop / rec.before * 100)}% 완화`;
  $('#segAfter').style.width = rec.after / SCORE_MAX * 100 + '%';
  Object.assign($('#segDrop').style, { left: rec.after / SCORE_MAX * 100 + '%', width: drop / SCORE_MAX * 100 + '%' });

  // 효과적인 방법
  const sorted = METHOD_ORDER.slice().sort((a, b) => rec.methods[b] - rec.methods[a]);
  $('#methods').innerHTML = sorted.map(m => {
    const v = rec.methods[m], isBest = m === best && v > 0;
    return `<li class="method${isBest ? ' is-best' : ''}${v === 0 ? ' is-zero' : ''}">
      <span class="en">${m}${isBest ? '<span class="best-pill">BEST</span>' : ''}</span>
      <span class="kr">${METHOD_INFO[m].ko}</span>
      <span class="track"><span class="fill" data-w="${v}"></span></span>
      <span class="v">${v === 0 ? '이용 안 함' : `${v}<small>%</small>`}</span>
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
  name.querySelector('span').textContent = lv.label;
  $('#lvDesc').innerHTML = `<b>${lv.ko} 단계</b> · ${lv.desc}`;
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
        <span class="sol-title">${s.title}</span>
        <span class="sol-kind">${s.kind}</span>
        <span class="sol-plus" aria-hidden="true"></span>
      </button>
      <div class="sol-panel" id="sol-p${i}" role="region"><div>
        <div class="sol-detail">
          <section><h5><span class="ok">WHY</span>추천하는 이유</h5><p>${s.reason}</p></section>
          <section><h5><span class="ok">HOW</span>구체적인 실천 방법</h5><ol>${s.steps.map(t => `<li>${t}</li>`).join('')}</ol></section>
          <section><h5><span class="ok">TIME</span>예상 소요 시간</h5><p class="time">${s.time}</p></section>
          <section><h5><span class="ok">CHANGE</span>기대할 수 있는 변화</h5><p>${s.effect}</p></section>
        </div>
      </div></div>
    </li>`).join('');
}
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
  $('#stateWord').textContent = 'EMPTY';
  $('#stateWord').style.setProperty('--sw', CHARACTER_STATES.empty.color);
  $('#bigScore').innerHTML = '<span>?</span><small>점</small>';
  state.prev = { score: 0 };
  const future = key > TODAY_KEY;
  $('#heroCopy').innerHTML = `<p><b>${d.getMonth() + 1}월 ${d.getDate()}일 ${DOW_KO[d.getDay()]}요일</b>은<br>아직 기록이 없는 날입니다.</p>`;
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
document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => {
  const sec = document.getElementById(t.dataset.target);
  const bar = $('.subbar').offsetHeight;
  if (matchMedia('(max-width:1000px)').matches) window.scrollTo({ top: sec.getBoundingClientRect().top + scrollY - bar - rem(8) + 1, behavior: 'smooth' });
  else right.scrollTo({ top: sec.offsetTop - bar + 1, behavior: 'smooth' });
}));
function spy() {
  const mobile = matchMedia('(max-width:1000px)').matches;
  const line = (mobile ? 0 : right.getBoundingClientRect().top) + $('.subbar').offsetHeight + (mobile ? rem(8) : 0) + 40;
  let cur = 'sec-type';
  ['sec-type', 'sec-release', 'sec-index'].forEach(id => { const s = document.getElementById(id); if (s.offsetParent && s.getBoundingClientRect().top <= line) cur = id; });
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('is-active', t.dataset.target === cur));
}
right.addEventListener('scroll', spy, { passive: true });
window.addEventListener('scroll', spy, { passive: true });

/* ---------- RESIZE ---------- */
let rsz;
window.addEventListener('resize', () => {
  cancelAnimationFrame(rsz);
  rsz = requestAnimationFrame(() => {
    layoutCalendar(); fitTitle();
    const rec = DataService.getRecord(state.selected);
    if (rec) { renderBubbles(rec); renderRelease(rec); }
  });
});

/* ---------- 해소 기록 : 더 보기 / 접기 ---------- */
$('#logsMore').addEventListener('click', () => {
  const list = $('#logs'), more = $('#logsMore'), open = !list.classList.contains('is-open');
  list.classList.toggle('is-open', open); more.setAttribute('aria-expanded', open);
  const rest = list.querySelectorAll('.log.more').length;
  more.querySelector('span').textContent = open ? '접기' : `나머지 기록 ${rest}개 더 보기`;
});

/* ---------- 세로선 끌어서 달력 · 결과 영역 크기 조절 ----------
   SPLIT : 왼쪽(달력) 폭 % — 기본값 · 최소 · 최대. 두 번 누르면 기본값으로, 키보드 ← → 로도 조절 */
const SPLIT = { def: 61, min: 38, max: 72 };
{
  const main = $('.main'), bar = $('#splitter');
  const apply = (pct, save) => {
    pct = Math.max(SPLIT.min, Math.min(SPLIT.max, pct));
    main.style.setProperty('--split', pct + '%');
    bar.setAttribute('aria-valuenow', Math.round(pct));
    if (save) try { localStorage.setItem('nms-chart-split', pct); } catch (e) {}
    cancelAnimationFrame(apply.raf);
    apply.raf = requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
  };
  bar.setAttribute('aria-valuemin', SPLIT.min); bar.setAttribute('aria-valuemax', SPLIT.max);
  let saved = NaN; try { saved = parseFloat(localStorage.getItem('nms-chart-split')); } catch (e) {}
  apply(isNaN(saved) ? SPLIT.def : saved, false);
  let drag = null;
  bar.addEventListener('pointerdown', e => {
    e.preventDefault(); bar.setPointerCapture(e.pointerId);
    drag = main.getBoundingClientRect(); document.body.classList.add('is-splitting');
  });
  bar.addEventListener('pointermove', e => { if (drag) apply((e.clientX - drag.left) / drag.width * 100, false); });
  const end = e => {
    if (!drag) return; drag = null; document.body.classList.remove('is-splitting');
    apply(parseFloat(main.style.getPropertyValue('--split')), true);
  };
  bar.addEventListener('pointerup', end); bar.addEventListener('pointercancel', end);
  bar.addEventListener('dblclick', () => apply(SPLIT.def, true));
  bar.addEventListener('keydown', e => {
    const cur = parseFloat(main.style.getPropertyValue('--split')) || SPLIT.def;
    if (e.key === 'ArrowLeft') { e.preventDefault(); apply(cur - 2, true); }
    if (e.key === 'ArrowRight') { e.preventDefault(); apply(cur + 2, true); }
  });
}

/* ---------- INIT ---------- */
renderCalendar();
document.fonts.ready.then(layoutCalendar);
selectDate(state.selected, { instant: true });
/* 3D가 로드되지 않으면 2D 대체 캐릭터 표시 */
setTimeout(() => { if (!window.__3D_READY) document.documentElement.classList.add('no-3d'); }, 7000);
