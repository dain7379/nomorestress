/* =============================================================
   NO MORE STRESS — RELEASE · 그래피티 (GRAFFITI STUDIO) (game/game-graffiti.html 전용)
   -------------------------------------------------------------
   목차
   0. 게임 결과 모으기  ← 나중에 CHART 에 저장할 때 여기만 고치면 돼요
   1. 장소 4곳 (벽 배경 · 페인트 질감 · 전용 에셋)
   2. 효과음 (Web Audio 로 합성 — 녹음 파일 없음)
   3. WEBCAM MODE — 손 추적 (MediaPipe Hands)
   4. 편집 엔진 (화면 · 도구 · 저장)
   원래 파일에서 바꾼 곳:
   · 게임 자체 헤더·메뉴를 빼고 사이트 공통 헤더 사용
   · 게임 결과는 0번 onGameResult() 로 보내요
   ============================================================= */


/* ---------- 0. 게임 결과 모으기 ----------
   이 게임은 정해진 끝(시간 제한 · 점수 결과)이 없어서 아직 부르는 곳이 없어요.
   CHART 에 남길 값이 정해지면 원하는 순간에 onGameResult({ ... }) 를 부르면 돼요.
   지금은 다음 페이지에서 쓸 수 있게 잠시 보관만 해요. */
function onGameResult(result) {
  try { sessionStorage.setItem('nms:lastGame', JSON.stringify({ game: 'graffiti', at: Date.now(), ...result })); } catch (e) {}
}


/* ---------- 1. 장소 4곳 (벽 배경 · 페인트 질감 · 전용 에셋) ---------- */
/* ===== GRAFFITI STUDIO — 장소 4곳 (벽 배경 · 페인트 질감 · 전용 에셋) =====
   벽은 사진 대신 캔버스로 절차적으로 그림: 색(wall) + 페인트에 입혀질 요철·조명(shade) + 칠할 수 있는 영역(mask) */
(() => {
  const WW = 1920, WH = 1080;
  let seed = 1;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rr = (a, b) => a + rand() * (b - a);
  const mk = (w = WW, h = WH) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const F = (px, w = 600) => `${w} ${px}px Pretendard, "Apple SD Gothic Neo", sans-serif`;
  const D = px => `${px}px OkDanDan, sans-serif`;

  /* ---------- 질감 도구 ---------- */
  function blotch(x, cells, alpha, mode = "overlay", clip){
    const w = WW, h = WH;
    const sw = Math.max(2, Math.ceil(w / cells)), sh = Math.max(2, Math.ceil(h / cells)), c = mk(sw, sh), g = c.getContext("2d"), id = g.createImageData(sw, sh);
    for (let i = 0; i < id.data.length; i += 4){ const v = rand() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
    g.putImageData(id, 0, 0);
    x.save(); if (clip){ x.beginPath(); x.rect(...clip); x.clip(); } x.globalAlpha = alpha; x.globalCompositeOperation = mode; x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; x.drawImage(c, 0, 0, w, h); x.restore();
  }
  // 그림자(shade) 전용: 검정/흰색 반투명 얼룩
  function shadeBlotch(s, cells, a){
    const sw = Math.ceil(WW / cells), sh = Math.ceil(WH / cells), c = mk(sw, sh), g = c.getContext("2d"), id = g.createImageData(sw, sh);
    for (let i = 0; i < id.data.length; i += 4){ const v = rand(); const dark = v < .5; id.data[i] = id.data[i + 1] = id.data[i + 2] = dark ? 0 : 255; id.data[i + 3] = Math.abs(v - .5) * 2 * 255 * a; }
    g.putImageData(id, 0, 0); s.save(); s.imageSmoothingEnabled = true; s.imageSmoothingQuality = "high"; s.drawImage(c, 0, 0, WW, WH); s.restore();
  }
  function grain(x, amt, y0 = 0, y1 = WH){
    const id = x.getImageData(0, y0, WW, y1 - y0), d = id.data;
    for (let i = 0; i < d.length; i += 4){ const n = (rand() - .5) * amt; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    x.putImageData(id, 0, y0);
  }
  function speck(x, n, col, rmin, rmax, y0 = 0, y1 = WH, x0 = 0, x1 = WW){
    x.fillStyle = col; for (let i = 0; i < n; i++){ x.beginPath(); x.arc(rr(x0, x1), rr(y0, y1), rr(rmin, rmax), 0, 7); x.fill(); }
  }
  function both(x, s, fn){ fn(x, false); fn(s, true); }
  function rect(x, a, b, c, d, col){ x.fillStyle = col; x.fillRect(a, b, c, d); }
  function lin(x, a, b, c, d, col, w){ x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); }
  function heartPath(x, cx, cy, s){ x.beginPath(); x.moveTo(cx, cy + s * .35); x.bezierCurveTo(cx - s * .9, cy - s * .2, cx - s * .5, cy - s * .95, cx, cy - s * .45); x.bezierCurveTo(cx + s * .5, cy - s * .95, cx + s * .9, cy - s * .2, cx, cy + s * .35); x.closePath(); }
  function starPath(x, cx, cy, r, r2 = .45, n = 5, rot = -Math.PI / 2){ x.beginPath(); for (let i = 0; i < n * 2; i++){ const a = rot + i * Math.PI / n, q = i % 2 ? r * r2 : r; x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.closePath(); }
  function wavyBand(x, y, amp, wl, col, yEnd){
    x.fillStyle = col; x.beginPath(); x.moveTo(0, yEnd); x.lineTo(0, y);
    for (let i = 0; i <= WW; i += 20) x.lineTo(i, y + Math.sin(i / wl * Math.PI * 2) * amp);
    x.lineTo(WW, yEnd); x.closePath(); x.fill();
  }

  /* ================= 01. KITSCH PLAYGROUND ================= */
  function kitsch(x, s, m){
    seed = 11;
    rect(x, 0, 0, WW, WH, "#FFB7D0");
    wavyBand(x, 300, 22, 380, "#C8B5F2", 940);
    wavyBand(x, 545, 18, 300, "#FFE27A", 940);
    wavyBand(x, 770, 16, 460, "#9EE6CF", 940);
    // 폴카 도트 (라벤더 띠)
    x.fillStyle = "rgba(255,255,255,.55)"; for (let yy = 360; yy < 520; yy += 52) for (let xx = (yy / 52 % 2) * 26; xx < WW; xx += 52){ x.beginPath(); x.arc(xx, yy, 7, 0, 7); x.fill(); }
    // 체크 띠
    for (let i = 0; i < WW / 30; i++) for (let j = 0; j < 2; j++){ rect(x, i * 30, 880 + j * 30, 30, 30, (i + j) % 2 ? "#FFFFFF" : "#FF7FA8"); }
    // 벽화 장식: 하트 · 체리 · 별 · 스마일
    heartPath(x, 330, 260, 250); x.fillStyle = "#FF5E8E"; x.fill(); x.fillStyle = "rgba(255,255,255,.55)"; x.beginPath(); x.ellipse(250, 170, 34, 18, -.6, 0, 7); x.fill();
    const smile = (cx, cy, r) => { x.fillStyle = "#FFD23F"; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.fillStyle = "#3A2A30"; x.beginPath(); x.ellipse(cx - r * .32, cy - r * .2, r * .09, r * .16, 0, 0, 7); x.ellipse(cx + r * .32, cy - r * .2, r * .09, r * .16, 0, 0, 7); x.fill(); x.lineWidth = r * .09; x.strokeStyle = "#3A2A30"; x.lineCap = "round"; x.beginPath(); x.arc(cx, cy + r * .05, r * .5, .25, Math.PI - .25); x.stroke(); };
    smile(1180, 190, 115);
    const cherry = (cx, cy, k) => { x.strokeStyle = "#3F8F4A"; x.lineWidth = 9 * k; x.lineCap = "round"; x.beginPath(); x.moveTo(cx - 45 * k, cy); x.quadraticCurveTo(cx - 20 * k, cy - 110 * k, cx + 20 * k, cy - 150 * k); x.moveTo(cx + 50 * k, cy - 10 * k); x.quadraticCurveTo(cx + 40 * k, cy - 100 * k, cx + 20 * k, cy - 150 * k); x.stroke();
      x.fillStyle = "#6BC46E"; x.beginPath(); x.ellipse(cx + 55 * k, cy - 150 * k, 40 * k, 18 * k, -.4, 0, 7); x.fill();
      [[-45, 10], [50, 0]].forEach(([dx, dy]) => { x.fillStyle = "#E8304F"; x.beginPath(); x.arc(cx + dx * k, cy + dy * k, 46 * k, 0, 7); x.fill(); x.fillStyle = "rgba(255,255,255,.6)"; x.beginPath(); x.arc(cx + dx * k - 16 * k, cy + dy * k - 16 * k, 10 * k, 0, 7); x.fill(); }); };
    cherry(1560, 700, 1.15); cherry(760, 700, .7);
    [[620, 120, 46], [880, 300, 30], [1420, 110, 40], [1760, 300, 54], [120, 620, 40], [1040, 650, 34], [1840, 640, 28]].forEach(([a, b, r], i) => { starPath(x, a, b, r); x.fillStyle = i % 2 ? "#FFFFFF" : "#FFE84D"; x.fill(); });
    [[520, 450], [1320, 430], [1700, 470], [90, 330]].forEach(([a, b]) => { heartPath(x, a, b, 60); x.fillStyle = "#FF8FB8"; x.fill(); });
    // 리본
    x.fillStyle = "#FF6FA0"; x.beginPath(); x.moveTo(1000, 830); x.quadraticCurveTo(930, 760, 900, 840); x.quadraticCurveTo(930, 900, 1000, 830); x.moveTo(1000, 830); x.quadraticCurveTo(1070, 760, 1100, 840); x.quadraticCurveTo(1070, 900, 1000, 830); x.fill(); x.beginPath(); x.arc(1000, 832, 16, 0, 7); x.fill();
    // 페인트 결 (붓자국)
    for (let i = 0; i < 900; i++){ const yy = rr(0, 940), xx = rr(0, WW); x.strokeStyle = `rgba(${rand() < .5 ? "255,255,255" : "0,0,0"},${rr(.015, .04)})`; x.lineWidth = rr(2, 6); x.beginPath(); x.moveTo(xx, yy); x.lineTo(xx + rr(40, 160), yy + rr(-4, 4)); x.stroke(); }
    // 블록 벽 줄눈 (색 + 페인트 질감 모두에 새김)
    both(x, s, (c, sh) => { for (let row = 0, y = 0; y < 940; row++, y += 90){ lin(c, 0, y, WW, y, sh ? "rgba(0,0,0,.42)" : "rgba(80,40,60,.18)", 5); if (!sh) lin(c, 0, y + 3, WW, y + 3, "rgba(255,255,255,.25)", 1.5);
      for (let xx = (row % 2) * 90; xx < WW; xx += 180){ lin(c, xx, y, xx, y + 90, sh ? "rgba(0,0,0,.42)" : "rgba(80,40,60,.18)", 5); } } });
    // 보도블록
    rect(x, 0, 940, WW, 140, "#D8D3CB"); blotch(x, 30, .18, "multiply", [0, 940, WW, 140]); blotch(x, 3, .2, "overlay", [0, 940, WW, 140]);
    both(x, s, (c, sh) => { for (let xx = 0; xx < WW; xx += 240) lin(c, xx, 940, xx - 60, WH, sh ? "rgba(0,0,0,.3)" : "rgba(0,0,0,.18)", 4); lin(c, 0, 1010, WW, 1010, sh ? "rgba(0,0,0,.3)" : "rgba(0,0,0,.16)", 4); });
    // 바닥 접지 그림자 · 햇빛
    const gg = x.createLinearGradient(0, 860, 0, 945); gg.addColorStop(0, "rgba(0,0,0,0)"); gg.addColorStop(1, "rgba(60,20,40,.22)"); rect(x, 0, 860, WW, 85, gg);
    const sun = x.createRadialGradient(300, -100, 50, 300, -100, 1500); sun.addColorStop(0, "rgba(255,255,240,.35)"); sun.addColorStop(1, "rgba(255,255,255,0)"); rect(x, 0, 0, WW, WH, sun);
    speck(x, 5000, "rgba(90,40,60,.10)", .6, 2); blotch(x, 4, .07, "overlay", [0, 0, WW, 940]); blotch(x, 60, .06, "multiply", [0, 0, WW, 940]);
    speck(s, 9000, "rgba(0,0,0,.18)", .5, 1.8); shadeBlotch(s, 18, .16); shadeBlotch(s, 3, .1);
    const sg = s.createRadialGradient(300, -100, 50, 300, -100, 1600); sg.addColorStop(0, "rgba(255,255,255,.18)"); sg.addColorStop(1, "rgba(0,0,0,.08)"); rect(s, 0, 0, WW, WH, sg);
    grain(x, 14);
    rect(m, 0, 0, WW, WH, "#000");
  }

  /* ================= 02. UNDERGROUND TUNNEL ================= */
  function tunnel(x, s, m){
    seed = 23;
    rect(x, 0, 0, WW, WH, "#5B5C61");
    blotch(x, 3, .22, "overlay"); blotch(x, 22, .22, "overlay"); blotch(x, 90, .2, "multiply");
    // 지워진 그래피티 자국 (회색 페인트로 덧칠한 사각형)
    for (let i = 0; i < 9; i++){ const w = rr(160, 520), h = rr(90, 300), a = rr(0, WW - w), b = rr(130, 800 - h); x.fillStyle = `rgba(${rand() < .5 ? "150,150,155" : "80,80,86"},${rr(.25, .5)})`; x.fillRect(a, b, w, h); }
    // 오래된 태그 (색 바랜 글자 · 번진 외곽선)
    const tags = ["RIOT", "NMS", "ZER0", "404", "LOUD", "XXX", "NOISE", "FREE"], cols = ["#E0242B", "#C9CDD2", "#A6FF00", "#FFFFFF", "#E0242B"];
    for (let i = 0; i < 12; i++){ x.save(); x.translate(rr(80, WW - 80), rr(180, 820)); x.rotate(rr(-.25, .2)); x.globalAlpha = rr(.14, .32); x.font = D(rr(70, 190)); x.lineWidth = rr(4, 10); x.strokeStyle = cols[i % cols.length]; x.fillStyle = cols[(i + 2) % cols.length]; const t = tags[i % tags.length]; if (rand() < .5) x.fillText(t, 0, 0); x.strokeText(t, 0, 0); x.restore(); }
    // 거푸집 이음새 · 폼타이 구멍
    both(x, s, (c, sh) => { for (let y = 150; y < 940; y += 190){ lin(c, 0, y, WW, y + rr(-3, 3), sh ? "rgba(0,0,0,.5)" : "rgba(20,20,24,.5)", 4); if (!sh) lin(c, 0, y + 4, WW, y + 4, "rgba(255,255,255,.08)", 2); }
      for (let xx = 0; xx < WW; xx += 480){ lin(c, xx + 6, 110, xx, 940, sh ? "rgba(0,0,0,.5)" : "rgba(20,20,24,.55)", 6); }
      for (let y = 245; y < 940; y += 190) for (let xx = 120; xx < WW; xx += 240){ c.fillStyle = sh ? "rgba(0,0,0,.55)" : "rgba(25,25,28,.75)"; c.beginPath(); c.arc(xx, y, 9, 0, 7); c.fill(); } });
    // 물 자국 (위에서 흘러내린 얼룩)
    for (let i = 0; i < 70; i++){ const xx = rr(0, WW), w = rr(4, 34), len = rr(120, 620), g = x.createLinearGradient(0, 110, 0, 110 + len); g.addColorStop(0, `rgba(20,22,20,${rr(.15, .4)})`); g.addColorStop(1, "rgba(20,22,20,0)"); x.fillStyle = g; x.fillRect(xx, 110, w, len); s.fillStyle = g; s.fillRect(xx, 110, w, len); }
    // 천장 · 형광등
    const top = x.createLinearGradient(0, 0, 0, 160); top.addColorStop(0, "#151518"); top.addColorStop(.7, "#2A2B30"); top.addColorStop(1, "rgba(40,40,46,0)"); rect(x, 0, 0, WW, 160, top);
    lin(x, 0, 108, WW, 108, "rgba(0,0,0,.55)", 6);
    [360, 960, 1560].forEach(cx => {
      const pool = x.createRadialGradient(cx, 120, 10, cx, 300, 620); pool.addColorStop(0, "rgba(210,255,225,.42)"); pool.addColorStop(.5, "rgba(170,210,190,.12)"); pool.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = pool; x.fillRect(0, 0, WW, 940);
      const sp = s.createRadialGradient(cx, 120, 10, cx, 300, 640); sp.addColorStop(0, "rgba(255,255,255,.3)"); sp.addColorStop(1, "rgba(255,255,255,0)"); s.fillStyle = sp; s.fillRect(0, 0, WW, 940);
      rect(x, cx - 130, 44, 260, 26, "#2F3033"); x.save(); x.shadowColor = "rgba(200,255,220,.9)"; x.shadowBlur = 40; rect(x, cx - 118, 52, 236, 12, "#F2FFF6"); x.restore();
    });
    // 바닥: 젖은 아스팔트 + 빛 반사
    const fl = x.createLinearGradient(0, 940, 0, WH); fl.addColorStop(0, "#26272B"); fl.addColorStop(1, "#17171A"); rect(x, 0, 940, WW, 140, fl);
    blotch(x, 4, .3, "overlay", [0, 940, WW, 140]);
    [360, 960, 1560].forEach(cx => { x.save(); x.filter = "blur(18px)"; const r = x.createLinearGradient(0, 945, 0, WH); r.addColorStop(0, "rgba(200,255,220,.25)"); r.addColorStop(1, "rgba(200,255,220,0)"); x.fillStyle = r; x.beginPath(); x.ellipse(cx, 1000, 110, 70, 0, 0, 7); x.fill(); x.restore(); });
    lin(x, 0, 940, WW, 940, "rgba(0,0,0,.7)", 8); lin(x, 0, 946, WW, 946, "rgba(255,255,255,.07)", 2);
    // 비네팅
    const v = x.createRadialGradient(WW / 2, WH * .45, 300, WW / 2, WH * .45, 1250); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.55)"); rect(x, 0, 0, WW, WH, v);
    const vs = s.createRadialGradient(WW / 2, WH * .45, 300, WW / 2, WH * .45, 1250); vs.addColorStop(0, "rgba(0,0,0,.1)"); vs.addColorStop(1, "rgba(0,0,0,.55)"); rect(s, 0, 0, WW, WH, vs);
    shadeBlotch(s, 60, .3); shadeBlotch(s, 10, .25); speck(s, 14000, "rgba(0,0,0,.25)", .5, 2);
    speck(x, 9000, "rgba(15,15,18,.25)", .5, 2.2); speck(x, 3000, "rgba(255,255,255,.05)", .5, 1.6);
    grain(x, 22);
    rect(m, 0, 0, WW, WH, "#000");
  }

  /* ================= 03. EVERYDAY STREET ================= */
  function street(x, s, m){
    seed = 37;
    const sky = x.createLinearGradient(0, 0, 0, 210); sky.addColorStop(0, "#9FD3F2"); sky.addColorStop(1, "#DDEFF8"); rect(x, 0, 0, WW, 210, sky);
    // 뒤편 빌라 지붕선
    x.fillStyle = "#C9C2B6"; x.fillRect(80, 60, 520, 150); x.fillStyle = "#B7AFA2"; x.fillRect(80, 60, 520, 14); x.fillStyle = "#D8D2C8"; x.fillRect(1100, 20, 460, 190);
    x.fillStyle = "#8AA6B8"; for (let i = 0; i < 4; i++){ x.fillRect(130 + i * 120, 100, 70, 60); x.fillRect(1140 + i * 105, 60, 62, 52); x.fillRect(1140 + i * 105, 132, 62, 52); }
    // 담장 위 갓돌
    rect(x, 0, 196, WW, 38, "#B9B6AF"); lin(x, 0, 196, WW, 196, "rgba(255,255,255,.5)", 3); rect(x, 0, 234, WW, 12, "rgba(0,0,0,.18)");
    // 흰 페인트 담장
    rect(x, 0, 246, WW, 620, "#EFEDE7");
    blotch(x, 40, .07, "multiply", [0, 246, WW, 620]); blotch(x, 3, .12, "overlay", [0, 246, WW, 620]);
    const dirt = x.createLinearGradient(0, 600, 0, 866); dirt.addColorStop(0, "rgba(120,110,95,0)"); dirt.addColorStop(1, "rgba(120,110,95,.28)"); rect(x, 0, 600, WW, 266, dirt);
    // 빗물 얼룩
    for (let i = 0; i < 60; i++){ const xx = rr(0, WW), w = rr(3, 18), len = rr(60, 300), g = x.createLinearGradient(0, 246, 0, 246 + len); g.addColorStop(0, `rgba(110,105,95,${rr(.12, .3)})`); g.addColorStop(1, "rgba(110,105,95,0)"); x.fillStyle = g; x.fillRect(xx, 246, w, len); }
    // 벗겨진 페인트 (회색 시멘트가 드러남)
    for (let i = 0; i < 14; i++){ const cx = rr(60, WW - 60), cy = rr(300, 820), r = rr(18, 70); x.beginPath(); s.beginPath(); for (let k = 0; k < 14; k++){ const a = k / 14 * Math.PI * 2, q = r * rr(.5, 1.2); x.lineTo(cx + Math.cos(a) * q * 1.4, cy + Math.sin(a) * q * .8); s.lineTo(cx + Math.cos(a) * q * 1.4, cy + Math.sin(a) * q * .8); } x.closePath(); s.closePath();
      x.fillStyle = "#AFAAA1"; x.fill(); x.strokeStyle = "rgba(255,255,255,.8)"; x.lineWidth = 2; x.stroke(); s.fillStyle = "rgba(0,0,0,.22)"; s.fill(); }
    // 하단 시멘트 띠 · 바닥
    rect(x, 0, 866, WW, 80, "#A5A29B"); blotch(x, 3, .3, "overlay", [0, 866, WW, 80]); blotch(x, 24, .15, "multiply", [0, 866, WW, 80]); lin(x, 0, 866, WW, 866, "rgba(0,0,0,.25)", 3);
    const road = x.createLinearGradient(0, 946, 0, WH); road.addColorStop(0, "#77766F"); road.addColorStop(1, "#5D5C57"); rect(x, 0, 946, WW, 134, road);
    speck(x, 6000, "rgba(0,0,0,.25)", .6, 2.2, 946, WH); speck(x, 3000, "rgba(255,255,255,.18)", .5, 1.5, 946, WH);
    rect(x, 0, 1040, WW, 10, "rgba(245,245,240,.75)");
    x.fillStyle = "#4A4A46"; x.fillRect(760, 960, 220, 46); x.strokeStyle = "#333"; x.lineWidth = 3; for (let i = 0; i < 9; i++){ x.beginPath(); x.moveTo(772 + i * 24, 964); x.lineTo(772 + i * 24, 1002); x.stroke(); }
    // 노란 가스 배관 + 계량기
    const pipeY = 318;
    x.save(); x.shadowColor = "rgba(0,0,0,.3)"; x.shadowBlur = 10; x.shadowOffsetY = 8;
    const pg = x.createLinearGradient(0, pipeY - 11, 0, pipeY + 11); pg.addColorStop(0, "#F8DE72"); pg.addColorStop(.5, "#E6C143"); pg.addColorStop(1, "#B8932A"); rect(x, 0, pipeY - 11, 1470, 22, pg);
    rect(x, 1460, pipeY - 11, 22, 200, pg);
    x.fillStyle = "#9FA3A6"; x.fillRect(1418, 500, 110, 140); x.fillStyle = "#D9DCDD"; x.fillRect(1430, 514, 86, 54); x.fillStyle = "#2E3236"; x.font = F(16, 600); x.fillText("0 4 2 7 1", 1438, 548);
    x.restore();
    for (let xx = 120; xx < 1460; xx += 260){ rect(x, xx, pipeY - 17, 14, 34, "#8D8F91"); }
    // 세로 배수관
    const dg = x.createLinearGradient(180, 0, 216, 0); dg.addColorStop(0, "#C8CACB"); dg.addColorStop(.5, "#9EA1A3"); dg.addColorStop(1, "#7C7F81"); x.save(); x.shadowColor = "rgba(0,0,0,.28)"; x.shadowBlur = 12; x.shadowOffsetX = 10; rect(x, 180, 234, 36, 712, dg); x.restore();
    // 주소 표지판
    x.save(); x.shadowColor = "rgba(0,0,0,.25)"; x.shadowBlur = 6; x.shadowOffsetY = 4; rect(x, 1180, 420, 190, 64, "#1F4E8C"); x.restore(); x.fillStyle = "#fff"; x.font = F(22, 700); x.fillText("햇살로 12길", 1196, 452); x.font = F(15, 500); x.fillText("Haetsal-ro 12-gil  7", 1196, 474);
    // 화분
    [[330, "#C96F45"], [430, "#B9643E"]].forEach(([px, c], i) => { x.fillStyle = "#3F8A45"; for (let k = 0; k < 9; k++){ x.beginPath(); x.ellipse(px + rr(-40, 40), 900 - rr(20, 120), rr(14, 26), rr(28, 50), rr(-.8, .8), 0, 7); x.fill(); }
      x.fillStyle = c; x.beginPath(); x.moveTo(px - 52, 880); x.lineTo(px + 52, 880); x.lineTo(px + 40, 970); x.lineTo(px - 40, 970); x.closePath(); x.fill(); rect(x, px - 56, 872, 112, 14, "#D88356"); });
    // 전봇대 그림자 → 전봇대
    x.fillStyle = "rgba(60,55,45,.13)"; x.beginPath(); x.moveTo(1630, 246); x.lineTo(1700, 246); x.lineTo(1560, 866); x.lineTo(1490, 866); x.closePath(); x.fill();
    s.fillStyle = "rgba(0,0,0,.16)"; s.beginPath(); s.moveTo(1630, 246); s.lineTo(1700, 246); s.lineTo(1560, 866); s.lineTo(1490, 866); s.closePath(); s.fill();
    const pole = x.createLinearGradient(1700, 0, 1800, 0); pole.addColorStop(0, "#D6D3CC"); pole.addColorStop(.35, "#C4C1BA"); pole.addColorStop(1, "#8A8780"); x.fillStyle = pole; x.beginPath(); x.moveTo(1712, 0); x.lineTo(1792, 0); x.lineTo(1800, 990); x.lineTo(1704, 990); x.closePath(); x.fill();
    for (let y = 800; y < 980; y += 36){ rect(x, 1704, y, 96, 18, "#F0C419"); rect(x, 1704, y + 18, 96, 18, "#2B2B2B"); }
    x.save(); x.shadowColor = "rgba(0,0,0,.3)"; x.shadowBlur = 5; rect(x, 1716, 520, 72, 96, "#F7F7F2"); x.restore(); x.fillStyle = "#222"; x.font = F(17, 700); x.fillText("가 0927", 1722, 552); x.font = F(13, 500); x.fillText("한국전력", 1724, 576); x.fillText("E 12-07", 1724, 598);
    x.fillStyle = "#6E6B64"; for (let y = 300; y < 760; y += 70) x.fillRect(1700, y, 16, 8);
    // 전선
    x.strokeStyle = "#2A2A2A"; x.lineWidth = 3; [[0, 40, 140], [0, 70, 180], [0, 110, 150], [0, 150, 120]].forEach(([a, b, sag], i) => { x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(900, b + sag, 1752, 30 + i * 22); x.stroke(); });
    // 따뜻한 햇빛
    const sun = x.createLinearGradient(0, 0, WW, WH); sun.addColorStop(0, "rgba(255,240,210,.18)"); sun.addColorStop(1, "rgba(255,240,210,0)"); rect(x, 0, 0, WW, WH, sun);
    speck(x, 5000, "rgba(90,80,70,.12)", .5, 1.8, 246, 946);
    shadeBlotch(s, 40, .14); shadeBlotch(s, 6, .12); speck(s, 9000, "rgba(0,0,0,.16)", .5, 1.6);
    grain(x, 12);
    // 칠할 수 있는 곳: 담장 · 바닥 (하늘 제외)
    rect(m, 0, 196, WW, WH - 196, "#000");
  }

  /* ================= 04. CONSTRUCTION ZONE ================= */
  function construction(x, s, m){
    seed = 53;
    const sky = x.createLinearGradient(0, 0, 0, 120); sky.addColorStop(0, "#C7D6E2"); sky.addColorStop(1, "#E4EBF0"); rect(x, 0, 0, WW, 120, sky);
    x.strokeStyle = "rgba(90,100,110,.35)"; x.lineWidth = 6; x.beginPath(); x.moveTo(1300, 0); x.lineTo(1300, 120); x.moveTo(1180, 18); x.lineTo(1700, 18); x.stroke();
    // 상단 철제 프레임
    const beam = x.createLinearGradient(0, 96, 0, 128); beam.addColorStop(0, "#9A9DA0"); beam.addColorStop(1, "#5E6164"); rect(x, 0, 96, WW, 32, beam);
    // 합판 가림막
    const PW = 274;
    for (let i = 0; i * PW < WW; i++){
      const x0 = i * PW, base = ["#C9A06A", "#C29862", "#CFA874", "#BE935C"][i % 4];
      rect(x, x0, 128, PW, 812, base);
      x.save(); x.beginPath(); x.rect(x0, 128, PW, 812); x.clip();
      for (let k = 0; k < 140; k++){ const gx = x0 + rr(-20, PW + 20), ph = rr(0, 6), amp = rr(2, 12), fq = rr(.004, .012); x.strokeStyle = `rgba(${rand() < .7 ? "110,70,30" : "235,200,150"},${rr(.05, .16)})`; x.lineWidth = rr(1, 4); x.beginPath();
        for (let y = 128; y <= 940; y += 16) x.lineTo(gx + Math.sin(y * fq + ph) * amp, y); x.stroke(); }
      for (let k = 0; k < 3; k++){ const kx = x0 + rr(30, PW - 30), ky = rr(200, 880); x.fillStyle = "rgba(100,60,25,.45)"; x.beginPath(); x.ellipse(kx, ky, rr(6, 12), rr(14, 30), 0, 0, 7); x.fill(); x.strokeStyle = "rgba(100,60,25,.25)"; x.lineWidth = 2; x.beginPath(); x.ellipse(kx, ky, 20, 42, 0, 0, 7); x.stroke(); }
      x.restore();
    }
    blotch(x, 40, .14, "overlay", [0, 128, WW, 812]); blotch(x, 3, .12, "overlay", [0, 128, WW, 812]); blotch(x, 160, .12, "multiply", [0, 128, WW, 812]);
    // 비바람에 바랜 회색 얼룩
    const wet = x.createLinearGradient(0, 700, 0, 940); wet.addColorStop(0, "rgba(70,60,50,0)"); wet.addColorStop(1, "rgba(70,60,50,.35)"); rect(x, 0, 700, WW, 240, wet);
    both(x, s, (c, sh) => { for (let i = 1; i * PW < WW; i++){ lin(c, i * PW, 128, i * PW, 940, sh ? "rgba(0,0,0,.55)" : "rgba(40,25,10,.7)", 5); if (!sh) lin(c, i * PW + 4, 128, i * PW + 4, 940, "rgba(255,230,190,.25)", 2); }
      for (let i = 0; i * PW < WW + PW; i++) for (let y = 170; y < 940; y += 130){ [i * PW - 14, i * PW + 14].forEach(sx => { c.fillStyle = sh ? "rgba(0,0,0,.5)" : "#5A4A3A"; c.beginPath(); c.arc(sx, y, 5, 0, 7); c.fill(); }); } });
    // 바랜 스프레이 표시
    x.save(); x.globalAlpha = .55; x.fillStyle = "#FF6B00"; x.font = D(110); x.fillText("B-07", 1460, 330); x.globalAlpha = .45; x.strokeStyle = "#FF6B00"; x.lineWidth = 16; x.lineCap = "round"; x.beginPath(); x.moveTo(1440, 420); x.lineTo(1700, 420); x.moveTo(1650, 380); x.lineTo(1700, 420); x.lineTo(1650, 460); x.stroke();
    x.restore();
    // 낡은 안내문 (테이프로 붙임)
    const notice = (px, py, w, h, rot, title) => { x.save(); x.translate(px, py); x.rotate(rot); x.shadowColor = "rgba(0,0,0,.35)"; x.shadowBlur = 10; x.shadowOffsetY = 6;
      x.fillStyle = "#F3EEDC"; x.beginPath(); x.moveTo(0, 0); x.lineTo(w, 0); x.lineTo(w, h); for (let k = 0; k <= 12; k++) x.lineTo(w - k * w / 12, h - rr(0, 22)); x.closePath(); x.fill(); x.shadowColor = "transparent";
      x.fillStyle = "#1C1C1C"; x.font = F(34, 800); x.fillText(title, 26, 58); x.fillStyle = "#E25B1C"; x.fillRect(26, 74, w - 52, 6);
      x.fillStyle = "rgba(40,40,40,.55)"; for (let k = 0; k < 9; k++) x.fillRect(26, 104 + k * 26, rr(w * .4, w - 52), 9);
      x.fillStyle = "rgba(170,160,120,.3)"; blotchRect(x, w, h);
      x.fillStyle = "rgba(235,225,190,.75)"; x.save(); x.rotate(-.5); x.fillRect(-30, -6, 90, 30); x.restore(); x.save(); x.translate(w, 0); x.rotate(.5); x.fillRect(-60, -6, 90, 30); x.restore(); x.restore(); };
    function blotchRect(c, w, h){ for (let k = 0; k < 30; k++){ c.globalAlpha = rr(.05, .2); c.beginPath(); c.arc(rr(0, w), rr(0, h), rr(4, 30), 0, 7); c.fill(); } c.globalAlpha = 1; }
    notice(110, 220, 330, 390, -.03, "공사 안내"); notice(880, 190, 290, 330, .04, "NOTICE");
    // 주의 테이프 (대각선)
    x.save(); x.translate(1330, 980); x.rotate(-.42); x.shadowColor = "rgba(0,0,0,.35)"; x.shadowBlur = 10; x.shadowOffsetY = 6; x.fillStyle = "#FFD400"; x.fillRect(-60, -40, 900, 70); x.shadowColor = "transparent";
    x.fillStyle = "#151515"; x.font = F(38, 900); for (let k = 0, tx = -30; k < 6; k++){ const t = k % 2 ? "주의 · KEEP OUT" : "CAUTION"; x.fillText(t, tx, 10); tx += x.measureText(t).width + 46; } x.restore();
    // 하단 경고 줄무늬 · 자갈 바닥
    x.save(); x.beginPath(); x.rect(0, 940, WW, 64); x.clip(); rect(x, 0, 940, WW, 64, "#FFC400"); x.fillStyle = "#151515"; for (let k = -2; k < WW / 60 + 2; k++){ x.beginPath(); x.moveTo(k * 60, 1004); x.lineTo(k * 60 + 30, 1004); x.lineTo(k * 60 + 94, 940); x.lineTo(k * 60 + 64, 940); x.closePath(); x.fill(); } x.restore();
    lin(x, 0, 940, WW, 940, "rgba(0,0,0,.6)", 5);
    rect(x, 0, 1004, WW, 76, "#7C746A"); speck(x, 2600, "rgba(40,35,30,.5)", 1.5, 5, 1004, WH); speck(x, 1800, "rgba(220,210,195,.45)", 1, 4, 1004, WH);
    shadeBlotch(s, 30, .2); shadeBlotch(s, 5, .14); speck(s, 7000, "rgba(0,0,0,.16)", .5, 1.6);
    for (let i = 0; i < 600; i++){ const gx = rr(0, WW); s.strokeStyle = `rgba(0,0,0,${rr(.04, .12)})`; s.lineWidth = rr(1, 3); s.beginPath(); for (let y = 128; y <= 940; y += 30) s.lineTo(gx + Math.sin(y * .008 + i) * 6, y); s.stroke(); }
    grain(x, 16);
    rect(m, 0, 96, WW, WH - 96, "#000");
  }

  /* ================= 스티커 (다이컷 스티커) ================= */
  const SZ = 260;
  function dieCut(draw, pad = 14, gw = SZ, gh = SZ){
    const g = mk(gw, gh), gx = g.getContext("2d"); draw(gx, gw / 2, gh / 2);
    const o = mk(gw + pad * 2, gh + pad * 2), ox = o.getContext("2d");
    for (let a = 0; a < 24; a++) ox.drawImage(g, pad + Math.cos(a / 24 * Math.PI * 2) * 10, pad + Math.sin(a / 24 * Math.PI * 2) * 10);
    ox.globalCompositeOperation = "source-in"; ox.fillStyle = "#FFFFFF"; ox.fillRect(0, 0, o.width, o.height);
    ox.globalCompositeOperation = "source-over"; ox.drawImage(g, pad, pad);
    // 은은한 광택
    ox.globalCompositeOperation = "source-atop"; const sh = ox.createLinearGradient(0, 0, o.width, o.height); sh.addColorStop(0, "rgba(255,255,255,.22)"); sh.addColorStop(.45, "rgba(255,255,255,0)"); sh.addColorStop(1, "rgba(0,0,0,.06)"); ox.fillStyle = sh; ox.fillRect(0, 0, o.width, o.height);
    return o;
  }
  const face = (x, cx, cy, r, col = "#2A2025") => { x.fillStyle = col; x.beginPath(); x.arc(cx - r * .35, cy - r * .1, r * .09, 0, 7); x.arc(cx + r * .35, cy - r * .1, r * .09, 0, 7); x.fill(); x.strokeStyle = col; x.lineWidth = r * .08; x.lineCap = "round"; x.beginPath(); x.arc(cx, cy + r * .08, r * .3, .3, Math.PI - .3); x.stroke(); x.fillStyle = "rgba(255,120,150,.55)"; x.beginPath(); x.ellipse(cx - r * .55, cy + r * .15, r * .13, r * .08, 0, 0, 7); x.ellipse(cx + r * .55, cy + r * .15, r * .13, r * .08, 0, 0, 7); x.fill(); };
  const S = {
    heart: (x, c) => { heartPath(x, c, c + 10, 200); const g = x.createLinearGradient(0, 40, 0, 220); g.addColorStop(0, "#FF8DB5"); g.addColorStop(1, "#F2457A"); x.fillStyle = g; x.fill(); x.fillStyle = "rgba(255,255,255,.7)"; x.beginPath(); x.ellipse(c - 55, c - 50, 26, 13, -.7, 0, 7); x.fill(); },
    ribbon: (x, c) => { x.fillStyle = "#B79BEA"; x.beginPath(); x.moveTo(c, c); x.bezierCurveTo(c - 60, c - 100, c - 130, c - 50, c - 110, c + 20); x.bezierCurveTo(c - 90, c + 60, c - 30, c + 20, c, c); x.bezierCurveTo(c + 60, c - 100, c + 130, c - 50, c + 110, c + 20); x.bezierCurveTo(c + 90, c + 60, c + 30, c + 20, c, c); x.fill();
      x.fillStyle = "#9C7DDB"; x.beginPath(); x.moveTo(c - 10, c + 10); x.lineTo(c - 60, c + 110); x.lineTo(c - 30, c + 100); x.lineTo(c - 20, c + 120); x.lineTo(c + 5, c + 15); x.moveTo(c + 10, c + 10); x.lineTo(c + 60, c + 110); x.lineTo(c + 30, c + 100); x.lineTo(c + 20, c + 120); x.lineTo(c - 5, c + 15); x.fill(); x.fillStyle = "#8A68CF"; x.beginPath(); x.ellipse(c, c + 4, 24, 28, 0, 0, 7); x.fill(); },
    cherry: (x, c) => { x.strokeStyle = "#3E8C46"; x.lineWidth = 9; x.lineCap = "round"; x.beginPath(); x.moveTo(c - 50, c + 40); x.quadraticCurveTo(c - 20, c - 50, c + 20, c - 90); x.moveTo(c + 50, c + 30); x.quadraticCurveTo(c + 40, c - 40, c + 20, c - 90); x.stroke(); x.fillStyle = "#66C26B"; x.beginPath(); x.ellipse(c + 55, c - 90, 38, 17, -.4, 0, 7); x.fill();
      [[-50, 50], [50, 40]].forEach(([dx, dy]) => { const g = x.createRadialGradient(c + dx - 15, c + dy - 15, 4, c + dx, c + dy, 48); g.addColorStop(0, "#FF6A7E"); g.addColorStop(1, "#C8102E"); x.fillStyle = g; x.beginPath(); x.arc(c + dx, c + dy, 48, 0, 7); x.fill(); x.fillStyle = "rgba(255,255,255,.7)"; x.beginPath(); x.ellipse(c + dx - 18, c + dy - 18, 11, 7, -.7, 0, 7); x.fill(); }); },
    star: (x, c) => { starPath(x, c, c + 8, 118, .5); x.fillStyle = "#FFDB3D"; x.fill(); x.lineJoin = "round"; x.lineWidth = 6; x.strokeStyle = "#F2B705"; x.stroke(); face(x, c, c + 14, 60); },
    smile: (x, c) => { x.fillStyle = "#FFD23F"; x.beginPath(); x.arc(c, c, 110, 0, 7); x.fill(); x.lineWidth = 6; x.strokeStyle = "#F0B400"; x.stroke(); x.fillStyle = "#2A2025"; x.beginPath(); x.ellipse(c - 38, c - 25, 12, 22, 0, 0, 7); x.ellipse(c + 38, c - 25, 12, 22, 0, 0, 7); x.fill(); x.lineWidth = 10; x.strokeStyle = "#2A2025"; x.lineCap = "round"; x.beginPath(); x.arc(c, c + 5, 55, .25, Math.PI - .25); x.stroke(); },
    rabbit: (x, c) => { [[-40, -.15], [40, .15]].forEach(([dx, r]) => { x.save(); x.translate(c + dx, c - 60); x.rotate(r); x.fillStyle = "#FFFFFF"; x.beginPath(); x.ellipse(0, -30, 30, 75, 0, 0, 7); x.fill(); x.fillStyle = "#FFB3CB"; x.beginPath(); x.ellipse(0, -30, 15, 55, 0, 0, 7); x.fill(); x.restore(); });
      x.fillStyle = "#FFFFFF"; x.beginPath(); x.ellipse(c, c + 40, 95, 80, 0, 0, 7); x.fill(); x.strokeStyle = "#EDE3F2"; x.lineWidth = 4; x.stroke(); face(x, c, c + 45, 70); },
    skull: (x, c) => { x.fillStyle = "#F4F1EA"; x.beginPath(); x.arc(c, c - 20, 100, Math.PI * .85, Math.PI * .15); x.lineTo(c + 62, c + 70); x.lineTo(c + 62, c + 108); x.lineTo(c - 62, c + 108); x.lineTo(c - 62, c + 70); x.closePath(); x.fill();
      x.fillStyle = "#151515"; x.beginPath(); x.ellipse(c - 40, c - 10, 28, 32, .2, 0, 7); x.ellipse(c + 40, c - 10, 28, 32, -.2, 0, 7); x.fill(); x.beginPath(); x.moveTo(c, c + 30); x.lineTo(c - 13, c + 55); x.lineTo(c + 13, c + 55); x.fill(); for (let i = -2; i <= 2; i++) x.fillRect(c + i * 22 - 2, c + 76, 4, 32); },
    flame: (x, c) => { const fl = (k, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(c, c + 120 * k); x.bezierCurveTo(c - 110 * k, c + 110 * k, c - 110 * k, c - 10 * k, c - 40 * k, c - 70 * k); x.bezierCurveTo(c - 40 * k, c - 20 * k, c - 20 * k, c - 10 * k, c - 10 * k, c - 20 * k); x.bezierCurveTo(c - 20 * k, c - 80 * k, c + 10 * k, c - 120 * k, c + 20 * k, c - 125 * k); x.bezierCurveTo(c + 30 * k, c - 70 * k, c + 110 * k, c - 40 * k, c + 95 * k, c + 40 * k); x.bezierCurveTo(c + 90 * k, c + 100 * k, c + 40 * k, c + 120 * k, c, c + 120 * k); x.fill(); };
      fl(1, "#E0242B"); fl(.75, "#FF7A00"); fl(.45, "#FFD400"); },
    bolt: (x, c) => { x.beginPath(); x.moveTo(c + 30, c - 120); x.lineTo(c - 70, c + 15); x.lineTo(c - 5, c + 15); x.lineTo(c - 35, c + 120); x.lineTo(c + 75, c - 25); x.lineTo(c + 8, c - 25); x.closePath(); x.fillStyle = "#A6FF00"; x.fill(); x.lineJoin = "round"; x.lineWidth = 9; x.strokeStyle = "#111"; x.stroke(); },
    chain: (x, c) => { for (let i = -1; i <= 1; i++){ x.save(); x.translate(c + i * 70, c + i * 10); x.rotate(i % 2 ? 1.2 : 0); const g = x.createLinearGradient(-50, -30, 50, 30); g.addColorStop(0, "#F2F4F6"); g.addColorStop(.5, "#8E959C"); g.addColorStop(1, "#D9DDE1"); x.strokeStyle = g; x.lineWidth = 20; x.beginPath(); x.ellipse(0, 0, 52, 30, 0, 0, 7); x.stroke(); x.strokeStyle = "rgba(0,0,0,.35)"; x.lineWidth = 2; x.stroke(); x.restore(); } },
    warn: (x, c) => { x.lineJoin = "round"; x.beginPath(); x.moveTo(c, c - 110); x.lineTo(c + 120, c + 95); x.lineTo(c - 120, c + 95); x.closePath(); x.fillStyle = "#FFD400"; x.fill(); x.lineWidth = 14; x.strokeStyle = "#111"; x.stroke(); x.fillStyle = "#111"; x.fillRect(c - 10, c - 40, 20, 80); x.beginPath(); x.arc(c, c + 65, 12, 0, 7); x.fill(); },
    memo: (x, c) => { x.save(); x.translate(c, c); x.rotate(-.05); x.fillStyle = "#FFE56B"; x.fillRect(-105, -105, 210, 210); x.fillStyle = "rgba(0,0,0,.08)"; x.beginPath(); x.moveTo(60, 105); x.lineTo(105, 60); x.lineTo(105, 105); x.fill(); x.fillStyle = "#1F3A68"; x.font = F(34, 700); x.fillText("오늘도", -80, -30); x.fillText("힘내자!", -80, 15); x.font = F(40, 700); x.fillStyle = "#FF8A3D"; x.fillText("♡", 40, 70); x.restore(); },
    face2: (x, c) => { x.fillStyle = "#FF8A3D"; x.beginPath(); x.arc(c, c, 105, 0, 7); x.fill(); x.strokeStyle = "#FFFFFF"; x.lineWidth = 11; x.lineCap = "round"; x.beginPath(); x.arc(c - 38, c - 15, 18, Math.PI * 1.1, Math.PI * 1.9); x.stroke(); x.beginPath(); x.arc(c + 38, c - 15, 18, Math.PI * 1.1, Math.PI * 1.9); x.stroke(); x.beginPath(); x.arc(c, c + 15, 45, .2, Math.PI - .2); x.stroke(); },
    cat: (x, c) => { x.fillStyle = "#9AA3AD"; x.beginPath(); x.moveTo(c - 95, c - 10); x.lineTo(c - 85, c - 110); x.lineTo(c - 30, c - 65); x.lineTo(c + 30, c - 65); x.lineTo(c + 85, c - 110); x.lineTo(c + 95, c - 10); x.quadraticCurveTo(c + 100, c + 95, c, c + 95); x.quadraticCurveTo(c - 100, c + 95, c - 95, c - 10); x.fill();
      x.fillStyle = "#1F3A68"; x.beginPath(); x.ellipse(c - 38, c, 10, 16, 0, 0, 7); x.ellipse(c + 38, c, 10, 16, 0, 0, 7); x.fill(); x.fillStyle = "#FF8A9E"; x.beginPath(); x.moveTo(c - 9, c + 28); x.lineTo(c + 9, c + 28); x.lineTo(c, c + 38); x.fill(); x.strokeStyle = "#1F3A68"; x.lineWidth = 4; x.beginPath(); [[-1, 0], [1, 0]].forEach(([d]) => { x.moveTo(c + d * 30, c + 40); x.lineTo(c + d * 95, c + 30); x.moveTo(c + d * 30, c + 50); x.lineTo(c + d * 95, c + 58); }); x.stroke(); },
    dog: (x, c) => { x.fillStyle = "#E8C79A"; x.beginPath(); x.ellipse(c, c + 10, 95, 88, 0, 0, 7); x.fill(); x.fillStyle = "#A8743F"; [[-1], [1]].forEach(([d]) => { x.beginPath(); x.ellipse(c + d * 95, c + 5, 32, 68, d * .35, 0, 7); x.fill(); });
      x.fillStyle = "#FFF4E2"; x.beginPath(); x.ellipse(c, c + 48, 48, 36, 0, 0, 7); x.fill(); x.fillStyle = "#2A2025"; x.beginPath(); x.ellipse(c, c + 30, 16, 12, 0, 0, 7); x.fill(); x.beginPath(); x.arc(c - 38, c - 12, 10, 0, 7); x.fill(); x.beginPath(); x.arc(c + 38, c - 12, 10, 0, 7); x.fill(); x.fillStyle = "#FF7E8E"; x.beginPath(); x.ellipse(c, c + 66, 12, 15, 0, 0, Math.PI); x.fill(); },
    bubble: (x, c) => { x.fillStyle = "#FFFFFF"; x.beginPath(); x.ellipse(c, c - 15, 118, 82, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(c - 40, c + 50); x.lineTo(c - 75, c + 112); x.lineTo(c + 5, c + 62); x.fill(); x.lineWidth = 7; x.strokeStyle = "#1F3A68"; x.beginPath(); x.ellipse(c, c - 15, 118, 82, 0, 0, 7); x.stroke();
      x.fillStyle = "#1F3A68"; x.font = F(46, 800); x.textAlign = "center"; x.fillText("안녕?", c, c); x.textAlign = "left"; },
    sign: (x, c) => { x.save(); x.translate(c, c); x.rotate(Math.PI / 4); x.fillStyle = "#FF6B00"; x.fillRect(-82, -82, 164, 164); x.lineWidth = 10; x.strokeStyle = "#151515"; x.strokeRect(-70, -70, 140, 140); x.restore(); x.fillStyle = "#151515"; x.font = F(44, 900); x.textAlign = "center"; x.fillText("공사중", c, c + 10); x.font = F(13, 800); x.fillText("UNDER CONSTRUCTION", c, c + 38, 120); x.textAlign = "left"; },
    tape: (x, c) => { x.save(); x.translate(c, c); x.rotate(-.18); x.beginPath(); x.rect(-125, -36, 250, 72); x.clip(); x.fillStyle = "#FFD400"; x.fillRect(-125, -36, 250, 72); x.fillStyle = "#151515"; for (let k = -6; k < 7; k++){ x.beginPath(); x.moveTo(k * 40, -36); x.lineTo(k * 40 + 18, -36); x.lineTo(k * 40 - 12, 36); x.lineTo(k * 40 - 30, 36); x.fill(); }
      x.fillStyle = "#FFD400"; x.fillRect(-95, -18, 190, 36); x.fillStyle = "#151515"; x.font = F(30, 900); x.textAlign = "center"; x.fillText("CAUTION", 0, 11); x.restore(); },
    label: (x, c) => { x.fillStyle = "#FFFFFF"; x.fillRect(c - 110, c - 70, 220, 140); x.lineWidth = 10; x.strokeStyle = "#FF6B00"; x.strokeRect(c - 104, c - 64, 208, 128); x.fillStyle = "#151515"; x.font = F(26, 800); x.fillText("No.", c - 84, c - 18); x.font = D(80); x.fillText("07", c - 30, c + 44); },
    barcode: (x, c) => { x.fillStyle = "#FFFFFF"; x.fillRect(c - 118, c - 70, 236, 140); let bx = c - 96; while (bx < c + 96){ const w = [2, 3, 5, 7][(rand() * 4) | 0]; x.fillStyle = "#151515"; x.fillRect(bx, c - 52, w, 82); bx += w + [2, 3, 4][(rand() * 3) | 0]; } x.font = F(20, 600); x.textAlign = "center"; x.fillText("8 801234 567890", c, c + 56); x.textAlign = "left"; }
  };

  /* ================= 스텐실 (도안 = 흰 실루엣) ================= */
  // 각 함수는 s×s 상자 안에 흰색으로 도안을 채움 (구멍은 destination-out)
  const hole = (x, fn) => { x.save(); x.globalCompositeOperation = "destination-out"; fn(); x.restore(); };
  const T = {
    flower: (x, s) => { const c = s / 2; x.fillStyle = "#fff"; for (let i = 0; i < 6; i++){ const a = i / 6 * Math.PI * 2; x.beginPath(); x.ellipse(c + Math.cos(a) * s * .25, c + Math.sin(a) * s * .25, s * .2, s * .13, a, 0, 7); x.fill(); } hole(x, () => { x.beginPath(); x.arc(c, c, s * .1, 0, 7); x.fill(); }); },
    cloud: (x, s) => { x.fillStyle = "#fff"; x.beginPath(); [[.3, .58, .2], [.5, .45, .26], [.7, .58, .2], [.5, .66, .18]].forEach(([a, b, r]) => { x.moveTo(s * a + s * r, s * b); x.arc(s * a, s * b, s * r, 0, 7); }); x.fill(); x.fillRect(s * .3, s * .58, s * .4, s * .2); },
    checker: (x, s) => { x.fillStyle = "#fff"; const n = 5, q = s * .9 / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if ((i + j) % 2 === 0) x.fillRect(s * .05 + i * q + 2, s * .05 + j * q + 2, q - 4, q - 4); },
    star5: (x, s) => { x.fillStyle = "#fff"; starPath(x, s / 2, s * .53, s * .47, .45); x.fill(); },
    xmark: (x, s) => { x.fillStyle = "#fff"; x.save(); x.translate(s / 2, s / 2); [Math.PI / 4, -Math.PI / 4].forEach(a => { x.save(); x.rotate(a); x.fillRect(-s * .48, -s * .09, s * .96, s * .18); x.restore(); }); x.restore(); },
    skullS: (x, s) => { const c = s / 2, k = s / 260; x.fillStyle = "#fff"; x.beginPath(); x.arc(c, c - 20 * k, 100 * k, Math.PI * .85, Math.PI * .15); x.lineTo(c + 62 * k, c + 70 * k); x.lineTo(c + 62 * k, c + 112 * k); x.lineTo(c - 62 * k, c + 112 * k); x.lineTo(c - 62 * k, c + 70 * k); x.closePath(); x.fill();
      hole(x, () => { x.beginPath(); x.ellipse(c - 40 * k, c - 10 * k, 28 * k, 32 * k, .2, 0, 7); x.ellipse(c + 40 * k, c - 10 * k, 28 * k, 32 * k, -.2, 0, 7); x.fill(); x.beginPath(); x.moveTo(c, c + 30 * k); x.lineTo(c - 13 * k, c + 55 * k); x.lineTo(c + 13 * k, c + 55 * k); x.fill(); for (let i = -1; i <= 1; i++) x.fillRect(c + i * 26 * k - 4 * k, c + 80 * k, 8 * k, 32 * k); }); },
    typo: (x, s) => { x.fillStyle = "#fff"; x.textAlign = "center"; x.font = D(s * .27); x.fillText("NO MORE", s / 2, s * .44); x.font = D(s * .3); x.fillText("STRESS", s / 2, s * .76); x.textAlign = "left"; },
    arrow: (x, s) => { x.fillStyle = "#fff"; x.beginPath(); x.moveTo(s * .05, s * .38); x.lineTo(s * .55, s * .38); x.lineTo(s * .55, s * .18); x.lineTo(s * .95, s * .5); x.lineTo(s * .55, s * .82); x.lineTo(s * .55, s * .62); x.lineTo(s * .05, s * .62); x.closePath(); x.fill(); },
    num24: (x, s) => { x.fillStyle = "#fff"; x.textAlign = "center"; x.font = D(s * .62); x.fillText("24", s / 2, s * .72); x.textAlign = "left"; },
    house: (x, s) => { x.fillStyle = "#fff"; x.beginPath(); x.moveTo(s * .5, s * .08); x.lineTo(s * .95, s * .48); x.lineTo(s * .82, s * .48); x.lineTo(s * .82, s * .92); x.lineTo(s * .18, s * .92); x.lineTo(s * .18, s * .48); x.lineTo(s * .05, s * .48); x.closePath(); x.fill(); hole(x, () => { x.fillRect(s * .42, s * .6, s * .16, s * .32); x.fillRect(s * .25, s * .55, s * .12, s * .12); }); },
    smileS: (x, s) => { x.fillStyle = "#fff"; x.beginPath(); x.arc(s / 2, s / 2, s * .46, 0, 7); x.fill(); hole(x, () => { x.beginPath(); x.ellipse(s * .35, s * .38, s * .06, s * .1, 0, 0, 7); x.ellipse(s * .65, s * .38, s * .06, s * .1, 0, 0, 7); x.fill(); x.lineWidth = s * .07; x.lineCap = "round"; x.beginPath(); x.arc(s / 2, s * .52, s * .22, .3, Math.PI - .3); x.stroke(); }); },
    chevron: (x, s) => { x.fillStyle = "#fff"; for (let i = 0; i < 2; i++){ const o = i * s * .32; x.beginPath(); x.moveTo(s * .08 + o, s * .12); x.lineTo(s * .3 + o, s * .12); x.lineTo(s * .62 + o, s * .5); x.lineTo(s * .3 + o, s * .88); x.lineTo(s * .08 + o, s * .88); x.lineTo(s * .4 + o, s * .5); x.closePath(); x.fill(); } },
    num07: (x, s) => { x.fillStyle = "#fff"; x.textAlign = "center"; x.font = D(s * .62); x.fillText("07", s / 2, s * .72); x.textAlign = "left"; },
    geo: (x, s) => { x.fillStyle = "#fff"; x.beginPath(); x.arc(s * .3, s * .32, s * .22, 0, 7); x.fill(); x.fillRect(s * .52, s * .1, s * .38, s * .38); x.beginPath(); x.moveTo(s * .5, s * .52); x.lineTo(s * .88, s * .92); x.lineTo(s * .12, s * .92); x.closePath(); x.fill(); },
    warnS: (x, s) => { x.fillStyle = "#fff"; x.beginPath(); x.moveTo(s * .5, s * .06); x.lineTo(s * .96, s * .9); x.lineTo(s * .04, s * .9); x.closePath(); x.fill(); hole(x, () => { x.fillRect(s * .455, s * .32, s * .09, s * .32); x.beginPath(); x.arc(s * .5, s * .76, s * .055, 0, 7); x.fill(); }); }
  };

  const LOC = [
    { id: "kitsch", no: "01", en: "KITSCH PLAYGROUND", ko: "키치 플레이그라운드", desc: "알록달록 팝아트 페인트 벽. 밝고 장난스러운 분위기", paint: kitsch, back: "#2E2433",
      palette: ["#FF8FB8", "#FFD84D", "#B9A3E8", "#7FE0C3", "#FF4F7B", "#6FC3FF", "#FFFFFF", "#3A3345"],
      stickers: [["heart", "하트"], ["ribbon", "리본"], ["cherry", "체리"], ["star", "별"], ["smile", "스마일"], ["rabbit", "토끼"]],
      stencils: [["flower", "꽃"], ["cloud", "구름"], ["checker", "체크무늬"], ["star5", "별"]],
      fx: [["glitter", "반짝이", "spray"], ["hearts", "하트 파티클", "splash"], ["rainbow", "컬러 스플래시", "splash"]] },
    { id: "tunnel", no: "02", en: "UNDERGROUND TUNNEL", ko: "언더그라운드 터널", desc: "거친 콘크리트와 낡은 태그. 강렬한 스트리트 분위기", paint: tunnel, back: "#121214",
      palette: ["#111111", "#E0242B", "#C9CDD2", "#A6FF00", "#FFFFFF", "#FF6A00", "#FFE600", "#3D7BFF"],
      stickers: [["skull", "해골"], ["flame", "불꽃"], ["bolt", "번개"], ["chain", "체인"], ["warn", "경고"]],
      stencils: [["xmark", "X 표시"], ["skullS", "해골"], ["typo", "타이포"]],
      fx: [["drip", "페인트 흘러내림", "spray"], ["coarse", "거친 스프레이", "spray"], ["bleed", "잉크 번짐", "splash"]] },
    { id: "street", no: "03", en: "EVERYDAY STREET", ko: "에브리데이 스트리트", desc: "흰 담장과 전봇대가 있는 동네 골목. 편안한 일상 분위기", paint: street, back: "#2B3440",
      palette: ["#1F3A68", "#FF8A3D", "#FFFFFF", "#7EC8F0", "#2E2E2E", "#F5D04C", "#6BAF5B", "#E85D5D"],
      stickers: [["memo", "메모"], ["face2", "웃는 얼굴"], ["cat", "고양이"], ["dog", "강아지"], ["bubble", "말풍선"]],
      stencils: [["arrow", "화살표"], ["num24", "숫자"], ["house", "집"], ["smileS", "스마일"]],
      fx: [["crayon", "크레용 질감", "marker"], ["pencil", "연필 낙서", "marker"], ["oldpaint", "낡은 페인트", "roller"]] },
    { id: "construction", no: "04", en: "CONSTRUCTION ZONE", ko: "컨스트럭션 존", desc: "합판 가림막과 주의 테이프. 투박한 인더스트리얼 분위기", paint: construction, back: "#2A2622",
      palette: ["#FF6B00", "#FFD400", "#151515", "#FFFFFF", "#FF3B30", "#00A3FF", "#8C8C8C", "#39D353"],
      stickers: [["sign", "공사 표지판"], ["tape", "주의 테이프"], ["label", "번호 라벨"], ["barcode", "바코드"]],
      stencils: [["chevron", "화살표"], ["num07", "숫자"], ["geo", "도형"], ["warnS", "경고"]],
      fx: [["splatter", "페인트 튐", "splash"], ["rollermark", "롤러 자국", "roller"], ["brush", "거친 붓 터치", "marker"]] }
  ];

  const built = {};
  function build(id){
    if (built[id]) return built[id];
    const L = LOC.find(l => l.id === id), wall = mk(), shade = mk(), mask = mk();
    L.paint(wall.getContext("2d"), shade.getContext("2d"), mask.getContext("2d"));
    return built[id] = { wall, shade, mask };
  }
  const stickerCache = {};
  /* 사용자가 올린 이미지 → 다이컷 스티커 (투명 PNG는 모양 그대로, 사진은 둥근 사각형으로) */
  let upN = 0;
  function customSticker(img){
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, k = Math.min(236 / iw, 236 / ih);
    const w = Math.max(24, Math.round(iw * k)), h = Math.max(24, Math.round(ih * k));
    // 가장자리가 전부 불투명하면 사진으로 보고 둥근 모서리 처리
    const t = mk(w, h), tx = t.getContext("2d"); tx.drawImage(img, 0, 0, w, h);
    const d = tx.getImageData(0, 0, w, h).data; let opaque = 0, n = 0;
    for (let x = 0; x < w; x += 4){ n += 2; if (d[(x) * 4 + 3] > 240) opaque++; if (d[((h - 1) * w + x) * 4 + 3] > 240) opaque++; }
    for (let y = 0; y < h; y += 4){ n += 2; if (d[(y * w) * 4 + 3] > 240) opaque++; if (d[(y * w + w - 1) * 4 + 3] > 240) opaque++; }
    const photo = opaque / n > .9, r = Math.min(w, h) * .09;
    const key = "up" + (++upN);
    stickerCache[key] = dieCut(x => {
      if (photo){ x.beginPath(); x.moveTo(r, 0); x.arcTo(w, 0, w, h, r); x.arcTo(w, h, 0, h, r); x.arcTo(0, h, 0, 0, r); x.arcTo(0, 0, w, 0, r); x.closePath(); x.clip(); }
      x.drawImage(t, 0, 0);
    }, 14, w, h);
    return key;
  }
  function sticker(key){ seed = 99 + key.length; return stickerCache[key] || (stickerCache[key] = dieCut(S[key])); }
  function stencilShape(key, size){
    const c = mk(Math.ceil(size), Math.ceil(size)), x = c.getContext("2d"); T[key](x, size); return c;
  }
  window.Walls = { WW, WH, LOC, build, sticker, stencilShape, customSticker };
})();


/* ---------- 2. 효과음 (Web Audio 로 합성 — 녹음 파일 없음) ---------- */
/* ===== GRAFFITI STUDIO — 효과음 (Web Audio로 실시간 합성, 녹음 파일 없음) =====
   연속음: SPRAY 분사 · MARKER 사각거림 · ROLLER 굴러가는 젖은 소리 (움직임 속도에 반응)
   단발음: 스프레이 캔 흔들기 · 스텐실 · 스플래시 · 스티커 붙이기/떼기 · UNDO · CLEAR · SAVE */
(() => {
  let ctx = null, master = null, noise = null, on = true, loop = null;
  function init(){
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = on ? .8 : 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; master.connect(comp); comp.connect(ctx.destination);
    const n = ctx.sampleRate * 2; noise = ctx.createBuffer(1, n, ctx.sampleRate); const d = noise.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }
  function unlock(){ if (init() && ctx.state !== "running") ctx.resume().catch(() => {}); }
  const now = () => ctx.currentTime;
  function src(rate = 1){ const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.playbackRate.value = rate; return s; }
  function filt(type, f, q = .8){ const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  function env(g, t, a, peak, dec){ g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0005, t + a + dec); }
  function burst(t, { type = "bandpass", f = 3000, q = 1, a = .005, peak = .3, dec = .15, rate = 1, sweep = 0 }){
    const s = src(rate), b = filt(type, f, q), g = ctx.createGain();
    if (sweep) b.frequency.exponentialRampToValueAtTime(Math.max(60, f * sweep), t + a + dec);
    env(g, t, a, peak, dec); s.connect(b); b.connect(g); g.connect(master); s.start(t, Math.random() * 1.5); s.stop(t + a + dec + .05);
  }
  function thump(t, f0, f1, peak, dec){ const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "sine"; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dec); env(g, t, .004, peak, dec); o.connect(g); g.connect(master); o.start(t); o.stop(t + dec + .05); }

  /* ---------- 연속음 ---------- */
  function loopStart(tool){
    if (!ctx || !on) return; loopStop(true);
    const t = now(), out = ctx.createGain(); out.gain.value = 0; out.connect(master);
    const L = { tool, out, nodes: [], lvl: 0 };
    if (tool === "spray"){
      const s = src(1), hp = filt("highpass", 2400, .7), bp = filt("bandpass", 6200, .55); s.connect(hp); hp.connect(bp); bp.connect(out); s.start(t, Math.random()); L.nodes.push(s); L.bp = bp;
      // 분사 시작 '칙'
      burst(t, { type: "highpass", f: 3500, peak: .22, a: .004, dec: .09 });
    } else if (tool === "marker"){
      const s = src(.8), bp = filt("bandpass", 2600, 2.2), hp = filt("highpass", 900, .7); s.connect(hp); hp.connect(bp); bp.connect(out); s.start(t, Math.random()); L.nodes.push(s); L.bp = bp;
    } else if (tool === "roller"){
      const s = src(.6), lp = filt("lowpass", 700, .9), bp = filt("bandpass", 260, 1.2), trem = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = 9; lg.gain.value = .45; trem.gain.value = .6; lfo.connect(lg); lg.connect(trem.gain);
      s.connect(lp); lp.connect(trem); s.connect(bp); bp.connect(trem); trem.connect(out); s.start(t, Math.random()); lfo.start(t); L.nodes.push(s, lfo); L.lfo = lfo; L.bp = lp;
    }
    loop = L;
  }
  // speed: 0..1 (움직임 속도), flow: 스프레이 분사량
  function loopDrive(speed, flow = .7, dt = .016){
    if (!loop || !ctx) return; const t = now(), L = loop;
    let target = 0;
    if (L.tool === "spray"){ target = .16 * (.55 + flow * .6) * (1 + speed * .25); L.bp.frequency.setTargetAtTime(5600 + speed * 1600 + Math.random() * 500, t, .05); }
    else if (L.tool === "marker"){ target = .2 * Math.min(1, speed * 1.3); L.bp.frequency.setTargetAtTime(2000 + speed * 1800 + Math.random() * 300, t, .03); }
    else if (L.tool === "roller"){ target = .55 * Math.min(1, speed * 1.2); L.lfo.frequency.setTargetAtTime(5 + speed * 16, t, .05); L.bp.frequency.setTargetAtTime(500 + speed * 500, t, .05); }
    L.out.gain.setTargetAtTime(target, t, L.tool === "spray" ? .04 : .03);
  }
  function loopStop(fast){
    if (!loop || !ctx) return; const L = loop, t = now(); loop = null;
    L.out.gain.cancelScheduledValues(t); L.out.gain.setTargetAtTime(0, t, fast ? .01 : .05);
    L.nodes.forEach(n => { try { n.stop(t + (fast ? .06 : .3)); } catch (e){} });
  }

  /* ---------- 단발음 ---------- */
  let lastSplat = 0;
  const one = {
    rattle(){ const t = now(); for (let i = 0; i < 6; i++){ const tt = t + i * .075 + Math.random() * .015; burst(tt, { type: "bandpass", f: 3200 + Math.random() * 1500, q: 4, peak: .16, a: .002, dec: .035 }); thump(tt, 1900 + Math.random() * 400, 1500, .05, .03); } },
    stencil(){ const t = now(); burst(t, { type: "highpass", f: 3000, peak: .26, a: .01, dec: .32 }); burst(t + .02, { type: "bandpass", f: 6500, q: .6, peak: .12, a: .02, dec: .3 }); thump(t, 220, 120, .05, .06); },
    splat(size = .5){ const t = now(); if (t - lastSplat < .07) return; lastSplat = t;
      burst(t, { type: "lowpass", f: 900 + size * 400, q: 1, peak: .35 + size * .2, a: .003, dec: .12 + size * .08 }); thump(t, 160, 55, .25 + size * .15, .12);
      for (let i = 0; i < 5 + size * 5; i++) burst(t + .03 + Math.random() * .22, { type: "bandpass", f: 1800 + Math.random() * 2500, q: 3, peak: .06 + Math.random() * .06, a: .001, dec: .025 }); },
    sticker(){ const t = now(); burst(t, { type: "bandpass", f: 5200, q: .9, peak: .12, a: .01, dec: .1, sweep: .4 }); thump(t + .1, 170, 70, .35, .09); burst(t + .1, { type: "lowpass", f: 1200, peak: .2, a: .002, dec: .05 }); },
    peel(){ const t = now(); burst(t, { type: "bandpass", f: 2200, q: 1.4, peak: .16, a: .02, dec: .16, sweep: 3 }); },
    pick(){ const t = now(); burst(t, { type: "bandpass", f: 3500, q: 2, peak: .07, a: .002, dec: .03 }); },
    undo(){ const t = now(); thump(t, 700, 420, .09, .06); },
    redo(){ const t = now(); thump(t, 420, 700, .09, .06); },
    clear(){ const t = now(); burst(t, { type: "bandpass", f: 900, q: .7, peak: .22, a: .06, dec: .35, sweep: 5 }); },
    save(){ const t = now(); burst(t, { type: "highpass", f: 2500, peak: .2, a: .001, dec: .04 }); burst(t + .07, { type: "highpass", f: 1800, peak: .16, a: .001, dec: .06 }); thump(t + .02, 900, 600, .06, .05); },
    tool(){ const t = now(); burst(t, { type: "bandpass", f: 2600, q: 3, peak: .05, a: .001, dec: .025 }); }
  };
  window.SFX = {
    unlock, loopStart, loopDrive, loopStop,
    play(name, arg){ if (!ctx || !on || !one[name]) return; one[name](arg); },
    get on(){ return on; },
    set on(v){ on = v; if (master) master.gain.setTargetAtTime(v ? .8 : 0, ctx.currentTime, .03); if (!v) loopStop(true); }
  };
})();


/* ---------- 3. WEBCAM MODE — 손 추적 (MediaPipe Hands) ---------- */
/* ===== GRAFFITI STUDIO WEBCAM MODE — 손 추적 (MediaPipe Hands) =====
   · 카메라 영상은 이 브라우저 안에서만 분석해요. 녹화 · 저장 · 서버 전송을 하지 않아요.
   · 손 인식 프로그램은 처음 한 번 jsDelivr CDN에서 내려받아요 (영상은 보내지 않음).
   · 결과 좌표는 거울 화면 기준(x → 1 - x)으로 바꿔 전달해요. */
(() => {
  const VER = "0.4.1675469240";
  const BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/hands@${VER}/`;
  let stream = null, video = null, hands = null, loading = null, busy = false, lastSend = 0;
  const state = { status: "idle", list: [], at: 0, seq: 0 }; // status: idle | loading | ready | failed

  const loadScript = src => new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.crossOrigin = "anonymous"; s.onload = res; s.onerror = () => rej(new Error("load")); document.head.appendChild(s); });
  function load(){
    if (hands) return Promise.resolve(hands);
    if (loading) return loading;
    state.status = "loading";
    loading = (async () => {
      if (!window.Hands) await loadScript(BASE + "hands.js");
      const h = new window.Hands({ locateFile: f => BASE + f });
      h.setOptions({ maxNumHands: 1, modelComplexity: 0, minDetectionConfidence: .6, minTrackingConfidence: .55, selfieMode: false });
      h.onResults(onResults);
      await h.initialize();
      hands = h; state.status = "ready"; return h;
    })().catch(e => { state.status = "failed"; loading = null; throw e; });
    return loading;
  }
  function onResults(r){
    const lms = r.multiHandLandmarks || [], hd = r.multiHandedness || [];
    state.list = lms.map((lm, i) => {
      const m = lm.map(p => ({ x: 1 - p.x, y: p.y, z: p.z }));
      const d = (a, b) => Math.hypot(m[a].x - m[b].x, m[a].y - m[b].y);
      // 주먹 판정: 손가락 끝이 손목에서 가까우면 접힌 것
      const ext = [[8, 6], [12, 10], [16, 14], [20, 18]].filter(([tip, pip]) => d(tip, 0) > d(pip, 0) * 1.1).length;
      const palm = [0, 5, 9, 13, 17].reduce((a, k) => ({ x: a.x + m[k].x / 5, y: a.y + m[k].y / 5 }), { x: 0, y: 0 });
      // 거울 화면에서 보이는 쪽 = 사용자의 손 (MediaPipe 라벨은 원본 기준이라 그대로 사용)
      const label = (hd[i] && (hd[i].label || hd[i].categoryName)) || "H" + i;
      return { id: label, lm: m, palm, size: d(0, 9) + d(5, 17) * .5, fist: ext <= 1 };
    });
    state.at = performance.now(); state.seq++;
  }

  window.HandTrack = {
    state,
    get on(){ return !!stream; },
    async start(el){
      video = el;
      if (!stream){
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error("unsupported"), { name: "NotSupportedError" });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      }
      video.srcObject = stream; video.muted = true; video.playsInline = true;
      await video.play().catch(() => {});
      await new Promise(r => video.readyState >= 2 ? r() : video.addEventListener("loadeddata", r, { once: true }));
      load().catch(() => {});
      return true;
    },
    stop(){ if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; state.list = []; if (video){ video.pause(); video.srcObject = null; } },
    // 웹캠 모드를 나갈 때: 카메라 + MediaPipe 리소스까지 정리
    dispose(){ this.stop(); const h = hands; hands = null; loading = null; busy = false; state.status = "idle"; if (h) Promise.resolve().then(() => h.close()).catch(() => {}); },
    get video(){ return video; },
    // 약 30fps로 손 인식에 프레임 전달
    tick(now){
      if (!stream || !hands || busy || !video || video.readyState < 2 || now - lastSend < 22) return;
      busy = true; lastSend = now;
      hands.send({ image: video }).catch(() => {}).finally(() => { busy = false; });
    },
    fresh(){ return performance.now() - state.at < 400; },
    explain(e){
      const n = e && e.name;
      if (n === "NotAllowedError" || n === "SecurityError") return "카메라 권한이 거부되었어요. 주소창 왼쪽의 자물쇠(또는 카메라) 아이콘에서 카메라를 ‘허용’으로 바꾼 뒤 다시 시도해 주세요.";
      if (n === "NotFoundError" || n === "OverconstrainedError") return "연결된 카메라를 찾지 못했어요. 웹캠이 연결되어 있는지 확인해 주세요.";
      if (n === "NotReadableError") return "다른 앱이 카메라를 사용하고 있어요. 화상회의 앱 등을 닫고 다시 시도해 주세요.";
      if (n === "NotSupportedError") return "이 브라우저에서는 카메라를 사용할 수 없어요. 최신 Chrome · Edge · Safari에서 열어 주세요.";
      return "카메라를 켜지 못했어요. 다시 시도해 주세요.";
    }
  };
})();


/* ---------- 4. 편집 엔진 (화면 · 도구 · 저장) ---------- */
/* ===== GRAFFITI STUDIO — 편집 엔진 =====
   레이어: 벽(wall) → 페인트(paint, 벽 요철·조명이 입혀짐) → 스티커(독립 객체) → 편집 UI(저장 이미지엔 미포함)
   좌표는 항상 벽 해상도(1920×1080) 기준으로 변환해 처리 → 브라우저 크기와 무관하게 정확 */
(() => {
  const CONFIG = { HOME_URL: "" };
  const $ = id => document.getElementById(id);
  let WW = Walls.WW, WH = Walls.WH;            // 웹캠 모드에서는 카메라 비율에 맞춰 바뀜
  const { LOC } = Walls;
  const mk = (w = WW, h = WH) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const gauss = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) / 2;   // ≈ N(0, .58)

  /* ---------- 상태 ---------- */
  const TOOLS = [
    { id: "spray", en: "SPRAY", ko: "누르고 있는 동안 계속 뿌려져요", icon: '<path d="M10 9h9v15a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2z"/><path d="M12 9V6h5v3"/><path d="M15 6V4h4"/><circle cx="24" cy="4" r="1" fill="currentColor"/><circle cx="27" cy="7" r="1" fill="currentColor"/><circle cx="26" cy="2" r=".9" fill="currentColor"/><circle cx="28.5" cy="3.5" r=".8" fill="currentColor"/>' },
    { id: "marker", en: "MARKER", ko: "드래그해서 선명한 선을 그려요", icon: '<path d="m6 26 3-7L22 6l4 4L13 23z"/><path d="m19 9 4 4"/><path d="M6 26h20"/>' },
    { id: "roller", en: "ROLLER", ko: "넓은 면을 한 번에 칠해요", icon: '<rect x="4" y="4" width="20" height="8" rx="3"/><path d="M24 8h3v7H14v4"/><rect x="12" y="19" width="4" height="9" rx="1.5"/>' },
    { id: "sticker", en: "STICKER", ko: "벽을 클릭해 붙이고, 붙인 스티커는 클릭해 편집해요", icon: '<path d="M6 6h20v12l-8 8H6z"/><path d="M26 18h-6a2 2 0 0 0-2 2v6"/><circle cx="12" cy="13" r="1.4" fill="currentColor"/><circle cx="19" cy="13" r="1.4" fill="currentColor"/><path d="M11.5 17.5c2 2 6 2 8 0"/>' },
    { id: "stencil", en: "STENCIL", ko: "클릭하면 도안이 스프레이로 찍혀요", icon: '<rect x="4" y="5" width="24" height="22" rx="2"/><path d="m16 9 2.2 4.6 5 .6-3.7 3.4 1 5-4.5-2.5-4.5 2.5 1-5-3.7-3.4 5-.6z"/>' },
    { id: "splash", en: "SPLASH", ko: "클릭하거나 드래그하면 페인트가 튀어요", icon: '<path d="M15 9c4 0 7 3 6.5 6.5 3 0 3.5 3.8.5 4.5-.5 3.5-5 4.5-7.5 2-3 2-7 0-6.5-3.5C5 17 6 13 9 13c0-2.5 3-4 6-4z"/><circle cx="25" cy="7" r="1.8" fill="currentColor"/><circle cx="5" cy="7" r="1.3" fill="currentColor"/><circle cx="27" cy="25" r="1.3" fill="currentColor"/><circle cx="6" cy="26" r="1.8" fill="currentColor"/>' }
  ];
  const ST = { mine: [], mode: "normal", loc: null, tool: "spray", color: "#FF4F7B", fx: null, sticker: null, stencil: null,
    v: { spray: 46, dot: 1.7, flow: .7, marker: 14, roller: 150, stencil: 340, splash: 70, amount: .6, sticker: 1 } };
  const work = {};                 // 장소별 작업 (오갈 때 유지)
  let W = null, L = null, B = null;   // 현재 작업 / 장소 / 벽 리소스
  const comp = mk(), cx = comp.getContext("2d");
  const before = mk(), bx = before.getContext("2d");
  const view = $("view"), v = view.getContext("2d");
  let dirty = true, paintDirty = true, k = 1, DPR = 1;

  function getWork(id){
    if (!work[id]){ const p = mk(); work[id] = { paint: p, pc: p.getContext("2d"), stickers: [], undo: [], redo: [], sel: null }; }
    return work[id];
  }

  /* ---------- 색 ---------- */
  function hexToRgb(h){ const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function shadeHex(h, f){ const [r, g, b] = hexToRgb(h); const m = c => clamp(Math.round(f < 0 ? c * (1 + f) : c + (255 - c) * f), 0, 255); return `rgb(${m(r)},${m(g)},${m(b)})`; }
  const rgba = (h, a) => { const [r, g, b] = hexToRgb(h); return `rgba(${r},${g},${b},${a})`; };

  /* ---------- 실행 취소 / 다시 실행 ---------- */
  const UNDO_MAX = 40, PIX_MAX = 70e6;
  function crop(src, x, y, w, h){ const c = mk(w, h); c.getContext("2d").drawImage(src, x, y, w, h, 0, 0, w, h); return c; }
  function push(a){
    W.undo.push(a); W.redo.length = 0;
    let pix = W.undo.reduce((s, q) => s + (q.px || 0), 0);
    while (W.undo.length > UNDO_MAX || pix > PIX_MAX){ const q = W.undo.shift(); pix -= q.px || 0; }
    syncUndo();
  }
  function apply(a, undo){
    const pc = W.pc;
    if (a.type === "paint"){ pc.clearRect(a.x, a.y, a.w, a.h); pc.drawImage(undo ? a.b : a.a, a.x, a.y); paintDirty = true; }
    else if (a.type === "add"){ if (undo) W.stickers.splice(W.stickers.indexOf(a.s), 1); else W.stickers.splice(a.i, 0, a.s); W.sel = null; }
    else if (a.type === "del"){ if (undo) W.stickers.splice(a.i, 0, a.s); else W.stickers.splice(W.stickers.indexOf(a.s), 1); W.sel = null; }
    else if (a.type === "xf"){ Object.assign(a.s, undo ? a.from : a.to); }
    else if (a.type === "order"){ W.stickers.splice(W.stickers.indexOf(a.s), 1); W.stickers.splice(undo ? a.from : a.to, 0, a.s); }
    else if (a.type === "clear"){ pc.clearRect(0, 0, WW, WH); if (undo){ pc.drawImage(a.b, 0, 0); W.stickers = a.st.slice(); } else W.stickers = []; W.sel = null; paintDirty = true; }
    dirty = true; buildPanel(); syncUndo();
  }
  function undo(){ commitStroke(true); const a = W.undo.pop(); if (!a) return; SFX.play("undo"); apply(a, true); W.redo.push(a); syncUndo(); }
  function redo(){ const a = W.redo.pop(); if (!a) return; SFX.play("redo"); apply(a, false); W.undo.push(a); syncUndo(); }
  function syncUndo(){ $("undoBtn").disabled = !W || !W.undo.length; $("redoBtn").disabled = !W || !W.redo.length; }

  /* ---------- 페인트 스트로크 공통 ---------- */
  let stroke = null, pending = null;           // pending = 손을 뗐지만 흘러내림이 남은 스트로크
  const drips = [];
  function bbox(s, x, y, r){ s.x0 = Math.min(s.x0, x - r); s.y0 = Math.min(s.y0, y - r); s.x1 = Math.max(s.x1, x + r); s.y1 = Math.max(s.y1, y + r); }
  function beginStroke(p){
    commitStroke(true);
    bx.clearRect(0, 0, WW, WH); bx.drawImage(W.paint, 0, 0);
    stroke = { src: "mouse", tool: ST.tool, fx: ST.fx && fxTool(ST.fx) === ST.tool ? ST.fx : null, color: ST.color, x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9,
      last: p, prev: p, cur: p, dist: 0, t: 0, acc: {}, ang: null, splashD: 0 };
    stroke.sp = p; if (/^(spray|marker|roller)$/.test(stroke.tool)) SFX.loopStart(stroke.tool);
    TOOL[stroke.tool].begin && TOOL[stroke.tool].begin(stroke, p);
    paintDirty = dirty = true;
  }
  function endStroke(){
    if (!stroke) return; const s = stroke; stroke = null; SFX.loopStop();
    TOOL[s.tool].end && TOOL[s.tool].end(s);
    pending = s; if (!drips.length) commitStroke();
  }
  function commitStroke(force){
    const s = pending; if (!s) return;
    if (force) drips.length = 0;
    pending = null;
    const x = clamp(Math.floor(s.x0) - 2, 0, WW), y = clamp(Math.floor(s.y0) - 2, 0, WH), x1 = clamp(Math.ceil(s.x1) + 2, 0, WW), y1 = clamp(Math.ceil(s.y1) + 2, 0, WH);
    const w = x1 - x, h = y1 - y; if (w <= 0 || h <= 0) return;
    push({ type: "paint", x, y, w, h, b: crop(before, x, y, w, h), a: crop(W.paint, x, y, w, h), px: w * h * 2 });
  }

  /* ---------- 도구별 그리기 ---------- */
  function dotAt(c, x, y, r){ c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill(); }
  function heart(c, x, y, s, rot){ c.save(); c.translate(x, y); c.rotate(rot); c.beginPath(); c.moveTo(0, s * .35); c.bezierCurveTo(-s * .9, -s * .2, -s * .5, -s * .95, 0, -s * .45); c.bezierCurveTo(s * .5, -s * .95, s * .9, -s * .2, 0, s * .35); c.fill(); c.restore(); }
  function sparkle(c, x, y, s){ c.beginPath(); c.moveTo(x, y - s); c.quadraticCurveTo(x, y, x + s, y); c.quadraticCurveTo(x, y, x, y + s); c.quadraticCurveTo(x, y, x - s, y); c.quadraticCurveTo(x, y, x, y - s); c.fill(); }

  const TOOL = {
    /* SPRAY: 가우시안 분포 입자 + 옅은 미스트가 쌓이며 번짐 */
    spray: {
      hold(s, dt){
        const pc = W.pc, R = ST.v.spray, flow = ST.v.flow, coarse = s.fx === "coarse";
        const pts = []; const d = Math.hypot(s.cur.x - s.prev.x, s.cur.y - s.prev.y), n = Math.max(1, Math.ceil(d / (R * .25)));
        for (let i = 1; i <= n; i++) pts.push({ x: s.prev.x + (s.cur.x - s.prev.x) * i / n, y: s.prev.y + (s.cur.y - s.prev.y) * i / n });
        s.prev = { ...s.cur };
        const total = flow * R * 38 * dt * (coarse ? .4 : 1), per = total / pts.length;
        for (const p of pts){
          if (!coarse){ const g = pc.createRadialGradient(p.x, p.y, 0, p.x, p.y, R * 1.1); g.addColorStop(0, rgba(s.color, Math.min(.5, flow * 1.6 * dt * 60 / n * .08))); g.addColorStop(1, rgba(s.color, 0)); pc.fillStyle = g; pc.fillRect(p.x - R * 1.1, p.y - R * 1.1, R * 2.2, R * 2.2); }
          let m = Math.floor(per) + (Math.random() < per % 1 ? 1 : 0);
          pc.fillStyle = s.color;
          for (let i = 0; i < m; i++){
            const a = Math.random() * 6.283, rr = Math.abs(gauss()) * R * (coarse ? .95 : .8);
            const qx = p.x + Math.cos(a) * rr, qy = p.y + Math.sin(a) * rr;
            pc.globalAlpha = rnd(.35, .85) * (coarse ? 1 : (1 - rr / (R * 2.2)));
            const sz = ST.v.dot * rnd(.45, 1.25) * (coarse ? rnd(1.6, 3.2) : 1);
            if (coarse && Math.random() < .5) pc.fillRect(qx, qy, sz * rnd(1, 2.2), sz * rnd(.6, 1.4)); else dotAt(pc, qx, qy, sz);
          }
          pc.globalAlpha = 1;
          if (s.fx === "glitter"){   // 반짝이: 밝은 입자 + 작은 별빛
            for (let i = 0; i < per * .12; i++){ const a = Math.random() * 6.283, rr = Math.abs(gauss()) * R; const qx = p.x + Math.cos(a) * rr, qy = p.y + Math.sin(a) * rr;
              pc.fillStyle = Math.random() < .5 ? "#FFFFFF" : shadeHex(s.color, .55); pc.globalAlpha = rnd(.6, 1);
              if (Math.random() < .12) sparkle(pc, qx, qy, rnd(4, 11)); else dotAt(pc, qx, qy, rnd(.6, 1.6)); }
            pc.globalAlpha = 1;
          }
          if (s.fx === "drip"){      // 흘러내림: 한 자리에 페인트가 고이면 아래로 흐름
            const key = (p.x / 26 | 0) + "," + (p.y / 26 | 0); s.acc[key] = (s.acc[key] || 0) + flow * dt / pts.length * 1.8;
            if (s.acc[key] > .5){ s.acc[key] = 0; drips.push({ x: p.x + rnd(-R * .4, R * .4), y: p.y + R * rnd(.1, .45), vy: rnd(60, 130), w: rnd(2.2, 4.5) * Math.sqrt(R / 46), left: rnd(70, 300), col: s.color, s }); }
          }
          bbox(s, p.x, p.y, R * 2.4);
        }
      }
    },
    /* MARKER: 선명한 스트로크 (+ 크레용 · 연필 · 거친 붓) */
    marker: {
      begin(s, p){
        s.w = ST.v.marker;
        if (s.fx === "brush"){ const n = clamp(Math.round(s.w / 1.6), 9, 30); s.w = Math.max(s.w, 18); s.bris = Array.from({ length: n }, () => ({ o: rnd(-.5, .5), a: rnd(.5, 1), w: rnd(.7, 1.8) })); }
        this.seg(s, p, p);
      },
      move(s, p){ this.seg(s, s.last, p); },
      seg(s, a, b){
        const pc = W.pc, w = s.w, d = Math.hypot(b.x - a.x, b.y - a.y);
        s.dist += d;
        if (s.fx === "crayon"){
          const n = Math.max(1, Math.ceil(d / 1.6)); pc.fillStyle = s.color;
          for (let i = 0; i <= n; i++){ const x = a.x + (b.x - a.x) * i / n, y = a.y + (b.y - a.y) * i / n;
            for (let j = 0; j < w * .9; j++){ const ang = Math.random() * 6.283, r = Math.sqrt(Math.random()) * w / 2; pc.globalAlpha = rnd(.18, .7); pc.fillRect(x + Math.cos(ang) * r, y + Math.sin(ang) * r, rnd(1, 2.4), rnd(1, 2.4)); } }
          pc.globalAlpha = 1;
        } else if (s.fx === "pencil"){
          const pw = Math.max(1.4, w * .16); pc.lineCap = "round"; pc.strokeStyle = s.color;
          for (let i = 0; i < 3; i++){ pc.globalAlpha = rnd(.45, .75); pc.lineWidth = pw * rnd(.6, 1.1); pc.beginPath(); pc.moveTo(a.x + rnd(-.8, .8), a.y + rnd(-.8, .8)); pc.lineTo(b.x + rnd(-.8, .8), b.y + rnd(-.8, .8)); pc.stroke(); }
          pc.globalAlpha = 1;
        } else if (s.fx === "brush"){
          const nx = d ? -(b.y - a.y) / d : 0, ny = d ? (b.x - a.x) / d : 1, load = Math.max(.12, 1 - s.dist / 2200);
          pc.lineCap = "round"; pc.strokeStyle = s.color;
          for (const q of s.bris){ if (Math.random() > load + .25) continue; pc.globalAlpha = q.a * load; pc.lineWidth = q.w * w / Math.max(4, s.bris.length * .45); pc.beginPath(); pc.moveTo(a.x + nx * q.o * w, a.y + ny * q.o * w); pc.lineTo(b.x + nx * q.o * w, b.y + ny * q.o * w); pc.stroke(); }
          pc.globalAlpha = 1;
        } else {
          // 기본 마커: 중간점을 잇는 부드러운 곡선
          pc.lineCap = "round"; pc.lineJoin = "round"; pc.strokeStyle = s.color; pc.lineWidth = w;
          const m1 = s.m || a, m2 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
          pc.beginPath(); pc.moveTo(m1.x, m1.y); pc.quadraticCurveTo(a.x, a.y, m2.x, m2.y); if (a === b) pc.lineTo(b.x + .01, b.y); pc.stroke(); s.m = m2;
        }
        bbox(s, a.x, a.y, w); bbox(s, b.x, b.y, w);
      },
      end(s){ if (!s.fx && s.m){ const pc = W.pc; pc.beginPath(); pc.moveTo(s.m.x, s.m.y); pc.lineTo(s.last.x, s.last.y); pc.lineWidth = s.w; pc.strokeStyle = s.color; pc.lineCap = "round"; pc.stroke(); } }
    },
    /* ROLLER: 진행 방향에 수직으로 굴러가는 롤러, 결 · 페인트 양이 점점 줄어드는 자국 */
    roller: {
      begin(s){
        const w = Math.round(ST.v.roller), st = mk(w, 6), x = st.getContext("2d"); s.rw = w; s.stamp = st;
        const old = s.fx === "oldpaint", mark = s.fx === "rollermark";
        let base = .82, gapLeft = 0;
        for (let i = 0; i < w; i++){
          base = clamp(base + rnd(-.06, .06), .55, 1);
          let a = base * rnd(.88, 1);
          if (old){ if (gapLeft > 0){ gapLeft--; a = 0; } else if (Math.random() < .02) gapLeft = rnd(2, 10) | 0; a *= .75; }
          if (mark && (i < 4 || i > w - 5)) a = 1;
          x.fillStyle = rgba(s.color, a); x.fillRect(i, 0, 1, 6);
        }
        if (mark){ x.fillStyle = shadeHex(s.color, -.35); x.fillRect(2, 0, 2, 6); x.fillRect(w - 4, 0, 2, 6); }
        s.ang = null;
      },
      move(s, p){
        const a = s.last, d = Math.hypot(p.x - a.x, p.y - a.y); if (d < .5) return;
        const target = Math.atan2(p.y - a.y, p.x - a.x);
        if (s.ang === null) s.ang = target; else { let df = target - s.ang; while (df > Math.PI) df -= 2 * Math.PI; while (df < -Math.PI) df += 2 * Math.PI; if (Math.abs(df) > Math.PI / 2) df -= Math.sign(df) * Math.PI; s.ang += df * .25; }
        const n = Math.ceil(d / 2), pc = W.pc, rot = s.ang + Math.PI / 2;
        for (let i = 1; i <= n; i++){
          const x = a.x + (p.x - a.x) * i / n, y = a.y + (p.y - a.y) * i / n; s.dist += d / n;
          const load = Math.max(.22, 1 - s.dist / (s.rw * 16));
          pc.globalAlpha = (s.fx === "oldpaint" ? .32 : .45) * load;
          pc.save(); pc.translate(x, y); pc.rotate(rot); pc.drawImage(s.stamp, -s.rw / 2, -3); pc.restore();
          bbox(s, x, y, s.rw / 2 + 4);
        }
        pc.globalAlpha = 1;
      },
      end(s){
        if (s.fx === "oldpaint"){   // 낡은 페인트: 군데군데 벗겨진 자국
          const pc = W.pc; pc.save(); pc.globalCompositeOperation = "destination-out";
          for (let i = 0; i < (s.x1 - s.x0) * (s.y1 - s.y0) / 9000; i++){ const x = rnd(s.x0, s.x1), y = rnd(s.y0, s.y1), r = rnd(3, 16); pc.globalAlpha = rnd(.5, 1); pc.beginPath(); for (let j = 0; j < 8; j++){ const t = j / 8 * 6.283; pc.lineTo(x + Math.cos(t) * r * rnd(.4, 1.3), y + Math.sin(t) * r * rnd(.4, 1)); } pc.fill(); }
          pc.restore();
        }
      }
    },
    /* SPLASH: 페인트 덩어리 + 사방으로 튄 방울 (+ 하트 · 컬러 · 번짐 · 튐) */
    splash: {
      begin(s, p){ this.splat(s, p.x, p.y, ST.v.splash, null); s.splashD = 0; },
      move(s, p){
        const d = Math.hypot(p.x - s.last.x, p.y - s.last.y); s.splashD += d;
        const step = ST.v.splash * .9;
        if (s.splashD > step){ s.splashD = 0; const dir = { x: (p.x - s.last.x) / (d || 1), y: (p.y - s.last.y) / (d || 1) }; this.splat(s, p.x, p.y, ST.v.splash * rnd(.4, .7), dir); }
      },
      splat(s, x, y, R, dir){
        SFX.play("splat", Math.min(1, R / 140));
        const pc = W.pc, amt = ST.v.amount, fx = s.fx, pal = L.palette;
        const col = () => fx === "rainbow" ? pal[(Math.random() * pal.length) | 0] : s.color;
        pc.save();
        if (fx === "bleed") pc.filter = `blur(${Math.max(1.5, R * .06)}px)`;
        // 덩어리
        pc.fillStyle = col();
        if (fx === "hearts") heart(pc, x, y + R * .2, R * 1.3, rnd(-.3, .3));
        else {
          pc.beginPath(); const N = 26, ph = rnd(0, 6), pts = [];
          for (let i = 0; i < N; i++){ const a = i / N * 6.283, r = R * (.62 + .22 * Math.sin(a * 3 + ph) * Math.random() + rnd(-.08, .12)); pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
          for (let i = 0; i < N; i++){ const p0 = pts[i], p1 = pts[(i + 1) % N], m = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2]; if (!i) pc.moveTo(m[0], m[1]); else pc.quadraticCurveTo(p0[0], p0[1], m[0], m[1]); }
          pc.closePath(); pc.fill();
          for (let i = 0; i < 5; i++){ const a = rnd(0, 6.283), r = R * rnd(.55, .85); pc.fillStyle = col(); dotAt(pc, x + Math.cos(a) * r, y + Math.sin(a) * r, R * rnd(.16, .3)); }
        }
        // 튄 방울
        const drops = Math.round((16 + R / 3) * (.4 + amt) * (fx === "splatter" ? 1.6 : 1));
        for (let i = 0; i < drops; i++){
          let a = rnd(0, 6.283);
          if (dir && Math.random() < .7) a = Math.atan2(dir.y, dir.x) + gauss() * .7;
          if (fx === "splatter" && !dir && Math.random() < .6) a = (s.cone ?? (s.cone = rnd(0, 6.283))) + gauss() * .5;
          const dist = R * (.75 + Math.pow(Math.random(), 1.6) * (fx === "splatter" ? 3.4 : 2.1));
          const r = Math.max(1, R * .16 * (1.25 - dist / (R * 3.2)) * rnd(.4, 1.1));
          const qx = x + Math.cos(a) * dist, qy = y + Math.sin(a) * dist;
          pc.fillStyle = col();
          if (fx === "hearts") heart(pc, qx, qy, r * 2.6, a + Math.PI / 2);
          else { const el = fx === "splatter" ? rnd(2.5, 6) : rnd(1, 2.6); pc.beginPath(); pc.ellipse(qx, qy, r * el, r, a, 0, 6.283); pc.fill(); }
          bbox(s, qx, qy, r * 6);
        }
        // 미세 방울
        for (let i = 0; i < drops * 1.5; i++){ const a = rnd(0, 6.283), dist = R * rnd(.9, 3.3); pc.fillStyle = col(); pc.globalAlpha = rnd(.5, 1); dotAt(pc, x + Math.cos(a) * dist, y + Math.sin(a) * dist, rnd(.8, 2.4)); }
        pc.globalAlpha = 1;
        if (fx === "bleed"){ pc.filter = "none"; pc.globalAlpha = .5; pc.fillStyle = shadeHex(s.color, -.25); dotAt(pc, x, y, R * .38); pc.globalAlpha = 1;
          // 잉크 번짐: 가는 실핏줄 같은 번짐선
          pc.strokeStyle = rgba(s.color, .55); pc.lineWidth = 1.4; for (let i = 0; i < 10; i++){ let a = rnd(0, 6.283), px = x + Math.cos(a) * R * .6, py = y + Math.sin(a) * R * .6; pc.beginPath(); pc.moveTo(px, py); for (let j = 0; j < 8; j++){ a += rnd(-.5, .5); px += Math.cos(a) * R * .12; py += Math.sin(a) * R * .12; pc.lineTo(px, py); } pc.stroke(); } }
        pc.restore();
        bbox(s, x, y, R * (fx === "splatter" ? 4.6 : 3.6));
        if (fx === "bleed" || Math.random() < .35) for (let i = 0; i < (fx === "bleed" ? 3 : 1); i++) drips.push({ x: x + rnd(-R * .5, R * .5), y: y + R * .4, vy: rnd(50, 110), w: rnd(2, 4.5) * Math.sqrt(R / 70), left: rnd(40, 180), col: s.color, s });
      }
    }
  };

  TOOL.stencil = {};
  function updateDrips(dt){
    if (!drips.length) return;
    const pc = W.pc; pc.lineCap = "round";
    for (let i = drips.length - 1; i >= 0; i--){
      const d = drips[i], dy = Math.min(d.left, d.vy * dt);
      pc.strokeStyle = d.col; pc.lineWidth = d.w; pc.beginPath(); pc.moveTo(d.x, d.y); d.x += rnd(-.25, .25); d.y += dy; pc.lineTo(d.x, d.y); pc.stroke();
      d.left -= dy; d.vy *= .992; d.w = Math.max(1.2, d.w * .998);
      bbox(d.s, d.x, d.y, d.w + 6);
      if (d.left <= 0.01){ pc.fillStyle = d.col; dotAt(pc, d.x, d.y + d.w * .3, d.w * .85); drips.splice(i, 1); }
    }
    paintDirty = dirty = true;
    if (!drips.length && pending) commitStroke();
  }

  /* ---------- 스텐실: 스프레이로 찍은 질감 (번진 가장자리 · 미세한 구멍) ---------- */
  const stencilCache = {};
  function stamp(key, size, color, x, y){
    SFX.play("stencil");
    const ck = key + size, shape = stencilCache[ck] || (stencilCache[ck] = Walls.stencilShape(key, size));
    const pad = Math.round(size * .14), w = shape.width + pad * 2, h = shape.height + pad * 2, o = mk(w, h), ox = o.getContext("2d");
    ox.filter = `blur(${Math.max(2, size * .02)}px)`; ox.globalAlpha = .45; ox.drawImage(shape, pad, pad);
    ox.filter = "none"; ox.globalAlpha = 1; ox.drawImage(shape, pad, pad);
    // 오버스프레이 점
    const sp = mk(w, h), sx = sp.getContext("2d"); sx.fillStyle = "#fff";
    for (let i = 0; i < w * h / 260; i++){ sx.globalAlpha = rnd(.2, .8); dotAt(sx, rnd(0, w), rnd(0, h), rnd(.5, 1.6)); }
    sx.globalAlpha = 1; sx.globalCompositeOperation = "destination-in"; sx.filter = `blur(${size * .05}px)`; sx.drawImage(shape, pad, pad); sx.drawImage(shape, pad, pad);
    ox.drawImage(sp, 0, 0);
    // 안쪽 미세한 얼룩 · 구멍
    ox.globalCompositeOperation = "destination-out"; for (let i = 0; i < w * h / 120; i++){ ox.globalAlpha = rnd(.08, .45); dotAt(ox, rnd(0, w), rnd(0, h), rnd(.5, 1.8)); }
    ox.globalAlpha = 1; ox.globalCompositeOperation = "source-in"; ox.fillStyle = color; ox.fillRect(0, 0, w, h);
    W.pc.drawImage(o, x - w / 2, y - h / 2);
    return { x0: x - w / 2, y0: y - h / 2, x1: x + w / 2, y1: y + h / 2 };
  }

  /* ---------- 스티커 ---------- */
  const BASE = 230;                                  // 스티커 기본 크기 (벽 px)
  const alphaCache = {};
  function stickerAlpha(key){
    if (alphaCache[key]) return alphaCache[key];
    const c = Walls.sticker(key), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, a = new Uint8Array(c.width * c.height);
    for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3]; return alphaCache[key] = { a, w: c.width, h: c.height };
  }
  function stLocal(s, p){ const dx = p.x - s.x, dy = p.y - s.y, c = Math.cos(-s.r), sn = Math.sin(-s.r), img = Walls.sticker(s.key), sc = BASE * s.s / img.width; return { x: (dx * c - dy * sn) / sc + img.width / 2, y: (dx * sn + dy * c) / sc + img.height / 2, sc, img }; }
  function hitSticker(p){
    for (let i = W.stickers.length - 1; i >= 0; i--){ const s = W.stickers[i], l = stLocal(s, p), A = stickerAlpha(s.key);
      if (l.x >= 0 && l.y >= 0 && l.x < A.w && l.y < A.h && A.a[(l.y | 0) * A.w + (l.x | 0)] > 30) return s; }
    return null;
  }
  function corners(s){ const img = Walls.sticker(s.key), hw = BASE * s.s / 2, hh = hw * img.height / img.width, c = Math.cos(s.r), sn = Math.sin(s.r);
    return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => ({ x: s.x + x * c - y * sn, y: s.y + x * sn + y * c })); }
  function handles(s){ const cs = corners(s), off = 18 / kCss(); const out = (p) => { const dx = p.x - s.x, dy = p.y - s.y, L = Math.hypot(dx, dy) || 1; return { x: p.x + dx / L * off, y: p.y + dy / L * off }; };
    return { rot: out(cs[1]), del: out(cs[0]) }; }
  function drawSticker(c, s, scale){
    const img = Walls.sticker(s.key), w = BASE * s.s * scale, h = w * img.height / img.width;
    c.save(); c.translate(s.x * scale, s.y * scale); c.rotate(s.r);
    c.shadowColor = "rgba(0,0,0,.32)"; c.shadowBlur = 10 * scale * s.s; c.shadowOffsetX = 3 * scale; c.shadowOffsetY = 6 * scale;
    c.drawImage(img, -w / 2, -h / 2, w, h); c.restore();
  }

  /* ---------- 렌더 ---------- */
  function composePaint(){
    cx.globalCompositeOperation = "source-over"; cx.clearRect(0, 0, WW, WH); cx.drawImage(W.paint, 0, 0);
    if (B.mask){ cx.globalCompositeOperation = "destination-in"; cx.drawImage(B.mask, 0, 0); }     // 하늘 등 칠할 수 없는 곳 제외
    if (B.shade){ cx.globalCompositeOperation = "source-atop"; cx.drawImage(B.shade, 0, 0); }       // 벽의 요철 · 조명이 페인트 위에 비침
    cx.globalCompositeOperation = "source-over"; paintDirty = false;
  }
  const kCss = () => view.clientWidth / WW;
  let mouse = null, hoverSticker = null;
  function render(){
    if (!dirty || !W) return; dirty = false;
    if (paintDirty) composePaint();
    const sc = view.width / WW;
    v.setTransform(1, 0, 0, 1, 0, 0); v.imageSmoothingQuality = "high";
    if (B.wall) v.drawImage(B.wall, 0, 0, view.width, view.height);
    else v.clearRect(0, 0, view.width, view.height);                                   // 웹캠: 투명 레이어 (아래에 실제 영상)
    v.drawImage(comp, 0, 0, view.width, view.height);
    for (const s of W.stickers) drawSticker(v, s, sc);
    // ---- 편집 UI (저장 이미지에는 들어가지 않음) ----
    if (ST.tool === "sticker"){
      const show = W.sel || hoverSticker;
      if (show){ const cs = corners(show); v.save(); v.lineWidth = 2 * DPR; v.setLineDash([7 * DPR, 5 * DPR]); v.strokeStyle = "#F2F0E8"; v.beginPath(); cs.forEach((p, i) => v[i ? "lineTo" : "moveTo"](p.x * sc, p.y * sc)); v.closePath(); v.stroke();
        v.strokeStyle = "#3A3345"; v.lineDashOffset = 6 * DPR; v.stroke(); v.restore(); }
      if (W.sel){ const h = handles(W.sel), r = 13 * DPR;
        [[h.rot, "#BDF162", "rot"], [h.del, "#F2F0E8", "del"]].forEach(([p, col, t]) => { const X = p.x * sc, Y = p.y * sc; v.fillStyle = col; v.strokeStyle = "#3A3345"; v.lineWidth = 2 * DPR; v.beginPath(); v.arc(X, Y, r, 0, 7); v.fill(); v.stroke();
          v.lineWidth = 2.2 * DPR; v.beginPath(); if (t === "del"){ v.moveTo(X - 5 * DPR, Y - 5 * DPR); v.lineTo(X + 5 * DPR, Y + 5 * DPR); v.moveTo(X + 5 * DPR, Y - 5 * DPR); v.lineTo(X - 5 * DPR, Y + 5 * DPR); } else { v.arc(X, Y, 6 * DPR, -.3, 4.2); v.moveTo(X + 6 * DPR, Y - 6 * DPR); v.lineTo(X + 6 * DPR, Y - 1 * DPR); v.lineTo(X + 1 * DPR, Y - 1.5 * DPR); } v.stroke(); }); }
    }
    if (camOn && H.p) handCursor(sc);
    if (mouse) drawCursor(sc);
  }
  function drawCursor(sc){
    const X = mouse.x * sc, Y = mouse.y * sc, t = ST.tool;
    v.save();
    const ring = r => { v.lineWidth = 3 * DPR; v.strokeStyle = "rgba(58,51,69,.85)"; v.beginPath(); v.arc(X, Y, r, 0, 7); v.stroke(); v.lineWidth = 1.4 * DPR; v.strokeStyle = "#F2F0E8"; v.stroke(); };
    const dot = () => { v.fillStyle = ST.color; v.strokeStyle = "#3A3345"; v.lineWidth = 1.5 * DPR; v.beginPath(); v.arc(X, Y, 3.5 * DPR, 0, 7); v.fill(); v.stroke(); };
    if (t === "spray") ring(ST.v.spray * sc);
    else if (t === "marker") ring(Math.max(3 * DPR, ST.v.marker / 2 * sc));
    else if (t === "splash") ring(ST.v.splash * .8 * sc);
    else if (t === "roller"){ const w = ST.v.roller * sc; v.lineWidth = 3 * DPR; v.strokeStyle = "rgba(58,51,69,.85)"; v.strokeRect(X - w / 2, Y - 5 * DPR, w, 10 * DPR); v.lineWidth = 1.4 * DPR; v.strokeStyle = "#F2F0E8"; v.strokeRect(X - w / 2, Y - 5 * DPR, w, 10 * DPR); }
    else if (t === "stencil" && ST.stencil){ const s = ST.v.stencil * sc, sh = stencilCache[ST.stencil + "_p"] || (stencilCache[ST.stencil + "_p"] = Walls.stencilShape(ST.stencil, 200)); v.globalAlpha = .38; v.drawImage(tint(sh, ST.color), X - s / 2, Y - s / 2, s, s); v.globalAlpha = 1; v.setLineDash([6 * DPR, 5 * DPR]); v.strokeStyle = "#F2F0E8"; v.lineWidth = 1.5 * DPR; v.strokeRect(X - s / 2, Y - s / 2, s, s); }
    else if (t === "sticker" && !hoverSticker && !W.sel && ST.sticker){ const img = Walls.sticker(ST.sticker), w = BASE * ST.v.sticker * sc; v.globalAlpha = .55; v.drawImage(img, X - w / 2, Y - w / 2 * img.height / img.width, w, w * img.height / img.width); v.globalAlpha = 1; }
    if (t !== "sticker" || (!hoverSticker && !W.sel)) dot();
    v.restore();
    view.style.cursor = t === "sticker" && (hoverSticker || W.sel) ? (drag && drag.mode === "move" ? "grabbing" : overHandle ? "pointer" : "grab") : "none";
  }
  const tintCache = {};
  function tint(src, col){ const key = src.width + col + (src._id || (src._id = Math.random())); if (tintCache.k === key) return tintCache.c; const c = mk(src.width, src.height), x = c.getContext("2d"); x.drawImage(src, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); tintCache.k = key; tintCache.c = c; return c; }

  /* ---------- 입력 ---------- */
  let drag = null, overHandle = null, down = false;
  function toWall(e){ const r = view.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * WW, y: (e.clientY - r.top) / r.height * WH }; }
  function near(p, q, r){ return Math.hypot(p.x - q.x, p.y - q.y) <= r; }
  view.addEventListener("pointerdown", e => {
    if (e.button > 0 || !W || (stroke && stroke.src === "hand") || H.grab) return;   // 손 입력 중엔 마우스 무시
    view.setPointerCapture(e.pointerId); down = true;
    const p = toWall(e); mouse = p; dirty = true;
    if (ST.tool === "sticker"){
      const hr = 16 / kCss();
      if (W.sel){ const h = handles(W.sel);
        if (near(p, h.del, hr)){ delSticker(W.sel); return; }
        if (near(p, h.rot, hr)){ const s = W.sel; drag = { mode: "rot", s, from: { x: s.x, y: s.y, s: s.s, r: s.r }, a0: Math.atan2(p.y - s.y, p.x - s.x), d0: Math.hypot(p.x - s.x, p.y - s.y) }; return; } }
      const hit = hitSticker(p);
      if (hit){ SFX.play("pick"); W.sel = hit; drag = { mode: "move", s: hit, from: { x: hit.x, y: hit.y, s: hit.s, r: hit.r }, ox: p.x - hit.x, oy: p.y - hit.y }; buildPanel(); return; }
      if (W.sel){ W.sel = null; buildPanel(); return; }                 // 선택 해제만
      if (!ST.sticker){ toast("오른쪽에서 붙일 스티커를 먼저 골라 주세요."); return; }
      const s = { key: ST.sticker, x: p.x, y: p.y, s: ST.v.sticker, r: rnd(-.14, .14) };
      W.stickers.push(s); push({ type: "add", s, i: W.stickers.length - 1 }); W.sel = s; SFX.play("sticker");
      drag = { mode: "move", s, from: { x: s.x, y: s.y, s: s.s, r: s.r }, ox: 0, oy: 0, fresh: true }; buildPanel();
      return;
    }
    if (ST.tool === "stencil"){
      if (!ST.stencil){ toast("오른쪽에서 스텐실 도안을 먼저 골라 주세요."); return; }
      beginStroke(p); const b = stamp(ST.stencil, ST.v.stencil, ST.color, p.x, p.y); Object.assign(stroke, { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 }); endStroke(); return;
    }
    beginStroke(p);
  });
  view.addEventListener("pointermove", e => {
    const p = toWall(e); mouse = p; dirty = true;
    if (drag){
      const s = drag.s;
      if (drag.mode === "move"){ s.x = clamp(p.x - drag.ox, 0, WW); s.y = clamp(p.y - drag.oy, 0, WH); }
      else { s.r = drag.from.r + Math.atan2(p.y - s.y, p.x - s.x) - drag.a0; s.s = clamp(drag.from.s * Math.hypot(p.x - s.x, p.y - s.y) / drag.d0, .35, 3.2); syncSelUI(); }
      return;
    }
    if (stroke && stroke.src === "mouse"){ stroke.cur = p; if (TOOL[stroke.tool].move) TOOL[stroke.tool].move(stroke, p); stroke.last = p; paintDirty = true; return; }
    if (ST.tool === "sticker" && W){ hoverSticker = hitSticker(p); overHandle = W.sel && (() => { const h = handles(W.sel), r = 16 / kCss(); return near(p, h.del, r) || near(p, h.rot, r); })(); }
  });
  const up = () => {
    down = false;
    if (drag){ const s = drag.s, to = { x: s.x, y: s.y, s: s.s, r: s.r }, f = drag.from;
      if (drag.fresh){ /* 방금 붙인 스티커 위치 보정은 붙이기 동작에 포함 */ }
      else if (f.x !== to.x || f.y !== to.y || f.s !== to.s || f.r !== to.r) push({ type: "xf", s, from: f, to });
      drag = null; buildPanel(); }
    if (stroke && stroke.src === "mouse") endStroke(); dirty = true;
  };
  view.addEventListener("pointerup", up); view.addEventListener("pointercancel", up);
  view.addEventListener("pointerleave", () => { if (!down){ mouse = null; hoverSticker = null; dirty = true; } });
  window.addEventListener("blur", up);
  function delSticker(s){ const i = W.stickers.indexOf(s); if (i < 0) return; SFX.play("peel"); W.stickers.splice(i, 1); push({ type: "del", s, i }); W.sel = null; dirty = true; buildPanel(); }

  /* ---------- 루프 ---------- */
  let prevT = performance.now();
  function frame(now){
    const dt = Math.min(.05, (now - prevT) / 1000); prevT = now;
    if (camOn) handFrame(now);
    if (W){
      if (stroke && stroke.tool === "spray"){ TOOL.spray.hold(stroke, dt); paintDirty = dirty = true; }
      if (stroke){ const q = stroke.cur, o = stroke.sp || q; SFX.loopDrive(Math.min(1, Math.hypot(q.x - o.x, q.y - o.y) / Math.max(dt, .001) / 1400), ST.v.flow, dt); stroke.sp = { x: q.x, y: q.y }; }
      updateDrips(dt);
      render();
    }
    requestAnimationFrame(frame);
  }

  /* ================= WEBCAM MODE — 손가락으로 그리는 AR 그래피티 =================
     · 카메라 영상 = 배경(video, 거울 반전) / 페인트 = 그 위의 투명 캔버스 (영상과 크기 · 위치 항상 동일)
     · 엄지 + 검지 PINCH = 마우스 누르기, 떼면 = 마우스 떼기 → 기존 도구 엔진을 그대로 사용
     · 영상은 브라우저 안에서 손 위치 분석에만 쓰고, 녹화 · 저장 · 전송하지 않음 (SAVE를 누를 때만 그 순간 한 장을 합성) */
  const studio = $("studio"), video = $("camVideo");
  let camOn = false, camReady = false;
  function OneEuro(minCut = 1.4, beta = .012, dCut = 1){      // 떨림은 줄이고 빠른 움직임은 지연 없이
    let xp = null, dxp = 0, tp = 0; const a = (c, dt) => { const r = 2 * Math.PI * c * dt; return r / (r + 1); };
    return { reset(){ xp = null; }, f(x, t){ if (xp === null){ xp = x; dxp = 0; tp = t; return x; } const dt = Math.max(.001, (t - tp) / 1000); tp = t;
      dxp += a(dCut, dt) * ((x - xp) / dt - dxp); xp += a(minCut + beta * Math.abs(dxp), dt) * (x - xp); return xp; } };
  }
  const H = { seq: -1, p: null, raw: null, th: null, ix: null, pinch: false, pc: 0, rc: 0, fx: OneEuro(), fy: OneEuro(), grab: null, statusKey: "" };
  function gate(show, title, msg, retry){ const g = $("camGate"); g.hidden = !show; if (!show) return; $("gateTitle").textContent = title; $("gateMsg").textContent = msg; $("gateRetry").hidden = !retry; }
  async function startCam(){
    camReady = false; gate(true, "카메라를 켜는 중이에요", "브라우저에서 카메라 사용을 ‘허용’해 주세요.", false);
    try { await HandTrack.start(video); }
    catch (e){ if (camOn) gate(true, "카메라를 켜지 못했어요", HandTrack.explain(e), true); return; }
    if (!camOn){ HandTrack.dispose(); return; }
    const vw = video.videoWidth || 1280, vh = video.videoHeight || 720;
    if (vw >= vh){ WW = 1920; WH = Math.round(1920 * vh / vw); } else { WH = 1920; WW = Math.round(1920 * vw / vh); }
    sizeBuffers();
    const key = "cam:" + L.id;                                   // 일반 모드 작업과 완전히 분리
    if (work[key] && (work[key].paint.width !== WW || work[key].paint.height !== WH)) delete work[key];
    W = getWork(key); camReady = true; gate(false);
    buildPanel(); syncUndo(); fit(); paintDirty = dirty = true;
  }
  function leaveCam(){ camOn = camReady = false; handLost(); HandTrack.dispose(); gate(false); $("camStatus").hidden = true; studio.classList.remove("cam", "opts-off"); WW = Walls.WW; WH = Walls.WH; sizeBuffers(); }
  $("gateRetry").addEventListener("click", startCam);
  $("gateExit").addEventListener("click", toPick);
  $("optBtn").addEventListener("click", () => { const off = studio.classList.toggle("opts-off"); $("optBtn").setAttribute("aria-pressed", String(!off)); });

  function handFrame(now){
    HandTrack.tick(now);
    const st = HandTrack.state;
    if (camReady && st.seq !== H.seq){ H.seq = st.seq; const hd = st.list[0]; if (hd) onHand(hd, now); else handLost(); }
    if (H.p && now - st.at > 260) handLost();                    // 인식이 끊기면 진행 중 스트로크를 안전하게 종료
    camStatus();
  }
  function onHand(hd, now){
    const P = i => ({ x: hd.lm[i].x * WW, y: hd.lm[i].y * WH });   // 좌표는 이미 거울 화면 기준
    const ix = P(8), th = P(4), w0 = P(0), m9 = P(9);
    const palm = Math.hypot(w0.x - m9.x, w0.y - m9.y) || 1, pd = Math.hypot(ix.x - th.x, ix.y - th.y) / palm;
    if (!H.pinch){ H.pc = pd < .34 ? H.pc + 1 : 0; } else { H.rc = pd > .5 ? H.rc + 1 : 0; }
    // 그리는 점: 검지 끝 쪽으로 치우친 엄지-검지 사이 (집는 순간 점이 튀지 않도록)
    const raw = { x: ix.x * .7 + th.x * .3, y: ix.y * .7 + th.y * .3 };
    const jump = H.raw && Math.hypot(raw.x - H.raw.x, raw.y - H.raw.y) > Math.max(WW, WH) * .18;
    if (jump || !H.p){ H.fx.reset(); H.fy.reset(); }
    const p = { x: H.fx.f(raw.x, now), y: H.fy.f(raw.y, now) };
    H.raw = raw; H.p = p; H.ix = ix; H.th = th;
    if (jump && H.pinch){ handUp(); H.pinch = false; H.pc = 2; }   // 순간 이동한 점은 잇지 않고 새 스트로크로
    if (!H.pinch && H.pc >= 2){ H.pinch = true; H.rc = 0; handDown(p); }
    else if (H.pinch && H.rc >= 2){ H.pinch = false; H.pc = 0; handUp(); }
    else if (H.pinch) handMove(p);
    if (ST.tool === "sticker" && !H.grab) hoverSticker = hitSticker(p);
    dirty = true;
  }
  function handLost(){ if (H.pinch) handUp(); H.pinch = false; H.p = H.raw = null; H.pc = H.rc = 0; dirty = true; }
  function handDown(p){
    if (!W || (stroke && stroke.src === "mouse") || drag){ H.blocked = true; return; } H.blocked = false;
    if (ST.tool === "sticker"){
      const hit = hitSticker(p);
      if (hit){ SFX.play("pick"); W.sel = hit; H.grab = { s: hit, from: { x: hit.x, y: hit.y, s: hit.s, r: hit.r }, ox: p.x - hit.x, oy: p.y - hit.y }; }
      else { if (!ST.sticker) return; const s = { key: ST.sticker, x: p.x, y: p.y, s: ST.v.sticker, r: rnd(-.14, .14) };
        W.stickers.push(s); push({ type: "add", s, i: W.stickers.length - 1 }); W.sel = s; H.grab = { s, fresh: true, ox: 0, oy: 0 }; SFX.play("sticker"); }
      buildPanel(); return;
    }
    if (ST.tool === "stencil"){ if (!ST.stencil) return; beginStroke(p); stroke.src = "hand"; const b = stamp(ST.stencil, ST.v.stencil, ST.color, p.x, p.y); Object.assign(stroke, { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 }); endStroke(); return; }
    beginStroke(p); stroke.src = "hand";
  }
  function handMove(p){
    if (H.blocked) return;
    if (H.grab){ H.grab.s.x = clamp(p.x - H.grab.ox, 0, WW); H.grab.s.y = clamp(p.y - H.grab.oy, 0, WH); return; }
    if (stroke && stroke.src === "hand"){ stroke.cur = p; if (TOOL[stroke.tool].move) TOOL[stroke.tool].move(stroke, p); stroke.last = p; paintDirty = true; }
  }
  function handUp(){
    if (H.grab){ const g = H.grab, s = g.s, to = { x: s.x, y: s.y, s: s.s, r: s.r }; if (!g.fresh && (g.from.x !== to.x || g.from.y !== to.y)) push({ type: "xf", s, from: g.from, to }); H.grab = null; buildPanel(); }
    if (stroke && stroke.src === "hand") endStroke();
    H.blocked = false;
  }
  function toolRadius(){ const t = ST.tool, v = ST.v; return t === "spray" ? v.spray : t === "marker" ? v.marker / 2 : t === "splash" ? v.splash * .8 : t === "roller" ? v.roller / 2 : t === "stencil" ? v.stencil / 2 : BASE * v.sticker / 2; }
  // AR 커서 (저장 이미지에는 포함되지 않음)
  function handCursor(sc){
    const X = H.p.x * sc, Y = H.p.y * sc, on = H.pinch && !H.blocked;
    v.save(); v.lineCap = "round";
    // 엄지-검지 연결선: 붙을수록 PINCH
    v.strokeStyle = on ? "#BDF162" : "rgba(242,240,232,.85)"; v.lineWidth = 2.5 * DPR; v.beginPath(); v.moveTo(H.th.x * sc, H.th.y * sc); v.lineTo(H.ix.x * sc, H.ix.y * sc); v.stroke();
    [H.th, H.ix].forEach(q => { v.fillStyle = on ? "#BDF162" : "#F2F0E8"; v.strokeStyle = "#3A3345"; v.lineWidth = 1.5 * DPR; v.beginPath(); v.arc(q.x * sc, q.y * sc, 4.5 * DPR, 0, 7); v.fill(); v.stroke(); });
    // 도구 크기 표시
    const r = Math.max(6 * DPR, toolRadius() * sc);
    if (ST.tool === "roller"){ const w = ST.v.roller * sc; v.lineWidth = 3 * DPR; v.strokeStyle = "rgba(58,51,69,.8)"; v.strokeRect(X - w / 2, Y - 5 * DPR, w, 10 * DPR); v.lineWidth = 1.4 * DPR; v.strokeStyle = on ? "#BDF162" : "#F2F0E8"; v.strokeRect(X - w / 2, Y - 5 * DPR, w, 10 * DPR); }
    else { v.setLineDash(on ? [] : [6 * DPR, 6 * DPR]); v.lineWidth = 3 * DPR; v.strokeStyle = "rgba(58,51,69,.8)"; v.beginPath(); v.arc(X, Y, r, 0, 7); v.stroke(); v.lineWidth = 1.6 * DPR; v.strokeStyle = on ? "#BDF162" : "#F2F0E8"; v.stroke(); v.setLineDash([]); }
    // 중심점: 대기 = 빈 원 / 그리는 중 = 현재 색으로 채움 + 라임 링
    if (on){ v.shadowColor = "#BDF162"; v.shadowBlur = 14 * DPR; }
    v.fillStyle = on ? ST.color : "rgba(242,240,232,.35)"; v.strokeStyle = on ? "#BDF162" : "#F2F0E8"; v.lineWidth = (on ? 3.5 : 2.5) * DPR;
    v.beginPath(); v.arc(X, Y, (on ? 9 : 11) * DPR, 0, 7); v.fill(); v.stroke(); v.shadowBlur = 0;
    v.strokeStyle = "#3A3345"; v.lineWidth = 1.2 * DPR; v.beginPath(); v.arc(X, Y, (on ? 11 : 13) * DPR, 0, 7); v.stroke();
    v.restore();
  }
  function camStatus(){
    const el = $("camStatus"), hs = HandTrack.state.status, t = TOOLS.find(x => x.id === ST.tool).en;
    let key, text, cls = "";
    if (!camReady){ key = "off"; }
    else if (hs === "loading" || hs === "idle"){ key = "load"; text = "손 인식 준비 중… 잠시만요"; cls = "lost"; }
    else if (hs === "failed"){ key = "fail"; text = "손 인식을 불러오지 못했어요 · 인터넷 연결을 확인해 주세요 (마우스로는 그릴 수 있어요)"; cls = "lost"; }
    else if (!H.p){ key = "nohand"; text = "손을 화면에 보여 주세요"; cls = "lost"; }
    else if (H.pinch && !H.blocked){ key = "draw" + t; text = ST.tool === "sticker" ? "스티커를 옮기는 중 · 손가락을 떼면 고정" : `${t} 중 · 손가락을 떼면 멈춰요`; cls = "draw"; }
    else { key = "idle" + t; text = ST.tool === "sticker" ? "엄지와 검지를 붙이면 스티커가 붙어요" : ST.tool === "stencil" ? "엄지와 검지를 붙이면 도안이 찍혀요" : "엄지와 검지를 붙이면 그려져요"; }
    if (key === H.statusKey) return; H.statusKey = key;
    el.hidden = key === "off"; if (key === "off") return;
    el.className = "cam-status " + cls; el.innerHTML = `<i></i>${text}`;
  }

  /* ---------- 레이아웃 ---------- */
  function fit(){
    const box = $("wallbox"); if (!box.clientWidth) return;
    if (studio.classList.contains("cam")){                       // 웹캠: 영상과 캔버스를 같은 크기 · 위치로 화면 꽉 채움 (cover)
      const bw = box.clientWidth, bh = box.clientHeight, sc = Math.max(bw / WW, bh / WH), w = WW * sc, h = WH * sc;
      for (const el of [view, video]) Object.assign(el.style, { width: w + "px", height: h + "px", left: (bw - w) / 2 + "px", top: (bh - h) / 2 + "px" });
      DPR = Math.min(2, window.devicePixelRatio || 1, 3200 / w);
      view.width = Math.round(w * DPR); view.height = Math.round(h * DPR); dirty = true; return;
    }
    const cs = getComputedStyle(box), pw = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), ph = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const w = Math.max(100, Math.min(pw, ph * WW / WH)), h = w * WH / WW;
    DPR = Math.min(2, window.devicePixelRatio || 1);
    view.style.width = w + "px"; view.style.height = h + "px";
    view.width = Math.round(w * DPR); view.height = Math.round(h * DPR);
    dirty = true;
  }
  new ResizeObserver(fit).observe($("wallbox"));
  window.addEventListener("resize", fit);

  /* ---------- UI: 도구 · 패널 · 색 ---------- */
  const toast = (m => { let t; return s => { m.textContent = s; m.classList.add("on"); clearTimeout(t); t = setTimeout(() => m.classList.remove("on"), 2300); }; })($("toast"));
  function buildTools(){
    const box = $("tools"); box.innerHTML = "";
    TOOLS.forEach((t, i) => { const b = document.createElement("button"); b.className = "tool"; b.dataset.id = t.id; b.setAttribute("aria-pressed", String(ST.tool === t.id)); b.title = `${t.en} (${i + 1})`;
      b.innerHTML = `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${t.icon}</svg><span class="font-display">${t.en}</span><kbd>${i + 1}</kbd>`;
      b.addEventListener("click", () => setTool(t.id)); box.appendChild(b); });
  }
  function setTool(id, keepFx){
    if (id !== ST.tool) SFX.play(id === "spray" ? "rattle" : "tool");
    commitStroke(); ST.tool = id; if (!keepFx && ST.fx && fxTool(ST.fx) !== id) ST.fx = null;
    if (W && id !== "sticker") W.sel = null;
    document.querySelectorAll(".tool").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.id === id)));
    buildPanel(); dirty = true;
  }
  const fxTool = id => { for (const l of LOC) for (const f of l.fx) if (f[0] === id) return f[2]; return null; };
  function slider(label, key, min, max, step, fmt = v => Math.round(v)){
    const id = "sl_" + key, val = ST.v[key], pct = (val - min) / (max - min) * 100;
    return `<label class="sl" for="${id}">${label}<output id="${id}_o">${fmt(val)}</output><input type="range" id="${id}" data-k="${key}" min="${min}" max="${max}" step="${step}" value="${val}" style="--p:${pct}%"></label>`;
  }
  const FMT = { dot: v => (+v).toFixed(1), flow: v => Math.round(v * 100) + "%", amount: v => Math.round(v * 100) + "%", sticker: v => Math.round(v * 100) + "%" };
  function assetGrid(list, kind){
    const mine = kind === "sticker" ? ST.mine : [];
    return `<div class="grid">${list.concat(mine).map(([k, n]) => `<button class="asset${kind === "stencil" ? " stc" : ""}" data-kind="${kind}" data-k="${k}" aria-pressed="${(kind === "sticker" ? ST.sticker : ST.stencil) === k}" title="${n}"><small>${n}</small>${k.startsWith("up") ? `<span class="x" data-del="${k}" title="목록에서 빼기">✕</span>` : ""}</button>`).join("")}${kind === "sticker" ? `<button class="asset up" id="stkUp" title="내 이미지로 스티커 만들기"><i>+</i><b>UPLOAD</b></button>` : ""}</div>`;
  }
  function buildPanel(){
    if (!L) return;
    const t = TOOLS.find(x => x.id === ST.tool), P = $("panel");
    let h = `<div class="p-head"><b class="font-display">${t.en}</b><small>${t.ko}</small></div>`;
    if (t.id === "spray") h += `<div class="sec">${slider("분사 범위", "spray", 12, 140, 1)}${slider("입자 크기", "dot", .6, 4, .1, FMT.dot)}${slider("분사량", "flow", .15, 1, .05, FMT.flow)}</div>`;
    if (t.id === "marker") h += `<div class="sec">${slider("펜 굵기", "marker", 2, 60, 1)}</div>`;
    if (t.id === "roller") h += `<div class="sec">${slider("롤러 크기", "roller", 50, 360, 2)}</div>`;
    if (t.id === "splash") h += `<div class="sec">${slider("크기", "splash", 20, 160, 1)}${slider("튀는 양", "amount", .1, 1, .05, FMT.amount)}</div>`;
    if (t.id === "stencil") h += `<div class="sec"><h4>${L.en} STENCILS</h4>${assetGrid(L.stencils, "stencil")}${slider("크기", "stencil", 120, 680, 4)}</div>`;
    if (t.id === "sticker"){
      h += `<div class="sec"><h4>${L.en} STICKERS</h4>${assetGrid(L.stickers, "sticker")}${slider("붙일 크기", "sticker", .4, 2.5, .05, FMT.sticker)}</div>`;
      if (W && W.sel){ const s = W.sel, deg = Math.round(s.r * 180 / Math.PI);
        h += `<div class="sec selbox"><h4>SELECTED</h4>
          <label class="sl" for="selS">크기<output id="selS_o">${Math.round(s.s * 100)}%</output><input type="range" id="selS" min=".35" max="3.2" step=".01" value="${s.s}" style="--p:${(s.s - .35) / 2.85 * 100}%"></label>
          <label class="sl" for="selR">회전<output id="selR_o">${deg}°</output><input type="range" id="selR" min="-180" max="180" step="1" value="${deg}" style="--p:${(deg + 180) / 360 * 100}%"></label>
          <div class="row2"><button class="cbtn" id="selFront">맨 앞으로</button><button class="cbtn" id="selDel">삭제</button></div></div>`;
      } else if (camOn) h += `<p class="tip">엄지와 검지를 붙이면 그 자리에 스티커가 붙어요. 붙인 스티커 위에서 다시 집으면 옮길 수 있고, 크기 · 회전은 선택 후 이 패널에서 바꿔요.</p>`;
      else h += `<p class="tip">벽을 클릭해 스티커를 붙여요. 붙인 스티커를 클릭하면 드래그로 이동하고, 초록 핸들로 회전 · 크기, ✕로 삭제할 수 있어요.</p>`;
    }
    // 장소 전용 특수 효과
    h += `<div class="sec"><h4>SPECIAL FX · ${L.en}</h4><div class="chips">${L.fx.map(([id, n, tool]) => `<button class="chip" data-fx="${id}" aria-pressed="${ST.fx === id}">${n}<em>${tool.toUpperCase()}</em></button>`).join("")}</div></div>`;
    P.innerHTML = h;
    // 에셋 썸네일
    P.querySelectorAll(".asset:not(.up)").forEach(b => { const kind = b.dataset.kind, key = b.dataset.k, c = mk(120, 120), x = c.getContext("2d");
      const src = kind === "sticker" ? Walls.sticker(key) : Walls.stencilShape(key, 120); const sc = Math.min(120 / src.width, 120 / src.height); x.drawImage(src, (120 - src.width * sc) / 2, (120 - src.height * sc) / 2, src.width * sc, src.height * sc);
      b.prepend(c); b.addEventListener("click", e => {
        if (e.target.dataset.del){ e.stopPropagation(); ST.mine = ST.mine.filter(m => m[0] !== key); if (ST.sticker === key) ST.sticker = L.stickers[0][0]; buildPanel(); dirty = true; return; }   // 이미 붙인 스티커는 그대로 남음
        if (kind === "sticker") ST.sticker = key; else ST.stencil = key; SFX.play("tool"); buildPanel(); dirty = true; }); });
    const up = $("stkUp"); if (up) up.addEventListener("click", () => $("stkFile").click());
    P.querySelectorAll("input[type=range][data-k]").forEach(inp => inp.addEventListener("input", () => { const key = inp.dataset.k; ST.v[key] = +inp.value; inp.style.setProperty("--p", (inp.value - inp.min) / (inp.max - inp.min) * 100 + "%"); $(inp.id + "_o").textContent = (FMT[key] || (v => Math.round(v)))(+inp.value); dirty = true; }));
    P.querySelectorAll(".chip").forEach(b => b.addEventListener("click", () => { const id = b.dataset.fx; if (ST.fx === id){ ST.fx = null; buildPanel(); return; } ST.fx = id; setTool(fxTool(id), true); toast(`${b.firstChild.textContent} 효과를 켰어요.`); }));
    if (t.id === "sticker" && W && W.sel){
      const s = W.sel; let from = null; const start = () => { if (!from) from = { x: s.x, y: s.y, s: s.s, r: s.r }; }, done = () => { if (from){ push({ type: "xf", s, from, to: { x: s.x, y: s.y, s: s.s, r: s.r } }); from = null; } };
      const S = $("selS"), Rr = $("selR");
      S.addEventListener("input", () => { start(); s.s = +S.value; S.style.setProperty("--p", (s.s - .35) / 2.85 * 100 + "%"); $("selS_o").textContent = Math.round(s.s * 100) + "%"; dirty = true; }); S.addEventListener("change", done);
      Rr.addEventListener("input", () => { start(); s.r = +Rr.value * Math.PI / 180; Rr.style.setProperty("--p", (+Rr.value + 180) / 360 * 100 + "%"); $("selR_o").textContent = Rr.value + "°"; dirty = true; }); Rr.addEventListener("change", done);
      $("selDel").addEventListener("click", () => delSticker(s));
      $("selFront").addEventListener("click", () => { const i = W.stickers.indexOf(s); if (i === W.stickers.length - 1) return; W.stickers.splice(i, 1); W.stickers.push(s); push({ type: "order", s, from: i, to: W.stickers.length - 1 }); dirty = true; });
    }
  }
  function syncSelUI(){ const s = W.sel; if (!s || !$("selS")) return; const S = $("selS"), Rr = $("selR"), deg = Math.round(((s.r * 180 / Math.PI + 540) % 360) - 180);
    S.value = s.s; S.style.setProperty("--p", (s.s - .35) / 2.85 * 100 + "%"); $("selS_o").textContent = Math.round(s.s * 100) + "%"; Rr.value = deg; Rr.style.setProperty("--p", (deg + 180) / 360 * 100 + "%"); $("selR_o").textContent = deg + "°"; }

  function buildColors(){
    const box = $("swatches"); box.innerHTML = "";
    L.palette.forEach(c => { const b = document.createElement("button"); b.className = "swc"; b.style.background = c; b.dataset.c = c; b.setAttribute("role", "radio"); b.title = c; b.setAttribute("aria-label", c);
      b.addEventListener("click", () => setColor(c)); box.appendChild(b); });
    syncColor();
  }
  function setColor(c){ ST.color = c.toUpperCase(); $("picker").value = c.length === 7 ? c.toLowerCase() : "#000000"; syncColor(); dirty = true; }
  function syncColor(){
    let found = false; document.querySelectorAll(".swc").forEach(b => { const on = b.dataset.c.toUpperCase() === ST.color; found ||= on; b.setAttribute("aria-checked", String(on)); });
    document.querySelector(".picker").classList.toggle("on", !found);
    $("curDot").style.background = ST.color; $("curHex").textContent = ST.color;
  }
  $("picker").addEventListener("input", e => setColor(e.target.value));

  /* ---------- 내 이미지 스티커 (브라우저 안에서만 처리 · 업로드/저장 없음) ---------- */
  function loadStickerImage(file){
    if (!file) return;
    if (!/^image\//.test(file.type)){ toast("이미지 파일만 스티커로 만들 수 있어요."); return; }
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); let key;
      try { key = Walls.customSticker(img); } catch (e){ toast("이 이미지는 스티커로 만들 수 없어요."); return; }
      ST.mine.push([key, "내 스티커"]); ST.sticker = key; if (ST.tool !== "sticker") setTool("sticker"); else buildPanel();
      SFX.play("peel"); toast(camOn ? "스티커를 만들었어요! 엄지와 검지를 붙여 붙여 보세요." : "스티커를 만들었어요! 벽을 클릭해 붙여 보세요."); dirty = true; };
    img.onerror = () => { URL.revokeObjectURL(url); toast("이미지를 열 수 없어요. JPG · PNG · WEBP 파일을 사용해 주세요."); };
    img.src = url;
  }
  $("stkFile").addEventListener("change", e => { loadStickerImage(e.target.files[0]); e.target.value = ""; });
  // 벽 위로 이미지를 끌어다 놓아도 스티커가 돼요
  $("wallbox").addEventListener("dragover", e => { if (W) e.preventDefault(); });
  $("wallbox").addEventListener("drop", e => { if (!W) return; e.preventDefault(); loadStickerImage(e.dataTransfer.files[0]); });

  /* ---------- 효과음 ---------- */
  document.addEventListener("pointerdown", () => SFX.unlock(), true);
  $("sndBtn").addEventListener("click", () => { SFX.unlock(); SFX.on = !SFX.on; $("sndBtn").setAttribute("aria-pressed", String(SFX.on)); if (SFX.on) SFX.play("tool"); });

  /* ---------- 화면 전환 ---------- */
  let chosen = null;
  function buildLocs(){
    const box = $("locs"); box.innerHTML = "";
    LOC.forEach(l => { const b = document.createElement("button"); b.className = "loc"; b.dataset.id = l.id; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", "false");
      const th = document.createElement("div"); th.className = "thumb"; const c = mk(480, 270); c.getContext("2d").drawImage(Walls.build(l.id).wall, 0, 0, 480, 270); th.appendChild(c);
      b.appendChild(th); b.insertAdjacentHTML("beforeend", `<div class="ln"><span class="font-display">${l.no}</span><b class="font-display">${l.en}</b></div><small>${l.desc}</small>`);
      b.addEventListener("click", () => { if (chosen === l.id) return open(l.id); chosen = l.id; document.querySelectorAll(".loc").forEach(x => x.setAttribute("aria-checked", String(x === b))); $("startBtn").disabled = false; });
      b.addEventListener("dblclick", () => open(l.id));
      box.appendChild(b); });
  }
  function sizeBuffers(){ for (const c of [comp, before]) if (c.width !== WW || c.height !== WH){ c.width = WW; c.height = WH; } }
  const CAMB = { wall: null, shade: null, mask: null };
  function open(id){
    L = LOC.find(l => l.id === id); ST.loc = id;
    if (!L.palette.map(c => c.toUpperCase()).includes(ST.color)) ST.color = L.palette[0].toUpperCase();
    ST.sticker = ST.sticker && L.stickers.some(s => s[0] === ST.sticker) ? ST.sticker : L.stickers[0][0];
    ST.stencil = ST.stencil && L.stencils.some(s => s[0] === ST.stencil) ? ST.stencil : L.stencils[0][0];
    if (ST.fx && !L.fx.some(f => f[0] === ST.fx)) ST.fx = null;
    $("lNo").textContent = L.no; $("lName").textContent = L.en;
    $("pick").hidden = true; $("studio").hidden = false;
    const cam = ST.mode === "cam";
    studio.classList.toggle("cam", cam); $("backBtn").lastChild.textContent = cam ? "EXIT" : "WALLS";
    if (cam){ B = CAMB; W = null; camOn = true; const narrow = innerWidth < 900; studio.classList.toggle("opts-off", narrow); $("optBtn").setAttribute("aria-pressed", String(!narrow));
      buildColors(); buildPanel(); syncUndo(); fit(); startCam(); return; }
    WW = Walls.WW; WH = Walls.WH; sizeBuffers(); B = Walls.build(id); W = getWork(id);
    buildColors(); buildPanel(); syncUndo(); paintDirty = dirty = true; fit();
  }
  function toPick(){ SFX.loopStop(true); commitStroke(true); stroke = null; drag = null; W && (W.sel = null); W = null; if (camOn) leaveCam(); $("studio").hidden = true; $("pick").hidden = false; }
  $("startBtn").addEventListener("click", () => chosen && open(chosen));
  document.querySelectorAll(".mode").forEach(b => b.addEventListener("click", () => { ST.mode = b.dataset.mode; document.querySelectorAll(".mode").forEach(x => x.setAttribute("aria-checked", String(x === b))); }));
  $("backBtn").addEventListener("click", toPick);
  $("undoBtn").addEventListener("click", undo); $("redoBtn").addEventListener("click", redo);
  $("clearBtn").addEventListener("click", () => {
    if (!W) return;
    commitStroke(true); if (!W.undo.length && !W.stickers.length) return;
    push({ type: "clear", b: crop(W.paint, 0, 0, WW, WH), st: W.stickers.slice(), px: WW * WH });
    SFX.play("clear"); apply({ type: "clear" }, false); toast(camOn ? "화면 위 그림을 모두 지웠어요. UNDO로 되돌릴 수 있어요." : "벽을 깨끗하게 지웠어요. UNDO로 되돌릴 수 있어요.");
  });
  $("saveBtn").addEventListener("click", () => {
    if (!W) return;
    commitStroke(true); composePaint();
    const out = mk(), o = out.getContext("2d");
    if (camOn){ o.save(); o.translate(WW, 0); o.scale(-1, 1); o.drawImage(video, 0, 0, WW, WH); o.restore(); }   // 지금 이 순간의 카메라 프레임 (거울 화면 그대로)
    else o.drawImage(B.wall, 0, 0);
    o.drawImage(comp, 0, 0); for (const s of W.stickers) drawSticker(o, s, 1);
    const d = new Date(), p2 = n => String(n).padStart(2, "0");
    const name = `GRAFFITI-STUDIO_${camOn ? "WEBCAM" : L.en.replace(/ /g, "-")}_${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}.png`;
    out.toBlob(blob => { const url = URL.createObjectURL(blob), a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); toast("작품을 PNG로 저장했어요!"); }, "image/png"); SFX.play("save");
  });
  // 단축키
  document.addEventListener("keydown", e => {
    if (!W || e.target.matches("input, textarea")) return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === "z"){ e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if (mod && e.key.toLowerCase() === "y"){ e.preventDefault(); redo(); return; }
    if ((e.key === "Delete" || e.key === "Backspace") && W.sel){ e.preventDefault(); delSticker(W.sel); return; }
    if (e.key === "Escape" && W.sel){ W.sel = null; buildPanel(); dirty = true; return; }
    if (!mod && /^[1-6]$/.test(e.key)) setTool(TOOLS[+e.key - 1].id);
    if (e.key === "[" || e.key === "]"){ const key = { spray: "spray", marker: "marker", roller: "roller", stencil: "stencil", splash: "splash", sticker: "sticker" }[ST.tool], f = e.key === "]" ? 1.12 : 1 / 1.12;
      const lim = { spray: [12, 140], marker: [2, 60], roller: [50, 360], stencil: [120, 680], splash: [20, 160], sticker: [.4, 2.5] }[key];
      ST.v[key] = clamp(ST.v[key] * f, ...lim); if (key !== "sticker") ST.v[key] = Math.round(ST.v[key]); buildPanel(); dirty = true; }
  });

  // (게임 자체 헤더 메뉴는 빼고 사이트 공통 메뉴를 써요)

  buildTools();
  const fontsReady = document.fonts ? Promise.all([document.fonts.load("20px OkDanDan"), document.fonts.load("700 20px Pretendard"), document.fonts.load("400 20px Pretendard")]).catch(() => {}) : Promise.resolve();
  fontsReady.then(() => { buildLocs(); });
  requestAnimationFrame(frame);

  window.GS = { get W(){ return W; }, ST, open, setTool, setColor, undo, redo, H, get dims(){ return [WW, WH]; }, toPick };
})();
