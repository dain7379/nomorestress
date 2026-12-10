/* =============================================================
   NO MORE STRESS — 슬랑이 왁뿌 (game/game-slangi.html 전용)
   -------------------------------------------------------------
   슬랑이 = 말랑한 고무 외피 + 안쪽 점성 젤 + 속 재료.
   슬랑이를 끌어 녹은 왁스통에 담그면, 외피 바깥에 "왁스 껍질"이 따로 한 겹 생겨요.
   왁스는 흘러내리다가 굳고, 굳으면 톡 깨뜨리거나 쭉 벗길 수 있어요.

   목차
   1. 기본값 · 목록  ← 슬랑이 종류, 색, 속 재료, 왁스 색은 여기서 고쳐요
   2. 작은 도우미 함수
   3. 3D 무대 준비 (화면 · 카메라 · 조명 · 바닥 그림자)
   4. 슬랑이 모양 (종류별 3D 모양 계산)
   5. 슬랑이 만들기 (고무 외피 · 속 젤 · 왁스 껍질 · 장식)
   6. 누르면 말랑하게 들어가기 (변형)
   7. 속 재료 (크런치 · 폼볼 · 비즈 · 글리터 · 장식) — 출렁이는 움직임
   8. 왁스통 (녹은 왁스 · 물결 · 떨어지는 방울)
   9. 왁스 코팅 (담그기 · 흘러내림 · 굳기 · 여러 겹)
   10. 왁스 깨뜨리기 · 껍질 벗기기 (조각이 떨어져 테이블에 남아요)
   11. 마우스 · 터치 조작 (끌기 · 돌리기 · 누르기 · 벗기기)
   12. 설정 패널 · 왁스 막대 연결
   13. 초기화 · 이미지 저장 · 전후 비교
   14. 효과음 (종류별 · 동작별로 다른 소리)
   15. 매 순간 그리기
   16. 게임 결과 모으기 (나중에 CHART 저장용)
   17. 시작
   ============================================================= */


/* ---------- 1. 기본값 · 목록 ---------- */

// 슬랑이 종류
//   skin : 고무 외피 색 / gel : 속 젤 기본 색 / alpha : 외피가 비치는 정도 (낮을수록 투명)
//   parts: 처음 들어 있는 속 재료 양 (0~100)
const TYPES = [
  { id: 'butter',     name: '버터',     en: 'BUTTER',     skin: '#F7D774', gel: '#FFE9A6', alpha: 0.55, parts: { crunch: 25, bead: 0 } },
  { id: 'peanut',     name: '땅콩',     en: 'PEANUT',     skin: '#E5BE86', gel: '#F4D9AE', alpha: 0.62, parts: { crunch: 45 } },
  { id: 'cheese',     name: '치즈',     en: 'CHEESE',     skin: '#F9CC48', gel: '#FFDB6B', alpha: 0.6,  parts: { foam: 30 } },
  { id: 'toast',      name: '토스트',   en: 'TOAST',      skin: '#F5E3BF', gel: '#FFF0D2', alpha: 0.66, parts: { crunch: 30 } },
  { id: 'strawberry', name: '딸기',     en: 'STRAWBERRY', skin: '#EF4B63', gel: '#FF9CB0', alpha: 0.5,  parts: { bead: 35 } },
  { id: 'bear',       name: '젤리곰',   en: 'GUMMY BEAR', skin: '#FF8DA4', gel: '#FF7C98', alpha: 0.4,  parts: { glitter: 40 } },
  { id: 'donut',      name: '도넛',     en: 'DONUT',      skin: '#E3A96E', gel: '#F9C6D8', alpha: 0.62, parts: { foam: 25 } },
  { id: 'custom',     name: '커스텀',   en: 'CUSTOM',     skin: '#FFFFFF', gel: '#ACA0CC', alpha: 0.86, parts: { bead: 20 } }
];

// 속 젤 색 고르기 칸
const GEL_COLORS = ['#FFE9A6', '#FF9CB0', '#ACA0CC', '#BDF162', '#A9D8F0', '#FFFFFF'];

// 속 재료: max = 양 100% 일 때 개수
const PARTS = [
  { id: 'crunch',  name: '크런치', max: 80 },
  { id: 'foam',    name: '폼볼',   max: 110 },
  { id: 'bead',    name: '비즈',   max: 70 },
  { id: 'glitter', name: '글리터', max: 320 },
  { id: 'star',    name: '별 장식', max: 18 },
  { id: 'heart',   name: '하트 장식', max: 18 }
];

// 왁스 색 고르기 칸
const WAX_COLORS = ['#FFFFFF', '#F7B5C6', '#ACA0CC', '#BDF162', '#A9D8F0', '#F7D774', '#3A3345'];
const WAX_DEFAULT = { color: '#FFFFFF', opacity: 'semi', gloss: 'gloss' };
const WAX_OPACITY = { clear: 0.36, semi: 0.66, solid: 1 };   // 한 겹이 가리는 정도
const WAX_ROUGH = { gloss: 0.1, matte: 0.72 };               // 굳은 뒤 거친 정도 (무광일수록 큼)

// 왁스 굳는 시간 (초): 꺼낸 뒤 HARD_START 초부터 굳기 시작해 HARD_FULL 초에 다 굳어요
const HARD_START = 1.0;
const HARD_FULL = 5.0;
const LAYER = 0.024;      // 한 번 담글 때 붙는 왁스 두께
const SKIN_T = 0.055;     // 고무 외피 두께


/* ---------- 2. 작은 도우미 함수 ---------- */
if (typeof THREE === 'undefined') {
  document.getElementById('slFallback').hidden = false;
  throw new Error('THREE.js 를 불러오지 못했어요');
}
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
function hexToRgb(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16) || 0;
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
function mixRgb(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
// 매번 같은 결과가 나오는 난수 (종류마다 속 재료 배치가 항상 같게)
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
// 스프링(용수철): 값이 목표를 향해 탄력 있게 따라가요
function spring(v = 0) { return { v, t: v, vel: 0 }; }
function stepSpring(s, k, c, dt) { s.vel += (k * (s.t - s.v) - c * s.vel) * dt; s.v += s.vel * dt; }
const resting = s => Math.abs(s.vel) < 1e-4 && Math.abs(s.t - s.v) < 1e-4;

// 모양 계산용 (부호 있는 거리: 안쪽이면 음수, 바깥이면 양수)
function sdBox(x, y, z, bx, by, bz, r) {
  const qx = Math.abs(x) - bx + r, qy = Math.abs(y) - by + r, qz = Math.abs(z) - bz + r;
  return len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
}
function sdEll(x, y, z, rx, ry, rz) {
  const k0 = len3(x / rx, y / ry, z / rz), k1 = len3(x / (rx * rx), y / (ry * ry), z / (rz * rz));
  return k1 < 1e-6 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1;
}
function smin(a, b, k) { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }
function smax(a, b, k) { return -smin(-a, -b, k); }
function sdRoundCone(px, py, pz, ax, ay, az, bx, by, bz, r1, r2) {
  const bax = bx - ax, bay = by - ay, baz = bz - az;
  const l2 = bax * bax + bay * bay + baz * baz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  const pax = px - ax, pay = py - ay, paz = pz - az;
  const y = pax * bax + pay * bay + paz * baz, z = y - l2;
  const qx = pax * l2 - bax * y, qy = pay * l2 - bay * y, qz = paz * l2 - baz * y;
  const x2 = qx * qx + qy * qy + qz * qz, y2 = y * y * l2, z2 = z * z * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}


/* ---------- 3. 3D 무대 준비 ---------- */
const stage = $('#slStage');
const glBox = $('#slGl');
const small = Math.min(innerWidth, innerHeight) < 700 || matchMedia('(pointer: coarse)').matches;
const DETAIL = small ? 22 : 30;   // 슬랑이 표면을 이루는 점 개수 (클수록 매끈, 대신 무거워요)
const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const COLOR_BG = /^#/.test(css('--c-bg')) ? css('--c-bg') : '#f2f0e8';
const COLOR_TEXT = /^#/.test(css('--c-text')) ? css('--c-text') : '#3a3345';
const COLOR_POINT = /^#/.test(css('--c-point')) ? css('--c-point') : '#aca0cc';
const COLOR_ACCENT = /^#/.test(css('--c-accent')) ? css('--c-accent') : '#bdf162';

let renderer, scene, camera, envMap, contactTex;
let pixelRatio = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75);
const SHADOW_BLEND = { transparent: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

function setupStage() {
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(pixelRatio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  glBox.appendChild(renderer.domElement);

  scene = new THREE.Scene();
  scene.background = new THREE.Color(COLOR_BG);   // 페이지 배경색과 똑같이
  camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  envMap = makeStudioEnv();
  scene.environment = envMap;

  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(-2.5, 7, 4.5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 20 });
  key.shadow.radius = 5;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.02;
  scene.add(key);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xe6dfd3, 0.7));

  // 그림자만 보이는 투명 바닥 (투명한 슬랑이 너머로도 비쳐 보이게 "불투명 순서"에 그려요)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60),
    new THREE.ShadowMaterial(Object.assign({ color: new THREE.Color(COLOR_TEXT), opacity: 0.2 }, SHADOW_BLEND)));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.renderOrder = -2;
  scene.add(ground);

  // 닿는 곳의 진한 그림자 그림
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(0,0,0,0.6)');
  grd.addColorStop(0.5, 'rgba(0,0,0,0.25)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  contactTex = new THREE.CanvasTexture(c);
}
function contactShadow(opacity) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial(Object.assign({ map: contactTex, color: new THREE.Color(COLOR_TEXT), opacity }, SHADOW_BLEND)));
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = -1;
  scene.add(m);
  return m;
}

// 가상의 스튜디오: 어두운 방 + 밝은 조명판 → 제품 사진처럼 부드러운 반사광
function makeStudioEnv() {
  const env = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(12, 8, 12),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.45, 0.44, 0.43), side: THREE.BackSide }));
  room.position.y = 2;
  env.add(room);
  const panel = (w, h, x, y, z, power) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    m.material.color.setScalar(power);
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    env.add(m);
  };
  panel(5, 3, 0, 5.8, 1, 4.5);
  panel(1.2, 5, -5.5, 2, 1.5, 3.5);
  panel(2.4, 2.4, 5, 2.5, 2.5, 2.6);
  panel(3, 1.2, 0, 1.2, 5.8, 1.5);
  panel(4, 2, 0, 2, -5.8, 1.1);
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(env, 0.035).texture;
  pm.dispose();
  return tex;
}

// 화면 배치: 넓은 화면은 슬랑이(왼쪽) + 왁스통(오른쪽), 세로로 긴 화면은 왁스통을 뒤쪽 오른편에
const HOME = new THREE.Vector3();
const POT = new THREE.Vector3();
let layoutTall = null;
let camDir = new THREE.Vector3(0, 0.55, 1).normalize();

function layoutStage() {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const tall = camera.aspect < 0.95;
  if (tall !== layoutTall) {
    layoutTall = tall;
    if (tall) { HOME.set(-0.3, 0, 0.9); POT.set(2.5, 0, -3.9); camDir.set(0, 0.95, 1).normalize(); }
    else { HOME.set(-1.2, 0, 0.3); POT.set(4.2, 0, -2.8); camDir.set(0, 0.55, 1).normalize(); }
    if (pot) placePot();
    if (S && !S.held) { S.pos.copy(HOME); S.pos.y = S.restY; }
  }
  fitCamera();
}
// 카메라 구도 두 가지
//   FOCUS : 평소 — 슬랑이를 크게, 왁스통은 화면 가장자리에 조금만
//   WIDE  : 슬랑이를 들어 옮기거나 담글 때 — 왁스통까지 한눈에
// 둘 사이는 부드럽게 오가요 (아래 moveCamera)
const CAM = { focus: { target: new THREE.Vector3(), dist: 6 }, wide: { target: new THREE.Vector3(), dist: 9 }, target: new THREE.Vector3(), dist: 0, wideTimer: 0 };
function fitCamera() {
  solveFrames();
  if (!CAM.dist) { CAM.target.copy(CAM.focus.target); CAM.dist = CAM.focus.dist; }
  placeCamera();
}
function solveFrames() {
  // 넓은 화면에서 설정 패널이 열려 있으면, 패널에 가리지 않는 왼쪽 부분에 맞춰요
  const w = stage.clientWidth, h = stage.clientHeight;
  const panel = $('#slPanel');
  const inset = panel && !panel.hidden && w > 700 ? panel.offsetWidth + 24 : 0;
  if (inset) camera.setViewOffset(w + inset, h, inset, 0, w, h); else camera.clearViewOffset();
  const maxX = 0.9 - (inset ? 2 * inset / w : 0);
  const box = (c, rx, h) => { const out = []; for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0, h]) out.push(new THREE.Vector3(c.x + sx * rx, y, c.z + sz * rx)); return out; };
  const solve = (pts, centerPts, into, topY) => {
    into.target.set(0, 0, 0);
    centerPts.forEach(p => into.target.add(p));
    into.target.divideScalar(centerPts.length);
    into.target.y = topY;
    const tryDist = d => {
      camera.position.copy(into.target).addScaledVector(camDir, d);
      camera.lookAt(into.target);
      camera.updateMatrixWorld();
      camera.updateProjectionMatrix();
      return pts.every(p => { const v = p.clone().project(camera); return v.x > -0.9 && v.x < maxX && v.y < 0.66 && v.y > -0.62; });
    };
    let lo = 2, hi = 40;
    for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (tryDist(mid)) hi = mid; else lo = mid; }
    into.dist = hi;
  };
  // FOCUS: 지금 슬랑이 크기에 맞춰 화면 가운데에 크게 (왁스통은 오른쪽 뒤 끝에 조금만 보여요)
  const rx = S && S.horiz ? S.horiz + 0.2 : 1.1, ht = S && S.high != null ? S.high - S.low + 0.25 : 1.2;
  const slBox = box(HOME, rx, ht);
  const shift = new THREE.Vector3(0, 0, 0);
  solve(slBox, slBox.map(p => p.clone().add(shift)), CAM.focus, ht * 0.42);
  // WIDE: 슬랑이 + 왁스통
  const all = box(HOME, 1.15, 1.55).concat(box(POT, 1.45, 1.6));
  solve(all, all, CAM.wide, 0.55);
}
function placeCamera() {
  camera.position.copy(CAM.target).addScaledVector(camDir, CAM.dist);
  camera.lookAt(CAM.target);
  camera.updateMatrixWorld();
}
// 매 순간: 들어 옮기는 중이면 WIDE, 아니면 슬랑이를 따라가는 FOCUS
let refitTimer = 0;
function moveCamera(dt) {
  if ((refitTimer -= dt) < 0) { refitTimer = 0.5; if (S && !S.held) { const keep = camera.position.clone(), q = camera.quaternion.clone(); solveFrames(); camera.position.copy(keep); camera.quaternion.copy(q); } }
  if (S && (S.held || S.returning || dip.active || now() - S.lastCoat < 1.5)) CAM.wideTimer = 0.9;
  else CAM.wideTimer = Math.max(0, CAM.wideTimer - dt);
  const wide = CAM.wideTimer > 0;
  const goal = wide ? CAM.wide : CAM.focus;
  const tgt = goal.target.clone();
  if (!wide && S) { tgt.x += S.pos.x - HOME.x; tgt.z += S.pos.z - HOME.z; }   // 슬랑이를 다른 곳에 내려놓으면 따라가요
  const k = 1 - Math.exp(-dt * (wide ? 4.5 : 2.2));
  CAM.target.lerp(tgt, k);
  CAM.dist = lerp(CAM.dist, goal.dist, k);
  placeCamera();
}


/* ---------- 4. 슬랑이 모양 ----------
   종류마다 "안쪽이면 음수, 바깥이면 양수"인 거리 함수(sdf)를 정해요.
   공 모양 점들을 중심에서 바깥으로 쏘아, 그 모양의 겉면에 붙여서 3D 모양을 만들어요.
   center = 점을 쏘는 중심 / ext = 대략적인 가로·높이·깊이 (점을 고르게 퍼뜨리는 데 써요) */
const CHEESE_HOLES = [[0.22, 0.46, 0.12, 0.15], [-0.26, 0.46, -0.22, 0.11], [-0.14, 0.46, 0.33, 0.08],
  [0.62, 0.12, 0.25, 0.13], [0.62, -0.22, -0.25, 0.1], [0.12, -0.12, 0.62, 0.14], [-0.32, 0.18, 0.62, 0.1],
  [0.38, 0.25, 0.62, 0.07], [-0.62, 0.02, 0.12, 0.12], [0.2, 0.1, -0.62, 0.13], [-0.36, -0.24, 0.62, 0.07]];
const SHAPES = {
  butter: { center: [0, 0, 0], ext: [1, 0.36, 0.44], sdf: (x, y, z) => sdBox(x, y, z, 0.98, 0.34, 0.42, 0.13) },
  peanut: {
    center: [0, 0, 0], ext: [1, 0.48, 0.48],
    sdf: (x, y, z) => smin(sdEll(x + 0.45, y, z, 0.5, 0.44, 0.44), sdEll(x - 0.46, y, z, 0.55, 0.48, 0.48), 0.3)
      - 0.008 * (Math.sin(x * 30) * Math.sin(y * 30) + Math.sin(z * 30) * Math.sin(x * 29))
  },
  cheese: {
    center: [0, 0, 0], ext: [0.62, 0.46, 0.62],
    sdf: (x, y, z) => {
      let d = sdBox(x, y, z, 0.62, 0.46, 0.62, 0.07);
      for (const h of CHEESE_HOLES) d = smax(d, -(len3(x - h[0], y - h[1], z - h[2]) - h[3]), 0.035);
      return d;
    }
  },
  toast: {
    center: [0, 0, 0.08], ext: [0.66, 0.2, 0.7],
    sdf: (x, y, z) => {
      const bx = Math.abs(x) - 0.48, bz = Math.abs(z - 0.12) - 0.42;
      const body = Math.hypot(Math.max(bx, 0), Math.max(bz, 0)) + Math.min(Math.max(bx, bz), 0) - 0.1;
      const top = smin(Math.hypot(x - 0.29, z + 0.36) - 0.35, Math.hypot(x + 0.29, z + 0.36) - 0.35, 0.14);
      const d2 = smin(body, top, 0.12);
      const wy = Math.abs(y) - 0.14;
      return Math.min(Math.max(d2, wy), 0) + Math.hypot(Math.max(d2, 0), Math.max(wy, 0)) - 0.06;
    }
  },
  strawberry: {
    center: [-0.05, 0, 0], ext: [0.95, 0.5, 0.55],
    sdf: (x, y, z) => sdRoundCone(x, y / 0.9, z, -0.32, 0, 0, 0.52, 0, 0, 0.55, 0.13) * 0.9
  },
  bear: {
    center: [0, 0.12, 0], ext: [0.6, 0.85, 0.45],
    sdf: (x, y, z) => {
      let d = sdEll(x, y + 0.08, z, 0.5, 0.5, 0.4);
      d = smin(d, sdEll(x, y - 0.55, z, 0.41, 0.36, 0.34), 0.12);
      d = smin(d, len3(Math.abs(x) - 0.27, y - 0.85, z) - 0.13, 0.08);
      d = smin(d, sdEll(Math.abs(x) - 0.44, y - 0.1, z - 0.05, 0.17, 0.13, 0.14), 0.1);
      d = smin(d, sdEll(Math.abs(x) - 0.24, y + 0.52, z - 0.07, 0.18, 0.16, 0.2), 0.1);
      d = smin(d, sdEll(x, y - 0.48, z - 0.3, 0.14, 0.11, 0.1), 0.06);
      return d;
    }
  },
  donut: {
    torus: true, center: [0, 0, 0], ext: [0.9, 0.27, 0.9],
    sdf: (x, y, z) => (Math.hypot(Math.hypot(x, z) - 0.6, y / 0.85) - 0.31) * 0.85
  },
  custom: {
    center: [0, 0, 0], ext: [0.72, 0.28, 0.72],
    sdf: (x, y, z) => sdBox(x, y, z, 0.72, 0.25, 0.72, 0.23) - (y > 0 ? 0.06 * Math.max(0, 1 - (x * x + z * z) / 0.6) : 0)
  }
};

// 종류별 외피 무늬 색 (점마다 계산)
function skinColor(type, x, y, z) {
  const base = hexToRgb(type.skin);
  switch (type.id) {
    case 'butter': return y > 0.24 ? mixRgb(base, hexToRgb('#FFEBA3'), 0.35) : base;
    case 'peanut': {
      const dot = Math.sin(x * 30) * Math.sin(y * 30) + Math.sin(z * 30) * Math.sin(x * 29);
      return mixRgb(base, hexToRgb('#C9965A'), smoothstep(0.6, 1.4, dot) * 0.6);
    }
    case 'cheese': return sdBox(x, y, z, 0.62, 0.46, 0.62, 0.07) < -0.015 ? hexToRgb('#E7AE2F') : base;
    case 'toast': {
      const bx = Math.abs(x) - 0.48, bz = Math.abs(z - 0.12) - 0.42;
      const body = Math.hypot(Math.max(bx, 0), Math.max(bz, 0)) + Math.min(Math.max(bx, bz), 0) - 0.1;
      const top = smin(Math.hypot(x - 0.29, z + 0.36) - 0.35, Math.hypot(x + 0.29, z + 0.36) - 0.35, 0.14);
      const d2 = smin(body, top, 0.12);
      const crust = smoothstep(-0.14, -0.07, d2);
      const toasted = mixRgb(base, hexToRgb('#F0CF92'), smoothstep(0.1, 0.6, 1 - Math.hypot(x, z - 0.05)) * 0.35);
      return mixRgb(toasted, hexToRgb('#C98B45'), crust);
    }
    case 'strawberry': return mixRgb(base, hexToRgb('#FF96A4'), smoothstep(-0.55, -0.85, x));
    case 'donut': {
      const phi = Math.atan2(z, x);
      const edge = 0.02 + 0.05 * Math.sin(phi * 7 + 0.5) + 0.03 * Math.sin(phi * 13);
      const icing = smoothstep(edge - 0.015, edge + 0.015, y);
      return mixRgb(mixRgb(base, hexToRgb('#C98A50'), smoothstep(0.05, -0.2, y) * 0.4), hexToRgb('#F7A6C3'), icing);
    }
    case 'custom': return customTex ? [1, 1, 1] : hexToRgb(COLOR_POINT);
    default: return base;
  }
}

// 이음새 없는 하나의 표면으로 합치기 (같은 자리 점을 하나로)
function weld(geo) {
  const src = geo.attributes.position, map = new Map(), pos = [], remap = new Uint32Array(src.count);
  for (let i = 0; i < src.count; i++) {
    const key = Math.round(src.getX(i) * 1e4) + ',' + Math.round(src.getY(i) * 1e4) + ',' + Math.round(src.getZ(i) * 1e4);
    let id = map.get(key);
    if (id === undefined) { id = pos.length / 3; map.set(key, id); pos.push(src.getX(i), src.getY(i), src.getZ(i)); }
    remap[i] = id;
  }
  const idx = [];
  if (geo.index) { const a = geo.index.array; for (let i = 0; i < a.length; i++) idx.push(remap[a[i]]); }
  else for (let i = 0; i < src.count; i++) idx.push(remap[i]);
  // 넓이가 0인 삼각형(같은 점이 겹친 것)은 빼기
  const clean = [];
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], b = idx[i + 1], c = idx[i + 2];
    if (a !== b && b !== c && a !== c) clean.push(a, b, c);
  }
  return { pos: new Float32Array(pos), index: new Uint32Array(clean) };
}

// 종류에 맞는 표면 점 · 삼각형 만들기
function buildShapeMesh(type, detail) {
  const sh = SHAPES[type.id];
  if (sh.torus) {
    const tg = new THREE.TorusGeometry(0.6, 0.31, Math.round(detail * 1.3), Math.round(detail * 3.4));
    tg.rotateX(Math.PI / 2);
    tg.scale(1, 0.85, 1);
    return weld(tg);
  }
  const ico = weld(new THREE.IcosahedronGeometry(1, detail));
  const p = ico.pos, [cx, cy, cz] = sh.center, [ex, ey, ez] = sh.ext;
  for (let i = 0; i < p.length; i += 3) {
    // 길쭉한 모양에도 점이 고르게 퍼지도록 방향을 늘려요
    let dx = p[i] * ex, dy = p[i + 1] * ey, dz = p[i + 2] * ez;
    const l = len3(dx, dy, dz); dx /= l; dy /= l; dz /= l;
    // 바깥에서 안쪽으로 걸어 들어오다 처음 닿는 겉면 찾기
    let t = 2.4, step = 0.025;
    while (t > 0 && sh.sdf(cx + dx * t, cy + dy * t, cz + dz * t) > 0) t -= step;
    let lo = Math.max(0, t), hi = t + step;
    for (let k = 0; k < 10; k++) { const m = (lo + hi) / 2; if (sh.sdf(cx + dx * m, cy + dy * m, cz + dz * m) > 0) hi = m; else lo = m; }
    t = (lo + hi) / 2;
    p[i] = cx + dx * t; p[i + 1] = cy + dy * t; p[i + 2] = cz + dz * t;
  }
  return ico;
}


/* ---------- 5. 슬랑이 만들기 ---------- */
let S = null;   // 지금 슬랑이 (한 번에 하나)
let customTex = null;   // 커스텀 슬랑이에 입힌 이미지

function buildSlangi(type) {
  const mesh = buildShapeMesh(type, DETAIL);
  const N = mesh.pos.length / 3, T = mesh.index.length / 3;
  const s = {
    type, N, T,
    rest: mesh.pos, index: mesh.index,
    group: new THREE.Group(),
    pos: new THREE.Vector3().copy(HOME), vel: new THREE.Vector3(),
    quat: new THREE.Quaternion(), quatTarget: new THREE.Quaternion(),
    held: false, returning: false, restY: 0,
    deformers: [], squash: spring(0), awake: true,
    // 왁스 (점마다)
    thick: new Float32Array(N), wet: new Float32Array(N), coatT: new Float32Array(N).fill(-99),
    wcol: new Float32Array(N * 3).fill(1), walpha: new Float32Array(N), wrough: new Float32Array(N).fill(0.4),
    triVis: new Uint8Array(T).fill(1),
    waxDirty: true, wetCount: 0, lastCoat: -99, layers: 0,
    worldY: new Float32Array(N), worldD2: new Float32Array(N)
  };
  scene.add(s.group);

  // 5-1. 이웃 점 목록 (왁스가 흘러내릴 때 사용)
  const nb = Array.from({ length: N }, () => new Set());
  for (let i = 0; i < mesh.index.length; i += 3) {
    const a = mesh.index[i], b = mesh.index[i + 1], c = mesh.index[i + 2];
    nb[a].add(b); nb[a].add(c); nb[b].add(a); nb[b].add(c); nb[c].add(a); nb[c].add(b);
  }
  s.nb = nb.map(set => Int32Array.from(set));

  // 5-2. 고무 외피
  const skinGeo = new THREE.BufferGeometry();
  skinGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(mesh.pos), 3));
  skinGeo.setIndex(new THREE.BufferAttribute(mesh.index, 1));
  skinGeo.computeVertexNormals();
  s.restN = new Float32Array(skinGeo.attributes.normal.array);
  const col = new Float32Array(N * 3), uv = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    const x = mesh.pos[i * 3], y = mesh.pos[i * 3 + 1], z = mesh.pos[i * 3 + 2];
    const c = skinColor(type, x, y, z);
    col.set(c.map(v => Math.pow(v, 2.2)), i * 3);   // 화면 색(sRGB) → 계산용 색(Linear)
    uv[i * 2] = x / 1.5 + 0.5; uv[i * 2 + 1] = -z / 1.5 + 0.5;   // 위에서 내려다본 평면에 이미지 입히기
  }
  skinGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  skinGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  skinGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4);
  s.skinGeo = skinGeo;
  s.skinMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true, transparent: true, opacity: type.alpha, depthWrite: false,
    roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.12, sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffffff),
    envMapIntensity: 1.1
  });
  if (type.id === 'custom' && customTex) s.skinMat.map = customTex;
  s.skin = new THREE.Mesh(skinGeo, s.skinMat);
  s.skin.castShadow = true;
  s.skin.renderOrder = 1;
  s.group.add(s.skin);

  // 5-3. 속 젤 (외피 안쪽으로 한 겹 들어간 같은 모양)
  const gelGeo = new THREE.BufferGeometry();
  gelGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  gelGeo.setIndex(new THREE.BufferAttribute(mesh.index, 1));
  gelGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4);
  s.gelGeo = gelGeo;
  s.gelMat = new THREE.MeshPhysicalMaterial({ roughness: 0.16, ior: 1.33, thickness: 0.7, envMapIntensity: 0.9 });
  s.gel = new THREE.Mesh(gelGeo, s.gelMat);
  s.group.add(s.gel);

  // 5-4. 왁스 껍질 (삼각형마다 따로 → 깨질 때 조각 모양이 또렷해요)
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(T * 9), 3));
  wg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(T * 9), 3));
  wg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(T * 12), 4));
  wg.setAttribute('waxRough', new THREE.BufferAttribute(new Float32Array(T * 3), 1));
  wg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4);
  s.waxGeo = wg;
  s.wax = new THREE.Mesh(wg, makeWaxMaterial());
  s.wax.castShadow = true;
  s.wax.renderOrder = 2;
  s.group.add(s.wax);

  // 5-5. 깨질 조각 나누기 (표면을 작은 구역 여러 개로)
  makeCells(s);

  // 5-6. 종류별 장식 (딸기 씨 · 꼭지, 도넛 스프링클)
  makeDecor(s);

  // 5-7. 속 재료
  makeParts(s);

  s.contact = contactShadow(0.8);
  return s;
}

// 왁스 재질: 점마다 "거칠기"가 달라서, 겹마다 유광 · 무광이 섞일 수 있어요
function makeWaxMaterial() {
  const m = new THREE.MeshPhysicalMaterial({
    vertexColors: true, transparent: true, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.08,
    sheen: 0.25, sheenColor: new THREE.Color(0xffffff), envMapIntensity: 1.1
  });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float waxRough;\nvarying float vWaxRough;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWaxRough = waxRough;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vWaxRough;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vWaxRough;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= clamp(1.0 - vWaxRough * 1.25, 0.0, 1.0);\n#endif');
  };
  return m;
}

function disposeSlangi(s) {
  scene.remove(s.group);
  scene.remove(s.contact);
  s.group.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose());
  });
}

// 종류별 장식
function makeDecor(s) {
  s.decor = [];   // { mesh(InstancedMesh), list: [{ v: 점 번호, lift, quat, scale }] }
  s.anchor = null;
  const rnd = seeded(7);
  const pick = (cond, n, minD) => {
    const out = [];
    const ids = Array.from({ length: s.N }, (_, i) => i).sort(() => rnd() - 0.5);
    for (const i of ids) {
      if (out.length >= n) break;
      const x = s.rest[i * 3], y = s.rest[i * 3 + 1], z = s.rest[i * 3 + 2];
      if (!cond(x, y, z)) continue;
      if (out.some(j => len3(s.rest[j * 3] - x, s.rest[j * 3 + 1] - y, s.rest[j * 3 + 2] - z) < minD)) continue;
      out.push(i);
    }
    return out;
  };
  const addSet = (geo, mat, ids, scaleFn, lift) => {
    const mesh = new THREE.InstancedMesh(geo, mat, ids.length);
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.renderOrder = 1;
    const list = ids.map((v, k) => ({ v, lift, spin: rnd() * Math.PI * 2, scale: scaleFn(k) }));
    s.group.add(mesh);
    s.decor.push({ mesh, list });
    return mesh;
  };
  if (s.type.id === 'strawberry') {
    const ids = pick((x) => x > -0.66, 64, 0.11);
    const seed = new THREE.SphereGeometry(1, 10, 8);
    seed.scale(0.6, 0.35, 1);
    addSet(seed, new THREE.MeshPhysicalMaterial({ color: '#FFE59A', roughness: 0.3, clearcoat: 0.6 }), ids, () => 0.028, -0.004);
    // 꼭지 (초록 잎): 가장 왼쪽 끝 점에 붙여요
    let best = 0;
    for (let i = 0; i < s.N; i++) if (s.rest[i * 3] < s.rest[best * 3]) best = i;
    const g = new THREE.Group();
    const leafMat = new THREE.MeshPhysicalMaterial({ color: '#5DBB63', roughness: 0.35, clearcoat: 0.6 });
    for (let k = 0; k < 6; k++) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 10), leafMat);
      const a = k / 6 * Math.PI * 2;
      leaf.scale.set(0.45, 0.22, 1);
      leaf.position.set(Math.cos(a) * 0.1, -0.01, Math.sin(a) * 0.1);
      leaf.rotation.y = -a + Math.PI / 2;
      g.add(leaf);
    }
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.16, 10), leafMat);
    stem.position.y = 0.07;
    g.add(stem);
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    s.group.add(g);
    s.anchor = { obj: g, v: best };
  }
  if (s.type.id === 'donut') {
    const ids = pick((x, y, z) => {
      const phi = Math.atan2(z, x);
      return y > 0.1 + 0.05 * Math.sin(phi * 7 + 0.5) + 0.03 * Math.sin(phi * 13);
    }, 110, 0.07);
    const cap = new THREE.CapsuleGeometry(0.018, 0.07, 3, 8);
    cap.rotateZ(Math.PI / 2);
    const m = addSet(cap, new THREE.MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 0.8 }), ids, () => 1, -0.002);
    const cols = ['#FFFFFF', '#BDF162', '#ACA0CC', '#FFD45E', '#8FD3FF'];
    ids.forEach((_, k) => m.setColorAt(k, new THREE.Color(cols[k % cols.length])));
  }
}


/* ---------- 6. 누르면 말랑하게 들어가기 ----------
   누른 곳이 움푹 들어가고 주변은 살짝 부풀어요. 손을 떼면 탄력 있게 천천히 돌아와요.
   표면 · 속 젤 · 속 재료 · 왁스 껍질이 모두 이 계산을 따라 함께 움직여요. */
function deform(s, x, y, z, out) {
  let dx = 0, dy = 0, dz = 0;
  for (const d of s.deformers) {
    const ex = x - d.c.x, ey = y - d.c.y, ez = z - d.c.z;
    const d2 = ex * ex + ey * ey + ez * ez, r2 = d.r * d.r;
    if (d2 > r2 * 9) continue;
    const f = Math.exp(-d2 / r2), depth = d.amp.v;
    dx -= d.n.x * depth * f; dy -= d.n.y * depth * f; dz -= d.n.z * depth * f;
    const dn = ex * d.n.x + ey * d.n.y + ez * d.n.z;
    const px = ex - d.n.x * dn, py = ey - d.n.y * dn, pz = ez - d.n.z * dn;
    const pl = Math.sqrt(px * px + py * py + pz * pz);
    if (pl > 1e-4) { const b = depth * 0.45 * (pl / d.r) * f; dx += px / pl * b; dy += py / pl * b; dz += pz / pl * b; }
  }
  // 전체가 살짝 눌렸다 펴지는 출렁임 (슬랑이 기준 위아래)
  const sq = s.squash.v;
  out[0] = (x + dx) * (1 + sq * 0.45);
  out[1] = (y + dy) * (1 - sq);
  out[2] = (z + dz) * (1 + sq * 0.45);
  return out;
}
const TMP = [0, 0, 0];

function updateSkin(s) {
  const pos = s.skinGeo.attributes.position.array, r = s.rest;
  for (let i = 0; i < s.N; i++) {
    deform(s, r[i * 3], r[i * 3 + 1], r[i * 3 + 2], TMP);
    pos[i * 3] = TMP[0]; pos[i * 3 + 1] = TMP[1]; pos[i * 3 + 2] = TMP[2];
  }
  s.skinGeo.attributes.position.needsUpdate = true;
  s.skinGeo.computeVertexNormals();
  // 속 젤 = 외피를 안쪽으로 두께만큼
  const nrm = s.skinGeo.attributes.normal.array, gp = s.gelGeo.attributes.position.array;
  for (let i = 0; i < s.N * 3; i++) gp[i] = pos[i] - nrm[i] * SKIN_T;
  s.gelGeo.attributes.position.needsUpdate = true;
  s.gelGeo.computeVertexNormals();
  s.waxDirty = true;
}

function press(s, restPoint, restNormal) {
  const d = { c: restPoint.clone(), n: restNormal.clone(), r: 0.3, amp: spring(0), k: 220, damp: 22 };
  d.amp.t = 0.13;
  s.deformers.push(d);
  s.awake = true;
  return d;
}
function release(s, d) {
  const v = state.visc / 100;
  d.amp.t = 0; d.k = lerp(40, 12, v); d.damp = lerp(5, 8.5, v); d.released = true;
  sndRelease(d.amp.v);
  s.squash.vel -= d.amp.v * 1.6;
  jiggleParts(s, 0.6);
}


/* ---------- 7. 속 재료 ----------
   젤 안쪽 빈 곳에 골고루 넣어요. 누르거나 흔들면 젤의 점도에 맞춰 출렁이며 따라와요. */
const partGeos = {};
function partGeo(id) {
  if (partGeos[id]) return partGeos[id];
  let g;
  if (id === 'crunch') { g = new THREE.DodecahedronGeometry(1, 0); g.scale(1, 0.55, 0.8); }
  else if (id === 'foam') g = new THREE.SphereGeometry(1, 12, 9);
  else if (id === 'bead') g = new THREE.SphereGeometry(1, 16, 12);
  else if (id === 'glitter') g = new THREE.CircleGeometry(1, 6);
  else {
    const sh = new THREE.Shape();
    if (id === 'star') {
      for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.42 : 1, a = Math.PI / 2 + i * Math.PI / 5; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    } else {
      sh.moveTo(0, -0.9); sh.bezierCurveTo(-0.35, -0.6, -1.1, -0.2, -1, 0.35); sh.bezierCurveTo(-0.9, 0.9, -0.2, 1, 0, 0.5);
      sh.bezierCurveTo(0.2, 1, 0.9, 0.9, 1, 0.35); sh.bezierCurveTo(1.1, -0.2, 0.35, -0.6, 0, -0.9);
    }
    g = new THREE.ExtrudeGeometry(sh, { depth: 0.35, bevelEnabled: true, bevelThickness: 0.18, bevelSize: 0.15, bevelSegments: 3, curveSegments: 12 });
    g.center();
  }
  partGeos[id] = g;
  return g;
}
function partMat(id) {
  if (id === 'crunch') return new THREE.MeshPhysicalMaterial({ roughness: 0.4, clearcoat: 0.5 });
  if (id === 'foam') return new THREE.MeshPhysicalMaterial({ roughness: 0.85, sheen: 1, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffffff) });
  if (id === 'bead') return new THREE.MeshPhysicalMaterial({ roughness: 0.1, clearcoat: 1, iridescence: 0.8, iridescenceIOR: 1.5 });
  if (id === 'glitter') return new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.2, envMapIntensity: 2.2, side: THREE.DoubleSide });
  return new THREE.MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 0.8 });
}
const PART_COLORS = {
  crunch: ['#FFFFFF', '#FFE3EE', '#E1F2FF', '#FFF5C8', '#EADFFF'],
  foam: ['#FFFFFF', '#FFC6DA', '#C9EBFF', '#FFF0A8', '#D8CCFF', '#C8F5C2'],
  bead: ['#FFFFFF', '#FFE6F0', '#E8E1FF'],
  glitter: ['#FFFFFF', '#F3E3FF', '#FFE9A8', '#D6F4FF', '#FFD1E6'],
  star: ['#FFD45E', '#FFFFFF', '#BDF162'],
  heart: ['#FF8FB1', '#FFFFFF', '#ACA0CC']
};
const PART_SIZE = { crunch: 0.05, foam: 0.042, bead: 0.05, glitter: 0.03, star: 0.065, heart: 0.065 };

function makeParts(s) {
  const sh = SHAPES[s.type.id];
  s.parts = {};
  PARTS.forEach((def, pi) => {
    const rnd = seeded(101 + pi * 17 + s.type.id.length * 31);
    const list = [];
    const size = PART_SIZE[def.id];
    let tries = 0;
    while (list.length < def.max && tries++ < def.max * 400) {
      const x = (rnd() * 2 - 1) * 1.1, y = (rnd() * 2 - 1) * 1.0, z = (rnd() * 2 - 1) * 1.0;
      if (sh.sdf(x, y, z) > -(SKIN_T + 0.035 + size)) continue;
      const cols = PART_COLORS[def.id];
      list.push({
        rest: new THREE.Vector3(x, y, z), p: new THREE.Vector3(x, y, z), v: new THREE.Vector3(),
        q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6.3, rnd() * 6.3, rnd() * 6.3)),
        s: size * (0.75 + rnd() * 0.5), color: cols[Math.floor(rnd() * cols.length)]
      });
    }
    const mesh = new THREE.InstancedMesh(partGeo(def.id), partMat(def.id), Math.max(1, list.length));
    mesh.frustumCulled = false;
    mesh.count = 0;
    const c = new THREE.Color();
    list.forEach((it, i) => mesh.setColorAt(i, c.set(it.color)));
    s.group.add(mesh);
    s.parts[def.id] = { mesh, list };
  });
}
function jiggleParts(s, amount) {
  Object.values(s.parts).forEach(({ list, mesh }) => {
    for (let i = 0; i < mesh.count; i++) list[i].v.add(new THREE.Vector3((Math.random() - 0.5) * amount, (Math.random() - 0.5) * amount, (Math.random() - 0.5) * amount));
  });
}
const _m4 = new THREE.Matrix4(), _sv = new THREE.Vector3(), _localAcc = new THREE.Vector3(), _iq = new THREE.Quaternion();
function updateParts(s, dt, worldAcc) {
  const v = state.visc / 100;
  const k = lerp(70, 14, v), c = lerp(2.5, 13, v);
  _iq.copy(s.group.quaternion).invert();
  _localAcc.copy(worldAcc).applyQuaternion(_iq).multiplyScalar(0.12);
  PARTS.forEach(def => {
    const { mesh, list } = s.parts[def.id];
    const n = Math.min(list.length, Math.round(def.max * (state.parts[def.id] || 0) / 100));
    mesh.count = n;
    if (!n) return;
    for (let i = 0; i < n; i++) {
      const it = list[i];
      deform(s, it.rest.x, it.rest.y, it.rest.z, TMP);
      it.v.x += (k * (TMP[0] - it.p.x) - c * it.v.x - _localAcc.x) * dt;
      it.v.y += (k * (TMP[1] - it.p.y) - c * it.v.y - _localAcc.y) * dt;
      it.v.z += (k * (TMP[2] - it.p.z) - c * it.v.z - _localAcc.z) * dt;
      it.p.addScaledVector(it.v, dt);
      _sv.setScalar(it.s);
      _m4.compose(it.p, it.q, _sv);
      mesh.setMatrixAt(i, _m4);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
}
function updateDecor(s) {
  const pos = s.skinGeo.attributes.position.array, nrm = s.skinGeo.attributes.normal.array;
  const up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), q = new THREE.Quaternion(), spin = new THREE.Quaternion(), p = new THREE.Vector3();
  s.decor.forEach(({ mesh, list }) => {
    list.forEach((it, i) => {
      const v = it.v;
      n.set(nrm[v * 3], nrm[v * 3 + 1], nrm[v * 3 + 2]);
      p.set(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]).addScaledVector(n, it.lift);
      q.setFromUnitVectors(up, n);
      spin.setFromAxisAngle(up, it.spin);
      q.multiply(spin);
      _sv.setScalar(it.scale);
      _m4.compose(p, q, _sv);
      mesh.setMatrixAt(i, _m4);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  if (s.anchor) {
    const v = s.anchor.v;
    n.set(nrm[v * 3], nrm[v * 3 + 1], nrm[v * 3 + 2]);
    s.anchor.obj.position.set(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]).addScaledVector(n, -0.02);
    s.anchor.obj.quaternion.setFromUnitVectors(up, n);
  }
}


/* ---------- 8. 왁스통 ---------- */
const POT_IN = 1.12, POT_OUT = 1.27, POT_BASE = 0.14, POT_FLOOR = POT_BASE + 0.2, RIM_Y = POT_BASE + 1.3, WAX_Y = POT_BASE + 1.0;
let pot = null;

function makePot() {
  pot = { group: new THREE.Group(), ripples: [], drops: [], splats: [] };
  // 8-1. 냄비: 하얀 법랑 + 포인트색 테두리
  const prof = [[0, 0.16], [1.06, 0.16], [1.11, 0.24], [POT_IN, 1.24], [1.16, 1.3], [1.24, 1.29], [POT_OUT, 1.22], [1.26, 0.22], [1.2, 0.06], [1.08, 0], [0, 0]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 96),
    new THREE.MeshPhysicalMaterial({ color: COLOR_POINT, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.1, side: THREE.DoubleSide }));
  body.position.y = POT_BASE;
  body.castShadow = true;
  body.receiveShadow = true;
  pot.group.add(body);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.045, 14, 96), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.25, clearcoat: 0.8 }));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = POT_BASE + 1.29;
  pot.group.add(rim);
  // 8-2. 보온 받침 + 켜짐 표시등
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.42, POT_BASE, 64), new THREE.MeshPhysicalMaterial({ color: COLOR_TEXT, roughness: 0.55, clearcoat: 0.3 }));
  base.position.y = POT_BASE / 2;
  base.castShadow = true;
  pot.group.add(base);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshBasicMaterial({ color: COLOR_ACCENT }));
  led.position.set(0, POT_BASE * 0.55, 1.42);
  pot.group.add(led);
  // 8-3. 녹은 왁스 표면 (물결이 생겨요)
  const surf = new THREE.RingGeometry(0.001, POT_IN - 0.005, 72, 18);
  surf.rotateX(-Math.PI / 2);
  pot.surfGeo = surf;
  pot.surfBase = Float32Array.from(surf.attributes.position.array);
  pot.surfMat = new THREE.MeshPhysicalMaterial({ roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.04, transparent: true, envMapIntensity: 1.3 });
  pot.surf = new THREE.Mesh(surf, pot.surfMat);
  pot.surf.position.y = WAX_Y;
  pot.surf.renderOrder = 4;
  pot.group.add(pot.surf);
  // 속까지 차 있는 왁스 (불투명할 때 안쪽이 비어 보이지 않게)
  pot.fill = new THREE.Mesh(new THREE.CylinderGeometry(POT_IN - 0.01, POT_IN - 0.04, WAX_Y - POT_FLOOR - 0.02, 64, 1, true),
    new THREE.MeshPhysicalMaterial({ roughness: 0.2, transparent: true, side: THREE.BackSide }));
  pot.fill.position.y = (WAX_Y + POT_FLOOR) / 2;
  pot.group.add(pot.fill);
  scene.add(pot.group);
  pot.contact = contactShadow(0.55);
  // 8-4. 떨어지는 왁스 방울 · 바닥에 굳은 방울
  pot.dropMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshPhysicalMaterial({ roughness: 0.1, clearcoat: 1, transparent: true }), 60);
  pot.dropMesh.count = 0; pot.dropMesh.frustumCulled = false;
  scene.add(pot.dropMesh);
  placePot();
  paintPotWax();
}
function placePot() {
  pot.group.position.set(POT.x, 0, POT.z);
  pot.contact.position.set(POT.x, 0.003, POT.z);
  pot.contact.scale.set(3.6, 3.6, 1);
}
// 왁스통 색 = 다음에 입힐 왁스 설정
function paintPotWax() {
  const c = new THREE.Color(state.wax.color);
  const a = WAX_OPACITY[state.wax.opacity];
  pot.surfMat.color.copy(c);
  pot.surfMat.opacity = lerp(0.55, 1, a);
  pot.surfMat.emissive.copy(c).multiplyScalar(0.05);
  pot.fill.material.color.copy(c);
  pot.fill.material.opacity = lerp(0.4, 1, a);
  pot.dropMesh.material.opacity = lerp(0.6, 1, a);
}
function ripple(x, z, amp) {
  pot.ripples.push({ x: x - POT.x, z: z - POT.z, t: 0, amp });
  if (pot.ripples.length > 8) pot.ripples.shift();
}
function updatePot(dt, time) {
  // 물결
  pot.ripples.forEach(r => { r.t += dt; });
  pot.ripples = pot.ripples.filter(r => r.t < 3);
  const p = pot.surfGeo.attributes.position.array, b = pot.surfBase;
  const sink = S && S.inWax ? S.inWax * 0.04 : 0;
  for (let i = 0; i < p.length; i += 3) {
    const x = b[i], z = b[i + 2];
    let y = sink + Math.sin(x * 3 + time * 1.2) * Math.sin(z * 3.4 + time) * 0.006;
    for (const r of pot.ripples) {
      const d = Math.hypot(x - r.x, z - r.z), front = r.t * 1.6;
      y += r.amp * Math.exp(-r.t * 1.4) * Math.exp(-((d - front) ** 2) / 0.03) * Math.cos((d - front) * 18);
    }
    p[i + 1] = y * smoothstep(POT_IN, POT_IN - 0.15, Math.hypot(x, z));
  }
  pot.surfGeo.attributes.position.needsUpdate = true;
  pot.surfGeo.computeVertexNormals();

  // 방울
  const c = new THREE.Color();
  pot.drops = pot.drops.filter(d => {
    d.v.y -= 9.8 * dt;
    d.p.addScaledVector(d.v, dt);
    const inPot = Math.hypot(d.p.x - POT.x, d.p.z - POT.z) < POT_IN;
    if (inPot && d.p.y < WAX_Y) { ripple(d.p.x, d.p.z, 0.02); sndDrip(true); return false; }
    if (!inPot && d.p.y < d.r * 0.4) { addSplat(d); sndDrip(false); return false; }
    return d.p.y > -1;
  });
  const all = pot.drops.concat(pot.splats);
  all.slice(0, 60).forEach((d, i) => {
    _sv.set(d.r, d.flat ? d.r * 0.35 : d.r * 1.25, d.r);
    _m4.compose(d.p, IDQ, _sv);
    pot.dropMesh.setMatrixAt(i, _m4);
    pot.dropMesh.setColorAt(i, c.set(d.color));
  });
  pot.dropMesh.count = Math.min(60, all.length);
  pot.dropMesh.instanceMatrix.needsUpdate = true;
  if (pot.dropMesh.instanceColor) pot.dropMesh.instanceColor.needsUpdate = true;
}
const IDQ = new THREE.Quaternion();
function addSplat(d) {
  d.flat = true; d.p.y = d.r * 0.3; d.r *= 1.4;
  pot.splats.push(d);
  if (pot.splats.length > 40) pot.splats.shift();
}


/* ---------- 9. 왁스 코팅 ----------
   - 왁스 표면보다 아래로 들어간 점에 한 겹(LAYER)씩 왁스가 붙어요. (한 번 담글 때마다 한 겹)
   - 색이 다른 왁스를 다시 입히면 위에 겹쳐져요. (투명할수록 아래 색이 비쳐요)
   - 꺼내면 아직 묽은 왁스가 아래쪽 이웃 점으로 흘러내려 방울이 맺히고,
     시간이 지나면 굳어서(HARD_START ~ HARD_FULL 초) 광택이 정해져요. */
const dip = { active: false, marked: null, quiet: 0, color: [1, 1, 1], L: 1, rough: 0.1 };
const now = () => performance.now() / 1000;

// 슬랑이 점들의 실제(세계) 위치 → 왁스 속인지 판단 · 흘러내릴 방향 계산에 사용
function computeWorld(s) {
  s.group.updateMatrixWorld();
  const e = s.group.matrixWorld.elements, pos = s.skinGeo.attributes.position.array;
  let minY = Infinity;
  for (let i = 0; i < s.N; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    const wx = e[0] * x + e[4] * y + e[8] * z + e[12];
    const wy = e[1] * x + e[5] * y + e[9] * z + e[13];
    const wz = e[2] * x + e[6] * y + e[10] * z + e[14];
    s.worldY[i] = wy;
    s.worldD2[i] = (wx - POT.x) ** 2 + (wz - POT.z) ** 2;
    if (wy < minY) minY = wy;
  }
  return minY;
}

function updateDip(s) {
  let submerged = 0;
  const t = now();
  for (let i = 0; i < s.N; i++) {
    if (s.worldY[i] >= WAX_Y || s.worldD2[i] >= POT_IN * POT_IN) continue;
    submerged++;
    if (!dip.active) startDip(s);
    if (dip.marked[i]) continue;
    dip.marked[i] = 1;
    coatVertex(s, i, t);
  }
  s.inWax = submerged / s.N;
  if (submerged) dip.quiet = 0;
  else if (dip.active && (dip.quiet += 1) > 6) endDip(s);
}
function startDip(s) {
  dip.active = true;
  dip.marked = new Uint8Array(s.N);
  dip.color = hexToRgb(state.wax.color).map(v => Math.pow(v, 2.2));
  dip.L = WAX_OPACITY[state.wax.opacity];
  dip.rough = WAX_ROUGH[state.wax.gloss];
  ripple(s.pos.x, s.pos.z, 0.05);
  sndDipIn();
}
function endDip(s) {
  dip.active = false;
  // 이번에 담근 곳의 깨졌던 삼각형도 다시 덮여요
  for (let t = 0; t < s.T; t++) {
    const a = s.index[t * 3], b = s.index[t * 3 + 1], c = s.index[t * 3 + 2];
    if (dip.marked[a] + dip.marked[b] + dip.marked[c] >= 2) s.triVis[t] = 1;
  }
  s.layers++;
  stats.dips++;
  s.lastCoat = now();
  ripple(s.pos.x, s.pos.z, 0.04);
  sndDipOut();
  updateNow();
  rebuildCracks(s);
  showHint(s.layers === 1 ? '꺼내면 왁스가 흘러내리다가 굳어요. 여러 번 담글수록 두꺼워져요.' : `${s.layers}번 담갔어요. 색을 바꿔 담그면 여러 겹이 돼요.`);
}
// 점 하나에 왁스 한 겹 입히기 (위에 겹쳐 그리듯 색 섞기)
function coatVertex(s, i, t) {
  const L = dip.L, a = s.walpha[i];
  const na = L + a * (1 - L);
  for (let k = 0; k < 3; k++) s.wcol[i * 3 + k] = (dip.color[k] * L + s.wcol[i * 3 + k] * a * (1 - L)) / na;
  s.wrough[i] = (dip.rough * L + s.wrough[i] * a * (1 - L)) / na;
  s.walpha[i] = na;
  s.thick[i] = Math.min(0.2, s.thick[i] + LAYER);
  s.wet[i] = Math.max(s.wet[i], LAYER * 0.9);
  s.coatT[i] = t;
  s.waxDirty = true;
}

// 흘러내림: 아직 묽은 왁스가 가장 낮은 이웃 점으로 조금씩 옮겨 가요
function flowWax(s, dt) {
  const t = now();
  let wetCount = 0;
  for (let i = 0; i < s.N; i++) {
    const w = s.wet[i];
    if (w < 1e-5) { s.wet[i] = 0; continue; }
    wetCount++;
    const age = t - s.coatT[i];
    const mobile = Math.exp(-Math.max(0, age - 0.2) / 0.9);
    // 가장 낮은 이웃
    let low = -1, ly = s.worldY[i];
    const nb = s.nb[i];
    for (let k = 0; k < nb.length; k++) if (s.worldY[nb[k]] < ly) { ly = s.worldY[nb[k]]; low = nb[k]; }
    if (low >= 0 && !(dip.active && s.worldY[i] < WAX_Y)) {
      const move = w * Math.min(0.5, 3.2 * mobile * dt);
      const j = low;
      const tj = s.thick[j] + move;
      for (let k = 0; k < 3; k++) s.wcol[j * 3 + k] = (s.wcol[j * 3 + k] * s.thick[j] + s.wcol[i * 3 + k] * move) / tj;
      s.wrough[j] = (s.wrough[j] * s.thick[j] + s.wrough[i] * move) / tj;
      s.walpha[j] = Math.max(s.walpha[j], s.walpha[i] * Math.min(1, tj / LAYER));
      s.thick[j] = Math.min(0.24, tj);
      s.thick[i] -= move;
      s.wet[i] -= move;
      s.wet[j] += move * 0.85;
      s.coatT[j] = Math.max(s.coatT[j], s.coatT[i]);
    } else if (low < 0 && w > 0.01 && s.thick[i] > 0.05 && Math.random() < dt * 3 * mobile) {
      // 가장 아래 끝에 맺힌 방울이 똑 떨어져요
      dropFrom(s, i);
    }
    s.wet[i] *= Math.exp(-dt * 0.9);
  }
  s.wetCount = wetCount;
  if (wetCount) s.waxDirty = true;
}
function dropFrom(s, i) {
  if (pot.drops.length > 20) return;
  const pos = s.skinGeo.attributes.position.array;
  const p = new THREE.Vector3(pos[i * 3], pos[i * 3 + 1] - s.thick[i], pos[i * 3 + 2]);
  s.group.localToWorld(p);
  const c = new THREE.Color().setRGB(s.wcol[i * 3], s.wcol[i * 3 + 1], s.wcol[i * 3 + 2], THREE.LinearSRGBColorSpace);
  pot.drops.push({ p, v: new THREE.Vector3(), r: 0.035, color: '#' + c.getHexString() });
  s.thick[i] -= 0.008;
  s.wet[i] -= 0.008;
}

// 왁스 껍질 모양 다시 계산 (외피 위치 + 바깥 방향 × 두께)
function updateWaxMesh(s) {
  const pos = s.skinGeo.attributes.position.array, nrm = s.skinGeo.attributes.normal.array;
  const wp = s.waxGeo.attributes.position.array, wn = s.waxGeo.attributes.normal.array;
  const wc = s.waxGeo.attributes.color.array, wr = s.waxGeo.attributes.waxRough.array;
  const t = now(), idx = s.index;
  for (let tri = 0; tri < s.T; tri++) {
    const vis = s.triVis[tri];
    for (let k = 0; k < 3; k++) {
      const v = idx[tri * 3 + k], o = (tri * 3 + k);
      const th = s.thick[v] > 0 ? s.thick[v] + 0.004 : 0;
      wp[o * 3] = pos[v * 3] + nrm[v * 3] * th;
      wp[o * 3 + 1] = pos[v * 3 + 1] + nrm[v * 3 + 1] * th;
      wp[o * 3 + 2] = pos[v * 3 + 2] + nrm[v * 3 + 2] * th;
      wn[o * 3] = nrm[v * 3]; wn[o * 3 + 1] = nrm[v * 3 + 1]; wn[o * 3 + 2] = nrm[v * 3 + 2];
      // 굳을수록 조금 더 뿌옇고(불투명해지고), 갓 묻은 왁스는 반짝반짝 젖은 광택
      const age = t - s.coatT[v];
      const hard = smoothstep(HARD_START, HARD_FULL, age);
      const a = s.walpha[v];
      wc[o * 4] = s.wcol[v * 3]; wc[o * 4 + 1] = s.wcol[v * 3 + 1]; wc[o * 4 + 2] = s.wcol[v * 3 + 2];
      wc[o * 4 + 3] = vis && s.thick[v] > 0.002 ? Math.min(1, a + (1 - a) * 0.18 * hard) : 0;
      wr[o] = lerp(0.04, s.wrough[v], hard);
    }
  }
  s.waxGeo.attributes.position.needsUpdate = true;
  s.waxGeo.attributes.normal.needsUpdate = true;
  s.waxGeo.attributes.color.needsUpdate = true;
  s.waxGeo.attributes.waxRough.needsUpdate = true;
  s.waxDirty = false;
  updateCrackLines(s);
}
// 삼각형 하나가 굳은 왁스로 덮여 있는지
function triHard(s, tri) {
  if (!s.triVis[tri]) return false;
  const t = now();
  let ok = 0;
  for (let k = 0; k < 3; k++) {
    const v = s.index[tri * 3 + k];
    if (s.thick[v] > 0.006 && s.walpha[v] > 0.05 && t - s.coatT[v] > HARD_FULL * 0.85) ok++;
  }
  return ok >= 2;
}
function triCovered(s, tri) {
  if (!s.triVis[tri]) return false;
  let ok = 0;
  for (let k = 0; k < 3; k++) { const v = s.index[tri * 3 + k]; if (s.thick[v] > 0.006 && s.walpha[v] > 0.05) ok++; }
  return ok >= 2;
}


/* ---------- 10. 왁스 깨뜨리기 · 껍질 벗기기 ----------
   표면을 수백 개의 작은 "조각 구역"으로 나눠 두고,
   - 처음 톡: 근처에 금이 가요(가는 선).
   - 금 간 곳을 다시 톡: 여러 구역이 한꺼번에 떨어져 나가며, 큰 조각 · 작은 조각 · 부스러기가 섞여 튀어요.
   - 껍질 벗기기: 누른 구역부터 끄는 방향으로 이웃 구역이 이어 붙으며 한 장으로 벗겨져요.
   떨어진 조각은 두께가 있는 3D 조각이 되어 테이블에 굴러 남아요. */
const CELL_GAP = 0.11;   // 조각 구역 하나의 크기 (작을수록 잘게 나뉘어요). 깨질 때는 이 구역 여러 개가 뭉쳐 큰 조각이 되기도 해요
function makeCells(s) {
  const rnd = seeded(33);
  const seeds = [];
  const ids = Array.from({ length: s.N }, (_, i) => i).sort(() => rnd() - 0.5);
  for (const i of ids) {
    const x = s.rest[i * 3], y = s.rest[i * 3 + 1], z = s.rest[i * 3 + 2];
    if (seeds.every(q => len3(q[0] - x, q[1] - y, q[2] - z) > CELL_GAP)) seeds.push([x, y, z]);
    if (seeds.length >= 700) break;
  }
  s.cellSeeds = seeds;
  s.cellOf = new Int32Array(s.T);
  s.cellTris = seeds.map(() => []);
  for (let t = 0; t < s.T; t++) {
    let cx = 0, cy = 0, cz = 0;
    for (let k = 0; k < 3; k++) { const v = s.index[t * 3 + k]; cx += s.rest[v * 3]; cy += s.rest[v * 3 + 1]; cz += s.rest[v * 3 + 2]; }
    cx /= 3; cy /= 3; cz /= 3;
    let best = 0, bd = Infinity;
    seeds.forEach((q, ci) => { const d = (q[0] - cx) ** 2 + (q[1] - cy) ** 2 + (q[2] - cz) ** 2; if (d < bd) { bd = d; best = ci; } });
    s.cellOf[t] = best;
    s.cellTris[best].push(t);
  }
  // 구역 사이 경계선 (금이 갈 자리) · 이웃 구역
  const edgeMap = new Map();
  for (let t = 0; t < s.T; t++) for (let k = 0; k < 3; k++) {
    const a = s.index[t * 3 + k], b = s.index[t * 3 + (k + 1) % 3];
    const key = a < b ? a * s.N + b : b * s.N + a;
    const e = edgeMap.get(key);
    if (e) e.push(t); else edgeMap.set(key, [a, b, t]);
  }
  s.cellAdj = seeds.map(() => new Set());
  s.cellEdges = seeds.map(() => []);
  edgeMap.forEach(e => {
    if (e.length < 4) return;
    const c1 = s.cellOf[e[2]], c2 = s.cellOf[e[3]];
    if (c1 === c2) return;
    s.cellAdj[c1].add(c2); s.cellAdj[c2].add(c1);
    const edge = { a: e[0], b: e[1], t1: e[2], t2: e[3] };
    s.cellEdges[c1].push(edge); s.cellEdges[c2].push(edge);
  });
  s.cracked = new Uint8Array(seeds.length);
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
  lg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(6), 3));
  s.crackGeo = lg;
  s.crackLines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9 }));
  s.crackLines.frustumCulled = false;
  s.crackLines.renderOrder = 3;
  s.group.add(s.crackLines);
  s.crackList = [];
}
function rebuildCracks(s) {
  s.crackList = [];
  const seen = new Set();
  s.cracked.forEach((on, c) => {
    if (!on) return;
    s.cellEdges[c].forEach(e => {
      if (seen.has(e)) return;
      seen.add(e);
      if (triCovered(s, e.t1) && triCovered(s, e.t2)) s.crackList.push(e);
    });
  });
  const n = Math.max(1, s.crackList.length);
  s.crackGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
  s.crackGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
  s.crackGeo.setDrawRange(0, s.crackList.length * 2);
  s.waxDirty = true;
}
function updateCrackLines(s) {
  if (!s.crackList.length) return;
  const pos = s.skinGeo.attributes.position.array, nrm = s.skinGeo.attributes.normal.array;
  const lp = s.crackGeo.attributes.position.array, lc = s.crackGeo.attributes.color.array;
  s.crackList.forEach((e, i) => {
    [e.a, e.b].forEach((v, k) => {
      const th = s.thick[v] + 0.007, o = (i * 2 + k) * 3;
      lp[o] = pos[v * 3] + nrm[v * 3] * th; lp[o + 1] = pos[v * 3 + 1] + nrm[v * 3 + 1] * th; lp[o + 2] = pos[v * 3 + 2] + nrm[v * 3 + 2] * th;
      // 밝은 왁스엔 어두운 금, 어두운 왁스엔 하얀 금
      const r = s.wcol[v * 3], g = s.wcol[v * 3 + 1], b = s.wcol[v * 3 + 2];
      const lum = 0.3 * r + 0.6 * g + 0.1 * b;
      const c = lum > 0.55 ? [r * 0.45, g * 0.45, b * 0.45] : [lerp(r, 1, 0.75), lerp(g, 1, 0.75), lerp(b, 1, 0.75)];
      lc[o] = c[0]; lc[o + 1] = c[1]; lc[o + 2] = c[2];
    });
  });
  s.crackGeo.attributes.position.needsUpdate = true;
  s.crackGeo.attributes.color.needsUpdate = true;
}

// 톡 눌러 깨뜨리기
function crackAt(s, tri, localPoint) {
  const cell = s.cellOf[tri];
  const seeds = s.cellSeeds;
  // 근처 구역에 금이 가요
  seeds.forEach((q, c) => { if (len3(q[0] - localPoint.x, q[1] - localPoint.y, q[2] - localPoint.z) < 0.42) s.cracked[c] = 1; });
  // 처음 누른 곳(아직 금이 없던 곳)은 금만 가요
  if (!s.wasCracked || !s.wasCracked[cell]) {
    s.wasCracked = s.wasCracked || new Uint8Array(seeds.length);
    seeds.forEach((q, c) => { if (s.cracked[c]) s.wasCracked[c] = 1; });
    s.squash.vel += 0.6;
    rebuildCracks(s);
    stats.cracks++;
    sndCrack();
    return;
  }
  // 금 간 곳을 다시 누르면: 주변 구역을 한 덩어리(크기는 매번 랜덤)로 떼어 낸 뒤,
  // 그 덩어리를 크고 작은 조각으로 랜덤하게 나눠서 튕겨 내요
  const cluster = growCluster(s, cell, BREAK_SIZES[Math.floor(Math.random() * BREAK_SIZES.length)]);
  const groups = splitRandom(s, cluster);
  groups.forEach(g => breakGroup(s, g, localPoint));
  seeds.forEach((q, c) => { if (s.cracked[c]) s.wasCracked[c] = 1; });
  sndShatter(groups.length, cluster.length);
  s.squash.vel += 0.8 + cluster.length * 0.05;
  jiggleParts(s, 0.5);
  rebuildCracks(s);
  stats.cracks++;
}
// 한 번에 떨어져 나가는 구역 개수 (여러 값 중에서 랜덤) — 큰 값이 많을수록 시원하게 깨져요
const BREAK_SIZES = [3, 5, 7, 9, 12, 16, 22];
// 누른 구역에서 시작해 이웃으로 번지며 덩어리 만들기
function growCluster(s, start, size) {
  const out = [], seen = new Set([start]), queue = [start];
  while (queue.length && out.length < size) {
    const c = queue.splice(Math.floor(Math.random() * Math.min(queue.length, 3)), 1)[0];
    if (s.cellTris[c].some(t => triCovered(s, t))) out.push(c);
    s.cellAdj[c].forEach(n => { if (!seen.has(n)) { seen.add(n); queue.push(n); } });
  }
  return out;
}
// 덩어리를 크고 작은 조각으로 나누기 (1개짜리 부스러기부터 6개짜리 큰 판까지)
const PIECE_SIZES = [1, 1, 1, 2, 2, 3, 4, 6];
function splitRandom(s, cluster) {
  const left = new Set(cluster), groups = [];
  while (left.size) {
    const first = left.values().next().value;
    const want = PIECE_SIZES[Math.floor(Math.random() * PIECE_SIZES.length)];
    const g = [first]; left.delete(first);
    for (let i = 0; i < g.length && g.length < want; i++) {
      s.cellAdj[g[i]].forEach(n => { if (g.length < want && left.has(n)) { g.push(n); left.delete(n); } });
    }
    groups.push(g);
  }
  return groups;
}
function breakGroup(s, cells, localPoint) {
  const tris = [];
  cells.forEach(c => s.cellTris[c].forEach(t => { if (triCovered(s, t)) tris.push(t); }));
  if (!tris.length) return;
  tris.forEach(t => { s.triVis[t] = 0; });
  // 작은 조각일수록 더 멀리 · 빠르게 튀어요
  const power = (0.7 + Math.random() * 0.6) * (1.25 / Math.sqrt(cells.length));
  makeShard(s, tris, null, power, localPoint);
  // 깨진 자리에서 작은 부스러기도 튀어요
  crumbsFrom(s, tris, Math.round(2 + Math.random() * 3 * cells.length));
  s.waxDirty = true;
}

// 조각 만들기: 바깥면(왁스 겉) + 안쪽면(외피에 닿던 면) + 옆면 → 두께 있는 조각
const shards = [];
function shardGeometry(s, tris, liftFn) {
  const pos = s.skinGeo.attributes.position.array, nrm = s.skinGeo.attributes.normal.array;
  const outer = v => { const th = s.thick[v] + 0.004; return [pos[v * 3] + nrm[v * 3] * th, pos[v * 3 + 1] + nrm[v * 3 + 1] * th, pos[v * 3 + 2] + nrm[v * 3 + 2] * th]; };
  const inner = v => [pos[v * 3] + nrm[v * 3] * 0.002, pos[v * 3 + 1] + nrm[v * 3 + 1] * 0.002, pos[v * 3 + 2] + nrm[v * 3 + 2] * 0.002];
  const P = [], C = [];
  const colorOf = v => [s.wcol[v * 3], s.wcol[v * 3 + 1], s.wcol[v * 3 + 2], Math.min(1, s.walpha[v] + (1 - s.walpha[v]) * 0.18)];
  const push = (p, v, tri) => {
    if (liftFn) { const l = liftFn(v, tri); p = [p[0] + l[0], p[1] + l[1], p[2] + l[2]]; }
    P.push(p[0], p[1], p[2]); C.push(...colorOf(v));
  };
  const edgeCount = new Map();
  tris.forEach(t => {
    const a = s.index[t * 3], b = s.index[t * 3 + 1], c = s.index[t * 3 + 2];
    push(outer(a), a, t); push(outer(b), b, t); push(outer(c), c, t);
    push(inner(a), a, t); push(inner(c), c, t); push(inner(b), b, t);
    [[a, b], [b, c], [c, a]].forEach(([u, w]) => {
      const key = u < w ? u * s.N + w : w * s.N + u;
      const e = edgeCount.get(key);
      if (e) e.n++; else edgeCount.set(key, { u, w, t, n: 1 });
    });
  });
  // 옆면 (가장자리에만)
  edgeCount.forEach(e => {
    if (e.n !== 1) return;
    const ou = outer(e.u), ow = outer(e.w), iu = inner(e.u), iw = inner(e.w);
    push(ou, e.u, e.t); push(iu, e.u, e.t); push(ow, e.w, e.t);
    push(ow, e.w, e.t); push(iu, e.u, e.t); push(iw, e.w, e.t);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4));
  g.computeVertexNormals();
  return g;
}
function shardMaterial(s, tris) {
  let r = 0;
  tris.forEach(t => { r += s.wrough[s.index[t * 3]]; });
  r /= tris.length;
  return new THREE.MeshPhysicalMaterial({ vertexColors: true, transparent: true, roughness: r, clearcoat: 1 - r, clearcoatRoughness: 0.1, side: THREE.DoubleSide, sheen: 0.3, sheenColor: new THREE.Color(0xffffff) });
}
function makeShard(s, tris, geo, power, localPoint) {
  const g = geo || shardGeometry(s, tris);
  // 조각 가운데를 기준점으로 → 세계 좌표로 옮기기
  s.group.updateMatrixWorld();
  g.applyMatrix4(s.group.matrixWorld);
  g.computeBoundingSphere();
  const center = g.boundingSphere.center.clone();
  g.translate(-center.x, -center.y, -center.z);
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, shardMaterial(s, tris));
  mesh.position.copy(center);
  mesh.castShadow = true;
  mesh.renderOrder = 3;
  scene.add(mesh);
  const out = center.clone().sub(s.group.position).setY(0.2).normalize();
  const sh = {
    mesh, r: g.boundingSphere.radius,
    v: out.multiplyScalar(1.2 * power).add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 1.4 * power, (Math.random() - 0.5) * 0.6)),
    w: new THREE.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9).multiplyScalar(Math.min(1.6, power)),
    rest: false
  };
  shards.push(sh);
  if (shards.length > 140) { const old = shards.shift(); scene.remove(old.mesh); old.mesh.geometry.dispose(); old.mesh.material.dispose(); }
  if (state.compare) mesh.visible = false;
}
// 부스러기: 아주 작은 왁스 알갱이 (테이블에 흩어져 남아요)
const crumbs = [];
let crumbMesh = null;
function setupCrumbs() {
  crumbMesh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1, 0), new THREE.MeshPhysicalMaterial({ roughness: 0.45, clearcoat: 0.6, sheen: 0.3 }), 400);
  crumbMesh.count = 0;
  crumbMesh.frustumCulled = false;
  crumbMesh.castShadow = true;
  scene.add(crumbMesh);
}
function crumbsFrom(s, tris, n) {
  s.group.updateMatrixWorld();
  const pos = s.skinGeo.attributes.position.array, nrm = s.skinGeo.attributes.normal.array;
  for (let i = 0; i < n; i++) {
    const t = tris[Math.floor(Math.random() * tris.length)], v = s.index[t * 3];
    const th = s.thick[v];
    const p = new THREE.Vector3(pos[v * 3] + nrm[v * 3] * th, pos[v * 3 + 1] + nrm[v * 3 + 1] * th, pos[v * 3 + 2] + nrm[v * 3 + 2] * th);
    const out = new THREE.Vector3(nrm[v * 3], nrm[v * 3 + 1], nrm[v * 3 + 2]).applyQuaternion(s.group.quaternion);
    s.group.localToWorld(p);
    const c = new THREE.Color().setRGB(s.wcol[v * 3], s.wcol[v * 3 + 1], s.wcol[v * 3 + 2], THREE.LinearSRGBColorSpace);
    crumbs.push({
      p, v: out.multiplyScalar(1 + Math.random() * 2.2).add(new THREE.Vector3((Math.random() - 0.5) * 1.5, 1 + Math.random() * 1.5, (Math.random() - 0.5) * 1.5)),
      q: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6)),
      w: (Math.random() - 0.5) * 20, s: Math.max(0.012, th * (0.35 + Math.random() * 0.5)), color: c, rest: false
    });
  }
  while (crumbs.length > 400) crumbs.shift();
}
const _cq = new THREE.Quaternion(), _cs = new THREE.Vector3();
function updateCrumbs(dt) {
  if (!crumbMesh) return;
  for (let i = crumbs.length - 1; i >= 0; i--) {
    const c = crumbs[i];
    if (c.rest) continue;
    c.v.y -= 9.8 * dt;
    c.p.addScaledVector(c.v, dt);
    _cq.setFromAxisAngle(AXIS_Y, c.w * dt);
    c.q.multiply(_cq);
    const inPot = Math.hypot(c.p.x - POT.x, c.p.z - POT.z) < POT_IN;
    if (inPot && c.p.y < WAX_Y) { crumbs.splice(i, 1); continue; }
    if (c.p.y < c.s * 0.5) {
      c.p.y = c.s * 0.5;
      c.v.y = Math.abs(c.v.y) * 0.3; c.v.x *= 0.5; c.v.z *= 0.5; c.w *= 0.5;
      if (c.v.lengthSq() < 0.04) c.rest = true;
    }
  }
  crumbs.forEach((c, i) => {
    _cs.setScalar(c.s);
    _m4.compose(c.p, c.q, _cs);
    crumbMesh.setMatrixAt(i, _m4);
    crumbMesh.setColorAt(i, c.color);
  });
  crumbMesh.count = crumbs.length;
  crumbMesh.instanceMatrix.needsUpdate = true;
  if (crumbMesh.instanceColor) crumbMesh.instanceColor.needsUpdate = true;
}

// 조각 움직이기 (떨어져서 테이블에 굴러 멈춰요. 왁스통에 빠지면 녹아 사라져요)
const _dq = new THREE.Quaternion(), _wn = new THREE.Vector3();
function updateShards(dt) {
  for (let i = shards.length - 1; i >= 0; i--) {
    const sh = shards[i];
    if (sh.rest) continue;
    sh.v.y -= 9.8 * dt;
    sh.mesh.position.addScaledVector(sh.v, dt);
    const wl = sh.w.length();
    if (wl > 1e-3) { _dq.setFromAxisAngle(_wn.copy(sh.w).divideScalar(wl), wl * dt); sh.mesh.quaternion.premultiply(_dq); }
    const p = sh.mesh.position;
    const inPot = Math.hypot(p.x - POT.x, p.z - POT.z) < POT_IN;
    if (inPot && p.y < WAX_Y) {
      ripple(p.x, p.z, 0.03);
      sndMelt();
      scene.remove(sh.mesh); sh.mesh.geometry.dispose(); sh.mesh.material.dispose();
      shards.splice(i, 1);
      continue;
    }
    const floorY = sh.r * 0.25;
    if (p.y < floorY) {
      p.y = floorY;
      if (sh.v.y < -1.2) sndShardLand(-sh.v.y);
      sh.v.y = Math.abs(sh.v.y) * 0.25;
      sh.v.x *= 0.55; sh.v.z *= 0.55;
      sh.w.multiplyScalar(0.5);
      if (sh.v.length() < 0.15) {
        // 멈출 땐 넓은 면이 바닥에 닿도록 눕혀요
        sh.rest = true;
        layFlat(sh);
      }
    }
  }
}
function layFlat(sh) {
  const g = sh.mesh.geometry;
  g.applyQuaternion(sh.mesh.quaternion);
  sh.mesh.quaternion.identity();
  g.computeBoundingBox();
  sh.mesh.position.y -= g.boundingBox.min.y + sh.mesh.position.y;
  g.computeVertexNormals();
}

// 껍질 벗기기
let peel = null;
function startPeel(s, tri, localPoint) {
  const cell = s.cellOf[tri];
  peel = { s, cells: [cell], tris: s.cellTris[cell].filter(t => triCovered(s, t)), dir: new THREE.Vector3(), last: localPoint.clone(), pull: 0, mesh: null };
  peel.tris.forEach(t => { s.triVis[t] = 0; });
  s.waxDirty = true;
  rebuildPeel();
  sndPeelStart();
}
function growPeel(tri, localPoint) {
  const p = peel, s = p.s;
  p.dir.lerp(localPoint.clone().sub(p.last), 0.5);
  p.pull = Math.min(1.6, p.pull + localPoint.distanceTo(p.last));
  p.last.copy(localPoint);
  if (tri >= 0 && triHard(s, tri)) {
    const target = s.cellOf[tri];
    if (!p.cells.includes(target)) {
      // 마지막으로 벗긴 구역 → 지금 손가락 아래 구역까지 지나가는 구역을 모두 이어 붙여요
      const a = s.cellSeeds[p.cells[p.cells.length - 1]], b = s.cellSeeds[target];
      const steps = Math.ceil(len3(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / (CELL_GAP * 0.5));
      const path = [];
      for (let k = 1; k <= steps; k++) {
        const f = k / steps, x = lerp(a[0], b[0], f), y = lerp(a[1], b[1], f), z = lerp(a[2], b[2], f);
        let best = -1, bd = Infinity;
        s.cellSeeds.forEach((q, c) => { const d = (q[0] - x) ** 2 + (q[1] - y) ** 2 + (q[2] - z) ** 2; if (d < bd) { bd = d; best = c; } });
        if (best >= 0 && !path.includes(best)) path.push(best);
      }
      let added = false;
      path.forEach(cell => {
        if (p.cells.includes(cell)) return;
        const tris = s.cellTris[cell].filter(t => triCovered(s, t));
        if (!tris.length) return;
        p.cells.push(cell);
        tris.forEach(t => { s.triVis[t] = 0; p.tris.push(t); });
        added = true;
      });
      if (added) { s.waxDirty = true; sndPeelTear(); }
    }
  }
  rebuildPeel();
}
// 벗겨지는 껍질: 먼저 떼어 낸 쪽일수록 더 들려 올라가 둥글게 말려요
function rebuildPeel() {
  const p = peel, s = p.s;
  if (p.mesh) { s.group.remove(p.mesh); p.mesh.geometry.dispose(); p.mesh.material.dispose(); }
  const order = new Map();
  p.cells.forEach((c, k) => order.set(c, k));
  const n = p.cells.length;
  const nrm = s.skinGeo.attributes.normal.array;
  const back = p.dir.lengthSq() > 1e-6 ? p.dir.clone().normalize() : new THREE.Vector3();
  const lift = (v, tri) => {
    const k = order.get(s.cellOf[tri]);
    const f = Math.pow((n - k) / n, 1.3) * (0.06 + p.pull * 0.22);
    return [nrm[v * 3] * f + back.x * f * 0.6, nrm[v * 3 + 1] * f + back.y * f * 0.6, nrm[v * 3 + 2] * f + back.z * f * 0.6];
  };
  const g = shardGeometry(s, p.tris, lift);
  p.mesh = new THREE.Mesh(g, shardMaterial(s, p.tris));
  p.mesh.castShadow = true;
  p.mesh.renderOrder = 3;
  p.mesh.visible = !state.compare;
  s.group.add(p.mesh);
}
function endPeel() {
  const p = peel;
  if (!p) return;
  peel = null;
  const s = p.s;
  s.group.remove(p.mesh);
  if (p.tris.length) makeShard(s, p.tris, p.mesh.geometry, 0.5, p.last);
  sndPeelOff();
  p.mesh.material.dispose();
  stats.peels++;
  p.cells.forEach(c => { s.cracked[c] = 1; });
  rebuildCracks(s);
  s.squash.vel += 0.5;
}


/* ---------- 11. 마우스 · 터치 조작 ----------
   - 슬랑이를 끌기: 들어 올려 옮겨요. 왁스통 위에서 내리면 담가져요.
   - 빈 곳을 끌기: 슬랑이를 돌려요.
   - 슬랑이를 톡: 말랑하게 눌려요. (굳은 왁스 위라면 금이 가고, 한 번 더 누르면 깨져요)
   - 껍질 벗기기 모드: 굳은 왁스를 누른 채 끌면 쭉 벗겨져요. */
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let pointer = null;
const _tri = new THREE.Triangle(), _bary = new THREE.Vector3();

function toNDC(e) {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
// 슬랑이(또는 보이는 왁스)를 눌렀는지 → 삼각형 번호와 원래 모양 기준 위치
function hitSlangi() {
  raycaster.setFromCamera(ndc, camera);
  const objs = [S.skin];
  if (S.wax.visible) objs.push(S.wax);
  const hits = raycaster.intersectObjects(objs, false);
  for (const h of hits) {
    const tri = h.faceIndex;
    if (h.object === S.wax && !triCovered(S, tri)) continue;
    const local = S.group.worldToLocal(h.point.clone());
    const pos = S.skinGeo.attributes.position;
    const ids = [S.index[tri * 3], S.index[tri * 3 + 1], S.index[tri * 3 + 2]];
    _tri.set(...ids.map(i => new THREE.Vector3().fromBufferAttribute(pos, i)));
    _tri.getBarycoord(local, _bary);
    const rest = new THREE.Vector3(), restN = new THREE.Vector3();
    ids.forEach((i, k) => {
      const w = clamp(_bary.getComponent(k), 0, 1);
      rest.x += S.rest[i * 3] * w; rest.y += S.rest[i * 3 + 1] * w; rest.z += S.rest[i * 3 + 2] * w;
      restN.x += S.restN[i * 3] * w; restN.y += S.restN[i * 3 + 1] * w; restN.z += S.restN[i * 3 + 2] * w;
    });
    return { tri, point: h.point.clone(), local, rest, restN: restN.normalize() };
  }
  return null;
}

function onDown(e) {
  if (pointer || e.button > 0 || !S) return;
  const scr = toNDC(e);
  renderer.domElement.setPointerCapture(e.pointerId);
  glBox.classList.add('is-grabbing');
  pointer = { id: e.pointerId, start: scr, last: scr, t0: performance.now(), moved: 0 };
  stats.touches++;
  const hit = hitSlangi();
  if (!hit || state.compare) { pointer.mode = 'rotate'; return; }
  pointer.hit = hit;
  if (state.hand === 'peel' && triHard(S, hit.tri)) {
    pointer.mode = 'peel';
    startPeel(S, hit.tri, hit.local);
    return;
  }
  pointer.mode = 'object';
  pointer.hard = triHard(S, hit.tri);
  if (!pointer.hard) { pointer.def = press(S, hit.rest, hit.restN); sndSquish(); }
  if (state.hand === 'peel' && !pointer.hard) showHint(triCovered(S, hit.tri) ? '왁스가 아직 말랑해요. 다 굳으면 벗겨져요.' : '왁스가 묻은 곳을 눌러 벗겨 보세요.');
}

function onMove(e) {
  if (!pointer || e.pointerId !== pointer.id) return;
  const scr = toNDC(e);
  const dx = scr.x - pointer.last.x, dy = scr.y - pointer.last.y;
  pointer.moved += Math.hypot(dx, dy);
  pointer.last = scr;
  if (pointer.mode === 'rotate') {
    rotateBy(dx * 0.012, dy * 0.012);
  } else if (pointer.mode === 'object' && pointer.moved > 7) {
    // 끌기 시작 → 들어 올리기
    if (pointer.def) { release(S, pointer.def); pointer.def = null; }
    pointer.mode = 'carry';
    startCarry(pointer.hit.point);
  } else if (pointer.mode === 'carry') {
    moveCarry();
  } else if (pointer.mode === 'peel') {
    const hit = hitSlangi();
    raycaster.setFromCamera(ndc, camera);
    // 슬랑이 밖으로 끌어도 껍질은 손을 따라 계속 들려요
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()).negate(), S.group.localToWorld(peel.last.clone()));
    const p = new THREE.Vector3();
    const local = hit ? hit.local : (raycaster.ray.intersectPlane(plane, p) ? S.group.worldToLocal(p) : peel.last.clone());
    growPeel(hit ? hit.tri : -1, local);
  }
}

function onUp(e) {
  if (!pointer || e.pointerId !== pointer.id) return;
  const p = pointer;
  pointer = null;
  glBox.classList.remove('is-grabbing');
  if (p.mode === 'object') {
    // 톡 누르기
    if (p.def) release(S, p.def);
    if (p.hard) crackAt(S, p.hit.tri, p.hit.local);
  } else if (p.mode === 'carry') {
    endCarry();
  } else if (p.mode === 'peel') {
    endPeel();
  }
}

// 돌리기 (화면 기준 좌우 = 세로축, 위아래 = 가로축)
const _qa = new THREE.Quaternion(), _camRight = new THREE.Vector3();
function rotateBy(yaw, pitch) {
  _qa.setFromAxisAngle(AXIS_Y, yaw);
  S.quatTarget.premultiply(_qa);
  _camRight.setFromMatrixColumn(camera.matrixWorld, 0);
  _qa.setFromAxisAngle(_camRight, pitch);
  S.quatTarget.premultiply(_qa);
  S.quatTarget.normalize();
}
const AXIS_Y = new THREE.Vector3(0, 1, 0);
function turn(kind) {
  if (!S) return;
  sndTurn();
  if (kind === 'left') rotateBy(-Math.PI / 2, 0);
  if (kind === 'right') rotateBy(Math.PI / 2, 0);
  if (kind === 'flip') { _camRight.setFromMatrixColumn(camera.matrixWorld, 0); _qa.setFromAxisAngle(_camRight, Math.PI); S.quatTarget.premultiply(_qa); }
  if (kind === 'up') S.quatTarget.identity();
}

// 들어 옮기기: 슬랑이와 왁스통을 잇는 세로 평면 위에서 움직여요
function carryPlane(through) {
  const d = new THREE.Vector3().subVectors(POT, HOME); d.y = 0; d.normalize();
  const n = new THREE.Vector3().crossVectors(AXIS_Y, d);
  if (n.dot(camera.position.clone().sub(through)) < 0) n.negate();
  return new THREE.Plane().setFromNormalAndCoplanarPoint(n, through);
}
// 들어 옮기는 동안 카메라가 멀어지므로, 손가락 위치는 "다 멀어진 뒤의 카메라" 기준으로 계산해요
// (카메라가 움직이는 사이에 슬랑이가 엉뚱한 곳으로 미끄러지지 않게)
const carryCam = new THREE.PerspectiveCamera();
function carryRay() {
  carryCam.copy(camera);
  carryCam.position.copy(CAM.wide.target).addScaledVector(camDir, CAM.wide.dist);
  carryCam.lookAt(CAM.wide.target);
  carryCam.updateMatrixWorld();
  carryCam.updateProjectionMatrix();
  raycaster.setFromCamera(ndc, carryCam);
}
function startCarry(grabPoint) {
  S.held = true;
  S.returning = false;
  CAM.wideTimer = 0.9;
  pointer.plane = carryPlane(grabPoint);
  pointer.offset = S.pos.clone().sub(grabPoint);   // 잡은 곳과 슬랑이 가운데의 차이 (손가락 아래에 잡은 곳이 오게)
  pointer.prevTarget = S.pos.clone();
  S.carryTarget = S.pos.clone();
  S.carryTarget.y += 0.25;   // 살짝 들어 올리기
  showHint('');
  sndLift();
}
function moveCarry() {
  carryRay();
  const p = new THREE.Vector3();
  if (!raycaster.ray.intersectPlane(pointer.plane, p)) return;
  S.carryTarget.copy(p).add(pointer.offset);
  S.carryTarget.y += 0.25;
}
function endCarry() {
  S.held = false;
  const d = Math.hypot(S.pos.x - POT.x, S.pos.z - POT.z);
  // 왁스통 근처에서 놓으면 원래 자리로 돌아가요 (가는 동안 왁스가 흘러내려요)
  if (d < POT_OUT + S.horiz) { S.returning = true; }
  else { S.pos.x = clamp(S.pos.x, HOME.x - 1.6, POT.x - POT_OUT - S.horiz); S.pos.z = clamp(S.pos.z, -1.6, 1.4); }
}

// 슬랑이의 가장 낮은 점 · 옆으로 퍼진 정도 (돌릴 때마다 계산)
function measure(s) {
  const pos = s.skinGeo.attributes.position.array, q = s.group.quaternion;
  const v = new THREE.Vector3();
  let low = Infinity, high = -Infinity, horiz = 0;
  for (let i = 0; i < s.N; i += 3) {
    v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).applyQuaternion(q);
    if (v.y < low) low = v.y;
    if (v.y > high) high = v.y;
    const h = Math.hypot(v.x, v.z);
    if (h > horiz) horiz = h;
  }
  s.low = low; s.high = high; s.horiz = horiz;
}


/* ---------- 12. 설정 패널 · 왁스 막대 연결 ---------- */
const state = {
  type: 'butter', gel: TYPES[0].gel, clear: 70, visc: 45, parts: {},
  wax: Object.assign({}, WAX_DEFAULT), hand: 'grab', compare: false
};
function defaultsFor(type) {
  state.gel = type.gel;
  state.clear = 70;
  state.visc = 45;
  state.parts = {};
  PARTS.forEach(p => { state.parts[p.id] = type.parts[p.id] || 0; });
}
function applyGel() {
  if (!S) return;
  const c = new THREE.Color(state.gel), T = state.clear / 100;
  S.gelMat.color.copy(c);
  S.gelMat.transmission = T;
  S.gelMat.attenuationColor.copy(c);
  S.gelMat.attenuationDistance = lerp(0.35, 2.5, T);
  S.gelMat.roughness = lerp(0.35, 0.12, T);
}

function setType(id) {
  const type = TYPES.find(t => t.id === id);
  state.type = id;
  if (S) disposeSlangi(S);
  clearTable();
  S = buildSlangi(type);
  S.pos.copy(HOME);
  applyGel();
  updateSkin(S);
  measure(S);
  S.pos.y = -S.low;
  S.restY = S.pos.y;
  if (CAM.dist) solveFrames();
  $('#slImgRow').hidden = id !== 'custom';
  syncPanel();
  updateNow();
}
function updateNow() {
  const type = TYPES.find(t => t.id === state.type);
  const el = $('#slNow');
  el.textContent = `${type.en} · ${type.name} 슬랑이`;
  if (S && S.layers) {
    const sm = document.createElement('small');
    sm.textContent = `왁스 ${S.layers}겹`;
    el.appendChild(sm);
  }
}

function makeDots(box, colors, onPick, isOn) {
  box.textContent = '';
  colors.forEach(c => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sl__dot';
    b.setAttribute('role', 'radio');
    b.style.setProperty('--dot', c);
    b.setAttribute('aria-label', c);
    b.dataset.color = c;
    b.setAttribute('aria-checked', String(isOn(c)));
    b.addEventListener('click', () => { sndPick(); onPick(c); });
    box.appendChild(b);
  });
}
function syncPanel() {
  $$('#slTypes .sl__type').forEach(b => b.setAttribute('aria-checked', String(b.dataset.type === state.type)));
  $$('#gelDots .sl__dot').forEach(b => b.setAttribute('aria-checked', String(b.dataset.color.toLowerCase() === state.gel.toLowerCase())));
  $('#gelColor').value = state.gel;
  $('#gelClear').value = state.clear; $('#gelClearOut').textContent = state.clear + '%';
  $('#gelThick').value = state.visc; $('#gelThickOut').textContent = state.visc < 34 ? '묽게' : state.visc < 67 ? '보통' : '되직하게';
  $$('#slMix input').forEach(r => { r.value = state.parts[r.dataset.part]; r.nextElementSibling.textContent = r.value; });
  syncWaxBar();
}
function syncWaxBar() {
  $$('#waxDots .sl__dot').forEach(b => b.setAttribute('aria-checked', String(b.dataset.color.toLowerCase() === state.wax.color.toLowerCase())));
  $('#waxColor').value = state.wax.color;
  $$('#waxOpacity button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.val === state.wax.opacity)));
  $$('#waxGloss button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.val === state.wax.gloss)));
  if (pot) paintPotWax();
}

function setupPanel() {
  const panel = $('#slPanel'), btn = $('#btnCustom');
  const openPanel = open => { panel.hidden = !open; btn.setAttribute('aria-expanded', String(open)); fitCamera(); };
  btn.addEventListener('click', () => openPanel(panel.hidden));
  $('#slPanelClose').addEventListener('click', () => openPanel(false));
  if (innerWidth > 1000) openPanel(true);

  // 슬랑이 종류 (작은 3D 미리보기 그림)
  const box = $('#slTypes');
  const thumbs = renderTypeThumbs();
  TYPES.forEach(t => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sl__type';
    b.dataset.type = t.id;
    b.setAttribute('role', 'radio');
    if (thumbs[t.id]) { const img = document.createElement('img'); img.alt = ''; img.src = thumbs[t.id]; b.appendChild(img); }
    else { const ph = document.createElement('span'); ph.className = 'sl__type-ph'; b.appendChild(ph); }
    const label = document.createElement('span');
    label.textContent = t.name;
    b.appendChild(label);
    b.addEventListener('click', () => {
      if (t.id === state.type) return;
      defaultsFor(t);
      setType(t.id);
      sndType();
      showHint(`${t.name} 슬랑이를 왁스통에 담가 보세요.`);
    });
    box.appendChild(b);
  });

  // 커스텀 이미지
  $('#slImgFile').addEventListener('change', e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f || !/^image\//.test(f.type)) return;
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      // 정사각형으로 잘라 512px 로 줄여서 써요
      const c = document.createElement('canvas');
      c.width = c.height = 512;
      const sz = Math.min(img.naturalWidth, img.naturalHeight);
      c.getContext('2d').drawImage(img, (img.naturalWidth - sz) / 2, (img.naturalHeight - sz) / 2, sz, sz, 0, 0, 512, 512);
      URL.revokeObjectURL(url);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      if (customTex) customTex.dispose();
      customTex = tex;
      setType('custom');
    };
    img.src = url;
  });

  // 속 젤
  makeDots($('#gelDots'), GEL_COLORS, c => { state.gel = c; applyGel(); syncPanel(); }, c => c.toLowerCase() === state.gel.toLowerCase());
  $('#gelColor').addEventListener('input', e => { state.gel = e.target.value; applyGel(); syncPanel(); });
  $('#gelClear').addEventListener('input', e => { state.clear = +e.target.value; applyGel(); syncPanel(); });
  $('#gelThick').addEventListener('input', e => { state.visc = +e.target.value; syncPanel(); });

  // 속 재료
  const mix = $('#slMix');
  PARTS.forEach(p => {
    const row = document.createElement('label');
    row.className = 'sl__mix-row';
    const name = document.createElement('span');
    name.textContent = p.name;
    const r = document.createElement('input');
    r.type = 'range'; r.className = 'sl__range'; r.min = 0; r.max = 100; r.step = 1;
    r.dataset.part = p.id;
    r.setAttribute('aria-label', p.name + ' 양');
    const out = document.createElement('output');
    r.addEventListener('input', () => { state.parts[p.id] = +r.value; out.textContent = r.value; jiggleParts(S, 0.3); });
    row.append(name, r, out);
    mix.appendChild(row);
  });

  $('#btnResetCustom').addEventListener('click', () => {
    const t = TYPES.find(x => x.id === state.type);
    defaultsFor(t);
    state.wax = Object.assign({}, WAX_DEFAULT);
    applyGel();
    syncPanel();
  });

  // 왁스 막대
  makeDots($('#waxDots'), WAX_COLORS, c => { state.wax.color = c; syncWaxBar(); }, c => c === state.wax.color);
  $('#waxColor').addEventListener('input', e => { state.wax.color = e.target.value; syncWaxBar(); });
  $$('#waxOpacity button').forEach(b => b.addEventListener('click', () => { state.wax.opacity = b.dataset.val; syncWaxBar(); }));
  $$('#waxGloss button').forEach(b => b.addEventListener('click', () => { state.wax.gloss = b.dataset.val; syncWaxBar(); }));

  // 손 모드 · 돌리기
  $$('[data-hand]').forEach(b => b.addEventListener('click', () => {
    state.hand = b.dataset.hand;
    $$('[data-hand]').forEach(x => x.setAttribute('aria-checked', String(x === b)));
    if (state.hand === 'peel') showHint('굳은 왁스를 누른 채 끌면 껍질이 벗겨져요.');
  }));
  $$('[data-turn]').forEach(b => b.addEventListener('click', () => turn(b.dataset.turn)));

  // 위쪽 버튼
  $('#btnReset').addEventListener('click', resetSlangi);
  $('#btnSnap').addEventListener('click', snapImage);
  $('#btnCompare').addEventListener('click', () => setCompare(!state.compare));
}

// 슬랑이 종류 미리보기 그림 (실제 3D 모양으로 한 장씩 찍어요)
function renderTypeThumbs() {
  const out = {};
  const size = 80, pr = renderer.getPixelRatio();
  const W = renderer.domElement.width, H = renderer.domElement.height;
  if (W < size * pr || H < size * pr) return out;
  const tScene = new THREE.Scene();
  tScene.background = scene.background;
  tScene.environment = envMap;
  const l = new THREE.DirectionalLight(0xffffff, 2);
  l.position.set(-1, 3, 2);
  tScene.add(l, new THREE.HemisphereLight(0xffffff, 0xe6dfd3, 0.7));
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 30);
  cam.position.set(0, 2.4, 4.2);
  cam.lookAt(0, 0, 0);
  const c = document.createElement('canvas');
  c.width = c.height = Math.round(size * pr);
  const ctx = c.getContext('2d');
  renderer.setScissorTest(true);
  TYPES.forEach(t => {
    const mesh = buildShapeMesh(t, 10);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(mesh.pos, 3));
    g.setIndex(new THREE.BufferAttribute(mesh.index, 1));
    g.computeVertexNormals();
    const col = new Float32Array(mesh.pos.length);
    for (let i = 0; i < mesh.pos.length; i += 3) col.set(skinColor(t, mesh.pos[i], mesh.pos[i + 1], mesh.pos[i + 2]).map(v => Math.pow(v, 2.2)), i);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.8, sheen: 0.4, sheenColor: new THREE.Color(0xffffff) }));
    m.position.copy(g.boundingSphere.center).negate();
    m.scale.setScalar(1);
    tScene.add(m);
    renderer.setScissor(0, 0, size, size);
    renderer.setViewport(0, 0, size, size);
    renderer.render(tScene, cam);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(renderer.domElement, 0, H - c.height, c.width, c.height, 0, 0, c.width, c.height);
    out[t.id] = c.toDataURL('image/png');
    tScene.remove(m);
    g.dispose(); m.material.dispose();
  });
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, W / pr, H / pr);
  return out;
}


/* ---------- 13. 초기화 · 이미지 저장 · 전후 비교 ---------- */
function clearTable() {
  shards.splice(0).forEach(sh => { scene.remove(sh.mesh); sh.mesh.geometry.dispose(); sh.mesh.material.dispose(); });
  crumbs.length = 0;
  if (pot) { pot.drops = []; pot.splats = []; }
  dip.active = false;
  peel = null;
}
// 슬랑이 초기화: 왁스 · 조각 · 눌린 자국을 지우고 처음 자리로 (고른 종류와 꾸미기는 그대로)
function resetSlangi() {
  setType(state.type);
  setCompare(false);
  sndReset();
  showHint('처음 상태로 돌아왔어요.');
}
function setCompare(on) {
  state.compare = on;
  $('#btnCompare').setAttribute('aria-pressed', String(on));
  $('#slCompareTag').hidden = !on;
  if (!S) return;
  S.wax.visible = !on;
  S.crackLines.visible = !on;
  shards.forEach(sh => { sh.mesh.visible = !on; });
  if (crumbMesh) crumbMesh.visible = !on;
  if (pot) pot.dropMesh.visible = !on;
}
function snapImage() {
  renderer.render(scene, camera);
  const a = document.createElement('a');
  a.href = renderer.domElement.toDataURL('image/png');
  a.download = 'my-slangi.png';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

// 안내 문구 (잠깐 보였다 사라져요)
let hintTimer = 0;
function showHint(text) {
  const el = $('#slHint');
  clearTimeout(hintTimer);
  if (!text) { el.hidden = true; return; }
  el.textContent = text;
  el.hidden = false;
  el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  hintTimer = setTimeout(() => { el.hidden = true; }, 3600);
}
// 왁스 굳는 상태 표시
let hardAnnounced = -1;
function updateWaxState() {
  const el = $('#slWaxState');
  if (!S || !S.layers || state.compare) { el.hidden = true; return; }
  const age = now() - S.lastCoat;
  const p = smoothstep(HARD_START, HARD_FULL, age);
  if (dip.active) { el.hidden = false; el.textContent = '왁스에 담그는 중…'; el.style.setProperty('--p', '0%'); return; }
  if (p < 1) {
    el.hidden = false;
    el.textContent = `왁스 굳는 중 ${Math.round(p * 100)}%`;
    el.style.setProperty('--p', `${Math.round(p * 100)}%`);
  } else if (age < HARD_FULL + 2.5) {
    el.hidden = false;
    el.textContent = '다 굳었어요!';
    el.style.setProperty('--p', '100%');
    if (hardAnnounced !== S.layers) { hardAnnounced = S.layers; showHint('톡 눌러 깨뜨리거나, 껍질 벗기기로 벗겨 보세요.'); sndHard(); }
  } else el.hidden = true;
}


/* ---------- 14. 효과음 ----------
   소리 파일 없이 브라우저가 바로 만들어 내는 소리예요. (인터넷 · 저장 공간을 쓰지 않아요)
   - 누르기: 슬랑이 종류마다 소리가 달라요 (TYPE_SOUND 에서 고쳐요)
   - 속 재료가 들어 있으면 누를 때 그 재료 소리가 섞여요 (크런치 바삭 · 비즈 달그락 · 폼볼 보슬)
   - 들기 · 내려놓기 · 왁스에 담그기 · 꺼내기 · 방울 · 굳음 · 금 · 깨짐 · 조각 · 벗기기 · 돌리기 · 초기화
     모두 서로 다른 소리를 써요.
   SOUND ON/OFF 는 이 브라우저에 기억돼요. */
const SND = { ctx: null, master: null, noise: null, on: true, last: {} };
try { SND.on = localStorage.getItem('nms:slangiSound') !== 'off'; } catch (e) {}

// 종류별 누르기 소리
//   body : 몸통 소리 높이(Hz) / drop : 눌릴 때 내려가는 비율 / wave : sine(부드럽게) · triangle(통통) · sawtooth(끽끽)
//   air  : 공기 · 젤 소리 필터 높이 / airQ : 클수록 '쮸웁'처럼 울림 / grain : 바삭한 알갱이 개수 / bounce : 놓을 때 '뽀잉' 정도
const TYPE_SOUND = {
  butter:     { body: 140, drop: 0.62, wave: 'sine',     air: 650,  airQ: 0.8, grain: 0, bounce: 0.6 },   // 뭉-
  peanut:     { body: 190, drop: 0.7,  wave: 'triangle', air: 1600, airQ: 1.2, grain: 7, bounce: 0.5 },   // 사각사각
  cheese:     { body: 420, drop: 0.78, wave: 'sawtooth', air: 2400, airQ: 4,   grain: 0, bounce: 0.7 },   // 끼익
  toast:      { body: 120, drop: 0.7,  wave: 'sine',     air: 1300, airQ: 0.6, grain: 2, bounce: 0.4 },   // 푸슉
  strawberry: { body: 250, drop: 0.7,  wave: 'sine',     air: 420,  airQ: 7,   grain: 0, bounce: 0.8, juicy: true },  // 쮸왑
  bear:       { body: 300, drop: 0.75, wave: 'triangle', air: 900,  airQ: 2,   grain: 0, bounce: 1.4 },   // 뽀잉
  donut:      { body: 105, drop: 0.66, wave: 'sine',     air: 450,  airQ: 1,   grain: 0, bounce: 0.5 },   // 뭉글
  custom:     { body: 200, drop: 0.7,  wave: 'sine',     air: 900,  airQ: 1.5, grain: 0, bounce: 0.8 }    // 뽁
};

function ensureAudio() {
  try {
    if (!SND.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const c = SND.ctx = new AC();
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.002; comp.release.value = 0.12;
      SND.master = c.createGain();
      SND.master.gain.value = SND.on ? 0.8 : 0;
      SND.master.connect(comp).connect(c.destination);
      const len = Math.floor(c.sampleRate * 0.6), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      SND.noise = buf;
    }
    if (SND.ctx.state === 'suspended') SND.ctx.resume();
  } catch (e) { /* 소리를 못 내는 브라우저면 조용히 넘어가요 */ }
}
const canPlay = () => SND.on && SND.ctx && SND.ctx.state === 'running';
// 같은 소리가 너무 빠르게 겹치지 않게 (key 별 최소 간격)
function ready(key, gap) {
  if (!canPlay()) return 0;
  const t = SND.ctx.currentTime;
  if (SND.last[key] && t - SND.last[key] < gap) return 0;
  SND.last[key] = t;
  return t + 0.004;
}
function noise(t, dur, type, f0, f1, q, gain) {
  const c = SND.ctx, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = SND.noise;
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + Math.min(0.012, dur * 0.3));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(SND.master);
  src.start(t, Math.random() * 0.3); src.stop(t + dur + 0.03);
}
function tone(t, f0, f1, dur, gain, wave = 'sine', mid) {
  const c = SND.ctx, o = c.createOscillator(), g = c.createGain();
  o.type = wave;
  o.frequency.setValueAtTime(f0, t);
  if (mid) { o.frequency.exponentialRampToValueAtTime(mid, t + dur * 0.4); o.frequency.exponentialRampToValueAtTime(f1, t + dur); }
  else o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + Math.min(0.01, dur * 0.3));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let out = g;
  if (wave === 'sawtooth') { const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = f0 * 3; g.connect(lp); out = lp; }
  o.connect(g); out.connect(SND.master);
  o.start(t); o.stop(t + dur + 0.03);
}
const typeSound = () => TYPE_SOUND[state.type] || TYPE_SOUND.custom;

// 14-1. 누르기 · 놓기 (종류마다 다르게)
function sndSquish(depth = 1) {
  const t = ready('squish', 0.05); if (!t) return;
  const p = typeSound(), k = 0.94 + Math.random() * 0.12;
  tone(t, p.body * k, p.body * p.drop * k, 0.16, 0.42 * depth, p.wave);
  if (p.juicy) noise(t, 0.2, 'bandpass', p.air, p.air * 3.4, p.airQ, 0.4);
  else noise(t, 0.14, p.airQ > 2 ? 'bandpass' : 'lowpass', p.air * k, p.air * 0.4 * k, p.airQ, 0.3);
  for (let i = 0; i < p.grain; i++) noise(t + 0.01 + i * 0.014 + Math.random() * 0.008, 0.012, 'bandpass', 2600 + Math.random() * 1800, 2000, 2, 0.12);
  sndInside(t);
}
function sndRelease(amount) {
  const t = ready('release', 0.06); if (!t) return;
  const p = typeSound(), a = clamp(amount * 6, 0.25, 1);
  tone(t, p.body * 0.8, p.body * (1 + 0.35 * p.bounce), 0.14 + 0.08 * p.bounce, 0.26 * a, p.wave === 'sawtooth' ? 'triangle' : p.wave, p.bounce > 1 ? p.body * 1.9 : 0);
  noise(t, 0.08, 'lowpass', p.air * 0.6, p.air * 1.2, 0.7, 0.1 * a);
}
// 속 재료가 안에서 부딪히는 소리 (양이 많을수록 크게)
function sndInside(t) {
  const P = state.parts;
  const crunch = (P.crunch || 0) / 100, bead = (P.bead || 0) / 100, foam = (P.foam || 0) / 100, glit = (P.glitter || 0) / 100;
  for (let i = 0; i < Math.round(crunch * 8); i++) noise(t + 0.02 + Math.random() * 0.12, 0.016, 'bandpass', 1800 + Math.random() * 2500, 1200, 1.6, 0.16);
  for (let i = 0; i < Math.round(bead * 5); i++) tone(t + 0.03 + Math.random() * 0.14, 2400 + Math.random() * 900, 2100, 0.025, 0.07);
  if (foam > 0) noise(t + 0.02, 0.18, 'highpass', 3500, 5000, 0.5, 0.05 * foam);
  if (glit > 0) for (let i = 0; i < 3; i++) tone(t + 0.05 + i * 0.05, 4200 + Math.random() * 1500, 5200, 0.05, 0.025 * glit);
}

// 14-2. 들기 · 내려놓기
function sndLift() {
  const t = ready('lift', 0.2); if (!t) return;
  noise(t, 0.18, 'bandpass', 500, 1400, 1.2, 0.12);
  tone(t, typeSound().body * 1.1, typeSound().body * 1.5, 0.1, 0.12, 'sine');
}
function sndLand(power) {
  const t = ready('land', 0.12); if (!t) return;
  const p = typeSound(), a = clamp(power / 4, 0.2, 1);
  tone(t, p.body * 0.75, p.body * 0.4, 0.14, 0.45 * a, 'sine');
  noise(t, 0.08, 'lowpass', 900, 200, 0.8, 0.3 * a);
  sndInside(t);
}

// 14-3. 왁스: 담그기 '꿀렁' · 보글보글 · 꺼낼 때 '쭈욱' · 방울 '똑' · 다 굳으면 '띵'
function sndDipIn() {
  const t = ready('dip', 0.3); if (!t) return;
  tone(t, 95, 58, 0.38, 0.5, 'sine');
  noise(t, 0.42, 'lowpass', 520, 140, 1.4, 0.4);
  for (let i = 0; i < 5; i++) {
    const s = t + 0.12 + i * 0.09 + Math.random() * 0.05, f = 320 + Math.random() * 380;
    tone(s, f, f * 1.9, 0.05, 0.13, 'sine');   // 보글
  }
}
function sndDipOut() {
  const t = ready('dipout', 0.3); if (!t) return;
  noise(t, 0.34, 'bandpass', 260, 1300, 3, 0.28);   // 쭈욱
  tone(t + 0.26, 520, 300, 0.07, 0.16, 'sine');     // 똑
}
function sndDrip(intoPot) {
  const t = ready('drip', 0.03); if (!t) return;
  const f = 700 + Math.random() * 500;
  if (intoPot) { tone(t, f, f * 1.6, 0.07, 0.16, 'sine'); noise(t, 0.03, 'lowpass', 1500, 600, 1, 0.06); }
  else { tone(t, 380, 220, 0.04, 0.12, 'sine'); noise(t, 0.025, 'bandpass', 1800, 900, 1.2, 0.08); }
}
function sndHard() {
  const t = ready('hard', 1); if (!t) return;
  tone(t, 1046, 1046, 0.5, 0.08, 'sine');
  tone(t + 0.09, 1568, 1568, 0.6, 0.06, 'sine');
}

// 14-4. 깨기 · 조각 · 벗기기 (왁스가 두꺼울수록 낮고 묵직하게)
function waxDepth() { return S ? clamp(S.layers, 1, 6) : 1; }
// 바삭한 소리의 재료: 아주 짧고 높은 '딱' 소리를 여러 번 흩뿌려요 (앞쪽에 몰리고 뒤로 갈수록 드문드문)
function crackle(t, n, spread, k, gain) {
  for (let i = 0; i < n; i++) {
    const at = t + Math.pow(Math.random(), 1.8) * spread;
    const f = (3200 + Math.random() * 6000) * k;
    noise(at, 0.004 + Math.random() * 0.012, 'bandpass', f, f * (0.7 + Math.random() * 0.2), 3 + Math.random() * 4, gain * (0.5 + Math.random() * 0.7));
  }
}
function sndCrack() {
  const t = ready('crack', 0.06); if (!t) return;
  const k = 1 / (1 + (waxDepth() - 1) * 0.08);
  noise(t, 0.012, 'highpass', 6000 * k, 4500 * k, 0.7, 0.4);   // 날카로운 '딱'
  crackle(t + 0.008, 7, 0.09, k, 0.18);                         // 금이 번지는 '치지직'
  tone(t, 2600 * k, 2100 * k, 0.02, 0.07, 'triangle');
}
function sndShatter(pieces, size) {
  const t = ready('shatter', 0.08); if (!t) return;
  const k = 1 / (1 + (waxDepth() - 1) * 0.08), big = clamp((size || pieces) / 12, 0.4, 1.6);
  noise(t, 0.014, 'highpass', 7000 * k, 5000 * k, 0.7, 0.5);                       // 첫 '빠각'
  noise(t + 0.004, 0.06 + 0.03 * big, 'bandpass', 2200 * k, 1100 * k, 1.1, 0.3);   // 껍질이 갈라지는 '바삭' 몸통
  tone(t, 480 * k, 230 * k, 0.04, 0.1, 'sine');                                    // 가벼운 '톡' (무겁지 않게)
  crackle(t + 0.006, Math.round(16 + 10 * big + pieces * 2), 0.12 + 0.08 * big, k, 0.22);   // 바사삭
  for (let i = 0; i < 2 + Math.round(big * 2); i++) {                              // 끝에 조각이 부딪히는 '챙'
    const f = (3000 + Math.random() * 2600) * k;
    tone(t + 0.08 + Math.random() * 0.2, f, f * 0.9, 0.03, 0.04, 'triangle');
  }
}
function sndShardLand(speed) {
  const t = ready('tink', 0.035); if (!t) return;
  const f = 2200 + Math.random() * 2000, g = clamp(speed / 6, 0.03, 0.12);
  tone(t, f, f * 0.85, 0.03, g, 'triangle');
  noise(t, 0.008, 'highpass', 6000, 5000, 0.8, g * 1.2);   // 테이블에 닿는 '틱'
}
function sndMelt() {
  const t = ready('melt', 0.1); if (!t) return;
  tone(t, 420, 680, 0.08, 0.12, 'sine');
  noise(t, 0.12, 'lowpass', 700, 260, 1, 0.08);
}
function sndPeelStart() {
  const t = ready('peel0', 0.1); if (!t) return;
  noise(t, 0.12, 'bandpass', 1400, 900, 2.5, 0.22);   // 찌익
  tone(t, 340, 260, 0.05, 0.1, 'triangle');
}
function sndPeelTear() {
  const t = ready('peel', 0.05); if (!t) return;
  noise(t, 0.09, 'bandpass', 900 + Math.random() * 900, 1500 + Math.random() * 900, 2, 0.18);
}
function sndPeelOff() {
  const t = ready('peeloff', 0.1); if (!t) return;
  noise(t, 0.06, 'lowpass', 1500, 400, 1, 0.3);    // 팍
  tone(t, 300, 150, 0.08, 0.22, 'sine');
}

// 14-5. 그 밖의 버튼
function sndTurn() {
  const t = ready('turn', 0.1); if (!t) return;
  noise(t, 0.28, 'bandpass', 300, 1200, 0.9, 0.16);   // 휙
}
function sndType() {
  const t = ready('type', 0.08); if (!t) return;
  const p = typeSound();
  tone(t, p.body * 1.4, p.body * 2.2, 0.08, 0.2, p.wave === 'sawtooth' ? 'triangle' : p.wave);
  tone(t + 0.07, p.body * 2.2, p.body * 1.6, 0.1, 0.14, 'sine');
}
function sndReset() {
  const t = ready('reset', 0.3); if (!t) return;
  for (let k = 0; k < 5; k++) tone(t + k * 0.05, 300 + k * 60, 260 + k * 60, 0.06, 0.14, 'sine');
}
function sndPick() {
  const t = ready('pick', 0.03); if (!t) return;
  tone(t, 900, 1200, 0.04, 0.08, 'sine');
}
function setSound(on) {
  SND.on = on;
  try { localStorage.setItem('nms:slangiSound', on ? 'on' : 'off'); } catch (e) {}
  const btn = $('#btnSound');
  btn.setAttribute('aria-pressed', String(on));
  btn.textContent = on ? 'SOUND ON' : 'SOUND OFF';
  if (SND.master) SND.master.gain.setTargetAtTime(on ? 0.8 : 0, SND.ctx.currentTime, 0.02);
}


/* ---------- 15. 매 순간 그리기 ---------- */
const clock = new THREE.Clock();
const prevPos = new THREE.Vector3(), prevVel = new THREE.Vector3(), worldAcc = new THREE.Vector3();
let slow = 0;

function updateObject(s, dt) {
  // 15-1. 돌리기 (부드럽게)
  const before = s.group.quaternion.clone();
  s.group.quaternion.slerp(s.quatTarget, 1 - Math.exp(-dt * 10));
  const turning = before.angleTo(s.group.quaternion) > 1e-4;
  if (turning || s.awake || s.held || s.returning) measure(s);

  // 15-2. 위치: 들고 있을 때 / 돌아갈 때 / 놓여 있을 때
  if (s.held) {
    const tgt = s.carryTarget.clone();
    // 왁스통 벽을 뚫고 들어가지 않게
    const d = Math.hypot(tgt.x - POT.x, tgt.z - POT.z);
    const inside = d + s.horiz * 0.55 < POT_IN;
    const near = d - s.horiz < POT_OUT + 0.05;
    const minLow = inside ? POT_FLOOR + 0.02 : near ? RIM_Y + 0.03 : 0.02;
    tgt.y = Math.max(tgt.y, minLow - s.low);
    s.pos.lerp(tgt, 1 - Math.exp(-dt * 14));
    s.vel.set(0, 0, 0);
  } else if (s.returning) {
    // 먼저 왁스통 위로 들어 올린 뒤, 원래 자리로 옮겨 가요
    const d = Math.hypot(s.pos.x - POT.x, s.pos.z - POT.z);
    const over = d - s.horiz < POT_OUT + 0.1;
    const clearY = RIM_Y + 0.3 - s.low;
    const tgt = HOME.clone();
    tgt.y = over ? clearY : -s.low + 0.25;
    if (over && s.pos.y < clearY - 0.08) { tgt.x = s.pos.x; tgt.z = s.pos.z; }
    s.pos.lerp(tgt, 1 - Math.exp(-dt * 4.5));
    if (!over && Math.hypot(s.pos.x - HOME.x, s.pos.z - HOME.z) < 0.05) s.returning = false;
  } else {
    // 떨어지기 + 바닥에 닿으면 말랑하게 출렁
    const floor = -s.low;
    if (s.pos.y > floor + 0.001 || s.vel.y > 0) {
      s.vel.y -= 14 * dt;
      s.pos.y += s.vel.y * dt;
      if (s.pos.y <= floor) {
        if (s.vel.y < -1) { s.squash.vel += -s.vel.y * 0.35; jiggleParts(s, Math.min(1.2, -s.vel.y * 0.25)); sndLand(-s.vel.y); }
        s.pos.y = floor;
        s.vel.y = 0;
      }
    } else s.pos.y = lerp(s.pos.y, floor, 1 - Math.exp(-dt * 12));
  }
  s.group.position.copy(s.pos);

  // 움직임의 가속도 → 속 재료 출렁임
  const vel = s.pos.clone().sub(prevPos).divideScalar(Math.max(dt, 1e-3));
  worldAcc.copy(vel).sub(prevVel).divideScalar(Math.max(dt, 1e-3)).clampLength(0, 60);
  prevVel.copy(vel);
  prevPos.copy(s.pos);

  // 그림자
  const h = Math.max(0, s.pos.y + s.low);
  const fp = (s.horiz * 2.4 + 0.4) * (1 + h * 0.4);
  s.contact.scale.set(fp, fp * 0.8, 1);
  s.contact.position.set(s.pos.x, 0.002, s.pos.z);
  s.contact.material.opacity = 0.8 * Math.exp(-h * 1.5);
  return turning;
}

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 1 / 30);
  const time = clock.elapsedTime;
  if (S) {
    const s = S;
    // 누르고 있으면 점점 깊게
    if (pointer && pointer.def && pointer.mode === 'object') {
      const held = (performance.now() - pointer.t0) / 1000;
      if (held > 0.3) { pointer.def.amp.t = Math.min(0.32, 0.13 + (held - 0.3) * 0.12); pointer.def.r = Math.min(0.55, 0.3 + (held - 0.3) * 0.12); s.squash.t = Math.min(0.08, (held - 0.3) * 0.05); }
    } else s.squash.t = 0;
    // 스프링
    s.deformers.forEach(d => stepSpring(d.amp, d.k, d.damp, dt));
    s.deformers = s.deformers.filter(d => !(d.released && resting(d.amp) && Math.abs(d.amp.v) < 1e-3));
    stepSpring(s.squash, 90, lerp(5, 10, state.visc / 100), dt);
    const moving = s.deformers.length > 0 || !resting(s.squash);
    if (moving) s.awake = true;
    if (s.awake) { updateSkin(s); updateDecor(s); }

    const turning = updateObject(s, dt);
    // 왁스: 왁스통 근처이거나 아직 묽은 왁스가 있을 때만 계산
    const nearPot = Math.hypot(s.pos.x - POT.x, s.pos.z - POT.z) < POT_OUT + s.horiz + 0.2;
    if (nearPot || s.wetCount || dip.active) {
      computeWorld(s);
      if (nearPot) updateDip(s);
      else { s.inWax = 0; if (dip.active) endDip(s); }   // 왁스통에서 멀어지면 담그기 끝
      if (s.wetCount || dip.active) flowWax(s, dt);
    }
    if (dip.active || s.wetCount || now() - s.lastCoat < HARD_FULL + 0.2) s.waxDirty = true;
    if (s.waxDirty || turning) updateWaxMesh(s);
    updateParts(s, dt, worldAcc);
    if (!moving) s.awake = false;
    if (peel && pointer && pointer.mode === 'peel') { /* 껍질은 움직일 때만 다시 그려요 */ }
  }
  moveCamera(dt);
  updatePot(dt, time);
  updateShards(dt);
  updateCrumbs(dt);
  updateWaxState();
  renderer.render(scene, camera);

  // 너무 느리면 화면 해상도를 조금 낮춰요
  if (dt > 0.03) slow++; else slow = Math.max(0, slow - 1);
  if (slow > 90 && pixelRatio > 1) { pixelRatio = Math.max(1, pixelRatio - 0.25); renderer.setPixelRatio(pixelRatio); layoutStage(); slow = 0; }
}


/* ---------- 16. 게임 결과 모으기 ----------
   끝이 정해진 게임이 아니라 점수는 없어요.
   나중에 CHART 에 기록할 때 이 함수 하나만 불러 쓰면 돼요. */
const stats = { startedAt: Date.now(), touches: 0, dips: 0, cracks: 0, peels: 0 };
function getSlangiGameResult() {
  return {
    game: 'slangi',
    playSeconds: Math.round((Date.now() - stats.startedAt) / 1000),   // 논 시간(초)
    touches: stats.touches,   // 만진 횟수
    dips: stats.dips,         // 왁스에 담근 횟수
    cracks: stats.cracks,     // 깨뜨린 횟수
    peels: stats.peels        // 껍질 벗긴 횟수
  };
}
window.getSlangiGameResult = getSlangiGameResult;


/* ---------- 17. 시작 ---------- */
(function start() {
  try { setupStage(); }
  catch (e) { $('#slFallback').hidden = false; return; }
  setupCrumbs();
  layoutStage();
  makePot();
  defaultsFor(TYPES[0]);
  setupPanel();
  setType('butter');
  syncPanel();
  // 소리는 처음 누르는 순간부터 낼 수 있어요 (브라우저 규칙)
  document.addEventListener('pointerdown', ensureAudio, true);
  document.addEventListener('keydown', ensureAudio, true);
  $('#btnSound').addEventListener('click', () => { ensureAudio(); setSound(!SND.on); });
  setSound(SND.on);
  const el = renderer.domElement;
  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointercancel', onUp);
  el.addEventListener('contextmenu', e => e.preventDefault());
  new ResizeObserver(layoutStage).observe(stage);
  prevPos.copy(S.pos);
  frame();
  // 시작 카드를 닫으면 첫 안내
  const start = $('#gameStart');
  if (start) start.addEventListener('click', e => { if (e.target.closest('[data-mode]')) setTimeout(() => showHint('슬랑이를 끌어서 오른쪽 뒤 왁스통에 담가 보세요.'), 300); });
  else showHint('슬랑이를 끌어서 오른쪽 뒤 왁스통에 담가 보세요.');
})();
