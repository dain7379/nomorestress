/* =============================================================
   NO MORE STRESS — RELEASE · 물건 부수기 (CRUSH IT!) (game/game-smash.html 전용)
   -------------------------------------------------------------
   목차
   0. 게임 결과 모으기  ← 나중에 CHART 에 저장할 때 여기만 고치면 돼요
   1. 효과음 (Web Audio 로 합성 — 외부 파일 없음)
   2. 3D 도구 (렌더러 · 조명 · 재질 · 파편 · 파티클)
   3. CRUSH IT! 본체 (떨어지는 물건 · 점수 · 콤보 · 결과)
   4. WEBCAM MODE (손을 휘둘러서 부수기)
   원래 파일에서 바꾼 곳:
   · 게임 자체 헤더·메뉴를 빼고 사이트 공통 헤더 사용
   · 게임 결과는 0번 onGameResult() 로 보내요
   ============================================================= */


/* ---------- 0. 게임 결과 모으기 ----------
   60초가 끝나고 '스트레스 해소 정도'(1~10)를 고르면 한 번 불려요.
   result = { score, best, count(부순 개수), maxCombo, miss, relief(해소 정도 1~10), mode('normal' | 'webcam') }
   지금은 다음 페이지에서 쓸 수 있게 잠시 보관만 해요. */
function onGameResult(result) {
  try { sessionStorage.setItem('nms:lastGame', JSON.stringify({ game: 'smash', at: Date.now(), ...result })); } catch (e) {}
}


/* ---------- 1. 효과음 (Web Audio 로 합성 — 외부 파일 없음) ---------- */
/* ===== 효과음 (Web Audio로 합성 — 외부 파일 없음) ===== */
window.SFX = (() => {
  let ac = null, noise = null, master = null;
  let on = true;
  try { on = localStorage.getItem("nms-sound") !== "off"; } catch (e) {}

  let unlocked = false;
  function ctx() {
    if (!on || !unlocked) return null;
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        master = ac.createGain(); master.gain.value = 0.55; master.connect(ac.destination);
        noise = ac.createBuffer(1, ac.sampleRate * 1, ac.sampleRate);
        const d = noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ac.state === "suspended") ac.resume();
      return ac;
    } catch (e) { return null; }
  }
  function burst({ t = 0, dur = .08, type = "bandpass", f = 2000, f2 = null, q = 1, gain = .6 }) {
    const a = ctx(); if (!a) return;
    const now = a.currentTime + t;
    const src = a.createBufferSource(); src.buffer = noise;
    const fl = a.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, now); fl.Q.value = q;
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, now + dur);
    const g = a.createGain(); g.gain.setValueAtTime(gain, now); g.gain.exponentialRampToValueAtTime(.001, now + dur);
    src.connect(fl); fl.connect(g); g.connect(master);
    src.start(now, Math.random() * .5); src.stop(now + dur + .02);
  }
  function tone({ t = 0, dur = .1, f = 440, f2 = null, type = "sine", gain = .3 }) {
    const a = ctx(); if (!a) return;
    const now = a.currentTime + t;
    const o = a.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, now);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, now + dur);
    const g = a.createGain(); g.gain.setValueAtTime(gain, now); g.gain.exponentialRampToValueAtTime(.001, now + dur);
    o.connect(g); g.connect(master); o.start(now); o.stop(now + dur + .02);
  }
  const r = (a, b) => a + Math.random() * (b - a);

  const S = {
    get on() { return on; },
    set(v) { on = v; try { localStorage.setItem("nms-sound", v ? "on" : "off"); } catch (e) {} if (v) ctx(); },
    unlock() { unlocked = true; ctx(); },
    pop(size = 1) { burst({ dur: .05 + size * .03, f: 2600 / size, q: 2, gain: .7 }); tone({ dur: .05, f: 900 / size, f2: 300 / size, gain: .15 }); },
    squish() { tone({ dur: .12, f: 260, f2: 160, type: "triangle", gain: .12 }); },
    balloon(size = 1) { burst({ dur: .18 * size, type: "lowpass", f: 4000, f2: 400, gain: .9 }); tone({ dur: .12, f: 140, f2: 60, gain: .3 }); },
    squeak() { tone({ dur: .18, f: 700, f2: 1100, type: "triangle", gain: .08 }); },
    splash() { burst({ dur: .4, type: "lowpass", f: 2500, f2: 300, gain: .6 }); for (let i = 0; i < 4; i++) tone({ t: r(.02, .2), dur: .06, f: r(500, 900), f2: r(200, 300), gain: .06 }); },
    crumple() { for (let i = 0; i < 7; i++) burst({ t: r(0, .22), dur: r(.02, .05), type: "highpass", f: r(2500, 6000), gain: r(.2, .45) }); },
    tear() { burst({ dur: .32, f: 1800, f2: 5000, q: 3, gain: .55 }); for (let i = 0; i < 5; i++) burst({ t: r(0, .28), dur: .02, type: "highpass", f: 5000, gain: .25 }); },
    whoosh() { burst({ dur: .3, f: 400, f2: 2000, q: 1.5, gain: .35 }); },
    bin() { tone({ dur: .15, f: 220, f2: 160, type: "square", gain: .06 }); burst({ dur: .1, type: "lowpass", f: 900, gain: .4 }); },
    thump(power = 1) { tone({ dur: .18, f: 120, f2: 50, gain: .35 * power }); burst({ dur: .08, type: "lowpass", f: 1200, gain: .4 * power }); },
    shatter(glass = true) {
      burst({ dur: .45, type: "highpass", f: glass ? 3000 : 1200, gain: .7 }); tone({ dur: .2, f: 110, f2: 45, gain: .35 });
      if (glass) for (let i = 0; i < 6; i++) tone({ t: r(.03, .35), dur: r(.08, .2), f: r(2500, 5200), type: "sine", gain: .05 });
      else for (let i = 0; i < 5; i++) burst({ t: r(.05, .35), dur: .04, type: "bandpass", f: r(600, 1400), q: 4, gain: .3 });
    },
    swing() { burst({ dur: .16, f: 600, f2: 1800, q: 1, gain: .25 }); },
    combo(n) { tone({ dur: .09, f: 520 + Math.min(n, 20) * 40, type: "triangle", gain: .07 }); },
    tick(last) { tone({ dur: last ? .35 : .12, f: last ? 880 : 520, type: "square", gain: .06 }); },
    // --- RELEASE GAME 확장 효과음 ---
    punch(p = 1) { tone({ dur: .22, f: 95, f2: 42, gain: .55 * p }); burst({ dur: .12, type: "lowpass", f: 900 + p * 600, f2: 200, gain: .7 * p }); burst({ t: .01, dur: .05, type: "bandpass", f: 2400, q: 1, gain: .25 * p }); },
    chain() { for (let i = 0; i < 4; i++) tone({ t: r(0, .25), dur: r(.05, .12), f: r(1800, 3600), type: "triangle", gain: .035 }); },
    whiff() { burst({ dur: .18, f: 500, f2: 1600, q: .8, gain: .2 }); },
    crack() { burst({ dur: .06, type: "highpass", f: 2200, gain: .5 }); tone({ dur: .05, f: 1900, f2: 900, type: "square", gain: .04 }); },
    ceramic() { burst({ dur: .5, type: "highpass", f: 2600, gain: .65 }); tone({ dur: .22, f: 130, f2: 50, gain: .35 }); for (let i = 0; i < 7; i++) tone({ t: r(.04, .45), dur: r(.06, .18), f: r(2200, 4800), gain: .05 }); },
    plasticBreak() { burst({ dur: .3, type: "bandpass", f: 900, q: 1.5, gain: .55 }); for (let i = 0; i < 6; i++) burst({ t: r(.05, .4), dur: .04, type: "bandpass", f: r(700, 1600), q: 4, gain: .28 }); },
    clink(v = 1) { tone({ dur: .08, f: r(1600, 3400), type: "sine", gain: .04 * v }); },
    paperRip(rough = 1) { burst({ dur: .07 + rough * .05, type: "bandpass", f: r(1500, 3500) / rough, q: 1.6, gain: .35 }); },
    feed() { tone({ dur: .15, f: 220, f2: 180, type: "sawtooth", gain: .03 }); },
    spit() { burst({ dur: .05, type: "highpass", f: 4000, gain: .12 }); },
    glassBreak() { burst({ dur: .6, type: "highpass", f: 3500, gain: .8 }); for (let i = 0; i < 10; i++) tone({ t: r(.02, .5), dur: r(.05, .2), f: r(3000, 6500), gain: .05 }); },
    // 지속음: 노이즈를 필터에 통과시켜 반복 재생 (분쇄기 모터, 스프레이)
    loop(kind) {
      const a = ctx(); if (!a) return { set(){}, stop(){} };
      const src = a.createBufferSource(); src.buffer = noise; src.loop = true;
      const fl = a.createBiquadFilter(), g = a.createGain(); g.gain.value = 0;
      let osc = null;
      if (kind === "spray"){ fl.type = "highpass"; fl.frequency.value = 3500; }
      else { fl.type = "lowpass"; fl.frequency.value = 700; osc = a.createOscillator(); osc.type = "sawtooth"; osc.frequency.value = 55; const og = a.createGain(); og.gain.value = .25; osc.connect(og); og.connect(g); osc.start(); }
      src.connect(fl); fl.connect(g); g.connect(master); src.start();
      return {
        set(v, f){ try { g.gain.setTargetAtTime(v, a.currentTime, .04); if (f) fl.frequency.setTargetAtTime(f, a.currentTime, .05); } catch (e) {} },
        stop(){ try { g.gain.setTargetAtTime(0, a.currentTime, .03); src.stop(a.currentTime + .2); osc && osc.stop(a.currentTime + .2); } catch (e) {} }
      };
    },
    // --- CRUSH IT! 효과음 (기존 합성 함수 재사용) ---
    key() { burst({ dur: .02, type: "highpass", f: r(3000, 5200), gain: .35 }); tone({ dur: .03, f: r(1300, 2100), type: "square", gain: .025 }); },
    metal() { for (let i = 0; i < 3; i++) tone({ t: r(0, .1), dur: r(.05, .12), f: r(180, 420), f2: r(80, 150), type: "square", gain: .045 }); burst({ dur: .14, type: "highpass", f: 2600, gain: .3 }); tone({ t: .04, dur: .2, f: r(2400, 3800), type: "sine", gain: .03 }); },
    blocks() { for (let i = 0; i < 5; i++) burst({ t: r(0, .18), dur: .025, type: "bandpass", f: r(1800, 3400), q: 6, gain: r(.22, .38) }); },
    ring(v = 1) { for (let i = 0; i < Math.round(6 + v * 10); i++) tone({ t: i * .045, dur: .05, f: i % 2 ? 2350 : 2650, type: "square", gain: .028 * v }); },
    gold() { [1047, 1319, 1568, 2093].forEach((f, i) => tone({ t: i * .06, dur: .22, f, type: "triangle", gain: .07 })); for (let i = 0; i < 8; i++) tone({ t: r(.1, .6), dur: .08, f: r(3000, 5200), type: "sine", gain: .03 }); },
    crit() { tone({ dur: .3, f: 90, f2: 38, gain: .5 }); burst({ dur: .2, type: "lowpass", f: 2000, f2: 200, gain: .6 }); tone({ t: .02, dur: .12, f: 1400, f2: 700, type: "square", gain: .05 }); },
    frenzy() { [392, 494, 587, 784, 988].forEach((f, i) => tone({ t: i * .07, dur: .16, f, type: "sawtooth", gain: .05 })); burst({ dur: .6, f: 400, f2: 4000, q: 1, gain: .3 }); },
    miss() { tone({ dur: .22, f: 300, f2: 140, type: "triangle", gain: .09 }); },
    end() { [523, 392, 330, 262].forEach((f, i) => tone({ t: i * .12, dur: .18, f, type: "triangle", gain: .09 })); }
  };
  return S;
})();


/* ---------- 2. 3D 도구 (렌더러 · 조명 · 재질 · 파편 · 파티클) ---------- */
/* ===== 3D KIT — 렌더러 · 환경광 · 재질 · 절차적 텍스처 · 파편 물리 · 파티클 =====
   Three.js r158 (UMD) 위에서 모든 3D 게임이 공유하는 도구 모음 */
window.Kit = (() => {
  const T = THREE;
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const C = { lav: 0xACA0CC, lime: 0xBDF162, ink: 0x3A3345, ivory: 0xF2F0E8, pink: 0xF4A6B8, sky: 0x9FD3EE, yellow: 0xFFD45E, coral: 0xFF8E6E, mint: 0x9EE6C8 };

  /* ---------- 렌더러 (게임 간 하나를 재사용) ---------- */
  let R = null, envTex = null;
  function renderer(){
    if (R) return R;
    R = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    R.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    R.outputColorSpace = T.SRGBColorSpace;
    R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    R.domElement.className = "gl";
    return R;
  }
  // 스튜디오 조명 같은 반사 환경 (RoomEnvironment를 단순화)
  function env(){
    if (envTex) return envTex;
    const r = renderer(), s = new T.Scene();
    const room = new T.Mesh(new T.BoxGeometry(10, 6, 10), new T.MeshBasicMaterial({ color: 0x8a8590, side: T.BackSide }));
    s.add(room);
    const panel = (w, h, x, y, z, ry, rx, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(k, k, k) })); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, 0); s.add(m); };
    panel(6, 1.4, 0, 2.95, 0, 0, Math.PI / 2, 6);
    panel(2.5, 2, -4.95, 1, -1, Math.PI / 2, 0, 3.5);
    panel(2, 3, 4.95, .5, 1.5, -Math.PI / 2, 0, 2.2);
    panel(3, 1.5, 0, 1, 4.95, Math.PI, 0, 1.6);
    const floor = new T.Mesh(new T.PlaneGeometry(10, 10), new T.MeshBasicMaterial({ color: 0x4a4550 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -2.9; s.add(floor);
    const pm = new T.PMREMGenerator(r);
    envTex = pm.fromScene(s, .04).texture;
    pm.dispose();
    return envTex;
  }
  // 호스트 요소에 캔버스를 붙이고 크기를 맞춤
  function mount(host, camera){
    const r = renderer();
    host.prepend(r.domElement);
    const fit = () => { const w = host.clientWidth || 1, h = host.clientHeight || 1; r.setSize(w, h, false); r.domElement.style.width = w + "px"; r.domElement.style.height = h + "px"; if (camera){ camera.aspect = w / h; camera.updateProjectionMatrix(); } return [w, h]; };
    fit();
    return fit;
  }

  /* ---------- 절차적 텍스처 ---------- */
  const texCache = {};
  function canvas(w, h){ const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; }
  function hash(x, y, s){ let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function vnoise(x, y, s){ const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
  function fbm(x, y, s, oct = 4){ let v = 0, a = .5, f = 1; for (let i = 0; i < oct; i++){ v += a * vnoise(x * f, y * f, s + i); f *= 2; a *= .5; } return v; }
  // 회색조 노이즈 캔버스 (bump/roughness 용)
  function noiseCanvas(size, scale, oct, seed, contrast = 1){
    const [c, x] = canvas(size, size), img = x.createImageData(size, size);
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++){
      let v = fbm(i / size * scale, j / size * scale, seed, oct); v = clamp((v - .5) * contrast + .5, 0, 1) * 255;
      const k = (j * size + i) * 4; img.data[k] = img.data[k + 1] = img.data[k + 2] = v; img.data[k + 3] = 255;
    }
    x.putImageData(img, 0, 0); return c;
  }
  function tex(c, repeat, color = true){
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; if (repeat) t.repeat.set(repeat[0], repeat[1]);
    if (color) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  function cached(key, make){ return texCache[key] || (texCache[key] = make()); }

  const TEX = {
    grain: () => cached("grain", () => tex(noiseCanvas(256, 48, 3, 7, 1.6), [3, 3], false)),
    fine: () => cached("fine", () => tex(noiseCanvas(256, 90, 2, 3, 1.4), [2, 2], false)),
    // 가죽: 색 + 봉제선
    leather(hex){ return cached("leather" + hex, () => {
      const [c, x] = canvas(512, 512); x.fillStyle = hex; x.fillRect(0, 0, 512, 512);
      const n = noiseCanvas(512, 60, 3, 11, 1.3); x.globalAlpha = .18; x.globalCompositeOperation = "multiply"; x.drawImage(n, 0, 0); x.globalCompositeOperation = "source-over"; x.globalAlpha = 1;
      for (const yy of [70, 440]){ x.fillStyle = "rgba(0,0,0,.35)"; x.fillRect(0, yy - 3, 512, 6); x.fillStyle = "rgba(255,255,255,.12)"; x.fillRect(0, yy + 3, 512, 2);
        x.strokeStyle = "rgba(240,230,210,.85)"; x.lineWidth = 2.2; for (let i = 0; i < 512; i += 14){ x.beginPath(); x.moveTo(i, yy - 12); x.lineTo(i + 7, yy - 12); x.moveTo(i, yy + 12); x.lineTo(i + 7, yy + 12); x.stroke(); } }
      for (const xx of [0, 256]){ x.fillStyle = "rgba(0,0,0,.3)"; x.fillRect(xx - 2, 0, 4, 512); x.strokeStyle = "rgba(240,230,210,.8)"; x.lineWidth = 2; for (let j = 80; j < 430; j += 14){ x.beginPath(); x.moveTo(xx + 9, j); x.lineTo(xx + 9, j + 7); x.moveTo(xx - 9 + (xx ? 0 : 512), j); x.lineTo(xx - 9 + (xx ? 0 : 512), j + 7); x.stroke(); } }
      return tex(c, [1, 1]); }); },
    wood(hex = "#B98A5E", key = "w"){ return cached("wood" + hex + key, () => {
      const [c, x] = canvas(512, 512); x.fillStyle = hex; x.fillRect(0, 0, 512, 512);
      for (let p = 0; p < 6; p++){ const y0 = p * 85; x.fillStyle = `rgba(${p % 2 ? "255,255,255,.05" : "0,0,0,.06"})`; x.fillRect(0, y0, 512, 85); x.fillStyle = "rgba(0,0,0,.25)"; x.fillRect(0, y0, 512, 2); }
      for (let i = 0; i < 160; i++){ const y = Math.random() * 512; x.strokeStyle = `rgba(80,45,20,${rand(.04, .14)})`; x.lineWidth = rand(.5, 2); x.beginPath(); x.moveTo(0, y); for (let k = 0; k <= 512; k += 32) x.lineTo(k, y + Math.sin(k / rand(40, 90) + i) * rand(1, 4)); x.stroke(); }
      return tex(c, [2, 2]); }); },
    concrete(hex = "#9C9A96"){ return cached("concrete" + hex, () => {
      const [c, x] = canvas(512, 512); x.fillStyle = hex; x.fillRect(0, 0, 512, 512);
      x.globalCompositeOperation = "overlay"; x.globalAlpha = .28; x.drawImage(noiseCanvas(512, 5, 5, 21, 1.1), 0, 0); x.globalAlpha = .22; x.drawImage(noiseCanvas(512, 90, 2, 5, 1.6), 0, 0);
      x.globalCompositeOperation = "source-over"; x.globalAlpha = 1; for (let i = 0; i < 400; i++){ x.fillStyle = `rgba(0,0,0,${rand(.06, .2)})`; x.beginPath(); x.arc(Math.random() * 512, Math.random() * 512, rand(.5, 2.2), 0, 7); x.fill(); }
      return tex(c, [4, 2]); }); },
    tiles(hex = "#E8E2D6", line = "#C9C1B2", n = 8){ return cached("tiles" + hex + n, () => {
      const [c, x] = canvas(512, 512); x.fillStyle = hex; x.fillRect(0, 0, 512, 512);
      x.globalAlpha = .25; x.globalCompositeOperation = "multiply"; x.drawImage(noiseCanvas(512, 10, 3, 4, 1.2), 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = "source-over";
      x.strokeStyle = line; x.lineWidth = 4; const s = 512 / n; for (let i = 0; i <= n; i++){ x.beginPath(); x.moveTo(i * s, 0); x.lineTo(i * s, 512); x.moveTo(0, i * s); x.lineTo(512, i * s); x.stroke(); }
      return tex(c, [4, 4]); }); },
    // 인쇄된 문서
    doc(kind, seed = 1){ return cached("doc" + kind + seed, () => {
      const [c, x] = canvas(420, 594); const R = mulberry(seed);
      const bg = { report: "#FBFAF6", receipt: "#F7F4EA", memo: "#FFE98A", blue: "#CFE7F5", pink: "#F8D3DC" }[kind] || "#FBFAF6";
      x.fillStyle = bg; x.fillRect(0, 0, 420, 594);
      x.globalAlpha = .12; x.globalCompositeOperation = "multiply"; x.drawImage(noiseCanvas(256, 70, 2, seed, 1.5), 0, 0, 420, 594); x.globalAlpha = 1; x.globalCompositeOperation = "source-over";
      x.fillStyle = "#3A3345"; x.font = "bold 30px sans-serif"; x.fillText(kind === "receipt" ? "RECEIPT" : kind === "memo" ? "TO DO" : "REPORT " + (seed % 9 + 1), 34, 64);
      x.fillStyle = "rgba(58,51,69,.55)"; for (let y = 100; y < 560; y += 18) x.fillRect(34, y, 352 * (.55 + R() * .45), 6);
      if (kind === "report" && seed % 2){ x.save(); x.translate(250, 300); x.rotate(-.25); x.strokeStyle = "#D8473A"; x.lineWidth = 5; x.strokeRect(-110, -30, 220, 60); x.fillStyle = "#D8473A"; x.font = "bold 30px sans-serif"; x.textAlign = "center"; x.fillText("CONFIDENTIAL", 0, 11); x.restore(); }
      return tex(c, null); }); }
  };
  function mulberry(seed){ let s = seed >>> 0; return () => { s += 0x6D2B79F5; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* ---------- 재질 (재질마다 표면 특성이 다름) ---------- */
  const M = {
    plastic: (c, o = {}) => new T.MeshPhysicalMaterial({ color: c, roughness: .32, clearcoat: .7, clearcoatRoughness: .22, envMapIntensity: .9, ...o }),
    rubber: (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .78, metalness: 0, bumpMap: TEX.fine(), bumpScale: .4, envMapIntensity: .5, ...o }),
    ceramic: (c, o = {}) => new T.MeshPhysicalMaterial({ color: c, roughness: .12, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.1, ...o }),
    metal: (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .22, metalness: 1, envMapIntensity: 1.3, ...o }),
    brushed: (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .42, metalness: .9, bumpMap: TEX.grain(), bumpScale: .15, envMapIntensity: 1.1, ...o }),
    stone: (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .95, bumpMap: TEX.grain(), bumpScale: 1.2, envMapIntensity: .4, ...o }),
    paper: (map, o = {}) => new T.MeshStandardMaterial({ map, roughness: .96, metalness: 0, bumpMap: TEX.fine(), bumpScale: .3, side: T.DoubleSide, envMapIntensity: .3, ...o }),
    glass: (c = 0xffffff, o = {}) => new T.MeshPhysicalMaterial({ color: c, roughness: .05, metalness: 0, transparent: true, opacity: .28, clearcoat: 1, envMapIntensity: 1.6, depthWrite: false, ...o })
  };

  /* ---------- 조명 세트 ---------- */
  function lights(scene, o = {}){
    const hemi = new T.HemisphereLight(o.sky ?? 0xfff6ee, o.ground ?? 0x4a3f55, o.hemi ?? 1.1); scene.add(hemi);
    const key = new T.DirectionalLight(o.key ?? 0xffffff, o.keyI ?? 2.6);
    key.position.set(...(o.keyPos || [4, 7, 5])); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .02; key.shadow.radius = 4;
    const sc = key.shadow.camera, b = o.shadowBox ?? 6; sc.left = -b; sc.right = b; sc.top = b; sc.bottom = -b; sc.near = .5; sc.far = 30;
    scene.add(key);
    const rim = new T.DirectionalLight(o.rim ?? 0xcfc6ff, o.rimI ?? .9); rim.position.set(-5, 3, -4); scene.add(rim);
    return { hemi, key, rim };
  }

  /* ---------- 포인터 → 3D ---------- */
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  function pick(camera, x, y, w, h, objects, recursive = true){
    ndc.set(x / w * 2 - 1, -(y / h) * 2 + 1); ray.setFromCamera(ndc, camera);
    return ray.intersectObjects(objects, recursive)[0] || null;
  }
  function rayAt(camera, x, y, w, h){ ndc.set(x / w * 2 - 1, -(y / h) * 2 + 1); ray.setFromCamera(ndc, camera); return ray.ray; }
  function toScreen(v, camera, w, h){ const p = v.clone().project(camera); return [(p.x + 1) / 2 * w, (1 - p.y) / 2 * h]; }

  /* ---------- 파편화: 메시를 삼각형 군집으로 나눠 실제 조각 메시를 만든다 ---------- */
  function fracture(mesh, hitWorld, pieces = 14){
    mesh.updateWorldMatrix(true, false);
    const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    g.applyMatrix4(mesh.matrixWorld);
    const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv, triN = pos.count / 3;
    const cents = new Float32Array(triN * 3);
    for (let t = 0; t < triN; t++) for (let k = 0; k < 3; k++){ cents[t * 3] += pos.getX(t * 3 + k) / 3; cents[t * 3 + 1] += pos.getY(t * 3 + k) / 3; cents[t * 3 + 2] += pos.getZ(t * 3 + k) / 3; }
    // 맞은 지점 근처에 작은 조각이 더 많이 생기도록 씨앗 선택
    const seeds = [];
    for (let i = 0; i < pieces; i++){
      let best = Math.random() * triN | 0;
      if (hitWorld && i < pieces * .6){ let bd = 1e9; for (let k = 0; k < 6; k++){ const t = Math.random() * triN | 0; const d = (cents[t * 3] - hitWorld.x) ** 2 + (cents[t * 3 + 1] - hitWorld.y) ** 2 + (cents[t * 3 + 2] - hitWorld.z) ** 2; if (d < bd){ bd = d; best = t; } } }
      seeds.push([cents[best * 3], cents[best * 3 + 1], cents[best * 3 + 2]]);
    }
    const groups = seeds.map(() => []);
    for (let t = 0; t < triN; t++){
      let bi = 0, bd = 1e9; const x = cents[t * 3], y = cents[t * 3 + 1], z = cents[t * 3 + 2];
      for (let s = 0; s < seeds.length; s++){ const d = (x - seeds[s][0]) ** 2 + (y - seeds[s][1]) ** 2 + (z - seeds[s][2]) ** 2; if (d < bd){ bd = d; bi = s; } }
      groups[bi].push(t);
    }
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const fm = mat.clone(); fm.side = T.DoubleSide;
    const out = [];
    for (const tris of groups){
      if (!tris.length) continue;
      const P = new Float32Array(tris.length * 9), N = new Float32Array(tris.length * 9), U = uv ? new Float32Array(tris.length * 6) : null;
      let cx = 0, cy = 0, cz = 0;
      tris.forEach((t, i) => { for (let k = 0; k < 3; k++){ const s = t * 3 + k, d = i * 9 + k * 3;
        P[d] = pos.getX(s); P[d + 1] = pos.getY(s); P[d + 2] = pos.getZ(s); N[d] = nor.getX(s); N[d + 1] = nor.getY(s); N[d + 2] = nor.getZ(s);
        if (U){ U[i * 6 + k * 2] = uv.getX(s); U[i * 6 + k * 2 + 1] = uv.getY(s); } cx += P[d]; cy += P[d + 1]; cz += P[d + 2]; } });
      const n = tris.length * 3; cx /= n; cy /= n; cz /= n;
      let r = 0; for (let i = 0; i < P.length; i += 3){ P[i] -= cx; P[i + 1] -= cy; P[i + 2] -= cz; r = Math.max(r, Math.hypot(P[i], P[i + 1], P[i + 2])); }
      const fg = new T.BufferGeometry(); fg.setAttribute("position", new T.BufferAttribute(P, 3)); fg.setAttribute("normal", new T.BufferAttribute(N, 3)); if (U) fg.setAttribute("uv", new T.BufferAttribute(U, 2));
      const m = new T.Mesh(fg, fm); m.position.set(cx, cy, cz); m.castShadow = true; m.receiveShadow = true;
      m.userData.r = Math.max(.02, r);
      out.push(m);
    }
    g.dispose();
    return out;
  }

  /* ---------- 간단한 강체 물리 (중력 · 바닥 충돌 · 튕김 · 굴러감) ---------- */
  class Bodies {
    constructor(scene, floorAt){ this.scene = scene; this.list = []; this.floorAt = floorAt; this.q = new T.Quaternion(); this.ax = new T.Vector3(); }
    add(mesh, v, w, o = {}){ this.scene.add(mesh); this.list.push({ m: mesh, v, w, t: 0, life: o.life ?? rand(3, 4.5), rest: o.rest ?? .32, onHit: o.onHit, hits: 0 }); }
    step(dt){
      for (const b of this.list){
        b.t += dt; const m = b.m, r = m.userData.r || .05;
        b.v.y -= 9.8 * dt; m.position.addScaledVector(b.v, dt);
        const wl = b.w.length(); if (wl > 1e-4){ this.ax.copy(b.w).divideScalar(wl); this.q.setFromAxisAngle(this.ax, wl * dt); m.quaternion.premultiply(this.q); }
        const fy = this.floorAt(m.position.x, m.position.z) + r * .45;
        if (m.position.y < fy){
          m.position.y = fy;
          if (b.v.y < -.6){ b.hits++; b.onHit && b.hits < 3 && b.onHit(-b.v.y, m.position); }
          b.v.y = -b.v.y * b.rest; b.v.x *= .72; b.v.z *= .72;
          if (Math.abs(b.v.y) < .25) b.v.y = 0;
          // 바닥에서 굴러감
          b.w.set(b.v.z / r, b.w.y * .6, -b.v.x / r).multiplyScalar(.9);
        }
        if (b.t > b.life - .6){ const k = Math.max(0, (b.life - b.t) / .6); m.scale.setScalar(Math.max(.001, k)); }
      }
      this.list = this.list.filter(b => { if (b.t < b.life && b.m.position.y > -20) return true; this.scene.remove(b.m); b.m.geometry ? b.m.geometry.dispose() : dispose(b.m); return false; });
    }
    clear(){ this.list.forEach(b => { this.scene.remove(b.m); b.m.geometry ? b.m.geometry.dispose() : dispose(b.m); }); this.list = []; }
  }

  /* ---------- 파티클 (먼지 · 불꽃 · 종이 가루) ---------- */
  let dotTex = null;
  function dot(){ if (dotTex) return dotTex; const [c, x] = canvas(64, 64); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(.5, "rgba(255,255,255,.6)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return dotTex = new T.CanvasTexture(c); }
  class Sparks {
    constructor(scene, n = 600, o = {}){
      this.n = n; this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n); this.g = new Float32Array(n); this.i = 0;
      const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(this.p, 3)); geo.setAttribute("color", new T.BufferAttribute(this.c, 3));
      this.mat = new T.PointsMaterial({ size: o.size ?? .06, map: dot(), vertexColors: true, transparent: true, depthWrite: false, blending: o.additive ? T.AdditiveBlending : T.NormalBlending, opacity: o.opacity ?? .9 });
      this.pts = new T.Points(geo, this.mat); this.pts.frustumCulled = false; scene.add(this.pts);
      for (let i = 0; i < n; i++) this.p[i * 3 + 1] = -999;
      this.col = new T.Color();
    }
    burst(pos, n, o = {}){
      for (let k = 0; k < n; k++){
        const i = this.i = (this.i + 1) % this.n;
        this.p[i * 3] = pos.x + rand(-.02, .02); this.p[i * 3 + 1] = pos.y + rand(-.02, .02); this.p[i * 3 + 2] = pos.z + rand(-.02, .02);
        const sp = rand(o.min ?? .5, o.max ?? 2.5), th = rand(0, Math.PI * 2), ph = Math.acos(rand(-1, 1));
        const dx = o.dir ? o.dir.x : 0, dy = o.dir ? o.dir.y : 0, dz = o.dir ? o.dir.z : 0, sprd = o.spread ?? 1;
        this.v[i * 3] = Math.sin(ph) * Math.cos(th) * sp * sprd + dx * sp; this.v[i * 3 + 1] = Math.cos(ph) * sp * sprd + dy * sp + (o.up ?? 0); this.v[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * sp * sprd + dz * sp;
        this.col.set(Array.isArray(o.color) ? o.color[k % o.color.length] : (o.color ?? 0xffffff)); this.c[i * 3] = this.col.r; this.c[i * 3 + 1] = this.col.g; this.c[i * 3 + 2] = this.col.b;
        this.max[i] = this.life[i] = rand(.4, o.life ?? 1); this.g[i] = o.g ?? 4;
      }
    }
    step(dt, floor = -99){
      for (let i = 0; i < this.n; i++){
        if (this.life[i] <= 0) continue;
        this.life[i] -= dt;
        if (this.life[i] <= 0){ this.p[i * 3 + 1] = -999; continue; }
        this.v[i * 3 + 1] -= this.g[i] * dt;
        this.p[i * 3] += this.v[i * 3] * dt; this.p[i * 3 + 1] += this.v[i * 3 + 1] * dt; this.p[i * 3 + 2] += this.v[i * 3 + 2] * dt;
        if (this.p[i * 3 + 1] < floor){ this.p[i * 3 + 1] = floor; this.v[i * 3 + 1] *= -.3; this.v[i * 3] *= .6; this.v[i * 3 + 2] *= .6; }
      }
      this.pts.geometry.attributes.position.needsUpdate = true; this.pts.geometry.attributes.color.needsUpdate = true;
    }
  }

  /* ---------- 카메라 흔들림 ---------- */
  class Shake { constructor(cam){ this.cam = cam; this.base = cam.position.clone(); this.k = 0; } kick(a){ this.k = Math.min(1, this.k + a); } step(dt){ this.k = Math.max(0, this.k - dt * 2.6); const s = this.k * this.k * .08; this.cam.position.set(this.base.x + rand(-s, s), this.base.y + rand(-s, s), this.base.z + rand(-s, s) * .3); } }

  // 씬 정리
  function dispose(scene){
    scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material){ (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); } });
  }

  // 썸네일: 장면을 한 번 렌더해서 이미지로
  function snapshot(build, w = 520, h = 300){
    const r = renderer(), prev = new T.Vector2(); r.getSize(prev);
    const pr = r.getPixelRatio(); r.setPixelRatio(1); r.setSize(w, h, false);
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(32, w / h, .05, 60);
    scene.environment = env();
    build(scene, cam);
    r.render(scene, cam);
    const url = r.domElement.toDataURL("image/png");
    dispose(scene);
    r.setPixelRatio(pr); r.setSize(prev.x || 1, prev.y || 1, false);
    return url;
  }

  return { T, C, rand, clamp, renderer, env, mount, TEX, M, lights, pick, rayAt, toScreen, fracture, Bodies, Sparks, Shake, dispose, snapshot, noiseCanvas, fbm, mulberry, canvas };
})();


/* ---------- 3. CRUSH IT! 본체 (떨어지는 물건 · 점수 · 콤보 · 결과) ---------- */
/* ===== CRUSH IT! — SHRED IT! SERIES · GAME 02 =====
   Falling Objects + Score Attack: 위에서 떨어지는 물건을 클릭 · 드래그로 부수고 점수와 콤보를 쌓는다
   구조
   · OBJECTS   : 12종 물건 (모델 · 점수 · 재질 사운드 · 파괴 연출)
   · Pieces    : 파괴된 조각 물리 (실제 3D 파편 · 종이 펄럭임)
   · Score     : 점수 · 콤보(3→x2 · 5→x3 · 10→x5) · 특수 효과(NICE … FRENZY) · BEST
   · Spawner   : 60초 동안 점점 빨라지는 낙하 · 등장 빈도
   · Input     : 클릭(레이캐스트) · 드래그(궤적이 지나간 물건 모두 파괴) */
(async () => {
const { T, rand, clamp, M, TEX } = Kit;
const $ = s => document.querySelector(s);
const lerp = (a, b, k) => a + (b - a) * k;
const damp = (r, dt) => 1 - Math.exp(-r * dt);
try { await Promise.all([document.fonts.load('40px "OkDanDan"'), document.fonts.load('600 20px "Pretendard"')]); } catch (e) {}
const MONO = 'ui-monospace,"SF Mono",Menlo,Consolas,monospace';

/* ---------- 3D 장면 ---------- */
const stage = $("#stage"), fxEl = $("#fx");
const R = Kit.renderer(); R.toneMappingExposure = 1.08;
const scene = new T.Scene(); scene.environment = Kit.env();
const cam = new T.PerspectiveCamera(30, 1, .1, 100); cam.position.set(0, 0, 20); cam.lookAt(0, 0, 0);
const L = Kit.lights(scene, { keyPos: [4, 9, 12], keyI: 2.3, hemi: 1.1, shadowBox: 12, rimI: .8 }); L.key.castShadow = false;
const fill = new T.DirectionalLight(0xfff1dc, .5); fill.position.set(-6, 2, 9); scene.add(fill);
const fit = Kit.mount(stage, cam);
const V = { halfH: 5, halfW: 8 };
function frame(){ fit(); const tv = Math.tan(cam.fov / 2 * Math.PI / 180); V.halfH = tv * 20; V.halfW = V.halfH * cam.aspect; sizeTrail(); }
new ResizeObserver(frame).observe(stage);

/* ---------- 모델 헬퍼 ---------- */
function rboxGeo(w, h, d, r, seg = 3){
  r = Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001);
  const iw = w - 2 * r, ih = h - 2 * r, s = new T.Shape(), x = -iw / 2, y = -ih / 2, cr = Math.min(r * .6, iw / 2, ih / 2);
  s.moveTo(x + cr, y); s.lineTo(x + iw - cr, y); s.quadraticCurveTo(x + iw, y, x + iw, y + cr); s.lineTo(x + iw, y + ih - cr); s.quadraticCurveTo(x + iw, y + ih, x + iw - cr, y + ih);
  s.lineTo(x + cr, y + ih); s.quadraticCurveTo(x, y + ih, x, y + ih - cr); s.lineTo(x, y + cr); s.quadraticCurveTo(x, y, x + cr, y);
  const g = new T.ExtrudeGeometry(s, { depth: Math.max(.001, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: seg, curveSegments: 8 });
  g.translate(0, 0, -(d - 2 * r) / 2); g.computeVertexNormals(); return g;
}
const mesh = (geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) => { const m = new T.Mesh(geo, mat); m.position.set(...p); m.rotation.set(...r); m.scale.set(...s); return m; };
function canvasTex(w, h, draw){ const [c, x] = Kit.canvas(w, h); draw(x, w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
function rrect(x, X, Y, w, h, r){ x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
const SH = {}; const shared = (k, f) => SH[k] || (SH[k] = f());
const COLORS = [0xBDF162, 0xF4A6B8, 0xACA0CC, 0xFFD45E, 0x9FD3EE, 0xFF8E6E];
// 표시용 이미지가 들어간 평면 (화면 · 표지)
const screenMat = (key, draw, w = 512, h = 320, glow = .5) => shared("scr" + key, () => { const t = canvasTex(w, h, draw); return new T.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: glow, roughness: .15 }); });

/* ---------- 파편 모양 (공유 지오메트리) ---------- */
const triGeo = () => shared("triG", () => Array.from({ length: 6 }, () => { const s = new T.Shape(); s.moveTo(rand(-.14, -.05), rand(-.12, -.04)); s.lineTo(rand(.05, .16), rand(-.08, 0)); s.lineTo(rand(-.04, .07), rand(.07, .16)); s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: .02, bevelEnabled: false }); g.translate(0, 0, -.01); return g; }));
const glassM = () => shared("glassM", () => new T.MeshPhysicalMaterial({ color: 0x1B2638, roughness: .04, metalness: .2, clearcoat: 1, emissive: 0x3A6FB8, emissiveIntensity: .35, envMapIntensity: 1.6 }));
const ceramicM = c => shared("cer" + c, () => M.ceramic(c));
const goldM = () => shared("goldM", () => M.metal(0xF2C14E, { roughness: .16, envMapIntensity: 1.7 }));
const paperGeo = () => shared("paperG", () => Array.from({ length: 4 }, (_, k) => { const g = new T.PlaneGeometry(.34, .44, 4, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 6 + k) * .03 + p.getY(i) * p.getY(i) * .2); g.computeVertexNormals(); return g; }));
const paperMats = () => shared("paperM", () => [M.paper(TEX.doc("report", 2)), M.paper(TEX.doc("report", 7)), M.paper(TEX.doc("memo", 4)), M.paper(TEX.doc("receipt", 3))]);
const PIECE = {
  shard: (mat, s = 1) => { const m = new T.Mesh(triGeo()[rand(0, 6) | 0], mat); m.scale.setScalar(s * rand(.8, 1.5)); return m; },
  glass: s => PIECE.shard(glassM(), s),
  gold: s => PIECE.shard(goldM(), s),
  ceramic: (c, s) => PIECE.shard(ceramicM(c), s),
  paper: s => { const m = new T.Mesh(paperGeo()[rand(0, 4) | 0], paperMats()[rand(0, 4) | 0]); m.scale.setScalar(s * rand(.8, 1.2)); m.userData.paper = true; return m; },
  page: s => { const m = new T.Mesh(paperGeo()[rand(0, 4) | 0], shared("pageM", () => new T.MeshStandardMaterial({ color: 0xFBF7EC, roughness: .95, side: T.DoubleSide }))); m.scale.set(s * 1.1, s * 1.3, 1); m.userData.paper = true; return m; },
  keycap: (c, s) => new T.Mesh(shared("capG", () => rboxGeo(.17, .1, .17, .025, 2)), shared("capM" + c, () => M.plastic(c, { roughness: .4 }))),
  gear: s => { const g = shared("gearG", () => { const sh = new T.Shape(), N = 10; for (let i = 0; i < N * 2; i++){ const a = i / (N * 2) * 6.283, r = i % 2 ? .07 : .095, a2 = a + 6.283 / (N * 4); i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); sh.lineTo(Math.cos(a2) * r, Math.sin(a2) * r); } const h = new T.Path(); h.absarc(0, 0, .025, 0, 6.283, true); sh.holes.push(h); const e = new T.ExtrudeGeometry(sh, { depth: .025, bevelEnabled: false }); e.translate(0, 0, -.012); return e; });
    const m = new T.Mesh(g, shared("gearM", () => M.metal(0xD4B06A, { roughness: .3 }))); m.scale.setScalar(s * rand(1, 1.6)); return m; },
  spring: s => { const m = new T.Mesh(shared("sprG", () => { const pts = []; for (let i = 0; i <= 60; i++){ const a = i / 60 * Math.PI * 10; pts.push(new T.Vector3(Math.cos(a) * .035, i / 60 * .14 - .07, Math.sin(a) * .035)); } return new T.TubeGeometry(new T.CatmullRomCurve3(pts), 80, .008, 5); }), shared("sprM", () => M.metal(0xCFD3DA))); m.scale.setScalar(s * 1.4); return m; },
  pcb: s => { const m = new T.Mesh(shared("pcbG", () => new T.BoxGeometry(.3, .025, .2)), shared("pcbM", () => new T.MeshStandardMaterial({ map: canvasTex(128, 96, (x, w, h) => { x.fillStyle = "#2F8F5B"; x.fillRect(0, 0, w, h); x.strokeStyle = "#E3C46A"; x.lineWidth = 2; for (let i = 0; i < 6; i++){ x.beginPath(); x.moveTo(Math.random() * w, 0); x.lineTo(Math.random() * w, h); x.stroke(); } x.fillStyle = "#222"; x.fillRect(40, 30, 40, 30); }), roughness: .5 }))); m.scale.setScalar(s); return m; },
  chip: (c, s) => { const m = new T.Mesh(shared("chipG", () => Array.from({ length: 5 }, () => { const sh = new T.Shape(), n = 5 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++){ const a = i / n * 6.283 + rand(-.3, .3), r = rand(.08, .18); i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r * .8) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r * .8); } const e = new T.ExtrudeGeometry(sh, { depth: .04, bevelEnabled: false }); e.translate(0, 0, -.02); return e; }))[rand(0, 5) | 0], shared("chipM" + c, () => new T.MeshStandardMaterial({ color: c, roughness: .95 }))); m.scale.setScalar(s); return m; },
  peanut: s => { const m = new T.Mesh(shared("pnG", () => new T.CapsuleGeometry(.04, .07, 4, 8)), shared("pnM", () => new T.MeshStandardMaterial({ color: 0xF7F4EA, roughness: .9 }))); m.scale.setScalar(s * rand(.9, 1.3)); return m; },
  duck: s => { const g = new T.Group(), y = shared("duckM", () => M.plastic(0xFFD45E, { roughness: .3 })); g.add(mesh(shared("duckB", () => new T.SphereGeometry(.12, 16, 12)), y, [0, 0, 0], [0, 0, 0], [1.2, .9, 1])); g.add(mesh(shared("duckH", () => new T.SphereGeometry(.075, 14, 10)), y, [.08, .1, 0])); g.add(mesh(shared("duckK", () => new T.ConeGeometry(.03, .07, 8)), shared("duckBk", () => M.plastic(0xFF8E3C)), [.17, .1, 0], [0, 0, -Math.PI / 2])); g.scale.setScalar(s * 1.2); return g; },
  coffee: s => { const m = new T.Mesh(shared("cofG", () => new T.SphereGeometry(.05, 8, 6)), shared("cofM", () => new T.MeshStandardMaterial({ color: 0x5A3420, roughness: .15, metalness: .1 }))); m.scale.setScalar(s * rand(.6, 1.6)); return m; }
};

/* ======================================================================
   OBJECTS — 12종 (BASIC · NORMAL · HIGH VALUE · RARE BONUS)
   make(): { g, body: [깨질 메시], loose: [떨어져 나갈 부품] }  ·  burst(ctx): 물건별 추가 연출  ·  snd: 재질 사운드
   ====================================================================== */
const OBJECTS = [
  { id: "keyboard", name: "KEYBOARD", tier: "basic", score: 100, snd(){ for (let i = 0; i < 6; i++) setTimeout(() => SFX.key(), i * 35); SFX.plasticBreak(); },
    make(){ const g = new T.Group(), shell = M.plastic(0xD8D0BC, { roughness: .5, clearcoat: .25 }), capM = M.plastic(0xF1ECDD, { roughness: .42 }), acc = [0xF4A6B8, 0xBDF162, 0xACA0CC].map(c => M.plastic(c, { roughness: .4 }));
      const base = mesh(rboxGeo(2.4, .16, .84, .06), shell); g.add(base); const loose = [];
      for (let r = 0; r < 4; r++) for (let c = 0; c < 12; c++){ const a = (r === 0 && c === 0) ? 0 : (r === 2 && c === 11) ? 1 : (r === 3 && c === 0) ? 2 : -1; const k = mesh(shared("capG", () => rboxGeo(.17, .1, .17, .025, 2)), a >= 0 ? acc[a] : capM, [-1.02 + c * .186, .13, -.29 + r * .186]); g.add(k); loose.push(k); }
      g.rotation.x = .9; return { g, body: [base], loose, pieces: 9 }; },
    burst(c){ c.sparks([0xF1ECDD, 0xD8D0BC], 18); } },
  { id: "mouse", name: "MOUSE", tier: "basic", score: 100, snd(){ SFX.plasticBreak(); SFX.crack(); },
    make(){ const g = new T.Group(), m = M.plastic(0xE9E4D8, { roughness: .35 }), geo = new T.SphereGeometry(.42, 28, 20), p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * .75, p.getY(i) * .42, p.getZ(i) * 1.2); geo.computeVertexNormals();
      const body = mesh(geo, m); g.add(body); const wheel = mesh(new T.CylinderGeometry(.06, .06, .05, 16), M.rubber(0x2A2830), [0, .17, -.22], [0, 0, Math.PI / 2]); g.add(wheel);
      const cable = mesh(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0, 0, -.5), new T.Vector3(.08, .02, -.75), new T.Vector3(-.1, 0, -.98)]), 20, .022, 6), M.plastic(0x2A2830)); g.add(cable);
      g.rotation.set(.8, .3, 0); return { g, body: [body], loose: [wheel, cable], pieces: 10 }; },
    burst(c){ c.spawn(() => PIECE.spring(1), 2); c.sparks([0xE9E4D8, 0x8E8778], 14); } },
  { id: "phone", name: "SMARTPHONE", tier: "basic", score: 150, snd(){ SFX.glassBreak(); SFX.crack(); },
    make(){ const g = new T.Group(), frame = M.metal(0x3A3C44, { roughness: .3 });
      const body = mesh(rboxGeo(.86, 1.7, .1, .1), frame); g.add(body);
      const scr = mesh(new T.PlaneGeometry(.78, 1.6, 6, 10), screenMat("phone", (x, w, h) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#ACA0CC"); gr.addColorStop(1, "#F4A6B8"); x.fillStyle = gr; x.fillRect(0, 0, w, h); x.fillStyle = "#fff"; x.font = `700 70px ${MONO}`; x.textAlign = "center"; x.fillText("23:59", w / 2, 130);
        for (let i = 0; i < 4; i++){ x.fillStyle = "rgba(255,255,255,.88)"; rrect(x, 30, 190 + i * 110, w - 60, 90, 18); x.fill(); x.fillStyle = "#E2443B"; x.beginPath(); x.arc(70, 235 + i * 110, 18, 0, 7); x.fill(); x.fillStyle = "#3A3345"; x.fillRect(100, 215 + i * 110, 200, 14); x.fillStyle = "#8E929B"; x.fillRect(100, 240 + i * 110, 140, 10); } }, 360, 720, .45), [0, 0, .055]); g.add(scr);
      g.rotation.set(.15, .2, .25); return { g, body: [scr, body], loose: [], pieces: 10 }; },
    burst(c){ c.spawn(() => PIECE.glass(1.1), 14); c.sparks([0x9FD3EE, 0xffffff], 22); } },
  { id: "clock", name: "ALARM CLOCK", tier: "basic", score: 150, snd(){ SFX.ring(.8); SFX.metal(); },
    make(){ const g = new T.Group(), red = M.metal(0xE2443B, { roughness: .3, metalness: .5 }), steel = M.metal(0xC8CCD4, { roughness: .25 });
      const geo = new T.CylinderGeometry(.6, .6, .34, 36, 2); geo.rotateX(Math.PI / 2); const body = mesh(geo, red); g.add(body);
      const face = mesh(new T.CircleGeometry(.54, 36), new T.MeshStandardMaterial({ map: canvasTex(256, 256, (x) => { x.fillStyle = "#FBFAF6"; x.beginPath(); x.arc(128, 128, 128, 0, 7); x.fill(); x.fillStyle = "#3A3345"; x.font = `700 30px ${MONO}`; x.textAlign = "center"; for (let i = 1; i <= 12; i++){ const a = i / 12 * 6.283 - 1.571; x.fillText(i, 128 + Math.cos(a) * 96, 138 + Math.sin(a) * 96); } x.lineWidth = 10; x.lineCap = "round"; x.beginPath(); x.moveTo(128, 128); x.lineTo(128, 60); x.moveTo(128, 128); x.lineTo(180, 150); x.stroke(); }), roughness: .4 }), [0, 0, .175]); g.add(face);
      const bells = [-1, 1].map(s => { const b = mesh(new T.SphereGeometry(.26, 20, 12, 0, 6.283, 0, 1.6), steel, [s * .36, .62, 0], [0, 0, s * -.45]); g.add(b); return b; });
      const legs = [-1, 1].map(s => { const l = mesh(new T.CylinderGeometry(.04, .03, .22, 8), steel, [s * .34, -.64, 0], [0, 0, s * .4]); g.add(l); return l; });
      return { g, body: [body, face], loose: [...bells, ...legs], pieces: 9 }; },
    burst(c){ c.spawn(() => PIECE.gear(1), 7); c.spawn(() => PIECE.spring(1), 3); c.sparks([0xFFD45E, 0xffffff], 18); } },
  { id: "laptop", name: "LAPTOP", tier: "normal", score: 200, snd(){ SFX.glassBreak(); for (let i = 0; i < 5; i++) setTimeout(() => SFX.key(), i * 40); },
    make(){ const g = new T.Group(), shell = M.metal(0xB8BDC6, { roughness: .35 }), capM = M.plastic(0x2A2830, { roughness: .5 });
      const base = mesh(rboxGeo(2.0, .1, 1.35, .05), shell); g.add(base); const loose = [];
      for (let r = 0; r < 4; r++) for (let c = 0; c < 11; c++){ const k = mesh(shared("lcapG", () => rboxGeo(.13, .05, .13, .02, 2)), capM, [-.75 + c * .15, .075, -.48 + r * .15]); g.add(k); loose.push(k); }
      const lid = new T.Group(); lid.position.set(0, .05, -.67); lid.rotation.x = -1.85; g.add(lid);
      const lidM = mesh(rboxGeo(2.0, .07, 1.3, .04), shell, [0, 0, .65]); lid.add(lidM);
      const scr = mesh(new T.PlaneGeometry(1.82, 1.14, 8, 6), screenMat("laptop", (x, w, h) => { x.fillStyle = "#1B2638"; x.fillRect(0, 0, w, h); x.fillStyle = "#E2443B"; rrect(x, 70, 70, 372, 170, 14); x.fill(); x.fillStyle = "#fff"; x.font = `800 40px ${MONO}`; x.textAlign = "center"; x.fillText("FATAL ERROR", w / 2, 140); x.font = `600 22px ${MONO}`; x.fillText("저장 안 한 과제 100%", w / 2, 186); }), [0, -.04, .65], [Math.PI / 2, 0, 0]); lid.add(scr);
      g.rotation.set(.55, .25, 0); return { g, body: [base, lidM, scr], loose, pieces: 7 }; },
    burst(c){ c.spawn(() => PIECE.glass(1.2), 12); c.spawn(() => PIECE.pcb(1), 3); c.sparks([0x9FD3EE, 0xffffff, 0xFFD45E], 26); } },
  { id: "printer", name: "PRINTER", tier: "normal", score: 200, snd(){ SFX.plasticBreak(); SFX.thump(.6); setTimeout(() => SFX.tear(), 80); },
    make(){ const g = new T.Group(), shell = M.plastic(0xEDEAE2, { roughness: .45 }), dark = M.plastic(0x3A3C44, { roughness: .5 });
      const body = mesh(rboxGeo(1.9, .8, 1.3, .12), shell); g.add(body);
      const top = mesh(rboxGeo(1.6, .12, .9, .05), dark, [0, .45, -.1]); g.add(top);
      const tray = mesh(new T.BoxGeometry(1.2, .04, .5), dark, [0, -.1, .8], [.15, 0, 0]); g.add(tray);
      const sheet = mesh(new T.PlaneGeometry(1.0, 1.1, 4, 4), M.paper(TEX.doc("report", 5)), [0, .72, -.35], [-.35, 0, 0]); g.add(sheet);
      const panel = mesh(new T.PlaneGeometry(.5, .2), screenMat("printer", (x, w, h) => { x.fillStyle = "#1B2638"; x.fillRect(0, 0, w, h); x.fillStyle = "#BDF162"; x.font = `700 40px ${MONO}`; x.fillText("PAPER JAM", 20, 80); }, 320, 128, .6), [.55, .2, .66]); g.add(panel);
      g.rotation.set(.35, -.3, 0); return { g, body: [body, top], loose: [tray, sheet, panel], pieces: 10 }; },
    burst(c){ c.spawn(() => PIECE.paper(1.1), 12, { flutter: true }); c.spawn(() => PIECE.gear(1), 3); c.spawn(() => PIECE.pcb(1), 2); c.sparks([0xEDEAE2, 0x3A3C44], 16); } },
  { id: "mug", name: "COFFEE MUG", tier: "normal", score: 200, snd(){ SFX.ceramic(); },
    make(){ const g = new T.Group(), cer = M.ceramic(0xF4A6B8); const pts = []; for (let i = 0; i <= 10; i++){ const y = -.55 + i * .11; pts.push(new T.Vector2(.5 + Math.sin(i / 10 * Math.PI) * .03, y)); } pts.push(new T.Vector2(.44, .55), new T.Vector2(.44, -.45));
      const body = mesh(new T.LatheGeometry(pts, 40), cer); g.add(body);
      const handle = mesh(new T.TorusGeometry(.26, .07, 12, 24, Math.PI * 1.2), cer, [.52, 0, 0], [0, 0, -Math.PI * .6]); g.add(handle);
      const coffee = mesh(new T.CircleGeometry(.44, 32), new T.MeshStandardMaterial({ color: 0x4A2A18, roughness: .1 }), [0, .42, 0], [-Math.PI / 2, 0, 0]); g.add(coffee);
      const logo = mesh(new T.PlaneGeometry(.5, .3), new T.MeshStandardMaterial({ map: canvasTex(256, 150, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = "#3A3345"; x.font = `52px "OkDanDan",sans-serif`; x.textAlign = "center"; x.fillText("MONDAY", w / 2, 92); }), transparent: true }), [0, 0, .515]); g.add(logo);
      g.rotation.set(.35, -.4, 0); return { g, body: [body, handle], loose: [logo], pieces: 12 }; },
    burst(c){ c.spawn(() => PIECE.ceramic(0xF4A6B8, 1.2), 12); c.spawn(() => PIECE.coffee(1), 16, { up: 1.5 }); c.sparks([0x5A3420, 0xF4A6B8, 0xffffff], 22); } },
  { id: "box", name: "DELIVERY BOX", tier: "normal", score: 250, snd(){ SFX.thump(.7); SFX.crumple(); setTimeout(() => SFX.blocks(), 60); },
    make(){ const g = new T.Group(); const side = canvasTex(512, 420, (x, w, h) => { x.fillStyle = "#C99A62"; x.fillRect(0, 0, w, h); x.globalAlpha = .2; x.globalCompositeOperation = "multiply"; x.drawImage(Kit.noiseCanvas(256, 30, 3, 2, 1.4), 0, 0, w, h); x.globalAlpha = 1; x.globalCompositeOperation = "source-over";
        x.fillStyle = "rgba(70,40,20,.75)"; x.font = `700 40px ${MONO}`; x.fillText("FRAGILE ↑↑", 36, 70); x.fillStyle = "#F7F4EA"; x.fillRect(300, 250, 170, 120); x.fillStyle = "#222"; for (let i = 0; i < 28; i++) x.fillRect(312 + i * 5, 290, i % 3 ? 2 : 3, 60); x.fillStyle = "#E2443B"; x.font = `700 22px ${MONO}`; x.fillText("SHRED IT! EXPRESS", 36, h - 40); });
      const top = canvasTex(512, 512, (x, w, h) => { x.fillStyle = "#C99A62"; x.fillRect(0, 0, w, h); x.fillStyle = "rgba(236,212,160,.9)"; x.fillRect(w / 2 - 50, 0, 100, h); });
      const ms = [side, side, top, top, side, side].map(t => new T.MeshStandardMaterial({ map: t, roughness: .92 }));
      const body = mesh(new T.BoxGeometry(1.5, 1.1, 1.1, 4, 3, 3), ms); g.add(body);
      g.rotation.set(.35, .55, 0); return { g, body: [body], loose: [], pieces: 12 }; },
    burst(c){ c.spawn(() => PIECE.chip(0xB8875A, 1.2), 10); c.spawn(() => PIECE.peanut(1), 18); c.spawn(() => PIECE.duck(1), 1, { up: 2 }); c.sparks([0xC99A62, 0x9C7144], 18); } },
  { id: "monitor", name: "MONITOR", tier: "high", score: 300, snd(){ SFX.glassBreak(); SFX.thump(.9); setTimeout(() => SFX.crack(), 90); },
    make(){ const g = new T.Group(), dark = M.plastic(0x2A2830, { roughness: .4 });
      const bezel = mesh(rboxGeo(2.4, 1.5, .12, .06), dark); g.add(bezel);
      const scr = mesh(new T.PlaneGeometry(2.24, 1.34, 10, 6), screenMat("mon", (x, w, h) => { const gr = x.createLinearGradient(0, 0, w, h); gr.addColorStop(0, "#4F8BFF"); gr.addColorStop(1, "#9FD3EE"); x.fillStyle = gr; x.fillRect(0, 0, w, h); x.fillStyle = "rgba(255,255,255,.92)"; rrect(x, 60, 50, w - 120, h - 100, 16); x.fill(); x.fillStyle = "#3A3345"; x.font = `800 34px ${MONO}`; x.fillText("REPORT_final_final2.docx", 90, 110); x.fillStyle = "rgba(58,51,69,.5)"; for (let i = 0; i < 6; i++) x.fillRect(90, 140 + i * 22, 260 + Math.random() * 60, 8); }), [0, 0, .065]); g.add(scr);
      const neck = mesh(new T.BoxGeometry(.18, .55, .1), dark, [0, -.98, -.04]); g.add(neck);
      const foot = mesh(rboxGeo(.9, .06, .5, .03), dark, [0, -1.25, .05]); g.add(foot);
      g.rotation.set(.12, -.25, 0); return { g, body: [scr, bezel], loose: [neck, foot], pieces: 10 }; },
    burst(c){ c.spawn(() => PIECE.glass(1.4), 18); c.spawn(() => PIECE.pcb(1.2), 3); c.spawn(() => PIECE.spring(1), 2); c.sparks([0x9FD3EE, 0x4F8BFF, 0xffffff], 30); } },
  { id: "textbook", name: "THICK TEXTBOOK", tier: "high", score: 300, snd(){ SFX.thump(1); for (let i = 0; i < 4; i++) setTimeout(() => SFX.paperRip(rand(.8, 1.4)), 60 + i * 50); },
    make(){ const g = new T.Group();
      const cover = canvasTex(400, 520, (x, w, h) => { x.fillStyle = "#6A4FB5"; x.fillRect(0, 0, w, h); x.fillStyle = "#BDF162"; x.fillRect(0, 60, w, 14); x.fillStyle = "#fff"; x.font = `800 44px ${MONO}`; x.fillText("MAJOR", 30, 150); x.fillText("TEXTBOOK", 30, 200); x.font = `600 22px ${MONO}`; x.fillText("3rd Edition · 1,284 p.", 30, 240); x.fillStyle = "#FFD45E"; x.beginPath(); x.arc(w - 90, h - 110, 56, 0, 7); x.fill(); x.fillStyle = "#3A3345"; x.font = `800 22px ${MONO}`; x.textAlign = "center"; x.fillText("시험", w - 90, h - 104); });
      const pagesT = canvasTex(256, 64, (x, w, h) => { x.fillStyle = "#FBF7EC"; x.fillRect(0, 0, w, h); x.strokeStyle = "rgba(120,100,80,.25)"; for (let y = 0; y < h; y += 3){ x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke(); } });
      const cm = new T.MeshStandardMaterial({ map: cover, roughness: .55 }), pm = new T.MeshStandardMaterial({ map: pagesT, roughness: .9 }), sp = new T.MeshStandardMaterial({ color: 0x4E3A8A, roughness: .5 });
      const body = mesh(new T.BoxGeometry(1.4, 1.8, .55, 3, 4, 2), [pm, sp, pm, pm, cm, cm]); body.userData.fracMat = cm; g.add(body);
      g.rotation.set(.2, -.45, .1); return { g, body: [body], loose: [], pieces: 9 }; },
    burst(c){ c.spawn(() => PIECE.page(1.2), 22, { flutter: true }); c.sparks([0xFBF7EC, 0x6A4FB5], 16); } },
  { id: "homework", name: "HOMEWORK STACK", tier: "high", score: 350, snd(){ SFX.tear(); SFX.crumple(); for (let i = 0; i < 5; i++) setTimeout(() => SFX.paperRip(rand(.7, 1.5)), i * 45); },
    make(){ const g = new T.Group(), body = [];
      for (let i = 0; i < 6; i++){ const m = mesh(new T.BoxGeometry(1.35, .05, 1.8, 3, 1, 3), [0, 1, 2, 3, 4, 5].map(k => k === 2 ? M.paper(TEX.doc(i % 2 ? "report" : "memo", i + 1)) : new T.MeshStandardMaterial({ color: 0xFBF7EC, roughness: .95 })), [rand(-.06, .06), i * .055, rand(-.05, .05)], [0, rand(-.12, .12), 0]); g.add(m); body.push(m); }
      const clip = mesh(new T.BoxGeometry(.4, .4, .08), M.metal(0x2A2830, { roughness: .3 }), [0, .15, -.92]); g.add(clip);
      const tag = mesh(new T.PlaneGeometry(.9, .3), new T.MeshStandardMaterial({ map: canvasTex(256, 86, (x, w, h) => { x.fillStyle = "#FFD45E"; x.fillRect(0, 0, w, h); x.fillStyle = "#E2443B"; x.font = `800 34px ${MONO}`; x.textAlign = "center"; x.fillText("DUE TODAY", w / 2, 58); }), roughness: .8 }), [0, .34, .2], [-Math.PI / 2, 0, .12]); g.add(tag);
      g.rotation.set(1.0, .2, .15); return { g, body: body.slice(0, 2), loose: [...body.slice(2), clip, tag], pieces: 6 }; },
    burst(c){ c.spawn(() => PIECE.paper(1.3), 26, { flutter: true, radial: true }); c.sparks([0xffffff, 0xFFE98A], 20); } },
  { id: "trophy", name: "GOLDEN TROPHY", tier: "rare", score: 500, snd(){ SFX.gold(); SFX.metal(); },
    make(){ const g = new T.Group(), gold = M.metal(0xF2C14E, { roughness: .16, envMapIntensity: 1.7 }), dark = M.plastic(0x2A2830, { roughness: .3 });
      const pts = []; for (let i = 0; i <= 14; i++){ const t = i / 14; pts.push(new T.Vector2(.08 + Math.pow(t, 1.6) * .55, -.2 + t * .9)); }
      const cup = mesh(new T.LatheGeometry(pts, 36), gold, [0, .25, 0]); g.add(cup);
      const handles = [-1, 1].map(s => { const h = mesh(new T.TorusGeometry(.2, .045, 10, 20, Math.PI * 1.2), gold, [s * .58, .62, 0], [0, 0, s > 0 ? -Math.PI * .6 : Math.PI * .4]); g.add(h); return h; });
      const stem = mesh(new T.CylinderGeometry(.07, .12, .4, 16), gold, [0, -.1, 0]); g.add(stem);
      const base = mesh(rboxGeo(.8, .3, .5, .05), dark, [0, -.42, 0]); g.add(base);
      const plate = mesh(new T.PlaneGeometry(.56, .16), goldM(), [0, -.42, .26]); g.add(plate);
      const star = (() => { const s = new T.Shape(); for (let i = 0; i < 10; i++){ const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? .07 : .16; i ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } return mesh(new T.ExtrudeGeometry(s, { depth: .04, bevelEnabled: false }), gold, [0, 1.25, 0]); })(); g.add(star);
      g.rotation.set(.12, .3, 0); return { g, body: [cup], loose: [...handles, stem, base, plate, star], pieces: 12, gold: true }; },
    burst(c){ c.spawn(() => PIECE.gold(1.3), 22); c.sparks([0xFFE58A, 0xFFD45E, 0xffffff], 60, true); } }
];
const TIER_W = { basic: .4, normal: .32, high: .245, rare: .035 }; // 등장 확률

/* ---------- 썸네일 (시작 화면) ---------- */
function normalize(g, target){ g.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(g), r = bb.getSize(new T.Vector3()).length() / 2, c = bb.getCenter(new T.Vector3()); return { s: target / r, c }; }
function thumb(def){
  return Kit.snapshot((sc, c) => { Kit.lights(sc, { keyPos: [3, 6, 5], shadowBox: 3 }); const it = def.make(); const wrap = new T.Group(); wrap.add(it.g); sc.add(wrap);
    const { s, c: ctr } = normalize(wrap, 1); wrap.scale.setScalar(s); wrap.position.copy(ctr).multiplyScalar(-s);
    c.fov = 26; c.aspect = 16 / 11; c.updateProjectionMatrix(); c.position.set(0, .4, 4.6); c.lookAt(0, 0, 0); }, 256, 176);
}

/* ======================================================================
   Pieces — 파괴된 조각 물리 (fracture 조각은 고유 지오메트리라 정리 시 해제, 공유 조각은 해제하지 않음)
   ====================================================================== */
const Pieces = {
  list: [], MAX: 560, push: null, // push: WEBCAM 타격 방향 (조각이 손이 휘두른 쪽으로 튕겨 나감)
  add(m, v, w, o = {}){
    if (this.list.length >= this.MAX){ const old = this.list.shift(); this.kill(old); }
    if (this.push) v.addScaledVector(this.push, rand(.55, 1.25));
    scene.add(m); this.list.push({ m, v, w, t: 0, life: o.life ?? rand(1.4, 2.2), own: !!o.own, flutter: !!o.flutter, s0: m.scale.clone(), ph: rand(0, 6) });
  },
  kill(p){ scene.remove(p.m); if (p.own){ p.m.geometry && p.m.geometry.dispose(); const ms = Array.isArray(p.m.material) ? p.m.material : [p.m.material]; ms.forEach(x => x && x.dispose && x.dispose()); } },
  step(dt){
    const q = new T.Quaternion(), ax = new T.Vector3();
    for (const p of this.list){
      p.t += dt;
      if (p.flutter){ p.v.y -= 3.2 * dt; p.v.multiplyScalar(Math.exp(-dt * 1.6)); p.m.position.x += Math.sin(p.t * 5 + p.ph) * dt * .9; }
      else p.v.y -= 13 * dt;
      p.m.position.addScaledVector(p.v, dt);
      const wl = p.w.length(); if (wl > 1e-3){ ax.copy(p.w).divideScalar(wl); q.setFromAxisAngle(ax, wl * dt); p.m.quaternion.premultiply(q); }
      if (p.t > p.life - .35){ const k = Math.max(.001, (p.life - p.t) / .35); p.m.scale.copy(p.s0).multiplyScalar(k); }
    }
    this.list = this.list.filter(p => { if (p.t < p.life && p.m.position.y > -V.halfH - 4) return true; this.kill(p); return false; });
  },
  clear(){ this.list.forEach(p => this.kill(p)); this.list = []; }
};
const sparks = new Kit.Sparks(scene, 2200, { size: .115, opacity: 1 });
const goldSparks = new Kit.Sparks(scene, 500, { size: .2, opacity: 1, additive: true });

/* ======================================================================
   Score — 점수 · 콤보 · 특수 효과 · BEST
   ====================================================================== */
const Score = {
  score: 0, combo: 0, maxCombo: 0, count: 0, miss: 0, frenzy: 0, best: 0,
  mult(){ return this.combo >= 10 ? 5 : this.combo >= 5 ? 3 : this.combo >= 3 ? 2 : 1; },
  reset(){ Object.assign(this, { score: 0, combo: 0, maxCombo: 0, count: 0, miss: 0, frenzy: 0 }); },
  loadBest(){ try { this.best = +localStorage.getItem("crushit-best") || 0; } catch (e) { this.best = 0; } },
  saveBest(){ if (this.score > this.best){ this.best = this.score; try { localStorage.setItem("crushit-best", this.best); } catch (e) {} return true; } return false; }
};
Score.loadBest();

/* ======================================================================
   게임 상태 · 낙하 오브젝트
   ====================================================================== */
const G = { mode: "normal", phase: "title", time: 60, clock: 0, spawnT: 0, live: [], shake: 0 };
const TOTAL = 60;
const SIZE = 1.5; // 물건 크기 배율 (기존 대비)
// 커진 물건이 화면 밖으로 잘리지 않고, 막 떨어지기 시작한 물건과 겹치지 않는 x 위치
function spawnX(r){
  const lim = Math.max(.5, V.halfW - r * .95), recent = G.live.filter(o => o.alive && o.wrap.position.y > V.halfH - 5.5);
  let best = rand(-lim, lim), bestD = -1;
  for (let i = 0; i < 8; i++){ const x = rand(-lim, lim), d = recent.reduce((m, o) => Math.min(m, Math.abs(o.wrap.position.x - x) - o.r), 99); if (d > bestD){ bestD = d; best = x; } }
  return best;
}
function pickDef(){
  const w = { ...TIER_W }; if (Score.frenzy > 0) w.rare *= 2.2;
  let r = Math.random() * Object.values(w).reduce((a, b) => a + b, 0), tier = "basic";
  for (const [k, v] of Object.entries(w)){ if ((r -= v) <= 0){ tier = k; break; } }
  const list = OBJECTS.filter(o => o.tier === tier); return list[(Math.random() * list.length) | 0];
}
function spawn(){
  const def = pickDef(), it = def.make(), wrap = new T.Group(); wrap.add(it.g); scene.add(wrap);
  const target = (def.tier === "rare" ? .78 : def.tier === "high" ? 1.02 : .92) * SIZE * rand(.94, 1.06); // 기존 대비 1.5배
  const { s, c } = normalize(wrap, target); it.g.position.copy(c).multiplyScalar(-1); wrap.scale.setScalar(s);
  const k = clamp((TOTAL - G.time) / TOTAL, 0, 1), sp = lerp(1.7, 4.4, k) * rand(.85, 1.15) * (def.tier === "rare" ? 1.25 : 1);
  const x = spawnX(target);
  wrap.position.set(x, V.halfH + target * 1.15, rand(-.6, .6));
  const o = { def, it, wrap, r: target, v: new T.Vector3(rand(-.35, .35), -sp, 0), w: new T.Vector3(rand(-.45, .45), rand(-.7, .7), rand(-1.1, 1.1)), alive: true, t: 0 };
  if (def.tier === "rare"){ o.halo = new T.Sprite(new T.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .8 })); o.halo.scale.setScalar(target * 3.4); wrap.add(o.halo); o.halo.scale.divideScalar(s); }
  G.live.push(o);
}
const haloTex = (() => { const [c, x] = Kit.canvas(128, 128); const g = x.createRadialGradient(64, 64, 6, 64, 64, 64); g.addColorStop(0, "rgba(255,226,120,.9)"); g.addColorStop(.5, "rgba(255,212,94,.3)"); g.addColorStop(1, "rgba(255,212,94,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
const vTmp = new T.Vector3();
function toScreen(v){ const p = vTmp.copy(v).project(cam); return [(p.x + 1) / 2 * stage.clientWidth, (1 - p.y) / 2 * stage.clientHeight]; }
function screenRadius(o){ return o.r / (2 * V.halfH) * stage.clientHeight * 1.05; }

/* ---------- 파괴 ---------- */
function crush(o, hit, crit, multi = 1, opt = {}){ // opt: { dir(화면 기준 타격 방향), power 0~1, label } — WEBCAM 손 타격용
  if (!o.alive) return; o.alive = false;
  const power = opt.power || 0; Pieces.push = opt.dir ? new T.Vector3(opt.dir.x, opt.dir.y, .15).normalize().multiplyScalar(4 + power * 7) : null;
  const def = o.def, scaleK = o.wrap.scale.x, ctr = o.wrap.position.clone(); hit = hit || ctr;
  o.wrap.updateMatrixWorld(true);
  // 1) 본체: 실제 3D 조각으로 깨짐
  o.it.body.forEach(m => { const keep = m.material; if (m.userData.fracMat) m.material = m.userData.fracMat; const ps = Kit.fracture(m, hit, o.it.pieces || 9); m.material = keep; ps.forEach(p => { const d = p.position.clone().sub(hit); d.z = Math.abs(d.z) + .3; d.normalize(); const sp = rand(3.6, 8.4);
    Pieces.add(p, new T.Vector3(d.x * sp + rand(-1, 1), d.y * sp + rand(1.5, 4), d.z * sp * .6), new T.Vector3(rand(-9, 9), rand(-9, 9), rand(-9, 9)), { own: true }); }); });
  // 2) 부품: 떨어져 나감 (키캡 · 받침 · 손잡이 …)
  o.it.loose.forEach(m => { const pm = new T.Mesh(m.geometry, m.material); m.updateWorldMatrix(true, false); m.matrixWorld.decompose(pm.position, pm.quaternion, pm.scale); const d = pm.position.clone().sub(hit).normalize(), sp = rand(3, 8);
    Pieces.add(pm, new T.Vector3(d.x * sp + rand(-1.5, 1.5), Math.abs(d.y) * sp * .6 + rand(2, 5.5), rand(.5, 3)), new T.Vector3(rand(-12, 12), rand(-12, 12), rand(-12, 12)), { life: rand(1.4, 2.2) }); });
  scene.remove(o.wrap);
  // 3) 물건별 추가 연출
  const ctx = {
    spawn(make, n, opt = {}){ for (let i = 0; i < n; i++){ const m = make(); m.scale.multiplyScalar(scaleK * 1.4); m.position.copy(ctr).add(vTmp.set(rand(-.3, .3), rand(-.3, .3), rand(0, .3)).multiplyScalar(o.r)); m.rotation.set(rand(0, 6), rand(0, 6), rand(0, 6));
      const a = opt.radial ? i / n * Math.PI * 2 : rand(0, Math.PI * 2), sp = opt.flutter ? rand(2.8, 6) : rand(3.6, 9.5);
      Pieces.add(m, new T.Vector3(Math.cos(a) * sp, Math.abs(Math.sin(a)) * sp * .7 + rand(1.5, 4) + (opt.up || 0), rand(.5, 3)), new T.Vector3(rand(-14, 14), rand(-14, 14), rand(-14, 14)), { flutter: opt.flutter, life: opt.flutter ? rand(2, 3) : rand(1.3, 2) }); } },
    sparks(cols, n, gold){ (gold ? goldSparks : sparks).burst(ctr, Math.round(n * 1.3 * (crit ? 1.6 : 1) * (1 + power * .6)), { color: cols, min: 2.4, max: gold ? 8 : 7.5, g: gold ? 3 : 8, life: gold ? 1.4 : 1, up: 2, dir: Pieces.push ? Pieces.push.clone().normalize().multiplyScalar(.8) : undefined }); }
  };
  def.burst(ctx); def.snd();
  // 4) 점수 · 콤보
  Score.combo++; Score.count++; Score.maxCombo = Math.max(Score.maxCombo, Score.combo);
  const m = Score.mult(), f = Score.frenzy > 0 ? 2 : 1, c = crit ? 2 : 1, pts = def.score * m * f * c;
  Score.score += pts;
  const [sx, sy] = toScreen(ctr);
  pop(sx, sy - 10, "+" + pts.toLocaleString(), def.tier === "rare" ? "gold" : "");
  if (opt.label) pop(sx, sy - 52, opt.label, "hit p" + Math.round(power * 2)); // WEBCAM: 타격 세기 피드백 (HIT · SMASH! · POWER SMASH!!)
  if (crit){ pop(sx, sy + 26, multi >= 3 ? `CRITICAL HIT · ${multi} IN 1` : "CRITICAL HIT", "crit"); SFX.crit(); }
  Pieces.push = null;
  G.shake = Math.min(1, G.shake + (crit ? .55 : .3) + (def.tier === "high" ? .15 : 0) + power * .35);
  if (def.tier === "rare"){ big("GOLDEN BONUS", "goldb"); flash(.5, true); }
  else flash(crit ? .16 : .08);
  milestone(Score.combo);
  UI.bump("#stScore"); UI.combo(true);
}
// 콤보 단계 특수 효과
function milestone(n){
  if (n === 3){ big("NICE!", "nice"); SFX.combo(6); }
  else if (n === 5){ big("GREAT!", "great"); SFX.combo(10); }
  else if (n === 10){ big("AMAZING!", "amazing"); SFX.combo(16); SFX.chain(); }
  else if (n >= 15 && n % 5 === 0 && n % 20){ big("UNSTOPPABLE!", "unstop"); SFX.combo(20); SFX.chain(); }
  if (n > 0 && n % 20 === 0) startFrenzy();
  else if (n >= 3) SFX.combo(Math.min(n, 20));
}
function startFrenzy(){ Score.frenzy = 6; big("FRENZY MODE", "frenzy"); SFX.frenzy(); stage.classList.add("frenzy"); $("#frenzyTag").hidden = false; }
function missObj(o){
  o.alive = false; scene.remove(o.wrap); Kit.dispose(o.wrap); Score.miss++;
  const had = Score.combo; Score.combo = 0; UI.combo(false);
  const [sx] = toScreen(o.wrap.position); pop(clamp(sx, 60, stage.clientWidth - 60), stage.clientHeight - 60, had >= 3 ? `MISS · COMBO ${had} 끊김` : "MISS", "miss");
  const f = document.createElement("i"); f.className = "miss-flash"; fxEl.appendChild(f); setTimeout(() => f.remove(), 460); SFX.miss();
}

/* ---------- 팝업 · 플래시 ---------- */
function pop(x, y, txt, cls = ""){ const el = document.createElement("b"); el.className = "pop " + cls; el.textContent = txt; el.style.left = x + "px"; el.style.top = y + "px"; fxEl.appendChild(el); setTimeout(() => el.remove(), 1100); }
let bigT = 0, bigLast = {};
function big(txt, cls){ const now = performance.now(); if (now - (bigLast[txt] || 0) < 900) return; bigLast[txt] = now; const el = document.createElement("b"); el.className = "pop big " + cls; el.textContent = txt; el.style.left = "50%"; el.style.top = (now - bigT < 700 ? 58 : 42) + "%"; bigT = now; fxEl.appendChild(el); setTimeout(() => el.remove(), 1250); }
function flash(a, gold){ const el = document.createElement("i"); el.className = "flash" + (gold ? " gold" : ""); el.style.setProperty("--a", a); fxEl.appendChild(el); setTimeout(() => el.remove(), 420); }

/* ======================================================================
   UI
   ====================================================================== */
const UI = (() => {
  const objsEl = $("#objs"), comboEl = $("#combo"), toastEl = $("#toast");
  const TIER_LABEL = { basic: "t-basic", normal: "t-normal", high: "t-high", rare: "t-rare" };
  OBJECTS.forEach(d => { const el = document.createElement("div"); el.className = "obj " + TIER_LABEL[d.tier]; el.innerHTML = `<img alt="" src="${thumb(d)}"><b>${d.name}</b><span>${d.score} PTS</span>`; objsEl.appendChild(el); });
  const sndBtn = $("#sndBtn"), paintSnd = () => { sndBtn.setAttribute("aria-pressed", SFX.on); sndBtn.querySelector("b").textContent = SFX.on ? "ON" : "OFF"; }; paintSnd();
  sndBtn.addEventListener("click", () => { SFX.unlock(); SFX.set(!SFX.on); paintSnd(); });
  let prev = {};
  return {
    bump(sel){ const e = $(sel); e.classList.remove("bump"); void e.offsetWidth; e.classList.add("bump"); },
    combo(up){ if (up){ comboEl.classList.remove("bump"); void comboEl.offsetWidth; comboEl.classList.add("bump"); } },
    toast(m){ toastEl.textContent = m; toastEl.classList.add("on"); clearTimeout(this._t); this._t = setTimeout(() => toastEl.classList.remove("on"), 2400); },
    update(){
      const sc = Score.score.toLocaleString(); if (prev.sc !== sc){ $("#sScore").textContent = sc; prev.sc = sc; }
      const t = Math.ceil(G.time); if (prev.t !== t){ $("#sTime").textContent = t; $("#stTime").classList.toggle("warn", t <= 10 && G.phase === "play"); prev.t = t; }
      $("#timeFill").style.width = (G.time / TOTAL * 100) + "%";
      const best = Math.max(Score.best, Score.score).toLocaleString(); if (prev.b !== best){ $("#sBest").textContent = best; $("#startBest").textContent = best; prev.b = best; }
      const m = Score.mult(); comboEl.classList.toggle("on", Score.combo >= 1 && (G.phase === "play" || G.phase === "paused"));
      if (prev.c !== Score.combo){ $("#comboN").textContent = Score.combo; $("#comboM").textContent = "x" + m; comboEl.className = "combo" + (Score.combo >= 1 && (G.phase === "play" || G.phase === "paused") ? " on" : "") + (m > 1 ? " m" + m : "") + (comboEl.classList.contains("bump") ? " bump" : ""); prev.c = Score.combo; }
      if (Score.frenzy > 0) $("#frenzyBar").style.transform = `scaleX(${Score.frenzy / 6})`;
    }
  };
})();

/* ======================================================================
   입력 — 클릭(레이캐스트로 정확히) · 드래그(궤적이 지나간 물건 모두)
   ====================================================================== */
const Input = (() => {
  const trailCv = $("#trail"), tx = trailCv.getContext("2d"), cur = $("#cur"), boom = cur.querySelector(".boom");
  let down = false, last = null, trail = [], swipeHits = 0, swipeT = 0;
  const local = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function hitAt(x, y){ const W = stage.clientWidth, H = stage.clientHeight; const list = G.live.filter(o => o.alive).map(o => o.wrap); const h = Kit.pick(cam, x, y, W, H, list, true); if (!h) return null; let w = h.object; while (w && !list.includes(w)) w = w.parent; return w ? { o: G.live.find(q => q.wrap === w), p: h.point } : null; }
  function segHits(a, b){ // 드래그 구간이 지나간 물건 (화면 거리 기준)
    const out = [];
    for (const o of G.live){ if (!o.alive) continue; const [cx, cy] = toScreen(o.wrap.position), r = screenRadius(o) * .8;
      const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = clamp(((cx - a[0]) * dx + (cy - a[1]) * dy) / L2, 0, 1), px = a[0] + dx * t, py = a[1] + dy * t;
      if (Math.hypot(cx - px, cy - py) < r) out.push(o); }
    return out;
  }
  const playing = () => G.phase === "play" && G.mode === "normal"; // 마우스는 NORMAL MODE에서만
  stage.addEventListener("pointerdown", e => {
    if (!playing() || e.button > 0) return; SFX.unlock(); e.preventDefault();
    const [x, y] = local(e); down = true; last = [x, y]; trail = [{ x, y, t: 0 }]; swipeHits = 0; swipeT = 0; cur.classList.add("down");
    boom.classList.remove("go"); void boom.offsetWidth; boom.classList.add("go");
    const h = hitAt(x, y);
    if (h){ crush(h.o, h.p, Math.random() < .12); swipeHits++; } else SFX.whiff();
    try { stage.setPointerCapture(e.pointerId); } catch (err) {}
  });
  stage.addEventListener("pointermove", e => {
    const [x, y] = local(e); cur.style.transform = `translate(${x}px,${y}px)`;
    if (!down || !playing()) return;
    const hits = segHits(last, [x, y]);
    hits.forEach(o => { swipeHits++; crush(o, null, swipeHits >= 3 || Math.random() < .08, swipeHits); });
    if (hits.length) SFX.swing();
    trail.push({ x, y, t: 0 }); last = [x, y];
  });
  const up = () => { down = false; cur.classList.remove("down"); };
  stage.addEventListener("pointerup", up); stage.addEventListener("pointercancel", up); stage.addEventListener("pointerleave", up);
  function sizeT(){ trailCv.width = stage.clientWidth; trailCv.height = stage.clientHeight; }
  function draw(dt){
    trail.forEach(p => p.t += dt); trail = trail.filter(p => p.t < .3);
    tx.clearRect(0, 0, trailCv.width, trailCv.height);
    if (trail.length < 2) return;
    tx.lineCap = "round"; tx.lineJoin = "round";
    for (let i = 1; i < trail.length; i++){ const a = trail[i - 1], b = trail[i], k = 1 - b.t / .3, w = 4 + 14 * k * (i / trail.length);
      tx.strokeStyle = `rgba(58,51,69,${.85 * k})`; tx.lineWidth = w + 5; tx.beginPath(); tx.moveTo(a.x, a.y); tx.lineTo(b.x, b.y); tx.stroke();
      tx.strokeStyle = `rgba(189,241,98,${k})`; tx.lineWidth = w; tx.beginPath(); tx.moveTo(a.x, a.y); tx.lineTo(b.x, b.y); tx.stroke(); }
  }
  return { draw, sizeT, reset(){ down = false; trail = []; tx.clearRect(0, 0, trailCv.width, trailCv.height); } };
})();
function sizeTrail(){ try { Input.sizeT(); } catch (e) {} }

/* ======================================================================
   흐름 — START → 3·2·1 → PLAY(60초) ⇄ PAUSE → GAME OVER
   ====================================================================== */
const show = (s, on) => $(s).hidden = !on;
function clearField(){ G.live.forEach(o => scene.remove(o.wrap)); G.live = []; Pieces.clear(); Input.reset(); fxEl.querySelectorAll(".pop,.flash,.miss-flash").forEach(e => e.remove()); }
function toTitle(){ window.CRUSH_CAM && CRUSH_CAM.exit(); ["#pauseBox", "#endBox", "#countBox", "#reliefBox"].forEach(s => show(s, false)); clearField(); Score.reset(); G.time = TOTAL; G.phase = "title"; endFrenzy(); stage.classList.remove("playing"); $("#pauseBtn").disabled = true; show("#startBox", true); }
function countdown(){
  ["#startBox", "#pauseBox", "#endBox", "#reliefBox"].forEach(s => show(s, false)); clearField(); Score.reset(); G.time = TOTAL; G.spawnT = .3; endFrenzy();
  G.phase = "count"; show("#countBox", true); $("#pauseBtn").disabled = true;
  const num = $("#countNum"); let n = 3;
  const tick = () => { if (G.phase !== "count") return; const lastOne = n === 0; num.textContent = lastOne ? "GO!" : n; num.classList.remove("go-anim"); void num.offsetWidth; num.classList.add("go-anim"); SFX.tick(lastOne);
    if (lastOne) return setTimeout(() => { if (G.phase !== "count") return; show("#countBox", false); G.phase = "play"; stage.classList.add("playing"); $("#pauseBtn").disabled = false; }, 450);
    n--; setTimeout(tick, 700); };
  tick();
}
function pause(){ if (G.phase !== "play") return; G.phase = "paused"; Input.reset(); show("#pauseBox", true); stage.classList.remove("playing"); $("#pauseBtn").textContent = "RESUME"; }
function resume(){ if (G.phase !== "paused") return; G.phase = "play"; show("#pauseBox", false); stage.classList.add("playing"); $("#pauseBtn").textContent = "PAUSE"; }
function endFrenzy(){ Score.frenzy = 0; stage.classList.remove("frenzy"); $("#frenzyTag").hidden = true; }
function gameOver(){
  G.phase = "end"; stage.classList.remove("playing"); $("#pauseBtn").disabled = true; endFrenzy(); Input.reset();
  G.live.forEach(o => { if (o.alive){ o.alive = false; o.fade = 1; } }); // 남은 물건은 사라지듯 정리
  const nb = Score.saveBest(); SFX.end();
  $("#eScore").textContent = Score.score.toLocaleString(); $("#eBest").textContent = Score.best.toLocaleString(); $("#eCount").textContent = Score.count; $("#eCombo").textContent = Score.maxCombo; $("#eMiss").textContent = Score.miss; $("#eNew").hidden = !nb;
  setTimeout(() => { if (G.phase === "end") Relief.open(); }, 500); // 결과 카드 전에 스트레스 해소 정도부터 물어봄
}
/* ---------- 스트레스 해소도 (1~10 슬라이더) → 최종 결과에 크게 표시 · 기록 저장 ---------- */
const Relief = (() => {
  const box = $("#reliefBox"), sl = $("#svRange"), num = $("#svNum"), line = $("#svLine");
  const reliefLine = v => v <= 2 ? "아직 스트레스가 많이 남아 있어요" : v <= 4 ? "조금은 해소된 것 같아요" : v <= 6 ? "어느 정도 해소되었어요" : v <= 8 ? "꽤 시원하게 해소되었어요" : v === 9 ? "거의 다 날려 버렸어요!" : "스트레스 완전 해소!";
  const reliefMsg = v => v <= 3 ? "아직 스트레스가 조금 남아 있으셨군요!" : v <= 6 ? "어느 정도 스트레스가 해소되셨군요!" : v <= 9 ? "스트레스가 꽤 해소되셨군요!" : "스트레스를 완전히 날려 버리셨군요!";
  function paint(){ const v = clamp(+sl.value || 5, 1, 10); num.textContent = v; line.textContent = reliefLine(v); sl.style.setProperty("--p", ((v - 1) / 9 * 100) + "%"); sl.setAttribute("aria-valuetext", `${v} — ${reliefLine(v)}`); }
  sl.addEventListener("input", () => { paint(); SFX.combo(+sl.value * 2); });
  $("#surveyForm").addEventListener("submit", e => {
    e.preventDefault(); if (box.hidden || G.phase !== "end") return;
    const v = clamp(+sl.value || 5, 1, 10); show("#reliefBox", false);
    try { const k = "crushit-relief", log = JSON.parse(localStorage.getItem(k) || "[]"); log.push({ t: Date.now(), relief: v, score: Score.score, mode: G.mode }); localStorage.setItem(k, JSON.stringify(log.slice(-50))); } catch (err) {}
    onGameResult({ score: Score.score, best: Score.best, count: Score.count, maxCombo: Score.maxCombo, miss: Score.miss, relief: v, mode: G.mode });   // 0번 구역으로 결과 보내기
    $("#eMsg").textContent = reliefMsg(v);
    // 해소도 숫자 카운트업
    const el = $("#eRelief"), t0 = performance.now(), dur = 900; el.textContent = "0";
    const step = now => { const k = Math.min(1, (now - t0) / dur); el.textContent = Math.round((1 - Math.pow(1 - k, 3)) * v); if (k < 1 && G.phase === "end") requestAnimationFrame(step); };
    requestAnimationFrame(step);
    show("#endBox", true); $("#replayBtn").focus({ preventScroll: true });
  });
  return { open(){ sl.value = 5; paint(); show("#reliefBox", true); setTimeout(() => sl.focus({ preventScroll: true }), 350); } };
})();
$("#startBtn").addEventListener("click", () => { SFX.unlock(); if (G.mode === "webcam" && window.CRUSH_CAM) return CRUSH_CAM.begin(); countdown(); });
// 모드 선택 (NORMAL · WEBCAM) — 디자인은 같고 조작만 다름
function setMode(m){ G.mode = m; document.body.dataset.mode = m; document.querySelectorAll("[data-mode]").forEach(b => b.setAttribute("aria-pressed", b.dataset.mode === m)); $("#startBtn").textContent = m === "webcam" ? "START · CAM" : "START"; }
document.querySelectorAll(".mode-card[data-mode]").forEach(b => b.addEventListener("click", () => { SFX.unlock(); setMode(b.dataset.mode); }));
setMode("normal");
$("#pauseBtn").addEventListener("click", () => G.phase === "play" ? pause() : resume());
$("#resumeBtn").addEventListener("click", resume);
$("#restartBtn").addEventListener("click", () => { $("#pauseBtn").textContent = "PAUSE"; countdown(); });
$("#menuBtn").addEventListener("click", () => { $("#pauseBtn").textContent = "PAUSE"; toTitle(); });
$("#replayBtn").addEventListener("click", countdown);
$("#backBtn").addEventListener("click", toTitle);
window.addEventListener("keydown", e => { if ((e.key === "Escape" || e.key === "p" || e.key === "P") && (G.phase === "play" || G.phase === "paused")){ e.preventDefault(); G.phase === "play" ? pause() : resume(); } });
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });

/* ======================================================================
   메인 루프
   ====================================================================== */
let last = performance.now();
function loop(now){
  requestAnimationFrame(loop);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  const run = G.phase === "play";
  if (run){
    G.time = Math.max(0, G.time - dt); G.clock += dt;
    if (Score.frenzy > 0){ Score.frenzy -= dt; if (Score.frenzy <= 0) endFrenzy(); }
    // 시간이 지날수록 자주 · 빠르게
    const k = clamp((TOTAL - G.time) / TOTAL, 0, 1);
    G.spawnT -= dt;
    if (G.spawnT <= 0){
      const cap = Math.round(lerp(4, 7, k)) + (Score.frenzy > 0 ? 3 : 0), alive = G.live.filter(o => o.alive).length;
      if (alive < cap){ spawn(); if (k > .55 && alive + 1 < cap && Math.random() < .2 * k) spawn(); G.spawnT = lerp(1.3, .5, k) * rand(.85, 1.15) * (Score.frenzy > 0 ? .5 : 1); }
      else G.spawnT = .15; // 화면이 꽉 차면 잠깐 대기
    }
    if (G.time <= 0) gameOver();
  }
  // 낙하 물건
  const q = new T.Quaternion(), ax = new T.Vector3();
  for (const o of G.live){
    if (o.fade){ o.fade -= dt * 3; o.wrap.scale.multiplyScalar(Math.max(.001, 1 - dt * 6)); if (o.fade <= 0){ scene.remove(o.wrap); o.dead = true; } continue; }
    if (!o.alive || (!run && G.phase !== "end")) continue;
    o.t += dt; o.wrap.position.addScaledVector(o.v, dt);
    const wl = o.w.length(); ax.copy(o.w).divideScalar(wl || 1); q.setFromAxisAngle(ax, wl * dt); o.wrap.quaternion.premultiply(q);
    if (o.halo) o.halo.material.opacity = .6 + Math.sin(o.t * 8) * .25;
    if (Math.abs(o.wrap.position.x) > V.halfW - o.r * .85) o.v.x = -Math.sign(o.wrap.position.x) * Math.abs(o.v.x);
    if (o.wrap.position.y < -V.halfH - o.r * 1.1 && run) missObj(o);
  }
  G.live = G.live.filter(o => (o.alive || o.fade > 0) && !o.dead);
  if (run || G.phase === "end" || G.phase === "title") { Pieces.step(dt); sparks.step(dt); goldSparks.step(dt); }
  Input.draw(dt);
  // 화면 흔들림
  G.shake = Math.max(0, G.shake - dt * 3.2); const s = G.shake * G.shake * .25;
  cam.position.set(rand(-s, s), rand(-s, s), 20); cam.lookAt(0, 0, 0);
  UI.update();
  R.render(scene, cam);
}
frame(); requestAnimationFrame(loop);
window.CRUSH = { G, Score, OBJECTS, spawn, crush, cam, toScreen, screenRadius, pause, resume, countdown, toTitle, gameOver, setMode, pop, big, flash, stage, V, SFX, UI }; // 테스트 · 디버그용
})();


/* ---------- 4. WEBCAM MODE (손을 휘둘러서 부수기) ---------- */
/* ===== CRUSH IT! — WEBCAM MODE: 손을 휘둘러서 부수기 =====
   · NORMAL MODE는 그대로 (game.js의 마우스 입력은 G.mode === "normal"일 때만 작동)
   · WEBCAM MODE : MediaPipe Hands로 두 손의 손바닥 중심을 추적 → 게임 화면 좌표로 변환
                   손을 '빠르게' 휘두를 때만 타격 판정 (느린 움직임은 위치만 이동)
                   손이 지나간 구간과 겹친 물건을 기존 3D 파괴 시스템(CRUSH.crush)으로 부숨 — 휘두른 방향 · 세기를 함께 전달
                   한 번 휘두르면 짧은 쿨다운으로 중복 타격 방지
   · 카메라 영상은 이 브라우저 안에서만 처리 (녹화 · 저장 · 전송 없음). MediaPipe Hands는 jsDelivr CDN에서 처음 한 번 로드 */
(() => {
const boot = () => {
const C = window.CRUSH, { G, SFX, stage } = C, T = THREE;
const $ = s => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);

/* ---------- 1€ 필터: 느린 움직임은 떨림 없이, 빠른 움직임은 지연 없이 ---------- */
class OneEuro {
  constructor(minCut = 1.2, beta = .02, dCut = 1.2){ this.minCut = minCut; this.beta = beta; this.dCut = dCut; this.x = null; this.dx = 0; }
  reset(){ this.x = null; this.dx = 0; }
  a(cut, dt){ const tau = 1 / (2 * Math.PI * cut); return 1 / (1 + tau / dt); }
  filter(v, dt){
    if (this.x === null){ this.x = v; return v; }
    const dx = (v - this.x) / dt; this.dx += this.a(this.dCut, dt) * (dx - this.dx);
    this.x += this.a(this.minCut + this.beta * Math.abs(this.dx), dt) * (v - this.x); return this.x;
  }
}

/* ======================================================================
   Tracker — 카메라 + MediaPipe Hands (두 손)
   ====================================================================== */
const Tracker = (() => {
  const HV = "0.4.1675469240", HB = `https://cdn.jsdelivr.net/npm/@mediapipe/hands@${HV}/`;
  let stream = null, hands = null, loading = null, busy = false, onHand = null, onLost = null;
  const video = $("#camVideo");
  const loadScript = (src, glob) => new Promise((res, rej) => { if (window[glob]) return res(); const s = document.createElement("script"); s.src = src; s.crossOrigin = "anonymous"; s.onload = res; s.onerror = () => rej(Object.assign(new Error("load"), { name: "LibLoadError" })); document.head.appendChild(s); });
  const timeout = ms => new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error("timeout"), { name: "LibLoadError" })), ms));
  async function load(){
    if (hands) return; if (loading) return loading;
    loading = (async () => {
      await loadScript(HB + "hands.js", "Hands");
      const h = new window.Hands({ locateFile: f => HB + f });
      // 가벼운 모델(0) + 두 손: 지연을 줄이는 쪽을 우선
      h.setOptions({ maxNumHands: 2, modelComplexity: 0, minDetectionConfidence: .6, minTrackingConfidence: .5, selfieMode: false });
      h.onResults(r => onHand && onHand(r));
      await Promise.race([h.initialize(), timeout(30000)]);
      hands = h;
    })().catch(e => { loading = null; throw e.name ? e : Object.assign(e, { name: "LibLoadError" }); });
    return loading;
  }
  return {
    video,
    get on(){ return !!stream; },
    get ready(){ return !!stream && !!hands; },
    async startCamera(){
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error("unsupported"), { name: "NotSupportedError" });
      if (!stream) stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 960 }, height: { ideal: 540 }, frameRate: { ideal: 30 } }, audio: false });
      // 게임 중 카메라가 뽑히거나 다른 앱이 가져가면 알림
      stream.getVideoTracks().forEach(t => t.addEventListener("ended", () => onLost && onLost()));
      video.srcObject = stream; video.muted = true; video.playsInline = true;
      await video.play().catch(() => {});
      await new Promise(r => video.readyState >= 2 ? r() : video.addEventListener("loadeddata", r, { once: true }));
    },
    load, onHand(fn){ onHand = fn; }, onLost(fn){ onLost = fn; },
    // 매 프레임: 이전 결과가 끝났으면 다음 프레임 전달 (영상은 메모리에서만 사용)
    tick(){
      if (!stream || !hands || busy || video.readyState < 2) return;
      busy = true;
      hands.send({ image: video }).catch(() => {}).finally(() => { busy = false; }); // 인식 실패해도 게임은 계속
    },
    stop(){ // 카메라 스트림 + 손 추적 종료 (자원 정리)
      if (stream){ stream.getTracks().forEach(t => t.stop()); stream = null; }
      video.pause(); video.srcObject = null;
      if (hands){ try { hands.close(); } catch (e) {} } hands = null; loading = null; busy = false;
    },
    explain(e){
      const n = e && e.name;
      if (n === "NotAllowedError" || n === "SecurityError") return "카메라 권한이 거부되었어요. 주소창 왼쪽의 자물쇠(또는 카메라) 아이콘에서 카메라를 ‘허용’으로 바꾼 뒤 다시 시도해 주세요.";
      if (n === "NotFoundError" || n === "OverconstrainedError") return "연결된 카메라를 찾지 못했어요. 웹캠이 연결되어 있는지 확인해 주세요.";
      if (n === "NotReadableError") return "다른 앱이 카메라를 사용하고 있어요. 화상회의 앱 등을 닫고 다시 시도해 주세요.";
      if (n === "NotSupportedError") return "이 브라우저에서는 카메라를 쓸 수 없어요. 최신 Chrome · Edge · Safari에서 열어 주세요.";
      if (n === "LibLoadError") return "손 인식 프로그램(MediaPipe)을 불러오지 못했어요. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.";
      if (n === "CameraLost") return "카메라 연결이 끊어졌어요. 카메라를 다시 연결한 뒤 ‘다시 시도’를 눌러 주세요.";
      return "카메라를 켜지 못했어요. 다시 시도해 주세요.";
    }
  };
})();

/* ---------- 좌표: 전체 화면 카메라(object-fit: cover · 거울)와 같은 좌표계 ----------
   화면에 보이는 내 손 위치 = 손 커서 위치 = 타격 판정 위치 */
function coverMap(){
  const W = stage.clientWidth, H = stage.clientHeight, vw = Tracker.video.videoWidth || 1280, vh = Tracker.video.videoHeight || 720;
  const s = Math.max(W / vw, H / vh), dw = vw * s, dh = vh * s;
  return { W, H, dw, dh, dx: (W - dw) / 2, dy: (H - dh) / 2 };
}
function toPx(p){ const m = coverMap(); return [m.W - (p.x * m.dw + m.dx), p.y * m.dh + m.dy]; }
// 손바닥 중심: 손목 + 검지 · 중지 · 약지 · 새끼 뿌리 (손가락 끝보다 안정적)
const PALM = [0, 5, 9, 13, 17];
const palm = lm => { let x = 0, y = 0; PALM.forEach(i => { x += lm[i].x; y += lm[i].y; }); return { x: x / PALM.length, y: y / PALM.length }; };

/* ======================================================================
   HandStrike — 손 위치 · 속도 → 타격 판정
   ====================================================================== */
const SWING = 1.45;   // 화면 높이/초 — 이보다 느리면 타격 아님 (위치만 이동)
const STRONG = 4.6;   // 이 속도 이상이면 최대 세기
const COOL = .22;     // 스윙이 끝난 뒤 다음 스윙까지 (중복 방지)
const HandStrike = (() => {
  const curs = [$("#handCur0"), $("#handCur1")], trailCv = $("#handTrail"), tx = trailCv.getContext("2d");
  const mk = (i) => ({ i, el: curs[i], key: null, fx: new OneEuro(1.4, .03), fy: new OneEuro(1.4, .03), x: 0, y: 0, hist: [], speed: 0, vx: 0, vy: 0, cool: 0, whiff: 0, seen: -9, trail: [], sw: null });
  const H = [mk(0), mk(1)];
  let active = false, lastAny = -9, lastT = 0;
  function sizeT(){ trailCv.width = stage.clientWidth; trailCv.height = stage.clientHeight; }
  new ResizeObserver(sizeT).observe(stage); sizeT();

  // 손이 지나간 선분과 겹친 물건 (화면 거리 + 손 크기)
  function sweep(a, b){
    const hr = stage.clientHeight * .05, out = [];
    for (const o of G.live){ if (!o.alive) continue; const [cx, cy] = C.toScreen(o.wrap.position), r = C.screenRadius(o) * .82 + hr;
      const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = clamp(((cx - a[0]) * dx + (cy - a[1]) * dy) / L2, 0, 1);
      if (Math.hypot(cx - (a[0] + dx * t), cy - (a[1] + dy * t)) < r) out.push(o); }
    return out;
  }
  // 한 번의 휘두름(스윙) = 한 번의 타격: 스윙이 이어지는 동안 지나간 물건은 모두 부서지고,
  // 손이 느려지거나 방향을 바꾸면 스윙 종료 → 쿨다운 후에만 다음 스윙 인정 (중복 타격 방지)
  function strike(h, a, b){
    const hits = sweep(a, b); if (!hits.length) return;
    const power = clamp((h.speed - SWING) / (STRONG - SWING), 0, 1);
    const n = Math.hypot(h.vx, h.vy) || 1, dir = { x: h.vx / n, y: -h.vy / n }; // 화면 y는 아래가 +, 3D는 위가 +
    const first = h.sw.hits === 0; h.sw.hits += hits.length; h.sw.power = Math.max(h.sw.power, power);
    const label = !first ? "" : power < .33 ? "HIT" : power < .72 ? "SMASH!" : "POWER SMASH!!";
    hits.forEach((o, k) => C.crush(o, null, power >= .72 || h.sw.hits >= 3 || Math.random() < .06, h.sw.hits, { dir, power, label: k === 0 ? label : "" }));
    SFX.punch(.55 + power * .6); if (power > .5) SFX.crack();
    h.el.classList.remove("hit"); void h.el.offsetWidth; h.el.classList.add("hit");
  }
  function endSwing(h){ if (!h.sw) return; h.cool = h.sw.hits ? COOL : .08; if (!h.sw.hits && h.whiff <= 0){ SFX.whiff(); h.whiff = .45; } h.sw = null; }
  function onResults(r){
    if (!active) return;
    const now = performance.now() / 1000, dt = clamp(now - (lastT || now - .033), .008, .1); lastT = now;
    const lms = r.multiHandLandmarks || [], hd = r.multiHandedness || [];
    const used = new Set();
    lms.forEach((lm, k) => {
      const key = (hd[k] && (hd[k].label || (hd[k][0] && hd[k][0].label))) || "H" + k, p = toPx(palm(lm));
      // 같은 손 슬롯 찾기: 라벨 → 가장 가까운 슬롯
      let h = H.find(s => s.key === key && !used.has(s)) || H.filter(s => !used.has(s)).sort((a, b) => (now - a.seen > .4 ? 1e9 : Math.hypot(a.x - p[0], a.y - p[1])) - (now - b.seen > .4 ? 1e9 : Math.hypot(b.x - p[0], b.y - p[1])))[0];
      if (!h) return; used.add(h);
      if (now - h.seen > .4){ h.fx.reset(); h.fy.reset(); h.hist = []; h.trail = []; h.sw = null; }
      h.key = key; h.seen = now; lastAny = now;
      const px = h.x, py = h.y, fresh = !h.hist.length;
      h.x = h.fx.filter(p[0], dt); h.y = h.fy.filter(p[1], dt);
      // 속도: 최근 약 0.1초 동안의 이동 (화면 높이 기준)
      h.hist.push({ t: now, x: h.x, y: h.y }); while (h.hist.length > 2 && now - h.hist[0].t > .1) h.hist.shift();
      const o = h.hist[0], span = Math.max(.016, now - o.t), Hh = stage.clientHeight || 1;
      h.vx = (h.x - o.x) / span; h.vy = (h.y - o.y) / span; h.speed = fresh ? 0 : Math.hypot(h.vx, h.vy) / Hh;
      h.cool = Math.max(0, h.cool - dt); h.whiff = Math.max(0, h.whiff - dt);
      // 스윙 시작 · 유지 · 종료
      if (h.sw && (h.speed < SWING * .6 || (h.vx * h.sw.dx + h.vy * h.sw.dy) < 0 || now - h.sw.t0 > .7)) endSwing(h);
      if (!h.sw && h.speed > SWING && h.cool <= 0 && !fresh){ const n = Math.hypot(h.vx, h.vy) || 1; h.sw = { t0: now, dx: h.vx / n, dy: h.vy / n, hits: 0, power: 0 }; }
      if (h.sw && G.phase === "play") strike(h, [px, py], [h.x, h.y]);
      const swinging = !!h.sw;
      h.trail.push({ x: h.x, y: h.y, t: 0, s: swinging });
      h.el.style.transform = `translate(${h.x}px,${h.y}px)`;
      h.el.style.setProperty("--s", clamp(h.speed / SWING, 0, 1).toFixed(2));
      h.el.classList.toggle("swing", swinging); h.el.classList.add("on"); h.el.classList.remove("lost");
    });
    Status.hands(lms.length);
  }
  function draw(dt){
    const now = performance.now() / 1000;
    tx.clearRect(0, 0, trailCv.width, trailCv.height);
    for (const h of H){
      const gone = now - h.seen;
      if (gone > .35) h.el.classList.add("lost"); if (gone > .8 || !active) h.el.classList.remove("on");
      h.trail.forEach(p => p.t += dt); h.trail = h.trail.filter(p => p.t < .26);
      if (h.trail.length < 2) continue;
      tx.lineCap = "round"; tx.lineJoin = "round";
      for (let i = 1; i < h.trail.length; i++){ const a = h.trail[i - 1], b = h.trail[i]; if (!b.s) continue; const k = 1 - b.t / .26, w = 6 + 22 * k * (i / h.trail.length);
        tx.strokeStyle = `rgba(58,51,69,${.8 * k})`; tx.lineWidth = w + 6; tx.beginPath(); tx.moveTo(a.x, a.y); tx.lineTo(b.x, b.y); tx.stroke();
        tx.strokeStyle = `rgba(189,241,98,${k})`; tx.lineWidth = w; tx.beginPath(); tx.moveTo(a.x, a.y); tx.lineTo(b.x, b.y); tx.stroke(); }
    }
    // 손이 안 보이면 안내 (게임은 멈추지 않음)
    const lostLong = active && G.phase === "play" && now - lastAny > 1.2;
    $("#handHint").hidden = !lostLong;
  }
  return {
    onResults, draw,
    start(){ active = true; lastAny = performance.now() / 1000; H.forEach(h => { h.seen = -9; h.trail = []; h.hist = []; }); },
    stop(){ active = false; H.forEach(h => { h.el.classList.remove("on", "swing", "hit"); h.trail = []; h.hist = []; h.sw = null; }); tx.clearRect(0, 0, trailCv.width, trailCv.height); $("#handHint").hidden = true; },
    H
  };
})();

/* ---------- 카메라 · 손 인식 상태 표시 (작은 미리보기 안) ---------- */
const Status = (() => {
  const st = $("#camSt"), txt = $("#camStTxt"); let n = -1, mode = "";
  const paint = (cls, t) => { st.className = "st mono " + cls; txt.textContent = t; };
  return {
    set(m){ mode = m; n = -1; if (m === "load") paint("cam", "CAMERA ON · 손 인식 준비 중"); else if (m === "err") paint("err", "CAMERA ERROR"); else if (m === "off") paint("", "CAMERA OFF"); else this.hands(0, true); },
    hands(k, force){ if (mode !== "ready" || (k === n && !force)) return; n = k; k ? paint("on", k > 1 ? "HAND × 2 · READY" : "HAND DETECTED") : paint("cam", "CAMERA ON · 손을 보여 주세요"); }
  };
})();

/* ======================================================================
   모드 흐름 — START(WEBCAM) → 카메라 권한 → 손 인식 로드 → 3·2·1 → 플레이
   ====================================================================== */
const Mode = (() => {
  const camBox = $("#camBox"), msg = $("#camMsg"), allow = $("#camAllow"), toNormal = $("#camNormal"), pre = $("#camPre"), startBox = $("#startBox");
  const show = (el, on) => el.hidden = !on;
  let busy = false;
  function fail(e){
    msg.innerHTML = `<span class="err">${Tracker.explain(e)}</span>`; allow.textContent = "다시 시도"; allow.disabled = false; show(toNormal, true); Status.set("err");
  }
  function ask(){ show(startBox, false); msg.textContent = ""; allow.disabled = false; allow.textContent = "카메라 켜기"; show(toNormal, false); show(camBox, true); allow.focus({ preventScroll: true }); }
  async function go(){
    if (busy) return; busy = true; allow.disabled = true; show(toNormal, false);
    msg.textContent = "카메라 권한을 요청하는 중… 브라우저 창에서 ‘허용’을 눌러 주세요.";
    try { await Tracker.startCamera(); }
    catch (e){ busy = false; Tracker.stop(); return fail(e); }
    show(pre, true); document.body.classList.add("cam-live"); Status.set("load");
    msg.textContent = "카메라 연결 완료! 손 인식 프로그램을 불러오는 중… (처음 한 번은 몇 초 걸려요)";
    try { await Tracker.load(); }
    catch (e){ busy = false; Tracker.stop(); show(pre, false); document.body.classList.remove("cam-live"); return fail(e); }
    busy = false;
    if (G.mode !== "webcam") return; // 기다리는 사이 다른 모드로 바뀐 경우
    Status.set("ready"); HandStrike.start(); show(camBox, false);
    if (G.phase === "paused") return; // 게임 중 재연결: 일시정지 화면에서 RESUME으로 이어서
    C.countdown();
  }
  function off(){ HandStrike.stop(); Tracker.stop(); show(pre, false); document.body.classList.remove("cam-live"); Status.set("off"); }
  function backToStart(){ off(); show(camBox, false); show(startBox, true); }
  function toNormalMode(){ off(); show(camBox, false); C.setMode("normal"); if (G.phase === "title") show(startBox, true); }
  allow.addEventListener("click", go);
  $("#camBack").addEventListener("click", () => G.phase === "title" ? backToStart() : (toNormalMode()));
  toNormal.addEventListener("click", toNormalMode);
  // 카메라 연결이 끊기면: 자원 정리 → 일시정지 → 다시 연결 또는 NORMAL로 전환 (게임은 멈춘 채 보존)
  Tracker.onLost(() => {
    if (G.mode !== "webcam") return;
    if (G.phase === "play") C.pause();
    HandStrike.stop(); Tracker.stop(); show(pre, false); document.body.classList.remove("cam-live"); Status.set("err");
    show(camBox, true); fail({ name: "CameraLost" });
  });
  Tracker.onHand(HandStrike.onResults);
  window.addEventListener("pagehide", () => Tracker.stop());
  return {
    begin(){ if (Tracker.ready){ HandStrike.start(); C.countdown(); } else ask(); },
    exit(){ off(); show(camBox, false); } // BACK TO MENU 등: 카메라 끄고 시작 화면으로
  };
})();

/* ---------- 루프: 프레임마다 손 인식 요청 + 궤적 그리기 ---------- */
let last = performance.now();
(function loop(now){
  requestAnimationFrame(loop);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (G.mode === "webcam") Tracker.tick();
  HandStrike.draw(dt);
})(last);

window.CRUSH_CAM = { begin: Mode.begin, exit: Mode.exit, Tracker, HandStrike, Status, coverMap, _onResults: HandStrike.onResults }; // 게임 연결 · 테스트용
};
(function wait(){ window.CRUSH ? boot() : setTimeout(wait, 30); })();
})();
