/* SUNPLEWE — 화면 (메뉴 · HOME 인트로 · CHART 캘린더/분석 · SOLUTION 결과) */
'use strict';
const $ = (s, el = document) => el.querySelector(s);
const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
const DOW_EN = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const DOW_KO = ['일', '월', '화', '수', '목', '금', '토'];
const rem = v => v * parseFloat(getComputedStyle(document.documentElement).fontSize);

const TODAY = new Date();
const TODAY_KEY = toKey(TODAY);
const state = {
  y: TODAY.getFullYear(),
  m: TODAY.getMonth(),
  selected: DataService.latestUntil(TODAY_KEY) || TODAY_KEY,
  prev: { score: 0, before: 0, after: 0 }
};

const calLevel = s => CALENDAR_LEVELS.find(l => s <= l.max).key;
const riskLevel = s => RISK_LEVELS.find(l => s <= l.max);
const hasBatchim = w => { const c = w.charCodeAt(w.length - 1); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0; };
const josa = (w, a, b) => w + (hasBatchim(w) ? a : b);
const fmt = v => { const r = Math.round(v * 10) / 10; return Number.isInteger(r) ? String(r) : r.toFixed(1); };   // 10점 만점 · 소수점 한 자리
const avg = arr => arr.length ? arr.reduce((s, r) => s + r.score, 0) / arr.length : null;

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
   CALENDAR
   ========================================================= */
const daysEl = $('#days');
function renderCalendar() {
  const { y, m } = state;
  $('#yearPill').textContent = y;
  $('#monthName').textContent = MONTHS[m];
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
  markSelected();
  layoutCalendar();
}
function markSelected() {
  daysEl.querySelectorAll('.day').forEach(b => {
    const on = b.dataset.key === state.selected;
    b.classList.toggle('is-selected', on);
    b.setAttribute('aria-pressed', on);
  });
}
/* 원 크기를 행 높이 / 열 너비에 맞춰 일정하게 유지 */
function layoutCalendar() {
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
daysEl.addEventListener('click', e => {
  const btn = e.target.closest('.day');
  if (btn) selectDate(btn.dataset.key);
});
$('#prevMonth').addEventListener('click', () => shiftMonth(-1));
$('#nextMonth').addEventListener('click', () => shiftMonth(1));
$('#todayBtn').addEventListener('click', () => { state.y = TODAY.getFullYear(); state.m = TODAY.getMonth(); renderCalendar(); selectDate(TODAY_KEY); });
function shiftMonth(dir) {
  const d = new Date(state.y, state.m + dir, 1);
  state.y = d.getFullYear(); state.m = d.getMonth();
  renderCalendar();
}
document.addEventListener('keydown', e => {
  if (e.target.closest('input,textarea')) return;
  if (e.key === 'ArrowLeft' && e.altKey) shiftMonth(-1);
  if (e.key === 'ArrowRight' && e.altKey) shiftMonth(1);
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
  if (d.getFullYear() !== state.y || d.getMonth() !== state.m) { state.y = d.getFullYear(); state.m = d.getMonth(); renderCalendar(); }
  else markSelected();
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
  const actName = ACTIVITY_INFO[topAct.id].name;
  const st = STRESS_TYPES[rec.stype], linked = st.release;
  $('#relTitle').textContent = linked;   // 스트레스 유형과 연결된 해소 유형
  $('#relTitle').title = `${st.ko} → ${linked}`;
  $('#relCopy').innerHTML = best === linked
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
  $('#logs').innerHTML = rec.activities.map(a => {
    const info = ACTIVITY_INFO[a.id];
    return `<li class="log${a === topAct ? ' is-top' : ''}">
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
    ? '아직 오지 않은 날이에요.<br>이날 ANGER ROOM을 이용하면 이곳에 분석 결과가 채워져요.'
    : '이날은 스트레스 기록이 남아 있지 않아요.<br>ANGER ROOM에서 감정을 기록하면 분석 결과를 확인할 수 있어요.';
  const near = DataService.nearest(key);
  const monthRecs = DataService.getMonth(d.getFullYear(), d.getMonth()).filter(r => r.date !== near).slice(0, 3);
  const btn = (k, label) => { const r = DataService.getRecord(k), kd = keyToDate(k); return `<button class="jump-btn" data-key="${k}"><i style="background:${{ low: 'var(--lime)', mid: 'var(--lav-l)', high: 'var(--lav-d)' }[calLevel(r.score)]}">${kd.getDate()}</i>${label || `${kd.getMonth() + 1}월 ${kd.getDate()}일 보기`}</button>`; };
  $('#emptyJump').innerHTML = btn(near, `가장 가까운 기록 · ${keyToDate(near).getMonth() + 1}월 ${keyToDate(near).getDate()}일`) + monthRecs.map(r => btn(r.date)).join('');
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

/* ---------- PAGES : HOME(인트로·타이틀) / ANALYZE(설문) / SOLUTION(결과 · 추천 해소) / CHART(기록 · 분석) ---------- */
const PAGES = ['home', 'analyze', 'solution', 'chart'];
let gtoastTimer;
function showPage(page) {
  if (page === 'game') { location.href = 'game.html'; return; }   // [GAME 이식] GAME 은 따로 된 페이지(game.html)로 이동
  if (!PAGES.includes(page)) {
    $('#gtoast').classList.add('show');
    clearTimeout(gtoastTimer); gtoastTimer = setTimeout(() => $('#gtoast').classList.remove('show'), 1800);
    return;
  }
  document.body.dataset.page = page;
  document.querySelectorAll('.gnb a').forEach(a => a.dataset.page === page ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (location.hash !== '#' + page) history.replaceState(null, '', '#' + page);
  if (page === 'home') startIntro();
  else { $('#introVideo').pause(); layoutCalendar(); }
}
document.querySelectorAll('[data-page]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); showPage(a.dataset.page); }));
$('#startBtn').addEventListener('click', () => showPage('analyze'));

/* 인트로: 처음 한 번 영상 재생 → 끝나면(또는 SKIP) 타이틀 페이드 인 */
let introDone = false;
function finishIntro() {
  if (introDone) return;
  introDone = true;
  $('#intro').classList.add('done');
  $('#introVideo').pause();
  $('#soundBtn').hidden = true;
  requestAnimationFrame(() => $('#title').classList.add('show'));
}
function startIntro() {
  if (introDone) { $('#title').classList.add('show'); return; }
  const v = $('#introVideo');
  if (!v.getAttribute('src')) v.src = ASSETS.introVideo;
  v.addEventListener('ended', finishIntro, { once: true });
  v.addEventListener('error', finishIntro, { once: true });
  v.muted = false;
  const p = v.play();
  if (p && p.catch) p.catch(() => {
    // 브라우저가 소리 있는 자동 재생을 막으면: 음소거로 먼저 재생하고, 클릭 한 번에 소리 켜기
    v.muted = true;
    $('#soundBtn').hidden = false;
    const unmute = e => {
      if (e && e.target.closest && e.target.closest('#skipIntro')) return;
      v.muted = false; $('#soundBtn').hidden = true;
      if (v.paused && !introDone) v.play().catch(() => {});
      removeEventListener('pointerdown', unmute, true); removeEventListener('keydown', unmute, true);
    };
    addEventListener('pointerdown', unmute, true); addEventListener('keydown', unmute, true);
    v.play().catch(finishIntro);
  });
}
$('#skipIntro').addEventListener('click', finishIntro);

/* =========================================================
   ANALYZE : 결과 렌더링 — window.SUNPLEWE_RESULT.render({ type, name, score })
   ========================================================= */
const LEVEL_WORD = { low: '낮은편', mod: '보통', high: '높은편', vhigh: '매우 높은편' };
let currentResult = null;
function renderResult({ type = 'smash', name = USER.name, score = null, assign = false, surveyAt = null } = {}) {
  type = RESULT_ALIAS[type] || type;
  const T = RESULT_TYPES[type], S = STRESS_TYPES[type];
  if (!T || !S) { console.error(`[result] 알 수 없는 유형: "${type}" — 사용 가능: ${Object.keys(RESULT_TYPES).join(', ')}`); return; }
  currentResult = { type, name, score };
  try { localStorage.setItem('nms-rec-type', S.release); } catch (e) {}   // [GAME 이식] GAME 메인이 추천 유형(SMASH 등)을 먼저 보여주도록 저장
  try {   // [GAME 이식] 오늘의 캐릭터 — 게임 화면의 스트레스 게이지가 하루 동안 이 캐릭터를 보여줘요
    const GAUGE_CHAR = { punchy: 'pangchi', cozy: 'kozi', dopi: 'dopi', holly: 'molly' };
    const d = new Date(), p = n => (n < 10 ? '0' : '') + n;
    const today = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
    let had = null; try { had = JSON.parse(localStorage.getItem('nms-today-char')); } catch (e) {}
    // 설문을 마쳐 결과를 받았을 때(assign)만 배정해요. 그냥 메인을 다시 열었을 때는 오늘 배정이 없을 때만.
    if (GAUGE_CHAR[S.char] && (assign === true || (assign === 'ifEmpty' && !(had && had.date === today)))) localStorage.setItem('nms-today-char', JSON.stringify({ date: today, char: GAUGE_CHAR[S.char], type, level: assign === true ? score : (had && had.level), surveyAt: assign === true ? surveyAt : (had && had.surveyAt) }));
  } catch (e) {}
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
  if (!T || !T.rec.href) { e.preventDefault(); showPage('game'); }   // 이동할 페이지가 정해지면 rec.href 에 주소를 넣으면 됨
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
/* 타이틀: 'NO MORE' 폭을 'STRESS' 폭에 맞춰 양끝 정렬 */
function fitTitle() {
  const t1 = $('.t-1'), t2 = $('.t-2');
  t1.style.removeProperty('--t1-fs');
  const fs = parseFloat(getComputedStyle(t1).fontSize);
  const w1 = t1.getBoundingClientRect().width, w2 = t2.getBoundingClientRect().width;
  if (w1 && w2) t1.style.setProperty('--t1-fs', fs * w2 / w1 + 'px');
}
document.fonts.ready.then(fitTitle);
addEventListener('resize', fitTitle);

/* ---------- RESIZE ---------- */
let rsz;
window.addEventListener('resize', () => {
  cancelAnimationFrame(rsz);
  rsz = requestAnimationFrame(() => {
    layoutCalendar();
    const rec = DataService.getRecord(state.selected);
    if (rec) { renderBubbles(rec); renderRelease(rec); }
  });
});

/* ---------- INIT ---------- */
renderCalendar();
document.fonts.ready.then(layoutCalendar);
selectDate(state.selected, { instant: true });
/* ANALYZE 결과: URL(?type=smash&name=홍길동) → 없으면 가장 최근 기록의 유형 · 점수 */
{
  const q = new URLSearchParams(location.search);
  const latest = DataService.getRecord(DataService.latestUntil(TODAY_KEY) || '');
  renderResult({
    type: q.get('type') || (latest ? latest.stype : 'smash'),
    name: q.get('name') || USER.name,
    score: q.get('score') !== null ? Number(q.get('score')) : (q.get('type') ? null : latest && latest.score),
    assign: !q.get('type') && latest && !latest.fromGames && DataService.latestUntil(TODAY_KEY) === TODAY_KEY ? 'ifEmpty' : false   // 오늘 기록이 있으면 오늘의 캐릭터로
  });
}
showPage({ '#analyze': 'analyze', '#chart': 'chart', '#solution': 'solution' }[location.hash] || 'home');
/* 3D가 로드되지 않으면 2D 대체 캐릭터 표시 */
setTimeout(() => { if (!window.__3D_READY) document.documentElement.classList.add('no-3d'); }, 7000);
