/* =============================================================
   NO MORE STRESS — 청소 · 정리하기 (game/game-clean.html 전용)
   -------------------------------------------------------------
   CAM OFF: 큰 유리창 → 오른쪽 아래 가방에서 먼지털이 / 걸레를 꺼내
            마우스(손가락)를 누른 채 문질러 청소
   CAM ON : 카메라 화면에 먼지 · 거미줄 · 얼룩 → 손으로 도구를 집어 청소
   먼지털이 = 먼지 · 거미줄만 / 걸레 = 얼룩만. 3사이클을 끝내면 CLEAR!

   목차
   0. 결과 저장 (onGameResult) — 나중에 CHART 에 쓰일 숫자를 한곳에 모아요
   1. 설정값 (CFG) — 오염 양 · 도구 크기 · 닦이는 세기
   2. LAYOUT
   3. SPRITES
   4. DIRT
   5. TOOLS
   6. FX
   7. SOUND
   8. LOOP
   9. CAM ON / OFF
   ============================================================= */

/* ---------- 0. 결과 저장 ----------
   CLEAR! 가 뜰 때 한 번 불려요. sessionStorage 'nms:lastGame' 에 저장 */
function onGameResult(result) {
  try { sessionStorage.setItem('nms:lastGame', JSON.stringify({ game: 'clean', at: Date.now(), ...result })); } catch (e) {}
  S.saved = true;
}
function gameResult(cleared) {
  return {
    cleared,                                                  // CLEAR! 까지 했는지
    cycles: cleared ? CFG.cycles.length : Math.max(0, DIRT.cycle - 1),   // 끝낸 사이클 수
    totalCycles: CFG.cycles.length,
    mode: S.mode === 'on' ? 'cam' : 'screen',                 // 캠 켜고 / 캠 없이
    seconds: Math.round((performance.now() - (S.startAt || performance.now())) / 1000)
  };
}

/* ---------- 1. 설정값 ---------- */
const CFG = {
  mpWasm: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
  handModel: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
  pinchOn: 0.33, pinchOff: 0.48,       // 엄지-검지 거리 / 손 크기 (히스테리시스)
  // 사이클별 오염 양 (먼지 입자 수 · 거미줄 수 · 얼룩 수)
  cycles: [ { dust: 40, webs: 2, smudges: 3 }, { dust: 60, webs: 3, smudges: 5 }, { dust: 80, webs: 4, smudges: 7 } ],
  dusterR: 62,                          // 먼지털이 머리 판정 반경 (기준 해상도 px)
  wipeR: 60,                            // 걸레 닦이는 반경
  wipeAlpha: 0.10,                      // 한 번 지날 때 지워지는 세기 (클수록 빨리 닦임)
  smudgeDone: 0.1,                      // 남은 얼룩이 이 비율 이하면 마저 사라짐
  webDone: 0.12,                        // 거미줄 실이 이 비율 이하로 남으면 마저 떨어짐
  minMove: 40,                          // 이 속도(px/s) 이상 움직일 때만 청소
};

const $ = s => document.querySelector(s);
const stage = $('#stage'), video = $('#cam'), camBtn = $('#camBtn'), clearEl = $('#clear');
const bgC = $('#bg'), dirtC = $('#dirt'), fxC = $('#fx'), bg = bgC.getContext('2d'), dc = dirtC.getContext('2d'), fx = fxC.getContext('2d');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
const easeInOut = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const angLerp = (a, b, t) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * t; };
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
const distSeg = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1; const t = clamp(((px - ax) * dx + (py - ay) * dy) / l, 0, 1); return Math.hypot(px - ax - dx * t, py - ay - dy * t); };

let W = 0, H = 0, DPR = 1, U = 1;
const VR = { x: 0, y: 0, w: 1, h: 1 };
const toS = (nx, ny) => ({ x: VR.x + (1 - nx) * VR.w, y: VR.y + ny * VR.h });     // 좌우 반전 포함
const S = { t: 0, mode: 'off', camActive: false, mpReady: false, mpLoading: false, frame: 0 };

/* =====================================================================
   2. LAYOUT — 창문(CAM OFF) · 도구 놓는 자리
   ===================================================================== */
const G = { win: null, panes: [], sillY: 0 };
let spriteU = 0;
function layout() {
  const r = stage.getBoundingClientRect();
  const pw = W, ph = H;
  W = r.width; H = r.height; DPR = Math.min(window.devicePixelRatio || 1, 2);
  U = clamp(Math.min(W / 1600, H / 820) * 1.0, 0.55, 1.5);
  for (const c of [bgC, dirtC, fxC]) { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); }
  for (const c of [bg, dc, fx]) c.setTransform(DPR, 0, 0, DPR, 0, 0);
  const vw = video.videoWidth || 16, vh = video.videoHeight || 9, k = Math.max(W / vw, H / vh);
  VR.w = vw * k; VR.h = vh * k; VR.x = (W - VR.w) / 2; VR.y = (H - VR.h) / 2;
  // 창문: 아래 CAM 버튼(하단 56~94px) 위에 창틀(sill)이 오도록
  G.sillY = H - 112 - 34 * U;
  const top = 30 * U, ww = Math.min(W - 120 * U, (G.sillY - top) * 2.1), wx = (W - ww) / 2;
  G.win = { x: wx, y: top, w: ww, h: G.sillY - top };
  const ft = 24 * U, mw = 22 * U, sash = 12 * U;
  const ix = wx + ft, iy = top + ft, iw = ww - ft * 2, ih = G.sillY - top - ft - 6 * U;
  const half = (iw - mw) / 2;
  G.sashes = [{ x: ix, y: iy, w: half, h: ih }, { x: ix + half + mw, y: iy, w: half, h: ih }];
  G.panes = G.sashes.map(s => ({ x: s.x + sash, y: s.y + sash, w: s.w - sash * 2, h: s.h - sash * 2 }));

  if (Math.abs(U - spriteU) > 0.04) makeSprites();
  drawWindow();
  if (pw && ph && (pw !== W || ph !== H)) rescaleDirt(W / pw, H / ph);
}

/* ---------- CAM OFF 배경: 큰 유리창 (프레임 · 바깥 풍경 · 유리 반사 · 창틀) ---------- */
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function panesPath(c) { c.beginPath(); for (const p of G.panes) { const r = 4 * U; c.moveTo(p.x + r, p.y); c.arcTo(p.x + p.w, p.y, p.x + p.w, p.y + p.h, r); c.arcTo(p.x + p.w, p.y + p.h, p.x, p.y + p.h, r); c.arcTo(p.x, p.y + p.h, p.x, p.y, r); c.arcTo(p.x, p.y, p.x + p.w, p.y, r); c.closePath(); } }
function drawWindow() {
  const c = bg, w = G.win;
  c.clearRect(0, 0, W, H);
  // 벽
  let g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#F4F2EB'); g.addColorStop(1, '#EAE7DD'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  // 창 전체 그림자 (벽에)
  c.save(); c.shadowColor = 'rgba(90,75,50,.22)'; c.shadowBlur = 40 * U; c.shadowOffsetY = 16 * U;
  rr(c, w.x, w.y, w.w, w.h + 4 * U, 14 * U); c.fillStyle = '#F7F5EF'; c.fill(); c.restore();
  // 바깥 프레임 (베벨)
  g = c.createLinearGradient(w.x, w.y, w.x + w.w * 0.3, w.y + w.h); g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#E9E5DA');
  rr(c, w.x, w.y, w.w, w.h + 4 * U, 14 * U); c.fillStyle = g; c.fill();
  c.lineWidth = 1.2 * U; c.strokeStyle = 'rgba(120,105,80,.25)'; c.stroke();
  // 안쪽 구멍(깊이감) + 창 문짝(sash)
  for (const s of G.sashes) {
    c.save(); rr(c, s.x - 3 * U, s.y - 3 * U, s.w + 6 * U, s.h + 6 * U, 8 * U); c.fillStyle = '#D9D3C5'; c.fill(); c.restore();
    g = c.createLinearGradient(s.x, s.y, s.x + s.w, s.y + s.h); g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.6, '#F3F0E8'); g.addColorStop(1, '#E4DFD3');
    c.save(); c.shadowColor = 'rgba(80,65,40,.25)'; c.shadowBlur = 10 * U; c.shadowOffsetY = 3 * U;
    rr(c, s.x, s.y, s.w, s.h, 6 * U); c.fillStyle = g; c.fill(); c.restore();
  }
  // 바깥 풍경 (두 유리창에 이어지는 하나의 풍경)
  c.save(); panesPath(c); c.clip();
  const L = { x: G.panes[0].x, y: G.panes[0].y, w: G.panes[1].x + G.panes[1].w - G.panes[0].x, h: G.panes[0].h };
  drawLandscape(c, L);
  // 유리: 살짝 푸른 반사 + 대각선 반사 띠
  g = c.createLinearGradient(L.x, L.y, L.x + L.w, L.y + L.h); g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(0.45, 'rgba(255,255,255,.02)'); g.addColorStop(1, 'rgba(200,225,255,.10)');
  c.fillStyle = g; c.fillRect(L.x, L.y, L.w, L.h);
  for (const p of G.panes) {
    c.save(); c.translate(p.x, p.y); c.rotate(-0.55);
    const bw = p.w * 0.16;
    g = c.createLinearGradient(p.w * 0.05, 0, p.w * 0.05 + bw, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.17)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(p.w * 0.05, -p.h, bw, p.h * 3);
    g = c.createLinearGradient(p.w * 0.27, 0, p.w * 0.27 + bw * 0.4, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(p.w * 0.27, -p.h, bw * 0.4, p.h * 3);
    c.restore();
    // 문짝 안쪽 그림자 (유리가 프레임보다 깊이 들어간 느낌)
    g = c.createLinearGradient(0, p.y, 0, p.y + 16 * U); g.addColorStop(0, 'rgba(60,50,30,.22)'); g.addColorStop(1, 'rgba(60,50,30,0)'); c.fillStyle = g; c.fillRect(p.x, p.y, p.w, 16 * U);
    g = c.createLinearGradient(p.x, 0, p.x + 12 * U, 0); g.addColorStop(0, 'rgba(60,50,30,.16)'); g.addColorStop(1, 'rgba(60,50,30,0)'); c.fillStyle = g; c.fillRect(p.x, p.y, 12 * U, p.h);
  }
  c.restore();
  // 유리 테두리 하이라이트
  for (const p of G.panes) { rr(c, p.x, p.y, p.w, p.h, 4 * U); c.lineWidth = 1.5 * U; c.strokeStyle = 'rgba(255,255,255,.7)'; c.stroke(); }
  // 창틀 (sill): 윗면 + 앞면 + 벽 그림자
  const sx = w.x - 30 * U, sw = w.w + 60 * U, sy = G.sillY;
  c.save(); c.shadowColor = 'rgba(90,75,50,.28)'; c.shadowBlur = 22 * U; c.shadowOffsetY = 12 * U;
  rr(c, sx, sy, sw, 38 * U, 8 * U); c.fillStyle = '#E2DCCF'; c.fill(); c.restore();
  g = c.createLinearGradient(0, sy, 0, sy + 20 * U); g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#F1EDE4');
  rr(c, sx, sy, sw, 20 * U, 8 * U); c.fillStyle = g; c.fill();
  g = c.createLinearGradient(0, sy + 18 * U, 0, sy + 38 * U); g.addColorStop(0, '#E6E0D4'); g.addColorStop(1, '#D3CBBB');
  c.beginPath(); c.moveTo(sx, sy + 18 * U); c.lineTo(sx + sw, sy + 18 * U); c.lineTo(sx + sw, sy + 30 * U); c.arcTo(sx + sw, sy + 38 * U, sx + sw - 8 * U, sy + 38 * U, 8 * U); c.lineTo(sx + 8 * U, sy + 38 * U); c.arcTo(sx, sy + 38 * U, sx, sy + 30 * U, 8 * U); c.closePath(); c.fillStyle = g; c.fill();
  c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(sx + 8 * U, sy + 1 * U, sw - 16 * U, 1.2 * U);
}
// 창문 밖 풍경: assets/images/clean-window.jpg (같은 이름으로 바꾸면 풍경 교체). 못 불러오면 코드로 그린 풍경
const VIEW = new Image(); VIEW.src = '../assets/images/clean-window.jpg';
VIEW.onload = () => { if (W) drawWindow(); };
function drawLandscape(c, L) {
  if (VIEW.complete && VIEW.naturalWidth) {                       // cover 맞춤 (지평선이 보이도록 살짝 아래쪽 기준)
    const k = Math.max(L.w / VIEW.naturalWidth, L.h / VIEW.naturalHeight), dw = VIEW.naturalWidth * k, dh = VIEW.naturalHeight * k;
    c.drawImage(VIEW, L.x + (L.w - dw) / 2, L.y + (L.h - dh) * 0.6, dw, dh); return;
  }
  let g = c.createLinearGradient(0, L.y, 0, L.y + L.h); g.addColorStop(0, '#6FB2FF'); g.addColorStop(0.62, '#CFE7FF'); g.addColorStop(1, '#E8F4FF');
  c.fillStyle = g; c.fillRect(L.x, L.y, L.w, L.h);
  // 햇살
  g = c.createRadialGradient(L.x + L.w * 0.82, L.y + L.h * 0.12, 0, L.x + L.w * 0.82, L.y + L.h * 0.12, L.h * 0.7);
  g.addColorStop(0, 'rgba(255,250,225,.95)'); g.addColorStop(0.12, 'rgba(255,248,215,.6)'); g.addColorStop(1, 'rgba(255,248,215,0)');
  c.fillStyle = g; c.fillRect(L.x, L.y, L.w, L.h);
  // 구름 (부드러운 3D 덩어리)
  const cloud = (x, y, s) => {
    for (const [dx, dy, r] of [[-1.1, 0.2, 0.55], [-0.4, -0.25, 0.75], [0.45, -0.1, 0.65], [1.1, 0.25, 0.5], [0, 0.3, 0.6]]) {
      const gx = x + dx * s, gy = y + dy * s, R = r * s;
      const gg = c.createRadialGradient(gx - R * 0.3, gy - R * 0.4, R * 0.1, gx, gy, R);
      gg.addColorStop(0, '#FFFFFF'); gg.addColorStop(0.7, '#F4F8FF'); gg.addColorStop(1, 'rgba(225,236,252,0)');
      c.fillStyle = gg; c.beginPath(); c.arc(gx, gy, R, 0, Math.PI * 2); c.fill();
    }
  };
  cloud(L.x + L.w * 0.18, L.y + L.h * 0.2, L.h * 0.09); cloud(L.x + L.w * 0.55, L.y + L.h * 0.13, L.h * 0.07); cloud(L.x + L.w * 0.7, L.y + L.h * 0.36, L.h * 0.055);
  // 언덕 3겹
  const hill = (base, amp, col1, col2, ph) => {
    c.beginPath(); c.moveTo(L.x, L.y + L.h);
    for (let i = 0; i <= 60; i++) { const x = L.x + L.w * i / 60, t = i / 60; c.lineTo(x, L.y + L.h * (base - amp * (0.6 * Math.sin(t * 5.2 + ph) + 0.4 * Math.sin(t * 11.3 + ph * 2)))); }
    c.lineTo(L.x + L.w, L.y + L.h); c.closePath();
    const gg = c.createLinearGradient(0, L.y + L.h * (base - amp), 0, L.y + L.h); gg.addColorStop(0, col1); gg.addColorStop(1, col2); c.fillStyle = gg; c.fill();
  };
  hill(0.66, 0.06, '#C6E6CC', '#B5DDBF', 0.4); hill(0.75, 0.07, '#A5D9AE', '#8CCB98', 2.1); hill(0.86, 0.05, '#86C990', '#6DB97A', 4.0);
  // 둥근 나무
  const tree = (x, y, s) => {
    c.fillStyle = '#9C6E4B'; rr(c, x - s * 0.09, y - s * 0.1, s * 0.18, s * 0.55, s * 0.05); c.fill();
    for (const [dx, dy, r] of [[0, -0.55, 0.5], [-0.3, -0.3, 0.36], [0.3, -0.32, 0.38]]) {
      const gx = x + dx * s, gy = y + dy * s, R = r * s;
      const gg = c.createRadialGradient(gx - R * 0.35, gy - R * 0.4, R * 0.1, gx, gy, R); gg.addColorStop(0, '#A8E3A0'); gg.addColorStop(0.6, '#6CC06E'); gg.addColorStop(1, '#4FA458');
      c.fillStyle = gg; c.beginPath(); c.arc(gx, gy, R, 0, Math.PI * 2); c.fill();
    }
  };
  tree(L.x + L.w * 0.12, L.y + L.h * 0.84, L.h * 0.2); tree(L.x + L.w * 0.3, L.y + L.h * 0.8, L.h * 0.13); tree(L.x + L.w * 0.66, L.y + L.h * 0.86, L.h * 0.17);
  tree(L.x + L.w * 0.86, L.y + L.h * 0.83, L.h * 0.24); tree(L.x + L.w * 0.47, L.y + L.h * 0.76, L.h * 0.09);
}

/* =====================================================================
   3. SPRITES — 먼지털이 · 걸레(펼친/접힌) · 먼지 입자 · 걸레 브러시
   ===================================================================== */
const SPR = { duster: null, clothOpen: null, clothFold: null, motes: {}, brush: null, sc: 1 };
// 먼지털이 로컬 좌표: 손잡이(grip)=원점, 머리 방향 = -y. 머리 중심 (0,-140), 손잡이 끝 (0,+112)
const DUSTER = { headD: 140, handleEnd: 112, ox: 190, oy: 280, w: 380, h: 410 };
const CLOTH = { w: 168, h: 150, fw: 150, fh: 70 };
function makeSprites() {
  spriteU = U; const sc = SPR.sc = U * DPR;
  SPR.duster = makeDuster(sc);
  SPR.clothOpen = makeClothOpen(sc); SPR.clothFold = makeClothFold(sc);
  SPR.motes = makeMotes(sc);
  if (typeof makeThumbs === 'function') makeThumbs();
  const b = mkCanvas(64, 64), bc = b.getContext('2d'), gg = bc.createRadialGradient(32, 32, 0, 32, 32, 32);
  gg.addColorStop(0, 'rgba(0,0,0,1)'); gg.addColorStop(0.55, 'rgba(0,0,0,.85)'); gg.addColorStop(1, 'rgba(0,0,0,0)'); bc.fillStyle = gg; bc.fillRect(0, 0, 64, 64); SPR.brush = b;
}
function makeDuster(sc) {
  const c = mkCanvas(DUSTER.w * sc, DUSTER.h * sc), x = c.getContext('2d');
  x.scale(sc, sc); x.translate(DUSTER.ox, DUSTER.oy); x.lineCap = 'round';
  // 손잡이 (나무)
  x.save(); x.shadowColor = 'rgba(30,20,10,.3)'; x.shadowBlur = 6; x.shadowOffsetY = 3;
  let g = x.createLinearGradient(-9, 0, 9, 0); g.addColorStop(0, '#9A5E33'); g.addColorStop(0.35, '#E2A36C'); g.addColorStop(0.55, '#CB874F'); g.addColorStop(1, '#8C522B');
  rr(x, -8.5, -52, 17, DUSTER.handleEnd + 52, 8.5); x.fillStyle = g; x.fill(); x.restore();
  for (let i = 0; i < 9; i++) { x.strokeStyle = 'rgba(110,60,25,.18)'; x.lineWidth = 0.8; x.beginPath(); const xx = -5 + i * 1.3; x.moveTo(xx, -40); x.bezierCurveTo(xx + 1, 0, xx - 1, 50, xx + 0.5, 105); x.stroke(); }
  // 손잡이 끝 고리 구멍 + 손잡이 밴드 (SUNPLEWE 블루)
  x.fillStyle = '#6E3F1F'; x.beginPath(); x.arc(0, DUSTER.handleEnd - 10, 3, 0, Math.PI * 2); x.fill();
  g = x.createLinearGradient(-9, 0, 9, 0); g.addColorStop(0, '#1C6FD8'); g.addColorStop(0.4, '#5AA6FF'); g.addColorStop(1, '#155FBD');
  rr(x, -9.5, -14, 19, 30, 5); x.fillStyle = g; x.fill();
  x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1; for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(-9, -10 + i * 5); x.lineTo(9, -10 + i * 5); x.stroke(); }
  // 깃털 고정 캡
  g = x.createLinearGradient(-12, 0, 12, 0); g.addColorStop(0, '#2E2836'); g.addColorStop(0.4, '#5E566A'); g.addColorStop(1, '#2A2431');
  rr(x, -12, -64, 24, 18, 6); x.fillStyle = g; x.fill();
  // 깃털 (뒤 → 앞, 파스텔) — 솜털 덩어리 볼륨 위에 부드러운 깃털
  const cols = ['#FF9EBB', '#FFC4D6', '#BFA6FF', '#8FCBFF', '#FFFFFF', '#FFD98A'];
  x.save(); x.filter = 'blur(10px)';
  for (let i = 0; i < 26; i++) { const a = gauss() * 0.8, d = rand(30, 140); x.fillStyle = pick(cols); x.globalAlpha = 0.5; x.beginPath(); x.arc(Math.sin(a) * d * 0.9, -60 - Math.cos(a) * d, rand(22, 40), 0, 7); x.fill(); }
  x.restore();
  const N = 230, feathers = [];
  for (let i = 0; i < N; i++) {
    const a = clamp(gauss() * 1.0, -1.4, 1.4), back = Math.random() < 0.45;
    feathers.push({ a, back, L: rand(120, 200) * (1 - 0.3 * Math.abs(a) / 1.4), col: pick(cols), bx: rand(-7, 7), by: -60 + rand(-6, 4) });
  }
  feathers.sort((p, q) => (q.back - p.back) || (Math.abs(q.a) - Math.abs(p.a)));
  for (const f of feathers) {
    const dx = Math.sin(f.a), dy = -Math.cos(f.a), droop = Math.abs(f.a) * 0.35;
    const p0 = { x: f.bx, y: f.by }, p2 = { x: f.bx + dx * f.L, y: f.by + dy * f.L + droop * f.L * 0.45 }, p1 = { x: f.bx + dx * f.L * 0.55, y: f.by + dy * f.L * 0.6 };
    const shade = f.back ? 0.78 : 1;
    x.filter = 'blur(0.7px)';
    x.strokeStyle = shadeCol(f.col, shade); x.lineWidth = 1.6;
    for (let t = 0.1; t <= 1; t += 0.022) {
      const u = 1 - t, px = u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x, py = u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y;
      const tx = 2 * u * (p1.x - p0.x) + 2 * t * (p2.x - p1.x), ty = 2 * u * (p1.y - p0.y) + 2 * t * (p2.y - p1.y), tl = Math.hypot(tx, ty) || 1;
      const nx = -ty / tl, ny = tx / tl, bl = rand(14, 26) * (Math.sin(Math.PI * Math.min(1, t * 1.1)) * 0.7 + 0.35);
      x.globalAlpha = rand(0.22, 0.45);
      for (const s of [-1, 1]) { const cu = rand(-0.5, 0.5); x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + nx * s * bl * 0.5 + tx / tl * bl * (0.2 + cu * 0.2), py + ny * s * bl * 0.5 + ty / tl * bl * 0.2, px + nx * s * bl + tx / tl * bl * (0.45 + cu * 0.3), py + ny * s * bl + ty / tl * bl * 0.45 + 3); x.stroke(); }
    }
    x.filter = 'none'; x.globalAlpha = 0.55; x.strokeStyle = shadeCol(f.col, shade * 0.88); x.lineWidth = 1.2;
    x.beginPath(); x.moveTo(p0.x, p0.y); x.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y); x.stroke();
  }
  x.globalAlpha = 1;
  // 입체감: 위 왼쪽 하이라이트 / 아래 그늘
  x.globalCompositeOperation = 'source-atop';
  g = x.createRadialGradient(-35, -190, 10, -10, -150, 150); g.addColorStop(0, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(-200, -290, 400, 250);
  g = x.createRadialGradient(10, -60, 20, 0, -120, 170); g.addColorStop(0, 'rgba(90,40,90,.22)'); g.addColorStop(1, 'rgba(90,40,90,0)'); x.fillStyle = g; x.fillRect(-200, -290, 400, 250);
  return c;
}
function shadeCol(hex, k) { const n = parseInt(hex.slice(1), 16); return `rgb(${((n >> 16) & 255) * k | 0},${((n >> 8) & 255) * k | 0},${(n & 255) * k | 0})`; }
function microTexture(x, w, h, n) {
  for (let i = 0; i < n; i++) { x.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.10)' : 'rgba(120,70,0,.07)'; x.fillRect(rand(-w / 2, w / 2), rand(-h / 2, h / 2), 1.1, 1.1); }
}
function makeClothOpen(sc) {        // 유리에 대고 문지르는 네모난 극세사 천 (주름 + 접힌 모서리)
  const pad = 26, w = CLOTH.w, h = CLOTH.h, c = mkCanvas((w + pad * 2) * sc, (h + pad * 2) * sc), x = c.getContext('2d');
  x.scale(sc, sc); x.translate(w / 2 + pad, h / 2 + pad);
  const P = [[-w / 2 + 3, -h / 2 + 6], [w / 2 - 4, -h / 2], [w / 2, h / 2 - 34], [w / 2 - 34, h / 2], [-w / 2, h / 2 - 3]];   // 오른쪽 아래 모서리는 접혀 있음
  const shape = () => { x.beginPath(); x.moveTo(P[0][0] + 12, P[0][1]); for (let i = 1; i <= P.length; i++) { const a = P[i % P.length], b = P[(i + 1) % P.length]; x.arcTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 12); } x.closePath(); };
  x.save(); x.shadowColor = 'rgba(70,45,0,.32)'; x.shadowBlur = 16; x.shadowOffsetY = 7; shape(); x.fillStyle = '#F2B22A'; x.fill(); x.restore();
  x.save(); shape(); x.clip();
  let g = x.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); g.addColorStop(0, '#FFE27E'); g.addColorStop(0.55, '#FFCB45'); g.addColorStop(1, '#EFAA22'); x.fillStyle = g; x.fillRect(-w, -h, w * 2, h * 2);
  // 주름 (빛/그늘)
  x.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const y0 = rand(-h * 0.4, h * 0.4), x0 = rand(-w * 0.5, -w * 0.1), x1 = rand(w * 0.1, w * 0.5), k = i % 2;
    x.save(); x.filter = 'blur(4px)'; x.lineWidth = rand(8, 16); x.strokeStyle = k ? 'rgba(255,250,220,.42)' : 'rgba(175,105,0,.22)';
    x.beginPath(); x.moveTo(x0, y0); x.quadraticCurveTo((x0 + x1) / 2, y0 + rand(-18, 18), x1, y0 + rand(-25, 25)); x.stroke(); x.restore();
  }
  microTexture(x, w, h, 3000);
  g = x.createRadialGradient(-w * 0.25, -h * 0.3, 5, -w * 0.1, -h * 0.1, w * 0.75); g.addColorStop(0, 'rgba(255,255,255,.28)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(-w, -h, w * 2, h * 2);
  x.restore();
  // 테두리 스티치
  x.save(); x.scale(0.88, 0.88); shape(); x.setLineDash([4, 3.5]); x.lineWidth = 1.4; x.strokeStyle = 'rgba(255,255,255,.7)'; x.stroke(); x.restore();
  // 접힌 모서리 (뒷면이 살짝 밝게)
  x.save(); x.shadowColor = 'rgba(120,70,0,.35)'; x.shadowBlur = 6; x.shadowOffsetX = -2; x.shadowOffsetY = -2;
  x.beginPath(); x.moveTo(w / 2, h / 2 - 34); x.quadraticCurveTo(w / 2 - 30, h / 2 - 30, w / 2 - 34, h / 2); x.quadraticCurveTo(w / 2 - 12, h / 2 - 14, w / 2, h / 2 - 34);
  g = x.createLinearGradient(w / 2 - 34, h / 2, w / 2, h / 2 - 34); g.addColorStop(0, '#FFE9A0'); g.addColorStop(1, '#F6C04A'); x.fillStyle = g; x.fill(); x.restore();
  return c;
}
function makeClothFold(sc) {
  const pad = 22, w = CLOTH.fw, h = CLOTH.fh, c = mkCanvas((w + pad * 2) * sc, (h + pad * 2) * sc), x = c.getContext('2d');
  x.scale(sc, sc); x.translate(w / 2 + pad, h / 2 + pad);
  // 바닥 그림자
  x.save(); x.filter = 'blur(6px)'; x.fillStyle = 'rgba(70,50,10,.28)'; x.beginPath(); x.ellipse(0, h * 0.42, w * 0.5, 7, 0, 0, 7); x.fill(); x.restore();
  // 접힌 겹 (아래 → 위), 앞쪽 가장자리가 살짝씩 보임
  const layers = 4, lh = h / (layers + 1.2);
  for (let i = 0; i < layers; i++) {
    const y0 = h * 0.42 - (i + 1) * lh, inset = i * 3 + rand(0, 2), wob = rand(-2, 2);
    x.beginPath(); x.moveTo(-w / 2 + inset, y0 + lh * 0.9);
    x.bezierCurveTo(-w / 2 + inset - 3, y0 + lh * 0.4, -w / 2 + inset, y0 - 2, -w / 2 + inset + 10, y0 - 3);
    x.lineTo(w / 2 - inset - 10, y0 - 3 + wob); x.bezierCurveTo(w / 2 - inset, y0 - 2, w / 2 - inset + 3, y0 + lh * 0.4, w / 2 - inset, y0 + lh * 0.9);
    x.bezierCurveTo(w * 0.2, y0 + lh * 1.08, -w * 0.2, y0 + lh * 0.95, -w / 2 + inset, y0 + lh * 0.9); x.closePath();
    const g = x.createLinearGradient(0, y0 - 3, 0, y0 + lh); g.addColorStop(0, '#FFE58C'); g.addColorStop(0.5, '#FFCB45'); g.addColorStop(1, '#E59E1C');
    x.save(); x.shadowColor = 'rgba(120,70,0,.3)'; x.shadowBlur = 4; x.shadowOffsetY = 1.5; x.fillStyle = g; x.fill(); x.restore();
    x.save(); x.clip(); microTexture(x, w, h * 2, 500); x.restore();
    x.lineWidth = 1; x.strokeStyle = 'rgba(255,255,255,.55)'; x.setLineDash([3.5, 3]); x.beginPath(); x.moveTo(-w / 2 + inset + 10, y0 + lh * 0.55); x.bezierCurveTo(-w * 0.2, y0 + lh * 0.65, w * 0.2, y0 + lh * 0.7, w / 2 - inset - 10, y0 + lh * 0.55); x.stroke(); x.setLineDash([]);
  }
  // 윗면
  const yt = h * 0.42 - (layers + 1) * lh;
  x.beginPath(); rr(x, -w / 2 + 12, yt - 6, w - 24, lh + 6, 10);
  const g = x.createLinearGradient(0, yt - 6, 0, yt + lh); g.addColorStop(0, '#FFF0B5'); g.addColorStop(1, '#FFD45E'); x.fillStyle = g; x.fill();
  x.save(); x.clip(); microTexture(x, w, h * 2, 400); x.restore();
  return c;
}
/* 먼지 입자 스프라이트: 알갱이 · 보풀 · 실오라기 · 흐릿한 먼지(렌즈 위) */
function makeMotes(sc) {
  const out = { speck: [], fluff: [], fiber: [], bokeh: [] };
  const grays = ['#8E8A84', '#A8A49C', '#C4C0B8', '#DCD8D0', '#EEEAE3', '#77736D'];
  for (let i = 0; i < 14; i++) {
    const s = rand(4, 9), c = mkCanvas((s + 4) * sc, (s + 4) * sc), x = c.getContext('2d'); x.scale(sc, sc); x.translate((s + 4) / 2, (s + 4) / 2);
    x.filter = 'blur(0.3px)'; x.fillStyle = pick(grays); x.beginPath(); const n = 6 + (Math.random() * 3 | 0);
    for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, r = s / 2 * rand(0.55, 1); x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.globalAlpha = 0.9; x.fill();
    x.fillStyle = 'rgba(255,255,255,.5)'; x.beginPath(); x.arc(-s * 0.12, -s * 0.15, s * 0.16, 0, 7); x.fill();
    out.speck.push({ c, s: s + 4, r: s / 2 });
  }
  for (let i = 0; i < 12; i++) {
    const s = rand(13, 26), c = mkCanvas((s + 8) * sc, (s + 8) * sc), x = c.getContext('2d'); x.scale(sc, sc); x.translate((s + 8) / 2, (s + 8) / 2);
    const col = pick(grays);
    x.filter = 'blur(1.2px)'; x.fillStyle = col; x.globalAlpha = 0.45; x.beginPath(); x.arc(0, 0, s * 0.22, 0, 7); x.fill();
    x.filter = 'blur(0.25px)'; x.strokeStyle = col; x.lineWidth = 0.7;
    for (let k = 0; k < 34; k++) { const a = rand(0, 7), r1 = rand(0, s * 0.15), r2 = rand(s * 0.2, s * 0.5); x.globalAlpha = rand(0.35, 0.75); x.beginPath(); x.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); x.quadraticCurveTo(Math.cos(a + 0.6) * r2 * 0.6, Math.sin(a + 0.6) * r2 * 0.6, Math.cos(a + rand(-0.5, 0.5)) * r2, Math.sin(a + rand(-0.5, 0.5)) * r2); x.stroke(); }
    out.fluff.push({ c, s: s + 8, r: s * 0.4 });
  }
  for (let i = 0; i < 12; i++) {
    const s = rand(18, 46), c = mkCanvas((s + 6) * sc, (s + 6) * sc), x = c.getContext('2d'); x.scale(sc, sc); x.translate((s + 6) / 2, (s + 6) / 2);
    x.filter = 'blur(0.2px)'; x.strokeStyle = pick(['#55514C', '#8A857E', '#D8D3CA', '#B9B3A8']); x.lineWidth = rand(0.7, 1.2); x.globalAlpha = 0.8; x.lineCap = 'round';
    x.beginPath(); x.moveTo(-s / 2, rand(-s / 4, s / 4)); x.bezierCurveTo(rand(-s / 4, 0), rand(-s / 2, s / 2), rand(0, s / 4), rand(-s / 2, s / 2), s / 2, rand(-s / 4, s / 4)); x.stroke();
    out.fiber.push({ c, s: s + 6, r: s * 0.35 });
  }
  for (let i = 0; i < 8; i++) {
    const s = rand(14, 36), c = mkCanvas((s + 6) * sc, (s + 6) * sc), x = c.getContext('2d'); x.scale(sc, sc); x.translate((s + 6) / 2, (s + 6) / 2);
    const g = x.createRadialGradient(0, 0, 0, 0, 0, s / 2); g.addColorStop(0, 'rgba(235,232,225,.20)'); g.addColorStop(0.78, 'rgba(240,238,232,.28)'); g.addColorStop(0.92, 'rgba(250,250,248,.36)'); g.addColorStop(1, 'rgba(250,250,248,0)');
    x.filter = 'blur(0.8px)'; x.fillStyle = g; x.beginPath(); x.arc(0, 0, s / 2, 0, 7); x.fill();
    out.bokeh.push({ c, s: s + 6, r: s * 0.45 });
  }
  return out;
}

/* =====================================================================
   4. DIRT — 먼지 / 거미줄 / 얼룩 (각각 독립 관리)
   ===================================================================== */
const DIRT = { dust: [], webs: [], smudges: [], cycle: 0, state: 'idle', timer: 0 };
const MEAS = mkCanvas(40, 40), MC = MEAS.getContext('2d', { willReadFrequently: true });

function areas() {
  if (S.mode === 'off') return G.panes;
  return [{ x: 0, y: 0, w: W, h: H }];
}
// 아이템 목록(오른쪽 아래) · CAM 버튼 주변은 오염 생성 제외 (CAM ON)
function inToolZone(x, y) { return (x > W - 300 && y > H - 330) || (Math.abs(x - W / 2) < 90 && y > H - 130); }
function randPoint(m = 20) {
  const A = areas(), tot = A.reduce((s, a) => s + a.w * a.h, 0);
  for (let tries = 0; tries < 40; tries++) {
    let r = Math.random() * tot, a = A[0]; for (const q of A) { r -= q.w * q.h; if (r <= 0) { a = q; break; } }
    const p = { x: rand(a.x + m, a.x + a.w - m), y: rand(a.y + m, a.y + a.h - m) };
    if (S.mode === 'on' && (inToolZone(p.x, p.y) || p.y > H - 90 * U)) continue;   // 손에 든 도구가 닿기 어려운 맨 아래는 제외
    return p;
  }
  return { x: W / 2, y: H / 3 };
}
function inAreas(x, y) { if (S.mode === 'on') return !inToolZone(x, y) && y < H - 90 * U && y > 6 && x > 6 && x < W - 6; return G.panes.some(p => x > p.x + 4 && x < p.x + p.w - 4 && y > p.y + 4 && y < p.y + p.h - 4); }

function genCycle(n) {
  DIRT.cycle = n; DIRT.state = 'play';
  const cf = CFG.cycles[n - 1];
  genDust(cf.dust); genWebs(cf.webs); genSmudges(cf.smudges);
}
/* 먼지: 뭉친 곳 + 흩어진 곳 */
function genDust(count) {
  const weights = S.mode === 'on' ? [['speck', .42], ['fluff', .22], ['fiber', .16], ['bokeh', .2]] : [['speck', .5], ['fluff', .27], ['fiber', .2], ['bokeh', .03]];
  const kind = () => { let r = Math.random(); for (const [k, w] of weights) { r -= w; if (r <= 0) return k; } return 'speck'; };
  const clumps = Array.from({ length: Math.max(2, Math.round(count / 10)) }, () => randPoint(60 * U));
  for (let i = 0; i < count; i++) {
    let p;
    if (Math.random() < 0.7) { const c = pick(clumps); p = { x: c.x + gauss() * 70 * U, y: c.y + gauss() * 55 * U }; if (!inAreas(p.x, p.y)) p = randPoint(20 * U); }
    else p = randPoint(20 * U);
    const k = kind(), spr = pick(SPR.motes[k]), sc = rand(1.1, 1.6) * (k !== 'bokeh' ? 1.4 : 1.2);
    DIRT.dust.push({ x: p.x, y: p.y, k, spr, sc, rot: rand(0, 7), a: 0, delay: rand(0, 0.9), r: Math.max(6, spr.r * sc) * U });
  }
}
/* 거미줄: 모서리에서 뻗는 방사실 + 나선 포획실 (실 하나하나가 따로 끊어짐) */
function genWebs(n) {
  let corners = [];
  // CAM ON: 손에 든 먼지털이가 닿기 쉬운 위쪽 — 두 위 모서리 + 위 가장자리에 매달린 거미줄
  if (S.mode === 'on') corners = [[0, 0, 1, 1], [W, 0, -1, 1]].map(c => ({ c, lim: Math.min(W, H) * 0.42, top: true }))
    .concat([0.3, 0.7].map(f => ({ c: [W * f + rand(-60, 60) * U, 0, 1, 1], lim: Math.min(W, H) * 0.3, top: false, edge: true })));
  else for (const p of G.panes) for (const [cx, cy, sx, sy] of [[p.x, p.y, 1, 1], [p.x + p.w, p.y, -1, 1], [p.x, p.y + p.h, 1, -1], [p.x + p.w, p.y + p.h, -1, -1]]) corners.push({ c: [cx, cy, sx, sy], lim: Math.min(p.w, p.h) * 0.55, top: sy > 0 });
  const used = new Set(DIRT.webs.map(w => w.key));
  corners = corners.filter(c => !used.has(c.c.join())).sort((a, b) => (b.top - a.top) * 0.6 + Math.random() - 0.5);
  for (let i = 0; i < n && corners.length; i++) {
    const cr = corners.splice(i === 0 ? 0 : (Math.random() * corners.length) | 0, 1)[0];
    DIRT.webs.push(makeWeb(cr.c, Math.min(cr.lim, rand(170, 260) * U), cr.edge));
  }
}
function makeWeb([cx, cy, sx, sy], R, edge = false) {
  const segs = [], nr = 7 + (Math.random() * 3 | 0), rings = 9 + (Math.random() * 4 | 0);
  const span = edge ? Math.PI : Math.PI / 2, nR = edge ? nr + 4 : nr;
  const angs = []; for (let i = 0; i < nR; i++) angs.push((i + 0.5 + rand(-0.3, 0.3)) / nR * span);
  const lens = angs.map(() => R * rand(0.72, 1.0));
  const pt = (i, f) => ({ x: cx + sx * Math.cos(angs[i]) * lens[i] * f, y: cy + sy * Math.sin(angs[i]) * lens[i] * f });
  const fr = []; for (let k = 0; k <= rings; k++) fr.push(k === 0 ? 0.03 : Math.pow(k / rings, 0.92) * 0.95);
  // 방사실 (고리 사이마다 한 조각)
  for (let i = 0; i < nR; i++) for (let k = 0; k < rings; k++) { const a = pt(i, fr[k]), b = pt(i, k === rings - 1 ? 1 : fr[k + 1]); segs.push({ x1: a.x, y1: a.y, qx: (a.x + b.x) / 2, qy: (a.y + b.y) / 2, x2: b.x, y2: b.y, w: 1.05, alive: true }); }
  // 나선 포획실 (처짐 포함, 일부 끊김)
  for (let k = 1; k < rings; k++) for (let i = 0; i < nR - 1; i++) {
    if (Math.random() < 0.1) continue;
    const a = pt(i, fr[k] * rand(0.97, 1.03)), b = pt(i + 1, fr[k] * rand(0.97, 1.03)), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, sag = 0.1 + Math.random() * 0.08;
    segs.push({ x1: a.x, y1: a.y, qx: mx + (cx - mx) * sag, qy: my + (cy - my) * sag + 4 * U, x2: b.x, y2: b.y, w: 0.8, alive: true });
  }
  // 가장자리에 붙은 늘어진 실
  for (let j = 0; j < 3; j++) {
    const i = (Math.random() * nR) | 0, a = pt(i, rand(0.5, 1)), ex = cx + sx * rand(0, R * 1.2), ey = cy + sy * rand(0, R * 0.15);
    segs.push({ x1: a.x, y1: a.y, qx: (a.x + ex) / 2, qy: (a.y + ey) / 2 + 12 * U, x2: ex, y2: ey, w: 0.7, alive: true });
  }
  // 거미줄에 걸린 먼지
  const specks = [];
  for (let j = 0; j < 14; j++) { const s = pick(segs); specks.push({ seg: s, t: Math.random(), r: rand(0.8, 2.2) * U }); }
  return { key: [cx, cy, sx, sy].join(), segs, specks, total: segs.length, alive: segs.length, a: 0, delay: rand(0, 0.5), done: false };
}
/* 얼룩: 손자국(지문) · 물자국 · 기름 얼룩 · 불투명 때 — 각자 오프스크린 캔버스, 걸레가 지나간 경로만 지워짐 */
function genSmudges(n) {
  const kinds = ['finger', 'water', 'oil', 'grime'].sort(() => Math.random() - 0.5);
  for (let i = 0; i < n; i++) {
    const kind = kinds[i % 4], sc = rand(1.2, 1.6) * U;
    const size = { finger: [150, 130], water: [170, 210], oil: [230, 170], grime: [150, 130] }[kind];
    const w = size[0] * sc, h = size[1] * sc;
    let best = null, bd = -1;
    for (let t = 0; t < 24; t++) {
      const p = randPoint(Math.max(w, h) * 0.45);
      const d = Math.min(1e9, ...DIRT.smudges.map(s => Math.hypot(s.x + s.w / 2 - p.x, s.y + s.h / 2 - p.y)));
      if (d > bd) { bd = d; best = p; }
    }
    const sr = Math.min(DPR, 1.5), c = mkCanvas(w * sr, h * sr), x = c.getContext('2d');
    x.scale(sr, sr);
    ({ finger: drawFinger, water: drawWater, oil: drawOil, grime: drawGrime })[kind](x, w, h, sc);
    // 보이지 않는 영역(창틀 밖 · 도구 자리)에 걸친 부분은 미리 잘라냄 → 남은 얼룩 계산이 정확
    const ox = best.x - w / 2, oy = best.y - h / 2;
    x.globalCompositeOperation = 'destination-in'; x.fillStyle = '#000'; x.beginPath();
    if (S.mode === 'off') for (const p of G.panes) x.rect(p.x - ox, p.y - oy, p.w, p.h);
    else { x.rect(-ox, -oy, W, H); x.rect(W - 300 - ox, H - 330 - oy, 300, 330); x.rect(W / 2 - 70 - ox, H - 110 - oy, 140, 110); }
    x.fill('evenodd'); x.globalCompositeOperation = 'source-over';
    const sm = { kind, c, x: best.x - w / 2, y: best.y - h / 2, w, h, sr, tough: kind === 'grime' ? 0.6 : 1, a: 0, delay: rand(0, 0.8), init: 0, remain: 1, dirty: false, fading: 0, done: false };
    sm.init = measure(sm) || 1;
    DIRT.smudges.push(sm);
  }
}
function measure(sm) { MC.clearRect(0, 0, 40, 40); MC.drawImage(sm.c, 0, 0, 40, 40); const d = MC.getImageData(0, 0, 40, 40).data; let s = 0; for (let i = 3; i < d.length; i += 4) s += Math.max(0, d[i] - 10); return s; }   // 아주 옅은 잔여물은 무시
function drawFinger(x, w, h, sc) {
  const n = pick([1, 2, 3, 4, 4]), base = { x: w / 2, y: h * 0.62 };
  for (let i = 0; i < n; i++) {
    const a = (n === 1 ? 0 : (i / (n - 1) - 0.5) * 1.5) + rand(-0.1, 0.1);
    const cx = base.x + Math.sin(a) * w * (n === 1 ? 0 : 0.34), cy = base.y - Math.cos(a) * h * (n === 1 ? 0.1 : 0.32) + rand(-6, 6) * sc;
    const rx = rand(15, 20) * sc, ry = rx * rand(1.25, 1.45), rot = a + rand(-0.2, 0.2), loop = Math.random() < 0.5;
    x.save(); x.translate(cx, cy); x.rotate(rot);
    let g = x.createRadialGradient(0, 0, 0, 0, 0, ry); g.addColorStop(0, 'rgba(10,10,10,.16)'); g.addColorStop(1, 'rgba(10,10,10,0)'); x.fillStyle = g; x.beginPath(); x.ellipse(0, 0, rx * 1.1, ry * 1.1, 0, 0, 7); x.fill();
    const K = Math.round(ry / 2.5);
    for (const [col, lw, off] of [['rgba(0,0,0,.35)', 1.9, 0.6], ['rgba(18,18,18,.78)', 1.35, 0]]) {
      x.strokeStyle = col; x.lineWidth = lw * sc; x.filter = 'blur(0.35px)';
      for (let k = 1; k <= K; k++) {
        const f = k / K; x.globalAlpha = 1 - Math.pow(f, 4) * 0.85; x.beginPath(); let pen = false;
        for (let an = 0; an <= Math.PI * 2 + 0.01; an += 0.1) {
          if (Math.random() < 0.06) { pen = false; continue; }
          const rr2 = f * (1 + 0.05 * Math.sin(3 * an + k * 0.7));
          const px = rx * rr2 * Math.cos(an) + off, py = ry * rr2 * Math.sin(an) + (loop ? f * ry * 0.22 * Math.cos(an) * Math.cos(an) : 0) + off;
          if (!pen) { x.moveTo(px, py); pen = true; } else x.lineTo(px, py);
        }
        x.stroke();
      }
    }
    x.restore(); x.globalAlpha = 1; x.filter = 'none';
  }
}
function drawWater(x, w, h, sc) {
  const n = 3 + (Math.random() * 5 | 0);
  for (let i = 0; i < n; i++) {
    const r = rand(9, 30) * sc, cx = rand(r + 4, w - r - 4), cy = rand(r + 4, h * 0.6);
    // 흘러내린 자국
    if (Math.random() < 0.5) {
      const L = rand(30, h - cy - r - 10), ww = r * 0.22;
      x.beginPath(); x.moveTo(cx - ww, cy); x.bezierCurveTo(cx - ww * 0.6, cy + L * 0.5, cx - 2 * sc, cy + L * 0.8, cx - 2 * sc, cy + L); x.lineTo(cx + 2 * sc, cy + L); x.bezierCurveTo(cx + 2 * sc, cy + L * 0.8, cx + ww * 0.6, cy + L * 0.5, cx + ww, cy); x.closePath();
      x.fillStyle = 'rgba(15,15,15,.22)'; x.fill(); x.lineWidth = 1 * sc; x.strokeStyle = 'rgba(0,0,0,.45)'; x.stroke();
      x.beginPath(); x.arc(cx, cy + L, 3.5 * sc, 0, 7); x.fillStyle = 'rgba(10,10,10,.45)'; x.fill(); x.strokeStyle = 'rgba(0,0,0,.6)'; x.stroke();
    }
    let g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, 'rgba(10,10,10,.16)'); g.addColorStop(0.8, 'rgba(10,10,10,.28)'); g.addColorStop(1, 'rgba(5,5,5,.45)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
    x.lineWidth = 1 * sc; x.strokeStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.arc(cx + 0.8, cy + 1, r + 0.6 * sc, 0, 7); x.stroke();
    x.lineWidth = rand(1.6, 2.8) * sc; x.strokeStyle = 'rgba(0,0,0,.75)'; x.filter = 'blur(0.4px)'; x.beginPath();
    for (let a = 0; a <= 6.3; a += 0.15) { const rr2 = r * (1 + 0.04 * Math.sin(a * 5 + i)); x.lineTo(cx + Math.cos(a) * rr2, cy + Math.sin(a) * rr2); } x.stroke(); x.filter = 'none';
    for (let k = 0; k < 22; k++) { const a = rand(0, 7), d = r * rand(0.82, 1.02); x.fillStyle = `rgba(0,0,0,${rand(0.35, 0.7)})`; x.beginPath(); x.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, rand(0.5, 1.4) * sc, 0, 7); x.fill(); }
  }
}
function drawOil(x, w, h, sc) {
  const ang = rand(-0.35, 0.35), cx = w / 2, cy = h / 2;
  x.save(); x.translate(cx, cy); x.rotate(ang); x.lineCap = 'round';
  x.filter = 'blur(4px)';
  for (let i = 0; i < 8; i++) { const y0 = rand(-h * 0.17, h * 0.17); x.lineWidth = rand(12, 26) * sc; x.strokeStyle = 'rgba(12,12,12,.24)'; x.beginPath(); x.moveTo(-w * 0.28, y0); x.bezierCurveTo(-w * 0.1, y0 + rand(-20, 20) * sc, w * 0.1, y0 + rand(-20, 20) * sc, w * rand(0.18, 0.28), y0 + rand(-10, 10) * sc); x.stroke(); }
  // 무지갯빛 기름막
  x.filter = 'blur(3px)'; x.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 5; i++) { x.lineWidth = rand(6, 14) * sc; x.strokeStyle = `hsla(${rand(0, 360)},60%,45%,.12)`; const y0 = rand(-h * 0.15, h * 0.15); x.beginPath(); x.moveTo(-w * 0.27, y0); x.quadraticCurveTo(0, y0 + rand(-25, 25) * sc, w * 0.27, y0); x.stroke(); }
  x.globalCompositeOperation = 'source-over';
  // 손가락으로 문지른 줄
  x.filter = 'blur(0.6px)';
  for (let i = 0; i < 8; i++) { const y0 = rand(-h * 0.15, h * 0.15); x.lineWidth = rand(1, 2.2) * sc; x.strokeStyle = i % 3 ? 'rgba(0,0,0,.45)' : 'rgba(40,40,40,.35)'; x.beginPath(); x.moveTo(-w * rand(0.2, 0.28), y0); x.quadraticCurveTo(0, y0 + rand(-6, 6) * sc, w * rand(0.12, 0.26), y0 + rand(-4, 4) * sc); x.stroke(); }
  x.restore(); x.filter = 'none';
}
function drawGrime(x, w, h, sc) {
  const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.3, ph = rand(0, 7);
  const blob = (k, j) => { x.beginPath(); for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2, r = R * k * (1 + 0.18 * Math.sin(a * 3 + ph) + 0.1 * Math.sin(a * 7 + ph * 2) + j * Math.sin(a * 13)); x.lineTo(cx + Math.cos(a) * r * 1.15, cy + Math.sin(a) * r); } x.closePath(); };
  x.filter = 'blur(1.6px)';
  let g = x.createRadialGradient(cx - R * 0.2, cy - R * 0.2, 0, cx, cy, R * 1.25); g.addColorStop(0, 'rgba(12,12,12,.95)'); g.addColorStop(0.75, 'rgba(22,22,22,.88)'); g.addColorStop(1, 'rgba(35,35,35,.65)');
  blob(1, 0.05); x.fillStyle = g; x.fill();
  x.lineWidth = 3 * sc; x.strokeStyle = 'rgba(0,0,0,.5)'; x.stroke();
  x.filter = 'blur(0.4px)';
  for (let i = 0; i < 260; i++) { const a = rand(0, 7), d = Math.sqrt(Math.random()) * R * 0.95; x.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.4)' : 'rgba(90,90,90,.3)'; x.beginPath(); x.arc(cx + Math.cos(a) * d * 1.15, cy + Math.sin(a) * d, rand(0.6, 1.8) * sc, 0, 7); x.fill(); }
  g = x.createRadialGradient(cx - R * 0.35, cy - R * 0.4, 0, cx - R * 0.35, cy - R * 0.4, R * 0.6); g.addColorStop(0, 'rgba(255,255,255,.10)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 14; i++) { const a = rand(0, 7), d = R * rand(1.15, 1.6); x.fillStyle = 'rgba(15,15,15,.85)'; x.beginPath(); x.arc(cx + Math.cos(a) * d * 1.1, cy + Math.sin(a) * d, rand(1.2, 4.5) * sc, 0, 7); x.fill(); }
  x.filter = 'none';
}
function rescaleDirt(kx, ky) {
  for (const d of DIRT.dust) { d.x *= kx; d.y *= ky; }
  for (const w of DIRT.webs) for (const s of w.segs) { s.x1 *= kx; s.x2 *= kx; s.qx *= kx; s.y1 *= ky; s.y2 *= ky; s.qy *= ky; }
  for (const s of DIRT.smudges) { s.x = (s.x + s.w / 2) * kx - s.w / 2; s.y = (s.y + s.h / 2) * ky - s.h / 2; }
}
function remaining() { return DIRT.dust.length + DIRT.webs.filter(w => !w.done).length + DIRT.smudges.filter(s => !s.done && !s.fading).length; }

/* ---------- 청소 판정 ---------- */
// 먼지털이: 머리(끝부분) 원이 먼지 / 거미줄 실에 닿으면 제거. 얼룩은 무시.
function dusterSweep(x0, y0, x1, y1, vx, vy) {
  const R = CFG.dusterR * U, steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (R * 0.4)));
  let hitDust = 0, hitWeb = 0;
  for (let s = 1; s <= steps; s++) {
    const hx = lerp(x0, x1, s / steps), hy = lerp(y0, y1, s / steps);
    for (let i = DIRT.dust.length - 1; i >= 0; i--) {
      const d = DIRT.dust[i]; if (d.a < 0.5) continue;
      if (Math.hypot(d.x - hx, d.y - hy) < R + d.r * 0.5) { DIRT.dust.splice(i, 1); dustOff(d, vx, vy); hitDust++; }
    }
    for (const w of DIRT.webs) {
      if (w.done || w.a < 0.5) continue;
      for (const sg of w.segs) {
        if (!sg.alive) continue;
        if (Math.hypot(sg.x1 - hx, sg.y1 - hy) < R || Math.hypot(sg.qx - hx, sg.qy - hy) < R || Math.hypot(sg.x2 - hx, sg.y2 - hy) < R) { sg.alive = false; w.alive--; strandOff(sg, vx, vy); hitWeb++; }
      }
      if (w.alive / w.total < CFG.webDone) { for (const sg of w.segs) if (sg.alive) { sg.alive = false; strandOff(sg, vx * 0.3, vy * 0.3); } w.alive = 0; w.done = true; }
    }
  }
  return { hitDust, hitWeb };
}
// 걸레: 지나간 경로를 따라 얼룩 캔버스를 부드러운 원으로 점점 지움. 먼지 · 거미줄은 무시.
function clothWipe(x0, y0, x1, y1) {
  const R = CFG.wipeR * U, step = 5 * U, n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step));
  let over = false;
  for (const sm of DIRT.smudges) {
    if (sm.done || sm.fading || sm.a < 0.5) continue;
    const minx = Math.min(x0, x1) - R, maxx = Math.max(x0, x1) + R, miny = Math.min(y0, y1) - R, maxy = Math.max(y0, y1) + R;
    if (maxx < sm.x || minx > sm.x + sm.w || maxy < sm.y || miny > sm.y + sm.h) continue;
    const c = sm.c.getContext('2d'); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'destination-out'; c.globalAlpha = CFG.wipeAlpha * sm.tough;
    for (let i = 1; i <= n; i++) {
      const px = lerp(x0, x1, i / n), py = lerp(y0, y1, i / n);
      c.drawImage(SPR.brush, (px - sm.x - R) * sm.sr, (py - sm.y - R * 0.9) * sm.sr, R * 2 * sm.sr, R * 1.8 * sm.sr);
    }
    c.restore(); sm.dirty = true; over = true;
  }
  return over;
}
function checkSmudges() {
  for (const sm of DIRT.smudges) {
    if (!sm.dirty || sm.fading || sm.done) continue;
    sm.dirty = false; sm.remain = measure(sm) / sm.init;
    if (sm.remain < CFG.smudgeDone) { sm.fading = 0.001; sparkleAt(sm.x + sm.w / 2, sm.y + sm.h / 2, 5, Math.min(sm.w, sm.h) * 0.4); SND.ting(0.35); }
  }
}

/* ---------- 사이클 진행 ---------- */
function updateDirt(dt) {
  for (const d of DIRT.dust) if (d.a < 1) { d.delay -= dt; if (d.delay <= 0) d.a = Math.min(1, d.a + dt * 1.4); }
  for (const w of DIRT.webs) if (w.a < 1) { w.delay -= dt; if (w.delay <= 0) w.a = Math.min(1, w.a + dt * 1.1); }
  for (const s of DIRT.smudges) {
    if (s.a < 1 && !s.fading) { s.delay -= dt; if (s.delay <= 0) s.a = Math.min(1, s.a + dt * 1.2); }
    if (s.fading) { s.fading += dt; if (s.fading > 0.45) s.done = true; }
  }
  if (S.frame % 6 === 0) checkSmudges();
  DIRT.smudges = DIRT.smudges.filter(s => !s.done);
  DIRT.webs = DIRT.webs.filter(w => !w.done);
  if (DIRT.state === 'play' && remaining() === 0) {
    DIRT.webs = [];
    if (DIRT.cycle < CFG.cycles.length) { DIRT.state = 'between'; DIRT.timer = 1.4; SND.whoosh(0.5); showToast(`조금만 더 닦으면 돼요(${DIRT.cycle}/${CFG.cycles.length})`); }
    else finale();
  } else if (DIRT.state === 'between') {
    DIRT.timer -= dt; if (DIRT.timer <= 0) genCycle(DIRT.cycle + 1);
  }
}
// 사이클 완료 알림 (1/3, 2/3) — 잠깐 떴다가 사라짐
const toastEl = $('#toast'); let toastTimer = 0;
function showToast(msg) { toastEl.textContent = msg; toastEl.classList.remove('show'); void toastEl.offsetWidth; toastEl.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600); }
function resetDirt() {
  toastEl.classList.remove('show');
  DIRT.dust = []; DIRT.webs = []; DIRT.smudges = []; DIRT.cycle = 0; DIRT.state = 'idle';
  FIN.on = false; FIN.t = 0; clearEl.classList.remove('show'); PARTS.length = 0;
}
function drawDirt() {
  const c = dc; c.clearRect(0, 0, W, H);
  c.save();
  if (S.mode === 'off') { panesPath(c); c.clip(); }
  for (const s of DIRT.smudges) { c.globalAlpha = s.a * (s.fading ? Math.max(0, 1 - s.fading / 0.45) : 1); c.drawImage(s.c, s.x, s.y, s.w, s.h); }
  c.globalAlpha = 1; c.lineCap = 'round';
  for (const w of DIRT.webs) {
    if (w.done) continue;
    for (const [col, lw, o] of [['rgba(40,40,40,.16)', 1.9, 0.7], ['rgba(246,246,242,.62)', 1, 0], ['rgba(255,255,255,.10)', 3.2, 0]]) {
      c.strokeStyle = col; c.globalAlpha = w.a; c.beginPath();
      for (const s of w.segs) if (s.alive && s.w * lw > 0) { c.moveTo(s.x1 + o, s.y1 + o); c.quadraticCurveTo(s.qx + o, s.qy + o, s.x2 + o, s.y2 + o); }
      c.lineWidth = lw * U; c.stroke();
    }
    c.fillStyle = 'rgba(225,222,215,.8)';
    for (const sp of w.specks) if (sp.seg.alive) { const t = sp.t, u = 1 - t, s = sp.seg; c.beginPath(); c.arc(u * u * s.x1 + 2 * u * t * s.qx + t * t * s.x2, u * u * s.y1 + 2 * u * t * s.qy + t * t * s.y2, sp.r, 0, 7); c.fill(); }
  }
  for (const d of DIRT.dust) {
    const s = d.spr.s * d.sc * U; c.globalAlpha = d.a;
    c.save(); c.translate(d.x, d.y); c.rotate(d.rot); c.drawImage(d.spr.c, -s / 2, -s / 2, s, s); c.restore();
  }
  c.restore(); c.globalAlpha = 1;
}

/* =====================================================================
   5. TOOLS — 먼지털이(A) · 걸레(B)
   duster: (x,y) = 손잡이 잡는 곳, a = 머리 방향 각도 (0 = 위)
   cloth : (x,y) = 천 중심
   ===================================================================== */
const TOOLS = {
  duster: { kind: 'duster', state: 'stored', x: 0, y: 0, a: 0, k: 1, t: 0, from: null, px: null, py: null, sp: 0, sq: 0 },
  cloth:  { kind: 'cloth',  state: 'stored', x: 0, y: 0, a: 0, k: 1, t: 0, from: null, px: null, py: null, sp: 0, sq: 0 },
};
let ACTIVE = null;
const headOf = t => t.kind === 'duster' ? { x: t.x + Math.sin(t.a) * DUSTER.headD * U, y: t.y - Math.cos(t.a) * DUSTER.headD * U } : { x: t.x, y: t.y };
function rel(el) { const r = el.getBoundingClientRect(), s = stage.getBoundingClientRect(); return { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height, cx: r.left - s.left + r.width / 2, cy: r.top - s.top + r.height / 2 }; }
function store(t) { t.state = 'stored'; t.px = t.py = null; t.k = 1; renderBag(); }

/* ---------- 아이템 목록: 먼지털이 · 걸레를 여기서 꺼내고, 놓으면 여기로 돌아옴 ---------- */
const bagBtn = $('#bagBtn'), bagPanel = $('#bagPanel'), tileEls = { duster: $('#tileDuster'), cloth: $('#tileCloth') };
function makeThumbs() {
  const mk = (draw) => { const c = mkCanvas(168, 168), x = c.getContext('2d'); x.translate(84, 84); draw(x); return c.toDataURL(); };
  const s = 1 / SPR.sc;   // 스프라이트 원본 단위로 축소해서 그림
  tileEls.duster.querySelector('img').src = mk(x => { x.rotate(-0.75); x.scale(0.4, 0.4); x.translate(0, 55); x.drawImage(SPR.duster, -DUSTER.ox, -DUSTER.oy, DUSTER.w, DUSTER.h); });
  tileEls.cloth.querySelector('img').src = mk(x => { x.rotate(-0.12); x.scale(0.66, 0.66); const pw = CLOTH.w + 52, ph = CLOTH.h + 52; x.drawImage(SPR.clothOpen, -pw / 2, -ph / 2, pw, ph); });
}
function renderBag() { for (const k in tileEls) tileEls[k].classList.toggle('out', TOOLS[k].state !== 'stored'); }
function setBag(open) { bagPanel.hidden = !open; bagBtn.classList.toggle('on', open); }
function takeOut(t, from) {                                  // 목록에서 꺼내기
  if (ACTIVE && ACTIVE !== t) drop(ACTIVE);
  const r = rel(tileEls[t.kind]);
  if (!from && S.mode === 'on' && HAND.seen) from = { x: HAND.x, y: HAND.y };
  t.x = from ? from.x : r.cx; t.y = from ? from.y : r.cy; t.k = 0.3; t.a = 0;
  ACTIVE = t; t.state = 'held'; t.px = t.py = null; t.sq = 0.12; SND.pick();
  stage.classList.toggle('holding', S.mode === 'off');
  renderBag(); setBag(false);
}
function drop(t) {                                           // 놓으면 아이템 목록으로 날아가 들어감
  if (!t || t.state !== 'held') return;
  t.state = 'return'; t.t = 0; t.from = { x: t.x, y: t.y, a: t.a, k: t.k };
  if (ACTIVE === t) ACTIVE = null;
  stage.classList.remove('holding');
}
function onTile(kind) { const t = TOOLS[kind]; if (t.state === 'held') drop(t); else if (t.state === 'stored') takeOut(t); }
for (const k in tileEls) tileEls[k].addEventListener('click', e => { e.stopPropagation(); SND.init(); onTile(k); });   // 클릭 → CAM OFF 는 마우스, CAM ON 은 손에 연동
bagBtn.addEventListener('click', e => { e.stopPropagation(); SND.init(); bagBtn.blur(); setBag(bagPanel.hidden); });
for (const el of [bagBtn, bagPanel]) el.addEventListener('pointerdown', e => e.stopPropagation());

/* ---------- CAM OFF: 마우스 ---------- */
const MOUSE = { x: -999, y: -999, vx: 0, vy: 0, down: false, lt: 0 };
function stageXY(e) { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
window.addEventListener('pointermove', e => {
  const p = stageXY(e), now = performance.now(), dt = Math.max(8, now - MOUSE.lt) / 1000;
  MOUSE.vx = lerp(MOUSE.vx, (p.x - MOUSE.x) / dt, 0.5); MOUSE.vy = lerp(MOUSE.vy, (p.y - MOUSE.y) / dt, 0.5);
  MOUSE.x = p.x; MOUSE.y = p.y; MOUSE.lt = now;
});
stage.addEventListener('pointerdown', e => {
  SND.init();
  if (e.target === camBtn) return;
  if (S.mode === 'on') { if (ACTIVE) MOUSE.down = true; return; }   // CAM ON: 손이 안 잡힐 때 마우스로도 닦기
  if (!bagPanel.hidden && !ACTIVE) { setBag(false); return; }
  const p = stageXY(e); MOUSE.x = p.x; MOUSE.y = p.y;
  if (ACTIVE) { MOUSE.down = true; try { stage.setPointerCapture(e.pointerId); } catch (_) {} }
});
window.addEventListener('pointerup', () => { MOUSE.down = false; });
window.addEventListener('blur', () => { MOUSE.down = false; });
stage.addEventListener('contextmenu', e => { e.preventDefault(); if (ACTIVE) drop(ACTIVE); });   // 우클릭: 도구 넣기

/* ---------- CAM ON: MediaPipe 한 손 ---------- */
const MP = { hand: null, files: null, Cls: null, delegate: 'GPU', lastVT: -1, lastTs: 0, missT: 0, switches: 0, busy: false };
const HAND = { seen: false, lastT: -9, pinch: false, x: 0, y: 0, up: 0, size: 100 };
async function makeHand(delegate) {
  return MP.Cls.createFromOptions(MP.files, {
    baseOptions: { modelAssetPath: CFG.handModel, delegate }, runningMode: 'VIDEO', numHands: 1,      // 한 손만
    minHandDetectionConfidence: 0.35, minHandPresenceConfidence: 0.35, minTrackingConfidence: 0.35,   // 조명이 어두워도 잘 잡히게
  });
}
async function initVision() {
  try {
    const { FilesetResolver, HandLandmarker } = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs');
    MP.files = await FilesetResolver.forVisionTasks(CFG.mpWasm); MP.Cls = HandLandmarker;
    try { MP.hand = await makeHand('GPU'); MP.delegate = 'GPU'; } catch (e) { console.warn('GPU delegate failed → CPU', e); MP.hand = await makeHand('CPU'); MP.delegate = 'CPU'; }
    S.mpReady = true; console.log('hand model ready:', MP.delegate);
  } catch (e) { console.error('MediaPipe load failed', e); }
  S.mpLoading = false;
}
// 일부 PC 에서는 GPU 처리 결과가 비어 있음 → 카메라가 켜진 채 손이 한동안 전혀 안 잡히면 CPU ↔ GPU 를 바꿔 다시 시도
async function swapDelegate() {
  if (MP.busy || MP.switches >= 4) return;
  MP.busy = true; const next = MP.delegate === 'GPU' ? 'CPU' : 'GPU';
  try { const h = await makeHand(next); const old = MP.hand; MP.hand = h; MP.delegate = next; MP.switches++; MP.lastTs = 0; try { old.close(); } catch (_) {} console.log('hand delegate →', next); }
  catch (e) { console.warn('delegate switch failed', e); MP.switches++; }
  MP.missT = 0; MP.busy = false;
}
function detect(now) {
  if (!S.mpReady || MP.busy || S.mode !== 'on' || !S.camActive || video.readyState < 2 || video.currentTime === MP.lastVT) return;
  MP.lastVT = video.currentTime;
  const ts = Math.max(now, MP.lastTs + 1); MP.lastTs = ts;                     // 타임스탬프는 항상 증가해야 함
  try {
    const res = MP.hand.detectForVideo(video, ts), lm = res.landmarks && res.landmarks[0];
    if (lm) {
      MP.missStart = 0;
      const P = lm.map(p => toS(p.x, p.y)), s = Math.max(20, Math.hypot(P[0].x - P[9].x, P[0].y - P[9].y));
      feedHand({ x: (P[4].x + P[8].x) / 2, y: (P[4].y + P[8].y) / 2, ratio: Math.hypot(P[4].x - P[8].x, P[4].y - P[8].y) / s, up: Math.atan2(P[9].x - P[0].x, -(P[9].y - P[0].y)), size: s });
    } else {
      if (!MP.missStart) MP.missStart = performance.now();
      if (performance.now() - MP.missStart > 3500 && !HAND.everSeen) { MP.missStart = 0; swapDelegate(); }   // 한 번도 손을 못 찾았을 때만 전환
    }
  } catch (e) { console.warn('detect', e); MP.errs = (MP.errs || 0) + 1; if (MP.errs > 5) { MP.errs = 0; swapDelegate(); } }
}
function feedHand(o) {
  const was = HAND.pinch;
  HAND.pinch = was ? o.ratio < CFG.pinchOff : o.ratio < CFG.pinchOn;
  HAND.x = HAND.seen ? lerp(HAND.x, o.x, 0.65) : o.x; HAND.y = HAND.seen ? lerp(HAND.y, o.y, 0.65) : o.y;
  HAND.up = HAND.seen ? angLerp(HAND.up, o.up ?? 0, 0.35) : (o.up ?? 0); HAND.size = o.size || HAND.size;
  HAND.seen = true; HAND.everSeen = true; HAND.lastT = S.t;
  if (HAND.pinch && !was) {                                          // 핀치 시작 위치로 판단
    const hit = el => { const r = rel(el); return HAND.x > r.x - 10 && HAND.x < r.x + r.w + 10 && HAND.y > r.y - 10 && HAND.y < r.y + r.h + 10; };
    if (!bagPanel.hidden) for (const k in tileEls) if (hit(tileEls[k])) { const t = TOOLS[k]; if (t.state === 'held') drop(t); else if (t.state === 'stored') takeOut(t, { x: HAND.x, y: HAND.y }); return; }
    if (hit(bagBtn)) setBag(bagPanel.hidden);                                   // 손으로 아이템 버튼 집기 → 목록 열고 닫기
  }
}

/* ---------- 도구 움직임 + 청소 ---------- */
let lastPuff = 0, lastSnap = 0, contactT = -9, wetT = -9;
function updateTools(dt) {
  if (S.mode === 'on' && HAND.seen && S.t - HAND.lastT > 0.5) { HAND.seen = false; HAND.pinch = false; }   // 손이 잠깐 안 보여도 도구는 손에 연동된 채 유지
  if (S.frame % 3 === 0) {                                                       // 손이 올라간 칸 강조 (CAM ON)
    const on = S.mode === 'on' && HAND.seen;
    for (const el of [...Object.values(tileEls), bagBtn]) { let h = false; if (on && (el === bagBtn || !bagPanel.hidden)) { const r = rel(el); h = HAND.x > r.x - 10 && HAND.x < r.x + r.w + 10 && HAND.y > r.y - 10 && HAND.y < r.y + r.h + 10; } el.classList.toggle('hot', h); }
  }
  for (const t of Object.values(TOOLS)) {
    t.sq = Math.max(0, t.sq - dt * 0.6);
    if (t.state === 'stored') continue;
    t.k = lerp(t.k, t.state === 'held' ? 1 : t.k, 0.2);
    if (t.state === 'return') {
      t.t += dt; const k = clamp(t.t / 0.5, 0, 1), e = easeInOut(k), b = rel(bagBtn);
      t.x = lerp(t.from.x, b.cx, e); t.y = lerp(t.from.y, b.cy, e) - Math.sin(k * Math.PI) * 60 * U; t.a = angLerp(t.from.a, t.kind === 'duster' ? -0.7 : 0, e); t.k = lerp(t.from.k, 0.12, e);
      if (k >= 1) { store(t); SND.put(); }
    } else if (t.state === 'held') {
      // CAM ON 에서 손이 아직 인식되지 않으면 마우스로도 움직일 수 있게 (손이 보이면 손이 우선)
      t.mouse = S.mode === 'off' || (!HAND.seen && performance.now() - MOUSE.lt < 1500);
      if (t.mouse) {
        if (t.kind === 'duster') {
          const ta = -0.42 + clamp(-MOUSE.vx * 0.0004, -0.6, 0.6); t.a = angLerp(t.a, ta, 0.16);
          t.x = MOUSE.x - Math.sin(t.a) * DUSTER.headD * U; t.y = MOUSE.y + Math.cos(t.a) * DUSTER.headD * U;   // 머리가 커서 위치
        } else {
          t.a = angLerp(t.a, clamp(MOUSE.vx * 0.00035, -0.35, 0.35), 0.15); t.x = MOUSE.x; t.y = MOUSE.y;
        }
      } else if (HAND.seen) {
        if (t.kind === 'duster') {
          t.a = angLerp(t.a, clamp(HAND.up, -1.3, 1.3), 0.3); t.x = HAND.x; t.y = HAND.y;                     // 손잡이를 손가락에
        } else {
          t.a = angLerp(t.a, clamp(HAND.up * 0.6, -0.6, 0.6), 0.25);
          const d = 18 * U; t.x = HAND.x - Math.sin(t.a) * d; t.y = HAND.y + Math.cos(t.a) * d;                   // 손가락 아래에서 천을 눌러 닦음
        }
      }
      // 청소 판정: 머리/천 중심의 이동 경로
      const h = headOf(t);
      if (t.px == null) { t.px = h.x; t.py = h.y; }
      const vx = (h.x - t.px) / dt, vy = (h.y - t.py) / dt, sp = Math.hypot(vx, vy);
      t.sp = lerp(t.sp, sp, 0.3);
      const cleaning = (t.mouse ? MOUSE.down : HAND.seen && S.t - HAND.lastT < 0.3) && sp > CFG.minMove;
      if (cleaning && DIRT.state === 'play') {
        if (t.kind === 'duster') {
          const r = dusterSweep(t.px, t.py, h.x, h.y, vx, vy);
          if (r.hitDust || r.hitWeb) contactT = S.t;
          if (r.hitDust && S.t - lastPuff > 0.055) { lastPuff = S.t; SND.puff(Math.min(1, 0.45 + r.hitDust * 0.15)); }
          if (r.hitWeb && S.t - lastSnap > 0.07) { lastSnap = S.t; SND.web(Math.min(1, 0.5 + r.hitWeb * 0.1)); }
        } else if (clothWipe(t.px, t.py, h.x, h.y)) wetT = S.t;
      }
      if (t.kind === 'cloth') t.sq = lerp(t.sq, (t.mouse ? MOUSE.down : true) ? clamp(sp / 1500, 0, 0.08) : 0, 0.2);
      t.cleaning = cleaning; t.px = h.x; t.py = h.y;
    }
  }
  // 소리: 실제로 문지르는 동안만
  const d = TOOLS.duster, c = TOOLS.cloth;
  const dA = d.state === 'held' && d.cleaning ? clamp((d.sp - 60) / 1100, 0, 1) * (S.t - contactT < 0.3 ? 1 : 0.4) : 0;
  const cA = c.state === 'held' && c.cleaning ? clamp((c.sp - 30) / 900, 0, 1) : 0;
  SND.loops(dA, cA, S.t - wetT < 0.15 ? cA : 0);
}
function drawTool(t) {
  if (t.state === 'stored') return;
  const c = fx;
  c.save(); c.translate(t.x, t.y); c.rotate(t.a); c.scale(t.k, t.k);
  if (t.state === 'return') c.globalAlpha = clamp((0.5 - t.t) / 0.15, 0, 1);
  if (t.kind === 'duster') c.drawImage(SPR.duster, -DUSTER.ox * U, -DUSTER.oy * U, DUSTER.w * U, DUSTER.h * U);
  else {
    {
      const pw = CLOTH.w + 52, ph = CLOTH.h + 52, sq = t.sq + Math.sin(S.t * 30) * t.sq * 0.25;
      c.scale(1 + sq, 1 - sq); c.drawImage(SPR.clothOpen, -pw / 2 * U, -ph / 2 * U, pw * U, ph * U);
    }
  }
  c.restore();
}

/* =====================================================================
   6. FX — 먼지 흩날림 · 떨어지는 거미줄 · 반짝임 · 완료 효과
   ===================================================================== */
const PARTS = [];
function dustOff(d, vx, vy) {
  PARTS.push({ k: 'mote', spr: d.spr, sc: d.sc, x: d.x, y: d.y, vx: vx * 0.3 + rand(-80, 80) * U, vy: vy * 0.3 + rand(-120, 20) * U, rot: d.rot, vr: rand(-6, 6), life: rand(0.5, 0.9), max: 0.9 });
  if (Math.random() < 0.45) PARTS.push({ k: 'puff', x: d.x, y: d.y, vx: vx * 0.12, vy: vy * 0.12 - 20 * U, r: rand(8, 16) * U, life: 0.6, max: 0.6 });
  for (let i = 0; i < 2; i++) PARTS.push({ k: 'speck', x: d.x, y: d.y, vx: vx * 0.25 + rand(-140, 140) * U, vy: vy * 0.25 + rand(-160, 40) * U, r: rand(0.8, 1.8) * U, life: rand(0.4, 0.8), max: 0.8 });
}
function strandOff(s, vx, vy) {
  const cx = (s.x1 + s.x2) / 2, cy = (s.y1 + s.y2) / 2;
  PARTS.push({ k: 'strand', x: cx, y: cy, p: [s.x1 - cx, s.y1 - cy, s.qx - cx, s.qy - cy + 6 * U, s.x2 - cx, s.y2 - cy], vx: vx * 0.22 + rand(-40, 40) * U, vy: vy * 0.22 + rand(-30, 30) * U, rot: 0, vr: rand(-2, 2), life: rand(0.6, 1.0), max: 1.0 });
}
function sparkleAt(x, y, n, spread) { for (let i = 0; i < n; i++) PARTS.push({ k: 'star', x: x + gauss() * spread, y: y + gauss() * spread * 0.8, s: rand(7, 15) * U, rot: rand(0, 1), life: rand(0.5, 0.8), max: 0.8, delay: i * 0.05 }); }
function star(c, x, y, s, a) {
  c.save(); c.translate(x, y); c.globalAlpha = a;
  const g = c.createRadialGradient(0, 0, 0, 0, 0, s * 1.2); g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,250,225,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, s * 1.2, 0, 7); c.fill();
  c.fillStyle = '#FFFFFF'; c.beginPath();
  c.moveTo(0, -s); c.quadraticCurveTo(s * 0.1, -s * 0.1, s, 0); c.quadraticCurveTo(s * 0.1, s * 0.1, 0, s); c.quadraticCurveTo(-s * 0.1, s * 0.1, -s, 0); c.quadraticCurveTo(-s * 0.1, -s * 0.1, 0, -s); c.fill();
  c.restore();
}
const FIN = { on: false, t: 0, shown: false, next: 0 };
function finale() {
  onGameResult(gameResult(true));                                          // 0번 구역: 결과 저장
  DIRT.state = 'clear'; FIN.on = true; FIN.t = 0; FIN.shown = false; FIN.next = 0;
  for (const p of PARTS) p.life = Math.min(p.life, 0.35);                  // 남은 먼지 입자 사라짐
  SND.finale();
}
function drawFx(dt) {
  const c = fx; c.clearRect(0, 0, W, H);
  // 파티클
  for (let i = PARTS.length - 1; i >= 0; i--) {
    const p = PARTS[i];
    if (p.delay > 0) { p.delay -= dt; continue; }
    p.life -= dt; if (p.life <= 0) { PARTS.splice(i, 1); continue; }
    const a = clamp(p.life / p.max, 0, 1);
    if (p.k === 'mote' || p.k === 'speck') { p.vx *= 0.94; p.vy = p.vy * 0.94 + 420 * U * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    else if (p.k === 'strand') { p.vx *= 0.96; p.vy = p.vy * 0.96 + 140 * U * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; }
    else if (p.k === 'puff') { p.x += p.vx * dt; p.y += p.vy * dt; p.r += 26 * U * dt; }
    if (p.k === 'mote') { const s = p.spr.s * p.sc * U; c.save(); c.globalAlpha = a; c.translate(p.x, p.y); p.rot += p.vr * dt; c.rotate(p.rot); c.drawImage(p.spr.c, -s / 2, -s / 2, s, s); c.restore(); }
    else if (p.k === 'speck') { c.globalAlpha = a * 0.8; c.fillStyle = '#C9C4BA'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill(); }
    else if (p.k === 'puff') { c.globalAlpha = a * 0.22; const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r); g.addColorStop(0, 'rgba(215,210,200,1)'); g.addColorStop(1, 'rgba(215,210,200,0)'); c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill(); }
    else if (p.k === 'strand') { c.save(); c.globalAlpha = a * 0.75; c.translate(p.x, p.y); c.rotate(p.rot); c.strokeStyle = '#F4F4F0'; c.lineWidth = 1 * U; c.beginPath(); c.moveTo(p.p[0], p.p[1]); c.quadraticCurveTo(p.p[2], p.p[3], p.p[4], p.p[5]); c.stroke(); c.restore(); }
    else if (p.k === 'star') { const k = 1 - p.life / p.max; star(c, p.x, p.y, p.s * Math.sin(Math.PI * k), Math.sin(Math.PI * k)); }
  }
  c.globalAlpha = 1;
  // 완료 효과: 반짝임 + 유리 반사광 스윕 + CLEAR!
  if (FIN.on) {
    FIN.t += dt;
    if (FIN.t < 1.8 && FIN.t >= FIN.next) { FIN.next = FIN.t + 0.045; const A = areas(), a = pick(A); PARTS.push({ k: 'star', x: rand(a.x, a.x + a.w), y: rand(a.y, a.y + a.h), s: rand(10, 24) * U, rot: 0, life: rand(0.6, 1), max: 1 }); }
    if (FIN.t > 0.12 && FIN.t < 1.4) {
      const k = (FIN.t - 0.12) / 1.28, e = easeInOut(k);
      c.save(); if (S.mode === 'off') { panesPath(c); c.clip(); }
      c.globalAlpha = Math.sin(Math.PI * k) * 0.16; c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, W, H);         // 순간 밝아짐
      c.globalAlpha = 1; c.translate(lerp(-W * 0.4, W * 1.4, e), H / 2); c.rotate(0.45);
      for (const [bw, al, off] of [[W * 0.16, 0.5, 0], [W * 0.05, 0.4, W * 0.14]]) {
        const g = c.createLinearGradient(off - bw / 2, 0, off + bw / 2, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, `rgba(255,255,255,${al})`); g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g; c.fillRect(off - bw / 2, -H * 1.5, bw, H * 3);
      }
      c.restore();
    }
    if (FIN.t > 0.45 && !FIN.shown) { FIN.shown = true; clearEl.classList.add('show'); const r = clearEl.getBoundingClientRect(), s = stage.getBoundingClientRect(); sparkleAt(r.left - s.left + r.width / 2, r.top - s.top + r.height / 2, 10, r.width * 0.3); }
  }
  // 도구 (놓인 것 → 든 것 순)
  for (const t of Object.values(TOOLS)) if (t !== ACTIVE) drawTool(t);
  if (ACTIVE) drawTool(ACTIVE);
  // CAM ON: 손가락 위치 표시 (도구를 들지 않았을 때)
  if (S.mode === 'on' && HAND.seen) {                                    // 손이 인식되면 항상 손가락 위치 표시
    c.beginPath(); c.arc(HAND.x, HAND.y, (ACTIVE ? 7 : 11) * U, 0, 7); c.lineWidth = 2.5 * U; c.strokeStyle = 'rgba(255,255,255,.95)'; c.stroke();
    if (HAND.pinch) { c.fillStyle = 'rgba(255,255,255,.55)'; c.fill(); }
  }
}

/* =====================================================================
   7. SOUND — Web Audio 합성 (파일 없음)
   먼지털이: 바스락 털 소리 / 거미줄: 가는 털이 스치는 소리 / 걸레: 유리 닦는 슥슥 + 물기 마찰음 / 완료: 반짝 + 깨끗해지는 소리
   ===================================================================== */
const SND = (() => {
  let ctx = null, out = null, noise = null, verb = null, L = null;
  const now = () => ctx.currentTime;
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(ctx.destination);
    out = ctx.createGain(); out.gain.value = 0.9; out.connect(comp);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // 짧은 잔향 (반짝임용)
    verb = ctx.createConvolver(); const ir = ctx.createBuffer(2, ctx.sampleRate * 1.6, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const x = ir.getChannelData(ch); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / x.length, 3); }
    verb.buffer = ir; const vg = ctx.createGain(); vg.gain.value = 0.35; verb.connect(vg); vg.connect(out);
    // 연속 루프 (문지르는 동안만 볼륨이 올라감)
    const loop = (type, f, q, extra) => {
      const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.loopStart = Math.random();
      const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q;
      const g = ctx.createGain(); g.gain.value = 0; s.connect(b);
      let last = b; if (extra) { const e = ctx.createBiquadFilter(); e.type = extra[0]; e.frequency.value = extra[1]; if (extra[2] != null) e.gain.value = extra[2]; last.connect(e); last = e; }
      last.connect(g); g.connect(out); s.start(); return { g, b };
    };
    L = {
      dHi: loop('bandpass', 4300, 0.7, ['highshelf', 7000, 5]),    // 깃털 바스락
      dLo: loop('bandpass', 1700, 1.3),                             // 털 뭉치 스치는 몸통
      cl: loop('bandpass', 1250, 0.9, ['lowpass', 3600]),           // 걸레 슥슥
      wet: loop('bandpass', 520, 2.2),                              // 물기 마찰
    };
  }
  const set = (p, v, tc = 0.03) => p.setTargetAtTime(v, now(), tc);
  function loops(dA, cA, wA) {
    if (!ctx || !L) return;
    const fl = 0.5 + Math.random() * 1.0;                         // 털이 불규칙하게 스치는 느낌
    set(L.dHi.g.gain, dA * 0.2 * fl, 0.015); set(L.dLo.g.gain, dA * 0.09 * (0.6 + Math.random() * 0.8), 0.02);
    set(L.dHi.b.frequency, 3600 + dA * 1800);
    set(L.cl.g.gain, cA * 0.26 * (0.85 + Math.random() * 0.3), 0.04); set(L.cl.b.frequency, 950 + cA * 900);
    set(L.wet.g.gain, wA * 0.2 * (0.6 + Math.random() * 0.8), 0.03);
  }
  function burst({ type = 'bandpass', f = 3000, q = 1, peak = 0.15, a = 0.004, dur = 0.12, at = 0, sweep = null, dest = out }) {
    if (!ctx) return;
    const t = now() + at, s = ctx.createBufferSource(); s.buffer = noise;
    const b = ctx.createBiquadFilter(); b.type = type; b.frequency.setValueAtTime(f, t); b.Q.value = q; if (sweep) b.frequency.exponentialRampToValueAtTime(sweep, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(b); b.connect(g); g.connect(dest); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }
  function bell(freq, at, peak, dur) {
    if (!ctx) return;
    const t = now() + at;
    for (const [m, k] of [[1, 1], [2.01, 0.3], [3.98, 0.08]]) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = freq * m;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak * k, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur / m);
      o.connect(g); g.connect(out); g.connect(verb); o.start(t); o.stop(t + dur + 0.05);
    }
  }
  return {
    init, loops,
    puff: v => { burst({ f: rand(2200, 3800), q: 0.9, peak: 0.13 * v, dur: rand(0.07, 0.12) }); burst({ type: 'highpass', f: 6000, q: 0.7, peak: 0.05 * v, dur: 0.05, at: 0.01 }); },
    web: v => { for (let i = 0; i < 3; i++) burst({ type: 'highpass', f: rand(5500, 8000), q: 1.5, peak: 0.07 * v * (1 - i * 0.25), a: 0.002, dur: rand(0.04, 0.08), at: i * rand(0.018, 0.03) }); },
    pick: () => burst({ f: 900, q: 1.2, peak: 0.08, dur: 0.08 }),
    put: () => burst({ type: 'lowpass', f: 700, q: 0.8, peak: 0.1, dur: 0.12, at: 0.45 }),
    ting: v => { bell(2637, 0, 0.035 * v, 0.5); bell(3951, 0.07, 0.025 * v, 0.45); burst({ type: 'highpass', f: 7500, peak: 0.03 * v, dur: 0.25 }); },
    whoosh: v => { burst({ f: 700, sweep: 5200, q: 0.8, peak: 0.16 * v, a: 0.25, dur: 0.7 }); bell(3136, 0.35, 0.03 * v, 0.6); },
    finale: () => {
      burst({ f: 500, sweep: 7000, q: 0.7, peak: 0.2, a: 0.35, dur: 1.1 });                 // 깨끗해지는 쉬익
      [1046.5, 1318.5, 1568, 2093, 2637, 3136].forEach((f, i) => bell(f, 0.3 + i * 0.075, 0.06, 1.3));
      for (let i = 0; i < 10; i++) burst({ type: 'highpass', f: 8000, q: 1, peak: 0.03, a: 0.002, dur: 0.12, at: 0.4 + i * 0.12 + Math.random() * 0.05, dest: verb });   // 반짝반짝
    },
  };
})();

/* =====================================================================
   8. LOOP
   ===================================================================== */
let lastT = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000)); lastT = now; S.t += dt; S.frame++;
  detect(now);
  updateTools(dt);
  updateDirt(dt);
  drawDirt();
  drawFx(dt);
}

/* =====================================================================
   9. CAM ON / OFF — 버튼 하나로 토글. 모드가 바뀌면 1사이클부터 새로 시작
   ===================================================================== */
function settle() {
  ACTIVE = null; MOUSE.down = false; stage.classList.remove('holding');
  for (const t of Object.values(TOOLS)) { store(t); t.sp = 0; t.cleaning = false; }
  setBag(true);                                                               // 시작할 때 아이템 목록을 열어 둠
  Object.assign(HAND, { seen: false, pinch: false });
  SND.loops(0, 0, 0);
}
function stopCamera() {
  const st = video.srcObject; if (st) st.getTracks().forEach(t => t.stop());      // 카메라 스트림 완전 종료
  video.srcObject = null; video.classList.remove('on'); S.camActive = false; MP.lastVT = -1;
}
function startCycles() { resetDirt(); genCycle(1); S.startAt = performance.now(); S.saved = false; }
function setOff() {
  stopCamera(); S.mode = 'off'; stage.classList.add('off'); camBtn.textContent = 'CAM ON';
  layout(); settle(); startCycles();
}
async function camOn() {
  camBtn.disabled = true;
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('getUserMedia unavailable (HTTPS / localhost 필요)');
    const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    video.srcObject = st;
    await new Promise(r => video.readyState >= 1 ? r() : (video.onloadedmetadata = r));
    await video.play();
    video.classList.add('on'); S.camActive = true; S.mode = 'on';
    stage.classList.remove('off'); camBtn.textContent = 'CAM OFF';
    layout(); settle(); startCycles();
    if (!S.mpReady && !S.mpLoading) { S.mpLoading = true; initVision(); }
  } catch (e) { console.error('camera', e); setOff(); }
  camBtn.disabled = false;
}
camBtn.addEventListener('click', () => {
  SND.init(); camBtn.blur();
  if (camBtn.disabled) return;
  if (S.mode === 'on') setOff(); else camOn();
});
window.addEventListener('resize', layout);
video.addEventListener('resize', layout);
window.addEventListener('pointerdown', () => SND.init(), { once: true });

// 중간에 페이지를 나가면: 1사이클 이상 끝냈을 때만 기록
window.addEventListener('pagehide', () => { stopCamera(); if (!S.saved && DIRT.state !== 'clear' && DIRT.cycle > 1) onGameResult(gameResult(false)); });

/* --- 시작: 처음은 CAM OFF (창문). 시작 선택창에서 '캠 켜고 하기'를 누르면 CAM ON 버튼이 눌려요 --- */
setOff();
requestAnimationFrame(loop);
S.mpLoading = true; initVision();                                          // 손 인식 모델을 미리 불러와 CAM ON 즉시 반응
window.CLN = { MP, S, G, DIRT, TOOLS, HAND, MOUSE, feedHand, takeOut, drop, genCycle, remaining, get ACTIVE() { return ACTIVE; }, FIN };   // 디버그
