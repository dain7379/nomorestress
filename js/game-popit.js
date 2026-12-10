/* =============================================================
   NO MORE STRESS — 팝잇 · POP IT (game/game-popit.html 전용)
   -------------------------------------------------------------
   목차
   0. 게임 결과 모으기         ← 나중에 CHART 에 저장할 때 여기만 고치면 돼요
   1. 설정값                  ← 색 · 모양 · 크기 · 배경 · 애니메이션 시간은 여기서
   2. 게임 상태 · 설정 기억
   3. 효과음 (Web Audio 로 합성 — 외부 파일 없음)
   4. 3D 무대 (Three.js) — 조명 · 바닥 · 그림자
   5. 실리콘 재질 (무지개 줄무늬 · 말랑한 버블)
   6. 팝잇 만들기 (모양 → 버블 배치 → 판 · 앞뒤 버블)
   7. 누르기 · 되돌리기 애니메이션
   8. 뒤집기 (FLIP 버튼 · AUTO FLIP · 마우스로 끌어서 뒤집기)
   9. 마우스 · 터치 (누르기 · 빈 곳을 옆으로 끌어서 뒤집기)
   10. 버튼 · 설정 패널 (CUSTOMIZE · 팝잇에 내 이미지 입히기)
   11. WEBCAM MODE — 손으로 누르고 뒤집기 (MediaPipe 손 인식)
   12. 화면 맞추기 · 매 프레임
   13. 시작
   이 파일보다 먼저 Three.js r158 을 불러와야 해요. (game-popit.html)
   ============================================================= */


/* ---------- 0. 게임 결과 모으기 ----------
   한 면을 모두 눌렀을 때와 페이지를 떠날 때 불려요.
   result = { mode('classic'|'webcam'), presses(누른 횟수), flips(뒤집은 횟수), front(앞면 눌린 수), back(뒷면 눌린 수),
              total(한 면 버블 수), use({ mouse, index, push } 조작별 누른 수 · { button, drag, palm } 뒤집은 방법) }
   지금은 다음 페이지에서 쓸 수 있게 잠시 보관만 해요. */
function onGameResult(result) {
  try { sessionStorage.setItem('nms:lastGame', JSON.stringify({ game: 'popit', at: Date.now(), ...result })); } catch (e) {}
}


(function () {
  'use strict';

  /* ---------- 1. 설정값 ---------- */
  const CFG = {
    PALETTE: {                                  // 색상 (위에서 아래로 줄무늬)
      rainbow: { label: '무지개',  colors: ['#FF5C5C', '#FF9F45', '#FFD84A', '#5ED47E', '#4FA6FF', '#9C73F5'] },
      pastel:  { label: '파스텔',  colors: ['#FFB3BA', '#FFD3A8', '#FFF1A8', '#C4F2C6', '#AFCDFF', '#CDBDFF'] },
      solid:   { label: '단색',    colors: ['#ACA0CC'] },
      custom:  { label: '내 색',   colors: null },    // 색 고르기 칸에서 고른 색
      image:   { label: '내 이미지', colors: null }    // 올린 이미지를 팝잇 전체에 입혀요
    },
    SHAPE: { square: '사각형', circle: '원형', heart: '하트형' },
    BG: {
      gray:  { label: '회색',  hex: '#C9C7CC' },
      black: { label: '검은색', hex: '#1B1920' },
      white: { label: '흰색',  hex: '#F7F6F3' }
    },
    BOARD: 600,          // 팝잇 판의 기준 크기 (3D 단위 — 화면에 맞춰 카메라가 알아서 맞춰요)
    DOME_H: 0.6,         // 버블 높이 (반지름 대비)
    PRESSED: -0.55,      // 눌렸을 때 들어간 깊이 (볼록 1 → 오목 -0.55)
    PRESS_MS: 220,       // 누르는 애니메이션 시간
    RESET_MS: 320,       // 되돌리는 애니메이션 시간
    FLIP_MS: 780,        // 뒤집는 애니메이션 시간
    AUTO_FLIP_MS: 700,   // AUTO FLIP: 한 면을 다 누르고 이만큼 뒤에 뒤집어요
    TILT: 18             // 카메라가 내려다보는 각도 (도)
  };
  const SAVE_KEY = 'nms:popit';


  /* ---------- 2. 게임 상태 · 설정 기억 ---------- */
  const S = Object.assign({
    palette: 'rainbow', custom: '#FF8FBF', shape: 'square',
    size: 45, gap: 35, bg: 'gray', sound: true, volume: 0.7, autoFlip: true
  }, loadSaved());
  if (S.palette === 'image' || !CFG.PALETTE[S.palette]) S.palette = 'rainbow';   // 올린 이미지는 저장하지 않아요
  if (!CFG.BG[S.bg]) S.bg = 'gray';
  const stat = { presses: 0, flips: 0, use: { mouse: 0, index: 0, push: 0, button: 0, drag: 0, palm: 0, auto: 0 } };
  let mode = 'classic';                  // 'classic' (마우스 · 터치) / 'webcam' (손)
  let paused = false;

  function loadSaved() { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { return {}; } }
  function save() {
    const keep = {};
    ['palette', 'custom', 'shape', 'size', 'gap', 'bg', 'sound', 'volume', 'autoFlip'].forEach(k => { keep[k] = S[k]; });
    if (keep.palette === 'image') keep.palette = 'rainbow';
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(keep)); } catch (e) {}
  }
  const $ = s => document.querySelector(s);
  const stage = $('#piStage'), canvas = $('#piGl');


  /* ---------- 3. 효과음 ---------- */
  const SND = { ctx: null, master: null, noise: null, last: 0, recent: [] };
  function ensureAudio() {
    try {
      if (!SND.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const c = SND.ctx = new AC();
        const comp = c.createDynamicsCompressor();
        comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.002; comp.release.value = 0.1;
        SND.master = c.createGain();
        SND.master.connect(comp).connect(c.destination);
        const len = Math.floor(c.sampleRate * 0.4), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        SND.noise = buf;
        applyVolume();
      }
      if (SND.ctx.state === 'suspended') SND.ctx.resume();
    } catch (e) { console.warn('audio', e); }
  }
  function applyVolume() {
    if (SND.master) SND.master.gain.setTargetAtTime(S.sound ? S.volume : 0, SND.ctx.currentTime, 0.02);
  }
  const canPlay = () => S.sound && SND.ctx && SND.ctx.state === 'running';
  function noise(t, dur, type, f0, f1, q, gain) {
    const c = SND.ctx, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = SND.noise;
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(SND.master);
    src.start(t, Math.random() * 0.2); src.stop(t + dur + 0.02);
  }
  function tone(t, f0, f1, dur, gain) {
    const c = SND.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(SND.master);
    o.start(t); o.stop(t + dur + 0.02);
  }
  // 팝잇 소리: 실리콘이 '뽁' 하고 뒤집히는 짧고 둔탁한 소리 (작은 버블일수록 살짝 높게)
  function popSound() {
    if (!canPlay()) return;
    const now = SND.ctx.currentTime;
    SND.recent = SND.recent.filter(x => now - x < 0.08);
    if (SND.recent.length >= 4) return;                     // 아주 빠르게 여러 번 눌러도 소리가 뭉개지지 않게
    const t = Math.max(now + 0.002, SND.last + 0.012);
    SND.last = t; SND.recent.push(t);
    const k = (1.3 - S.size / 100 * 0.55) * (0.93 + Math.random() * 0.14);
    tone(t, 230 * k, 95 * k, 0.07, 0.55);                   // 몸통 '퍽'
    noise(t, 0.045, 'lowpass', 1100 * k, 300 * k, 0.9, 0.55); // 공기 빠지는 '뽁'
    noise(t + 0.004, 0.014, 'bandpass', 1900 * k, 1500 * k, 1.4, 0.22);  // 실리콘 막이 꺾이는 소리
  }
  function softSound() {      // 이미 눌린 버블을 또 누를 때: 아주 작게 '꾹'
    if (!canPlay()) return;
    tone(SND.ctx.currentTime + 0.002, 140, 110, 0.05, 0.18);
  }
  function flipSound(dur) {
    if (!canPlay()) return;
    const t = SND.ctx.currentTime + 0.01, end = (dur || CFG.FLIP_MS / 1000) * 0.92;
    noise(t, Math.min(0.4, end), 'bandpass', 380, 1300, 0.8, 0.22);   // '휙'
    tone(t + end, 120, 70, 0.12, 0.4);                                 // 내려놓는 '툭'
    noise(t + end, 0.06, 'lowpass', 700, 200, 0.7, 0.3);
  }
  function resetSound() {
    if (!canPlay()) return;
    const t = SND.ctx.currentTime + 0.01;
    for (let k = 0; k < 5; k++) tone(t + k * 0.045, 150 + k * 25, 110 + k * 20, 0.05, 0.16);
  }


  /* ---------- 4. 3D 무대 ---------- */
  if (!window.THREE) { $('#piFallback').hidden = false; return; }
  const T = THREE;
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch (e) { console.error(e); $('#piFallback').hidden = false; return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;

  const scene = new T.Scene();
  const FOV = 30;
  const cam = new T.PerspectiveCamera(FOV, 1, 10, 20000);

  // 스튜디오 조명 (넓고 부드러운 소프트박스 — 무광 실리콘에 은은하게 비쳐요)
  (function buildEnv() {
    const env = new T.Scene();
    env.background = new T.Color(0x6a6870);
    const box = (w, h, x, y, z, k) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(k, k, k), side: T.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
    };
    box(7, 5, -3, 4, 6, 3.2);
    box(3, 7, 6, 1, 4, 1.6);
    box(10, 2, 0, -6, 3, 0.9);
    const pm = new T.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.04).texture;
    pm.dispose();
  })();
  scene.add(new T.HemisphereLight(0xffffff, 0x8d8a96, 0.35));
  const key = new T.DirectionalLight(0xffffff, 2.0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 1.2;
  key.shadow.radius = 6;
  scene.add(key, key.target);

  // 바닥 (배경색 · 올린 이미지) + 그림자 받는 판
  const bgMat = new T.MeshBasicMaterial({ color: CFG.BG.gray.hex, toneMapped: false });
  const bgPlane = new T.Mesh(new T.PlaneGeometry(1, 1), bgMat);
  const shadowPlane = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShadowMaterial({ opacity: 0.26 }));
  shadowPlane.receiveShadow = true;
  scene.add(bgPlane, shadowPlane);


  /* ---------- 5. 실리콘 재질 ----------
     판: 위에서 아래로 무지개 줄무늬 (버블 줄에 맞춰 경계가 생겨요)
     버블: 줄마다 같은 색, 눌린 버블은 오목하게 + 살짝 그늘 */
  const silicone = () => ({
    color: 0xffffff, roughness: 0.52, metalness: 0,
    sheen: 0.32, sheenRoughness: 0.7, sheenColor: new T.Color(0xffffff),
    clearcoat: 0.16, clearcoatRoughness: 0.5, envMapIntensity: 0.6
  });
  const bandU = {
    uEdge: { value: [0, 0, 0, 0, 0] },
    uCol: { value: [0, 1, 2, 3, 4, 5].map(() => new T.Color(0xffffff)) },
    uBandN: { value: 1 },
    // 내 이미지: 판 위치(x, y) → 이미지 좌표. 판 전체를 덮도록 비율을 지켜 가운데 맞춤
    uUseImg: { value: 0 },
    uImg: { value: null },
    uImgRect: { value: new T.Vector4(-300, -300, 600, 600) },   // 판의 왼쪽 아래 x, y, 너비, 높이
    uImgUV: { value: new T.Vector4(1, 1, 0, 0) }                // 이미지 자르기: 배율 x, y, 시작 x, y
  };
  const IMG_GLSL = `
    uniform float uUseImg; uniform sampler2D uImg; uniform vec4 uImgRect; uniform vec4 uImgUV;
    vec3 imgAt(vec2 p) {
      vec2 uv = (p - uImgRect.xy) / uImgRect.zw;
      uv = clamp(uv, 0.0, 1.0) * uImgUV.xy + uImgUV.zw;
      return texture2D(uImg, uv).rgb;
    }
  `;
  const boardMat = new T.MeshPhysicalMaterial(silicone());
  boardMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, bandU);
    sh.vertexShader = 'varying vec2 vBoard;\n' + sh.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n  vBoard = transformed.xy;');      // 판 안에서의 위치 (뒤집어도 그대로)
    sh.fragmentShader = 'varying vec2 vBoard;\nuniform float uEdge[5];\nuniform vec3 uCol[6];\nuniform int uBandN;\n' + IMG_GLSL + sh.fragmentShader.replace(
      'vec4 diffuseColor = vec4( diffuse, opacity );', `
      int bi = 0;
      for (int k = 0; k < 5; k++) { if (k < uBandN - 1 && vBoard.y < uEdge[k]) bi = k + 1; }
      vec3 bc = uCol[0];
      for (int k = 1; k < 6; k++) { if (k == bi) bc = uCol[k]; }
      if (uUseImg > 0.5) bc = imgAt(vBoard);
      vec4 diffuseColor = vec4( diffuse * bc, opacity );`);
  };
  const hiddenMat = new T.MeshBasicMaterial({ visible: false });

  const domeMat = new T.MeshPhysicalMaterial(Object.assign(silicone(), { side: T.DoubleSide }));
  domeMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, bandU);
    sh.vertexShader = 'attribute float aZ;\nattribute float aW;\nvarying float vDep;\nvarying vec2 vBoard;\n' + sh.vertexShader
      // 높이를 aZ 배(1 볼록 → 음수 오목), 폭을 aW 배로 — 법선도 같이 바꿔서 빛이 자연스럽게
      .replace('#include <beginnormal_vertex>', `
        vec3 objectNormal = vec3(normal.x * aZ, normal.y * aZ, normal.z * aW);
        objectNormal = normalize(objectNormal);   // (오목해지면 면 방향이 함께 뒤집혀서 따로 뒤집을 필요가 없어요)`)
      .replace('#include <begin_vertex>', `
        vec3 transformed = vec3(position.xy * aW, position.z * aZ);
        vDep = position.z * aZ;
        vBoard = (instanceMatrix * vec4(transformed, 1.0)).xy;`);
    sh.fragmentShader = 'varying float vDep;\nvarying vec2 vBoard;\n' + IMG_GLSL + sh.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\n  if (uUseImg > 0.5) diffuseColor.rgb = imgAt(vBoard);\n  diffuseColor.rgb *= mix(1.0, 0.62, clamp(-vDep * 3.2, 0.0, 1.0));');
  };
  // 그림자 계산용 재질에도 같은 눌림 모양을 적용해요 (안 하면 눌린 버블에 얼룩 그림자가 생겨요)
  const domeDepthMat = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  domeDepthMat.onBeforeCompile = sh => {
    sh.vertexShader = 'attribute float aZ;\nattribute float aW;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      'vec3 transformed = vec3(position.xy * aW, position.z * aZ);');
  };
  // 버블 한 개의 모양: 아래가 부드럽게 퍼지는 둥근 돔 (반지름 1, 높이 DOME_H)
  const domeGeoBase = (function () {
    const pts = [];
    for (let k = 0; k <= 16; k++) {
      const r = k / 16;
      pts.push(new T.Vector2(Math.max(0.0001, r), CFG.DOME_H * Math.pow(0.5 * (1 + Math.cos(Math.PI * r)), 0.6)));
    }
    pts.reverse();                                   // 바깥 → 꼭대기 순서 (면이 바깥을 향하게)
    const g = new T.LatheGeometry(pts, 36);
    g.rotateX(Math.PI / 2);                          // 높이 방향을 화면 쪽(z)으로
    g.computeVertexNormals();
    return g;
  })();

  let popImg = null, popImgURL = null;      // 팝잇에 입힐 이미지 (이 브라우저 안에서만)
  function paletteColors() {
    if (S.palette === 'custom') return [S.custom];
    if (S.palette === 'image') return CFG.PALETTE.rainbow.colors;   // 이미지 모드에서도 줄 계산은 그대로
    return CFG.PALETTE[S.palette].colors;
  }


  /* ---------- 6. 팝잇 만들기 ---------- */
  const board = new T.Group();
  scene.add(board);
  const P = {
    n: 0, X: null, Y: null, BAND: null, R: 20, Tk: 12, w: 600, h: 600,
    front: null, back: null, meshes: []
  };
  let showBack = false;                // 지금 뒷면이 보이는지

  // 모양 외곽선 (점 목록)
  function outline(shape, w, h) {
    const pts = [];
    if (shape === 'circle') {
      for (let k = 0; k < 120; k++) { const a = k / 120 * Math.PI * 2; pts.push([Math.cos(a) * w / 2, Math.sin(a) * h / 2]); }
    } else if (shape === 'heart') {
      const raw = [];
      for (let k = 0; k < 180; k++) {
        const t = k / 180 * Math.PI * 2;
        raw.push([16 * Math.pow(Math.sin(t), 3), 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)]);
      }
      const xs = raw.map(p => p[0]), ys = raw.map(p => p[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      raw.forEach(p => pts.push([(p[0] - (x0 + x1) / 2) / (x1 - x0) * w, (p[1] - (y0 + y1) / 2) / (y1 - y0) * h]));
      pts.reverse();                                  // 반시계 방향으로 맞추기
    } else {
      const cr = Math.min(w, h) * 0.13, hw = w / 2 - cr, hh = h / 2 - cr;
      [[hw, hh, 0], [-hw, hh, 1], [-hw, -hh, 2], [hw, -hh, 3]].forEach(c => {
        for (let k = 0; k <= 10; k++) { const a = (c[2] + k / 10) * Math.PI / 2; pts.push([c[0] + Math.cos(a) * cr, c[1] + Math.sin(a) * cr]); }
      });
    }
    return pts;
  }
  function inside(poly, x, y) {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  function edgeDist(poly, x, y) {
    let m = Infinity;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[j], b = poly[i], dx = b[0] - a[0], dy = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      m = Math.min(m, Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t));
    }
    return m;
  }

  function disposeBoard() {
    P.meshes.forEach(m => { board.remove(m); if (m.geometry !== domeGeoBase) m.geometry.dispose(); });
    P.meshes = [];
  }

  function build() {
    disposeBoard();
    // 6-1. 판 크기 · 외곽선 (사각형은 화면 비율에 맞춰 살짝 길쭉해져요)
    const B = CFG.BOARD;
    let w = B, h = B;
    if (S.shape === 'square') {
      const a = Math.min(1.45, Math.max(0.72, view.W / Math.max(1, view.H)));
      if (a >= 1) h = B / a; else w = B * a;
    } else if (S.shape === 'heart') h = B * 0.9;
    const poly = outline(S.shape, w, h);
    // 6-2. 버블 크기 · 간격
    const R = Math.min(w, h) * (1 / 24 + (1 / 9 - 1 / 24) * S.size / 100);
    const gap = R * (0.14 + 0.86 * S.gap / 100);
    const pitch = 2 * R + gap, margin = R + Math.max(gap * 0.5, R * 0.32);
    const Tk = R * CFG.DOME_H * 1.16;               // 판 두께 (앞뒤 버블이 서로 부딪치지 않을 만큼)
    // 6-3. 버블 배치 — 사각형은 바둑판, 원형 · 하트는 벌집 모양
    const hex = S.shape !== 'square';
    const rowStep = hex ? pitch * 0.866 : pitch;
    let list;
    if (!hex) {
      const cols = Math.max(1, Math.floor((w - 2 * margin) / pitch) + 1), rows = Math.max(1, Math.floor((h - 2 * margin) / pitch) + 1);
      list = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) list.push([(c - (cols - 1) / 2) * pitch, ((rows - 1) / 2 - r) * pitch, r]);
    } else {
      // 벌집 배치를 위아래 · 좌우로 조금씩 옮겨 보며 버블이 가장 많이 들어가는 자리를 골라요
      list = [];
      const rowsN = Math.ceil(h / rowStep) + 2, colsN = Math.ceil(w / pitch) + 2;
      [0, 0.5].forEach(oy => [0, 0.5].forEach(ox => {
        const cand = [];
        for (let r = -rowsN; r <= rowsN; r++) {
          const y = (r + oy) * rowStep, off = (Math.abs(r) % 2 ? pitch / 2 : 0) + ox * pitch;
          for (let c = -colsN; c <= colsN; c++) {
            const x = c * pitch + off;
            if (inside(poly, x, y) && edgeDist(poly, x, y) >= margin) cand.push([x, y, r]);
          }
        }
        if (cand.length > list.length) list = cand;
      }));
    }
    if (!list.length) list = [[0, 0, 0]];
    // 6-4. 줄무늬: 버블 줄을 색 개수만큼 묶어서 위에서부터 색칠
    const cols6 = paletteColors();
    const rowYs = [...new Set(list.map(p => +p[1].toFixed(2)))].sort((a, b) => b - a);
    const nb = Math.min(cols6.length, rowYs.length);
    const bandOfRow = r => Math.min(nb - 1, Math.floor(r * nb / rowYs.length));
    const edges = [];
    for (let k = 1; k < nb; k++) {
      // k번째 띠가 시작하는 줄과 바로 위 줄 사이
      let r = 0; while (bandOfRow(r) < k) r++;
      edges.push((rowYs[r - 1] + rowYs[r]) / 2);
    }
    P.n = list.length; P.R = R; P.Tk = Tk; P.w = w; P.h = h; P.poly = poly;
    P.X = new Float32Array(P.n); P.Y = new Float32Array(P.n); P.BAND = new Uint8Array(P.n);
    list.forEach((p, i) => {
      P.X[i] = p[0]; P.Y[i] = p[1];
      P.BAND[i] = bandOfRow(rowYs.indexOf(+p[1].toFixed(2)));
    });
    P.nb = nb; P.edges = edges;

    // 6-5. 판: 옆면(둥근 테두리) + 앞뒤 뚜껑(버블 자리에 구멍)
    const shapeOf = withHoles => {
      const sh = new T.Shape(poly.map(p => new T.Vector2(p[0], p[1])));
      if (withHoles) for (let i = 0; i < P.n; i++) { const hole = new T.Path(); hole.absarc(P.X[i], P.Y[i], R * 0.985, 0, Math.PI * 2, true); sh.holes.push(hole); }
      return sh;
    };
    const bev = Tk * 0.42;
    const sideGeo = new T.ExtrudeGeometry(shapeOf(false), { depth: Tk - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 5, curveSegments: 4 });
    sideGeo.translate(0, 0, -(Tk - 2 * bev) / 2);
    const side = new T.Mesh(sideGeo, [hiddenMat, boardMat]);         // 뚜껑 부분은 숨기고 둥근 옆면만
    const capGeo = new T.ShapeGeometry(shapeOf(true), 18);  // 구멍 하나를 36각형으로 (버블 테두리와 맞게)
    const front = new T.Mesh(capGeo, boardMat);
    front.position.z = Tk / 2;
    const backGeo = capGeo.clone();                                    // 뒷면 뚜껑: 위치는 같고 방향만 반대로
    const idx = backGeo.index.array;
    for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
    const nrm = backGeo.attributes.normal.array;
    for (let k = 2; k < nrm.length; k += 3) nrm[k] = -1;
    const back = new T.Mesh(backGeo, boardMat);
    back.position.z = -Tk / 2;
    [side, front, back].forEach(m => { m.castShadow = true; m.receiveShadow = true; });

    // 6-6. 앞면 · 뒷면 버블 (각자 따로 눌림 상태를 가져요)
    P.front = makeDomes(false);
    P.back = makeDomes(true);
    P.meshes = [side, front, back, P.front.mesh, P.back.mesh];
    P.meshes.forEach(m => board.add(m));
    applyColors();
    fit();
    updateFace();
    dirty = true;
  }

  function makeDomes(isBack) {
    const n = P.n, geo = domeGeoBase.clone();
    const zA = new Float32Array(n).fill(1), wA = new Float32Array(n).fill(1);
    geo.setAttribute('aZ', new T.InstancedBufferAttribute(zA, 1));
    geo.setAttribute('aW', new T.InstancedBufferAttribute(wA, 1));
    const mesh = new T.InstancedMesh(geo, domeMat, n);
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.customDepthMaterial = domeDepthMat;
    const m = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(P.R, P.R, P.R), v = new T.Vector3();
    if (isBack) q.setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI);
    for (let i = 0; i < n; i++) {
      mesh.setMatrixAt(i, m.compose(v.set(P.X[i], P.Y[i], (isBack ? -1 : 1) * (P.Tk / 2 + P.R * 0.012)), q, s));
      mesh.setColorAt(i, new T.Color(0xffffff));
    }
    return {
      mesh, zA, wA,
      state: new Uint8Array(n),           // 0 볼록 · 1 눌림
      mode: new Uint8Array(n),            // 0 멈춤 · 1 누르기 · 2 되돌리기 · 3 꾹(이미 눌린 걸 또 누름)
      t: new Float32Array(n),
      active: new Set()
    };
  }

  // 색만 바꿀 때는 다시 만들지 않고 바로 칠해요
  function applyColors() {
    const cs = paletteColors(), nb = P.nb;
    // 줄이 색 개수보다 적으면: 한 개 모자랄 땐 앞에서부터, 더 적으면 고르게 건너뛰며
    const pick = b => cs.length === 1 ? cs[0] : (nb >= cs.length - 1 ? cs[Math.min(b, cs.length - 1)] : cs[nb <= 1 ? 0 : Math.round(b * (cs.length - 1) / (nb - 1))]);
    // 판 줄무늬
    bandU.uBandN.value = cs.length === 1 ? 1 : nb;
    for (let k = 0; k < 6; k++) bandU.uCol.value[k].set(pick(Math.min(k, Math.max(0, nb - 1))));
    for (let k = 0; k < 5; k++) bandU.uEdge.value[k] = P.edges[k] !== undefined ? P.edges[k] : -1e6;
    // 내 이미지
    const useImg = S.palette === 'image' && popImg;
    bandU.uUseImg.value = useImg ? 1 : 0;
    if (useImg) {
      const bw = P.w + P.Tk, bh = P.h + P.Tk;                     // 둥근 테두리까지 덮도록 조금 넓게
      bandU.uImg.value = popImg;
      bandU.uImgRect.value.set(-bw / 2, -bh / 2, bw, bh);
      const ia = popImg.image.width / popImg.image.height, pa = bw / bh, v = bandU.uImgUV.value;
      if (ia > pa) v.set(pa / ia, 1, (1 - pa / ia) / 2, 0); else v.set(1, ia / pa, 0, (1 - ia / pa) / 2);
    }
    // 버블
    const c = new T.Color();
    [P.front, P.back].forEach(side => {
      for (let i = 0; i < P.n; i++) side.mesh.setColorAt(i, useImg ? c.set(0xffffff) : c.set(pick(P.BAND[i])));
      side.mesh.instanceColor.needsUpdate = true;
    });
    dirty = true;
  }


  /* ---------- 7. 누르기 · 되돌리기 애니메이션 ----------
     누르기: 꾹 눌려 납작해졌다가(0~25%) → 반대쪽으로 '뽁' 뒤집혀 살짝 튕기며 오목하게 자리잡아요 */
  const easeIn = k => k * k;
  const easeOutBack = (k, c) => { c = c || 1.7; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
  const sideNow = () => (showBack ? P.back : P.front);
  const pressedCount = side => side.state.reduce((a, b) => a + b, 0);

  // src: 누른 방법 'mouse' | 'index'(검지) | 'push'(검지로 콕 내밀기)
  function press(i, src) {
    const side = sideNow();
    if (side.state[i] === 0) {
      side.state[i] = 1; side.mode[i] = 1; side.t[i] = 0; side.active.add(i);
      stat.presses++;
      stat.use[src || 'mouse']++;
      popSound();
      if (pressedCount(side) === P.n) {
        if (S.autoFlip) {
          setTimeout(() => showHint('다 눌렀어요! 뒤집을게요'), 200);
          clearTimeout(autoTimer);
          autoTimer = setTimeout(() => { if (pressedCount(sideNow()) === P.n) startFlip('auto'); }, CFG.AUTO_FLIP_MS);
        } else setTimeout(() => showHint('다 눌렀어요! FLIP 으로 뒤집어 보세요'), 260);
        onGameResult(result());
      }
    } else if (side.mode[i] === 0) {
      side.mode[i] = 3; side.t[i] = 0; side.active.add(i);   // 이미 눌린 버블: 살짝 꾹 (상태는 그대로)
      softSound();
    }
    dirty = true;
  }
  function resetFace() {
    const side = sideNow();
    let any = false;
    for (let i = 0; i < P.n; i++) {
      if (!side.state[i]) continue;
      any = true;
      side.state[i] = 0; side.mode[i] = 2;
      side.t[i] = -Math.hypot(P.X[i], P.Y[i]) / CFG.BOARD * 0.5;   // 가운데부터 물결처럼
      side.active.add(i);
    }
    if (any) resetSound();
    hideHint();
    dirty = true;
  }
  function animate(dt) {
    [P.front, P.back].forEach(side => {
      if (!side || !side.active.size) return;
      for (const i of side.active) {
        const mode = side.mode[i];
        const dur = (mode === 2 ? CFG.RESET_MS : mode === 3 ? 160 : CFG.PRESS_MS) / 1000;
        side.t[i] += dt / dur;
        const t = side.t[i];
        let z = side.zA[i], w = 1;
        if (t < 0) continue;                                     // 아직 차례가 아님 (되돌리기 물결)
        const k = Math.min(1, t);
        if (mode === 1) {
          if (k < 0.25) { const a = easeIn(k / 0.25); z = 1 - 0.62 * a; w = 1 + 0.07 * a; }
          else { const a = (k - 0.25) / 0.75; z = 0.38 + (CFG.PRESSED - 0.38) * easeOutBack(a, 2.2); w = 1.07 - 0.07 * a; }
        } else if (mode === 2) {
          z = CFG.PRESSED + (1 - CFG.PRESSED) * easeOutBack(k, 1.9); w = 1 + 0.05 * Math.sin(Math.PI * k);
        } else if (mode === 3) {
          z = CFG.PRESSED - 0.12 * Math.sin(Math.PI * k); w = 1 + 0.03 * Math.sin(Math.PI * k);
        }
        if (k >= 1) { z = side.state[i] ? CFG.PRESSED : 1; w = 1; side.mode[i] = 0; side.active.delete(i); }
        side.zA[i] = z; side.wA[i] = w;
      }
      side.mesh.geometry.attributes.aZ.needsUpdate = true;
      side.mesh.geometry.attributes.aW.needsUpdate = true;
      dirty = true;
    });
  }


  /* ---------- 8. 뒤집기 (FLIP) ----------
     판을 살짝 들어 올려 세로축으로 반 바퀴 돌린 뒤 내려놓아요. 도는 동안에는 눌리지 않아요. */
  const flip = { active: false, t: 0, from: 0, to: 0, dur: 1, drag: null };
  let autoTimer = 0;
  // 버튼 · AUTO FLIP · 손바닥 뒤집기: 반 바퀴 돌리기
  function startFlip(how) {
    if (flip.active || flip.drag) return;
    const from = showBack ? Math.PI : 0;
    flipTo(showBack ? 0 : Math.PI, from);
    countFlip(how || 'button');
  }
  function countFlip(how) {
    stat.flips++; stat.use[how]++;
    flipSound(flip.dur);
    hideHint();
  }
  // 지금 각도(from)에서 목표 각도(to)까지 돌아가요. 남은 각도가 적으면 그만큼 빨리
  function flipTo(to, from) {
    clearTimeout(autoTimer);
    flip.active = true; flip.t = 0;
    flip.from = from === undefined ? board.rotation.y : from;
    flip.to = to;
    flip.dur = Math.max(0.18, CFG.FLIP_MS / 1000 * Math.abs(to - flip.from) / Math.PI);
    $('#btnFlip').disabled = true;
  }
  // 각도에 맞춰 판을 들어 올리고(바닥에 닿지 않게) 살짝 작게
  function poseBoard(ang) {
    const lift = Math.abs(Math.sin(ang));
    const sc = 1 - 0.2 * lift;
    board.rotation.y = ang;
    board.scale.setScalar(sc);
    board.position.y = -lift * P.h * 0.05;                      // 화면 위로 잘리지 않게 살짝 아래로
    board.position.z = sc * (P.w / 2) * lift * 1.03 + lift * P.Tk;
    dirty = true;
  }
  function updateFlip(dt) {
    if (!flip.active) return;
    flip.t = Math.min(1, flip.t + dt / flip.dur);
    const k = flip.t, e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;   // 천천히-빠르게-천천히
    poseBoard(flip.from + (flip.to - flip.from) * e);
    if (k >= 1) {
      flip.active = false;
      showBack = Math.abs(Math.round(flip.to / Math.PI)) % 2 === 1;
      board.rotation.y = showBack ? Math.PI : 0; board.scale.setScalar(1); board.position.set(0, 0, 0);
      updateFace();
      $('#btnFlip').disabled = false;
      afterFlip();
    }
  }
  function updateFace() {
    $('#piFace').textContent = showBack ? 'BACK · 뒷면' : 'FRONT · 앞면';
  }

  // 안내 문구
  const hintEl = $('#piHint');
  let hintTimer = 0;
  function showHint(text) {
    hintEl.textContent = text; hintEl.hidden = false;
    clearTimeout(hintTimer); hintTimer = setTimeout(hideHint, 2600);
  }
  function hideHint() { hintEl.hidden = true; }


  /* ---------- 9. 마우스 · 터치 ----------
     · 버블을 누르면: 그 버블이 뽁
     · 버블이 아닌 곳(판 테두리 · 바깥)을 누른 채 옆으로 끌면: 판이 손을 따라 돌아가요.
       반쯤 넘게 돌리거나 휙 끌고 놓으면 뒤집히고, 조금만 돌리고 놓으면 제자리로 돌아와요. */
  const ray = new T.Raycaster(), ndc = new T.Vector2(), plane = new T.Plane(), hitP = new T.Vector3(), inv = new T.Matrix4();
  // 게임 화면 좌표(px) → 보이는 면 위의 판 좌표 (없으면 null)
  function boardHit(sx, sy) {
    if (flip.active || flip.drag || !P.n) return null;
    ndc.set(sx / view.W * 2 - 1, -(sy / view.H) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    board.updateMatrixWorld();
    const n = new T.Vector3(0, 0, showBack ? -1 : 1).transformDirection(board.matrixWorld);
    const p0 = new T.Vector3(0, 0, (showBack ? -1 : 1) * P.Tk / 2).applyMatrix4(board.matrixWorld);
    plane.setFromNormalAndCoplanarPoint(n, p0);
    if (!ray.ray.intersectPlane(plane, hitP)) return null;
    hitP.applyMatrix4(inv.copy(board.matrixWorld).invert());
    return { x: hitP.x, y: hitP.y };
  }
  // 판 좌표에서 가장 가까운 버블 (반지름 × frac 안쪽만)
  function nearest(p, frac) {
    if (!p) return -1;
    let best = -1, bd = (P.R * frac) ** 2;
    for (let i = 0; i < P.n; i++) {
      const d = (P.X[i] - p.x) ** 2 + (P.Y[i] - p.y) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  function local(e) { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function pick(e) { const p = local(e); return nearest(boardHit(p.x, p.y), 1.08); }

  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    ensureAudio();
    closePanel();
    if (paused || flip.active || flip.drag) return;
    const i = pick(e);
    if (i >= 0) { press(i, 'mouse'); return; }
    // 빈 곳 → 끌어서 뒤집기 준비
    const p = local(e);
    flip.drag = { id: e.pointerId, x0: p.x, a0: board.rotation.y, moved: false, lastX: p.x, lastT: performance.now(), vx: 0 };
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    canvas.style.cursor = 'grabbing';
  });
  canvas.addEventListener('pointermove', e => {
    const d = flip.drag;
    if (d && e.pointerId === d.id) {
      const p = local(e), now = performance.now();
      const dx = p.x - d.x0;
      if (!d.moved && Math.abs(dx) > 6) { d.moved = true; clearTimeout(autoTimer); hideHint(); }
      if (d.moved) {
        const a = d.a0 + Math.max(-1, Math.min(1, dx / (view.W * 0.45))) * Math.PI;
        poseBoard(a);
        d.vx = d.vx * 0.6 + (p.x - d.lastX) / Math.max(1, now - d.lastT) * 0.4;   // px/ms
      }
      d.lastX = p.x; d.lastT = now;
      return;
    }
    if (e.pointerType === 'mouse') canvas.style.cursor = pick(e) >= 0 ? 'pointer' : 'grab';
  });
  function endDrag(e) {
    const d = flip.drag;
    if (!d || (e && e.pointerId !== d.id)) return;
    flip.drag = null;
    canvas.style.cursor = 'grab';
    if (!d.moved) return;
    const prog = (board.rotation.y - d.a0) / Math.PI;               // -1 ~ 1 (얼마나 돌렸는지)
    const fling = Math.abs(d.vx) > 0.9 && Math.sign(d.vx) === Math.sign(prog);   // 휙 던지듯 끌었는지
    if (Math.abs(prog) > 0.45 || (fling && Math.abs(prog) > 0.12)) {
      flipTo(d.a0 + Math.sign(prog) * Math.PI);
      countFlip('drag');
    } else flipTo(d.a0);                                           // 제자리로
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('contextmenu', e => e.preventDefault());


  /* ---------- 10. 버튼 · 설정 패널 ---------- */
  const panel = $('#piPanel'), panelBtn = $('#btnCustom');
  function openPanel() { panel.hidden = false; panelBtn.setAttribute('aria-expanded', 'true'); }
  function closePanel() { panel.hidden = true; panelBtn.setAttribute('aria-expanded', 'false'); }
  panelBtn.addEventListener('click', () => (panel.hidden ? openPanel() : closePanel()));
  $('#piPanelClose').addEventListener('click', closePanel);

  $('#btnFlip').addEventListener('click', () => { ensureAudio(); startFlip('button'); });
  const autoBtn = $('#btnAutoFlip');
  const syncAuto = () => autoBtn.setAttribute('aria-pressed', S.autoFlip ? 'true' : 'false');
  autoBtn.addEventListener('click', () => {
    S.autoFlip = !S.autoFlip; syncAuto(); save();
    // 켜는 순간 지금 면이 이미 다 눌려 있으면 바로 뒤집어요
    if (S.autoFlip && !flip.active && pressedCount(sideNow()) === P.n) { ensureAudio(); startFlip('auto'); }
  });
  syncAuto();
  $('#btnReset').addEventListener('click', () => { ensureAudio(); resetFace(); });
  const soundBtn = $('#btnSound');
  const syncSound = () => { soundBtn.setAttribute('aria-pressed', S.sound ? 'true' : 'false'); soundBtn.textContent = S.sound ? 'SOUND ON' : 'SOUND OFF'; };
  soundBtn.addEventListener('click', () => { ensureAudio(); S.sound = !S.sound; syncSound(); applyVolume(); save(); });
  syncSound();

  // 하나만 고르는 버튼 묶음
  function segmented(id, key, items, onPick) {
    const box = $(id);
    box.innerHTML = Object.keys(items).map(k => {
      const it = items[k], label = typeof it === 'string' ? it : it.label;
      return '<button type="button" role="radio" data-v="' + k + '">' + escapeHTML(label) + '</button>';
    }).join('');
    const sync = () => box.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-checked', b.dataset.v === S[key] ? 'true' : 'false'));
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-v]');
      if (!b) return;
      S[key] = b.dataset.v; sync(); save(); onPick();
    });
    sync();
    return sync;
  }
  // 색상
  const colorRow = $('#piColorRow'), colorIn = $('#piColor');
  colorIn.value = S.custom;
  const imgRow = $('#piImgRow'), imgIn = $('#piImgFile');
  const syncColorRow = () => { colorRow.hidden = S.palette !== 'custom'; imgRow.hidden = S.palette !== 'image'; };
  let prevPalette = S.palette;
  const syncPalette = segmented('#piPalette', 'palette', CFG.PALETTE, () => {
    // '내 이미지'를 처음 고르면 이미지부터 올려요 (아직 없으면 원래 색 그대로)
    if (S.palette === 'image' && !popImg) { S.palette = prevPalette; syncPalette(); imgIn.click(); return; }
    prevPalette = S.palette;
    syncColorRow(); rebuildBands();
  });
  syncColorRow();
  $('#piImgChange').addEventListener('click', () => imgIn.click());
  imgIn.addEventListener('change', () => {
    const f = imgIn.files && imgIn.files[0];
    imgIn.value = '';
    if (!f || !/^image\//.test(f.type)) return;
    const url = URL.createObjectURL(f), img = new Image();
    img.onload = () => {
      if (popImg) popImg.dispose();
      if (popImgURL) URL.revokeObjectURL(popImgURL);
      popImgURL = url;
      popImg = new T.Texture(img);
      popImg.colorSpace = T.SRGBColorSpace;
      popImg.anisotropy = renderer.capabilities.getMaxAnisotropy();
      popImg.needsUpdate = true;
      S.palette = 'image'; prevPalette = 'image';
      syncPalette(); syncColorRow(); applyColors();
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  });
  colorIn.addEventListener('input', () => { S.custom = colorIn.value; applyColors(); });
  colorIn.addEventListener('change', save);
  // 무지개 ↔ 단색처럼 색 개수가 바뀌면 줄무늬 경계도 다시 계산해야 해서 판을 새로 만들어요 (눌린 상태는 유지)
  function rebuildBands() { keepStates(build); }
  // 모양
  segmented('#piShape', 'shape', CFG.SHAPE, () => build());
  // 크기 · 간격 (움직이는 동안 바로 반영)
  function slider(id, outId, key) {
    const el = $(id), out = $(outId);
    el.value = S[key]; out.textContent = S[key];
    let raf = 0;
    el.addEventListener('input', () => {
      S[key] = +el.value; out.textContent = S[key];
      cancelAnimationFrame(raf); raf = requestAnimationFrame(() => build());
    });
    el.addEventListener('change', save);
  }
  slider('#piSize', '#piSizeOut', 'size');
  slider('#piGap', '#piGapOut', 'gap');
  // 배경
  segmented('#piBg', 'bg', CFG.BG, applyBackground);
  function applyBackground() {
    bgMat.color.set((CFG.BG[S.bg] || CFG.BG.gray).hex);
    shadowPlane.material.opacity = S.bg === 'black' ? 0.5 : 0.26;
    dirty = true;
  }
  // 볼륨
  const volIn = $('#piVolume'), volOut = $('#piVolumeOut');
  volIn.value = Math.round(S.volume * 100); volOut.textContent = volIn.value + '%';
  volIn.addEventListener('input', () => { S.volume = volIn.value / 100; volOut.textContent = volIn.value + '%'; applyVolume(); });
  volIn.addEventListener('change', () => { save(); ensureAudio(); popSound(); });

  // 다시 만들 때 눌린 상태를 그대로 옮겨요 (버블 수가 같을 때만)
  function keepStates(fn) {
    const n = P.n, f = P.front && P.front.state.slice(), b = P.back && P.back.state.slice();
    fn();
    if (P.n !== n || !f) return;
    [[P.front, f], [P.back, b]].forEach(([side, st]) => {
      for (let i = 0; i < n; i++) if (st[i]) { side.state[i] = 1; side.zA[i] = CFG.PRESSED; }
      side.mesh.geometry.attributes.aZ.needsUpdate = true;
    });
    dirty = true;
  }


  /* ---------- 11. WEBCAM MODE — 손으로 누르고 뒤집기 ----------
     11-1 설정값
     11-2 화면 요소 · 상태
     11-3 카메라 켜기 · 끄기 (권한 요청)
     11-4 손 인식 프로그램 불러오기 (MediaPipe Hand Landmarker — 이 브라우저 안에서만 분석)
     11-5 좌표 바꾸기: 웹캠(좌우 반전) → 게임 화면 → 팝잇 판
     11-6 손 추적 · 떨림 보정
     11-7 손동작 판정: ① INDEX POP ② PUSH POP ③ PALM FLIP
     11-8 매 프레임: 커서 따라가기 · 가까운 버블 반응
     11-9 그리기: 커서 · 미리보기 화면
     11-10 상태 표시 · 버튼                                                   */

  /* 11-1 설정값 — 감도를 바꾸고 싶으면 여기 숫자만 고쳐요 */
  const CAMCFG = {
    MP_URL: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs',
    MP_WASM: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
    MODEL: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
    DETECT_MS: 30,        // 손 인식 최소 간격 (1초에 약 30번)
    REACH: 1.15,          // 화면 가장자리까지 손이 쉽게 닿도록 살짝 넓혀서 대응
    LOST_MS: 350,         // 손이 이만큼(ms) 안 보이면 놓친 것으로 봐요 (게임은 계속돼요)
    NO_HAND_TIP_MS: 2500, // 손이 이만큼 안 보이면 안내 문구
    INDEX_IN: 0.85,       // 검지 끝이 버블 반지름의 85% 안쪽에 들어오면 뽁 (가장자리 떨림 방지)
    INDEX_MOVE: 0.25,     // 다음 버블을 누르려면 반지름 × 0.25 이상 움직여야 해요 (손떨림 방지)
    HOVER: 1.8,           // 검지가 이 거리(반지름 배수) 안이면 버블이 살짝 반응
    PRESS_DROP: 0.2,      // 검지를 화면 쪽으로 콕 → 보이는 검지 길이가 20% 이상 짧아지면 '누르기'
    PRESS_MS: 200,
    PRESS_COOL: 350,
    PALM_FRAMES: 4,       // 손바닥 ↔ 손등이 이만큼 연속으로 바뀌어 보여야 뒤집기로 판정
    PALM_MIN: 0.18,       // 손이 옆으로 서 있을 때(판단하기 애매할 때)는 무시하는 기준
    FLIP_COOL: 1300       // 손바닥 뒤집기 쿨다운 (ms)
  };
  const HAND_LINKS = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];

  /* 11-2 화면 요소 · 상태 */
  const fxCanvas = $('#piFx'), fx = fxCanvas.getContext('2d');
  const camEl = {
    btn: $('#btnWebcam'), setup: $('#camSetup'), slot: $('#camSlot'), dock: $('#camDock'), pip: $('#camPip'),
    view: $('#camView'), video: $('#camVideo'), overlay: $('#camOverlay'), empty: $('#camEmpty'),
    state: $('#camState'), hand: $('#handState'), count: $('#handCount'), msg: $('#camMsg'),
    toggle: $('#camToggle'), start: $('#camStart'), classic: $('#camClassic'),
    chip: $('#camChip'), pause: $('#camPause'), viewBtn: $('#camViewBtn'), back: $('#camSetupBtn'),
    toast: $('#camToast'), paused: $('#camPaused'), resume: $('#camResume')
  };
  const CAM = {
    on: false, stream: null, starting: false,
    landmarker: null, loading: null, failed: false,
    playing: false,
    lastVT: -1, lastDetect: 0, vw: 640, vh: 480,
    hands: [], count: 0, lastSeen: 0, onSince: 0, pipHidden: false, lastPalmFlip: -1e9
  };
  const HOV = new Map();                 // 손가락이 가까운 버블: 번호 → 살짝 눌린 정도 (보이는 면)
  const handActive = () => mode === 'webcam' && CAM.playing && !paused;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  /* 11-3 카메라 켜기 · 끄기 */
  async function startCamera() {
    if (CAM.on || CAM.starting) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCamText('사용 불가', '이 브라우저에서는 카메라를 쓸 수 없어요. 최신 크롬·사파리·엣지에서 https 주소로 열어 주세요.');
      return;
    }
    CAM.starting = true; syncCamUI();
    setCamText('권한 요청 중…', '브라우저 위쪽(또는 아래쪽)에 뜨는 창에서 카메라 "허용"을 눌러 주세요.');
    let stream = null;
    try {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30, max: 30 } }, audio: false });
      } catch (e) {
        if (e && e.name === 'OverconstrainedError') stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        else throw e;
      }
      const v = camEl.video;
      v.srcObject = stream;
      await new Promise(res => { if (v.readyState >= 1) res(); else v.onloadedmetadata = () => res(); });
      await v.play().catch(() => {});
      CAM.stream = stream; CAM.on = true; CAM.onSince = performance.now(); CAM.lastVT = -1;
      CAM.vw = v.videoWidth || 640; CAM.vh = v.videoHeight || 480;
      camEl.view.style.aspectRatio = CAM.vw + ' / ' + CAM.vh;
      stream.getVideoTracks().forEach(t => t.addEventListener('ended', () => {
        stopCamera();
        setCamText('연결 끊김', '카메라 연결이 끊겼어요. 카메라를 확인하고 [카메라 켜기]를 다시 눌러 주세요.');
      }));
      setCamText('켜짐', '');
      loadModel();
    } catch (e) {
      if (stream) stream.getTracks().forEach(t => t.stop());
      const n = e && e.name;
      if (n === 'NotAllowedError' || n === 'SecurityError') setCamText('권한 거부됨', '카메라 사용이 거부됐어요. 주소창 왼쪽의 자물쇠(사이트 설정) 아이콘에서 카메라를 "허용"으로 바꾼 뒤 [카메라 켜기]를 다시 눌러 주세요. 마우스로 하려면 [마우스로 하기]를 눌러요.');
      else if (n === 'NotFoundError' || n === 'OverconstrainedError') setCamText('카메라 없음', '연결된 카메라를 찾지 못했어요. 카메라를 연결한 뒤 다시 시도해 주세요.');
      else if (n === 'NotReadableError' || n === 'AbortError') setCamText('사용 중', '다른 프로그램(화상회의 등)이 카메라를 쓰고 있어요. 그 프로그램을 닫고 다시 시도해 주세요.');
      else setCamText('오류', '카메라를 켜지 못했어요. 새로고침한 뒤 다시 시도해 주세요.');
    } finally {
      CAM.starting = false;
      syncCamUI();
    }
  }
  function stopCamera() {
    if (CAM.stream) CAM.stream.getTracks().forEach(t => t.stop());
    CAM.stream = null; CAM.on = false; CAM.hands = []; CAM.count = 0;
    if (camEl.video) camEl.video.srcObject = null;
    clearOverlay(); clearHover();
    if (CAM.playing) { CAM.playing = false; showSetup(); }
    setCamText('꺼짐', '');
    syncCamUI();
  }

  /* 11-4 손 인식 프로그램 불러오기 (처음 한 번만, 이후 재사용) */
  function loadModel() {
    if (CAM.landmarker || CAM.loading) return CAM.loading;
    CAM.failed = false;
    syncCamUI();
    CAM.loading = (async () => {
      const mp = await import(CAMCFG.MP_URL);
      const files = await mp.FilesetResolver.forVisionTasks(CAMCFG.MP_WASM);
      const opts = d => ({
        baseOptions: { modelAssetPath: CAMCFG.MODEL, delegate: d },
        runningMode: 'VIDEO', numHands: 2,
        minHandDetectionConfidence: 0.6, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5
      });
      try { CAM.landmarker = await mp.HandLandmarker.createFromOptions(files, opts('GPU')); }
      catch (e) { console.warn('손 인식 GPU 실패 → CPU', e); CAM.landmarker = await mp.HandLandmarker.createFromOptions(files, opts('CPU')); }
    })().catch(e => {
      console.error('손 인식 불러오기 실패', e);
      CAM.failed = true;
      setCamText(null, '손 인식 프로그램을 불러오지 못했어요. 인터넷 연결을 확인하고 [다시 불러오기]를 눌러 주세요.');
    }).finally(() => { CAM.loading = null; syncCamUI(); });
    return CAM.loading;
  }
  // 매 프레임: 새 영상 장면이 있을 때만, 1초에 약 30번까지 손 인식
  function camTick(now) {
    if (mode !== 'webcam' || !CAM.on || document.hidden) return;
    if (!CAM.landmarker) {                                        // 준비 중에도 미리보기에 게임 영역 네모는 보여 줘요
      if (now - CAM.lastDetect > 250) { CAM.lastDetect = now; drawPreview([]); }
      return;
    }
    const v = camEl.video;
    if (v.readyState < 2 || v.currentTime === CAM.lastVT || now - CAM.lastDetect < CAMCFG.DETECT_MS) return;
    CAM.lastVT = v.currentTime; CAM.lastDetect = now;
    let res = null;
    try { res = CAM.landmarker.detectForVideo(v, now); } catch (e) { return; }   // 한 번 실패해도 다음 장면에서 다시
    handleHands((res && res.landmarks) || [], now);
  }

  /* 11-5 좌표 바꾸기 — 웹캠 영상을 게임 화면에 꽉 채워 거울처럼 겹쳤다고 보고 계산해요.
     그 화면 좌표를 다시 3D 팝잇 판 위의 좌표로 바꿔서(9번 구역 boardHit) 버블을 찾아요 */
  function camCover() {
    const s = Math.max(view.W / CAM.vw, view.H / CAM.vh);
    return { dw: CAM.vw * s, dh: CAM.vh * s };
  }
  function mapToPlay(lm) {
    const c = camCover(), K = CAMCFG.REACH;
    const x = (view.W - c.dw) / 2 + (1 - lm.x) * c.dw;    // 1 - x : 좌우 반전 (거울)
    const y = (view.H - c.dh) / 2 + lm.y * c.dh;
    return { x: view.W / 2 + (x - view.W / 2) * K, y: view.H / 2 + (y - view.H / 2) * K };
  }
  function playToCam(x, y) {
    const c = camCover(), K = CAMCFG.REACH;
    return { u: ((x - view.W / 2) / K + c.dw / 2) / c.dw, v: ((y - view.H / 2) / K + c.dh / 2) / c.dh };
  }

  /* 11-6 손 추적 · 떨림 보정 (One Euro 필터: 천천히 움직일 땐 떨림을 많이 줄이고, 빠를 땐 바로 따라가요) */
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
  function newHand() {
    return {
      ftx: OneEuro(1.4, 0.008), fty: OneEuro(1.4, 0.008),
      tip: null, disp: null, wrist: null, local: null, prevLocal: null,
      seenT: 0, alpha: 0, size: 60,
      lastHit: -1, moved: 0, lenHist: [], pressT: -1e9, pulse: 0,
      palm: 0, palmN: 0, palmCand: 0, flipPulse: 0, center: null
    };
  }
  function handleHands(list, now) {
    const pts = list.map(lms => lms.map(mapToPlay));
    const used = new Set(), far = Math.hypot(view.W, view.H) * 0.3;
    pts.forEach((P2, k) => {
      let best = null, bd = far;
      CAM.hands.forEach(h => {
        if (used.has(h) || !h.wrist) return;
        const d = dist(h.wrist, P2[0]);
        if (d < bd) { bd = d; best = h; }
      });
      if (!best) {
        if (CAM.hands.filter(h => !used.has(h)).length >= 2) return;
        best = newHand(); CAM.hands.push(best);
      }
      used.add(best);
      updateHand(best, P2, list[k], now);
    });
    CAM.count = pts.length;
    if (pts.length) CAM.lastSeen = now;
    drawPreview(list);
    updateHandStatus(now);
  }
  function updateHand(h, Q, raw, now) {
    const first = h.tip === null || now - h.seenT > CAMCFG.LOST_MS;
    if (first) Object.assign(h, newHand());          // 다시 나타난 손은 새로 시작 (보정값 초기화)
    h.seenT = now; h.wrist = Q[0];
    h.size = Math.max(20, dist(Q[0], Q[9]));
    const tip = { x: h.ftx(Q[8].x, now), y: h.fty(Q[8].y, now) };
    h.tip = tip;
    if (first) h.disp = { x: tip.x, y: tip.y };
    h.center = { x: (Q[0].x + Q[9].x) / 2, y: (Q[0].y + Q[9].y) / 2 };
    // 검지가 펴졌는지 · '누르기' 판정용 검지 길이 기록
    const rI = dist(Q[8], Q[0]) / Math.max(1, dist(Q[5], Q[0]));
    h.lenHist.push({ t: now, len: dist(Q[8], Q[5]) / h.size });
    while (h.lenHist.length && now - h.lenHist[0].t > CAMCFG.PRESS_MS) h.lenHist.shift();
    // 손바닥이 보이는지 손등이 보이는지: 검지 뿌리 · 새끼 뿌리 · 손목이 이루는 삼각형의 방향 (손 크기 대비)
    const ax = raw[5].x - raw[0].x, ay = raw[5].y - raw[0].y, bx = raw[17].x - raw[0].x, by = raw[17].y - raw[0].y;
    const sz = Math.max(1e-4, Math.hypot(raw[9].x - raw[0].x, raw[9].y - raw[0].y) ** 2);
    const cross = (ax * by - ay * bx) / sz;
    const sideNowSign = Math.abs(cross) > CAMCFG.PALM_MIN ? Math.sign(cross) : 0;
    // 판 위 좌표
    h.prevLocal = first ? null : h.local;
    h.local = boardHit(tip.x, tip.y);

    if (first) {
      // 처음 나타난 자리에서는 누르지 않고, 손 방향만 기억해요
      h.lastHit = nearest(h.local, CAMCFG.INDEX_IN); h.moved = 0;
      h.palm = sideNowSign; h.palmN = 0;
      return;
    }
    // ③ PALM FLIP — 손바닥 ↔ 손등을 휙 뒤집으면 팝잇도 뒤집혀요
    if (sideNowSign !== 0) {
      if (h.palm === 0) h.palm = sideNowSign;
      else if (sideNowSign !== h.palm) {
        h.palmN = h.palmCand === sideNowSign ? h.palmN + 1 : 1;
        h.palmCand = sideNowSign;
        if (h.palmN >= CAMCFG.PALM_FRAMES) {
          h.palm = sideNowSign; h.palmN = 0;
          if (handActive() && !flip.active && !flip.drag && now - CAM.lastPalmFlip > CAMCFG.FLIP_COOL) {
            CAM.lastPalmFlip = now; h.flipPulse = 1;
            startFlip('palm');
            showHint('FLIP!');
          }
        }
      } else h.palmN = 0;
    }
    if (!handActive() || flip.active) { h.lastHit = nearest(h.local, CAMCFG.INDEX_IN); h.moved = 0; return; }

    // ② PUSH POP — 검지를 화면 쪽으로 콕 내밀면 보이는 검지 길이가 짧아져요 → 조금 넓게 확실한 판정
    if (rI > 1.3 && now - h.pressT > CAMCFG.PRESS_COOL && h.lenHist.length > 2) {
      const maxLen = Math.max.apply(null, h.lenHist.map(o => o.len)), cur = h.lenHist[h.lenHist.length - 1].len;
      if (maxLen > 0.35 && (maxLen - cur) / maxLen > CAMCFG.PRESS_DROP) {
        h.pressT = now; h.pulse = 1;
        const i = nearest(h.local, 1.35);
        if (i >= 0) { press(i, 'push'); h.lastHit = i; h.moved = 0; }
      }
    }
    // ① INDEX POP — 검지 끝이 버블 안으로 들어가면 뽁. 지나간 길을 따라 확인해요 (빨리 움직여도 건너뛰지 않게)
    const a = h.prevLocal, b = h.local;
    if (!a || !b) { h.lastHit = nearest(b, CAMCFG.INDEX_IN); return; }
    const d = dist(a, b);
    if (d > P.R * 8) { h.lastHit = nearest(b, CAMCFG.INDEX_IN); h.moved = 0; return; }   // 한 번에 너무 멀리 튐 = 인식 오류
    if (d > P.R * 0.02) h.moved += d;                                                  // 아주 작은 떨림은 이동으로 치지 않아요
    const n = Math.max(1, Math.ceil(d / (P.R * 0.35)));
    for (let k = 1; k <= n; k++) {
      const p = { x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n };
      if (h.lastHit >= 0 && nearest(p, 1.05) !== h.lastHit) h.lastHit = -1;            // 그 버블에서 벗어났어요
      const i = nearest(p, CAMCFG.INDEX_IN);
      if (i >= 0 && i !== h.lastHit) {                                                  // 머무는 동안에는 다시 안 눌려요
        if (h.moved >= P.R * CAMCFG.INDEX_MOVE && sideNow().state[i] === 0) { press(i, 'index'); h.moved = 0; }
        h.lastHit = i;
      }
    }
  }
  // 뒤집힌 뒤: 손가락 아래 버블은 바로 눌리지 않게 다시 기억
  function afterFlip() {
    clearHover();
    CAM.hands.forEach(h => { if (h.tip) { h.local = boardHit(h.tip.x, h.tip.y); h.lastHit = nearest(h.local, CAMCFG.INDEX_IN); h.moved = 0; } });
  }

  /* 11-8 매 프레임: 커서 따라가기 · 가까운 버블이 살짝 눌리는 반응 */
  function clearHover() {
    const side = sideNow();
    HOV.forEach((v, i) => { if (side && side.mode[i] === 0) { side.zA[i] = side.state[i] ? CFG.PRESSED : 1; side.wA[i] = 1; } });
    HOV.clear();
    if (side) { side.mesh.geometry.attributes.aZ.needsUpdate = true; side.mesh.geometry.attributes.aW.needsUpdate = true; }
    dirty = true;
  }
  function camFrame(dt, now) {
    if (mode !== 'webcam') return;
    const act = handActive() && !flip.active && !flip.drag;
    const target = new Map();
    for (const h of CAM.hands) {
      const lost = now - h.seenT > CAMCFG.LOST_MS;
      h.alpha += ((lost ? 0 : 1) - h.alpha) * Math.min(1, dt * 12);
      if (h.disp && h.tip) { const k = 1 - Math.exp(-dt * 40); h.disp.x += (h.tip.x - h.disp.x) * k; h.disp.y += (h.tip.y - h.disp.y) * k; }
      h.pulse = Math.max(0, h.pulse - dt * 3); h.flipPulse = Math.max(0, h.flipPulse - dt * 2);
      if (!act || lost || !h.disp) continue;
      const p = boardHit(h.disp.x, h.disp.y);
      if (!p) continue;
      const R = P.R, RR = R * CAMCFG.HOVER;
      for (let i = 0; i < P.n; i++) {
        const d = Math.hypot(P.X[i] - p.x, P.Y[i] - p.y);
        if (d < RR) target.set(i, Math.max(target.get(i) || 0, d < R ? 1 : 1 - (d - R) / (RR - R)));
      }
    }
    CAM.hands = CAM.hands.filter(h => !(now - h.seenT > CAMCFG.LOST_MS && h.alpha < 0.03));
    // 가까운 버블: 볼록한 버블이 살짝(최대 18%) 눌려요
    const side = sideNow(), k = 1 - Math.exp(-dt * 16);
    let changed = false;
    new Set([...HOV.keys(), ...target.keys()]).forEach(i => {
      const v = (HOV.get(i) || 0) + ((target.get(i) || 0) - (HOV.get(i) || 0)) * k;
      if (v < 0.01 && !target.has(i)) HOV.delete(i); else HOV.set(i, v);
      if (side.mode[i] === 0 && side.state[i] === 0) { side.zA[i] = 1 - 0.18 * (HOV.get(i) || 0); side.wA[i] = 1 + 0.03 * (HOV.get(i) || 0); changed = true; }
    });
    if (changed) { side.mesh.geometry.attributes.aZ.needsUpdate = true; side.mesh.geometry.attributes.aW.needsUpdate = true; dirty = true; }
    // 손이 한동안 안 보이면 안내 (게임은 멈추지 않아요)
    const tip = CAM.playing && !paused && CAM.on && CAM.landmarker && now - Math.max(CAM.lastSeen, CAM.onSince) > CAMCFG.NO_HAND_TIP_MS;
    if (camEl.toast.hidden === !!tip) camEl.toast.hidden = !tip;
  }

  /* 11-9 그리기 */
  const darkBg = () => S.bg === 'black';
  let fxW = 0, fxH = 0, fxClear = false;
  function camDraw() {
    if (mode !== 'webcam' || !CAM.playing) { if (fxClear) { fx.clearRect(0, 0, fxW, fxH); fxClear = false; } return; }
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (fxW !== view.W || fxH !== view.H) { fxW = view.W; fxH = view.H; fxCanvas.width = Math.round(fxW * dpr); fxCanvas.height = Math.round(fxH * dpr); }
    const c = fx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, fxW, fxH);
    fxClear = true;
    for (const h of CAM.hands) {
      if (h.alpha < 0.02 || !h.disp) continue;
      c.globalAlpha = h.alpha;
      const rr = 8;
      // 손바닥 뒤집기 순간: 손 가운데에 퍼지는 링
      if (h.flipPulse > 0 && h.center) {
        c.strokeStyle = 'rgba(189,241,98,' + h.flipPulse + ')'; c.lineWidth = 4;
        c.beginPath(); c.arc(h.center.x, h.center.y, h.size * (0.6 + 1.2 * (1 - h.flipPulse)), 0, Math.PI * 2); c.stroke();
      }
      // 검지 커서: 작은 3D 구슬 + 링 (콕 누르면 링이 좁아지며 반짝)
      c.strokeStyle = darkBg() ? 'rgba(255,255,255,0.85)' : 'rgba(58,51,69,0.7)';
      c.lineWidth = 1.5;
      c.beginPath(); c.arc(h.disp.x, h.disp.y, rr * (2.2 - 0.9 * h.pulse), 0, Math.PI * 2); c.stroke();
      if (h.pulse > 0) {
        c.strokeStyle = 'rgba(189,241,98,' + h.pulse + ')'; c.lineWidth = 3;
        c.beginPath(); c.arc(h.disp.x, h.disp.y, rr * (2.2 + 2.5 * (1 - h.pulse)), 0, Math.PI * 2); c.stroke();
      }
      c.fillStyle = 'rgba(30,26,36,0.22)';
      c.beginPath(); c.ellipse(h.disp.x + rr * 0.35, h.disp.y + rr * 0.6, rr * 1.05, rr * 0.8, 0, 0, Math.PI * 2); c.fill();
      const g = c.createRadialGradient(h.disp.x - rr * 0.35, h.disp.y - rr * 0.4, rr * 0.1, h.disp.x, h.disp.y, rr);
      g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.45, '#ACA0CC'); g.addColorStop(1, '#3A3345');
      c.fillStyle = g;
      c.beginPath(); c.arc(h.disp.x, h.disp.y, rr, 0, Math.PI * 2); c.fill();
      c.globalAlpha = 1;
    }
  }
  function clearOverlay() { const o = camEl.overlay; o.getContext('2d').clearRect(0, 0, o.width, o.height); }
  function drawPreview(list) {
    const o = camEl.overlay, w = o.clientWidth, hh = o.clientHeight;
    if (!w || !hh) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (o.width !== Math.round(w * dpr)) { o.width = Math.round(w * dpr); o.height = Math.round(hh * dpr); }
    const c = o.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, hh);
    const a = playToCam(0, 0), b = playToCam(view.W, view.H);           // 게임 화면 영역 (초록 점선)
    c.setLineDash([4, 4]); c.strokeStyle = 'rgba(189,241,98,0.9)'; c.lineWidth = 1.5;
    c.strokeRect(a.u * w, a.v * hh, (b.u - a.u) * w, (b.v - a.v) * hh);
    c.setLineDash([]);
    list.forEach(lm => {
      const X = j => (1 - lm[j].x) * w, Y = j => lm[j].y * hh;
      c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 2;
      c.beginPath();
      HAND_LINKS.forEach(l => { c.moveTo(X(l[0]), Y(l[0])); c.lineTo(X(l[1]), Y(l[1])); });
      c.stroke();
      c.fillStyle = '#ACA0CC';
      for (let j = 0; j < 21; j++) { c.beginPath(); c.arc(X(j), Y(j), 2.5, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = '#BDF162';
      c.beginPath(); c.arc(X(8), Y(8), 5, 0, Math.PI * 2); c.fill();
    });
  }

  /* 11-10 상태 표시 · 버튼 */
  let camStateText = '꺼짐';
  function setCamText(state, msg) {
    if (state !== null) camStateText = state;
    camEl.state.textContent = camStateText;
    if (msg !== undefined) camEl.msg.textContent = msg;
  }
  let lastHandTxt = '';
  function updateHandStatus(now) {
    let txt, msg = null;
    if (!CAM.on) txt = '대기 중';
    else if (CAM.failed) txt = '불러오기 실패';
    else if (!CAM.landmarker) txt = '준비 중…';
    else if (CAM.count) txt = '인식 중';
    else {
      txt = '손을 찾는 중…';
      if (now - Math.max(CAM.lastSeen, CAM.onSince) > CAMCFG.NO_HAND_TIP_MS) msg = '손이 보이지 않아요. 손바닥을 카메라 쪽으로 펴서 가슴 높이에 들어 주세요. 너무 어둡거나 카메라가 가려져 있으면 인식이 어려워요.';
    }
    const key = txt + CAM.count + (msg || '');
    if (key === lastHandTxt) return;
    lastHandTxt = key;
    camEl.hand.textContent = txt;
    camEl.count.textContent = CAM.count + '개';
    camEl.chip.textContent = CAM.count ? '손 ' + CAM.count + '개 인식' : '손을 찾는 중';
    camEl.chip.classList.toggle('is-on', CAM.count > 0);
    if (msg) camEl.msg.textContent = msg;
    else if (txt === '인식 중' && /손이 보이지/.test(camEl.msg.textContent)) camEl.msg.textContent = '';
  }
  function syncCamUI() {
    camEl.toggle.textContent = CAM.starting ? '켜는 중…' : (CAM.on ? '카메라 끄기' : '카메라 켜기');
    camEl.toggle.setAttribute('aria-pressed', CAM.on ? 'true' : 'false');
    camEl.toggle.disabled = CAM.starting;
    const ready = CAM.on && !!CAM.landmarker;
    camEl.start.disabled = !ready && !(CAM.on && CAM.failed);
    camEl.start.textContent = ready ? '게임 시작' : (CAM.on && CAM.failed ? '다시 불러오기' : (CAM.on ? '손 인식 준비 중…' : '카메라를 먼저 켜 주세요'));
    camEl.empty.hidden = CAM.on;
    if (!CAM.on) { CAM.count = 0; lastHandTxt = ''; }
    updateHandStatus(performance.now());
  }
  // 웹캠 화면을 미리보기 칸 ↔ 게임 중 작은 창으로 옮겨요
  function placeView(target) {
    if (camEl.view.parentNode !== target) {
      target.appendChild(camEl.view);
      if (CAM.on) camEl.video.play().catch(() => {});
    }
  }
  function showSetup() {
    camEl.setup.hidden = false; camEl.dock.hidden = true; camEl.toast.hidden = true;
    setPaused(false);
    placeView(camEl.slot);
    clearHover();
  }
  function enterWebcam() {
    if (mode === 'webcam') return;
    mode = 'webcam';
    camEl.btn.setAttribute('aria-pressed', 'true');
    CAM.playing = false;
    showSetup();
    syncCamUI();
    startCamera();
  }
  function exitWebcam() {
    if (mode !== 'webcam') return;
    CAM.playing = false;
    stopCamera();
    setPaused(false);
    mode = 'classic';
    camEl.btn.setAttribute('aria-pressed', 'false');
    camEl.setup.hidden = true; camEl.dock.hidden = true; camEl.toast.hidden = true;
    clearHover();
  }
  function setPaused(on) {
    if (paused === on) return;
    paused = on;
    if (on) { clearTimeout(autoTimer); clearHover(); }
    else afterFlip();
    camEl.paused.hidden = !on;
    camEl.pause.setAttribute('aria-pressed', on ? 'true' : 'false');
    camEl.pause.textContent = on ? 'RESUME' : 'PAUSE';
  }

  camEl.btn.addEventListener('click', () => { ensureAudio(); mode === 'webcam' ? exitWebcam() : enterWebcam(); });
  camEl.toggle.addEventListener('click', () => { CAM.on ? stopCamera() : startCamera(); });
  camEl.classic.addEventListener('click', exitWebcam);
  camEl.start.addEventListener('click', () => {
    ensureAudio();
    if (CAM.failed && !CAM.landmarker) { loadModel(); return; }
    if (!CAM.on || !CAM.landmarker) return;
    CAM.playing = true;
    camEl.setup.hidden = true; camEl.dock.hidden = false;
    placeView(camEl.pip);
    afterFlip();
    closePanel();
  });
  camEl.back.addEventListener('click', () => { CAM.playing = false; showSetup(); syncCamUI(); });
  camEl.pause.addEventListener('click', () => setPaused(!paused));
  camEl.resume.addEventListener('click', () => setPaused(false));
  camEl.viewBtn.addEventListener('click', () => {
    CAM.pipHidden = !CAM.pipHidden;
    camEl.pip.hidden = CAM.pipHidden;
    camEl.viewBtn.textContent = CAM.pipHidden ? '화면 보기' : '화면 숨기기';
    camEl.viewBtn.setAttribute('aria-pressed', CAM.pipHidden ? 'true' : 'false');
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && handActive()) setPaused(true); });   // 다른 탭으로 가면 자동 일시정지
  syncCamUI();


  /* ---------- 12. 화면 맞추기 · 매 프레임 ---------- */
  const view = { W: 1, H: 1 };
  let dirty = true;
  // 카메라가 판 전체를 여유 있게 담도록 거리를 맞춰요 (판을 비스듬히 내려다보는 각도)
  function fit() {
    const W = view.W, H = view.H, a = CFG.TILT * Math.PI / 180;
    cam.aspect = W / H;
    const tan = Math.tan(FOV * Math.PI / 360);
    const D = Math.max((P.h / 2) * 1.3 / tan, (P.w / 2) * 1.24 / (tan * cam.aspect));   // 위쪽 FLIP 버튼 자리만큼 여유
    cam.position.set(0, -D * Math.sin(a), D * Math.cos(a));
    cam.lookAt(0, P.h * 0.05, 0);                 // 판을 화면에서 살짝 아래로 (위에 FLIP 버튼)
    cam.near = D * 0.05; cam.far = D * 6;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    // 그림자 빛: 왼쪽 위 앞에서
    const B = Math.max(P.w, P.h);
    key.position.set(-0.6 * B, 0.95 * B, 1.25 * B);
    const sc = key.shadow.camera;
    sc.left = -B; sc.right = B; sc.top = B; sc.bottom = -B; sc.near = B * 0.5; sc.far = B * 4;
    sc.updateProjectionMatrix();
    // 바닥: 판 바로 뒤. 화면에 보이는 범위를 계산해서 꽉 채워요
    const zb = -P.Tk * 1.6;
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => {
      ray.setFromCamera(new T.Vector2(x, y), cam);
      const pt = new T.Vector3();
      ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 0, 1), -zb), pt);
      return pt;
    });
    const xs = corners.map(p => p.x), ys = corners.map(p => p.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    bgPlane.position.set((x0 + x1) / 2, (y0 + y1) / 2, zb);
    bgPlane.scale.set((x1 - x0) * 1.04, (y1 - y0) * 1.04, 1);
    shadowPlane.position.set(bgPlane.position.x, bgPlane.position.y, zb + 0.5);
    shadowPlane.scale.copy(bgPlane.scale);
    dirty = true;
  }
  function resize() {
    const W = Math.max(1, stage.clientWidth), H = Math.max(1, stage.clientHeight);
    if (W === view.W && H === view.H) return;
    const first = view.W === 1;
    view.W = W; view.H = H;
    renderer.setSize(W, H, false);
    if (first) build(); else fit();
  }
  new ResizeObserver(resize).observe(stage);

  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    updateFlip(dt);
    animate(dt);
    camTick(now);                        // 손 인식 · 손동작 (WEBCAM MODE)
    camFrame(dt, now);
    camDraw();
    if (!dirty) return;                  // 바뀐 게 없으면 다시 그리지 않아요 (배터리 절약)
    dirty = false;
    renderer.render(scene, cam);
  }
  function result() {
    return { mode, presses: stat.presses, flips: stat.flips, front: pressedCount(P.front), back: pressedCount(P.back), total: P.n, use: Object.assign({}, stat.use) };
  }


  /* ---------- 13. 시작 ---------- */
  applyBackground();
  resize();
  requestAnimationFrame(frame);
  document.addEventListener('pointerdown', ensureAudio, { once: true });
  window.addEventListener('pagehide', () => { stopCamera(); if (stat.presses) onGameResult(result()); });
  window.POPIT = { S, P, press, startFlip, resetFace, build, get showBack() { return showBack; }, pickAt: (x, y) => pick({ clientX: x, clientY: y }), cam, board, renderer, CAM, handleHands, playToCam, boardHit, stat, get flip() { return flip; }, step: dt => { updateFlip(dt); animate(dt); renderer.render(scene, cam); } };   // 확인용
})();
