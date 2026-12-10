/* =============================================================
   NO MORE STRESS — 말 달리자 (game/game-rock.html 전용)
   ROCKSTAR CAM
   -------------------------------------------------------------
   원래 파일의 코드를 그대로 옮겼어요. 바꾼 곳:
   · 게임 자체 헤더를 빼고 사이트 공통 헤더 사용 — 설정 메뉴는 게임 화면 왼쪽 위 SETTINGS 버튼으로 열어요
   · CONFIG 의 곡 파일 위치 → 사이트의 assets/sounds 폴더 (music.mp3 · dreamer.mp3 · teen-spirit.mp3)
   · 무대 그림 → 사이트의 assets/images/rock-stage.jpg
   · 공연이 끝나면 0번 onGameResult() 로 결과를 보내요
   목차: CONFIG(곡 목록 · 숫자 조정은 여기서) → DOM → UTIL → 음악 → 3D → 인식 → 화면 효과 → BOOT
   ============================================================= */


/* ---------- 0. 게임 결과 모으기 ----------
   곡이 끝나 PERFORMANCE COMPLETE! 화면이 뜰 때 한 번 불려요.
   result = { score(록 점수), maxLevel(최고 레벨 1~4), horses(말 소환 횟수), mode('cam' | 'screen') }
   지금은 다음 페이지에서 쓸 수 있게 잠시 보관만 해요. */
function onGameResult(result) {
  try { sessionStorage.setItem('nms:lastGame', JSON.stringify({ game: 'rock', at: Date.now(), ...result })); } catch (e) {}
}


/* ---------- 1. 게임 본체 ---------- */
/* =====================================================================
   말 달리자 — ROCKSTAR CAM
   ===================================================================== */

/* ---------------- CONFIG (자유롭게 조정 가능) ---------------- */
const CONFIG = {
  // 기본 곡 목록 (사이트의 assets/sounds 폴더 · game 폴더 기준 ../assets/sounds/). 사용자가 MP3 를 올리면 목록 뒤에 추가됨
  tracks: [
    { name: 'CRYING NUT — 말 달리자', urls: ['../assets/sounds/music.mp3'], bpm: 186, climax: [146, 162],
      timeline: [[38, 3], [68, 3], [130, 4], [148, 5], [154, 6], [172, 8]] },
    { name: 'ONE OK ROCK — 完全感覚Dreamer', urls: ['../assets/sounds/dreamer.mp3'], bpm: 196 },
    { name: 'NIRVANA — Smells Like Teen Spirit', urls: ['../assets/sounds/teen-spirit.mp3'], bpm: 117 },
  ],
  mpWasm: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
  faceModel: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
  poseModel: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
  // 입 벌림 지표(MAR: 입 세로/가로 비율) 임계값
  mouth: { small: 0.16, big: 0.40, huge: 0.62, rearm: 0.20, cooldown: 1.1 },
  levels: [0, 25, 50, 80],
  levelNames: ['CHILL', 'ROCK', 'CRAZY', 'ROCK LEGEND'],
  maxParticles: 420,
  maxHorses: 9,
  flashMinInterval: 0.4,   // 초당 최대 2.5회
  flashMaxAlpha: 0.42,
  simBPM: 186,             // 오디오 분석이 불가할 때 쓰는 가상 비트
  // 곡 진행 기반 이벤트 (초). 원곡 에너지 분석으로 고른 구간
  timeline: [
    { t: 38,  type: 'stampede', count: 3 },
    { t: 68,  type: 'stampede', count: 3 },
    { t: 130, type: 'stampede', count: 4 },
    { t: 148, type: 'stampede', count: 5 },
    { t: 154, type: 'stampede', count: 6 },
    { t: 172, type: 'stampede', count: 8 },
  ],
  climax: [146, 162],      // 이 구간엔 입 벌리기 1회에 말 3마리 + 점수 2배
  horseLines: ['No More Stress!'],
};

/* ---------------- DOM ---------------- */
const $ = s => document.querySelector(s);
const stage = $('#stage'), shakeEl = $('#shake'), frameEl = $('#frame'), video = $('#cam'), audio = $('#music');
const bgC = $('#bg'), glC = $('#gl'), fxC = $('#fx');
const bctx = bgC.getContext('2d'), fctx = fxC.getContext('2d');
const ui = {
  camBtn: $('#camBtn'), cta: $('#cta'),
  hud: $('#hud'), prog: $('#prog'), progFill: $('#prog>div'), tCur: $('#tCur'), tDur: $('#tDur'),
  playBtn: $('#playBtn'), playIco: $('#playIco'), restartBtn: $('#restartBtn'), vol: $('#vol'), fileBtn: $('#fileBtn'), fileIn: $('#fileIn'),
  gaugeFill: $('#gauge>div'), gnum: $('#gnum'), lvl: $('#lvl'),
  legend: $('#legend'), toasts: $('#toasts'), end: $('#end'), menu: $('#menu'), menuBtn: $('#menuBtn'),
  trackBtn: $('#trackBtn'), tname: $('#tname'), tlist: $('#tlist'), prevBtn: $('#prevBtn'), nextBtn: $('#nextBtn'),
};
const sceneEl = $('#scene'), frontC = $('#front'), frctx = frontC.getContext('2d'), hintEl = $('#hint');

/* ---------------- UTIL ---------------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[(Math.random() * arr.length) | 0];
const fmt = s => { s = Math.max(0, s || 0); return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; };
const easeOutBack = k => { const c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };

function toast(msg, type = '', ms = 4800) {
  while (ui.toasts.children.length >= 3) ui.toasts.firstChild.remove();
  const d = document.createElement('div');
  d.className = 'toast ' + type; d.textContent = msg;
  ui.toasts.appendChild(d);
  setTimeout(() => d.remove(), ms);
}

const STATUS = {};
function setStatus(key, cls) { STATUS[key] = cls; }

/* ---------------- STATE ---------------- */
const S = {
  state: 'idle',            // idle | camera | playing | paused | ended
  camOn: false, t: 0,
  gauge: 0, level: 1, maxLevel: 1, motion: 0, horseBoost: 0,
  shout: 0, mouthArmed: true, lastHorseT: -99,
  strumTimes: [], strums: 0, horses: 0,
  pts: { move: 0, guitar: 0, horse: 0, bonus: 0 }, gaugeSum: 0, gaugeN: 0,
  legendT: -99, pulse: 0, spot: 0, energy: 0, energySlow: 0.2, bass: 0, mid: 0, treble: 0,
  shake: 0, flash: 0, flashColor: '255,255,255', lastFlashT: -99,
  face: { seen: false, x: 0, y: 0, w: 0, h: 0, mx: 0, my: 0, lastT: -99 },
  poseSeen: false, poseLastT: -99, lastCT: 0, trackOk: false, pendingStart: false, clicks: 0, lastClickT: -99,
};
const settings = { sens: 1, mouthSens: 1, reduceFlash: false, debug: false };
let W = 0, H = 0, DPR = 1;
const frameRect = { x: 0, y: 0, w: 0, h: 0 };

/* =====================================================================
   LAYOUT
   ===================================================================== */
function layout() {
  const r = stage.getBoundingClientRect();
  W = r.width; H = r.height; DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  for (const c of [bgC, fxC, frontC]) { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); }
  bctx.setTransform(DPR, 0, 0, DPR, 0, 0); fctx.setTransform(DPR, 0, 0, DPR, 0, 0); frctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  layoutScene();
  // 웹캠은 무대 전체를 꽉 채움 (object-fit: cover) → 실제 표시 영역 계산
  const vw = video.videoWidth || 16, vh = video.videoHeight || 9, k = Math.max(W / vw, H / vh);
  frameRect.w = vw * k; frameRect.h = vh * k; frameRect.x = (W - frameRect.w) / 2; frameRect.y = (H - frameRect.h) / 2;
  G.resize && G.resize();
}
// 정규화 좌표(비디오) → 스테이지 좌표 (좌우 반전 포함)
const toScreen = (nx, ny) => ({ x: frameRect.x + (1 - nx) * frameRect.w, y: frameRect.y + ny * frameRect.h });

/* =====================================================================
   AUDIO — 재생 + 분석 + 효과음
   ===================================================================== */
const A = { ctx: null, master: null, sfx: null, an: null, data: null, zeroT: 0, sim: false };
function initAudioGraph() {
  if (A.ctx) return true;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    A.ctx = new AC();
    A.master = A.ctx.createGain(); A.master.gain.value = +ui.vol.value; A.master.connect(A.ctx.destination);
    A.sfx = A.ctx.createGain(); A.sfx.gain.value = 0.7; A.sfx.connect(A.master);
    A.an = A.ctx.createAnalyser(); A.an.fftSize = 2048; A.an.smoothingTimeConstant = 0.55;
    A.data = new Uint8Array(A.an.frequencyBinCount);
    A.an.connect(A.master);
    return true;
  } catch (e) { console.error(e); toast('Web Audio를 초기화할 수 없습니다. 최신 Chrome / Edge / Safari를 사용해 주세요.', 'err'); return false; }
}
function resumeAudio() { if (A.ctx && A.ctx.state === 'suspended') A.ctx.resume().catch(() => {}); }

/* 플레이어: AudioBuffer(정확한 분석) 우선, 실패 시 <audio> 요소(재생만, 분석은 시뮬레이션) */
const Player = {
  mode: null, buffer: null, src: null, startAt: 0, offset: 0, playing: false, duration: 0, name: '',
  get time() {
    if (this.mode === 'element') return audio.currentTime || 0;
    if (this.mode !== 'buffer') return 0;
    return this.playing ? Math.min(this.duration, A.ctx.currentTime - this.startAt) : this.offset;
  },
  _start(off) {
    const s = A.ctx.createBufferSource(); s.buffer = this.buffer; s.connect(A.an);
    s.onended = () => { if (this.src === s && this.playing) { this.playing = false; this.offset = this.duration; onTrackEnded(); } };
    s.start(0, off); this.src = s; this.startAt = A.ctx.currentTime - off;
  },
  _stopSrc() { const s = this.src; this.src = null; if (s) { try { s.stop(); } catch {} } },
  async play() {
    if (!this.mode) throw new Error('음악이 로드되지 않았습니다');
    if (this.playing) return;
    if (A.ctx && A.ctx.state === 'suspended') await A.ctx.resume();
    if (this.mode === 'element') { await audio.play(); }
    else { if (this.offset >= this.duration - 0.05) this.offset = 0; this._start(this.offset); }
    this.playing = true;
  },
  pause() {
    if (!this.playing) return;
    if (this.mode === 'element') audio.pause();
    else { this.offset = this.time; this._stopSrc(); }
    this.playing = false;
  },
  seek(t) {
    t = clamp(t, 0, Math.max(0, this.duration - 0.05));
    if (this.mode === 'element') { audio.currentTime = t; return; }
    if (this.playing) { this._stopSrc(); this._start(t); } else this.offset = t;
  },
  setVolume(v) { if (A.master) A.master.gain.setTargetAtTime(v, A.ctx.currentTime, 0.02); audio.volume = v; },
  useBuffer(buf, name) {
    this.pause(); if (this.mode === 'element') { audio.removeAttribute('src'); audio.load(); }
    this.mode = 'buffer'; this.buffer = buf; this.duration = buf.duration; this.offset = 0; this.name = name;
    S.trackOk = true; A.sim = false; ui.tDur.textContent = fmt(buf.duration);
    setStatus('music', 'ok');
  },
};
audio.addEventListener('ended', () => { if (Player.mode === 'element') { Player.playing = false; onTrackEnded(); } });

/* --- 곡 목록: 기본 3곡 + 사용자 MP3 --- */
const TR = { list: CONFIG.tracks.map(t => ({ ...t })), cur: 0, token: 0 };
CONFIG.timeline = []; CONFIG.climax = [1e9, 1e9];
function applyTrackMeta(t) {
  CONFIG.simBPM = t.bpm || 160; CONFIG.climax = t.climax || [1e9, 1e9];
  const d = Player.duration || 200;
  CONFIG.timeline = (t.timeline || [[0.18, 3], [0.32, 3], [0.55, 4], [0.7, 5], [0.82, 6], [0.92, 8]].map(([f, c]) => [d * f, c]))
    .map(([tt, count]) => ({ t: tt, type: 'stampede', count, fired: false }));
}
function renderTrackList() {
  ui.tname.textContent = TR.list[TR.cur] ? TR.list[TR.cur].name : '';
  ui.tlist.innerHTML = '';
  TR.list.forEach((t, i) => {
    const b = document.createElement('button'); b.className = i === TR.cur ? 'cur' : '';
    b.innerHTML = `<i>${i === TR.cur ? '♪' : i + 1}</i><span></span>` + (t.user ? '<em class="del" title="삭제">×</em>' : ''); b.querySelector('span').textContent = t.name;
    b.addEventListener('click', e => {
      e.stopPropagation();
      if (e.target.classList.contains('del')) { removeTrack(i); return; }   // 내가 추가한 곡 삭제
      openList(false); if (i !== TR.cur) selectTrack(i);
    });
    ui.tlist.appendChild(b);
  });
  const add = document.createElement('button'); add.className = 'add'; add.innerHTML = '<i>+</i><span>MP3 추가</span>';
  add.addEventListener('click', e => { e.stopPropagation(); openList(false); ui.fileIn.click(); });
  ui.tlist.appendChild(add);
}
function removeTrack(i) {
  const t = TR.list[i]; if (!t || !t.user) return;
  const wasCur = i === TR.cur, wasLive = S.state === 'playing' || S.state === 'paused';
  TR.list.splice(i, 1);
  if (wasCur) { Player.pause(); TR.cur = Math.min(i, TR.list.length - 1); selectTrack(TR.cur, { autoplay: wasLive }); }
  else { if (i < TR.cur) TR.cur--; renderTrackList(); }
}
function openList(on) { ui.tlist.hidden = !on; ui.trackBtn.classList.toggle('open', on); }
function useElement(t) {                                  // file:// 등 fetch 불가 → <audio> 로 재생 (분석은 시뮬레이션)
  return new Promise(res => {
    const urls = t.urls || []; let k = 0;
    const next = () => {
      if (k >= urls.length) { res(false); return; }
      audio.removeAttribute('crossorigin');
      audio.onloadedmetadata = () => { Player.pause(); Player.mode = 'element'; Player.duration = audio.duration; Player.name = t.name; S.trackOk = true; A.sim = true; ui.tDur.textContent = fmt(audio.duration); res(true); };
      audio.onerror = () => { k++; next(); };
      audio.src = urls[k]; audio.load();
    };
    next();
  });
}
async function selectTrack(i, opts = {}) {
  const t = TR.list[i]; if (!t) return;
  const token = ++TR.token, wasLive = S.state === 'playing' || S.state === 'paused';
  TR.cur = i; renderTrackList();
  initAudioGraph();
  if (wasLive) Player.pause();
  if (!t.buffer && t.urls && location.protocol !== 'file:') {
    for (const url of t.urls) {
      try { const r = await fetch(encodeURI(url)); if (!r.ok) continue; t.buffer = await A.ctx.decodeAudioData(await r.arrayBuffer()); break; }
      catch (e) { console.warn('track load fail', url, e); }
    }
  }
  if (token !== TR.token) return;                         // 그 사이 다른 곡을 고름
  let ok = false;
  if (t.buffer) { Player.useBuffer(t.buffer, t.name); ok = true; }
  else if (t.urls) ok = await useElement(t);
  if (token !== TR.token) return;
  if (!ok) { S.trackOk = false; toast(`'${t.name}' 파일을 찾지 못했습니다. (${(t.urls || []).join(', ')})`, 'warn'); return; }
  applyTrackMeta(t);
  ui.progFill.style.width = '0%'; ui.tCur.textContent = '0:00';
  if (opts.autoplay ?? (wasLive || S.pendingStart)) { S.pendingStart = false; startPerformance(); }
}
async function loadDefaultTrack() { await selectTrack(0, { autoplay: false }); }
async function loadFile(file) {
  if (!file) return;
  initAudioGraph(); resumeAudio();
  try {
    const buffer = await A.ctx.decodeAudioData(await file.arrayBuffer());
    TR.list.push({ name: file.name.replace(/\.[^.]+$/, ''), buffer, bpm: 140, user: true });
    await selectTrack(TR.list.length - 1, { autoplay: S.pendingStart || S.state === 'playing' || S.state === 'paused' });
  } catch (e) {
    console.error(e);
    toast('이 오디오 파일을 읽을 수 없습니다. 다른 MP3 파일을 선택해 주세요.', 'err');
  }
}

/* --- 분석 --- */
const AN = { bassAvg: 0.3, midAvg: 0.3, lastBeat: -9, lastSnare: -9, simLast: -1 };
function analyze(dt) {
  const playing = Player.playing;
  let bass = 0, mid = 0, treble = 0, energy = 0;
  if (playing && !A.sim && A.an) {
    A.an.getByteFrequencyData(A.data);
    const hz = A.ctx.sampleRate / A.an.fftSize;
    const band = (lo, hi) => { let s = 0, n = 0; for (let i = Math.max(1, Math.floor(lo / hz)); i <= Math.ceil(hi / hz) && i < A.data.length; i++) { s += A.data[i]; n++; } return n ? s / n / 255 : 0; };
    bass = band(30, 150); mid = band(400, 2500); treble = band(4000, 11000); energy = band(30, 8000);
    if (energy < 0.002) { A.zeroT += dt; if (A.zeroT > 2.5 && Player.time > 3) { A.sim = true; } } else A.zeroT = 0;
  } else if (playing && A.sim) {
    // 가상 비트 (분석 불가 환경)
    const bt = Player.time * CONFIG.simBPM / 60, ph = bt % 1;
    bass = 0.45 + 0.5 * Math.exp(-ph * 9) * (Math.floor(bt) % 2 === 0 ? 1 : 0.7);
    mid = 0.4 + 0.4 * Math.exp(-((ph + 0.5) % 1) * 10); treble = 0.35 + Math.random() * 0.1; energy = 0.5 + 0.12 * Math.sin(Player.time * 0.4);
  }
  S.bass = bass; S.mid = mid; S.treble = treble;
  S.energy = lerp(S.energy, energy, 1 - Math.exp(-dt * 10));
  S.energySlow = lerp(S.energySlow, energy, 1 - Math.exp(-dt * 0.8));
  AN.bassAvg = lerp(AN.bassAvg, bass, 1 - Math.exp(-dt * 3));
  AN.midAvg = lerp(AN.midAvg, mid, 1 - Math.exp(-dt * 3));
  // 킥/베이스 → 펄스
  if (playing && bass > 0.42 && bass > AN.bassAvg * 1.12 && S.t - AN.lastBeat > 0.2) { AN.lastBeat = S.t; onKick(clamp((bass - AN.bassAvg) * 4 + 0.5, 0.4, 1)); }
  // 스네어/드럼 → 스포트라이트
  if (playing && mid > 0.3 && mid > AN.midAvg * 1.15 && S.t - AN.lastSnare > 0.16) { AN.lastSnare = S.t; S.spot = 1; }
  S.pulse *= Math.exp(-dt * 7); S.spot *= Math.exp(-dt * 6);
  if (!playing) { S.energy *= Math.exp(-dt * 2); }
}
function onKick(k) {
  S.pulse = Math.max(S.pulse, k);
  G.beat && G.beat(k);
  if (S.level >= 3 && S.camOn) S.shake = Math.max(S.shake, (S.level === 4 ? 5 : 3) * k);
  if (S.level === 4) flash(0.16 * k, pick(['255,45,149', '255,194,26', '120,200,255']));
}

/* --- 효과음 (Web Audio 합성) --- */
function playNeigh(big) {
  if (!A.ctx) return; resumeAudio();
  const c = A.ctx, t = c.currentTime;
  const out = c.createGain(); out.gain.value = big ? 0.55 : 0.4; out.connect(A.sfx);
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = 1.1; f.connect(out);
  const env = c.createGain(); env.connect(f);
  env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(0.5, t + 0.04);
  env.gain.setValueAtTime(0.5, t + 0.75); env.gain.exponentialRampToValueAtTime(0.001, t + 1.25);
  const base = big ? 0.8 : 1;
  for (const [type, det] of [['sawtooth', 0], ['square', 7]]) {
    const o = c.createOscillator(); o.type = type; o.detune.value = det;
    o.frequency.setValueAtTime(520 * base, t); o.frequency.linearRampToValueAtTime(920 * base, t + 0.12);
    o.frequency.linearRampToValueAtTime(760 * base, t + 0.55); o.frequency.exponentialRampToValueAtTime(240 * base, t + 1.2);
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.setValueAtTime(17, t); lfo.frequency.linearRampToValueAtTime(9, t + 1.1); lg.gain.value = 70 * base;
    lfo.connect(lg).connect(o.frequency);
    const og = c.createGain(); og.gain.value = type === 'square' ? 0.25 : 0.6; o.connect(og).connect(env);
    o.start(t); lfo.start(t); o.stop(t + 1.3); lfo.stop(t + 1.3);
  }
  // 따각따각 발굽 소리
  const hits = [0, .08, .26, .34, .52, .6, .78, .86, 1.04, 1.12];
  for (const h of hits) {
    const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle';
    const tt = t + 0.05 + h; o.frequency.setValueAtTime(h * 100 % 2 ? 260 : 340, tt); o.frequency.exponentialRampToValueAtTime(90, tt + 0.07);
    g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.35, tt + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.08);
    o.connect(g).connect(A.sfx); o.start(tt); o.stop(tt + 0.1);
  }
}

/* =====================================================================
   THREE.JS — 3D 장난감 일렉기타
   ===================================================================== */
const G = { ready: false, screen: { x: 0, y: 0, size: 200 } };
async function initThree() {
  setStatus('gfx', 'loading');
  let THREE, RoundedBoxGeometry, RoomEnvironment;
  try {
    THREE = await import('three');
    ({ RoundedBoxGeometry } = await import('three/addons/geometries/RoundedBoxGeometry.js'));
    ({ RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js'));
  } catch (e) {
    console.error(e); setStatus('gfx', 'fail');
    toast('3D 엔진(Three.js)을 불러오지 못했습니다. 인터넷 연결을 확인하고 새로고침해 주세요.', 'err'); return;
  }
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: glC, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { setStatus('gfx', 'fail'); toast('이 브라우저는 WebGL을 지원하지 않아 3D 오브젝트를 표시할 수 없습니다.', 'err'); return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.03).texture;
  const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 200); cam.position.set(0, 0, 40);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x3355aa, 0.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(4, 7, 9); scene.add(key);
  const rimA = new THREE.PointLight(0x7fb8ff, 60, 0, 1.4); rimA.position.set(-7, 4, 5); scene.add(rimA);
  const rimB = new THREE.PointLight(0xffc21a, 40, 0, 1.4); rimB.position.set(7, -5, 4); scene.add(rimB);

  /* --- 재질 --- */
  const phys = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.12, ...o });
  const M = {
    body: phys(0xE7EAEE, { metalness: 0.62, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06 }),
    yellow: phys(0xFFB61A, { emissive: 0xFF9A00, emissiveIntensity: 0 }),
    orange: phys(0xFF7A00, { roughness: 0.32, emissive: 0xFF5500, emissiveIntensity: 0 }),
    red: phys(0xB80A12, { roughness: 0.24, emissive: 0xC00010, emissiveIntensity: 0 }),
    board: phys(0xE8790C, { roughness: 0.45, clearcoat: 0.5 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.07 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x3a3f47, metalness: 0.7, roughness: 0.3 }),
    ink: phys(0x16181c, { roughness: 0.15, clearcoat: 1 }),
    pearl: phys(0xffffff, { roughness: 0.2, clearcoat: 1 }),
    pink: phys(0xFF8FB8, { roughness: 0.35 }),
    string: new THREE.MeshStandardMaterial({ color: 0xf4f4f4, metalness: 1, roughness: 0.15, emissive: 0xffffff, emissiveIntensity: 0 }),
  };

  /* =================== 일렉기타 =================== */
  const model = new THREE.Group();
  const V = (x, y) => new THREE.Vector2(x, y);
  const BODY_Z = 0.4;

  const bodyPts = [V(0.5, 1.45), V(0.78, 1.12), V(1.18, 1.5), V(1.5, 2.22), V(1.8, 1.9), V(1.82, 0.95), V(1.46, 0.18), V(1.9, -0.7), V(2.0, -1.62),
    V(1.45, -2.48), V(0, -2.8), V(-1.45, -2.48), V(-2.0, -1.62), V(-1.9, -0.7), V(-1.52, 0.2), V(-1.74, 0.95), V(-1.7, 1.55), V(-1.28, 1.88), V(-0.86, 1.42), V(-0.5, 1.45)];
  const bodyShape = new THREE.Shape(); bodyShape.moveTo(bodyPts[0].x, bodyPts[0].y); bodyShape.splineThru([...bodyPts.slice(1), bodyPts[0]]);
  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, { depth: 0.5, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.13, bevelSegments: 8, curveSegments: 90 });
  bodyGeo.translate(0, 0, -0.25);
  model.add(new THREE.Mesh(bodyGeo, M.body));

  const toothShape = new THREE.Shape(); toothShape.moveTo(-0.15, 0); toothShape.lineTo(0.15, 0); toothShape.lineTo(0.02, 0.24); toothShape.lineTo(-0.02, 0.24); toothShape.closePath();
  const toothGeo = new THREE.ExtrudeGeometry(toothShape, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.04, bevelSegments: 3 });
  toothGeo.translate(0, 0, -0.17);
  const outline = bodyShape.getSpacedPoints(260);
  for (let i = 0; i < outline.length - 1; i += 9) {
    const p = outline[i], q = outline[i + 1];
    if (p.y > -1.25) continue;
    let nx = q.y - p.y, ny = -(q.x - p.x); const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    if (nx * p.x + ny * (p.y + 0.4) < 0) { nx = -nx; ny = -ny; }
    const t = new THREE.Mesh(toothGeo, M.body);
    t.position.set(p.x + nx * 0.08, p.y + ny * 0.08, 0); t.rotation.z = Math.atan2(ny, nx) - Math.PI / 2; model.add(t);
  }

  const guardPts = [V(0.42, 1.18), V(0.95, 1.05), V(1.38, 0.35), V(1.52, -0.6), V(1.36, -1.5), V(0.82, -2.02), V(0.1, -2.14), V(-0.55, -1.92), V(-0.68, -1.15), V(-0.42, -0.35), V(-0.46, 0.62), V(-0.22, 1.18)];
  const guardShape = new THREE.Shape(); guardShape.moveTo(guardPts[0].x, guardPts[0].y); guardShape.splineThru([...guardPts.slice(1), guardPts[0]]);
  const guard = new THREE.Mesh(new THREE.ExtrudeGeometry(guardShape, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.05, bevelSegments: 5, curveSegments: 60 }), M.yellow);
  guard.position.z = BODY_Z; model.add(guard);
  const rivetGeo = new THREE.SphereGeometry(0.085, 24, 16);
  for (const [x, y] of [[0.55, 0.95], [1.25, -0.2], [1.1, -1.65], [-0.45, -1.6], [-0.3, 0.75]]) {
    const r = new THREE.Mesh(rivetGeo, M.chrome); r.scale.z = 0.6; r.position.set(x, y, BODY_Z + 0.08); model.add(r);
  }
  const tri = new THREE.Shape(); tri.moveTo(-0.32, -0.24); tri.lineTo(0.32, -0.24); tri.lineTo(0, 0.3); tri.closePath();
  const hole = new THREE.Path(); hole.moveTo(-0.2, -0.17); hole.lineTo(0, 0.17); hole.lineTo(0.2, -0.17); hole.closePath(); tri.holes.push(hole);
  const emblem = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 }), M.dark);
  emblem.position.set(-1.18, -1.05, BODY_Z - 0.01); model.add(emblem);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.05, 16, 40), M.chrome); ring.position.set(-1.35, -2.0, BODY_Z); model.add(ring);

  const pickGeo = new RoundedBoxGeometry(1.05, 0.36, 0.16, 4, 0.07);
  const poleGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.04, 16); poleGeo.rotateX(Math.PI / 2);
  for (const y of [0.42, -0.55]) {
    const p = new THREE.Mesh(pickGeo, M.orange); p.position.set(0, y, BODY_Z + 0.12); model.add(p);
    for (let i = 0; i < 6; i++) { const pp = new THREE.Mesh(poleGeo, M.chrome); pp.position.set(-0.32 + i * 0.128, y, BODY_Z + 0.21); model.add(pp); }
  }
  const bridge = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.38, 0.2, 4, 0.07), M.chrome); bridge.position.set(0, -1.52, BODY_Z + 0.12); model.add(bridge);
  const sadGeo = new RoundedBoxGeometry(0.11, 0.16, 0.08, 2, 0.03);
  for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(sadGeo, M.chrome); s.position.set(-0.32 + i * 0.128, -1.45, BODY_Z + 0.25); model.add(s); }
  const knobGeo = new THREE.CylinderGeometry(0.17, 0.19, 0.16, 32); knobGeo.rotateX(Math.PI / 2);
  const capGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.03, 24); capGeo.rotateX(Math.PI / 2);
  for (const [x, y] of [[1.12, -1.55], [1.42, -0.95], [0.6, -1.95]]) {
    const k = new THREE.Mesh(knobGeo, M.orange); k.position.set(x, y, BODY_Z + 0.12); model.add(k);
    const cp = new THREE.Mesh(capGeo, M.chrome); cp.position.set(x, y, BODY_Z + 0.21); model.add(cp);
  }
  const sw = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.35, 12), M.chrome); sw.rotation.x = Math.PI / 2.6; sw.position.set(1.05, 0.6, BODY_Z + 0.2); model.add(sw);
  const swTip = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 12), M.yellow); swTip.position.set(1.05, 0.67, BODY_Z + 0.35); model.add(swTip);

  const NUT_Y = 6.45, BR_Y = -1.45, SCALE = NUT_Y - BR_Y;
  const neck = new THREE.Mesh(new RoundedBoxGeometry(0.64, 5.6, 0.3, 4, 0.1), M.yellow); neck.position.set(0, 3.65, 0.3); model.add(neck);
  const board = new THREE.Mesh(new RoundedBoxGeometry(0.66, 5.3, 0.08, 2, 0.03), M.board); board.position.set(0, 3.82, 0.48); model.add(board);
  const fretGeo = new RoundedBoxGeometry(0.66, 0.04, 0.05, 2, 0.015);
  const fretYs = [];
  for (let n = 1; n <= 20; n++) { const y = NUT_Y - SCALE * (1 - Math.pow(2, -n / 12)); if (y < 1.35) break; fretYs.push(y); const f = new THREE.Mesh(fretGeo, M.chrome); f.position.set(0, y, 0.53); model.add(f); }
  const dotGeo = new THREE.SphereGeometry(0.06, 16, 12);
  for (const n of [3, 5, 7, 9, 12]) {
    if (n - 1 >= fretYs.length) continue;
    const y = (fretYs[n - 1] + (n > 1 ? fretYs[n - 2] : NUT_Y)) / 2;
    for (const dx of (n === 12 ? [-0.14, 0.14] : [0])) { const d = new THREE.Mesh(dotGeo, M.pearl); d.scale.z = 0.35; d.position.set(dx, y, 0.53); model.add(d); }
  }
  const nut = new THREE.Mesh(new RoundedBoxGeometry(0.66, 0.1, 0.12, 2, 0.03), M.pearl); nut.position.set(0, NUT_Y, 0.54); model.add(nut);

  // 헤드 (빨강)
  const hp = [V(-0.34, 0), V(0.34, 0), V(0.62, 0.55), V(0.66, 1.4), V(0.45, 1.95), V(0, 2.08), V(-0.52, 1.9), V(-0.68, 1.3), V(-0.6, 0.5)];
  const headShape = new THREE.Shape(); headShape.moveTo(hp[0].x, hp[0].y); headShape.splineThru([...hp.slice(1), hp[0]]);
  const hh = new THREE.Path(); hh.absellipse(0, 1.28, 0.2, 0.38, 0, Math.PI * 2, false, 0); headShape.holes.push(hh);
  const headGeo = new THREE.ExtrudeGeometry(headShape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.07, bevelSegments: 6, curveSegments: 60 });
  const ghead = new THREE.Mesh(headGeo, M.red); ghead.position.set(0, NUT_Y + 0.02, 0.22); model.add(ghead);
  const pegHeadGeo = new THREE.SphereGeometry(0.11, 24, 16);
  const pegKeyGeo = new RoundedBoxGeometry(0.26, 0.17, 0.08, 3, 0.04);
  const axGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.2, 10);
  for (let i = 0; i < 3; i++) for (const sx of [-1, 1]) {
    const y = NUT_Y + 0.5 + i * 0.48, x = sx * (0.42 - (i === 2 ? 0.04 : 0));
    const ph = new THREE.Mesh(pegHeadGeo, M.chrome); ph.scale.z = 0.6; ph.position.set(x, y, 0.5); model.add(ph);
    const pk = new THREE.Mesh(pegKeyGeo, M.orange); pk.position.set(sx * 0.86, y, 0.3); model.add(pk);
    const ax = new THREE.Mesh(axGeo, M.chrome); ax.rotation.z = Math.PI / 2; ax.position.set(sx * 0.7, y, 0.3); model.add(ax);
  }
  const strings = [];
  for (let i = 0; i < 6; i++) {
    const x0 = -0.32 + i * 0.128, x1 = -0.22 + i * 0.088, z = 0.64, len = NUT_Y - BR_Y + 0.05;
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.011 + (5 - i) * 0.0022, 0.011 + (5 - i) * 0.0022, len, 8), M.string);
    s.position.set((x0 + x1) / 2, (NUT_Y + BR_Y) / 2, z); s.rotation.z = -Math.atan2(x0 - x1, len);
    s.userData.bx = s.position.x; model.add(s); strings.push(s);
  }

  model.position.y = 0.35; // 회전 중심 = 바디 중앙
  const spin = new THREE.Group(); spin.add(model);
  const tilt = new THREE.Group(); tilt.add(spin);
  const root = new THREE.Group(); root.add(tilt); scene.add(root);
  root.visible = false;
  const MODEL_H = 10.9;

  /* =================== 3D 장난감 말 =================== */
  const HG = {
    body: new THREE.CapsuleGeometry(0.78, 1.5, 10, 28),
    neck: new THREE.CapsuleGeometry(0.42, 1.0, 8, 24),
    skull: new THREE.SphereGeometry(0.55, 32, 24),
    muzzle: new THREE.SphereGeometry(0.42, 32, 24),
    nostril: new THREE.SphereGeometry(0.065, 12, 10),
    eye: new THREE.SphereGeometry(0.17, 24, 18),
    pupil: new THREE.SphereGeometry(0.095, 20, 14),
    ear: new THREE.ConeGeometry(0.15, 0.44, 20),
    spike: new THREE.ConeGeometry(0.17, 0.52, 20),
    upper: new THREE.CapsuleGeometry(0.21, 0.6, 6, 18),
    lower: new THREE.CapsuleGeometry(0.17, 0.55, 6, 18),
    hoof: new THREE.CylinderGeometry(0.2, 0.25, 0.22, 24),
    tail: new THREE.CapsuleGeometry(0.17, 0.55, 6, 18),
    saddle: new RoundedBoxGeometry(1.2, 0.16, 1.5, 4, 0.07),
    rivet: new THREE.SphereGeometry(0.075, 16, 12),
    shades: new RoundedBoxGeometry(0.22, 0.24, 1.0, 3, 0.08),
    mouth: new THREE.TorusGeometry(0.17, 0.05, 10, 24, Math.PI),
  };
  const matCache = new Map();
  function horseMats(pal) {
    if (matCache.has(pal)) return matCache.get(pal);
    const m = {
      body: phys(pal.body, { metalness: pal.metal || 0, roughness: pal.metal ? 0.2 : 0.3, clearcoat: 1, clearcoatRoughness: 0.08 }),
      mane: phys(pal.mane, { roughness: 0.28 }),
      muzzle: phys(pal.muzzle, { roughness: 0.32 }),
    };
    matCache.set(pal, m); return m;
  }
  function buildHorse(h) {
    const m = horseMats(h.pal), g = new THREE.Group(), mesh = (geo, mat, x = 0, y = 0, z = 0, parent = g) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); parent.add(o); return o; };
    const body = mesh(HG.body, m.body); body.rotation.z = Math.PI / 2; body.scale.set(1, 1, 0.9);
    const saddle = mesh(HG.saddle, M.orange, -0.1, 0.72, 0); saddle.rotation.z = 0.04;
    for (const [x, z] of [[-0.55, 0.6], [0.35, 0.6], [-0.55, -0.6], [0.35, -0.6]]) mesh(HG.rivet, M.chrome, x, 0.82, z).scale.y = 0.6;
    const neck = mesh(HG.neck, m.body, 1.25, 0.98, 0); neck.rotation.z = -0.62;
    // 모히칸 갈기
    const dx = Math.sin(0.62), dy = Math.cos(0.62), nx = -dy, ny = dx;
    for (let i = 0; i < 6; i++) {
      const t = -0.55 + i * 0.3, s = mesh(HG.spike, m.mane, 1.25 + dx * t + nx * 0.38, 0.98 + dy * t + ny * 0.38, 0);
      s.rotation.z = Math.atan2(-nx, ny) - 0.25; s.scale.setScalar(0.85 + (i % 2) * 0.3);
    }
    // 머리
    const head = new THREE.Group(); head.position.set(1.9, 1.78, 0); head.rotation.z = -0.38; g.add(head);
    mesh(HG.skull, m.body, 0, 0, 0, head).scale.set(1.3, 0.95, 0.88);
    mesh(HG.muzzle, m.muzzle, 0.64, -0.2, 0, head).scale.set(1, 0.86, 0.92);
    for (const z of [0.16, -0.16]) mesh(HG.nostril, M.ink, 1.0, -0.1, z, head);
    const mouth = mesh(HG.mouth, M.ink, 0.74, -0.38, 0, head); mouth.rotation.set(Math.PI / 2, 0, Math.PI); mouth.scale.set(1, 1.6, 1);
    for (const z of [0.38, -0.38]) {
      if (!h.shades) { mesh(HG.eye, M.pearl, 0.12, 0.2, z, head); mesh(HG.pupil, M.ink, 0.2, 0.22, z * 1.33, head); }
      const ear = mesh(HG.ear, m.body, -0.32, 0.58, z * 0.5, head); ear.rotation.z = 0.3;
    }
    if (h.shades) mesh(HG.shades, M.ink, 0.22, 0.2, 0, head);
    for (let i = 0; i < 3; i++) { const f = mesh(HG.spike, m.mane, -0.2 + i * 0.16, 0.52, 0, head); f.rotation.z = 0.5 + i * 0.2; f.scale.setScalar(0.7); }
    // 꼬리
    const tail = new THREE.Group(); tail.position.set(-1.5, 0.4, 0); g.add(tail);
    for (let i = 0; i < 3; i++) { const t = mesh(HG.tail, m.mane, -0.32 - i * 0.42, 0.18 + i * 0.12, 0, tail); t.rotation.z = Math.PI / 2 - 0.4 + i * 0.15; t.scale.setScalar(1 - i * 0.12); }
    // 다리
    const legs = [];
    for (const [x, z, front, off] of [[1.0, 0.42, 1, 0], [1.0, -0.42, 1, 0.55], [-1.0, 0.42, 0, 0], [-1.0, -0.42, 0, 0.55]]) {
      const hip = new THREE.Group(); hip.position.set(x, -0.35, z); g.add(hip);
      mesh(HG.upper, m.body, 0, -0.42, 0, hip);
      const knee = new THREE.Group(); knee.position.y = -0.82; hip.add(knee);
      mesh(HG.lower, m.body, 0, -0.36, 0, knee);
      mesh(HG.hoof, M.ink, 0, -0.78, 0, knee);
      legs.push({ hip, knee, front, off });
    }
    scene.add(g);
    return { g, head, tail, legs };
  }
  G.dropHorse = h => { if (h.mesh) { scene.remove(h.mesh.g); h.mesh = null; } };
  const HORSE_H = 4.6;

  /* --- 상태 --- */
  const st = { x: null, y: 0, dx: -0.6, dy: -0.8, len: 400, vis: 0, sAng: 0, sVel: 0, spinExtra: 0, spinVel: 0, strAmp: 0, bob: 0, strumSign: 1, mode: '' };
  G.st = st;
  G.strum = (k = 0.6) => { st.strumSign *= -1; st.sVel += st.strumSign * (1.5 + 2 * k); st.strAmp = Math.min(1, st.strAmp + 0.5 + k * 0.5); };
  G.bigSwing = () => { st.strAmp = 1; st.bob = 1; };
  G.beat = k => { st.bob = Math.max(st.bob, k); };
  G.resize = () => { renderer.setSize(W, H, false); cam.aspect = W / Math.max(1, H); cam.updateProjectionMatrix(); };
  G.resize();

  // 사용자 몸에 기타를 메게 하는 목표 위치 (화면 좌표)
  function guitarTarget() {
    const lm = PZ.lm;
    if (!lm || !S.poseSeen) return null;
    const sc = i => toScreen(lm[i].x, lm[i].y);
    const ls = sc(11), rs = sc(12);
    const swPx = Math.max(40, Math.hypot(ls.x - rs.x, ls.y - rs.y));
    const sh = { x: (ls.x + rs.x) / 2, y: (ls.y + rs.y) / 2 };
    const hipVis = lm[23].visibility > 0.4 && lm[24].visibility > 0.4;
    const lh = sc(23), rh = sc(24);
    const hipC = hipVis ? { x: (lh.x + rh.x) / 2, y: (lh.y + rh.y) / 2 } : { x: sh.x, y: sh.y + swPx * 1.45 };
    const rSide = hipVis ? rh : { x: rs.x, y: hipC.y };
    const bx = lerp(hipC.x, rSide.x, 0.55), by = lerp(sh.y, hipC.y, 0.8);
    // 넥은 왼손 방향, 안 보이면 왼쪽 어깨 위쪽 방향
    let tx = ls.x - (rs.x - ls.x) * 0.3, ty = ls.y - swPx * 0.25;
    if (lm[15].visibility > 0.5) { const w = sc(15); if (Math.hypot(w.x - bx, w.y - by) > swPx * 0.7 && w.y < by) { tx = w.x; ty = w.y; } }
    let dx = tx - bx, dy = ty - by; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    if (dy > -0.15) { dy = -0.15; const n = Math.hypot(dx, dy); dx /= n; dy /= n; }
    return { x: bx, y: by, dx, dy, len: swPx * 2.2 };
  }

  const LVL_LIGHTS = [[0x7fb8ff, 0xffc21a], [0x8a5cff, 0x3fa9ff], [0xff2d95, 0xffc21a], [0xff2d95, 0x5cff8b]];
  const cA = new THREE.Color(), cB = new THREE.Color();
  G.update = (dt) => {
    const vh = 2 * cam.position.z * Math.tan(cam.fov * Math.PI / 360), vw = vh * cam.aspect;
    const toW = (sx, sy) => [(sx / W - 0.5) * vw, -(sy / H - 0.5) * vh];
    const t = S.t, lv = S.level;

    // ---- 기타: CAM ON = 사용자 몸 추적 / CAM OFF = 마이크 뒤 허공에 둥둥 ----
    root.visible = true;
    {
      let T, kk;
      if (S.camOn) {
        const tg = guitarTarget();
        const def = { x: W * 0.62, y: H * 0.78, dx: -0.6, dy: -0.8, len: H * 0.45 };
        T = tg || (S.t - S.poseLastT > 1.5 ? def : null); kk = tg ? 14 : 2;
        if (st.x === null || st.mode !== 'on') Object.assign(st, def);
      } else { T = offGuitar(); kk = 12; if (st.x === null || st.mode !== 'off') Object.assign(st, T); }
      st.mode = S.camOn ? 'on' : 'off';
      if (T) {
        const k = 1 - Math.exp(-dt * kk);
        st.x = lerp(st.x, T.x, k); st.y = lerp(st.y, T.y, k); st.len = lerp(st.len, T.len, k);
        const ka = 1 - Math.exp(-dt * 4);
        st.dx = lerp(st.dx, T.dx, ka); st.dy = lerp(st.dy, T.dy, ka);
      }
      st.vis = Math.min(1, st.vis + dt * 2.5);
      st.sVel += (-130 * st.sAng - 9 * st.sVel) * dt; st.sAng += st.sVel * dt;
      st.spinVel *= Math.exp(-dt * 2.2); st.spinExtra += st.spinVel * dt;
      st.strAmp *= Math.exp(-dt * 5); st.bob *= Math.exp(-dt * 8);

      const [wx, wy] = toW(st.x, st.y);
      const sc = st.len / H * vh / MODEL_H;
      root.position.set(wx, wy + st.bob * sc * 0.25, 0);
      root.scale.setScalar(sc * (0.6 + 0.4 * easeOutBack(st.vis)) * (1 + st.bob * 0.035));
      tilt.rotation.z = Math.atan2(-st.dx, -st.dy) + st.sAng * 0.06;
      tilt.rotation.x = 0.08 + st.sAng * 0.02;
      spin.rotation.y = S.camOn ? 0.15 + Math.sin(t * 1.1) * 0.04 : 0.2 + Math.sin(t * 0.7) * 0.28;
      for (let i = 0; i < strings.length; i++) strings[i].position.x = strings[i].userData.bx + Math.sin(t * 95 + i * 1.7) * 0.035 * st.strAmp;
      M.string.emissiveIntensity = st.strAmp * 1.2;
      const glow = (lv - 1) * 0.07 + st.bob * 0.12 + st.strAmp * 0.15;
      M.yellow.emissiveIntensity = glow; M.orange.emissiveIntensity = glow * 0.8; M.red.emissiveIntensity = glow * 0.25;
      G.screen.x = st.x; G.screen.y = st.y; G.screen.size = st.len * 0.55;
    }

    // ---- 말 ----
    for (const h of horses) {
      if (!h.mesh) h.mesh = buildHorse(h);
      const { g, head, tail, legs } = h.mesh;
      const [wx, wy] = toW(h.x, h.y + h.bob);
      g.position.set(wx, wy, 2);
      g.scale.setScalar(260 * h.s / H * vh / HORSE_H);
      g.rotation.set(0, h.dir > 0 ? -0.38 : Math.PI + 0.38, h.rot);
      const ph = h.phase;
      for (const L of legs) {
        if (L.front) { L.hip.rotation.z = Math.sin(ph + L.off) * 0.75; L.knee.rotation.z = -Math.max(0, Math.sin(ph + L.off + 0.9)) * 1.3; }
        else { L.hip.rotation.z = Math.sin(ph + L.off + Math.PI) * 0.65; L.knee.rotation.z = Math.max(0, Math.sin(ph + L.off + Math.PI + 0.8)) * 1.0; }
      }
      head.rotation.z = -0.38 + Math.sin(ph * 2) * 0.08;
      tail.rotation.z = 0.35 + Math.sin(t * 18) * 0.25;
    }

    // ---- 조명 ----
    const [la, lb] = LVL_LIGHTS[lv - 1];
    cA.setHex(la); cB.setHex(lb);
    if (lv >= 3) { cA.offsetHSL((t * (lv === 4 ? 0.9 : 0.35)) % 1, 0, 0); cB.offsetHSL((t * 0.5) % 1, 0, 0); }
    rimA.color.lerp(cA, 0.1); rimB.color.lerp(cB, 0.1);
    rimA.intensity = 50 + lv * 18 + S.spot * 40; rimB.intensity = 30 + lv * 15 + st.bob * 60;
    rimA.position.x = -7 + Math.sin(t * (0.6 + lv * 0.4)) * 3;

    renderer.render(scene, cam);
  };
  G.ready = true; setStatus('gfx', 'ok');
}

/* =====================================================================
   MEDIAPIPE — 얼굴 / 포즈
   ===================================================================== */
const MP = { face: null, pose: null, ready: false, tick: 0, lastVT: -1 };
async function initVision() {
  setStatus('mp', 'loading', '엔진 로딩…');
  try {
    const { FilesetResolver, FaceLandmarker, PoseLandmarker } = await import('@mediapipe/tasks-vision');
    const files = await FilesetResolver.forVisionTasks(CONFIG.mpWasm);
    const make = async (Cls, opts) => {
      try { return await Cls.createFromOptions(files, { ...opts, baseOptions: { ...opts.baseOptions, delegate: 'GPU' } }); }
      catch (e) { console.warn('GPU delegate 실패 → CPU', e); return await Cls.createFromOptions(files, { ...opts, baseOptions: { ...opts.baseOptions, delegate: 'CPU' } }); }
    };
    setStatus('mp', 'loading', '포즈 모델…');
    MP.pose = await make(PoseLandmarker, { baseOptions: { modelAssetPath: CONFIG.poseModel }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
    setStatus('mp', 'loading', '얼굴 모델…');
    MP.face = await make(FaceLandmarker, { baseOptions: { modelAssetPath: CONFIG.faceModel }, runningMode: 'VIDEO', numFaces: 1, outputFaceBlendshapes: true });
    MP.ready = true; setStatus('mp', 'ok', '준비 완료');
  } catch (e) {
    console.error(e); setStatus('mp', 'fail', '로드 실패');
    toast('모션 인식 엔진(MediaPipe)을 불러오지 못했습니다. 인터넷 연결을 확인 후 새로고침해 주세요.', 'err', 9000);
  }
}

function detect(now) {
  if (!MP.ready || !S.camOn || video.readyState < 2) return;
  if (video.currentTime === MP.lastVT) return;
  MP.lastVT = video.currentTime;
  try {
    if (MP.tick++ % 2 === 0) handlePose(MP.pose.detectForVideo(video, now), now);
    else handleFace(MP.face.detectForVideo(video, now), now);
  } catch (e) { console.warn('detect error', e); }
}

/* --- 포즈 분석: 몸 흔들기 / 앞뒤 / 팔 들기 / 기타 스트로크 --- */
const PZ = { prev: null, prevT: 0, wr: [{ dir: 0, last: -9 }, { dir: 0, last: -9 }], lastSwing: -9, trails: [[], []], lm: null };
function handlePose(res, now) {
  const lm = res && res.landmarks && res.landmarks[0];
  if (!lm) { if (S.t - S.poseLastT > 0.8) { S.poseSeen = false; PZ.prev = null; } S.motion *= 0.9; return; }
  S.poseSeen = true; S.poseLastT = S.t; PZ.lm = lm;
  const ar = video.videoWidth / video.videoHeight || 16 / 9;
  const P = i => ({ x: lm[i].x * ar, y: lm[i].y, v: lm[i].visibility ?? 1 });
  const cur = { ls: P(11), rs: P(12), le: P(13), re: P(14), lw: P(15), rw: P(16), n: P(0) };
  cur.c = { x: (cur.ls.x + cur.rs.x) / 2, y: (cur.ls.y + cur.rs.y) / 2 };
  cur.sw = Math.max(0.06, Math.hypot(cur.ls.x - cur.rs.x, cur.ls.y - cur.rs.y));

  // 손목 궤적 (네온 트레일용)
  [15, 16].forEach((id, k) => { if (lm[id].visibility > 0.5) { const p = toScreen(lm[id].x, lm[id].y); PZ.trails[k].push({ x: p.x, y: p.y, t: S.t }); if (PZ.trails[k].length > 14) PZ.trails[k].shift(); } });

  if (PZ.prev) {
    const dt = clamp((now - PZ.prevT) / 1000, 0.016, 0.25), pv = PZ.prev, sw = cur.sw;
    const sp = (a, b) => (a.v > 0.45 && b.v > 0.45) ? Math.hypot(a.x - b.x, a.y - b.y) / dt / sw : 0;
    const wristSp = [sp(cur.lw, pv.lw), sp(cur.rw, pv.rw)], elbowSp = [sp(cur.le, pv.le), sp(cur.re, pv.re)];
    const armSpeed = (wristSp[0] + wristSp[1]) / 2 * 0.7 + (elbowSp[0] + elbowSp[1]) / 2 * 0.3;
    const sway = Math.abs(cur.c.x - pv.c.x) / dt / sw;                 // 좌우 흔들기
    const bounce = Math.abs(cur.c.y - pv.c.y) / dt / sw;               // 헤드뱅/점프
    const lean = Math.abs(cur.sw - pv.sw) / dt / sw;                   // 앞뒤 (어깨폭 변화)
    const armsUp = (cur.lw.v > 0.5 && cur.lw.y < cur.n.y ? 1 : 0) + (cur.rw.v > 0.5 && cur.rw.y < cur.n.y ? 1 : 0);

    // 기타 스트로크: 손목의 빠른 상하 방향 전환
    [[cur.lw, pv.lw], [cur.rw, pv.rw]].forEach(([a, b], k) => {
      if (a.v < 0.45 || b.v < 0.45) return;
      const vy = (a.y - b.y) / dt / sw, w = PZ.wr[k];
      if (Math.abs(vy) > 2.3) {
        const d = Math.sign(vy);
        if (d !== w.dir && S.t - w.last > 0.11) { w.last = S.t; onStrum(clamp(Math.abs(vy) / 8, 0.2, 1), k); }
        w.dir = d;
      }
    });
    // 한쪽 팔 크게 휘두르기
    const maxW = Math.max(...wristSp);
    if (maxW > 7.5 && S.t - PZ.lastSwing > 0.6) { PZ.lastSwing = S.t; onBigSwing(); }
    const both = wristSp[0] > 2.2 && wristSp[1] > 2.2 ? 8 : 0;          // 양팔 동시

    const now2 = S.t; S.strumTimes = S.strumTimes.filter(x => now2 - x < 1.5);
    const strumRate = S.strumTimes.length / 1.5;
    let raw = armSpeed * 6.5 + sway * 15 + bounce * 13 + lean * 16 + armsUp * 11 + strumRate * 4 + both - 5;
    raw = clamp(raw * settings.sens, 0, 115);
    S.motion = lerp(S.motion, raw, 1 - Math.exp(-dt * 5));
  }
  PZ.prev = cur; PZ.prevT = now;
}

/* --- 얼굴 분석: 입 벌림 --- */
let FACE_LM = null;
function handleFace(res, now) {
  const lm = res && res.faceLandmarks && res.faceLandmarks[0];
  if (!lm) { if (S.t - S.face.lastT > 0.6) S.face.seen = false; S.shout = lerp(S.shout, 0, 0.3); return; }
  FACE_LM = lm;
  const vw = video.videoWidth, vh = video.videoHeight;
  const d = (a, b) => Math.hypot((lm[a].x - lm[b].x) * vw, (lm[a].y - lm[b].y) * vh);
  const mar = d(13, 14) / Math.max(1, d(61, 291));
  let jaw = 0;
  const bs = res.faceBlendshapes && res.faceBlendshapes[0];
  if (bs) { const c = bs.categories.find(c => c.categoryName === 'jawOpen'); if (c) jaw = c.score; }
  const open = Math.max(mar, jaw * 0.8) * settings.mouthSens;
  S.shout = lerp(S.shout, open, 0.6);

  // 얼굴 영역 (이펙트가 얼굴을 가리지 않도록)
  let x0 = 1, x1 = 0, y0 = 1, y1 = 0;
  for (let i = 0; i < lm.length; i += 6) { const p = lm[i]; if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y; }
  const a = toScreen(x1, y0), b = toScreen(x0, y1), m = toScreen((lm[13].x + lm[14].x) / 2, (lm[13].y + lm[14].y) / 2);
  Object.assign(S.face, { seen: true, x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y, mx: m.x, my: m.y, lastT: S.t });

  // 입 벌리기 이벤트 (닫았다 다시 열어야 재발동 + 쿨다운)
  const M = CONFIG.mouth;
  if (open < M.rearm) S.mouthArmed = true;
  if (S.mouthArmed && open > M.big && S.t - S.lastHorseT > M.cooldown) {
    S.mouthArmed = false; S.lastHorseT = S.t;
    summonHorse(open > M.huge ? 'huge' : 'big');
  } else if (open > M.small && Math.random() < 0.25) {
    // 작은 반응: 프레임 하단에서 음표가 튀어나옴
    spawnNote(rand(0.1, 0.9) * W, H - 20);
  }
}
const inFace = (x, y) => S.face.seen && x > S.face.x - S.face.w * 0.3 && x < S.face.x + S.face.w * 1.3 && y > S.face.y - S.face.h * 0.35 && y < S.face.y + S.face.h * 1.25;

/* =====================================================================
   EVENTS — 스트로크 / 말 / 레전드
   ===================================================================== */
let lastWord = -9;
function onStrum(k = 0.6) {
  S.strumTimes.push(S.t);
  G.strum && G.strum(k);
  const g = G.screen;
  const lite = !S.camOn;                                   // CAM OFF 은 클릭이 잦으므로 이펙트를 가볍게
  if (!lite || S.strumTimes.length % 2) rings.push({ x: g.x, y: g.y, r: g.size * 0.12, vr: 380 + 300 * k, life: 0.5, max: 0.5, color: pick(['#FFC21A', '#ffffff', '#FF2D95']), w: 6 * k + 2 });
  for (let i = 0; i < (lite ? 1 : 2 + k * 3); i++) spawnNote(g.x + rand(-40, 40), g.y + rand(-40, 40));
  if (S.level >= 2) for (let i = 0; i < (lite ? 3 : 6); i++) spawnSpark(g.x, g.y, pick(['#FFC21A', '#fff', '#FF8A00']), rand(150, 400));
  if (S.state === 'playing') { S.strums++; S.pts.guitar += Math.round(10 + 15 * k); }
}
function onBigSwing() {
  G.bigSwing && G.bigSwing();
  for (let i = 0; i < 3; i++) lightningAtGuitar();
  flash(0.15, '255,230,150');
  if (S.state === 'playing') S.pts.bonus += 40;
}

/* --- 말 --- */
const HORSE_PAL = [
  { body: '#F1F1EC', mane: '#FFB61A', muzzle: '#FFD9B0' },
  { body: '#FFB61A', mane: '#E01F26', muzzle: '#FFE7A6' },
  { body: '#D9DDE2', mane: '#FF7A00', muzzle: '#F4F4F4', metal: 0.6 },
  { body: '#B8733A', mane: '#FFC21A', muzzle: '#E8B98C' },
  { body: '#FFFFFF', mane: '#FF2D95', muzzle: '#FFD2E5' },
];
const horses = [];
function summonHorse(power = 'big', opt = {}) {
  if (horses.length >= CONFIG.maxHorses) return;
  const huge = power === 'huge';
  // 입을 벌려 부른 말 · 글씨는 입에서 튀어나옴
  const fromMouth = !opt.auto && S.camOn && S.face.seen && S.t - S.face.lastT < 0.6;
  const mdir = fromMouth ? (S.face.mx < W / 2 ? 1 : -1) * (Math.random() < 0.8 ? 1 : -1) : 0;
  const climax = S.state === 'playing' && Player.time >= CONFIG.climax[0] && Player.time <= CONFIG.climax[1];
  if (!opt.auto) {
    flash(huge ? 0.42 : 0.3, huge ? '255,230,120' : '255,255,255');
    S.horseBoost = Math.min(30, S.horseBoost + (huge ? 22 : 14));
    if (S.state === 'playing') { S.horses++; S.pts.horse += (huge ? 1000 : 500) * (climax ? 2 : 1); }
    if (fromMouth) popText(pick(CONFIG.horseLines), { x: S.face.mx / W, y: S.face.my / H, mouth: true, dx: mdir * Math.min(280, W * 0.2), dy: -Math.min(140, H * 0.16) });
    else popText(pick(CONFIG.horseLines), { x: 0.5, y: 0.72 });
    if (huge) { S.shake = 12; for (let i = 0; i < 3; i++) setTimeout(() => firework(rand(W * 0.1, W * 0.9), rand(H * 0.15, H * 0.45)), i * 160); }
    if (climax) for (let i = 1; i <= 2; i++) setTimeout(() => summonHorse('big', { auto: true, quiet: true }), i * 230);
  }
  if (!opt.quiet) playNeigh(huge);
  const base = Math.min(W, H) / 640;
  const s = base * (huge ? rand(1.6, 1.9) : rand(0.8, 1.15));
  const dir = fromMouth ? mdir : Math.random() < 0.5 ? 1 : -1;
  const r = Math.random();
  const kind = fromMouth ? 'mouth' : huge ? 'side' : r < 0.28 ? 'pop' : r < 0.4 ? 'spin' : r < 0.55 ? 'hop' : 'side';
  const baseY = H * (huge ? 0.72 : rand(0.62, 0.86));
  const h = {
    dir, s, kind, baseY, y: baseY, t: 0, phase: rand(0, 6), huge,
    x: kind === 'pop' ? (dir > 0 ? W * rand(0.05, 0.25) : W * rand(0.75, 0.95)) : (dir > 0 ? -230 * s : W + 230 * s),
    speed: W * (huge ? 0.62 : rand(0.75, 1.15)), pal: pick(HORSE_PAL), shades: Math.random() < 0.3,
    baseRot: rand(-0.07, 0.07), rot: 0, bob: 0, dustAcc: 0, starAcc: 0,
    lines: Array.from({ length: 6 }, () => ({ y: rand(-70, 50), len: rand(120, 320), o: rand(0, 400) })),
  };
  if (kind === 'pop') h.y = H + 160 * s;
  if (kind === 'mouth') { h.sT = s; h.s = s * 0.1; h.x = h.x0 = S.face.mx; h.y = h.y0 = S.face.my; h.baseY = clamp(S.face.my + H * 0.3, H * 0.6, H * 0.86); h.speed *= 0.9; }
  horses.push(h);
  if (S.state === 'playing' || S.camOn) for (let i = 0; i < 14; i++) spawnStar(h.x + rand(-60, 60) * s, h.y + rand(-80, 40) * s);
}
function updateHorses(dt) {
  for (let i = horses.length - 1; i >= 0; i--) {
    const h = horses[i];
    h.t += dt; h.phase += dt * 15;
    if (h.kind === 'mouth' && h.t < 0.6) {                // 입에서 작게 나와 커지며 뛰쳐나감
      const k = h.t / 0.6; h.s = h.sT * (0.1 + 0.9 * easeOutBack(k));
      h.x = h.x0 + h.dir * W * 0.16 * k; h.y = lerp(h.y0, h.baseY, k * k);
      if (k > 0.98) { h.kind = 'side'; }
    } else if (h.kind === 'pop' && h.t < 0.5) {
      const k = h.t / 0.5; h.y = (H + 160 * h.s) + (h.baseY - (H + 160 * h.s)) * easeOutBack(k); h.x += h.dir * h.speed * dt * 0.3;
    } else {
      h.x += h.dir * h.speed * dt;
      h.y = h.baseY + (h.kind === 'hop' ? -Math.abs(Math.sin(h.t * 4.2)) * 90 * h.s : 0);
    }
    h.bob = -Math.abs(Math.sin(h.phase)) * 13 * h.s;
    h.rot = h.kind === 'spin' ? h.baseRot + clamp((h.t - 0.25) / 0.7, 0, 1) * Math.PI * 2 : h.baseRot + Math.sin(h.phase) * 0.05;
    // 먼지 & 별
    h.dustAcc += dt * (h.huge ? 70 : 38);
    while (h.dustAcc >= 1) { h.dustAcc--; spawnDust(h.x - h.dir * rand(-50, 70) * h.s, h.y + 108 * h.s, h); }
    h.starAcc += dt * 9;
    while (h.starAcc >= 1) { h.starAcc--; spawnStar(h.x - h.dir * 90 * h.s, h.y - rand(20, 90) * h.s); }
    if ((h.dir > 0 && h.x > W + 300 * h.s) || (h.dir < 0 && h.x < -300 * h.s) || h.t > 6) { G.dropHorse && G.dropHorse(h); horses.splice(i, 1); }
  }
}

function leg(c, hx, hy, a1, a2, col) {
  const kx = hx + Math.sin(a1) * 40, ky = hy + Math.cos(a1) * 40, fx = kx + Math.sin(a2) * 38, fy = ky + Math.cos(a2) * 38;
  c.beginPath(); c.moveTo(hx, hy); c.lineTo(kx, ky); c.lineTo(fx, fy);
  c.strokeStyle = '#141414'; c.lineWidth = 27; c.stroke();
  c.strokeStyle = col; c.lineWidth = 16; c.stroke();
  c.save(); c.translate(fx, fy); c.rotate(-a2);
  c.fillStyle = '#2b2b2b'; c.strokeStyle = '#141414'; c.lineWidth = 4;
  c.beginPath(); c.roundRect(-12, -3, 24, 15, 5); c.fill(); c.stroke(); c.restore();
}
function drawHorse(c, h) {
  const p = h.pal, ph = h.phase, O = '#141414';
  c.save(); c.translate(h.x, h.y + h.bob); c.scale(h.dir * h.s, h.s); c.rotate(h.rot);
  c.lineJoin = 'round'; c.lineCap = 'round';
  // 속도선
  c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 5;
  for (const L of h.lines) { const off = (S.t * 700 + L.o) % 200; c.globalAlpha = 0.65; c.beginPath(); c.moveTo(-95 - off * 0.4, L.y); c.lineTo(-95 - off * 0.4 - L.len, L.y); c.stroke(); }
  c.globalAlpha = 1;
  if (G.ready) { c.restore(); return; }
  // 뒷다리/앞다리 (먼 쪽)
  leg(c, 52, 16, 0.25 + Math.sin(ph + 0.6) * 0.8, 0.25 + Math.sin(ph + 0.6) * 0.8 - (0.3 + Math.max(0, Math.sin(ph + 1.5)) * 1.3), p.shade);
  leg(c, -50, 14, -0.1 + Math.sin(ph + Math.PI + 0.6) * 0.7, -0.1 + Math.sin(ph + Math.PI + 0.6) * 0.7 + (0.2 + Math.max(0, Math.sin(ph + Math.PI + 1.4)) * 0.9), p.shade);
  // 꼬리
  for (const [w, col] of [[22, O], [13, p.mane]]) {
    c.strokeStyle = col; c.lineWidth = w;
    for (const k of [0, 1]) { c.beginPath(); c.moveTo(-72, -16 + k * 8); c.bezierCurveTo(-110, -40 + Math.sin(S.t * 22 + k) * 14, -120, 10 + k * 12, -148, -6 + Math.sin(S.t * 18 + k * 2) * 18); c.stroke(); }
  }
  // 목
  c.beginPath(); c.moveTo(28, -18); c.quadraticCurveTo(46, -72, 78, -102); c.lineTo(114, -86); c.quadraticCurveTo(88, -44, 76, 8); c.closePath();
  c.fillStyle = p.body; c.fill(); c.strokeStyle = O; c.lineWidth = 6; c.stroke();
  // 펑크 모히칸 갈기
  const ax = 34, ay = -28, bx = 96, by = -112, len = Math.hypot(bx - ax, by - ay), dx = (bx - ax) / len, dy = (by - ay) / len, nx = dy, ny = -dx;
  c.beginPath(); c.moveTo(ax, ay);
  for (let i = 0; i < 6; i++) {
    const m = (i + 0.5) / 6 * len, e = (i + 1) / 6 * len, sp = 26 + (i % 2) * 8 + Math.sin(S.t * 30 + i) * 3;
    c.lineTo(ax + dx * m - nx * sp - dx * 10, ay + dy * m - ny * sp - dy * 10); c.lineTo(ax + dx * e, ay + dy * e);
  }
  c.closePath(); c.fillStyle = p.mane; c.fill(); c.lineWidth = 4.5; c.stroke();
  // 몸통
  c.beginPath(); c.ellipse(0, 0, 82, 45, 0, 0, Math.PI * 2);
  c.fillStyle = p.body; c.fill();
  c.save(); c.clip();
  c.fillStyle = p.shade; c.beginPath(); c.ellipse(6, 30, 88, 28, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.ellipse(-12, -24, 46, 10, -0.08, 0, Math.PI * 2); c.fill();
  c.restore();
  c.strokeStyle = O; c.lineWidth = 6; c.beginPath(); c.ellipse(0, 0, 82, 45, 0, 0, Math.PI * 2); c.stroke();
  // 번개 무늬
  c.fillStyle = '#FFC21A'; c.strokeStyle = O; c.lineWidth = 3;
  c.beginPath(); c.moveTo(-28, -22); c.lineTo(-6, -22); c.lineTo(-16, -4); c.lineTo(0, -4); c.lineTo(-30, 22); c.lineTo(-20, 2); c.lineTo(-34, 2); c.closePath(); c.fill(); c.stroke();
  // 가까운 다리
  leg(c, 46, 20, 0.25 + Math.sin(ph) * 0.85, 0.25 + Math.sin(ph) * 0.85 - (0.3 + Math.max(0, Math.sin(ph + 0.9)) * 1.3), p.body);
  leg(c, -56, 18, -0.1 + Math.sin(ph + Math.PI) * 0.75, -0.1 + Math.sin(ph + Math.PI) * 0.75 + (0.2 + Math.max(0, Math.sin(ph + Math.PI + 0.8)) * 0.9), p.body);
  // 머리
  c.save(); c.translate(102, -98); c.rotate(0.32 + Math.sin(ph * 2) * 0.06);
  c.lineWidth = 5; c.strokeStyle = O;
  c.beginPath(); c.moveTo(-20, -12); c.lineTo(-16, -48); c.lineTo(0, -16); c.closePath(); c.fillStyle = p.body; c.fill(); c.stroke();
  c.beginPath(); c.moveTo(-15, -17); c.lineTo(-13, -38); c.lineTo(-5, -18); c.closePath(); c.fillStyle = '#FF9EC4'; c.fill();
  c.beginPath(); c.ellipse(8, 0, 36, 25, 0, 0, Math.PI * 2); c.fillStyle = p.body; c.fill(); c.stroke();
  c.beginPath(); c.ellipse(38, 11, 25, 22, 0, 0, Math.PI * 2); c.fillStyle = p.muzzle; c.fill(); c.stroke();
  // 크게 웃는 입
  c.beginPath(); c.moveTo(26, 22); c.quadraticCurveTo(46, 52, 62, 18); c.closePath(); c.fillStyle = '#7A1022'; c.fill(); c.lineWidth = 4; c.stroke();
  c.fillStyle = '#fff'; c.fillRect(34, 20, 20, 7); c.strokeRect(34, 20, 20, 7);
  c.beginPath(); c.ellipse(45, 34, 8, 5, 0, 0, Math.PI * 2); c.fillStyle = '#FF6F91'; c.fill();
  c.fillStyle = O; c.beginPath(); c.ellipse(54, 1, 4, 6, 0.3, 0, Math.PI * 2); c.fill();
  // 눈 / 선글라스
  if (h.shades) {
    c.fillStyle = O; c.beginPath(); c.roundRect(-16, -17, 38, 19, 6); c.fill();
    c.strokeStyle = O; c.lineWidth = 4; c.beginPath(); c.moveTo(-16, -10); c.lineTo(-34, -14); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 3; c.beginPath(); c.moveTo(-6, -13); c.lineTo(2, -5); c.stroke();
  } else {
    c.beginPath(); c.arc(0, -6, 12, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 4; c.strokeStyle = O; c.stroke();
    c.beginPath(); c.arc(4, -5, 6.5, 0, Math.PI * 2); c.fillStyle = O; c.fill();
    c.beginPath(); c.arc(6, -8, 2.3, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill();
  }
  // 앞머리
  c.beginPath(); c.moveTo(-24, -16); c.lineTo(-14, -34); c.lineTo(-6, -18); c.lineTo(4, -32); c.lineTo(6, -14); c.closePath();
  c.fillStyle = p.mane; c.fill(); c.strokeStyle = O; c.lineWidth = 4; c.stroke();
  c.restore();
  c.restore();
}

/* --- 레전드 --- */
function triggerLegend() {
  S.legendT = S.t;
  if (S.state === 'playing') S.pts.bonus += 2000;
  ui.legend.classList.remove('on'); void ui.legend.offsetWidth; ui.legend.classList.add('on');
  flash(0.38, '255,230,120'); S.shake = 10;
  for (let i = 0; i < 9; i++) setTimeout(() => firework(rand(W * 0.08, W * 0.92), rand(H * 0.1, H * 0.5)), i * 170);
  for (let i = 0; i < 90; i++) spawnConfetti(rand(0, W), rand(-H * 0.3, 0));
}

/* --- 팝 텍스트 --- */
function popText(text, { x = 0.5, y = 0.7, small = false, mouth = false, dx = 0, dy = 0 } = {}) {
  const pops = stage.querySelectorAll('.pop'); if (pops.length > 3) pops[0].remove();
  const d = document.createElement('div');
  d.className = 'pop' + (small ? ' sm' : '') + (mouth ? ' mouth' : ''); d.textContent = text;
  if (mouth) { d.style.setProperty('--dx', dx + 'px'); d.style.setProperty('--dy', dy + 'px'); }
  d.style.left = (x * 100) + '%'; d.style.top = (y * 100) + '%';
  stage.appendChild(d); setTimeout(() => d.remove(), 1550);
}

/* --- 타임라인 --- */
function checkTimeline() {
  const ct = Player.time;
  if (ct < S.lastCT - 0.5) CONFIG.timeline.forEach(e => e.fired = e.t < ct);
  S.lastCT = ct;
  for (const e of CONFIG.timeline) {
    if (e.fired || ct < e.t) continue;
    e.fired = true;
    if (ct - e.t > 1.5) continue;
    if (e.type === 'stampede') for (let i = 0; i < e.count; i++) setTimeout(() => summonHorse(i === e.count - 1 && e.count >= 6 ? 'huge' : 'big', { auto: true, quiet: i > 0 }), i * 210);
  }
}

/* =====================================================================
   FX — 파티클 / 번개 / 플래시
   ===================================================================== */
const P = [], rings = [], bolts = [], words = [];
const add = o => { if (P.length < (S.camOn ? CONFIG.maxParticles : 170)) P.push(o); };
const spawnStar = (x, y) => add({ t: 'star', x, y, vx: rand(-120, 120), vy: rand(-160, 20), g: 160, life: rand(0.6, 1), max: 1, size: rand(6, 13), rot: rand(0, 6), vr: rand(-6, 6), color: pick(['#FFC21A', '#ffffff', '#FF2D95', '#5CFF8B']), add: false });
const spawnSpark = (x, y, color, sp) => { const a = rand(0, Math.PI * 2); add({ t: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 220, life: rand(0.4, 0.8), max: 0.8, size: rand(2, 3.5), color, add: true }); };
const spawnNote = (x, y) => add({ t: 'note', x, y, vx: rand(-50, 50), vy: rand(-170, -90), g: -10, life: 1.1, max: 1.1, size: rand(18, 30), rot: rand(-0.4, 0.4), vr: rand(-1, 1), color: pick(['#ffffff', '#FFC21A', '#FF2D95']), ch: pick(['♪', '♫', '♬']), add: false });
const spawnDust = (x, y, h) => add({ t: 'dust', x, y, vx: -h.dir * rand(40, 160) * h.s, vy: rand(-80, -10) * h.s, g: 0, life: rand(0.4, 0.8), max: 0.8, size: rand(8, 20) * h.s, grow: 50 * h.s, color: pick(['232,214,180', '255,240,214', '200,180,150']), add: false });
const spawnFire = (x, y) => add({ t: 'fire', x, y, vx: rand(-40, 40), vy: rand(-220, -90), g: -40, life: rand(0.35, 0.7), max: 0.7, size: rand(8, 18), add: true });
const spawnConfetti = (x, y) => add({ t: 'conf', x, y, vx: rand(-70, 70), vy: rand(60, 190), g: 40, life: rand(3, 4.5), max: 4.5, size: rand(7, 13), rot: rand(0, 6), vr: rand(-8, 8), color: pick(['#FFC21A', '#FF2D95', '#5CFF8B', '#ffffff', '#FF8A00', '#8A5CFF']), add: false });
const spawnDebris = (x, y) => add({ t: 'deb', x, y, vx: rand(-90, 90), vy: rand(-90, 90), g: 30, life: rand(0.8, 1.4), max: 1.4, size: rand(5, 11), rot: rand(0, 6), vr: rand(-5, 5), color: pick(['#ffffff', '#FFC21A', '#8A5CFF', '#7FC1FF']), add: false });
function firework(x, y) {
  if (inFace(x, y)) y = Math.max(20, S.face.y - 80);
  const cols = [pick(['#FFC21A', '#FF2D95', '#5CFF8B', '#7FC1FF', '#FF8A00']), '#ffffff'];
  for (let i = 0; i < 42; i++) spawnSpark(x, y, pick(cols), rand(120, 380));
  rings.push({ x, y, r: 6, vr: 420, life: 0.45, max: 0.45, color: cols[0], w: 4 });
}
function bolt(x1, y1, x2, y2, color) {
  let pts = [[x1, y1], [x2, y2]], disp = Math.hypot(x2 - x1, y2 - y1) * 0.3;
  for (let k = 0; k < 5; k++) {
    const n = [];
    for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1]; n.push(pts[i], [(ax + bx) / 2 + rand(-disp, disp), (ay + by) / 2 + rand(-disp, disp)]); }
    n.push(pts[pts.length - 1]); pts = n; disp *= 0.55;
  }
  if (bolts.length < 12) bolts.push({ pts, life: 0.22, max: 0.22, color });
}
function lightningAtGuitar() {
  const g = G.screen, a = rand(0, Math.PI * 2), r1 = g.size * 0.12, r2 = g.size * rand(0.4, 0.62), a2 = a + rand(-0.6, 0.6);
  bolt(g.x + Math.cos(a) * r1, g.y + Math.sin(a) * r1, g.x + Math.cos(a2) * r2, g.y + Math.sin(a2) * r2, pick(['#7FC1FF', '#FFC21A', '#ffffff', '#C59BFF']));
}
function flash(a, color = '255,255,255') {
  const minI = settings.reduceFlash ? 1.2 : CONFIG.flashMinInterval;
  if (S.t - S.lastFlashT < minI) return;
  S.lastFlashT = S.t; S.flash = Math.min(settings.reduceFlash ? 0.12 : CONFIG.flashMaxAlpha, a); S.flashColor = color;
}

function star(c, r) { c.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.45 : r, a = i * Math.PI / 5 - Math.PI / 2; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); }

const amb = { star: 0, bolt: 0, fire: 0, conf: 0, fw: 0 };
function ambient(dt) {
  if (!S.camOn && S.state !== 'playing') return;
  const lv = S.level, g = G.screen, m = S.camOn ? 1 : 0.35;    // CAM OFF: 주변 이펙트 양 줄임
  dt *= m;
  const rnd = () => { for (let k = 0; k < 3; k++) { const x = rand(0, W), y = rand(0, H); if (!inFace(x, y)) return [x, y]; } return [rand(0, W * 0.2), rand(0, H)]; };
  if (lv >= 2) { amb.star += dt * (lv === 2 ? 5 : lv === 3 ? 11 : 18); while (amb.star >= 1) { amb.star--; const [x, y] = rnd(); Math.random() < 0.5 ? spawnStar(x, y) : spawnDebris(x, y); } }
  if (lv >= 2 && G.ready) { amb.bolt += dt * (lv === 2 ? 1.1 : lv === 3 ? 2.6 : 4); while (amb.bolt >= 1) { amb.bolt--; lightningAtGuitar(); } }
  if (lv >= 3 && G.ready) { amb.fire += dt * (lv === 3 ? 26 : 42); while (amb.fire >= 1) { amb.fire--; const a = rand(0, Math.PI * 2), r = g.size * rand(0.1, 0.3); spawnFire(g.x + Math.cos(a) * r, g.y + Math.sin(a) * r * 0.8); } }
  if (lv === 4) {
    amb.conf += dt * 26; while (amb.conf >= 1) { amb.conf--; spawnConfetti(rand(0, W), -10); }
    amb.fw += dt * 1.2; while (amb.fw >= 1) { amb.fw--; firework(pick([rand(W * 0.05, W * 0.3), rand(W * 0.7, W * 0.95)]), rand(H * 0.1, H * 0.45)); }
  }
}

function updateFx(dt) {
  for (let i = P.length - 1; i >= 0; i--) {
    const p = P[i]; p.life -= dt;
    if (p.life <= 0) { P[i] = P[P.length - 1]; P.pop(); continue; }
    p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.rot !== undefined) p.rot += (p.vr || 0) * dt;
    if (p.t === 'dust') { p.size += p.grow * dt; p.vx *= 0.96; }
    if (p.t === 'conf') { p.vx += Math.sin(S.t * 3 + p.size) * 20 * dt; }
  }
  for (const arr of [rings, bolts, words]) for (let i = arr.length - 1; i >= 0; i--) { arr[i].life -= dt; if (arr[i].life <= 0) arr.splice(i, 1); }
  for (const r of rings) r.r += r.vr * dt;
  for (const w of words) w.y -= 40 * dt;
  S.flash *= Math.exp(-dt * 8);
}

function drawFx() {
  const c = fctx; c.clearRect(0, 0, W, H);
  // 손목 네온 트레일 (움직임 인식 피드백)
  if (S.camOn && S.poseSeen) {
    c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.lineJoin = 'round';
    const col = ['#7FC1FF', '#C59BFF', '#FF2D95', '#FFC21A'][S.level - 1];
    for (const tr of PZ.trails) {
      const pts = tr.filter(p => S.t - p.t < 0.35); if (pts.length < 2) continue;
      for (const [w, a] of [[16, 0.18], [6, 0.55], [2, 0.95]]) {
        c.strokeStyle = w === 2 ? '#ffffff' : col; c.globalAlpha = a * (0.6 + 0.15 * S.level); c.lineWidth = w;
        c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke();
      }
    }
    c.restore();
  }
  // 링 (기타 사운드파)
  for (const r of rings) { c.globalAlpha = r.life / r.max; c.strokeStyle = r.color; c.lineWidth = r.w; c.beginPath(); c.arc(r.x, r.y, r.r, 0, Math.PI * 2); c.stroke(); }
  c.globalAlpha = 1;
  // 말
  for (const h of horses) drawHorse(c, h);
  // 파티클 (normal → additive)
  for (const pass of [false, true]) {
    c.globalCompositeOperation = pass ? 'lighter' : 'source-over';
    for (const p of P) {
      if (p.add !== pass) continue;
      let a = Math.min(1, p.life / p.max * 1.6); if (inFace(p.x, p.y)) a *= 0.18;
      c.globalAlpha = a;
      switch (p.t) {
        case 'star': c.save(); c.translate(p.x, p.y); c.rotate(p.rot); star(c, p.size); c.fillStyle = p.color; c.fill(); c.lineWidth = 2; c.strokeStyle = '#141414'; c.stroke(); c.restore(); break;
        case 'spark': c.strokeStyle = p.color; c.lineWidth = p.size; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04); c.stroke(); break;
        case 'note': c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.font = `700 ${p.size}px "Pretendard Variable", Pretendard`; c.lineWidth = 4; c.strokeStyle = '#141414'; c.strokeText(p.ch, 0, 0); c.fillStyle = p.color; c.fillText(p.ch, 0, 0); c.restore(); break;
        case 'dust': c.fillStyle = `rgba(${p.color},${0.55 * a})`; c.globalAlpha = 1; c.beginPath(); c.arc(p.x, p.y, p.size, 0, Math.PI * 2); c.fill(); break;
        case 'fire': { const k = p.life / p.max; c.fillStyle = k > 0.66 ? '#FFF3A0' : k > 0.33 ? '#FF9A1A' : '#FF3B30'; c.beginPath(); c.arc(p.x, p.y, p.size * (0.4 + k * 0.6), 0, Math.PI * 2); c.fill(); break; }
        case 'conf': c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, Math.cos(p.rot * 1.7)); c.fillStyle = p.color; c.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); c.restore(); break;
        case 'deb': c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.color; c.beginPath(); c.moveTo(0, -p.size); c.lineTo(p.size * 0.7, p.size * 0.6); c.lineTo(-p.size * 0.6, p.size * 0.4); c.closePath(); c.fill(); c.restore(); break;
      }
    }
  }
  c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  // 번개
  c.save(); c.globalCompositeOperation = 'lighter'; c.lineJoin = 'round';
  for (const b of bolts) {
    const a = b.life / b.max;
    for (const [w, col, al] of [[9, b.color, 0.25], [4, b.color, 0.7], [1.6, '#ffffff', 1]]) {
      c.globalAlpha = a * al; c.strokeStyle = col; c.lineWidth = w; c.beginPath(); b.pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke();
    }
  }
  c.restore();
  // 만화 효과음 텍스트
  for (const w of words) {
    const a = w.life / w.max, sc = 1 + (1 - a) * 0.3;
    c.save(); c.globalAlpha = Math.min(1, a * 2); c.translate(w.x, w.y); c.rotate(w.rot); c.scale(sc, sc);
    c.font = `40px Okdandan`; c.textAlign = 'center'; c.lineWidth = 8; c.strokeStyle = '#141414'; c.strokeText(w.text, 0, 0); c.fillStyle = w.color; c.fillText(w.text, 0, 0); c.restore();
  }
  // 플래시 (얼굴 부분은 비워둠)
  if (S.flash > 0.01) {
    const f = S.face;
    if (f.seen) {
      const cx = f.x + f.w / 2, cy = f.y + f.h / 2, r0 = Math.max(f.w, f.h) * 0.75;
      const gr = c.createRadialGradient(cx, cy, r0, cx, cy, r0 * 2.2);
      gr.addColorStop(0, `rgba(${S.flashColor},0)`); gr.addColorStop(1, `rgba(${S.flashColor},${S.flash})`);
      c.fillStyle = gr;
    } else c.fillStyle = `rgba(${S.flashColor},${S.flash})`;
    c.fillRect(0, 0, W, H);
  }
  // 디버그: 인식 포인트
  if (settings.debug && S.camOn) drawDebug(c);
}
const POSE_LINKS = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24]];
function drawDebug(c) {
  c.save(); c.lineWidth = 3; c.strokeStyle = '#5CFF8B'; c.fillStyle = '#FFC21A';
  if (PZ.lm && S.poseSeen) {
    for (const [a, b] of POSE_LINKS) { const p = toScreen(PZ.lm[a].x, PZ.lm[a].y), q = toScreen(PZ.lm[b].x, PZ.lm[b].y); c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke(); }
    for (const i of [0, 11, 12, 13, 14, 15, 16]) { const p = toScreen(PZ.lm[i].x, PZ.lm[i].y); c.beginPath(); c.arc(p.x, p.y, 6, 0, Math.PI * 2); c.fill(); }
  }
  if (FACE_LM && S.face.seen) {
    c.strokeStyle = '#FF2D95'; c.strokeRect(S.face.x, S.face.y, S.face.w, S.face.h);
    c.fillStyle = '#FF2D95'; for (const i of [13, 14, 61, 291]) { const p = toScreen(FACE_LM[i].x, FACE_LM[i].y); c.beginPath(); c.arc(p.x, p.y, 4, 0, Math.PI * 2); c.fill(); }
  }
  c.restore();
}

/* =====================================================================
   BACKGROUND — 무대 조명
   ===================================================================== */
/* 카메라 영상 위에 'screen' 블렌드로 합성되는 조명 레이어. 얼굴 부분은 비워 둔다. */
const hsl = (h, s, l) => { s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return `rgb(${255 * f(0) | 0},${255 * f(8) | 0},${255 * f(4) | 0})`; };
const SPOTS = Array.from({ length: 10 }, () => ({ ph: rand(0, 6), sp: rand(0.6, 1.3), w: rand(0.08, 0.14) }));
const SPOT_COL = [['#9cc9ff'], ['#8A5CFF', '#3FA9FF', '#C59BFF'], ['#FF2D95', '#FFC21A', '#FF3B30'], ['#FF2D95', '#FFC21A', '#5CFF8B', '#7FC1FF', '#FF8A00', '#C59BFF']];
function drawBg(dt) {
  const c = bctx; c.clearRect(0, 0, W, H);
  if (!S.camOn) { drawStageLights(); return; }   // CAM OFF: 무대 조명
  const t = S.t, lv = S.level, live = S.state === 'playing' ? 1 : 0.6;
  c.save(); c.globalCompositeOperation = 'lighter';

  // 컬러 워시 (모서리에서 번지는 무대 조명) — 레벨이 오를수록 강해지고 색이 빨리 바뀜
  const hue = lv === 1 ? 215 : lv === 2 ? 250 + Math.sin(t * 0.8) * 25 : lv === 3 ? (330 + Math.sin(t * 2.4) * 60 + 360) % 360 : (t * 140) % 360;
  const wa = [0.08, 0.2, 0.32, 0.42][lv - 1] * (0.7 + S.energy * 0.6) * live + S.pulse * 0.08 * lv;
  for (const [x, y, dh] of [[0, 0, 0], [W, 0, 40], [0, H, 80], [W, H, 120]]) {
    const g = c.createRadialGradient(x, y, 0, x, y, Math.max(W, H) * 0.7);
    g.addColorStop(0, hsl((hue + (lv >= 3 ? dh : 0)) % 360, 95, 55)); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalAlpha = Math.min(0.7, wa); c.fillStyle = g; c.fillRect(0, 0, W, H);
  }

  // 스포트라이트
  const nSpots = [2, 5, 7, 10][lv - 1], cols = SPOT_COL[lv - 1], speed = [0.4, 0.9, 2.2, 3][lv - 1];
  const inten = (0.05 + 0.05 * lv) * (0.6 + S.energy * 0.9 + S.spot * 0.6) * live;
  for (let i = 0; i < nSpots; i++) {
    const s = SPOTS[i], sx = W * (i + 0.5) / nSpots, ang = Math.sin(t * speed * s.sp + s.ph) * (0.35 + 0.1 * lv);
    const len = H * 1.25, half = len * s.w * (1 + S.spot * 0.4), ex = sx + Math.sin(ang) * len, ey = Math.cos(ang) * len;
    const col = cols[(i + Math.floor(t * (lv >= 3 ? 2 : 0.3))) % cols.length];
    const gr = c.createLinearGradient(sx, 0, ex, ey); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalAlpha = Math.min(0.55, inten); c.fillStyle = gr;
    c.beginPath(); c.moveTo(sx - 6, 0); c.lineTo(sx + 6, 0);
    c.lineTo(ex + Math.cos(ang) * half, ey - Math.sin(ang) * half); c.lineTo(ex - Math.cos(ang) * half, ey + Math.sin(ang) * half); c.closePath(); c.fill();
  }

  // LEVEL 4 네온 스트로브 (화면 양쪽 가장자리)
  if (lv === 4 && !settings.reduceFlash) {
    const e = 70 + S.pulse * 120, a = 0.3 + S.pulse * 0.4;
    for (const [x0, x1, dh] of [[0, e, 0], [W, W - e, 180]]) {
      const g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, hsl((t * 300 + dh) % 360, 100, 60)); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.globalAlpha = a; c.fillStyle = g; c.fillRect(Math.min(x0, x1), 0, e, H);
    }
  }
  c.restore();

  // 얼굴은 비워 둔다
  if (S.face.seen) {
    const f = S.face, cx = f.x + f.w / 2, cy = f.y + f.h / 2, r = Math.max(f.w, f.h) * 0.75;
    const g = c.createRadialGradient(cx, cy, r * 0.6, cx, cy, r * 1.4);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = g; c.fillRect(cx - r * 1.5, cy - r * 1.5, r * 3, r * 3); c.restore();
  }
}


/* =====================================================================
   CAM OFF — 무대 (첨부 무대 이미지) · 허공의 기타 · 관객 · 조명
   ===================================================================== */
const SC = { iw: 1671, ih: 941, k: 1, x: 0, y: 0, img: new Image(), bright: '' };
SC.img.src = '../assets/images/rock-stage.jpg';
const img2s = (u, v) => ({ x: SC.x + u * SC.k, y: SC.y + v * SC.k });
function layoutScene() {
  const k = Math.max(W / SC.iw, H / SC.ih), dw = SC.iw * k, dh = SC.ih * k;
  SC.k = k; SC.x = (W - dw) / 2; SC.y = (H - dh) / 2;
  Object.assign(sceneEl.style, { left: SC.x + 'px', top: SC.y + 'px', width: dw + 'px', height: dh + 'px' });
  const p = img2s(843, 598); hintEl.style.left = p.x + 'px'; hintEl.style.top = p.y + 'px';
}
// 마이크 뒤 허공에 떠 있는 기타 (몸통 중심 · 넥 방향 · 길이)
function offGuitar() {
  const c = img2s(905, 480), t = S.t, a = -0.6 + Math.sin(t * 0.9) * 0.05;
  return { x: c.x + Math.sin(t * 0.7) * 6 * SC.k, y: c.y + Math.sin(t * 1.6) * 10 * SC.k, dx: Math.sin(a), dy: -Math.cos(a), len: 450 * SC.k };
}
function hitGuitar(x, y) {
  const g = G.st; if (!g || g.x == null) return false;
  const bx = g.x, by = g.y, L = g.len;
  if (Math.hypot(x - bx, y - by) < L * 0.27) return true;                         // 몸통
  const ex = bx + g.dx * L * 0.62, ey = by + g.dy * L * 0.62;                     // 넥 · 헤드
  const vx = ex - bx, vy = ey - by, l2 = vx * vx + vy * vy, k = clamp(((x - bx) * vx + (y - by) * vy) / l2, 0, 1);
  return Math.hypot(x - bx - vx * k, y - by - vy * k) < L * 0.075;
}

/* --- 기타 소리 (클릭할 때마다 디스토션 파워코드 스트럼) --- */
let DIST = null; const voices = [];
function guitarChord(k = 0.7) {
  if (!A.ctx) return; resumeAudio();
  const c = A.ctx, t = c.currentTime;
  if (!DIST) { const n = 2048; DIST = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / n * 2 - 1; DIST[i] = Math.tanh(x * 6) * 0.9; } }
  const prog = [82.41, 82.41, 110, 98, 73.42, 82.41, 123.47, 110];                // E E A G D E B A (파워코드 루트)
  const root = prog[Math.floor(S.clicks / 3) % prog.length] * (Math.random() < 0.15 ? 2 : 1);
  const rate = S.strumTimes.filter(x => S.t - x < 1).length, dur = clamp(1.1 - rate * 0.09, 0.28, 1.1);   // 빨리 칠수록 짧게 끊음
  const pre = c.createGain(), sh = c.createWaveShaper(), peak = c.createBiquadFilter(), lp = c.createBiquadFilter(), env = c.createGain();
  pre.gain.value = 3.2; sh.curve = DIST; sh.oversample = '4x';
  peak.type = 'peaking'; peak.frequency.value = 850; peak.Q.value = 0.9; peak.gain.value = 5;
  lp.type = 'lowpass'; lp.frequency.value = 3400;
  env.gain.setValueAtTime(0.0001, t); env.gain.exponentialRampToValueAtTime(0.32 * (0.75 + 0.25 * k), t + 0.008); env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  pre.connect(sh).connect(peak).connect(lp).connect(env).connect(A.sfx);
  [1, 1.4983, 2].forEach((m, i) => {
    for (const det of [-7, 6]) {
      const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = root * m; o.detune.value = det;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.01 + i * 0.012);
      o.connect(g).connect(pre); o.start(t + i * 0.012); o.stop(t + dur + 0.05);
    }
  });
  // 피크 '칙' 소리
  const nb = c.createBuffer(1, c.sampleRate * 0.04, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const ns = c.createBufferSource(), hp = c.createBiquadFilter(), ng = c.createGain(); ns.buffer = nb; hp.type = 'highpass'; hp.frequency.value = 2500; ng.gain.value = 0.12;
  ns.connect(hp).connect(ng).connect(A.sfx); ns.start(t);
  voices.push(env); if (voices.length > 5) { const v = voices.shift(); v.gain.cancelScheduledValues(t); v.gain.setTargetAtTime(0.0001, t, 0.02); }
}
function offClick(x, y) {
  initAudioGraph(); resumeAudio();
  const rate = S.strumTimes.filter(q => S.t - q < 1).length, k = clamp(0.45 + rate * 0.08, 0.45, 1);
  S.clicks++; S.lastClickT = S.t;
  onStrum(k); guitarChord(k);
  if (S.clicks % 6 === 0 && S.level >= 2) lightningAtGuitar();
  if (S.state === 'idle') startPerformance();                                     // 첫 연주에 곡 시작
}

/* --- 관객: 퍼포먼스가 오를수록 객석에 모여듦 (흐릿한 사람 실루엣, 무대는 가리지 않음) --- */
const CROWD = Array.from({ length: 38 }, (_, i) => {
  const row = i % 3;
  return { u: rand(-40, 1711), row, sc: rand(0.85, 1.12) * (1 + row * 0.16), th: 0.04 + (i / 38) * 0.94 + rand(-0.03, 0.03), ph: rand(0, 6),
    arms: Math.random(), wide: rand(0.9, 1.15), a: 0, tone: rand(0, 1) };
}).sort((a, b) => a.row - b.row);
const LIGHT_HUE = () => S.level === 1 ? 275 : S.level === 2 ? 255 + Math.sin(S.t * 0.8) * 30 : (S.t * (S.level === 4 ? 160 : 60)) % 360;
function drawPerson(c, p, x, base, h, lv) {              // 단순한 사람 형체 (머리 + 어깨) — 가볍게
  const head = h * 0.17, sh = h * 0.28 * p.wide;
  const jump = lv >= 3 ? Math.abs(Math.sin(S.t * (CONFIG.simBPM / 60) * Math.PI + p.ph)) * h * 0.05 : 0;
  const y0 = base - h - jump;
  c.beginPath();
  c.moveTo(x + head, y0 + head); c.arc(x, y0 + head, head, 0, Math.PI * 2);
  c.moveTo(x - sh, base); c.quadraticCurveTo(x - sh, y0 + head * 2.3, x - sh * 0.35, y0 + head * 2.15);
  c.lineTo(x + sh * 0.35, y0 + head * 2.15); c.quadraticCurveTo(x + sh, y0 + head * 2.3, x + sh, base); c.closePath();
  c.fill();
  if (lv >= 2 && p.arms < [0, 0, 0.3, 0.55, 0.8][lv]) {   // 손 들기 (무대 위로 넘어가지 않게)
    const len = Math.min(h * 0.42, (y0 + head * 2.4) - img2s(0, 768).y), sway = Math.sin(S.t * 3 + p.ph) * len * 0.15;
    c.beginPath();
    for (const sgn of p.arms < 0.3 ? [1] : [-1, 1]) { const ax = x + sgn * sh * 0.6, ay = y0 + head * 2.4; c.moveTo(ax, ay); c.lineTo(ax + sgn * len * 0.25 + sway, ay - len); }
    c.stroke();
    if (lv === 4 && p.arms < 0.3) { c.fillStyle = 'rgba(255,255,235,.95)'; c.fillRect(x + sh * 0.6 + len * 0.25 + sway - 3, y0 + head * 2.4 - len - 8, 6, 9); c.fillStyle = CROWD_COL; }   // 휴대폰 불빛
  }
}
const CROWD_COL = 'rgba(16,8,26,.93)';
const MIC = { c: null, key: '' };
function micCutout() {                                    // 마이크 컷아웃은 밝기가 바뀔 때만 다시 만듦 (매 프레임 그리지 않음)
  const key = SC.bright + '|' + W + 'x' + H;
  if (MIC.key === key && MIC.c) return MIC.c;
  const k = SC.k, X = u => SC.x + u * k, Y = v => SC.y + v * k;
  const x0 = X(800), y0 = Y(290), w = 90 * k, h = 440 * k;
  const c = MIC.c || document.createElement('canvas'); c.width = Math.ceil(w * DPR); c.height = Math.ceil(h * DPR);
  const g = c.getContext('2d'); g.setTransform(DPR, 0, 0, DPR, -x0 * DPR, -y0 * DPR);
  g.beginPath();
  g.ellipse(X(844), Y(308), 11 * k, 15 * k, 0, 0, Math.PI * 2);
  g.rect(X(838), Y(318), 12 * k, 32 * k); g.rect(X(839.5), Y(340), 8 * k, 365 * k); g.rect(X(837), Y(500), 13 * k, 20 * k);
  g.ellipse(X(843.5), Y(712), 38 * k, 13 * k, 0, 0, Math.PI * 2);
  g.clip(); if (SC.bright) g.filter = SC.bright;
  g.drawImage(SC.img, SC.x, SC.y, SC.iw * k, SC.ih * k);
  MIC.c = c; MIC.key = key; MIC.x = x0; MIC.y = y0; MIC.w = w; MIC.h = h; return c;
}
function drawFront(dt) {
  const c = frctx; c.clearRect(0, 0, W, H);
  if (S.camOn) return;
  if (SC.img.complete && SC.img.naturalWidth) { const m = micCutout(); c.drawImage(m, MIC.x, MIC.y, MIC.w, MIC.h); }   // 마이크는 기타 앞
  // 관객: 퍼포먼스가 오를수록 모여듦
  const g = S.gauge / 100, lv = S.level;
  c.fillStyle = CROWD_COL; c.strokeStyle = CROWD_COL; c.lineCap = 'round';
  for (const p of CROWD) {
    p.a = lerp(p.a, g * 1.08 > p.th ? 1 : 0, 1 - Math.exp(-dt * 3));
    if (p.a < 0.02) continue;
    const h = (150 + p.row * 22) * p.sc * SC.k * 0.78, x = SC.x + p.u * SC.k, base = SC.y + (SC.ih + 12 - p.row * 6) * SC.k + (1 - p.a) * h * 0.5;
    c.globalAlpha = p.a; c.lineWidth = h * 0.065;
    drawPerson(c, p, x, base, h, lv);
  }
  c.globalAlpha = 1;
}

/* --- 무대 조명: 퍼포먼스가 오를수록 화려하게 --- */
const FIXTURES = [[397, 177], [505, 177], [705, 180], [962, 180], [1167, 177], [1275, 177], [175, 65], [1495, 65]];
function drawStageLights() {
  const c = bctx; c.clearRect(0, 0, W, H);
  const g = S.gauge / 100, lv = S.level, t = S.t, k = SC.k, live = S.state === 'playing' ? 1 : 0.7;
  // 무대 밝기 (CSS 필터) — 낮을 땐 어둡게, 높을수록 밝고 선명하게
  const q = v => (Math.round(v * 20) / 20).toFixed(2);       // 밝기는 단계적으로만 바꿈 (매 프레임 다시 그리지 않도록)
  const br = `brightness(${q(0.6 + 0.55 * g)}) saturate(${q(0.9 + 0.6 * g)})`;
  if (br !== SC.bright) { SC.bright = br; sceneEl.style.filter = br; }
  c.save(); c.globalCompositeOperation = 'lighter';
  const hue = LIGHT_HUE();
  const nBeams = [3, 5, 6, 6][lv - 1], spd = [0.25, 0.7, 1.8, 2.8][lv - 1], inten = ([0.1, 0.16, 0.24, 0.3][lv - 1] + S.spot * 0.08 + S.pulse * 0.06 * (lv >= 2)) * live;
  const order = lv === 1 ? [6, 2, 3] : lv === 2 ? [0, 1, 3, 4, 5] : [0, 2, 3, 5, 6, 7];
  for (let n = 0; n < nBeams; n++) {
    const i = order[n], [fu, fv] = FIXTURES[i], f = img2s(fu, fv);
    const sw = Math.sin(t * spd * (0.8 + i * 0.13) + i * 1.7) * (lv === 1 ? 60 : 220 + lv * 40);
    const target = img2s(fu * 0.55 + 843 * 0.45 + sw, 720), half = (lv >= 3 ? 70 : 95) * k;
    const col = lv === 1 ? 'rgba(255,230,255,1)' : `hsl(${(hue + i * (lv >= 3 ? 47 : 18)) % 360},95%,62%)`;
    const gr = c.createLinearGradient(f.x, f.y, target.x, target.y); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalAlpha = Math.min(0.55, inten); c.fillStyle = gr;
    c.beginPath(); c.moveTo(f.x - 8 * k, f.y); c.lineTo(f.x + 8 * k, f.y); c.lineTo(target.x + half, target.y); c.lineTo(target.x - half, target.y); c.closePath(); c.fill();
  }
  // 조명기 발광
  for (const [fu, fv] of FIXTURES) {
    const f = img2s(fu, fv), r = (40 + 50 * g + S.pulse * 40 * (lv >= 3)) * k;
    const gr = c.createRadialGradient(f.x, f.y, 0, f.x, f.y, r); gr.addColorStop(0, lv >= 3 ? `hsl(${(hue + fu) % 360},100%,80%)` : '#f3e6ff'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalAlpha = 0.25 + 0.45 * g; c.fillStyle = gr; c.fillRect(f.x - r, f.y - r, r * 2, r * 2);
  }
  // 무대 바닥 컬러 워시
  if (lv >= 2) {
    const p = img2s(843, 690), rx = 700 * k, gr = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, rx);
    gr.addColorStop(0, `hsl(${hue % 360},95%,58%)`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalAlpha = (0.12 + 0.1 * (lv - 2) + S.pulse * 0.12) * live; c.save(); c.translate(p.x, p.y); c.scale(1, 0.25); c.translate(-p.x, -p.y);
    c.fillStyle = gr; c.fillRect(p.x - rx, p.y - rx, rx * 2, rx * 2); c.restore();
  }
  // LV4: 레이저 + 스트로브
  if (lv === 4) {
    c.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const side = i % 2 ? 1 : -1, o = img2s(side > 0 ? 1495 : 175, 65), a = Math.sin(t * 2.3 + i) * 0.5 + (side > 0 ? 2.1 : 1.05);
      c.strokeStyle = `hsl(${(hue + i * 90) % 360},100%,60%)`; c.globalAlpha = 0.5; c.lineWidth = 2;
      c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(o.x + Math.cos(a) * W * 1.2, o.y + Math.sin(a) * W * 1.2); c.stroke();
    }
    if (!settings.reduceFlash && S.pulse > 0.6) { c.globalAlpha = S.pulse * 0.12; c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); }
  }
  c.restore();
}
function updateHint() {
  const show = !S.camOn && S.t - (S.lastClickT ?? -99) > 4 && S.state !== 'ended';
  hintEl.classList.toggle('hide', !show);
}

/* =====================================================================
   SUNGLASSES — 퍼포먼스 만땅이면 사용자 눈에 선글라스 (게이지가 내려가면 벗겨짐)
   ===================================================================== */
const SG = { on: false, k: 0, x: 0, y: 0, w: 0, a: 0, init: false, onT: -9 };
function updateShades(dt) {
  const can = S.camOn && S.face.seen && FACE_LM;
  const want = can && S.level === 4;                       // ROCK LEGEND 단계면 착용, 내려가면 벗겨짐
  if (want && !SG.on) { SG.on = true; SG.onT = S.t; }
  if (!want && SG.on) SG.on = false;
  SG.k = clamp(SG.k + (SG.on ? dt / 0.5 : -dt / 0.35), 0, 1);
  if (FACE_LM && S.face.seen) {
    let L = toScreen(FACE_LM[33].x, FACE_LM[33].y), Rr = toScreen(FACE_LM[263].x, FACE_LM[263].y);
    if (Rr.x < L.x) [L, Rr] = [Rr, L];
    const br = toScreen(FACE_LM[168].x, FACE_LM[168].y);
    const tx = (L.x + Rr.x) / 2, ty = lerp((L.y + Rr.y) / 2, br.y, 0.15), tw = Math.hypot(Rr.x - L.x, Rr.y - L.y), ta = Math.atan2(Rr.y - L.y, Rr.x - L.x);
    if (!SG.init) Object.assign(SG, { x: tx, y: ty, w: tw, a: ta, init: true });
    const q = 1 - Math.exp(-dt * 22);
    SG.x = lerp(SG.x, tx, q); SG.y = lerp(SG.y, ty, q); SG.w = lerp(SG.w, tw, q); SG.a = lerp(SG.a, ta, q);
  }
  if (SG.on && S.t - SG.onT > 0.42 && S.t - SG.onT < 0.42 + dt * 1.5) {         // 착용 순간 반짝
    for (let i = 0; i < 16; i++) spawnSpark(SG.x + rand(-SG.w * 0.7, SG.w * 0.7), SG.y + rand(-SG.w * 0.2, SG.w * 0.2), pick(['#ffffff', '#FFC21A', '#FF2D95']), rand(120, 320));
  }
}
function drawShades(c) {
  if (SG.k <= 0 || !SG.init) return;
  const k = SG.k, drop = SG.on ? (1 - easeOutBack(k)) : (1 - k);
  c.save(); c.globalAlpha = Math.min(1, k * 2.5);
  c.translate(SG.x, SG.y - drop * (SG.on ? H * 0.45 : SG.w * 0.8)); c.rotate(SG.a + (SG.on ? drop * 0.4 : -drop * 0.3));
  const s = SG.w / 100; c.scale(s, s);
  // 별 모양 락스타 선글라스 (금색 테 + 핑크·보라 그라데이션 렌즈)
  const starPath = (cx, cy, R, r, rot) => { c.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? r : R, a = rot + i * Math.PI / 5 - Math.PI / 2; c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } c.closePath(); };
  c.lineJoin = 'round'; c.lineCap = 'round';
  c.strokeStyle = '#E0A21A'; c.lineWidth = 5;                       // 다리
  c.beginPath(); c.moveTo(-58, -8); c.lineTo(-76, -12); c.moveTo(58, -8); c.lineTo(76, -12); c.stroke();
  for (const sx of [-1, 1]) {
    const cx = sx * 31, cy = 0, rot = sx * 0.12;
    starPath(cx, cy, 30, 15, rot);
    const gr = c.createLinearGradient(cx, -30, cx, 28); gr.addColorStop(0, '#2a0f3d'); gr.addColorStop(0.5, '#7a1f8f'); gr.addColorStop(1, '#ff4fa8');
    c.fillStyle = gr; c.fill();
    c.save(); c.clip();
    c.globalAlpha *= 0.5; c.fillStyle = '#ffffff';
    c.beginPath(); c.ellipse(cx - 9, cy - 9, 5, 11, 0.6, 0, Math.PI * 2); c.fill();      // 반사광
    const sweep = ((S.t * 0.7) % 1.8) * 90 - 50;
    c.globalAlpha = 0.3; c.fillRect(cx + sweep, -32, 7, 64);
    c.restore();
    starPath(cx, cy, 30, 15, rot); c.strokeStyle = '#FFC93A'; c.lineWidth = 4.5; c.stroke();
    starPath(cx, cy, 30, 15, rot); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.2; c.stroke();
  }
  c.strokeStyle = '#FFC93A'; c.lineWidth = 4.5; c.beginPath(); c.moveTo(-9, -6); c.quadraticCurveTo(0, -13, 9, -6); c.stroke();   // 브릿지
  // 반짝이 별
  const tw = 0.5 + 0.5 * Math.sin(S.t * 6);
  c.fillStyle = '#ffffff'; c.globalAlpha *= tw;
  for (const [px, py, r] of [[-52, -26, 6], [56, 20, 5]]) { c.beginPath(); c.moveTo(px, py - r); c.lineTo(px + r * 0.25, py - r * 0.25); c.lineTo(px + r, py); c.lineTo(px + r * 0.25, py + r * 0.25); c.lineTo(px, py + r); c.lineTo(px - r * 0.25, py + r * 0.25); c.lineTo(px - r, py); c.lineTo(px - r * 0.25, py - r * 0.25); c.closePath(); c.fill(); }
  c.restore();
}

/* =====================================================================
   GAME LOOP
   ===================================================================== */
function updateGame(dt) {
  const playing = S.state === 'playing';
  S.horseBoost = Math.max(0, S.horseBoost - dt * 5);
  let target = 0;
  if (S.camOn) target = S.motion + (S.shout > CONFIG.mouth.small ? 7 : 0) + S.horseBoost;
  else {                                                         // CAM OFF: 기타를 빨리 누를수록 퍼포먼스 상승
    S.strumTimes = S.strumTimes.filter(x => S.t - x < 1.5);
    target = S.strumTimes.length / 1.5 * 19 + S.horseBoost;
  }
  target = clamp(target, 0, 100);
  S.gauge += (target - S.gauge) * (1 - Math.exp(-(target > S.gauge ? 3.2 : 0.85) * dt));

  const L = CONFIG.levels;
  let lv = S.gauge >= L[3] ? 4 : S.gauge >= L[2] ? 3 : S.gauge >= L[1] ? 2 : 1;
  if (lv < S.level && S.gauge > L[S.level - 1] - 5) lv = S.level;      // 히스테리시스
  S.level = lv;
  if (playing) {
    S.maxLevel = Math.max(S.maxLevel, lv);
    S.pts.move += S.gauge * dt * 2; S.gaugeSum += S.gauge * dt; S.gaugeN += dt;
    checkTimeline();
  }
  if (S.gauge >= 97 && S.t - S.legendT > 12 && (S.camOn || playing)) triggerLegend();
  ambient(dt);
  S.shake *= Math.exp(-dt * 9);
  const sh = S.shake;
  shakeEl.style.transform = sh > 0.3 ? `translate(${rand(-sh, sh).toFixed(1)}px,${rand(-sh, sh).toFixed(1)}px)` : '';
}

let hudTick = 0;
function updateHUD() {
  if (++hudTick % 2) return;
  const tm = Player.time, du = Player.duration || 0;
  ui.tCur.textContent = fmt(tm); if (du) ui.tDur.textContent = fmt(du);
  ui.progFill.style.width = (du ? tm / du * 100 : 0) + '%';
  ui.gaugeFill.style.width = S.gauge.toFixed(1) + '%';
  ui.gnum.textContent = Math.round(S.gauge);
  const ln = `<span>LV.${S.level}</span>${CONFIG.levelNames[S.level - 1]}`;
  if (ui.lvl.innerHTML !== ln) ui.lvl.innerHTML = ln;
  ui.playIco.innerHTML = Player.playing ? '<path d="M3 2h3.6v12H3zM9.4 2H13v12H9.4z" fill="#121212"/>' : '<path d="M3 1.5v13l11-6.5z" fill="#121212"/>';
}
const totalScore = () => Math.round(S.pts.move + S.pts.guitar + S.pts.horse + S.pts.bonus + (S.maxLevel - 1) * 500);

let lastT = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000)); lastT = now; S.t += dt;
  analyze(dt);
  detect(now);
  updateGame(dt);
  drawBg(dt);
  updateHorses(dt);
  updateFx(dt);
  updateShades(dt);
  drawFx();
  drawShades(fctx);
  drawFront(dt);
  updateHint();
  if (G.ready) G.update(dt);
  updateHUD();
}

/* =====================================================================
   FLOW — 카메라 / 공연 / 종료
   ===================================================================== */
async function camOn() {
  initAudioGraph(); resumeAudio();
  ui.camBtn.disabled = true;
  setStatus('cam', 'loading');
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    camFail(window.isSecureContext ? '이 브라우저는 카메라를 지원하지 않습니다.' : '카메라는 HTTPS 또는 localhost 환경에서만 사용할 수 있습니다.'); return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    video.srcObject = stream;
    await new Promise(r => { if (video.readyState >= 1) r(); else video.onloadedmetadata = r; });
    await video.play();
    S.camOn = true; S.state = 'camera';
    frameEl.classList.add('on'); stage.classList.remove('off'); layout();
    if (S.state === 'playing' || S.state === 'paused') { Player.pause(); }
    setStatus('cam', 'ok');
    ui.camBtn.disabled = false; ui.camBtn.textContent = 'CAM OFF'; ui.hud.hidden = false;
    startPerformance();
  } catch (e) {
    const msg = {
      NotAllowedError: '카메라 권한이 거부되었습니다. 주소창의 카메라 아이콘에서 권한을 허용한 뒤 다시 시도해 주세요.',
      NotFoundError: '연결된 카메라를 찾을 수 없습니다.',
      NotReadableError: '다른 앱이 카메라를 사용 중입니다. 다른 앱을 닫고 다시 시도해 주세요.',
      OverconstrainedError: '카메라 설정을 맞출 수 없습니다.',
      SecurityError: '보안 정책 때문에 카메라를 사용할 수 없습니다. HTTPS 또는 localhost로 열어 주세요.',
    }[e.name] || ('카메라를 켤 수 없습니다: ' + (e.message || e.name));
    camFail(msg);
  }
}
function camFail(msg) {
  setStatus('cam', 'fail');
  toast(msg, 'err', 9000);
  ui.camBtn.disabled = false;
  ui.hud.hidden = false;
}

function resetStats() {
  Object.assign(S, { strums: 0, horses: 0, maxLevel: 1, gaugeSum: 0, gaugeN: 0, strumTimes: [], lastCT: 0, legendT: -99 });
  S.pts = { move: 0, guitar: 0, horse: 0, bonus: 0 };
  CONFIG.timeline.forEach(e => e.fired = false);
}
async function startPerformance() {
  initAudioGraph(); resumeAudio();
  if (!S.trackOk) {
    toast('음악 파일(music.mp3)을 찾지 못했습니다. MP3 버튼으로 음악 파일을 선택해 주세요.', 'warn');
    S.pendingStart = true; return;
  }
  resetStats(); Player.seek(0);
  try { await Player.play(); }
  catch (e) { toast('음악을 재생할 수 없습니다 (' + (e.message || e.name) + '). 버튼을 다시 눌러 주세요.', 'err'); return; }
  S.state = 'playing';
  ui.end.hidden = true; ui.hud.hidden = false;
}
function togglePlay() {
  if (S.state === 'playing') { Player.pause(); S.state = 'paused'; }
  else if (S.state === 'paused') { Player.play().then(() => S.state = 'playing').catch(e => toast('재생 실패: ' + e.message, 'err')); }
  else if (S.state !== 'ended') startPerformance();
  else replay();
}
function onTrackEnded() { if (S.state === 'playing' || S.state === 'paused') endPerformance(); }
function endPerformance() {
  S.state = 'ended'; Player.pause();
  const total = totalScore();
  $('#eLevel').textContent = `LV.${S.maxLevel} ${CONFIG.levelNames[S.maxLevel - 1]}`;
  $('#eHorse').textContent = S.horses;
  $('#eMove').textContent = Math.round(S.pts.move).toLocaleString();
  ui.end.hidden = false;
  onGameResult({ score: total, maxLevel: S.maxLevel, horses: S.horses, mode: S.camOn ? 'cam' : 'screen' });   // 0번 구역으로 결과 보내기
  const el = $('#endScore'), t0 = performance.now();
  const tick = () => { const k = Math.min(1, (performance.now() - t0) / 1600); el.textContent = Math.round(total * (1 - Math.pow(1 - k, 3))).toLocaleString(); if (k < 1) requestAnimationFrame(tick); };
  tick();
  for (let i = 0; i < 120; i++) spawnConfetti(rand(0, W), rand(-H * 0.4, 0));
}
async function replay() {
  ui.end.hidden = true;
  await startPerformance();
}

/* =====================================================================
   WIRING
   ===================================================================== */
ui.camBtn.addEventListener('click', () => {
  if (S.camOn) { camOff(); return; }
  openList(false);
  // 오디오 요소 재생 잠금 해제 (클릭 순간에)
  if (Player.mode === 'element') { audio.muted = true; audio.play().then(() => { audio.pause(); audio.muted = false; }).catch(() => { audio.muted = false; }); }
  camOn();
});
function camOff() {
  const st = video.srcObject; if (st) st.getTracks().forEach(t => t.stop());
  video.srcObject = null; S.camOn = false; S.state = 'idle';
  Player.pause(); Player.seek(0);
  frameEl.classList.remove('on'); stage.classList.add('off'); ui.end.hidden = true;
  SG.on = false; SG.k = 0; SG.init = false; S.lastClickT = -99;
  horses.forEach(h => G.dropHorse && G.dropHorse(h)); horses.length = 0; P.length = 0;
  S.face.seen = false; S.poseSeen = false; PZ.lm = null; S.gauge = 0; S.level = 1;
  ui.camBtn.textContent = 'CAM ON';
}
ui.playBtn.addEventListener('click', () => { initAudioGraph(); resumeAudio(); togglePlay(); });
ui.restartBtn.addEventListener('click', () => { if (S.state === 'playing' || S.state === 'paused') { resetStats(); Player.seek(0); if (!Player.playing) Player.play().then(() => S.state = 'playing'); else S.state = 'playing'; } else startPerformance(); });
ui.vol.addEventListener('input', () => Player.setVolume(+ui.vol.value));
ui.trackBtn.addEventListener('click', e => { e.stopPropagation(); openList(ui.tlist.hidden); });
ui.tlist.addEventListener('click', e => e.stopPropagation());
document.addEventListener('click', e => { if (!ui.tlist.hidden && !ui.tlist.contains(e.target) && !ui.trackBtn.contains(e.target)) openList(false); });
ui.prevBtn.addEventListener('click', () => selectTrack((TR.cur - 1 + TR.list.length) % TR.list.length));
ui.nextBtn.addEventListener('click', () => selectTrack((TR.cur + 1) % TR.list.length));
// CAM OFF: 허공의 기타를 클릭(터치)하면 연주
const stageXY = e => { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
stage.addEventListener('pointerdown', e => {
  if (S.camOn || e.target.closest('#hud, #cta, #end, #toasts, #tlist')) return;
  const p = stageXY(e); if (hitGuitar(p.x, p.y)) { e.preventDefault(); offClick(p.x, p.y); }
});
stage.addEventListener('pointermove', e => { if (S.camOn) { stage.style.cursor = ''; return; } const p = stageXY(e); stage.style.cursor = hitGuitar(p.x, p.y) && !e.target.closest('#hud, #cta, #end') ? 'pointer' : ''; });
ui.fileBtn.addEventListener('click', () => ui.fileIn.click());
$('#menuFile').addEventListener('click', () => ui.fileIn.click());
ui.fileIn.addEventListener('change', () => { loadFile(ui.fileIn.files[0]); ui.fileIn.value = ''; });
$('#replayBtn').addEventListener('click', replay);
ui.menuBtn.addEventListener('click', () => { ui.menu.hidden = !ui.menu.hidden; ui.menuBtn.classList.toggle('open', !ui.menu.hidden); });
document.addEventListener('click', e => { if (!ui.menu.hidden && !ui.menu.contains(e.target) && !ui.menuBtn.contains(e.target)) { ui.menu.hidden = true; ui.menuBtn.classList.remove('open'); } });
$('#sens').addEventListener('input', e => settings.sens = +e.target.value);
$('#mouthSens').addEventListener('input', e => settings.mouthSens = +e.target.value);
$('#reduceFlash').addEventListener('change', e => settings.reduceFlash = e.target.checked);
$('#debug').addEventListener('change', e => settings.debug = e.target.checked);

// 진행 바 탐색
let seeking = false;
const seekTo = e => { const r = ui.prog.getBoundingClientRect(); if (Player.duration) { Player.seek(clamp((e.clientX - r.left) / r.width, 0, 1) * Player.duration); } };
ui.prog.addEventListener('pointerdown', e => { seeking = true; ui.prog.setPointerCapture(e.pointerId); seekTo(e); });
ui.prog.addEventListener('pointermove', e => { if (seeking) seekTo(e); });
ui.prog.addEventListener('pointerup', () => seeking = false);

// 키보드 (테스트 / 접근성)
window.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  if (k === 'h') { initAudioGraph(); resumeAudio(); S.lastHorseT = S.t; summonHorse('big'); }
  else if (k === 'j') { initAudioGraph(); resumeAudio(); summonHorse('huge'); }
  else if (k === 'g') onStrum(rand(0.5, 1));
  else if (k === ' ' && S.state !== 'idle') { e.preventDefault(); togglePlay(); }
});

window.addEventListener('resize', layout);
video.addEventListener('resize', layout);
document.addEventListener('visibilitychange', () => { if (document.hidden && S.state === 'playing') { Player.pause(); S.state = 'paused'; } });

/* ---------- BOOT ---------- */
layout();
requestAnimationFrame(loop);
window.ROCKSTAR = { handleFace, S, PZ, summonHorse, triggerLegend, onStrum, offClick, TR, selectTrack, SG, G, Player }; // 디버그용
initAudioGraph();
renderTrackList();
loadDefaultTrack();
initThree();
initVision();
