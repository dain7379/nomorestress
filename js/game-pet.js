/* =============================================================
   NO MORE STRESS — 동물 쓰다듬기 · PET YOUR FRIEND (game/game-pet.html 전용)
   -------------------------------------------------------------
   가벼운 3D 동물(강아지 · 고양이 · 햄스터 · 토끼 · 카피바라)을 마우스 · 손가락으로 쓰다듬어요.
   부위마다(머리 · 귀 · 턱 · 등 · 배 · 꼬리) 반응이 다르고, 동물마다 좋아하는 곳이 달라요.
   내 반려동물 사진을 올리면 털 색 · 무늬 · 눈 색을 읽어서 기본 모델에 입혀요.
   (사진은 브라우저 안에서만 작게 줄여서 읽고, 어디에도 저장 · 전송하지 않아요)

   목차
   1. 동물 목록  ← 새 동물은 여기에 한 칸 추가하면 돼요 (모양 · 색 · 좋아하는 부위)
   2. 작은 도우미 함수
   3. 3D 무대 (화면 · 카메라 · 조명 · 바닥 그림자)
   4. 털 무늬 그림 (얼굴 · 몸에 입히는 텍스처)
   5. 동물 만들기 (공통 구조: 몸 · 머리 · 귀 · 눈 · 다리 · 꼬리)
   6. 꾸미기 적용 (색 · 무늬 · 귀 크기 · 눈 색)
   7. 기분 상태 (둘러보기 → 관심 → 편안 → 졸림 → 잠)
   8. 움직임 (부위별 반응 · 숨쉬기 · 눈 깜빡임 · 걷기)
   9. 쓰다듬기 · 브러시 (어느 부위를 만지는지 찾기 · 빠르기)
   10. 간식 (끌어다 놓으면 다가와 먹어요) · 배부름 · 똥 (집어서 던지면 치워져요)
   11. 사진 읽기 (털 색 · 무늬 · 눈 색 추출)
   12. 꾸미기 패널 · 도구 버튼 연결
       12-2. 저장 (이 브라우저) · 이미지(PNG)로 저장
   13. 효과음 (최소한만 · 코드로 만든 소리)
   14. 작은 효과 (하트 · 털 · Zzz)
   15. 매 순간 그리기 (화면이 안 보이면 멈춰요)
   16. 게임 결과 모으기 (나중에 CHART 저장용)
   17. 시작
   18. CAM MODE (웹캠 손 인식: INDEX PET · PALM PET · TREAT 집기)
   ============================================================= */


/* ---------- 1. 동물 목록 ----------
   새 동물을 넣을 때는 아래 칸 하나를 복사해서 숫자만 바꾸면 돼요.
   크기 단위는 대략 "미터" 느낌이에요. (강아지 키 ≈ 1.6)
   · body   : 몸통 타원 반지름 rx(옆) ry(위아래) rz(앞뒤) · y(높이) · tilt(뒤로 젖힌 정도)
   · head   : 머리 r(반지름) · sx sy sz(가로 · 세로 · 앞뒤 늘이기) · y z(목에서의 위치)
   · muzzle : 주둥이 모양 'round'(둥근) / 'cone'(뾰족) · w h l(가로 · 세로 · 길이)
   · eye    : 눈 r(크기) · x y(얼굴 위 위치, -1~1) · slit(고양이 세로 눈동자)
   · ear    : 귀 모양 'flop'(늘어진) / 'point'(뾰족) / 'round'(동그란) / 'long'(긴 귀) · w h · x y(머리 위 위치) · back(뒤로 보내기, 선택)
   · tail   : 꼬리 모양 'chain'(마디) / 'puff'(동그란) / 'none'(없음) · n(마디 수) · len(길이) · th(굵기) · base(뻗는 방향) · curl(말린 정도)
   · colors : fur(털) · pat(무늬 · 흰 털) · ear(귀 바깥, 비우면 털 색) · earIn(귀 안쪽) · eye(눈) · nose(코)
   · pref   : 부위별로 좋아하는 정도 (1 = 좋아함, 1.5 = 아주 좋아함, 0 이하 = 싫어함)
   · ideal  : 가장 좋아하는 쓰다듬는 빠르기 (화면에서 1초에 움직인 거리 px)
   · roll   : 배를 만지면 몸을 뒤집는 정도 (0 = 안 뒤집음)
   · voice  : 기분 좋을 때 내는 소리 높이 (Hz)
   · eyeMax : (선택) 눈을 최대로 뜨는 정도 (1 = 동그랗게, 0.6 = 늘 졸린 눈) */
const SPECIES = [
  {
    id: 'dog', name: '강아지', en: 'PUPPY', size: 1,
    body: { rx: 0.52, ry: 0.6, rz: 0.56, y: 0.62, tilt: 0.22 },
    haunch: { r: 0.32, x: 0.36 }, leg: { x: 0.2, len: 0.6, th: 0.085 },
    head: { r: 0.4, sx: 1.05, sy: 0.96, sz: 1, y: 0.2, z: 0.06 }, neck: { y: 1.1, z: 0.18 },
    muzzle: { type: 'round', w: 0.2, h: 0.15, l: 0.24 },
    eye: { r: 0.066, x: 0.38, y: 0.22 }, nose: 0.06,
    ear: { type: 'flop', w: 0.14, h: 0.3, x: 0.72, y: 0.55 },
    tail: { type: 'chain', n: 4, len: 0.5, th: 0.07, base: -0.55, curl: -0.35 },
    whisker: false,
    colors: { fur: '#D9A066', pat: '#FFF3E2', ear: '#A8703F', earIn: '#8E5C33', eye: '#3B2A20', nose: '#2E2630' },
    face: 'muzzle', bodyPat: 'tuxedo',
    pref: { head: 1, ear: 0.8, chin: 1.2, back: 1, belly: 1.5, tail: -0.3, paw: 0.4, brush: 1 },
    ideal: 700, roll: 1.15, voice: 620,
    likes: '배와 턱을 특히 좋아해요'
  },
  {
    id: 'cat', name: '고양이', en: 'KITTY', size: 0.95,
    body: { rx: 0.46, ry: 0.58, rz: 0.5, y: 0.6, tilt: 0.18 },
    haunch: { r: 0.3, x: 0.32 }, leg: { x: 0.17, len: 0.58, th: 0.07 },
    head: { r: 0.38, sx: 1.1, sy: 0.94, sz: 0.96, y: 0.18, z: 0.04 }, neck: { y: 1.06, z: 0.14 },
    muzzle: { type: 'round', w: 0.14, h: 0.1, l: 0.1 },
    eye: { r: 0.085, x: 0.4, y: 0.2, slit: true }, nose: 0.04,
    ear: { type: 'point', w: 0.14, h: 0.27, x: 0.55, y: 0.8 },
    tail: { type: 'chain', n: 6, len: 0.95, th: 0.05, base: -1.9, curl: 0.28 },
    whisker: true,
    colors: { fur: '#9C9AA2', pat: '#5E5B66', ear: '', earIn: '#F2B8C2', eye: '#B7C24A', nose: '#E59AA8' },
    face: 'stripes', bodyPat: 'stripes',
    pref: { head: 1.2, ear: 0.7, chin: 1.5, back: 0.8, belly: -0.8, tail: -0.6, paw: 0, brush: 0.9 },
    ideal: 300, roll: 0, voice: 820,
    likes: '턱과 머리를 좋아하고, 배와 꼬리는 싫어해요'
  },
  {
    id: 'hamster', name: '햄스터', en: 'HAMSTER', size: 0.72,
    body: { rx: 0.58, ry: 0.56, rz: 0.58, y: 0.55, tilt: 0.08 },
    haunch: { r: 0.3, x: 0.38 }, leg: { x: 0.2, len: 0.36, th: 0.065 },
    head: { r: 0.4, sx: 1.22, sy: 0.95, sz: 0.98, y: 0.12, z: 0.08 }, neck: { y: 0.9, z: 0.2 },
    muzzle: { type: 'round', w: 0.15, h: 0.11, l: 0.1 },
    eye: { r: 0.065, x: 0.42, y: 0.24 }, nose: 0.04,
    ear: { type: 'round', w: 0.12, h: 0.12, x: 0.55, y: 0.8 },
    tail: { type: 'puff', r: 0.06 },
    whisker: true,
    colors: { fur: '#E3A866', pat: '#FBF3E8', ear: '', earIn: '#F0A7B4', eye: '#1E1820', nose: '#E98FA0' },
    face: 'muzzle', bodyPat: 'tuxedo',
    pref: { head: 1, ear: 0.4, chin: 1.1, back: 1.3, belly: -0.5, tail: 0, paw: 0.3, brush: 0.6 },
    ideal: 220, roll: 0, voice: 1400,
    likes: '등과 볼(턱)을 살살 쓰다듬어 주는 걸 좋아하고, 배는 싫어해요'
  },
  {
    id: 'rabbit', name: '토끼', en: 'BUNNY', size: 0.9,
    body: { rx: 0.54, ry: 0.56, rz: 0.6, y: 0.56, tilt: 0.1 },
    haunch: { r: 0.36, x: 0.36 }, leg: { x: 0.16, len: 0.48, th: 0.07 },
    head: { r: 0.39, sx: 1.02, sy: 0.96, sz: 1, y: 0.18, z: 0.08 }, neck: { y: 1.0, z: 0.2 },
    muzzle: { type: 'round', w: 0.15, h: 0.11, l: 0.1 },
    eye: { r: 0.07, x: 0.52, y: 0.22 }, nose: 0.04,
    ear: { type: 'long', w: 0.11, h: 0.5, x: 0.32, y: 0.92 },
    tail: { type: 'puff', r: 0.14 },
    whisker: true,
    colors: { fur: '#F1ECE4', pat: '#B79C86', ear: '', earIn: '#F4B6C2', eye: '#3A2228', nose: '#EE9FAE' },
    face: 'none', bodyPat: 'none',
    pref: { head: 1.3, ear: 0.4, chin: 0.9, back: 1.2, belly: -1, tail: -0.2, paw: 0, brush: 1.2 },
    ideal: 280, roll: 0, voice: 980,
    likes: '머리와 등을 천천히 쓰다듬어 주는 걸 좋아해요'
  },
  {
    id: 'capybara', name: '카피바라', en: 'CAPYBARA', size: 1.05,
    body: { rx: 0.56, ry: 0.56, rz: 0.66, y: 0.58, tilt: 0.1 },
    haunch: { r: 0.36, x: 0.36 }, leg: { x: 0.2, len: 0.52, th: 0.09 },
    head: { r: 0.33, sx: 0.9, sy: 1.02, sz: 1.5, y: 0.18, z: 0.2 }, neck: { y: 1.04, z: 0.2 },
    muzzle: { type: 'round', w: 0.25, h: 0.25, l: 0.3 },
    eye: { r: 0.05, x: 0.62, y: 0.46 }, nose: 0.04, noseFlat: true,
    ear: { type: 'round', w: 0.08, h: 0.08, x: 0.52, y: 0.8, back: 0.3 },
    tail: { type: 'none' },
    whisker: false,
    colors: { fur: '#A0714B', pat: '#7D5537', ear: '', earIn: '#6B4630', eye: '#1E1820', nose: '#3A2A22' },
    face: 'none', bodyPat: 'none',
    pref: { head: 1.3, ear: 0.6, chin: 1.2, back: 1.4, belly: 0.5, tail: 0, paw: 0.2, brush: 1.3 },
    ideal: 200, roll: 0, voice: 480,
    eyeMax: 0.6,   // 늘 느긋하게 반쯤 감은 눈
    likes: '어디든 느긋하게 쓰다듬어 주면 좋아해요. 특히 등과 머리요'
  }
];

// 꾸미기 패널의 색 고르기 칸
const FUR_COLORS = ['#F1ECE4', '#D9A066', '#9C9AA2', '#6B4A3A', '#2E2A30', '#E8C9A0', '#C9BDB4'];
const EYE_COLORS = ['#3B2A20', '#241C22', '#B7C24A', '#6FA6D6', '#D7A23C', '#8A5A3A'];
// 무늬 이름 (패널 버튼에 그대로 보여요)
const FACE_PATS = [['none', '없음'], ['muzzle', '입가 흰 털'], ['blaze', '이마 줄'], ['half', '반쪽 얼룩'], ['stripes', '줄무늬'], ['spots', '점박이']];
const BODY_PATS = [['none', '없음'], ['tuxedo', '흰 가슴'], ['spots', '점박이'], ['stripes', '줄무늬'], ['patch', '큰 얼룩']];
// 부위 이름 (안내 문구용)
const ZONE_NAME = { head: '머리', ear: '귀', chin: '턱', back: '등', belly: '배', tail: '꼬리', paw: '발' };


/* ---------- 2. 작은 도우미 함수 ---------- */
if (typeof THREE === 'undefined') {
  document.getElementById('ptFallback').hidden = false;
  throw new Error('THREE.js 를 불러오지 못했어요');
}
const $ = (s, r = document) => r.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));   // 부드럽게 따라가기
const rand = (a, b) => a + Math.random() * (b - a);
const now = () => performance.now() / 1000;
// 늘 같은 무늬가 나오게 하는 난수 (seed 가 같으면 같은 결과)
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hex2rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgb2hex = ([r, g, b]) => '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
const lum = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;
const cdist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

const stageEl = $('#ptStage');
const glEl = $('#ptGl');
const fxEl = $('#ptFx');


/* ---------- 3. 3D 무대 ---------- */
let renderer, scene, camera, shadow;
const BG = 0xF2F0E8;
function setupStage() {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(BG, 1);
  glEl.appendChild(renderer.domElement);

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);

  // 조명: 위에서 부드럽게 + 앞에서 살짝
  scene.add(new THREE.HemisphereLight(0xFFFFFF, 0xD9D3C6, 1.9));
  const key = new THREE.DirectionalLight(0xFFFFFF, 1.5); key.position.set(2.5, 5, 4); scene.add(key);
  const fill = new THREE.DirectionalLight(0xFFF4E8, 0.55); fill.position.set(-3, 2, 2); scene.add(fill);

  // 바닥 그림자 (동그란 그림 한 장 — 진짜 그림자 계산보다 훨씬 가벼워요)
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, 'rgba(58,51,69,0.32)'); gr.addColorStop(1, 'rgba(58,51,69,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.002;
  scene.add(shadow);
}
// 화면 크기에 맞춰 카메라 거리 조절 (좁은 휴대폰에서도 동물이 다 보이게)
function layoutStage() {
  const w = stageEl.clientWidth, h = stageEl.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const fov = THREE.MathUtils.degToRad(camera.fov);
  const needH = 2.75, needW = 2.5;                       // 보여야 하는 높이 · 너비
  const dH = needH / 2 / Math.tan(fov / 2);
  const dW = needW / 2 / (Math.tan(fov / 2) * camera.aspect);
  const d = Math.max(dH, dW) + 0.6;
  camera.position.set(0, 1.5, d);
  camera.lookAt(0, 0.98, 0);
  camera.updateProjectionMatrix();
}


/* ---------- 4. 털 무늬 그림 ----------
   공(구) 모양에 감기는 256×128 그림이에요.
   그림의 x = 0~256 이 몸을 한 바퀴 도는 방향, x = 64 가 정면(얼굴 · 배 쪽), x = 192 가 뒤쪽.
   y = 0 이 위(정수리 · 등 위), y = 128 이 아래쪽. */
const TW = 256, TH = 128, FRONT = 64;
function softBlob(g, x, y, rx, ry, color, soft = 0.45) {
  // 가장자리가 부드러운 타원
  g.save(); g.translate(x, y); g.scale(1, ry / rx);
  const gr = g.createRadialGradient(0, 0, rx * (1 - soft), 0, 0, rx);
  gr.addColorStop(0, color); gr.addColorStop(1, color + '00');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill();
  g.restore();
}
// 사진에서 잘라 온 털 조각을 거울처럼 이어 붙여 바탕을 채워요
function fillFromPhoto(g, src) {
  const s = 64;
  for (let y = 0; y < TH; y += s) for (let x = 0; x < TW; x += s) {
    g.save(); g.translate(x + (Math.floor(x / s) % 2 ? s : 0), y + (Math.floor(y / s) % 2 ? s : 0));
    g.scale(Math.floor(x / s) % 2 ? -1 : 1, Math.floor(y / s) % 2 ? -1 : 1);
    g.drawImage(src, 0, 0, s, s); g.restore();
  }
}
function drawFur(g, look, seed, photoSrc) {
  g.clearRect(0, 0, TW, TH);
  if (photoSrc && look.usePhoto) fillFromPhoto(g, photoSrc);
  else { g.fillStyle = look.fur; g.fillRect(0, 0, TW, TH); }
  // 털결 느낌을 주는 짧은 결 (아주 옅게)
  const r = seeded(seed);
  const [fr, fg, fb] = hex2rgb(look.fur);
  for (let i = 0; i < 420; i++) {
    const x = r() * TW, y = r() * TH, l = 3 + r() * 5, light = r() > 0.5;
    g.strokeStyle = light ? `rgba(255,255,255,${0.05 + r() * 0.06})` : `rgba(${fr * 0.6 | 0},${fg * 0.6 | 0},${fb * 0.6 | 0},${0.05 + r() * 0.06})`;
    g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 2, y + l); g.stroke();
  }
}
function drawHeadTex(g, look, seed, photoSrc) {
  drawFur(g, look, seed, photoSrc);
  const p = look.pat, r = seeded(seed + 7);
  switch (look.facePat) {
    case 'muzzle': softBlob(g, FRONT, 86, 36, 26, p, 0.35); break;
    case 'blaze':
      softBlob(g, FRONT, 30, 8, 34, p, 0.4); softBlob(g, FRONT, 84, 30, 22, p, 0.35); break;
    case 'half': {
      const gr = g.createLinearGradient(FRONT - 4, 0, FRONT + 6, 0);
      gr.addColorStop(0, p); gr.addColorStop(1, p + '00');
      g.fillStyle = gr; g.fillRect(0, 0, FRONT + 6, 96);
      softBlob(g, 20, 60, 30, 40, p, 0.5);
      break;
    }
    case 'stripes':
      g.strokeStyle = p; g.lineCap = 'round';
      [[-14, 4, 30], [0, 2, 36], [14, 4, 30]].forEach(([dx, y0, y1]) => { g.lineWidth = 4.5; g.beginPath(); g.moveTo(FRONT + dx, y0); g.lineTo(FRONT + dx * 0.8, y1); g.stroke(); });
      [-1, 1].forEach(s => { for (let k = 0; k < 2; k++) { g.lineWidth = 3.5; g.beginPath(); g.moveTo(FRONT + s * 34, 54 + k * 10); g.lineTo(FRONT + s * 52, 50 + k * 12); g.stroke(); } });
      for (let x = 140; x < 250; x += 18) { g.lineWidth = 5; g.beginPath(); g.moveTo(x, 6); g.quadraticCurveTo(x + 6, 30, x, 56); g.stroke(); }
      break;
    case 'spots':
      for (let i = 0; i < 7; i++) softBlob(g, r() * TW, 10 + r() * 80, 7 + r() * 8, 6 + r() * 6, p, 0.35);
      break;
  }
}
function drawBodyTex(g, look, seed, photoSrc) {
  drawFur(g, look, seed + 3, photoSrc);
  const p = look.pat, r = seeded(seed + 11);
  switch (look.bodyPat) {
    case 'tuxedo': softBlob(g, FRONT, 90, 40, 46, p, 0.35); break;
    case 'spots':
      for (let i = 0; i < 16; i++) softBlob(g, r() * TW, 8 + r() * 110, 6 + r() * 9, 5 + r() * 8, p, 0.3);
      break;
    case 'stripes':
      g.strokeStyle = p; g.lineCap = 'round';
      for (let x = 4; x < TW; x += 21) {
        if (Math.abs(((x - FRONT + TW) % TW) - 0) < 24 || Math.abs(((x - FRONT + TW) % TW) - TW) < 24) continue;   // 배 쪽은 비워요
        g.lineWidth = 5 + r() * 2; g.beginPath(); g.moveTo(x, 6); g.quadraticCurveTo(x + 8 * (r() - 0.5) * 2, 60, x + 4, 112); g.stroke();
      }
      break;
    case 'patch':
      for (let i = 0; i < 3; i++) softBlob(g, 100 + r() * 140, 20 + r() * 70, 26 + r() * 16, 22 + r() * 14, p, 0.25);
      softBlob(g, r() * 40, 40 + r() * 40, 22, 20, p, 0.25);
      break;
  }
}


/* ---------- 5. 동물 만들기 ----------
   모든 동물은 같은 뼈대 구조예요:
   root(위치 · 방향) → pose(눕기 · 뒤집기) → 몸통 · 엉덩이 · 앞다리 · 뒷발 · 목(머리 · 귀 · 눈 · 주둥이) · 꼬리
   만질 수 있는 조각에는 userData.zone(부위 이름)을 붙여 두고, 쓰다듬을 때 이 이름으로 반응을 골라요. */
let pet = null;       // 지금 화면에 있는 동물의 뼈대
let spec = SPECIES[0];
const LOOKS = {};     // 동물마다 꾸민 모습 (메모리에만 보관)

function defaultLook(sp) {
  const c = sp.colors;
  return {
    fur: c.fur, pat: c.pat, ear: c.ear || '', eye: c.eye,
    earSize: 1, facePat: sp.face, bodyPat: sp.bodyPat,
    usePhoto: false, photo: null,   // photo = { src, view, faceURL, bodyURL, faceCrop, head, body ... } (메모리에만)
    faceDecal: true,                // 얼굴 사진을 얼굴에 그대로 붙이기
    showEyes: true, showMuzzle: true  // 사진을 붙였을 때 3D 눈 · 코입을 숨길 수 있어요
  };
}
function lookOf(id) { return LOOKS[id] || (LOOKS[id] = defaultLook(SPECIES.find(s => s.id === id))); }

const GEO = {
  sphere: new THREE.SphereGeometry(1, 28, 18),
  sphereLo: new THREE.SphereGeometry(1, 14, 10),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 12),
  cone: new THREE.ConeGeometry(1, 1, 14),
  disc: new THREE.CylinderGeometry(1, 1, 1, 20),
  // 토끼 꼬리: 겉면을 조금씩 울퉁불퉁하게 만든 솜뭉치 (같은 자리 점은 같은 만큼 움직여서 틈이 안 생겨요)
  puff: (() => {
    const g = new THREE.IcosahedronGeometry(1, 2), pos = g.attributes.position, rnd = seeded(42), memo = {};
    for (let i = 0; i < pos.count; i++) {
      const key = [pos.getX(i), pos.getY(i), pos.getZ(i)].map(v => v.toFixed(3)).join();
      const k = memo[key] ?? (memo[key] = 0.86 + rnd() * 0.26);
      pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, pos.getZ(i) * k);
    }
    g.computeVertexNormals();
    return g;
  })(),
  face: (() => {
    // 머리와 같은 공 모양. 사진 좌표는 '정면에서 본 위치'로 정해서 얼굴이 찌그러지지 않게 해요
    const g = new THREE.SphereGeometry(1, 40, 28);
    const pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      if (z > -0.05) uv.setXY(i, 0.5 + x * 0.4, 0.5 + y * 0.42);
      else uv.setXY(i, 0, 0);   // 뒤통수는 투명한 구석을 써요
    }
    return g;
  })()
};
function furMat(color) { return new THREE.MeshStandardMaterial({ color, roughness: 0.88, metalness: 0 }); }
function mesh(geo, mat, zone, sx = 1, sy = sx, sz = sx) {
  const m = new THREE.Mesh(geo, mat); m.scale.set(sx, sy, sz);
  if (zone) m.userData.zone = zone;
  return m;
}
// 타원 머리 겉면 위의 점 (x, y 는 -1~1 비율)
function onHead(h, x, y, inset = 0.97) {
  const z = Math.sqrt(Math.max(0.02, 1 - x * x - y * y));
  return new THREE.Vector3(x * h.r * h.sx * inset, y * h.r * h.sy * inset, z * h.r * h.sz * inset);
}

function buildPet(sp) {
  const look = lookOf(sp.id);
  const P = { sp, pick: [], ears: [], eyes: [], legs: [], feet: [], tail: [], mats: {} };
  const M = P.mats;

  // 재질 (털 텍스처 2장 + 단색 몇 개)
  const mkTex = () => { const c = document.createElement('canvas'); c.width = TW; c.height = TH; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2; return t; };
  M.headTex = mkTex(); M.bodyTex = mkTex();
  M.head = new THREE.MeshStandardMaterial({ map: M.headTex, roughness: 0.9 });
  M.body = new THREE.MeshStandardMaterial({ map: M.bodyTex, roughness: 0.9 });
  M.fur = furMat(look.fur); M.muzzle = furMat(look.fur); M.paw = furMat(look.fur);
  M.ear = furMat(look.ear || look.fur); M.earIn = furMat(sp.colors.earIn);
  M.eye = new THREE.MeshStandardMaterial({ color: look.eye, roughness: 0.25 });
  M.dark = new THREE.MeshStandardMaterial({ color: 0x1E1A22, roughness: 0.3 });
  M.white = new THREE.MeshBasicMaterial({ color: 0xFFFFFF });
  M.nose = new THREE.MeshStandardMaterial({ color: sp.colors.nose, roughness: 0.45 });
  M.mouth = new THREE.MeshStandardMaterial({ color: 0x8A3A4A, roughness: 0.6 });
  M.tongue = new THREE.MeshStandardMaterial({ color: 0xF08FA3, roughness: 0.6 });
  { const c = document.createElement('canvas'); c.width = c.height = 256; M.faceTex = new THREE.CanvasTexture(c); M.faceTex.colorSpace = THREE.SRGBColorSpace; M.faceTex.wrapS = M.faceTex.wrapT = THREE.ClampToEdgeWrapping; }
  M.decal = new THREE.MeshStandardMaterial({ map: M.faceTex, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

  const root = new THREE.Group(); root.scale.setScalar(sp.size);
  const pose = new THREE.Group(); root.add(pose);
  P.root = root; P.pose = pose;

  // 몸통 (살짝 뒤로 젖혀 앉은 자세)
  const b = sp.body;
  const bodyG = new THREE.Group(); bodyG.position.set(0, b.y, 0); bodyG.rotation.x = -b.tilt; pose.add(bodyG);
  const body = mesh(GEO.sphere, M.body, 'body', b.rx, b.ry, b.rz); bodyG.add(body);
  P.bodyG = bodyG; P.body = body;

  // 엉덩이(뒷다리 허벅지) · 뒷발
  [-1, 1].forEach(s => {
    const hh = mesh(GEO.sphere, M.body, 'back', sp.haunch.r * 0.9, sp.haunch.r * 0.82, sp.haunch.r * 1.15);
    hh.position.set(s * sp.haunch.x, sp.haunch.r * 0.78, -0.06); pose.add(hh);
    P.haunches = P.haunches || []; P.haunches.push({ m: hh, s: hh.scale.clone(), x: hh.position.x });
    const foot = mesh(GEO.sphereLo, M.paw, 'paw', 0.1, 0.07, 0.19);
    foot.position.set(s * (sp.haunch.x + 0.02), 0.07, sp.haunch.r * 0.6); pose.add(foot);
    P.feet.push(foot);
  });

  // 앞다리 (어깨에서 돌아가요)
  [-1, 1].forEach(s => {
    const L = sp.leg;
    const hip = new THREE.Group(); hip.position.set(s * L.x, L.len + 0.08, b.rz * 0.55); pose.add(hip);
    const leg = mesh(GEO.cyl, M.fur, 'paw', L.th, L.len, L.th); leg.position.y = -L.len / 2; hip.add(leg);
    const paw = mesh(GEO.sphereLo, M.paw, 'paw', L.th * 1.35, L.th * 0.95, L.th * 1.7); paw.position.set(0, -L.len, L.th * 0.5); hip.add(paw);
    P.legs.push({ hip, side: s, paw, x: hip.position.x, z: hip.position.z });
  });

  // 목 → 머리
  const neck = new THREE.Group(); neck.position.set(0, sp.neck.y, sp.neck.z); pose.add(neck);
  const headG = new THREE.Group(); headG.position.set(0, sp.head.y, sp.head.z); neck.add(headG);
  const h = sp.head;
  const head = mesh(GEO.sphere, M.head, 'headmesh', h.r * h.sx, h.r * h.sy, h.r * h.sz);
  head.rotation.y = 0; headG.add(head);
  // 얼굴 사진 덮개 (사진을 올렸을 때만 보여요)
  const decal = mesh(GEO.face, M.decal, 'headmesh', h.r * h.sx * 1.006, h.r * h.sy * 1.006, h.r * h.sz * 1.006);
  decal.visible = false; decal.renderOrder = 1; headG.add(decal);
  P.decal = decal; P.head = head;
  P.headS = head.scale.clone(); P.decalS = decal.scale.clone();
  P.neck = neck; P.headG = headG;

  // 주둥이 · 코 · 입
  const mz = sp.muzzle;
  const front = h.r * h.sz;
  let muzzle;
  if (mz.type === 'cone') {
    muzzle = mesh(GEO.cone, M.muzzle, 'muzzle', mz.w, mz.l, mz.h);
    muzzle.rotation.x = Math.PI / 2; muzzle.position.set(0, -h.r * 0.12, front * 0.78 + mz.l * 0.45);
  } else {
    muzzle = mesh(GEO.sphere, M.muzzle, 'muzzle', mz.w, mz.h, Math.max(mz.l, 0.08));
    muzzle.position.set(0, -h.r * 0.24, front * 0.86 + mz.l * 0.38);
  }
  headG.add(muzzle);
  const tipZ = mz.type === 'cone' ? front * 0.78 + mz.l * 0.92 : front * 0.86 + mz.l * 0.38 + Math.max(mz.l, 0.08) * 0.92;
  const tipY = mz.type === 'cone' ? -h.r * 0.12 : -h.r * 0.24 + mz.h * 0.45;
  let nose;
  if (sp.noseFlat) {
    // 넓적한 코: 작은 콧구멍 두 개 (카피바라)
    nose = new THREE.Group(); nose.position.set(0, tipY + 0.02, tipZ - 0.015);
    [-1, 1].forEach(s => { const n = mesh(GEO.sphereLo, M.nose, 'muzzle', sp.nose * 0.55, sp.nose * 0.9, sp.nose * 0.4); n.position.x = s * sp.nose * 1.1; n.rotation.z = s * 0.4; nose.add(n); });
  } else nose = mesh(GEO.sphereLo, M.nose, 'muzzle', sp.nose * 1.2, sp.nose * 0.85, sp.nose);
  if (!sp.noseFlat) nose.position.set(0, tipY, tipZ);
  headG.add(nose);
  const mouthG = new THREE.Group(); mouthG.position.set(0, tipY - Math.max(mz.h * 0.75, 0.07), tipZ - 0.05); headG.add(mouthG);
  const mouth = mesh(GEO.sphereLo, M.mouth, null, 0.06, 0.05, 0.04); mouthG.add(mouth);
  const tongue = mesh(GEO.sphereLo, M.tongue, null, 0.04, 0.02, 0.05); tongue.position.set(0, -0.02, 0.025); mouthG.add(tongue);
  mouthG.scale.set(1, 0.05, 1);
  P.mouth = mouthG;
  P.muzzleParts = [muzzle, nose, mouthG];

  // 수염
  if (sp.whisker) {
    const pts = [];
    [-1, 1].forEach(s => { for (let k = 0; k < 3; k++) { pts.push(s * mz.w * 0.6, tipY - 0.02 + k * 0.025, tipZ - 0.06, s * (mz.w * 0.6 + 0.32), tipY + 0.04 - k * 0.05, tipZ - 0.12); } });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const wh = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.85 }));
    headG.add(wh); P.whisker = wh; P.muzzleParts.push(wh);
  }

  // 눈 (눈동자 + 반짝임). 깜빡일 때는 위아래로 납작해져요
  const e = sp.eye;
  [-1, 1].forEach(s => {
    const pos = onHead(h, s * e.x, e.y, 0.985);
    const g = new THREE.Group(); g.position.copy(pos);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), pos.clone().normalize().lerp(new THREE.Vector3(0, 0, 1), 0.35).normalize());
    const iris = mesh(GEO.sphereLo, M.eye, null, e.r, e.r, e.r * 0.55); g.add(iris);
    const pupil = mesh(GEO.sphereLo, M.dark, null, e.r * (e.slit ? 0.28 : 0.62), e.r * (e.slit ? 0.82 : 0.62), e.r * 0.4); pupil.position.z = e.r * 0.28; g.add(pupil);
    const hi = mesh(GEO.sphereLo, M.white, null, e.r * 0.24); hi.position.set(e.r * 0.3, e.r * 0.34, e.r * 0.5); g.add(hi);
    headG.add(g); P.eyes.push(g);
  });

  // 귀
  const er = sp.ear;
  [-1, 1].forEach(s => {
    const base = onHead(h, s * er.x, er.y, 0.9);
    if (er.back) base.z -= er.back;   // 귀를 머리 뒤쪽으로 (카피바라)
    const pv = new THREE.Group(); pv.position.copy(base); headG.add(pv);
    const inner = new THREE.Group(); pv.add(inner);
    if (er.type === 'flop') {
      const o = mesh(GEO.sphere, M.ear, 'ear', er.w, er.h, er.w * 0.38); o.position.set(s * 0.04, -er.h * 0.62, 0.02); o.rotation.z = s * 0.28; inner.add(o);
    } else if (er.type === 'point') {
      const o = mesh(GEO.cone, M.ear, 'ear', er.w, er.h, er.w * 0.55); o.position.y = er.h * 0.42; inner.add(o);
      const i = mesh(GEO.cone, M.earIn, 'ear', er.w * 0.6, er.h * 0.7, er.w * 0.22); i.position.set(0, er.h * 0.36, er.w * 0.28); inner.add(i);
      inner.rotation.z = -s * 0.22;
    } else if (er.type === 'round') {
      const o = mesh(GEO.disc, M.ear, 'ear', er.w, 0.035, er.w); o.rotation.x = Math.PI / 2; o.position.y = er.w * 0.75; inner.add(o);
      const i = mesh(GEO.disc, M.earIn, 'ear', er.w * 0.72, 0.02, er.w * 0.72); i.rotation.x = Math.PI / 2; i.position.set(0, er.w * 0.75, 0.022); inner.add(i);
      inner.rotation.z = -s * 0.35;
    } else {   // long (토끼)
      const o = mesh(GEO.sphere, M.ear, 'ear', er.w, er.h, er.w * 0.42); o.position.y = er.h * 0.9; inner.add(o);
      const i = mesh(GEO.sphere, M.earIn, 'ear', er.w * 0.62, er.h * 0.82, er.w * 0.2); i.position.set(0, er.h * 0.9, er.w * 0.3); inner.add(i);
      inner.rotation.z = -s * 0.12;
    }
    P.ears.push({ pv, inner, side: s, baseZ: inner.rotation.z, twitch: 0 });
  });

  // 꼬리
  //  · 보이지 않는 마디(뼈)를 사슬처럼 이어 두고 — 흔들면 끝으로 갈수록 늦게 따라와요
  //  · 그 마디들을 지나는 매끈한 관(튜브)을 매 순간 다시 감싸서 그려요 (끝은 둥글게, 점점 가늘게)
  const t = sp.tail;
  const tailRoot = new THREE.Group(); tailRoot.position.set(0, b.y - b.ry * 0.62, -b.rz * 0.86); pose.add(tailRoot);
  P.tailRoot = tailRoot; P.tailRootZ = tailRoot.position.z;
  if (t.type === 'none') {
    // 꼬리 없음 (카피바라)
  } else if (t.type === 'puff') {
    const puff = mesh(GEO.puff, M.fur, 'tail', t.r); puff.position.set(0, 0.12, -0.02); tailRoot.add(puff);
    P.tail.push(puff);
  } else {
    M.hit = new THREE.MeshBasicMaterial({ visible: false });   // 만지기 검사용 (화면에는 안 보여요)
    let parent = tailRoot;
    const seg = t.len / t.n;
    for (let i = 0; i < t.n; i++) {
      const pv = new THREE.Group();
      if (i > 0) pv.position.y = seg;
      pv.rotation.x = i === 0 ? t.base : t.curl;
      parent.add(pv);
      const th = t.th * 1.7;
      const m = mesh(GEO.sphereLo, M.hit, 'tail', th, seg * 0.62, th); m.position.y = seg / 2; pv.add(m);
      P.tail.push(pv); parent = pv;
    }
    P.tailTube = makeTailTube(t, M.fur);
    tailRoot.add(P.tailTube.mesh);
  }

  // 만질 수 있는 조각 모으기
  root.traverse(o => { if (o.isMesh && o.userData.zone) P.pick.push(o); });
  return P;
}

// 꼬리 관: 링(N개) × 둘레(RAD개) 점으로 된 관. 점 위치는 매 순간 updateTailTube 가 채워요
function makeTailTube(t, mat) {
  const N = t.n * 6 + 1, RAD = 10;
  const pos = new Float32Array((N * RAD + 1) * 3);
  const idx = [];
  for (let j = 0; j < N - 1; j++) for (let k = 0; k < RAD; k++) {
    const a = j * RAD + k, b = j * RAD + (k + 1) % RAD, c = a + RAD, d = b + RAD;
    idx.push(a, c, b, b, c, d);
  }
  const tip = N * RAD;
  for (let k = 0; k < RAD; k++) idx.push((N - 1) * RAD + k, tip, (N - 1) * RAD + (k + 1) % RAD);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false;
  return { mesh: m, geo, N, RAD, th: t.th, pts: [], curve: new THREE.CatmullRomCurve3([], false, 'centripetal') };
}
const _tp = new THREE.Vector3(), _tt = new THREE.Vector3(), _tn = new THREE.Vector3(), _tb = new THREE.Vector3(), _ti = new THREE.Matrix4();
function updateTailTube(P) {
  const T = P.tailTube; if (!T) return;
  P.tailRoot.updateMatrixWorld(true);
  _ti.copy(P.tailRoot.matrixWorld).invert();
  const seg = spec.tail.len / spec.tail.n;
  const n = P.tail.length;
  while (T.pts.length < n + 1) T.pts.push(new THREE.Vector3());
  P.tail.forEach((pv, i) => T.pts[i].setFromMatrixPosition(pv.matrixWorld).applyMatrix4(_ti));
  T.pts[n].set(0, seg, 0).applyMatrix4(P.tail[n - 1].matrixWorld).applyMatrix4(_ti);
  T.curve.points = T.pts.slice(0, n + 1);
  const arr = T.geo.attributes.position.array, N = T.N, RAD = T.RAD;
  // 첫 링의 기준 방향 정하기 → 다음 링으로 갈 때 조금씩만 돌려서 꼬이지 않게 (평행 이동)
  T.curve.getTangent(0, _tt);
  _tn.set(1, 0, 0); if (Math.abs(_tt.x) > 0.9) _tn.set(0, 0, 1);
  _tn.sub(_tb.copy(_tt).multiplyScalar(_tn.dot(_tt))).normalize();
  for (let j = 0; j < N; j++) {
    const u = j / (N - 1);
    T.curve.getPoint(u, _tp); T.curve.getTangent(u, _tt);
    _tn.sub(_tb.copy(_tt).multiplyScalar(_tn.dot(_tt))).normalize();
    _tb.crossVectors(_tt, _tn);
    // 굵기: 뿌리는 통통하게 → 끝으로 갈수록 가늘게, 맨 끝은 둥글게 닫아요
    let r = T.th * (1.15 - 0.6 * u);
    if (u > 0.88) r *= Math.sqrt(Math.max(0.04, 1 - Math.pow((u - 0.88) / 0.12, 2)));
    for (let k = 0; k < RAD; k++) {
      const a = k / RAD * Math.PI * 2, c = Math.cos(a) * r, sn = Math.sin(a) * r, o = (j * RAD + k) * 3;
      arr[o] = _tp.x + _tn.x * c + _tb.x * sn; arr[o + 1] = _tp.y + _tn.y * c + _tb.y * sn; arr[o + 2] = _tp.z + _tn.z * c + _tb.z * sn;
    }
  }
  T.curve.getPoint(1, _tp); T.curve.getTangent(1, _tt);
  const o = N * RAD * 3; arr[o] = _tp.x + _tt.x * T.th * 0.12; arr[o + 1] = _tp.y + _tt.y * T.th * 0.12; arr[o + 2] = _tp.z + _tt.z * T.th * 0.12;
  T.geo.attributes.position.needsUpdate = true;
  T.geo.computeVertexNormals();
}

function disposePet(P) {
  if (!P) return;
  scene.remove(P.root);
  Object.values(P.mats).forEach(m => { if (m && m.dispose) m.dispose(); });
  P.root.traverse(o => { if (o.isLineSegments) o.geometry.dispose(); });
  if (P.tailTube) P.tailTube.geo.dispose();
}

function setSpecies(id) {
  spec = SPECIES.find(s => s.id === id) || SPECIES[0];
  disposePet(pet);
  pet = buildPet(spec);
  scene.add(pet.root);
  applyLook();
  resetState(true);
  document.querySelectorAll('#ptSpecies button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.sp === spec.id)));
  $('#ptNow').textContent = `PET YOUR FRIEND · ${spec.en}`;
  syncPanel();
  stats.species = spec.id;
  const ph = lookOf(spec.id).photo;
  if (ph && !ph.afterURL) requestAnimationFrame(() => snapAfter());   // 불러온 사진의 '적용 후' 미리보기
}


/* ---------- 6. 꾸미기 적용 ---------- */
function applyLook() {
  if (!pet) return;
  const look = lookOf(spec.id), M = pet.mats, seed = SPECIES.indexOf(spec) * 101 + 5;
  const ph = look.photo;
  drawHeadTex(M.headTex.image.getContext('2d'), look, seed, ph && (ph.head || ph.body));
  drawBodyTex(M.bodyTex.image.getContext('2d'), look, seed, ph && (ph.body || ph.head));
  M.headTex.needsUpdate = true; M.bodyTex.needsUpdate = true;
  const furCol = (look.usePhoto && ph && ph.avg) ? ph.avg : look.fur;
  M.fur.color.set(furCol);
  M.paw.color.set(look.bodyPat === 'tuxedo' ? look.pat : furCol);
  M.muzzle.color.set(['muzzle', 'blaze'].includes(look.facePat) ? look.pat : furCol);
  M.ear.color.set(look.ear || (look.facePat === 'half' ? look.pat : furCol));
  M.eye.color.set(look.eye);
  pet.ears.forEach(e => e.pv.scale.setScalar(look.earSize));
  // 얼굴 사진 붙이기: 맞춘 사진을 타원 모양으로 부드럽게 오려서 얼굴 앞에 입혀요
  const decalOn = !!(ph && ph.faceCrop && look.faceDecal);
  pet.decal.visible = decalOn;
  if (decalOn) {
    const g = M.faceTex.image.getContext('2d');
    g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, 256, 256);
    g.drawImage(ph.faceCrop, 0, 0, 256, 256);
    g.globalCompositeOperation = 'destination-in';
    g.save(); g.translate(128, 129); g.scale(1, 0.415 / 0.38);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 0.38 * 256);
    gr.addColorStop(0.72, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 0.38 * 256, 0, Math.PI * 2); g.fill(); g.restore();
    g.globalCompositeOperation = 'source-over';
    M.faceTex.needsUpdate = true;
  }
  // 사진이 있을 때만 눈 · 코입을 숨길 수 있어요
  const hasPhoto = !!(ph && (ph.faceCrop || ph.body));
  pet.eyes.forEach(e => { e.visible = !hasPhoto || look.showEyes; });
  pet.muzzleParts.forEach(m => { m.visible = !hasPhoto || look.showMuzzle; });
}


/* ---------- 7. 기분 상태 ----------
   comfort(편안함, 0~1) 하나로 기분을 정해요. 점수나 경쟁은 없어요.
   · 쓰다듬으면 올라가고(좋아하는 부위 · 알맞은 빠르기일수록 빨리), 가만히 두면 천천히 내려가요.
   · 0.82 를 넘으면 하품하고 눕고, 끝까지 차서 잠깐 그대로 두면 잠들어요.
   · 자는 동안 다시 쓰다듬으면 살며시 깨어나 반응해요. */
const ST = {
  comfort: 0, interest: 0, annoy: 0,
  lie: 0, asleep: false, yawnT: 0, yawned: false,
  lastPet: -99, sleepAt: 0,
  full: 0, poopIn: 0, poopT: 0, dropped: false,   // 배부름(0~1) · 볼일까지 남은 시간 · 볼일 보는 중 남은 시간
  mood: ''
};
const MOODS = {
  idle: '주변을 둘러보는 중',
  curious: '관심을 보여요',
  happy: '기분 좋아해요',
  relaxed: '눈을 감고 편안해해요',
  sleepy: '졸려요… 하암',
  asleep: '쿨쿨 잠들었어요',
  annoyed: '여기는 별로예요',
  eating: '냠냠 먹는 중',
  full: '배불러요',
  pooping: '끙… 볼일 보는 중',
  waiting: '똥을 치워 주길 기다려요'
};
function moodNow() {
  if (TREAT.phase === 'eat') return 'eating';
  if (ST.poopT > 0) return 'pooping';
  if (ST.asleep) return 'asleep';
  if (ST.annoy > 0.45) return 'annoyed';
  if (ST.lie > 0.5) return 'sleepy';
  const petting = now() - ST.lastPet < 0.6;
  if (ST.comfort > 0.55 && petting) return 'relaxed';
  if (POOPS.some(p => p.state === 'floor')) return 'waiting';
  if (ST.full >= 0.5 && !petting) return 'full';
  if (ST.comfort > 0.3) return 'happy';
  if (petting || ST.interest > 0.35) return 'curious';
  return 'idle';
}
function updateMood(dt) {
  const t = now();
  const petting = t - ST.lastPet < 0.6;
  if (!petting && TREAT.phase !== 'eat') ST.comfort = Math.max(0, ST.comfort - dt * (ST.asleep ? 0.002 : 0.012));
  ST.interest = damp(ST.interest, petting || hover.on ? 1 : 0, petting ? 3 : 0.6, dt);
  ST.annoy = damp(ST.annoy, 0, 0.9, dt);

  // 하품 → 눕기 → 잠들기
  if (ST.comfort > 0.82 && !ST.yawned && !ST.asleep && TREAT.phase === 'none') { ST.yawned = true; ST.yawnT = 1.8; sndSleepy(); }
  if (ST.yawnT > 0) ST.yawnT = Math.max(0, ST.yawnT - dt);
  if (ST.comfort < 0.55) { ST.yawned = false; }
  updateDigest(dt);
  const wantLie = TREAT.phase === 'none' && (ST.asleep || (ST.yawned && ST.yawnT < 0.6 && ST.comfort > 0.55));
  ST.lie = damp(ST.lie, wantLie ? 1 : 0, wantLie ? 1.3 : 2.4, dt);
  if (!ST.asleep && ST.lie > 0.9 && ST.comfort > 0.93 && t - ST.lastPet > 2.5) {
    ST.asleep = true; ST.sleepAt = t; stats.slept++; sndSleepy();
  }

  const m = moodNow();
  if (m !== ST.mood) {
    ST.mood = m;
    const box = $('#ptMood');
    $('#ptMoodText').textContent = `${spec.name} · ${MOODS[m]}`;
    box.classList.remove('is-change'); void box.offsetWidth; box.classList.add('is-change');
  }
  $('#ptMood').style.setProperty('--p', Math.round(ST.comfort * 100) + '%');
  stats.maxComfort = Math.max(stats.maxComfort, ST.comfort);
}
function wakeGently() {
  if (!ST.asleep) return;
  ST.asleep = false; ST.comfort = Math.min(ST.comfort, 0.86);
  showHint(`${spec.name}가 살며시 눈을 떴어요.`);
}


/* ---------- 8. 움직임 ----------
   목표 값(T)을 매 순간 정하고, 실제 값(A)이 부드럽게 따라가요.
   그래서 같은 동작을 반복하거나 다른 부위로 옮겨 가도 뚝 끊기지 않아요.
   R = 부위별 반응 세기(0~1). 쓰다듬는 동안 차오르고, 손을 떼면 천천히 사라져요. */
const R = { head: 0, ear: 0, chin: 0, back: 0, belly: 0, tail: 0, paw: 0, brush: 0 };
const A = { pitch: 0, yaw: 0, roll: 0, eye: 1, earLift: 0, earBack: 0, wagAmp: 0.1, wagSpd: 4, sway: 0, flip: 0, paddle: 0, mouth: 0, lean: 0, fat: 0, squat: 0 };
const idle = { yaw: 0, pitch: 0, nextLook: 0, blinkAt: 1.5, blink: 0, tilt: 0, earFlickAt: 2 };
let petSide = 1;        // 만지는 귀 쪽 (-1 왼쪽, 1 오른쪽)
let energy = 0;          // 쓰다듬는 빠르기 (알맞은 빠르기 = 1)
let clock = 0;

function animate(dt) {
  if (!pet) return;
  clock += dt;
  const t = clock, sp = spec, lie = ST.lie, sleep = ST.asleep;
  const petting = now() - ST.lastPet < 0.45;
  const z = petting ? stroke.zone : null;
  const like = z ? (sp.pref[z] ?? 0) : 0;

  // 8-1. 부위별 반응 세기
  Object.keys(R).forEach(k => {
    const on = (k === 'brush') ? (petting && stroke.tool === 'brush') : (z === k && like > 0 && stroke.tool === 'pet');
    const target = on ? clamp(0.45 + 0.55 * Math.min(energy, 1.4), 0, 1) : 0;
    R[k] = damp(R[k], target, on ? 4 : 1.6, dt);
  });

  // 8-2. 둘러보기 · 눈 깜빡임 (가만히 있을 때)
  if (t > idle.nextLook) {
    idle.nextLook = t + rand(2.2, 5);
    idle.yaw = rand(-0.55, 0.55); idle.pitch = rand(-0.12, 0.12); idle.tilt = rand(-0.12, 0.12);
  }
  if (t > idle.blinkAt) { idle.blink = 1; idle.blinkAt = t + rand(2, 5); }
  idle.blink = Math.max(0, idle.blink - dt * 7);
  // 쳐다보기: 쓰다듬거나 마우스를 올리면 그쪽을 봐요
  let lookYaw = idle.yaw * (1 - ST.interest), lookPitch = idle.pitch;
  if (ST.interest > 0.1 && !sleep) {
    lookYaw = lerp(lookYaw, clamp(pointer.ndc.x * 0.7 - pet.root.rotation.y * 0.6, -0.8, 0.8), ST.interest);
    lookPitch = lerp(lookPitch, clamp(-pointer.ndc.y * 0.3, -0.25, 0.3), ST.interest);
  }
  if (sleep) { lookYaw = 0.15; lookPitch = 0; }

  // 8-3. 목표 자세
  const yawn = ST.yawnT > 0 ? Math.sin(Math.min(1, (1.8 - ST.yawnT) / 1.4) * Math.PI) : 0;
  const eat = TREAT.phase === 'eat' ? 1 : 0;
  const annoy = ST.annoy;
  const T = {};
  T.pitch = lookPitch + R.head * 0.24 - R.chin * 0.42 + lie * 0.32 + eat * 0.55 - yawn * 0.28 + R.brush * 0.08;
  T.yaw = lookYaw * (1 - lie * 0.5) * (1 - R.chin * 0.6) + annoy * (stroke.zone === 'tail' ? -0.5 : 0.4);
  T.roll = idle.tilt * (1 - ST.interest * 0.5) + R.ear * petSide * 0.22 + R.head * 0.06 * Math.sin(t * 1.3);
  let eye = 1 - idle.blink;
  eye *= 1 - Math.max(R.head * 0.92, R.back * 0.55, R.brush * 0.6, R.belly * 0.5, ST.comfort * 0.3);
  eye = Math.min(eye, 1 - R.chin * 0.72);
  eye = Math.min(eye, 1 - yawn * 0.9);
  if (lie > 0.5) eye = Math.min(eye, 0.45);
  if (sleep) eye = 0.04;
  if (annoy > 0.3) eye = Math.max(eye, 0.75);
  const squat = ST.poopT > 0.25 ? 1 : 0;
  if (squat) eye = Math.min(eye, 0.3);   // 끙… 힘주느라 눈을 찡그려요
  T.eye = clamp(eye, 0.04, sp.eyeMax || 1);
  T.earLift = (ST.interest * 0.3 - lie * 0.2) * (1 - annoy);
  T.earBack = annoy * 0.9 + R.head * 0.35 + lie * 0.25 + (sleep ? 0.2 : 0);
  // 꼬리: 기분 좋으면 흔들고, 싫으면 빠르게 탁탁
  const happy = clamp(ST.comfort * 1.2 + R.tail + R.back * 0.5, 0, 1.4);
  T.wagAmp = sleep ? 0.04 : 0.08 + happy * (sp.id === 'cat' ? 0.25 : 0.55) + annoy * 0.5;
  T.wagSpd = sleep ? 1 : 3 + happy * (sp.id === 'dog' ? 9 : 4) * (0.6 + 0.4 * Math.min(energy, 1.5)) + annoy * 8;
  T.sway = R.back * 0.07 + R.brush * 0.04;
  T.flip = R.belly * sp.roll;
  T.paddle = R.belly * (sp.roll > 0 ? 1 : 0.3) + R.paw * 0.6;
  T.mouth = Math.max(yawn, eat ? 0.45 + 0.45 * Math.abs(Math.sin(t * 13)) : 0, (sp.id === 'dog' && happy > 0.7 && !lie && petting) ? 0.35 : 0);
  T.lean = (TREAT.phase === 'eat' ? 0.25 : 0) + R.chin * 0.1;
  T.squat = squat;
  T.fat = ST.full;

  // 8-4. 부드럽게 따라가기
  const k = 6;
  for (const key in T) A[key] = damp(A[key], T[key], key === 'eye' ? 18 : key === 'mouth' ? 12 : key === 'fat' ? 1.1 : k, dt);

  // 8-5. 뼈대에 적용
  const P = pet, b = sp.body;
  const breath = Math.sin(t * (sleep ? 1.6 : 2.6)) * (sleep ? 0.03 : 0.018);
  // 배부름(fat): 간식을 먹을수록 몸이 옆 · 앞뒤로 통통해져요. 볼일을 보면 천천히 돌아와요
  const fat = A.fat, fx = 1 + fat * 0.34, fz = 1 + fat * 0.3;
  P.body.scale.set(b.rx * fx * (1 + breath * 0.6), b.ry * (1 + fat * 0.08) * (1 + breath), b.rz * fz * (1 + breath * 0.6));
  P.haunches.forEach(hc => { hc.m.scale.set(hc.s.x * (1 + fat * 0.22), hc.s.y * (1 + fat * 0.12), hc.s.z * (1 + fat * 0.18)); hc.m.position.x = hc.x * (1 + fat * 0.22); });
  P.legs.forEach(L => { L.hip.position.x = L.x * (1 + fat * 0.3); L.hip.position.z = L.z + b.rz * fat * 0.2; });
  P.head.scale.set(P.headS.x * (1 + fat * 0.08), P.headS.y, P.headS.z);
  P.decal.scale.set(P.decalS.x * (1 + fat * 0.08), P.decalS.y, P.decalS.z);
  P.tailRoot.position.z = P.tailRootZ - b.rz * fat * 0.28;
  P.bodyG.rotation.x = -b.tilt + lie * 0.75 + A.squat * 0.12;
  P.bodyG.rotation.z = Math.sin(t * 6.5) * A.sway;
  // 눕기 · 뒤집기 (pose 전체를 낮추고 옆으로 굴려요)
  const flip = A.flip;
  P.pose.position.y = -lie * b.ry * 0.42 + Math.sin(flip) * b.rx * 0.55 + walk.bob - A.squat * 0.05 + Math.sin(t * 24) * 0.006 * A.squat;
  P.pose.position.z = lie * 0.1;
  P.pose.rotation.z = flip * (sp.id === 'hamster' ? 0.8 : 1);
  P.pose.rotation.x = 0;
  // 머리
  P.neck.position.y = sp.neck.y - lie * 0.32;
  P.neck.position.z = sp.neck.z + lie * 0.28 + A.lean * 0.5 + b.rz * fat * 0.22;
  P.neck.rotation.set(A.pitch, A.yaw, A.roll + flip * -0.6);
  // 눈
  P.eyes.forEach(g => g.scale.set(1, Math.max(0.06, A.eye), 1));
  // 입
  P.mouth.scale.set(1, 0.05 + A.mouth * 1.3, 1);
  // 귀 (만지는 귀는 움찔움찔)
  P.ears.forEach(e => {
    const touched = R.ear > 0.05 && e.side === petSide;
    if (touched && Math.random() < dt * 6) e.twitch = 1;
    if (!touched && t > idle.earFlickAt && Math.random() < 0.5) { e.twitch = 0.6; idle.earFlickAt = t + rand(3, 7); }
    e.twitch = Math.max(0, e.twitch - dt * 5);
    const tw = Math.sin(e.twitch * Math.PI * 3) * e.twitch;
    const type = sp.ear.type;
    if (type === 'flop') {
      e.pv.rotation.x = -A.earLift * 0.5 + A.earBack * 0.25 + tw * 0.3;
      e.pv.rotation.z = e.side * (A.earLift * 0.35 - A.earBack * 0.1) + tw * 0.15 * e.side + flip * e.side * 0.3;
    } else if (type === 'long') {
      e.pv.rotation.x = -A.earBack * 1.1 + lie * -0.5 + tw * 0.2;
      e.pv.rotation.z = e.side * (A.earBack * 0.15) + tw * 0.25 * e.side;
    } else {
      e.pv.rotation.x = -A.earBack * 0.7 + tw * 0.35;
      e.pv.rotation.z = e.side * (A.earLift * 0.15 + A.earBack * 0.35) + tw * 0.2 * e.side;
    }
  });
  // 꼬리
  const wag = Math.sin(t * A.wagSpd) * A.wagAmp;
  P.tailRoot.rotation.y = wag * (1 - A.squat);
  P.tailRoot.rotation.x = A.squat * 0.9;   // 볼일 볼 때는 꼬리를 번쩍 들어요
  P.tail.forEach((pv, i) => {
    if (sp.tail.type === 'puff') { pv.scale.setScalar(sp.tail.r * (1 + Math.abs(wag) * 0.4)); return; }
    if (i === 0) return;
    pv.rotation.z = Math.sin(t * A.wagSpd - i * 0.7) * A.wagAmp * 0.35;
  });
  updateTailTube(P);
  // 다리: 배를 만지면 발을 꼼지락, 걸을 때는 번갈아, 누우면 앞으로 쭉
  P.legs.forEach((L, i) => {
    const paddle = Math.sin(t * 9 + i * Math.PI) * 0.45 * A.paddle;
    const step = walk.on ? Math.sin(walk.phase + i * Math.PI) * 0.45 : 0;
    L.hip.rotation.x = -lie * 1.35 + paddle - A.paddle * 0.5 + step;
  });
  P.feet.forEach((f, i) => { f.rotation.x = Math.sin(t * 9 + i * Math.PI + 1) * 0.3 * A.paddle; });

  // 그림자는 동물 발밑을 따라가요
  shadow.position.x = P.root.position.x; shadow.position.z = P.root.position.z + 0.05;
  const sw = (1.5 + lie * 0.4 + flip * 0.3) * sp.size;
  shadow.scale.set(sw, sw * 0.8, 1);
}


/* ---------- 9. 쓰다듬기 · 브러시 ----------
   · 누른 채 끌면 그 아래 부위를 찾아서(레이캐스트) 반응해요.
   · 빈 곳을 끌면 동물이 빙글 돌아가요 (등과 꼬리를 만지기 쉽게).
   · 빠르기: 동물마다 좋아하는 빠르기(ideal)에 가까울수록 더 편안해해요. */
const ray = new THREE.Raycaster();
const pointer = { ndc: new THREE.Vector2(0, 0), x: 0, y: 0 };
const stroke = { down: false, mode: '', zone: null, tool: 'pet', lastX: 0, lastY: 0, lastT: 0, speed: 0, sfxT: 0, fxT: 0, fastT: 0 };
const hover = { on: false, t: 0 };
let tool = 'pet';
let yawDrag = { x: 0, yaw: 0 };
const hintCool = {};

function setPointer(e) {
  const r = renderer.domElement.getBoundingClientRect();
  pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top;
  pointer.ndc.set(pointer.x / r.width * 2 - 1, -(pointer.y / r.height) * 2 + 1);
}
// 마우스 아래 부위 찾기
function pickZone() {
  if (!pet) return null;
  ray.setFromCamera(pointer.ndc, camera);
  const hit = ray.intersectObjects(pet.pick, false).find(h => h.object.visible);   // 숨긴 눈 · 코는 빼고
  if (!hit) return null;
  let zone = hit.object.userData.zone;
  if (zone === 'body' || zone === 'headmesh' || zone === 'muzzle') {
    const p = hit.object.worldToLocal(hit.point.clone());   // 조각 안에서의 위치 (-1~1)
    if (zone === 'body') zone = (p.z > 0.3 && p.y < 0.3) ? 'belly' : 'back';
    else if (zone === 'headmesh') zone = (p.y < -0.3 && p.z > 0.15) ? 'chin' : 'head';
    else zone = p.y < 0 ? 'chin' : 'head';
  }
  if (zone === 'ear') petSide = hit.point.x - pet.root.position.x > 0 ? 1 : -1;
  return { zone, point: hit.point };
}

function onDown(e) {
  if (TREAT.dragging) return;
  setPointer(e);
  renderer.domElement.setPointerCapture(e.pointerId);
  // 똥을 눌렀으면 들어 올려요 (동물보다 먼저)
  const pp = pickPoop();
  if (pp) { stroke.down = true; stroke.mode = 'poop'; grabPoop(pp, e); glEl.dataset.cursor = 'grabbing'; return; }
  const hit = pickZone();
  stroke.down = true; stroke.lastX = e.clientX; stroke.lastY = e.clientY; stroke.lastT = now(); stroke.speed = 0;
  if (hit && !walk.on) {
    stroke.mode = 'pet'; stroke.zone = hit.zone; stroke.tool = tool;
    touchPet(hit, 0);
  } else {
    stroke.mode = 'turn'; yawDrag = { x: e.clientX, yaw: pet.root.rotation.y };
    glEl.dataset.cursor = 'grabbing';
  }
}
function onMove(e) {
  setPointer(e);
  if (!stroke.down) {
    // 마우스만 올려도 쳐다봐요 (가볍게 4번에 1번만 검사)
    if ((hover.t = (hover.t + 1) % 4) === 0) {
      const h = pickZone();
      hover.on = !!h;
      glEl.dataset.cursor = pickPoop() ? 'grab' : h ? tool : '';
    }
    return;
  }
  if (stroke.mode === 'poop') { movePoop(e); return; }
  const t = now(), dtm = Math.max(0.008, t - stroke.lastT);
  const dist = Math.hypot(e.clientX - stroke.lastX, e.clientY - stroke.lastY);
  stroke.lastX = e.clientX; stroke.lastY = e.clientY; stroke.lastT = t;
  if (stroke.mode === 'turn') {
    pet.root.rotation.y = clamp(yawDrag.yaw + (e.clientX - yawDrag.x) * 0.01, -Math.PI, Math.PI);
    restYaw = pet.root.rotation.y;
    return;
  }
  stroke.speed = lerp(stroke.speed, dist / dtm, 0.3);
  const hit = pickZone();
  if (hit) { stroke.zone = hit.zone; touchPet(hit, dist); }
}
function onUp(e) {
  if (renderer.domElement.hasPointerCapture && renderer.domElement.hasPointerCapture(e.pointerId)) renderer.domElement.releasePointerCapture(e.pointerId);
  if (stroke.mode === 'poop') releasePoop();
  stroke.down = false; stroke.mode = '';
  glEl.dataset.cursor = hover.on ? tool : '';
}

// 한 번 문지를 때마다 불려요 (moved = 이번에 움직인 거리 px)
function touchPet(hit, moved) {
  if (TREAT.phase !== 'none' || ST.poopT > 0) return;
  const t = now(), sp = spec, z = hit.zone;
  const isBrush = stroke.tool === 'brush';
  if (moved < 0.5 && t - ST.lastPet < 0.5) return;
  if (ST.asleep) wakeGently();
  ST.lastPet = t;

  // 빠르기 → energy (알맞은 빠르기 = 1)
  const speed = Math.max(30, stroke.speed);
  energy = clamp(speed / sp.ideal, 0, 2);
  const fit = Math.exp(-Math.pow(Math.log(speed / sp.ideal), 2) / 0.7);   // 1 = 딱 좋은 빠르기
  const like = isBrush ? sp.pref.brush : (sp.pref[z] ?? 0);
  const dt = clamp(moved / Math.max(speed, 1), 0, 0.1) || 0.016;

  if (like > 0) {
    ST.comfort = clamp(ST.comfort + like * 0.06 * (0.35 + 0.65 * fit) * dt * 2.2, 0, 1);
    stats.petSeconds += isBrush ? 0 : dt; stats.brushSeconds += isBrush ? dt : 0;
  } else {
    ST.annoy = clamp(ST.annoy + dt * 2.5, 0, 1);
    ST.comfort = Math.max(0, ST.comfort - dt * 0.05);
    hintOnce('no-' + z, `${sp.name}는 ${ZONE_NAME[z]}를 만지는 걸 별로 안 좋아해요. ${sp.likes.split(',')[0]}.`, 8);
  }
  // 너무 빠르면 알려 줘요
  if (speed > sp.ideal * 2.3) { stroke.fastT += dt; if (stroke.fastT > 0.8) { hintOnce('fast', '조금 더 천천히 쓰다듬어 주면 더 좋아해요.', 10); stroke.fastT = 0; } }
  else stroke.fastT = Math.max(0, stroke.fastT - dt);
  if (like >= 1.3) hintOnce('love-' + z, `${sp.name}는 ${ZONE_NAME[z]} 쓰다듬는 걸 정말 좋아해요!`, 30);

  // 소리 · 효과
  if (t - stroke.sfxT > (isBrush ? 0.12 : 0.2)) { stroke.sfxT = t; isBrush ? sndBrush() : (like > 0 ? sndPet() : sndAnnoy()); }
  if (t - stroke.fxT > (isBrush ? 0.05 : 0.28)) {
    stroke.fxT = t;
    if (isBrush) spawnFur(pointer.x, pointer.y);
    else if (like > 0) spawnFx('heart', pointer.x, pointer.y);
  }
  if (like > 0 && ST.comfort > 0.3 && Math.random() < 0.01) sndHappy();
}

function hintOnce(key, text, coolSec) {
  const t = now();
  if (hintCool[key] && t - hintCool[key] < coolSec) return;
  hintCool[key] = t; showHint(text);
}
let hintTimer = 0;
function showHint(text, ms = 2800) {
  const el = $('#ptHint');
  el.textContent = text; el.hidden = false;
  el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  clearTimeout(hintTimer); hintTimer = setTimeout(() => { el.hidden = true; }, ms);
}


/* ---------- 10. 간식 ----------
   TREAT 버튼을 누른 채 끌어서 화면 위에 놓으면, 바닥에 간식이 생기고
   동물이 걸어와서 먹은 뒤 제자리로 돌아가요. (한 번에 간식 하나) */
const TREAT = { dragging: false, phase: 'none', mesh: null, pos: new THREE.Vector3(), t: 0 };
const walk = { on: false, phase: 0, bob: 0, target: new THREE.Vector3(), after: '' };
let restYaw = -0.35;    // 평소에 바라보는 방향 (빈 곳을 끌어 돌리면 바뀌어요)
const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

function makeTreatMesh() {
  const g = new THREE.Group();
  const cookie = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 18), new THREE.MeshStandardMaterial({ color: 0xE0B07A, roughness: 0.8 }));
  cookie.position.y = 0.025; g.add(cookie);
  const chip = new THREE.MeshStandardMaterial({ color: 0x5A3B2A, roughness: 0.7 });
  [[0.04, 0.03], [-0.04, 0.02], [0, -0.05]].forEach(([x, z]) => { const c = new THREE.Mesh(GEO.sphereLo, chip); c.scale.setScalar(0.018); c.position.set(x, 0.052, z); g.add(c); });
  return g;
}
function dropTreat(clientX, clientY) {
  const r = renderer.domElement.getBoundingClientRect();
  if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom) return false;
  pointer.ndc.set((clientX - r.left) / r.width * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(pointer.ndc, camera);
  const p = new THREE.Vector3();
  if (!ray.ray.intersectPlane(floorPlane, p)) p.set(0, 0, 1);
  // 너무 멀리 떨어지지 않게 (동물 둘레 안쪽으로)
  p.y = 0; if (p.length() > 1.6) p.setLength(1.6);
  if (p.z < -0.8) p.z = -0.8;
  placeTreat(p);
  return true;
}
function placeTreat(p) {
  if (ST.poopT > 0) { showHint('볼일을 다 본 다음에 간식을 주세요.'); return; }
  removeTreat();
  TREAT.mesh = makeTreatMesh(); TREAT.mesh.position.copy(p); scene.add(TREAT.mesh);
  TREAT.pos.copy(p); TREAT.phase = 'walk'; TREAT.t = 0;
  ST.asleep = false; ST.yawned = false; ST.yawnT = 0;
  sndPop();
  // 머리가 간식 바로 위에 오도록 설 자리 계산
  const reach = (spec.neck.z + spec.head.z + spec.head.r * 1.4) * spec.size;
  const from = pet.root.position;
  const dir = new THREE.Vector3().subVectors(p, from); dir.y = 0;
  const d = dir.length();
  if (d < 0.01) dir.set(0, 0, 1); else dir.divideScalar(d);
  walk.target.copy(p).addScaledVector(dir, -reach);
  if (d <= reach + 0.12) walk.target.copy(from);
  walk.on = true; walk.after = 'eat';
  showHint(`${spec.name}가 간식 냄새를 맡았어요!`, 2000);
}
function removeTreat() {
  if (TREAT.mesh) { scene.remove(TREAT.mesh); TREAT.mesh.traverse(o => { if (o.isMesh && o.geometry !== GEO.sphereLo) o.geometry.dispose(); }); }
  TREAT.mesh = null; TREAT.phase = 'none';
}
function updateTreat(dt) {
  const root = pet.root;
  if (walk.on) {
    const to = new THREE.Vector3().subVectors(walk.target, root.position); to.y = 0;
    const d = to.length();
    // 걷기 전에 먼저 그쪽으로 몸을 돌려요
    const faceYaw = walk.after === 'eat' ? Math.atan2(TREAT.pos.x - root.position.x, TREAT.pos.z - root.position.z) : (d > 0.05 ? Math.atan2(to.x, to.z) : restYaw);
    let dy = faceYaw - root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    root.rotation.y += dy * (1 - Math.exp(-6 * dt));
    if (Math.abs(dy) < 0.6 && d > 0.03) {
      const step = Math.min(d, 1.1 * dt);
      root.position.addScaledVector(to.normalize(), step);
      walk.phase += dt * 11; walk.bob = Math.abs(Math.sin(walk.phase)) * 0.05;
    } else walk.bob = damp(walk.bob, 0, 10, dt);
    if (d <= 0.03 && Math.abs(dy) < 0.08) {
      walk.on = false; walk.bob = 0;
      if (walk.after === 'eat') { TREAT.phase = 'eat'; TREAT.t = 0; }
      else { TREAT.phase = 'none'; }
    }
    return;
  }
  if (TREAT.phase === 'eat') {
    TREAT.t += dt;
    const k = TREAT.t / 2;
    if (TREAT.mesh) TREAT.mesh.scale.setScalar(Math.max(0.01, 1 - k));
    if (Math.floor(TREAT.t / 0.45) !== Math.floor((TREAT.t - dt) / 0.45)) { sndEat(); const s = screenOf(TREAT.pos); spawnFx('txt small', s.x, s.y - 20, '냠'); }
    if (TREAT.t >= 2) {
      removeTreat(); stats.treats++;
      ST.full = clamp(ST.full + 0.25, 0, 1);                      // 간식 하나 = 배부름 25%
      ST.poopIn = ST.full >= 1 ? 4 : rand(13, 17);                // 가득 차면 곧, 아니면 조금 뒤에 볼일
      if (ST.full >= 0.75) hintOnce('fat', `${spec.name}의 배가 빵빵해졌어요!`, 20);
      ST.comfort = clamp(ST.comfort + 0.18, 0, 1);
      const s = screenOf(new THREE.Vector3(root.position.x, 1.4 * spec.size, root.position.z));
      for (let i = 0; i < 4; i++) setTimeout(() => spawnFx('heart', s.x + rand(-30, 30), s.y + rand(-10, 10)), i * 90);
      sndHappy();
      // 제자리로 돌아가요
      TREAT.phase = 'back'; walk.target.set(0, 0, 0); walk.on = true; walk.after = 'back';
    }
  }
  if (TREAT.phase === 'back' && !walk.on) TREAT.phase = 'none';
  // 평소에는 원래 보던 방향으로 천천히
  if (TREAT.phase === 'none' && stroke.mode !== 'turn') {
    let dy = restYaw - root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    root.rotation.y += dy * (1 - Math.exp(-2 * dt));
  }
}
function setupTreatDrag() {
  const btn = $('#btnTreat'), ghost = $('#ptTreatGhost');
  let startX = 0, startY = 0, moved = false;
  btn.addEventListener('pointerdown', e => {
    e.preventDefault(); ensureAudio();
    btn.setPointerCapture(e.pointerId);
    TREAT.dragging = true; moved = false; startX = e.clientX; startY = e.clientY;
    ghost.hidden = false; ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
  });
  btn.addEventListener('pointermove', e => {
    if (!TREAT.dragging) return;
    if (Math.hypot(e.clientX - startX, e.clientY - startY) > 6) moved = true;
    ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
  });
  const end = e => {
    if (!TREAT.dragging) return;
    TREAT.dragging = false; ghost.hidden = true;
    if (!moved) { showHint('TREAT 버튼을 누른 채로 끌어서 동물 근처에 놓아 주세요.'); return; }
    if (!dropTreat(e.clientX, e.clientY)) showHint('간식은 동물이 있는 화면 위에 놓아 주세요.');
  };
  btn.addEventListener('pointerup', end);
  btn.addEventListener('pointercancel', () => { TREAT.dragging = false; ghost.hidden = true; });
  // 키보드: Enter / Space 로 바로 앞에 간식 놓기
  btn.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ensureAudio(); placeTreat(new THREE.Vector3(0.3, 0, 1.2)); }
  });
}


/* 10-2. 배부름 · 똥
   · 간식을 먹을 때마다 배부름이 25%씩 차고, 몸이 점점 통통해져요. (6 · 8번 구역)
   · 마지막 간식 뒤 15초쯤(가득 차면 4초) 지나면 볼일을 보고, 몸이 원래대로 돌아와요.
   · 똥을 누른 채 들어서 휙 던지면 날아가서 치워져요. 살살 놓으면 그 자리에 다시 떨어져요. */
const POOPS = [];   // { mesh, state: 'pop' | 'floor' | 'held' | 'drop' | 'fly', t, vel, spin }
const POOP_MAT = new THREE.MeshStandardMaterial({ color: 0x7A5233, roughness: 0.55 });
function makePoopMesh(size) {
  const g = new THREE.Group();
  [[0.13, 0.065, 0.05], [0.1, 0.058, 0.11], [0.07, 0.05, 0.16]].forEach(([r, h, y]) => {
    const m = new THREE.Mesh(GEO.sphere, POOP_MAT); m.scale.set(r, h, r); m.position.y = y; g.add(m);
  });
  const tip = new THREE.Mesh(GEO.cone, POOP_MAT); tip.scale.set(0.045, 0.07, 0.045); tip.position.set(0.012, 0.215, 0); tip.rotation.z = -0.35; g.add(tip);
  g.scale.setScalar(size);
  g.userData.size = size;
  return g;
}
function updateDigest(dt) {
  if (ST.poopT > 0) {
    const before = ST.poopT;
    ST.poopT = Math.max(0, ST.poopT - dt);
    if (before > 0.9 && ST.poopT <= 0.9 && !ST.dropped) dropPoop();
    return;
  }
  if (ST.full <= 0 || TREAT.phase !== 'none' || walk.on || stroke.mode === 'poop') return;
  ST.poopIn -= dt;
  if (ST.poopIn <= 0) {
    ST.asleep = false; ST.yawned = false; ST.yawnT = 0;
    ST.poopT = 2.2; ST.dropped = false;
    sndStrain();
    const hp = new THREE.Vector3(); pet.headG.getWorldPosition(hp); const sp2 = screenOf(hp);
    spawnFx('txt small', sp2.x + 26, sp2.y - 26, '끙');
  }
}
function dropPoop() {
  ST.dropped = true;
  const root = pet.root, yaw = root.rotation.y, b = spec.body;
  // 엉덩이 옆쪽에 떨어뜨려요 (바로 뒤면 몸에 가려서 안 보여요)
  const side = Math.sin(yaw) > 0 ? -1 : 1;
  const ang = yaw + Math.PI + side * 1.15, d = (b.rz * 1.05 + 0.3) * spec.size;
  const p = new THREE.Vector3(root.position.x + Math.sin(ang) * d, 0, root.position.z + Math.cos(ang) * d);
  if (p.length() > 1.7) p.setLength(1.7);
  const m = makePoopMesh(0.75 + ST.full * 0.5); m.position.copy(p); m.rotation.y = rand(0, Math.PI * 2);
  scene.add(m);
  POOPS.push({ mesh: m, state: 'pop', t: 0, vel: new THREE.Vector3(), spin: new THREE.Vector3() });
  ST.full = 0; ST.poopIn = 0;                 // 몸은 A.fat 이 천천히 따라 돌아와요
  stats.poops++;
  sndPlop();
  hintOnce('poop', `${spec.name}가 볼일을 봤어요. 똥을 누른 채 들어서 휙 던지면 치워져요.`, 45);
}
const poopDrag = { p: null, plane: new THREE.Plane(), hist: [], off: new THREE.Vector3() };
function pickPoop() {
  const list = POOPS.filter(p => p.state === 'floor' || p.state === 'pop' || p.state === 'drop');
  if (!list.length) return null;
  ray.setFromCamera(pointer.ndc, camera);
  const hit = ray.intersectObjects(list.map(p => p.mesh), true)[0];
  if (!hit) return null;
  return list.find(p => { let o = hit.object; while (o) { if (o === p.mesh) return true; o = o.parent; } return false; });
}
function grabPoop(p, e) {
  poopDrag.p = p; p.state = 'held'; p.t = 0;
  // 카메라를 마주 보는 판 위에서 움직여요 (똥 높이에서)
  const n = new THREE.Vector3(); camera.getWorldDirection(n);
  poopDrag.plane.setFromNormalAndCoplanarPoint(n.negate(), p.mesh.position);
  poopDrag.hist = [{ x: e.clientX, y: e.clientY, t: performance.now() }];
  sndPop();
}
const _pp = new THREE.Vector3();
function movePoop(e) {
  const p = poopDrag.p; if (!p) return;
  ray.setFromCamera(pointer.ndc, camera);
  if (ray.ray.intersectPlane(poopDrag.plane, _pp)) { _pp.y = Math.max(0.12, _pp.y + 0.08); p.mesh.position.lerp(_pp, 0.6); }
  poopDrag.hist.push({ x: e.clientX, y: e.clientY, t: performance.now() });
  if (poopDrag.hist.length > 6) poopDrag.hist.shift();
}
function releasePoop() {
  const p = poopDrag.p; if (!p) return;
  poopDrag.p = null;
  // 마지막 0.1초 동안 손이 움직인 빠르기 (화면 px/초)
  const h = poopDrag.hist, a = h[0], z = h[h.length - 1], tnow = performance.now();
  const dtm = Math.max(16, z.t - a.t) / 1000;
  let vx = (z.x - a.x) / dtm, vy = (z.y - a.y) / dtm;
  if (tnow - z.t > 250) { vx = 0; vy = 0; }      // 멈췄다가 놓으면 던진 게 아니에요
  const speed = Math.hypot(vx, vy);
  if (speed > 450) {
    // 화면에서 던진 방향 그대로 날아가요 (조금 멀리 + 위로)
    const dist = camera.position.distanceTo(p.mesh.position);
    const k = 2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / stageEl.clientHeight;
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    const fwd = new THREE.Vector3(); camera.getWorldDirection(fwd);
    p.vel.copy(right).multiplyScalar(vx * k).addScaledVector(up, -vy * k + 2).addScaledVector(fwd, Math.min(speed * k * 0.5, 6));
    p.spin.set(rand(-9, 9), rand(-9, 9), rand(-9, 9));
    p.state = 'fly'; p.t = 0;
    sndWhoosh();
  } else {
    p.state = 'drop'; p.vel.set(0, 0, 0);
    hintOnce('throw', '조금 더 세게 휙 던져 주세요.', 6);
  }
}
function updatePoops(dt) {
  for (let i = POOPS.length - 1; i >= 0; i--) {
    const p = POOPS[i], m = p.mesh, s0 = m.userData.size;
    p.t += dt;
    if (p.state === 'pop') {
      // 뿅 하고 나타나요
      const k = Math.min(1, p.t / 0.35);
      m.scale.setScalar(s0 * (k < 1 ? Math.sin(k * Math.PI * 0.5) * (1 + 0.25 * Math.sin(k * Math.PI)) : 1));
      if (k >= 1) p.state = 'floor';
    } else if (p.state === 'held') {
      m.rotation.z = Math.sin(p.t * 14) * 0.12;   // 대롱대롱
    } else if (p.state === 'drop') {
      p.vel.y -= 9.8 * dt; m.position.addScaledVector(p.vel, dt); m.rotation.z *= 0.8;
      if (m.position.y <= 0) { m.position.y = 0; m.rotation.z = 0; p.state = 'floor'; sndPlop(0.5); }
    } else if (p.state === 'fly') {
      p.vel.y -= 9.8 * dt;
      m.position.addScaledVector(p.vel, dt);
      m.rotation.x += p.spin.x * dt; m.rotation.y += p.spin.y * dt; m.rotation.z += p.spin.z * dt;
      _v.copy(m.position).project(camera);
      if (p.t > 1.6 || Math.abs(_v.x) > 1.15 || _v.y < -1.2 || _v.y > 1.3 || m.position.y < -1.5) {
        scene.remove(m); POOPS.splice(i, 1);
        stats.poopsCleared++;
        ST.comfort = clamp(ST.comfort + 0.08, 0, 1);
        const hp = new THREE.Vector3(); pet.headG.getWorldPosition(hp); const sc = screenOf(hp);
        spawnFx('heart', sc.x, sc.y - 30);
        if (!POOPS.length) showHint('똥을 치웠어요. 깨끗해졌어요!', 1600);
      }
    }
  }
}
function clearPoops() {
  POOPS.forEach(p => scene.remove(p.mesh)); POOPS.length = 0; poopDrag.p = null;
}


/* ---------- 11. 사진 읽기 ----------
   사진 한 장으로 3D 모양을 새로 만들지는 않아요. 기본 모델은 그대로 두고,
   사진을 작게(긴 변 520px) 줄여 메모리에만 두고, '사진 맞추기' 틀 안에 보이는 부분만 읽어요.
   · 얼굴 사진: 틀의 점선 = 얼굴, 작은 동그라미 = 두 눈 자리. 이 자리를 기준으로 색을 읽고,
     원하면 그 부분을 3D 얼굴에 그대로 붙여요.
   · 전신 사진(선택): 몸통 무늬와 몸 털결을 읽어요.
   · 끌어서 옮기거나 확대하면 바로 다시 읽어요. 정확하지 않으면 아래 색 · 무늬 칸에서 직접 고칠 수 있어요. */
const SMALL = 520;
const OUT = { face: [256, 256], body: [240, 180] };   // 틀 모양 (얼굴 = 정사각형, 몸 = 4:3)
async function loadSmall(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) && !/\.(jpe?g|png|webp)$/i.test(file.name)) throw new Error('type');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const s = Math.min(1, SMALL / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(8, Math.round(img.naturalWidth * s)); c.height = Math.max(8, Math.round(img.naturalHeight * s));
    c.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally { URL.revokeObjectURL(url); }   // 원본 사진은 바로 버려요
}
// 사진 속 색 읽기 도우미
function pixelsOf(c) {
  const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data;
  const W = c.width, H = c.height;
  const at = (x, y) => { const i = (y * W + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
  // 가장자리 색 = 배경 색으로 짐작
  const edge = [];
  const bw = Math.max(2, Math.round(Math.min(W, H) * 0.06));
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (x < bw || y < bw || x >= W - bw || y >= H - bw) edge.push(at(x, y));
  const bg = medianColor(edge);
  // 동물이 틀에 꽉 차서 가장자리도 털이면, 전부 동물로 봐요
  const mid = [];
  for (let y = Math.floor(H * 0.35); y < H * 0.65; y += 2) for (let x = Math.floor(W * 0.35); x < W * 0.65; x += 2) mid.push(at(x, y));
  const full = cdist(bg, medianColor(mid)) < 38;
  const isSubject = full ? () => true : p => cdist(p, bg) > 38;
  const region = (x0, y0, x1, y1, onlySubject = true) => {
    const out = [];
    for (let y = Math.floor(y0 * H); y < Math.ceil(y1 * H); y += 1) for (let x = Math.floor(x0 * W); x < Math.ceil(x1 * W); x += 1) {
      const p = at(clamp(x, 0, W - 1), clamp(y, 0, H - 1));
      if (!onlySubject || isSubject(p)) out.push(p);
    }
    return out;
  };
  return { W, H, at, bg, isSubject, region };
}
function medianColor(arr) {
  if (!arr.length) return [128, 128, 128];
  const ch = k => { const v = arr.map(p => p[k]).sort((a, b) => a - b); return v[v.length >> 1]; };
  return [ch(0), ch(1), ch(2)];
}
const meanColor = arr => arr.length ? arr.reduce((s, p) => [s[0] + p[0], s[1] + p[1], s[2] + p[2]], [0, 0, 0]).map(v => v / arr.length) : null;
// 비슷한 색끼리 묶기 (k-평균, 아주 작게)
function clusters(px, k = 4) {
  if (px.length < k) return [];
  const sorted = px.slice().sort((a, b) => lum(a) - lum(b));
  let C = Array.from({ length: k }, (_, i) => sorted[Math.floor((i + 0.5) / k * sorted.length)].slice());
  let assign = new Array(px.length).fill(0);
  for (let it = 0; it < 8; it++) {
    const sum = C.map(() => [0, 0, 0, 0]);
    px.forEach((p, i) => {
      let best = 0, bd = 1e9;
      C.forEach((c, j) => { const d = cdist(p, c); if (d < bd) { bd = d; best = j; } });
      assign[i] = best; const s = sum[best]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++;
    });
    C = C.map((c, j) => sum[j][3] ? [sum[j][0] / sum[j][3], sum[j][1] / sum[j][3], sum[j][2] / sum[j][3]] : c);
  }
  const count = C.map(() => 0); assign.forEach(a => count[a]++);
  return C.map((c, j) => ({ c, share: count[j] / px.length })).sort((a, b) => b.share - a.share);
}
function furColors(px) {
  const cl = clusters(px, 4);
  if (!cl.length) return null;
  // 눈 · 코 · 그림자 같은 아주 어두운 작은 덩어리는 털 색에서 빼요 (검은 털이 대부분이면 그대로)
  const valid = cl.filter(c => c.share > 0.06 && (lum(c.c) > 34 || c.share > 0.32));
  const main = (valid[0] || cl[0]).c;
  const second = valid.find(c => c !== valid[0] && cdist(c.c, main) > 55 && c.share > 0.1);
  return { main, second: second ? second.c : null, secondShare: second ? second.share : 0 };
}
// 털결 조각: 지정한 칸들 중 무늬가 가장 고른 곳을 잘라 와요
function furCrop(src, P, boxes, main) {
  let best = null;
  boxes.forEach(b => {
    const px = P.region(...b, false);
    if (!px.length) return;
    const subj = px.filter(P.isSubject).length / px.length;
    const L = px.map(lum), m = L.reduce((a, v) => a + v, 0) / L.length;
    const v = L.reduce((a, x) => a + (x - m) * (x - m), 0) / L.length;
    const score = v - subj * 2000;
    if (subj > 0.6 && (!best || score < best.score)) best = { b, score };
  });
  if (!best) return null;
  const [x0, y0, x1, y1] = best.b;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(src, x0 * P.W, y0 * P.H, (x1 - x0) * P.W, (y1 - y0) * P.H, 0, 0, 64, 64);
  // 조각 안에 섞인 배경 색(벽 · 바닥)은 털 색으로 덮어요
  const id = g.getImageData(0, 0, 64, 64), d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    const p = [d[i], d[i + 1], d[i + 2]];
    if (!P.isSubject(p) || cdist(p, main) > 120) { d[i] = main[0]; d[i + 1] = main[1]; d[i + 2] = main[2]; }
  }
  g.putImageData(id, 0, 0);
  return c;
}
// 얼굴 사진 → 털 색 · 무늬 색 · 얼굴 무늬 · 눈 색 · 귀 색
function readFace(src) {
  const P = pixelsOf(src);
  let px = P.region(0.12, 0.08, 0.88, 0.92);
  if (px.length < P.W * P.H * 0.12) px = P.region(0.2, 0.15, 0.8, 0.85, false);   // 배경과 구분이 안 되면 가운데를 그냥 써요
  const fc = furColors(px);
  if (!fc) return null;
  const avg = reg => meanColor(P.region(...reg)) || fc.main;
  const muzzle = avg([0.36, 0.58, 0.64, 0.82]);
  const cheekL = avg([0.14, 0.38, 0.36, 0.62]), cheekR = avg([0.64, 0.38, 0.86, 0.62]);
  const fore = avg([0.44, 0.1, 0.56, 0.32]);
  const foreSide = meanColor([...P.region(0.28, 0.1, 0.4, 0.32), ...P.region(0.6, 0.1, 0.72, 0.32)]) || fc.main;
  const cheekAvg = (lum(cheekL) + lum(cheekR)) / 2;
  let face = 'none', pat = fc.second;
  if (Math.abs(lum(cheekL) - lum(cheekR)) > 45 || cdist(cheekL, cheekR) > 75) {
    face = 'half'; pat = cdist(cheekL, fc.main) > cdist(cheekR, fc.main) ? cheekL : cheekR;
  } else if (lum(muzzle) - cheekAvg > 35) { face = 'muzzle'; pat = muzzle; }
  else if (lum(fore) - lum(foreSide) > 30) { face = 'blaze'; pat = fore; }
  else {
    // 이마의 밝기가 여러 번 오르내리면 줄무늬로 봐요
    const cols = [];
    for (let x = Math.floor(P.W * 0.25); x < P.W * 0.75; x++) {
      let s = 0, n = 0; for (let y = Math.floor(P.H * 0.1); y < P.H * 0.32; y++) { s += lum(P.at(x, y)); n++; }
      cols.push(s / n);
    }
    const m = cols.reduce((a, v) => a + v, 0) / cols.length;
    let cross = 0, prev = 0;
    cols.forEach(v => { const sgn = v - m > 10 ? 1 : v - m < -10 ? -1 : 0; if (sgn && prev && sgn !== prev) cross++; if (sgn) prev = sgn; });
    if (cross >= 4) { face = 'stripes'; pat = pat || mix(fc.main, [30, 25, 30], 0.55); }
    else if (fc.second && fc.secondShare > 0.12) face = 'spots';
  }
  // 눈 색: 눈 자리에서 털 색과 확실히 다른 색 (반짝임 · 아주 검은 곳 제외)
  const eyePx = [...P.region(0.18, 0.3, 0.44, 0.52, false), ...P.region(0.56, 0.3, 0.82, 0.52, false)].filter(p => cdist(p, fc.main) > 70);
  const sat = p => { const mx = Math.max(...p), mn = Math.min(...p); return mx ? (mx - mn) / mx : 0; };
  let iris = eyePx.filter(p => sat(p) > 0.25 && lum(p) > 45 && lum(p) < 210);
  let eye = iris.length >= 6 ? medianColor(iris) : null;
  if (!eye) {
    const dark = eyePx.sort((a, b) => lum(a) - lum(b)).slice(0, Math.max(1, Math.floor(eyePx.length * 0.15)));
    eye = dark.length ? medianColor(dark) : null;
    if (eye && lum(eye) < 40) eye = [59, 42, 32];   // 아주 어두우면 짙은 갈색으로
  }
  // 귀 색: 사진 맨 위 양쪽
  const earPx = [...P.region(0.06, 0, 0.32, 0.2), ...P.region(0.68, 0, 0.94, 0.2)];
  const ear = earPx.length > 20 ? medianColor(earPx) : null;
  const crop = furCrop(src, P, [[0.3, 0.08, 0.7, 0.28], [0.12, 0.36, 0.34, 0.58], [0.66, 0.36, 0.88, 0.58]], fc.main);
  return { fur: fc.main, pat, face, eye, ear: ear && cdist(ear, fc.main) > 40 ? ear : null, crop };
}
// 전신 사진 → 몸 무늬 · 몸 털결
function readBody(src) {
  const P = pixelsOf(src);
  let px = P.region(0.08, 0.1, 0.92, 0.92);
  if (px.length < P.W * P.H * 0.12) px = P.region(0.2, 0.2, 0.8, 0.8, false);
  const fc = furColors(px);
  if (!fc) return null;
  const lower = meanColor(P.region(0.36, 0.55, 0.64, 0.9));
  const sides = meanColor([...P.region(0.1, 0.4, 0.3, 0.8), ...P.region(0.7, 0.4, 0.9, 0.8)]);
  let body = 'none', pat = fc.second;
  if (lower && sides && lum(lower) - lum(sides) > 35) { body = 'tuxedo'; pat = lower; }
  else if (fc.secondShare > 0.28) body = 'patch';
  else if (fc.secondShare > 0.07) {
    const row = [];
    for (let x = Math.floor(P.W * 0.15); x < P.W * 0.85; x++) { let s = 0, n = 0; for (let y = Math.floor(P.H * 0.35); y < P.H * 0.6; y++) { s += lum(P.at(x, y)); n++; } row.push(s / n); }
    const m = row.reduce((a, v) => a + v, 0) / row.length;
    let cross = 0, prev = 0;
    row.forEach(v => { const sgn = v - m > 10 ? 1 : v - m < -10 ? -1 : 0; if (sgn && prev && sgn !== prev) cross++; if (sgn) prev = sgn; });
    body = cross >= 6 ? 'stripes' : 'spots';
  }
  const crop = furCrop(src, P, [[0.32, 0.3, 0.68, 0.55], [0.2, 0.35, 0.45, 0.6], [0.55, 0.35, 0.8, 0.6]], fc.main);
  return { fur: fc.main, pat, body, crop };
}
// 사진 맞추기: 확대(z)와 가운데 위치(cx, cy)로 틀 안에 보일 부분을 정해요
function viewRect(kind, ph) {
  const src = ph.src[kind], v = ph.view[kind], [ow, oh] = OUT[kind], a = ow / oh;
  let rw, rh;
  if (src.width / src.height > a) { rh = src.height; rw = rh * a; } else { rw = src.width; rh = rw / a; }
  rw /= v.z; rh /= v.z;
  v.cx = clamp(v.cx, rw / 2, src.width - rw / 2); v.cy = clamp(v.cy, rh / 2, src.height - rh / 2);
  return { x: v.cx - rw / 2, y: v.cy - rh / 2, w: rw, h: rh };
}
function cropTo(kind, ph) {
  const r = viewRect(kind, ph), [ow, oh] = OUT[kind];
  const c = document.createElement('canvas'); c.width = ow; c.height = oh;
  c.getContext('2d', { willReadFrequently: true }).drawImage(ph.src[kind], r.x, r.y, r.w, r.h, 0, 0, ow, oh);
  return c;
}
async function onPhoto(file, kind) {
  if (!file) return;
  const look = lookOf(spec.id);
  let src;
  try { src = await loadSmall(file); }
  catch (e) { showHint('JPG · PNG · WEBP 사진만 올릴 수 있어요.'); return; }
  const ph = look.photo || (look.photo = {});
  ph.src = ph.src || {}; ph.view = ph.view || {};
  ph.src[kind] = src;
  ph.view[kind] = { z: 1, cx: src.width / 2, cy: src.height / 2 };
  if (kind === 'face') { look.faceDecal = true; look.showEyes = true; look.showMuzzle = true; }
  adj.kind = kind;
  if (!readPhoto(kind)) return;
  stats.photos++;
  showHint('사진의 색과 무늬를 입혔어요. 아래 \'사진 맞추기\'에서 위치와 크기를 조절할 수 있어요.', 3600);
}
// 틀 안의 사진을 읽어서 모습에 반영해요 (올릴 때 · 맞출 때마다)
function readPhoto(kind) {
  const look = lookOf(spec.id), ph = look.photo;
  if (!ph || !ph.src || !ph.src[kind]) return false;
  const c = cropTo(kind, ph);
  const url = c.toDataURL('image/jpeg', 0.8);           // 미리보기용 (이 화면에서만)
  if (kind === 'face') {
    const r = readFace(c);
    if (!r) { showHint('사진에서 색을 읽지 못했어요. 아래에서 직접 골라 주세요.'); return false; }
    ph.faceURL = url; ph.faceCrop = c; ph.head = r.crop;
    look.fur = rgb2hex(r.fur); look.facePat = r.face;
    if (r.pat) look.pat = rgb2hex(r.pat);
    if (r.eye) look.eye = rgb2hex(r.eye);
    look.ear = r.ear ? rgb2hex(r.ear) : '';
  } else {
    const r = readBody(c);
    if (!r) { showHint('사진에서 색을 읽지 못했어요. 아래에서 직접 골라 주세요.'); return false; }
    ph.bodyURL = url; ph.body = r.crop;
    if (!ph.faceURL) look.fur = rgb2hex(r.fur);
    look.bodyPat = r.body;
    if (r.pat && (!ph.faceURL || look.facePat === 'none')) look.pat = rgb2hex(r.pat);
  }
  ph.avg = look.fur;
  look.usePhoto = !!(ph.head || ph.body);
  applyLook(); syncPanel(); drawAdj();
  requestAnimationFrame(() => snapAfter());   // 적용 후 미리보기 (지금 3D 화면을 작게 찍어요)
  return true;
}

/* 11-2. 사진 맞추기 틀: 끌어서 옮기기 · 휠 / 두 손가락 / 슬라이더로 확대 */
const adj = { kind: 'face', pts: new Map(), pinch: 0, pinchZ: 1, timer: 0 };
function adjPhoto() { const ph = lookOf(spec.id).photo; return ph && ph.src && ph.src[adj.kind] ? ph : null; }
function drawAdj() {
  const ph = adjPhoto(), cv = $('#adjCanvas'), box = $('#adjBox');
  if (!ph || $('#ptAdj').hidden) return;
  box.dataset.kind = adj.kind;
  const bw = box.clientWidth, bh = box.clientHeight; if (!bw) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (cv.width !== Math.round(bw * dpr) || cv.height !== Math.round(bh * dpr)) { cv.width = Math.round(bw * dpr); cv.height = Math.round(bh * dpr); }
  const r = viewRect(adj.kind, ph);
  const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height);
  g.drawImage(ph.src[adj.kind], r.x, r.y, r.w, r.h, 0, 0, cv.width, cv.height);
  const z = ph.view[adj.kind].z;
  $('#adjZoom').value = Math.round(z * 100); $('#adjZoomOut').textContent = Math.round(z * 100) + '%';
}
// 움직이는 동안은 화면만 바로 그리고, 멈추면 0.2초 뒤에 다시 읽어요 (가볍게)
function adjChanged() {
  drawAdj();
  clearTimeout(adj.timer); adj.timer = setTimeout(() => readPhoto(adj.kind), 200);
}
function setZoom(z) {
  const ph = adjPhoto(); if (!ph) return;
  ph.view[adj.kind].z = clamp(z, 1, 4); adjChanged();
}
function setupAdjust() {
  const box = $('#adjBox');
  box.addEventListener('pointerdown', e => {
    if (!adjPhoto()) return;
    box.setPointerCapture(e.pointerId); adj.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    box.classList.add('is-drag');
    if (adj.pts.size === 2) { const [a, b] = [...adj.pts.values()]; adj.pinch = Math.hypot(a.x - b.x, a.y - b.y); adj.pinchZ = adjPhoto().view[adj.kind].z; }
  });
  box.addEventListener('pointermove', e => {
    const p = adj.pts.get(e.pointerId), ph = adjPhoto(); if (!p || !ph) return;
    const v = ph.view[adj.kind];
    if (adj.pts.size === 1) {
      // 한 손가락 · 마우스: 사진을 끄는 방향으로 옮겨요
      const r = viewRect(adj.kind, ph), k = r.w / box.clientWidth;
      v.cx -= (e.clientX - p.x) * k; v.cy -= (e.clientY - p.y) * k;
      p.x = e.clientX; p.y = e.clientY; adjChanged();
    } else {
      // 두 손가락: 벌리면 확대, 오므리면 축소
      p.x = e.clientX; p.y = e.clientY;
      const [a, b] = [...adj.pts.values()];
      if (adj.pinch > 0) setZoom(adj.pinchZ * Math.hypot(a.x - b.x, a.y - b.y) / adj.pinch);
    }
  });
  const up = e => { adj.pts.delete(e.pointerId); adj.pinch = 0; if (!adj.pts.size) box.classList.remove('is-drag'); };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  box.addEventListener('wheel', e => { const ph = adjPhoto(); if (!ph) return; e.preventDefault(); setZoom(ph.view[adj.kind].z * Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
  $('#adjZoom').addEventListener('input', e => setZoom(e.target.value / 100));
  $('#adjReset').addEventListener('click', () => {
    const ph = adjPhoto(); if (!ph) return;
    const src = ph.src[adj.kind]; ph.view[adj.kind] = { z: 1, cx: src.width / 2, cy: src.height / 2 }; adjChanged();
  });
  document.querySelectorAll('#adjWhich button').forEach(b => b.addEventListener('click', () => { adj.kind = b.dataset.kind; syncPanel(); drawAdj(); }));
  new ResizeObserver(drawAdj).observe(box);
}
function snapAfter() {
  const look = lookOf(spec.id); if (!look.photo) return;
  animate(0.001); renderer.render(scene, camera);
  const src = renderer.domElement, c = document.createElement('canvas'); c.width = c.height = 120;
  const s = Math.min(src.width, src.height) * 0.72;
  c.getContext('2d').drawImage(src, (src.width - s) / 2, (src.height - s) * 0.42, s, s, 0, 0, 120, 120);
  look.photo.afterURL = c.toDataURL('image/jpeg', 0.82);
  syncPanel();
}


/* ---------- 12. 꾸미기 패널 · 도구 버튼 연결 ---------- */
function setupUI() {
  // 동물 고르기
  const spBox = $('#ptSpecies');
  SPECIES.forEach(s => {
    const b = document.createElement('button'); b.type = 'button'; b.role = 'radio'; b.dataset.sp = s.id; b.textContent = s.name;
    b.addEventListener('click', () => { ensureAudio(); if (s.id !== spec.id) { setSpecies(s.id); showHint(`${s.name}: ${s.likes}.`, 3400); } });
    spBox.appendChild(b);
  });
  // 도구
  document.querySelectorAll('#ptTool button').forEach(b => b.addEventListener('click', () => {
    tool = b.dataset.tool;
    document.querySelectorAll('#ptTool button').forEach(x => x.setAttribute('aria-checked', String(x === b)));
    if (tool === 'brush') hintOnce('brush', '털을 결 따라 쓸어 주세요. 몸 어디든 빗을 수 있어요.', 20);
  }));
  $('#btnReset').addEventListener('click', () => { resetState(false); showHint('처음 상태로 돌아왔어요.', 1600); });
  $('#btnSound').addEventListener('click', () => { ensureAudio(); setSound(!SND.on); });
  setupTreatDrag();

  // 패널 열고 닫기
  const panel = $('#ptPanel'), btn = $('#btnCustom');
  const open = v => { panel.hidden = !v; btn.setAttribute('aria-expanded', String(v)); };
  btn.addEventListener('click', () => open(panel.hidden));
  $('#ptPanelClose').addEventListener('click', () => open(false));

  // 사진
  $('#fileFace').addEventListener('change', e => { onPhoto(e.target.files[0], 'face'); e.target.value = ''; });
  $('#fileBody').addEventListener('change', e => { onPhoto(e.target.files[0], 'body'); e.target.value = ''; });
  $('#usePhoto').addEventListener('change', e => { lookOf(spec.id).usePhoto = e.target.checked; applyLook(); });
  // 얼굴 사진 붙이기 · 3D 눈 / 코입 보이기
  [['#useDecal', 'faceDecal'], ['#showEyes', 'showEyes'], ['#showMuzzle', 'showMuzzle']].forEach(([id, key]) =>
    $(id).addEventListener('change', e => { lookOf(spec.id)[key] = e.target.checked; applyLook(); requestAnimationFrame(() => snapAfter()); }));
  setupAdjust();
  setupSave();
  $('#btnClearPhoto').addEventListener('click', () => {
    const look = lookOf(spec.id); look.photo = null; look.usePhoto = false;
    applyLook(); syncPanel(); showHint('올린 사진을 지웠어요. (색과 무늬는 그대로예요)', 2400);
  });

  // 색 · 무늬 (손으로 바꾸면 사진 털결은 꺼져요 — 고른 색이 바로 보이게)
  const dots = (box, list, key) => list.forEach(c => {
    const d = document.createElement('button'); d.type = 'button'; d.className = 'pt__dot'; d.role = 'radio';
    d.style.setProperty('--dot', c); d.dataset.c = c; d.setAttribute('aria-label', c);
    d.addEventListener('click', () => setLook(key, c));
    $(box).appendChild(d);
  });
  dots('#furDots', FUR_COLORS, 'fur'); dots('#eyeDots', EYE_COLORS, 'eye');
  $('#furColor').addEventListener('input', e => setLook('fur', e.target.value));
  $('#patColor').addEventListener('input', e => setLook('pat', e.target.value));
  $('#earColor').addEventListener('input', e => setLook('ear', e.target.value));
  $('#eyeColor').addEventListener('input', e => setLook('eye', e.target.value));
  $('#earSize').addEventListener('input', e => setLook('earSize', e.target.value / 100));
  const segs = (box, list, key) => list.forEach(([v, name]) => {
    const b = document.createElement('button'); b.type = 'button'; b.role = 'radio'; b.dataset.v = v; b.textContent = name;
    b.addEventListener('click', () => setLook(key, v));
    $(box).appendChild(b);
  });
  segs('#facePat', FACE_PATS, 'facePat'); segs('#bodyPat', BODY_PATS, 'bodyPat');
  $('#btnResetLook').addEventListener('click', () => {
    LOOKS[spec.id] = defaultLook(spec); applyLook(); syncPanel(); showHint(`기본 ${spec.name} 모습으로 돌아왔어요.`, 2000);
  });
}
function setLook(key, val) {
  const look = lookOf(spec.id);
  look[key] = val;
  if (key === 'fur') { look.usePhoto = false; if (look.photo) look.photo.avg = val; }
  applyLook(); syncPanel();
}
function syncPanel() {
  const look = lookOf(spec.id), ph = look.photo;
  $('#furColor').value = look.fur; $('#patColor').value = look.pat;
  $('#earColor').value = look.ear || look.fur; $('#eyeColor').value = look.eye;
  $('#earSize').value = Math.round(look.earSize * 100); $('#earSizeOut').textContent = Math.round(look.earSize * 100) + '%';
  document.querySelectorAll('#furDots .pt__dot').forEach(d => d.setAttribute('aria-checked', String(d.dataset.c.toLowerCase() === look.fur.toLowerCase())));
  document.querySelectorAll('#eyeDots .pt__dot').forEach(d => d.setAttribute('aria-checked', String(d.dataset.c.toLowerCase() === look.eye.toLowerCase())));
  document.querySelectorAll('#facePat button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.v === look.facePat)));
  document.querySelectorAll('#bodyPat button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.v === look.bodyPat)));
  // 사진 미리보기 (전 → 후)
  const pv = (id, url) => { const el = $(id); el.style.backgroundImage = url ? `url("${url}")` : ''; el.classList.toggle('has-img', !!url); };
  pv('#pvFace', ph && ph.faceURL); pv('#pvBody', ph && ph.bodyURL); pv('#pvAfter', ph && ph.afterURL);
  const has = !!(ph && (ph.faceURL || ph.bodyURL));
  $('#usePhotoRow').hidden = !has; $('#usePhoto').checked = look.usePhoto;
  // 얼굴 사진 선택 칸
  $('#faceOpts').hidden = !(ph && ph.faceCrop);
  $('#useDecal').checked = look.faceDecal; $('#showEyes').checked = look.showEyes; $('#showMuzzle').checked = look.showMuzzle;
  // 사진 맞추기 틀 (올린 사진만 고를 수 있어요)
  const srcs = (ph && ph.src) || {};
  if (!srcs[adj.kind]) adj.kind = srcs.face ? 'face' : 'body';
  $('#ptAdj').hidden = !(srcs.face || srcs.body);
  document.querySelectorAll('#adjWhich button').forEach(b => {
    b.hidden = !srcs[b.dataset.kind];
    b.setAttribute('aria-checked', String(b.dataset.kind === adj.kind));
  });
  $('#adjWhich').hidden = !(srcs.face && srcs.body);
  $('#adjNote').textContent = adj.kind === 'face'
    ? '사진을 끌어서 옮기고 확대해서, 얼굴이 점선 안에 꽉 차고 두 눈이 작은 동그라미에 오도록 맞춰 주세요. 맞추면 바로 다시 읽어요.'
    : '사진을 끌어서 옮기고 확대해서, 몸통이 점선 안에 들어오도록 맞춰 주세요. 맞추면 바로 다시 읽어요.';
  syncSave();
  drawAdj();
  $('#btnClearPhoto').hidden = !has;
  const chips = $('#pvChips'); chips.hidden = !has; chips.textContent = '';
  if (has) {
    const add = (label, c) => { const s = document.createElement('span'); const b = document.createElement('b'); b.style.setProperty('--dot', c); s.append(b, label); chips.appendChild(s); };
    add('털', look.fur); add('무늬', look.pat); add('눈', look.eye); add('귀', look.ear || look.fur);
    const s = document.createElement('span');
    s.textContent = `얼굴: ${FACE_PATS.find(f => f[0] === look.facePat)[1]} · 몸: ${BODY_PATS.find(f => f[0] === look.bodyPat)[1]}`;
    chips.appendChild(s);
  }
}


/* 12-2. 저장
   · '이 모습 저장' → 이 브라우저(localStorage)에만 저장해요. 서버로는 보내지 않아요.
   · 동물마다 하나씩 저장돼요. 같은 브라우저로 다시 오면 저장한 모습으로 시작해요.
   · '올린 사진도 함께 저장하기'가 켜져 있을 때만 사진을 저장해요. (긴 변 360px 로 줄인 JPG)
   · '이미지로 저장' → 지금 3D 화면을 PNG 파일로 내려받아요. (어디로도 보내지 않아요) */
const SAVE_KEY = 'nms:pet-looks';
const SAVED = {};             // 저장해 둔 동물 { species: true }

const isHex = v => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
function packPhoto(ph, kind) {
  const src = ph.src[kind], v = ph.view[kind];
  const k = Math.min(1, 360 / Math.max(src.width, src.height));
  const c = document.createElement('canvas'); c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return { img: c.toDataURL('image/jpeg', 0.82), z: v.z, cx: v.cx / src.width, cy: v.cy / src.height };
}
function packLook(look, withPhoto) {
  const out = { v: 1 };
  ['fur', 'pat', 'ear', 'eye', 'earSize', 'facePat', 'bodyPat', 'usePhoto', 'faceDecal', 'showEyes', 'showMuzzle'].forEach(k => out[k] = look[k]);
  const ph = look.photo;
  if (withPhoto && ph && ph.src) {
    out.photo = {};
    ['face', 'body'].forEach(kind => { if (ph.src[kind]) out.photo[kind] = packPhoto(ph, kind); });
  }
  return out;
}
function loadImageCanvas(dataURL) {
  return new Promise((ok, no) => {
    if (typeof dataURL !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/.test(dataURL)) return no(new Error('bad'));
    const img = new Image();
    img.onload = () => { const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0); ok(c); };
    img.onerror = no; img.src = dataURL;
  });
}
// 저장된 값을 꼼꼼히 확인하면서 모습으로 되살려요 (이상한 값은 기본값으로)
async function unpackLook(sp, d) {
  const look = defaultLook(sp);
  if (!d || typeof d !== 'object') return look;
  ['fur', 'pat', 'eye'].forEach(k => { if (isHex(d[k])) look[k] = d[k]; });
  if (d.ear === '' || isHex(d.ear)) look.ear = d.ear;
  if (typeof d.earSize === 'number') look.earSize = clamp(d.earSize, 0.7, 1.4);
  if (FACE_PATS.some(f => f[0] === d.facePat)) look.facePat = d.facePat;
  if (BODY_PATS.some(f => f[0] === d.bodyPat)) look.bodyPat = d.bodyPat;
  ['usePhoto', 'faceDecal', 'showEyes', 'showMuzzle'].forEach(k => { if (typeof d[k] === 'boolean') look[k] = d[k]; });
  if (d.photo && typeof d.photo === 'object') {
    const ph = { src: {}, view: {} };
    for (const kind of ['face', 'body']) {
      const s0 = d.photo[kind]; if (!s0) continue;
      try {
        const c = await loadImageCanvas(s0.img);
        ph.src[kind] = c;
        ph.view[kind] = { z: clamp(+s0.z || 1, 1, 4), cx: clamp(+s0.cx || 0.5, 0, 1) * c.width, cy: clamp(+s0.cy || 0.5, 0, 1) * c.height };
      } catch (e) { /* 사진이 깨졌으면 사진만 빼고 되살려요 */ }
    }
    if (ph.src.face || ph.src.body) {
      look.photo = ph;
      // 색은 저장한 그대로 두고, 미리보기 · 털결 조각 · 얼굴 붙이기용 그림만 다시 만들어요
      if (ph.src.face) { const c = cropTo('face', ph); const r = readFace(c); ph.faceURL = c.toDataURL('image/jpeg', 0.8); ph.faceCrop = c; ph.head = r && r.crop; }
      if (ph.src.body) { const c = cropTo('body', ph); const r = readBody(c); ph.bodyURL = c.toDataURL('image/jpeg', 0.8); ph.body = r && r.crop; }
      ph.avg = look.fur;
    } else look.usePhoto = false;
  } else look.usePhoto = false;
  return look;
}

// 저장소 읽기 · 쓰기 (이 브라우저)
function readLocal() { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') || {}; } catch (e) { return {}; } }
function writeLocal(obj) { localStorage.setItem(SAVE_KEY, JSON.stringify(obj)); }
async function loadSaved() {
  const map = readLocal();
  for (const sp of SPECIES) {
    if (!map[sp.id]) continue;
    LOOKS[sp.id] = await unpackLook(sp, map[sp.id]);
    SAVED[sp.id] = true;
  }
  applyLook(); syncPanel();
  if (pet && lookOf(spec.id).photo) requestAnimationFrame(() => snapAfter());
}
function saveLook() {
  const look = lookOf(spec.id);
  const data = packLook(look, $('#saveWithPhoto').checked);
  try {
    const all = readLocal(); all[spec.id] = data; writeLocal(all);
    SAVED[spec.id] = true; stats.saves++;
    showHint(`${spec.name} 모습을 이 브라우저에 저장했어요.`, 2400);
  } catch (e) {
    const quota = e && (e.name === 'QuotaExceededError' || e.code === 22);
    showHint(quota ? '브라우저 저장 공간이 부족해요. \'올린 사진도 함께 저장하기\'를 끄고 다시 저장해 보세요.' : '저장하지 못했어요.', 3600);
  }
  syncPanel();
}
function deleteSaved() {
  try { const all = readLocal(); delete all[spec.id]; writeLocal(all); delete SAVED[spec.id]; showHint('저장한 모습을 지웠어요. (지금 화면의 모습은 그대로예요)', 2600); }
  catch (e) { showHint('지우지 못했어요.'); }
  syncPanel();
}
function setSaveState(text) { $('#saveState').textContent = text; }
function syncSave() {
  const look = lookOf(spec.id);
  $('#saveWithPhotoRow').hidden = !(look.photo && look.photo.src && (look.photo.src.face || look.photo.src.body));
  $('#btnDeleteSaved').hidden = !SAVED[spec.id];
  setSaveState((SAVED[spec.id] ? '저장됨 · ' : '아직 저장하지 않았어요. ') + '이 브라우저에만 저장돼요. (다른 기기 · 브라우저에서는 안 보여요)');
}
// 지금 3D 화면을 PNG 로 내려받기
function savePng() {
  animate(0.001); renderer.render(scene, camera);   // 바로 그린 직후에 찍어야 빈 화면이 안 나와요
  renderer.domElement.toBlob(blob => {
    if (!blob) { showHint('이미지를 만들지 못했어요.'); return; }
    const d = new Date(), pad = n => String(n).padStart(2, '0');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `sunplewe-${spec.id}-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.png`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    stats.images++;
  }, 'image/png');
}
function setupSave() {
  $('#btnSaveLook').addEventListener('click', saveLook);
  $('#btnDeleteSaved').addEventListener('click', deleteSaved);
  $('#btnPng').addEventListener('click', savePng);
  loadSaved();
}


/* ---------- 13. 효과음 ----------
   녹음 파일 없이 코드로 만든 짧은 소리: 쓰다듬기 · 브러시 · 기분 좋음 · 간식 · 졸림 · 싫어함 · 끙 · 퐁 · 휙 */
const SND = { on: true, ctx: null, noise: null };
try { if (localStorage.getItem('nms:pet-sound') === 'off') SND.on = false; } catch (e) {}
function ensureAudio() {
  if (SND.ctx) { if (SND.ctx.state === 'suspended') SND.ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  SND.ctx = new AC();
  const len = SND.ctx.sampleRate; const buf = SND.ctx.createBuffer(1, len, len);
  const d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  SND.noise = buf;
}
function setSound(on) {
  SND.on = on;
  const b = $('#btnSound'); b.textContent = on ? 'SOUND ON' : 'SOUND OFF'; b.setAttribute('aria-pressed', String(on));
  try { localStorage.setItem('nms:pet-sound', on ? 'on' : 'off'); } catch (e) {}
}
function noiseHit(type, freq, q, vol, dur, at = 0) {
  if (!SND.on || !SND.ctx) return;
  const c = SND.ctx, t = c.currentTime + at;
  const src = c.createBufferSource(); src.buffer = SND.noise;
  const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.25); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  src.connect(f).connect(g).connect(c.destination); src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
}
function tone(f0, f1, vol, dur, at = 0, type = 'sine') {
  if (!SND.on || !SND.ctx) return;
  const c = SND.ctx, t = c.currentTime + at;
  const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
}
const sndPet = () => noiseHit('bandpass', 700 + Math.random() * 300, 0.9, 0.05, 0.22);
const sndBrush = () => noiseHit('highpass', 2600, 0.7, 0.035, 0.09);
const sndHappy = () => { const v = spec.voice; tone(v, v * 1.25, 0.06, 0.12, 0, 'triangle'); tone(v * 1.25, v * 1.6, 0.05, 0.14, 0.12, 'triangle'); };
const sndEat = () => { noiseHit('lowpass', 1400, 0.8, 0.12, 0.07); noiseHit('lowpass', 1100, 0.8, 0.1, 0.06, 0.13); };
const sndSleepy = () => tone(spec.voice * 0.6, spec.voice * 0.36, 0.05, 0.9);
const sndAnnoy = () => tone(spec.voice * 0.45, spec.voice * 0.32, 0.05, 0.16, 0, 'triangle');
const sndPop = () => tone(500, 900, 0.05, 0.1);
const sndStrain = () => tone(spec.voice * 0.42, spec.voice * 0.36, 0.04, 0.7, 0, 'triangle');
const sndPlop = (v = 1) => { tone(220, 80, 0.07 * v, 0.18); noiseHit('lowpass', 500, 0.7, 0.06 * v, 0.12); };
const sndWhoosh = () => noiseHit('bandpass', 1400, 0.5, 0.09, 0.4);


/* ---------- 14. 작은 효과 (하트 · 털 · Zzz) ---------- */
function spawnFx(cls, x, y, text = '') {
  if (fxEl.childElementCount > 40) return;   // 한 번에 너무 많이 만들지 않아요
  const el = document.createElement('i');
  el.className = cls; if (text) el.textContent = text;
  el.style.setProperty('--x', (x - 7) + 'px'); el.style.setProperty('--y', (y - 7) + 'px'); el.style.setProperty('--dx', rand(-16, 16) + 'px');
  el.addEventListener('animationend', () => el.remove());
  fxEl.appendChild(el);
}
function spawnFur(x, y) {
  const n = 2;
  for (let i = 0; i < n; i++) {
    if (fxEl.childElementCount > 40) return;
    const el = document.createElement('i'); el.className = 'fur';
    el.style.setProperty('--fur', lookOf(spec.id).fur);
    el.style.setProperty('--x', (x + rand(-10, 10)) + 'px'); el.style.setProperty('--y', (y + rand(-6, 6)) + 'px');
    el.style.setProperty('--dx', rand(-24, 24) + 'px'); el.style.setProperty('--r', rand(0, 180) + 'deg');
    el.addEventListener('animationend', () => el.remove());
    fxEl.appendChild(el);
  }
}
const _v = new THREE.Vector3();
function screenOf(p) {
  _v.copy(p).project(camera);
  return { x: (_v.x + 1) / 2 * stageEl.clientWidth, y: (1 - _v.y) / 2 * stageEl.clientHeight };
}
let zzzT = 0;
function sleepFx(dt) {
  if (!ST.asleep) return;
  zzzT -= dt;
  if (zzzT <= 0) {
    zzzT = 1.6;
    const hp = new THREE.Vector3(); pet.headG.getWorldPosition(hp);
    const s = screenOf(hp);
    spawnFx('txt', s.x + 30, s.y - 30, 'z');
    setTimeout(() => spawnFx('txt small', s.x + 44, s.y - 44, 'z'), 350);
  }
}


/* ---------- 15. 매 순간 그리기 ----------
   화면이 안 보이거나(다른 탭 · 스크롤로 가려짐) 시작 카드가 떠 있으면 그리기를 멈춰요. */
let running = false, last = 0, visible = true;
function frame(ts) {
  if (!running) return;
  const dt = Math.min(0.05, (ts - last) / 1000 || 0.016); last = ts;
  updateTreat(dt);
  updatePoops(dt);
  updateMood(dt);
  animate(dt);
  sleepFx(dt);
  camFrame(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
function setRunning() {
  const startOpen = !!$('#gameStart') && !$('#gameStart').hidden && getComputedStyle($('#gameStart')).display !== 'none' && $('#gameStart').offsetParent !== null;
  const want = visible && !document.hidden;
  if (want && !running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
  if (!want) running = false;
  return startOpen;
}

function resetState(silent) {
  removeTreat(); walk.on = false; walk.bob = 0; clearPoops();
  Object.assign(ST, { comfort: 0, interest: 0, annoy: 0, lie: 0, asleep: false, yawnT: 0, yawned: false, lastPet: -99, full: 0, poopIn: 0, poopT: 0, dropped: false, mood: '' });
  Object.keys(R).forEach(k => R[k] = 0);
  Object.assign(A, { pitch: 0, yaw: 0, roll: 0, eye: 1, earLift: 0, earBack: 0, wagAmp: 0.1, wagSpd: 4, sway: 0, flip: 0, paddle: 0, mouth: 0, lean: 0, fat: 0, squat: 0 });
  restYaw = -0.35;
  if (pet) { pet.root.position.set(0, 0, 0); pet.root.rotation.set(0, restYaw, 0); }
  fxEl.textContent = '';
  if (!silent) sndPop();
}


/* ---------- 16. 게임 결과 모으기 ----------
   끝이 정해진 게임이 아니라 점수는 없어요.
   페이지를 나갈 때 한 번 onGameResult() 로 모아서 보내요. (나중에 CHART 에 저장할 때 여기만 고치면 돼요)
   사진은 결과에 넣지 않아요. */
const stats = { startedAt: Date.now(), species: 'dog', petSeconds: 0, brushSeconds: 0, treats: 0, slept: 0, maxComfort: 0, photos: 0, poops: 0, poopsCleared: 0, saves: 0, images: 0, camOn: 0, camPetSeconds: 0 };
function getPetGameResult() {
  return {
    game: 'pet',
    species: stats.species,                                         // 마지막으로 놀아 준 동물
    playSeconds: Math.round((Date.now() - stats.startedAt) / 1000), // 논 시간(초)
    petSeconds: Math.round(stats.petSeconds),                       // 쓰다듬은 시간(초)
    brushSeconds: Math.round(stats.brushSeconds),                   // 빗질한 시간(초)
    treats: stats.treats,                                           // 준 간식 수
    poops: stats.poops,                                             // 볼일 본 횟수
    poopsCleared: stats.poopsCleared,                               // 던져서 치운 똥 수
    camPetSeconds: Math.round(stats.camPetSeconds),                 // 웹캠(손)으로 쓰다듬은 시간(초)
    slept: stats.slept,                                             // 잠재운 횟수
    maxComfort: Math.round(stats.maxComfort * 100)                  // 가장 편안했던 정도(%)
  };
}
function onGameResult(result) {
  try { sessionStorage.setItem('nms:lastGame', JSON.stringify({ at: Date.now(), ...result })); } catch (e) {}
}
window.getPetGameResult = getPetGameResult;
window.addEventListener('pagehide', () => onGameResult(getPetGameResult()));


/* ---------- 17. 시작 ---------- */
(function start() {
  try { setupStage(); }
  catch (e) { $('#ptFallback').hidden = false; return; }
  setupUI();
  layoutStage();
  setSpecies('dog');
  setSound(SND.on);
  document.addEventListener('pointerdown', ensureAudio, true);
  const el = renderer.domElement;
  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointercancel', onUp);
  el.addEventListener('pointerleave', () => { if (!stroke.down) { hover.on = false; glEl.dataset.cursor = ''; } });
  el.addEventListener('contextmenu', e => e.preventDefault());
  new ResizeObserver(layoutStage).observe(stageEl);
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; setRunning(); }).observe(stageEl);
  document.addEventListener('visibilitychange', setRunning);
  setRunning();
  // 시작 카드를 닫으면 첫 안내
  const card = $('#gameStart');
  const first = () => setTimeout(() => showHint(`${spec.name}를 누른 채 문질러 쓰다듬어 보세요. ${spec.likes}.`, 3800), 300);
  if (card) card.addEventListener('click', e => { if (e.target.closest('[data-mode="screen"]')) first(); });   // 캠 모드는 18번 구역에서 따로 안내해요
  else first();
  window.PET = { get pet() { return pet; }, SPECIES, LOOKS, ST, R, A, POOPS, screenOf, setSpecies, placeTreat, readFace, readBody, getPetGameResult };   // 확인용
})();


/* ---------- 18. CAM MODE (웹캠 손 인식) ----------
   · CAM ON 을 누르면 카메라를 켜고, MediaPipe Hand Landmarker(사이트의 다른 캠 게임과 같은 0.10.14)로 한 손을 찾아요.
   · 손가락 좌표 → 게임 화면 좌표 → 기존 쓰다듬기(9번 구역의 부위 찾기 · touchPet)를 그대로 써요.
     그래서 동물 · 꾸민 모습 · 부위별 반응 · 효과음이 마우스 모드와 똑같아요.
   · 손 모양
       INDEX PET : 검지만 펴기 → 검지 끝(8번 점)으로 쓰다듬기
       PALM PET  : 손바닥 펴기 → 손바닥 가운데(0 · 5 · 9 · 13 · 17번 점 평균)로 넓게 쓸기
       TREAT     : 엄지 끝(4) + 검지 끝(8) 모으기 → 간식 집기 (입 근처로 가져가면 먹어요) · 똥 위에서 집으면 들어서 던지기
   · 손 인식은 1초에 약 25번만 해요(그리기와 따로). CAM OFF · 페이지를 나가면 카메라와 인식을 완전히 멈춰요.
   · 카메라 영상은 이 브라우저 안에서만 쓰고, 저장하거나 어디에도 보내지 않아요. */
const CAM = {
  on: false, stream: null, timer: 0, mirror: true, preview: true,
  mp: { hand: null, files: null, Cls: null, ready: false, loading: false, delegate: 'GPU', lastVT: -1, lastTs: 0, everSeen: false, missStart: 0, swaps: 0, errs: 0 },
  hand: { seen: false, lastSeen: 0, x: 0, y: 0, dx: 0, dy: 0, px: 0, py: 0, lastT: 0, speed: 0, size: 100, r: 34,
          mode: 'none', cand: 'none', candN: 0, pinch: false, pinchAt: 0, glitch: 0, touch: false },
  holding: null,      // 집고 있는 것: 'treat' | 'poop' | null
  mouthT: 0
};
const CAM_CFG = {
  wasm: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
  bundle: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs',
  model: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
  every: 40,          // 손 인식 간격 (ms) → 약 25회/초
  gain: 1.3,          // 카메라 가운데 부분만으로도 화면 끝까지 닿게 넓혀요
  lostMs: 250,        // 이만큼 손이 안 보이면 바로 쓰다듬기를 끝내요
  moveMin: 2.5,       // 이보다 적게 움직이면(px) 떨림으로 보고 쓰다듬지 않아요
  stable: 3,          // 손 모양이 바뀌었다고 보려면 연속으로 이만큼 같아야 해요 (오작동 방지)
  pinchOn: 0.33, pinchOff: 0.5,   // 엄지-검지 거리 ÷ 손 크기 (가까우면 집기)
  pinchCool: 0.4      // 집기를 다시 시작하기까지 쉬는 시간 (초)
};
const camEl = $('#ptCam'), camView = $('#ptCamView'), video = $('#ptVideo'), camStat = $('#ptCamStat'), handEl = $('#ptHand');

// 18-1. 상태 문구
function camStatus(text, kind = '') {
  camStat.textContent = text;
  camStat.classList.toggle('is-on', kind === 'on');
  camStat.classList.toggle('is-warn', kind === 'warn');
}
const MODE_TEXT = {
  index: 'INDEX PET · 검지로 쓰다듬기',
  palm: 'PALM PET · 손바닥으로 쓸어 주기',
  pinch: 'TREAT · 집었어요',
  fist: '검지나 손바닥을 펴 주세요',
  none: '손을 카메라에 보여 주세요'
};
function showModeText() {
  const h = CAM.hand;
  if (!CAM.mp.ready) return;
  if (!h.seen) return camStatus(MODE_TEXT.none, 'warn');
  if (CAM.holding === 'treat') return camStatus('TREAT · 동물 입 근처로 가져가요', 'on');
  if (CAM.holding === 'poop') return camStatus('똥을 휙 던지고 손가락을 펴요', 'on');
  camStatus(MODE_TEXT[h.mode] || MODE_TEXT.none, h.mode === 'fist' ? '' : 'on');
}

// 18-2. MediaPipe 불러오기 (처음 CAM ON 때 한 번만)
async function makeHand(delegate) {
  return CAM.mp.Cls.createFromOptions(CAM.mp.files, {
    baseOptions: { modelAssetPath: CAM_CFG.model, delegate }, runningMode: 'VIDEO', numHands: 1,
    minHandDetectionConfidence: 0.4, minHandPresenceConfidence: 0.4, minTrackingConfidence: 0.4
  });
}
async function initVision() {
  const mp = CAM.mp; mp.loading = true;
  camStatus('손 인식 준비 중…');
  try {
    const { FilesetResolver, HandLandmarker } = await import(CAM_CFG.bundle);
    mp.files = await FilesetResolver.forVisionTasks(CAM_CFG.wasm); mp.Cls = HandLandmarker;
    try { mp.hand = await makeHand('GPU'); mp.delegate = 'GPU'; }
    catch (e) { mp.hand = await makeHand('CPU'); mp.delegate = 'CPU'; }
    mp.ready = true;
    if (CAM.on) showModeText();
  } catch (e) {
    console.warn('hand model', e);
    camOff('손 인식을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 CAM ON 을 눌러 주세요.');
  }
  mp.loading = false;
}
// 어떤 컴퓨터는 GPU 결과가 비어 있어요 → 손을 한 번도 못 찾으면 CPU ↔ GPU 를 바꿔 다시 시도 (최대 2번)
async function swapDelegate() {
  const mp = CAM.mp; if (mp.busy || mp.swaps >= 2) return;
  mp.busy = true;
  try { const h = await makeHand(mp.delegate === 'GPU' ? 'CPU' : 'GPU'); const old = mp.hand; mp.hand = h; mp.delegate = mp.delegate === 'GPU' ? 'CPU' : 'GPU'; mp.lastTs = 0; try { old.close(); } catch (_) {} }
  catch (e) { /* 그대로 둬요 */ }
  mp.swaps++; mp.missStart = 0; mp.busy = false;
}

// 18-3. 카메라 켜기 · 끄기
async function camOn() {
  const btn = $('#btnCam'); btn.disabled = true; ensureAudio();
  camEl.hidden = false; camStatus('카메라 켜는 중…');
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error('nomedia'), { name: 'NoMedia' });
    const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    CAM.stream = st;
    st.getVideoTracks().forEach(t => t.addEventListener('ended', () => camOff('카메라 연결이 끊겼어요.')));
    video.srcObject = st;
    await new Promise(r => video.readyState >= 1 ? r() : (video.onloadedmetadata = r));
    await video.play();
    CAM.on = true; stats.camOn++;
    btn.textContent = 'CAM OFF'; btn.setAttribute('aria-pressed', 'true');
    handEl.hidden = false; handEl.classList.add('is-lost');
    if (!CAM.mp.ready && !CAM.mp.loading) initVision(); else showModeText();
    camLoop();
    hintOnce('cam', '검지를 펴서 동물 위를 문질러 보세요. 손바닥을 펴면 넓게 쓸어 줘요.', 30);
  } catch (e) {
    const msg = {
      NotAllowedError: '카메라 권한이 거부됐어요. 주소창의 카메라 아이콘에서 허용한 뒤 다시 CAM ON 을 눌러 주세요.',
      SecurityError: '카메라 권한이 거부됐어요. 주소창의 카메라 아이콘에서 허용한 뒤 다시 CAM ON 을 눌러 주세요.',
      NotFoundError: '연결된 카메라를 찾지 못했어요. 카메라를 연결하고 다시 시도해 주세요.',
      OverconstrainedError: '연결된 카메라를 찾지 못했어요. 카메라를 연결하고 다시 시도해 주세요.',
      NotReadableError: '다른 프로그램이 카메라를 쓰고 있어요. 그 프로그램을 닫고 다시 시도해 주세요.',
      NoMedia: '이 브라우저에서는 카메라를 쓸 수 없어요. (https 주소에서 열어 주세요)'
    }[e && e.name] || '카메라를 켜지 못했어요. 다시 시도해 주세요.';
    camOff(msg);
  }
  btn.disabled = false;
}
function camOff(msg) {
  CAM.on = false; clearTimeout(CAM.timer);
  if (CAM.stream) CAM.stream.getTracks().forEach(t => t.stop());    // 카메라 완전히 끄기
  CAM.stream = null; video.srcObject = null; CAM.mp.lastVT = -1;
  loseHand();
  handEl.hidden = true;
  const btn = $('#btnCam'); btn.textContent = 'CAM ON'; btn.setAttribute('aria-pressed', 'false');
  if (msg) { camEl.hidden = false; camStatus(msg, 'warn'); showHint(msg, 5200); setTimeout(() => { if (!CAM.on) camEl.hidden = true; }, 5200); }
  else camEl.hidden = true;
}

// 18-4. 손 인식 반복 (그리기 반복과 따로, 약 25회/초)
function camLoop() {
  if (!CAM.on) return;
  CAM.timer = setTimeout(camLoop, document.hidden ? 300 : CAM_CFG.every);
  if (!document.hidden) detectHand();
}
function detectHand() {
  const mp = CAM.mp;
  if (!mp.ready || mp.busy || video.readyState < 2 || video.currentTime === mp.lastVT) {
    if (CAM.hand.seen && performance.now() - CAM.hand.lastSeen > CAM_CFG.lostMs) loseHand();
    return;
  }
  mp.lastVT = video.currentTime;
  const ts = Math.max(performance.now(), mp.lastTs + 1); mp.lastTs = ts;   // 시간 값은 늘 커져야 해요
  let lm = null;
  try { const res = mp.hand.detectForVideo(video, ts); lm = res.landmarks && res.landmarks[0]; mp.errs = 0; }
  catch (e) { if (++mp.errs > 5) { mp.errs = 0; swapDelegate(); } return; }
  if (lm) { mp.everSeen = true; mp.missStart = 0; onHand(lm); return; }
  if (CAM.hand.seen && performance.now() - CAM.hand.lastSeen > CAM_CFG.lostMs) loseHand();
  if (!mp.everSeen) {
    if (!mp.missStart) mp.missStart = performance.now();
    else if (performance.now() - mp.missStart > 3500) swapDelegate();
  }
}

// 18-5. 손 좌표 → 화면 좌표 (거울 모드면 좌우를 뒤집어서, 보이는 대로 움직이게)
function toStage(p, W, H) {
  const mx = CAM.mirror ? 1 - p.x : p.x;
  return { x: clamp((mx - 0.5) * CAM_CFG.gain + 0.5, 0, 1) * W, y: clamp((p.y - 0.5) * CAM_CFG.gain + 0.5, 0, 1) * H };
}
const fingerOut = (P, tip, pip) => Math.hypot(P[tip].x - P[0].x, P[tip].y - P[0].y) > Math.hypot(P[pip].x - P[0].x, P[pip].y - P[0].y) * 1.12;
function onHand(lm) {
  const h = CAM.hand, W = stageEl.clientWidth, H = stageEl.clientHeight, t = performance.now();
  const P = lm.map(p => toStage(p, W, H));
  const size = Math.max(20, Math.hypot(P[0].x - P[9].x, P[0].y - P[9].y));
  // 손 모양 고르기: 집기 > 손바닥 > 검지 > 주먹
  const pr = Math.hypot(P[4].x - P[8].x, P[4].y - P[8].y) / size;
  const pinchNow = h.pinch ? pr < CAM_CFG.pinchOff : pr < CAM_CFG.pinchOn;
  const idx = fingerOut(P, 8, 6), others = [[12, 10], [16, 14], [20, 18]].filter(([a, b]) => fingerOut(P, a, b)).length;
  const raw = pinchNow ? 'pinch' : idx && others >= 2 ? 'palm' : idx ? 'index' : 'fist';
  // 같은 모양이 연속으로 나와야 바꿔요 (집기는 쉬는 시간도 확인)
  if (raw === h.cand) h.candN++; else { h.cand = raw; h.candN = 1; }
  const wasSeen = h.seen;
  if (!wasSeen) { h.mode = raw === 'pinch' ? 'fist' : raw; h.candN = raw === 'pinch' ? 1 : CAM_CFG.stable; }   // 처음 보이자마자 집지는 않아요
  if (h.cand !== h.mode && h.candN >= (h.cand === 'pinch' ? 2 : CAM_CFG.stable)) {
    if (h.cand === 'pinch' && now() - h.pinchAt < CAM_CFG.pinchCool) { /* 잠깐 쉬어요 */ }
    else changeMode(h.mode, h.cand);
  }
  h.pinch = h.mode === 'pinch';
  // 따라갈 점
  const palmC = [0, 5, 9, 13, 17].reduce((a, i) => ({ x: a.x + P[i].x / 5, y: a.y + P[i].y / 5 }), { x: 0, y: 0 });
  const tgt = h.mode === 'palm' ? palmC : h.mode === 'pinch' ? { x: (P[4].x + P[8].x) / 2, y: (P[4].y + P[8].y) / 2 } : P[8];
  // 떨림 줄이기: 조금 움직이면 천천히, 크게 움직이면 빨리 따라가요 · 한 번만 크게 튀면 무시해요
  if (!wasSeen) { h.x = h.dx = h.px = tgt.x; h.y = h.dy = h.py = tgt.y; h.lastT = t; }
  const d = Math.hypot(tgt.x - h.x, tgt.y - h.y);
  if (wasSeen && d > Math.hypot(W, H) * 0.35 && h.glitch < 1) { h.glitch++; return; }
  h.glitch = 0;
  const a = clamp(0.3 + d / (0.15 * W), 0.3, 0.85);
  h.x += (tgt.x - h.x) * a; h.y += (tgt.y - h.y) * a;
  h.size = lerp(h.size, size, 0.3);
  h.r = h.mode === 'palm' ? clamp(h.size * 1.1, 60, 170) : h.mode === 'pinch' ? 26 : 34;
  // 빠르기 (화면 px/초)
  const dtm = Math.max(0.016, (t - h.lastT) / 1000);
  const moved = Math.hypot(h.x - h.px, h.y - h.py);
  h.speed = lerp(h.speed, moved / dtm, 0.4);
  h.px = h.x; h.py = h.y; h.lastT = t;
  h.seen = true; h.lastSeen = t;
  // 동작
  if (h.mode === 'pinch') holdMove(moved);
  else if (h.mode === 'index' || h.mode === 'palm') petByHand(moved);
  else setTouch(false);
  showModeText();
}
function changeMode(from, to) {
  const h = CAM.hand;
  if (from === 'pinch') releaseHold();
  h.mode = to;
  if (to === 'pinch') { h.pinchAt = now(); startHold(); }
}
function loseHand() {
  const h = CAM.hand;
  if (CAM.holding) releaseHold(true);
  h.seen = false; h.mode = 'none'; h.cand = 'none'; h.candN = 0; h.pinch = false; h.speed = 0;
  setTouch(false); hover.on = false;
  stroke.zone = null;                 // 마지막 손 위치로 계속 쓰다듬어지지 않게
  handEl.classList.add('is-lost');
  if (CAM.on) showModeText();
}
function setTouch(on) {
  CAM.hand.touch = on;
  handEl.classList.toggle('is-touch', on);
}
// 화면 좌표(무대 기준) → 기존 마우스 좌표 함수에 그대로 넣어요
function pointAt(x, y) {
  const r = stageEl.getBoundingClientRect();
  setPointer({ clientX: r.left + x, clientY: r.top + y });
  return { clientX: r.left + x, clientY: r.top + y };
}

// 18-6. INDEX PET · PALM PET
function petByHand(moved) {
  const h = CAM.hand;
  if (TREAT.phase !== 'none' || walk.on || ST.poopT > 0) { setTouch(false); return; }
  let hit = null, frac = 1;
  if (h.mode === 'index') {
    pointAt(h.x, h.y); hit = pickZone();
  } else {
    // 손바닥: 가운데 + 둘레 6점을 같이 봐요 → 가장 많이 닿은 부위, 닿은 비율만큼 더 넓게 반응
    const rr = h.r * 0.38, count = {}; let n = 0, best = null;
    for (let i = 0; i < 7; i++) {
      const a = i / 6 * Math.PI * 2, x = h.x + (i ? Math.cos(a) * rr : 0), y = h.y + (i ? Math.sin(a) * rr : 0);
      pointAt(x, y); const z = pickZone();
      if (z) { n++; count[z.zone] = (count[z.zone] || 0) + 1; if (!best || count[z.zone] > count[best.zone]) best = z; }
    }
    pointAt(h.x, h.y);
    hit = best; frac = n / 7;
  }
  setTouch(!!hit); hover.on = !!hit;
  if (!hit) { stroke.zone = null; return; }
  if (moved < CAM_CFG.moveMin) return;        // 가만히 있으면 쓰다듬기가 0.5초 뒤 자연스럽게 끝나요
  stroke.tool = tool; stroke.zone = hit.zone; stroke.speed = h.speed;
  touchPet(hit, h.mode === 'palm' ? moved * (0.6 + frac) : moved);
  stats.camPetSeconds += moved / Math.max(h.speed, 1);
}

// 18-7. TREAT (집기): 간식을 집어서 입 근처로 · 똥 위에서 집으면 들어서 던지기
function startHold() {
  const h = CAM.hand, ev = pointAt(h.x, h.y);
  const pp = pickPoop();
  if (pp) { CAM.holding = 'poop'; stroke.mode = 'poop'; grabPoop(pp, ev); handEl.classList.add('is-pinch'); return; }
  if (TREAT.phase !== 'none' || walk.on || ST.poopT > 0) { hintOnce('cam-busy', '지금은 간식을 줄 수 없어요. 잠시 뒤에 다시 집어 보세요.', 4); return; }
  CAM.holding = 'treat'; CAM.mouthT = 0;
  const g = $('#ptTreatGhost'); g.hidden = false; g.style.transform = `translate(${ev.clientX}px, ${ev.clientY}px)`;
  handEl.classList.add('is-pinch'); sndPop();
}
function holdMove() {
  const h = CAM.hand, ev = pointAt(h.x, h.y);
  setTouch(false);
  if (CAM.holding === 'poop') { movePoop(ev); return; }
  if (CAM.holding !== 'treat') return;
  $('#ptTreatGhost').style.transform = `translate(${ev.clientX}px, ${ev.clientY}px)`;
  // 입 근처에 0.3초 머물면 먹여 줘요
  const mp = new THREE.Vector3(); pet.mouth.getWorldPosition(mp);
  const s = screenOf(mp), near = Math.hypot(s.x - h.x, s.y - h.y) < Math.max(48, stageEl.clientHeight * 0.09);
  setTouch(near);
  CAM.mouthT = near ? CAM.mouthT + CAM_CFG.every / 1000 : 0;
  if (CAM.mouthT >= 0.3) feedFromHand();
}
function feedFromHand() {
  $('#ptTreatGhost').hidden = true; CAM.holding = null; handEl.classList.remove('is-pinch');
  // 동물 바로 앞 바닥에 놓아서, 걸어가지 않고 바로 먹게 해요
  const root = pet.root, yaw = root.rotation.y;
  const reach = (spec.neck.z + spec.head.z + spec.head.r * 1.4) * spec.size;
  placeTreat(new THREE.Vector3(root.position.x + Math.sin(yaw) * reach, 0, root.position.z + Math.cos(yaw) * reach));
}
function releaseHold(lost) {
  const what = CAM.holding; CAM.holding = null;
  handEl.classList.remove('is-pinch');
  if (what === 'poop') { releasePoop(); stroke.mode = ''; return; }
  if (what === 'treat') {
    $('#ptTreatGhost').hidden = true;
    if (lost) return;                                    // 손이 사라지면 간식은 그냥 사라져요
    const ev = pointAt(CAM.hand.x, CAM.hand.y);
    dropTreat(ev.clientX, ev.clientY);                   // 다른 곳에 놓으면 그쪽으로 걸어가서 먹어요
  }
}

// 18-8. 매 순간(그리기 반복 안에서): 커서를 부드럽게 움직이고, 동물이 손을 쳐다보게
function camFrame(dt) {
  if (!CAM.on) return;
  const h = CAM.hand;
  if (!h.seen) return;
  const k = 1 - Math.exp(-18 * dt);
  h.dx += (h.x - h.dx) * k; h.dy += (h.y - h.dy) * k;
  handEl.classList.remove('is-lost');
  handEl.classList.toggle('is-palm', h.mode === 'palm');
  handEl.classList.toggle('is-fist', h.mode === 'fist');
  handEl.style.setProperty('--r', Math.round(h.r) + 'px');
  handEl.style.transform = `translate(${h.dx.toFixed(1)}px, ${h.dy.toFixed(1)}px)`;
  // 동물이 손 쪽을 봐요 (9번 구역의 pointer 를 손 위치로)
  const W = stageEl.clientWidth, H = stageEl.clientHeight;
  pointer.ndc.set(h.dx / W * 2 - 1, -(h.dy / H) * 2 + 1);
  if (h.mode !== 'fist') ST.interest = Math.max(ST.interest, 0.6);
}

// 18-9. 버튼 연결
function setupCam() {
  $('#btnCam').addEventListener('click', () => { if (CAM.on) camOff(); else camOn(); });
  $('#btnCamView').addEventListener('click', e => {
    CAM.preview = !CAM.preview;
    camView.classList.toggle('is-hidden', !CAM.preview);
    e.currentTarget.textContent = CAM.preview ? '미리보기 숨기기' : '미리보기 보기';
    e.currentTarget.setAttribute('aria-pressed', String(CAM.preview));
  });
  $('#ptMirror').addEventListener('change', e => { CAM.mirror = e.target.checked; camEl.classList.toggle('is-mirror', CAM.mirror); });
  window.addEventListener('pagehide', () => { if (CAM.on) camOff(); });
  window.PET.CAM = CAM; window.PET.onHand = onHand; window.PET.camFrame = camFrame;   // 확인용
}
setupCam();
