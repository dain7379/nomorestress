/* =============================================================
   NO MORE STRESS — 뾱뾱이 터뜨리기 · BUBBLE WRAP (game/game-bubblewrap.html 전용)
   -------------------------------------------------------------
   목차
   0. 게임 결과 모으기         ← 나중에 CHART 에 저장할 때 여기만 고치면 돼요
   1. 설정값                  ← 크기 · 개수 · 색 · 배경 · 재질 · 소리 종류는 여기서
   2. 게임 상태
   3. 효과음 (Web Audio 로 합성 — 외부 파일 없음)
   4. 3D 무대 (Three.js) — 배경 · 비닐 바닥 · 그림자 · 뾱뾱이
   5. 뾱뾱이 배치 (육각 격자, 화면 크기에 맞춰 자동 정렬)
   6. 터뜨리기 · 복구 · 콤보 · 골든 뾱뾱이
   7. 화면 효과 (터질 때 공기 링 · 비닐 조각 · 반짝임)
   8. 마우스 · 터치 (클릭 / 드래그 / 더블클릭)
   9. 버튼 · 설정 패널
   10. 통계 표시
   11. WEBCAM MODE — 손으로 터뜨리기 (MediaPipe 손 인식)
   12. 매 프레임 움직임
   13. 시작
   이 파일보다 먼저 Three.js r158 을 불러와야 해요. (game-bubblewrap.html)
   ============================================================= */


/* ---------- 0. 게임 결과 모으기 ----------
   모두 터뜨렸을 때(ALL POPPED)와 페이지를 떠날 때 불려요.
   result = { mode('classic'|'webcam'), popped(누적 터뜨린 수), bestCombo, handBestCombo(손동작 최고 콤보),
              golden(골든 터뜨린 수), total(현재 전체 수), use({ mouse, index, swipe, fist } 조작별 터뜨린 수) }
   지금은 다음 페이지에서 쓸 수 있게 잠시 보관만 해요. */
function onGameResult(result) {
  try { sessionStorage.setItem('nms:lastGame', JSON.stringify({ game: 'bubblewrap', at: Date.now(), ...result })); } catch (e) {}
}


(function () {
  'use strict';

  /* ---------- 1. 설정값 ---------- */
  const CFG = {
    MAX: 1400,                 // 한 화면에 놓을 수 있는 최대 개수 (성능 보호)
    GOLD_MAX: 48,              // 골든 뾱뾱이 최대 동시 개수
    GOLD_CHANCE: 0.018,        // 골든 뾱뾱이가 나올 확률 (1.8%)
    DOME_H: 0.62,              // 뾱뾱이 높이 (반지름 대비)
    SIZE: { min: 14, max: 48, pc: 28, mobile: 22 },          // 크기 슬라이더 (반지름 px)
    DENSITY: {                 // 개수 · 밀도: 뾱뾱이 사이 간격 (지름 대비)
      few:    { label: '적음',     gap: 0.95 },
      normal: { label: '보통',     gap: 0.42 },
      many:   { label: '많음',     gap: 0.16 },
      max:    { label: '매우 많음', gap: 0.05 }
    },
    BG: {                      // 배경 (이미지는 사용자가 올림)
      gray:  { label: '회색',  hex: '#C9C7CC' },
      black: { label: '검은색', hex: '#1B1920' },
      white: { label: '흰색',  hex: '#F7F6F3' }
    },
    MATERIAL: {                // 재질
      clear:  { label: '투명',   transmission: 1.0,  roughness: 0.05, tint: 0.10, thickness: 0.32, opacity: 1 },
      frost:  { label: '반투명', transmission: 0.62, roughness: 0.22, tint: 0.45, thickness: 0.6,  opacity: 1 },
      solid:  { label: '불투명', transmission: 0.0,  roughness: 0.26, tint: 1.0,  thickness: 0,    opacity: 1 }
    },
    COLOR: {                   // 색상
      none:     { label: '무색',   hex: '#FFFFFF' },
      pink:     { label: '분홍색', hex: '#FF8FBF' },
      blue:     { label: '파란색', hex: '#7DB7FF' },
      yellow:   { label: '노란색', hex: '#FFD84D' },
      lavender: { label: '보라색', hex: '#ACA0CC' }
    },
    SOUND: {                   // 터지는 소리 종류 (작은 뾱뾱이 / 큰 뾱뾱이 따로 고를 수 있어요)
      crisp: '톡 — 가볍고 경쾌하게',
      snap:  '딱 — 날카롭게',
      pong:  '퐁 — 동글동글하게',
      thump: '퍽 — 묵직하게'
    },
    REFILL_SEC: [5, 10, 20]    // AUTO REFILL 간격 (초)
  };
  const SAVE_KEY = 'nms:bubblewrap';   // 설정 기억 (이 브라우저에만 저장)


  /* ---------- 2. 게임 상태 ---------- */
  const isMobile = matchMedia('(max-width: 700px)').matches;
  const S = Object.assign({
    size: isMobile ? CFG.SIZE.mobile : CFG.SIZE.pc,
    density: 'normal',
    bg: 'gray',
    material: 'clear',
    color: 'none',
    volume: 0.7,
    sound: true,
    sndSmall: 'crisp',
    sndLarge: 'thump',
    golden: true,
    infinite: false,
    autoRefill: false,
    refillSec: 10
  }, loadSaved());
  if (S.bg === 'image') S.bg = 'gray';            // 올린 이미지는 저장하지 않아요

  const stat = {
    popped: 0, golden: 0, combo: 0, bestCombo: 0, lastPopT: -9, intact: 0,
    handCombo: 0, handBest: 0, lastHandT: -9,            // 손동작 콤보 (WEBCAM MODE)
    use: { mouse: 0, index: 0, swipe: 0, fist: 0 }       // 조작 방식별 터뜨린 수
  };
  let mode = 'classic';      // 'classic' (마우스 · 터치) / 'webcam' (손동작)
  let paused = false, pauseStart = 0;
  function gameResult() {
    return { mode, popped: stat.popped, bestCombo: stat.bestCombo, handBestCombo: stat.handBest, golden: stat.golden, total: G.n, use: Object.assign({}, stat.use) };
  }

  function loadSaved() {
    try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { return {}; }
  }
  function save() {
    const keep = {};
    ['size', 'density', 'bg', 'material', 'color', 'volume', 'sound', 'sndSmall', 'sndLarge', 'golden', 'infinite', 'autoRefill', 'refillSec']
      .forEach(k => { keep[k] = S[k]; });
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(keep)); } catch (e) {}
  }

  const $ = s => document.querySelector(s);
  const play = $('#bwPlay'), glCanvas = $('#bwGl'), fxCanvas = $('#bwFx');


  /* ---------- 3. 효과음 ---------- */
  const SND = { ctx: null, master: null, noise: null, last: 0, recent: [] };

  function ensureAudio() {
    try {
      if (!SND.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const c = SND.ctx = new AC();
        const comp = c.createDynamicsCompressor();          // 여러 개가 한꺼번에 터져도 소리가 찢어지지 않게
        comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 4;
        comp.attack.value = 0.002; comp.release.value = 0.12;
        SND.master = c.createGain();
        SND.master.connect(comp).connect(c.destination);
        const len = Math.floor(c.sampleRate * 0.25), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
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

  // 소리 재료: 잡음 한 토막 / 짧은 음
  function noiseBurst(t, dur, type, freq, q, gain) {
    const c = SND.ctx, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = SND.noise;
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.0015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(SND.master);
    src.start(t, Math.random() * 0.15); src.stop(t + dur + 0.02);
  }
  function tone(t, f0, f1, dur, gain, type) {
    const c = SND.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(SND.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  // 소리 종류별 만들기 — k: 크기에 따른 음 높이 (작을수록 높게), g: 세기
  const PRESETS = {
    crisp(t, k, g) { noiseBurst(t, 0.028, 'bandpass', 3400 * k, 1.1, 0.95 * g); tone(t, 1800 * k, 650 * k, 0.035, 0.22 * g, 'triangle'); },
    snap(t, k, g)  { noiseBurst(t, 0.014, 'highpass', 2600 * k, 0.7, 1.1 * g); tone(t, 3100 * k, 2300 * k, 0.009, 0.28 * g, 'square'); },
    pong(t, k, g)  { tone(t, 950 * k, 280 * k, 0.075, 0.55 * g, 'sine'); noiseBurst(t, 0.02, 'bandpass', 1600 * k, 1, 0.3 * g); },
    thump(t, k, g) { noiseBurst(t, 0.055, 'lowpass', 1500 * k, 0.8, 1.05 * g); tone(t, 200 * k, 70 * k, 0.09, 0.6 * g, 'sine'); }
  };
  // 크기 0(작음)~1(큼)
  function sizeT() { return (S.size - CFG.SIZE.min) / (CFG.SIZE.max - CFG.SIZE.min); }

  // 터지는 소리 — 연속으로 터져도 겹치지 않게 간격 · 개수 · 세기를 조절해요
  function playPop(gold) {
    if (!S.sound || !SND.ctx || SND.ctx.state !== 'running') return;
    const now = SND.ctx.currentTime;
    SND.recent = SND.recent.filter(x => now - x < 0.09);
    if (SND.recent.length >= 5) return;                         // 아주 짧은 사이에 너무 많으면 건너뛰기
    const t = Math.max(now + 0.002, SND.last + 0.014);           // 최소 14ms 간격
    if (t - now > 0.06) return;
    SND.last = t; SND.recent.push(t);
    const st = sizeT();
    const k = (1.28 - 0.55 * st) * (0.94 + Math.random() * 0.12);
    const g = (0.8 + Math.random() * 0.3) / Math.sqrt(1 + SND.recent.length * 0.5);
    PRESETS[st < 0.5 ? S.sndSmall : S.sndLarge](t, k, g);
    if (gold) chime(t + 0.03);
  }
  function chime(t) {
    [1046.5, 1318.5, 1568, 2093].forEach((f, i) => tone(t + i * 0.055, f, f * 0.995, 0.5, 0.16, 'sine'));
    noiseBurst(t, 0.35, 'highpass', 6000, 0.5, 0.12);
  }
  function whoosh() {   // 더블클릭으로 한꺼번에 터질 때
    if (!S.sound || !SND.ctx || SND.ctx.state !== 'running') return;
    noiseBurst(SND.ctx.currentTime + 0.005, 0.16, 'bandpass', 900, 0.6, 0.35);
  }


  /* ---------- 4. 3D 무대 ---------- */
  if (!window.THREE) {
    $('#bwFallback').hidden = false;
    return;
  }
  const T = THREE;
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas: glCanvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch (e) {
    console.error(e);
    $('#bwFallback').hidden = false;
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new T.Scene();
  const FOV = 24;
  const cam = new T.PerspectiveCamera(FOV, 1, 100, 20000);

  // 스튜디오 조명 환경 (비닐에 비치는 네모난 소프트박스 반사)
  (function buildEnv() {
    const env = new T.Scene();
    env.background = new T.Color(0x34323a);
    const box = (w, h, x, y, z, k) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(k, k, k), side: T.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
    };
    box(5, 3.4, -3.5, 4, 6, 5);      // 왼쪽 위 큰 소프트박스 (주 반사)
    box(1.6, 6, 6, 1, 3.5, 2.4);   // 오른쪽 세로 스트립
    box(2, 1.6, 0.5, 0.5, 9, 1.2); // 정면 위
    box(9, 1.2, 0, -6, 3, 1.4);    // 아래 반사판
    const pm = new T.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.02).texture;
    pm.dispose();
  })();
  scene.add(new T.HemisphereLight(0xffffff, 0x8a8794, 0.55));
  const key = new T.DirectionalLight(0xffffff, 1.25);
  scene.add(key, key.target);

  // 배경 판 (색 또는 올린 이미지) — 투명한 뾱뾱이 너머로 굴절되어 보여요
  const bgMat = new T.MeshBasicMaterial({ color: CFG.BG.gray.hex, toneMapped: false });
  const bgPlane = new T.Mesh(new T.PlaneGeometry(1, 1), bgMat);
  scene.add(bgPlane);
  let bgTexture = null, bgImageURL = null;

  // 비닐 바닥 (뾱뾱이 사이의 얇은 필름 광택)
  const sheetMat = new T.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, roughness: 0.22, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.15, depthWrite: false });
  const sheet = new T.Mesh(new T.PlaneGeometry(1, 1), sheetMat);
  scene.add(sheet);

  // 은은한 그림자 (오른쪽 아래로 살짝)
  const shadowTex = (function () {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 8, 64, 64, 62);
    gr.addColorStop(0, 'rgb(150,148,156)'); gr.addColorStop(0.55, 'rgb(205,203,209)'); gr.addColorStop(1, 'rgb(255,255,255)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  })();
  const shadowMat = new T.MeshBasicMaterial({ map: shadowTex, transparent: true, premultipliedAlpha: true, blending: T.MultiplyBlending, depthWrite: false, toneMapped: false });
  const shadows = new T.InstancedMesh(new T.PlaneGeometry(1, 1), shadowMat, CFG.MAX);
  shadows.frustumCulled = false;
  scene.add(shadows);

  // 뾱뾱이 모양: 반구 (꼭대기가 화면 쪽)
  function makeDomeGeo(cap) {
    const g = new T.SphereGeometry(1, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2);
    g.rotateX(Math.PI / 2);
    g.setAttribute('aPop', new T.InstancedBufferAttribute(new Float32Array(cap), 1));
    g.setAttribute('aPress', new T.InstancedBufferAttribute(new Float32Array(cap), 1));
    g.setAttribute('aSeed', new T.InstancedBufferAttribute(new Float32Array(cap), 1));
    return g;
  }
  // 눌림(aPress) · 터짐(aPop)을 그래픽카드에서 바로 모양으로 바꿔요
  function addPopShader(mat) {
    mat.onBeforeCompile = sh => {
      sh.vertexShader = 'attribute float aPop;\nattribute float aPress;\nattribute float aSeed;\n' + sh.vertexShader
        .replace('#include <beginnormal_vertex>', `
          float bwR = length(position.xy);
          float bwAng = atan(position.y, position.x);
          float bwP = aPop;
          float bwPress = aPress;
          float bwW = sin(bwAng * 7.0 + aSeed * 6.2831) * 0.5 + 0.5;
          float bwRing = sin(bwR * 15.0 + aSeed * 11.0);
          vec3 objectNormal = vec3(normal);
          objectNormal.z *= 1.0 + 0.6 * bwPress;
          objectNormal = normalize(objectNormal);
          vec2 bwTilt = vec2(cos(bwAng * 7.0 + aSeed * 6.2831), sin(bwAng * 5.0 + aSeed * 3.1)) * 0.6 * (1.0 - bwR * 0.5) + vec2(bwRing) * 0.18;
          vec3 bwFlatN = normalize(vec3(bwTilt + normal.xy * 0.3, 1.0));
          objectNormal = normalize(mix(objectNormal, bwFlatN, clamp(bwP, 0.0, 1.0)));`)
        .replace('#include <begin_vertex>', `
          vec3 transformed = vec3(position);
          transformed.z *= 1.0 - 0.38 * bwPress;
          transformed.xy *= 1.0 + 0.10 * bwPress * (1.0 - position.z);
          float bwFlat = 0.05 + 0.09 * bwW * (1.0 - bwR) + 0.035 * bwRing * (1.0 - bwR * bwR);
          vec3 bwPopped = vec3(position.xy * (1.04 + 0.03 * bwW), bwFlat * (1.0 - pow(bwR, 6.0)));
          transformed = mix(transformed, bwPopped, bwP);`);
    };
  }

  const bubbleMat = new T.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.05, transmission: 1, ior: 1.45, thickness: 8, clearcoat: 1, clearcoatRoughness: 0.04, specularIntensity: 1, envMapIntensity: 1.0, attenuationColor: new T.Color(0xffffff), attenuationDistance: 200 });
  addPopShader(bubbleMat);
  const goldMat = new T.MeshPhysicalMaterial({ color: 0xFFC53D, metalness: 0.85, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.5, emissive: new T.Color(0x5a3700), emissiveIntensity: 0.3, iridescence: 0.35, iridescenceIOR: 1.3 });
  addPopShader(goldMat);

  const domes = new T.InstancedMesh(makeDomeGeo(CFG.MAX), bubbleMat, CFG.MAX);
  const golds = new T.InstancedMesh(makeDomeGeo(CFG.GOLD_MAX), goldMat, CFG.GOLD_MAX);
  domes.frustumCulled = golds.frustumCulled = false;
  scene.add(domes, golds);

  // 재질 · 색 적용 (바꿔도 광택과 입체감은 그대로)
  function applyMaterial() {
    const M = CFG.MATERIAL[S.material], col = new T.Color(CFG.COLOR[S.color].hex);
    const white = new T.Color(0xffffff);
    const wasT = bubbleMat.transmission > 0, nowT = M.transmission > 0;
    bubbleMat.transmission = M.transmission;
    bubbleMat.roughness = M.roughness;
    bubbleMat.color.copy(white).lerp(col, M.tint);
    if (S.color === 'none' && S.material === 'solid') bubbleMat.color.set(0xF4F3F0);   // 무색 + 불투명 = 우윳빛 비닐
    bubbleMat.attenuationColor.copy(col);
    bubbleMat.attenuationDistance = S.color === 'none' ? 1e5 : S.size * 1.2;
    bubbleMat.thickness = S.size * M.thickness;
    bubbleMat.clearcoatRoughness = S.material === 'frost' ? 0.3 : 0.04;
    if (wasT !== nowT) bubbleMat.needsUpdate = true;
  }

  function applyBackground() {
    if (S.bg === 'image' && bgTexture) {
      bgMat.color.set(0xffffff);
      bgMat.map = bgTexture;
      fitCover();
    } else {
      bgMat.map = null;
      bgMat.color.set(CFG.BG[S.bg] ? CFG.BG[S.bg].hex : CFG.BG.gray.hex);
    }
    bgMat.needsUpdate = true;
    sheetMat.opacity = S.bg === 'black' ? 0.07 : 0.12;
    play.dataset.bg = S.bg;
  }
  // 이미지 비율을 지키면서 게임 화면을 꽉 채우기 (넘치는 부분은 가운데 기준으로 잘림)
  function fitCover() {
    if (!bgTexture) return;
    const img = bgTexture.image, ia = img.width / img.height, pa = view.W / view.H;
    bgTexture.repeat.set(1, 1); bgTexture.offset.set(0, 0);
    if (ia > pa) { bgTexture.repeat.x = pa / ia; bgTexture.offset.x = (1 - bgTexture.repeat.x) / 2; }
    else { bgTexture.repeat.y = ia / pa; bgTexture.offset.y = (1 - bgTexture.repeat.y) / 2; }
  }


  /* ---------- 5. 뾱뾱이 배치 ---------- */
  const N_ = CFG.MAX;
  const BX = new Float32Array(N_), BY = new Float32Array(N_);
  const STATE = new Uint8Array(N_);        // 0 볼록 · 1 터지는 중 · 2 터짐 · 3 다시 부푸는 중
  const AT = new Float32Array(N_);         // 애니메이션 진행 시간
  const POP = new Float32Array(N_), PRESS = new Float32Array(N_);
  const WOB = new Float32Array(N_), WOBT = new Float32Array(N_);
  const SEED = new Float32Array(N_);
  const EXT = new Float32Array(N_), EXTT = new Float32Array(N_);   // 손이 가까이 오거나 주먹을 쥘 때 살짝 눌리는 정도
  const extSet = new Set();
  const GOLD = new Int16Array(N_).fill(-1);
  const active = new Set();                // 지금 움직이는 뾱뾱이
  const freeGold = [];
  for (let i = CFG.GOLD_MAX - 1; i >= 0; i--) freeGold.push(i);
  const G = { n: 0, cols: 0, rows: 0, r: 20, px: 40, py: 34, x0: 0, y0: 0 };
  const view = { W: 1, H: 1 };
  const mtx = new T.Matrix4(), q = new T.Quaternion(), v3 = new T.Vector3(), sc3 = new T.Vector3(), ZERO = new T.Matrix4().makeScale(0, 0, 0);

  function setDomeMatrix(i) {
    const r = G.r, gs = GOLD[i];
    mtx.compose(v3.set(BX[i], BY[i], 3), q, sc3.set(r, r, r * CFG.DOME_H));
    if (gs >= 0) { golds.setMatrixAt(gs, mtx); domes.setMatrixAt(i, ZERO); }
    else domes.setMatrixAt(i, mtx);
  }
  function setGold(i, on) {
    if (on && GOLD[i] < 0) {
      if (!freeGold.length) return;
      GOLD[i] = freeGold.pop();
    } else if (!on && GOLD[i] >= 0) {
      golds.setMatrixAt(GOLD[i], ZERO);
      freeGold.push(GOLD[i]);
      GOLD[i] = -1;
    } else return;
    setDomeMatrix(i);
    writeAttr(i);
    domes.instanceMatrix.needsUpdate = golds.instanceMatrix.needsUpdate = true;
  }
  function rollGold(i) { setGold(i, S.golden && Math.random() < CFG.GOLD_CHANCE); }

  // keepStates: true = 크기 · 화면 변경 (터진 상태 유지) / false = 개수 변경 (새로 배치)
  function layout(keepStates) {
    const W = view.W, H = view.H;
    const r = S.size;
    let px = 2 * r * (1 + CFG.DENSITY[S.density].gap);
    const pad = Math.max(10, r * 0.35);
    let cols, rows, py;
    for (let k = 0; k < 20; k++) {
      py = px * 0.866;
      cols = Math.max(1, Math.floor((W - 2 * pad - 2 * r - px / 2) / px) + 1);
      rows = Math.max(1, Math.floor((H - 2 * pad - 2 * r) / py) + 1);
      if (cols * rows <= CFG.MAX) break;
      px *= Math.sqrt(cols * rows / CFG.MAX) * 1.01;            // 너무 많으면 간격을 넓혀서 최대 개수 지키기
    }
    const oldN = G.n, n = cols * rows;
    const bw = (cols - 1) * px + (rows > 1 ? px / 2 : 0) + 2 * r, bh = (rows - 1) * py + 2 * r;
    Object.assign(G, { n, cols, rows, r, px, py, x0: -bw / 2 + r, y0: bh / 2 - r });

    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / cols), col = i % cols;
      BX[i] = G.x0 + col * px + (row % 2 ? px / 2 : 0);
      BY[i] = G.y0 - row * py;
      if (!keepStates || i >= oldN) {
        STATE[i] = 0; POP[i] = 0; PRESS[i] = 0; WOB[i] = 0; SEED[i] = Math.random();
        if (GOLD[i] >= 0) setGold(i, false);
        rollGold(i);
      }
      if (STATE[i] === 1) { STATE[i] = 2; POP[i] = 1; PRESS[i] = 0; }   // 진행 중이던 애니메이션은 바로 마무리
      if (STATE[i] === 3) { STATE[i] = 0; POP[i] = 0; }
      setDomeMatrix(i);
      mtx.compose(v3.set(BX[i] + r * 0.2, BY[i] - r * 0.26, 1), q, sc3.set(r * 2.7, r * 2.7, 1));
      shadows.setMatrixAt(i, mtx);
    }
    for (let i = n; i < Math.max(oldN, n); i++) { if (GOLD[i] >= 0) setGold(i, false); }
    active.clear();
    pending.length = 0;
    for (const i of extSet) { EXT[i] = 0; EXTT[i] = 0; }
    extSet.clear();
    domes.count = n; shadows.count = n;
    domes.instanceMatrix.needsUpdate = golds.instanceMatrix.needsUpdate = shadows.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < n; i++) writeAttr(i);
    flushAttr();
    // 비닐 바닥은 뾱뾱이 묶음보다 조금 넓게
    sheet.scale.set(bw + r * 1.2, bh + r * 1.2, 1); sheet.position.set(0, 0, 2);
    stat.intact = 0;
    for (let i = 0; i < n; i++) if (STATE[i] === 0 || STATE[i] === 3) stat.intact++;
    applyMaterial();
    updateStats();
  }

  function writeAttr(i) {
    const gs = GOLD[i];
    const press = PRESS[i] + EXT[i] + (WOB[i] ? WOB[i] * Math.exp(-WOBT[i] * 9) * Math.sin(WOBT[i] * 46) : 0);
    const m = gs >= 0 ? golds : domes, j = gs >= 0 ? gs : i;
    m.geometry.attributes.aPop.array[j] = POP[i];
    m.geometry.attributes.aPress.array[j] = press;
    m.geometry.attributes.aSeed.array[j] = SEED[i];
    attrDirty = true;
  }
  let attrDirty = false;
  // 살짝 눌림 (WEBCAM MODE): 목표값을 정하면 부드럽게 따라가요
  function setExt(i, v) {
    if (STATE[i] !== 0) return;
    if (v > EXTT[i]) EXTT[i] = v;
    extSet.add(i);
  }
  function updateExt(dt) {
    const k = 1 - Math.exp(-dt * 16);
    for (const i of extSet) {
      if (STATE[i] !== 0) EXTT[i] = 0;
      EXT[i] += (EXTT[i] - EXT[i]) * k;
      if (EXTT[i] === 0 && Math.abs(EXT[i]) < 0.003) { EXT[i] = 0; extSet.delete(i); }
      EXTT[i] = 0;
      writeAttr(i);
    }
  }
  function flushAttr() {
    if (!attrDirty) return;
    for (const m of [domes, golds]) {
      m.geometry.attributes.aPop.needsUpdate = true;
      m.geometry.attributes.aPress.needsUpdate = true;
      m.geometry.attributes.aSeed.needsUpdate = true;
    }
    attrDirty = false;
  }

  // 화면 좌표(px) → 그 자리의 뾱뾱이 번호 (없으면 -1)
  // frac: 반지름의 몇 배 안쪽까지 '닿았다'고 볼지 (기본 1.01)
  function hitAt(sx, sy, frac) {
    const wx = sx - view.W / 2, wy = view.H / 2 - sy;
    const row0 = Math.round((G.y0 - wy) / G.py);
    const rr = G.r * (frac || 1.01);
    let best = -1, bd = rr * rr;
    for (let row = row0 - 1; row <= row0 + 1; row++) {
      if (row < 0 || row >= G.rows) continue;
      const off = row % 2 ? G.px / 2 : 0, col0 = Math.round((wx - G.x0 - off) / G.px);
      for (let col = col0 - 1; col <= col0 + 1; col++) {
        if (col < 0 || col >= G.cols) continue;
        const i = row * G.cols + col, dx = BX[i] - wx, dy = BY[i] - wy, d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = i; }
      }
    }
    return best;
  }
  const toScreen = i => ({ x: BX[i] + view.W / 2, y: view.H / 2 - BY[i] });
  // 화면 좌표 (sx, sy) 에서 rad px 안에 있는 뾱뾱이마다 fn(번호, 거리)
  function eachNear(sx, sy, rad, fn) {
    if (!G.n) return;
    const wx = sx - view.W / 2, wy = view.H / 2 - sy;
    const r0 = Math.max(0, Math.floor((G.y0 - wy - rad) / G.py)), r1 = Math.min(G.rows - 1, Math.ceil((G.y0 - wy + rad) / G.py));
    for (let row = r0; row <= r1; row++) {
      const off = row % 2 ? G.px / 2 : 0;
      const c0 = Math.max(0, Math.floor((wx - rad - G.x0 - off) / G.px)), c1 = Math.min(G.cols - 1, Math.ceil((wx + rad - G.x0 - off) / G.px));
      for (let col = c0; col <= c1; col++) {
        const i = row * G.cols + col, d = Math.hypot(BX[i] - wx, BY[i] - wy);
        if (d <= rad) fn(i, d);
      }
    }
  }


  /* ---------- 6. 터뜨리기 · 복구 · 콤보 · 골든 ---------- */
  const pending = [];          // 예약된 일 { at(ms), fn }
  const POP_DUR = 0.15, PRESS_DUR = 0.05, REFILL_DUR = 0.42;

  // src: 'mouse' | 'index' | 'swipe' | 'fist'  ·  power: 효과 세기 (빠르게 쓸수록 커져요)
  function pop(i, quiet, src, power) {
    src = src || 'mouse'; power = power || 1;
    if (i < 0 || i >= G.n) return false;
    if (!(STATE[i] === 0 || (STATE[i] === 3 && POP[i] < 0.35))) return false;   // 이미 터진 건 다시 안 터짐 (소리 · 점수 중복 없음)
    STATE[i] = 1; AT[i] = 0; active.add(i);
    stat.intact--; stat.popped++;
    const gold = GOLD[i] >= 0;
    if (gold) stat.golden++;
    // 콤보: 0.55초 안에 이어서 터뜨리면 이어져요
    const now = performance.now() / 1000;
    stat.combo = now - stat.lastPopT < 0.55 ? stat.combo + 1 : 1;
    stat.lastPopT = now;
    if (stat.combo > stat.bestCombo) stat.bestCombo = stat.combo;
    stat.use[src]++;
    let combo = stat.combo;
    if (src !== 'mouse') {                       // 손동작 콤보는 따로 세요
      stat.handCombo = now - stat.lastHandT < 0.55 ? stat.handCombo + 1 : 1;
      stat.lastHandT = now;
      if (stat.handCombo > stat.handBest) stat.handBest = stat.handCombo;
      combo = stat.handCombo;
    }
    if (!quiet) playPop(gold);
    const p = toScreen(i);
    fxPop(p.x, p.y, G.r, gold, power);
    if (combo >= 3) showCombo(p.x, p.y, combo);
    // 주변 뾱뾱이가 살짝 출렁여요
    const reach = G.px * 1.6;
    for (let row = -2; row <= 2; row++) for (let col = -2; col <= 2; col++) {
      const j = i + row * G.cols + col;
      if (j < 0 || j >= G.n || j === i || STATE[j] !== 0) continue;
      const d = Math.hypot(BX[j] - BX[i], BY[j] - BY[i]);
      if (d < reach) { WOB[j] = Math.min(0.5, 0.32 * power) * (1 - d / reach); WOBT[j] = 0; active.add(j); }
    }
    if (S.infinite) schedule(900 + Math.random() * 500, () => refill(i));
    updateStats();
    if (stat.intact === 0 && !S.infinite) schedule(260, allPopped);
    return true;
  }

  function refill(i) {
    if (i >= G.n || STATE[i] !== 2) return;
    STATE[i] = 3; AT[i] = 0; active.add(i);
    stat.intact++;
    if (GOLD[i] >= 0) setGold(i, false);
    rollGold(i);
    updateStats();
  }
  // 전체 복구: 가운데(또는 지정한 곳)에서 물결처럼 퍼지며 부풀어요
  function refillAll(cx, cy) {
    if (cx == null) { cx = 0; cy = 0; }
    for (let i = 0; i < G.n; i++) {
      if (STATE[i] !== 2 && STATE[i] !== 1) continue;
      const d = Math.hypot(BX[i] - cx, BY[i] - cy);
      schedule(d / 1.4, () => {
        if (STATE[i] === 1) { STATE[i] = 2; POP[i] = 1; PRESS[i] = 0; }
        refill(i);
      });
    }
  }
  function schedule(ms, fn) { pending.push({ at: performance.now() + ms, fn }); }

  // 더블클릭: 주변 여러 개를 동시에 (가운데부터 빠르게 퍼지며)
  function areaBurst(sx, sy) {
    const wx = sx - view.W / 2, wy = view.H / 2 - sy;
    const R = Math.max(G.px * 2.6, 90);
    let count = 0;
    for (let i = 0; i < G.n; i++) {
      const d = Math.hypot(BX[i] - wx, BY[i] - wy);
      if (d > R || STATE[i] !== 0) continue;
      count++;
      const loud = count <= 6;                  // 소리는 앞의 몇 개만 (겹침 방지)
      schedule(d * 0.9, () => pop(i, !loud));
    }
    if (count) { whoosh(); fxRing(sx, sy, R, 'rgba(255,255,255,0.8)', 0.32, 3); }
  }

  function allPopped() {
    if (stat.intact !== 0 || S.infinite) return;
    const box = $('#bwClear');
    box.hidden = false;
    box.classList.remove('is-on'); void box.offsetWidth; box.classList.add('is-on');
    for (let k = 0; k < 4; k++) schedule(k * 140, () => fxRing(view.W / 2, view.H / 2, Math.min(view.W, view.H) * (0.25 + k * 0.1), 'rgba(189,241,98,0.9)', 0.5, 4));
    onGameResult(gameResult());
    setTimeout(() => { box.hidden = true; }, 1900);
  }

  function animate(dt) {
    for (const i of active) {
      AT[i] += dt;
      if (WOB[i]) { WOBT[i] += dt; if (WOBT[i] > 0.45) WOB[i] = 0; }
      const t = AT[i];
      if (STATE[i] === 1) {                       // 꾹 눌렸다가 → 납작하게 터짐
        if (t < PRESS_DUR) { PRESS[i] = easeOut(t / PRESS_DUR); POP[i] = 0; }
        else {
          const k = Math.min(1, (t - PRESS_DUR) / (POP_DUR - PRESS_DUR));
          POP[i] = easeOut(k); PRESS[i] = 1 - k;
          if (k >= 1) { STATE[i] = 2; POP[i] = 1; PRESS[i] = 0; }
        }
      } else if (STATE[i] === 3) {                // 다시 볼록하게 (살짝 튕기며)
        const k = Math.min(1, t / REFILL_DUR);
        POP[i] = 1 - easeOutBack(k);
        if (k >= 1) { STATE[i] = 0; POP[i] = 0; }
      }
      writeAttr(i);
      if ((STATE[i] === 0 || STATE[i] === 2) && !WOB[i]) active.delete(i);
    }
  }
  const easeOut = k => 1 - Math.pow(1 - k, 3);
  const easeOutBack = k => { const c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };


  /* ---------- 7. 화면 효과 ---------- */
  const fx = fxCanvas.getContext('2d');
  const parts = [], rings = [];
  function fxRing(x, y, r, color, life, w) { rings.push({ x, y, r, color, life, max: life, w }); }
  function fxPop(x, y, r, gold, power) {
    power = power || 1;
    fxRing(x, y, r * 0.9 * (1 + 0.3 * (power - 1)), gold ? 'rgba(255,214,90,0.95)' : 'rgba(255,255,255,0.85)', 0.2 + 0.06 * (power - 1), 2.2 * power);
    const n = gold ? 22 : Math.round(6 * power);
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, sp = ((gold ? 160 : 90) + Math.random() * (gold ? 220 : 120)) * (0.75 + 0.25 * power);
      parts.push({
        x: x + Math.cos(a) * r * 0.5, y: y + Math.sin(a) * r * 0.5,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
        life: 0.35 + Math.random() * 0.3, max: 0.65, s: gold ? 2 + Math.random() * 3 : 1.2 + Math.random() * 1.6,
        kind: gold ? (k % 3 ? 'star' : 'dot') : 'shard', rot: Math.random() * 6, gold
      });
    }
    if (gold) floatText(x, y - r, 'GOLDEN!');
  }
  function floatText(x, y, text) {
    const el = document.createElement('span');
    el.className = 'bw__float';
    el.textContent = text;
    el.style.left = x + 'px'; el.style.top = y + 'px';
    play.appendChild(el);
    setTimeout(() => el.remove(), 900);
  }
  let goldTwinkle = 0;
  function drawFx(dt) {
    const c = fx;
    c.clearRect(0, 0, view.W, view.H);
    // 골든 뾱뾱이 반짝임
    goldTwinkle -= dt;
    if (goldTwinkle <= 0 && S.golden) {
      goldTwinkle = 0.25;
      for (let i = 0; i < G.n; i++) if (GOLD[i] >= 0 && STATE[i] === 0 && Math.random() < 0.5) {
        const p = toScreen(i);
        parts.push({ x: p.x - G.r * 0.35 + Math.random() * G.r * 0.3, y: p.y - G.r * 0.4 + Math.random() * G.r * 0.3, vx: 0, vy: -8, life: 0.5, max: 0.5, s: 2.2 + G.r * 0.06, kind: 'star', rot: 0, gold: true });
      }
    }
    for (let k = rings.length - 1; k >= 0; k--) {
      const g = rings[k]; g.life -= dt;
      if (g.life <= 0) { rings.splice(k, 1); continue; }
      const p = 1 - g.life / g.max;
      c.globalAlpha = 1 - p; c.strokeStyle = g.color; c.lineWidth = g.w * (1 - p) + 0.5;
      c.beginPath(); c.arc(g.x, g.y, g.r * (1 + p * 0.7), 0, Math.PI * 2); c.stroke();
    }
    for (let k = parts.length - 1; k >= 0; k--) {
      const p = parts[k]; p.life -= dt;
      if (p.life <= 0) { parts[k] = parts[parts.length - 1]; parts.pop(); continue; }
      p.vx *= Math.exp(-dt * 5); p.vy = p.vy * Math.exp(-dt * 5) + 60 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 6;
      const a = Math.min(1, p.life / p.max * 1.6);
      c.globalAlpha = a;
      if (p.kind === 'star') {
        c.fillStyle = '#FFE58A';
        const s = p.s * (0.6 + a * 0.6);
        c.beginPath();
        c.moveTo(p.x, p.y - s * 2); c.quadraticCurveTo(p.x, p.y, p.x + s * 2, p.y); c.quadraticCurveTo(p.x, p.y, p.x, p.y + s * 2);
        c.quadraticCurveTo(p.x, p.y, p.x - s * 2, p.y); c.quadraticCurveTo(p.x, p.y, p.x, p.y - s * 2); c.fill();
      } else if (p.kind === 'shard') {
        c.strokeStyle = S.bg === 'white' || S.bg === 'gray' ? 'rgba(90,86,100,0.55)' : 'rgba(255,255,255,0.75)';
        c.lineWidth = 1.2;
        c.beginPath();
        c.moveTo(p.x - Math.cos(p.rot) * p.s * 2, p.y - Math.sin(p.rot) * p.s * 2);
        c.lineTo(p.x + Math.cos(p.rot) * p.s * 2, p.y + Math.sin(p.rot) * p.s * 2);
        c.stroke();
      } else if (p.kind === 'spark') {
        c.fillStyle = p.color;
        c.beginPath(); c.arc(p.x, p.y, p.s * a, 0, Math.PI * 2); c.fill();
      } else {
        c.fillStyle = '#FFD24A';
        c.beginPath(); c.arc(p.x, p.y, p.s, 0, Math.PI * 2); c.fill();
      }
    }
    c.globalAlpha = 1;
    camDraw(c, performance.now());
  }

  // 콤보 표시
  const comboEl = $('#bwCombo');
  let comboTimer = 0;
  function showCombo(x, y, n) {
    comboEl.textContent = 'COMBO ×' + n;
    comboEl.style.left = Math.min(view.W - 80, Math.max(80, x)) + 'px';
    comboEl.style.top = Math.max(30, y - G.r - 18) + 'px';
    comboEl.classList.remove('is-bump'); void comboEl.offsetWidth; comboEl.classList.add('is-bump');
    comboEl.hidden = false;
    clearTimeout(comboTimer);
    comboTimer = setTimeout(() => { comboEl.hidden = true; }, 700);
  }


  /* ---------- 8. 마우스 · 터치 ----------
     · 누르면: 그 자리 뾱뾱이가 눌렸다가 터져요
     · 누른 채 움직이면: 지나간 길의 뾱뾱이가 연달아 터져요
     · 빠르게 두 번 누르면(더블클릭 · 더블탭): 주변 여러 개가 한꺼번에 터져요
     세 가지를 한 곳(pointerdown)에서 구분해서 서로 부딪히지 않아요. */
  let drag = null, lastTap = null;
  function local(e) { const r = glCanvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function popSegment(a, b) {
    const d = Math.hypot(b.x - a.x, b.y - a.y), step = Math.max(3, G.r * 0.45), n = Math.ceil(d / step);
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      pop(hitAt(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t));
    }
  }
  glCanvas.addEventListener('pointerdown', e => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    if (paused) return;
    ensureAudio();
    closePanel();
    try { glCanvas.setPointerCapture(e.pointerId); } catch (err) {}
    const p = local(e), now = performance.now();
    if (lastTap && now - lastTap.t < 320 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 30) {
      lastTap = null;
      areaBurst(p.x, p.y);
    } else {
      lastTap = { t: now, x: p.x, y: p.y };
    }
    pop(hitAt(p.x, p.y));
    drag = p;
  });
  glCanvas.addEventListener('pointermove', e => {
    if (!drag || paused) return;
    const p = local(e);
    popSegment(drag, p);
    drag = p;
  });
  const endDrag = () => { drag = null; };
  glCanvas.addEventListener('pointerup', endDrag);
  glCanvas.addEventListener('pointercancel', endDrag);
  glCanvas.addEventListener('contextmenu', e => e.preventDefault());
  glCanvas.addEventListener('dblclick', e => e.preventDefault());   // 브라우저 기본 더블클릭(글자 선택 등) 막기


  /* ---------- 9. 버튼 · 설정 패널 ---------- */
  const panel = $('#bwPanel'), panelBtn = $('#btnPanel');
  function openPanel() { panel.hidden = false; panelBtn.setAttribute('aria-expanded', 'true'); }
  function closePanel() { panel.hidden = true; panelBtn.setAttribute('aria-expanded', 'false'); }
  panelBtn.addEventListener('click', () => (panel.hidden ? openPanel() : closePanel()));
  $('#bwPanelClose').addEventListener('click', closePanel);

  // 상단 버튼
  $('#btnReset').addEventListener('click', () => { ensureAudio(); stat.combo = 0; refillAll(); });
  const toggle = (id, key, after) => {
    const b = $(id);
    const sync = () => b.setAttribute('aria-pressed', S[key] ? 'true' : 'false');
    b.addEventListener('click', () => { ensureAudio(); S[key] = !S[key]; sync(); save(); if (after) after(); });
    sync();
    return sync;
  };
  const syncRefillBtn = toggle('#btnRefill', 'autoRefill', () => { refillTimer = S.refillSec; updateRefillLabel(); });
  toggle('#btnInfinite', 'infinite', () => { if (S.infinite) for (let i = 0; i < G.n; i++) if (STATE[i] === 2) schedule(200 + Math.random() * 600, () => refill(i)); });
  toggle('#btnGolden', 'golden', () => {
    for (let i = 0; i < G.n; i++) {
      if (!S.golden && GOLD[i] >= 0) setGold(i, false);
      else if (S.golden && STATE[i] === 0 && GOLD[i] < 0 && Math.random() < CFG.GOLD_CHANCE) setGold(i, true);
    }
  });
  const soundBtn = $('#btnSound');
  const syncSound = () => { soundBtn.setAttribute('aria-pressed', S.sound ? 'true' : 'false'); soundBtn.textContent = S.sound ? 'SOUND ON' : 'SOUND OFF'; };
  soundBtn.addEventListener('click', () => { ensureAudio(); S.sound = !S.sound; syncSound(); applyVolume(); save(); });
  syncSound();

  // AUTO REFILL 남은 시간 표시
  let refillTimer = S.refillSec;
  function updateRefillLabel() {
    $('#btnRefill').textContent = S.autoRefill ? 'AUTO REFILL · ' + Math.ceil(refillTimer) + 's' : 'AUTO REFILL';
  }
  updateRefillLabel();

  // 패널: 크기
  const sizeIn = $('#bwSize'), sizeOut = $('#bwSizeOut');
  sizeIn.min = CFG.SIZE.min; sizeIn.max = CFG.SIZE.max; sizeIn.value = S.size;
  sizeOut.textContent = S.size + 'px';
  let sizeRaf = 0;
  sizeIn.addEventListener('input', () => {
    S.size = +sizeIn.value; sizeOut.textContent = S.size + 'px';
    cancelAnimationFrame(sizeRaf);
    sizeRaf = requestAnimationFrame(() => { layout(true); save(); });
  });

  // 패널: 버튼 묶음 (하나만 고르는 것들)
  function segmented(id, key, items, onPick) {
    const box = $(id);
    box.innerHTML = Object.keys(items).map(k => {
      const it = items[k];
      const sw = it.hex ? ' style="--sw:' + it.hex + '"' : '';
      return '<button type="button" role="radio" data-v="' + k + '"' + sw + '>' + (it.hex ? '<i></i>' : '') + escapeHTML(it.label) + '</button>';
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
  segmented('#bwDensity', 'density', CFG.DENSITY, () => layout(false));
  segmented('#bwMaterial', 'material', CFG.MATERIAL, applyMaterial);
  segmented('#bwColor', 'color', CFG.COLOR, applyMaterial);
  const syncBg = segmented('#bwBg', 'bg', CFG.BG, applyBackground);

  // 패널: 배경 이미지 올리기 (이 브라우저 안에서만 쓰고, 어디에도 올라가지 않아요)
  const fileIn = $('#bwBgFile'), imgBtn = $('#bwBgImage');
  fileIn.addEventListener('change', () => {
    const f = fileIn.files && fileIn.files[0];
    if (!f || !/^image\//.test(f.type)) return;
    const url = URL.createObjectURL(f), img = new Image();
    img.onload = () => {
      if (bgTexture) bgTexture.dispose();
      if (bgImageURL) URL.revokeObjectURL(bgImageURL);
      bgImageURL = url;
      bgTexture = new T.Texture(img);
      bgTexture.colorSpace = T.SRGBColorSpace;
      bgTexture.needsUpdate = true;
      S.bg = 'image';
      syncBg(); imgBtn.setAttribute('aria-checked', 'true');
      applyBackground();
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
    fileIn.value = '';
  });
  $('#bwBg').addEventListener('click', () => imgBtn.setAttribute('aria-checked', 'false'));
  imgBtn.addEventListener('click', () => {
    if (bgTexture) { S.bg = 'image'; syncBg(); imgBtn.setAttribute('aria-checked', 'true'); applyBackground(); }
    fileIn.click();
  });

  // 패널: 소리
  const volIn = $('#bwVolume'), volOut = $('#bwVolumeOut');
  volIn.value = Math.round(S.volume * 100); volOut.textContent = volIn.value + '%';
  volIn.addEventListener('input', () => { S.volume = volIn.value / 100; volOut.textContent = volIn.value + '%'; applyVolume(); });
  volIn.addEventListener('change', save);
  function fillSelect(id, key) {
    const sel = $(id);
    sel.innerHTML = Object.keys(CFG.SOUND).map(k => '<option value="' + k + '">' + escapeHTML(CFG.SOUND[k]) + '</option>').join('');
    sel.value = S[key];
    sel.addEventListener('change', () => {
      S[key] = sel.value; save();
      // 고른 소리 미리 듣기
      ensureAudio();
      if (SND.ctx && S.sound) setTimeout(() => PRESETS[sel.value](SND.ctx.currentTime + 0.01, key === 'sndSmall' ? 1.2 : 0.75, 0.9), 30);
    });
  }
  fillSelect('#bwSndSmall', 'sndSmall');
  fillSelect('#bwSndLarge', 'sndLarge');

  // 패널: 자동 복구 간격
  const refSel = $('#bwRefillSec');
  refSel.innerHTML = CFG.REFILL_SEC.map(s => '<option value="' + s + '">' + s + '초마다</option>').join('');
  refSel.value = S.refillSec;
  refSel.addEventListener('change', () => { S.refillSec = +refSel.value; refillTimer = S.refillSec; updateRefillLabel(); save(); });


  /* ---------- 10. 통계 표시 ---------- */
  function updateStats() {
    $('#stPopped').textContent = stat.popped;
    $('#stLeft').textContent = Math.max(0, stat.intact);
    $('#stRatio').textContent = (G.n ? Math.round((G.n - stat.intact) / G.n * 100) : 0) + '%';
    const cam = mode === 'webcam';
    $('#stCombo').textContent = cam ? stat.handBest : stat.bestCombo;
    $('#stComboLabel').textContent = cam ? '손 최고 콤보' : '최고 콤보';
    $('#stMethodLi').hidden = !cam;
    if (cam) {
      const u = stat.use;
      let best = null;
      ['index', 'swipe', 'fist'].forEach(k => { if (u[k] > 0 && (!best || u[k] > u[best])) best = k; });
      $('#stMethod').textContent = best ? best.toUpperCase() : '—';
    }
  }


  /* ---------- 11. WEBCAM MODE — 손으로 터뜨리기 ----------
     11-1 설정값
     11-2 화면 요소 · 상태
     11-3 카메라 켜기 · 끄기 (권한 요청)
     11-4 손 인식 프로그램 불러오기 (MediaPipe Hand Landmarker — 이 브라우저 안에서만 분석)
     11-5 좌표 바꾸기: 웹캠(좌우 반전) → 게임 화면
     11-6 손 추적 · 떨림 보정
     11-7 손동작 판정: ① INDEX POP ② SWIPE POP ③ FIST POP
     11-8 매 프레임: 커서 따라가기 · 가까운 뾱뾱이 반응 · 주먹 움츠림
     11-9 그리기: 커서 · 잔상 · 미리보기 화면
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
    INDEX_IN: 0.8,        // 검지 끝이 뾱뾱이 반지름의 80% 안쪽에 들어오면 톡 (가장자리 떨림 방지)
    INDEX_MOVE: 0.25,     // 다음 뾱뾱이를 터뜨리려면 반지름 × 0.25 이상 움직여야 해요 (손떨림 방지)
    JITTER_PX: 0.8,       // 이보다 작은 움직임은 '움직임'으로 치지 않아요
    HOVER: 1.9,           // 검지가 이 거리(반지름 배수) 안이면 뾱뾱이가 살짝 반응
    PRESS_DROP: 0.2,      // 검지가 화면 쪽으로 콕 → 보이는 검지 길이가 20% 이상 짧아지면 '누르기'
    PRESS_MS: 200,
    PRESS_COOL: 350,
    SWIPE_SPEED: 0.8,     // 손바닥 속도가 (화면 짧은 변 × 0.8)/초 를 넘으면 쓸기
    FIST_COOL: 1100,      // 주먹 펀치 쿨다운 (ms)
    FIST_MIN_HOLD: 180,   // 이 시간 이상 쥐고 있어야 발동
    FIST_CHARGE: 700      // 꽉 쥐는 데 걸리는 시간 (움츠림 최대)
  };
  // 손 마디 연결선 (미리보기에 손 모양을 그릴 때)
  const HAND_LINKS = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];

  /* 11-2 화면 요소 · 상태 */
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
    playing: false,                 // 게임 시작 버튼을 눌렀는지
    lastVT: -1, lastDetect: 0, vw: 640, vh: 480,
    hands: [], count: 0, lastSeen: 0, onSince: 0,
    trail: [], stroke: 0, pipHidden: false
  };
  const handActive = () => mode === 'webcam' && CAM.playing && !paused;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  /* 11-3 카메라 켜기 · 끄기 */
  async function startCamera() {
    if (CAM.on || CAM.starting) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCamText('사용 불가', '이 브라우저에서는 카메라를 쓸 수 없어요. 최신 크롬·사파리·엣지에서 https 주소로 열어 주세요.');
      return;
    }
    CAM.starting = true;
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
    CAM.stream = null; CAM.on = false; CAM.hands = []; CAM.count = 0; CAM.trail = [];
    if (camEl.video) camEl.video.srcObject = null;
    clearOverlay();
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

  /* 11-5 좌표 바꾸기 — 웹캠 영상을 게임 화면에 꽉 채워 거울처럼 겹쳤다고 보고 계산해요 */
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
  // 게임 화면 좌표 → 미리보기 화면 비율(0~1) (미리보기에 게임 영역 네모를 그릴 때)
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
      ftx: OneEuro(1.4, 0.008), fty: OneEuro(1.4, 0.008), fpx: OneEuro(1.2, 0.01), fpy: OneEuro(1.2, 0.01),
      tip: null, prevTip: null, palm: null, prevPalm: null, disp: null, wrist: null,
      seenT: 0, lastT: 0, alpha: 0, size: 60, speed: 0,
      lastHit: -1, moved: 0, swiping: false, stroke: 0, pose: 'open',
      fist: false, fistN: 0, openN: 0, charge: null, lastFist: -1e9, cool: 0,
      lenHist: [], pressT: -1e9, pulse: 0
    };
  }
  function handleHands(list, now) {
    const pts = list.map(lms => lms.map(mapToPlay));
    const used = new Set(), far = Math.hypot(view.W, view.H) * 0.3;
    pts.forEach(P => {
      // 직전 프레임의 손 중 손목이 가장 가까운 손과 이어요 (양손이 바뀌지 않게)
      let best = null, bd = far;
      CAM.hands.forEach(h => {
        if (used.has(h) || !h.wrist) return;
        const d = dist(h.wrist, P[0]);
        if (d < bd) { bd = d; best = h; }
      });
      if (!best) {
        if (CAM.hands.filter(h => !used.has(h)).length >= 2) return;
        best = newHand(); CAM.hands.push(best);
      }
      used.add(best);
      updateHand(best, P, now);
    });
    CAM.count = pts.length;
    if (pts.length) CAM.lastSeen = now;
    drawPreview(list);
    updateHandStatus(now);
  }
  function updateHand(h, P, now) {
    const first = h.tip === null || now - h.seenT > CAMCFG.LOST_MS;
    if (first) Object.assign(h, newHand());          // 다시 나타난 손은 새로 시작 (보정값 초기화)
    const dtS = first ? 0 : Math.max(0.001, (now - h.lastT) / 1000);
    h.lastT = now; h.seenT = now; h.wrist = P[0];
    h.size = Math.max(20, dist(P[0], P[9]));
    let pa = { x: 0, y: 0 };
    [0, 5, 9, 13, 17].forEach(j => { pa.x += P[j].x / 5; pa.y += P[j].y / 5; });
    const tip = { x: h.ftx(P[8].x, now), y: h.fty(P[8].y, now) };
    const palm = { x: h.fpx(pa.x, now), y: h.fpy(pa.y, now) };
    h.prevTip = first ? tip : h.tip; h.prevPalm = first ? palm : h.palm;
    h.tip = tip; h.palm = palm;
    if (first) h.disp = { x: tip.x, y: tip.y };
    if (!first) h.speed += (dist(palm, h.prevPalm) / dtS - h.speed) * 0.5;

    // 손가락이 펴졌는지: (손끝~손목) ÷ (손가락 뿌리~손목). 펴면 약 1.8 이상, 접으면 1 근처
    const ratio = (t, m) => dist(P[t], P[0]) / Math.max(1, dist(P[m], P[0]));
    const rI = ratio(8, 5), rest = [ratio(12, 9), ratio(16, 13), ratio(20, 17)];
    const all = [rI].concat(rest);
    const curled = all.filter(r => r < 1.25).length, ext = all.filter(r => r > 1.55).length;
    h.fistN = (curled >= 4 || (curled >= 3 && rI < 1.4)) ? h.fistN + 1 : 0;
    h.openN = ext >= 3 ? h.openN + 1 : 0;
    h.pose = h.fist ? 'fist' : (rI > 1.5 && rest.filter(r => r < 1.3).length >= 2 ? 'point' : (ext >= 3 ? 'open' : 'mid'));
    // '누르기' 판정용: 보이는 검지 길이 (손 크기 대비) 기록
    h.lenHist.push({ t: now, len: dist(P[8], P[5]) / h.size });
    while (h.lenHist.length && now - h.lenHist[0].t > CAMCFG.PRESS_MS) h.lenHist.shift();

    if (first || !handActive()) {
      // 처음 나타난 자리나 게임이 멈춘 동안에는 터뜨리지 않아요
      h.lastHit = hitAt(tip.x, tip.y, CAMCFG.INDEX_IN); h.moved = 0;
      if (!handActive()) { h.charge = null; h.fist = h.fistN >= 3; h.swiping = false; }
      return;
    }
    gesture(h, now, rI);
  }

  /* 11-7 손동작 판정 */
  const fistRadius = h => Math.max(G.px * 2.2, h.size * 1.4);
  function gesture(h, now, rI) {
    // ③ FIST POP — 쥐면 모으고, 펴는 순간 펑
    if (!h.fist && h.fistN >= 3) {
      h.fist = true; h.swiping = false; h.lastHit = -1;
      if (now - h.lastFist >= CAMCFG.FIST_COOL) h.charge = { t0: now };
      else { h.charge = null; h.cool = 1; }                 // 쿨다운 중이면 이번 주먹은 무시
      return;
    }
    if (h.fist) {
      if (h.openN < 2) return;
      h.fist = false;
      if (h.charge && now - h.charge.t0 >= CAMCFG.FIST_MIN_HOLD) {
        const k = Math.min(1, (now - h.charge.t0) / CAMCFG.FIST_CHARGE);
        fistBurst(h.palm.x, h.palm.y, fistRadius(h) * (0.85 + 0.3 * k), k);
        h.lastFist = now;
      }
      h.charge = null;
      h.lastHit = hitAt(h.tip.x, h.tip.y, CAMCFG.INDEX_IN); h.moved = 0;
      return;
    }

    // ② SWIPE POP — 손바닥을 빠르게 쓸기 (속도가 빠를수록 효과가 커져요)
    const thr = CAMCFG.SWIPE_SPEED * Math.min(view.W, view.H);
    if (!h.swiping && h.speed > thr && h.pose !== 'point') { h.swiping = true; h.stroke = ++CAM.stroke; }
    else if (h.swiping && h.speed < thr * 0.6) h.swiping = false;
    if (h.swiping) {
      const power = Math.min(2.6, h.speed / thr);
      const rad = Math.max(G.r * 1.15, h.size * 0.5);
      const a = h.prevPalm, b = h.palm, n = Math.max(1, Math.ceil(dist(a, b) / (rad * 0.5)));
      for (let k = 1; k <= n; k++) {
        const x = a.x + (b.x - a.x) * k / n, y = a.y + (b.y - a.y) * k / n;
        eachNear(x, y, rad, i => pop(i, false, 'swipe', power));
      }
      CAM.trail.push({ x: b.x, y: b.y, t: now, w: rad * 1.3, stroke: h.stroke });
      for (let k = 0; k < Math.round(2 * power); k++) {
        parts.push({ x: b.x + (Math.random() - 0.5) * rad, y: b.y + (Math.random() - 0.5) * rad, vx: (b.x - a.x) * 2 + (Math.random() - 0.5) * 120, vy: (b.y - a.y) * 2 + (Math.random() - 0.5) * 120,
          life: 0.4, max: 0.4, s: 1.5 + Math.random() * 2, kind: 'spark', color: trailColor(1), rot: 0 });
      }
      h.lastHit = -1; h.moved = 0;
      return;
    }

    // ① INDEX POP — 검지로 콕
    // 누르는 동작: 검지를 화면 쪽으로 내밀면 보이는 검지 길이가 짧아져요 → 조금 넓게 확실한 판정
    if (rI > 1.3 && now - h.pressT > CAMCFG.PRESS_COOL && h.lenHist.length > 2) {
      const maxLen = Math.max.apply(null, h.lenHist.map(o => o.len)), cur = h.lenHist[h.lenHist.length - 1].len;
      if (maxLen > 0.35 && (maxLen - cur) / maxLen > CAMCFG.PRESS_DROP && h.speed < thr * 0.35) {
        h.pressT = now; h.pulse = 1;
        const i = hitAt(h.tip.x, h.tip.y, 1.35);
        if (i >= 0 && pop(i, false, 'index', 1.6)) { h.lastHit = i; h.moved = 0; }
      }
    }
    // 지나간 길을 따라 확인해요 (빨리 움직여도 건너뛰지 않게)
    const a = h.prevTip, b = h.tip, d = dist(a, b);
    if (d > Math.max(G.px * 3, 0.25 * Math.min(view.W, view.H))) {   // 한 번에 너무 멀리 튐 = 인식 오류 → 무시
      h.lastHit = hitAt(b.x, b.y, CAMCFG.INDEX_IN); h.moved = 0;
      return;
    }
    if (d > CAMCFG.JITTER_PX) h.moved += d;
    const n = Math.max(1, Math.ceil(d / (G.r * 0.35)));
    for (let k = 1; k <= n; k++) {
      const x = a.x + (b.x - a.x) * k / n, y = a.y + (b.y - a.y) * k / n;
      if (h.lastHit >= 0 && hitAt(x, y, 1.05) !== h.lastHit) h.lastHit = -1;   // 그 뾱뾱이에서 벗어났어요
      const i = hitAt(x, y, CAMCFG.INDEX_IN);
      if (i >= 0 && i !== h.lastHit) {                                          // 머무는 동안에는 다시 안 터져요
        if (h.moved >= G.r * CAMCFG.INDEX_MOVE && pop(i, false, 'index', 1)) h.moved = 0;
        h.lastHit = i;
      }
    }
  }
  // 주먹을 펴는 순간: 가운데부터 바깥으로 연쇄 폭발
  function fistBurst(sx, sy, R, k) {
    const list = [];
    eachNear(sx, sy, R, (i, d) => { if (STATE[i] === 0) list.push([i, d]); });
    list.sort((p, q) => p[1] - q[1]);
    list.forEach((it, n) => schedule(it[1] * 0.8, () => pop(it[0], n >= 8, 'fist', 1.3 + 0.6 * k)));
    whoosh();
    fxRing(sx, sy, R, 'rgba(189,241,98,0.95)', 0.42, 4);
    fxRing(sx, sy, R * 0.55, 'rgba(255,255,255,0.85)', 0.3, 3);
  }

  /* 11-8 매 프레임: 커서 따라가기 · 가까운 뾱뾱이 반응 · 주먹 움츠림 */
  function camFrame(dt, now) {
    if (mode !== 'webcam') return;
    const act = handActive();
    for (const h of CAM.hands) {
      const lost = now - h.seenT > CAMCFG.LOST_MS;
      if (lost) { h.charge = null; h.fist = false; h.swiping = false; }   // 놓친 손: 쥐고 있던 주먹은 취소, 게임은 계속
      h.alpha += ((lost ? 0 : 1) - h.alpha) * Math.min(1, dt * 12);
      if (h.disp && h.tip) { const k = 1 - Math.exp(-dt * 40); h.disp.x += (h.tip.x - h.disp.x) * k; h.disp.y += (h.tip.y - h.disp.y) * k; }
      h.pulse = Math.max(0, h.pulse - dt * 3); h.cool = Math.max(0, h.cool - dt * 2);
      if (!act || lost || !h.tip) continue;
      if (h.fist && h.charge) {
        const k = Math.min(1, (now - h.charge.t0) / CAMCFG.FIST_CHARGE), R = fistRadius(h);
        eachNear(h.palm.x, h.palm.y, R, (i, d) => setExt(i, 0.6 * k * Math.pow(1 - d / R, 0.6)));
      } else if (!h.fist && !h.swiping) {
        const R = G.r * CAMCFG.HOVER;
        eachNear(h.disp.x, h.disp.y, R, (i, d) => setExt(i, d < G.r ? 0.3 : 0.16 * (1 - (d - G.r) / (R - G.r))));
      }
    }
    CAM.hands = CAM.hands.filter(h => !(now - h.seenT > CAMCFG.LOST_MS && h.alpha < 0.03));
    while (CAM.trail.length && now - CAM.trail[0].t > 380) CAM.trail.shift();
    // 손이 한동안 안 보이면 안내 (게임은 멈추지 않아요)
    const tip = CAM.playing && !paused && CAM.on && CAM.landmarker && now - Math.max(CAM.lastSeen, CAM.onSince) > CAMCFG.NO_HAND_TIP_MS;
    if (camEl.toast.hidden === !!tip) camEl.toast.hidden = !tip;
  }

  /* 11-9 그리기 */
  const darkBg = () => S.bg === 'black' || S.bg === 'image';
  const trailColor = a => darkBg() ? 'rgba(255,255,255,' + a + ')' : 'rgba(172,160,204,' + a + ')';
  function camDraw(c, now) {
    if (mode !== 'webcam' || !CAM.playing) return;
    // 쓸기 잔상
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (let k = 1; k < CAM.trail.length; k++) {
      const p = CAM.trail[k - 1], q = CAM.trail[k];
      if (p.stroke !== q.stroke) continue;
      const age = Math.min(1, (now - q.t) / 380);
      c.strokeStyle = trailColor(0.38 * (1 - age));
      c.lineWidth = q.w * (1 - age * 0.7);
      c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke();
    }
    for (const h of CAM.hands) {
      if (h.alpha < 0.02 || !h.disp) continue;
      c.globalAlpha = h.alpha;
      if (h.fist) {
        // 주먹: 모이는 링 (쿨다운 중이면 회색 점선)
        const k = h.charge ? Math.min(1, (now - h.charge.t0) / CAMCFG.FIST_CHARGE) : 0, R = fistRadius(h) * (1 - 0.22 * k);
        c.setLineDash(h.charge ? [] : [6, 6]);
        c.lineWidth = 2.5;
        c.strokeStyle = h.charge ? '#BDF162' : 'rgba(120,116,128,0.8)';
        c.fillStyle = 'rgba(189,241,98,' + (0.12 * k) + ')';
        c.beginPath(); c.arc(h.palm.x, h.palm.y, R, 0, Math.PI * 2); c.fill(); c.stroke();
        c.setLineDash([]);
        drawBall(c, h.palm.x, h.palm.y, Math.max(7, G.r * 0.3) * (1 - 0.15 * k));
      } else {
        // 검지 커서: 작은 3D 구슬 + 링 (누르면 링이 좁아지며 반짝)
        const rr = Math.min(11, Math.max(7, G.r * 0.28));
        if (h.swiping) { c.strokeStyle = trailColor(0.6); c.lineWidth = 2; c.beginPath(); c.arc(h.palm.x, h.palm.y, Math.max(G.r * 1.15, h.size * 0.5), 0, Math.PI * 2); c.stroke(); }
        c.strokeStyle = darkBg() ? 'rgba(255,255,255,0.85)' : 'rgba(58,51,69,0.7)';
        c.lineWidth = 1.5;
        c.beginPath(); c.arc(h.disp.x, h.disp.y, rr * (2.2 - 0.9 * h.pulse), 0, Math.PI * 2); c.stroke();
        if (h.pulse > 0) {
          c.strokeStyle = 'rgba(189,241,98,' + h.pulse + ')'; c.lineWidth = 3;
          c.beginPath(); c.arc(h.disp.x, h.disp.y, rr * (2.2 + 2.5 * (1 - h.pulse)), 0, Math.PI * 2); c.stroke();
        }
        drawBall(c, h.disp.x, h.disp.y, rr);
      }
      if (h.cool > 0) { c.globalAlpha = h.cool * h.alpha; c.fillStyle = darkBg() ? '#fff' : '#3A3345'; c.font = '600 11px Pretendard, sans-serif'; c.textAlign = 'center'; c.fillText('잠깐 쉬는 중', h.palm.x, h.palm.y - fistRadius(h) - 8); }
      c.globalAlpha = 1;
    }
  }
  function drawBall(c, x, y, r) {
    c.fillStyle = 'rgba(30,26,36,0.22)';
    c.beginPath(); c.ellipse(x + r * 0.35, y + r * 0.6, r * 1.05, r * 0.8, 0, 0, Math.PI * 2); c.fill();
    const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.45, '#ACA0CC'); g.addColorStop(1, '#3A3345');
    c.fillStyle = g;
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  }
  // 미리보기(작은 웹캠 화면) 위에 손 마디와 게임 영역을 그려요
  function clearOverlay() {
    const o = camEl.overlay;
    o.getContext('2d').clearRect(0, 0, o.width, o.height);
  }
  function drawPreview(list) {
    const o = camEl.overlay, w = o.clientWidth, hh = o.clientHeight;
    if (!w || !hh) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (o.width !== Math.round(w * dpr)) { o.width = Math.round(w * dpr); o.height = Math.round(hh * dpr); }
    const c = o.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, hh);
    // 게임 화면에 해당하는 영역 (이 네모 안에서 손을 움직이면 돼요)
    const a = playToCam(0, 0), b = playToCam(view.W, view.H);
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
    camEl.start.disabled = !ready;
    camEl.start.textContent = ready ? '게임 시작' : (CAM.on && CAM.failed ? '다시 불러오기' : (CAM.on ? '손 인식 준비 중…' : '카메라를 먼저 켜 주세요'));
    if (CAM.on && CAM.failed) camEl.start.disabled = false;
    camEl.empty.hidden = CAM.on;
    if (!CAM.on) { CAM.count = 0; lastHandTxt = ''; updateHandStatus(performance.now()); }
    else updateHandStatus(performance.now());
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
  }
  function enterWebcam() {
    if (mode === 'webcam') return;
    mode = 'webcam';
    camEl.btn.setAttribute('aria-pressed', 'true');
    play.classList.add('is-webcam');
    setQuality();
    CAM.playing = false;
    showSetup();
    updateStats();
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
    play.classList.remove('is-webcam');
    camEl.setup.hidden = true; camEl.dock.hidden = true; camEl.toast.hidden = true;
    setQuality();
    updateStats();
  }
  function setPaused(on) {
    if (paused === on) return;
    const now = performance.now();
    paused = on;
    if (on) pauseStart = now;
    else {
      pending.forEach(p => { p.at += now - pauseStart; });   // 멈춘 시간만큼 예약도 미뤄요
      CAM.hands.forEach(h => { if (h.tip) { h.lastHit = hitAt(h.tip.x, h.tip.y, CAMCFG.INDEX_IN); h.moved = 0; } h.charge = null; });
    }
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
    CAM.hands.forEach(h => { if (h.tip) { h.lastHit = hitAt(h.tip.x, h.tip.y, CAMCFG.INDEX_IN); h.moved = 0; } });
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


  /* ---------- 12. 매 프레임 움직임 ---------- */
  // 화면 선명도: WEBCAM MODE 에서는 손 인식과 나눠 쓰도록 조금 낮춰요
  function setQuality() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mode === 'webcam' ? 1.25 : 1.75));
    renderer.setSize(view.W, view.H, false);
  }
  function resize() {
    const W = Math.max(1, play.clientWidth), H = Math.max(1, play.clientHeight);
    if (W === view.W && H === view.H) return;
    view.W = W; view.H = H;
    renderer.setSize(W, H, false);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    fxCanvas.width = Math.round(W * dpr); fxCanvas.height = Math.round(H * dpr);
    fx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cam.aspect = W / H;
    cam.position.set(0, 0, (H / 2) / Math.tan(FOV * Math.PI / 360));   // 1px = 3D 1칸
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
    key.position.set(-W * 0.5, H * 0.7, cam.position.z);
    bgPlane.scale.set(W, H, 1);
    fitCover();
    layout(true);
  }
  new ResizeObserver(resize).observe(play);

  let last = performance.now(), clock = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const realDt = Math.min(1, (now - last) / 1000);   // 실제 흐른 시간 (AUTO REFILL 타이머용)
    const dt = Math.min(0.05, realDt);                   // 애니메이션용 (멈칫해도 튀지 않게)
    last = now; clock += dt;
    // 예약된 일 처리 (일시정지 중에는 멈춰요)
    if (!paused) for (let k = pending.length - 1; k >= 0; k--) {
      if (pending[k].at <= now) { const f = pending[k].fn; pending.splice(k, 1); f(); }
    }
    // 손 인식 · 손동작
    camTick(now);
    camFrame(dt, now);
    updateExt(dt);
    // AUTO REFILL
    if (S.autoRefill && !paused) {
      const before = Math.ceil(refillTimer);
      refillTimer -= realDt;
      if (refillTimer <= 0) {
        refillTimer = S.refillSec;
        if (stat.intact < G.n) refillAll((Math.random() - 0.5) * view.W * 0.6, (Math.random() - 0.5) * view.H * 0.6);
      }
      if (Math.ceil(refillTimer) !== before) updateRefillLabel();
    }
    animate(dt);
    flushAttr();
    goldMat.emissiveIntensity = 0.25 + Math.sin(clock * 3.2) * 0.12;
    renderer.render(scene, cam);
    drawFx(dt);
  }


  /* ---------- 13. 시작 ---------- */
  applyBackground();
  resize();
  requestAnimationFrame(frame);
  // 처음 누르는 순간 소리 준비 (브라우저는 사용자가 누른 뒤에만 소리를 낼 수 있어요)
  document.addEventListener('pointerdown', ensureAudio, { once: true });
  window.addEventListener('pagehide', () => {
    stopCamera();
    if (stat.popped) onGameResult(gameResult());
  });
  window.BW = { S, stat, G, pop, hitAt, refillAll, layout, pending, areaBurst, CAM, handleHands, enterWebcam, exitWebcam, EXT, playToCam, mapToPlay, STATE, renderer };   // 확인용
})();
