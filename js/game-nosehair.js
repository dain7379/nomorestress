/* =============================================================
   NO MORE STRESS — 코털 뽑기 · NOSE HAIR (game/game-nosehair.html 전용)
   -------------------------------------------------------------
   목차
   0. 게임 결과 모으기          ← 나중에 CHART 에 저장할 때 여기만 고치면 돼요
   1. 설정값                   ← 코털 종류 · 길이 · 당기는 시간 · 출렁임 세기는 여기서
   2. 화면 요소 · 게임 상태
   3. 효과음 (Web Audio 로 합성 — 외부 파일 없음)
   4. 캔버스 크기 맞추기
   5. 코 위치 — 캠 없이(그림 코) / 캠(얼굴 인식)
   6. 코털 만들기 · 다시 자라기
   7. 코털 모양 계산 (종류별)
   8. 그리기 — 그림 코 · 콧구멍 깊이 · 코털
   9. 뽑기 — 선택 · 자동으로 당기기 · 뽁!
   10. 연출 — 콧구멍 출렁임 · 클로즈업 · 흔들림 · 잔상
   11. 캠 켜고 끄기 · 얼굴 인식 (MediaPipe Face Landmarker)
   12. 손으로 집어 뽑기 (MediaPipe Hand Landmarker — 엄지 · 검지 집기)
   13. 마우스 · 터치 · 버튼
   14. 매 프레임 움직임 · 시작
   길이 단위: 코털 길이 등은 "코 너비"를 1로 본 비율이에요. (코가 크게 찍히면 코털도 커져요)
   ============================================================= */


/* ---------- 0. 게임 결과 모으기 ----------
   코털을 하나 뽑을 때마다, 그리고 페이지를 떠날 때 불려요.
   result = { mode('classic'|'webcam'), pulled(뽑은 개수),
              byType({ long, spring, short, kinky } 종류별 뽑은 개수), playSec(플레이 시간 초) }
   지금은 다음 페이지에서 쓸 수 있게 잠시 보관만 해요. */
function onGameResult(result) {
  try { sessionStorage.setItem('nms:lastGame', JSON.stringify({ game: 'nosehair', at: Date.now(), ...result })); } catch (e) {}
}


(function () {
  'use strict';

  /* ---------- 1. 설정값 ---------- */
  const CFG = {
    HAIR_COUNT: 7,          // 화면에 있는 코털 수
    REGROW_DELAY: 1.1,      // 뽑힌 뒤 새 코털이 나기까지 (초)
    GROW_TIME: 0.9,         // 코털이 자라나는 시간 (초) — 쑥 커졌다가 살짝 줄어들며 자리 잡아요
    LEN_MUL: [0.65, 1.75],  // 털마다 길이를 이 범위에서 서로 다르게 곱해요 (과장)
    // 코털 종류 — len: 길이(코 너비 비율), width: 굵기, pullTime: 자동으로 당겨지는 시간(초), jelly: 출렁임 세기
    //            pull: 손으로 뽑을 때 당겨야 하는 거리 (코 너비 비율 — 클수록 질겨요)
    TYPES: {
      long:   { label: '긴 직모',     len: [0.60, 0.80], width: [2.4, 3.0], pullTime: 1.0,  jelly: 1.0,  pull: 0.45 },
      spring: { label: '스프링형',    len: [0.32, 0.44], width: [2.2, 2.8], pullTime: 1.5,  jelly: 1.1,  pull: 0.85 },
      short:  { label: '짧고 굵은 털', len: [0.20, 0.28], width: [4.2, 5.0], pullTime: 0.75, jelly: 1.35, pull: 0.28 },
      kinky:  { label: '잔곱슬형',    len: [0.40, 0.55], width: [1.5, 1.9], pullTime: 1.1,  jelly: 0.9,  pull: 0.4 }
    },
    // 손으로 집기
    HAND: {
      PINCH_ON: 0.32,       // 엄지-검지 거리가 손 크기의 이 비율보다 가까우면 "집음"
      PINCH_OFF: 0.46,      // 이 비율보다 벌어지면 "놓음" (두 값 사이에서는 그대로 유지 → 깜빡임 방지)
      GRAB: 0.1,            // 코털을 잡을 수 있는 거리 (코 너비 비율)
      FAST: 8,              // 이 속도(코 너비/초)보다 빠르게 당기면 "홱 잡아챔" → 더 일찍, 더 강한 반동으로 뽑혀요
      YANK_FROM: 0.35,      // 홱 잡아채서 뽑으려면 최소 이만큼(0~1)은 당겨져 있어야 해요
      LOST_MS: 250          // 손이 이 시간(ms) 동안 안 보이면 잡은 코털을 놓아요
    },
    JELLY: { amp: 0.42, decay: 2.6, freq: 12 },   // 콧구멍 출렁임: 세기 · 줄어드는 빠르기 · 떨림 빠르기 (크게 과장)
    WARP_R: 1.35,           // 출렁이는 범위 (코 너비 비율 — 클수록 코 전체가 출렁여요)
    TENSION: 0.26,          // 뽑히기 직전 코가 당겨져 늘어나는 정도
    ZOOM: 0,                // 뽑힐 때 화면 전체 클로즈업 (0 = 끔 · 예전 값 0.3)
    SHAKE: 0,               // 화면 흔들림 (0 = 끔 · 예전 값 12)
    BLUR: 0.5,              // 잔상(모션 블러) 진하기 0~1
    // 얼굴 인식 프로그램 — 뾱뾱이 게임과 같은 버전으로 고정
    MP_URL: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs',
    MP_WASM: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
    MODEL: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
    HAND_MODEL: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'
  };


  /* ---------- 2. 화면 요소 · 게임 상태 ---------- */
  const $ = id => document.getElementById(id);
  const el = {
    play: $('nhPlay'), canvas: $('nhCanvas'), video: $('nhVideo'),
    hint: $('nhHint'), chip: $('nhChip'), handChip: $('nhHandChip'), toast: $('nhToast'),
    pulled: $('stPulled'), btnCam: $('btnWebcam'), btnSound: $('btnSound')
  };
  if (!el.canvas) return;

  const ctx = el.canvas.getContext('2d');
  // 보이지 않는 작업용 캔버스: scene(장면) → warp(출렁임 적용) → 화면
  const scene = document.createElement('canvas'), sctx = scene.getContext('2d');
  const warp = document.createElement('canvas'), wctx = warp.getContext('2d');
  const prev = document.createElement('canvas'), pctx = prev.getContext('2d');

  // 사이트 색 (css/game-common.css 의 변수에서 읽어요)
  const css = getComputedStyle(document.documentElement);
  const COL = {
    bg: (css.getPropertyValue('--c-bg') || '#f2f0e8').trim(),
    text: (css.getPropertyValue('--c-text') || '#3a3345').trim(),
    point: (css.getPropertyValue('--c-point') || '#aca0cc').trim(),
    accent: (css.getPropertyValue('--c-accent') || '#bdf162').trim()
  };
  const TEXT_RGB = '58, 51, 69';   // --c-text 를 투명하게 쓸 때

  const TAU = Math.PI * 2;
  const clamp = x => Math.max(0, Math.min(1, x));
  const lerp = (a, b, k) => a + (b - a) * k;
  const rand = (a, b) => a + Math.random() * (b - a);
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  const S = {
    mode: 'screen',              // 'screen' = 캠 없이(그림 코) / 'cam' = 웹캠
    W: 1, H: 1, dpr: 1,
    nose: null,                  // 코 위치 { cx, cy, w, angle, nostrils:[{x,y,rx,ry}, …] }
    noseFresh: true,
    hairs: [], flyers: [],       // 붙어 있는 코털 / 뽑혀서 날아가는 코털
    active: null,                // 지금 당겨지고 있는 코털
    tension: 0,                  // 뽑히기 직전 당겨지는 긴장감 0~1
    fx: { t: 99, amp: 0, a: Math.PI / 2 },   // 뽁! 연출 (t = 뽑힌 뒤 지난 시간)
    view: { zx: 0, zy: 0, Z: 1, shx: 0, shy: 0 },
    pulled: 0,
    byType: { long: 0, spring: 0, short: 0, kinky: 0 },
    sound: true, sndT: 0, time: 0,
    startAt: Date.now(),
    cam: { stream: null, landmarker: null, lastTime: -1, seen: 0, found: false, busy: false, frameNo: 0 },
    // 손: 집는 지점(x, y) · 엄지/검지 끝 · 속도 · 집었는지 · 잡은 코털 · 잡을 수 있는 코털
    hand: {
      landmarker: null, visible: false, seen: 0, lastAt: 0,
      x: 0, y: 0, thumb: null, index: null, vx: 0, vy: 0, speed: 0,
      pinch: false, held: null, hover: null, burst: 9
    }
  };


  /* ---------- 3. 효과음 (Web Audio 로 합성) ---------- */
  const SND = {
    ac: null, buf: null,
    ensure() {
      if (!this.ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ac = new AC();
        const n = this.ac.sampleRate;
        this.buf = this.ac.createBuffer(1, n, n);
        const d = this.buf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      }
      if (this.ac.state === 'suspended') this.ac.resume();
      return this.ac;
    },
    ok() { return S.sound && this.ac && this.ac.state === 'running'; },
    env(g, t, peak, dur) {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    },
    // 음 하나 (f0 → f1 으로 음높이가 바뀌어요. lfo 는 떨림)
    tone(type, f0, f1, dur, peak, lfo) {
      if (!this.ok()) return;
      const ac = this.ac, t = ac.currentTime;
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      if (lfo) {
        const l = ac.createOscillator(), lg = ac.createGain();
        l.frequency.value = lfo.rate;
        lg.gain.setValueAtTime(lfo.depth, t);
        lg.gain.exponentialRampToValueAtTime(1, t + dur);
        l.connect(lg).connect(o.frequency);
        l.start(t); l.stop(t + dur + 0.05);
      }
      this.env(g, t, peak, dur);
      o.connect(g).connect(ac.destination);
      o.start(t); o.stop(t + dur + 0.05);
    },
    // 바람·마찰 같은 잡음
    noise(dur, freq, q, peak) {
      if (!this.ok()) return;
      const ac = this.ac, t = ac.currentTime;
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = this.buf;
      f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
      this.env(g, t, peak, dur);
      s.connect(f).connect(g).connect(ac.destination);
      s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
    },
    friction() { this.noise(0.06, rand(2200, 3400), 1.4, 0.07); },                    // 당기는 동안 마찰음
    tension(k) { const f = 320 + 900 * k; this.tone('triangle', f, f * 1.06, 0.07, 0.04); }, // 뽑히기 직전 긴장음
    pop() { this.tone('sine', 1100, 130, 0.09, 0.5); this.noise(0.025, 2600, 0.7, 0.3); },  // 뽁!
    jelly() { this.tone('sine', 190, 115, 0.5, 0.28, { rate: 13, depth: 45 }); },           // 말랑한 반동
    boing() { this.tone('triangle', 230, 640, 0.42, 0.16, { rate: 24, depth: 70 }); }       // 스프링 튕김
  };


  /* ---------- 4. 캔버스 크기 맞추기 ---------- */
  function resize() {
    const r = el.play.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.max(1, Math.round(r.width * dpr)), H = Math.max(1, Math.round(r.height * dpr));
    if (W === S.W && H === S.H) return;
    S.W = W; S.H = H; S.dpr = dpr;
    [el.canvas, scene, warp, prev].forEach(c => { c.width = W; c.height = H; });
    if (S.mode === 'screen' || !S.cam.found) S.nose = screenNose();
  }


  /* ---------- 5. 코 위치 ---------- */
  // 5-1. 캠 없이: 화면 가운데의 그림 코
  function screenNose() {
    const { W, H } = S;
    const w = Math.min(W * 0.62, H * 0.5);
    const cx = W / 2, cy = H * 0.36;
    const ns = side => ({ x: cx + side * 0.24 * w, y: cy + 0.17 * w, rx: 0.12 * w, ry: 0.065 * w });
    return { cx, cy, w, angle: 0, nostrils: [ns(-1), ns(1)] };
  }

  // 5-2. 캠: 웹캠 영상을 화면에 꽉 차게(넘치는 곳은 잘라서) 놓는 위치
  function videoFit() {
    const vw = el.video.videoWidth, vh = el.video.videoHeight;
    if (!vw || !vh) return null;
    const sc = Math.max(S.W / vw, S.H / vh);
    const dw = vw * sc, dh = vh * sc;
    return { dw, dh, ox: (S.W - dw) / 2, oy: (S.H - dh) / 2 };
  }

  // 5-3. 캠: 얼굴 점(랜드마크)으로 코 위치 계산
  //      1 = 코끝, 2 = 코 아래(인중 위), 98 · 327 = 양쪽 콧볼
  //      영상은 거울처럼 좌우를 뒤집어 그리므로 x 도 뒤집어요.
  function camNose(lm, vf) {
    const P = i => ({ x: S.W - (vf.ox + lm[i].x * vf.dw), y: vf.oy + lm[i].y * vf.dh });
    const tip = P(1), sub = P(2);
    let a = P(98), b = P(327);
    if (a.x > b.x) { const t = a; a = b; b = t; }
    const w = Math.hypot(b.x - a.x, b.y - a.y) * 1.05;
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const ns = side => {
      const rx = Math.hypot(side.x - sub.x, side.y - sub.y) * 0.36;
      return { x: (sub.x + side.x) / 2, y: (sub.y + side.y) / 2, rx, ry: rx * 0.5 };
    };
    return { cx: (tip.x + sub.x) / 2, cy: (tip.y + sub.y) / 2, w, angle, nostrils: [ns(a), ns(b)] };
  }

  // 5-4. 떨림 없이 부드럽게 따라가기
  function smoothNose(t) {
    const n = S.nose;
    if (!n || S.noseFresh) { S.nose = t; S.noseFresh = false; return; }
    const k = 0.55;
    n.cx = lerp(n.cx, t.cx, k); n.cy = lerp(n.cy, t.cy, k);
    n.w = lerp(n.w, t.w, k); n.angle = lerp(n.angle, t.angle, k);
    n.nostrils.forEach((ns, i) => {
      const q = t.nostrils[i];
      ns.x = lerp(ns.x, q.x, k); ns.y = lerp(ns.y, q.y, k);
      ns.rx = lerp(ns.rx, q.rx, k); ns.ry = lerp(ns.ry, q.ry, k);
    });
  }


  /* ---------- 6. 코털 만들기 · 다시 자라기 ---------- */
  const TYPE_KEYS = Object.keys(CFG.TYPES);
  const pickType = () => TYPE_KEYS[Math.floor(Math.random() * TYPE_KEYS.length)];

  // nostril: 0 = 왼쪽 콧구멍, 1 = 오른쪽 / delay: 자라기 시작할 때까지 기다리는 시간
  function newHair(nostril, type, delay) {
    const T = CFG.TYPES[type];
    return {
      type, nostril,
      u: rand(-0.5, 0.5), v: rand(0.05, 0.55),                       // 콧구멍 안 뿌리 위치
      dir: rand(-0.35, 0.35) + (nostril === 0 ? -0.14 : 0.14),        // 뻗는 방향 (바깥쪽으로 살짝)
      len: Math.min(1.05, rand(T.len[0], T.len[1]) * pickLenMul()),   // 너무 길면 화면 밖으로 나가서 최대 1.05
      lenMul: pickLenMul.last,
      width: rand(T.width[0], T.width[1]),
      curv: rand(-1, 1),                                              // 휘어진 정도
      side: Math.random() < 0.5 ? -1 : 1,
      ph: rand(0, TAU), ph2: rand(0, TAU),                            // 곱슬 모양을 털마다 다르게
      alpha: rand(0.78, 1),                                           // 색 진하기
      grow: -(delay || 0), state: 'grow', p: 0, tr: 0, wait: 0, P: null
    };
  }

  // 다른 털들과 길이가 최대한 겹치지 않는 배율 고르기
  function pickLenMul() {
    const [lo, hi] = CFG.LEN_MUL;
    const used = S.hairs.filter(h => h.state !== 'gone').map(h => h.lenMul);
    let best = rand(lo, hi), bestGap = -1;
    for (let i = 0; i < 12; i++) {
      const m = rand(lo, hi);
      const gap = used.length ? Math.min(...used.map(u => Math.abs(u - m))) : 1;
      if (gap > bestGap) { bestGap = gap; best = m; }
    }
    pickLenMul.last = best;
    return best;
  }

  // 자라나는 모양: 0 → 1.35 까지 쑥 커졌다가 → 1 로 말랑하게 자리 잡아요
  function growEase(t) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return Math.pow(2, -9 * t) * Math.sin((t * 9 - 0.75) * (TAU / 3)) + 1;
  }

  function initHairs() {
    // 처음에는 4종류가 한 번씩은 꼭 나오게 섞어요
    const first = TYPE_KEYS.slice().sort(() => Math.random() - 0.5);
    S.hairs = [];
    for (let i = 0; i < CFG.HAIR_COUNT; i++) {
      S.hairs.push(newHair(i % 2, first[i] || pickType(), i * 0.12));
    }
  }


  /* ---------- 7. 코털 모양 계산 (종류별) ----------
     결과는 [s, n] 점 목록이에요. s = 뿌리에서 털 끝 방향 거리, n = 옆으로 휜 거리 (코 너비 비율)
     p = 당긴 정도 0~1, g = 자란 정도 0~1, tr = 떨림 */

  // 7-1. 긴 직모: 길게 늘어나고, 당기는 동안 가운데가 휘어요
  function geomLong(h, p, g, tr) {
    const L = h.len * g * (1 + 0.32 * p);
    const bend = h.curv * 0.16 * h.len * (1 - 0.55 * p);
    const pullBend = Math.sin(Math.PI * clamp(p)) * 0.07 * h.len * h.side;
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      pts.push([t * L, bend * Math.sin(Math.PI * t * 0.85) + pullBend * Math.sin(Math.PI * t) + tr * t]);
    }
    return pts;
  }

  // 7-2. 스프링형: 처음엔 끝부분만 보이고, 콧속에 숨은 곱슬이 딸려 나와 풀려요
  //      sp = 뽑힌 뒤 스프링 반동 값 (뽑히기 전에는 쓰지 않음)
  function geomSpring(h, p, g, tr, popped, sp) {
    let e, st;
    if (popped) { e = 1; st = sp; } else { e = clamp(p / 0.45); st = clamp((p - 0.45) / 0.55); }
    const sc = Math.max(-0.35, Math.min(1, st)), loose = 1 - clamp(sc);
    const coil = h.len * 0.75, stretch = h.len * 1.5, tip = h.len * g;
    const cl = Math.max(0, coil * e + sc * stretch);
    const turns = 2.6 * e;
    const A0 = h.len * 0.16 * (0.25 + 0.75 * loose) * Math.min(1, e * 1.5);
    const pts = [[0, 0]];
    let s0 = 0, n0 = 0;
    if (cl > 0.002) {
      for (let k = 1; k <= 60; k++) {
        const t = k / 60;
        const ph = TAU * turns * (t + 0.07 * Math.sin(t * 8.3 + h.ph));
        const amp = A0 * (0.45 + 0.55 * Math.abs(Math.sin(t * 4.1 + h.ph2)));
        const fade = Math.min(1, (t * cl) / 0.03);
        const drift = 0.05 * h.len * Math.sin(t * 2.3 + h.ph) * loose * e;
        s0 = t * cl + Math.cos(ph) * amp * 0.7 * loose * fade;
        n0 = (Math.sin(ph) * amp + drift) * fade;
        pts.push([s0, n0]);
      }
    }
    // 끝부분 (원래 밖으로 보이던 곧은 털)
    const c = h.curv * 0.12 * h.len * (1 - 0.7 * clamp(sc));
    for (let k = 1; k <= 12; k++) {
      const t = k / 12, it = 1 - t;
      const s = it * it * s0 + 2 * it * t * (s0 + tip * 0.5) + t * t * (s0 + tip);
      const n = it * it * n0 + 2 * it * t * (n0 + c) + t * t * (n0 - c * 0.4);
      pts.push([s, n + tr * t]);
    }
    return pts;
  }

  // 7-3. 짧고 굵은 털: 거의 늘어나지 않고 버티다가 세게 빠져요
  function geomShort(h, p, g, tr) {
    const L = h.len * g * (1 + 0.1 * p);
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      pts.push([t * L, h.curv * 0.08 * h.len * Math.sin(Math.PI * t * 0.8) + tr * t * 1.6]);
    }
    return pts;
  }

  // 7-4. 잔곱슬형: 가늘고 불규칙하게 꼬불꼬불, 당기면 펴져요
  function geomKinky(h, p, g, tr) {
    const L = h.len * g * (1 + 0.28 * p);
    const amp = h.len * 0.07 * (1 - 0.85 * clamp(p));
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const zig = (Math.sin(t * 17 + h.ph) * 0.6 + Math.sin(t * 31 + h.ph2) * 0.4) * amp * Math.min(1, t * 6);
      pts.push([t * L, zig + h.curv * 0.1 * h.len * Math.sin(Math.PI * t) * (1 - 0.5 * p) + tr * t]);
    }
    return pts;
  }

  function geom(h, p, g, tr, popped, sp) {
    if (h.type === 'spring') return geomSpring(h, p, g, tr, popped, sp);
    if (h.type === 'short') return geomShort(h, p, g, tr);
    if (h.type === 'kinky') return geomKinky(h, p, g, tr);
    return geomLong(h, p, g, tr);
  }

  // 코털 뿌리의 화면 위치와 뻗는 방향
  function hairFrame(h, nose) {
    const ns = nose.nostrils[h.nostril];
    const ca = Math.cos(nose.angle), sa = Math.sin(nose.angle);
    const lx = h.u * ns.rx, ly = h.v * ns.ry;
    return { x: ns.x + lx * ca - ly * sa, y: ns.y + lx * sa + ly * ca, a: nose.angle + Math.PI / 2 + h.dir };
  }

  // [s, n] 점을 화면 좌표로 바꾸기
  function project(pts, fr, w, sc) {
    const ca = Math.cos(fr.a), sa = Math.sin(fr.a), k = w * sc;
    return pts.map(([s, n]) => [fr.x + (s * ca - n * sa) * k, fr.y + (s * sa + n * ca) * k]);
  }

  const hairWidth = (h, nose) => Math.max(S.dpr, h.width * nose.w / 300);


  /* ---------- 8. 그리기 ---------- */
  function roundRectPath(c, x, y, w, h, r) {
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  // 8-1. 캠 없이: 그림 코 (콧등 + 코끝 + 양쪽 콧볼 + 콧구멍)
  function drawCartoonNose(c, n) {
    const w = n.w, lw = Math.max(2, w * 0.012);
    c.save();
    c.translate(n.cx, n.cy); c.rotate(n.angle);
    const shapes = fn => {
      c.beginPath(); roundRectPath(c, -0.15 * w, -1.4 * w, 0.3 * w, 1.3 * w, 0.15 * w); fn();
      c.beginPath(); c.ellipse(-0.3 * w, 0.1 * w, 0.2 * w, 0.17 * w, 0, 0, TAU); fn();
      c.beginPath(); c.ellipse(0.3 * w, 0.1 * w, 0.2 * w, 0.17 * w, 0, 0, TAU); fn();
      c.beginPath(); c.ellipse(0, -0.02 * w, 0.27 * w, 0.27 * w, 0, 0, TAU); fn();
    };
    // 굵은 선을 먼저 그리고 그 위를 칠하면, 겹친 모양 전체의 바깥선만 남아요
    c.strokeStyle = COL.text; c.lineWidth = lw * 2; shapes(() => c.stroke());
    c.fillStyle = COL.point; shapes(() => c.fill());
    c.restore();
    n.nostrils.forEach(ns => {
      c.save(); c.translate(ns.x, ns.y); c.rotate(n.angle);
      c.beginPath(); c.ellipse(0, 0, ns.rx, ns.ry, 0, 0, TAU);
      c.fillStyle = COL.text; c.fill();
      c.restore();
    });
  }

  // 8-2. 캠: 실제 콧구멍 위에 어두운 깊이감을 살짝 얹어요
  function drawNostrilDepth(c, n) {
    n.nostrils.forEach(ns => {
      c.save(); c.translate(ns.x, ns.y); c.rotate(n.angle);
      c.fillStyle = `rgba(${TEXT_RGB}, 0.35)`;
      c.beginPath(); c.ellipse(0, 0, ns.rx * 1.1, ns.ry * 1.15, 0, 0, TAU); c.fill();
      c.fillStyle = `rgba(${TEXT_RGB}, 0.6)`;
      c.beginPath(); c.ellipse(0, ns.ry * 0.1, ns.rx * 0.75, ns.ry * 0.7, 0, 0, TAU); c.fill();
      c.restore();
    });
  }

  // 8-3. 코털 한 가닥: 뿌리는 굵고 끝으로 갈수록 가늘게
  // 진하기(alpha)는 배경색과 섞은 불투명한 색으로 바꿔요 (마디가 점처럼 겹쳐 보이지 않게)
  function hairColor(alpha) {
    const t = [58, 51, 69], b = [242, 240, 232];
    return 'rgb(' + t.map((v, i) => Math.round(b[i] + (v - b[i]) * alpha)).join(',') + ')';
  }
  function strokeHair(c, P, width, alpha, color) {
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = color || hairColor(alpha);
    const n = P.length - 1;
    for (let i = 0; i < n; i++) {
      c.lineWidth = Math.max(0.8, width * (1 - 0.55 * (i / n)));
      c.beginPath(); c.moveTo(P[i][0], P[i][1]); c.lineTo(P[i + 1][0], P[i + 1][1]); c.stroke();
    }
  }

  function drawHair(c, h) {
    if (h.state === 'gone') { h.P = null; return; }
    const g = growEase(clamp(h.grow));                                // 쑥 커졌다가 자리 잡기
    if (g <= 0) { h.P = null; return; }
    const sway = Math.sin(S.time * 1.4 + h.ph) * 0.005;               // 숨 쉬듯 살랑
    const fr = hairFrame(h, S.nose);
    if (h.state === 'held') {
      h.P = heldPoints(h, fr);                                        // 손가락에 끼워진 모양 (12번 구역)
    } else {
      const p = h.state === 'pull' ? h.p : h.state === 'back' ? Math.max(-0.1, h.p) : 0;
      h.P = project(geom(h, p, g, h.tr + sway, false, 0), fr, S.nose.w, 1);
    }
    const width = hairWidth(h, S.nose) * (h.state === 'grow' ? Math.max(0.3, g) : 1);   // 나올 때 굵기도 커져요
    // 손가락으로 잡을 수 있는 코털 · 잡은 코털은 연두색 테두리로 알려줘요
    if (S.hand.hover === h || S.hand.held === h) strokeHair(c, h.P, width + 5 * S.dpr, 1, COL.accent);
    strokeHair(c, h.P, width, h.alpha);
  }

  // 8-4. 장면 그리기: 배경(영상 또는 그림 코) + 붙어 있는 코털
  function drawScene() {
    const c = sctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = COL.bg; c.fillRect(0, 0, S.W, S.H);
    if (S.mode === 'cam') {
      const vf = videoFit();
      if (vf && el.video.readyState >= 2) {
        c.save(); c.translate(S.W, 0); c.scale(-1, 1);
        c.drawImage(el.video, vf.ox, vf.oy, vf.dw, vf.dh);
        c.restore();
      }
      drawNostrilDepth(c, S.nose);
    } else {
      drawCartoonNose(c, S.nose);
    }
    S.hairs.forEach(h => drawHair(c, h));
  }


  /* ---------- 9. 뽑기 ---------- */
  // 9-1. 눌러서 고르기
  function startPull(h) {
    h.state = 'pull'; h.p = 0; h.tr = 0;
    S.active = h; S.sndT = 0;
  }

  // 9-2. 자동으로 당기기 (끝에 갈수록 버티며 떨려요)
  function updatePull(h, dt) {
    const T = CFG.TYPES[h.type];
    h.p += dt / T.pullTime * (h.p < 0.75 ? 1.15 : 0.6);
    const shiver = h.type === 'short' ? 1.6 : 1;
    h.tr = h.p > 0.75 ? (Math.random() - 0.5) * 0.014 * clamp((h.p - 0.75) * 4) * shiver : 0;
    S.sndT -= dt;
    if (S.sndT <= 0) {
      S.sndT = 0.07;
      if (h.p < 0.8) SND.friction(); else SND.tension(clamp((h.p - 0.8) * 5));
    }
    if (h.p >= 1) pop(h);
  }

  // 9-3. 뽁! — 코털은 위로 튕겨 날아가고, 콧구멍 주변은 출렁여요
  //      opt (손으로 뽑을 때만): { a: 당긴 방향, vx, vy: 손 속도, boost: 0~1 세게 당긴 정도 }
  function pop(h, opt) {
    opt = opt || {};
    const nose = S.nose, fr = hairFrame(h, nose), w = nose.w;
    const a = opt.a !== undefined ? opt.a : fr.a;
    const boost = opt.boost || 0;
    S.flyers.push({
      h: Object.assign({}, h),
      x: fr.x, y: fr.y, a,
      // 위쪽으로 튕겨요. 손으로 뽑으면 손이 움직이던 방향(관성)이 더해져요
      vx: Math.cos(a) * w * 0.9 + rand(-0.5, 0.5) * w + (opt.vx || 0) * 0.5,
      vy: -w * rand(2.6, 3.4) * (1 + boost * 0.6) + Math.min(0, (opt.vy || 0) * 0.5),
      rot: 0, rv: (Math.random() < 0.5 ? -1 : 1) * rand(3, 6) * (1 + boost),
      t: 0, sp: 1, spv: 0, w
    });
    h.state = 'gone'; h.wait = CFG.REGROW_DELAY; h.p = 0; h.tr = 0;
    if (S.hand.held === h) S.hand.held = null;                     // 손가락과 연결 해제
    S.active = null;
    S.pulled++; S.byType[h.type]++;
    el.pulled.textContent = S.pulled;
    el.hint.classList.add('is-out');
    S.fx = { t: 0, amp: CFG.JELLY.amp * CFG.TYPES[h.type].jelly * (1 + boost * 0.5), a };
    SND.pop();
    setTimeout(() => SND.jelly(), 40);
    if (h.type === 'spring') setTimeout(() => SND.boing(), 70);
    onGameResult(gameResult());
  }

  // 9-4. 날아가는 코털: 화면 앞으로 다가오며(커지며) 날다가 떨어져요
  function updateFlyers(dt) {
    S.flyers.forEach(f => {
      f.t += dt;
      f.x += f.vx * dt; f.y += f.vy * dt;
      f.vy += f.w * 7 * dt;
      f.rot += f.rv * dt;
      // 스프링 반동: 공중에서 2~3번 출렁
      f.spv += (-0.12 - f.sp) * 240 * dt;
      f.spv *= Math.exp(-5 * dt);
      f.sp += f.spv * dt;
    });
    S.flyers = S.flyers.filter(f => f.t < 1.7);
  }

  function drawFlyers(c) {
    S.flyers.forEach(f => {
      const h = f.h;
      const sc = 1 + 2.2 * (1 - Math.exp(-3 * f.t));                 // 앞으로 다가오는 원근감 (크게)
      const wobble = Math.sin(f.t * 28) * Math.exp(-4 * f.t) * 0.03;
      const pts = h.type === 'spring'
        ? geomSpring(h, 1, 1, wobble, true, f.sp)
        : geom(h, Math.max(0, 1 - f.t * 5), 1, wobble, true, 0);
      const fr = { x: f.x, y: f.y, a: f.a + f.rot };
      const P = project(pts, fr, f.w, sc);
      const fade = clamp((1.7 - f.t) / 0.5);
      const width = Math.max(S.dpr, h.width * f.w / 300) * sc;
      strokeHair(c, P, width, h.alpha * fade);
      c.globalAlpha = fade;
      // 뽑힌 털 뿌리 (하얀 알갱이)
      c.beginPath(); c.ellipse(P[0][0], P[0][1], width * 1.3, width * 1.9, fr.a, 0, TAU);
      c.fillStyle = COL.bg; c.fill();
      c.lineWidth = Math.max(1, width * 0.45); c.strokeStyle = COL.text; c.stroke();
      c.globalAlpha = 1;
    });
  }


  /* ---------- 10. 연출 ---------- */
  // 10-1. 말랑한 젤리 출렁임 (가로·세로가 엇갈려 움직이며 점점 잦아들어요)
  function jellyAt(t, amp) {
    if (t > 2.2 || amp <= 0) return null;
    const d = Math.exp(-CFG.JELLY.decay * t), f = CFG.JELLY.freq;
    const bulge = amp * 1.4 * Math.exp(-10 * t);                     // 뽁! 하는 순간 확대
    return {
      sx: 1 + bulge + amp * d * Math.cos(f * t),
      sy: 1 + bulge + amp * d * Math.cos(f * t + 1.9),
      ox: amp * 0.25 * d * Math.sin(f * 1.3 * t),
      oy: amp * 0.2 * d * Math.sin(f * 1.1 * t + 0.6)
    };
  }

  // 10-2. 콧구멍 주변을 얼마나 늘리고 출렁일지
  function warpParams() {
    const n = S.nose, a0 = n.nostrils[0], a1 = n.nostrils[1];
    const cx = (a0.x + a1.x) / 2, cy = (a0.y + a1.y) / 2 - 0.05 * n.w;
    const act = S.active;
    const a = !act ? S.fx.a : act.state === 'held' ? act.heldAng : hairFrame(act, n).a;   // 손으로 잡았으면 손 쪽으로 늘어나요
    let sx = 1, sy = 1, ox = 0, oy = 0;
    // 뽑히기 직전: 당기는 방향으로 늘어나는 긴장감
    const ten = S.tension;
    sy += CFG.TENSION * ten; sx -= CFG.TENSION * 0.3 * ten; oy += CFG.TENSION * 0.3 * ten;
    // 뽑힌 뒤: 젤리처럼 출렁
    const j = jellyAt(S.fx.t, S.fx.amp);
    if (j) { sx *= j.sx; sy *= j.sy; ox += j.ox; oy += j.oy; }
    return { cx, cy, R: n.w * CFG.WARP_R, a, sx, sy, ox: ox * n.w, oy: oy * n.w, on: ten > 0.01 || !!j };
  }

  // 10-3. 가운데로 갈수록 더 크게 변형 — 동그란 층을 여러 겹 겹쳐서 부드럽게 이어요
  function drawWarp(wp) {
    wctx.setTransform(1, 0, 0, 1, 0, 0);
    wctx.drawImage(scene, 0, 0);
    const N = 28, rot = wp.a - Math.PI / 2;     // 겹이 많을수록 경계가 매끄러워요
    for (let i = 1; i <= N; i++) {
      const f = Math.min(1, (i / N) * 1.6), k = f * f * (3 - 2 * f);   // 안쪽 60%는 최대로, 바깥은 부드럽게
      const r = wp.R * (1 - ((i - 1) / N) * 0.88);
      wctx.save();
      wctx.beginPath(); wctx.arc(wp.cx, wp.cy, r, 0, TAU); wctx.clip();
      wctx.translate(wp.cx, wp.cy); wctx.rotate(rot);
      wctx.translate(wp.ox * k, wp.oy * k);
      wctx.scale(1 + (wp.sx - 1) * k, 1 + (wp.sy - 1) * k);
      wctx.rotate(-rot); wctx.translate(-wp.cx, -wp.cy);
      wctx.drawImage(scene, 0, 0);
      wctx.restore();
    }
  }

  // 10-4. 화면에 내보내기: 클로즈업 · 흔들림 · 잔상
  function compose(wp) {
    const t = S.fx.t, live = S.fx.amp > 0 && t < 2.5 ? 1 : 0;
    const Z = 1 + CFG.ZOOM * (1 - Math.exp(-40 * t)) * Math.exp(-3.2 * t) * live;
    const sh = CFG.SHAKE * S.dpr * Math.exp(-9 * t) * live;
    const v = S.view;
    v.zx = wp.cx; v.zy = wp.cy; v.Z = Z;
    v.shx = (Math.random() - 0.5) * 2 * sh; v.shy = (Math.random() - 0.5) * 2 * sh;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = COL.bg; ctx.fillRect(0, 0, S.W, S.H);
    ctx.translate(v.zx + v.shx, v.zy + v.shy); ctx.scale(Z, Z); ctx.translate(-v.zx, -v.zy);
    ctx.drawImage(wp.on ? warp : scene, 0, 0);
    drawFlyers(ctx);
    drawHandMarks(ctx);                                              // 손가락 끝 · 집기 표시 (12번 구역)
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    const blur = CFG.BLUR * Math.exp(-9 * t) * live;
    if (blur > 0.03) { ctx.globalAlpha = blur; ctx.drawImage(prev, 0, 0); ctx.globalAlpha = 1; }
    pctx.clearRect(0, 0, S.W, S.H);
    pctx.drawImage(el.canvas, 0, 0);
  }


  /* ---------- 11. 캠 켜고 끄기 · 얼굴 인식 ---------- */
  function setChip(text) {
    el.chip.hidden = !text;
    if (text) el.chip.textContent = text;
  }
  let toastTimer = 0;
  function showToast(text) {
    el.toast.textContent = text; el.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.toast.hidden = true; }, 3400);
  }

  // 얼굴 · 손 인식 프로그램 불러오기 (GPU 로 먼저 시도하고, 안 되면 CPU 로)
  let vision = null;
  async function loadVision() {
    if (!vision) {
      const mp = await import(CFG.MP_URL);
      const files = await mp.FilesetResolver.forVisionTasks(CFG.MP_WASM);
      vision = { mp, files };
    }
    return vision;
  }
  async function createTask(kind, model, extra) {
    const { mp, files } = await loadVision();
    const opts = d => Object.assign({ baseOptions: { modelAssetPath: model, delegate: d }, runningMode: 'VIDEO' }, extra);
    try { return await mp[kind].createFromOptions(files, opts('GPU')); }
    catch (e) { return await mp[kind].createFromOptions(files, opts('CPU')); }
  }
  const loadLandmarker = () => createTask('FaceLandmarker', CFG.MODEL, { numFaces: 1 });
  const loadHandLandmarker = () => createTask('HandLandmarker', CFG.HAND_MODEL, { numHands: 2 });

  async function startCam() {
    if (S.cam.busy || S.cam.stream) return;
    S.cam.busy = true;
    SND.ensure();
    el.btnCam.setAttribute('aria-pressed', 'true');
    setChip('카메라를 켜는 중');
    let step = 'camera';
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('no camera');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false
      });
      S.cam.stream = stream;
      el.video.srcObject = stream;
      await el.video.play();
      S.mode = 'cam'; S.noseFresh = true; S.cam.found = false; S.cam.seen = performance.now();
      step = 'model';
      setChip('얼굴 인식을 준비하는 중');
      if (!S.cam.landmarker) S.cam.landmarker = await loadLandmarker();
      if (S.mode === 'cam') setChip('얼굴을 찾는 중 · 카메라 정면을 봐 주세요');
      // 손 인식은 실패해도 게임은 계속돼요 (마우스 · 자동 당기기는 그대로)
      step = 'hand';
      if (S.mode === 'cam') setHandChip('손 인식을 준비하는 중');
      if (!S.hand.landmarker) {
        try { S.hand.landmarker = await loadHandLandmarker(); }
        catch (e) {
          console.warn('[nosehair] hand', e);
          setHandChip('');
          showToast('손 인식을 불러오지 못했어요. 코털을 눌러서 뽑을 수 있어요.');
        }
      }
      if (S.mode === 'cam' && S.hand.landmarker) setHandChip('손을 카메라 안으로 가져와 주세요');
    } catch (e) {
      console.warn('[nosehair]', e);
      stopCam();
      if (step === 'model') showToast('얼굴 인식을 불러오지 못해서 캠 없이 계속할게요. 인터넷 연결을 확인해 주세요.');
      else if (e && e.name === 'NotAllowedError') showToast('카메라 권한이 없어서 캠 없이 계속할게요.');
      else showToast('카메라를 켜지 못해서 캠 없이 계속할게요.');
    } finally {
      S.cam.busy = false;
    }
  }

  function stopCam() {
    if (S.cam.stream) S.cam.stream.getTracks().forEach(t => t.stop());
    S.cam.stream = null; S.cam.found = false;
    el.video.srcObject = null;
    S.mode = 'screen';
    S.nose = screenNose();
    el.btnCam.setAttribute('aria-pressed', 'false');
    setChip('');
    releaseHeld();
    S.hand.visible = false; S.hand.pinch = false; S.hand.hover = null;
    setHandChip('');
  }

  // 매 프레임 얼굴 찾기. 얼굴을 놓쳐도 마지막 위치에서 게임은 계속돼요.
  function track(now) {
    const lmk = S.cam.landmarker, v = el.video;
    if (!lmk || v.readyState < 2 || v.currentTime === S.cam.lastTime) return;
    S.cam.lastTime = v.currentTime;
    S.cam.frameNo++;
    if (S.hand.landmarker) trackHand(now);
    // 손이 보일 때는 얼굴은 두 프레임에 한 번만 찾아요 (손 움직임을 더 빠르게 따라가려고)
    // 손이 얼굴을 가려 얼굴을 놓쳐도, 마지막 코 위치를 그대로 써요
    if (S.hand.visible && S.cam.found && S.cam.frameNo % 2) return;
    let res = null;
    try { res = lmk.detectForVideo(v, now); } catch (e) { return; }
    const vf = videoFit();
    const lm = res && res.faceLandmarks && res.faceLandmarks[0];
    if (lm && vf) {
      smoothNose(camNose(lm, vf));
      S.cam.seen = now; S.cam.found = true;
      setChip('');
    } else if (now - S.cam.seen > 700) {
      setChip(S.cam.found ? '얼굴을 놓쳤어요 · 정면을 봐 주세요' : '얼굴을 찾는 중 · 카메라 정면을 봐 주세요');
    }
  }


  /* ---------- 12. 손으로 집어 뽑기 ----------
     엄지 끝(4번 점)과 검지 끝(8번 점) 사이 거리로 "집기"를 알아내요.
     손 크기(손목 0번 ~ 가운뎃손가락 뿌리 9번)로 나눠서, 손이 카메라에서 멀든 가깝든 같은 기준이 돼요.
     손 인식이 안 될 때도 마우스 · 터치로 누르는 자동 당기기는 그대로 쓸 수 있어요. */
  function setHandChip(text) {
    if (!el.handChip) return;
    el.handChip.hidden = !text;
    if (text) el.handChip.textContent = text;
  }

  // 12-1. 매 프레임 손 찾기
  function trackHand(now) {
    const hd = S.hand;
    let res = null;
    try { res = hd.landmarker.detectForVideo(el.video, now); } catch (e) { return; }
    const vf = videoFit();
    const hands = (res && res.landmarks) || [];
    const P = (lm, i) => ({ x: S.W - (vf.ox + lm[i].x * vf.dw), y: vf.oy + lm[i].y * vf.dh });
    // 손이 두 개면: 잡고 있을 땐 직전 위치에 가까운 손, 아니면 더 오므린 손
    let best = null, bestScore = Infinity;
    if (vf) hands.forEach(lm => {
      const th = P(lm, 4), ix = P(lm, 8), wr = P(lm, 0), mm = P(lm, 9);
      const size = Math.hypot(mm.x - wr.x, mm.y - wr.y) || 1;
      const ratio = Math.hypot(ix.x - th.x, ix.y - th.y) / size;
      const mx = (th.x + ix.x) / 2, my = (th.y + ix.y) / 2;
      const score = hd.visible && (hd.pinch || hd.held) ? Math.hypot(mx - hd.x, my - hd.y) : ratio;
      if (score < bestScore) { bestScore = score; best = { th, ix, ratio, mx, my }; }
    });
    // 집는 지점이 화면 밖이면 손이 없는 것으로 봐요
    const m = 8 * S.dpr;
    if (best && (best.mx < -m || best.my < -m || best.mx > S.W + m || best.my > S.H + m)) best = null;
    if (!best) { handMissing(now); return; }

    // 12-2. 위치를 부드럽게 따라가기 (조금 움직이면 천천히 → 떨림 줄이기, 크게 움직이면 바로 따라가기)
    const dtS = Math.max(0.016, (now - (hd.lastAt || now - 33)) / 1000);
    const jump = Math.hypot(best.mx - hd.x, best.my - hd.y);
    const k = hd.visible ? Math.min(1, 0.35 + jump / (0.4 * S.nose.w)) : 1;
    const nx = lerp(hd.x, best.mx, k), ny = lerp(hd.y, best.my, k);
    if (hd.visible) {
      hd.vx = lerp(hd.vx, (nx - hd.x) / dtS, 0.5);
      hd.vy = lerp(hd.vy, (ny - hd.y) / dtS, 0.5);
    } else { hd.vx = 0; hd.vy = 0; }
    hd.speed = Math.hypot(hd.vx, hd.vy);
    hd.x = nx; hd.y = ny;
    const sm = (o, q) => (o && hd.visible ? { x: lerp(o.x, q.x, k), y: lerp(o.y, q.y, k) } : q);
    hd.thumb = sm(hd.thumb, best.th); hd.index = sm(hd.index, best.ix);
    hd.visible = true; hd.seen = now; hd.lastAt = now;

    // 12-3. 집기 · 놓기 (두 기준 사이에서는 상태를 그대로 유지해서 깜빡이지 않게)
    const wasPinch = hd.pinch;
    if (!hd.pinch && best.ratio < CFG.HAND.PINCH_ON) hd.pinch = true;
    else if (hd.pinch && best.ratio > CFG.HAND.PINCH_OFF) hd.pinch = false;

    const grabR = CFG.HAND.GRAB * S.nose.w;
    // 집기 전: 손가락 사이 가까이에 있는 코털을 "잡을 수 있음"으로 표시
    hd.hover = hd.held || hd.pinch ? null : hitHair({ x: hd.x, y: hd.y }, grabR);

    if (hd.pinch && !wasPinch) {
      hd.burst = 0;                                                 // 집는 순간 짧은 효과
      const h = hitHair({ x: hd.x, y: hd.y }, grabR);
      if (h && !S.active) grabHair(h);                              // 범위 안의 코털만 잡혀요
    } else if (!hd.pinch && wasPinch) {
      releaseHeld();
    }
    setHandChip(hd.held ? '잡았어요 · 바깥으로 쭉 당겨요' : '손 인식 중 · 엄지와 검지로 코털을 집어요');
  }

  // 손이 안 보일 때 — 잠깐 놓친 건 기다리고, 오래 안 보이면 코털을 놓아요
  function handMissing(now) {
    const hd = S.hand;
    if (hd.visible && now - hd.seen > CFG.HAND.LOST_MS) {
      hd.visible = false; hd.pinch = false; hd.hover = null; hd.speed = 0;
      releaseHeld();
    }
    if (!hd.visible) setHandChip('손을 카메라 안으로 가져와 주세요');
  }

  // 12-4. 코털 잡기 — 잡은 지점(털의 몇 % 위치)과 뿌리까지의 거리를 기억해요
  function grabHair(h) {
    const P = h.P, hd = S.hand;
    let gi = 0, bd = Infinity;
    P.forEach((q, i) => { const d = Math.hypot(q[0] - hd.x, q[1] - hd.y); if (d < bd) { bd = d; gi = i; } });
    const fr = hairFrame(h, S.nose);
    h.gf = Math.max(0.3, gi / (P.length - 1));                      // 뿌리에 너무 가까우면 조금 끝 쪽을 잡은 걸로
    h.grabDist = Math.max(0.05 * S.nose.w, Math.hypot(hd.x - fr.x, hd.y - fr.y));
    h.heldAng = Math.atan2(hd.y - fr.y, hd.x - fr.x);
    h.state = 'held'; h.p = 0; h.tr = 0;
    hd.held = h; hd.hover = null;
    S.active = h; S.sndT = 0;
    SND.tone('sine', 520, 700, 0.06, 0.12);                        // 톡 — 잡았어요
  }

  // 12-5. 놓기 — 당겨졌던 코털이 탄성 있게 제자리로 돌아가요
  function releaseHeld() {
    const h = S.hand.held;
    S.hand.held = null;
    if (!h || h.state !== 'held') return;
    h.state = 'back'; h.bv = 0; h.tr = 0;
    if (S.active === h) S.active = null;
  }
  function updateBack(h, dt) {
    h.bv = (h.bv || 0) + (-h.p) * 160 * dt;
    h.bv *= Math.exp(-9 * dt);
    h.p += h.bv * dt;
    if (Math.abs(h.p) < 0.01 && Math.abs(h.bv) < 0.05) { h.p = 0; h.state = 'idle'; }
  }

  // 12-6. 잡은 동안: 손이 뿌리에서 멀어진 만큼 당겨져요. 손을 멈추면 그 상태 그대로예요
  function updateHeld(h, dt) {
    const hd = S.hand, fr = hairFrame(h, S.nose), T = CFG.TYPES[h.type];
    const dist = Math.hypot(hd.x - fr.x, hd.y - fr.y);
    h.heldAng = Math.atan2(hd.y - fr.y, hd.x - fr.x);
    h.p = clamp((dist - h.grabDist) / (T.pull * S.nose.w));
    const speedW = hd.speed / S.nose.w;                             // 손 속도 (코 너비/초)
    const fast = clamp((speedW - CFG.HAND.FAST * 0.5) / CFG.HAND.FAST);   // 빠르게 당기는 정도 0~1
    const shiver = (h.type === 'short' ? 1.6 : 1) * (1 + fast * 2);
    h.tr = h.p > 0.6 ? (Math.random() - 0.5) * 0.014 * clamp((h.p - 0.6) * 2.5) * shiver : 0;
    S.sndT -= dt;
    if (S.sndT <= 0 && h.p > 0.05) {
      S.sndT = 0.07;
      if (h.p < 0.8) SND.friction(); else SND.tension(clamp((h.p - 0.8) * 5));
    }
    // 끝까지 당기거나, 많이 당긴 상태에서 홱 잡아채면 뽁!
    if (h.p >= 1 || (h.p > CFG.HAND.YANK_FROM && speedW > CFG.HAND.FAST)) {
      pop(h, { a: h.heldAng, vx: hd.vx, vy: hd.vy, boost: h.p >= 1 ? fast : Math.max(fast, 0.8) });
    }
  }

  // 12-7. 손가락에 끼워진 코털 모양 — 잡은 지점이 정확히 엄지와 검지 사이로 오도록 돌리고 늘려요
  function heldPoints(h, fr) {
    const hd = S.hand;
    const pts = geom(h, h.p, 1, h.tr, false, 0);
    const gi = Math.min(pts.length - 1, Math.max(1, Math.round(h.gf * (pts.length - 1))));
    const G = pts[gi];
    const gl = Math.hypot(G[0], G[1]) || 1e-3, ga = Math.atan2(G[1], G[0]);
    const dist = Math.hypot(hd.x - fr.x, hd.y - fr.y);
    let diff = h.heldAng - fr.a;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    // 손이 옆으로 가면 털 가운데가 반대쪽으로 살짝 휘어요
    const bend = -diff * 0.18 * gl;
    const bent = pts.map(([s, n], i) => (i <= gi ? [s, n + bend * Math.sin(Math.PI * i / gi)] : [s, n]));
    const sc = Math.max(0.4, dist / (gl * S.nose.w));
    return project(bent, { x: fr.x, y: fr.y, a: h.heldAng - ga }, S.nose.w, sc);
  }

  // 12-8. 손가락 끝 · 집기 표시 (캠 모드에서 손이 보일 때만)
  function drawHandMarks(c) {
    const hd = S.hand;
    if (S.mode !== 'cam' || !hd.visible || !hd.thumb) return;
    const r = 6 * S.dpr, lw = 2 * S.dpr;
    const dot = q => {
      c.beginPath(); c.arc(q.x, q.y, r, 0, TAU);
      c.fillStyle = hd.held ? COL.accent : COL.bg; c.fill();
      c.lineWidth = lw; c.strokeStyle = COL.text; c.stroke();
    };
    if (!hd.pinch) {
      // 벌린 손: 엄지-검지를 점선으로 잇고, 가운데에 "잡는 범위" 동그라미
      c.setLineDash([4 * S.dpr, 4 * S.dpr]);
      c.beginPath(); c.moveTo(hd.thumb.x, hd.thumb.y); c.lineTo(hd.index.x, hd.index.y);
      c.lineWidth = 1.5 * S.dpr; c.strokeStyle = `rgba(${TEXT_RGB}, 0.6)`; c.stroke();
      c.setLineDash([]);
      c.beginPath(); c.arc(hd.x, hd.y, CFG.HAND.GRAB * S.nose.w * 0.6, 0, TAU);
      c.lineWidth = (hd.hover ? 3 : 1.5) * S.dpr;
      c.strokeStyle = hd.hover ? COL.accent : COL.point; c.stroke();
    }
    dot(hd.thumb); dot(hd.index);
    // 집는 순간 퍼지는 동그라미
    if (hd.burst < 0.35) {
      const k = hd.burst / 0.35;
      c.beginPath(); c.arc(hd.x, hd.y, r * (1.5 + 4 * k), 0, TAU);
      c.globalAlpha = 1 - k; c.lineWidth = 3 * S.dpr; c.strokeStyle = COL.accent; c.stroke();
      c.globalAlpha = 1;
    }
  }


  /* ---------- 13. 마우스 · 터치 · 버튼 ---------- */
  // 화면을 누른 곳 → 캔버스 좌표 (클로즈업 중이면 확대를 되돌려 계산)
  function toCanvas(e) {
    const r = el.canvas.getBoundingClientRect(), v = S.view;
    const x = (e.clientX - r.left) * S.dpr, y = (e.clientY - r.top) * S.dpr;
    return { x: (x - v.zx - v.shx) / v.Z + v.zx, y: (y - v.zy - v.shy) / v.Z + v.zy };
  }
  function distToSeg(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const t = clamp(((p.x - a[0]) * dx + (p.y - a[1]) * dy) / (dx * dx + dy * dy || 1));
    return Math.hypot(p.x - (a[0] + dx * t), p.y - (a[1] + dy * t));
  }
  // 누른 곳에서 가장 가까운 코털 찾기
  //      range: 잡을 수 있는 거리 (손으로 집을 때만 따로 정해요)
  function hitHair(p, range) {
    let best = null, bestD = Infinity;
    S.hairs.forEach(h => {
      if (!h.P || h.state !== 'idle' && h.state !== 'grow' && h.state !== 'back' || clamp(h.grow) < 0.5) return;
      const limit = range || Math.max(22 * S.dpr, hairWidth(h, S.nose) * 3);
      for (let i = 0; i < h.P.length - 1; i++) {
        const d = distToSeg(p, h.P[i], h.P[i + 1]);
        if (d < limit && d < bestD) { bestD = d; best = h; }
      }
    });
    return best;
  }

  el.canvas.addEventListener('pointerdown', e => {
    SND.ensure();
    if (S.active) return;
    const h = hitHair(toCanvas(e));
    if (h) startPull(h);
  });
  el.canvas.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    el.canvas.style.cursor = !S.active && hitHair(toCanvas(e)) ? 'pointer' : 'default';
  });

  el.btnCam.addEventListener('click', () => { if (S.cam.stream) stopCam(); else startCam(); });
  el.btnSound.addEventListener('click', () => {
    S.sound = !S.sound;
    if (S.sound) SND.ensure();
    el.btnSound.setAttribute('aria-pressed', String(S.sound));
    el.btnSound.textContent = S.sound ? 'SOUND ON' : 'SOUND OFF';
  });
  // 시작 선택창에서 아무 버튼이나 누르면 소리를 쓸 준비를 해요 (브라우저 규칙)
  document.addEventListener('click', () => SND.ensure(), { once: true });

  function gameResult() {
    return {
      mode: S.mode === 'cam' ? 'webcam' : 'classic',
      pulled: S.pulled,
      byType: Object.assign({}, S.byType),
      playSec: Math.round((Date.now() - S.startAt) / 1000)
    };
  }
  window.addEventListener('pagehide', () => {
    if (S.pulled) onGameResult(gameResult());
    if (S.cam.stream) S.cam.stream.getTracks().forEach(t => t.stop());
  });


  /* ---------- 14. 매 프레임 움직임 · 시작 ---------- */
  function update(dt) {
    S.time += dt;
    S.fx.t += dt;
    S.hairs.forEach((h, i) => {
      if (h.state === 'grow') {
        h.grow += dt / CFG.GROW_TIME;
        if (h.grow >= 1) { h.grow = 1; h.state = 'idle'; }
      } else if (h.state === 'pull') {
        updatePull(h, dt);
      } else if (h.state === 'held') {
        updateHeld(h, dt);                                          // 손으로 잡고 있어요 (12번 구역)
      } else if (h.state === 'back') {
        updateBack(h, dt);                                          // 놓아서 제자리로 돌아가는 중
      } else if (h.state === 'gone') {
        h.wait -= dt;
        if (h.wait <= 0) S.hairs[i] = newHair(h.nostril, pickType(), 0);
      }
    });
    updateFlyers(dt);
    S.hand.burst += dt;
    const act = S.active;
    const target = act ? smooth(0.3, 1, act.p) * CFG.TYPES[act.type].jelly : 0;
    S.tension = lerp(S.tension, target, 0.3);
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    try {
      resize();
      if (S.mode === 'cam') track(now);
      update(dt);
      drawScene();
      const wp = warpParams();
      if (wp.on) drawWarp(wp);
      compose(wp);
    } catch (e) {
      console.error('[nosehair]', e);
    }
    requestAnimationFrame(frame);
  }

  resize();
  S.nose = screenNose();
  initHairs();
  requestAnimationFrame(frame);
})();
