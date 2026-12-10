/* =============================================================
   NO MORE STRESS — 쇼핑하기 (game/game-shop.html 전용)
   -------------------------------------------------------------
   매대 3단 × 기본 상품 9개 → 올리면 이름 · 가격 / 누르면 장바구니에 담기
   화면 오른쪽 › 버튼 → 내 상품만 진열하는 빈 매대가 새로 생겨요
   장바구니 → 영수증 → 구매 완료 · 내 상품 추가(배경 제거 → 이름 · 가격 → 매대)
   CAM OFF: 마우스 · 손가락 / CAM ON: 검지 끝 커서 + 엄지·검지 집기(핀치)로 선택

   목차
   0. 결과 저장 (onGameResult) — 나중에 CHART 에 쓰일 숫자를 한곳에 모아요
   1. 설정값 (CFG · 선반 위치 · 기본 상품 이름 · 가격)
   2. 효과음
   3. 데이터
   4. 레이아웃
   5. 장바구니
   6. 영수증 → 구매 완료
   7. 사용자 상품 추가 · 옆 매대(› ‹ 버튼으로 빈 매대 넘기기)
   8. CAM ON
   9. CAM ON / OFF
   ============================================================= */

/* ---------- 0. 결과 저장 ----------
   영수증에서 '구매하기'를 누를 때 불려요. sessionStorage 'nms:lastGame' 에 저장 */
function onGameResult(result) {
  try { sessionStorage.setItem('nms:lastGame', JSON.stringify({ game: 'shopping', at: Date.now(), ...result })); } catch (e) {}
}
function gameResult() {
  return {
    items: totalQty(),                                        // 산 물건 개수
    kinds: CART.size,                                         // 상품 종류 수
    total: totalPrice(),                                      // 총 금액 (가상)
    mode: S.mode === 'on' ? 'cam' : 'screen'                  // 캠 켜고 / 캠 없이
  };
}

/* ---------- 1. 설정값 ---------- */
const CFG = {
  mpWasm: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
  handModel: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
  bgRemoval: 'https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/+esm',
  pinchOn: 0.32, pinchOff: 0.48,
  exitUrl: '../game.html',   // '그만 쇼핑하기' 를 누르면 이동할 페이지 (GAME 목록)
};
/* 매장 이미지 좌표 (원본 1672×941 px 기준) — 선반 위치 */
const IMG = { w: 1672, h: 941 };
const SHELVES = [                          // base: 상품이 놓이는 선반 윗면 y, top: 위 칸(또는 등판 위) y
  { base: 352, top: 214, x0: 395, x1: 1285 },
  { base: 548, top: 386, x0: 395, x1: 1285 },
  { base: 744, top: 582, x0: 385, x1: 1295 },
];
// 기본 상품 (첨부 이미지 순서 그대로) — fit: 칸 안에서의 크기 비율
const DEFAULTS = [
  { id: 'laptop',     name: '노트북',         price: 1000000,  img: '../assets/images/shop/laptop.webp',     fit: 0.92 },
  { id: 'cosmetics',  name: '화장품 세트',     price: 50000,    img: '../assets/images/shop/cosmetics.webp',  fit: 0.86 },
  { id: 'switch2',    name: '닌텐도 스위치 2', price: 758000,   img: '../assets/images/shop/switch2.webp',    fit: 0.9 },
  { id: 'car',        name: '자동차',          price: 20000000, img: '../assets/images/shop/car.webp',        fit: 0.95 },
  { id: 'ring',       name: '사파이어 반지',   price: 5000000,  img: '../assets/images/shop/ring.webp',       fit: 0.6 },
  { id: 'book',       name: '책',              price: 20000,    img: '../assets/images/shop/book.webp',       fit: 0.86 },
  { id: 'airpodsmax', name: '에어팟 맥스',     price: 849000,   img: '../assets/images/shop/airpodsmax.webp', fit: 0.92 },
  { id: 'sweater',    name: '옷',              price: 55000,    img: '../assets/images/shop/sweater.webp',    fit: 0.86 },
  { id: 'perfume',    name: '향수',            price: 150000,   img: '../assets/images/shop/perfume.webp',    fit: 0.8 },
];

const $ = s => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const won = n => Math.round(n).toLocaleString('en-US') + '₩';
const stage = $('#stage'), store = $('#store'), shelfEl = $('#shelf'), video = $('#cam'), camBtn = $('#camBtn');
const S = { mode: 'off', camActive: false, mpReady: false, mpLoading: false };


/* =====================================================================
   2. 효과음 — Web Audio 합성 (파일 없음). 부드러운 마림바 · 종 · 종이 소리 위주
   ===================================================================== */
const SND = (() => {
  let ctx = null, out = null, noise = null, verb = null;
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3; comp.connect(ctx.destination);
    out = ctx.createGain(); out.gain.value = 0.8; out.connect(comp);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    verb = ctx.createConvolver(); const ir = ctx.createBuffer(2, ctx.sampleRate * 1.2, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / x.length, 3.5); }
    verb.buffer = ir; const vg = ctx.createGain(); vg.gain.value = 0.22; verb.connect(vg); vg.connect(out);
  }
  const T = () => ctx.currentTime;
  // 부드러운 음 (사인 + 약한 배음, 저역통과) — 마림바/실로폰 느낌
  function tone(f, at = 0, { dur = 0.35, vol = 0.12, type = 'sine', glide = 0, wet = 0.3, harm = 0.25 } = {}) {
    if (!ctx) return; const t = T() + at;
    const g = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(9000, f * 5);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lp.connect(g); g.connect(out); if (wet) { const w = ctx.createGain(); w.gain.value = wet; g.connect(w); w.connect(verb); }
    for (const [m, k] of [[1, 1], [4, harm]]) {
      if (!k) continue; const o = ctx.createOscillator(), og = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f * m, t);
      if (glide) o.frequency.exponentialRampToValueAtTime(f * m * glide, t + dur * 0.6);
      og.gain.setValueAtTime(k, t); if (m > 1) og.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.25);
      o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + 0.05);
    }
  }
  function hiss({ at = 0, dur = 0.1, vol = 0.06, f = 3000, q = 0.8, type = 'bandpass', sweep = null, a = 0.005 } = {}) {
    if (!ctx) return; const t = T() + at, s = ctx.createBufferSource(); s.buffer = noise;
    const b = ctx.createBiquadFilter(); b.type = type; b.frequency.setValueAtTime(f, t); b.Q.value = q; if (sweep) b.frequency.exponentialRampToValueAtTime(sweep, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  let lastHover = 0;
  return {
    init,
    hover() { if (!ctx || T() - lastHover < 0.07) return; lastHover = T(); tone(1568, 0, { dur: 0.08, vol: 0.025, wet: 0, harm: 0 }); },            // 아주 작은 톡
    click() { tone(880, 0, { dur: 0.09, vol: 0.05, wet: 0.05, harm: 0.1 }); hiss({ dur: 0.03, vol: 0.02, f: 4000 }); },                             // 버튼 딸깍
    add() {                                                                                                                                      // 상품 담기: 뽀옹 + 띵
      tone(520, 0, { dur: 0.16, vol: 0.13, glide: 1.9, wet: 0.1, harm: 0 });
      tone(1318.5, 0.07, { dur: 0.35, vol: 0.07 }); tone(1975.5, 0.12, { dur: 0.4, vol: 0.045 });
    },
    land() { tone(2093, 0, { dur: 0.18, vol: 0.035, wet: 0.2, harm: 0.1 }); hiss({ dur: 0.05, vol: 0.02, f: 6000 }); },                             // 장바구니에 쏙
    open() { hiss({ dur: 0.18, vol: 0.05, f: 900, sweep: 2600, a: 0.05 }); tone(784, 0.03, { dur: 0.14, vol: 0.05, harm: 0.1, wet: 0.1 }); },
    close() { hiss({ dur: 0.16, vol: 0.04, f: 2400, sweep: 800, a: 0.03 }); tone(587, 0.02, { dur: 0.12, vol: 0.04, harm: 0.1, wet: 0.1 }); },
    plus() { tone(988, 0, { dur: 0.12, vol: 0.07, harm: 0.15 }); tone(1318.5, 0.05, { dur: 0.14, vol: 0.05 }); },
    minus() { tone(988, 0, { dur: 0.12, vol: 0.07, harm: 0.15 }); tone(740, 0.05, { dur: 0.14, vol: 0.05 }); },
    remove() { tone(660, 0, { dur: 0.22, vol: 0.08, glide: 0.5, harm: 0 }); hiss({ dur: 0.18, vol: 0.04, f: 1800, sweep: 500 }); },               // 쓰윽 빠짐
    receipt() {                                                                                                                                  // 영수증 출력: 지지직
      for (let i = 0; i < 9; i++) hiss({ at: i * 0.055, dur: 0.045, vol: 0.05, f: 2600 + (i % 2) * 900, q: 2, a: 0.003 });
      hiss({ at: 0.52, dur: 0.12, vol: 0.05, f: 5000, type: 'highpass' });                                                                       // 종이 찢는 소리
    },
    pay() {                                                                                                                                      // 최종 구매: 계산대 '철컥' + 금전등록기 종 '차링~'
      hiss({ dur: 0.07, vol: 0.12, f: 1200, q: 1.5 }); tone(196, 0, { dur: 0.12, vol: 0.12, harm: 0, wet: 0 });
      hiss({ at: 0.08, dur: 0.25, vol: 0.05, f: 3000, sweep: 1500 });
      tone(2637, 0.14, { dur: 1.2, vol: 0.08, harm: 0.4, wet: 0.5 }); tone(3520, 0.17, { dur: 1.1, vol: 0.06, harm: 0.4, wet: 0.5 });
      tone(3951, 0.2, { dur: 1.0, vol: 0.045, harm: 0.3, wet: 0.5 });
    },
    thanks() {                                                                                                                                   // 구매 완료: 반짝이는 상행 아르페지오
      [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568].forEach((f, i) => tone(f, i * 0.09, { dur: 0.8, vol: 0.075, wet: 0.45 }));
      for (let i = 0; i < 8; i++) tone(2093 * (1 + (i % 3) * 0.25), 0.6 + i * 0.08 + Math.random() * 0.04, { dur: 0.3, vol: 0.025, wet: 0.6, harm: 0 });
    },
    preparing() { tone(660, 0, { dur: 0.15, vol: 0.05, glide: 1.3, harm: 0 }); },
    ready() { tone(784, 0, { dur: 0.3, vol: 0.07 }); tone(1046.5, 0.08, { dur: 0.35, vol: 0.07 }); tone(1318.5, 0.16, { dur: 0.5, vol: 0.06 }); },  // 누끼 완료 '딴따란'
    shelve() { tone(392, 0, { dur: 0.18, vol: 0.1, glide: 2, harm: 0 }); tone(1568, 0.12, { dur: 0.45, vol: 0.06 }); hiss({ at: 0.05, dur: 0.12, vol: 0.03, f: 5000 }); },
    pinch() { tone(1175, 0, { dur: 0.06, vol: 0.03, wet: 0, harm: 0 }); },
  };
})();
window.addEventListener('pointerdown', () => SND.init(), { capture: true });
window.addEventListener('keydown', () => SND.init());

/* =====================================================================
   3. 데이터 — 상품(기본 + 사용자)은 하나의 구조, 장바구니는 상품 ID 기준 수량
   { id, name, price, img, custom, slot:{shelf, index} }
   ===================================================================== */
const PRODUCTS = DEFAULTS.map(p => ({ ...p, custom: false, slot: null, ar: 1 }));
const CART = new Map();                                // id → qty
const byId = id => PRODUCTS.find(p => p.id === id);

/* =====================================================================
   4. 레이아웃 — 매장 이미지를 화면에 맞추고(cover, 매대는 항상 보이게) 상품을 선반 좌표에 배치
   ===================================================================== */
let K = 1;
function layout() {
  const W = stage.clientWidth, H = stage.clientHeight;
  K = Math.max(W / IMG.w, H / IMG.h);
  K = Math.min(K, W / 1120);                            // 좁은 화면에서도 매대 양 끝이 잘리지 않게
  const dw = IMG.w * K, dh = IMG.h * K;
  Object.assign(store.style, { width: dw + 'px', height: dh + 'px', left: (W - dw) / 2 + 'px', top: Math.min(0, (H - dh) * 0.55) + Math.max(0, (H - dh) / 2) + 'px' });
  placeAll();
}
/* 선반 칸 배정: 기본 9개는 선반마다 3개씩. 추가 상품은 선반 1→2→3 순서로 이어서 배치,
   한 선반에 6개가 넘으면 매대 옆에 새 진열대를 만들어 확장 */
const EXTRA = [];                                       // 확장 진열대 DOM
/* ---------- 매대 페이지: 0 = 기본 매대(기본 상품 9개), 1~ = 사용자 상품만 놓는 빈 매대 ---------- */
const PAGE = { cur: 0, count: 1 };
const pageItems = pg => PRODUCTS.filter(p => (p.page || 0) === pg);
function assignSlots() {
  const items = pageItems(PAGE.cur), counts = [0, 0, 0];
  let ext = 0;
  if (PAGE.cur === 0) {
    // 기본 매대: 기본 9개는 선반마다 3개씩, 추가 상품은 선반 1→2→3 번갈아, 6개를 넘으면 옆 진열대
    const cap = Math.min(Math.max(3, Math.ceil(items.length / 3)), 6);
    let s = 0, d = 0;
    items.forEach(p => {
      if (!p.custom && d < 9) { p.slot = { shelf: Math.floor(d / 3), index: d % 3 }; counts[Math.floor(d / 3)]++; d++; return; }
      while (s < 3 && counts[s] >= cap) s++;
      if (s < 3) { p.slot = { shelf: s, index: counts[s]++ }; s = (s + 1) % 3; if (counts.every(c => c >= cap)) s = 3; }
      else p.slot = { shelf: 3 + Math.floor(ext / 6), index: ext++ % 6 };
    });
  } else {
    // 빈 매대: 맨 위 선반부터 왼쪽→오른쪽으로 채움 (선반당 3개, 많아지면 4~6개로 촘촘히, 그 이상은 옆 진열대)
    const cap = Math.min(Math.max(3, Math.ceil(items.length / 3)), 6);
    items.forEach((p, i) => {
      const s = Math.floor(i / cap);
      if (s < 3) { p.slot = { shelf: s, index: counts[s]++ }; }
      else p.slot = { shelf: 3 + Math.floor(ext / 6), index: ext++ % 6 };
    });
  }
  return { counts, stands: Math.ceil(ext / 6) };
}
function extraStand(k) {                                // 확장 진열대 (왼쪽 → 오른쪽 바닥에 2단 스탠드)
  if (!EXTRA[k]) {
    const el = document.createElement('div'); el.className = 'stand';
    el.innerHTML = '<i></i><i></i>'; shelfEl.appendChild(el); EXTRA[k] = el;
  }
  return EXTRA[k];
}
function standGeom(k) { const left = k % 2 === 0, x0 = left ? 40 : 1390, x1 = left ? 330 : 1640; return { x0, x1, boards: [{ base: 600 + Math.floor(k / 2) * 0, top: 470 }, { base: 800, top: 650 }] }; }
function placeAll() {
  const { counts, stands } = assignSlots();
  for (const p of PRODUCTS) {
    if (!p.el) continue;
    const here = (p.page || 0) === PAGE.cur;
    p.el.style.display = here ? '' : 'none';                // 다른 매대의 상품은 숨김
    if (!here) { if (p.el.classList.contains('hov')) setHover(p.el, false); continue; }
    let x0, x1, base, top, n, idx = p.slot.index;
    if (p.slot.shelf < 3) {
      const sh = SHELVES[p.slot.shelf]; x0 = sh.x0; x1 = sh.x1; base = sh.base; top = sh.top; n = Math.max(3, counts[p.slot.shelf]);
    } else {
      const k = p.slot.shelf - 3, g = standGeom(k), b = g.boards[Math.floor(idx / 3)]; extraStand(k);
      x0 = g.x0; x1 = g.x1; base = b.base; top = b.top; n = 3; idx = idx % 3;
    }
    const cw = (x1 - x0) / n, cx = x0 + cw * (idx + 0.5);
    const boxW = cw * 0.86, boxH = (base - top) * 0.9;
    const fit = p.fit || 0.88;
    let w = Math.min(boxW, boxH * p.ar) * fit, h = w / p.ar;
    if (h > boxH * fit) { h = boxH * fit; w = h * p.ar; }
    Object.assign(p.el.style, { left: (cx - w / 2) * K + 'px', top: (base - h) * K + 'px', width: w * K + 'px', height: h * K + 'px' });
  }
  EXTRA.forEach((el, k) => {
    el.style.display = k < stands ? '' : 'none';
    const g = standGeom(k);
    Object.assign(el.style, { left: g.x0 * K + 'px', top: (g.boards[0].top - 10) * K + 'px', width: (g.x1 - g.x0) * K + 'px', height: (g.boards[1].base + 40 - g.boards[0].top + 10) * K + 'px' });
    const bs = el.querySelectorAll('i');
    g.boards.forEach((b, j) => Object.assign(bs[j].style, { top: (b.base - g.boards[0].top + 10) * K + 'px' }));
  });
}

/* ---------- 상품 DOM ---------- */
function mountProduct(p) {
  const el = document.createElement('div'); el.className = 'product'; el.dataset.id = p.id;
  const im = document.createElement('img'); im.alt = p.name; im.draggable = false; im.src = p.img;
  const tip = document.createElement('div'); tip.className = 'tip';
  tip.innerHTML = '<b></b><span></span>'; tip.querySelector('b').textContent = p.name; tip.querySelector('span').textContent = won(p.price);
  el.append(im, tip); shelfEl.appendChild(el); p.el = el; p.imgEl = im; p.tipEl = tip;
  if (p.custom) {                                        // 사용자 상품: 수정 · 삭제
    const tools = document.createElement('div'); tools.className = 'ptools';
    tools.innerHTML = `<button class="pEdit" aria-label="edit">${SVG_PEN}</button><button class="pDel" aria-label="delete">${SVG_TRASH}</button>`;
    tools.querySelector('.pEdit').addEventListener('click', e => { e.stopPropagation(); openEdit(p); });
    tools.querySelector('.pDel').addEventListener('click', e => { e.stopPropagation(); askDelete(p); });
    el.appendChild(tools);
  }
  const ready = () => { p.ar = (im.naturalWidth || 1) / (im.naturalHeight || 1); placeAll(); };
  if (im.complete && im.naturalWidth) ready(); else im.addEventListener('load', ready, { once: true });
  // 마우스 (CAM OFF): 호버 = 정보, 클릭 = 담기
  el.addEventListener('pointerenter', () => { if (S.mode === 'off') setHover(el, true); });
  el.addEventListener('pointerleave', () => { if (S.mode === 'off') setHover(el, false); });
  el.addEventListener('click', () => { if (S.mode === 'off') addToCart(p.id); });
}
function setHover(el, on) { if (on && !el.classList.contains('hov')) SND.hover(); el.classList.toggle('hov', on); }

/* =====================================================================
   5. 장바구니
   ===================================================================== */
const badge = $('#badge'), cartBtn = $('#cartBtn'), cartEl = $('#cart'), cartList = $('#cartList'), buyBtn = $('#buyBtn');
const totalQty = () => [...CART.values()].reduce((a, b) => a + b, 0);
const totalPrice = () => [...CART].reduce((s, [id, q]) => s + (byId(id) ? byId(id).price * q : 0), 0);
function addToCart(id) {
  const p = byId(id); if (!p) return;
  CART.set(id, (CART.get(id) || 0) + 1);                // 같은 상품은 수량 증가 (제한 없음) · 매대 상품은 그대로
  SND.add();
  p.el.classList.remove('bump'); void p.el.offsetWidth; p.el.classList.add('bump');
  const r = p.el.getBoundingClientRect(), s = stage.getBoundingClientRect();
  const plus = document.createElement('div'); plus.className = 'plus1'; plus.textContent = '+1';
  plus.style.left = r.left - s.left + r.width / 2 + 'px'; plus.style.top = r.top - s.top - 10 + 'px'; stage.appendChild(plus);
  setTimeout(() => plus.remove(), 950);
  flyToCart(p, r, s);
  renderCart();
}
function flyToCart(p, r, s) {
  const c = cartBtn.getBoundingClientRect(), f = document.createElement('img'); f.className = 'flyer'; f.src = p.img;
  const w = Math.min(r.width, 90), h = w * r.height / r.width;
  Object.assign(f.style, { left: r.left - s.left + (r.width - w) / 2 + 'px', top: r.top - s.top + (r.height - h) / 2 + 'px', width: w + 'px', height: h + 'px' });
  stage.appendChild(f);
  const dx = c.left + c.width / 2 - (r.left + r.width / 2), dy = c.top + c.height / 2 - (r.top + r.height / 2);
  f.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${dx * 0.5}px,${dy * 0.5 - 80}px) scale(.7)`, opacity: 1, offset: 0.5 }, { transform: `translate(${dx}px,${dy}px) scale(.15)`, opacity: 0.2 }],
    { duration: 650, easing: 'cubic-bezier(.4,0,.6,1)' }).onfinish = () => { f.remove(); cartBtn.classList.remove('pop'); void cartBtn.offsetWidth; cartBtn.classList.add('pop'); SND.land(); };
}
const SVG_PEN = '<svg viewBox="0 0 16 16" fill="none" stroke="#3A3345" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10.5 2.5l3 3L6 13H3v-3z"/><path d="M9 4l3 3"/></svg>';
const SVG_X = '<svg viewBox="0 0 16 16" stroke="#3A3345" stroke-width="2" stroke-linecap="round"><path d="M3 3l10 10M13 3L3 13"/></svg>';
const SVG_TRASH = '<svg viewBox="0 0 16 16" fill="none" stroke="#3A3345" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4M6.8 6.5v4.5M9.2 6.5v4.5"/></svg>';
const SVG_EMPTY = '<svg viewBox="0 0 32 32" fill="none" stroke="#3A3345" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h4l3.2 15.2a2 2 0 0 0 2 1.6h11.6a2 2 0 0 0 2-1.5L28 10H8.4"/><circle cx="13" cy="26.5" r="1.8"/><circle cx="23.5" cy="26.5" r="1.8"/></svg>';
function renderCart() {
  const n = totalQty();
  badge.textContent = n; badge.hidden = n === 0;
  $('#sumCnt').textContent = `총 ${n.toLocaleString('en-US')}개`; $('#sumPrice').textContent = won(totalPrice());
  buyBtn.disabled = n === 0;
  cartList.innerHTML = '';
  if (!n) { cartList.innerHTML = `<div class="empty">${SVG_EMPTY}</div>`; return; }
  for (const [id, q] of CART) {
    const p = byId(id); if (!p) continue;
    const row = document.createElement('div'); row.className = 'row';
    row.innerHTML = `<div class="th"><img alt=""></div><div><div class="nm"></div><div class="pr"></div><div class="qty"><button class="sBtn minus" aria-label="minus">−</button><span></span><button class="sBtn plus" aria-label="plus">+</button></div></div><div class="rt"><button class="del" aria-label="delete">${SVG_TRASH}</button><div class="sub"></div></div>`;
    row.querySelector('img').src = p.img; row.querySelector('.nm').textContent = p.name; row.querySelector('.pr').textContent = won(p.price);
    row.querySelector('.qty span').textContent = q; row.querySelector('.sub').textContent = won(p.price * q);
    row.querySelector('.plus').onclick = e => { e.stopPropagation(); SND.plus(); CART.set(id, q + 1); renderCart(); };
    row.querySelector('.minus').onclick = e => { e.stopPropagation(); if (q - 1 <= 0) { SND.remove(); CART.delete(id); } else { SND.minus(); CART.set(id, q - 1); } renderCart(); };
    row.querySelector('.del').onclick = e => { e.stopPropagation(); SND.remove(); CART.delete(id); renderCart(); };
    cartList.appendChild(row);
  }
}
function openCart(on) { if (cartEl.hidden === on) (on ? SND.open : SND.close)(); cartEl.hidden = !on; }
cartBtn.addEventListener('click', e => { e.stopPropagation(); openCart(cartEl.hidden); });
$('#cartX').addEventListener('click', () => openCart(false));
cartEl.addEventListener('click', e => e.stopPropagation());

/* =====================================================================
   6. 영수증 → 구매 완료
   ===================================================================== */
const rcptDim = $('#rcptDim'), done = $('#done');
function openReceipt() {
  if (!totalQty()) return;
  const d = new Date(), z = n => String(n).padStart(2, '0');
  $('#rDate').textContent = `${d.getFullYear()}.${z(d.getMonth() + 1)}.${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`;
  const box = $('#rItems'); box.innerHTML = '';
  for (const [id, q] of CART) {
    const p = byId(id); if (!p) continue;
    const it = document.createElement('div'); it.className = 'rIt';
    it.innerHTML = '<div class="n"></div><div class="l"><span></span><b></b></div>';
    it.querySelector('.n').textContent = p.name; it.querySelector('.l span').textContent = `${won(p.price)} × ${q}`; it.querySelector('.l b').textContent = won(p.price * q);
    box.appendChild(it);
  }
  $('#rTotal').textContent = won(totalPrice()); $('#rCnt').textContent = `${totalQty().toLocaleString('en-US')} ITEMS`;
  openCart(false); rcptDim.hidden = false; SND.receipt();
}
buyBtn.addEventListener('click', openReceipt);
$('#rcptX').addEventListener('click', () => { SND.close(); rcptDim.hidden = true; });
$('#payBtn').addEventListener('click', () => { onGameResult(gameResult()); SND.pay(); rcptDim.hidden = true; setTimeout(() => SND.thanks(), 650); showDone(); });
function showDone() { done.hidden = false; done.classList.remove('show'); void done.offsetWidth; done.classList.add('show'); sparkles(); }
$('#moreBtn').addEventListener('click', () => {           // 더 쇼핑하기: 장바구니 비우고 매장으로 (진열은 그대로)
  SND.click(); CART.clear(); renderCart(); done.hidden = true; done.classList.remove('show');
});
$('#quitBtn').addEventListener('click', () => {           // 그만 쇼핑하기: 쇼핑 종료 → 메인(콘텐츠 선택) 페이지
  SND.click(); CART.clear(); renderCart(); stopCamera();
  if (CFG.exitUrl) { location.href = CFG.exitUrl; return; }
  if (document.referrer && history.length > 1) { history.back(); return; }
  done.hidden = true; done.classList.remove('show'); setOff();            // 돌아갈 페이지가 없으면 처음 화면으로
});
/* 반짝임 / 별 */
function sparkles() {
  const c = $('#sparkle'), x = c.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
  const W = c.clientWidth, H = c.clientHeight; c.width = W * dpr; c.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cols = ['#ACA0CC', '#FFD1DC', '#FFE7A8', '#CFE3FF', '#FFFFFF'];
  const P = Array.from({ length: 70 }, (_, i) => ({ x: W / 2 + (Math.random() - 0.5) * 120, y: H * 0.42, vx: (Math.random() - 0.5) * 900, vy: -Math.random() * 700 - 150, s: 6 + Math.random() * 12, r: Math.random() * 6, vr: (Math.random() - 0.5) * 8, c: cols[i % cols.length], d: Math.random() * 0.4, t: 0, star: i % 3 !== 0 }));
  const tw = Array.from({ length: 26 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: 5 + Math.random() * 10, ph: Math.random() * 6 }));
  let last = performance.now(), t0 = last;
  const star = (cx, cy, s, rot, col, a) => { x.save(); x.translate(cx, cy); x.rotate(rot); x.globalAlpha = a; x.fillStyle = col; x.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? s * 0.45 : s, an = k / 10 * Math.PI * 2 - Math.PI / 2; x.lineTo(Math.cos(an) * r, Math.sin(an) * r); } x.closePath(); x.fill(); x.restore(); };
  const glint = (cx, cy, s, a) => { x.save(); x.translate(cx, cy); x.globalAlpha = a; x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0, -s); x.quadraticCurveTo(s * .12, -s * .12, s, 0); x.quadraticCurveTo(s * .12, s * .12, 0, s); x.quadraticCurveTo(-s * .12, s * .12, -s, 0); x.quadraticCurveTo(-s * .12, -s * .12, 0, -s); x.fill(); x.restore(); };
  (function f(now) {
    if (done.hidden) { x.clearRect(0, 0, W, H); return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now; const T = (now - t0) / 1000;
    x.clearRect(0, 0, W, H);
    for (const p of P) { if (T < p.d) continue; p.t += dt; p.vy += 900 * dt; p.vx *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; const a = clamp(1 - p.t / 2.6, 0, 1);
      if (p.star) star(p.x, p.y, p.s, p.r, p.c, a); else { x.globalAlpha = a; x.fillStyle = p.c; x.beginPath(); x.arc(p.x, p.y, p.s * 0.35, 0, 7); x.fill(); } }
    x.globalAlpha = 1; x.shadowColor = 'rgba(172,160,204,.9)'; x.shadowBlur = 10;
    for (const g of tw) glint(g.x, g.y, g.s * (0.6 + 0.4 * Math.sin(T * 3 + g.ph)), 0.5 + 0.5 * Math.sin(T * 3 + g.ph));
    x.shadowBlur = 0;
    requestAnimationFrame(f);
  })(last);
}

/* =====================================================================
   7. 사용자 상품 추가 — 업로드 → 배경 제거(투명) → 이름 · 가격 → 매대
   ===================================================================== */
const addDim = $('#addDim'), fileIn = $('#fileIn'), pickV = $('#pickV'), loadV = $('#loadV'), formV = $('#formV');
const nameIn = $('#nameIn'), priceIn = $('#priceIn'), shelveBtn = $('#shelveBtn'), prevImg = $('#prevImg');
let pending = null;                                      // 누끼가 끝난 이미지 dataURL
let editing = null;                                      // 수정 중인 사용자 상품 (없으면 새 상품 추가)
function view(v) { pickV.hidden = v !== 'pick'; loadV.hidden = v !== 'load'; formV.hidden = v !== 'form'; }
function openAdd() { SND.open(); editing = null; pending = null; $('#addTitle').textContent = '상품 추가'; shelveBtn.textContent = '매대에 추가하기'; nameIn.value = ''; priceIn.value = ''; validate(); view('pick'); addDim.hidden = false; }
function openEdit(p) {                                   // 수정: 이름 · 가격 · 사진(사진 변경 → 다시 누끼)
  SND.open(); editing = p; pending = p.img; prevImg.src = p.img;
  $('#addTitle').textContent = '상품 수정'; shelveBtn.textContent = '수정하기';
  nameIn.value = p.name; priceIn.value = p.price.toLocaleString('en-US'); validate(); view('form'); addDim.hidden = false;
  setHover(p.el, false); handHover(null);
}
$('#rePick').addEventListener('click', e => { e.preventDefault(); SND.click(); fileIn.click(); });
$('#addBtn').addEventListener('click', openAdd);
$('#addX').addEventListener('click', () => { SND.close(); addDim.hidden = true; });
$('#pickBtn').addEventListener('click', () => { SND.click(); fileIn.click(); });
fileIn.addEventListener('change', () => { const f = fileIn.files[0]; fileIn.value = ''; if (f) processFile(f); });
pickV.addEventListener('dragover', e => { e.preventDefault(); pickV.classList.add('drag'); });
pickV.addEventListener('dragleave', () => pickV.classList.remove('drag'));
pickV.addEventListener('drop', e => { e.preventDefault(); pickV.classList.remove('drag'); const f = e.dataTransfer.files[0]; if (f) processFile(f); });
const OK = f => /^image\/(jpeg|png|webp)$/i.test(f.type) || /\.(jpe?g|png|webp)$/i.test(f.name);
async function processFile(file) {
  if (!OK(file)) return;
  view('load'); SND.preparing();                         // 처리가 끝날 때까지 '상품이 준비 중이에요'
  let out = null;
  try {
    let cut = null;
    try { cut = await aiCutout(file); } catch (e) { console.warn('AI 배경 제거 실패 → 색 기반 배경 제거', e); }
    if (!cut) {
      cut = await floodCutout(file);
      if (opaqueRatio(cut) < 0.08) cut = await blobToImage(file);    // 상품까지 지워졌으면 원본 사진 그대로 사용
    }
    out = trimToDataURL(cut);
  } catch (e) { console.error('이미지 처리 실패', e); }
  if (addDim.hidden) return;
  if (!out) { view(pending ? 'form' : 'pick'); return; }
  pending = out; prevImg.src = out; view('form'); SND.ready(); setTimeout(() => nameIn.focus(), 50); validate();
}
let bgLib = null;
async function aiCutout(file) {
  if (!bgLib) bgLib = await import(CFG.bgRemoval);
  const blob = await bgLib.removeBackground(file, { output: { format: 'image/png' } });
  return await blobToImage(blob);
}
const blobToImage = blob => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = URL.createObjectURL(blob); });
// 대체: 테두리 배경색에서 시작해 비슷한 색을 지워 나감 (단색 배경 사진용) — 결과는 실제 투명 픽셀
async function floodCutout(file) {
  const im = await blobToImage(file);
  const sc0 = Math.min(1, 900 / Math.max(im.naturalWidth, im.naturalHeight));
  const w = Math.round(im.naturalWidth * sc0), h = Math.round(im.naturalHeight * sc0);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0, w, h);
  const id = g.getImageData(0, 0, w, h), d = id.data, bg = new Uint8Array(w * h);
  const border = []; for (let x = 0; x < w; x++) border.push(x, (h - 1) * w + x); for (let y = 0; y < h; y++) border.push(y * w, y * w + w - 1);
  const col = i => [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]];
  const ref = [0, 1, 2].map(k => { const v = border.map(i => d[i * 4 + k]).sort((a, b) => a - b); return v[v.length >> 1]; });
  const dist2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  const TH = 48 ** 2, LOCAL = 26 ** 2, stack = [];
  for (const i of border) if (d[i * 4 + 3] < 20 || dist2(col(i), ref) < TH * 1.5) { bg[i] = 1; stack.push(i); }
  while (stack.length) {
    const i = stack.pop(), x = i % w, y = (i / w) | 0, ci = col(i);
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]) {
      if (j < 0 || bg[j]) continue;
      const cj = col(j);
      if (d[j * 4 + 3] < 20 || dist2(cj, ref) < TH || (dist2(cj, ci) < LOCAL && dist2(cj, ref) < TH * 3)) { bg[j] = 1; stack.push(j); }   // 배경색과 너무 다른 색으로는 번지지 않게
    }
  }
  const a = new Float32Array(w * h); for (let i = 0; i < w * h; i++) a[i] = bg[i] ? 0 : 1;
  const b2 = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h) { s += a[yy * w + xx]; n++; } } b2[y * w + x] = s / n; }
  for (let i = 0; i < w * h; i++) d[i * 4 + 3] = Math.min(d[i * 4 + 3], Math.round(255 * clamp((b2[i] - 0.15) / 0.7, 0, 1)));
  g.putImageData(id, 0, 0);
  return c;
}
// 남은(불투명한) 부분의 비율 — 배경 제거가 상품까지 지웠는지 확인용
function opaqueRatio(c) {
  const g = c.getContext('2d', { willReadFrequently: true }), d = g.getImageData(0, 0, c.width, c.height).data;
  let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 128) n++;
  return n / (c.width * c.height || 1);
}
// 투명 여백 잘라내고 최대 900px 로 → PNG dataURL
function trimToDataURL(src) {
  const sw = src.naturalWidth || src.width, sh = src.naturalHeight || src.height;
  const s0 = Math.min(1, 1400 / Math.max(sw, sh)), w = Math.round(sw * s0), h = Math.round(sh * s0);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 16) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1, k = Math.min(1, 900 / Math.max(cw, ch));
  const o = document.createElement('canvas'); o.width = Math.round(cw * k); o.height = Math.round(ch * k);
  o.getContext('2d').drawImage(c, x0, y0, cw, ch, 0, 0, o.width, o.height);
  return o.toDataURL('image/png');
}
// 가격: 숫자만 입력, 1,000,000 형식으로 표시
priceIn.addEventListener('input', () => { const v = priceIn.value.replace(/[^\d]/g, '').replace(/^0+(?=\d)/, '').slice(0, 13); priceIn.value = v ? Number(v).toLocaleString('en-US') : ''; validate(); });
nameIn.addEventListener('input', validate);
function validate() { shelveBtn.disabled = !(pending && nameIn.value.trim() && Number(priceIn.value.replace(/,/g, '')) > 0); }
shelveBtn.addEventListener('click', () => {
  if (shelveBtn.disabled) return;
  if (editing) {                                         // 수정 저장
    const p = editing; p.name = nameIn.value.trim(); p.price = Number(priceIn.value.replace(/,/g, ''));
    if (p.img !== pending) { p.img = pending; p.imgEl.src = pending; p.imgEl.addEventListener('load', () => { p.ar = p.imgEl.naturalWidth / p.imgEl.naturalHeight; placeAll(); }, { once: true }); }
    p.imgEl.alt = p.name; p.tipEl.querySelector('b').textContent = p.name; p.tipEl.querySelector('span').textContent = won(p.price);
    DB.put({ id: p.id, name: p.name, price: p.price, img: p.img, created: p.created, page: p.page || 0 }).catch(e => console.warn('저장 실패', e));
    addDim.hidden = true; editing = null; SND.shelve(); renderCart();               // 장바구니 가격도 바로 반영
    p.el.classList.remove('bump'); void p.el.offsetWidth; p.el.classList.add('bump');
    return;
  }
  const p = { id: 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: nameIn.value.trim(), price: Number(priceIn.value.replace(/,/g, '')), img: pending, custom: true, fit: 0.86, slot: null, ar: 1, created: Date.now(), page: PAGE.cur };
  PRODUCTS.push(p); mountProduct(p); placeAll(); renderPager();
  DB.put({ id: p.id, name: p.name, price: p.price, img: p.img, created: p.created, page: p.page }).catch(e => console.warn('저장 실패', e));
  addDim.hidden = true; SND.shelve();
  p.el.classList.add('bump'); setTimeout(() => setHover(p.el, false), 10);
});
/* 사용자 상품 삭제 (확인 후) — 매대 · 장바구니 · 저장소에서 제거, 나머지 상품은 다시 정렬 */
const delDim = $('#delDim'); let toDelete = null;
function askDelete(p) {
  SND.open(); toDelete = p; $('#delImg').src = p.img; $('#delMsg').textContent = `'${p.name}' 상품을 삭제할까요?`;
  setHover(p.el, false); handHover(null); delDim.hidden = false;
}
$('#delNo').addEventListener('click', () => { SND.close(); delDim.hidden = true; toDelete = null; });
$('#delYes').addEventListener('click', () => {
  const p = toDelete; delDim.hidden = true; toDelete = null; if (!p) return;
  SND.remove();
  const i = PRODUCTS.indexOf(p); if (i >= 0) PRODUCTS.splice(i, 1);
  p.el.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(.3) translateY(20%)', opacity: 0 }], { duration: 300, easing: 'ease-in' }).onfinish = () => { p.el.remove(); placeAll(); renderPager(); };
  CART.delete(p.id); renderCart();
  DB.del(p.id).catch(e => console.warn('삭제 실패', e));
});
/* ---------- 옆 매대로 이동: 마지막 매대에서 → 를 누르면 빈 매대가 새로 생김 ---------- */
const pgPrev = $('#pgPrev'), pgNext = $('#pgNext'), pgDots = $('#pgDots');
let paging = false;
function renderPager() {
  const lastEmpty = PAGE.cur === PAGE.count - 1 && PAGE.cur > 0 && pageItems(PAGE.cur).length === 0;
  pgPrev.hidden = PAGE.cur === 0;
  pgNext.hidden = lastEmpty;                               // 빈 매대가 이미 맨 끝이면 더 만들지 않음
  pgDots.innerHTML = '';
  for (let i = 0; i < PAGE.count; i++) { const d = document.createElement('i'); if (i === PAGE.cur) d.className = 'on'; pgDots.appendChild(d); }
  pgDots.hidden = PAGE.count < 2;
}
function goPage(dir) {
  if (paging) return;
  const to = PAGE.cur + dir; if (to < 0) return;
  if (to >= PAGE.count) PAGE.count = to + 1;               // 새 빈 매대
  paging = true; SND.open(); openCart(false); handHover(null);
  const out = store.animate([{ transform: 'translateX(0)', opacity: 1 }, { transform: `translateX(${-dir * 35}%)`, opacity: 0 }], { duration: 230, easing: 'cubic-bezier(.4,0,1,1)' });
  out.onfinish = () => {
    PAGE.cur = to; placeAll(); renderPager();
    store.animate([{ transform: `translateX(${dir * 35}%)`, opacity: 0 }, { transform: 'translateX(0)', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(0,0,.2,1)' }).onfinish = () => { paging = false; };
  };
}
pgPrev.addEventListener('click', e => { e.stopPropagation(); goPage(-1); });
pgNext.addEventListener('click', e => { e.stopPropagation(); goPage(1); });

/* IndexedDB — 새로고침 후에도 사용자 상품 유지 */
const DB = {
  db: null,
  open() { return this.db ? Promise.resolve(this.db) : new Promise((res, rej) => { const r = indexedDB.open('sunplewe-shop', 1); r.onupgradeneeded = () => r.result.createObjectStore('products', { keyPath: 'id' }); r.onsuccess = () => res(this.db = r.result); r.onerror = () => rej(r.error); }); },
  async tx(mode, fn) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction('products', mode), q = fn(t.objectStore('products')); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); },
  put(r) { return this.tx('readwrite', s => s.put(r)); },
  del(id) { return this.tx('readwrite', s => s.delete(id)); },
  all() { return this.tx('readonly', s => s.getAll()); },
};
async function loadSaved() {
  try {
    const recs = (await DB.all() || []).sort((a, b) => a.created - b.created);
    for (const r of recs) { const p = { ...r, page: r.page || 0, custom: true, fit: 0.86, slot: null, ar: 1 }; PRODUCTS.push(p); mountProduct(p); }
    PAGE.count = Math.max(1, ...PRODUCTS.map(p => (p.page || 0) + 1)); renderPager();
    placeAll();
  } catch (e) { console.warn('저장된 상품 불러오기 실패', e); }
}

/* =====================================================================
   8. CAM ON — 검지 끝 커서 + 핀치(엄지·검지) 로 선택
   ===================================================================== */
const fing = $('#fing');
const MP = { hand: null, files: null, Cls: null, delegate: 'GPU', lastVT: -1, lastTs: 0, missStart: 0, switches: 0, busy: false };
const HAND = { seen: false, everSeen: false, lastT: 0, x: 0, y: 0, pinch: false, hist: [], hover: null };
async function makeHand(delegate) {
  return MP.Cls.createFromOptions(MP.files, { baseOptions: { modelAssetPath: CFG.handModel, delegate }, runningMode: 'VIDEO', numHands: 1,
    minHandDetectionConfidence: 0.35, minHandPresenceConfidence: 0.35, minTrackingConfidence: 0.35 });
}
async function initVision() {
  try {
    const { FilesetResolver, HandLandmarker } = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs');
    MP.files = await FilesetResolver.forVisionTasks(CFG.mpWasm); MP.Cls = HandLandmarker;
    try { MP.hand = await makeHand('GPU'); MP.delegate = 'GPU'; } catch (e) { MP.hand = await makeHand('CPU'); MP.delegate = 'CPU'; }
    S.mpReady = true; console.log('hand model ready:', MP.delegate);
  } catch (e) { console.error('MediaPipe load failed', e); }
  S.mpLoading = false;
}
async function swapDelegate() {                          // 일부 PC 에서 GPU 결과가 비는 경우 → CPU 로 재시도
  if (MP.busy || MP.switches >= 4) return;
  MP.busy = true; const next = MP.delegate === 'GPU' ? 'CPU' : 'GPU';
  try { const h = await makeHand(next); const old = MP.hand; MP.hand = h; MP.delegate = next; MP.lastTs = 0; try { old.close(); } catch (_) {} console.log('hand delegate →', next); } catch (e) { console.warn(e); }
  MP.switches++; MP.missStart = 0; MP.busy = false;
}
function detect(now) {
  if (!S.mpReady || MP.busy || S.mode !== 'on' || !S.camActive || video.readyState < 2 || video.currentTime === MP.lastVT) return;
  MP.lastVT = video.currentTime;
  const ts = Math.max(now, MP.lastTs + 1); MP.lastTs = ts;
  try {
    const res = MP.hand.detectForVideo(video, ts), lm = res.landmarks && res.landmarks[0];
    if (lm) {
      MP.missStart = 0;
      const ix = 1 - lm[8].x, iy = lm[8].y;                       // 검지 끝 (거울 반전)
      const size = Math.hypot(lm[0].x - lm[9].x, lm[0].y - lm[9].y) || 0.1;
      feedHand(ix, iy, Math.hypot(lm[4].x - lm[8].x, lm[4].y - lm[8].y) / size, now);
    } else {
      if (!MP.missStart) MP.missStart = now;
      if (!HAND.everSeen && now - MP.missStart > 3500) { MP.missStart = 0; swapDelegate(); }
      if (HAND.seen && now - HAND.lastT > 400) { HAND.seen = false; HAND.pinch = false; handHover(null); fing.classList.remove('on', 'pinch'); }
    }
  } catch (e) { console.warn('detect', e); }
}
function feedHand(nx, ny, ratio, now) {
  // 카메라 가장자리까지 손을 뻗지 않아도 화면 끝에 닿도록 여유를 두고 매핑
  const W = stage.clientWidth, H = stage.clientHeight;
  const tx = clamp((nx - 0.12) / 0.76, 0, 1) * W, ty = clamp((ny - 0.1) / 0.72, 0, 1) * H;
  HAND.x = HAND.seen ? lerp(HAND.x, tx, 0.45) : tx; HAND.y = HAND.seen ? lerp(HAND.y, ty, 0.45) : ty;
  HAND.seen = HAND.everSeen = true; HAND.lastT = now;
  HAND.hist.push({ t: now, x: HAND.x, y: HAND.y }); while (HAND.hist.length && now - HAND.hist[0].t > 400) HAND.hist.shift();
  fing.classList.add('on'); fing.style.transform = `translate(${HAND.x}px,${HAND.y}px)` + (HAND.pinch ? ' scale(.7)' : '');
  const was = HAND.pinch;
  HAND.pinch = was ? ratio < CFG.pinchOff : ratio < CFG.pinchOn;
  fing.classList.toggle('pinch', HAND.pinch);
  if (!HAND.pinch) handHover(targetAt(HAND.x, HAND.y));
  if (HAND.pinch && !was) {                               // 핀치 한 번 = 한 번 선택 (유지해도 반복 안 됨, 벌렸다 다시 집어야 다음 선택)
    const p = HAND.hist.find(h => now - h.t <= 160) || HAND.hist[0];    // 손가락을 모으며 생기는 흔들림 전 위치
    const t = targetAt(p.x, p.y);
    SND.pinch(); if (t) activate(t);
  }
}
function targetAt(x, y) {
  const r = stage.getBoundingClientRect(), el = document.elementFromPoint(r.left + x, r.top + y);
  if (!el) return null;
  return el.closest('.product, button, .field');
}
function handHover(t) {
  if (HAND.hover === t) return;
  const prodOf = el => el && el.closest('.product');
  if (HAND.hover) { HAND.hover.classList.remove('hh'); const pp = prodOf(HAND.hover); if (pp && pp !== prodOf(t)) setHover(pp, false); }
  HAND.hover = t;
  if (t) { const pp = prodOf(t); if (pp) setHover(pp, true); if (!t.classList.contains('product')) t.classList.add('hh'); }   // 수정·삭제 버튼 위에서도 상품 강조 유지
}
function activate(t) {
  if (t.classList.contains('product')) { addToCart(t.dataset.id); return; }
  if (t.classList.contains('field')) { t.querySelector('input').focus(); return; }
  if (t.disabled) return;
  t.click();
}

/* =====================================================================
   9. CAM ON / OFF — 버튼 하나. 장바구니 · 상품 데이터는 두 모드가 공유
   ===================================================================== */
let loopOn = false;
function loop(now) { requestAnimationFrame(loop); detect(now); }
function stopCamera() {
  const st = video.srcObject; if (st) st.getTracks().forEach(t => t.stop());      // 카메라 스트림 완전 종료
  video.srcObject = null; S.camActive = false; MP.lastVT = -1;
  HAND.seen = false; HAND.pinch = false; handHover(null); fing.classList.remove('on', 'pinch');
}
function setOff() { stopCamera(); S.mode = 'off'; stage.classList.remove('on'); camBtn.textContent = 'CAM ON'; }
async function camOn() {
  camBtn.disabled = true;
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('getUserMedia unavailable (HTTPS / localhost 필요)');
    const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    video.srcObject = st; await new Promise(r => video.readyState >= 1 ? r() : (video.onloadedmetadata = r)); await video.play();
    S.camActive = true; S.mode = 'on'; stage.classList.add('on'); camBtn.textContent = 'CAM OFF';
    for (const p of PRODUCTS) if (p.el) setHover(p.el, false);
    if (!S.mpReady && !S.mpLoading) { S.mpLoading = true; initVision(); }
  } catch (e) { console.error('camera', e); setOff(); }
  camBtn.disabled = false;
}
camBtn.addEventListener('click', () => { SND.init(); SND.click(); camBtn.blur(); if (camBtn.disabled) return; if (S.mode === 'on') setOff(); else camOn(); });
document.addEventListener('click', e => { if (!cartEl.hidden && !cartEl.contains(e.target) && !cartBtn.contains(e.target) && !e.target.closest('.product')) openCart(false); });
window.addEventListener('resize', layout);
window.addEventListener('pagehide', stopCamera);                // 페이지를 나가면 카메라 끄기

/* --- 시작: 처음은 CAM OFF (마우스). 시작 선택창에서 '캠 켜고 하기'를 누르면 CAM ON 버튼이 눌려요 --- */
for (const p of PRODUCTS) mountProduct(p);
layout(); renderCart(); renderPager(); setOff();
loadSaved();
requestAnimationFrame(loop);
S.mpLoading = true; initVision();                           // 손 인식 모델 미리 준비
window.SHOP = { PAGE, goPage, PRODUCTS, CART, addToCart, feedHand, layout, S, HAND };     // 디버그
