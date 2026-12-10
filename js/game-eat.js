/* =============================================================
   NO MORE STRESS — 뭐 먹기 (먹방) (game/game-eat.html 전용)
   MUKBANG
   -------------------------------------------------------------
   원래 파일의 코드를 그대로 옮겼어요. 바꾼 곳:
   · 게임 자체 헤더를 빼고 사이트 공통 헤더 사용
   · 음식 단계 그림 → 사이트의 assets/images/eat 폴더 (용량을 줄이려고 .png → .webp 로 바꿨어요)
   · 내가 올린 음식은 이 브라우저 안(IndexedDB)에만 저장돼요. 서버로 보내지 않아요.
   ============================================================= */


/* ---------- 0. 게임 결과 모으기 ----------
   이 게임은 정해진 끝이 없어서 아직 부르는 곳이 없어요.
   CHART 에 남길 값이 정해지면 원하는 순간에 onGameResult({ ... }) 를 부르면 돼요.
   지금은 다음 페이지에서 쓸 수 있게 잠시 보관만 해요. */
function onGameResult(result) {
  try { sessionStorage.setItem('nms:lastGame', JSON.stringify({ game: 'eat', at: Date.now(), ...result })); } catch (e) {}
}


/* ---------- 1. 게임 본체 ---------- */
/* =====================================================================
   SUNPLEWE — 먹방 인터랙션
   기본 음식: 먹을 때마다 100 → 80 → 60 → 40 → 20 → 0% 실제 단계 이미지로 교체, 0%가 되면 그릇째 사라짐
   업로드 음식: 누끼 이미지 자체가 먹을 때마다 작아지다 사라짐 (그릇 없음)
   CAM ON : 한 손 — 핀치로 한 개 집기, 손가락 벌리면 놓기(다시 집기 가능), 음식을 입에 갖다 대고 있으면 한 입씩 · 씹으면 더 빨리
   CAM OFF: 클릭해 접시에 여러 개 담고, 접시 위 음식을 클릭할 때마다 한 단계씩
   화면에 텍스트를 추가하지 않는다. 오류는 콘솔로만 기록.
   ===================================================================== */

/* ---------- 음식 에셋 · 사운드 (경로를 여기서 수정) ----------
   stages: 100/80/60/40/20/0% 단계 이미지 (스프라이트 3×2를 잘라낸 파일)
   sound : 사운드 파일 경로를 넣으면 그 파일을 재생, null 이면 음식별 효과음을 합성 */
const STAGE_PCT = [100, 80, 60, 40, 20, 0];
const stagesOf = id => STAGE_PCT.map(p => `../assets/images/eat/${id}_${String(p).padStart(3, '0')}.webp`);   // 사이트의 assets/images/eat 폴더
const FOODS = [
  { type: 'malatang',    stages: stagesOf('malatang'),    sound: null, synth: 'slurp',  color: [220, 115, 35] },
  { type: 'honeycombo',  stages: stagesOf('honeycombo'),  sound: null, synth: 'crunch', color: [225, 128, 18] },
  { type: 'tteokbokki',  stages: stagesOf('tteokbokki'),  sound: null, synth: 'chewy',  color: [233, 117, 29] },
  { type: 'yoajung',     stages: stagesOf('yoajung'),     sound: null, synth: 'cold',   color: [241, 152, 61] },
  { type: 'samgyeopsal', stages: stagesOf('samgyeopsal'), sound: null, synth: 'meat',   color: [213, 118, 48] },
  { type: 'pizza',       stages: stagesOf('pizza'),       sound: null, synth: 'cheese', color: [231, 126, 39] },
  { type: 'sushi',       stages: stagesOf('sushi'),       sound: null, synth: 'soft',   color: [241, 129, 69] },
];
const DEFAULT_SYNTHS = ['slurp', 'crunch', 'chewy', 'cold', 'meat', 'cheese', 'soft'];
const CFG = {
  mpWasm: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
  handModel: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
  faceModel: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
  bgRemoval: 'https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/+esm',
  beltSpeed: 0.5,                  // 슬롯 간격 / 초
  pinchOn: 0.33, pinchOff: 0.48,   // 엄지-검지 거리 / 손 크기
  heldScale: 1.35,                 // 손에 들면 커지는 비율
  maxHold: 1,                      // 한 번에 하나만
  // 씹기 감지 감도 — 입 벌림 정도(0~1)가 '평소 다문 입 + chewOpen' 을 넘었다가 '+ chewClose' 아래로 내려오면 한 입
  chewOpen: 0.12, chewClose: 0.06, chewMinGap: 0.3,
  mouthRange: 0.55,                // 음식이 입 근처로 인정되는 거리 (얼굴 너비 대비)
  firstBite: 0.25,                 // 입에 갖다 댄 뒤 첫 입까지(초)
  biteEvery: 0.7,                  // 입에 대고 있는 동안 한 입씩 먹는 간격(초)
  emptyHold: 0.5,                  // 0% 이미지를 보여주는 시간(초)
};

const $ = s => document.querySelector(s);
const stage = $('#stage'), video = $('#cam'), camBtn = $('#camBtn'), upBtn = $('#upBtn'), upPanel = $('#upPanel'), upGrid = $('#upGrid'), makingEl = $('#making'), foodsEl = $('#foods'), fileIn = $('#fileIn');
const scC = $('#scene'), fxC = $('#fx'), sc = scC.getContext('2d'), fx = fxC.getContext('2d');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const easeOut = k => 1 - Math.pow(1 - k, 3);
const easeInOut = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;

let W = 0, H = 0, DPR = 1;
const VR = { x: 0, y: 0, w: 1, h: 1 };
const toS = (nx, ny) => ({ x: VR.x + (1 - nx) * VR.w, y: VR.y + ny * VR.h });     // 좌우 반전 포함
const S = { t: 0, mode: 'off', camActive: false, mpReady: false, mpLoading: false, frame: 0 };

/* ---------- 이미지 미리 로딩 (모든 단계 이미지를 디코딩까지 끝낸 뒤 등장) ---------- */
async function preloadFood(f) {
  const srcs = f.custom ? [f.img] : f.stages;
  f.imgs = await Promise.all(srcs.map(async src => { const im = new Image(); im.src = src; try { await im.decode(); } catch (e) { await new Promise(r => { im.onload = r; im.onerror = r; }); } return im; }));
  f.ar = f.imgs[0].naturalWidth / Math.max(1, f.imgs[0].naturalHeight);
  f.ready = true;
}
let ASSETS_READY = false;
const readyFoods = () => ASSETS_READY ? FOODS.filter(f => f.ready) : [];

/* =====================================================================
   LAYOUT — 컨베이어 벨트 / 접시
   ===================================================================== */
const G = { beltTop: 0, beltH: 0, beltBase: 0, box: 100, slotW: 130, plate: { x: 0, y: 0, rx: 0, ry: 0 } };
function layout() {
  const r = stage.getBoundingClientRect();
  W = r.width; H = r.height; DPR = Math.min(window.devicePixelRatio || 1, 2);
  for (const c of [scC, fxC]) { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); }
  sc.setTransform(DPR, 0, 0, DPR, 0, 0); fx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const vw = video.videoWidth || 16, vh = video.videoHeight || 9, k = Math.max(W / vw, H / vh);
  VR.w = vw * k; VR.h = vh * k; VR.x = (W - VR.w) / 2; VR.y = (H - VR.h) / 2;
  G.beltH = clamp(H * 0.17, 92, 170);
  G.beltTop = H - 112 - G.beltH;
  G.beltBase = G.beltTop + G.beltH * 0.74;
  G.box = G.beltH * 1.18;
  G.slotW = G.box * 1.22;
  const free = G.beltTop - 10;
  G.plate.rx = Math.min(W * 0.27, free * 0.95);
  G.plate.ry = G.plate.rx * 0.4;
  G.plate.x = W / 2; G.plate.y = free * 0.55;
  buildBelt();
}

/* =====================================================================
   음식 객체 — 각자 독립된 상태
   { uid, type, food, custom, stage, imgPath, x, y, selected, soundPath, scaleVal, state ... }
   state: belt | toPlate | plate | held | return | finish
   ===================================================================== */
const items = [], slots = [], QUEUE = [];
let nextFood = 0, beltOff = 0, uidSeq = 0;
function makeItem(food) {
  const el = document.createElement('div'); el.className = 'food';
  const img = document.createElement('img'); img.alt = ''; img.draggable = false;
  img.src = food.imgs[0].src; el.appendChild(img);
  foodsEl.appendChild(el);
  const it = {
    uid: ++uidSeq, type: food.type, food, custom: !!food.custom, stage: 0, imgPath: food.custom ? food.img : food.stages[0],
    x: 0, y: 0, selected: false, soundPath: food.sound, scaleVal: 1,
    el, img, state: 'belt', k: 1, rot: 0, op: 1, slot: null, ps: -1, t: 0, hover: 0, bump: 0, lunge: 0, lungeTo: null,
  };
  el.addEventListener('pointerdown', e => { e.stopPropagation(); onFoodClick(it); });
  el.addEventListener('pointerenter', () => it.hover = 1); el.addEventListener('pointerleave', () => it.hover = 0);
  items.push(it); return it;
}
function removeItem(it) {
  it.el.remove(); const i = items.indexOf(it); if (i >= 0) items.splice(i, 1);
  const j = HAND.held.indexOf(it); if (j >= 0) HAND.held.splice(j, 1);
}
function buildBelt() {
  const n = Math.ceil(W / G.slotW) + 2;
  while (slots.length < n) slots.push({ x: 0, item: null, reserved: false });
  while (slots.length > n) { const s = slots.pop(); if (s.item && s.item.state === 'belt') removeItem(s.item); }
  slots.forEach((s, i) => { s.x = i * G.slotW; if (!s.item && !s.reserved) fillSlot(s); });
}
function fillSlot(s) {
  const pool = readyFoods(); if (!pool.length) return;                     // 이미지 로딩 전에는 등장하지 않음
  const food = QUEUE.length ? QUEUE.shift() : pool[nextFood++ % pool.length];   // 새로 올린 음식이 먼저 등장
  const it = makeItem(food); it.slot = s; s.item = it;
}
const beltPos = s => ({ x: s.x + beltOff, y: G.beltBase });
function size(it, k = 1) {
  const ar = it.food.ar || 1, b = G.box * k;
  return ar >= 1 ? { w: b * 1.08, h: b * 1.08 / ar } : { w: b * ar, h: b };
}

/* --- 단계 전환: 미리 디코딩된 다음 단계 이미지를 겹쳐 띄워 부드럽게 교체 (scale 로 줄이지 않음) --- */
function setStageImage(it) {
  const src = it.food.imgs[it.stage].src;
  it.imgPath = it.food.stages[it.stage];
  const nimg = document.createElement('img'); nimg.alt = ''; nimg.draggable = false; nimg.src = src;
  nimg.style.opacity = '0'; it.el.appendChild(nimg);
  const old = it.img; it.img = nimg;
  requestAnimationFrame(() => { nimg.style.opacity = '1'; old.style.opacity = '0'; setTimeout(() => old.remove(), 260); });
}
/* --- 한 입 먹기 (각 음식 개별 진행) --- */
function eatOnce(it, vol = 1, mouth = null) {
  if (!items.includes(it) || it.state === 'finish' || it.stage >= 5) return false;
  it.stage++;
  if (it.custom) it.scaleVal = 1 - it.stage * 0.2;          // 업로드 음식: 이미지 자체가 작아짐
  else setStageImage(it);                                    // 기본 음식: 실제 단계 이미지로 교체
  it.bump = 1;
  if (mouth) { it.lunge = 1; it.lungeTo = mouth; }
  playEat(it.food, vol);
  const s = size(it, it.k); crumbs(it.x, it.y - s.h * 0.6, it.food.color, 9);
  if (it.stage >= 5) setTimeout(() => finishItem(it), it.custom ? 280 : CFG.emptyHold * 1000);
  return true;
}
/* --- 0% → 그릇째 중심을 향해 작아지며 투명하게 사라짐 → 객체 완전 제거 --- */
function finishItem(it) {
  if (!items.includes(it) || it.state === 'finish') return;
  const j = HAND.held.indexOf(it); if (j >= 0) HAND.held.splice(j, 1);
  if (it.slot) { it.slot.reserved = false; it.slot.item = null; it.slot = null; }
  it.selected = false;
  it.state = 'finish'; it.t = 0; it.from = { k: it.k * (it.custom ? Math.max(0.2, it.scaleVal) : 1), x: it.x, y: it.y - size(it, it.k).h * 0.5 };
}

/* --- 접시 자리 --- */
const PLATE_SLOTS = [[0, 0.08], [-0.56, -0.06], [0.56, -0.06], [-0.28, -0.5], [0.28, -0.5], [-0.3, 0.55], [0.3, 0.55]];
const plateScale = i => 0.92 + PLATE_SLOTS[i][1] * 0.16;
function plateSlot(i) { const [u, v] = PLATE_SLOTS[i], p = G.plate; return { x: p.x + u * p.rx * 0.78, y: p.y + v * p.ry * 0.8 + p.ry * 0.12 }; }
function freePlateSlot() { const used = new Set(items.filter(i => i.state === 'plate' || i.state === 'toPlate').map(i => i.ps)); for (let i = 0; i < PLATE_SLOTS.length; i++) if (!used.has(i)) return i; return -1; }
const plateK = () => (G.plate.rx * 0.42) / G.box;

/* =====================================================================
   CAM OFF — 클릭: 벨트 → 접시(여러 개), 접시 위 음식 → 한 단계씩
   ===================================================================== */
function onFoodClick(it) {
  initAudio();
  if (S.mode !== 'off') return;
  if (it.state === 'belt') {
    const ps = freePlateSlot(); if (ps < 0) { it.shake = 0.35; return; }
    const p = beltPos(it.slot);
    it.slot.item = null; it.slot = null; it.selected = true;
    Object.assign(it, { state: 'toPlate', ps, t: 0, from: { x: p.x, y: p.y, k: it.k }, to: { ...plateSlot(ps), k: plateK() * plateScale(ps) } });
  } else if (it.state === 'plate') eatOnce(it);
}

/* =====================================================================
   UPDATE
   ===================================================================== */
const HOLD_OFF = [[0, 0], [-0.82, 0.14], [0.82, 0.14], [-0.44, -0.62], [0.44, -0.62]];   // 손 주변 배치 (겹치지 않게)
function update(dt) {
  beltOff -= G.slotW * CFG.beltSpeed * dt;
  if (beltOff <= -G.slotW) {
    beltOff += G.slotW;
    const first = slots.shift(); slots.push(first);
    slots.forEach((s, i) => s.x = i * G.slotW);
    if (!first.item && !first.reserved) fillSlot(first);
  }
  if (!slots.some(s => s.item) && readyFoods().length) slots.forEach(s => { if (!s.item && !s.reserved) fillSlot(s); });
  for (const it of [...items]) {
    it.t += dt; it.bump = Math.max(0, it.bump - dt * 3.5); it.lunge = Math.max(0, it.lunge - dt * 2.6);
    if (it.state === 'belt') {
      const p = beltPos(it.slot); it.x = p.x; it.y = p.y; it.k = lerp(it.k, it.hover && S.mode === 'off' ? 1.07 : 1, 0.25);
      it.rot = it.shake ? Math.sin(it.t * 40) * 0.08 * it.shake : 0; if (it.shake) it.shake = Math.max(0, it.shake - dt);
    } else if (it.state === 'toPlate') {
      const k = clamp(it.t / 0.6, 0, 1), e = easeInOut(k);
      it.x = lerp(it.from.x, it.to.x, e); it.y = lerp(it.from.y, it.to.y, e) - Math.sin(k * Math.PI) * G.box * 0.9;
      it.k = lerp(it.from.k, it.to.k, e) * (1 + Math.sin(k * Math.PI) * 0.12); it.rot = Math.sin(k * Math.PI) * 0.18;
      if (k >= 1) { it.state = 'plate'; it.t = 0; it.land = 1; }
    } else if (it.state === 'plate') {
      const p = plateSlot(it.ps); it.x = p.x; it.y = p.y - Math.sin(it.bump * Math.PI) * G.box * 0.06;
      it.land = Math.max(0, (it.land || 0) - dt * 3);
      it.k = plateK() * plateScale(it.ps) * (1 + Math.sin((1 - it.land) * Math.PI * 2) * it.land * 0.08) * (it.hover ? 1.05 : 1); it.rot = Math.sin(it.bump * Math.PI * 2) * 0.04;
    } else if (it.state === 'held') {
      const i = HAND.held.indexOf(it), o = HOLD_OFF[Math.max(0, i) % HOLD_OFF.length], b = G.box * CFG.heldScale * 0.78;
      const a = 1 - Math.exp(-dt * 20), sz = size(it, it.k);
      let tx = HAND.px, ty = HAND.py + sz.h * 0.5;
      if (it.lunge > 0 && it.lungeTo) { const l = Math.sin(it.lunge * Math.PI) * 0.35; tx = lerp(tx, it.lungeTo.x, l); ty = lerp(ty, it.lungeTo.y + sz.h * 0.5, l); }
      else if (HAND.near) { tx = lerp(tx, FACE.mx, 0.12); ty = lerp(ty, FACE.my + sz.h * 0.5, 0.12); }   // 입 앞 → 살짝 입 쪽으로
      it.x = lerp(it.x, tx, a); it.y = lerp(it.y, ty, a);
      it.k = lerp(it.k, CFG.heldScale, 0.12); it.rot = lerp(it.rot, clamp(HAND.vx * 0.0003, -0.25, 0.25) + o[0] * 0.08, 0.15);
    } else if (it.state === 'return') {
      if (!it.slot) { removeItem(it); continue; }
      const p = beltPos(it.slot), a = 1 - Math.exp(-dt * 7);
      it.x = lerp(it.x, p.x, a); it.y = lerp(it.y, p.y, a); it.k = lerp(it.k, 1, a); it.rot = lerp(it.rot, 0, a);
      if (Math.hypot(it.x - p.x, it.y - p.y) < 14 || it.t > 0.7) { it.state = 'belt'; it.slot.reserved = false; it.slot.item = it; it.k = 1; it.rot = 0; }
    }
    const s = size(it, 1);
    let k = it.k * (1 + Math.sin(it.bump * Math.PI) * 0.06);
    if (it.custom) { it.cs = lerp(it.cs ?? 1, it.scaleVal, 0.18); k *= Math.max(0.001, it.cs); }
    if (it.state === 'finish') {                       // 중심을 향해 축소 + 투명
      const p = clamp(it.t / 0.55, 0, 1), e = easeInOut(p);
      k = it.from.k * (1 - e); it.op = 1 - e; it.rot = e * 0.2;
      it.el.style.transformOrigin = '50% 50%';
      setEl(it.el, it.from.x - s.w / 2, it.from.y - s.h / 2, s.w, s.h, Math.max(0.001, k), it.rot, it.op, 950);
      if (p >= 1) removeItem(it);
      continue;
    }
    const z = it.state === 'held' || it.state === 'toPlate' ? 900 : Math.round(it.y);
    // 업로드 음식은 바닥이 아닌 중심을 기준으로 작아짐
    it.el.style.transformOrigin = it.custom ? '50% 50%' : '50% 100%';
    setEl(it.el, it.x - s.w / 2, it.y - s.h, s.w, s.h, k, it.rot, it.op, z);
    it.el.classList.toggle('click', S.mode === 'off' && (it.state === 'belt' || it.state === 'plate'));
    it.el.style.display = S.mode === 'on' && (it.state === 'plate' || it.state === 'toPlate') ? 'none' : '';
    it.el.classList.toggle('hot', S.mode === 'on' && HAND.hot.has(it));
  }
}
function setEl(el, x, y, w, h, k, rot, op, z) {
  el.style.width = w + 'px'; el.style.height = h + 'px';
  el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${rot.toFixed(3)}rad) scale(${k.toFixed(4)})`;
  el.style.opacity = op.toFixed(3); el.style.zIndex = z;
}

/* =====================================================================
   DRAW — 컨베이어 벨트 / 접시
   ===================================================================== */
function drawScene() { sc.clearRect(0, 0, W, H); if (S.mode === 'off') drawPlate(); drawBelt(); }
function drawBelt() {
  const y0 = G.beltTop, h = G.beltH, railT = Math.max(8, h * 0.09), railF = Math.max(14, h * 0.2);
  const sy = y0 + railT, sh = h - railT - railF;
  let g = sc.createLinearGradient(0, y0 + h, 0, y0 + h + 34); g.addColorStop(0, 'rgba(0,20,70,.28)'); g.addColorStop(1, 'rgba(0,20,70,0)');
  sc.fillStyle = g; sc.fillRect(0, y0 + h, W, 34);
  g = sc.createLinearGradient(0, sy, 0, sy + sh); g.addColorStop(0, '#CFC8BA'); g.addColorStop(0.25, '#EFE9DD'); g.addColorStop(1, '#E2DACB');
  sc.fillStyle = g; sc.fillRect(0, sy, W, sh);
  const seg = G.slotW / 3, off = ((beltOff % seg) + seg) % seg;
  sc.lineWidth = 2;
  for (let x = off - seg; x < W + seg; x += seg) {
    sc.strokeStyle = 'rgba(120,105,85,.38)'; sc.beginPath(); sc.moveTo(x, sy); sc.quadraticCurveTo(x + seg * 0.32, sy + sh / 2, x, sy + sh); sc.stroke();
    sc.strokeStyle = 'rgba(255,255,255,.7)'; sc.beginPath(); sc.moveTo(x + 2, sy); sc.quadraticCurveTo(x + 2 + seg * 0.32, sy + sh / 2, x + 2, sy + sh); sc.stroke();
  }
  g = sc.createLinearGradient(0, y0, 0, y0 + railT); g.addColorStop(0, '#F4F7FA'); g.addColorStop(0.5, '#AEB8C2'); g.addColorStop(1, '#7E8994');
  sc.fillStyle = g; sc.fillRect(0, y0, W, railT);
  const fy = sy + sh;
  g = sc.createLinearGradient(0, fy, 0, fy + railF);
  g.addColorStop(0, '#6F7A85'); g.addColorStop(0.12, '#F7F9FB'); g.addColorStop(0.4, '#C9D1D9'); g.addColorStop(0.75, '#9AA5B0'); g.addColorStop(1, '#6C7782');
  sc.fillStyle = g; sc.fillRect(0, fy, W, railF);
  sc.fillStyle = 'rgba(255,255,255,.55)'; sc.fillRect(0, fy + railF * 0.16, W, 1.5);
  g = sc.createLinearGradient(0, sy, 0, sy + sh * 0.3); g.addColorStop(0, 'rgba(0,0,0,.18)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  sc.fillStyle = g; sc.fillRect(0, sy, W, sh * 0.3);
}
function drawPlate() {
  const { x, y, rx, ry } = G.plate;
  const ell = (sx, sy2, a, b) => { sc.beginPath(); sc.ellipse(sx, sy2, a, b, 0, 0, Math.PI * 2); };
  sc.save(); sc.filter = 'blur(14px)'; sc.fillStyle = 'rgba(70,55,30,.28)'; ell(x + rx * 0.04, y + ry * 0.32, rx * 1.0, ry * 0.95); sc.fill(); sc.restore();
  let g = sc.createLinearGradient(0, y, 0, y + ry + rx * 0.06);
  g.addColorStop(0, '#DCE3EA'); g.addColorStop(1, '#AEB9C6'); sc.fillStyle = g; ell(x, y + rx * 0.045, rx, ry); sc.fill();
  g = sc.createRadialGradient(x - rx * 0.3, y - ry * 0.6, rx * 0.1, x, y, rx * 1.05);
  g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.7, '#F3F6F9'); g.addColorStop(1, '#D9E0E8'); sc.fillStyle = g; ell(x, y, rx, ry); sc.fill();
  sc.strokeStyle = 'rgba(38,110,220,.55)'; sc.lineWidth = Math.max(1.5, rx * 0.008); ell(x, y, rx * 0.9, ry * 0.9); sc.stroke();
  const ix = rx * 0.76, iy = ry * 0.76;
  g = sc.createLinearGradient(0, y - iy, 0, y + iy); g.addColorStop(0, '#C9D2DC'); g.addColorStop(0.35, '#EEF2F6'); g.addColorStop(1, '#FBFCFD');
  sc.fillStyle = g; ell(x, y + ry * 0.02, ix, iy); sc.fill();
  g = sc.createRadialGradient(x, y + iy * 0.15, ix * 0.1, x, y + iy * 0.15, ix);
  g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); sc.fillStyle = g; ell(x, y + ry * 0.05, ix * 0.85, iy * 0.75); sc.fill();
  sc.strokeStyle = 'rgba(255,255,255,.95)'; sc.lineWidth = Math.max(2, rx * 0.012); sc.lineCap = 'round';
  sc.beginPath(); sc.ellipse(x, y, rx * 0.96, ry * 0.94, 0, Math.PI * 1.08, Math.PI * 1.55); sc.stroke();
  sc.strokeStyle = 'rgba(120,135,155,.35)'; sc.lineWidth = 1.2; ell(x, y + ry * 0.02, ix, iy); sc.stroke();
}


/* =====================================================================
   FX — 부스러기
   ===================================================================== */
const P = [];
function crumbs(x, y, color, n) {
  const [r, g, b] = color;
  for (let i = 0; i < n && P.length < 220; i++) {
    const a = rand(-Math.PI, 0), sp = rand(80, 230);
    P.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(0.35, 0.7), max: 0.7, s: rand(2, 4.5),
      c: `rgb(${clamp(r + rand(-30, 30), 0, 255) | 0},${clamp(g + rand(-30, 30), 0, 255) | 0},${clamp(b + rand(-20, 20), 0, 255) | 0})` });
  }
}
function drawFx(dt) {
  fx.clearRect(0, 0, W, H);
  for (let i = P.length - 1; i >= 0; i--) {
    const p = P[i]; p.life -= dt; if (p.life <= 0) { P.splice(i, 1); continue; }
    p.vy += 700 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    fx.globalAlpha = Math.min(1, p.life / p.max * 1.5); fx.fillStyle = p.c;
    fx.beginPath(); fx.arc(p.x, p.y, p.s, 0, Math.PI * 2); fx.fill();
  }
  fx.globalAlpha = 1;
}


/* =====================================================================
   SOUND — 음식별 먹는 소리 (Web Audio 합성)
   실제 먹방(ASMR) 소리의 구성 요소를 따로 만들어 조합:
   · 바삭: 음식이 부서지는 수십 개의 미세 파열음 + 씹을수록 잘아지고 둔해짐
   · 쫀득/고기: 입 안에서 늘어지는 젖은 마찰음 + 이가 떨어질 때 나는 '쩍' 소리
   · 후루룩: 빨아들이는 공기 + 면이 입술을 치는 떨림 + 국물 물방울
   · 침 소리(입술 쩝), 턱 울림, 꿀꺽
   모든 소리는 입 가까이에서 녹음한 듯 저음을 살짝 올리고 작은 방 울림을 섞음
   ===================================================================== */
const AU = { ctx: null, bus: null, noise: null, brown: null };
let OUT = null;   // 현재 재생 중인 소리의 출력(음량 조절용)
function initAudio() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  try {
    const c = AU.ctx = new (window.AudioContext || window.webkitAudioContext)();
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.12;
    comp.connect(c.destination);
    // 근접 마이크 느낌의 EQ
    const low = c.createBiquadFilter(); low.type = 'lowshelf'; low.frequency.value = 220; low.gain.value = 4;
    const high = c.createBiquadFilter(); high.type = 'highshelf'; high.frequency.value = 9000; high.gain.value = -5;
    AU.bus = c.createGain(); AU.bus.gain.value = 0.95;
    AU.bus.connect(low).connect(high);
    const dry = c.createGain(); dry.gain.value = 1; high.connect(dry).connect(comp);
    // 작은 방 울림 (짧은 잔향)
    const conv = c.createConvolver(), ir = c.createBuffer(2, Math.floor(c.sampleRate * 0.22), c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < d.length; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.35; d[i] = lp * Math.exp(-i / (c.sampleRate * 0.045)); } }
    conv.buffer = ir; const wet = c.createGain(); wet.gain.value = 0.14; high.connect(conv).connect(wet).connect(comp);
    const len = c.sampleRate * 2;
    AU.noise = c.createBuffer(1, len, c.sampleRate); const d = AU.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    AU.brown = c.createBuffer(1, len, c.sampleRate); const e = AU.brown.getChannelData(0); let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; e[i] = last * 3.5; }
  } catch (e) { console.warn('audio', e); }
}
function playEat(food, vol = 1) {
  if (food.sound) {      // 사운드 파일이 지정된 경우 (동시에 여러 개 재생되도록 매번 새 Audio)
    try { const a = new Audio(food.sound); a.volume = clamp(vol, 0, 1); a.play().catch(() => synth(food.synth, vol)); return; } catch (e) {}
  }
  synth(food.synth, vol);
}
/* --- 기본 도구 --- */
function mkBuf(dur, fn) { const c = AU.ctx, n = Math.max(1, Math.floor(dur * c.sampleRate)), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); fn(d, n, c.sampleRate); return b; }
const filt = (type, f, q = 0.7, gain = 0) => { const b = AU.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = gain; return b; };
function play(buf, t, chain, vol, pan = 0) {
  const c = AU.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; g.gain.value = vol;
  let node = s; for (const f of chain) { node.connect(f); node = f; }
  if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; node.connect(g).connect(p).connect(OUT); } else node.connect(g).connect(OUT);
  s.start(t);
}
function srcNoise(t, dur, buf = AU.noise) { const s = AU.ctx.createBufferSource(); s.buffer = buf; s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05); return s; }
function env(g, t, a, hold, r, peak) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.setValueAtTime(peak, t + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + r); }

/* 바삭: 부서지는 순간의 미세 파열음 무리 (intensity 0~1, 클수록 크고 촘촘하고 밝음) */
function crunchBurst(t, intensity, vol) {
  const dur = 0.05 + intensity * 0.06;
  const buf = mkBuf(dur, (d, n, sr) => {
    const count = Math.round(25 + 70 * intensity);
    for (let k = 0; k < count; k++) {
      const pos = Math.floor(Math.pow(Math.random(), 1.8) * n), L = Math.floor(sr * rand(0.0003, 0.0022)), A = rand(0.15, 1) * Math.exp(-pos / (n * 0.45));
      for (let i = 0; i < L && pos + i < n; i++) d[pos + i] += (Math.random() * 2 - 1) * A * Math.exp(-i / (L * 0.3));
    }
  });
  play(buf, t, [filt('highpass', 600 + 400 * intensity, 0.7), filt('peaking', rand(1800, 2600), 1.2, 5), filt('peaking', rand(4000, 5200), 1.5, 3 * intensity), filt('lowpass', 4500 + 5000 * intensity, 0.7)], vol, rand(-0.15, 0.15));
  jaw(t, vol * 0.7);
}
// 턱이 닫히는 낮은 울림
function jaw(t, vol) { play(mkBuf(0.07, (d, n) => { let lp = 0; for (let i = 0; i < n; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.08; d[i] = lp * 4 * Math.exp(-i / (n * 0.3)); } }), t, [filt('lowpass', 200, 0.8)], vol); }
// 침·입술의 '쩝' (짧고 젖은 클릭)
function wetClick(t, vol) {
  const buf = mkBuf(rand(0.004, 0.012), (d, n) => { for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (n * 0.18)); });
  play(buf, t, [filt('bandpass', rand(1800, 4200), rand(2, 4)), filt('highpass', 900)], vol, rand(-0.3, 0.3));
}
// 젖은 마찰음 (입 안에서 음식이 눌리고 늘어남) + 이가 떨어질 때 '쩍'
function squelch(t, dur, vol, f = 700, sticky = 1) {
  const c = AU.ctx, s = srcNoise(t, dur, AU.brown), bp = filt('bandpass', f, 1.1), g = c.createGain();
  bp.frequency.setValueAtTime(f * 0.7, t); bp.frequency.linearRampToValueAtTime(f * 1.25, t + dur * 0.6); bp.frequency.linearRampToValueAtTime(f * 0.8, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  const humps = 2 + (Math.random() * 2 | 0);                  // 압착 → 이완이 여러 번
  for (let i = 0; i < humps; i++) { const tt = t + dur * i / humps; g.gain.exponentialRampToValueAtTime(vol * rand(0.6, 1) * 2.4, tt + dur / humps * 0.4); g.gain.exponentialRampToValueAtTime(vol * 0.25, tt + dur / humps * 0.95); }
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.03);
  s.connect(bp).connect(g).connect(OUT);
  const n = Math.round(1 + sticky * rand(2, 4));
  for (let i = 0; i < n; i++) wetClick(t + rand(dur * 0.3, dur), vol * rand(0.25, 0.5) * sticky);
  jaw(t, vol * 0.35);
}
// 후루룩: 빨아들이는 공기(대역 상승) + 면 떨림 + 국물 물방울
function slurp(t, dur, vol) {
  const c = AU.ctx, s = srcNoise(t, dur), hp = filt('highpass', 350), bp = filt('bandpass', 700, 1.4), am = c.createGain(), g = c.createGain();
  bp.frequency.setValueAtTime(600, t); bp.frequency.exponentialRampToValueAtTime(2300, t + dur * 0.9);
  env(g, t, dur * 0.3, dur * 0.45, dur * 0.25, vol * 1.3);
  am.gain.value = 0.6; const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = rand(24, 38); lg.gain.value = 0.4; lfo.connect(lg).connect(am.gain); lfo.start(t); lfo.stop(t + dur + 0.05);
  s.connect(hp).connect(bp).connect(am).connect(g).connect(OUT);
  const blips = Math.round(dur * 40);
  for (let i = 0; i < blips; i++) {
    const tt = t + rand(0.05, dur), f0 = rand(500, 1300);
    const b = mkBuf(rand(0.006, 0.014), (d, n) => { for (let j = 0; j < n; j++) d[j] = (Math.random() * 2 - 1) * Math.exp(-j / (n * 0.35)); });
    const bf = filt('bandpass', f0, 9); bf.frequency.setValueAtTime(f0, tt); bf.frequency.exponentialRampToValueAtTime(f0 * rand(1.4, 2), tt + 0.012);
    play(b, tt, [bf], vol * rand(0.4, 0.9), rand(-0.2, 0.2));
  }
  wetClick(t + dur, vol * 0.5);
}
// 꿀꺽
function swallow(t, vol = 0.5) {
  const c = AU.ctx, s = srcNoise(t, 0.2, AU.brown), lp = filt('lowpass', 450, 1.4), g = c.createGain();
  lp.frequency.setValueAtTime(480, t); lp.frequency.exponentialRampToValueAtTime(130, t + 0.15);
  env(g, t, 0.02, 0.03, 0.12, vol * 2.2);
  s.connect(lp).connect(g).connect(OUT);
  const b = mkBuf(0.03, (d, n) => { for (let j = 0; j < n; j++) d[j] = (Math.random() * 2 - 1) * Math.exp(-j / (n * 0.3)); });
  const bf = filt('bandpass', 260, 5); bf.frequency.setValueAtTime(220, t + 0.05); bf.frequency.linearRampToValueAtTime(380, t + 0.08);
  play(b, t + 0.05, [bf], vol * 0.9);
}
function synth(kind, vol = 1) {
  initAudio(); if (!AU.ctx) return;
  const c = AU.ctx, t = c.currentTime + 0.03;
  OUT = c.createGain(); OUT.gain.value = vol; OUT.connect(AU.bus);
  const sp = rand(0.9, 1.1);                                    // 매번 조금씩 다른 리듬
  switch (kind) {
    case 'slurp': {   // 마라탕: 후·루·룩 → 면 씹기 → 꿀꺽
      slurp(t, 0.13 * sp, 0.55); slurp(t + 0.17 * sp, 0.12 * sp, 0.5); slurp(t + 0.32 * sp, 0.42 * sp, 0.7);
      squelch(t + 0.85 * sp, 0.16, 0.35, 650, 1.2); squelch(t + 1.05 * sp, 0.15, 0.28, 650, 1.2);
      swallow(t + 1.3 * sp, 0.5); break;
    }
    case 'crunch': {  // 허니콤보: 콰삭! 바삭 바삭 … 씹을수록 잘게
      crunchBurst(t, 1, 0.95);
      for (let i = 1; i <= 5; i++) crunchBurst(t + i * 0.23 * sp + rand(-0.02, 0.02), Math.pow(0.68, i), 0.8 * Math.pow(0.8, i));
      wetClick(t + 0.7, 0.2); wetClick(t + 1.05, 0.2);
      swallow(t + 1.55 * sp, 0.4); break;
    }
    case 'chewy': {   // 떡볶이: 쫀득… 쩍, 쫀득… 쩍 (느리고 끈적)
      for (let i = 0; i < 4; i++) squelch(t + i * 0.3 * sp, 0.26, 0.75 - i * 0.08, rand(520, 720), 1.6);
      swallow(t + 1.35 * sp, 0.5); break;
    }
    case 'cold': {    // 요아정: 입술 쩝 + 부드러운 크림 + 그래놀라 살짝 바삭
      wetClick(t, 0.4); squelch(t + 0.04, 0.32, 0.32, 950, 0.6);
      crunchBurst(t + 0.42 * sp, 0.25, 0.35); crunchBurst(t + 0.62 * sp, 0.18, 0.28);
      squelch(t + 0.78 * sp, 0.2, 0.22, 900, 0.5);
      swallow(t + 1.1 * sp, 0.45); break;
    }
    case 'meat': {    // 삼겹살: 찢기 + 기름진 고기 씹기
      crunchBurst(t, 0.3, 0.4);
      for (let i = 0; i < 5; i++) squelch(t + 0.08 + i * 0.24 * sp, 0.2, 0.68 - i * 0.07, rand(600, 800), 1.3);
      swallow(t + 1.42 * sp, 0.5); break;
    }
    case 'cheese': {  // 피자: 도우 바삭 + 치즈 쭈욱 쫀득
      crunchBurst(t, 0.6, 0.7); crunchBurst(t + 0.2 * sp, 0.4, 0.5);
      for (let i = 0; i < 3; i++) squelch(t + (0.42 + i * 0.28) * sp, 0.25, 0.62 - i * 0.1, rand(560, 700), 1.5);
      swallow(t + 1.4 * sp, 0.5); break;
    }
    case 'soft': {    // 초밥: 부드럽게 한입
      wetClick(t, 0.4); squelch(t + 0.05, 0.2, 0.45, 820, 0.9); squelch(t + 0.32 * sp, 0.2, 0.38, 780, 0.9);
      swallow(t + 0.72 * sp, 0.45); break;
    }
    default: {
      wetClick(t, 0.35); for (let i = 0; i < 3; i++) squelch(t + 0.05 + i * 0.25 * sp, 0.2, 0.5, 750, 1);
      swallow(t + 0.95 * sp, 0.45);
    }
  }
}

/* =====================================================================
   MEDIAPIPE — 한 손(핀치) / 얼굴(입) — CAM ON 에서만 로드·실행
   ===================================================================== */
const MP = { hand: null, face: null, lastVT: -1 };
const HAND = { seen: false, lastT: -9, pinch: false, px: 0, py: 0, vx: 0, held: [], hot: new Set(), near: false, nearT: -9, nearStart: 0, lastBite: -9 };
const FACE = { seen: false, lastT: -9, mx: 0, my: 0, fw: 0, open: 0, base: 0.05, isOpen: false, openT: 0 };
async function initVision() {
  try {
    const { FilesetResolver, HandLandmarker, FaceLandmarker } = await import('@mediapipe/tasks-vision');
    const files = await FilesetResolver.forVisionTasks(CFG.mpWasm);
    const make = async (Cls, o) => {
      try { return await Cls.createFromOptions(files, { ...o, baseOptions: { ...o.baseOptions, delegate: 'GPU' } }); }
      catch (e) { return await Cls.createFromOptions(files, { ...o, baseOptions: { ...o.baseOptions, delegate: 'CPU' } }); }
    };
    MP.hand = await make(HandLandmarker, { baseOptions: { modelAssetPath: CFG.handModel }, runningMode: 'VIDEO', numHands: 1 });   // 한 손만 (왼손/오른손 무관)
    MP.face = await make(FaceLandmarker, { baseOptions: { modelAssetPath: CFG.faceModel }, runningMode: 'VIDEO', numFaces: 1, outputFaceBlendshapes: true });
    S.mpReady = true;
  } catch (e) { console.error('MediaPipe load failed', e); }
  S.mpLoading = false;
}
function detect(now) {
  if (!S.mpReady || S.mode !== 'on' || !S.camActive || video.readyState < 2 || video.currentTime === MP.lastVT) return;
  MP.lastVT = video.currentTime;
  try {
    const res = MP.hand.detectForVideo(video, now), lm = res.landmarks && res.landmarks[0];
    if (lm) {
      const P = lm.map(p => toS(p.x, p.y)), s = Math.max(20, Math.hypot(P[0].x - P[9].x, P[0].y - P[9].y));
      feedHand({ x: (P[4].x + P[8].x) / 2, y: (P[4].y + P[8].y) / 2, ratio: Math.hypot(P[4].x - P[8].x, P[4].y - P[8].y) / s });
    } else if (S.t - HAND.lastT > 0.4) { HAND.seen = false; if (HAND.pinch) { HAND.pinch = false; releaseAll(); } }
    if (S.frame % 2 === 0 || HAND.held.length) onFace(MP.face.detectForVideo(video, now + 0.5));   // 음식을 들고 있으면 매 프레임 (씹기 놓치지 않게)
  } catch (e) { console.warn(e); }
}
function feedHand(o) {
  const was = HAND.pinch, dt = Math.max(0.016, S.t - HAND.lastT);
  HAND.pinch = was ? o.ratio < CFG.pinchOff : o.ratio < CFG.pinchOn;      // 엄지-검지 맞닿음 (히스테리시스)
  if (HAND.seen) HAND.vx = lerp(HAND.vx, (o.x - HAND.px) / dt, 0.4);
  HAND.px = o.x; HAND.py = o.y; HAND.seen = true; HAND.lastT = S.t;
  if (was && !HAND.pinch) releaseAll();                                    // 손가락 벌리면 놓기
  if (HAND.pinch && !HAND.held.length) collectNear(was ? 0.6 : 0.8);       // 하나만 집음 (빈손으로 핀치한 채 다가가도 집힘)
}
const dHand = it => Math.hypot(it.x - HAND.px, it.y - size(it).h * 0.5 - HAND.py);
function beltNear(r) {
  const out = [];
  for (const it of items) if (it.state === 'belt' || (it.state === 'return' && it.slot)) { const s = size(it); if (Math.hypot(it.x - HAND.px, it.y - s.h * 0.5 - HAND.py) < G.box * r) out.push(it); }
  return out;
}
function collectNear(r) {
  const near = beltNear(r).sort((a, b) => dHand(a) - dHand(b)).slice(0, 1);   // 가장 가까운 하나
  for (const it of near) {
    if (HAND.held.length >= CFG.maxHold) break;
    it.slot.item = null; it.slot.reserved = true;                          // 자리를 비우되 되돌아올 수 있게 예약
    it.state = 'held'; it.selected = true; HAND.held.push(it);
  }
}
function releaseAll() {
  for (const it of HAND.held) if (it.state === 'held') { it.state = 'return'; it.selected = false; it.t = 0; }
  HAND.held.length = 0; HAND.near = false;
}
function onFace(res) {
  const lm = res && res.faceLandmarks && res.faceLandmarks[0];
  if (!lm) { if (S.t - FACE.lastT > 0.8) FACE.seen = false; return; }
  const P = i => toS(lm[i].x, lm[i].y), p13 = P(13), p14 = P(14), a = P(234), b = P(454), l = P(61), r = P(291);
  // 입 벌림 정도: jawOpen 블렌드셰이프와 입술 세로/가로 비율 중 큰 값
  let jaw = 0; const cats = res.faceBlendshapes && res.faceBlendshapes[0] && res.faceBlendshapes[0].categories;
  if (cats) for (const c of cats) if (c.categoryName === 'jawOpen') jaw = c.score;
  const mar = Math.hypot(p13.x - p14.x, p13.y - p14.y) / Math.max(1, Math.hypot(l.x - r.x, l.y - r.y));
  const open = clamp(Math.max(jaw, (mar - 0.04) * 1.8), 0, 1);
  Object.assign(FACE, { seen: true, lastT: S.t, mx: (p13.x + p14.x) / 2, my: (p13.y + p14.y) / 2, fw: Math.hypot(a.x - b.x, a.y - b.y), open });
  detectChew(open);
}
// 씹기 감지: 평소 다문 입 높이를 천천히 학습 → 그보다 충분히 벌렸다가 다시 다물면 한 번
function detectChew(open) {
  if (!FACE.isOpen && open < FACE.base + 0.05) FACE.base = lerp(FACE.base, open, 0.05);
  const oT = Math.max(0.18, FACE.base + CFG.chewOpen), cT = Math.max(0.08, FACE.base + CFG.chewClose);
  if (!FACE.isOpen && open > oT) { FACE.isOpen = true; FACE.openT = S.t; }
  else if (FACE.isOpen && open < cT) { FACE.isOpen = false; if (S.t - FACE.openT > 0.05) onChew(); }
}
// 한 번 씹을 때마다 들고 있는 음식이 각자 한 단계씩 줄어듦
function onChew() {
  if (S.mode !== 'on' || !HAND.pinch || !HAND.held.length) return;
  if (S.t - HAND.nearT > 0.6 || S.t - HAND.lastBite < CFG.chewMinGap) return;     // 음식이 입 앞에 있어야 함
  bite();
}
function bite() {
  HAND.lastBite = S.t;
  const it = HAND.held[0]; if (it) eatOnce(it, 1, { x: FACE.mx, y: FACE.my });
}
function updateHand(dt) {
  HAND.hot.clear();
  if (S.mode !== 'on') return;
  if (HAND.seen && S.t - HAND.lastT > 0.5) { HAND.seen = false; HAND.pinch = false; releaseAll(); }
  if (HAND.seen && !HAND.pinch) for (const it of beltNear(0.72)) HAND.hot.add(it);
  const faceOk = FACE.seen && S.t - FACE.lastT < 0.8;
  // 집은 음식이 입 앞에 있는지 (손이 입을 살짝 가려도 잠시 유지)
  // 손이 입을 가려 얼굴 인식이 잠깐 끊겨도 마지막 입 위치를 2.5초간 사용
  const faceRecent = FACE.fw > 0 && S.t - FACE.lastT < 2.5;
  const it = HAND.held[0], R = Math.max(FACE.fw * CFG.mouthRange, 130);
  let d = 1e9;
  if (it) { const c = { x: it.x, y: it.y - size(it, it.k).h * 0.5 }; d = Math.min(Math.hypot(HAND.px - FACE.mx, HAND.py - FACE.my), Math.hypot(c.x - FACE.mx, c.y - FACE.my)); }
  const wasNear = HAND.near;
  HAND.near = HAND.pinch && !!it && faceRecent && d < R * (wasNear ? 1.25 : 1);
  if (HAND.near) {
    if (!wasNear) HAND.nearStart = S.t;
    HAND.nearT = S.t;
    // 입에 대고 있으면 일정 간격으로 한 입씩 (씹으면 onChew 로 더 빨리)
    const since = S.t - HAND.lastBite;
    if (S.t - HAND.nearStart > CFG.firstBite && since > CFG.biteEvery && S.t - (HAND.nearStart || 0) > 0) bite();
  }
}

/* =====================================================================
   음식 사진 업로드 — 브라우저 안에서 누끼 → 회전 레일에 추가
   ===================================================================== */
/* 업로드한 음식은 브라우저(IndexedDB)에 저장 → 지우기 전까지 새로고침해도 기본 음식과 함께 계속 등장 */
const DB = {
  db: null,
  open() { return this.db ? Promise.resolve(this.db) : new Promise((res, rej) => { const r = indexedDB.open('sunplewe-foods', 1); r.onupgradeneeded = () => r.result.createObjectStore('foods', { keyPath: 'type' }); r.onsuccess = () => res(this.db = r.result); r.onerror = () => rej(r.error); }); },
  async tx(mode, fn) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction('foods', mode), st = t.objectStore('foods'), q = fn(st); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); },
  put(rec) { return this.tx('readwrite', st => st.put(rec)); },
  del(type) { return this.tx('readwrite', st => st.delete(type)); },
  all() { return this.tx('readonly', st => st.getAll()); },
};
const OK_TYPES = /^image\/(jpeg|png|webp)$/i, OK_EXT = /\.(jpe?g|png|webp)$/i;
let busyCount = 0;
async function addPhotos(files) {
  const list = files.filter(f => f && (OK_TYPES.test(f.type) || OK_EXT.test(f.name)));
  for (const file of list) {
    busyCount++; renderPanel(); upBtn.classList.add('busy'); makingEl.hidden = false;
    try {
      let cut = null;
      try { cut = await aiCutout(file); } catch (e) { console.warn('AI 누끼 실패 → 가장자리 색 기반 누끼로 대체', e); }
      if (!cut) cut = await floodCutout(file);
      const food = finalizeCutout(cut);
      await preloadFood(food);
      FOODS.push(food); QUEUE.push(food);
      DB.put({ type: food.type, img: food.img, synth: food.synth, color: food.color, created: food.created }).catch(e => console.warn('저장 실패', e));
    } catch (e) { console.error('사진 처리 실패', e); }
    busyCount--; renderPanel(); if (!busyCount) { upBtn.classList.remove('busy'); makingEl.hidden = true; }
  }
}
// 업로드 음식 삭제: 목록 · 벨트 · 접시 · 손에서 모두 제거 + 저장소에서 삭제
function removeCustomFood(food) {
  const i = FOODS.indexOf(food); if (i >= 0) FOODS.splice(i, 1);
  for (let k = QUEUE.length - 1; k >= 0; k--) if (QUEUE[k] === food) QUEUE.splice(k, 1);
  for (const it of [...items]) if (it.food === food) finishItem(it);
  DB.del(food.type).catch(e => console.warn('삭제 실패', e));
  renderPanel();
}
const SVG_PLUS = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#222" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
const SVG_X = '<svg viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"><path d="M3 3l6 6M9 3l-6 6"/></svg>';
// 업로드 목록 패널: [+] 추가 타일 + 내가 올린 음식 썸네일(× 삭제) — 텍스트 없음
function renderPanel() {
  upGrid.innerHTML = '';
  const add = document.createElement('button'); add.className = 'tile add'; add.setAttribute('aria-label', 'add'); add.innerHTML = SVG_PLUS;
  add.addEventListener('click', e => { e.stopPropagation(); fileIn.click(); });
  upGrid.appendChild(add);
  for (const f of FOODS.filter(f => f.custom)) {
    const t = document.createElement('div'); t.className = 'tile';
    const im = document.createElement('img'); im.src = f.img; im.alt = ''; im.draggable = false; t.appendChild(im);
    const del = document.createElement('button'); del.className = 'del'; del.setAttribute('aria-label', 'delete'); del.innerHTML = SVG_X;
    del.addEventListener('click', e => { e.stopPropagation(); removeCustomFood(f); });
    t.appendChild(del); upGrid.appendChild(t);
  }
  for (let k = 0; k < busyCount; k++) { const t = document.createElement('div'); t.className = 'tile busy'; upGrid.appendChild(t); }
  upGrid.style.gridTemplateColumns = `repeat(${Math.min(4, upGrid.children.length)}, 60px)`;
}
async function loadSavedFoods() {
  try {
    const recs = (await DB.all() || []).sort((a, b) => (a.created || 0) - (b.created || 0));
    for (const r of recs) { const food = { type: r.type, img: r.img, synth: r.synth, color: r.color, created: r.created, custom: true, sound: null }; await preloadFood(food); FOODS.push(food); }
    renderPanel();
  } catch (e) { console.warn('저장된 음식 불러오기 실패', e); }
}
let bgLib = null;
async function aiCutout(file) {
  if (!bgLib) bgLib = await import(CFG.bgRemoval);
  const blob = await bgLib.removeBackground(file, { output: { format: 'image/png' } });
  return await blobToImage(blob);
}
const blobToImage = blob => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = URL.createObjectURL(blob); });
// 대체 누끼: 테두리에서 배경색과 비슷한 영역을 채워 나가며 제거 (단색 배경 사진에 적합)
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
  for (const i of border) if (dist2(col(i), ref) < TH * 1.5) { bg[i] = 1; stack.push(i); }
  while (stack.length) {
    const i = stack.pop(), x = i % w, y = (i / w) | 0, ci = col(i);
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]) {
      if (j < 0 || bg[j]) continue;
      const cj = col(j);
      if (dist2(cj, ref) < TH || dist2(cj, ci) < LOCAL) { bg[j] = 1; stack.push(j); }
    }
  }
  // 경계 부드럽게
  const a = new Float32Array(w * h); for (let i = 0; i < w * h; i++) a[i] = bg[i] ? 0 : 1;
  const b2 = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h) { s += a[yy * w + xx]; n++; } } b2[y * w + x] = s / n; }
  for (let i = 0; i < w * h; i++) d[i * 4 + 3] = Math.round(255 * clamp((b2[i] - 0.15) / 0.7, 0, 1));
  g.putImageData(id, 0, 0);
  return c;
}

// 여백 자르기 · 크기 맞추기 (음식 외곽이 잘리지 않도록 여유를 둠)
function finalizeCutout(src) {
  const sw = src.naturalWidth || src.width, sh = src.naturalHeight || src.height;
  const c = document.createElement('canvas'); c.width = sw; c.height = sh; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0);
  const d = g.getImageData(0, 0, sw, sh).data;
  let x0 = sw, y0 = sh, x1 = 0, y1 = 0, n = 0, R = 0, Gc = 0, B = 0;
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { const i = (y * sw + x) * 4; if (d[i + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if ((x + y) % 3 === 0) { n++; R += d[i]; Gc += d[i + 1]; B += d[i + 2]; } } }
  if (!n) throw new Error('empty cutout');
  const pad = 4; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(sw - 1, x1 + pad); y1 = Math.min(sh - 1, y1 + pad);
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, k = Math.min(1, 640 / Math.max(bw, bh));
  const o = document.createElement('canvas'); o.width = Math.round(bw * k); o.height = Math.round(bh * k);
  o.getContext('2d').drawImage(c, x0, y0, bw, bh, 0, 0, o.width, o.height);
  return { type: 'custom-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), img: o.toDataURL('image/png'), custom: true, sound: null, created: Date.now(),
    synth: DEFAULT_SYNTHS[(Math.random() * DEFAULT_SYNTHS.length) | 0],                // 기본 먹는 소리 중 랜덤
    color: [R / n | 0, Gc / n | 0, B / n | 0] };
}
upBtn.addEventListener('click', e => { e.stopPropagation(); upBtn.blur(); renderPanel(); upPanel.hidden = !upPanel.hidden; });
upPanel.addEventListener('pointerdown', e => e.stopPropagation());
document.addEventListener('pointerdown', e => { if (!upPanel.hidden && !upPanel.contains(e.target) && e.target !== upBtn && !upBtn.contains(e.target)) upPanel.hidden = true; });
fileIn.addEventListener('change', () => { addPhotos([...fileIn.files]); fileIn.value = ''; });
window.addEventListener('dragover', e => { e.preventDefault(); stage.classList.add('drop'); });
window.addEventListener('dragleave', e => { if (!e.relatedTarget) stage.classList.remove('drop'); });
window.addEventListener('drop', e => { e.preventDefault(); stage.classList.remove('drop'); addPhotos([...(e.dataTransfer && e.dataTransfer.files || [])]); });

/* =====================================================================
   LOOP (단 하나)
   ===================================================================== */
let lastT = performance.now(), loopOn = false;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000)); lastT = now; S.t += dt; S.frame++;
  detect(now);
  updateHand(dt);
  update(dt);
  drawScene();
  drawFx(dt);
}
function startLoop() { if (loopOn) return; loopOn = true; lastT = performance.now(); requestAnimationFrame(loop); }

/* =====================================================================
   CAM ON / OFF — 버튼 하나로 토글
   ===================================================================== */
function settle() {
  for (const it of HAND.held) if (it.slot) { it.state = 'belt'; it.slot.reserved = false; it.slot.item = it; it.k = 1; it.rot = 0; it.selected = false; }
  HAND.held.length = 0;
  Object.assign(HAND, { seen: false, pinch: false, near: false, nearT: -9 }); HAND.hot.clear(); FACE.isOpen = false;
  for (const it of [...items]) {
    if (it.state === 'toPlate') { it.state = 'plate'; it.land = 0; }
    if (it.state === 'return' && it.slot) { it.state = 'belt'; it.slot.reserved = false; it.slot.item = it; it.selected = false; }
    it.hover = 0;
  }
  FACE.seen = false;
}
function stopCamera() {
  const st = video.srcObject; if (st) st.getTracks().forEach(t => t.stop());      // 모든 트랙 정지
  video.srcObject = null; video.classList.remove('on'); S.camActive = false; MP.lastVT = -1;
}
function setOff() {
  settle(); stopCamera();
  S.mode = 'off'; stage.classList.add('off'); camBtn.textContent = 'CAM ON';
  layout();
}
async function camOn() {
  camBtn.disabled = true;
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('getUserMedia unavailable (HTTPS / localhost 필요)');
    const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    video.srcObject = st;
    await new Promise(r => video.readyState >= 1 ? r() : (video.onloadedmetadata = r));
    await video.play();
    settle();
    video.classList.add('on'); S.camActive = true; S.mode = 'on';
    stage.classList.remove('off'); camBtn.textContent = 'CAM OFF';
    layout();
    if (!S.mpReady && !S.mpLoading) { S.mpLoading = true; initVision(); }
  } catch (e) { console.error('camera', e); setOff(); }
  camBtn.disabled = false;
}
camBtn.addEventListener('click', () => {
  initAudio(); camBtn.blur();
  if (camBtn.disabled) return;
  if (S.mode === 'on') setOff(); else camOn();
});
window.addEventListener('resize', layout);
video.addEventListener('resize', layout);
window.addEventListener('pointerdown', () => initAudio(), { once: true });


/* --- BOOT: 처음은 CAM OFF. 단계 이미지를 모두 미리 로딩한 음식부터 벨트에 등장 --- */
layout();
setOff();
startLoop();
Promise.all(FOODS.map(f => preloadFood(f).catch(e => console.error('이미지 로딩 실패', f.type, e)))).then(async () => { await loadSavedFoods(); ASSETS_READY = true; });
window.MUK = { S, items, slots, G, HAND, FACE, synth, feedHand, onFace, addPhotos, removeCustomFood, QUEUE, FOODS, eatOnce };   // 디버그
