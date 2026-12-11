/* =============================================================
   NO MORE STRESS — 3D 슬라임 만지기 (game/game-slime.html 전용)
   -------------------------------------------------------------
   Three.js(3D 그림 라이브러리)로 실제 3D 슬라임을 그리고,
   마우스·터치로 누르고 늘리고 접고 자를 수 있게 해요.
   캠을 켜면 웹캠 영상 위 가상 테이블에 슬라임을 놓고 실제 손으로 만져요 (20번 구역).

   목차
   1. 기본값 · 목록  ← 기본 색, 질감 등은 여기서 고쳐요
   2. 작은 도우미 함수
   3. 3D 무대 준비 (화면 · 카메라 · 조명 · 바닥 그림자)
   4. 슬라임 모양 (둥근 · 납작 · 늘어진)
   5. 슬라임 색 그림 (색 모드 · 이미지 입히기 · 색 번짐)
   6. 슬라임 재질 (질감 · 광택 · 투명도)
   7. 슬라임 한 덩어리 만들기
   8. 변형 계산 (누르기 · 늘리기 · 접기 · 자르기 · 도장 · 바풍)
   9. 기포 · 바풍 · 터지는 효과
   10. 반짝이 입자 · 재료 뿌리기 (글리터 · 비즈 · 파우더)
   11. 파츠 (작은 3D 장식)
   12. 이미지 올리기
   13. 마우스 · 터치 조작 (도구 없이, 움직이는 방법에 따라 알아서 반응)
   14. 슬라임 합치기 (메타볼로 하나의 덩어리가 되기 · 색 마블링)
   15. 꾸미기 패널 연결
   16. 저장 · 불러오기 · 이미지 저장 · 전체 화면 · 초기화
   17. 매 순간 그리기 (움직임 계산 + 화면 그리기)
   18. 게임 결과 모으기 (나중에 CHART 저장용)
   19. ASMR 소리 (질감 · 퍼진 정도마다 다른 소리)
   20. 웹캠 AR 모드 (실제 손 + 가상 테이블 + 3D 슬라임)
   21. 시작
   ============================================================= */


/* ---------- 1. 기본값 · 목록 ---------- */

// 처음 슬라임 꾸미기 값 (꾸미기 초기화도 이 값으로 돌아가요)
const SLIME_DEFAULT = {
  colorMode: 'solid',                          // solid 단색 / duo 색 조합 / gradient / rainbow / marble
  colors: ['#ACA0CC', '#BDF162', '#F6C5D8'],   // 색 1 · 2 · 3
  texture: 'jelly',                            // clear / jelly / butter / fluffy / glitter
  opacity: 72,                                 // 투명한 정도 0(불투명) ~ 100(투명)
  gloss: 'wet',                                // matte 무광 / gloss 유광 / wet 물광 / holo 홀로그램
  shine: 70,                                   // 빛 반사 0 ~ 100
  size: 100,                                   // 크기 60 ~ 140
  visc: 15,                                    // 점도 0(묽게: 낮고 넓게 흘러내림) ~ 50(납작) ~ 100(되직하게: 둥글고 통통)
  imgs: [],                                    // 슬라임에 입힌 이미지 (주소 목록)
  imgWrap: 'front',                            // front 앞면 / wrap 전체 감싸기
  imgAlpha: 85                                 // 이미지 진하기
};

// "슬라임 하나 더 만들기"로 생기는 두 번째 슬라임의 색·질감
const SECOND_SLIME = { colors: ['#BDF162', '#FFFFFF', '#ACA0CC'], texture: 'butter', opacity: 0, gloss: 'gloss', size: 78 };

// 질감을 고르면 자동으로 맞춰지는 투명도
const TEXTURE_OPACITY = { clear: 95, jelly: 72, butter: 0, fluffy: 0, glitter: 72 };

// 만지는 법 안내 (도구 없이 움직임에 따라 알아서 반응해요 — 13번 구역)
const GESTURE_HINT = '톡 · 꾹 누르고, 문지르고, 당겨 보세요. 가장자리를 잡고 가운데 쪽으로 덮으면 반으로 딱 접혀 합쳐져요. 가운데를 잡고 위로 천천히 끌어올리면 바풍! 바풍을 누르면 펑.';
// 캠 모드 안내 (짧게 — 아래 손으로 만지는 법 목록도 함께 보여요)
const CAM_HINT = '손을 테이블 위로 올려 보세요. 검지로 콕 누르고, 엄지와 검지로 집어 옮겨요.';
const ACTION_HINTS = {
  press: '꾹 누르는 중', hold: '넓게 퍼지는 중', rub: '문지르는 중', stretch: '쭈욱 늘리는 중', fold: '반으로 접는 중 — 놓으면 위아래가 딱 포개져 한 덩어리가 돼요', bapung: '바풍 부푸는 중 — 위로 끌어올릴수록 커져요 · 놓으면 그대로, 누르면 펑',
  cut: '자르는 중 — 슬라임을 가로질러 그어요', move: '옮기는 중 — 다른 슬라임에 닿으면 합쳐져요'
};

// 중력 · 점성 (숫자를 키우면 더 무겁고 끈적하게)
const GRAVITY = {
  sag: 0.3,          // 늘어난 가닥이 처지는 정도
  flowK: 1.3,        // 접혀 합쳐진 덩어리가 다시 퍼지는 빠르기 (작을수록 천천히 흘러내려요)
  flowDamp: 2.3,
  flowHold: 0,       // 접혀 합쳐진 뒤 퍼지기 시작할 때까지 기다리는 시간(초)
  joinTime: 0.3,     // 딱 포개진 두 겹이 한 덩어리로 합쳐지는 데 걸리는 시간(초)
  backK: 12,         // 누르거나 늘렸다 놓은 뒤 돌아오는 빠르기 (작을수록 묵직하고 느리게)
  backDamp: 6.5
};

const SAVE_KEY = 'nms:slimeSaves';   // 저장 목록 (이 브라우저에만 저장돼요)
const SAVE_MAX = 6;                  // 최대 저장 개수


/* ---------- 2. 작은 도우미 함수 ---------- */
// 3D 라이브러리를 못 불러왔으면 안내만 하고 멈춰요
if (typeof THREE === 'undefined') {
  document.getElementById('slimeLoading').textContent = '3D 그림 도구를 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.';
  throw new Error('THREE.js 를 불러오지 못했어요');
}
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const clone = obj => JSON.parse(JSON.stringify(obj));
// 두 값 중 작은 쪽을 부드럽게 고르기 (바닥 모서리를 둥글게)
function softMin(a, b, k) { const m = Math.min(a, b); return m - k * Math.log(1 + Math.exp(-Math.abs(a - b) / k)); }
// '#aabbcc' → [r, g, b] (0~255)
function hexToRgb(hex) {
  const h = String(hex).replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex(r, g, b) { return '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join(''); }
function mixHex(a, b, t) { const A = hexToRgb(a), B = hexToRgb(b); return rgbToHex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)); }

// 스프링(용수철): 값이 목표를 향해 탄력 있게 따라가요
function spring(v = 0) { return { v, t: v, vel: 0 }; }
function stepSpring(s, k, c, dt) {
  s.vel += (k * (s.t - s.v) - c * s.vel) * dt;
  s.v += s.vel * dt;
}
const isResting = s => Math.abs(s.vel) < 1e-4 && Math.abs(s.t - s.v) < 1e-4;

function cssVar(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return /^#[0-9a-f]{3,6}$/i.test(v) ? v : fallback;
}


/* ---------- 3. 3D 무대 준비 ---------- */
const stage = $('#slimeStage');
const canvasBox = $('#slimeCanvas');
const isSmallScreen = Math.min(window.innerWidth, window.innerHeight) < 700 || matchMedia('(pointer: coarse)').matches;
const SEG_W = isSmallScreen ? 104 : 144;   // 슬라임 표면을 이루는 점 개수 (많을수록 매끈, 대신 무거워요)
const SEG_H = isSmallScreen ? 78 : 108;

let renderer, scene, camera, envMap, groundShadow, contactTex;
const COLOR_BG = cssVar('--c-bg', '#F2F0E8');
const COLOR_TEXT = cssVar('--c-text', '#3A3345');
const SHADOW_BLEND = { transparent: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
let pixelRatio = Math.min(window.devicePixelRatio || 1, isSmallScreen ? 1.5 : 1.75);

function setupStage() {
  THREE.ColorManagement.legacyMode = false;   // 색을 정확하게 계산

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false });   // alpha: 캠 모드에서 뒤의 웹캠 영상이 보이게
  renderer.setPixelRatio(pixelRatio);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  canvasBox.appendChild(renderer.domElement);

  scene = new THREE.Scene();
  scene.background = new THREE.Color(COLOR_BG);   // 페이지 배경색과 똑같이

  camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  // 3-1. 스튜디오 조명 (제품 사진처럼 부드러운 반사광을 만드는 가상의 방)
  envMap = makeStudioEnv();
  scene.environment = envMap;

  const key = new THREE.DirectionalLight(0xffffff, 1.1);
  key.position.set(2.2, 6, 3.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -4; key.shadow.camera.right = 4;
  key.shadow.camera.top = 4; key.shadow.camera.bottom = -4;
  key.shadow.camera.near = 1; key.shadow.camera.far = 14;
  key.shadow.radius = 6;
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.02;
  scene.add(key);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xe8e2d8, 0.35));

  // 3-2. 바닥 (그림자만 보이는 투명 바닥)
  // (투명 슬라임 너머로 그림자가 비쳐 보이도록 "불투명 순서"에 그려요)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40),
    new THREE.ShadowMaterial(Object.assign({ color: new THREE.Color(COLOR_TEXT), opacity: 0.2 }, SHADOW_BLEND)));
  ground.renderOrder = -2;
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // 3-3. 닿는 곳의 진한 그림자 (슬라임 바로 아래)
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(0,0,0,0.55)');
  grd.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  contactTex = new THREE.CanvasTexture(c);
}

// 가상의 스튜디오: 어두운 방 + 밝은 조명판 여러 개 → 슬라임 표면에 예쁜 하이라이트가 맺혀요
function makeStudioEnv() {
  const env = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(12, 8, 12),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.42, 0.41, 0.4), side: THREE.BackSide }));
  room.position.y = 2;
  env.add(room);
  const panel = (w, h, x, y, z, power, lookY = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    m.material.color.setScalar(power);
    m.position.set(x, y, z);
    m.lookAt(0, lookY, 0);
    env.add(m);
  };
  panel(5, 3, 0, 5.8, 1, 5);        // 위 큰 소프트박스
  panel(1.2, 5, -5.5, 2, 1.5, 4);   // 왼쪽 길쭉한 조명
  panel(2.4, 2.4, 5, 2.5, 2.5, 3);  // 오른쪽 조명
  panel(3, 1.2, 0, 1.2, 5.8, 1.6);  // 앞쪽 은은한 조명
  panel(4, 2, 0, 2, -5.8, 1.2);     // 뒤쪽 테두리 빛
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(env, 0.035).texture;
  pm.dispose();
  return tex;
}

// 화면 크기에 맞추기
let camDist = 7.4, camDistTarget = 7.4;
function resizeStage() {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  updateCameraTarget();
  if (typeof resizeLayer === 'function') resizeLayer();
}
function updateCameraTarget() {
  const two = slimes.length > 1;
  // 화면이 좁으면(세로로 긴 휴대폰) 슬라임이 잘리지 않을 만큼만 물러나요
  // 세로로 긴 화면에서는 지금 슬라임 폭(묽으면 넓어요)에 맞춰요
  const wide = !two && camera.aspect < 1 && slimes[0] ? Math.max(1.55, slimes[0].footR * slimes[0].worldScale() * 1.08) : 1.55;
  const halfWidth = two ? 2.9 : wide;
  const need = halfWidth / (Math.tan(camera.fov / 2 * Math.PI / 180) * camera.aspect);
  camDistTarget = Math.max(two ? 8.4 : 7.4, need);
}
function placeCamera() {
  const ar = typeof AR !== 'undefined' && AR.on;
  // 캠 모드는 조금 더 낮은 눈높이에서 봐요 → 테이블이 화면 아래쪽에 놓이고 웹캠 영상이 넓게 보여요
  const dir = new THREE.Vector3(0, ar ? 0.24 : 0.38, 1).normalize();
  const zoom = ar ? AR.zoom : 1, lift = ar ? AR.lift : 0;       // 캠 화면에 맞추기 (20번 구역)
  camera.position.copy(dir.multiplyScalar(camDist / zoom));
  camera.position.y += 0.35 + lift;
  camera.lookAt(0, 0.42 + lift, 0);
}


/* ---------- 4. 슬라임 모양 ----------
   단위 구(공 모양)의 방향 s 에 대해 "얼마나 멀리까지 슬라임인지(R)"를 정해요.
   a·b·c = 가로 · 높이 · 깊이, floor = 바닥 높이, lobe = 울퉁불퉁하게 늘어진 정도 */
const SHAPES = {
  round: { a: 1.08, b: 0.86, c: 1.05, floor: -0.44, lobe: 0 },
  flat:  { a: 1.42, b: 0.6,  c: 1.36, floor: -0.2,  lobe: 0.04 },
  free:  { a: 1.6,  b: 0.62, c: 1.05, floor: -0.22, lobe: 0.14 }
};
// 점도(0 ~ 100)에 맞는 모양 값: 0 = free(묽게) · 50 = flat · 100 = round(되직하게), 그 사이는 섞어요
const VISC_FROM_SHAPE = { free: 0, flat: 50, round: 100 };   // 예전 저장(모양 버튼)을 점도로 바꿀 때
function viscOf(st) {
  if (st.visc == null) st.visc = VISC_FROM_SHAPE[st.shape] ?? SLIME_DEFAULT.visc;
  return clamp(+st.visc, 0, 100);
}
function shapeParams(visc) {
  const v = clamp(visc, 0, 100) / 50, A = v < 1 ? SHAPES.free : SHAPES.flat, B = v < 1 ? SHAPES.flat : SHAPES.round, t = v < 1 ? v : v - 1;
  const o = {};
  for (const k of ['a', 'b', 'c', 'floor', 'lobe']) o[k] = A[k] + (B[k] - A[k]) * t;
  return o;
}
// 묽을수록 빨리 퍼지고 눌린 자국도 빨리 돌아와요 (1 = 보통)
function viscFlow(s) { return lerp(1.7, 0.6, viscOf(s.settings) / 100); }
function shapeRadius(P, seed, x, y, z) {
  let r = 1 / Math.sqrt((x / P.a) ** 2 + (y / P.b) ** 2 + (z / P.c) ** 2);
  // 완벽한 공처럼 보이지 않게 살짝 울퉁불퉁
  r *= 1 + 0.035 * Math.sin(2.1 * x + seed) * Math.sin(1.7 * z + seed * 1.3) + 0.025 * Math.sin(3 * y + seed * 0.7 + x * 2);
  if (P.lobe) {
    const phi = Math.atan2(z, x);
    r *= 1 + P.lobe * (0.55 * Math.sin(2 * phi + seed) + 0.45 * Math.sin(3 * phi + seed * 2.1)) * (1 - y * y);
  }
  // 바닥은 평평하게 (부드러운 모서리)
  if (y < -0.001) r = softMin(r, P.floor / y, 0.07);
  return r;
}


/* ---------- 5. 슬라임 색 그림 ----------
   슬라임 표면에 입혀지는 그림(1024×512)을 직접 그려요.
   이 그림이 슬라임과 함께 늘어나고 찌그러져서, 이미지도 같이 변형돼요. */
const TEX_W = 1024, TEX_H = 512;
const imageCache = new Map();   // 이미지 주소 → 불러온 이미지

function loadImage(src) {
  if (imageCache.has(src)) return imageCache.get(src);
  const img = new Image();
  const p = new Promise(res => { img.onload = () => res(img); img.onerror = () => res(null); });
  img.src = src;
  const entry = { img, ready: p };
  imageCache.set(src, entry);
  return entry;
}

// 색 모드에 따라 바탕색 그리기
function paintBase(ctx, st, seed) {
  if (st.colorMode === 'solid') { ctx.fillStyle = st.colors[0]; ctx.fillRect(0, 0, TEX_W, TEX_H); return; }
  const img = ctx.createImageData(TEX_W, TEX_H);
  const d = img.data;
  const cols = st.colors.map(hexToRgb);
  const pick = (t) => {   // 0~1 사이 값 → 색 3개 사이를 부드럽게
    const n = cols.length;
    const x = clamp(t, 0, 0.9999) * (n - 1);
    const i = Math.floor(x), f = x - i;
    const A = cols[i], B = cols[Math.min(n - 1, i + 1)];
    return [lerp(A[0], B[0], f), lerp(A[1], B[1], f), lerp(A[2], B[2], f)];
  };
  const TAU = Math.PI * 2;
  for (let y = 0; y < TEX_H; y++) {
    const v = y / TEX_H;
    for (let x = 0; x < TEX_W; x++) {
      const u = x / TEX_W;
      let c;
      if (st.colorMode === 'solid') {
        c = cols[0];
      } else if (st.colorMode === 'duo') {
        // 비스듬한 띠 모양으로 색이 번갈아 (끝부분은 부드럽게)
        const t = (u * 3 + v * 1.4 + 0.08 * Math.sin(TAU * u * 2 + v * 5)) % 1;
        const band = t * 3, i = Math.floor(band) % 3, f = band - Math.floor(band);
        const A = cols[i], B = cols[(i + 1) % 3], w = smoothstep(0.82, 1, f);
        c = [lerp(A[0], B[0], w), lerp(A[1], B[1], w), lerp(A[2], B[2], w)];
      } else if (st.colorMode === 'gradient') {
        c = pick(smoothstep(0.08, 0.92, v));
      } else if (st.colorMode === 'rainbow') {
        const hue = (u * 720 + v * 50 + seed * 30) % 360;
        c = hslToRgb(hue, 0.62, 0.72);
      } else {
        // 마블링: 물결치는 줄무늬를 여러 번 비틀어요 (가로로 이어지게 2π 배수만 사용)
        const w1 = Math.sin(TAU * u * 2 + 2.6 * Math.sin(TAU * u + v * 7 + seed) + 1.8 * Math.sin(v * 11 + TAU * u * 3 + seed));
        const w2 = Math.sin(TAU * u * 3 + v * 9 + 2.2 * w1 + seed * 2);
        const t = 0.5 + 0.5 * Math.sin(w1 * 2.2 + w2 * 1.4);
        const vein = Math.pow(Math.abs(w2), 10);
        c = pick(t);
        const V = cols[cols.length - 1];
        c = [lerp(c[0], V[0], vein * 0.8), lerp(c[1], V[1], vein * 0.8), lerp(c[2], V[2], vein * 0.8)];
      }
      const k = (y * TEX_W + x) * 4;
      d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}
function hslToRgb(h, s, l) {
  const k = n => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

// 바탕색 + 질감 느낌 + 이미지까지 모두 다시 그리기
function composeTexture(slime) {
  slime.mixState = null;   // 색을 새로 고르면 합쳐서 섞던 색 그림은 끝 (14-4)
  const st = slime.settings;
  const ctx = slime.ctx;
  paintBase(ctx, st, slime.seed);
  if (st.texture === 'clear') { ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(0, 0, TEX_W, TEX_H); }
  if (st.texture === 'fluffy') { ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(0, 0, TEX_W, TEX_H); }

  // 입힌 이미지
  const n = st.imgs.length;
  let waiting = false;
  ctx.save();
  ctx.globalAlpha = st.imgAlpha / 100;
  st.imgs.forEach((src, i) => {
    const e = loadImage(src);
    if (!e.img.complete) { waiting = true; return; }
    if (!e.img.naturalWidth) return;   // 깨진 이미지는 건너뛰기
    const iw = e.img.naturalWidth, ih = e.img.naturalHeight;
    if (st.imgWrap === 'wrap') {
      // 전체 감싸기: 가로로 두 번 이어 붙여 늘어짐을 줄여요
      const offset = (i / Math.max(1, n)) * TEX_W * 0.5;
      for (let k = -1; k < 2; k++) ctx.drawImage(e.img, k * TEX_W / 2 + offset, 0, TEX_W / 2, TEX_H);
    } else {
      // 앞면: 카메라 쪽(가로 1/4 지점)을 중심으로
      const h = TEX_H * 0.5, w = clamp(h * iw / ih, h * 0.5, h * 1.6);
      const cx = TEX_W * (0.25 + (i - (n - 1) / 2) * 0.17);
      ctx.drawImage(e.img, cx - w / 2, TEX_H * 0.42 - h / 2, w, h);
    }
  });
  ctx.restore();
  if (waiting) Promise.all(st.imgs.map(s => loadImage(s).ready)).then(() => composeTexture(slime));

  slime.texDirty = true;
}

// 색 번짐: 손가락이 지나간 방향으로 물감처럼 끌려가요
const smudgeTmp = document.createElement('canvas');
smudgeTmp.width = smudgeTmp.height = 96;
const smudgeCtx = smudgeTmp.getContext('2d');
function smudge(slime, fromUV, toUV, strength = 0.55) {
  const R = 30;
  const fx = fromUV.x * TEX_W, fy = (1 - fromUV.y) * TEX_H;
  const tx = toUV.x * TEX_W, ty = (1 - toUV.y) * TEX_H;
  if (Math.abs(fx - tx) > TEX_W * 0.3) return;   // 그림 이음새를 넘어가는 경우는 건너뛰기
  smudgeCtx.clearRect(0, 0, 96, 96);
  smudgeCtx.drawImage(slime.canvas, fx - R, fy - R, R * 2, R * 2, 0, 0, R * 2, R * 2);
  const ctx = slime.ctx;
  ctx.save();
  ctx.beginPath();
  ctx.arc(tx, ty, R * 0.9, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = strength;
  ctx.drawImage(smudgeTmp, 0, 0, R * 2, R * 2, tx - R, ty - R, R * 2, R * 2);
  ctx.restore();
  slime.texDirty = true;
}
// 누를 때마다 그 자리 색이 살짝 뭉개지며 섞여요
function blurSpot(slime, uv, radius = 34) {
  const x = uv.x * TEX_W, y = (1 - uv.y) * TEX_H, R = radius;
  smudgeCtx.clearRect(0, 0, 96, 96);
  smudgeCtx.drawImage(slime.canvas, x - R, y - R, R * 2, R * 2, 0, 0, 12, 12);
  const ctx = slime.ctx;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, R * 0.85, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = 0.35;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(smudgeTmp, 0, 0, 12, 12, x - R, y - R, R * 2, R * 2);
  ctx.restore();
  slime.texDirty = true;
}


/* ---------- 6. 슬라임 재질 ---------- */
// 질감용 작은 요철 그림 (플러피 = 거품, 글리터 = 반짝 입자)
const bumpMaps = {};
function getBumpMap(kind) {
  if (bumpMaps[kind]) return bumpMaps[kind];
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#808080';
  g.fillRect(0, 0, c.width, c.height);
  if (kind === 'foam') {
    for (let i = 0; i < 7000; i++) {
      const x = Math.random() * c.width, y = Math.random() * c.height, r = rand(1.2, 3.2);
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, 'rgba(255,255,255,0.55)');
      grd.addColorStop(1, 'rgba(128,128,128,0)');
      g.fillStyle = grd;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
  } else {
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.5)';
      g.fillRect(Math.random() * c.width, Math.random() * c.height, 1.5, 1.5);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  bumpMaps[kind] = t;
  return t;
}

function applyMaterial(slime) {
  const st = slime.settings, m = slime.mat;
  const T = st.opacity / 100, S = st.shine / 100;
  const avg = hexToRgb(st.colorMode === 'solid' ? st.colors[0] : mixHex(mixHex(st.colors[0], st.colors[1], 0.5), st.colors[2], 0.33));

  // 6-1. 질감별 기본값
  const base = {
    clear:   { trans: 1,    rough: 0.05, thick: 0.7, att: 5,   sheen: 0,   bump: null,  bumpScale: 0 },
    jelly:   { trans: 1,    rough: 0.1,  thick: 0.8, att: 0.7, sheen: 0,   bump: null,  bumpScale: 0 },
    butter:  { trans: 0.45, rough: 0.45, thick: 0.8, att: 0.6, sheen: 0.3, bump: null,  bumpScale: 0 },
    fluffy:  { trans: 0.2,  rough: 0.9,  thick: 0.8, att: 0.6, sheen: 0.7,  bump: 'foam', bumpScale: 0.22 },
    glitter: { trans: 1,    rough: 0.08, thick: 0.8, att: 1.2, sheen: 0,   bump: 'sparkle', bumpScale: 0.2 }
  }[st.texture] || {};

  m.transmission = base.trans * T;
  m.thickness = base.thick;
  m.ior = 1.3;
  m.attenuationColor.set(rgbToHex(avg[0], avg[1], avg[2]));
  m.attenuationDistance = base.att;
  m.sheen = base.sheen;
  m.sheenRoughness = 0.6;
  m.sheenColor.set(mixHex(rgbToHex(avg[0], avg[1], avg[2]), '#ffffff', 0.5));
  const bump = base.bump ? getBumpMap(base.bump) : null;
  if (m.bumpMap !== bump) { m.bumpMap = bump; m.needsUpdate = true; }
  m.bumpScale = base.bumpScale;

  // 6-2. 광택
  let rough = base.rough, coat = 0, coatRough = 0.1, irid = 0;
  if (st.gloss === 'matte') { rough = Math.max(rough, 0.62); coat = 0; }
  if (st.gloss === 'gloss') { rough = Math.min(rough, 0.3); coat = 0.5; coatRough = 0.18; }
  if (st.gloss === 'wet')   { rough = Math.min(rough, 0.06); coat = 1; coatRough = 0.02; }
  if (st.gloss === 'holo')  { rough = Math.min(rough, 0.16); coat = 0.7; coatRough = 0.06; irid = 1; }
  if (st.texture === 'fluffy') coat *= 0.3;
  m.roughness = rough;
  m.clearcoat = coat * (0.35 + S * 0.65);
  m.clearcoatRoughness = coatRough;
  m.iridescence = irid;
  m.iridescenceIOR = 1.8;
  m.iridescenceThicknessRange = [120, 820];

  // 6-3. 빛 반사 세기
  m.envMapIntensity = (0.35 + S * 1.5) * (st.texture === 'butter' || st.texture === 'fluffy' ? 0.7 : 1);
  m.specularIntensity = 0.25 + S * 0.85;

  // 투명할 때는 깊이를 기록하지 않아 안쪽 기포가 비쳐 보여요
  m.depthWrite = m.transmission < 0.05;

  // 기포 · 그림자 진하기도 투명도에 맞춰
  slime.bubbleMat.opacity = 0.12 + 0.32 * T;
  slime.contact.material.opacity = 0.95 - 0.3 * m.transmission;
  slime.glitterMesh.visible = st.texture === 'glitter';
  if (slime.bapung) slime.bapung.mesh.material.color.set(bapungColor(slime));
  if (st.texture === 'glitter') colorFlakes(slime);
  slime.puff = st.texture === 'fluffy' ? 1.07 : 1;
  m.needsUpdate = true;
}


/* ---------- 7. 슬라임 한 덩어리 만들기 ---------- */
const slimes = [];
let activeSlime = null;
let slimeSeq = 0;

class Slime {
  constructor(settings) {
    this.id = ++slimeSeq;
    this.settings = clone(settings);
    this.seed = rand(0, 6);
    this.group = new THREE.Group();
    scene.add(this.group);

    // 7-1. 표면 (공 모양 점들을 슬라임 모양으로 옮겨 써요)
    this.geo = new THREE.SphereGeometry(1, SEG_W, SEG_H);
    const pos = this.geo.attributes.position;
    this.count = pos.count;
    this.unit = new Float32Array(pos.array);          // 원래 공 위의 방향
    this.rest = new Float32Array(pos.count * 3);      // 아무것도 안 했을 때 모양
    this.restN = new Float32Array(pos.count * 3);     // 그때의 표면 방향
    this.seams = findSeams(this.unit);
    this.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 6);

    // 7-2. 색 그림
    this.canvas = document.createElement('canvas');
    this.canvas.width = TEX_W; this.canvas.height = TEX_H;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: false });
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.encoding = THREE.sRGBEncoding;
    this.tex.anisotropy = 4;

    this.mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: this.tex });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.castShadow = true;
    this.mesh.userData.slime = this;
    this.group.add(this.mesh);

    // 7-3. 닿는 곳 그림자
    this.contact = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial(Object.assign({ map: contactTex, color: new THREE.Color(COLOR_TEXT), opacity: 0.6 }, SHADOW_BLEND)));
    this.contact.rotation.x = -Math.PI / 2;
    this.contact.renderOrder = -1;
    scene.add(this.contact);

    // 7-4. 움직임 상태
    this.deformers = [];
    this.dome = null;
    this.bakeR = null;             // 접혀 합쳐진 모양 (방향별 반지름). 없으면 원래 모양
    this.bakeMix = spring(0);      // 1 = 접힌 모양 → 0 = 원래 모양 (중력에 천천히 퍼지며 돌아가요)
    this.morphFrom = null;         // 합쳐지는 순간의 표면 위치 (여기서 새 모양으로 부드럽게 이어져요)
    this.morph = 0;                // 1 → 0
    this.air = spring(0);          // 바풍: 안에 든 공기방울만큼 빵빵하게 (0 ~ 1)
    this.squash = spring(0);
    this.swayX = spring(0);
    this.swayZ = spring(0);
    this.puff = 1;
    this.scaleNow = settings.size / 100;
    this.mergeScale = 1;
    this.pos = new THREE.Vector3();
    this.targetPos = new THREE.Vector3();
    this.awake = true;

    // 7-5. 기포 · 반짝이 · 재료 · 파츠
    this.bubbles = [];
    this.bubbleMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, roughness: 0, metalness: 0, transparent: true, opacity: 0.35,
      clearcoat: 1, iridescence: 0.7, iridescenceIOR: 1.4, envMapIntensity: 1.8, depthWrite: false
    });
    this.bubbleMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 14), this.bubbleMat, 90);
    this.bubbleMesh.count = 0;
    this.bubbleMesh.frustumCulled = false;
    this.bubbleMesh.renderOrder = 2;
    this.group.add(this.bubbleMesh);

    this.flakes = makeFlakeList(380, 0.92);
    this.glitterMesh = new THREE.InstancedMesh(FLAKE_GEO, makeFlakeMat(), this.flakes.length);
    this.glitterMesh.frustumCulled = false;
    this.group.add(this.glitterMesh);

    this.sprinkles = { glitter: [], bead: [], powder: [] };
    this.sprinkleMeshes = {
      glitter: new THREE.InstancedMesh(FLAKE_GEO, makeFlakeMat(), 700),
      bead: new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10),
        new THREE.MeshPhysicalMaterial({ roughness: 0.15, clearcoat: 1, iridescence: 0.5 }), 400),
      powder: new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), 900)
    };
    Object.values(this.sprinkleMeshes).forEach(m => { m.count = 0; m.frustumCulled = false; this.group.add(m); });

    this.parts = [];

    this.buildRest();
    composeTexture(this);
    applyMaterial(this);
    this.updateMesh(0);
  }

  // 아무것도 안 했을 때의 모양 계산
  buildRest() {
    const st = this.settings, u = this.unit, r = this.rest;
    this.shapeP = shapeParams(viscOf(st));          // 점도에 맞는 모양
    let top = -9, maxR = 0;
    for (let i = 0; i < this.count; i++) {
      const x = u[i * 3], y = u[i * 3 + 1], z = u[i * 3 + 2];
      const R = this.bakeR ? this.radiusAt(x, y, z, i) : shapeRadius(this.shapeP, this.seed, x, y, z);
      r[i * 3] = x * R; r[i * 3 + 1] = y * R; r[i * 3 + 2] = z * R;
      if (y * R > top) top = y * R;
      maxR = Math.max(maxR, Math.hypot(x * R, z * R));
    }
    this.floor = this.shapeP.floor;
    this.topY = top;
    this.footR = maxR;
    // 가운데에서 떨어진 거리별 윗면 높이 (접을 때 접힌 쪽이 반대쪽 윗면에 딱 포개지게 써요)
    // 표면 방향 계산
    this.geo.attributes.position.array.set(r);
    this.geo.computeVertexNormals();
    fixSeamNormals(this.geo, this.seams);
    this.restN.set(this.geo.attributes.normal.array);
    this.awake = true;
  }

  // 방향 (x, y, z) 쪽 표면까지의 거리 — 접혀 합쳐진 뒤에는 그 모양과 원래 모양 사이
  radiusAt(x, y, z, idx) {
    const R0 = shapeRadius(this.shapeP, this.seed, x, y, z);
    const m = this.bakeMix.v;
    if (!this.bakeR || m < 1e-4) return R0;
    let Rb;
    if (idx != null) Rb = this.bakeR[idx];
    else {
      // 공 모양 점 배열(가로 SEG_W · 세로 SEG_H)에서 그 방향 칸을 찾아 부드럽게 읽어요
      const v = Math.acos(clamp(y, -1, 1)) / Math.PI * SEG_H;
      let u = Math.atan2(z, -x) / (Math.PI * 2); if (u < 0) u += 1;
      u *= SEG_W;
      const iv = Math.min(SEG_H - 1, Math.floor(v)), iu = Math.min(SEG_W - 1, Math.floor(u)), fv = v - iv, fu = u - iu, W = SEG_W + 1, B = this.bakeR;
      const a = B[iv * W + iu] + (B[iv * W + iu + 1] - B[iv * W + iu]) * fu;
      const b = B[(iv + 1) * W + iu] + (B[(iv + 1) * W + iu + 1] - B[(iv + 1) * W + iu]) * fu;
      Rb = a + (b - a) * fv;
    }
    return R0 + (Rb - R0) * m;
  }

  restPoint(sx, sy, sz, depth, out) {   // 방향 s 쪽 표면(깊이 depth 만큼 안쪽)의 점
    const R = this.radiusAt(sx, sy, sz) * (1 - depth);
    out.set(sx * R, sy * R, sz * R);
    return out;
  }

  // 매 순간 표면 점들을 다시 계산
  updateMesh() {
    const pos = this.geo.attributes.position.array, r = this.rest;
    const out = TMP_OUT;
    this.prepareDeform();
    for (let i = 0; i < this.count; i++) {
      const k = i * 3;
      this.deform(r[k], r[k + 1], r[k + 2], out);
      pos[k] = out[0]; pos[k + 1] = out[1]; pos[k + 2] = out[2];
    }
    if (this.morphFrom && this.morph > 0) {
      // 접힌 모양 → 합쳐진 모양으로 부드럽게 (끊기지 않게)
      const m = this.morph * this.morph * (3 - 2 * this.morph), f = this.morphFrom, sx = this.morphDX, sz = this.morphDZ;
      const fl = this.floor;
      let topNew = fl, topMix = fl;
      for (let k = 1; k < pos.length; k += 3) topNew = Math.max(topNew, pos[k]);
      for (let k = 0; k < pos.length; k += 3) {
        pos[k] += (f[k] - sx - pos[k]) * m; pos[k + 1] += (f[k + 1] - pos[k + 1]) * m; pos[k + 2] += (f[k + 2] - sz - pos[k + 2]) * m;
        if (pos[k + 1] > topMix) topMix = pos[k + 1];
      }
      // 두 모양을 섞는 중간에 겹들이 서로 지나가며 키가 잠깐 낮아지지 않게, 높이도 부드럽게 이어요
      const want = topNew + (this.morphTop - topNew) * m;
      if (topMix - fl > 0.05) {
        const c = (want - fl) / (topMix - fl);
        for (let k = 1; k < pos.length; k += 3) pos[k] = fl + (pos[k] - fl) * c;
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.computeVertexNormals();
    fixSeamNormals(this.geo, this.seams);
  }

  worldScale() { return this.scaleNow * this.puff * this.mergeScale; }

  dispose() {
    scene.remove(this.group);
    scene.remove(this.contact);
    this.geo.dispose();
    this.mat.dispose();
    this.tex.dispose();
    this.parts.forEach(p => disposePart(p));
  }
}
const TMP_OUT = [0, 0, 0];

// 공 모양 점들 중 같은 자리에 겹친 점(이음새) 찾기 → 표면이 갈라져 보이지 않게
function findSeams(arr) {
  const map = new Map();
  for (let i = 0; i < arr.length / 3; i++) {
    const key = Math.round(arr[i * 3] * 1e4) + ',' + Math.round(arr[i * 3 + 1] * 1e4) + ',' + Math.round(arr[i * 3 + 2] * 1e4);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(i);
  }
  return Array.from(map.values()).filter(g => g.length > 1);
}
function fixSeamNormals(geo, seams) {
  const n = geo.attributes.normal.array;
  for (const g of seams) {
    let x = 0, y = 0, z = 0;
    for (const i of g) { x += n[i * 3]; y += n[i * 3 + 1]; z += n[i * 3 + 2]; }
    const l = Math.hypot(x, y, z) || 1;
    x /= l; y /= l; z /= l;
    for (const i of g) { n[i * 3] = x; n[i * 3 + 1] = y; n[i * 3 + 2] = z; }
  }
  geo.attributes.normal.needsUpdate = true;
}


/* ---------- 8. 변형 계산 ----------
   "원래 모양의 한 점"을 넣으면 "지금 변형된 위치"를 돌려줘요.
   표면뿐 아니라 안쪽 파츠·기포·반짝이도 같은 계산을 써서, 슬라임과 함께 움직여요.

   변형 종류 (deformer)
   - press   : 누르기 (움푹 + 주변이 살짝 부풀어 올라요)
   - stretch : 늘리기 (잡은 곳 주변이 끌려와요, 빠를수록 얇게)
   - stamp   : 도장 무늬
   - dome    : 바풍 (풍선처럼 부풀어요)
   - cut     : 자르기 (홈이 파이고 양쪽이 벌어졌다가 다시 붙어요)
   - fold    : 접기 (한쪽이 반대쪽 윗면 위로 딱 포개지고 → 두 겹이 한 덩어리로 천천히 퍼져요)
   순서: 누르기 · 도장 · 바풍 → 접기 → 늘리기 · 자르기
   (늘리기 · 자르기는 지금 보이는 모양 기준이라 접힌 뒤에도 손 방향 그대로 움직여요) */
Slime.prototype.prepareDeform = function () {
  this._sq = this.squash.v;
  this._air = Math.max(0, this.air.v);
  this._H = Math.max(0.3, this.topY - this.floor);
};

Slime.prototype.deform = function (x, y, z, out) {
  let dx = 0, dy = 0, dz = 0;
  const list = this.deformers;
  for (let i = 0; i < list.length; i++) {
    const d = list[i];
    if (d.type === 'fold' || d.type === 'stretch' || d.type === 'cut') continue;
    const ex = x - d.c.x, ey = y - d.c.y, ez = z - d.c.z;
    const d2 = ex * ex + ey * ey + ez * ez;

    if (d.type === 'press') {
      const r2 = d.r * d.r;
      if (d2 > r2 * 9) continue;
      const f = Math.exp(-d2 / r2), depth = d.amp.v;
      dx -= d.n.x * depth * f; dy -= d.n.y * depth * f; dz -= d.n.z * depth * f;
      // 주변 부풀기 (눌린 만큼 옆으로 밀려나요)
      const dn = ex * d.n.x + ey * d.n.y + ez * d.n.z;
      const px = ex - d.n.x * dn, py = ey - d.n.y * dn, pz = ez - d.n.z * dn;
      const pl = Math.sqrt(px * px + py * py + pz * pz);
      if (pl > 1e-4) {
        const b = depth * 0.5 * (pl / d.r) * f;
        dx += px / pl * b; dy += py / pl * b; dz += pz / pl * b;
      }
    } else if (d.type === 'stamp') {
      const R = d.size;
      if (d2 > R * R * 3) continue;
      const dn = ex * d.n.x + ey * d.n.y + ez * d.n.z;
      const lx = (ex * d.t1.x + ey * d.t1.y + ez * d.t1.z) / R;
      const ly = (ex * d.t2.x + ey * d.t2.y + ez * d.t2.z) / R;
      const m = stampMask(d.shape, lx, ly) * Math.exp(-dn * dn / 0.04);
      if (m <= 0) continue;
      dx -= d.n.x * d.amp.v * m; dy -= d.n.y * d.amp.v * m; dz -= d.n.z * d.amp.v * m;
    } else if (d.type === 'dome') {
      const dist = Math.sqrt(d2), t = dist / d.r;
      if (t >= 1) continue;
      if (d.bapung) {
        // 바풍: 풍선처럼 꼭대기는 둥글게 솟고, 옆구리도 바깥으로 볼록하게
        const up = Math.sqrt(1 - t * t) * (1 - smoothstep(0.7, 1, t) * 0.85) * d.amp.v;   // 밑동은 부드럽게 이어지게
        const dn = ex * d.n.x + ey * d.n.y + ez * d.n.z;
        const lx = ex - d.n.x * dn, ly = ey - d.n.y * dn, lz = ez - d.n.z * dn, ll = Math.sqrt(lx * lx + ly * ly + lz * lz) || 1;
        const side = Math.sin(Math.PI * t) * 0.12 * d.amp.v;
        dx += d.n.x * up + lx / ll * side; dy += d.n.y * up + ly / ll * side; dz += d.n.z * up + lz / ll * side;
      } else if (d.soft) {
        const f = (1 - t * t) * (1 - t * t) * d.amp.v;   // 가장자리가 매끈하게 이어지는 둔덕
        dx += d.n.x * f; dy += d.n.y * f; dz += d.n.z * f;
      } else {
        const f = Math.pow(1 - t * t, 0.75) * d.amp.v;
        dx += d.n.x * f; dy += d.n.y * f; dz += d.n.z * f;
      }
    }
  }
  let px = x + dx, py = y + dy, pz = z + dz;

  // 바닥 아래로는 못 내려가요 → 대신 옆으로 퍼져요
  const fl = this.floor;
  if (py < fl) {
    const ex = fl - py, rl = Math.hypot(px, pz) || 1;
    py = fl;
    px += px / rl * ex * 0.6; pz += pz / rl * ex * 0.6;
  }

  // 접기 (접은 순서대로): 접히는 선은 접기 시작할 때 슬라임 한가운데를 지나요
  //  ① 접히는 쪽(a < 0)이 둥글게 말려 올라가 → 반대쪽 윗면에 딱 포개져 합쳐져요 (amp: 0 → π)
  //  ② 딱 포개지면 그 모양이 슬라임의 새 모양이 되고(17번 구역 bakeFold), 중력에 천천히 원래 모양으로 퍼져요
  for (let i = 0; i < list.length; i++) {
    const d = list[i];
    if (d.type !== 'fold') continue;
    const th = d.amp.v, ux = d.u.x, uz = d.u.z;
    if (th < 0.01) continue;
    const a0 = (px - d.h.x) * ux + (pz - d.h.z) * uz;          // 접히는 선에서의 거리 (음수 = 접히는 쪽)
    if (a0 < 0 && th > 0.01) {
      const al = -a0, T0 = foldTop(d, px, pz);                 // 이 자리의 윗면 높이 (접기 시작할 때 잰 값)
      const dd = Math.max(0, T0 - py);                         // 윗면에서 얼마나 깊은지
      const k = th / Math.PI;
      const BEND = 0.42 - 0.12 * k;                            // 둥글게 말리는 구간 (끝까지 접으면 짧아져요)
      const rho = BEND / th, R = rho + dd, cy = T0 + rho;
      let na, ny;
      if (al <= BEND) {
        const phi = al / rho;
        na = -R * Math.sin(phi); ny = cy - R * Math.cos(phi);
      } else {
        na = -R * Math.sin(th) - Math.cos(th) * (al - BEND);
        ny = cy - R * Math.cos(th) + Math.sin(th) * (al - BEND);
      }
      px += ux * (na - a0); pz += uz * (na - a0); py = ny;
      // 끝까지 접히면 둥근 접힌 자리 너머는 넘어온 자리의 윗면에 딱 얹혀요 (뜨거나 파고들지 않게)
      if (al > BEND) py += k * k * smoothstep(BEND, BEND + 0.35, al) * (foldTop(d, px, pz) - T0 - 2 * rho);
    }
  }

  // 늘리기 · 자르기 (지금 보이는 모양 기준)
  dx = 0; dy = 0; dz = 0;
  for (let i = 0; i < list.length; i++) {
    const d = list[i];
    if (d.type !== 'stretch' && d.type !== 'cut') continue;
    const x = px, y = py, z = pz;
    const ex = x - d.c.x, ey = y - d.c.y, ez = z - d.c.z;
    const d2 = ex * ex + ey * ey + ez * ez;
    if (d.type === 'stretch') {
      const r2 = d.r * d.r;
      if (d2 > r2 * 9) continue;
      const f = Math.exp(-d2 / r2);
      const ox = d.ox.v, oy = d.oy.v, oz = d.oz.v;
      dx += ox * f; dy += oy * f; dz += oz * f;
      // 늘어난 부분은 가늘어져요
      const ol = Math.sqrt(ox * ox + oy * oy + oz * oz);
      if (ol > 0.05) {
        const ux = ox / ol, uy = oy / ol, uz = oz / ol;
        const along = ex * ux + ey * uy + ez * uz;
        const px = ex - ux * along, py = ey - uy * along, pz = ez - uz * along;
        const thin = Math.min(ol, 1.8) / 1.8 * d.thin * f * (1 - f) * 4;
        dx -= px * thin; dy -= py * thin; dz -= pz * thin;
        // 중력: 늘어난 가닥의 가운데가 아래로 축 처져요 (길게 · 위로 늘릴수록 더)
        const hang = Math.sqrt(ox * ox + oz * oz) + Math.max(0, oy) * 0.8;
        dy -= GRAVITY.sag * hang * f * (1 - f) * 2.6;
      }
    } else if (d.type === 'cut') {
      const a = d.amp.v;
      if (a < 0.002) continue;
      const s = ex * d.n.x + ez * d.n.z;            // 자른 면에서 떨어진 거리
      const g = Math.exp(-s * s / 0.012);
      if (g > 0.001) {
        // 자른 면 근처는 바닥 쪽으로 깊게 파여요
        const qx = x - d.n.x * s, qz = z - d.n.z * s;
        const tx = d.c.x + (qx - d.c.x) * 0.8, ty = this.floor + 0.03, tz = d.c.z + (qz - d.c.z) * 0.8;
        dx += (tx - x) * g * a * 0.92; dy += (ty - y) * g * a * 0.92; dz += (tz - z) * g * a * 0.92;
      }
      // 양쪽 덩어리가 살짝 벌어져요
      const sep = Math.tanh(s / 0.05) * a * 0.24 * Math.exp(-s * s / 0.5);
      dx += d.n.x * sep; dz += d.n.z * sep;
    }
  }
  px += dx; py += dy; pz += dz;

  // 바닥 아래로는 못 내려가요
  if (py < fl) {
    const ex = fl - py, rl = Math.hypot(px, pz) || 1;
    py = fl;
    px += px / rl * ex * 0.6; pz += pz / rl * ex * 0.6;
  }

  // 전체 출렁임 · 눌림 · 바풍(공기가 들어가 빵빵하게 높아져요)
  const sq = this._sq, h = (py - fl) / this._H, air = this._air;
  py = fl + (py - fl) * (1 - sq) * (1 + 0.32 * air);
  px *= 1 + 0.06 * air; pz *= 1 + 0.06 * air;
  px *= 1 + sq * 0.55; pz *= 1 + sq * 0.55;
  px += this.swayX.v * h; pz += this.swayZ.v * h;

  out[0] = px; out[1] = py; out[2] = pz;
  return out;
};

// 도장 모양: 1 = 안쪽, 0 = 바깥
function stampMask(shape, x, y) {
  const len = Math.hypot(x, y), th = Math.atan2(y, x);
  let R;
  if (shape === 'circle') R = 0.8;
  else if (shape === 'flower') R = 0.62 + 0.26 * Math.cos(5 * (th - Math.PI / 2));
  else if (shape === 'heart') {
    const hx = x * 1.25, hy = y * 1.25 + 0.25;
    const v = Math.pow(hx * hx + hy * hy - 1, 3) - hx * hx * hy * hy * hy;
    return 1 - smoothstep(-0.12, 0.05, v);
  } else {
    // 별: 5개 꼭짓점
    const k = ((th - Math.PI / 2) % (Math.PI * 2 / 5) + Math.PI * 2 / 5) % (Math.PI * 2 / 5) / (Math.PI * 2 / 5);
    R = lerp(0.42, 0.95, Math.abs(k - 0.5) * 2);
  }
  return 1 - smoothstep(0.82, 1.05, len / R);
}

// 표면 위 한 점의 방향(접선) 두 개
function tangentsOf(n, t1, t2) {
  const ax = Math.abs(n.y) > 0.92 ? AXIS_X : AXIS_Y;
  t1.crossVectors(ax, n).normalize();
  t2.crossVectors(n, t1).normalize();
}
const AXIS_X = new THREE.Vector3(1, 0, 0);
const AXIS_Y = new THREE.Vector3(0, 1, 0);


/* ---------- 9. 기포 · 바풍 · 터지는 효과 ---------- */
// 기포 하나 = 슬라임 안쪽의 위치 q (공 모양 기준, 길이 1 미만) + 크기
// big = 바풍(늘렸다 놓을 때 들어간 큰 공기방울)
function addBubble(slime, near, count = 3, rMin = 0.012, rMax = 0.026, big = false) {
  for (let i = 0; i < count && slime.bubbles.length < 90; i++) {
    const q = new THREE.Vector3();
    if (near) q.copy(near).normalize().multiplyScalar(rand(0.35, 0.72)).add(new THREE.Vector3(rand(-0.2, 0.2), rand(-0.15, 0.15), rand(-0.2, 0.2)));
    else q.set(rand(-0.6, 0.6), rand(-0.3, 0.5), rand(-0.6, 0.6));
    slime.bubbles.push({ q, v: new THREE.Vector3(), r: rand(rMin, rMax), grow: 0, seed: rand(0, 100), big });
  }
  // 이미 있던 기포는 조금씩 커져요
  slime.bubbles.forEach(b => { if (!b.huge) b.r = Math.min(0.035, b.r * 1.02); });
  slime.awake = true;
}

const _bq = new THREE.Vector3();
function updateBubbles(slime, dt, time) {
  const mesh = slime.bubbleMesh, m = MAT4, p = new THREE.Vector3(), out = TMP_OUT;
  slime.bubbles.forEach((b, i) => {
    // 바풍의 큰 공기방울: 부푼 자리 바로 아래에서 같이 커져요
    if (b.huge) {
      const d = slime.dome && slime.dome.bapung ? slime.dome : null;
      const amp = d ? Math.max(0, d.amp.v) : 0;
      // 부푼 자리(바풍) 속을 꽉 채우는 크기로, 그 가운데에
      b.r = Math.max(0.05, Math.min(amp * 0.46, (d ? d.r : 0.8) * 0.55));
      b.grow = 1;
      const c = d ? d.c : b.dir;
      slime.deform(c.x, c.y, c.z, out);
      const nx = d ? d.n.x : 0, ny = d ? d.n.y : 1, nz = d ? d.n.z : 0;
      m.makeScale(b.r, b.r, b.r);
      m.setPosition(out[0] - nx * amp * 0.5, out[1] - ny * amp * 0.5, out[2] - nz * amp * 0.5);   // 부푼 꼭대기에서 반쯤 안쪽
      mesh.setMatrixAt(i, m);
      b.world = b.world || new THREE.Vector3();
      b.world.set(out[0], out[1], out[2]);
      return;
    }
    // 천천히 떠오르고 살랑살랑 움직여요
    b.v.x += Math.sin(time * 0.7 + b.seed) * 0.02 * dt;
    b.v.z += Math.cos(time * 0.6 + b.seed * 1.3) * 0.02 * dt;
    b.v.y += 0.012 * dt;
    b.v.multiplyScalar(1 - 0.9 * dt);
    b.q.addScaledVector(b.v, dt);
    const lim = 0.8 - b.r;
    const l = b.q.length();
    if (l > lim) { b.q.multiplyScalar(lim / l); b.v.multiplyScalar(-0.3); }
    b.grow = Math.min(1, b.grow + dt * 3);
    // 위치 = 안쪽 점을 변형 계산에 넣기
    const len = b.q.length() || 1e-6;
    _bq.copy(b.q).divideScalar(len);
    slime.restPoint(_bq.x, _bq.y, _bq.z, 1 - len, p);
    slime.deform(p.x, p.y, p.z, out);
    insideShift(slime, out);
    const s = b.r * (0.4 + 0.6 * easeOutBack(b.grow));
    m.makeScale(s, s, s);
    m.setPosition(out[0], out[1], out[2]);
    mesh.setMatrixAt(i, m);
    b.world = b.world || new THREE.Vector3();
    b.world.set(out[0], out[1], out[2]);
  });
  mesh.count = slime.bubbles.length;
  mesh.instanceMatrix.needsUpdate = true;
}
const MAT4 = new THREE.Matrix4();
function easeOutBack(t) { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }

// 기포 터뜨리기
function popBubble(slime, index) {
  const b = slime.bubbles[index];
  if (!b) return;
  const w = slime.group.localToWorld(b.world.clone());
  burst(w, b.r * slime.worldScale(), 10);
  sound.bubblePop(slime, b.r, b.big);
  slime.bubbles.splice(index, 1);
  kick(slime, rand(-0.06, 0.06), 0.02);
  stats.pops++;
}

// 늘렸다 놓으면: 작은 공기방울이 몇 개 갇혀요
function trapAir(slime, len) {
  addBubble(slime, null, Math.round(clamp(2 + len * 3, 3, 7)), 0.012, 0.024);
  sound.gurgle(slime);
}
// 바풍: 슬라임 가운데를 집어 위로 천천히 끌어올리면, 얇게 늘어난 슬라임 막이 공기를 품고
// 반투명한 풍선처럼 부풀어요 (공기방울과는 따로, 막 하나로 그려요). 누르면 펑.
function bapungColor(s) {
  const st = s.settings;
  return mixHex(st.colorMode === 'solid' ? st.colors[0] : mixHex(st.colors[0], st.colors[1], 0.5), '#ffffff', 0.12);
}
function toBapung(s) {
  releasePressDef();
  let b = s.bapung;
  if (!b) {
    const c = pointer.hit.rest.clone();
    // 얇게 늘어난 슬라임 막: 슬라임 색이 은은하게 비치는 반투명 (뒤쪽이 살짝 굴절돼 보여요)
    const mat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(bapungColor(s)), transmission: 0.78, thickness: 0.06, ior: 1.3,
      roughness: 0.07, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03,
      iridescence: 0.25, iridescenceIOR: 1.3, envMapIntensity: 1.3, side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat);
    mesh.renderOrder = 3;
    mesh.visible = false;
    s.group.add(mesh);
    const neck = { type: 'dome', soft: true, c: c.clone(), n: new THREE.Vector3(0, 1, 0), r: 0.3, amp: spring(0), k: 40, damp: 10 };   // 막이 붙은 자리가 부드럽게 살짝 솟아요
    s.deformers.push(neck);
    b = s.bapung = { c, mesh, neck, size: spring(0), wob: spring(0) };
    b.size.k = 60; b.size.damp = 12;
    sound.inflate(s, 0.5);
  }
  pointer.bapBase = b.size.t;
  pointer.mode = 'bapung';
  showAction('bapung');
}
// 매 프레임: 막 크기 · 출렁임 · 위치 (막이 붙은 자리를 따라가요)
function updateBapung(s, dt) {
  const b = s.bapung;
  if (!b) return;
  stepSpring(b.size, b.size.k, b.size.damp, dt);
  stepSpring(b.wob, 70, 4.5, dt);
  const R = Math.max(0, b.size.v);
  b.mesh.visible = R > 0.02;
  const o = TMP_OUT;
  s.deform(b.c.x, b.c.y, b.c.z, o);
  const w = b.wob.v * 0.07;
  b.mesh.scale.set(R * (1 + w), R * (0.88 - w), R * (1 + w));
  b.mesh.position.set(o[0], o[1] + R * 0.28 * (0.88 - w), o[2]);   // 아래쪽이 슬라임에 묻혀 둥근 돔처럼 솟은 모양
  if (b.dying && R < 0.015) removeBapung(s);
  if (!isResting(b.size) || !isResting(b.wob)) s.awake = true;
}
function removeBapung(s, soft) {
  const b = s.bapung;
  if (!b) return;
  if (soft) { b.size.t = 0; b.dying = true; b.neck.amp.t = 0; b.neck.released = true; return; }   // 스르륵 꺼진 뒤 지워요
  s.group.remove(b.mesh);
  b.mesh.geometry.dispose(); b.mesh.material.dispose();
  b.neck.amp.t = 0; b.neck.released = true;
  s.bapung = null;
}
function hitBapung() {
  raycaster.setFromCamera(ndc, camera);
  const list = slimes.filter(s => s.bapung && s.bapung.mesh.visible && !s.bapung.dying).map(s => s.bapung.mesh);
  if (!list.length) return null;
  const h = raycaster.intersectObjects(list, false);
  return h.length ? slimes.find(s => s.bapung && s.bapung.mesh === h[0].object) : null;
}
function popBapung(s) {
  const b = s.bapung, R = b.size.v;
  const w = s.group.localToWorld(b.mesh.position.clone());
  burst(w, R * s.worldScale(), 30);
  sound.domePop(s, clamp(R * 1.4, 0.3, 1));
  addBubble(s, b.c, 5);                       // 터지고 남은 아주 작은 공기
  removeBapung(s);
  kick(s, rand(-0.05, 0.05), 0.06);
  stats.pops++;
}
// 누른 자리 근처의 공기방울을 뽁뽁 터뜨려요 (가까운 것부터, 한 번에 max 개)
function squeezeBubbles(slime, worldPoint, max, reach) {
  if (!slime.bubbles.length || !worldPoint) return;
  const lp = slime.group.worldToLocal(worldPoint.clone());
  const near = slime.bubbles
    .filter(b => b.world && b.grow > 0.6)
    .map(b => ({ b, d: b.world.distanceTo(lp) - b.r }))
    .filter(o => !o.b.huge && o.d < (reach || 0.45))
    .sort((a, b) => a.d - b.d)
    .slice(0, max);
  near.forEach((o, k) => setTimeout(() => {
    const i = slime.bubbles.indexOf(o.b);
    if (i >= 0) popBubble(slime, i);
  }, k * 80));
}

// 바풍 터뜨리기
function popDome(slime) {
  const d = slime.dome;
  if (!d) return;
  const tip = new THREE.Vector3(d.c.x + d.n.x * d.amp.v, d.c.y + d.n.y * d.amp.v, d.c.z + d.n.z * d.amp.v);
  burst(slime.group.localToWorld(tip), 0.6 * slime.worldScale(), 34);
  sound.domePop(slime, d.amp.v);
  slime.bubbles = slime.bubbles.filter(b => !b.huge);
  addBubble(slime, tip, 5, 0.012, 0.022);   // 터지고 남은 자잘한 공기방울
  d.amp.t = 0;
  d.k = 320; d.damp = 9;
  d.released = true;
  slime.dome = null;
  kick(slime, rand(-0.6, 0.6), 0.22);
  stats.pops++;
}

// 터질 때 튀는 작은 방울들
let burstMesh, burstList = [];
function setupBurst() {
  burstMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, roughness: 0, clearcoat: 1, depthWrite: false }), 120);
  burstMesh.count = 0;
  burstMesh.frustumCulled = false;
  burstMesh.renderOrder = 3;
  scene.add(burstMesh);
}
function burst(center, radius, n) {
  for (let i = 0; i < n; i++) {
    const dir = new THREE.Vector3(rand(-1, 1), rand(-0.2, 1), rand(-1, 1)).normalize();
    burstList.push({ p: center.clone().addScaledVector(dir, radius), v: dir.multiplyScalar(rand(1.2, 3)), s: rand(0.02, 0.05), life: 1 });
  }
  if (burstList.length > 120) burstList.splice(0, burstList.length - 120);
}
function updateBurst(dt) {
  burstList = burstList.filter(b => (b.life -= dt * 1.6) > 0);
  burstList.forEach((b, i) => {
    b.v.y -= 6 * dt;
    b.p.addScaledVector(b.v, dt);
    const s = b.s * b.life;
    MAT4.makeScale(s, s, s);
    MAT4.setPosition(b.p);
    burstMesh.setMatrixAt(i, MAT4);
  });
  burstMesh.count = burstList.length;
  burstMesh.instanceMatrix.needsUpdate = true;
}

// 전체가 출렁이게 툭 치기
function kick(slime, side, down) {   // 전체 출렁임 (만지는 곳이 중심이 되도록 작게)
  slime.swayX.vel += side * 1.6;
  slime.swayZ.vel += rand(-0.4, 0.4) * Math.abs(side) * 1;
  slime.squash.vel += down * 4;
  slime.awake = true;
}


/* ---------- 10. 반짝이 입자 · 재료 뿌리기 ---------- */
const FLAKE_GEO = new THREE.CircleGeometry(1, 6);
function makeFlakeMat() {
  return new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.18, envMapIntensity: 2.2, side: THREE.DoubleSide });
}
// 슬라임 안에 골고루 퍼진 반짝이 목록
function makeFlakeList(n, maxR) {
  const list = [];
  for (let i = 0; i < n; i++) {
    const dir = new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize();
    const q = dir.multiplyScalar(Math.cbrt(Math.random()) * maxR);
    list.push({ q, rot: new THREE.Quaternion().setFromEuler(new THREE.Euler(rand(0, 6.3), rand(0, 6.3), rand(0, 6.3))),
      spin: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(), rand(0.2, 0.9)),
      s: rand(0.022, 0.042), tone: Math.random() });
  }
  return list;
}
function colorFlakes(slime) {
  const st = slime.settings, col = new THREE.Color();
  slime.flakes.forEach((f, i) => {
    const hex = f.tone < 0.45 ? '#ffffff' : mixHex(st.colors[Math.floor(f.tone * 10) % 3], '#ffffff', 0.35);
    slime.glitterMesh.setColorAt(i, col.set(hex));
  });
  if (slime.glitterMesh.instanceColor) slime.glitterMesh.instanceColor.needsUpdate = true;
}

// 슬라임 안쪽 점 q 의 지금 위치 + 회전으로 행렬 만들기
const _p = new THREE.Vector3(), _s3 = new THREE.Vector3(), _q = new THREE.Quaternion();
function placeInstances(slime, mesh, list, dt, spin) {
  const out = TMP_OUT;
  for (let i = 0; i < list.length; i++) {
    const f = list[i];
    const len = f.q.length() || 1e-6;
    _bq.copy(f.q).divideScalar(len);
    slime.restPoint(_bq.x, _bq.y, _bq.z, 1 - len, _p);
    slime.deform(_p.x, _p.y, _p.z, out);
    if (list === slime.flakes) insideShift(slime, out);   // 안쪽 반짝이만 (겉에 뿌린 재료는 표면에 그대로)
    if (spin && f.spin) {
      _q.identity().slerp(f.spin, dt);
      f.rot.multiply(_q);
    }
    _s3.set(f.s * (f.sx || 1), f.s * (f.sy || 1), f.s * (f.sz || 1));
    _p.set(out[0], out[1], out[2]);
    MAT4.compose(_p, f.rot, _s3);
    mesh.setMatrixAt(i, MAT4);
  }
  mesh.count = list.length;
  mesh.instanceMatrix.needsUpdate = true;
}

// 재료 뿌리기
const SPRINKLE_COLORS = {
  glitter: ['#ffffff', '#E9DDFF', '#FFE9A8', '#C9F2FF', '#FFD1E6'],
  bead: ['#ffffff', '#FFC9DD', '#CDEBFF', '#FFF1B0', '#D9CCFF', '#C8F5C2'],
  powder: ['#ffffff', '#FFF8EE']
};
function sprinkle(slime, restHit, kind) {
  const list = slime.sprinkles[kind], mesh = slime.sprinkleMeshes[kind];
  const cap = mesh.instanceMatrix.count;
  const n = kind === 'powder' ? 14 : kind === 'glitter' ? 10 : 4;
  const col = new THREE.Color();
  const dir = restHit.clone().normalize();
  const t1 = new THREE.Vector3(), t2 = new THREE.Vector3();
  tangentsOf(dir, t1, t2);
  for (let i = 0; i < n; i++) {
    if (list.length >= cap) list.shift();
    const a = rand(0, Math.PI * 2), rr = Math.sqrt(Math.random()) * 0.3;
    const q = dir.clone().addScaledVector(t1, Math.cos(a) * rr).addScaledVector(t2, Math.sin(a) * rr).normalize();
    const depth = kind === 'glitter' ? rand(0.02, 0.12) : kind === 'bead' ? rand(-0.01, 0.03) : rand(-0.012, 0.0);
    const item = { q: q.multiplyScalar(1 - depth), rot: new THREE.Quaternion().setFromEuler(new THREE.Euler(rand(0, 6.3), rand(0, 6.3), rand(0, 6.3))) };
    if (kind === 'glitter') { item.s = rand(0.025, 0.045); item.spin = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(), rand(0.2, 0.8)); }
    if (kind === 'bead') item.s = rand(0.035, 0.06);
    if (kind === 'powder') { item.s = rand(0.012, 0.022); item.sy = 0.5; }
    item.color = SPRINKLE_COLORS[kind][Math.floor(Math.random() * SPRINKLE_COLORS[kind].length)];
    list.push(item);
  }
  list.forEach((it, i) => mesh.setColorAt(i, col.set(it.color)));
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  slime.awake = true;
}


/* ---------- 11. 파츠 (작은 3D 장식) ----------
   모든 파츠는 "y축 = 슬라임 표면 바깥 방향", "-z축 = 화면 위쪽"이 되게 만들어요. */
const PART_TYPES = [
  { id: 'star',       name: '별',       color: '#FFD45E' },
  { id: 'heart',      name: '하트',     color: '#FF8FB1' },
  { id: 'flower',     name: '꽃',       color: '#FFB8CF' },
  { id: 'ribbon',     name: '리본',     color: '#FF7A9C' },
  { id: 'cloud',      name: '구름',     color: '#FFFFFF' },
  { id: 'strawberry', name: '딸기',     color: '#FF5F6D' },
  { id: 'cherry',     name: '체리',     color: '#E8394F' },
  { id: 'candy',      name: '사탕',     color: '#8FD3FF' },
  { id: 'gummy',      name: '젤리',     color: '#7BD88F' },
  { id: 'bead',       name: '비즈',     color: '#FFFFFF' },
  { id: 'pompom',     name: '폼볼',     color: '#FFC8E0' },
  { id: 'sparkle',    name: '반짝이',   color: '#F5D46B' },
  { id: 'eyes',       name: '눈',       color: '#2B2433' },
  { id: 'mouth',      name: '입',       color: '#3A2B33' },
  { id: 'catEars',    name: '고양이 귀', color: '#FFE3EC' },
  { id: 'bearEars',   name: '곰 귀',    color: '#C79A7A' }
];

function toyMat(color, extra = {}) {
  return new THREE.MeshPhysicalMaterial(Object.assign({
    color: new THREE.Color(color), roughness: 0.38, clearcoat: 0.55, clearcoatRoughness: 0.2, envMapIntensity: 0.75
  }, extra));
}
function extrudeShape(shape, depth, bevel) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.85, bevelSegments: 5, curveSegments: 28 });
  g.center();
  g.rotateX(-Math.PI / 2);
  return g;
}
function starShape(points, outer, inner) {
  const s = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? inner : outer, a = Math.PI / 2 + i * Math.PI / points;
    i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return s;
}
function heartShape() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.42);
  s.bezierCurveTo(-0.16, -0.28, -0.52, -0.08, -0.48, 0.16);
  s.bezierCurveTo(-0.44, 0.42, -0.1, 0.46, 0, 0.24);
  s.bezierCurveTo(0.1, 0.46, 0.44, 0.42, 0.48, 0.16);
  s.bezierCurveTo(0.52, -0.08, 0.16, -0.28, 0, -0.42);
  return s;
}
function ball(r, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
}

// 파츠 모양 만들기 → { obj, height(표면에서 얼마나 솟아 있는지) }
function buildPartObject(type, color, src) {
  const g = new THREE.Group();
  let h = 0.12;
  const mat = toyMat(color);
  if (type === 'star') { g.add(new THREE.Mesh(extrudeShape(starShape(5, 0.5, 0.24), 0.12, 0.08), mat)); h = 0.14; }
  else if (type === 'heart') { g.add(new THREE.Mesh(extrudeShape(heartShape(), 0.12, 0.09), mat)); h = 0.15; }
  else if (type === 'sparkle') {
    g.add(new THREE.Mesh(extrudeShape(starShape(4, 0.48, 0.12), 0.06, 0.05), toyMat(color, { metalness: 0.85, roughness: 0.18, clearcoat: 1 })));
    h = 0.1;
  } else if (type === 'flower') {
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      const p = ball(0.15, mat, Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2, 1.25, 0.5, 0.9);
      p.rotation.y = -a;
      g.add(p);
    }
    g.add(ball(0.12, toyMat('#FFD45E'), 0, 0.04, 0, 1, 0.65, 1));
    h = 0.1;
  } else if (type === 'ribbon') {
    [-1, 1].forEach(sd => {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.065, 14, 28), mat);
      loop.rotation.x = -Math.PI / 2;
      loop.scale.set(1.25, 0.8, 1);
      loop.position.set(sd * 0.19, 0.02, -0.02);
      g.add(loop);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.26), mat);
      tail.position.set(sd * 0.08, 0, 0.17);
      tail.rotation.y = sd * 0.4;
      g.add(tail);
    });
    g.add(ball(0.085, mat, 0, 0.04, 0, 1, 0.8, 1));
    h = 0.1;
  } else if (type === 'cloud') {
    [[-0.22, 0, 0.03, 0.16], [0, 0.02, -0.04, 0.22], [0.22, 0, 0.02, 0.17], [0.08, 0, 0.1, 0.15], [-0.1, 0, 0.1, 0.14]]
      .forEach(([x, y, z, r]) => g.add(ball(r, toyMat(color, { roughness: 0.5, sheen: 0.8 }), x, y, z, 1, 0.75, 1)));
    h = 0.12;
  } else if (type === 'strawberry') {
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      pts.push(new THREE.Vector2(Math.sin(t * Math.PI * 0.92) * 0.22 * (0.55 + 0.45 * t), -0.28 + t * 0.52));
    }
    const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), mat);
    body.rotation.x = -Math.PI / 2;
    g.add(body);
    const leaf = toyMat('#62C46B');
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      const l = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 8), leaf);
      l.position.set(Math.cos(a) * 0.08, 0.02, -0.24 + Math.sin(a) * 0.04);
      l.rotation.set(Math.PI / 2 + 0.4, 0, -a);
      g.add(l);
    }
    const seed = toyMat('#FFE7A0');
    for (let i = 0; i < 14; i++) {
      const t = rand(0.2, 0.85);
      const r = Math.sin(t * Math.PI * 0.92) * 0.22 * (0.55 + 0.45 * t);
      const ang = (i / 14) * Math.PI * 2;
      g.add(ball(0.014, seed, Math.cos(ang) * r, Math.sin(ang) * r, 0.28 - t * 0.52, 1, 1, 1.6));
    }
    h = 0.16;
  } else if (type === 'cherry') {
    g.add(ball(0.15, mat, -0.13, 0, 0.1));
    g.add(ball(0.15, mat, 0.13, 0, 0.12));
    const stemMat = toyMat('#6BAA4F');
    [[-0.13, 0.1], [0.13, 0.12]].forEach(([x, z]) => {
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(x, 0.08, z), new THREE.Vector3(x * 0.6, 0.12, -0.08), new THREE.Vector3(0.02, 0.1, -0.3)]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.016, 6), stemMat));
    });
    h = 0.14;
  } else if (type === 'candy') {
    g.add(ball(0.17, mat, 0, 0, 0, 1.15, 0.85, 1));
    const wrap = toyMat(mixHex(color, '#ffffff', 0.55));
    [-1, 1].forEach(sd => {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.2, 14), wrap);
      c.rotation.z = sd * Math.PI / 2;
      c.position.x = sd * 0.27;
      c.scale.set(1, 1, 0.7);
      g.add(c);
    });
    h = 0.14;
  } else if (type === 'gummy') {
    const gm = toyMat(color, { roughness: 0.12, clearcoat: 1, sheen: 0.6, sheenColor: new THREE.Color(mixHex(color, '#ffffff', 0.6)) });
    g.add(ball(0.17, gm, 0, 0, 0.08, 1, 0.65, 1.15));
    g.add(ball(0.14, gm, 0, 0.01, -0.16, 1, 0.65, 0.95));
    [-1, 1].forEach(sd => {
      g.add(ball(0.05, gm, sd * 0.1, 0.01, -0.27, 1, 0.6, 1));
      g.add(ball(0.06, gm, sd * 0.16, 0, 0.02, 1, 0.6, 1));
      g.add(ball(0.065, gm, sd * 0.11, 0, 0.24, 1, 0.6, 1));
    });
    h = 0.11;
  } else if (type === 'bead') {
    g.add(ball(0.2, toyMat(color, { roughness: 0.12, clearcoat: 1, iridescence: 0.8, iridescenceIOR: 1.5 })));
    h = 0.12;
  } else if (type === 'pompom') {
    g.add(ball(0.22, toyMat(color, { roughness: 1, clearcoat: 0, sheen: 1, sheenRoughness: 0.45, bumpMap: getBumpMap('foam'), bumpScale: 3 })));
    h = 0.14;
  } else if (type === 'eyes') {
    const white = toyMat('#ffffff', { roughness: 0.18, clearcoat: 1 });
    const pupil = toyMat(color, { roughness: 0.15, clearcoat: 1 });
    [-1, 1].forEach(sd => {
      g.add(ball(0.14, white, sd * 0.19, 0, 0, 1, 0.5, 1));
      g.add(ball(0.085, pupil, sd * 0.19, 0.05, 0.01, 1, 0.5, 1));
      g.add(ball(0.026, white, sd * 0.19 - 0.03, 0.095, -0.03));
    });
    h = 0.06;
  } else if (type === 'mouth') {
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 12, 32, Math.PI), toyMat(color, { roughness: 0.2 }));
    smile.rotation.x = Math.PI / 2;
    smile.position.z = -0.04;
    g.add(smile);
    h = 0.03;
  } else if (type === 'catEars') {
    const inner = toyMat('#FF9EBB');
    [-1, 1].forEach(sd => {
      const e = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.28, 24), mat);
      e.position.set(sd * 0.22, 0.12, 0);
      e.rotation.z = -sd * 0.25;
      e.scale.z = 0.6;
      g.add(e);
      const ie = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.18, 20), inner);
      ie.position.set(sd * 0.215, 0.1, 0.05);
      ie.rotation.z = -sd * 0.25;
      ie.scale.z = 0.35;
      g.add(ie);
    });
    h = 0.02;
  } else if (type === 'bearEars') {
    const inner = toyMat(mixHex(color, '#3A2B33', 0.35));
    [-1, 1].forEach(sd => {
      g.add(ball(0.13, mat, sd * 0.23, 0.08, 0, 1, 1, 0.6));
      g.add(ball(0.07, inner, sd * 0.23, 0.08, 0.06, 1, 1, 0.4));
    });
    h = 0.02;
  } else if (type === 'image') {
    // 이미지 스티커: 슬라임 표면에 붙어 함께 휘어지는 얇은 판
    const geo = new THREE.PlaneGeometry(1, 1, 10, 10);
    const gp = geo.attributes.position;
    geo.userData.gx = Array.from({ length: gp.count }, (_, k) => gp.getX(k));
    geo.userData.gy = Array.from({ length: gp.count }, (_, k) => gp.getY(k));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 10);   // 휘어져도 눌러서 잡을 수 있게
    const tex = new THREE.Texture();
    tex.encoding = THREE.sRGBEncoding;
    const e = loadImage(src);
    const setImg = () => { tex.image = e.img; tex.needsUpdate = true; };
    if (e.img.complete && e.img.naturalWidth) setImg(); else e.ready.then(img => img && setImg());
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, side: THREE.DoubleSide, alphaTest: 0.35 }));
    m.frustumCulled = false;
    g.add(m);
    g.userData.sticker = m;
    h = 0;
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = type !== 'image'; });
  return { obj: g, height: h };
}

let partSeq = 0;
let selectedPart = null;

function addPart(slime, type, opts = {}) {
  const def = PART_TYPES.find(p => p.id === type) || { color: '#ffffff' };
  const part = {
    id: ++partSeq,
    type,
    color: opts.color || def.color,
    src: opts.src || '',
    dir: opts.dir ? new THREE.Vector3().fromArray(opts.dir) : randomFrontDir(),
    inside: !!opts.inside,
    depth: opts.depth != null ? opts.depth : 0.3,
    size: opts.size != null ? opts.size : 100,
    rot: opts.rot != null ? opts.rot : 0
  };
  buildPartMesh(part);
  slime.parts.push(part);
  slime.group.add(part.obj);
  slime.awake = true;
  return part;
}
function buildPartMesh(part) {
  const built = buildPartObject(part.type, part.color, part.src);
  part.obj = built.obj;
  part.height = built.height;
  part.obj.userData.part = part;
  if (part.type === 'image') {
    const e = loadImage(part.src);
    part.aspect = 1;
    const setAspect = () => { part.aspect = clamp(e.img.naturalWidth / e.img.naturalHeight, 0.4, 2.5); };
    if (e.img.complete && e.img.naturalWidth) setAspect(); else e.ready.then(img => img && setAspect());
  }
}
function disposePart(part) {
  part.obj.parent && part.obj.parent.remove(part.obj);
  part.obj.traverse(o => {
    if (!o.isMesh) return;
    o.geometry.dispose();
    if (o.material.map) o.material.map.dispose();
    o.material.dispose();
  });
}
function rebuildPart(slime, part) {
  disposePart(part);
  buildPartMesh(part);
  slime.group.add(part.obj);
}
// 카메라 쪽 표면 위 아무 곳
function randomFrontDir() {
  return new THREE.Vector3(rand(-0.45, 0.45), rand(0.1, 0.55), 1).normalize();
}

// 파츠를 슬라임 변형에 맞춰 놓기
const _n = new THREE.Vector3(), _t1 = new THREE.Vector3(), _t2 = new THREE.Vector3();
const _P0 = new THREE.Vector3(), _P1 = new THREE.Vector3(), _P2 = new THREE.Vector3();
const _D0 = new THREE.Vector3(), _D1 = new THREE.Vector3(), _D2 = new THREE.Vector3();
const _X = new THREE.Vector3(), _Y = new THREE.Vector3(), _Z = new THREE.Vector3(), _up = new THREE.Vector3();
const _basis = new THREE.Matrix4(), _rotQ = new THREE.Quaternion();
const EPS = 0.06;
const PART_BASE_SCALE = 0.55;   // 파츠 기본 크기 (크기 100% 일 때)

function placePart(slime, part) {
  const depth = part.inside ? part.depth : 0;
  _n.copy(part.dir).normalize();
  tangentsOf(_n, _t1, _t2);
  slime.restPoint(_n.x, _n.y, _n.z, depth, _P0);
  const dirAt = (t, out) => { const v = _n.clone().addScaledVector(t, EPS).normalize(); return slime.restPoint(v.x, v.y, v.z, depth, out); };
  dirAt(_t1, _P1); dirAt(_t2, _P2);
  const o = TMP_OUT;
  slime.deform(_P0.x, _P0.y, _P0.z, o); _D0.set(o[0], o[1], o[2]);
  slime.deform(_P1.x, _P1.y, _P1.z, o); _D1.set(o[0], o[1], o[2]);
  slime.deform(_P2.x, _P2.y, _P2.z, o); _D2.set(o[0], o[1], o[2]);
  const e1 = _D1.clone().sub(_D0), e2 = _D2.clone().sub(_D0);
  const stretch1 = e1.length() / (_P1.distanceTo(_P0) || 1), stretch2 = e2.length() / (_P2.distanceTo(_P0) || 1);
  _Y.crossVectors(e1, e2).normalize();
  if (_Y.dot(_n) < 0) _Y.negate();

  // 화면 위쪽(-Z) 방향 정하기: 세계의 위쪽을 표면에 눕혀서 사용
  _up.set(0, 1, 0).addScaledVector(_Y, -_Y.y);
  if (_up.lengthSq() < 0.09) _up.set(0, 0, -1).addScaledVector(_Y, _Y.z);
  _up.normalize();
  _Z.copy(_up).negate();
  _X.crossVectors(_Y, _Z).normalize();
  _Z.crossVectors(_X, _Y).normalize();
  _basis.makeBasis(_X, _Y, _Z);
  part.obj.quaternion.setFromRotationMatrix(_basis);
  _rotQ.setFromAxisAngle(AXIS_Y, -part.rot * Math.PI / 180);
  part.obj.quaternion.multiply(_rotQ);

  const area = clamp(Math.sqrt(stretch1 * stretch2), 0.55, 1.9);
  const s = part.size / 100 * PART_BASE_SCALE;

  if (part.type === 'image') {
    placeSticker(slime, part, depth, s);
    part.obj.position.set(0, 0, 0);
    part.obj.quaternion.identity();
    part.obj.scale.set(1, 1, 1);
    return;
  }
  part.obj.scale.set(s * area, s / Math.sqrt(area), s * area);
  const lift = part.inside ? 0 : part.height * s * 0.55;
  part.obj.position.copy(_D0).addScaledVector(_Y, lift);
  if (part.inside && slime.fuseShift) part.obj.position.add(slime.fuseShift);   // 합쳐지는 중: 안쪽 파츠는 덩어리 속에서 천천히
}

// 스티커: 판의 점 하나하나를 슬라임 표면에 붙여서 같이 휘고 늘어나요
function placeSticker(slime, part, depth, s) {
  const mesh = part.obj.userData.sticker;
  const pos = mesh.geometry.attributes.position;
  const n = part.dir.clone().normalize();
  // 이미지 방향: 세계 위쪽을 표면에 눕힌 방향이 이미지의 위
  const up = new THREE.Vector3(0, 1, 0).addScaledVector(n, -n.y);
  if (up.lengthSq() < 0.09) up.set(0, 0, -1).addScaledVector(n, n.z);
  up.normalize();
  const right = new THREE.Vector3().crossVectors(up, n).normalize();
  const a = -part.rot * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
  const w = 0.55 * s * Math.sqrt(part.aspect || 1), h = 0.55 * s / Math.sqrt(part.aspect || 1);
  const q = new THREE.Vector3(), o = TMP_OUT;
  const lift = part.inside ? 0 : 0.012;
  for (let i = 0; i < pos.count; i++) {
    const lx = mesh.geometry.userData.gx[i] * w, ly = mesh.geometry.userData.gy[i] * h;
    const rx = lx * ca - ly * sa, ry = lx * sa + ly * ca;
    q.copy(n).addScaledVector(right, rx).addScaledVector(up, ry).normalize();
    const R = slime.radiusAt(q.x, q.y, q.z) * (1 - depth) + lift;
    slime.deform(q.x * R, q.y * R, q.z * R, o);
    pos.setXYZ(i, o[0], o[1], o[2]);
  }
  pos.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
}

// 파츠 고르기 칸의 작은 3D 미리보기 그림 만들기
function renderPartThumbs() {
  const box = $('#partPalette');
  const size = 96;
  const pr = renderer.getPixelRatio();
  const W = renderer.domElement.width, H = renderer.domElement.height;
  const out = document.createElement('canvas');
  out.width = out.height = Math.round(size * pr);
  const octx = out.getContext('2d');
  const tScene = new THREE.Scene();
  tScene.background = scene.background;
  tScene.environment = envMap;
  const l = new THREE.DirectionalLight(0xffffff, 0.9);
  l.position.set(1, 3, 2);
  tScene.add(l, new THREE.HemisphereLight(0xffffff, 0xe8e2d8, 0.4));
  const tCam = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
  tCam.position.set(0, 1.25, 1.2);
  tCam.lookAt(0, 0, 0);
  const canDraw = W >= size * pr && H >= size * pr;

  PART_TYPES.forEach(def => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'slime__part';
    btn.dataset.part = def.id;
    if (canDraw) {
      const { obj } = buildPartObject(def.id, def.color);
      tScene.add(obj);
      renderer.setScissorTest(true);
      renderer.setScissor(0, 0, size, size);
      renderer.setViewport(0, 0, size, size);
      renderer.render(tScene, tCam);
      octx.clearRect(0, 0, out.width, out.height);
      octx.drawImage(renderer.domElement, 0, H - out.height, out.width, out.height, 0, 0, out.width, out.height);
      const img = document.createElement('img');
      img.alt = '';
      img.src = out.toDataURL('image/png');
      btn.appendChild(img);
      tScene.remove(obj);
      obj.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    } else {
      const ph = document.createElement('span');
      ph.className = 'slime__part-ph';
      btn.appendChild(ph);
    }
    const label = document.createElement('span');
    label.textContent = def.name;
    btn.appendChild(label);
    box.appendChild(btn);
  });
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, W / pr, H / pr);
  renderer.clear();
}


/* ---------- 12. 이미지 올리기 ----------
   올린 이미지는 512px 이하로 줄여서 써요. (저장할 때는 256px) */
const uploads = [];   // { id, src }
let uploadSeq = 0;

function shrinkImage(img, max, type = 'image/png') {
  const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.naturalWidth * s));
  c.height = Math.max(1, Math.round(img.naturalHeight * s));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL(type, 0.88);
}
function readUploadFiles(files) {
  Array.from(files).filter(f => /^image\//.test(f.type)).slice(0, 6).forEach(file => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        uploads.push({ id: ++uploadSeq, src: shrinkImage(img, 512) });
        renderUploadList();
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
function renderUploadList() {
  const box = $('#imgList');
  box.textContent = '';
  uploads.forEach(u => {
    const row = document.createElement('div');
    row.className = 'slime__img';
    const img = document.createElement('img');
    img.alt = '올린 이미지';
    img.src = u.src;
    const chips = document.createElement('div');
    chips.className = 'slime__chips';
    const mk = (label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'slime__chip'; b.textContent = label; b.addEventListener('click', fn); chips.appendChild(b); };
    mk('슬라임에 입히기', () => {
      const st = activeSlime.settings;
      if (!st.imgs.includes(u.src)) st.imgs.push(u.src);
      if (st.imgs.length > 4) st.imgs.shift();
      composeTexture(activeSlime);
    });
    mk('스티커로 붙이기', () => {
      const p = addPart(activeSlime, 'image', { src: u.src, size: 100 });
      selectPart(p);
      openTab('parts');
    });
    mk('목록에서 빼기', () => { uploads.splice(uploads.indexOf(u), 1); renderUploadList(); });
    row.append(img, chips);
    box.appendChild(row);
  });
}


/* ---------- 13. 마우스 · 터치 조작 ---------- */
/* 도구를 고르지 않아도, 마우스(손가락)를 어떻게 움직이는지 보고 알아서 반응해요.
   · 톡 누르기            → 움푹 (안에 공기방울이 있으면 누른 자리부터 뽁뽁 터져요)
   · 꾹 누르고 있기        → 넓게 퍼지며 눌려요
   · 누른 채 천천히 문지르기 → 눌린 자리가 따라오며 색이 번져요 (좌우로 흔들면 출렁)
   · 누른 채 바깥쪽으로 당기기 · 빠르게 잡아당기기 · 슬라임 밖으로 끌기 → 쭈욱 늘어나요 (놓으면 작은 공기방울)
   · 가장자리를 잡고 위로 들어 올리거나 안쪽으로 덮기 → 반으로 접혀요. 많이 덮고 놓으면 딱 반으로 접혀 한 덩어리가 됐다가 천천히 퍼져요
   · 가운데를 잡고 위로 천천히 끌어올리기 → 바풍 (반투명한 막이 공기를 품고 부풀어요). 누르면 펑!
   · 슬라임 바깥에서 시작해 가로질러 긋기 → 잘려요
   · 두 번 톡             → 작은 기포
   · (슬라임이 둘일 때) 꾹 누르고 있다가 끌기 → 옮기기 (다른 슬라임에 닿으면 합쳐져요)
   판정 기준 숫자는 GESTURE 에서 고쳐요. */
const GESTURE = {
  STRETCH_SPEED: 1300,  // 이보다 빠르게(px/초) 끌면 늘리기
  STRETCH_DIST: 40,     // …그리고 이만큼(px) 이상 움직였을 때
  FOLD_RIM: 0.45,       // 가운데(45%)보다 바깥쪽을 잡고 시작해야 접기
  FOLD_DIST: 40,        // 안쪽(슬라임 가운데 쪽)으로 이만큼(px) 끌면 접기 시작
  FOLD_DIR: 0.55,       // 안쪽 방향으로 얼마나 곧게 끌어야 하는지 (1 = 정확히 가운데 쪽)
  FOLD_COMMIT: 0.6,     // 이만큼(60%) 넘게 덮은 채 놓아야 딱 접혀 합쳐져요. 덜 덮고 놓으면 다시 내려앉아요
  MOVE_HOLD: 0.45,      // (슬라임 둘일 때) 이만큼(초) 가만히 누르고 있다가 끌면 옮기기
  DOUBLE_MS: 320,       // 두 번 톡: 두 번째 누르기까지 시간
  DOUBLE_PX: 32,        //          두 번째 누르는 자리가 이만큼 가까워야
  CUT_MIN: 0.4,         // 자르기: 바닥 위로 그은 선 길이 (3D 단위)
  BAP_DIST: 26          // 바풍: 가운데에서 위로 이만큼(px) 끌어올리면 시작
};
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let pointer = null;      // 지금 누르고 있는 손가락(마우스) 정보
let partsTabOpen = false;
let lastTap = null;      // 바로 전에 톡 누른 시각 · 자리 (두 번 톡 판정용)
const cutLine = $('#slimeCutLine');

function toNDC(e) {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
function setNDCFromScreen(p) {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set((p.x / r.width) * 2 - 1, -(p.y / r.height) * 2 + 1);
}

// 화면의 한 점 → 어느 슬라임의 어디를 눌렀는지
const _tri = new THREE.Triangle(), _bary = new THREE.Vector3();
function hitSlime(only) {
  raycaster.setFromCamera(ndc, camera);
  const meshes = (only ? [only] : slimes.filter(s => !s.fuseHidden)).map(s => s.mesh);
  const hits = raycaster.intersectObjects(meshes, false);
  if (!hits.length) return null;
  const h = hits[0], slime = h.object.userData.slime;
  const local = slime.mesh.worldToLocal(h.point.clone());
  const pos = slime.geo.attributes.position;
  const A = new THREE.Vector3().fromBufferAttribute(pos, h.face.a);
  const B = new THREE.Vector3().fromBufferAttribute(pos, h.face.b);
  const C = new THREE.Vector3().fromBufferAttribute(pos, h.face.c);
  _tri.set(A, B, C);
  _tri.getBarycoord(local, _bary);
  const rest = new THREE.Vector3(), restN = new THREE.Vector3();
  [h.face.a, h.face.b, h.face.c].forEach((idx, k) => {
    const w = _bary.getComponent(k);
    rest.x += slime.rest[idx * 3] * w; rest.y += slime.rest[idx * 3 + 1] * w; rest.z += slime.rest[idx * 3 + 2] * w;
    restN.x += slime.restN[idx * 3] * w; restN.y += slime.restN[idx * 3 + 1] * w; restN.z += slime.restN[idx * 3 + 2] * w;
  });
  restN.normalize();
  return { slime, point: h.point.clone(), uv: h.uv ? h.uv.clone() : null, rest, restN };
}
// 화면의 한 점 → 바닥과 나란한 높이(y)의 평면 위 점
function hitPlaneY(y) {
  raycaster.setFromCamera(ndc, camera);
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y);
  const p = new THREE.Vector3();
  return raycaster.ray.intersectPlane(plane, p) ? p : null;
}
function hitPart() {
  raycaster.setFromCamera(ndc, camera);
  const objs = [];
  slimes.forEach(s => s.parts.forEach(p => objs.push(p.obj)));
  const hits = raycaster.intersectObjects(objs, true);
  if (!hits.length) return null;
  let o = hits[0].object;
  while (o && !o.userData.part) o = o.parent;
  return o ? o.userData.part : null;
}
function hitBubble() {
  raycaster.setFromCamera(ndc, camera);
  let best = null;
  slimes.forEach(s => s.bubbles.forEach((b, i) => {
    if (!b.world) return;
    const c = s.group.localToWorld(b.world.clone());
    const r = b.r * s.worldScale() * 1.25;
    const sphere = new THREE.Sphere(c, r);
    const p = new THREE.Vector3();
    if (raycaster.ray.intersectSphere(sphere, p)) {
      const d = p.distanceTo(raycaster.ray.origin);
      if (!best || d < best.d) best = { slime: s, index: i, d };
    }
  }));
  return best;
}
function worldToLocalDir(slime, v) { return v.clone().divideScalar(slime.worldScale()); }
// 슬라임 가운데가 화면 어디에 있는지 (접기 방향 판정용)
function slimeScreenCenter(s) {
  const v = new THREE.Vector3(s.pos.x, (s.topY - s.floor) * 0.5 * s.worldScale(), s.pos.z).project(camera);
  const r = renderer.domElement.getBoundingClientRect();
  return { x: (v.x + 1) / 2 * r.width, y: (1 - v.y) / 2 * r.height };
}

function setActiveSlime(s) {
  if (!s || activeSlime === s) return;
  activeSlime = s;
  syncPanel();
}
function showAction(name) {
  const camOn = typeof AR !== 'undefined' && AR.on;
  $('#slimeHint').textContent = name ? ACTION_HINTS[name] : (partsTabOpen ? '파츠를 끌어서 옮겨요. 크기와 회전은 오른쪽 패널에서 조절해요.' : camOn ? CAM_HINT : GESTURE_HINT);
  $('#slimeHint').classList.toggle('is-action', !!name);
}

// 13-1. 누르기 시작 (움직임을 보고 나중에 늘리기 · 접기 · 옮기기로 바뀔 수 있어요)
function startPress(s, hit) {
  const d = { type: 'press', c: hit.rest.clone(), n: hit.restN.clone(), r: 0.3, amp: spring(0), k: 240, damp: 22 };   // 누른 곳만 또렷하게
  d.amp.t = 0.3;
  s.deformers.push(d);
  pointer.mode = 'press'; pointer.def = d;
  if (hit.uv) blurSpot(s, hit.uv);
  mixTouch(s, FUSE.mixOnTouch);   // 합쳐진 슬라임이면 누를수록 색이 더 섞여요
  sound.press(s, 1);
  squeezeBubbles(s, hit.point, 2);
  pointer.nextSqueeze = 0.3;
}
// 누르던 자국은 부드럽게 풀어 주고 다른 동작으로
function releasePressDef() {
  const d = pointer.def;
  if (d && d.type === 'press') { const f = viscFlow(pointer.slime || activeSlime); d.amp.t = 0; d.k = 60 * f; d.damp = 10 * Math.sqrt(f); d.released = true; }
  pointer.def = null;
}
function toStretch(s) {
  releasePressDef();
  const hit = pointer.hit;
  const d = { type: 'stretch', c: s.mesh.worldToLocal(hit.point.clone()), r: 0.6,   // 지금 보이는 모양에서 잡은 곳 (접힌 뒤에도 손 방향 그대로)
             thin: 0.25, ox: spring(0), oy: spring(0), oz: spring(0), k: 260, damp: 24 };
  s.deformers.push(d);
  pointer.mode = 'stretch'; pointer.def = d;
  pointer.plane = new THREE.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()).negate(), hit.point);
  pointer.grab = hit.point.clone();
  showAction('stretch');
}
// 접기: 가장자리를 잡고 가운데 쪽으로 덮으면, 접히는 선은 지금 슬라임 한가운데 → 딱 반으로 접혀요
function toFold(s) {
  releasePressDef();
  const d = { type: 'fold', amp: spring(0), k: 140, damp: 23.5 };   // k · damp: 손을 바로 따라오되 출렁이지 않게
  measureFold(s, d, pointer.local, pointer.snap);
  s.deformers.push(d);
  const ctr = slimeScreenCenter(s);
  pointer.foldScreen = Math.max(80, Math.hypot(ctr.x - pointer.start.x, ctr.y - pointer.start.y) * 1.4);
  pointer.mode = 'fold'; pointer.def = d;
  showAction('fold');
}
// 접기 시작할 때 지금 모양을 재요: 한가운데(접히는 선) · 방향 · 자리마다 윗면 높이 · 다 접힌 뒤 퍼질 중심
const FOLD_GRID = 28;
function measureFold(s, d, grab, snap) {
  // 누르기 전에 저장해 둔 모양으로 재요 (잡느라 눌린 자국 없이, 다시 계산하지 않아서 빨라요)
  const p = snap || s.geo.attributes.position.array, fl = s.floor;
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < p.length; i += 3) {
    x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 2]); z1 = Math.max(z1, p[i + 2]);
  }
  const hx = (x0 + x1) / 2, hz = (z0 + z1) / 2, half = Math.max(x1 - x0, z1 - z0) / 2 * 1.08;
  d.h = new THREE.Vector3(hx, 0, hz);
  d.u = new THREE.Vector3(hx - grab.x, 0, hz - grab.z);         // 잡은 곳 → 가운데
  if (d.u.lengthSq() < 1e-4) d.u.set(1, 0, 0);
  d.u.normalize();
  // 윗면 높이표 (FOLD_GRID × FOLD_GRID 칸)
  const N = FOLD_GRID, g = new Float32Array(N * N).fill(-99);
  d.gx0 = hx - half; d.gz0 = hz - half; d.gs = half * 2 / (N - 1);
  for (let i = 0; i < p.length; i += 3) {
    const ix = Math.round((p[i] - d.gx0) / d.gs), iz = Math.round((p[i + 2] - d.gz0) / d.gs);
    if (ix < 0 || iz < 0 || ix >= N || iz >= N) continue;
    const j = iz * N + ix; if (p[i + 1] > g[j]) g[j] = p[i + 1];
  }
  // 빈 칸은 이웃 칸으로 채우고, 슬라임 밖은 바닥 높이
  for (let pass = 0; pass < 2; pass++) {
    const src = g.slice();
    for (let iz = 0; iz < N; iz++) for (let ix = 0; ix < N; ix++) {
      const j = iz * N + ix; if (src[j] > -50) continue;
      let m = -99;
      for (let oz = -1; oz <= 1; oz++) for (let ox = -1; ox <= 1; ox++) {
        const x = ix + ox, z = iz + oz; if (x < 0 || z < 0 || x >= N || z >= N) continue;
        m = Math.max(m, src[z * N + x]);
      }
      g[j] = m;
    }
  }
  for (let j = 0; j < N * N; j++) g[j] = Math.max(fl, g[j] < -50 ? fl : g[j]);
  d.grid = g;
}
// 접기 시작할 때 잰 윗면 높이 (칸 사이는 부드럽게 이어요)
function foldTop(d, x, z) {
  const N = FOLD_GRID, fx = (x - d.gx0) / d.gs, fz = (z - d.gz0) / d.gs;
  const ix = Math.floor(fx), iz = Math.floor(fz);
  if (ix < 0 || iz < 0 || ix >= N - 1 || iz >= N - 1) return d.grid[0];
  const tx = fx - ix, tz = fz - iz, g = d.grid;
  const a = g[iz * N + ix] + (g[iz * N + ix + 1] - g[iz * N + ix]) * tx;
  const b = g[(iz + 1) * N + ix] + (g[(iz + 1) * N + ix + 1] - g[(iz + 1) * N + ix]) * tx;
  return a + (b - a) * tz;
}
function toMove(s) {
  releasePressDef();
  s.bakeShift = null;                 // 직접 옮기면 원래 자리로 돌아가는 움직임은 멈춰요
  s.squash.t = 0;
  pointer.mode = 'move';
  pointer.moveStart = hitPlaneY(0);
  pointer.slimeStart = s.pos.clone();
  sound.stopAll();
  showAction('move');
}

function onPointerDown(e) {
  if (pointer || e.button > 0) return;
  sound.ensure();
  const scr = toNDC(e);
  try { renderer.domElement.setPointerCapture(e.pointerId); } catch (err) {}
  canvasBox.classList.add('is-grabbing');
  const now = performance.now();
  pointer = { id: e.pointerId, start: scr, last: scr, t0: now, moved: 0, lastFlipX: scr.x, dir: 0, speed: 0 };
  stats.touches++;

  // 파츠 탭이 열려 있으면 파츠 끌기
  if (partsTabOpen) {
    const part = hitPart();
    if (part) {
      const owner = slimes.find(s => s.parts.includes(part));
      pointer.mode = 'part'; pointer.part = part; pointer.slime = owner;
      setActiveSlime(owner);
      selectPart(part);
      return;
    }
  }

  // 바풍을 누르면 → 펑
  const bap = hitBapung();
  if (bap) { popBapung(bap); pointer.mode = 'none'; return; }
  const hit = hitSlime();
  // 슬라임 바깥에서 시작 → 가로질러 그으면 자르기
  if (!hit) {
    pointer.mode = 'outside';
    pointer.cutStart = hitPlaneY(0.35);
    return;
  }
  const s = hit.slime;
  // 부푼 바풍을 누르면 → 펑
  if (s.dome && hit.rest.distanceTo(s.dome.c) < s.dome.r * 1.1 && s.dome.amp.v > 0.15) {
    popDome(s); pointer.mode = 'none'; return;
  }
  setActiveSlime(s);
  pointer.slime = s;
  pointer.hit = hit;
  pointer.uv = hit.uv;
  s.awake = true;
  // 두 번 톡 → 공기 넣기 (떼면 기포, 누르고 있으면 바풍)
  if (lastTap && now - lastTap.t < GESTURE.DOUBLE_MS && Math.hypot(scr.x - lastTap.x, scr.y - lastTap.y) < GESTURE.DOUBLE_PX) {
    lastTap = null;
    pointer.mode = 'air';
    kick(s, 0, 0.03);
    return;
  }
  // 가장자리에서 시작했는지 (접기 후보)
  pointer.local = s.mesh.worldToLocal(hit.point.clone());           // 지금 보이는 모양에서 잡은 곳
  pointer.snap = s.geo.attributes.position.array.slice();           // 누르기 전 모양 (접기를 시작할 때 바로 써요 → 멈칫하지 않게)
  pointer.rim = Math.hypot(pointer.local.x, pointer.local.z) > s.footR * GESTURE.FOLD_RIM;
  startPress(s, hit);
  showAction('press');
}

function onPointerMove(e) {
  if (!pointer || e.pointerId !== pointer.id) return;
  const scr = toNDC(e);
  const now = performance.now();
  const dxs = scr.x - pointer.last.x, dys = scr.y - pointer.last.y;
  const dist = Math.hypot(dxs, dys);
  pointer.moved += dist;
  const dt = Math.max(1, now - (pointer.lastT || pointer.t0)) / 1000;
  pointer.speed = lerp(pointer.speed, dist / dt, 0.3);
  pointer.lastT = now;
  const held = (now - pointer.t0) / 1000;
  const fromStart = Math.hypot(scr.x - pointer.start.x, scr.y - pointer.start.y);
  if (held < GESTURE.MOVE_HOLD && pointer.moved > 18) pointer.noHold = true;

  // 좌우로 흔들면 출렁여요
  if (pointer.slime && Math.abs(dxs) > 1.5 && pointer.mode === 'stretch') {
    const dir = Math.sign(dxs);
    if (pointer.dir && dir !== pointer.dir && Math.abs(scr.x - pointer.lastFlipX) > 24) {
      kick(pointer.slime, -dir * Math.min(Math.abs(scr.x - pointer.lastFlipX) / 70, 1.2) * 0.15, 0.01);
      pointer.lastFlipX = scr.x;
    }
    pointer.dir = dir;
  }
  pointer.last = scr;
  const s = pointer.slime;

  // 13-2. 누르던 중 → 움직임을 보고 무엇을 할지 정해요
  if (pointer.mode === 'press') {
    const c = slimeScreenCenter(s);
    const toC = { x: c.x - pointer.start.x, y: c.y - pointer.start.y }, mv = { x: scr.x - pointer.start.x, y: scr.y - pointer.start.y };
    const inward = (toC.x * mv.x + toC.y * mv.y) / ((Math.hypot(toC.x, toC.y) * Math.hypot(mv.x, mv.y)) || 1);
    const onSlime = hitSlime(s);
    const up = -mv.y / (Math.hypot(mv.x, mv.y) || 1);   // 1 = 화면 위쪽으로 곧게
    if (slimes.length > 1 && !pointer.noHold && held >= GESTURE.MOVE_HOLD && fromStart > 10) { toMove(s); }
    // 가장자리를 잡고 가운데 쪽으로 들어 올려 덮기 → 반으로 접기
    else if (pointer.rim && fromStart > GESTURE.FOLD_DIST && inward > GESTURE.FOLD_DIR && s.deformers.filter(d => d.type === 'fold').length < 8) { toFold(s); }
    // 가운데를 잡고 위로 천천히 끌어올리기 → 바풍
    else if (!pointer.rim && fromStart > GESTURE.BAP_DIST && up > 0.75 && pointer.speed < GESTURE.STRETCH_SPEED) { toBapung(s); }
    // 바깥쪽으로 당기거나 슬라임 밖으로 끌기, 또는 빠르게 잡아당기기 → 늘리기
    else if ((!onSlime && fromStart > 14) || (pointer.speed > GESTURE.STRETCH_SPEED && fromStart > GESTURE.STRETCH_DIST && (!pointer.rim || inward < GESTURE.FOLD_DIR))) { toStretch(s); }
    else {
      // 문지르기: 눌린 자리가 따라오고 색이 번져요
      if (onSlime) {
        pointer.def.c.lerp(onSlime.rest, 0.6);
        pointer.def.n.lerp(onSlime.restN, 0.6).normalize();
        if (onSlime.uv && pointer.uv) { smudge(s, pointer.uv, onSlime.uv, 0.5); mixTouch(s, FUSE.mixOnRub); }
        pointer.uv = onSlime.uv;
      }
      if (fromStart > 8) showAction('rub');
      sound.rub(s, pointer.speed);
      s.awake = true;
      return;
    }
  }

  if (pointer.mode === 'part') {
    const hit = hitSlime(s);
    if (hit) { pointer.part.dir.copy(hit.rest).normalize(); s.awake = true; }
  } else if (pointer.mode === 'stretch') {
    raycaster.setFromCamera(ndc, camera);
    const p = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(pointer.plane, p)) {
      const off = worldToLocalDir(s, p.sub(pointer.grab));
      const maxL = 2.2;
      if (off.length() > maxL) off.setLength(maxL);
      const d = pointer.def;
      d.ox.t = off.x; d.oy.t = off.y; d.oz.t = off.z;
      // 빠르게 당길수록 얇게
      const fast = clamp(pointer.speed / 1600, 0, 1);
      d.r = lerp(d.r, lerp(0.62, 0.3, fast), 0.15);
      d.thin = lerp(0.2, 0.55, fast);
      sound.stretch(s, off.length(), pointer.speed);
    }
    const hit = hitSlime(s);
    if (hit && hit.uv && pointer.uv) { smudge(s, pointer.uv, hit.uv, 0.45); pointer.uv = hit.uv; mixTouch(s, FUSE.mixOnRub); }
    s.awake = true;
  } else if (pointer.mode === 'fold') {
    const d = pointer.def;
    const prog = clamp(fromStart / pointer.foldScreen, 0, 1);   // 얼마나 들어 올려 덮었는지
    d.amp.t = Math.pow(prog, 0.9) * Math.PI * 0.92;             // 끄는 만큼 고르게 들려요
    sound.rub(s, pointer.speed * 0.6);
    s.awake = true;
  } else if (pointer.mode === 'bapung') {
    // 위로 끌어올릴수록 바풍이 커져요
    const b = s.bapung, upPx = Math.max(0, pointer.start.y - scr.y);
    b.size.t = clamp(pointer.bapBase + upPx / Math.max(200, stage.clientHeight) * 2.2, 0, 1);
    b.neck.amp.t = b.size.t * 0.2; b.neck.r = 0.4 + b.size.t * 0.85;
    s.awake = true;
  } else if (pointer.mode === 'outside') {
    if (fromStart > 16) {
      if (!pointer.cutting) { pointer.cutting = true; cutLine.classList.add('is-on'); showAction('cut'); }
      drawCutLine(pointer.start, scr);
    }
  } else if (pointer.mode === 'move' && pointer.moveStart) {
    const p = hitPlaneY(0);
    if (p) {
      s.pos.copy(pointer.slimeStart).add(p.sub(pointer.moveStart));
      s.pos.x = clamp(s.pos.x, -3.2, 3.2); s.pos.z = clamp(s.pos.z, -2, 1.6);
      s.targetPos.copy(s.pos);
      checkMerge(s);
    }
  }
}

function onPointerUp(e) {
  if (!pointer || e.pointerId !== pointer.id) return;
  const p = pointer;
  pointer = null;
  canvasBox.classList.remove('is-grabbing');
  showAction(null);
  const s = p.slime;
  const now = performance.now();
  const held = (now - p.t0) / 1000;
  const tap = held < 0.3 && p.moved < 12;

  if (p.mode === 'press') {
    // 손을 놓으면: 탄력 있게, 하지만 점성 있게 천천히 돌아와요
    const d = p.def;
    sound.release(s, d.amp.v / 0.28);
    const f = viscFlow(s); d.amp.t = 0; d.k = GRAVITY.backK * f; d.damp = GRAVITY.backDamp * Math.sqrt(f); d.released = true;   // 점성 있게 천천히 (묽을수록 빨리)
    s.squash.t = 0;
    kick(s, rand(-0.03, 0.03), -d.amp.v * 0.06);
    if (tap) {
      // 톡: 기포 위였으면 터뜨리고, 다음 톡을 기다려요 (두 번 톡 = 기포)
      setNDCFromScreen(p.start);
      const bh = hitBubble();
      if (bh && bh.slime === s) popBubble(s, bh.index);
      lastTap = { t: now, x: p.start.x, y: p.start.y };
    }
  } else if (p.mode === 'stretch') {
    const d = p.def;
    const len = Math.hypot(d.ox.v, d.oy.v, d.oz.v);
    sound.snap(s, len);
    if (len > 0.55) trapAir(s, len);   // 늘렸다 놓으면 작은 공기방울이 갇혀요
    // 놓으면 중력에 축 처지면서 묵직하게 몸통으로 돌아와요 (튕기지 않게)
    const f = viscFlow(s); d.ox.t = d.oy.t = d.oz.t = 0; d.k = GRAVITY.backK * f; d.damp = GRAVITY.backDamp * Math.sqrt(f); d.released = true;
    d.oy.vel -= Math.min(len, 1.5) * 0.8;
    kick(s, -Math.sign(d.ox.v) * Math.min(len, 1.5) * 0.05, 0.03);
  } else if (p.mode === 'fold') {
    const d = p.def, amount = Math.max(d.amp.v, d.amp.t) / Math.PI;   // 손이 끈 만큼으로 정해요 (접히는 쪽이 살짝 늦게 따라와도)
    if (amount > GESTURE.FOLD_COMMIT) {
      // 놓으면 끝까지 덮여 반대쪽 윗면에 딱 포개져요 → 17번 구역에서 한 덩어리로 퍼지기 시작
      d.amp.t = Math.PI; d.k = 110; d.damp = 21; d.closing = true; d.wait = 0;   // 빠르게 딱 덮여요 (튀지 않게)
      sound.foldSnap(s, amount);
    } else {
      // 조금만 들었다 놓으면 그대로 내려앉아요
      sound.plop(s, amount);
      d.amp.t = 0; d.k = 30; d.damp = 11; d.released = true;
      s.squash.t = 0;
    }
  } else if (p.mode === 'air') {
    // 두 번 톡 → 작은 기포
    addBubble(s, p.hit.rest, Math.round(rand(3, 5)));
    sound.gurgle(s);
  } else if (p.mode === 'outside') {
    cutLine.classList.remove('is-on');
    const end = hitPlaneY(0.35);
    if (p.cutting && p.cutStart && end && p.cutStart.distanceTo(end) > GESTURE.CUT_MIN && applyCut(p.cutStart, end)) sound.cut(activeSlime);
  } else if (p.mode === 'part') {
    syncPartPanel();
  } else if (p.mode === 'move') {
    sound.release(s, 0.4);
  } else if (p.mode === 'bapung') {
    const b = s.bapung;
    if (b.size.t < 0.1) removeBapung(s, true);          // 너무 작으면 그냥 꺼져요
    else { b.wob.vel += 4; sound.release(s, 0.3); }     // 놓으면 말랑하게 출렁이며 그대로
  }
}

// 접어서 합치기: 딱 포개지면(①) 두 겹이 한 덩어리가 돼요(②) → 중력에 천천히 원래 모양으로 퍼져요(③)
function updateFoldJoin(s, dt) {
  for (const d of s.deformers) {
    if (d.type !== 'fold' || !d.closing) continue;
    d.wait += dt;
    const ready = bakeStep(s, d, 2600);                         // 한 프레임에 조금씩
    if (ready && (d.amp.v > Math.PI * 0.93 || d.wait > 0.5)) { bakeFold(s, d); return; }
  }
}
// ② 딱 포개진 두 겹이 한 덩어리가 돼요: 슬라임의 새 모양 = 접은 방향으로 절반쯤 좁고 그만큼 두꺼운 모양
//    (부피는 거의 그대로). 겹쳐진 안쪽 면이 없는 깔끔한 한 덩어리라서
//    다시 누르기 · 늘리기 · 접기 · 자르기를 해도 망가지지 않아요.
//    덩어리 가운데(접혀 올라간 쪽)로 슬라임 위치를 옮겨서 화면에서는 그 자리 그대로 보여요.
const FOLD_SHAPE = { narrow: 0.56, thick: 1.8 };   // 접은 방향으로 좁아지는 비율 · 두꺼워지는 비율
// 접혀 합쳐진 모양을 지우고 원래 모양 · 원래 자리로 (모양 바꾸기 · 되돌리기 때)
function clearBake(s) {
  if (s.bakeShift && s.bakeHome) { s.pos.copy(s.bakeHome); s.targetPos.copy(s.bakeHome); }
  s.bakeR = null; s.bakeShift = null; s.bakeMix.v = s.bakeMix.t = s.bakeMix.vel = 0;
  s.morph = 0; s.morphFrom = null;
}
// 합쳐진 모양 계산을 프레임마다 조금씩 (덮이는 동안 미리 끝내서, 합쳐질 때 멈칫하지 않게)
function bakeStep(s, d, count) {
  const N = s.count, u = s.unit, fl = s.floor, ux = d.u.x, uz = d.u.z;
  if (!d.job) d.job = { R: new Float32Array(N), i: 0 };
  const job = d.job, R = job.R;
  // 새 모양 안쪽인지: 그 점을 원래 모양으로 되돌려 봐서 원래 모양 안에 들면 안쪽 (두께는 바닥을 기준으로 늘려요)
  const inside = (px, py, pz) => {
    const a = px * ux + pz * uz, b = -px * uz + pz * ux;
    const qa = a / FOLD_SHAPE.narrow, qy = py >= fl ? fl + (py - fl) / FOLD_SHAPE.thick : py;
    const qx = qa * ux - b * uz, qz = qa * uz + b * ux, ql = Math.hypot(qx, qy, qz) || 1e-6;
    return ql < s.radiusAt(qx / ql, qy / ql, qz / ql);
  };
  const end = Math.min(N, job.i + count);
  for (let i = job.i; i < end; i++) {
    const x = u[i * 3], y = u[i * 3 + 1], z = u[i * 3 + 2];
    let lo = 0, hi = 3.5;                                     // 가운데에서 그 방향으로 바깥 면까지 거리
    for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; if (inside(x * m, y * m, z * m)) lo = m; else hi = m; }
    R[i] = Math.max(0.03, lo);
  }
  job.i = end;
  return end >= N;
}
function bakeFold(s, d) {
  while (!bakeStep(s, d, 4000));                              // (남은 계산이 있으면 마저)
  const N = s.count, R = d.job.R, ux = d.u.x, uz = d.u.z;
  s.morphFrom = s.geo.attributes.position.array.slice();     // 지금(딱 포개진) 모양에서 이어 가요
  s.morphTop = s.floor; for (let k = 1; k < s.morphFrom.length; k += 3) s.morphTop = Math.max(s.morphTop, s.morphFrom[k]);
  for (const g of s.seams) { let m = 0; for (const i of g) m += R[i]; m /= g.length; for (const i of g) R[i] = m; }
  // 덩어리 가운데: 접힌 선에서 접혀 올라간 쪽으로
  const cx = d.h.x + ux * s.footR * 0.4, cz = d.h.z + uz * s.footR * 0.4, sc = s.worldScale();
  // 퍼지면서 원래 자리로 돌아오도록: 원래 자리(home) + 옮긴 만큼(shift) × 남은 접힘(bakeMix)
  const prevShift = s.bakeShift && s.bakeR ? s.bakeShift.clone().multiplyScalar(s.bakeMix.v) : new THREE.Vector3();
  s.bakeHome = s.targetPos.clone().sub(prevShift);
  s.bakeShift = prevShift.add(new THREE.Vector3(cx * sc, 0, cz * sc));
  s.pos.x += cx * sc; s.pos.z += cz * sc; s.targetPos.copy(s.bakeHome).add(s.bakeShift);
  s.group.position.x += cx * sc; s.group.position.z += cz * sc;
  s.morphDX = cx; s.morphDZ = cz; s.morph = 1;                // 위치를 옮긴 만큼 빼서 제자리에서 이어지게
  s.bakeHold = GRAVITY.flowHold;
  if (s.bapung) removeBapung(s);
  s.deformers = []; s.dome = null;
  s.bakeR = R; s.bakeMix.v = 1; s.bakeMix.vel = 0; s.bakeMix.t = s.bakeHold > 0 ? 1 : 0;   // ③ 중력에 천천히 원래 모양으로
  s.buildRest(); s.updateMesh();
  sound.merge(s);
  addBubble(s, null, 3, 0.012, 0.022);           // 접을 때 갇힌 아주 작은 공기
  s.awake = true;
}
function drawCutLine(a, b) {
  const l = cutLine.querySelector('line');
  l.setAttribute('x1', a.x); l.setAttribute('y1', a.y);
  l.setAttribute('x2', b.x); l.setAttribute('y2', b.y);
}

// 자르기: 바닥 위에 그은 선을 따라 세로로 잘라요 (실제로 잘린 슬라임이 있으면 true)
function applyCut(a, b) {
  let any = false;
  slimes.forEach(s => {
    const la = s.group.worldToLocal(a.clone()), lb = s.group.worldToLocal(b.clone());
    la.y = lb.y = 0;
    const seg = lb.clone().sub(la);
    const L = seg.length();
    if (L < 1e-3) return;
    const t = clamp(-la.dot(seg) / (L * L), 0, 1);
    const closest = la.clone().addScaledVector(seg, t);
    if (closest.length() > s.footR * 0.92) return;   // 이 슬라임을 지나가지 않으면 건너뛰기
    const n = new THREE.Vector3(-seg.z, 0, seg.x).normalize();
    const d = { type: 'cut', c: closest, n, amp: spring(0), k: 160, damp: 20, hold: 1.4 };
    d.amp.t = 1;
    s.deformers.push(d);
    kick(s, n.x * 0.3, 0.06);
    any = true;
  });
  return any;
}

// 길게 누르기 · 바풍 부풀리기처럼 "누르고 있는 동안" 계속되는 동작
function updateHold(dt) {
  if (!pointer || !pointer.slime) return;
  const s = pointer.slime;
  const held = (performance.now() - pointer.t0) / 1000;
  if (pointer.mode === 'press' && pointer.moved < 18 && held > 0.38) {
    // 길게 누르기: 주변으로 퍼지며 눌려요
    const g = Math.min(held - 0.38, 2.2);
    pointer.def.r = 0.3 + g * 0.22;
    pointer.def.amp.t = 0.3 + g * 0.08;
    s.squash.t = Math.min(0.08, g * 0.05);
    s.awake = true;
    showAction('hold');
    // 꾹 누르고 있으면 주변 공기방울이 하나씩 계속 뽁뽁
    if (held > pointer.nextSqueeze) { pointer.nextSqueeze = held + 0.22; squeezeBubbles(s, pointer.hit.point, 1, 0.8); }
  }
}


/* ---------- 14. 슬라임 합치기 ----------
   메타볼(Metaball) 방식으로 합쳐요.
   슬라임마다 "가운데에서 멀어질수록 옅어지는 힘(장)"이 있다고 보고,
   두 슬라임의 장을 더한 값이 문턱값(FUSE_T)이 되는 곳을 겉면으로 써요.
   그래서 가까워지면 마주 보는 면이 서로를 향해 늘어나고, 닿으면 사이에 다리(목)가 생겨요.

   ① 다가가기 : 장이 겹치기 시작하면 마주 보는 면이 살짝 늘어나요 (아직 각자 따로)
   ② 닿기     : 두 슬라임 사이 가운데까지 장이 문턱값을 넘으면 → 한 표면(A)이 두 덩어리를 함께 감싸요
                (경계선 · 겹친 면 없이 하나로 이어진 메쉬. B 의 표면은 숨기고 속 재료만 남겨요)
   ③ 합쳐지기 : 두 가운데가 점성 있게 끌어당겨지며 가까워질수록 목이 넓어지고 경계가 사라져요
   ④ 안정     : 가운데가 거의 겹치면 "방향별 반지름" 모양으로 넘겨 주고, 중력에 퍼지며 출렁여요 (bakeR)
   색은 14-4: 닿은 곳부터 번지고, 누르고 문지를수록 마블링이 촘촘해지며 섞여요. (끝까지 다 섞이지는 않아요)

   고치는 곳: 아래 FUSE 숫자 */
const FUSE = {
  rho: 1.3,             // 장이 미치는 거리 (슬라임 반지름의 몇 배). 클수록 멀리서부터 서로를 향해 늘어나요
  pullK: 4.5,           // 닿은 뒤 끌어당기는 힘 (클수록 빨리 합쳐져요)
  pullDamp: 3.6,        // 끌어당길 때의 점성 (클수록 끈적하게 천천히)
  drift: 0.35,          // 손을 놓았을 때 가까운 두 슬라임이 서로 다가가는 빠르기
  handoff: 0.07,        // 두 가운데가 이만큼(반지름 비율) 가까워지면 한 덩어리로 넘겨요
  sizeMix: 0.7,         // 합쳐진 크기: 작은 쪽 부피를 얼마나 더할지 (1 = 그대로 다)
  mixOnTouch: 0.035,    // 누를 때마다 색이 섞이는 정도
  mixOnRub: 0.003,      // 문지르거나 늘릴 때 (움직일 때마다) 섞이는 정도
  mixAuto: 0.3          // 합쳐지는 동안 저절로 섞이는 정도 (0 ~ 1)
};
const FUSE_T = (1 - 1 / (FUSE.rho * FUSE.rho)) ** 2;   // 혼자일 때 원래 겉면에서의 장 값
const FUSE_CUBE = 64;                                     // 모양을 미리 계산해 두는 방향 칸 수 (주사위 한 면당 64×64)
let fusion = null;     // 합쳐지는 중인 상태 (②~④) { A, B, axis, sep: spring, t }

function makeSecondSlime() {
  if (slimes.length > 1) return;
  const a = slimes[0];
  const st = Object.assign(clone(SLIME_DEFAULT), clone(SECOND_SLIME));
  const b = new Slime(st);
  slimes.push(b);
  a.targetPos.set(-1.55, 0, 0);
  b.pos.set(1.9, 0, 0.2);
  b.targetPos.set(1.7, 0, 0.1);
  b.scaleNow = 0.01;   // 작게 시작해서 톡 나타나기
  b.spawnWait = 1.2;   // 나타나서 자리 잡는 동안은 합쳐지지 않아요
  $('#guideMove').hidden = false;
  $('#whichSlime').hidden = false;
  $('#btnSecond').disabled = true;
  updateCameraTarget();
  setActiveSlime(b);
}
// (예전 이름 그대로 둬요: 다가가기 · 닿기 판정은 이제 updateFusion 이 매 순간 해요)
function checkMerge() {}


/* 14-1. 슬라임 하나의 장 (blob) */
// 방향별 반지름을 표로 미리 계산 (접혀 합쳐진 모양 bakeR 도 그대로 반영)
// 표는 주사위 6면 모양: 방향의 가장 큰 축으로 면을 고르고, 나머지 두 값으로 칸을 찾아요 (삼각함수가 없어 빨라요)
function cubeFace(x, y, z) {          // → [면 번호, u, v] (u, v 는 -1 ~ 1)
  const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
  if (ax >= ay && ax >= az) return x > 0 ? [0, -z / ax, -y / ax] : [1, z / ax, -y / ax];
  if (ay >= az) return y > 0 ? [2, x / ay, z / ay] : [3, x / ay, -z / ay];
  return z > 0 ? [4, x / az, -y / az] : [5, -x / az, -y / az];
}
function cubeDir(face, u, v) {        // 면 번호 · u · v → 방향 (cubeFace 의 반대)
  switch (face) {
    case 0: return [1, -v, -u]; case 1: return [-1, -v, u];
    case 2: return [u, 1, v];   case 3: return [u, -1, -v];
    case 4: return [u, -v, 1];  default: return [-u, -v, -1];
  }
}
function makeBlob(s) {
  const M = FUSE_CUBE, W = M + 1, R = new Float32Array(6 * W * W);
  let maxR = 0;
  for (let f = 0; f < 6; f++) for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) {
    const [x, y, z] = cubeDir(f, i / M * 2 - 1, j / M * 2 - 1), l = Math.hypot(x, y, z);
    const r = s.radiusAt(x / l, y / l, z / l);
    R[(f * W + j) * W + i] = r;
    if (r > maxR) maxR = r;
  }
  return { s, R, maxR, cx: 0, cy: 0, cz: 0, sc: 1 };
}
function blobPlace(b) {                 // 슬라임의 지금 위치 · 크기를 장에 반영
  const s = b.s, sc = s.worldScale();
  b.sc = sc; b.cx = s.pos.x; b.cy = -s.floor * sc; b.cz = s.pos.z;
  b.reach = b.maxR * sc * FUSE.rho;
}
function blobR(b, x, y, z) {            // 방향 → 반지름 (표에서 부드럽게 읽기)
  const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y, az = z < 0 ? -z : z;
  let f, u, v;
  if (ax >= ay && ax >= az) { f = x > 0 ? 0 : 1; u = (x > 0 ? -z : z) / ax; v = -y / ax; }
  else if (ay >= az) { f = y > 0 ? 2 : 3; u = x / ay; v = (y > 0 ? z : -z) / ay; }
  else { f = z > 0 ? 4 : 5; u = (z > 0 ? x : -x) / az; v = -y / az; }
  const M = FUSE_CUBE, W = M + 1;
  let fu = (u + 1) * 0.5 * M, fv = (v + 1) * 0.5 * M;
  const i = fu >= M ? M - 1 : fu | 0, j = fv >= M ? M - 1 : fv | 0;
  fu -= i; fv -= j;
  const R = b.R, i0 = (f * W + j) * W + i, i1 = i0 + W;
  const a = R[i0] + (R[i0 + 1] - R[i0]) * fu, c = R[i1] + (R[i1 + 1] - R[i1]) * fu;
  return a + (c - a) * fv;
}
// 세계 좌표 한 점에서 이 슬라임의 장 값 (겉면 = FUSE_T, 안쪽일수록 큼, 멀면 0)
function blobField(b, x, y, z) {
  const dx = x - b.cx, dy = y - b.cy, dz = z - b.cz;
  const d2 = dx * dx + dy * dy + dz * dz;
  if (d2 >= b.reach * b.reach) return 0;
  const d = Math.sqrt(d2);
  if (d < 1e-6) return 1;
  const R = blobR(b, dx / d, dy / d, dz / d) * b.sc * FUSE.rho;
  const q = d2 / (R * R);
  return q >= 1 ? 0 : (1 - q) * (1 - q);
}

// 광선(O + d·t)을 따라가며 "안쪽 → 바깥쪽"으로 넘어가는 곳 찾기 (inside(t) 가 true 면 안쪽)
// t0 = 지난번 값에서 시작해서 몇 번만에 찾아요 (매 순간 다시 계산해도 가볍게)
function marchOut(inside, t0, step) {
  let lo, hi, t = t0, n = 0;
  if (inside(t)) {
    lo = t;
    do { t += step; step *= 1.5; n++; } while (inside(t) && n < 24);
    hi = t;
  } else {
    hi = t;
    do { t = Math.max(0, t - step); step *= 1.5; n++; } while (t > 0 && !inside(t) && n < 24);
    lo = t;
  }
  for (let k = 0; k < 6; k++) { const m = (lo + hi) * 0.5; if (inside(m)) lo = m; else hi = m; }
  return (lo + hi) * 0.5;
}


/* 14-2. ① 다가가기: 각자 자기 겉면을 유지하되, 마주 보는 면이 서로의 장 때문에 늘어나요 */
function approachShape(s, own, other) {
  const N = s.count, u = s.unit, r = s.rest, sc = own.sc;
  if (!s.fuseT || s.fuseT.length !== N) s.fuseT = new Float32Array(N);
  const tPrev = s.fuseT, ox = own.cx, oy = own.cy, oz = own.cz;
  let px = 0, py = 0, pz = 0, dx = 0, dy = 0, dz = 0;
  // 안쪽 = 두 장의 합이 문턱값 이상, 단 상대 슬라임 쪽 영역(상대 장이 더 센 곳)에 들어가면 멈춰요 → 겹치지 않게
  const inside = t => {
    const x = ox + dx * t, y = oy + dy * t, z = oz + dz * t;
    const fo = blobField(other, x, y, z);
    if (fo === 0) return t < px;                               // 상대 장 밖: 원래 겉면 그대로
    const fs = blobField(own, x, y, z);
    return fs + fo >= FUSE_T && fs >= fo;
  };
  let changed = false;
  for (let i = 0; i < N; i++) {
    dx = u[i * 3]; dy = u[i * 3 + 1]; dz = u[i * 3 + 2];
    const R0 = blobR(own, dx, dy, dz) * sc;
    // 원래 겉면에서 상대 장이 0 이면 계산할 필요 없어요 (반대편 대부분)
    if (blobField(other, ox + dx * R0, oy + dy * R0, oz + dz * R0) === 0) { tPrev[i] = R0; px = R0; }
    else { px = R0; tPrev[i] = marchOut(inside, tPrev[i] > 0 ? tPrev[i] : R0, R0 * 0.05); changed = true; }
    const t = tPrev[i] / sc;
    r[i * 3] = dx * t; r[i * 3 + 1] = dy * t; r[i * 3 + 2] = dz * t;
  }
  s.fuseBulged = true;
  s.awake = true;
  return changed;
}

// 두 슬라임 사이 가운데 선을 따라 장이 끊기지 않으면 → 닿았어요
function touching(a, b) {
  for (let k = 1; k < 12; k++) {
    const f = k / 12;
    const x = lerp(a.cx, b.cx, f), y = lerp(a.cy, b.cy, f) * 0.6, z = lerp(a.cz, b.cz, f);
    if (blobField(a, x, y, z) + blobField(b, x, y, z) < FUSE_T) return false;
  }
  return true;
}


/* 14-3. ②~④ 하나로 합쳐지기 */
// 합쳐지는 동안 안쪽 기포 · 반짝이 · 파츠는 덩어리 가운데를 따라 조금만(INSIDE_FOLLOW) 움직여요
// → 다 합쳐진 뒤에도 각자 원래 있던 쪽에 남아요 (한가운데로 몰리지 않게)
const INSIDE_FOLLOW = 0.45;
function insideShift(s, out) {
  const v = s.fuseShift;
  if (v) { out[0] += v.x; out[1] += v.y; out[2] += v.z; }
}
function startFusion(A, B, bA, bB) {
  const axis = new THREE.Vector3(bB.cx - bA.cx, 0, bB.cz - bA.cz);
  const sep = axis.length();
  axis.divideScalar(sep || 1);
  const vA = bA.sc ** 3, vB = bB.sc ** 3;
  fusion = { A, B, bA, bB, axis, sep: spring(sep), wA: vA / (vA + vB), t: 0, mixAt: 0,
             a0: new THREE.Vector3(bA.cx, 0, bA.cz), b0: new THREE.Vector3(bB.cx, 0, bB.cz) };
  fusion.sep.t = 0;
  A.merging = B.merging = true;
  // 접혀 합쳐진 모양이 퍼지는 중이었다면 그 자리에서 멈춰요 (장 표에 이미 그 모양이 들어 있어요)
  [A, B].forEach(s => { s.bakeR = null; s.bakeShift = null; s.bakeMix.v = s.bakeMix.t = s.bakeMix.vel = 0; s.morph = 0; s.morphFrom = null; });
  A.fuseT = A.fuseT && A.fuseT.length === A.count ? A.fuseT : new Float32Array(A.count);
  A.fuseT.fill(0);
  B.mesh.visible = false;                // B 의 겉면은 숨기고, A 의 겉면 하나가 두 덩어리를 감싸요
  B.contact.visible = false;
  B.fuseHidden = true;
  if (pointer && (pointer.slime === A || pointer.slime === B)) { if (pointer.def) releasePressDef(); pointer.mode = 'none'; }
  if (A.bapung) removeBapung(A, true);
  if (B.bapung) removeBapung(B, true);
  A.deformers = []; A.dome = null;
  startColorMix(A, B, axis);
  kick(A, 0, 0.12);                       // 닿는 순간 살짝 꾹
  sound.merge(A);
  setActiveSlime(A);
}

// 매 순간: 다가가기 / 닿기 판정 / 합쳐지기
function updateFusion(dt) {
  if (fusion) { stepFusion(dt); return; }
  if (slimes.length < 2) return;
  const [A, B] = slimes;
  if (B.spawnWait > 0) { B.spawnWait -= dt; return; }          // 새 슬라임이 나타나서 자리 잡는 중
  // 장(모양 표)은 가까워지기 시작할 때 한 번만 계산해요
  const near = () => {
    if (!A.fuseBlob) A.fuseBlob = makeBlob(A);
    if (!B.fuseBlob) B.fuseBlob = makeBlob(B);
    blobPlace(A.fuseBlob); blobPlace(B.fuseBlob);
    return [A.fuseBlob, B.fuseBlob];
  };
  const dist = Math.hypot(A.pos.x - B.pos.x, A.pos.z - B.pos.z);
  const reachA = (A.fuseBlob ? A.fuseBlob.maxR : A.footR * 1.2) * A.worldScale() * FUSE.rho;
  const reachB = (B.fuseBlob ? B.fuseBlob.maxR : B.footR * 1.2) * B.worldScale() * FUSE.rho;
  if (dist > reachA + reachB) {
    // 멀어지면 원래 모양으로
    [A, B].forEach(s => { if (s.fuseBulged) { s.fuseBulged = false; s.buildRest(); } s.fuseBlob = null; });
    return;
  }
  const [bA, bB] = near();
  if (touching(bA, bB)) { startFusion(A, B, bA, bB); stepFusion(dt); return; }
  // 손으로 잡고 있지 않으면 서로를 향해 천천히 다가가요 (끌어당기는 느낌)
  const held = pointer && pointer.mode === 'move';
  if (!held && dist < (reachA + reachB) * 0.78) {
    const dir = new THREE.Vector3(B.pos.x - A.pos.x, 0, B.pos.z - A.pos.z).normalize();
    const overlap = clamp(1 - dist / (reachA + reachB), 0, 1);
    const v = FUSE.drift * (0.3 + overlap) * dt;
    A.pos.addScaledVector(dir, v * 0.5); A.targetPos.copy(A.pos);
    B.pos.addScaledVector(dir, -v * 0.5); B.targetPos.copy(B.pos);
    blobPlace(bA); blobPlace(bB);
  }
  approachShape(A, bA, bB);
  approachShape(B, bB, bA);
}

function stepFusion(dt) {
  const F = fusion, A = F.A, B = F.B, bA = F.bA, bB = F.bB;
  if (!slimes.includes(A) || !slimes.includes(B)) { fusion = null; return; }   // 초기화 등으로 사라졌으면 멈춤
  F.t += dt;
  // ③ 점성 있게 끌어당기기 (가운데 사이 거리 → 0)
  stepSpring(F.sep, FUSE.pullK, FUSE.pullDamp, dt);
  const sep = Math.max(0, F.sep.v);
  const cx = bA.cx * F.wA + bB.cx * (1 - F.wA), cz = bA.cz * F.wA + bB.cz * (1 - F.wA);   // 무게 중심은 그대로
  const ax = F.axis.x, az = F.axis.z;
  A.pos.set(cx - ax * sep * (1 - F.wA), 0, cz - az * sep * (1 - F.wA)); A.targetPos.copy(A.pos);
  B.pos.set(cx + ax * sep * F.wA, 0, cz + az * sep * F.wA); B.targetPos.copy(B.pos);
  blobPlace(bA); blobPlace(bB);
  // 안쪽 내용물은 덩어리가 움직인 만큼의 일부만 따라가요
  const shiftOf = (s, b, c0) => (s.fuseShift || (s.fuseShift = new THREE.Vector3()))
    .set(c0.x - b.cx, 0, c0.z - b.cz).multiplyScalar((1 - INSIDE_FOLLOW) / b.sc);
  shiftOf(A, bA, F.a0); shiftOf(B, bB, F.b0);

  // A 의 겉면 하나로 두 덩어리 감싸기
  fusedShape(F);

  // 합쳐지는 동안 색이 저절로 조금씩 섞여요
  const m = A.mixState;
  if (m) m.p = Math.max(m.p, Math.min(FUSE.mixAuto, F.t / 3 * FUSE.mixAuto));
  if (Math.random() < dt * 1.2) sound.merge(A);

  // ④ 가운데가 거의 겹치면 한 덩어리로 넘겨요
  const rA = bA.maxR * bA.sc;
  if (sep < rA * FUSE.handoff || F.t > 6) finishFusion(F);
}

// A 의 표면 점마다: 두 가운데를 잇는 선 위의 한 점에서 그 점의 방향으로 광선을 쏘아
// 두 장을 더한 겉면에 붙여요. (A 쪽 방향 → A 가운데 근처에서, B 쪽 방향 → B 가운데 근처에서 출발)
// → 목이 가늘 때도 두 덩어리 모두 매끈하게 감싸고, 가운데가 겹치면 보통 모양과 똑같아져요
function fusedShape(F) {
  const A = F.A, bA = F.bA, bB = F.bB, N = A.count, u = A.unit, r = A.rest, sc = bA.sc;
  const tPrev = A.fuseT, ax = F.axis.x, az = F.axis.z;
  let ox = 0, oy = 0, oz = 0, dx = 0, dy = 0, dz = 0;
  const inside = t => {
    const x = ox + dx * t, y = oy + dy * t, z = oz + dz * t;
    return blobField(bA, x, y, z) + blobField(bB, x, y, z) >= FUSE_T;
  };
  let top = -9, foot = 0;
  for (let i = 0; i < N; i++) {
    dx = u[i * 3]; dy = u[i * 3 + 1]; dz = u[i * 3 + 2];
    const f = (dx * ax + dz * az + 1) * 0.5;           // 0 = A 쪽 끝, 1 = B 쪽 끝
    ox = lerp(bA.cx, bB.cx, f); oy = lerp(bA.cy, bB.cy, f); oz = lerp(bA.cz, bB.cz, f);
    const guess = tPrev[i] > 0 ? tPrev[i] : lerp(blobR(bA, dx, dy, dz) * bA.sc, blobR(bB, dx, dy, dz) * bB.sc, f);
    const t = tPrev[i] = marchOut(inside, guess, guess * 0.06 + 0.01);
    // 세계 위치 → A 기준 좌표
    const lx = (ox + dx * t - bA.cx) / sc, ly = (oy + dy * t - bA.cy) / sc, lz = (oz + dz * t - bA.cz) / sc;
    r[i * 3] = lx; r[i * 3 + 1] = ly; r[i * 3 + 2] = lz;
    if (ly > top) top = ly;
    const h = Math.hypot(lx, lz); if (h > foot) foot = h;
  }
  A.topY = top;
  A.fuseFoot = foot;
  A.awake = true;
}

// ④ 한 덩어리로: 지금 모양을 새 크기의 "방향별 반지름"(bakeR)으로 넘겨 주면,
//    기존 접기와 같은 방식으로 중력에 천천히 퍼지며 원래 슬라임 모양이 돼요
function finishFusion(F) {
  const A = F.A, B = F.B, bA = F.bA;
  fusion = null;
  // 새 크기 (부피를 더한 만큼)
  const sa = A.settings.size, sb = B.settings.size;
  const newSize = Math.min(140, Math.cbrt(sa * sa * sa + sb * sb * sb * FUSE.sizeMix));
  const oldSc = A.worldScale();
  const oldOrigin = new THREE.Vector3(bA.cx, bA.cy, bA.cz);
  // 속 재료 · 기포의 지금 세계 위치를 먼저 적어 둬요 (새 기준으로 다시 붙이려고)
  const carry = collectInsides(A).concat(collectInsides(B));
  A.fuseShift = null; B.fuseShift = null;

  A.scaleNow = newSize / 100;
  A.settings.size = Math.round(newSize);
  const sc = A.worldScale();
  const newOrigin = new THREE.Vector3(A.pos.x, -A.floor * sc, A.pos.z);
  // 지금 보이는 겉면 → 새 기준 좌표
  const pos = A.geo.attributes.position.array, N = A.count, u = A.unit, R = new Float32Array(N);
  const from = new Float32Array(pos.length);
  for (let i = 0; i < N; i++) {
    const wx = oldOrigin.x + A.rest[i * 3] * oldSc, wy = oldOrigin.y + A.rest[i * 3 + 1] * oldSc, wz = oldOrigin.z + A.rest[i * 3 + 2] * oldSc;
    const lx = (wx - newOrigin.x) / sc, ly = (wy - newOrigin.y) / sc, lz = (wz - newOrigin.z) / sc;
    R[i] = Math.max(0.03, lx * u[i * 3] + ly * u[i * 3 + 1] + lz * u[i * 3 + 2]);
    from[i * 3] = (oldOrigin.x + pos[i * 3] * oldSc - newOrigin.x) / sc;
    from[i * 3 + 1] = (oldOrigin.y + pos[i * 3 + 1] * oldSc - newOrigin.y) / sc;
    from[i * 3 + 2] = (oldOrigin.z + pos[i * 3 + 2] * oldSc - newOrigin.z) / sc;
  }
  for (const g of A.seams) { let m = 0; for (const i of g) m += R[i]; m /= g.length; for (const i of g) R[i] = m; }
  clearBake(A);
  A.fuseBulged = false; A.fuseBlob = null; A.merging = false;
  A.deformers = []; A.dome = null;
  A.bakeR = R; A.bakeMix.v = A.bakeMix.t = 1; A.bakeMix.vel = 0;
  A.bakeHold = 0.35; A.bakeMix.t = 1;          // 잠깐 그대로 있다가 퍼지기 시작
  A.morphFrom = from; A.morphDX = 0; A.morphDZ = 0; A.morph = 1;
  A.morphTop = A.floor; for (let k = 1; k < from.length; k += 3) A.morphTop = Math.max(A.morphTop, from[k]);
  A.group.scale.setScalar(sc);
  A.group.position.copy(newOrigin);
  A.buildRest();
  // 속 재료 · 기포 · 재료를 새 기준으로 다시 붙이기 (보이던 자리 그대로)
  placeInsides(A, carry, newOrigin, sc);
  A.updateMesh();

  // 색: 저장했다 불러와도 섞인 느낌이 남도록 설정도 마블링으로
  A.settings.colorMode = 'marble';
  A.settings.colors = [A.settings.colors[0], B.settings.colors[0], A.settings.colors[1] === B.settings.colors[0] ? B.settings.colors[1] : A.settings.colors[1]];
  if (A.mixState) A.mixState.p = Math.max(A.mixState.p, FUSE.mixAuto * 1.1);

  B.parts = [];                                   // (옮겨 붙였으니 B 쪽 목록은 비워요)
  B.dispose();
  slimes.splice(slimes.indexOf(B), 1);
  A.targetPos.copy(A.pos);
  kick(A, 0.35, 0.2);                             // 하나가 되며 출렁
  sound.merge(A);
  $('#guideMove').hidden = true;
  $('#whichSlime').hidden = true;
  $('#btnSecond').disabled = false;
  activeSlime = null;
  setActiveSlime(A);
  updateCameraTarget();
  A.awake = true;
}

// 속 재료 · 기포 · 뿌린 재료의 세계 위치 모으기
function collectInsides(s) {
  const out = [], v = new THREE.Vector3();
  s.group.updateMatrixWorld();
  s.parts.forEach(p => { p.obj.getWorldPosition(v); out.push({ kind: 'part', item: p, from: s, w: v.clone() }); });
  s.bubbles.forEach(b => { if (b.world) out.push({ kind: 'bubble', item: b, from: s, w: s.group.localToWorld(b.world.clone()) }); });
  Object.keys(s.sprinkles).forEach(k => s.sprinkles[k].forEach(it => {
    const len = it.q.length() || 1e-6, d = it.q.clone().divideScalar(len), p = new THREE.Vector3();
    s.restPoint(d.x, d.y, d.z, 1 - len, p);
    out.push({ kind: 'sprinkle', key: k, item: it, from: s, w: s.group.localToWorld(p) });
  }));
  return out;
}
function placeInsides(A, list, origin, sc) {
  const col = new THREE.Color();
  list.forEach(e => {
    const L = e.w.clone().sub(origin).divideScalar(sc);
    const len = L.length() || 1e-6, d = L.clone().divideScalar(len);
    const R = A.radiusAt(d.x, d.y, d.z);
    if (e.kind === 'part') {
      const p = e.item;
      p.dir.copy(d);
      if (p.inside) p.depth = clamp(1 - len / R, 0.1, 0.6);
      if (e.from !== A) { e.from.group.remove(p.obj); A.group.add(p.obj); A.parts.push(p); }
    } else if (e.kind === 'bubble') {
      e.item.q.copy(d).multiplyScalar(Math.min(0.8, len / R));
      if (e.from !== A && A.bubbles.length < 90) A.bubbles.push(e.item);
    } else {
      e.item.q.copy(d).multiplyScalar(len / R);
      if (e.from !== A) A.sprinkles[e.key].push(e.item);
    }
  });
  Object.keys(A.sprinkles).forEach(k => {
    const mesh = A.sprinkleMeshes[k], items = A.sprinkles[k];
    if (items.length > mesh.instanceMatrix.count) items.splice(0, items.length - mesh.instanceMatrix.count);
    items.forEach((it, i) => mesh.setColorAt(i, col.set(it.color)));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });
}


/* 14-4. 색 섞기
   두 슬라임의 색 그림을 따로 보관해 두고, "어느 쪽 색을 쓸지"를 방향마다 정해서 다시 그려요.
   - 처음: 두 덩어리가 닿은 곳(경계)만 혀처럼 번져 들어가요
   - 섞일수록(p ↑): 경계가 물결치며 휘감기고, 줄무늬(마블링)가 점점 촘촘해져요
   - 누르거나 문지르면 p 가 조금씩 올라가요. 그만 만지면 그 상태 그대로 남아요 (완전히 한 색이 되지는 않아요) */
const MIX_W = 384, MIX_H = 192;   // 색 섞기 계산 크기 (크면 줄무늬가 또렷하지만 무거워요)
let mixDirs = null;
function mixDirTable() {
  if (mixDirs) return mixDirs;
  mixDirs = new Float32Array(MIX_W * MIX_H * 3);
  for (let y = 0; y < MIX_H; y++) {
    const th = (y + 0.5) / MIX_H * Math.PI, st = Math.sin(th), cy = Math.cos(th);
    for (let x = 0; x < MIX_W; x++) {
      const ph = (x + 0.5) / MIX_W * Math.PI * 2, k = (y * MIX_W + x) * 3;
      mixDirs[k] = -Math.cos(ph) * st; mixDirs[k + 1] = cy; mixDirs[k + 2] = Math.sin(ph) * st;
    }
  }
  return mixDirs;
}
function snapPixels(canvas) {
  const c = document.createElement('canvas');
  c.width = MIX_W; c.height = MIX_H;
  const g = c.getContext('2d');
  g.drawImage(canvas, 0, 0, MIX_W, MIX_H);
  return g.getImageData(0, 0, MIX_W, MIX_H).data;
}
function startColorMix(A, B, axis) {
  const canvas = document.createElement('canvas');
  canvas.width = MIX_W; canvas.height = MIX_H;
  A.mixState = {
    a: snapPixels(A.canvas), b: snapPixels(B.canvas), ax: axis.x, az: axis.z,
    p: 0, shown: -1, wait: 0, ph: rand(0, 6), canvas, ctx: canvas.getContext('2d'), img: null
  };
  A.mixState.img = A.mixState.ctx.createImageData(MIX_W, MIX_H);
}
// 만질 때 더 섞이기 (13번 구역의 누르기 · 문지르기 · 늘리기에서 불러요)
function mixTouch(s, amount) {
  if (s && s.mixState) s.mixState.p = Math.min(1, s.mixState.p + amount);
}
function renderColorMix(s) {
  const m = s.mixState, D = mixDirTable(), out = m.img.data, A = m.a, B = m.b;
  const p = m.p, ph = m.ph, ax = m.ax, az = m.az;
  const soft = 0.035 + 0.12 * p;                       // 경계의 부드러움
  const reach = 0.22 + 1.1 * p;                        // 번지는 범위 (닿은 곳 → 점점 넓게)
  const amp = 0.1 + 0.55 * p;                          // 경계가 휘감기는 정도
  const marble = smoothstep(0.12, 0.6, p);             // 휘감기는 줄기가 생기는 정도
  const freq = 1.2 + 4.5 * p;                          // 줄기 촘촘함
  const twist = 0.8 + 1.8 * p;                         // 줄기가 휘어지는 정도
  const blend = smoothstep(0.7, 1, p) * 0.62;          // 아주 많이 섞였을 때 고르게 (끝까지 줄기는 조금 남아요)
  for (let i = 0, k = 0; i < out.length; i += 4, k += 3) {
    const x = D[k], y = D[k + 1], z = D[k + 2];
    const a = x * ax + z * az;                         // -1 = A 쪽, +1 = B 쪽
    // 휘감기는 물결 (3D 방향으로 계산해서 이음새가 없어요)
    const n = Math.sin(4.1 * x + ph + 2.2 * Math.sin(3.3 * z + 0.7 * ph)) * 0.45
            + Math.sin(5.3 * z + 2.1 + 1.8 * Math.sin(4.7 * y + ph)) * 0.35
            + Math.sin(7.9 * y + 3.1 * x + ph * 1.3) * 0.2;
    const near = Math.exp(-(a * a) / (reach * reach));
    const w = a + amp * n * near;
    let t = smoothstep(-soft, soft, w);                // 0 = A 색, 1 = B 색
    if (marble > 0) {
      // 한 번 더 비튼 물결로 줄기를 휘감고, 줄기마다 굵기를 다르게 → 등고선 같지 않은 마블링
      const n2 = Math.sin(6.3 * (x + 0.45 * n) + 1.7 * ph) * 0.5 + Math.sin(5.1 * (z - 0.45 * n) + 2.3) * 0.3 + Math.sin(8.7 * (y + 0.35 * n) + ph) * 0.2;
      const vein = 0.5 + 0.5 * Math.sin((w * freq + n2 * twist) * Math.PI);
      const thick = 0.42 + 0.22 * Math.sin(n * 3.1 + ph);
      const sharp = smoothstep(thick - 0.1, thick + 0.1, vein);
      t = t + (sharp - t) * marble * near;
    }
    const ca = (1 - t) * (1 - blend) + 0.5 * blend, cb = 1 - ca;
    out[i] = A[i] * ca + B[i] * cb;
    out[i + 1] = A[i + 1] * ca + B[i + 1] * cb;
    out[i + 2] = A[i + 2] * ca + B[i + 2] * cb;
    out[i + 3] = 255;
  }
  m.ctx.putImageData(m.img, 0, 0);
  s.ctx.save();
  s.ctx.imageSmoothingEnabled = true;
  s.ctx.drawImage(m.canvas, 0, 0, TEX_W, TEX_H);
  s.ctx.restore();
  s.texDirty = true;
  m.shown = p;
}
// 매 순간: 섞인 정도가 바뀌었으면 (너무 자주는 말고) 다시 그려요
function updateColorMix(s, dt) {
  const m = s.mixState;
  if (!m) return;
  m.wait -= dt;
  if (m.wait <= 0 && Math.abs(m.p - m.shown) > 0.008) { renderColorMix(s); m.wait = 0.08; }
}


/* ---------- 15. 꾸미기 패널 연결 ---------- */
function openTab(name) {
  $$('.slime__tab').forEach(t => t.classList.toggle('is-on', t.dataset.tab === name));
  $$('.slime__body').forEach(b => b.classList.toggle('is-on', b.dataset.body === name));
  partsTabOpen = name === 'parts';
  updateHint();
}

function updateHint() { showAction(null); }

// 지금 고른 슬라임의 설정값을 패널에 표시
function syncPanel() {
  const st = activeSlime.settings;
  const setChips = (group, val) => $$(`[data-group="${group}"] .slime__chip`).forEach(c => c.classList.toggle('is-on', c.dataset.val === String(val)));
  setChips('colorMode', st.colorMode);
  setChips('texture', st.texture);
  setChips('gloss', st.gloss);
  setChips('imgWrap', st.imgWrap);
  setChips('which', slimes.indexOf(activeSlime));
  setChips('clarity', st.opacity < 25 ? 0 : st.opacity < 78 ? 55 : 95);
  $$('[data-range]').forEach(r => { r.value = st[r.dataset.range]; });
  $$('#colorSlots input').forEach((inp, i) => {
    inp.value = st.colors[i];
    inp.parentElement.hidden = st.colorMode === 'rainbow' || (st.colorMode === 'solid' && i > 0);
  });
  $('#colorSlots .slime__note').textContent = st.colorMode === 'rainbow' ? '무지개는 색이 자동으로 정해져요' : '동그라미를 눌러 색을 직접 골라요';
  syncPartPanel();
}

let composeQueued = false;
function queueCompose(slime) {
  if (composeQueued) return;
  composeQueued = true;
  requestAnimationFrame(() => { composeQueued = false; composeTexture(slime); if (slime.settings.texture === 'glitter') colorFlakes(slime); applyMaterial(slime); });
}

function setupPanel() {
  $$('.slime__tab').forEach(t => t.addEventListener('click', () => openTab(t.dataset.tab)));

  // 칩 버튼 묶음
  $$('[data-group]').forEach(group => {
    group.addEventListener('click', e => {
      const chip = e.target.closest('.slime__chip');
      if (!chip) return;
      const g = group.dataset.group, v = chip.dataset.val;
      const s = activeSlime, st = s.settings;
      if (g === 'which') { setActiveSlime(slimes[+v]); return; }
      if (g === 'partPlace') { if (selectedPart) { selectedPart.inside = v === 'inside'; syncPartPanel(); findOwner(selectedPart).awake = true; } return; }
      if (g === 'colorMode') { st.colorMode = v; composeTexture(s); applyMaterial(s); }
      if (g === 'texture') { st.texture = v; st.opacity = TEXTURE_OPACITY[v]; composeTexture(s); applyMaterial(s); }
      if (g === 'clarity') { st.opacity = +v; applyMaterial(s); }
      if (g === 'gloss') { st.gloss = v; applyMaterial(s); }
      if (g === 'imgWrap') { st.imgWrap = v; composeTexture(s); }
      s.awake = true;
      syncPanel();
    });
  });

  // 슬라이더
  $$('[data-range]').forEach(r => r.addEventListener('input', () => {
    const s = activeSlime, key = r.dataset.range;
    s.settings[key] = +r.value;
    if (key === 'opacity' || key === 'shine') applyMaterial(s);
    if (key === 'imgAlpha') queueCompose(s);
    if (key === 'opacity') syncPanel();
    if (key === 'visc') { removeBapung(s); s.deformers = []; s.dome = null; clearBake(s); s.buildRest(); }   // 점도 → 모양
    if (key === 'visc' || key === 'size') updateCameraTarget();                                              // 폭이 바뀌면 화면에 맞게
    s.awake = true;
  }));

  // 색 고르기
  $$('#colorSlots input').forEach(inp => inp.addEventListener('input', () => {
    activeSlime.settings.colors[+inp.dataset.slot] = inp.value;
    queueCompose(activeSlime);
  }));

  // 파츠 고르기 · 편집
  $('#partPalette')?.addEventListener('click', e => {
    const b = e.target.closest('.slime__part');
    if (!b) return;
    const p = addPart(activeSlime, b.dataset.part, { inside: false });
    selectPart(p);
  });
  $$('[data-part]').forEach(r => r.addEventListener('input', () => {
    if (!selectedPart) return;
    selectedPart[r.dataset.part] = r.dataset.part === 'depth' ? +r.value / 100 : +r.value;
    findOwner(selectedPart).awake = true;
  }));
  $('#partColor')?.addEventListener('input', e => {
    if (!selectedPart) return;
    selectedPart.color = e.target.value;
    const owner = findOwner(selectedPart);
    rebuildPart(owner, selectedPart);
  });
  $('#btnPartDelete')?.addEventListener('click', () => {
    if (!selectedPart) return;
    const owner = findOwner(selectedPart);
    disposePart(selectedPart);
    owner.parts.splice(owner.parts.indexOf(selectedPart), 1);
    selectPart(null);
  });

  // 이미지
  $('#imgInput')?.addEventListener('change', e => { readUploadFiles(e.target.files); e.target.value = ''; });
  $('#btnImgClear')?.addEventListener('click', () => { activeSlime.settings.imgs = []; composeTexture(activeSlime); });

  // 저장 · 합치기 · 초기화
  $('#btnSecond')?.addEventListener('click', makeSecondSlime);
  $('#btnSave')?.addEventListener('click', saveSlime);
  $('#btnResetShape')?.addEventListener('click', () => resetShape(activeSlime));
  $('#btnResetCustom')?.addEventListener('click', resetCustom);
  $('#btnClearParts')?.addEventListener('click', () => { activeSlime.parts.forEach(disposePart); activeSlime.parts = []; selectPart(null); });
  $('#btnSnap')?.addEventListener('click', snapImage);
  // 소리 켜기 · 끄기 · 볼륨
  const sBtn = $('#btnSound'), vol = $('#slimeVol');
  const syncSound = () => { if (!sBtn) return; sBtn.textContent = sound.on ? '소리 켜짐' : '소리 꺼짐'; sBtn.classList.toggle('is-on', !sound.on); sBtn.setAttribute('aria-pressed', sound.on ? 'true' : 'false'); };
  sBtn?.addEventListener('click', () => { sound.setOn(!sound.on); syncSound(); });
  if (vol) vol.value = Math.round(sound.vol * 100);
  vol?.addEventListener('input', () => sound.setVol(vol.value / 100));
  vol?.addEventListener('change', () => { sound.ensure(); sound.press(activeSlime, 0.7); setTimeout(() => sound.release(activeSlime, 0.6), 180); });
  syncSound();
  // 재료 뿌리기 (파츠 탭): 슬라임 앞쪽 여기저기에 톡톡
  $('#sprinkleBtns')?.addEventListener('click', e => {
    const b = e.target.closest('[data-sprinkle]');
    if (!b) return;
    sound.ensure();
    for (let i = 0; i < 3; i++) sprinkle(activeSlime, randomFrontDir(), b.dataset.sprinkle);
    sound.sprinkle(b.dataset.sprinkle);
  });
  $('#btnFull')?.addEventListener('click', toggleFull);
}

function findOwner(part) { return slimes.find(s => s.parts.includes(part)) || activeSlime; }
function selectPart(part) {
  selectedPart = part;
  syncPartPanel();
}
function syncPartPanel() {
  const box = $('#partEdit');
  const p = selectedPart && slimes.some(s => s.parts.includes(selectedPart)) ? selectedPart : null;
  box.hidden = !p;
  if (!p) return;
  $$('[data-group="partPlace"] .slime__chip').forEach(c => c.classList.toggle('is-on', c.dataset.val === (p.inside ? 'inside' : 'surface')));
  $('[data-part="size"]').value = p.size;
  $('[data-part="rot"]').value = p.rot;
  $('[data-part="depth"]').value = Math.round(p.depth * 100);
  $('#partDepthRow').hidden = !p.inside;
  $('#partColorWrap').hidden = p.type === 'image';
  $('#partColor').value = p.color;
}


/* ---------- 16. 저장 · 불러오기 · 이미지 저장 · 전체 화면 · 초기화 ---------- */
function readSaves() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || []; } catch (e) { return []; }
}
function writeSaves(list) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(list)); return true; }
  catch (e) { alert('저장 공간이 부족해요. 오래된 저장을 지우고 다시 시도해 주세요.'); return false; }
}
// 저장용으로 이미지를 작게 줄이기
function smallSrc(src) {
  const e = loadImage(src);
  return e.img.naturalWidth ? shrinkImage(e.img, 256) : src;
}
function captureCanvas(maxSize) {
  renderer.render(scene, camera);
  const c = renderer.domElement;
  const s = Math.min(c.width, c.height);
  const out = document.createElement('canvas');
  out.width = out.height = maxSize;
  out.getContext('2d').drawImage(c, (c.width - s) / 2, (c.height - s) / 2, s, s, 0, 0, maxSize, maxSize);
  return out.toDataURL('image/jpeg', 0.82);
}
function saveSlime() {
  const s = activeSlime;
  const data = {
    time: Date.now(),
    thumb: captureCanvas(160),
    settings: Object.assign(clone(s.settings), { imgs: s.settings.imgs.map(smallSrc) }),
    parts: s.parts.map(p => ({ type: p.type, color: p.color, src: p.src ? smallSrc(p.src) : '', dir: p.dir.toArray(), inside: p.inside, depth: p.depth, size: p.size, rot: p.rot }))
  };
  const list = readSaves();
  list.unshift(data);
  while (list.length > SAVE_MAX) list.pop();
  if (writeSaves(list)) renderSaves();
}
function loadSlime(data) {
  const s = activeSlime;
  s.parts.forEach(disposePart);
  s.parts = [];
  s.settings = Object.assign(clone(SLIME_DEFAULT), clone(data.settings));
  resetShape(s, true);
  s.scaleNow = s.settings.size / 100;
  s.buildRest();
  composeTexture(s);
  applyMaterial(s);
  (data.parts || []).forEach(p => addPart(s, p.type, p));
  selectPart(null);
  syncPanel();
}
function renderSaves() {
  const box = $('#saveList');
  box.textContent = '';
  readSaves().forEach((data, i) => {
    const item = document.createElement('div');
    item.className = 'slime__save';
    const load = document.createElement('button');
    load.type = 'button';
    load.className = 'slime__save-load';
    load.setAttribute('aria-label', '이 슬라임 불러오기');
    const img = document.createElement('img');
    img.alt = '';
    img.src = data.thumb;
    load.appendChild(img);
    load.addEventListener('click', () => loadSlime(data));
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'slime__save-del';
    del.setAttribute('aria-label', '저장 지우기');
    del.textContent = '×';
    del.addEventListener('click', () => { const list = readSaves(); list.splice(i, 1); writeSaves(list); renderSaves(); });
    const time = document.createElement('p');
    time.className = 'slime__save-time';
    const d = new Date(data.time);
    time.textContent = `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    item.append(load, del, time);
    box.appendChild(item);
  });
}

function snapImage() {
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = 'my-slime.png';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function toggleFull() {
  const btn = $('#btnFull');
  if (document.fullscreenElement) { document.exitFullscreen(); return; }
  if (stage.classList.contains('is-full')) { stage.classList.remove('is-full'); btn.textContent = '전체 화면'; return; }
  if (stage.requestFullscreen) stage.requestFullscreen().catch(() => { stage.classList.add('is-full'); btn.textContent = '작게 보기'; });
  else { stage.classList.add('is-full'); btn.textContent = '작게 보기'; }
}
document.addEventListener('fullscreenchange', () => { $('#btnFull').textContent = document.fullscreenElement ? '작게 보기' : '전체 화면'; });

// 슬라임 모양 되돌리기 (만진 흔적 · 기포 · 재료 · 색 번짐 지우기)
function resetShape(s, quiet) {
  removeBapung(s);
  s.deformers = [];
  s.dome = null;
  if (s.bakeR) { clearBake(s); s.buildRest(); }
  s.bubbles = [];
  Object.keys(s.sprinkles).forEach(k => { s.sprinkles[k] = []; });
  [s.squash, s.swayX, s.swayZ].forEach(sp => { sp.v = sp.t = sp.vel = 0; });
  if (!quiet) { composeTexture(s); kick(s, 0.2, 0.15); }
  s.awake = true;
}
function resetCustom() {
  const s = activeSlime;
  s.settings = clone(slimes.indexOf(s) === 1 ? Object.assign(clone(SLIME_DEFAULT), SECOND_SLIME) : SLIME_DEFAULT);
  s.scaleNow = s.settings.size / 100;
  s.deformers = []; s.dome = null; clearBake(s);
  s.buildRest();
  composeTexture(s);
  applyMaterial(s);
  syncPanel();
}


/* ---------- 17. 매 순간 그리기 ---------- */
const clock = new THREE.Clock();
let slowFrames = 0;

function updateSlime(s, dt, time) {
  // 17-1. 크기 · 위치 부드럽게 따라가기
  if (!s.merging) {   // 합쳐지는 중에는 위치 · 크기를 14번 구역(updateFusion)이 정해요
    const target = s.settings.size / 100;
    s.scaleNow = lerp(s.scaleNow, target, 1 - Math.exp(-dt * 8));
    if (!pointer || pointer.slime !== s || pointer.mode !== 'move') s.pos.lerp(s.targetPos, 1 - Math.exp(-dt * 5));
  }
  if (!slimes.includes(s)) return;   // 합쳐져서 사라졌으면 끝

  updateFoldJoin(s, dt);
  if (s.morph > 0) { s.morph = Math.max(0, s.morph - dt / GRAVITY.joinTime); if (!s.morph) s.morphFrom = null; }
  if (s.bakeR) {
    // 접혀 합쳐진 모양 → 중력에 천천히 원래 모양으로 퍼져요
    if (s.bakeHold > 0) { s.bakeHold -= dt; if (s.bakeHold <= 0) s.bakeMix.t = 0; }
    const vf = viscFlow(s);                                         // 묽을수록 빨리 퍼져요
    stepSpring(s.bakeMix, GRAVITY.flowK * vf, GRAVITY.flowDamp * Math.sqrt(vf), dt);
    if (s.bakeShift) {
      // 퍼지는 만큼 원래 자리로 (덩어리가 얇은 쪽으로 흘러내리는 것처럼 보여요)
      const t = s.bakeHome.clone().addScaledVector(s.bakeShift, Math.max(0, s.bakeMix.v));
      s.pos.copy(t); s.targetPos.copy(t);
    }
    if (s.bakeMix.v < 0.002 && isResting(s.bakeMix)) { s.bakeR = null; s.bakeShift = null; s.bakeMix.v = s.bakeMix.t = 0; }
    s.buildRest();
  }
  updateBapung(s, dt);
  // 17-2. 스프링 계산
  s.deformers.forEach(d => {
    if (d.type === 'stretch') { stepSpring(d.ox, d.k, d.damp, dt); stepSpring(d.oy, d.k, d.damp, dt); stepSpring(d.oz, d.k, d.damp, dt); }
    else stepSpring(d.amp, d.k, d.damp, dt);
    if (d.hold != null && (!pointer || pointer.def !== d)) {
      d.hold -= dt;
      if (d.hold <= 0 && !d.released) { d.amp.t = 0; d.k = d.type === 'cut' ? 5 : 3.5; d.damp = d.type === 'cut' ? 4.2 : 3.8; d.released = true; }
    }
  });
  s.deformers = s.deformers.filter(d => {
    if (!d.released) return true;
    if (d.type === 'stretch') return !(isResting(d.ox) && isResting(d.oy) && isResting(d.oz) && Math.abs(d.ox.v) < 1e-3);
    return !(isResting(d.amp) && Math.abs(d.amp.v) < 1e-3);
  });
  stepSpring(s.squash, 90, 7, dt);
  // 바풍: 큰 공기방울 개수만큼 빵빵하게 → 터질수록 조금씩 가라앉아요
  s.air.t = s.dome && s.dome.bapung ? 0.25 * Math.max(0, s.dome.amp.v) : 0;
  stepSpring(s.air, 45, 7, dt);
  stepSpring(s.swayX, 55, 5, dt);     // 출렁임도 점성 있게 (덜 통통 튀게)
  stepSpring(s.swayZ, 55, 5, dt);

  const moving = s.deformers.some(d => d.type === 'stretch' ? !(isResting(d.ox) && isResting(d.oy) && isResting(d.oz)) : !isResting(d.amp))
    || !!s.bakeR || s.morph > 0 || !isResting(s.squash) || !isResting(s.air) || !isResting(s.swayX) || !isResting(s.swayZ) || s.merging || (pointer && pointer.slime === s);
  if (moving) s.awake = true;

  // 17-3. 위치 · 크기 반영
  const sc = s.worldScale();
  s.group.scale.setScalar(sc);
  s.group.position.set(s.pos.x, -s.floor * sc, s.pos.z);
  const fp = s.footR * sc * 2.6 * (1 + s.squash.v * 0.6);
  s.contact.scale.set(fp, fp * 0.85, 1);
  s.contact.position.set(s.pos.x, 0.002, s.pos.z);
  if (fusion && fusion.A === s) {
    // 합쳐지는 중: 그림자도 두 덩어리를 함께 덮어요
    const F = fusion, w = (F.bA.maxR * F.bA.sc + F.bB.maxR * F.bB.sc + Math.max(0, F.sep.v)) * 1.35;
    s.contact.scale.set(w, w * 0.8, 1);
    s.contact.position.set(lerp(F.A.pos.x, F.B.pos.x, 1 - F.wA), 0.002, lerp(F.A.pos.z, F.B.pos.z, 1 - F.wA));
  }

  // 17-4. 표면 다시 계산 (움직일 때만 → 가만히 있을 땐 쉬어요)
  if (s.awake && !s.fuseHidden) {
    s.prepareDeform();
    s.updateMesh();
    if (s.merging || s.fuseBulged) s.restN.set(s.geo.attributes.normal.array);   // 늘어난 · 합쳐진 모양에서 누를 방향
    if (!moving) s.awake = false;
  } else s.prepareDeform();

  // 17-5. 기포 · 반짝이 · 재료 · 파츠
  updateBubbles(s, dt, time);
  if (s.glitterMesh.visible) placeInstances(s, s.glitterMesh, s.flakes, dt, true);
  placeInstances(s, s.sprinkleMeshes.glitter, s.sprinkles.glitter, dt, true);
  placeInstances(s, s.sprinkleMeshes.bead, s.sprinkles.bead, dt, false);
  placeInstances(s, s.sprinkleMeshes.powder, s.sprinkles.powder, dt, false);
  s.parts.forEach(p => placePart(s, p));
  updateColorMix(s, dt);
  if (s.texDirty) { s.tex.needsUpdate = true; s.texDirty = false; }
}

let frameErrors = 0;
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 1 / 30);
  const time = clock.elapsedTime;
  try {
    updateHold(dt);
    updateFusion(dt);
    slimes.slice().forEach(s => updateSlime(s, dt, time));
    updateBurst(dt);
  } catch (e) {
    if (frameErrors++ < 3) console.error('[슬라임] 움직임 계산 오류', e);   // 오류가 나도 화면은 계속 그려요
  }
  camDist = lerp(camDist, camDistTarget, 1 - Math.exp(-dt * 3));
  placeCamera();
  renderer.render(scene, camera);
  try { arFrame(performance.now()); } catch (e) { if (frameErrors++ < 3) console.error('[슬라임] 캠 모드 오류', e); }

  // 너무 느리면 화면 해상도를 조금 낮춰요
  if (dt > 0.03) slowFrames++; else slowFrames = Math.max(0, slowFrames - 1);
  if (slowFrames > 90 && pixelRatio > 1) {
    pixelRatio = Math.max(1, pixelRatio - 0.25);
    renderer.setPixelRatio(pixelRatio);
    resizeStage();
    slowFrames = 0;
  }
}


/* ---------- 18. 게임 결과 모으기 ----------
   지금은 끝이 없는 놀이라 점수가 없어요.
   나중에 CHART 에 기록할 때 이 함수 하나만 불러 쓰면 돼요. */
const stats = { startedAt: Date.now(), touches: 0, pops: 0 };
function getSlimeGameResult() {
  return {
    game: 'slime',
    playSeconds: Math.round((Date.now() - stats.startedAt) / 1000),   // 논 시간(초)
    touches: stats.touches,                                          // 만진 횟수
    pops: stats.pops                                                 // 터뜨린 기포 수
  };
}
window.getSlimeGameResult = getSlimeGameResult;


/* ---------- 19. ASMR 소리 (Web Audio 로 직접 만들어요 — 소리 파일 없음) ----------
   날카로운 소리 없이, 물기 있는 '찰박 · 쫀득' 소리로 편안하게.
   (모든 소리가 마지막에 부드러운 필터를 한 번 더 지나서 높은 쇳소리가 나지 않아요)
   질감(클리어 · 젤리 · 버터 · 플러피 · 글리터)과 퍼진 정도(둥근 · 납작 · 늘어진)에 따라
   음 높이 · 끈적함 · 물방울 소리의 양이 달라져요. 소리 성격은 19-1 의 숫자만 고치면 돼요. */
const SOUND_KEY = 'nms:slimeSound';
const sound = (function () {
  // 19-1. 질감별 소리 성격
  //  f: 기본 음색(높을수록 맑게, 그래도 낮은 편) · wet: 찰박이는 물기 · body: 묵직함 · drop: 물방울 '톡' 양 · shine: 반짝 소리
  const TEX = {
    clear:   { f: 2000, wet: 1.0,  body: 0.6,  drop: 1.2, shine: 0 },
    jelly:   { f: 1600, wet: 1.0,  body: 0.8,  drop: 1.0, shine: 0 },
    butter:  { f: 850,  wet: 0.6,  body: 1.1,  drop: 0.45, shine: 0 },
    fluffy:  { f: 1150, wet: 0.5,  body: 0.7,  drop: 1.3, shine: 0 },
    glitter: { f: 1750, wet: 0.95, body: 0.75, drop: 1.0, shine: 1 }
  };
  //  퍼진 정도: 둥글수록 두툼하고 낮게, 늘어질수록 쫀득하고(끈적한 소리 ↑) 조금 높게
  const SHAPE = {
    round: { pitch: 0.82, thick: 1.25, sticky: 0.8 },
    flat:  { pitch: 1.0,  thick: 1.0,  sticky: 1.0 },
    free:  { pitch: 1.12, thick: 0.85, sticky: 1.3 }
  };
  const SOFT_CUT = 4300;   // 이보다 높은 소리는 깎아서 귀가 편하게 (Hz) — 낮출수록 먹먹, 올릴수록 또렷

  let saved = { on: true, vol: 0.7 };
  try { Object.assign(saved, JSON.parse(localStorage.getItem(SOUND_KEY)) || {}); } catch (e) {}
  let ctx = null, master = null, noiseBuf = null, bed = null, lastMove = 0, budget = 0, budgetT = 0, rubT = 0;

  function ensure() {
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        const soft = ctx.createBiquadFilter();             // 전체 소리를 한 번 더 부드럽게
        soft.type = 'lowpass'; soft.frequency.value = SOFT_CUT; soft.Q.value = 0.5;
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -20; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.2;
        master = ctx.createGain();
        master.connect(soft).connect(comp).connect(ctx.destination);
        // 바탕 소음: 거친 하얀 소음 대신, 부드러운 '분홍빛' 소음
        const len = Math.floor(ctx.sampleRate * 2), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + w * 0.029; b1 = 0.985 * b1 + w * 0.032; b2 = 0.95 * b2 + w * 0.048;
          d[i] = (b0 + b1 + b2 + w * 0.02) * 2.2;
        }
        noiseBuf = b;
        applyVol();
      }
      if (ctx.state === 'suspended') ctx.resume();
    } catch (e) { console.warn('audio', e); }
  }
  const ok = () => saved.on && ctx && ctx.state === 'running';
  function applyVol() { if (master) master.gain.setTargetAtTime(saved.on ? saved.vol : 0, ctx.currentTime, 0.03); }
  function persist() { try { localStorage.setItem(SOUND_KEY, JSON.stringify(saved)); } catch (e) {} }
  function prof(s) {
    const st = (s || activeSlime).settings;
    const v = viscOf(st) / 50, A = v < 1 ? SHAPE.free : SHAPE.flat, B = v < 1 ? SHAPE.flat : SHAPE.round, t = v < 1 ? v : v - 1;
    const sh = { pitch: lerp(A.pitch, B.pitch, t), thick: lerp(A.thick, B.thick, t), sticky: lerp(A.sticky, B.sticky, t) };
    return Object.assign({}, TEX[st.texture] || TEX.jelly, sh, { big: Math.sqrt(st.size / 100) });
  }

  // 19-2. 소리 재료 (모두 천천히 시작하고 부드럽게 사라져요 — 딱딱 끊기는 소리 없음)
  function swish(t, dur, f0, f1, gain, q) {
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf;
    f.type = 'lowpass'; f.Q.value = q || 0.9;
    f.frequency.setValueAtTime(Math.min(SOFT_CUT, f0), t);
    f.frequency.exponentialRampToValueAtTime(Math.max(60, Math.min(SOFT_CUT, f1)), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + Math.max(0.012, Math.min(0.04, dur * 0.3)));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(master);
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
  }
  // 맑은 '찰박': 물이 튀듯 짧고 또렷한 소리 (공명을 살짝 줘서 맑게, 너무 높지 않게)
  function slap(t, f, gain, dur) {
    dur = dur || 0.07;
    const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf;
    bp.type = 'bandpass'; bp.Q.value = 1.6;
    bp.frequency.setValueAtTime(Math.min(SOFT_CUT * 0.9, f * 1.25), t);
    bp.frequency.exponentialRampToValueAtTime(Math.max(200, f * 0.6), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp).connect(g).connect(master);
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
  }
  function tone(t, f0, f1, dur, gain) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }
  // 물방울 '톡' 하나: 낮고 동그란 소리 (위로 살짝 올라가는 물방울 소리)
  function drop(t, f, gain) {
    tone(t, f, f * 1.7, 0.045, gain);
    slap(t, f * 2.2, gain * 0.7, 0.035);
  }
  // 찰박이는 물방울 여러 개 (한꺼번에 너무 많지 않게 개수 제한)
  function drops(t, n, spread, p, gain) {
    const now = ctx.currentTime;
    if (now - budgetT > 0.12) { budgetT = now; budget = 0; }
    n = Math.min(n, 8 - budget);
    budget += Math.max(0, n);
    for (let i = 0; i < n; i++) drop(t + Math.random() * spread, p.f * 0.5 * p.pitch * rand(0.8, 1.4), gain * rand(0.5, 1));
  }
  function shimmer(t, n) {   // 글리터: 아주 작고 둥근 반짝 소리
    for (let i = 0; i < n; i++) { const f = rand(1300, 1900); tone(t + i * rand(0.05, 0.1), f, f * 1.01, 0.25, 0.018); }
  }
  // 문지르거나 늘릴 때 계속 나는 '찰박 · 쭈욱' 바탕 소리
  function startBed(s) {
    stopBed();
    const p = prof(s);
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; src.loop = true;
    f.type = 'bandpass'; f.frequency.value = p.f * 0.8 * p.pitch; f.Q.value = 0.9;
    g.gain.value = 0.0001;
    src.connect(f).connect(g).connect(master);
    src.start();
    bed = { src, f, g, p };
  }
  function stopBed() {
    if (!bed) return;
    const b = bed; bed = null;
    b.g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
    b.src.stop(ctx.currentTime + 0.5);
  }

  // 19-3. 상황별 소리
  return {
    ensure,
    get on() { return saved.on; },
    get vol() { return saved.vol; },
    setOn(v) { saved.on = v; ensure(); applyVol(); persist(); },
    setVol(v) { saved.vol = v; applyVol(); persist(); },
    // 누를 때: 쫀득하게 눌리는 '촵'
    press(s, strength) {
      if (!ok()) return;
      const p = prof(s), t = ctx.currentTime + 0.005, k = strength || 1;
      tone(t, 130 * p.pitch / p.big, 65 * p.pitch, 0.16, 0.16 * p.body * p.thick * k);
      slap(t, p.f * p.pitch, 0.34 * p.wet * k, 0.08);
      swish(t + 0.01, 0.18, p.f * 0.8 * p.pitch, p.f * 0.3 * p.pitch, 0.16 * p.wet * k);
      drops(t + 0.03, Math.round(3 * p.drop * k), 0.2, p, 0.07);
      if (p.shine) shimmer(t + 0.06, 2);
      rubT = 0;
    },
    // 손을 뗄 때: 살짝 달라붙었다 떨어지는 '쪽'
    release(s, depth) {
      if (!ok()) return;
      stopBed();
      const p = prof(s), t = ctx.currentTime + 0.005, k = clamp(depth || 0.5, 0.25, 1.2);
      tone(t, 200 * p.pitch, 340 * p.pitch, 0.06, 0.08 * p.sticky * k);
      slap(t + 0.01, p.f * 1.1 * p.pitch, 0.2 * p.sticky * k, 0.06);
      drops(t + 0.02, Math.round(2 * p.sticky * p.drop), 0.2, p, 0.06);
    },
    // 문지를 때: 계속 나는 '쉬익' 소리 없이, 움직인 만큼 가끔 작고 부드러운 '찹'
    rub(s, speed) {
      if (!ok()) return;
      const p = prof(s), now = ctx.currentTime, v = clamp(speed / 2500, 0, 1);
      if (v < 0.04 || now - rubT < 0.22 - 0.1 * v) return;
      rubT = now;
      slap(now, p.f * 0.75 * p.pitch * rand(0.85, 1.1), (0.035 + 0.05 * v) * p.wet, 0.05);
      if (Math.random() < 0.3 * p.drop) drop(now + 0.03, p.f * 0.45 * p.pitch * rand(0.9, 1.2), 0.03);
    },
    // 늘릴 때: '쉬익' 없이, 끈적하게 늘어나는 낮은 '쩌억'만 가끔
    stretch(s, len, speed) {
      if (!ok()) return;
      const p = prof(s), now = ctx.currentTime, v = clamp(speed / 2500, 0, 1);
      if (v < 0.05 || now - rubT < 0.28 - 0.1 * v) return;
      rubT = now;
      tone(now, 150 * p.pitch * (1 + clamp(len, 0, 2) * 0.25), 110 * p.pitch, 0.12, (0.03 + 0.04 * v) * p.sticky);
      if (Math.random() < 0.35 * p.sticky) drop(now + 0.04, p.f * 0.45 * p.pitch * rand(0.9, 1.2), 0.03);
    },
    // 늘린 걸 놓을 때: '촥' 돌아붙는 소리
    snap(s, len) {
      if (!ok()) return;
      stopBed();
      const p = prof(s), t = ctx.currentTime + 0.01, k = clamp(len, 0.2, 1.3);
      slap(t, p.f * 0.9 * p.pitch, 0.36 * k * p.wet + 0.08, 0.1);
      tone(t, 110 * p.pitch, 55, 0.16, 0.15 * k * p.thick);
      drops(t + 0.04, Math.round(3 * p.drop * k), 0.25, p, 0.06);
    },
    // 접힌 걸 놓을 때: '철퍽'
    plop(s, amount) {
      if (!ok()) return;
      stopBed();
      const p = prof(s), t = ctx.currentTime + 0.01, k = clamp(amount, 0.2, 1);
      slap(t, p.f * 0.75 * p.pitch, 0.38 * k, 0.12);
      tone(t, 120 * p.pitch, 58, 0.18, 0.2 * k * p.thick);
      drops(t + 0.05, Math.round(4 * p.drop * k), 0.3, p, 0.06);
    },
    // 자를 때: '스윽 · 촵'
    cut(s) {
      if (!ok()) return;
      const p = prof(s), t = ctx.currentTime + 0.01;
      swish(t, 0.2, 1800, 600, 0.12, 0.7);
      swish(t + 0.08, 0.22, p.f * 0.9 * p.pitch, p.f * 0.3, 0.26 * p.wet);
      drops(t + 0.12, Math.round(4 * p.drop), 0.3, p, 0.06);
    },
    // 작은 기포가 생길 때: 보글
    gurgle(s) {
      if (!ok()) return;
      const p = prof(s), t = ctx.currentTime + 0.01;
      for (let i = 0; i < 3; i++) drop(t + i * rand(0.06, 0.1), rand(300, 420) * p.pitch, 0.08);
    },
    // 바풍: 공기가 빵빵하게 들어갈 때 '푸욱 · 꿀렁'
    airFill(s, len) {
      if (!ok()) return;
      const p = prof(s), t = ctx.currentTime + 0.12, k = clamp(len, 0.5, 1.6);
      swish(t, 0.5, 300, 900 * p.pitch, 0.16 * k, 0.8);          // 공기가 쑥 빨려 드는 소리
      tone(t + 0.15, 90 * p.pitch, 140 * p.pitch, 0.3, 0.16 * k);  // 꿀렁 부풀어 오르는 소리
      for (let i = 0; i < 4; i++) drop(t + 0.2 + i * rand(0.07, 0.12), rand(260, 380) * p.pitch, 0.07);
    },
    // 공기방울이 터질 때: 뽁 (큰 바풍 방울은 더 낮고 둥글게)
    bubblePop(s, r, big) {
      if (!ok()) return;
      const p = prof(s), t = ctx.currentTime + 0.005;
      const f = (big ? 260 : 560) * p.pitch / clamp(r / 0.05, 0.7, 1.8);
      tone(t, f * 1.5, f * 0.7, big ? 0.09 : 0.05, big ? 0.3 : 0.16);
      slap(t, (big ? 1300 : 2100) * p.pitch, big ? 0.3 : 0.18, big ? 0.09 : 0.05);
      if (big) drops(t + 0.04, 2, 0.12, p, 0.06);
    },
    // 딱 접힐 때: 맑게 '찰싹' + 묵직하게 '툭'
    foldSnap(s, amount) {
      if (!ok()) return;
      stopBed();
      const p = prof(s), t = ctx.currentTime + 0.06, k = clamp(amount, 0.3, 1);
      slap(t, p.f * 1.1 * p.pitch, 0.45 * k, 0.09);
      slap(t + 0.02, p.f * 0.6 * p.pitch, 0.3 * k, 0.14);
      tone(t, 130 * p.pitch, 60, 0.18, 0.22 * p.thick);
      drops(t + 0.06, 3, 0.25, p, 0.06);
    },
    // 바풍이 부풀 때: 공기가 쑤욱 들어가는 소리 + 꿀렁
    inflate(s, amp) {
      if (!ok()) return;
      const p = prof(s), t = ctx.currentTime + 0.01;
      swish(t, 0.7, 350, 1200 * p.pitch, 0.14, 0.8);
      tone(t + 0.2, 80 * p.pitch, 120 * p.pitch, 0.4, 0.14);
      for (let i = 0; i < 3; i++) drop(t + 0.25 + i * rand(0.08, 0.14), rand(400, 560) * p.pitch, 0.06);
    },
    inflateStop() {},
    // 바풍이 터질 때: 크고 맑은 '펑' (클수록 낮고 크게)
    domePop(s, amp) {
      if (!ok()) return;
      const p = prof(s), t = ctx.currentTime + 0.005, k = clamp(amp || 0.6, 0.3, 1.1);
      tone(t, 260 * p.pitch / (0.7 + k * 0.4), 70, 0.22, 0.42 * k + 0.1);
      slap(t, p.f * 1.2 * p.pitch, 0.5 * k, 0.12);
      swish(t, 0.3, 2600, 260, 0.3 * k, 0.8);
      drops(t + 0.06, 6, 0.4, p, 0.07);
    },
    // 재료 뿌리기: 사르륵
    sprinkle(kind) {
      if (!ok()) return;
      const t = ctx.currentTime + 0.01;
      if (kind === 'powder') swish(t, 0.4, 1600, 700, 0.07, 0.6);
      else if (kind === 'bead') for (let i = 0; i < 4; i++) drop(t + i * rand(0.05, 0.1), rand(500, 700), 0.06);
      else shimmer(t, 4);
    },
    // 합쳐지는 동안: 천천히 찹찹
    merge(s) {
      if (!ok()) return;
      const p = prof(s), t = ctx.currentTime + 0.01;
      tone(t, 110 * p.pitch, 70, 0.25, 0.14 * p.thick);              // 두 면이 꾹 붙는 '꾸욱'
      swish(t, 0.3, p.f * 0.6, p.f * 0.2, 0.14 * p.wet);
      drops(t + 0.08, 2, 0.25, p, 0.04);
    },
    stopAll() { if (ctx) stopBed(); }
  };
})();

/* ---------- 20. 웹캠 AR 모드 (실제 손 + 가상 테이블 + 3D 슬라임) ----------
   캠을 켜면 웹캠 영상이 무대 배경이 되고, 그 앞에 밝은 스튜디오 테이블과 슬라임이 놓여요.
   3D 손 모델은 만들지 않아요. 실제 손이 그대로 보이고, 손이 슬라임 앞에 있을 때는
   웹캠 영상에서 손 · 팔 모양만 오려 슬라임 위에 다시 그려서 손이 슬라임을 가리게 해요.
   영상과 손 인식은 모두 이 브라우저 안에서만 처리하고, 저장하거나 어디로도 보내지 않아요.

   20-1 설정값 (감도는 여기 숫자만 고쳐요)
   20-2 화면 요소 · 상태
   20-3 가상 테이블
   20-4 카메라 켜기 · 끄기 (권한 거부 · 미지원이면 마우스 조작 그대로)
   20-5 손 인식 · 손 모양 오리기 프로그램 불러오기
   20-6 좌표 바꾸기 (웹캠 → 무대 화면) · 떨림 보정
   20-7 손 추적 (양손 구분 · 잠깐 가려져도 튀지 않게)
   20-8 손동작 → 슬라임: 검지로 콕(누르기 · 문지르기 · 접기) · 집기(잡고 옮기기) · 양손 늘리기 · 모으기 · 흔들기
   20-9 손이 슬라임을 가리게 그리기 · 닿을 곳 표시 · 미리보기
   20-10 상태 표시 · 버튼 · 매 프레임 */

/* 20-1 설정값 */
const ARCFG = {
  MP_URL: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs',
  MP_WASM: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
  HAND_MODEL: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
  SEG_MODEL: 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite',
  DETECT_MS: 30,        // 손 인식 최소 간격 (1초에 약 30번)
  SEG_EVERY: isSmallScreen ? 2 : 1,   // 손 모양 오리기는 손 인식 몇 번에 한 번 할지 (휴대폰은 2번에 1번)
  LOST_MS: 320,         // 손이 이만큼(ms) 안 보이면 놓친 것으로 봐요 → 누르기 · 잡기를 안전하게 풀어요
  NO_HAND_TIP_MS: 2200, // 손이 이만큼 안 보이면 안내 문구
  PINCH_ON: 0.3,        // 엄지 끝 ↔ 검지 끝 거리가 손 크기의 30%보다 가까우면 '집기'
  PINCH_OFF: 0.45,      // 45%보다 벌어지면 놓기 (사이 값에서는 그대로 → 떨림 방지)
  POINT_EXT: 1.12,      // 손가락이 펴졌다고 보는 기준 (끝이 가운데 마디보다 손목에서 12% 더 멀면)
  LEAVE_MS: 140,        // 검지가 슬라임 밖으로 이만큼 나가 있으면 손을 뗀 것으로 봐요
  CURL_MS: 160,         // 검지를 이만큼 구부리고 있으면 손을 뗀 것으로 봐요
  SHAKE_SPEED: 1.6,     // 펼친 손이 (손 크기 × 1.6)/초 보다 빠르게 좌우로 움직이면 출렁
  SHAKE_COOL: 140,
  GRAB_PULL: 0.55       // 잡고 움직일 때 슬라임이 늦게 따라오며 늘어나는 정도
};
const AR_LINKS = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];

/* 20-2 화면 요소 · 상태 */
const arEl = {
  btn: $('#btnCam'), pipBtn: $('#btnPip'), video: $('#camVideo'), layer: $('#handLayer'),
  stat: $('#camStat'), statText: $('#camStatText'), tip: $('#camTip'), pip: $('#camPip'), pipCv: $('#camPipCanvas'),
  tools: $('#arTools'), guide: $('#slimeGuide'), camGuide: $('#camGuide')
};
const AR = {
  on: false, starting: false, stream: null, vw: 640, vh: 480,
  landmarker: null, segmenter: null, loading: null, failed: false, segFailed: false,
  lastVT: -1, lastDetect: 0, detectN: 0,
  hands: [], lastSeen: 0, onSince: 0,
  mask: null, maskW: 0, maskH: 0, maskCv: null, maskCtx: null, maskImg: null,
  pipHidden: false, lift: 0, zoom: 1, table: null,
  nextId: 1
};
const arCtx = arEl.layer ? arEl.layer.getContext('2d') : null;

/* 20-3 가상 테이블: 밝고 깔끔한 스튜디오 테이블 (그림자를 받아요) */
function makeTable() {
  const W = 6.6, D = 3.3, R = 0.45, T = 0.2;                // 가로 · 세로 · 모서리 둥글기 · 두께
  const sh = new THREE.Shape();
  sh.moveTo(-W / 2 + R, -D / 2);
  sh.lineTo(W / 2 - R, -D / 2); sh.quadraticCurveTo(W / 2, -D / 2, W / 2, -D / 2 + R);
  sh.lineTo(W / 2, D / 2 - R); sh.quadraticCurveTo(W / 2, D / 2, W / 2 - R, D / 2);
  sh.lineTo(-W / 2 + R, D / 2); sh.quadraticCurveTo(-W / 2, D / 2, -W / 2, D / 2 - R);
  sh.lineTo(-W / 2, -D / 2 + R); sh.quadraticCurveTo(-W / 2, -D / 2, -W / 2 + R, -D / 2);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3, curveSegments: 10 });
  geo.rotateX(Math.PI / 2);                                  // 눕혀서 윗면이 위로
  geo.translate(0, -0.035, 0.35);                            // 윗면이 바닥(0) 높이, 앞쪽으로 조금 더 길게
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(COLOR_BG).multiplyScalar(1.02), roughness: 0.82, metalness: 0, envMapIntensity: 0.55 });
  const table = new THREE.Mesh(geo, mat);
  table.receiveShadow = true;
  table.renderOrder = -3;
  table.visible = false;
  scene.add(table);
  return table;
}

/* 20-4 카메라 켜기 · 끄기 */
function arSupported() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }
async function arStart() {
  if (AR.on || AR.starting) return;
  if (!arSupported()) { arTip('이 브라우저에서는 카메라를 쓸 수 없어요. 최신 크롬 · 사파리 · 엣지에서 https 주소로 열어 주세요. 마우스 · 터치로는 그대로 놀 수 있어요.', 6000); return; }
  AR.starting = true; arSync();
  arTip('브라우저 위쪽(또는 아래쪽)에 뜨는 창에서 카메라 "허용"을 눌러 주세요.', 0);
  let stream = null;
  try {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } }, audio: false });
    } catch (e) {
      if (e && e.name === 'OverconstrainedError') stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      else throw e;
    }
    const v = arEl.video;
    v.srcObject = stream;
    await new Promise(res => { if (v.readyState >= 1) res(); else v.onloadedmetadata = () => res(); });
    await v.play().catch(() => {});
    AR.stream = stream; AR.on = true; AR.onSince = performance.now(); AR.lastVT = -1; AR.lastSeen = 0;
    AR.vw = v.videoWidth || 640; AR.vh = v.videoHeight || 480;
    if (arEl.pipCv) arEl.pipCv.height = Math.round(arEl.pipCv.width * AR.vh / AR.vw);   // 미리보기도 영상 비율대로
    stream.getVideoTracks().forEach(t => t.addEventListener('ended', () => { arStop(); arTip('카메라 연결이 끊겼어요. 마우스 · 터치로 계속 놀 수 있어요.', 5000); }));
    arApplyScene(true);
    arTip('', 0);
    arLoad();
  } catch (e) {
    if (stream) stream.getTracks().forEach(t => t.stop());
    const n = e && e.name;
    let msg = '카메라를 켜지 못했어요. 마우스 · 터치로 계속 놀 수 있어요.';
    if (n === 'NotAllowedError' || n === 'SecurityError') msg = '카메라 사용이 거부됐어요. 주소창 왼쪽 자물쇠(사이트 설정)에서 카메라를 "허용"으로 바꾼 뒤 [캠 켜기]를 다시 눌러 주세요. 지금은 마우스 · 터치로 놀 수 있어요.';
    else if (n === 'NotFoundError') msg = '연결된 카메라를 찾지 못했어요. 마우스 · 터치로 계속 놀 수 있어요.';
    else if (n === 'NotReadableError' || n === 'AbortError') msg = '다른 프로그램(화상회의 등)이 카메라를 쓰고 있어요. 그 프로그램을 닫고 다시 시도해 주세요.';
    arTip(msg, 7000);
  } finally {
    AR.starting = false; arSync();
  }
}
function arStop() {
  arReleaseAll();
  if (AR.stream) AR.stream.getTracks().forEach(t => t.stop());   // 카메라를 완전히 꺼요
  AR.stream = null; AR.on = false; AR.hands = []; AR.mask = null;
  if (arEl.video) arEl.video.srcObject = null;
  arApplyScene(false);
  arClearLayer();
  arSync();
}
// 캠을 켜고 끌 때 무대 모습 바꾸기
function arApplyScene(on) {
  stage.classList.toggle('is-cam', on);
  if (!AR.table) AR.table = makeTable();
  AR.table.visible = on;
  scene.background = on ? null : new THREE.Color(COLOR_BG);     // 캠: 3D 화면 뒤로 웹캠 영상이 보여요
  renderer.setClearColor(0x000000, on ? 0 : 1);
  if (arEl.tools) arEl.tools.hidden = !on;
  if (arEl.guide) arEl.guide.hidden = on;
  if (arEl.camGuide) arEl.camGuide.hidden = !on;
  resizeLayer();
  if (!pointer) showAction(null);                                 // 안내 글자도 캠 / 마우스에 맞게
  updateCameraTarget();
  slimes.forEach(s => { s.awake = true; });
}

/* 20-5 손 인식 · 손 모양 오리기 프로그램 불러오기 (처음 한 번만) */
function arLoad() {
  if (AR.landmarker || AR.loading) return AR.loading;
  AR.failed = false; arSync();
  AR.loading = (async () => {
    const mp = await import(ARCFG.MP_URL);
    const files = await mp.FilesetResolver.forVisionTasks(ARCFG.MP_WASM);
    const handOpts = d => ({
      baseOptions: { modelAssetPath: ARCFG.HAND_MODEL, delegate: d }, runningMode: 'VIDEO', numHands: 2,
      minHandDetectionConfidence: 0.55, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5
    });
    try { AR.landmarker = await mp.HandLandmarker.createFromOptions(files, handOpts('GPU')); }
    catch (e) { console.warn('손 인식 GPU 실패 → CPU', e); AR.landmarker = await mp.HandLandmarker.createFromOptions(files, handOpts('CPU')); }
    // 손 모양 오리기(피부 영역) — 못 불러와도 손 마디 모양으로 대신 오려요
    try {
      const segOpts = d => ({ baseOptions: { modelAssetPath: ARCFG.SEG_MODEL, delegate: d }, runningMode: 'VIDEO', outputCategoryMask: false, outputConfidenceMasks: true });
      try { AR.segmenter = await mp.ImageSegmenter.createFromOptions(files, segOpts('GPU')); }
      catch (e) { AR.segmenter = await mp.ImageSegmenter.createFromOptions(files, segOpts('CPU')); }
    } catch (e) { console.warn('손 모양 오리기 불러오기 실패 → 손 마디 모양으로 대신', e); AR.segFailed = true; }
  })().catch(e => {
    console.error('손 인식 불러오기 실패', e);
    AR.failed = true;
    arTip('손 인식 프로그램을 불러오지 못했어요. 인터넷 연결을 확인하고 캠을 껐다 켜 주세요. 마우스 · 터치로는 그대로 놀 수 있어요.', 7000);
  }).finally(() => { AR.loading = null; arSync(); });
  return AR.loading;
}

// 새 영상 장면이 있을 때만 손 인식 (+ 손 모양 오리기)
function arDetect(now) {
  if (!AR.on || !AR.landmarker || document.hidden) return;
  const v = arEl.video;
  if (v.readyState < 2 || v.currentTime === AR.lastVT || now - AR.lastDetect < ARCFG.DETECT_MS) return;
  AR.lastVT = v.currentTime; AR.lastDetect = now;
  let res = null;
  try { res = AR.landmarker.detectForVideo(v, now); } catch (e) { return; }
  if (AR.segmenter && (AR.detectN++ % ARCFG.SEG_EVERY === 0)) {
    try { AR.segmenter.segmentForVideo(v, now + 0.5, r => arTakeMask(r)); } catch (e) { /* 한 번 실패해도 다음 장면에서 다시 */ }
  }
  arFeed(((res && res.landmarks) || []).map(lms => lms.map(p => ({ x: p.x, y: p.y, z: p.z }))), now);
}
// 피부(손 · 팔) 영역을 작은 그림으로 받아 둬요. 소매(옷)는 팔 쪽에서만 써요.
function arTakeMask(r) {
  const ms = r && r.confidenceMasks;
  if (!ms || ms.length < 5) return;
  const skin = ms[2], cloth = ms[4], w = skin.width, h = skin.height;
  const S = skin.getAsFloat32Array(), C = cloth.getAsFloat32Array();
  if (!AR.maskCv || AR.maskW !== w || AR.maskH !== h) {
    AR.maskCv = document.createElement('canvas'); AR.maskCv.width = w; AR.maskCv.height = h;
    AR.maskCtx = AR.maskCv.getContext('2d'); AR.maskImg = AR.maskCtx.createImageData(w, h);
    AR.maskW = w; AR.maskH = h;
  }
  const bands = AR.hands.filter(hd => hd.raw).map(hd => armBand(hd.raw, true));
  const d = AR.maskImg.data;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    let a = clamp((S[i] - 0.3) / 0.35, 0, 1);
    if (C[i] > 0.5 && a < 1 && bands.length) {
      const px = x / w, py = y / h;
      if (bands.some(b => inQuad(b, px, py))) a = Math.max(a, clamp((C[i] - 0.5) / 0.3, 0, 1));
    }
    const k = i * 4; d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = a * 255;
  }
  AR.maskCtx.putImageData(AR.maskImg, 0, 0);
  AR.mask = true;
  ms.forEach(m => { try { m.close(); } catch (e) {} });
}

/* 20-6 좌표 바꾸기: 웹캠 영상이 무대를 꽉 채우고(넘치는 부분은 잘림) 거울처럼 좌우가 뒤집혀 보여요 */
function arCover() {
  const W = stage.clientWidth, H = stage.clientHeight, s = Math.max(W / AR.vw, H / AR.vh);
  const dw = AR.vw * s, dh = AR.vh * s;
  return { W, H, dw, dh, x0: (W - dw) / 2, y0: (H - dh) / 2 };
}
function arToScreen(p, c = arCover()) { return { x: c.x0 + (1 - p.x) * c.dw, y: c.y0 + p.y * c.dh }; }
function OneEuro(minCut, beta) {
  let x = null, dx = 0, lt = 0;
  const al = (cut, dt) => { const r = 2 * Math.PI * cut * dt; return r / (r + 1); };
  return function (v, t) {
    if (x === null) { x = v; lt = t; return v; }
    const dt = Math.max(0.001, (t - lt) / 1000); lt = t;
    dx += al(1, dt) * ((v - x) / dt - dx);
    x += al(minCut + beta * Math.abs(dx), dt) * (v - x);
    return x;
  };
}
const pdist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// 점이 사각형(네 꼭짓점) 안인지
function inQuad(q, x, y) {
  let inside = false;
  for (let i = 0, j = q.length - 1; i < q.length; j = i++) {
    const a = q[i], b = q[j];
    if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
// 손목에서 손가락 반대쪽으로 뻗은 팔 영역 (영상 좌표 0~1, 화면 밖까지)
function armBand(lm, norm) {
  const w = lm[0], m = lm[9], ix = lm[5], pk = lm[17];
  let dx = w.x - m.x, dy = w.y - m.y; const L = Math.hypot(dx, dy) || 1e-3; dx /= L; dy /= L;
  const half = Math.max(pdist(ix, pk) * 0.75, L * 0.55), nx = -dy, ny = dx, far = norm ? 3 : 3000 / L;
  return [
    { x: w.x + nx * half, y: w.y + ny * half }, { x: w.x - nx * half, y: w.y - ny * half },
    { x: w.x - nx * half * 1.15 + dx * L * far, y: w.y - ny * half * 1.15 + dy * L * far },
    { x: w.x + nx * half * 1.15 + dx * L * far, y: w.y + ny * half * 1.15 + dy * L * far }
  ];
}

/* 20-7 손 추적: 직전 프레임의 손 중 손목이 가장 가까운 손과 이어요 (양손이 바뀌지 않게) */
function newArHand() {
  return {
    id: AR.nextId++, raw: null, pts: null, size: 60, seenT: 0,
    f: { tx: OneEuro(1.6, 0.01), ty: OneEuro(1.6, 0.01), px: OneEuro(1.6, 0.01), py: OneEuro(1.6, 0.01), cx: OneEuro(1.2, 0.01), cy: OneEuro(1.2, 0.01) },
    tip: null, pinchPt: null, palm: null, prevPalm: null, palmVel: 0,
    pointing: false, pinch: false, mode: 'none', leaveT: 0, curlT: 0, hover: null,
    grab: null, shakeT: 0, touchT: 0
  };
}
function arFeed(list, now) {
  const c = arCover(), used = new Set(), far = Math.hypot(c.W, c.H) * 0.35;
  list.forEach(raw => {
    const pts = raw.map(p => arToScreen(p, c));
    let best = null, bd = far;
    AR.hands.forEach(h => { if (used.has(h) || !h.pts) return; const d = pdist(h.pts[0], pts[0]); if (d < bd) { bd = d; best = h; } });
    const h = best || newArHand();
    if (!best) AR.hands.push(h);
    used.add(h);
    h.raw = raw; h.pts = pts; h.seenT = now;
    arUpdateHand(h, now);
  });
  AR.hands.forEach(h => { if (!used.has(h) && h.mode !== 'none' && now - h.seenT > ARCFG.LOST_MS) arRelease(h); });
  AR.hands = AR.hands.filter(h => now - h.seenT < 1200);       // 오래 안 보인 손은 지워요
  if (list.length) AR.lastSeen = now;
  arStatus(now);
}

/* 20-8 손동작 → 슬라임 */
function arUpdateHand(h, now) {
  const P = h.pts, R = h.raw;
  const size = Math.max(20, pdist(P[0], P[9]));                 // 손 크기 (손목 ~ 가운데 손가락 뿌리)
  h.size = h.size ? lerp(h.size, size, 0.3) : size;
  const ext = (tip, pip) => pdist(R[tip], R[0]) > pdist(R[pip], R[0]) * ARCFG.POINT_EXT;
  const indexOut = ext(8, 6), middleOut = ext(12, 10), ringOut = ext(16, 14);
  h.pointing = indexOut && !(middleOut && ringOut);            // 검지를 펴고 (가운뎃 · 약손가락 중 하나 이상은 접고)
  h.open = indexOut && middleOut && ringOut;
  const pr = pdist(P[4], P[8]) / h.size;
  h.pinch = h.pinch ? pr < ARCFG.PINCH_OFF : pr < ARCFG.PINCH_ON;
  // 떨림 보정한 검지 끝 · 집은 곳 · 손바닥 가운데
  h.tip = { x: h.f.tx(P[8].x, now), y: h.f.ty(P[8].y, now) };
  h.pinchPt = { x: h.f.px((P[4].x + P[8].x) / 2, now), y: h.f.py((P[4].y + P[8].y) / 2, now) };
  const pc = { x: h.f.cx((P[0].x + P[5].x + P[17].x) / 3, now), y: h.f.cy((P[0].y + P[5].y + P[17].y) / 3, now) };
  if (h.palm) { const dt = Math.max(0.001, (now - (h.palmT || now)) / 1000); h.palmVx = (pc.x - h.palm.x) / dt; }
  h.palm = pc; h.palmT = now;

  // 검지 끝 아래가 슬라임인지 (닿을 곳 표시용)
  setNDCFromScreen(h.tip);
  const hit = hitSlime();
  h.hover = hit ? hit : null;

  // ① 집기 (엄지 + 검지): 잡고 옮기기 · 양손이면 늘리기 / 모으기
  if (h.mode === 'grab') {
    if (!h.pinch) { arRelease(h); return; }
    arMoveGrab(h, now);
    return;
  }
  if (h.pinch && h.mode !== 'touch') {
    setNDCFromScreen(h.pinchPt);
    const g = hitSlime() || (hit && !hit.slime.dome ? hit : null);
    if (g) { arStartGrab(h, g); return; }
  }

  // ② 검지로 콕: 마우스로 누른 것과 똑같이 반응해요 (누르기 · 오래 대면 깊게 · 문지르기 · 접기 · 기포 터뜨리기)
  if (h.mode === 'touch') {
    if (!pointer || pointer.id !== arPid(h)) { h.mode = 'none'; return; }
    arDispatch('pointermove', h, h.tip);
    const free = ['fold', 'bapung', 'stretch', 'cut', 'air', 'move'].includes(pointer.mode);   // 이 동작 중에는 슬라임 밖으로 나가도 계속
    h.leaveT = hit || free ? 0 : (h.leaveT || now);
    h.curlT = indexOut ? 0 : (h.curlT || now);
    if ((h.leaveT && now - h.leaveT > ARCFG.LEAVE_MS) || (h.curlT && now - h.curlT > ARCFG.CURL_MS) || h.pinch) arRelease(h);
    return;
  }
  if (h.pointing && hit && !pointer && !AR.hands.some(o => o !== h && o.mode === 'touch')) {
    h.mode = 'touch'; h.touchT = now; h.leaveT = 0; h.curlT = 0;
    arDispatch('pointerdown', h, h.tip);
    return;
  }

  // ③ 펼친 손을 좌우로 흔들기 → 출렁
  if (h.open && !h.pinch) {
    const s = arSlimeNear(h.palm, h.size * 1.6);
    if (s && Math.abs(h.palmVx || 0) > h.size * ARCFG.SHAKE_SPEED && now - h.shakeT > ARCFG.SHAKE_COOL) {
      h.shakeT = now;
      kick(s, clamp(h.palmVx / (h.size * 8), -0.6, 0.6), 0.01);
      sound.rub(s, 0.35);
    }
  }
}
// 손마다 다른 가짜 포인터 번호 (마우스와 겹치지 않게)
const arPid = h => 9000 + h.id;
function arDispatch(type, h, p) {
  const r = renderer.domElement.getBoundingClientRect();
  const e = new PointerEvent(type, { clientX: r.left + p.x, clientY: r.top + p.y, pointerId: arPid(h), pointerType: 'touch', button: 0, buttons: type === 'pointerup' ? 0 : 1, bubbles: true, cancelable: true, isPrimary: false });
  renderer.domElement.dispatchEvent(e);
}
// 화면의 한 점 근처에 있는 슬라임
function arSlimeNear(p, pad) {
  const r = renderer.domElement.getBoundingClientRect();
  let best = null, bd = Infinity;
  slimes.forEach(s => {
    const c = slimeScreenCenter(s), rad = s.footR * s.worldScale() * r.height * 0.22 + pad;
    const d = pdist(c, p);
    if (d < rad && d < bd) { bd = d; best = s; }
  });
  return best;
}
// 손 위치 → 테이블과 나란한 높이 y 의 평면 위 점
function arPlanePoint(p, y) { setNDCFromScreen(p); return hitPlaneY(y); }

function arStartGrab(h, hit) {
  const s = hit.slime;
  setActiveSlime(s);
  const local = s.mesh.worldToLocal(hit.point.clone());
  const d = { type: 'stretch', c: local, r: 0.55, thin: 0.35, ox: spring(0), oy: spring(0), oz: spring(0), k: 90, damp: 14, hold: null };
  s.deformers.push(d);
  const y = hit.point.y;
  h.grab = { s, d, y, start: hit.point.clone(), hand0: arPlanePoint(h.pinchPt, y) || hit.point.clone(), pos0: s.targetPos.clone() };
  h.mode = 'grab';
  s.awake = true;
  kick(s, 0, 0.02);
  sound.press(s, 0.5);
  stats.touches++;
}
function arMoveGrab(h, now) {
  const g = h.grab, s = g.s;
  if (!slimes.includes(s)) { h.grab = null; h.mode = 'none'; return; }
  const hp = arPlanePoint(h.pinchPt, g.y);
  if (!hp) return;
  const other = AR.hands.find(o => o !== h && o.mode === 'grab' && o.grab && o.grab.s === s);
  const sc = s.worldScale();
  const handMove = hp.clone().sub(g.hand0);
  if (other) {
    // 양손: 슬라임은 제자리에서 양쪽으로 늘어나거나(벌리기) 눌려 모여요(모으기)
    const o = other.grab, op = arPlanePoint(other.pinchPt, o.y);
    if (op) {
      const d0 = g.hand0.distanceTo(o.hand0), d1 = hp.distanceTo(op);
      const ratio = d0 > 0.05 ? d1 / d0 : 1;
      s.squash.t = ratio < 1 ? clamp(-(1 - ratio) * 0.45, -0.32, 0) : 0;     // 모으면 가운데가 볼록 높아져요
    }
    const pull = handMove.clone().divideScalar(sc);
    g.d.ox.t = pull.x * 0.85; g.d.oz.t = pull.z * 0.85; g.d.oy.t = Math.max(0, pull.y) * 0.85;
    g.pos0 = s.targetPos.clone(); g.hand0Moved = true;
  } else {
    // 한 손: 슬라임이 손을 따라 테이블 위를 미끄러지고, 늦게 따라오는 만큼 손 쪽으로 쭈욱 늘어나요
    const want = g.pos0.clone().add(new THREE.Vector3(handMove.x, 0, handMove.z));
    want.x = clamp(want.x, -2.6, 2.6); want.z = clamp(want.z, -1.6, 1.8);
    s.targetPos.copy(want);
    const lag = want.clone().sub(s.pos).divideScalar(sc).multiplyScalar(ARCFG.GRAB_PULL);
    g.d.ox.t = lag.x; g.d.oz.t = lag.z; g.d.oy.t = 0;
    s.squash.t = 0;
  }
  s.awake = true;
}
function arRelease(h) {
  if (h.mode === 'touch' && pointer && pointer.id === arPid(h)) arDispatch('pointerup', h, h.tip || pointer.last);
  if (h.mode === 'grab' && h.grab) {
    const g = h.grab, s = g.s, f = viscFlow(s);
    g.d.ox.t = g.d.oy.t = g.d.oz.t = 0; g.d.k = GRAVITY.backK * f; g.d.damp = GRAVITY.backDamp * Math.sqrt(f); g.d.released = true;
    if (!AR.hands.some(o => o !== h && o.mode === 'grab' && o.grab && o.grab.s === s)) s.squash.t = 0;
    kick(s, 0, 0.015);
    addBubble(s, null, 2, 0.012, 0.022);                   // 놓을 때 아주 작은 공기
    sound.release(s, 0.3);
  }
  h.mode = 'none'; h.grab = null; h.leaveT = 0; h.curlT = 0;
}
// 손을 모두 놓아요 (캠 끄기 · 손을 놓쳤을 때)
function arReleaseAll() { AR.hands.forEach(h => { if (h.mode !== 'none') arRelease(h); }); }

/* 20-9 손이 슬라임을 가리게 그리기 */
function resizeLayer() {
  if (!arEl.layer) return;
  const W = stage.clientWidth, H = stage.clientHeight;
  if (arEl.layer.width !== W || arEl.layer.height !== H) { arEl.layer.width = W; arEl.layer.height = H; }
}
function arClearLayer() { if (arCtx) arCtx.clearRect(0, 0, arEl.layer.width, arEl.layer.height); }
// 손 둘레(손가락 끝까지 조금 넉넉하게) — 화면 좌표
function handHull(P, pad) {
  const pts = P.slice();
  let cx = 0, cy = 0; pts.forEach(p => { cx += p.x; cy += p.y; }); cx /= pts.length; cy /= pts.length;
  const sorted = pts.slice().sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lo = [], hi = [];
  for (const p of sorted) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of sorted.slice().reverse()) { while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
  const hull = lo.slice(0, -1).concat(hi.slice(0, -1));
  return hull.map(p => { const dx = p.x - cx, dy = p.y - cy, L = Math.hypot(dx, dy) || 1; return { x: p.x + dx / L * pad, y: p.y + dy / L * pad }; });
}
// 손이 슬라임 앞에 있는지: 손 전체가 슬라임 윗부분보다 화면 위쪽(= 테이블 뒤쪽)에 있으면 뒤
function handInFront(h) {
  let low = -Infinity; h.pts.forEach(p => { if (p.y > low) low = p.y; });
  const r = renderer.domElement.getBoundingClientRect();
  return slimes.every(s => {
    const top = new THREE.Vector3(s.pos.x, (s.topY - s.floor) * s.worldScale(), s.pos.z).project(camera);
    return low > (1 - top.y) / 2 * r.height - h.size * 0.2;
  }) || h.mode !== 'none';
}
function arDrawLayer(now) {
  if (!arCtx) return;
  resizeLayer();
  const W = arEl.layer.width, H = arEl.layer.height, ctx = arCtx;
  ctx.clearRect(0, 0, W, H);
  if (!AR.on) return;
  const v = arEl.video, c = arCover();
  const live = AR.hands.filter(h => h.pts && now - h.seenT < ARCFG.LOST_MS);
  const front = live.filter(handInFront);
  // ① 손 · 팔 모양만 오려 영상을 다시 그려요 (슬라임보다 앞에)
  if (front.length && v.readyState >= 2) {
    ctx.save();
    ctx.translate(c.x0 + c.dw, c.y0); ctx.scale(-1, 1);       // 거울처럼 좌우 반전
    ctx.drawImage(v, 0, 0, c.dw, c.dh);
    ctx.restore();
    // 손 둘레 + 팔 영역만 남기기 (두 영역이 겹쳐도 그대로 합쳐지게, 따로 그린 그림으로 오려요)
    if (!AR.regionCv) { AR.regionCv = document.createElement('canvas'); AR.regionCtx = AR.regionCv.getContext('2d'); }
    const rc = AR.regionCv, rg = AR.regionCtx;
    if (rc.width !== W || rc.height !== H) { rc.width = W; rc.height = H; }
    rg.clearRect(0, 0, W, H); rg.fillStyle = '#000';
    front.forEach(h => {
      [handHull(h.pts, h.size * 0.32), armBand(h.pts, false)].forEach(poly => {
        rg.beginPath(); rg.moveTo(poly[0].x, poly[0].y); poly.forEach(p => rg.lineTo(p.x, p.y)); rg.closePath(); rg.fill();
      });
    });
    ctx.save(); ctx.globalCompositeOperation = 'destination-in'; ctx.drawImage(rc, 0, 0); ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'destination-in';           // 피부(손 · 팔) 모양만 남겨요
    if (AR.mask && AR.maskCv) {
      ctx.translate(c.x0 + c.dw, c.y0); ctx.scale(-1, 1);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(AR.maskCv, 0, 0, c.dw, c.dh);
    } else {
      // 손 모양 오리기를 못 쓰면: 손 마디를 굵게 이어 부드럽게 (대신)
      //  여러 모양을 한 그림에 먼저 합친 뒤 한 번에 오려요 (따로 오리면 겹친 곳만 남아요)
      rg.clearRect(0, 0, W, H);
      rg.filter = `blur(${Math.round(front[0].size * 0.06)}px)`;
      rg.fillStyle = '#000'; rg.strokeStyle = '#000'; rg.lineCap = rg.lineJoin = 'round';
      front.forEach(h => {
        rg.lineWidth = h.size * 0.42;
        rg.beginPath(); AR_LINKS.forEach(([a, b]) => { rg.moveTo(h.pts[a].x, h.pts[a].y); rg.lineTo(h.pts[b].x, h.pts[b].y); }); rg.stroke();
        const palm = [0, 1, 5, 9, 13, 17].map(i => h.pts[i]);
        rg.beginPath(); rg.moveTo(palm[0].x, palm[0].y); palm.forEach(p => rg.lineTo(p.x, p.y)); rg.closePath(); rg.fill();
        // 팔: 손목에서 손가락 반대쪽으로 팔 굵기만큼 (넓게 잡으면 팔 옆 배경까지 보여요)
        const w0 = h.pts[0], m = h.pts[9], dx = w0.x - m.x, dy = w0.y - m.y, L = Math.hypot(dx, dy) || 1;
        rg.lineWidth = h.size * 0.78;
        rg.beginPath(); rg.moveTo(w0.x, w0.y); rg.lineTo(w0.x + dx / L * 3000, w0.y + dy / L * 3000); rg.stroke();
      });
      rg.filter = 'none';
      ctx.drawImage(rc, 0, 0);
    }
    ctx.restore();
    // 누르는 손가락 끝은 슬라임 속으로 살짝 들어간 것처럼 (끝부분을 흐리게 지워요)
    front.forEach(h => {
      if (h.mode !== 'touch' || !pointer || pointer.id !== arPid(h) || !pointer.def || !pointer.def.amp) return;
      const depth = clamp(pointer.def.amp.v * 2.2, 0, 1);
      if (depth < 0.05) return;
      const r = h.size * 0.2 * depth, p = h.pts[8];
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    });
  }
  // ② 닿을 곳 표시 · 닿은 곳 반짝임
  live.forEach(h => {
    if (h.mode === 'grab' && h.pinchPt) { arRing(ctx, h.pinchPt, h.size * 0.16, 1, true); return; }
    if (!h.tip) return;
    if (h.mode === 'touch') { arSpark(ctx, h.tip, h.size * 0.12, now); return; }
    if (h.hover && h.pointing) arRing(ctx, h.tip, h.size * 0.2, 0.9, false);
    else if (h.hover) arRing(ctx, h.tip, h.size * 0.16, 0.45, false);
  });
}
function arRing(ctx, p, r, a, fill) {
  ctx.save();
  ctx.globalAlpha = a;
  ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 2;
  ctx.shadowColor = 'rgba(58,51,69,.35)'; ctx.shadowBlur = 6;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
  if (fill) { ctx.fillStyle = 'rgba(172,160,204,.35)'; ctx.fill(); }
  ctx.restore();
}
function arSpark(ctx, p, r, now) {
  const t = now / 1000;
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(172,160,204,.9)'; ctx.shadowBlur = 8;
  for (let k = 0; k < 4; k++) {
    const an = t * 2.2 + k * Math.PI / 2, rr = r * (1.1 + 0.25 * Math.sin(t * 6 + k));
    const x = p.x + Math.cos(an) * rr, y = p.y + Math.sin(an) * rr, s = r * 0.22;
    ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.3, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s * 0.3, y); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
// 미리보기: 웹캠 + 손 마디 (손을 잘 인식하고 있는지 확인용)
function arDrawPip() {
  if (!AR.on || AR.pipHidden || !arEl.pipCv) return;
  const cv = arEl.pipCv, v = arEl.video, w = cv.width, h = cv.height, g = cv.getContext('2d');
  g.save(); g.clearRect(0, 0, w, h);
  g.translate(w, 0); g.scale(-1, 1);
  if (v.readyState >= 2) g.drawImage(v, 0, 0, w, h);
  g.restore();
  g.lineWidth = 2; g.lineCap = 'round';
  AR.hands.forEach(hd => {
    if (!hd.raw) return;
    const P = hd.raw.map(p => ({ x: (1 - p.x) * w, y: p.y * h }));
    g.strokeStyle = hd.mode === 'none' ? 'rgba(255,255,255,.9)' : 'rgba(189,241,98,.95)';
    g.beginPath(); AR_LINKS.forEach(([a, b]) => { g.moveTo(P[a].x, P[a].y); g.lineTo(P[b].x, P[b].y); }); g.stroke();
  });
}

/* 20-10 상태 표시 · 버튼 · 매 프레임 */
let arTipTimer = 0;
function arTip(text, ms) {
  if (!arEl.tip) return;
  clearTimeout(arTipTimer);
  arEl.tip.textContent = text; arEl.tip.hidden = !text;
  if (text && ms) arTipTimer = setTimeout(() => { arEl.tip.hidden = true; }, ms);
}
let arNoHandShown = false;
function arStatus(now) {
  if (!arEl.statText) return;
  let t = '';
  if (AR.starting) t = '카메라 켜는 중…';
  else if (!AR.on) t = '';
  else if (AR.loading) t = '손 인식 준비 중…';
  else if (AR.failed) t = '손 인식 꺼짐';
  else {
    const n = AR.hands.filter(h => now - h.seenT < ARCFG.LOST_MS).length;
    t = n === 0 ? '손이 안 보여요' : n === 1 ? '한 손 인식' : '양손 인식';
    arEl.stat.dataset.n = n;
    // 손이 오래 안 보이면 안내 (보이면 바로 사라져요)
    const lost = n === 0 && now - Math.max(AR.lastSeen, AR.onSince) > ARCFG.NO_HAND_TIP_MS;
    if (lost && !arNoHandShown) { arNoHandShown = true; arTip('손이 보이지 않아요. 카메라 앞, 화면 아래쪽 테이블 위로 손을 올려 보세요.', 0); }
    if (!lost && arNoHandShown) { arNoHandShown = false; arTip('', 0); }
  }
  arEl.statText.textContent = t;
}
function arSync() {
  const on = AR.on;
  if (arEl.btn) {
    arEl.btn.textContent = AR.starting ? '캠 켜는 중…' : on ? '캠 끄기' : '캠 켜기';
    arEl.btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    arEl.btn.disabled = AR.starting;
  }
  if (arEl.pipBtn) { arEl.pipBtn.hidden = !on; arEl.pipBtn.textContent = AR.pipHidden ? '미리보기 보이기' : '미리보기 숨기기'; }
  if (arEl.pip) arEl.pip.hidden = !on || AR.pipHidden;
  if (arEl.stat) arEl.stat.hidden = !on && !AR.starting;
  if (!on && !AR.starting) arTipIfNoHand(false);
  arStatus(performance.now());
}
function arTipIfNoHand(v) { if (!v && arNoHandShown) { arNoHandShown = false; arTip('', 0); } }
function setupAR() {
  if (!arEl.btn) return;
  if (!arSupported()) { arEl.btn.title = '이 브라우저에서는 카메라를 쓸 수 없어요'; }
  arEl.btn.addEventListener('click', () => { sound.ensure(); if (AR.on) arStop(); else arStart(); });
  arEl.pipBtn?.addEventListener('click', () => { AR.pipHidden = !AR.pipHidden; arSync(); });
  // 캠 화면에 맞추기: 슬라임 위치(위 ↔ 아래) · 크기(멀리 ↔ 가까이)
  $$('[data-ar]').forEach(r => {
    r.value = r.dataset.ar === 'lift' ? 0 : 100;
    r.addEventListener('input', () => {
      if (r.dataset.ar === 'lift') AR.lift = -r.value / 100;     // 오른쪽으로 밀면 슬라임이 화면 위쪽으로
      else AR.zoom = +r.value / 100;
    });
  });
  window.addEventListener('pagehide', () => { if (AR.on) arStop(); });
  arSync();
}
// 매 프레임: 손 인식 → 손동작 반영은 arFeed 에서, 여기서는 그리기
function arFrame(now) {
  if (!AR.on) return;
  arDetect(now);
  arDrawLayer(now);
  arDrawPip();
  // 손 인식이 아예 멈췄을 때(영상이 끊김 등)도 누르기 · 잡기를 안전하게 풀어요
  //  (평소에 손을 놓친 경우는 arFeed 에서 LOST_MS 뒤에 풀어요)
  AR.hands.forEach(h => { if (h.mode !== 'none' && now - h.seenT > ARCFG.LOST_MS * 3) arRelease(h); });
  if (now - (AR.lastStat || 0) > 250) { AR.lastStat = now; arStatus(now); }
}
// 테스트용: 손 마디 좌표(영상 기준 0~1)를 직접 넣어 볼 수 있어요
window.SLIME_AR = { feed: (list) => arFeed(list, performance.now()), state: AR };


/* ---------- 21. 시작 ---------- */
(function startSlimeGame() {
  const loading = $('#slimeLoading');
  if (typeof THREE === 'undefined') {
    loading.textContent = '3D 그림 도구를 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.';
    return;
  }
  try {
    setupStage();
  } catch (e) {
    loading.textContent = '이 브라우저에서는 3D 화면을 열 수 없어요. 다른 브라우저로 시도해 주세요.';
    return;
  }
  setupBurst();
  resizeStage();
  const first = new Slime(SLIME_DEFAULT);
  slimes.push(first);
  activeSlime = first;
  // 패널 · 미리보기 중 하나가 실패해도 슬라임은 꼭 보이게, 단계별로 따로 실행해요
  const step = (name, fn) => { try { fn(); } catch (e) { console.error('[슬라임] 시작 중 오류: ' + name, e); } };
  step('꾸미기 패널', setupPanel);
  step('파츠 미리보기', renderPartThumbs);
  step('패널 표시', syncPanel);
  step('탭', () => openTab('slime'));
  step('저장 목록', renderSaves);
  step('캠 모드', setupAR);
  // 파츠 미리보기를 그리느라 화면 왼쪽 아래에 남은 그림을 바로 지워요
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, stage.clientWidth, stage.clientHeight);
  placeCamera();
  renderer.render(scene, camera);

  const el = renderer.domElement;
  el.addEventListener('pointerdown', onPointerDown);
  el.addEventListener('pointermove', onPointerMove);
  el.addEventListener('pointerup', onPointerUp);
  el.addEventListener('pointercancel', onPointerUp);
  el.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('pagehide', () => sound.stopAll());
  new ResizeObserver(resizeStage).observe(stage);

  camDist = camDistTarget;
  frame();
  loading.classList.add('is-done');
})();
