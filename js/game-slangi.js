/* =============================================================
   NO MORE STRESS — 슬랑이 왁뿌 (game/game-slangi.html 전용)
   -------------------------------------------------------------
   슬랑이 = 말랑한 고무 외피 + 안쪽 점성 젤 + 속 재료.
   슬랑이를 끌어 녹은 왁스통에 담그면, 외피 바깥에 "왁스 껍질"이 따로 한 겹 생겨요.
   왁스는 흘러내리다가 굳고, 굳으면 톡 · 꾹 눌러 깨뜨리거나(금이 번지다 조각나요) 쭉 벗길 수 있어요.
   왁스통보다 큰 슬랑이도 담그고 있으면 저절로 천천히 돌면서 겉면 전체가 코팅돼요.

   목차
   1. 기본값 · 목록  ← 슬랑이 종류, 색, 속 재료, 왁스 색은 여기서 고쳐요
   2. 작은 도우미 함수
   3. 3D 무대 준비 (화면 · 카메라 · 조명 · 바닥 그림자)
   4. 슬랑이 모양 (종류별 3D 모양 계산)
   5. 슬랑이 만들기 (고무 외피 · 속 젤 · 왁스 껍질 · 장식)
   6. 누르면 말랑하게 들어가기 (변형)
   7. 속 재료 (크런치 · 폼볼 · 비즈 · 글리터 · 장식) — 출렁이는 움직임
   8. 왁스통 (녹은 왁스 · 물결 · 떨어지는 방울)
   9. 왁스 코팅 (담그기 · 자동으로 돌며 골고루 · 흘러내림 · 굳기 · 여러 겹)
   10. 왁스 깨뜨리기 · 껍질 벗기기 (조각이 떨어져 테이블에 남아요)
   11. 마우스 · 터치 조작 (끌기 · 돌리기 · 누르기 · 벗기기)
   12. 설정 패널 · 왁스 막대 연결
   13. 초기화 · 이미지 저장 · 전후 비교
   14. 효과음 (종류별 · 동작별로 다른 소리)
   15. 매 순간 그리기
   16. 게임 결과 모으기 (나중에 CHART 저장용)
   17. 웹캠 모드 (검지로 만지기 · 엄지와 검지로 집어 옮기기 · 왼쪽 아래 웹캠 화면 · 디버그 창)
   18. 시작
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

// 처음 시작할 때 나오는 슬랑이: 노란 버터 슬랑이 그대로, 속 젤 투명도 0% · 묽게
//  (다른 종류를 고르거나 버터를 다시 고르면 원래 종류별 기본값으로 바뀌어요)
const START_PRESET = Object.assign({}, TYPES[0], {
  runny: true,     // 묽게: 누르면 넓게 퍼지고, 천천히 흘러 돌아와요 (점도를 '보통' 이상으로 올리면 원래 버터처럼)
  clear: 0,        // 속 젤 투명도 (0%)
  visc: 10         // 점도 (0 묽게 ~ 100 되직하게)
});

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
const HARD_BREAK = 0.6;   // 다 굳는 시간의 이만큼(60%)만 지나도 깨뜨리거나 벗길 수 있어요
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
  // 깨지는 순간 아주 살짝 흔들려요 (타격감)
  if (CAM.shake > 0.0005) { camera.position.x += (Math.random() - 0.5) * CAM.shake; camera.position.y += (Math.random() - 0.5) * CAM.shake; }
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
  CAM.shake = (CAM.shake || 0) * Math.exp(-dt * 16);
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

// 처음 묽은 버터인지 (점도를 '묽게' 범위로 두었을 때만)
const isRunny = s => !!(s && s.type.runny && state.visc < 34);
function press(s, restPoint, restNormal) {
  const d = { c: restPoint.clone(), n: restNormal.clone(), r: 0.3, amp: spring(0), k: 220, damp: 22 };
  d.amp.t = 0.13;
  if (isRunny(s)) { d.r = 0.42; d.amp.t = 0.16; d.k = 90; d.damp = 16; }   // 묽은 슬랑이: 넓고 부드럽게 퍼져요
  s.deformers.push(d);
  s.awake = true;
  return d;
}
function release(s, d, quiet) {
  const v = state.visc / 100;
  d.amp.t = 0; d.k = lerp(40, 12, v); d.damp = lerp(5, 8.5, v); d.released = true;
  if (isRunny(s)) { d.k = 7; d.damp = 5.5; }   // 묽은 슬랑이: 튕기지 않고 천천히 흘러 돌아와요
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
const dip = { active: false, marked: null, quiet: 0, color: [1, 1, 1], L: 1, rough: 0.1, done: 0, keep: 0, holdY: 0, axis: null, turnT: 0, fullShown: false };
// 자동 돌리기: 왁스에 닿아 있는 동안 아직 안 묻은 쪽이 아래(왁스 쪽)로 가도록 천천히 돌려요
//  → 슬랑이가 왁스통보다 커서 다 들어가지 않아도 겉면 전체가 골고루 코팅돼요
const AUTO_TURN = {
  speed: 0.8,     // 돌아가는 빠르기 (라디안/초) — 큰 슬랑이는 크기만큼 천천히 (겉면이 같은 빠르기로 지나가게)
  keep: 0.1,      // 돌리는 동안 가장 낮은 곳이 왁스에 잠겨 있는 깊이 (돌다가 왁스 밖으로 빠지지 않게)
  done: 0.995,    // 이만큼 묻으면 다 된 것 (99.5%)
  pullOut: 0.3    // 손으로 이만큼 들어 올리면 자동 돌리기를 멈추고 꺼내요
};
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
  if (dip.active) {
    let n = 0;
    for (let i = 0; i < s.N; i++) n += dip.marked[i];
    dip.done = n / s.N;
  }
  if (submerged) dip.quiet = 0;
  else if (dip.active && (dip.quiet += 1) > 6) endDip(s);
}
function startDip(s) {
  dip.active = true;
  dip.marked = new Uint8Array(s.N);
  dip.done = 0; dip.keep = 0; dip.axis = null; dip.turnT = 0; dip.fullShown = false;
  dip.holdY = s.carryTarget ? s.carryTarget.y : s.pos.y;
  dip.color = hexToRgb(state.wax.color).map(v => Math.pow(v, 2.2));
  dip.L = WAX_OPACITY[state.wax.opacity];
  dip.rough = WAX_ROUGH[state.wax.gloss];
  ripple(s.pos.x, s.pos.z, 0.05);
  sndDipIn();
}
function endDip(s) {
  dip.active = false;
  dip.keep = 0;
  // 이번에 담근 곳의 깨졌던 삼각형도 다시 덮여요
  for (let t = 0; t < s.T; t++) {
    const a = s.index[t * 3], b = s.index[t * 3 + 1], c = s.index[t * 3 + 2];
    if (dip.marked[a] + dip.marked[b] + dip.marked[c] >= 2) s.triVis[t] = 1;
  }
  // 새 왁스가 덮인 곳의 금은 사라져요
  if (s.crackSet) s.crackSet.forEach(e => { if (dip.marked[e.a] && dip.marked[e.b]) s.crackSet.delete(e); });
  s.layers++;
  stats.dips++;
  s.lastCoat = now();
  ripple(s.pos.x, s.pos.z, 0.04);
  sndDipOut();
  updateNow();
  rebuildCracks(s);
  showHint(s.layers === 1 ? '꺼내면 왁스가 흘러내리다가 굳어요. 여러 번 담글수록 두꺼워져요.' : `${s.layers}번 담갔어요. 색을 바꿔 담그면 여러 겹이 돼요.`);
}
// 9-1. 자동 돌리기 (들고 왁스에 담그고 있는 동안 매 순간)
const _au = new THREE.Vector3(), _ax = new THREE.Vector3(), _aq = new THREE.Quaternion(), DOWN = new THREE.Vector3(0, -1, 0);
function autoTurn(s, dt) {
  if (!dip.active || !s.held) { dip.keep = 0; return; }
  // 손으로 쭉 들어 올리면 꺼내는 것 → 돌리기 멈춤
  if (s.carryTarget.y > dip.holdY + AUTO_TURN.pullOut) { dip.keep = 0; return; }
  dip.holdY = Math.min(dip.holdY, s.carryTarget.y);
  if (dip.done >= AUTO_TURN.done) {
    dip.keep = 0;
    if (!dip.fullShown) { dip.fullShown = true; showHint('골고루 다 코팅됐어요! 들어 올려 꺼내 보세요.'); }
    return;
  }
  // 아직 안 묻은 점들의 가운데 (위쪽에 있는 점일수록 크게 쳐요 → 남은 곳 중 가장 위쪽을 먼저 아래로)
  const pos = s.skinGeo.attributes.position.array, m = dip.marked;
  let maxY = -Infinity;
  for (let i = 0; i < s.N; i++) if (!m[i] && s.worldY[i] > maxY) maxY = s.worldY[i];
  let cx = 0, cy = 0, cz = 0, wsum = 0;
  for (let i = 0; i < s.N; i++) {
    if (m[i]) continue;
    const w = Math.exp((s.worldY[i] - maxY) / 0.35);
    cx += pos[i * 3] * w; cy += pos[i * 3 + 1] * w; cz += pos[i * 3 + 2] * w; wsum += w;
  }
  if (wsum <= 0) return;
  _au.set(cx / wsum, cy / wsum, cz / wsum).applyQuaternion(s.group.quaternion);
  if (_au.lengthSq() < 1e-6) _au.set(0, 1, 0);
  _au.normalize();
  // 그 방향이 아래(왁스 쪽)를 향하도록 도는 축
  _ax.crossVectors(_au, DOWN);
  if (_ax.lengthSq() < 0.02) _ax.set(1, 0, 0).applyQuaternion(s.group.quaternion).setY(0);   // 이미 아래쪽이면 옆으로 살짝 굴려요
  if (_ax.lengthSq() < 1e-6) _ax.set(0, 0, 1);
  _ax.normalize();
  if (!dip.axis) dip.axis = _ax.clone(); else dip.axis.lerp(_ax, 1 - Math.exp(-dt * 3)).normalize();   // 축이 갑자기 바뀌지 않게
  // 처음엔 천천히 시작해요 · 클수록 천천히
  dip.turnT += dt;
  const ease = smoothstep(0.15, 0.9, dip.turnT);
  const ang = AUTO_TURN.speed / Math.max(0.8, s.horiz) * ease * dt;
  _aq.setFromAxisAngle(dip.axis, ang);
  s.quatTarget.premultiply(_aq).normalize();
  // 돌리는 동안 가장 낮은 곳이 왁스 속 같은 깊이에 있도록 (돌다가 왁스 밖으로 빠지지 않게)
  dip.keep = AUTO_TURN.keep;
  if (dip.turnT > 0.6) showHintQuiet(`천천히 돌면서 골고루 코팅하는 중… ${Math.floor(dip.done * 100)}%`);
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
    if (s.thick[v] > 0.006 && s.walpha[v] > 0.05 && t - s.coatT[v] > HARD_FULL * HARD_BREAK) ok++;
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
   표면을 수백 개의 작은 "조각 구역"으로 나눠 두고, 구역 사이 경계선을 따라 금이 가요.
   - 굳은 왁스를 꾹 누르면: 누르는 힘(압력)이 커질수록 누른 곳에서 금이 여러 갈래로 뻗어 나가요.
     압력이 끝까지 차면 '빠각' 깨져요. (톡 짧게 누르면 짧은 금만, 금 간 곳을 다시 톡 하면 깨져요)
   - 깨질 때: 금이 지나간 선을 따라 조각이 나뉘어요 → 크고 작은 조각이 튀고,
     가장자리 조각 몇 개는 잠깐 붙어 있다가 툭 떨어지고, 부스러기도 흩어져요.
     금 모양 · 조각 크기 · 튀는 방향 · 소리는 매번 랜덤이라 같은 장면이 반복되지 않아요.
   - 껍질 벗기기: 누른 구역부터 끄는 방향으로 이웃 구역이 이어 붙으며 한 장으로 벗겨져요.
   떨어진 조각은 두께가 있는 3D 조각이 되어 테이블에 굴러 남아요. */
// 깨기 설정 (숫자만 고쳐요)
const BREAK = {
  delay: 0.2,        // 꾹 누르고 이만큼(초)은 압력이 오르지 않아요 (그 사이에 끌면 옮기기 · 11번 구역)
  pressTime: 0.55,   // 그 뒤 이만큼(초) 더 누르고 있으면 압력이 꽉 차서 깨져요 (꾹 누르고만 있어도 깨져요)
  tap: 0.32,         // 톡 짧게 눌렀을 때의 압력
  branches: [3, 6],  // 한 번에 뻗는 금 갈래 수 (최소 ~ 최대)
  crackLen: 11,      // 압력이 꽉 찼을 때 금 한 갈래 길이 (경계선 칸 수)
  crackSpeed: 0.014, // 금이 한 칸 번지는 시간(초) — 금이 쭉 뻗어 나가는 게 보여요
  radius: [0.16, 0.5],   // 깨져 떨어지는 범위 (압력 약할 때 ~ 강할 때)
  hang: 0.35,        // 가장자리 조각 중 잠깐 붙어 있다가 떨어지는 비율
  shake: 0.035       // 깨지는 순간 화면 흔들림 (0 이면 안 흔들려요)
};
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
  // 금이 따라가는 길: 구역 경계선의 점 → 이어진 경계선들
  s.bndAdj = new Map();
  const seenE = new Set();
  s.cellEdges.forEach(list => list.forEach(e => {
    if (seenE.has(e)) return; seenE.add(e);
    [e.a, e.b].forEach(v => { const l = s.bndAdj.get(v); if (l) l.push(e); else s.bndAdj.set(v, [e]); });
  }));
  s.bndVerts = Array.from(s.bndAdj.keys());
  s.crackSet = new Set();     // 금 간 경계선
  s.crackQueue = [];          // 곧 번질 금 (시간 차를 두고 하나씩 보여요)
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
  if (s.crackSet) s.crackSet.forEach(e => {
    if (seen.has(e)) return;
    seen.add(e);
    if (triCovered(s, e.t1) && triCovered(s, e.t2)) s.crackList.push(e);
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

// 10-1. 금 번지기: 누른 곳에서 가장 가까운 경계선 점에서 출발해, 여러 갈래로 경계선을 따라 뻗어요
const _cv = new THREE.Vector3(), _cn = new THREE.Vector3(), _cd = new THREE.Vector3();
function restOf(s, v, out) { return out.set(s.rest[v * 3], s.rest[v * 3 + 1], s.rest[v * 3 + 2]); }
function nearestBnd(s, p) {
  let best = -1, bd = Infinity;
  for (const v of s.bndVerts) {
    const d = (s.rest[v * 3] - p.x) ** 2 + (s.rest[v * 3 + 1] - p.y) ** 2 + (s.rest[v * 3 + 2] - p.z) ** 2;
    if (d < bd) { bd = d; best = v; }
  }
  return best;
}
// 한 갈래: 정해진 방향(조금씩 흔들리며)으로 경계선을 따라 steps 칸
function crackBranch(s, start, dir, steps, delay0) {
  let cur = start, prev = -1, t = delay0;
  const d = dir.clone();
  for (let k = 0; k < steps; k++) {
    const list = s.bndAdj.get(cur);
    if (!list) break;
    restOf(s, cur, _cv);
    let best = null, bs = -Infinity, bv = -1;
    for (const e of list) {
      const o = e.a === cur ? e.b : e.a;
      if (o === prev) continue;
      _cd.set(s.rest[o * 3] - _cv.x, s.rest[o * 3 + 1] - _cv.y, s.rest[o * 3 + 2] - _cv.z).normalize();
      const sc = _cd.dot(d) + (Math.random() - 0.5) * 0.9;     // 지그재그로 (실제 금처럼)
      if (sc > bs) { bs = sc; best = e; bv = o; }
    }
    if (!best || bs < -0.35) break;
    if (!s.crackSet.has(best)) s.crackQueue.push({ e: best, at: now() + t });
    t += BREAK.crackSpeed * (0.6 + Math.random() * 0.8);
    _cd.set(s.rest[bv * 3] - _cv.x, s.rest[bv * 3 + 1] - _cv.y, s.rest[bv * 3 + 2] - _cv.z).normalize();
    d.lerp(_cd, 0.35).normalize();
    // 가끔 곁가지
    if (k > 2 && Math.random() < 0.12) {
      const side = new THREE.Vector3().crossVectors(d, restOf(s, bv, new THREE.Vector3()).normalize()).multiplyScalar(Math.random() < 0.5 ? -1 : 1);
      crackBranch(s, bv, side.lerp(d, 0.3).normalize(), Math.round((steps - k) * 0.5), t);
    }
    prev = cur; cur = bv;
  }
}
// 금 여러 갈래 (압력이 클수록 길고 많이)
function crackBurst(s, rest, restN, pressure) {
  const v0 = nearestBnd(s, rest);
  if (v0 < 0) return;
  const [lo, hi] = BREAK.branches;
  const n = Math.round(lerp(lo, hi, Math.min(1, pressure + Math.random() * 0.3)));
  const tx = new THREE.Vector3().crossVectors(restN, Math.abs(restN.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize();
  const ty = new THREE.Vector3().crossVectors(restN, tx);
  const a0 = Math.random() * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.9;
    const dir = tx.clone().multiplyScalar(Math.cos(a)).addScaledVector(ty, Math.sin(a));
    const steps = Math.max(2, Math.round(BREAK.crackLen * pressure * (0.55 + Math.random() * 0.75)));
    crackBranch(s, v0, dir, steps, Math.random() * 0.02);
  }
}
// 번질 차례가 된 금을 보여 줘요 (매 순간)
function flushCracks(s, all) {
  if (!s.crackQueue || !s.crackQueue.length) return;
  const t = now();
  let added = 0;
  s.crackQueue = s.crackQueue.filter(q => {
    if (!all && q.at > t) return true;
    if (!s.crackSet.has(q.e)) { s.crackSet.add(q.e); added++; }
    return false;
  });
  if (added) { rebuildCracks(s); if (!all && Math.random() < 0.5) sndCreak(added); }
}
// 누른 곳 근처에 이미 금이 얼마나 있는지
function cracksNear(s, rest, r) {
  let n = 0;
  const r2 = r * r;
  s.crackSet.forEach(e => {
    if (!triCovered(s, e.t1)) return;
    const x = s.rest[e.a * 3] - rest.x, y = s.rest[e.a * 3 + 1] - rest.y, z = s.rest[e.a * 3 + 2] - rest.z;
    if (x * x + y * y + z * z < r2) n++;
  });
  return n;
}

// 10-2. 꾹 누르는 동안 (15번 구역 매 순간에서 불러요): 압력이 올라가며 금이 단계적으로 번져요
function pressHard(s, hit, held) {
  // 옮기려고 꾹 누르는 동안(GRAB_HOLD)은 아직 금이 가지 않아요 → 그 뒤부터 압력이 올라가요
  const p = clamp((held - BREAK.delay) / BREAK.pressTime, 0, 1);
  const stage = p >= 1 ? 4 : p > 0.72 ? 3 : p > 0.45 ? 2 : p > 0.2 ? 1 : 0;
  if (stage > (hit.stage || 0)) {
    hit.stage = stage;
    if (stage < 4) {
      crackBurst(s, hit.rest, hit.restN, 0.18 + stage * 0.12);
      sndStress(stage);
      s.squash.vel += 0.15 * stage;
    }
  }
  if (p > 0) s.squash.t = -0.02 * p;      // 꾹 누르는 만큼 살짝 눌려요 (굳은 왁스라 조금만)
  return p;
}

// 10-3. 톡 · 꾹 누른 뒤 떼었을 때
function crackAt(s, tri, localPoint, hit, pressure) {
  const rest = hit ? hit.rest : localPoint, restN = hit ? hit.restN : localPoint.clone().normalize();
  const p = pressure == null ? BREAK.tap : pressure;
  const already = cracksNear(s, rest, 0.24);
  // 금이 없던 곳을 살짝 누르면: 금만 가요
  if (p < 0.95 && already < 3) {
    crackBurst(s, rest, restN, Math.max(p, BREAK.tap));
    s.squash.vel += 0.5;
    stats.cracks++;
    sndCrack();
    return;
  }
  shatterAt(s, tri, rest, restN, localPoint, Math.max(p, 0.45 + Math.random() * 0.3));
}

// 10-4. 깨지기: 금을 더 번지게 한 뒤 → 금이 지나간 선을 따라 조각을 나눠 떼어 내요
function shatterAt(s, tri, rest, restN, localPoint, pressure) {
  crackBurst(s, rest, restN, 0.55 + pressure * 0.45);
  flushCracks(s, true);
  const R = lerp(BREAK.radius[0], BREAK.radius[1], pressure) * (0.75 + Math.random() * 0.55);
  const hitCell = s.cellOf[tri];
  // 범위 안의 굳은 구역 (가장자리는 들쭉날쭉하게)
  const region = new Set();
  s.cellSeeds.forEach((q, c) => {
    const d = len3(q[0] - rest.x, q[1] - rest.y, q[2] - rest.z);
    if (d < R * (0.8 + Math.random() * 0.4) && s.cellTris[c].some(t => triCovered(s, t))) region.add(c);
  });
  if (s.cellTris[hitCell].some(t => triCovered(s, t))) region.add(hitCell);
  if (!region.size) { sndCrack(); rebuildCracks(s); return; }
  // 금이 지나간 경계로 나뉜 덩어리 찾기 (금이 없는 경계로 이어진 구역끼리 한 조각)
  const crackedPair = (c1, c2) => s.cellEdges[c1].some(e => s.crackSet.has(e) && (s.cellOf[e.t1] === c2 || s.cellOf[e.t2] === c2));
  const left = new Set(region), pieces = [];
  while (left.size) {
    const first = left.values().next().value; left.delete(first);
    const g = [first];
    for (let i = 0; i < g.length; i++) {
      s.cellAdj[g[i]].forEach(n => { if (left.has(n) && !crackedPair(g[i], n)) { left.delete(n); g.push(n); } });
    }
    pieces.push(g);
  }
  // 너무 큰 덩어리는 크고 작게 더 나눠요 · 한 덩어리뿐이면 두세 개로
  const groups = [];
  pieces.forEach(g => {
    if (g.length > 7 || (pieces.length === 1 && g.length > 2)) splitRandom(s, g).forEach(x => groups.push(x));
    else groups.push(g);
  });
  // 가운데(누른 곳)에 가까운 조각은 세게 튀고, 바깥 조각 몇 개는 잠깐 매달렸다가 떨어져요
  groups.forEach(g => {
    const c = s.cellSeeds[g[0]];
    const dist = len3(c[0] - rest.x, c[1] - rest.y, c[2] - rest.z) / Math.max(R, 0.05);
    const hang = dist > 0.55 && g.length >= 2 && Math.random() < BREAK.hang ? 0.08 + Math.random() * 0.45 : 0;
    breakGroup(s, g, rest, pressure, dist, hang);
  });
  // 깨진 자리 둘레에 남는 잔금 (다음에 또 깨기 좋게)
  const rim = [];
  region.forEach(c => s.cellEdges[c].forEach(e => { if (triCovered(s, e.t1) || triCovered(s, e.t2)) rim.push(e.a); }));
  for (let i = 0, n = 2 + Math.floor(Math.random() * 3); i < n && rim.length; i++) {
    const v = rim[Math.floor(Math.random() * rim.length)];
    const out = restOf(s, v, new THREE.Vector3()).sub(rest).normalize();
    crackBranch(s, v, out, 2 + Math.floor(Math.random() * 4), 0.05 + Math.random() * 0.1);
  }
  region.forEach(c => { s.wasCracked = s.wasCracked || new Uint8Array(s.cellSeeds.length); s.wasCracked[c] = 1; });
  sndShatter(groups.length, region.size, pressure);
  s.squash.vel += 0.7 + region.size * 0.04 + pressure * 0.5;
  jiggleParts(s, 0.4 + pressure * 0.4);
  CAM.shake = Math.max(CAM.shake || 0, BREAK.shake * (0.5 + pressure));
  rebuildCracks(s);
  stats.cracks++;
}
// 덩어리를 크고 작은 조각으로 나누기 (1개짜리 부스러기부터 6개짜리 큰 판까지)
const PIECE_SIZES = [1, 1, 1, 2, 2, 3, 4, 6];
function splitRandom(s, cluster) {
  const left = new Set(cluster), groups = [];
  while (left.size) {
    const arr = Array.from(left), first = arr[Math.floor(Math.random() * arr.length)];
    const want = PIECE_SIZES[Math.floor(Math.random() * PIECE_SIZES.length)];
    const g = [first]; left.delete(first);
    for (let i = 0; i < g.length && g.length < want; i++) {
      s.cellAdj[g[i]].forEach(n => { if (g.length < want && left.has(n)) { g.push(n); left.delete(n); } });
    }
    groups.push(g);
  }
  return groups;
}
function breakGroup(s, cells, rest, pressure, dist, hang) {
  const tris = [];
  cells.forEach(c => s.cellTris[c].forEach(t => { if (triCovered(s, t)) tris.push(t); }));
  if (!tris.length) return;
  tris.forEach(t => { s.triVis[t] = 0; });
  // 작은 조각 · 누른 곳 가까운 조각일수록 더 멀리 · 빠르게 튀어요
  const power = (0.55 + Math.random() * 0.7) * (1.15 / Math.sqrt(cells.length)) * (0.6 + pressure * 0.6) * (1.25 - Math.min(1, dist) * 0.6);
  makeShard(s, tris, null, hang ? 0.15 : power, rest, hang);
  // 깨진 자리에서 작은 부스러기 · 가루도 튀어요
  crumbsFrom(s, tris, Math.round((1 + Math.random() * 3) * cells.length * (0.6 + pressure)));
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
function makeShard(s, tris, geo, power, localPoint, hang) {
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
  // 누른 곳에서 바깥쪽으로 밀려나는 방향도 섞어요 (깨진 곳을 중심으로 사방으로 튀게)
  if (localPoint) {
    const hitW = s.group.localToWorld(localPoint.clone());
    const away = center.clone().sub(hitW);
    if (away.lengthSq() > 1e-6) out.addScaledVector(away.normalize(), 0.6).normalize();
  }
  const big = clamp(g.boundingSphere.radius / 0.25, 0.3, 1.5);   // 큰 조각일수록 덜 튀고 덜 돌아요
  const sh = {
    mesh, r: g.boundingSphere.radius,
    v: out.multiplyScalar(1.2 * power).add(new THREE.Vector3((Math.random() - 0.5) * 0.6, (0.9 + Math.random() * 0.8) * power, (Math.random() - 0.5) * 0.6)),
    w: new THREE.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9).multiplyScalar(Math.min(1.6, power) / big),
    rest: false,
    delay: hang || 0,                                    // 잠깐 매달려 있다가 떨어지는 조각
    tilt: new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).normalize(),
    big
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
      // 크기도 제각각: 가루 · 알갱이 · 가끔 작은 덩어리
      w: (Math.random() - 0.5) * 20, s: Math.max(0.007, th * (Math.random() < 0.35 ? 0.15 + Math.random() * 0.2 : Math.random() < 0.85 ? 0.35 + Math.random() * 0.5 : 0.9 + Math.random() * 0.6)), color: c, rest: false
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
      if (c.v.y < -1.5) sndCrumb(c.s);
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
    if (sh.delay > 0) {
      // 매달린 조각: 살짝 들리며 기울다가 → 툭 떨어져요
      sh.delay -= dt;
      _dq.setFromAxisAngle(sh.tilt, dt * 0.9);
      sh.mesh.quaternion.premultiply(_dq);
      if (sh.delay <= 0) { sh.v.y = 0.2 + Math.random() * 0.3; sndFlake(sh.big); }
      continue;
    }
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
      if (sh.v.y < -1.2) sndShardLand(-sh.v.y, sh.big);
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


/* ---------- 11. 마우스 · 터치 조작 (마우스 · 터치 똑같이) ----------
   - 슬랑이를 누르자마자 짧고 빠르게 끌기 (또는 빈 곳 끌기): 슬랑이를 돌려요. 휙 끌고 놓으면 조금 더 돌다 멈춰요.
   - 슬랑이를 꾹 누르고 있다가(GRAB_HOLD 초) 끌기: 들어 올려 옮겨요. 왁스통 위에서 내리면 담가져요.
   - 슬랑이를 톡: 말랑하게 눌려요. (굳은 왁스 위라면 금이 가고, 한 번 더 누르면 깨져요)
   - 내려놓으면 바닥면이 작업대와 평행하도록 자세가 저절로 바로잡혀요 (돌린 방향은 그대로).
   - 껍질 벗기기 (왼쪽 아래 버튼으로 켜고 끄기): 굳은 왁스를 누른 채 끌면 쭉 벗겨져요.
   - 슬랑이를 누르자마자 굳은 왁스 위를 빠르게 쓸기 (SWEEP.speed 보다 빠르게): 쓸고 지나간 자리의 왁스가 조각조각 벗겨져요.
     (굳은 왁스가 없는 곳을 빠르게 끌면 지금처럼 돌아가요 · 굳은 왁스 위에서 돌리려면 천천히 끌거나 빈 곳을 끌어요) */
const MOVE_PX = 12;        // 이만큼(화면 px)은 손이 조금 흔들려도 '누르고 있는 중'으로 봐요
const GRAB_HOLD = 0.32;    // 이만큼(초) 꾹 누르고 있다가 끌면 옮기기 · 그보다 빨리 끌면 돌리기
const SPIN = { decay: 3.5, max: 9 };   // 휙 돌린 뒤 멈추는 빠르기 · 최대 회전 빠르기
const SWEEP = {
  speed: 700,   // 누르자마자 이보다 빠르게(화면 px/초) 굳은 왁스 위를 쓸면 → 벗기기 (느리면 돌리기)
  step: 8,      // 쓸고 지나간 길을 이만큼(px)마다 살펴서, 빠르게 지나가도 빠짐없이 벗겨요
  pair: 0.4,    // 한 조각에 옆 구역도 같이 붙어 떨어질 확률 (크고 작은 조각이 섞이게)
  fling: 1.4    // 조각이 쓸어낸 방향으로 날아가는 세기
};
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
  try { renderer.domElement.setPointerCapture(e.pointerId); } catch (err) { /* 웹캠 손가락(가짜 포인터)은 잡을 수 없어요 */ }
  glBox.classList.add('is-grabbing');
  pointer = { id: e.pointerId, start: scr, last: scr, t0: performance.now(), moved: 0, vx: 0, vy: 0, lt: performance.now() };
  if (S) S.spin = null;   // 누르면 돌던 것이 멈춰요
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
  if (!pointer.hard) { pointer.def = press(S, hit.rest, hit.restN); pointer.snd = sndPressStart(); }   // 누르는 동안 이어지는 소리 (떼면 끝나요)
  if (state.hand === 'peel' && !pointer.hard) showHint(triCovered(S, hit.tri) ? '왁스가 아직 말랑해요. 다 굳으면 벗겨져요.' : '왁스가 묻은 곳을 눌러 벗겨 보세요.');
}

function onMove(e) {
  if (!pointer || e.pointerId !== pointer.id) return;
  const scr = toNDC(e);
  const dx = scr.x - pointer.last.x, dy = scr.y - pointer.last.y;
  pointer.moved += Math.hypot(dx, dy);
  pointer.last = scr;
  const tNow = performance.now(), dts = Math.max(0.001, (tNow - pointer.lt) / 1000);
  pointer.vx = lerp(pointer.vx, dx / dts, 0.4); pointer.vy = lerp(pointer.vy, dy / dts, 0.4); pointer.lt = tNow;
  if (pointer.mode === 'rotate') {
    rotateBy(dx * 0.012, dy * 0.012);
    if (pointer.onSlangi) sndTwist(Math.hypot(pointer.vx, pointer.vy));   // 슬랑이를 잡고 돌리면 말랑하게 비틀리는 소리
  } else if (pointer.mode === 'object' && pointer.moved > MOVE_PX) {
    const held = (tNow - pointer.t0) / 1000;
    if (pointer.snd) { sndPressEnd(pointer.snd, 0, true); pointer.snd = null; }   // 끌기 시작하면 누르는 소리는 조용히 끝
    if (pointer.def) {   // 누르던 자국은 소리 없이 부드럽게 풀어요
      const d = pointer.def, v = state.visc / 100;
      d.amp.t = 0; d.k = isRunny(S) ? 7 : lerp(40, 12, v); d.damp = isRunny(S) ? 5.5 : lerp(5, 8.5, v); d.released = true;
      pointer.def = null;
    }
    const fast = !pointer.noCarry && !pointer.ready && held < GRAB_HOLD && pointer.moved / Math.max(0.001, held) >= SWEEP.speed;
    if (fast && sweepSeg(pointer.start, scr)) {
      // 누르자마자 굳은 왁스 위를 빠르게 쓸기 → 쓸고 지나간 자리가 벗겨져요 (손을 뗄 때까지 계속)
      pointer.mode = 'sweep';
      sndPeelStart();
    } else if (!pointer.noCarry && (pointer.ready || held >= GRAB_HOLD)) {   // (웹캠 손가락 터치는 옮기지 않아요 → 집기로 옮겨요 · 17번 구역)
      // 꾹 누르고 있다가 끌기 → 들어 올려 옮기기
      pointer.mode = 'carry';
      glBox.classList.remove('is-ready');
      startCarry(pointer.hit.point);
    } else {
      // 누르자마자 빠르게 끌기 → 돌리기
      pointer.mode = 'rotate';
      pointer.onSlangi = true;
      rotateBy(dx * 0.012, dy * 0.012);
    }
  } else if (pointer.mode === 'carry') {
    moveCarry();
  } else if (pointer.mode === 'sweep') {
    sweepSeg({ x: scr.x - dx, y: scr.y - dy }, scr);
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
  glBox.classList.remove('is-grabbing', 'is-ready');
  if (p.mode === 'rotate' && S && performance.now() - p.lt < 80) {
    // 휙 끌고 놓으면 조금 더 돌다가 멈춰요
    const k = 0.012;
    S.spin = { yaw: clamp(p.vx * k, -SPIN.max, SPIN.max), pitch: clamp(p.vy * k, -SPIN.max, SPIN.max) };
  }
  if (p.mode === 'object') {
    // 톡 누르기
    if (p.def) release(S, p.def, true);
    if (p.snd) sndPressEnd(p.snd, (performance.now() - p.t0) / 1000);   // 누른 시간만큼 이어지던 소리 → 부드럽게 마무리
    if (p.hard && !p.broke) { S.squash.t = 0; crackAt(S, p.hit.tri, p.hit.local, p.hit, p.pressure || BREAK.tap); }
  } else if (p.mode === 'carry') {
    endCarry();
  } else if (p.mode === 'peel') {
    endPeel();
  } else if (p.mode === 'sweep') {
    if (p.swept) { sndPeelOff(); stats.peels++; }
  }
}

// 빠르게 쓸기: 화면의 a → b 길을 따라가며 닿은 굳은 왁스를 조각으로 떼어 내요 → 떼어 낸 조각 수
const _swR = new THREE.Vector3(), _swU = new THREE.Vector3();
function sweepSeg(a, b) {
  if (!S || state.compare) return 0;
  const r = renderer.domElement.getBoundingClientRect();
  const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy);
  const n = Math.max(1, Math.ceil(dist / SWEEP.step));
  // 쓸어낸 방향 (세계 좌표): 화면 오른쪽 · 위쪽 방향을 섞어요
  _swR.setFromMatrixColumn(camera.matrixWorld, 0); _swU.setFromMatrixColumn(camera.matrixWorld, 1);
  const dir = _swR.multiplyScalar(dx).addScaledVector(_swU, -dy);
  if (dir.lengthSq() > 1e-9) dir.normalize();
  let count = 0;
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    ndc.set(((a.x + dx * f) / r.width) * 2 - 1, -((a.y + dy * f) / r.height) * 2 + 1);
    const hit = hitSlangi();
    if (hit && triHard(S, hit.tri)) { sweepFlake(hit, dir); count++; }
  }
  ndc.set((b.x / r.width) * 2 - 1, -(b.y / r.height) * 2 + 1);   // 손가락 위치로 되돌려요
  if (count) {
    rebuildCracks(S);
    if (pointer) pointer.swept = (pointer.swept || 0) + count;
  }
  return count;
}
function sweepFlake(hit, dir) {
  const s = S, cell = s.cellOf[hit.tri], cells = [cell];
  if (Math.random() < SWEEP.pair) {
    const nb = Array.from(s.cellAdj[cell]).filter(c => s.cellTris[c].some(t => triHard(s, t)));
    if (nb.length) cells.push(nb[Math.floor(Math.random() * nb.length)]);
  }
  const tris = [];
  cells.forEach(c => s.cellTris[c].forEach(t => { if (triCovered(s, t)) tris.push(t); }));
  if (!tris.length) return;
  tris.forEach(t => { s.triVis[t] = 0; });
  makeShard(s, tris, null, 0.45 + Math.random() * 0.3, hit.local);
  shards[shards.length - 1].v.addScaledVector(dir, SWEEP.fling * (0.7 + Math.random() * 0.6));   // 쓸어낸 쪽으로 날아가요
  crumbsFrom(s, tris, 1 + Math.floor(Math.random() * 3));
  cells.forEach(c => { s.cracked[c] = 1; });
  s.waxDirty = true;
  s.squash.vel += 0.08;
  sndPeelTear();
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
// 내려놓을 때: 돌린 방향(좌우)은 그대로 두고, 기울거나 뒤집힌 것만 바로 세워요 → 바닥면이 작업대와 평행
const _lvF = new THREE.Vector3();
function levelOnDrop(s) {
  // 슬랑이의 오른쪽(X) 방향이 바닥에서 어느 쪽을 보는지 → 그 방향으로만 돌린 자세
  _lvF.set(1, 0, 0).applyQuaternion(s.quatTarget);
  let yaw;
  if (_lvF.x * _lvF.x + _lvF.z * _lvF.z > 0.02) yaw = Math.atan2(-_lvF.z, _lvF.x);
  else { _lvF.set(0, 0, -1).applyQuaternion(s.quatTarget); yaw = Math.atan2(-_lvF.x, -_lvF.z); }   // 옆으로 세워져 있으면 앞쪽(-Z) 방향으로
  s.quatTarget.setFromAxisAngle(AXIS_Y, yaw);
  s.spin = null;
  s.leveling = 0.6;   // 바로 서는 동안은 천천히 (무게감 있게)
}
function endCarry() {
  S.held = false;
  levelOnDrop(S);
  const d = Math.hypot(S.pos.x - POT.x, S.pos.z - POT.z);
  // 왁스통 근처에서 놓으면 원래 자리로 돌아가요 (가는 동안 왁스가 흘러내려요)
  if (d < POT_OUT + S.horiz) { S.returning = true; }
  else { S.pos.x = clamp(S.pos.x, HOME.x - 1.6, POT.x - POT_OUT - S.horiz); S.pos.z = clamp(S.pos.z, -1.6, 1.4); }
}

// 슬랑이의 가장 낮은 점 · 옆으로 퍼진 정도 (돌릴 때마다 계산)
// 높이별 폭: radBelow[k] = 가장 낮은 곳에서 k × FIT_BIN 높이까지 부분의 가장 넓은 반지름
//  → 큰 슬랑이도 아래쪽 좁은 부분은 통 안으로 들어갈 수 있게 (11번 · 15번 구역)
const FIT_BIN = 0.05, FIT_N = 80;
function measure(s) {
  const pos = s.skinGeo.attributes.position.array, q = s.group.quaternion;
  const v = new THREE.Vector3();
  let low = Infinity, high = -Infinity, horiz = 0;
  if (!s.radBelow) { s.radBelow = new Float32Array(FIT_N); s._my = new Float32Array(s.N); s._mr = new Float32Array(s.N); }
  for (let i = 0; i < s.N; i += 3) {
    v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).applyQuaternion(q);
    if (v.y < low) low = v.y;
    if (v.y > high) high = v.y;
    const h = Math.hypot(v.x, v.z);
    if (h > horiz) horiz = h;
    s._my[i] = v.y; s._mr[i] = h;
  }
  const rb = s.radBelow.fill(0);
  for (let i = 0; i < s.N; i += 3) {
    const k = Math.min(FIT_N - 1, Math.floor((s._my[i] - low) / FIT_BIN));
    if (s._mr[i] > rb[k]) rb[k] = s._mr[i];
  }
  for (let k = 1; k < FIT_N; k++) if (rb[k] < rb[k - 1]) rb[k] = rb[k - 1];
  s.low = low; s.high = high; s.horiz = horiz;
}
// 통 안쪽 벽까지 room 만큼 여유가 있을 때, 아래에서부터 얼마나 깊이(높이) 넣을 수 있는지
//  (말랑해서 조금 눌리며 들어가도록 폭을 85% 로 봐요)
function fitDepth(s, room) {
  if (!s.radBelow || room <= 0) return 0;
  let k = 0;
  while (k < FIT_N && s.radBelow[k] * 0.85 < room) k++;
  return k * FIT_BIN;
}


/* ---------- 12. 설정 패널 · 왁스 막대 연결 ---------- */
const state = {
  type: 'butter', gel: TYPES[0].gel, clear: 70, visc: 45, parts: {},
  wax: Object.assign({}, WAX_DEFAULT), hand: 'grab', compare: false
};
function defaultsFor(type) {
  state.gel = type.gel;
  state.clear = type.clear != null ? type.clear : 70;
  state.visc = type.visc != null ? type.visc : 45;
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
  const type = state.preset && id === 'butter' ? START_PRESET : TYPES.find(t => t.id === id);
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
  const type = state.preset && state.type === 'butter' ? START_PRESET : TYPES.find(t => t.id === state.type);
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
      if (t.id === state.type && !state.preset) return;
      state.preset = false;                                  // 처음 묽은 버터 → 고른 종류 기본값으로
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
    const t = state.preset && state.type === 'butter' ? START_PRESET : TYPES.find(x => x.id === state.type);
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

  // 왼쪽 아래: 왁스 조각 치우기 · 껍질 벗기기 켜고 끄기
  $('#btnClearShards').addEventListener('click', sweepShards);
  $('#btnPeel').addEventListener('click', () => {
    state.hand = state.hand === 'peel' ? 'grab' : 'peel';
    $('#btnPeel').setAttribute('aria-pressed', String(state.hand === 'peel'));
    showHint(state.hand === 'peel' ? '굳은 왁스를 누른 채 끌면 껍질이 벗겨져요.' : '껍질 벗기기를 껐어요.');
  });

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
// 왁스 조각 치우기: 흩어진 조각 · 부스러기 · 떨어진 왁스 방울이 조금씩 시간 차를 두고 작아지며 사라져요
let sweeping = false;
function sweepShards() {
  const n = shards.length + crumbs.length + (pot ? pot.splats.length : 0);
  if (!n) { showHint('치울 왁스 조각이 없어요.'); return; }
  sweeping = true;
  shards.forEach(sh => { sh.sweep = { t: -Math.random() * 0.35, s0: sh.mesh.scale.x }; });
  crumbs.forEach(c => { c.sweep = { t: -Math.random() * 0.35, s0: c.s }; });
  if (pot) pot.splats.forEach(d => { d.sweep = { t: -Math.random() * 0.35, r0: d.r }; });
  sndSweep();
}
const SWEEP_TIME = 0.45;   // 조각 하나가 사라지는 데 걸리는 시간(초)
function updateSweep(dt) {
  if (!sweeping) return;
  let left = 0;
  for (let i = shards.length - 1; i >= 0; i--) {
    const sh = shards[i]; if (!sh.sweep) continue;
    sh.sweep.t += dt;
    const k = clamp(sh.sweep.t / SWEEP_TIME, 0, 1);
    if (k >= 1) { scene.remove(sh.mesh); sh.mesh.geometry.dispose(); sh.mesh.material.dispose(); shards.splice(i, 1); continue; }
    left++;
    sh.mesh.scale.setScalar(sh.sweep.s0 * (1 - k * k));
  }
  for (let i = crumbs.length - 1; i >= 0; i--) {
    const c = crumbs[i]; if (!c.sweep) continue;
    c.sweep.t += dt;
    const k = clamp(c.sweep.t / SWEEP_TIME, 0, 1);
    if (k >= 1) { crumbs.splice(i, 1); continue; }
    left++;
    c.s = c.sweep.s0 * (1 - k * k);
  }
  if (pot) for (let i = pot.splats.length - 1; i >= 0; i--) {
    const d = pot.splats[i]; if (!d.sweep) continue;
    d.sweep.t += dt;
    const k = clamp(d.sweep.t / SWEEP_TIME, 0, 1);
    if (k >= 1) { pot.splats.splice(i, 1); continue; }
    left++;
    d.r = d.sweep.r0 * (1 - k * k);
  }
  if (!left) sweeping = false;
}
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
// 안내 글자만 바꾸기 (이미 떠 있으면 다시 튀어나오지 않게 · 진행률처럼 자주 바뀌는 글자용)
function showHintQuiet(text) {
  const el = $('#slHint');
  if (el.hidden) { showHint(text); return; }
  el.textContent = text;
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => { el.hidden = true; }, 3600);
}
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
   - 슬랑이 · 속 재료 소리는 모두 재질 소리(MATERIAL)예요: 짧은 잡음 알갱이를 여러 개 겹쳐
     실제 재료를 가까이서 만지는 듯한 부드러운 중저음으로 만들어요 (MAT_TONE 보다 높은 소리는 깎아요).
     누르기(누르는 동안 이어짐) · 떼기 · 잡고 돌리기(비틀기) · 들기 · 내려놓기 · 껍질 벗기기(찢기) · 속 재료 소리가 있어요.
     · 누르는 순간 소리가 시작되어 누르고 있는 동안 이어지고, 떼면 부드럽게 끝나요 (톡 = 짧게 · 꾹 = 길게, 같은 소리)
     · 탁탁 · 뽀드득 튀는 소리 없이 매끈한 소리만 써요
     · 버터 · 딸기 · 젤리곰 · 치즈 · 커스텀은 소리 견본에서 고른 소리예요 (14-1b · STYLE · 버터는 '버터 슬랑이 소리 견본' 1번)
   - 왁스: 담그기 · 꺼내기 · 방울 · 굳음 · 금 · 깨짐 · 조각 · 치우기
   SOUND ON/OFF 는 이 브라우저에 기억돼요. */
const SND = { ctx: null, master: null, noise: null, on: true, last: {} };
try { SND.on = localStorage.getItem('nms:slangiSound') !== 'off'; } catch (e) {}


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
      // 재질 소리 전용 볼륨 (잡음 알갱이 소리는 작게 나서 따로 키워요 · MAT_VOL)
      SND.matBus = c.createGain(); SND.matBus.gain.value = MAT_VOL;
      const soft = c.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = MAT_TONE; soft.Q.value = 0.5;
      SND.matBus.connect(soft).connect(SND.master);
      const len = Math.floor(c.sampleRate * 0.6), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      SND.noise = buf;
      // 견본 소리 전용 길: 3000Hz 위는 깎고 볼륨은 STYLE_VOL (슬랑이 소리 견본 페이지와 같은 소리)
      SND.styleBus = c.createGain(); SND.styleBus.gain.value = STYLE_VOL;
      const soft2 = c.createBiquadFilter(); soft2.type = 'lowpass'; soft2.frequency.value = 3000; soft2.Q.value = 0.5;
      SND.styleBus.connect(soft2).connect(SND.master);
      // 갈색 잡음: 아주 낮고 부드러운 '후—' 소리 재료
      const blen = Math.floor(c.sampleRate * 2), bb = c.createBuffer(1, blen, c.sampleRate), bd = bb.getChannelData(0);
      let last = 0;
      for (let i = 0; i < blen; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; bd[i] = last * 3.5; }
      SND.brown = bb;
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

// 재질 소리 설정
//   thud  : 손이 닿는 둔탁한 울림 높이(Hz) — 아주 작게 / band : 찌걱 소리 알갱이 높이 범위(Hz)
//   grains: 누를 때 알갱이 수 (끈적할수록 많고 낮게) / q : 알갱이 울림 / stick : 뗄 때 쩍 붙었다 떨어지는 정도
//   wet   : 촉촉한 '쪽' 정도 / wobble : 탱글하게 떨리는 정도 / squeak : 고무처럼 뽀득 (아주 작게)
const MAT_VOL = 4;      // 재질 소리 전체 크기
const MAT_TONE = 2200;  // 재질 소리의 가장 높은 소리 (이보다 높은 소리는 부드럽게 깎아요 → 날카롭지 않게)
// 모든 슬랑이 종류의 재질 (부드러운 중저음 · 탁탁 · 뽀드득 튀는 소리 없이 매끈한 소리만)
//   thud: 닿는 울림 높이(Hz) / light: 닿는 울림 크기 (작을수록 가볍게) / band: 눌리는 소리 높이 범위(Hz)
//   smear: 뭉근 · 물컹하게 눌리는 저음 / air: 폭신한 공기 / slosh · sloshRate: 안에서 출렁이는 정도 · 빠르기
//   wobble · rate: 뗄 때 탱글 떨림 정도 · 빠르기 / wet: 촉촉한 쓸림 / stick: 뗄 때 끈적하게 떨어지는 소리
//   drip: 뗄 때 주르륵 흘러내리는 소리 / rough: 꺼끌한 결 (땅콩)
const MATERIAL = {
  butter:     { thud: 60,  light: 1,    band: [140, 480],  smear: 1.2, air: 0,   slosh: 0.4,  sloshRate: 4.5, wobble: 0.3,  rate: 5,  wet: 0.2,  stick: 0.35, drip: 0,   rough: 0 },   // 버터: 저음 · 말랑 물컹
  peanut:     { thud: 80,  light: 1,    band: [260, 1000], smear: 0.4, air: 0,   slosh: 0,    sloshRate: 0,   wobble: 0.1,  rate: 8,  wet: 0,    stick: 0.4,  drip: 0,   rough: 1 },   // 땅콩: 꺼끌한 결
  cheese:     { thud: 68,  light: 1,    band: [180, 680],  smear: 0.9, air: 0,   slosh: 0.35, sloshRate: 4,   wobble: 0.2,  rate: 5,  wet: 0.15, stick: 1,    drip: 1,   rough: 0 },   // 치즈: 끈적 쫀득 · 주르륵 · 물컹
  toast:      { thud: 60,  light: 0.8,  band: [220, 760],  smear: 0.3, air: 1.6, slosh: 0,    sloshRate: 0,   wobble: 0,    rate: 0,  wet: 0,    stick: 0.15, drip: 0,   rough: 0 },   // 토스트: 폭신
  strawberry: { thud: 90,  light: 0.55, band: [300, 1000], smear: 0,   air: 0,   slosh: 1.2,  sloshRate: 5.5, wobble: 0.35, rate: 6,  wet: 0.5,  stick: 0.2,  drip: 0,   rough: 0 },   // 딸기: 출렁 · 가볍게
  bear:       { thud: 100, light: 0.8,  band: [320, 1050], smear: 0,   air: 0,   slosh: 0.3,  sloshRate: 9,   wobble: 1.3,  rate: 11, wet: 0.85, stick: 0.2,  drip: 0,   rough: 0 },   // 젤리곰: 탱글 · 촉촉
  donut:      { thud: 62,  light: 1,    band: [160, 560],  smear: 1,   air: 1,   slosh: 0,    sloshRate: 0,   wobble: 0.15, rate: 5,  wet: 0.05, stick: 0.3,  drip: 0,   rough: 0 },   // 도넛: 폭신 · 뭉근
  custom:     { thud: 64,  light: 1,    band: [170, 600],  smear: 1,   air: 0,   slosh: 0.3,  sloshRate: 5,   wobble: 0.3,  rate: 7,  wet: 0.35, stick: 0.5,  drip: 0,   rough: 0.3 }, // 커스텀: 버터에 가깝고 좀 더 쫀쫀
  runny:      { thud: 58,  light: 1,    band: [140, 500],  smear: 1,   air: 0,   slosh: 1,    sloshRate: 4,   wobble: 0.4,  rate: 5,  wet: 0.5,  stick: 0.15, drip: 0.4, rough: 0 }    // 처음 묽은 버터: 저음 · 물컹 · 출렁
};
function materialOf() {
  if (state.preset && state.type === 'butter' && state.visc < 34) return MATERIAL.runny;
  return MATERIAL[state.type] || MATERIAL.butter;
}
// 알갱이: 아주 짧은 잡음 한 톨 (찌걱 · 바삭 · 톡의 재료)
function grain(t, f, q, dur, gain) {
  noise(t, dur, 'bandpass', f, f * (0.85 + Math.random() * 0.25), q, gain);
}
// 떨리는 잡음 (젤리가 탱글탱글 떨리는 소리): 잡음 크기를 rate 번/초로 흔들어요
function wobbleNoise(t, dur, f, q, gain, rate) {
  const c = SND.ctx, src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain(), am = c.createGain(), lfo = c.createOscillator(), depth = c.createGain();
  src.buffer = SND.noise;
  bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  lfo.frequency.setValueAtTime(rate, t); lfo.frequency.exponentialRampToValueAtTime(rate * 0.7, t + dur);
  am.gain.value = 0.5; depth.gain.value = 0.5;
  lfo.connect(depth).connect(am.gain);
  src.connect(bp).connect(am).connect(g).connect(SND.master);
  src.start(t, Math.random() * 0.3); src.stop(t + dur + 0.03);
  lfo.start(t); lfo.stop(t + dur + 0.03);
}
// 재질 소리는 전용 볼륨(matBus)을 거쳐 나가요
function onMatBus(fn) {
  const prev = SND.master;
  if (SND.matBus) SND.master = SND.matBus;
  try { fn(); } finally { SND.master = prev; }
}
// 재질 소리 한 겹: 잡음 → 필터 → 볼륨 (계속 이어지는 소리 · 떼면 부드럽게 사라져요)
//   lfo: [빠르기, 깊이] 를 주면 소리 크기가 출렁여요 (탱글 · 출렁 · 꺼끌한 결)
function matLayer(t, type, f0, f1, glide, q, gain, attack, lfo) {
  const c = SND.ctx, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = SND.noise; src.loop = true;
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + glide);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + attack);
  let out = g;
  const extra = [];
  if (lfo) {
    const am = c.createGain(), o = c.createOscillator(), d = c.createGain();
    o.frequency.value = lfo[0]; d.gain.value = lfo[1] * 0.5; am.gain.value = 1 - lfo[1] * 0.5;
    o.connect(d).connect(am.gain); g.connect(am); out = am;
    o.start(t); extra.push(o);
  }
  src.connect(f).connect(g);
  out.connect(SND.master);
  src.start(t, Math.random() * 0.4);
  return { src, g, gain, extra };
}
// 누르기 시작: 닿는 '꾹' + 눌리는 동안 이어지는 소리 (꾹 누르고 있으면 그만큼 길게 · 점점 잦아들어요)
function matPressStart(m) {
  const t = ready('squish', 0.04); if (!t) return null;
  const k = 0.92 + Math.random() * 0.16, L = [];
  noise(t, 0.09, 'lowpass', m.thud * 3, m.thud * 1.2, 0.7, 0.28 * m.light);                     // 손이 닿는 묵직한 '꾹'
  L.push(matLayer(t, 'bandpass', m.band[0] * 1.7 * k, m.band[0] * k, 0.5, 0.8, 0.13, 0.04));    // 눌리며 공기가 밀려나는 소리
  if (m.smear) L.push(matLayer(t, 'lowpass', 460 * k, 170 * k, 0.6, 0.7, 0.1 * m.smear, 0.05));  // 뭉근 · 물컹
  if (m.air) L.push(matLayer(t, 'bandpass', 480 * k, 230 * k, 0.5, 0.8, 0.08 * m.air, 0.04));    // 폭신한 공기
  if (m.slosh) L.push(matLayer(t, 'bandpass', m.band[0] * 1.2 * k, m.band[0] * k, 0.6, 1, 0.08 * m.slosh, 0.06, [m.sloshRate * k, 0.7]));   // 안에서 출렁
  if (m.wet) L.push(matLayer(t, 'bandpass', 700 * k, 500 * k, 0.4, 1.2, 0.035 * m.wet, 0.05));   // 촉촉한 쓸림
  if (m.rough) L.push(matLayer(t, 'bandpass', 800 * k, 600 * k, 0.4, 1.4, 0.05 * m.rough, 0.03, [26 + Math.random() * 8, 0.8]));   // 꺼끌한 결
  // 꾹 누르고 있어도 1초쯤 지나면 소리가 잦아들어요 (계속 웅웅 울리지 않게)
  L.forEach(l => { l.g.gain.setTargetAtTime(l.gain * 0.35, t + 0.25, 0.35); l.g.gain.setTargetAtTime(0.0001, t + 1.1, 0.4); });
  sndInside(t);
  return { t, L, m, k };
}
// 떼기: 이어지던 소리는 부드럽게 줄고, 재질에 맞는 짧은 마무리 (누른 시간이 길수록 조금 크게)
function matPressEnd(h, held, quiet) {
  const c = SND.ctx, now = c.currentTime, m = h.m, k = h.k;
  const fade = quiet ? 0.06 : 0.14;
  h.L.forEach(l => {
    const gp = l.g.gain;
    if (gp.cancelAndHoldAtTime) gp.cancelAndHoldAtTime(now);   // 지금 크기에서 멈춘 뒤
    else { gp.cancelScheduledValues(now); gp.setValueAtTime(Math.max(0.0001, gp.value), now); }
    gp.exponentialRampToValueAtTime(0.0001, now + fade);         // 부드럽게 줄여요
    l.src.stop(now + fade + 0.05);
    l.extra.forEach(o => o.stop(now + fade + 0.05));
  });
  if (quiet || !canPlay()) return;
  const t = now + 0.005, a = clamp(0.35 + held * 0.9, 0.35, 1);
  noise(t, 0.08, 'lowpass', 520 * k, 200 * k, 0.7, 0.09 * a);                                              // 말랑하게 돌아오는 소리
  if (m.stick > 0.2) noise(t, 0.12 + 0.1 * m.stick, 'bandpass', 260 * k, 620 * k, 1.1, 0.07 * a * m.stick); // 끈적하게 떨어지는 '쩍' (매끈하게)
  if (m.drip) noise(t + 0.04, 0.45, 'bandpass', m.band[1] * 0.75 * k, m.band[0] * k, 1.2, 0.06 * a * m.drip);   // 주르륵 흘러내림
  if (m.wet > 0.3) noise(t + 0.01, 0.06, 'bandpass', 500 * k, 900 * k, 1.6, 0.06 * a * m.wet);              // 촉촉한 '쪽' (부드럽게)
  if (m.wobble > 0.3) wobbleNoise(t + 0.02, 0.22 + 0.14 * m.wobble, lerp(m.band[0], m.band[1], 0.2) * k, 1.2, 0.07 * a * m.wobble, (m.rate || 8) * (0.9 + Math.random() * 0.2));   // 탱글탱글
  if (m.air) noise(t + 0.02, 0.25, 'bandpass', 340 * k, 500 * k, 0.8, 0.06 * a * m.air);                    // 다시 부풀며 폭신
  if (m.slosh) wobbleNoise(t + 0.04, 0.35, m.band[0] * k, 1, 0.06 * a * m.slosh, (m.sloshRate || 4) * 0.8);  // 천천히 출렁이며 돌아와요
  if (m.smear) noise(t + 0.03, 0.25, 'lowpass', 260 * k, 150 * k, 0.7, 0.06 * a * m.smear);                // 물컹하게 돌아오는 소리
}
// 내려놓기 · 떨어뜨리기
function matLand(m, power) {
  const t = ready('land', 0.12); if (!t) return;
  const a = clamp(power / 4, 0.2, 1);
  noise(t, 0.09, 'lowpass', m.thud * 3, m.thud, 0.8, 0.35 * a * m.light);
  if (m.smear) noise(t + 0.01, 0.2, 'lowpass', 400, 160, 0.7, 0.08 * a * m.smear);
  if (m.air) noise(t + 0.01, 0.2, 'bandpass', 450, 250, 0.8, 0.06 * a * m.air);
  if (m.wobble > 0.3) wobbleNoise(t + 0.01, 0.24, m.band[0] * 1.2, 1.1, 0.06 * a * m.wobble, m.rate || 9);
  if (m.slosh) wobbleNoise(t + 0.02, 0.3, m.band[0], 1, 0.06 * a * m.slosh, m.sloshRate || 4);
  sndInside(t, a);
}
// 누르기 소리 시작 · 끝 (11번 구역에서 불러요)
function sndPressStart() {
  const st = styleOf();
  if (st) { let h = null; onStyleBus(() => { h = stylePressStart(st); }); return h; }
  const m = materialOf();
  let h = null;
  onMatBus(() => { h = matPressStart(m); });
  return h;
}
function sndPressEnd(h, held, quiet) {
  if (!h) return;
  if (h.style) { onStyleBus(() => stylePressEnd(h, held, quiet)); return; }
  onMatBus(() => matPressEnd(h, held, quiet));
}

/* 14-1b. 견본 소리 (슬랑이 소리 견본 페이지에서 고른 소리)
   버터: '버터 슬랑이 소리 견본' 1번 숨 죽인 쿠션 · 딸기: 4번 공기방울 보글 · 젤리곰: 3번 젤리 탱글 · 치즈: 10번 크림 쓰윽 · 커스텀: 9번 쫀득 스퀴시
   종류마다 조금씩 변화를 줬어요 (STYLE 의 숫자로 고쳐요). 누르는 순간 시작해서 누르는 동안 이어지고, 떼면 부드럽게 끝나요.
   땅콩 · 토스트 · 도넛은 지금 재질 소리(MATERIAL) 그대로예요. */
const STYLE_VOL = 0.55;   // 견본 소리 전체 크기
const STYLE = {
  butter:     { kind: 'hush',    low: 300, slosh: 0.2,  sloshRate: 2.6, thud: 70 },   // 버터 견본 1번 숨 죽인 쿠션 (바람 소리 ↓ · 낮고 천천히)
  runny:      { kind: 'hush',    low: 280, slosh: 0.4,  sloshRate: 2.4, thud: 64 },   // 처음 묽은 버터: 1번 + 조금 더 출렁
  strawberry: { kind: 'bubble',  f: [280, 520], every: 0.14, slosh: 0.35 },           // 4번 + 가볍게 출렁
  bear:       { kind: 'tangle',  f: 170, vib: 9, wet: 0.5 },                           // 3번 + 촉촉
  cheese:     { kind: 'cream',   band: 650, drip: 1, chew: 0.4 },                      // 10번 + 끈적 쫀득 · 주르륵
  custom:     { kind: 'squish',  f: [240, 620], cushion: 0.5 }                         // 9번 + 버터 같은 폭신함 · 뽀득
};
function styleOf() {
  if (state.preset && state.type === 'butter' && state.visc < 34) return STYLE.runny;
  return STYLE[state.type] || null;
}
function onStyleBus(fn) {
  const prev = SND.master;
  if (SND.styleBus) SND.master = SND.styleBus;
  try { fn(); } finally { SND.master = prev; }
}
// 부드러운 볼륨 곡선 (천천히 올라가고 · 누르는 동안 조금씩 잦아들어요)
function swell(g, t, peak, attack) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.setTargetAtTime(peak * 0.45, t + attack + 0.15, 0.4);
  g.gain.setTargetAtTime(0.0001, t + 1.3, 0.45);   // 1초 넘게 누르고 있으면 저절로 잦아들어요
}
// 이어지는 사인 소리 (vib: [떨림 빠르기, 떨림 폭Hz])
function sLayer(t, f0, f1, glide, peak, attack, vib) {
  const c = SND.ctx, o = c.createOscillator(), g = c.createGain(), extra = [];
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + glide);
  if (vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.setValueAtTime(vib[0], t); l.frequency.linearRampToValueAtTime(vib[0] * 0.75, t + 1.2); lg.gain.value = vib[1]; l.connect(lg).connect(o.frequency); l.start(t); extra.push(l); }
  swell(g, t, peak, attack); o.connect(g).connect(SND.master); o.start(t);
  return { src: o, g, extra };
}
// 이어지는 잡음 소리 (buf: 갈색 · 흰 잡음 / am: [출렁 빠르기, 깊이])
function nLayer(t, buf, type, f0, f1, glide, q, peak, attack, am) {
  const c = SND.ctx, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), extra = [];
  src.buffer = buf; src.loop = true; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + glide);
  swell(g, t, peak, attack);
  let last = g;
  if (am) { const m = c.createGain(), l = c.createOscillator(), lg = c.createGain(); l.frequency.value = am[0]; lg.gain.value = am[1] / 2; m.gain.value = 1 - am[1] / 2; l.connect(lg).connect(m.gain); g.connect(m); last = m; l.start(t); extra.push(l); }
  src.connect(f).connect(g); last.connect(SND.master); src.start(t, Math.random() * 1.5);
  return { src, g, f, extra };
}
// 한 번 울리고 사라지는 사인 (공기방울 · 마무리)
function sOnce(t, f0, f1, a, d, peak) {
  const c = SND.ctx, o = c.createOscillator(), g = c.createGain();
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  o.connect(g).connect(SND.master); o.start(t); o.stop(t + a + d + 0.05);
}
function nOnce(t, buf, type, f0, f1, q, a, d, peak) {
  const c = SND.ctx, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = buf; src.loop = true; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + a + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  src.connect(f).connect(g).connect(SND.master); src.start(t, Math.random() * 1.5); src.stop(t + a + d + 0.05);
}
function bubble(t, st, k, big) {
  const f = lerp(st.f[0], st.f[1], Math.random()) * k * (big ? 0.85 : 1);
  sOnce(t, f, f * 1.7, 0.01, 0.07 + Math.random() * 0.03, (0.24 + Math.random() * 0.1) * (big ? 1.2 : 1));
}
function stylePressStart(st) {
  const t = ready('squish', 0.04); if (!t || !SND.brown) return null;
  const k = 0.93 + Math.random() * 0.14, L = [], h = { style: st, L, k, t0: t };
  if (st.kind === 'cushion') {
    // 5번 폭신 쿠션: 낮은 숨소리 '후—' + 둥근 '뭉' (+ 물컹하게 출렁)
    L.push(nLayer(t, SND.brown, 'lowpass', st.low * k, st.low * 0.45 * k, 0.5, 0.6, 0.5, 0.06, st.slosh ? [st.sloshRate, st.slosh] : null));
    sOnce(t, st.thud * k, st.thud * 0.75 * k, 0.03, 0.22, 0.2);
  } else if (st.kind === 'hush') {
    // 버터 1번 숨 죽인 쿠션: 아주 낮고 조용한 숨 '후—' + 작은 '뭉' (천천히 시작해요)
    L.push(nLayer(t, SND.brown, 'lowpass', st.low * k, st.low * 0.5 * k, 0.6, 0.5, 0.44, 0.12, st.slosh ? [st.sloshRate, st.slosh] : null));
    sOnce(t, st.thud * k, st.thud * 0.78 * k, 0.05, 0.25, 0.14);
  } else if (st.kind === 'bubble') {
    // 4번 공기방울 보글: 누르는 동안 작은 방울이 보글보글 (+ 가볍게 출렁)
    bubble(t, st, k, true);
    if (st.slosh) L.push(nLayer(t, SND.brown, 'lowpass', 320 * k, 220 * k, 0.4, 0.7, 0.1, 0.05, [4.5, st.slosh]));
    let next = 0.08;
    h.timer = setInterval(() => {
      if (!SND.ctx) return;
      const now = SND.ctx.currentTime;
      if (now - t > 1.3) { clearInterval(h.timer); return; }   // 너무 오래 누르면 멈춰요
      if (now - t >= next) { onStyleBus(() => bubble(now + 0.01, st, k)); next += st.every * (0.7 + Math.random() * 0.6); }
    }, 30);
  } else if (st.kind === 'tangle') {
    // 3번 젤리 탱글: 낮은 소리가 탱글탱글 떨려요 (+ 촉촉한 숨)
    L.push(sLayer(t, st.f * k, st.f * 0.72 * k, 0.6, 0.15, 0.015, [st.vib, 14]));
    L.push(nLayer(t, SND.brown, 'lowpass', 300 * k, 160 * k, 0.5, 0.7, 0.08, 0.02, [st.vib, 0.8]));
    if (st.wet) L.push(nLayer(t, SND.noise, 'bandpass', 620 * k, 480 * k, 0.4, 1, 0.04 * st.wet, 0.05));
  } else if (st.kind === 'cream') {
    // 10번 크림 쓰윽: 아주 조용한 '스—' (+ 쫀득하게 살짝 머금은 소리)
    L.push(nLayer(t, SND.noise, 'bandpass', st.band * k, st.band * 0.7 * k, 0.6, 0.8, 0.45, 0.06));
    L.push(nLayer(t, SND.brown, 'lowpass', 300 * k, 200 * k, 0.5, 0.7, 0.32, 0.05));
    if (st.chew) L.push(nLayer(t, SND.noise, 'bandpass', 260 * k, 340 * k, 0.6, 5, 0.7 * st.chew, 0.05));
  } else if (st.kind === 'squish') {
    // 9번 쫀득 스퀴시: 반죽이 '우움' 하고 눌려요 (누르는 동안 소리 높이가 천천히 올라가요)
    const l = nLayer(t, SND.noise, 'bandpass', st.f[0] * k, st.f[1] * k, 0.45, 6.5, 1.8, 0.03);
    L.push(l); h.sq = l;
    if (st.cushion) L.push(nLayer(t, SND.brown, 'lowpass', 420 * k, 200 * k, 0.5, 0.6, 0.7 * st.cushion, 0.05));
  }
  sndInside(t);
  return h;
}
function stylePressEnd(h, held, quiet) {
  const c = SND.ctx, now = c.currentTime, st = h.style, k = h.k;
  if (h.timer) clearInterval(h.timer);
  const fade = quiet ? 0.06 : st.kind === 'hush' ? 0.35 : st.kind === 'cream' || st.kind === 'cushion' ? 0.28 : 0.18;   // 폭신 · 크림은 천천히 사라져요
  if (h.sq && !quiet) {   // 스퀴시: 떼면 높이가 다시 내려가며 '움'
    const fp = h.sq.f.frequency;
    if (fp.cancelAndHoldAtTime) fp.cancelAndHoldAtTime(now); else fp.cancelScheduledValues(now);
    fp.exponentialRampToValueAtTime(st.f[0] * 1.15 * k, now + fade);
  }
  h.L.forEach(l => {
    const gp = l.g.gain;
    if (gp.cancelAndHoldAtTime) gp.cancelAndHoldAtTime(now);
    else { gp.cancelScheduledValues(now); gp.setValueAtTime(Math.max(0.0001, gp.value), now); }
    gp.exponentialRampToValueAtTime(0.0001, now + fade);
    l.src.stop(now + fade + 0.05);
    l.extra.forEach(o => o.stop(now + fade + 0.05));
  });
  if (quiet || !canPlay()) return;
  const t = now + 0.01, a = clamp(0.4 + held, 0.4, 1);
  if (st.kind === 'cushion') nOnce(t, SND.brown, 'lowpass', 300 * k, 180 * k, 0.6, 0.06, 0.3, 0.2 * a);       // 쿠션이 다시 부푸는 '후'
  if (st.kind === 'hush') nOnce(t, SND.brown, 'lowpass', 220 * k, 140 * k, 0.5, 0.08, 0.35, 0.14 * a);        // 아주 작게 다시 부푸는 '후'
  if (st.kind === 'bubble') bubble(t, st, k);                                                                 // 마지막 방울 하나
  if (st.kind === 'tangle') sOnce(t, st.f * 0.8 * k, st.f * 0.7 * k, 0.02, 0.3 * a + 0.1, 0.1 * a);          // 떼면 한 번 더 탱글
  if (st.kind === 'cream' && st.drip) nOnce(t + 0.02, SND.noise, 'bandpass', st.band * 0.8 * k, 260 * k, 1.2, 0.08, 0.45, 0.3 * a);   // 주르륵 흘러내림
}
// 짧게 '꾹' 한 번 (종류를 고를 때 등)
function sndSquish() {
  const h = sndPressStart();
  if (h) setTimeout(() => sndPressEnd(h, 0.1), 120);
}
// 속 재료가 안에서 움직이는 소리 (양이 많을수록 크게 · 낮고 매끈하게)
function sndInside(t, g = 1) {
  const P = state.parts;
  const crunch = (P.crunch || 0) / 100, bead = (P.bead || 0) / 100, foam = (P.foam || 0) / 100, glit = (P.glitter || 0) / 100;
  onMatBus(() => {
    if (crunch > 0) noise(t + 0.03, 0.16, 'bandpass', 760, 560, 1.4, 0.06 * crunch * g);   // 크런치: 사각
    if (bead > 0) noise(t + 0.04, 0.14, 'bandpass', 900, 700, 2, 0.05 * bead * g);       // 비즈: 젤 속에서 구르는 소리
    if (foam > 0) noise(t + 0.02, 0.22, 'bandpass', 900, 600, 0.9, 0.05 * foam * g);     // 폼볼: 보슬보슬
    if (glit > 0) noise(t + 0.04, 0.2, 'bandpass', 1500, 1200, 1.5, 0.025 * glit * g);   // 글리터: 사르르
  });
}

// 14-2. 들기 · 내려놓기
function sndLift() {
  // 바닥에서 살짝 떨어지는 소리 (끈적할수록 조금 길게)
  const m = materialOf();
  const t = ready('lift', 0.2); if (!t) return;
  onMatBus(() => {
    noise(t, 0.14, 'bandpass', 380, 700, 0.9, 0.07);
    if (m.stick > 0.2) noise(t, 0.1 + 0.08 * m.stick, 'bandpass', 260, 560, 1.1, 0.05 * m.stick);
  });
}
function sndLand(power) {
  const m = materialOf();
  onMatBus(() => matLand(m, power));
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
  tone(t, 523, 523, 0.45, 0.035, 'sine');           // 다 굳으면 아주 작게 '띵' (낮고 부드럽게)
  tone(t + 0.09, 784, 784, 0.5, 0.025, 'sine');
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
// 깨지기: '빠각' 첫 소리 → 두꺼운 왁스가 갈라지는 바삭 몸통 → 조각이 갈라지는 바사삭 → 손에 닿는 둔탁함
//   (매번 높이 · 길이 · 알갱이 수가 조금씩 달라요)
function sndShatter(pieces, size, pressure = 0.6) {
  const t = ready('shatter', 0.08); if (!t) return;
  const k = (1 / (1 + (waxDepth() - 1) * 0.08)) * (0.9 + Math.random() * 0.2), big = clamp((size || pieces) / 12, 0.4, 1.6);
  noise(t, 0.004, 'highpass', 7500 * k, 6000 * k, 0.7, 0.55);                                  // 날카로운 첫 '빠'
  noise(t + 0.001, 0.012, 'bandpass', (2800 + Math.random() * 1200) * k, 2000 * k, 1.6, 0.32);   // '각'
  noise(t + 0.004, 0.05 + 0.03 * big, 'bandpass', 1500 * k, 700 * k, 1.1, 0.24 + 0.08 * pressure);   // 두꺼운 왁스가 갈라지는 몸통
  noise(t, 0.05, 'lowpass', 260, 120, 0.7, 0.12 + 0.12 * pressure);                              // 손에 전해지는 둔탁함
  crackle(t + 0.005, Math.round(14 + 10 * big + pieces * 2), 0.06 + 0.07 * big, k, 0.2);        // 바사삭
  for (let i = 0; i < Math.min(8, pieces); i++) {                                                // 조각마다 '틱' 하고 갈라지는 소리
    const f = (2400 + Math.random() * 3600) * k;
    grain(t + 0.01 + Math.random() * 0.11, f, 6 + Math.random() * 4, 0.004 + Math.random() * 0.004, 0.05 + Math.random() * 0.05);
  }
}
// 꾹 누르는 동안 압력이 올라갈 때: 끼긱 · 틱 (금이 가기 직전의 긴장감)
function sndStress(stage) {
  const t = ready('stress', 0.05); if (!t) return;
  const k = (1 / (1 + (waxDepth() - 1) * 0.08)) * (0.9 + Math.random() * 0.2);
  for (let i = 0; i < 2 + stage * 2; i++) grain(t + Math.random() * 0.06, (3500 + Math.random() * 4500) * k, 5 + Math.random() * 5, 0.003, 0.1 + stage * 0.06);
  noise(t, 0.03 + stage * 0.01, 'bandpass', (1700 + Math.random() * 600) * k, 1400 * k, 8, 0.08 + stage * 0.05);
}
// 금이 번질 때: 아주 작은 틱틱
function sndCreak(n) {
  const t = ready('creak', 0.025); if (!t) return;
  for (let i = 0; i < Math.min(3, n); i++) grain(t + Math.random() * 0.02, 4000 + Math.random() * 4500, 7, 0.0025, 0.03 + Math.random() * 0.03);
}
// 매달려 있던 조각이 툭 떨어질 때
function sndFlake(big = 1) {
  const t = ready('flake', 0.03); if (!t) return;
  noise(t, 0.003, 'highpass', 6500, 5500, 0.7, 0.18);
  grain(t + 0.001, (3200 + Math.random() * 1500) / big, 4, 0.01, 0.1);
}
// 조각이 테이블에 떨어질 때: 큰 조각은 낮게 '톡', 작은 조각은 높게 '틱'
function sndShardLand(speed, big = 1) {
  const t = ready('tink', 0.03); if (!t) return;
  const g = clamp(speed / 6, 0.03, 0.14), f = (1500 + Math.random() * 1800) / clamp(big, 0.5, 1.5);
  noise(t, 0.003, 'highpass', 6000, 5000, 0.8, g * 1.1);    // 닿는 '틱'
  grain(t, f, 9 + Math.random() * 5, 0.014 + 0.01 * big, g * 0.9);   // 왁스 조각의 짧은 울림
  if (big > 0.9) noise(t, 0.03, 'lowpass', 500, 200, 0.7, g * 0.6);
}
// 부스러기가 후두둑
function sndCrumb(size) {
  const t = ready('crumb', 0.018); if (!t) return;
  grain(t, 5000 + Math.random() * 3500, 6, 0.002, clamp(size * 1.5, 0.01, 0.04));
}
function sndMelt() {
  const t = ready('melt', 0.1); if (!t) return;
  tone(t, 420, 680, 0.08, 0.12, 'sine');
  noise(t, 0.12, 'lowpass', 700, 260, 1, 0.08);
}
function sndPeelStart() {
  const t = ready('peel0', 0.1); if (!t) return;
  onMatBus(() => {
    noise(t, 0.16, 'bandpass', 700, 480, 1.4, 0.12);   // 찌익 (낮고 부드럽게)
  });
}
function sndPeelTear() {
  const t = ready('peel', 0.06); if (!t) return;
  onMatBus(() => {
    noise(t, 0.12, 'bandpass', 450 + Math.random() * 300, 700 + Math.random() * 300, 1.3, 0.1);
  });
}
function sndPeelOff() {
  const t = ready('peeloff', 0.1); if (!t) return;
  onMatBus(() => {
    noise(t, 0.08, 'lowpass', 900, 260, 0.8, 0.2);    // 툭
    noise(t, 0.12, 'lowpass', 180, 90, 0.7, 0.18);
  });
}

// 슬랑이를 잡고 돌릴 때: 말랑하게 비틀리는 소리 (빠를수록 조금 크게)
function sndTwist(speed) {
  const t = ready('twist', 0.11 + Math.random() * 0.05); if (!t) return;
  const m = materialOf(), g = clamp(speed / 1500, 0.15, 0.7), k = 0.9 + Math.random() * 0.2;
  onMatBus(() => {
    noise(t, 0.16, 'bandpass', m.band[0] * 1.3 * k, m.band[0] * k, 1.1, 0.12 * g);
    if (m.smear) noise(t, 0.16, 'lowpass', 360 * k, 180 * k, 0.7, 0.06 * m.smear * g);
    if (m.wobble > 0.5) wobbleNoise(t, 0.18, m.band[0] * 1.2, 1.1, 0.04 * g * m.wobble, m.rate || 9);
  });
}
// 꾹 눌러 옮길 준비가 됐을 때: 낮고 부드러운 '뭉'
function sndGrabReady() {
  const t = ready('grab', 0.3); if (!t) return;
  onMatBus(() => noise(t, 0.09, 'lowpass', 260, 110, 0.7, 0.22));
}
// 왁스 조각 치우기: 쓸어 담는 부드러운 '스르르'
function sndSweep() {
  const t = ready('sweep', 0.4); if (!t) return;
  noise(t, 0.5, 'bandpass', 700, 320, 0.8, 0.12);
}

// 14-5. 그 밖의 버튼
function sndTurn() {
  const t = ready('turn', 0.1); if (!t) return;
  noise(t, 0.28, 'bandpass', 300, 1200, 0.9, 0.16);   // 휙
}
function sndType() { sndSquish(); }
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
  // 내려놓으며 바로 설 때는 조금 천천히 · 평소엔 빠르게 따라 돌아요
  if (s.leveling > 0) s.leveling -= dt;
  s.group.quaternion.slerp(s.quatTarget, 1 - Math.exp(-dt * (s.leveling > 0 ? 6 : 10)));
  const turning = before.angleTo(s.group.quaternion) > 1e-4;
  if (turning || s.awake || s.held || s.returning) measure(s);

  // 15-2. 위치: 들고 있을 때 / 돌아갈 때 / 놓여 있을 때
  if (s.held) {
    const tgt = s.carryTarget.clone();
    // 왁스통 벽을 뚫고 들어가지 않게
    const d = Math.hypot(tgt.x - POT.x, tgt.z - POT.z);
    const inside = d + s.horiz * 0.55 < POT_IN;
    const near = d - s.horiz < POT_OUT + 0.05;
    let minLow = inside ? POT_FLOOR + 0.02 : near ? RIM_Y + 0.03 : 0.02;
    // 큰 슬랑이: 아래쪽 좁은 부분이 들어가는 깊이만큼은 통 안으로 내려갈 수 있어요
    if (near && !inside) minLow = Math.min(minLow, Math.max(POT_FLOOR + 0.02, RIM_Y + 0.03 - fitDepth(s, POT_IN - 0.04 - d)));
    // 자동으로 돌며 코팅하는 동안: 가장 낮은 곳을 왁스 속 같은 깊이로 (모양이 바뀌어도 왁스에서 빠지지 않게)
    if (dip.keep > 0) tgt.y = Math.min(tgt.y, WAX_Y - dip.keep - s.low);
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
    // 꾹 누르고 있으면 → 옮길 준비 (살짝 들썩 · 손 모양이 바뀌어요)
    if (pointer && pointer.mode === 'object' && !pointer.noCarry && !pointer.ready && pointer.moved <= MOVE_PX && (performance.now() - pointer.t0) / 1000 >= GRAB_HOLD) {
      pointer.ready = true;
      glBox.classList.add('is-ready');
      s.squash.vel -= 0.35;
      sndGrabReady();
      if (!state.moveHintShown && !pointer.hard) { state.moveHintShown = true; showHint('꾹 — 이대로 끌면 슬랑이를 옮길 수 있어요.'); }   // 굳은 왁스 위에서는 깨지는 중이라 안내하지 않아요
    }
    // 휙 돌린 뒤 남은 회전
    if (s.spin && !s.held && !(pointer && pointer.mode === 'rotate')) {
      rotateBy(s.spin.yaw * dt, s.spin.pitch * dt);
      const f = Math.exp(-dt * SPIN.decay);
      s.spin.yaw *= f; s.spin.pitch *= f;
      if (Math.abs(s.spin.yaw) + Math.abs(s.spin.pitch) < 0.05) s.spin = null;
    }
    // 누르고 있으면 점점 깊게
    if (pointer && pointer.def && pointer.mode === 'object') {
      const held = (performance.now() - pointer.t0) / 1000;
      if (held > 0.3) {
        const run = isRunny(s) ? 1.5 : 1;   // 묽은 슬랑이는 더 넓게 퍼져요
        pointer.def.amp.t = Math.min(0.32, 0.13 + (held - 0.3) * 0.12); pointer.def.r = Math.min(0.55 * run, 0.3 + (held - 0.3) * 0.12 * run); s.squash.t = Math.min(0.08 * run, (held - 0.3) * 0.05 * run);
      }
    } else if (pointer && pointer.mode === 'object' && pointer.hard && !pointer.broke) {
      // 굳은 왁스를 꾹: 압력이 올라가며 금이 번지다가, 꽉 차면 깨져요
      const held = (performance.now() - pointer.t0) / 1000;
      pointer.pressure = pressHard(s, pointer.hit, held);
      if (pointer.pressure >= 1) { pointer.broke = true; s.squash.t = 0; shatterAt(s, pointer.hit.tri, pointer.hit.rest, pointer.hit.restN, pointer.hit.local, 1); }
    } else s.squash.t = 0;
    flushCracks(s);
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
      if (nearPot) { updateDip(s); autoTurn(s, dt); }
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
  updateSweep(dt);
  updateWaxState();
  try { camFrame(performance.now()); } catch (e) { console.error('[슬랑이] 웹캠 모드 오류', e); }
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


/* ---------- 17. 웹캠 모드 (손가락으로 만지기 · 엄지와 검지로 집기) ----------
   [CAM ON] 을 누르면 MediaPipe Hands(손 관절 인식 프로그램)로 손가락 끝 위치만 읽어요.
   웹캠 영상은 게임 화면에 보이지 않고, 게임 화면 · 슬랑이는 그대로예요. (디버그 창을 켰을 때만 작게 보여요)
   마우스 · 터치 조작은 그대로 함께 쓸 수 있어요.

   손 상태 (한 번에 하나만)
   - 기본 : 손가락 위치만 따라가요 (작은 동그라미)
            슬랑이 앞에서 검지를 휙 휘두르면 대지 않아도 돌아가요 (멈추면 조금 더 돌다 멈춰요)
   - 터치 : 검지를 펴서 슬랑이에 대면 눌려요 · 대고 빠르게 움직이면 돌아가요
            굳은 왁스는 닿는 순간 금이 가고, 꾹 대고 있거나 쓸어내리면 깨져요 (손이 조금 흔들려도 괜찮아요)
            (터치만으로는 잡히지 않아요)
   - 집기 : 슬랑이 위에서 엄지와 검지 끝을 모으면 잡혀요
   - 이동 : 집은 채로 손을 움직이면 슬랑이가 따라와요 · 손을 올리면 들리고, 내리면 바닥에 앉아요
            (왁스통에 넣으면 저절로 돌며 코팅돼요)
   - 놓기 : 엄지와 검지를 벌리면 그 자리에 내려놓아요 (잠깐 벌어지거나 손을 놓쳐도 바로 놓이지 않게 기다려요)
   - 왼쪽 아래 버튼 위에 검지를 잠깐 대고 있으면 눌려요 (왁스 조각 치우기 · 껍질 벗기기)
   영상과 손 인식은 이 브라우저 안에서만 처리하고, 저장하거나 어디로도 보내지 않아요.

   17-1 설정값 (감도 · 디버그 창 켜고 끄기는 여기서)
   17-2 카메라 켜기 · 끄기 (권한이 없거나 실패하면 안내하고 마우스 조작으로)
   17-3 손 인식 프로그램 불러오기 · 인식 · 좌표 바꾸기 · 떨림 보정
   17-4 손 상태 정하기 (기본 · 터치 · 집기 · 이동 · 놓기)
   17-5 터치 (검지)
   17-6 집기 · 이동 · 놓기 (엄지 + 검지)
   17-7 손가락 끝 표시 · 디버그 창 · 웹캠 화면 위 글자 (지금 조작 · 안내) · 버튼 */

/* 17-1 설정값 */
const CAMCFG = {
  DEBUG: false,       // 디버그 창 (왼쪽 아래 · 손 마디 · 엄지-검지 거리 · 상태) — 손 인식을 점검할 때만 true
  MP_URL: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs',
  MP_WASM: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
  HAND_MODEL: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
  DETECT_MS: 30,      // 손 인식 간격 (1초에 약 30번)
  REACH: 0.78,        // 웹캠 화면 가운데 78% 를 게임 화면 전체로 (손을 끝까지 뻗지 않아도 닿게)
  FILTER_MIN: 1.3,    // 떨림 보정: 가만히 있을 때 (작을수록 덜 떨리지만 늦게 따라와요)
  FILTER_BETA: 0.025, // 떨림 보정: 빠르게 움직일 때 반응 (클수록 빠르게 따라와요)
  EXT: 1.1,           // 검지 끝이 가운데 마디보다 손목에서 10% 더 멀면 '편 검지'
  PINCH_ON: 0.32,     // 엄지 끝 ↔ 검지 끝 거리가 손 크기의 32% 보다 가까우면 '집기'
  PINCH_OFF: 0.5,     // 50% 보다 벌어지면 '벌림' (사이 값에서는 그대로 → 떨려도 바뀌지 않게)
  PINCH_GRACE: 220,   // 집은 채로 이만큼(ms) 벌어져 있어야 놓아요 (잠깐 벌어지거나 인식이 끊겨도 바로 놓이지 않게)
  LOST_GRACE: 450,    // 손이 이만큼(ms) 안 보이면 놓아요
  MOVE_START: 10,     // 집은 뒤 손이 이만큼(화면 px) 움직이면 '이동' (그 전엔 '집기')
  GRAB_PAD: 14,       // 집는 곳이 슬랑이 가장자리에서 이만큼(px) 벗어나도 잡혀요
  ENTER_MS: 90,       // 검지 끝이 슬랑이 위에 이만큼 머물면 터치 (스쳐 지나가면 무시)
  LEAVE_MS: 220,      // 터치 중 검지가 슬랑이에서 이만큼 벗어나면 뗀 것
  CURL_MS: 160,       // 터치 중 검지를 이만큼 접고 있으면 뗀 것
  STILL_MS: 320,      // 돌리는 중 검지가 이만큼 멈춰 있으면 돌리기 끝
  TAP_TURN: 1.5,      // 짧게 대었다 떼면 이만큼 살짝 돌아가요
  SCRAPE_PX: 30,      // 굳은 왁스를 쓸어내릴 때 이만큼(화면 px) 지날 때마다 금이 가요
  FLICK: 600,         // 굳은 왁스 위에서 검지가 이보다 빠르면(px/초) 쓸기 대신 돌리기
  SWIPE: 420,         // 슬랑이 근처에서 검지를 이보다 빠르게(px/초) 휘두르면 바로 돌아가요 (대지 않아도)
  SWIPE_TURN: 0.012,  // 휘두른 거리(px)당 도는 각도 (라디안)
  SWIPE_REST: 400,    // 휘두르기를 멈춘 뒤 이만큼(ms)은 닿기로 보지 않아요
  TURN_SPEED: 260,    // 터치 중 검지가 이보다 빠르거나(px/초)
  TURN_DIST: 40,      //   이만큼(px) 넘게 움직여야 돌리기 시작 (손 떨림으로는 안 돌아가요)
  BTN_MS: 700,        // 버튼 위에 검지를 이만큼 대고 있으면 눌러요
  RELEASE_SHOW: 450   // '놓기' 상태를 이만큼(ms) 보여 주고 '기본'으로
};
const CAM_STATE_NAME = { idle: '기본', touch: '터치', pinch: '집기', move: '이동', release: '놓기' };
const camEl = { btn: $('#btnCam'), box: $('#camBox'), op: $('#camOp'), video: $('#camVideo'), layer: $('#camLayer'), stat: $('#camStat'), dbg: $('#camDebug'), dbgCv: $('#camDebugCanvas'), dbgText: $('#camDebugText') };
const cam = {
  on: false, starting: false, stream: null, vw: 640, vh: 480, mp: null, loading: null,
  lastVT: -1, lastDetect: 0, seen: 0, onSince: 0, lostShown: false, fps: 0,
  raw: null, size: 60,                                   // 손 마디 (화면 좌표) · 손 크기
  tip: null, pin: null, f: null, vx: 0, vy: 0, speed: 0, pt: 0,
  ext: false, pinchRatio: 1, pinched: false, openT: 0,
  state: 'idle', stateT: 0, why: '',
  hoverT: 0, overSlangi: false, downP: null, downT: 0, leaveT: 0, curlT: 0, stillT: 0, scrape: 0,
  grabP: null, btn: null, btnT: 0
};
const CAM_PID = 7001;   // 손가락이 내는 가짜 포인터 번호 (마우스와 겹치지 않게)

/* 17-2 카메라 켜기 · 끄기 */
async function camStart() {
  if (cam.on || cam.starting) return;
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) { showHint('이 브라우저에서는 카메라를 쓸 수 없어요. 마우스 · 터치로 계속 놀 수 있어요.'); return; }
  cam.starting = true; camSync();
  showHint('브라우저에 뜨는 창에서 카메라 "허용"을 눌러 주세요.');
  let stream = null;
  try {
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 540 }, frameRate: { ideal: 30, max: 30 } }, audio: false }); }
    catch (e) { if (e && e.name === 'OverconstrainedError') stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false }); else throw e; }
    const v = camEl.video;
    v.srcObject = stream;
    await new Promise(res => { if (v.readyState >= 1) res(); else v.onloadedmetadata = () => res(); });
    await v.play().catch(() => {});
    cam.stream = stream; cam.on = true; cam.onSince = performance.now(); cam.seen = 0; cam.lastVT = -1;
    cam.vw = v.videoWidth || 640; cam.vh = v.videoHeight || 480;
    if (camEl.dbgCv) camEl.dbgCv.height = Math.round(camEl.dbgCv.width * cam.vh / cam.vw);
    stream.getVideoTracks().forEach(t => t.addEventListener('ended', () => { camStop(); showHint('카메라 연결이 끊겼어요. 마우스 · 터치로 계속 놀 수 있어요.'); }));
    showHint('검지로 만지고, 슬랑이 위에서 엄지와 검지를 모으면 집혀요. 벌리면 놓아요.');
    camLoad();
  } catch (e) {
    if (stream) stream.getTracks().forEach(t => t.stop());
    const n = e && e.name;
    let msg = '카메라를 켜지 못했어요. 마우스 · 터치로 계속 놀 수 있어요.';
    if (n === 'NotAllowedError' || n === 'SecurityError') msg = '카메라 사용이 거부됐어요. 주소창의 사이트 설정에서 카메라를 허용한 뒤 [CAM ON]을 다시 눌러 주세요. 지금은 마우스 · 터치로 놀 수 있어요.';
    else if (n === 'NotFoundError') msg = '연결된 카메라를 찾지 못했어요. 마우스 · 터치로 계속 놀 수 있어요.';
    else if (n === 'NotReadableError' || n === 'AbortError') msg = '다른 프로그램이 카메라를 쓰고 있어요. 그 프로그램을 닫고 다시 시도해 주세요.';
    showHint(msg);
  } finally { cam.starting = false; camSync(); }
}
function camStop() {
  camEndTouch(true); camEndGrab(true);
  if (cam.stream) cam.stream.getTracks().forEach(t => t.stop());   // 카메라를 완전히 꺼요
  cam.stream = null; cam.on = false; cam.tip = null; cam.raw = null; cam.f = null;
  camSet('idle');
  if (camEl.video) camEl.video.srcObject = null;
  camClear();
  camSync();
}

/* 17-3 손 인식 프로그램 불러오기 (처음 한 번) · 인식 · 좌표 · 떨림 보정 */
function camLoad() {
  if (cam.mp || cam.loading) return cam.loading;
  cam.loading = (async () => {
    const mp = await import(CAMCFG.MP_URL);
    const files = await mp.FilesetResolver.forVisionTasks(CAMCFG.MP_WASM);
    const opts = d => ({ baseOptions: { modelAssetPath: CAMCFG.HAND_MODEL, delegate: d }, runningMode: 'VIDEO', numHands: 1,
      minHandDetectionConfidence: 0.55, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
    try { cam.mp = await mp.HandLandmarker.createFromOptions(files, opts('GPU')); }
    catch (e) { cam.mp = await mp.HandLandmarker.createFromOptions(files, opts('CPU')); }
  })().catch(e => {
    console.error('손 인식 불러오기 실패', e);
    camStop();
    showHint('손 인식 프로그램을 불러오지 못했어요. 인터넷 연결을 확인하고 [CAM ON]을 다시 눌러 주세요. 마우스 · 터치로는 그대로 놀 수 있어요.');
  }).finally(() => { cam.loading = null; camSync(); });
  return cam.loading;
}
function camDetect(now) {
  if (!cam.on || !cam.mp || document.hidden) return;
  const v = camEl.video;
  if (v.readyState < 2 || v.currentTime === cam.lastVT || now - cam.lastDetect < CAMCFG.DETECT_MS) return;
  cam.fps = lerp(cam.fps, 1000 / Math.max(1, now - cam.lastDetect), 0.2);
  cam.lastVT = v.currentTime; cam.lastDetect = now;
  let res = null;
  try { res = cam.mp.detectForVideo(v, now); } catch (e) { return; }
  const lm = res && res.landmarks && res.landmarks[0];
  camFeed(lm ? lm.map(p => ({ x: p.x, y: p.y })) : null, now);
}
// 웹캠 화면(0~1) → 게임 화면 좌표: 거울처럼 뒤집고, 가로 · 세로 비율은 그대로
function camToScreen(p) {
  const r = renderer.domElement.getBoundingClientRect();
  const s = Math.max(r.width / cam.vw, r.height / cam.vh) / CAMCFG.REACH, dw = cam.vw * s, dh = cam.vh * s;
  return { x: (r.width - dw) / 2 + (1 - p.x) * dw, y: (r.height - dh) / 2 + p.y * dh };
}
// 떨림 보정 (One Euro 필터): 천천히 움직일 땐 떨림을 거르고, 빠르면 바로 따라와요
function oneEuro(minCut, beta) {
  let x = null, dx = 0, lt = 0;
  const al = (cut, dt) => { const r = 2 * Math.PI * cut * dt; return r / (r + 1); };
  return (v, t) => {
    if (x === null) { x = v; lt = t; return v; }
    const dt = Math.max(0.001, (t - lt) / 1000); lt = t;
    dx += al(1, dt) * ((v - x) / dt - dx);
    x += al(minCut + beta * Math.abs(dx), dt) * (v - x);
    return x;
  };
}
const _cd2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/* 17-4 손 상태 정하기 */
function camSet(st) { if (cam.state !== st) { cam.state = st; cam.stateT = performance.now(); } }
function camFeed(lm, now) {
  if (!lm) {
    // 손이 안 보여요 → 잠깐 기다렸다가 터치 · 집기를 부드럽게 풀어요
    if (cam.raw && now - cam.seen > CAMCFG.LOST_GRACE) {
      camEndTouch(true); camEndGrab(false);
      cam.raw = null; cam.tip = null; cam.f = null;
    }
    cam.why = '손이 안 보여요 — 카메라 앞에 손을 올려 주세요';
    return;
  }
  cam.seen = now;
  const P = lm.map(camToScreen);
  cam.raw = P;
  const size = Math.max(20, _cd2(P[0], P[9]));                    // 손 크기 (손목 ~ 가운데 손가락 뿌리)
  cam.size = cam.size ? lerp(cam.size, size, 0.3) : size;
  if (!cam.f) cam.f = { tx: oneEuro(CAMCFG.FILTER_MIN, CAMCFG.FILTER_BETA), ty: oneEuro(CAMCFG.FILTER_MIN, CAMCFG.FILTER_BETA), px: oneEuro(CAMCFG.FILTER_MIN, CAMCFG.FILTER_BETA), py: oneEuro(CAMCFG.FILTER_MIN, CAMCFG.FILTER_BETA) };
  const tip = { x: cam.f.tx(P[8].x, now), y: cam.f.ty(P[8].y, now) };
  const pin = { x: cam.f.px((P[4].x + P[8].x) / 2, now), y: cam.f.py((P[4].y + P[8].y) / 2, now) };   // 엄지와 검지 사이 (집는 곳)
  if (cam.tip) {
    const dt = Math.max(0.001, (now - cam.pt) / 1000);
    cam.vx = lerp(cam.vx, (tip.x - cam.tip.x) / dt, 0.5); cam.vy = lerp(cam.vy, (tip.y - cam.tip.y) / dt, 0.5);
    cam.speed = Math.hypot(cam.vx, cam.vy);
  }
  const moved = cam.tip ? _cd2(tip, cam.tip) : 0;
  cam.tip = tip; cam.pin = pin; cam.pt = now;
  if (cam.state !== 'idle' && cam.state !== 'release') { cam.prevTip = { x: tip.x, y: tip.y }; cam.swiping = false; }
  cam.ext = _cd2(lm[8], lm[0]) > _cd2(lm[6], lm[0]) * CAMCFG.EXT;
  // 엄지-검지 거리 (손 크기에 대한 비율) · 모음 / 벌림은 기준을 따로 둬서 떨려도 바뀌지 않게
  cam.pinchRatio = _cd2(P[4], P[8]) / cam.size;
  const wasPinched = cam.pinched;
  cam.pinched = wasPinched ? cam.pinchRatio < CAMCFG.PINCH_OFF : cam.pinchRatio < CAMCFG.PINCH_ON;

  // 상태별로
  if (cam.state === 'pinch' || cam.state === 'move') { camGrabFeed(now); return; }
  if (cam.state === 'release' && now - cam.stateT > CAMCFG.RELEASE_SHOW) camSet('idle');

  // 엄지와 검지를 모았어요 → 슬랑이 위면 집기 (터치 중이었으면 터치는 조용히 끝)
  if (cam.pinched && !wasPinched) {
    const hit = camGrabHit(pin);
    if (hit && (!pointer || pointer.id === CAM_PID)) { camEndTouch(true); camStartGrab(hit, pin, now); return; }
    cam.why = hit ? '마우스로 만지는 중이에요' : '슬랑이 위에서 엄지와 검지를 모아 주세요';
  }
  if (cam.state === 'touch') { camTouchFeed(tip, moved, now); return; }
  camIdleFeed(tip, now);
}

/* 17-5 터치 (검지) — 마우스로 누른 것과 같은 조작 (단, 터치로는 옮기지 않아요) */
// 화면에서 슬랑이 가운데 · 반지름 (휘둘러 돌리기 범위)
function camSlangiCircle() {
  if (!S) return null;
  const r = renderer.domElement.getBoundingClientRect();
  const c = S.pos.clone(); c.y = S.pos.y + S.low + (S.high - S.low) * 0.5;
  const e = c.clone().add(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(S.horiz + 0.15));
  const a = c.project(camera), b = e.project(camera);
  const ax = (a.x + 1) / 2 * r.width, ay = (1 - a.y) / 2 * r.height, bx = (b.x + 1) / 2 * r.width, by = (1 - b.y) / 2 * r.height;
  return { x: ax, y: ay, r: Math.hypot(bx - ax, by - ay) };
}
// 슬랑이 근처에서 검지를 빠르게 휘두르면 → 대지 않아도 바로 돌아가요 (멈추면 조금 더 돌다 멈춰요)
function camSwipe(tip, now) {
  const circ = camSlangiCircle();
  const near = circ && Math.hypot(tip.x - circ.x, tip.y - circ.y) < circ.r * 1.35;
  const fast = cam.ext && !cam.pinched && cam.speed > CAMCFG.SWIPE && near && !pointer && S && !S.held;
  if (fast && cam.prevTip) {
    const dx = tip.x - cam.prevTip.x, dy = tip.y - cam.prevTip.y;
    rotateBy(dx * CAMCFG.SWIPE_TURN, dy * CAMCFG.SWIPE_TURN * 0.5);   // 위아래는 덜 돌아가게 (뒤집히지 않게)
    S.spin = null;
    if (!cam.swiping) sndTwist(cam.speed);
    cam.swiping = true; cam.swipeT = now; cam.hoverT = 0;
    cam.why = '';
  } else if (cam.swiping && now - cam.swipeT > 90) {
    // 휘두르기 끝 → 남은 빠르기만큼 조금 더 돌다 멈춰요
    cam.swiping = false;
    if (S && !pointer) S.spin = { yaw: clamp(cam.vx * CAMCFG.SWIPE_TURN * 0.6, -SPIN.max, SPIN.max), pitch: clamp(cam.vy * CAMCFG.SWIPE_TURN * 0.3, -SPIN.max, SPIN.max) };
  }
  cam.prevTip = { x: tip.x, y: tip.y };
  return cam.swiping;
}
function camIdleFeed(tip, now) {
  camButtons(tip, now);
  if (camSwipe(tip, now)) return;     // 휘두르는 중에는 닿기로 보지 않아요
  if (now - (cam.swipeT || 0) < CAMCFG.SWIPE_REST) { cam.hoverT = 0; return; }   // 휘두르고 바로 멈춘 곳은 닿기로 보지 않아요 (원치 않는 금 · 눌림 없게)
  const hit = cam.ext && !cam.pinched ? camHit(tip) : null;
  cam.overSlangi = !!hit;
  if (pointer) { cam.hoverT = 0; cam.why = '마우스로 만지는 중이에요'; return; }
  if (!cam.ext) { cam.hoverT = 0; cam.why = '검지를 펴면 만질 수 있어요'; return; }
  if (hit && !cam.btn) {
    cam.why = '';
    cam.hoverT = cam.hoverT || now;
    if (now - cam.hoverT >= CAMCFG.ENTER_MS) camStartTouch(tip, now);
  } else { cam.hoverT = 0; cam.why = cam.btn ? '버튼을 누르는 중…' : '검지를 슬랑이에 대 보세요'; }
}
function camStartTouch(p, now) {
  camDispatch('pointerdown', p);
  if (!pointer || pointer.id !== CAM_PID) return;
  pointer.noCarry = true;                 // 터치만으로는 잡히지 않아요 (집기로 옮겨요)
  camSet('touch');
  // 굳은 왁스에 닿는 순간 바로 '톡' 금이 가요 (계속 대고 있으면 압력이 쌓여 깨져요)
  if (pointer.hard && pointer.hit) { crackBurst(S, pointer.hit.rest, pointer.hit.restN, BREAK.tap); rebuildCracks(S); sndCrack(); }
  cam.downP = { x: p.x, y: p.y }; cam.downT = now; cam.leaveT = 0; cam.curlT = 0; cam.stillT = 0; cam.scrape = 0; cam.hoverT = 0;
}
function camTouchFeed(p, moved, now) {
  if (!pointer || pointer.id !== CAM_PID) { camSet('idle'); return; }   // 다른 이유로 끝났으면 정리
  const hit = camHit(p);
  cam.overSlangi = !!hit;
  cam.curlT = cam.ext ? 0 : (cam.curlT || now);
  if (cam.curlT && now - cam.curlT > CAMCFG.CURL_MS) { camEndTouch(false); return; }
  const mode = pointer.mode;
  cam.leaveT = hit ? 0 : (cam.leaveT || now);
  if (cam.leaveT && now - cam.leaveT > (mode === 'peel' ? 650 : CAMCFG.LEAVE_MS)) { camEndTouch(false); return; }
  // 굳은 왁스를 천천히 쓸어내리면 → 지나간 자리에 금이 가다 깨져요 (빠르면 돌리기)
  if (mode === 'object' && pointer.hard && cam.speed < CAMCFG.FLICK) {
    // 손이 조금 흔들려도 돌아가지 않고 계속 '꾹' (누르는 압력이 쌓여 깨져요)
    if (!pointer.scraped && _cd2(p, cam.downP) > 14) pointer.scraped = true;   // 쓸어내리기 시작
    if (pointer.scraped) {
      cam.scrape += moved;
      if (hit && cam.scrape >= CAMCFG.SCRAPE_PX && triHard(S, hit.tri)) { cam.scrape = 0; crackAt(S, hit.tri, hit.local, hit, 0.6); }
    }
    return;
  }
  // 손이 조금 흔들리는 정도로는 돌아가지 않게: 빠르게 움직이거나 멀리 움직였을 때만 돌리기
  if (mode === 'object' && cam.speed < CAMCFG.TURN_SPEED && _cd2(p, cam.downP) < CAMCFG.TURN_DIST) return;
  if (mode === 'rotate') {
    cam.stillT = cam.speed < 40 ? (cam.stillT || now) : 0;
    if (cam.stillT && now - cam.stillT > CAMCFG.STILL_MS) { camEndTouch(false); return; }
  }
  camDispatch('pointermove', p);
}
// 터치 끝 (quiet: 손을 놓쳤거나 집기로 바뀔 때 → 돌리기 · 금 가기 없이 조용히)
function camEndTouch(quiet) {
  if (cam.state !== 'touch') return;
  camSet('idle');
  if (!pointer || pointer.id !== CAM_PID) return;
  const short = pointer.mode === 'object' && !pointer.hard && !pointer.scraped && performance.now() - pointer.t0 < GRAB_HOLD * 1000;   // 굳은 왁스는 돌리지 않고 깨기만
  if (quiet) { pointer.lt = 0; pointer.broke = pointer.broke || pointer.hard; if (pointer.snd) { sndPressEnd(pointer.snd, 0, true); pointer.snd = null; } }
  camDispatch('pointerup', cam.tip || { x: 0, y: 0 });
  // 짧게 대었다 떼면 → 손가락이 움직인 쪽으로 살짝 돌아가요
  if (short && !quiet && S) S.spin = { yaw: (cam.vx < 0 ? -1 : 1) * CAMCFG.TAP_TURN, pitch: 0 };
}
function camHit(p) {
  if (!S || state.compare) return null;
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set((p.x / r.width) * 2 - 1, -(p.y / r.height) * 2 + 1);
  return hitSlangi();
}
function camDispatch(type, p) {
  const r = renderer.domElement.getBoundingClientRect();
  renderer.domElement.dispatchEvent(new PointerEvent(type, { clientX: r.left + p.x, clientY: r.top + p.y, pointerId: CAM_PID, pointerType: 'touch', button: 0, buttons: type === 'pointerup' ? 0 : 1, bubbles: true, cancelable: true, isPrimary: false }));
}

/* 17-6 집기 · 이동 · 놓기 (엄지 + 검지)
   마우스로 '꾹 눌러 옮기기' 할 때와 같은 옮기기(11번 구역 startCarry · moveCarry · endCarry)를 써요.
   → 잡은 곳이 엄지와 검지 사이에 오도록 따라오고, 손을 올리면 들리고 내리면 바닥에 앉아요. */
// 집는 곳 근처에서 슬랑이 찾기 (엄지-검지 사이 → 검지 끝 → 엄지 끝 → 둘레 조금 넓게)
function camGrabHit(pin) {
  const P = cam.raw, pad = CAMCFG.GRAB_PAD;
  const tries = [pin, cam.tip, P && P[4], { x: pin.x + pad, y: pin.y }, { x: pin.x - pad, y: pin.y }, { x: pin.x, y: pin.y + pad }, { x: pin.x, y: pin.y - pad }];
  for (const p of tries) { if (!p) continue; const h = camHit(p); if (h) return h; }
  return null;
}
function camStartGrab(hit, pin, now) {
  if (pointer) return;
  // 마우스 포인터와 같은 모양의 '잡은 손' (11번 구역의 옮기기 함수가 그대로 쓰도록)
  pointer = { id: CAM_PID, start: { x: pin.x, y: pin.y }, last: { x: pin.x, y: pin.y }, t0: performance.now(), moved: 0, vx: 0, vy: 0, lt: performance.now(), mode: 'camgrab', hit };
  if (S) S.spin = null;
  cam.grabP = { x: pin.x, y: pin.y };
  cam.openT = 0;
  camSet('pinch');
  cam.why = '';
  S.squash.vel -= 0.3;                    // 집히는 느낌 (살짝 들썩)
  sndGrabReady();
  glBox.classList.add('is-grabbing');
}
function camGrabFeed(now) {
  if (!pointer || pointer.id !== CAM_PID) { camSet('idle'); return; }
  // 벌림: 잠깐(PINCH_GRACE) 벌어져 있어야 놓아요
  cam.openT = cam.pinched ? 0 : (cam.openT || now);
  if (cam.openT && now - cam.openT > CAMCFG.PINCH_GRACE) { camEndGrab(false); return; }
  if (!cam.pinched) cam.why = '벌리는 중… (조금 더 벌리면 놓아요)';
  else cam.why = '';
  const pin = cam.pin;
  if (cam.state === 'pinch' && _cd2(pin, cam.grabP) > CAMCFG.MOVE_START) {
    // 집은 채로 움직이기 시작 → 이동 (들어 올리기)
    camSet('move');
    pointer.mode = 'carry';
    startCarry(pointer.hit.point);
  }
  if (cam.state === 'move') {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set((pin.x / r.width) * 2 - 1, -(pin.y / r.height) * 2 + 1);
    moveCarry();
  }
}
// 놓기 (quiet: 카메라를 끌 때 → 조용히)
function camEndGrab(quiet) {
  if (cam.state !== 'pinch' && cam.state !== 'move') return;
  const wasMove = cam.state === 'move';
  if (pointer && pointer.id === CAM_PID) {
    pointer = null;
    glBox.classList.remove('is-grabbing', 'is-ready');
    if (wasMove) endCarry();              // 그 자리에 바로 서서 내려앉아요 (왁스통 근처면 제자리로)
  }
  camSet(quiet ? 'idle' : 'release');
}
// 왼쪽 아래 버튼 위에 검지를 잠깐 대고 있으면 눌러요
function camButtons(p, now) {
  const r = renderer.domElement.getBoundingClientRect();
  const el = cam.ext ? document.elementFromPoint(r.left + p.x, r.top + p.y) : null;
  const b = el && el.closest('.sl__tools button');
  if (b !== cam.btn) { cam.btn = b || null; cam.btnT = now; return; }
  if (b && now - cam.btnT > CAMCFG.BTN_MS) { b.click(); cam.btnT = now + 800; }
}

/* 17-7 손가락 끝 표시 · 디버그 창 · 웹캠 화면 위 글자 (지금 조작 · 안내) · 버튼 */
const camCtx = camEl.layer ? camEl.layer.getContext('2d') : null;
const CAM_LINKS = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
function camClear() { if (camCtx) camCtx.clearRect(0, 0, camEl.layer.width, camEl.layer.height); if (camEl.dbg) camEl.dbg.hidden = true; }
function camDraw(now) {
  if (!camCtx) return;
  const W = stage.clientWidth, H = stage.clientHeight;
  if (camEl.layer.width !== W || camEl.layer.height !== H) { camEl.layer.width = W; camEl.layer.height = H; }
  camCtx.clearRect(0, 0, W, H);
  camDebug(now);
  if (!cam.on || !cam.tip || now - cam.seen > CAMCFG.LOST_GRACE) return;
  const r = renderer.domElement.getBoundingClientRect(), lr = camEl.layer.getBoundingClientRect(), ox = r.left - lr.left, oy = r.top - lr.top, g = camCtx;
  const grab = cam.state === 'pinch' || cam.state === 'move';
  const p = grab ? cam.pin : cam.tip, x = p.x + ox, y = p.y + oy;
  g.save();
  g.lineWidth = 2; g.strokeStyle = COLOR_TEXT;
  if (grab) {
    // 집기 · 이동: 엄지와 검지 사이에 채운 동그라미
    g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fillStyle = cam.state === 'move' ? COLOR_ACCENT : COLOR_POINT; g.fill(); g.stroke();
  } else {
    const rad = cam.state === 'touch' ? 8 : cam.hoverT ? 10 : 6;
    g.globalAlpha = cam.ext ? 1 : 0.45;
    g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2);
    if (cam.state === 'touch') { g.fillStyle = COLOR_POINT; g.fill(); }
    g.stroke();
    // 엄지 끝도 작게 (모으면 집혀요)
    if (cam.raw) { g.globalAlpha = 0.5; g.beginPath(); g.arc(cam.raw[4].x + ox, cam.raw[4].y + oy, 4, 0, Math.PI * 2); g.stroke(); }
    if (cam.btn) { const prog = clamp((now - cam.btnT) / CAMCFG.BTN_MS, 0, 1); g.globalAlpha = 1; g.beginPath(); g.arc(x, y, rad + 5, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2); g.stroke(); }
  }
  g.restore();
}
// 디버그 창: 웹캠 영상(흐리게) + 손 마디 + 엄지-검지 거리 + 지금 상태 · 안 되는 이유
function camDebug(now) {
  const box = camEl.dbg;
  if (!box) return;
  const show = CAMCFG.DEBUG && cam.on;
  box.hidden = !show;
  if (!show) return;
  const cv = camEl.dbgCv, g = cv.getContext('2d'), w = cv.width, h = cv.height, v = camEl.video;
  g.clearRect(0, 0, w, h);
  g.fillStyle = COLOR_TEXT; g.fillRect(0, 0, w, h);
  if (v.readyState >= 2) { g.save(); g.globalAlpha = 0.45; g.translate(w, 0); g.scale(-1, 1); g.drawImage(v, 0, 0, w, h); g.restore(); }
  // 게임 화면에 닿는 범위 (REACH)
  const m = (1 - CAMCFG.REACH) / 2;
  g.strokeStyle = 'rgba(242,240,232,.35)'; g.setLineDash([4, 4]); g.strokeRect(w * m, h * m, w * CAMCFG.REACH, h * CAMCFG.REACH); g.setLineDash([]);
  const seen = cam.raw && now - cam.seen < CAMCFG.LOST_GRACE;
  if (seen) {
    const rr = renderer.domElement.getBoundingClientRect(), s = Math.max(rr.width / cam.vw, rr.height / cam.vh) / CAMCFG.REACH, dw = cam.vw * s, dh = cam.vh * s;
    const toD = p => ({ x: ((p.x - (rr.width - dw) / 2) / dw) * w, y: ((p.y - (rr.height - dh) / 2) / dh) * h });   // 게임 화면 좌표 → 디버그 창 좌표
    const D = cam.raw.map(toD);
    g.lineWidth = 2; g.strokeStyle = cam.state === 'move' ? COLOR_ACCENT : COLOR_BG;
    g.beginPath(); CAM_LINKS.forEach(([a, b]) => { g.moveTo(D[a].x, D[a].y); g.lineTo(D[b].x, D[b].y); }); g.stroke();
    // 엄지 끝 ↔ 검지 끝
    g.strokeStyle = cam.pinched ? COLOR_ACCENT : COLOR_POINT; g.lineWidth = 3;
    g.beginPath(); g.moveTo(D[4].x, D[4].y); g.lineTo(D[8].x, D[8].y); g.stroke();
    [4, 8].forEach(i => { g.fillStyle = cam.pinched ? COLOR_ACCENT : COLOR_POINT; g.beginPath(); g.arc(D[i].x, D[i].y, 4, 0, Math.PI * 2); g.fill(); });
  }
  // 글자
  const lines = [cam.why ? `▶ ${cam.why}` : (cam.loading ? '▶ 손 인식 준비 중…' : '')];
  camEl.dbgText.textContent = lines.filter(Boolean).join('\n');
}
function camSync() {
  if (camEl.btn) {
    camEl.btn.textContent = cam.starting ? 'CAM …' : cam.on ? 'CAM OFF' : 'CAM ON';
    camEl.btn.setAttribute('aria-pressed', String(cam.on));
    camEl.btn.disabled = cam.starting;
  }
  camStatus(performance.now());
}
// 안내 글자: 지금 손 상태에 맞춰 '이렇게 하면 돼요'를 그때그때 보여 줘요 (왼쪽 아래 웹캠 화면 아래쪽)
function camGuide(now) {
  if (cam.starting) return '카메라 켜는 중…';
  if (cam.loading) return '손 인식 준비 중…';
  const seen = cam.raw && now - cam.seen < CAMCFG.LOST_GRACE;
  if (!seen) return '카메라 앞에 손을 올려 주세요';
  const st = cam.state;
  if (st === 'move') {
    if (dip.active) return '왁스에 담그는 중 — 잠깐 기다리면 골고루 코팅돼요 · 손가락을 벌리면 놓아요';
    const nearPot = S && Math.hypot(S.pos.x - POT.x, S.pos.z - POT.z) < POT_OUT + S.horiz + 0.3;
    return nearPot ? '왁스통 위에서 손을 내리면 담가져요' : '손을 움직이면 따라와요 · 올리면 들리고 내리면 앉아요 · 벌리면 놓아요';
  }
  if (st === 'pinch') return '집었어요! 그대로 손을 움직여 옮겨 보세요';
  if (st === 'release') return '';
  if (st === 'touch') {
    if (pointer && pointer.hard) return '꾹 대고 있거나 쓸어내리면 왁스가 깨져요';
    return '빠르게 움직이면 돌아가요 · 엄지와 검지를 모으면 집혀요';
  }
  if (cam.swiping) return '돌리는 중 — 멈추면 천천히 멈춰요';
  if (cam.btn) return '버튼을 누르는 중… 잠깐만 대고 있어요';
  if (cam.pinched) return '슬랑이 위에서 엄지와 검지를 모아야 집혀요';
  if (!cam.ext) return '검지를 펴면 슬랑이를 만질 수 있어요';
  if (cam.overSlangi || cam.hoverT) {
    const hard = cam.tip && (() => { const h = camHit(cam.tip); return h && triHard(S, h.tri); })();
    return hard ? '대고 꾹 누르면 굳은 왁스가 깨져요 · 휙 휘두르면 돌아가요' : '그대로 대면 눌러져요 · 휙 휘두르면 돌아가요';
  }
  return '검지를 슬랑이에 대거나, 슬랑이 앞에서 휙 휘두르면 돌아가요';
}
// 지금 하고 있는 조작 이름 (웹캠 화면 왼쪽 위에 떠요)
function camOp(now) {
  if (cam.starting || cam.loading) return '준비 중';
  const seen = cam.raw && now - cam.seen < CAMCFG.LOST_GRACE;
  if (!seen) return '손 찾는 중';
  const st = cam.state;
  if (st === 'move') return dip.active ? '담그기' : '옮기기';
  if (st === 'pinch') return '집기';
  if (st === 'release') return '놓기';
  if (st === 'touch') {
    if (pointer && pointer.mode === 'rotate') return '돌리기';
    if (pointer && pointer.mode === 'peel') return '벗기기';
    if (pointer && (pointer.hard || pointer.scraped)) return '깨기';
    return '누르기';
  }
  if (cam.swiping) return '돌리기';
  if (cam.btn) return '버튼 누르기';
  if (cam.pinched) return '모은 손';
  return '기본';
}
function camStatus(now) {
  if (!camEl.stat) return;
  const show = cam.on || cam.starting;
  if (camEl.box) camEl.box.hidden = !show;   // 왼쪽 아래 웹캠 화면: 카메라를 켰을 때만 보여요
  const t = show ? camGuide(now) : '';
  if (t !== camEl.stat.textContent) camEl.stat.textContent = t;
  camEl.stat.hidden = !t;
  if (camEl.op) {
    const o = show ? camOp(now) : '';
    if (o !== camEl.op.textContent) { camEl.op.textContent = o; camEl.op.classList.remove('is-pop'); void camEl.op.offsetWidth; camEl.op.classList.add('is-pop'); }   // 바뀔 때 살짝 통 튀어요
    camEl.op.classList.toggle('is-active', ['move', 'pinch', 'touch'].includes(cam.state) || !!cam.swiping);
  }
  if (cam.on) {
    const seen = now - cam.seen < CAMCFG.LOST_GRACE;
    const lost = !seen && now - Math.max(cam.seen, cam.onSince) > 4000;
    if (lost && !cam.lostShown) { cam.lostShown = true; showHint('손이 보이지 않아요. 마우스 · 터치로도 그대로 놀 수 있어요.'); }
    if (seen) cam.lostShown = false;
  }
}
function setupCam() {
  if (!camEl.btn) return;
  camEl.btn.addEventListener('click', () => { ensureAudio(); if (cam.on) camStop(); else camStart(); });
  window.addEventListener('pagehide', () => { if (cam.on) camStop(); });
  camSync();
}
// 매 순간 (15번 구역에서 불러요)
function camFrame(now) {
  if (!cam.on) return;
  camDetect(now);
  // 손 인식이 아예 멈췄을 때(영상 끊김 등)도 터치 · 집기를 부드럽게 풀어요
  if (cam.state !== 'idle' && cam.state !== 'release' && now - cam.seen > CAMCFG.LOST_GRACE * 2) { camEndTouch(true); camEndGrab(false); }
  camDraw(now);
  const key = cam.state + (cam.swiping ? 's' : '') + (pointer ? pointer.mode : '');
  if (key !== cam.lastKey || now - (cam.lastStat || 0) > 250) { cam.lastKey = key; cam.lastStat = now; camStatus(now); }
}
// 테스트용: 손 마디 21개 좌표(웹캠 화면 기준 0~1)를 직접 넣어 볼 수 있어요
window.SLANGI_CAM = { feed: lm => camFeed(lm, performance.now()), state: cam };


/* ---------- 18. 시작 ---------- */
(function start() {
  try { setupStage(); }
  catch (e) { $('#slFallback').hidden = false; return; }
  setupCrumbs();
  layoutStage();
  makePot();
  state.preset = true;            // 처음엔 투명하고 묽은 버터 슬랑이
  defaultsFor(START_PRESET);
  setupPanel();
  setType('butter');
  syncPanel();
  // 소리는 처음 누르는 순간부터 낼 수 있어요 (브라우저 규칙)
  document.addEventListener('pointerdown', ensureAudio, true);
  document.addEventListener('keydown', ensureAudio, true);
  $('#btnSound').addEventListener('click', () => { ensureAudio(); setSound(!SND.on); });
  setupCam();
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
  if (start) start.addEventListener('click', e => { if (e.target.closest('[data-mode]')) setTimeout(() => showHint('슬랑이를 꾹 누른 채 끌어서 오른쪽 뒤 왁스통에 담가 보세요.'), 300); });
  else showHint('슬랑이를 꾹 누른 채 끌어서 오른쪽 뒤 왁스통에 담가 보세요.');
})();
