/* =============================================================
   NO MORE STRESS — RELEASE · 분쇄하기 (SHRED IT!) (game/game-shred.html 전용)
   -------------------------------------------------------------
   목차
   0. 게임 결과 모으기  ← 나중에 CHART 에 저장할 때 여기만 고치면 돼요
   1. 효과음 (Web Audio 로 합성 — 외부 파일 없음)
   2. 3D 도구 (렌더러 · 조명 · 재질 · 파편 · 파티클)
   3. 분쇄기 본체 (NORMAL MODE · 점수 · 과열)
   4. 모드 선택 + WEBCAM MODE
   원래 파일에서 바꾼 곳:
   · 게임 자체 헤더·메뉴를 빼고 사이트 공통 헤더 사용
   · 게임 결과는 0번 onGameResult() 로 보내요
   ============================================================= */


/* ---------- 0. 게임 결과 모으기 ----------
   이 게임은 정해진 끝(시간 제한 · 점수 결과)이 없어서 아직 부르는 곳이 없어요.
   CHART 에 남길 값이 정해지면 원하는 순간에 onGameResult({ ... }) 를 부르면 돼요.
   지금은 다음 페이지에서 쓸 수 있게 잠시 보관만 해요. */
function onGameResult(result) {
  try { sessionStorage.setItem('nms:lastGame', JSON.stringify({ game: 'shred', at: Date.now(), ...result })); } catch (e) {}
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
    // --- SHRED IT! 확장 효과음 ---
    activate() { tone({ dur: .16, f: 320, f2: 640, type: "triangle", gain: .07 }); tone({ t: .1, dur: .14, f: 660, f2: 920, type: "sine", gain: .05 }); burst({ dur: .12, type: "bandpass", f: 1200, q: 2, gain: .12 }); },
    motorStart() { tone({ dur: .5, f: 55, f2: 120, type: "sawtooth", gain: .09 }); burst({ dur: .45, type: "lowpass", f: 300, f2: 1400, gain: .4 }); tone({ t: .02, dur: .12, f: 90, f2: 45, gain: .3 }); },
    cardboard(v = 1) { tone({ dur: .2, f: 92, f2: 52, gain: .3 * v }); burst({ dur: .18, type: "lowpass", f: 900, f2: 240, gain: .5 * v }); for (let i = 0; i < 4; i++) burst({ t: r(0, .15), dur: .04, type: "bandpass", f: r(500, 1100), q: 3, gain: .22 * v }); },
    metal() { for (let i = 0; i < 3; i++) tone({ t: r(0, .1), dur: r(.05, .12), f: r(180, 420), f2: r(80, 150), type: "square", gain: .045 }); burst({ dur: .14, type: "highpass", f: 2600, gain: .3 }); tone({ t: .04, dur: .2, f: r(2400, 3800), type: "sine", gain: .03 }); },
    blocks() { for (let i = 0; i < 5; i++) burst({ t: r(0, .18), dur: .025, type: "bandpass", f: r(1800, 3400), q: 6, gain: r(.22, .38) }); tone({ dur: .04, f: r(900, 1300), type: "triangle", gain: .04 }); },
    key() { burst({ dur: .02, type: "highpass", f: r(3000, 5200), gain: .35 }); tone({ dur: .03, f: r(1300, 2100), type: "square", gain: .025 }); },
    done() { tone({ dur: .12, f: 660, type: "triangle", gain: .08 }); tone({ t: .09, dur: .26, f: 990, type: "triangle", gain: .08 }); tone({ t: .09, dur: .3, f: 1320, type: "sine", gain: .03 }); },
    alarm() { for (let i = 0; i < 4; i++) tone({ t: i * .22, dur: .14, f: i % 2 ? 760 : 560, type: "square", gain: .05 }); },
    steam() { burst({ dur: 1.3, type: "highpass", f: 3800, f2: 1600, gain: .35 }); },
    flush() { burst({ dur: .8, type: "lowpass", f: 1600, f2: 200, gain: .55 }); tone({ dur: .45, f: 200, f2: 70, type: "triangle", gain: .1 }); for (let i = 0; i < 6; i++) burst({ t: r(.05, .5), dur: .03, type: "bandpass", f: r(800, 2400), q: 4, gain: .18 }); },
    mega() { tone({ dur: .55, f: 110, f2: 52, type: "sawtooth", gain: .1 }); [523, 659, 784, 1047].forEach((f, i) => tone({ t: .05 + i * .07, dur: .18, f, type: "triangle", gain: .06 })); },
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


/* ---------- 3. 분쇄기 본체 (NORMAL MODE · 점수 · 과열) ---------- */
/* ===== SHRED IT! — NORMAL MODE =====
   구조 (추후 WEBCAM MODE 확장 대비)
   · ScoreSystem / HeatSystem : 점수 · 콤보 · 과열 — 입력 방식과 무관한 공통 시스템
   · Machine                  : 분쇄기 3D 모델 + 상태(IDLE · READY · SHREDDING · COMPLETE · OVERHEAT)
   · ITEMS                    : 아이템별 모델 · 분쇄 애니메이션 · 파편 · 사운드 · 점수
   · Shredder                 : 투입 → 분쇄 → 배출 파이프라인 (입력과 독립)
   · Game                     : 아이템 선택 · 잡기 · 이동 · 놓기 API (화면 좌표만 받음)
   · MouseInput               : 마우스/터치 → Game API 어댑터 (나중에 손 인식 어댑터로 교체 가능) */
(async () => {
const { T, rand, clamp, M, TEX } = Kit;
const $ = s => document.querySelector(s);
const lerp = (a, b, k) => a + (b - a) * k;
const ease = k => 1 - Math.pow(1 - k, 3);
const easeIO = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const elastic = k => k === 0 || k === 1 ? k : Math.pow(2, -9 * k) * Math.sin((k * 10 - .75) * (2 * Math.PI) / 3) + 1;
const damp = (r, dt) => 1 - Math.exp(-r * dt);
try { await Promise.all([document.fonts.load('40px "OkDanDan"'), document.fonts.load('600 20px "Pretendard"')]); } catch (e) {}

/* ======================================================================
   공통 시스템 1 — 점수 · 콤보
   ====================================================================== */
const ScoreSystem = {
  total: 0, count: 0, combo: 0, mult: 1, left: 0, WINDOW: 7,
  add(base){
    this.combo = this.left > 0 ? this.combo + 1 : 1;
    this.mult = Math.min(3, 1 + (this.combo - 1) * .25);
    this.left = this.WINDOW;
    const pts = Math.round(base * this.mult);
    this.total += pts; this.count++;
    return { pts, combo: this.combo, mult: this.mult, tier: this.tier() };
  },
  tick(dt, paused){ if (paused || this.left <= 0) return; this.left = Math.max(0, this.left - dt); if (!this.left){ this.combo = 0; this.mult = 1; } },
  tier(){ return this.combo >= 8 ? 4 : this.combo >= 5 ? 3 : this.combo >= 2 ? 2 : 1; }
};
/* 공통 시스템 2 — 과열 (OVERLOAD) */
const HeatSystem = {
  v: 0, cool: 0, COOL_TIME: 3.4,
  add(n){ this.v = Math.min(120, this.v + n); return this.v >= 100; },
  tick(dt, busy){ if (this.cool > 0){ this.cool -= dt; this.v = Math.max(40, this.v - dt * 22); if (this.cool <= 0) this.cool = 0; } else if (!busy) this.v = Math.max(0, this.v - dt * 3); },
  get hot(){ return this.cool > 0; }
};

/* ======================================================================
   3D 장면
   ====================================================================== */
const stage = $("#stage"), fxEl = $("#fx");
const R = Kit.renderer(); R.localClippingEnabled = true; R.toneMappingExposure = 1.08;
const scene = new T.Scene(); scene.environment = Kit.env();
const cam = new T.PerspectiveCamera(30, 1, .1, 200);
const L = Kit.lights(scene, { keyPos: [5, 11, 8], keyI: 2.4, hemi: 1.05, shadowBox: 9, rimI: .7 });
L.key.shadow.camera.far = 40;
const fill = new T.DirectionalLight(0xfff1dc, .5); fill.position.set(-6, 4, 7); scene.add(fill);
// 바닥: 그림자만 받는 투명 면 (CSS 배경과 자연스럽게 이어짐)
const floor = new T.Mesh(new T.PlaneGeometry(80, 80), new T.ShadowMaterial({ opacity: .11 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const contact = (() => { const [c, x] = Kit.canvas(256, 256); const g = x.createRadialGradient(128, 128, 10, 128, 128, 128); g.addColorStop(0, "rgba(40,34,52,.38)"); g.addColorStop(1, "rgba(40,34,52,0)"); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .005; return m; })();
contact.scale.set(6.4, 3.8, 1); scene.add(contact);

/* ---------- 공용 헬퍼 ---------- */
function rboxGeo(w, h, d, r, seg = 3){ // 둥근 모서리 박스 (실제 바깥 크기 w×h×d)
  r = Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001);
  const iw = w - 2 * r, ih = h - 2 * r, s = new T.Shape(), x = -iw / 2, y = -ih / 2, cr = Math.min(r * .6, iw / 2, ih / 2);
  s.moveTo(x + cr, y); s.lineTo(x + iw - cr, y); s.quadraticCurveTo(x + iw, y, x + iw, y + cr); s.lineTo(x + iw, y + ih - cr); s.quadraticCurveTo(x + iw, y + ih, x + iw - cr, y + ih);
  s.lineTo(x + cr, y + ih); s.quadraticCurveTo(x, y + ih, x, y + ih - cr); s.lineTo(x, y + cr); s.quadraticCurveTo(x, y, x + cr, y);
  const g = new T.ExtrudeGeometry(s, { depth: Math.max(.001, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: seg, curveSegments: 8 });
  g.translate(0, 0, -(d - 2 * r) / 2); g.computeVertexNormals(); return g;
}
function mesh(geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]){ const m = new T.Mesh(geo, mat); m.position.set(...p); m.rotation.set(...r); m.scale.set(...s); m.castShadow = true; m.receiveShadow = true; return m; }
function canvasTex(w, h, draw, repeat){ const [c, x] = Kit.canvas(w, h); draw(x, w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (repeat){ t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...repeat); } return t; }
function rrect(x, X, Y, w, h, r){ x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
function hazard(x, X, Y, w, h, step = 34){ x.save(); rrect(x, X, Y, w, h, Math.min(10, h / 3)); x.clip(); x.fillStyle = "#FFD23F"; x.fillRect(X, Y, w, h); x.fillStyle = "#1F1B24"; for (let i = -h; i < w + h; i += step * 2){ x.beginPath(); x.moveTo(X + i, Y + h); x.lineTo(X + i + step, Y + h); x.lineTo(X + i + step + h, Y); x.lineTo(X + i + h, Y); x.closePath(); x.fill(); } x.restore(); }
const MONO = 'ui-monospace,"SF Mono",Menlo,Consolas,monospace';

/* ======================================================================
   분쇄기 Machine
   ====================================================================== */
const BIN = { x0: -1.86, x1: 1.86, z0: -1.0, z1: 1.0, y0: .27, y1: 2.6 };
const HEAD = { w: 4.5, h: 1.3, d: 2.8, y0: 2.65, y1: 3.95 };
const RIM = { ow: 3.75, od: 1.95, iw: 3.1, id: 1.3, y0: 3.95, y1: 4.55 };
const CLIP_Y = 4.1, ROLL_Y = 4.14;
const clipPlane = new T.Plane(new T.Vector3(0, 1, 0), -CLIP_Y); // y > CLIP_Y만 보임 → 롤러 사이로 들어간 부분은 기계 안으로 사라짐

const Machine = (() => {
  const g = new T.Group(); scene.add(g);
  const headG = new T.Group(); g.add(headG);
  const steel = M.brushed(0xA3A8B1, { roughness: .38, envMapIntensity: 1.25 });
  const steelDark = M.metal(0x4C5058, { roughness: .35 });
  const rubber = M.rubber(0x1E1C22, { roughness: .72 });
  const plasticDk = M.plastic(0x3C3E46, { roughness: .45, clearcoat: .3 });
  const voidMat = new T.MeshBasicMaterial({ color: 0x0B0A0E });

  // 받침대 (경고 줄무늬)
  const baseTex = canvasTex(1024, 64, (x, w, h) => { x.fillStyle = "#2A2830"; x.fillRect(0, 0, w, h); hazard(x, 0, 14, w, 36, 22); });
  g.add(mesh(rboxGeo(4.45, .27, 2.7, .08), [plasticDk, plasticDk], [0, .135, 0]));
  { const p = mesh(new T.PlaneGeometry(4.2, .18), new T.MeshStandardMaterial({ map: baseTex, roughness: .6 }), [0, .14, 1.356]); g.add(p); }
  [[-1.95, 1.1], [1.95, 1.1], [-1.95, -1.1], [1.95, -1.1]].forEach(([x, z]) => g.add(mesh(new T.CylinderGeometry(.13, .16, .08, 20), rubber, [x, .04, z])));

  // 분쇄통 (뒤 · 옆 벽 + 유리 앞면)
  const wallM = M.plastic(0x5A5D66, { roughness: .5, clearcoat: .2 });
  g.add(mesh(new T.BoxGeometry(4.0, 2.38, .08), wallM, [0, 1.46, -1.12]));
  [-1, 1].forEach(s => g.add(mesh(new T.BoxGeometry(.08, 2.38, 2.3), wallM, [s * 1.96, 1.46, 0])));
  const flapM = M.plastic(0x4A4C54, { roughness: .55 });
  const flaps = [-1, 1].map(s => { const pv = new T.Group(); pv.position.set(s * 1.92, .27, 0); const f = mesh(new T.BoxGeometry(1.92, .05, 2.2), flapM, [-s * .96, 0, 0]); pv.add(f); g.add(pv); return pv; }); // 바닥 해치 (CLEAN UP 때 열림)
  const frameM = M.metal(0x2E3038, { roughness: .4 });
  [[0, 2.6, 4.06, .1], [0, .3, 4.06, .1]].forEach(([x, y, w, h]) => g.add(mesh(new T.BoxGeometry(w, h, .14), frameM, [x, y, 1.17])));
  [-1, 1].forEach(s => g.add(mesh(new T.BoxGeometry(.12, 2.4, .14), frameM, [s * 1.97, 1.45, 1.17])));
  const glass = new T.Mesh(new T.PlaneGeometry(3.84, 2.22), M.glass(0xEAF2FF, { opacity: .2, roughness: .04 })); glass.position.set(0, 1.45, 1.15); glass.renderOrder = 5; g.add(glass);
  const binLabel = canvasTex(1024, 600, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    x.font = `600 30px ${MONO}`; x.fillStyle = "rgba(255,255,255,.85)"; x.fillText("WASTE BIN · 분쇄통", 28, 50);
    for (let i = 0; i <= 10; i++){ const y = h - 30 - i * (h - 80) / 10; x.fillStyle = i === 8 ? "rgba(255,90,70,.9)" : "rgba(255,255,255,.55)"; x.fillRect(w - 52, y, i % 5 ? 18 : 34, i === 8 ? 5 : 3); }
    x.fillStyle = "rgba(255,90,70,.95)"; x.font = `700 24px ${MONO}`; x.fillText("MAX", w - 128, h - 30 - 8 * (h - 80) / 10 + 9);
  });
  { const p = new T.Mesh(new T.PlaneGeometry(3.84, 2.22), new T.MeshBasicMaterial({ map: binLabel, transparent: true, depthWrite: false })); p.position.set(0, 1.45, 1.16); p.renderOrder = 6; g.add(p); }
  // 배출구: 헤드 아래쪽 검은 슬롯
  g.add(mesh(new T.BoxGeometry(3.3, .08, .7), voidMat, [0, 2.6, 0]));

  // 헤드 (메탈 본체)
  const head = mesh(rboxGeo(HEAD.w, HEAD.h, HEAD.d, .2), [steel, steel], [0, (HEAD.y0 + HEAD.y1) / 2, 0]); headG.add(head);
  headG.add(mesh(new T.BoxGeometry(HEAD.w - .1, .06, HEAD.d - .1), frameM, [0, HEAD.y0 + .02, 0])); // 헤드 아래 이음새
  // 전면 패널 데칼: 경고 라벨 · 명판 · LED 라벨
  const panelTex = canvasTex(2048, 560, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    hazard(x, 40, 22, w - 80, 46, 30);
    // 왼쪽 경고 라벨
    x.fillStyle = "#FFD23F"; rrect(x, 70, 120, 420, 300, 26); x.fill(); x.lineWidth = 10; x.strokeStyle = "#1F1B24"; x.stroke();
    x.fillStyle = "#1F1B24"; x.beginPath(); x.moveTo(170, 330); x.lineTo(240, 190); x.lineTo(310, 330); x.closePath(); x.lineJoin = "round"; x.lineWidth = 16; x.stroke();
    x.font = `900 92px ${MONO}`; x.textAlign = "center"; x.fillText("!", 240, 318);
    x.textAlign = "left"; x.font = `700 34px ${MONO}`; x.fillText("WARNING", 330, 220); x.font = `600 24px ${MONO}`; x.fillText("KEEP HANDS", 330, 262); x.fillText("CLEAR OF", 330, 292); x.fillText("ROLLERS", 330, 322);
    x.font = `600 22px ${MONO}`; x.fillText("위험 · 손 넣지 마세요", 98, 392);
    // 가운데 명판
    x.fillStyle = "#26242C"; rrect(x, 620, 120, 800, 300, 30); x.fill(); x.lineWidth = 6; x.strokeStyle = "#7B7F88"; x.stroke();
    x.fillStyle = "#BDF162"; x.font = `150px "OkDanDan", sans-serif`; x.textAlign = "center"; x.fillText("SHRED IT!", 1020, 300);
    x.fillStyle = "#C9CBD2"; x.font = `600 30px ${MONO}`; x.fillText("MODEL SI-3000 · INDUSTRIAL GRADE", 1020, 370);
    x.fillStyle = "#8E929B"; x.font = `500 22px ${MONO}`; x.fillText("MAX LOAD 1 ITEM / CYCLE · 220V", 1020, 404);
    // 오른쪽 LED 라벨 · HEAT 게이지 틀
    x.textAlign = "center"; x.fillStyle = "#26242C"; x.font = `700 26px ${MONO}`;
    [["PWR", 1560], ["READY", 1720], ["RUN", 1880]].forEach(([t, cx]) => x.fillText(t, cx, 300));
    x.fillText("HEAT", 1560, 392); x.strokeStyle = "#26242C"; x.lineWidth = 5; rrect(x, 1630, 356, 330, 56, 12); x.stroke();
  });
  const PW = 4.28, PH = PW * 560 / 2048;
  { const p = new T.Mesh(new T.PlaneGeometry(PW, PH), new T.MeshStandardMaterial({ map: panelTex, transparent: true, roughness: .5, metalness: 0 })); p.position.set(0, 3.31, HEAD.d / 2 + .004); headG.add(p); }
  const px2w = (px, py) => [(px / 2048 - .5) * PW, 3.31 + (.5 - py / 560) * PH];
  // 볼트
  const boltG = new T.CylinderGeometry(.06, .06, .05, 16), slotG = new T.BoxGeometry(.08, .014, .012);
  [[-2.05, 3.82], [2.05, 3.82], [-2.05, 2.8], [2.05, 2.8], [-.2, 2.8], [.2, 2.8]].forEach(([x, y]) => { const b = mesh(boltG, steelDark, [x, y, HEAD.d / 2 + .02], [Math.PI / 2, 0, 0]); headG.add(b); const s = mesh(slotG, voidMat, [x, y, HEAD.d / 2 + .046], [0, 0, rand(0, 3)]); headG.add(s); });
  [[-1.86, 2.45], [1.86, 2.45], [-1.86, .45], [1.86, .45]].forEach(([x, y]) => g.add(mesh(boltG, steelDark, [x, y, 1.25], [Math.PI / 2, 0, 0])));
  // LED
  const ledG = new T.SphereGeometry(.085, 24, 16);
  const mkLed = (px, py, col) => { const m = new T.MeshStandardMaterial({ color: 0x222026, emissive: col, emissiveIntensity: 0, roughness: .2 }); const [x, y] = px2w(px, py); const l = mesh(ledG, m, [x, y, HEAD.d / 2 + .03], [0, 0, 0], [1, 1, .55]); headG.add(l);
    const ring = mesh(new T.TorusGeometry(.1, .018, 10, 24), steelDark, [x, y, HEAD.d / 2 + .02]); headG.add(ring); return m; };
  const LED = { pwr: mkLed(1560, 220, 0x7BEA6A), ready: mkLed(1720, 220, 0xFFC93C), run: mkLed(1880, 220, 0xFF8A2A) };
  const heatSeg = Array.from({ length: 8 }, (_, i) => { const m = new T.MeshStandardMaterial({ color: 0x2A2830, emissive: 0x000000, roughness: .4 }); const [x, y] = px2w(1652 + i * 38.5 + 15, 384);
    headG.add(mesh(new T.BoxGeometry(.06, .095, .02), m, [x, y, HEAD.d / 2 + .012])); return m; });

  // 투입구 (두꺼운 검정 고무 테두리) + 내부
  const rimShape = (() => { const s = new T.Shape(), hole = new T.Path(), o = RIM, r = .18, ri = .1;
    const rr = (p, w, d, r) => { p.moveTo(-w / 2 + r, -d / 2); p.lineTo(w / 2 - r, -d / 2); p.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r); p.lineTo(w / 2, d / 2 - r); p.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2); p.lineTo(-w / 2 + r, d / 2); p.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r); p.lineTo(-w / 2, -d / 2 + r); p.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2); };
    rr(s, o.ow, o.od, r); rr(hole, o.iw, o.id, ri); s.holes.push(hole); return s; })();
  const rimGeo = new T.ExtrudeGeometry(rimShape, { depth: RIM.y1 - RIM.y0 - .08, bevelEnabled: true, bevelThickness: .04, bevelSize: .04, bevelSegments: 3, curveSegments: 8 });
  const rim = mesh(rimGeo, rubber, [0, RIM.y0 + .04, 0], [-Math.PI / 2, 0, 0]); headG.add(rim);
  headG.add(mesh(new T.PlaneGeometry(RIM.iw, RIM.id), voidMat, [0, RIM.y0 + .01, 0], [-Math.PI / 2, 0, 0]));
  // 투입구 LED 스트립 (앞쪽 테두리 위)
  const stripM = new T.MeshStandardMaterial({ color: 0x1a1a1a, emissive: 0xffffff, emissiveIntensity: .15, roughness: .3 });
  headG.add(mesh(new T.BoxGeometry(2.7, .045, .05), stripM, [0, RIM.y1 + .005, RIM.od / 2 - .14]));
  // 회전 롤러 (톱니 디스크)
  const rollers = [-1, 1].map(s => {
    const rg = new T.Group(); rg.position.set(0, ROLL_Y, s * .2); headG.add(rg);
    rg.add(mesh(new T.CylinderGeometry(.16, .16, 3.0, 24), steelDark, [0, 0, 0], [0, 0, Math.PI / 2]));
    const toothG = new T.CylinderGeometry(.21, .21, .07, 10);
    for (let i = 0; i < 16; i++){ const t = mesh(toothG, M.metal(0x8A8E97, { roughness: .3 }), [-1.4 + i * .1867 + (s > 0 ? .09 : 0), 0, 0], [0, 0, Math.PI / 2]); rg.add(t); }
    return rg;
  });

  // 상태
  let state = "idle", rollV = 0, vib = 0, ledT = 0, stateT = 0;
  const chip = $("#stateChip"), chipTxt = $("#stateTxt");
  const LABEL = { idle: "IDLE · 대기", ready: "READY · 투입 가능", shredding: "SHREDDING · 분쇄 중", complete: "COMPLETE · 완료", overheat: "OVERHEAT · 과열" };
  function set(s){ if (s === state) return; state = s; stateT = 0; chip.dataset.s = s; chipTxt.textContent = LABEL[s]; if (s === "ready") SFX.activate(); }
  const heatC = new T.Color(), hotC = new T.Color(0xFF3B2E);
  function update(dt, t){
    stateT += dt; ledT += dt;
    // 롤러 회전 속도: 대기 0 → READY 천천히 → 분쇄 중 빠르게
    const rT = state === "shredding" ? 15 + Math.sin(t * 9) * 3 : state === "ready" ? 2.4 : state === "complete" ? 4 : 0;
    rollV += (rT - rollV) * damp(state === "shredding" ? 6 : 2.2, dt);
    rollers.forEach((r, i) => r.rotation.x += (i ? -1 : 1) * rollV * dt);
    // 본체 진동
    vib = Math.max(state === "shredding" ? .55 : 0, vib - dt * 3);
    headG.position.set((Math.random() - .5) * .05 * vib, (Math.random() - .5) * .04 * vib, (Math.random() - .5) * .03 * vib);
    g.position.x = (Math.random() - .5) * .012 * vib;
    // LED
    const blink = Math.sin(ledT * 14) > 0 ? 1 : .25;
    LED.pwr.emissiveIntensity = state === "overheat" ? (Math.sin(ledT * 10) > 0 ? 2.2 : .2) : .9 + Math.sin(t * 2) * .25;
    LED.pwr.emissive.setHex(state === "overheat" ? 0xFF3B2E : 0x7BEA6A);
    LED.ready.emissiveIntensity = state === "ready" ? 1.6 + Math.sin(ledT * 9) * .7 : state === "shredding" ? .6 : .05;
    LED.run.emissiveIntensity = state === "shredding" ? 2 * blink : state === "complete" ? 2.2 : .05;
    LED.run.emissive.setHex(state === "complete" ? 0xBDF162 : 0xFF8A2A);
    const sc = state === "ready" ? 0xFFC93C : state === "shredding" ? 0xFF8A2A : state === "complete" ? 0xBDF162 : state === "overheat" ? 0xFF3B2E : 0xffffff;
    stripM.emissive.setHex(sc); stripM.emissiveIntensity = state === "idle" ? .12 + Math.sin(t * 1.6) * .06 : state === "ready" ? 1.4 + Math.sin(ledT * 9) * .6 : state === "overheat" ? 1.6 * blink : 1.8;
    // HEAT 세그먼트 + 과열 시 본체가 붉게
    const hv = HeatSystem.v / 100;
    heatSeg.forEach((m, i) => { const on = hv * 8 > i + .2; heatC.setHSL(lerp(.3, 0, i / 7), .9, .55); if (on) m.emissive.copy(heatC); else m.emissive.setRGB(0, 0, 0); m.emissiveIntensity = on ? 1.4 : 0; });
    const red = state === "overheat" ? .35 + Math.sin(t * 8) * .25 : Math.max(0, hv - .7) * .5;
    steel.emissive.copy(hotC); steel.emissiveIntensity = red;
    rubber.emissive.copy(hotC); rubber.emissiveIntensity = red * .5;
  }
  function kick(v){ vib = Math.max(vib, v); }
  function openHatch(k){ flaps.forEach((f, i) => f.rotation.z = (i ? 1 : -1) * k * 1.25); }
  return { g, set, update, kick, openHatch, get state(){ return state; }, get stateT(){ return stateT; } };
})();

/* ---------- 로딩 패드 (선택한 아이템이 대기하는 자리) ---------- */
const PAD = new T.Vector3(4.1, 0, 1.3);
const padG = new T.Group(); scene.add(padG);
{ padG.add(mesh(new T.CylinderGeometry(.95, 1.02, .14, 48), M.plastic(0x3A3345, { roughness: .5 }), [0, .07, 0]));
  const top = canvasTex(512, 512, (x, w) => { x.fillStyle = "#4A4356"; x.beginPath(); x.arc(256, 256, 256, 0, 7); x.fill(); x.strokeStyle = "#BDF162"; x.lineWidth = 18; x.beginPath(); x.arc(256, 256, 216, 0, 7); x.stroke();
    x.setLineDash([22, 20]); x.lineWidth = 6; x.strokeStyle = "rgba(255,255,255,.45)"; x.beginPath(); x.arc(256, 256, 170, 0, 7); x.stroke(); x.setLineDash([]);
    x.fillStyle = "#BDF162"; x.font = `700 54px ${MONO}`; x.textAlign = "center"; x.fillText("LOAD", 256, 274); });
  const t = mesh(new T.CircleGeometry(.95, 48), new T.MeshStandardMaterial({ map: top, roughness: .6 }), [0, .145, 0], [-Math.PI / 2, 0, 0]); padG.add(t); }

/* ======================================================================
   파편 1 — 분쇄통 안에 차곡차곡 쌓이는 조각 (높이 격자로 쌓임)
   ====================================================================== */
const GX = 18, GZ = 5;
const Debris = {
  list: [], grid: new Float32Array(GX * GZ).fill(BIN.y0), cleaning: 0, MAX: 420,
  cell(x, z){ const i = clamp(Math.floor((x - BIN.x0) / (BIN.x1 - BIN.x0) * GX), 0, GX - 1), j = clamp(Math.floor((z - BIN.z0) / (BIN.z1 - BIN.z0) * GZ), 0, GZ - 1); return j * GX + i; },
  spawn(obj, thick, o = {}){
    if (this.cleaning) return;
    if (this.list.length >= this.MAX){ const old = this.list.shift(); scene.remove(old.m); }
    const m = obj; m.position.set(o.x ?? rand(-1.35, 1.35), o.y ?? 2.52, o.z ?? rand(-.32, .32)); m.rotation.set(rand(0, 6), rand(0, 6), rand(0, 6));
    m.traverse(c => { if (c.isMesh){ c.castShadow = false; c.receiveShadow = true; } });
    scene.add(m);
    const flat = new T.Quaternion().setFromEuler(new T.Euler(o.flatX ?? 0, rand(0, Math.PI * 2), o.flatZ ?? 0));
    this.list.push({ m, thick, v: new T.Vector3(rand(-1.2, 1.2), rand(-1.5, .2), rand(-.6, 1.4)), w: new T.Vector3(rand(-8, 8), rand(-8, 8), rand(-8, 8)), flat, rest: false, k: 0 });
  },
  step(dt){
    const q = new T.Quaternion();
    for (const d of this.list){
      if (this.cleaning){ d.v.y -= 14 * dt; d.m.position.y += d.v.y * dt; continue; }
      if (d.rest){ if (d.k < 1){ d.k = Math.min(1, d.k + dt * 7); d.m.quaternion.slerp(d.flat, d.k); } continue; }
      d.v.y -= 13 * dt; d.m.position.addScaledVector(d.v, dt);
      const p = d.m.position;
      if (p.x < BIN.x0 + .12){ p.x = BIN.x0 + .12; d.v.x = Math.abs(d.v.x) * .4; } if (p.x > BIN.x1 - .12){ p.x = BIN.x1 - .12; d.v.x = -Math.abs(d.v.x) * .4; }
      if (p.z < BIN.z0 + .1){ p.z = BIN.z0 + .1; d.v.z = Math.abs(d.v.z) * .4; } if (p.z > BIN.z1 - .1){ p.z = BIN.z1 - .1; d.v.z = -Math.abs(d.v.z) * .4; }
      const wl = d.w.length(); if (wl > 1e-3){ q.setFromAxisAngle(d.w.clone().divideScalar(wl), wl * dt); d.m.quaternion.premultiply(q); }
      const c = this.cell(p.x, p.z), restY = this.grid[c] + d.thick * .5;
      if (p.y <= restY){ // 착지 → 겹쳐 쌓임
        p.y = restY; d.rest = true; d.k = 0;
        const i = c % GX, j = (c / GX) | 0;
        this.grid[c] += d.thick * .62;
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { const ii = i + a, jj = j + b; if (ii >= 0 && ii < GX && jj >= 0 && jj < GZ) this.grid[jj * GX + ii] += d.thick * .2; });
      }
    }
    if (this.cleaning){
      this.cleaning -= dt; Machine.openHatch(Math.min(1, (1.4 - this.cleaning) * 3) * (this.cleaning > .25 ? 1 : this.cleaning / .25));
      this.list = this.list.filter(d => { if (d.m.position.y > -1) return true; scene.remove(d.m); return false; });
      if (this.cleaning <= 0){ this.cleaning = 0; this.list.forEach(d => scene.remove(d.m)); this.list = []; this.grid.fill(BIN.y0); Machine.openHatch(0); }
    }
  },
  fill(){ let s = 0, mx = 0; for (const h of this.grid){ s += h - BIN.y0; mx = Math.max(mx, h - BIN.y0); } const H = BIN.y1 - BIN.y0 - .3; // 쌓인 높이 · 조각 수 중 큰 값
    return clamp(Math.max(s / this.grid.length / (H * .45), mx / H * .9, this.list.length / (this.MAX * .9)), 0, 1); },
  clean(){ if (this.cleaning || !this.list.length) return false; this.cleaning = 1.4; this.list.forEach(d => { d.rest = false; d.v.set(0, rand(-.5, 0), 0); }); SFX.flush(); return true; }
};

/* 파편 2 — 투입구에서 튀어나와 바닥에 떨어지는 조각 */
const Fly = {
  list: [], MAX: 70, half: 6,
  spawn(obj, pos, v, w, life = rand(2.4, 3.2)){
    if (this.list.length >= this.MAX){ const o = this.list.shift(); scene.remove(o.m); }
    obj.position.copy(pos); obj.traverse(c => { if (c.isMesh){ c.castShadow = true; c.receiveShadow = true; } }); scene.add(obj);
    this.list.push({ m: obj, v, w, t: 0, life, r: obj.userData.r || .12, s0: obj.scale.x });
  },
  floorAt(x, z, y){
    if (Math.abs(x) < RIM.ow / 2 && Math.abs(z) < RIM.od / 2){ if (Math.abs(x) < RIM.iw / 2 - .05 && Math.abs(z) < RIM.id / 2 - .05) return y > RIM.y1 ? RIM.y0 : -9; return RIM.y1; }
    if (Math.abs(x) < HEAD.w / 2 && Math.abs(z) < HEAD.d / 2 && y > HEAD.y1 - .2) return HEAD.y1;
    if (Math.hypot(x - PAD.x, z - PAD.z) < .85 && y > .1) return .13;
    return 0;
  },
  step(dt){
    const q = new T.Quaternion();
    for (const f of this.list){
      f.t += dt; const p = f.m.position;
      f.v.y -= 9.8 * dt; p.addScaledVector(f.v, dt);
      if (Math.abs(p.x) > this.half){ p.x = Math.sign(p.x) * this.half; f.v.x *= -.4; }
      if (p.z > 5.5){ p.z = 5.5; f.v.z *= -.4; } if (p.z < -3){ p.z = -3; f.v.z *= -.4; }
      const fy = this.floorAt(p.x, p.z, p.y) + f.r * .5;
      if (fy < -5 && p.y < RIM.y0 + .1){ f.t = f.life; } // 투입구 안으로 다시 들어감
      else if (p.y < fy){ p.y = fy; if (f.v.y < -1.2) SFX.clink(.6); f.v.y = -f.v.y * .38; f.v.x *= .7; f.v.z *= .7; f.w.multiplyScalar(.7); if (Math.abs(f.v.y) < .4) f.v.y = 0; }
      const wl = f.w.length(); if (wl > 1e-3){ q.setFromAxisAngle(f.w.clone().divideScalar(wl), wl * dt); f.m.quaternion.premultiply(q); }
      if (f.t > f.life - .4) f.m.scale.setScalar(f.s0 * Math.max(.001, (f.life - f.t) / .4));
    }
    this.list = this.list.filter(f => { if (f.t < f.life) return true; scene.remove(f.m); return false; });
  }
};
const sparks = new Kit.Sparks(scene, 1400, { size: .07, opacity: 1 });
const HOP = new T.Vector3(0, RIM.y1 + .05, 0);

/* ======================================================================
   공용 파편 모델 (공유 지오메트리 · 재질 → 반복 생성해도 가벼움)
   ====================================================================== */
const SH = {}; // shared
function shared(key, make){ return SH[key] || (SH[key] = make()); }
const COLORS = [0xBDF162, 0xF4A6B8, 0xACA0CC, 0xFFD45E, 0x9FD3EE, 0xFF8E6E];
// 종이 조각: 길고 얇은, 살짝 말린 띠
function paperStrip(){
  const geos = shared("stripG", () => Array.from({ length: 6 }, (_, k) => { const h = rand(.5, .95), g = new T.PlaneGeometry(.11, h, 1, 8); const p = g.attributes.position; for (let i = 0; i < p.count; i++){ const y = p.getY(i); p.setZ(i, Math.sin(y * rand(5, 9) + k) * .05); }
    const uv = g.attributes.uv, u0 = rand(.1, .8), v0 = rand(0, .4); for (let i = 0; i < uv.count; i++){ uv.setX(i, u0 + uv.getX(i) * .07); uv.setY(i, v0 + uv.getY(i) * h / 2.1); } g.computeVertexNormals(); return g; }));
  const mats = shared("stripM", () => [M.paper(TEX.doc("report", 3)), M.paper(TEX.doc("memo", 4)), M.paper(TEX.doc("report", 6))]);
  const m = new T.Mesh(geos[rand(0, geos.length) | 0], mats[rand(0, mats.length) | 0]); m.userData.r = .06; return m;
}
// 골판지 조각: 불규칙한 다각형 + 골판지 단면
const cardTex = (seed = 1, mega = false) => TEX.wood ? shared("cardT" + seed + mega, () => canvasTex(512, 512, (x, w, h) => {
  x.fillStyle = mega ? "#D9A15F" : "#C99A62"; x.fillRect(0, 0, w, h);
  x.globalAlpha = .22; x.globalCompositeOperation = "multiply"; x.drawImage(Kit.noiseCanvas(256, 30, 3, seed, 1.4), 0, 0, w, h); x.globalAlpha = 1; x.globalCompositeOperation = "source-over";
  for (let i = 0; i < w; i += 9){ x.fillStyle = "rgba(120,80,40,.07)"; x.fillRect(i, 0, 3, h); }
})) : null;
function cardChip(mega){
  const geos = shared("chipG", () => Array.from({ length: 7 }, () => { const s = new T.Shape(), n = 5 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++){ const a = i / n * Math.PI * 2 + rand(-.3, .3), r = rand(.1, .24); i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r * .8) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r * .8); }
    const g = new T.ExtrudeGeometry(s, { depth: .045, bevelEnabled: false }); g.translate(0, 0, -.022); return g; }));
  const mats = shared("chipM" + !!mega, () => [new T.MeshStandardMaterial({ map: cardTex(2, mega), roughness: .95 }), new T.MeshStandardMaterial({ color: mega ? 0xB57F45 : 0x9C7144, roughness: 1 })]);
  const m = new T.Mesh(geos[rand(0, geos.length) | 0], mats); m.userData.r = .12; return m;
}
// 금속 조각 · 찌그러진 캔
function metalShard(colored){
  const geos = shared("shardG", () => Array.from({ length: 5 }, () => { const s = new T.Shape(); s.moveTo(rand(-.12, -.05), rand(-.1, -.04)); s.lineTo(rand(.05, .14), rand(-.08, 0)); s.lineTo(rand(-.04, .06), rand(.06, .14)); s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: .015, bevelEnabled: false }); g.translate(0, 0, -.008); return g; }));
  const mats = shared("shardM", () => [M.metal(0xD7DBE2, { roughness: .18 }), M.metal(0xF4A6B8, { roughness: .25, metalness: .7 }), M.metal(0xBDF162, { roughness: .25, metalness: .7 })]);
  const m = new T.Mesh(geos[rand(0, geos.length) | 0], colored ? mats[1 + (Math.random() * 2 | 0)] : mats[0]); m.userData.r = .08; return m;
}
// 장난감 블록
function brickMesh(col){
  const geo = shared("brickG", () => rboxGeo(.44, .27, .3, .035, 2)), stud = shared("studG", () => new T.CylinderGeometry(.065, .065, .07, 16));
  const mat = shared("brickM" + col, () => M.plastic(col, { roughness: .25, clearcoat: .9 }));
  const g = new T.Group(); g.add(mesh(geo, mat)); [[-.1, 0], [.1, 0]].forEach(([x]) => g.add(mesh(stud, mat, [x, .17, 0]))); g.userData.r = .18; return g;
}
function brickHalf(col){ const geo = shared("halfG", () => rboxGeo(.21, .27, .3, .03, 2)), mat = shared("brickM" + col, () => M.plastic(col, { roughness: .25, clearcoat: .9 })); const m = mesh(geo, mat); m.userData.r = .12; return m; }
// 키캡 · 기판 조각 · 스프링
const KEY_COLS = { base: 0xF1ECDD, acc: [0xF4A6B8, 0xBDF162, 0xACA0CC] };
function keycap(col){ const geo = shared("capG", () => rboxGeo(.17, .1, .17, .025, 2)), mat = shared("capM" + col, () => M.plastic(col, { roughness: .4, clearcoat: .4 })); const m = mesh(geo, mat); m.userData.r = .08; return m; }
function pcbChip(){ const geo = shared("pcbG", () => new T.BoxGeometry(.3, .025, .2)), mat = shared("pcbM", () => new T.MeshStandardMaterial({ map: canvasTex(128, 96, (x, w, h) => { x.fillStyle = "#2F8F5B"; x.fillRect(0, 0, w, h); x.strokeStyle = "#E3C46A"; x.lineWidth = 2; for (let i = 0; i < 6; i++){ x.beginPath(); x.moveTo(rand(0, w), 0); x.lineTo(rand(0, w), h); x.stroke(); } x.fillStyle = "#222"; x.fillRect(40, 30, 40, 30); }), roughness: .5 }));
  const m = mesh(geo, mat); m.userData.r = .1; return m; }
function spring(){ const geo = shared("sprG", () => { const pts = []; for (let i = 0; i <= 60; i++){ const a = i / 60 * Math.PI * 10; pts.push(new T.Vector3(Math.cos(a) * .035, i / 60 * .14 - .07, Math.sin(a) * .035)); } return new T.TubeGeometry(new T.CatmullRomCurve3(pts), 80, .008, 5); });
  const m = mesh(geo, shared("sprM", () => M.metal(0xCFD3DA))); m.userData.r = .06; return m; }
function confetti(){ const geo = shared("confG", () => new T.PlaneGeometry(.1, .16)), mats = shared("confM", () => COLORS.map(c => new T.MeshStandardMaterial({ color: c, side: T.DoubleSide, roughness: .6 }))); const m = new T.Mesh(geo, mats[rand(0, mats.length) | 0]); m.userData.r = .05; return m; }

/* ======================================================================
   아이템 정의 — 모델 · 분쇄 애니메이션 · 파편 · 사운드 · 점수가 아이템마다 다름
   ====================================================================== */
const up = new T.Vector3(0, 1, 0);
const vTmp = new T.Vector3(), vTmp2 = new T.Vector3();
function hopPos(x = rand(-1.1, 1.1)){ return new T.Vector3(x, CLIP_Y + .05, rand(-.15, .15)); }
function ejectVel(k = 1){ const s = Math.random() < .5 ? -1 : 1; return new T.Vector3(s * rand(1.2, 3.2), rand(3.4, 5.2) * k, rand(.4, 1.5)); } // 양옆 바닥으로 떨어지도록
function spin(k = 10){ return new T.Vector3(rand(-k, k), rand(-k, k), rand(-k, k)); }
const ITEMS = [
  { id: "paper", name: "PAPER", sub: "지긋지긋한 서류 · 길게 찢어짐", score: 100, heat: 13, time: 1.5,
    hold: [-.22, .32, .08], feed: [0, 0, 0], thumb: [-.1, .4, .05],
    make(){
      const g = new T.Group(), seed = (Math.random() * 9 | 0) + 1, map = TEX.doc(seed % 3 === 0 ? "memo" : "report", seed), mat = M.paper(map, { roughness: .9 });
      const W = 1.5, H = 2.0, N = 12, strips = [];
      for (let i = 0; i < N; i++){
        const geo = new T.PlaneGeometry(W / N, H, 1, 12), uv = geo.attributes.uv, p = geo.attributes.position;
        for (let k = 0; k < uv.count; k++) uv.setX(k, (i + uv.getX(k)) / N);
        const cx = -W / 2 + (i + .5) * W / N;
        for (let k = 0; k < p.count; k++){ const x = cx + p.getX(k), y = p.getY(k); p.setZ(k, Math.sin((y / H + .5) * Math.PI) * .05 + (x / W) * (x / W) * -.16); }
        geo.computeVertexNormals();
        const m = mesh(geo, mat, [cx, 0, 0]); m.userData.i = i; g.add(m); strips.push(m);
      }
      return { group: g, mats: [mat], strips, halfFeed: H / 2 };
    },
    step(it, p, dt, t, ctx){ // 찢어짐: 띠가 벌어지고 들쭉날쭉 내려감
      const k = clamp(p * 2.6, 0, 1);
      it.strips.forEach((s, i) => { const c = i - 5.5; s.position.x = -0.75 + (i + .5) * .125 + c * .03 * k; s.position.y = -(Math.sin(i * 2.7) * .5 + .5) * .16 * k; s.rotation.z = Math.sin(i * 1.9) * .06 * k; s.position.z = Math.sin(t * 28 + i * 1.3) * .03 * k; });
      ctx.every("rip", .07, () => SFX.paperRip(rand(.8, 1.3)));
      ctx.emit(p, 30, () => Debris.spawn(paperStrip(), .035, { flatX: -Math.PI / 2 }));
      ctx.emit(p, 7, () => Fly.spawn(paperStrip(), hopPos(), ejectVel(.85), spin(9)), "fly");
      if (Math.random() < .5) sparks.burst(hopPos(), 2, { color: [0xffffff, 0xF7F4EA], min: .6, max: 1.8, g: 2, life: .8, up: 1.5 });
    },
    start(){ SFX.tear(); }, end(){ SFX.tear(); }
  },
  { id: "box", name: "CARDBOARD BOX", sub: "택배 상자 · 납작하게 압축", score: 150, heat: 18, time: 2.0,
    hold: [.22, .55, 0], feed: [0, .12, 0], thumb: [.25, .6, 0],
    make(mega = false){
      const S = mega ? 1.6 : 1, W = 1.3 * S, H = 1.05 * S, D = 1.05 * S;
      const geo = new T.BoxGeometry(W, H, D, 8, 6, 6), base = geo.attributes.position.array.slice();
      const side = canvasTex(512, 420, (x, w, h) => { x.drawImage(cardTex(1, mega).image, 0, 0, w, h);
        x.fillStyle = "rgba(70,40,20,.75)"; x.font = `700 40px ${MONO}`; x.fillText(mega ? "STRESS" : "THIS SIDE UP", 36, 70);
        x.strokeStyle = "rgba(70,40,20,.75)"; x.lineWidth = 8; [[380, 110], [440, 110]].forEach(([ax, ay]) => { x.beginPath(); x.moveTo(ax, ay + 70); x.lineTo(ax, ay); x.moveTo(ax - 20, ay + 22); x.lineTo(ax, ay); x.lineTo(ax + 20, ay + 22); x.stroke(); });
        x.save(); x.translate(160, 260); x.rotate(-.12); x.strokeStyle = "#D8473A"; x.lineWidth = 7; x.strokeRect(-120, -42, 240, 84); x.fillStyle = "#D8473A"; x.font = `700 48px ${MONO}`; x.textAlign = "center"; x.fillText(mega ? "MEGA" : "FRAGILE", 0, 16); x.restore();
        x.fillStyle = "#F7F4EA"; x.fillRect(320, 260, 150, 110); x.fillStyle = "#222"; for (let i = 0; i < 26; i++) x.fillRect(332 + i * 5, 300, i % 3 ? 2 : 3, 50);
        if (mega){ hazard(x, 0, h - 46, w, 46, 26); } });
      const top = canvasTex(512, 512, (x, w, h) => { x.drawImage(cardTex(1, mega).image, 0, 0, w, h); x.fillStyle = "rgba(236,212,160,.85)"; x.fillRect(w / 2 - 50, 0, 100, h); x.fillStyle = "rgba(255,255,255,.25)"; x.fillRect(w / 2 - 50, 0, 18, h); });
      const ms = [side, side, top, top, side, side].map(map => new T.MeshStandardMaterial({ map, roughness: .92, bumpMap: TEX.fine(), bumpScale: .2 }));
      const m = mesh(geo, ms); const g = new T.Group(); g.add(m);
      return { group: g, mats: ms, geo, base, H, mega, halfFeed: H / 2 };
    },
    // 0~38%: 위에서 납작하게 눌림(구겨짐) → 그 뒤 롤러로 끌려 들어감
    half(it, p){ const sq = ease(clamp(p / .38, 0, 1)); return it.H / 2 * (1 - .58 * sq); },
    descent(p){ return p < .38 ? p * .12 : .0456 + (p - .38) / .62 * .9544; },
    step(it, p, dt, t, ctx){
      const sq = clamp(p / .38, 0, 1), e = sq < 1 ? elastic(sq) : 1, pos = it.geo.attributes.position, b = it.base;
      for (let i = 0; i < pos.count; i++){ const x = b[i * 3], y = b[i * 3 + 1], z = b[i * 3 + 2];
        const n = (Math.sin(x * 9.1 + y * 7.3) + Math.sin(z * 11.7 - y * 5.2)) * .045 * e;
        pos.setXYZ(i, x * (1 + .12 * e) + n * .6, y * (1 - .58 * e) + n, z * (1 + .1 * e) + n * .6); }
      pos.needsUpdate = true; it.geo.computeVertexNormals();
      if (!it.thud && sq >= 1){ it.thud = 1; SFX.cardboard(); Machine.kick(1); ctx.shake(.35); }
      if (p > .38) ctx.every("card", .22, () => SFX.cardboard(.6));
      const n = it.mega ? 2.2 : 1;
      ctx.emit(p, Math.round(22 * n), () => Debris.spawn(cardChip(it.mega), .045, { flatX: 0 }));
      ctx.emit(p, Math.round(6 * n), () => Fly.spawn(cardChip(it.mega), hopPos(), ejectVel(), spin(12)), "fly");
      if (it.mega) ctx.emit(p, 26, () => Fly.spawn(confetti(), hopPos(rand(-1.4, 1.4)), ejectVel(1.15), spin(14), rand(2, 3)), "conf");
      if (Math.random() < .4 && p > .38) sparks.burst(hopPos(), 2, { color: [0xC99A62, 0x9C7144], min: .5, max: 1.6, g: 3, life: .8, up: 1.2 });
    },
    start(){ SFX.crumple(); }, end(){ SFX.thump(.8); }
  },
  { id: "can", name: "CAN", sub: "알루미늄 캔 · 빙글빙글 찌그러짐", score: 120, heat: 16, time: 1.7,
    hold: [.2, 0, .42], feed: [0, 0, Math.PI / 2], thumb: [.25, .3, .4],
    make(){
      const label = canvasTex(1024, 512, (x, w, h) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#F4A6B8"); gr.addColorStop(1, "#ED8FA6"); x.fillStyle = gr; x.fillRect(0, 0, w, h);
        x.fillStyle = "#BDF162"; x.fillRect(0, h * .68, w, 40); x.fillStyle = "#3A3345"; x.fillRect(0, h * .68 + 40, w, 10);
        x.fillStyle = "#fff"; x.font = `200px "OkDanDan", sans-serif`; x.textAlign = "center"; x.fillText("FIZZ", w * .25, h * .58); x.fillText("FIZZ", w * .75, h * .58);
        x.fillStyle = "rgba(255,255,255,.5)"; for (let i = 0; i < 18; i++){ x.beginPath(); x.arc(rand(0, w), rand(20, h * .3), rand(6, 16), 0, 7); x.fill(); } });
      const geo = new T.CylinderGeometry(.36, .36, 1.0, 40, 22, true), base = geo.attributes.position.array.slice();
      const body = new T.MeshStandardMaterial({ map: label, metalness: .55, roughness: .28, envMapIntensity: 1.2, side: T.DoubleSide });
      const alu = M.metal(0xD9DDE3, { roughness: .2 });
      const g = new T.Group(); const bm = mesh(geo, body); g.add(bm);
      const capT = mesh(new T.CylinderGeometry(.31, .36, .08, 40), alu, [0, .54, 0]), capB = mesh(new T.CylinderGeometry(.36, .31, .08, 40), alu, [0, -.54, 0]);
      g.add(capT, capB); capT.add(mesh(new T.TorusGeometry(.31, .022, 10, 40), alu, [0, .04, 0], [Math.PI / 2, 0, 0])); capT.add(mesh(new T.BoxGeometry(.14, .012, .07), alu, [.08, .05, 0]));
      return { group: g, mats: [body, alu], geo, base, capT, capB, halfFeed: .37, spin: 0 };
    },
    // 회전하며 아코디언처럼 찌그러짐
    step(it, p, dt, t, ctx){
      const c = ease(clamp(p * 1.5, 0, 1)), pos = it.geo.attributes.position, b = it.base;
      for (let i = 0; i < pos.count; i++){ const x = b[i * 3], y = b[i * 3 + 1], z = b[i * 3 + 2], a = Math.atan2(z, x);
        const r = 1 + .2 * c * Math.sin(y * 15 + a * 3) + .1 * c * Math.sin(a * 5 + y * 4); pos.setXYZ(i, x * r, y * (1 - .6 * c), z * r); }
      pos.needsUpdate = true; it.geo.computeVertexNormals();
      it.capT.position.y = .54 * (1 - .6 * c); it.capB.position.y = -.54 * (1 - .6 * c); it.capT.rotation.z = c * .4; it.capB.rotation.z = -c * .3;
      it.spin += dt * (6 + c * 14); it.group.rotation.x = it.spin;
      ctx.every("metal", .16, () => SFX.metal());
      ctx.emit(p, 14, () => Debris.spawn(metalShard(Math.random() < .5), .03, { flatX: 0 }));
      ctx.emit(p, 6, () => Fly.spawn(metalShard(true), hopPos(), ejectVel(), spin(16)), "fly");
      if (Math.random() < .7) sparks.burst(hopPos(), 3, { color: [0xFFF3B0, 0xFFD45E, 0xffffff], min: 1.5, max: 4, g: 6, life: .5, up: 2 });
    },
    start(){ SFX.metal(); },
    end(){ // 마지막: 납작하게 압축된 캔이 통으로 떨어짐
      const geo = shared("puckG", () => { const g = new T.CylinderGeometry(.44, .44, .13, 28, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++){ const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x); const r = 1 + .08 * Math.sin(a * 7); p.setXYZ(i, x * r, p.getY(i) + Math.sin(a * 5) * .03, z * r); } g.computeVertexNormals(); return g; });
      const mat = shared("puckM", () => new T.MeshStandardMaterial({ color: 0xF4A6B8, metalness: .6, roughness: .3 }));
      const m = mesh(geo, mat); m.userData.r = .2; Debris.spawn(m, .13, { flatX: 0 }); SFX.thump(.5);
    }
  },
  { id: "blocks", name: "TOY BLOCKS", sub: "장난감 블록 · 사방으로 흩어짐", score: 130, heat: 15, time: 1.6,
    hold: [.18, .5, 0], feed: [0, 0, 0], thumb: [.2, .55, 0],
    make(){
      const g = new T.Group(), lay = [[-.23, 0], [.23, 0], [0, .28], [-.23, .56], [.23, .56], [0, .84], [-.12, 1.12], [.16, 1.12]], bricks = [];
      const mats = [];
      lay.forEach(([x, y], i) => { const col = COLORS[i % COLORS.length], mat = M.plastic(col, { roughness: .25, clearcoat: .9 }); mats.push(mat);
        const b = new T.Group(); b.add(mesh(shared("brickG", () => rboxGeo(.44, .27, .3, .035, 2)), mat)); [-.1, .1].forEach(sx => b.add(mesh(shared("studG", () => new T.CylinderGeometry(.065, .065, .07, 16)), mat, [sx, .17, 0])));
        b.position.set(x, y - .56, 0); b.rotation.y = rand(-.15, .15); b.userData = { col, y0: y - .56, x0: x, ok: true }; g.add(b); bricks.push(b); });
      return { group: g, mats, bricks, halfFeed: .74 };
    },
    // 블록이 하나씩 분리되어 튀어나오거나 통으로 떨어짐
    step(it, p, dt, t, ctx){
      it.bricks.forEach((b, i) => {
        if (!b.userData.ok) return;
        b.position.x = b.userData.x0 + Math.sin(t * 40 + i) * .03 * Math.min(1, p * 4); b.rotation.z = Math.sin(t * 33 + i * 2) * .08 * Math.min(1, p * 4);
        b.getWorldPosition(vTmp);
        if (vTmp.y < CLIP_Y + .2){
          b.userData.ok = false; it.group.remove(b); SFX.blocks();
          if (i % 2 === 0) Fly.spawn(brickMesh(b.userData.col), new T.Vector3(vTmp.x, CLIP_Y + .25, rand(-.1, .1)), ejectVel(1.2), spin(14), rand(2.6, 3.4));
          else Debris.spawn(brickMesh(b.userData.col), .25, { x: clamp(vTmp.x, -1.3, 1.3) });
          if (Math.random() < .6) Debris.spawn(brickHalf(b.userData.col), .25);
          sparks.burst(vTmp.set(vTmp.x, CLIP_Y + .2, 0), 8, { color: [b.userData.col, 0xffffff], min: 1, max: 3, g: 5, life: .6, up: 2 });
        }
      });
    },
    start(){ SFX.blocks(); }, end(){ SFX.blocks(); }
  },
  { id: "keyboard", name: "KEYBOARD", sub: "낡은 키보드 · 키캡이 톡톡", score: 220, heat: 24, time: 2.3,
    hold: [.62, -.12, .04], feed: [Math.PI / 2, 0, 0], thumb: [.75, -.2, .05],
    make(){
      const g = new T.Group(), shell = M.plastic(0xD8D0BC, { roughness: .5, clearcoat: .25 }), capM = M.plastic(KEY_COLS.base, { roughness: .42, clearcoat: .4 });
      g.add(mesh(rboxGeo(2.5, .16, .88, .06), shell));
      g.add(mesh(new T.BoxGeometry(2.34, .02, .74), M.plastic(0x8E8778, { roughness: .7 }), [0, .085, .02]));
      const keys = [], capG = shared("capG", () => rboxGeo(.17, .1, .17, .025, 2)), accM = KEY_COLS.acc.map(c => M.plastic(c, { roughness: .4, clearcoat: .4 }));
      for (let r = 0; r < 4; r++) for (let c = 0; c < 12; c++){
        const acc = (r === 0 && c === 0) ? 0 : (r === 2 && c === 11) ? 1 : (r === 3 && (c === 0 || c === 11)) ? 2 : -1;
        const k = mesh(capG, acc >= 0 ? accM[acc] : capM, [-1.025 + c * .186, .14, -.29 + r * .186]); k.userData = { col: acc >= 0 ? KEY_COLS.acc[acc] : KEY_COLS.base, ok: true }; g.add(k); keys.push(k);
      }
      const sp = mesh(rboxGeo(.95, .1, .17, .025, 2), capM, [0, .14, .454]); sp.userData = { col: KEY_COLS.base, ok: true, big: true }; g.add(sp); keys.push(sp);
      return { group: g, mats: [shell, capM, ...accM], keys, halfFeed: .45 };
    },
    // 내려갈수록 키캡이 하나씩 톡톡 분리되어 흩어짐
    step(it, p, dt, t, ctx){
      it.keys.forEach(k => {
        if (!k.userData.ok) return;
        k.getWorldPosition(vTmp);
        if (vTmp.y < CLIP_Y + .32 + Math.random() * .1){
          k.userData.ok = false; it.group.remove(k); SFX.key();
          const cap = keycap(k.userData.col); if (k.userData.big) cap.scale.set(4, 1, 1);
          if (Math.random() < .62) Fly.spawn(cap, vTmp.clone().setZ(.35), ejectVel(1.05), spin(16), rand(2.2, 3));
          else Debris.spawn(cap, .1, { x: clamp(vTmp.x, -1.3, 1.3) });
        }
      });
      ctx.emit(p, 6, () => Debris.spawn(pcbChip(), .03));
      ctx.emit(p, 6, () => Fly.spawn(Math.random() < .5 ? spring() : pcbChip(), hopPos(), ejectVel(.9), spin(18)), "fly");
      ctx.emit(p, 10, () => Debris.spawn(Math.random() < .5 ? spring() : keycap(KEY_COLS.base), .06), "d2");
      ctx.every("crack", .3, () => SFX.crack());
      if (Math.random() < .5) sparks.burst(hopPos(), 2, { color: [0xD8D0BC, 0x8E8778], min: .5, max: 1.6, g: 3, life: .6, up: 1.2 });
    },
    start(){ SFX.plasticBreak(); }, end(){ SFX.plasticBreak(); }
  }
];
// 보너스: MEGA STRESS CRATE — 골판지 상자 애니메이션을 크게 + 색종이 + 3배 점수
const MEGA = { ...ITEMS[1], id: "mega", name: "MEGA CRATE", sub: "보너스 · 점수 x3", score: 600, heat: 34, time: 3.0, mega: true,
  make(){ return ITEMS[1].make(true); }, hold: [.18, .5, 0], feed: [0, 0, 0], thumb: [.2, .55, 0],
  start(){ SFX.mega(); }, end(){ SFX.thump(1.2); SFX.mega(); } };
/* ---------- 사진 업로드 아이템: 내 사진 → 폴라로이드 인화 → 띠로 길게 찢어짐 (사진은 이 브라우저 안에서만 사용 · 저장/전송 없음) ---------- */
const Photo = (() => {
  let tex, ver = 0, ready = false;
  function draw(src){
    const [c, x] = Kit.canvas(512, 600); x.fillStyle = "#FBFAF6"; x.fillRect(0, 0, 512, 600);
    const ix = 26, iy = 26, iw = 460, ih = 460;
    if (src){ const sw = src.width, sh = src.height, k = Math.max(iw / sw, ih / sh), dw = sw * k, dh = sh * k; x.save(); x.beginPath(); x.rect(ix, iy, iw, ih); x.clip(); x.drawImage(src, ix + (iw - dw) / 2, iy + (ih - dh) / 2, dw, dh); x.restore(); }
    else { x.fillStyle = "#E2DFEC"; x.fillRect(ix, iy, iw, ih); x.fillStyle = "#8B858C"; x.textAlign = "center"; x.font = `700 40px ${MONO}`; x.fillText("+ PHOTO", 256, 250); x.font = `500 22px ${MONO}`; x.fillText("UPLOAD YOUR STRESS", 256, 292); }
    x.strokeStyle = "rgba(58,51,69,.12)"; x.lineWidth = 3; x.strokeRect(ix, iy, iw, ih);
    x.fillStyle = "#3A3345"; x.textAlign = "center"; x.font = `46px "OkDanDan", sans-serif`; x.fillText("MY STRESS", 256, 556);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  tex = draw(null);
  return {
    get tex(){ return tex; }, get ver(){ return ver; }, get ready(){ return ready; },
    async set(file){
      if (!file || !/^image\//.test(file.type)) throw Object.assign(new Error("type"), { code: "type" });
      if (file.size > 25e6) throw Object.assign(new Error("size"), { code: "size" });
      let src;
      try { src = await createImageBitmap(file); }
      catch (e){ src = await new Promise((res, rej) => { const i = new Image(), u = URL.createObjectURL(file); i.onload = () => { URL.revokeObjectURL(u); res(i); }; i.onerror = () => rej(Object.assign(new Error("decode"), { code: "decode" })); i.src = u; }); }
      tex = draw(src); ver++; ready = true; if (src.close) src.close();
      window.dispatchEvent(new Event("photo-changed"));
    }
  };
})();
function photoStrip(){
  const geos = shared("photoStripG", () => Array.from({ length: 6 }, (_, k) => { const h = rand(.45, .8), g = new T.PlaneGeometry(.12, h, 1, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getY(i) * rand(5, 9) + k) * .05);
    const uv = g.attributes.uv, u0 = rand(.08, .82), v0 = rand(.12, .6); for (let i = 0; i < uv.count; i++){ uv.setX(i, u0 + uv.getX(i) * .08); uv.setY(i, v0 + uv.getY(i) * h / 1.7); } g.computeVertexNormals(); return g; }));
  const mat = shared("photoStripM" + Photo.ver, () => M.paper(Photo.tex, { roughness: .75 }));
  const m = new T.Mesh(geos[rand(0, geos.length) | 0], mat); m.userData.r = .06; return m;
}
const PHOTO = { id: "photo", name: "MY PHOTO", sub: "내가 올린 사진 · 길게 찢어짐", score: 180, heat: 14, time: 1.6, photo: true,
  hold: [-.18, .3, .06], feed: [0, 0, 0], thumb: [-.08, .35, .04],
  make(){
    const g = new T.Group(), mat = M.paper(Photo.tex, { roughness: .75 }), W = 1.4, H = 1.64, N = 12, strips = [];
    for (let i = 0; i < N; i++){
      const geo = new T.PlaneGeometry(W / N, H, 1, 12), uv = geo.attributes.uv, p = geo.attributes.position;
      for (let k = 0; k < uv.count; k++) uv.setX(k, (i + uv.getX(k)) / N);
      const cx = -W / 2 + (i + .5) * W / N;
      for (let k = 0; k < p.count; k++){ const x = cx + p.getX(k), y = p.getY(k); p.setZ(k, Math.sin((y / H + .5) * Math.PI) * .04 + (x / W) * (x / W) * -.12); }
      geo.computeVertexNormals();
      const m = mesh(geo, mat, [cx, 0, 0]); m.userData.bx = cx; g.add(m); strips.push(m);
    }
    return { group: g, mats: [mat], strips, halfFeed: H / 2 };
  },
  step(it, p, dt, t, ctx){ // 종이와 같은 방식: 띠가 벌어지며 들쭉날쭉 내려감
    const k = clamp(p * 2.6, 0, 1);
    it.strips.forEach((s, i) => { const c = i - 5.5; s.position.x = s.userData.bx + c * .03 * k; s.position.y = -(Math.sin(i * 2.7) * .5 + .5) * .16 * k; s.rotation.z = Math.sin(i * 1.9) * .06 * k; s.position.z = Math.sin(t * 28 + i * 1.3) * .03 * k; });
    ctx.every("rip", .07, () => SFX.paperRip(rand(.8, 1.3)));
    ctx.emit(p, 30, () => Debris.spawn(photoStrip(), .035, { flatX: -Math.PI / 2 }));
    ctx.emit(p, 8, () => Fly.spawn(photoStrip(), hopPos(), ejectVel(.85), spin(9)), "fly");
    if (Math.random() < .5) sparks.burst(hopPos(), 2, { color: [0xffffff, 0xF7F4EA], min: .6, max: 1.8, g: 2, life: .8, up: 1.5 });
  },
  start(){ SFX.tear(); }, end(){ SFX.tear(); }
};
const ITEM_BY_ID = Object.fromEntries([...ITEMS, MEGA, PHOTO].map(i => [i.id, i]));

/* ======================================================================
   분쇄 파이프라인 Shredder — 투입(정렬 · 빨려 들어감) → 분쇄 → 배출 → 완료
   입력과 독립: Shredder.feed(인스턴스)만 호출하면 됨
   ====================================================================== */
const Shredder = {
  job: null,
  get busy(){ return !!this.job || HeatSystem.hot; },
  feed(inst){
    if (this.job) return false;
    inst.state = "feed";
    const def = inst.def, q0 = inst.group.quaternion.clone(), q1 = new T.Quaternion().setFromEuler(new T.Euler(...def.feed));
    const x = clamp(inst.group.position.x, -1.45 + .1, 1.45 - .1) * (def.id === "paper" || def.id === "keyboard" || def.mega ? .25 : .6);
    this.job = { inst, def, phase: "align", t: 0, q0, q1, from: inst.group.position.clone(), x, s0: inst.group.scale.x, emitted: {}, timers: {}, motor: null };
    Machine.set("shredding"); SFX.motorStart(); UI.lock(true);
    return true;
  },
  ctx(job){ return {
    emit: (p, n, fn, key = "d") => { const want = Math.floor(p * n + 1e-6), have = job.emitted[key] || 0; for (let i = have; i < want; i++) fn(); job.emitted[key] = Math.max(have, want); },
    every: (key, dt, fn) => { job.timers[key] = (job.timers[key] ?? 0) - this._dt; if (job.timers[key] <= 0){ job.timers[key] = dt * rand(.75, 1.3); fn(); } },
    shake: v => View.shake(v)
  }; },
  update(dt, t){
    const j = this.job; if (!j) return;
    this._dt = dt; j.t += dt; const it = j.inst, g = it.group, def = j.def;
    const half = p => def.half ? def.half(it, p) : it.halfFeed;
    if (j.phase === "align"){ // 투입구 위로 정렬하며 회전
      const k = easeIO(clamp(j.t / .38, 0, 1)), topY = CLIP_Y + half(0) + .4;
      g.position.set(lerp(j.from.x, j.x, k), lerp(j.from.y, topY, k), lerp(j.from.z, 0, k));
      g.quaternion.copy(j.q0).slerp(j.q1, k); g.scale.setScalar(lerp(j.s0, 1, k));
      if (k >= 1){ j.phase = "bite"; j.t = 0; g.traverse(o => { if (o.isMesh){ const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => { m.clippingPlanes = [clipPlane]; m.needsUpdate = true; }); } }); }
    } else if (j.phase === "bite"){ // 롤러가 물어 당김
      const k = clamp(j.t / .16, 0, 1); g.position.y = CLIP_Y + half(0) + .4 * (1 - k * k);
      if (k >= 1){ j.phase = "shred"; j.t = 0; Machine.kick(1.2); View.shake(.4); def.start && def.start(); j.motor = SFX.loop("motor"); j.motor.set(.22, 520); sparks.burst(HOP, 16, { color: [0xffffff, 0xFFD45E], min: 1, max: 3, g: 5, life: .5, up: 2 }); }
    } else if (j.phase === "shred"){
      const T0 = def.time, raw = clamp(j.t / T0, 0, 1);
      const p = clamp(raw + Math.sin(j.t * 26) * .006 * (1 - raw), 0, 1); // 롤러가 덜컥덜컥 물어 당기는 느낌
      const h = half(p), dsc = def.descent ? def.descent(p) : p;
      g.position.y = CLIP_Y + h - dsc * (2 * h + .12);
      g.position.x = j.x + Math.sin(j.t * 31) * .025; g.position.z = Math.sin(j.t * 23) * .02;
      def.step(it, p, dt, j.t, this.ctx(j));
      if (j.motor) j.motor.set(.2 + Math.sin(j.t * 17) * .05, 420 + Math.sin(j.t * 5) * 120);
      if (raw >= 1){ j.phase = "out"; j.t = 0; def.end && def.end(); j.motor && j.motor.stop(); g.visible = false; }
    } else if (j.phase === "out"){ // 남은 파편 배출 후 완료
      if (j.t > .35){ this.complete(j); }
    }
  },
  complete(j){
    const it = j.inst, def = j.def;
    disposeInst(it); this.job = null; Game.clearInst(it);
    window.dispatchEvent(new CustomEvent("shred-done", { detail: def.id }));
    const r = ScoreSystem.add(def.score);
    const over = HeatSystem.add(def.heat);
    Machine.set("complete"); Machine.kick(.5); View.shake(.25);
    UI.complete(def, r);
    if (over){ setTimeout(() => this.overheat(), 380); }
    else setTimeout(() => { if (!this.job && !HeatSystem.hot){ Machine.set(Game.inZone() ? "ready" : "idle"); UI.lock(false); } }, 520);
    if (Debris.fill() > .78 || Debris.list.length > Debris.MAX - 40) setTimeout(() => { if (Debris.clean()) UI.toast("분쇄통이 가득 찼어요 — 자동으로 비울게요"); }, 700);
    Mega.onShred(def);
  },
  overheat(){
    HeatSystem.cool = HeatSystem.COOL_TIME; Machine.set("overheat"); SFX.alarm(); SFX.steam(); UI.lock(true); UI.overheat(true);
    UI.toast("과열! 잠시 냉각한 뒤 다시 작동해요");
  }
};
function disposeInst(it){ scene.remove(it.group); it.group.traverse(o => { if (o.isMesh && o.geometry && !Object.values(SH).flat().includes(o.geometry)) o.geometry.dispose(); }); (it.mats || []).forEach(m => m.dispose && m.dispose()); }

/* ======================================================================
   Game — 아이템 선택 · 잡기 · 이동 · 놓기 (화면 좌표만 받음 → 입력 방식과 독립)
   ====================================================================== */
const Game = (() => {
  let inst = null, held = false, hover = false, tgt = new T.Vector3(), prevPos = new T.Vector3(), vel = new T.Vector3(), moveSnd = 0;
  const DRAG_Z = .45;
  const qHold = new T.Quaternion(), qFeed = new T.Quaternion(), qTilt = new T.Quaternion(), qT = new T.Quaternion(), eT = new T.Euler();
  function padSpot(){ return inst.home ? inst.home.clone() : new T.Vector3(PAD.x, .14 + inst.halfHold * .9 + .22, PAD.z); }
  function create(def, o = {}){
    const it = def.make(); it.def = def; it.state = "pad";
    const g = it.group; g.traverse(o => { if (o.isMesh){ o.castShadow = true; o.userData.item = true; } });
    g.rotation.set(...def.hold); g.updateMatrixWorld(true);
    const bb = new T.Box3().setFromObject(g); it.halfHold = (bb.max.y - bb.min.y) / 2; it.halfW = (bb.max.x - bb.min.x) / 2;
    inst = it; it.home = o.home || null; it.baseSc = o.scale || 1; it.onHome = o.onHome || null;
    g.position.copy(o.from || padSpot()); it.pop = o.noPop ? 1 : 0; it.sc = it.baseSc; g.scale.setScalar(o.noPop ? it.baseSc : .001);
    scene.add(g); return it;
  }
  function retire(it){ it.state = "retire"; it.rt = 0; }
  const retiring = [];
  return {
    get inst(){ return inst; },
    get holding(){ return held; },
    canSelect(){ return !Shredder.busy && !Debris.cleaning; },
    select(id, o){ // 아이템 선택 → 로딩 패드 위에 나타남 (o: WEBCAM AR용 home · from · scale · onHome)
      if (!this.canSelect()) return null;
      if (inst){ if (inst.onHome){ const cb = inst.onHome; inst.onHome = null; cb(); } retiring.push(inst); retire(inst); }
      const def = ITEM_BY_ID[id]; if (!def) return null;
      create(def, o); SFX.pop(.9); UI.held(id);
      if (def.mega) Mega.take();
      return inst;
    },
    clearInst(it){ if (inst === it){ inst = null; held = false; UI.held(null); } },
    hit(sx, sy){ if (!inst || inst.state === "feed") return false; const h = Kit.pick(cam, sx, sy, stage.clientWidth, stage.clientHeight, [inst.group], true); return !!h; },
    grab(sx, sy){ if (!inst || inst.state === "feed" || Shredder.busy) return false; held = true; inst.state = "drag"; this.move(sx, sy); SFX.pop(1.3); return true; },
    move(sx, sy){
      if (!held || !inst) return;
      const W = stage.clientWidth, H = stage.clientHeight;
      const ray = Kit.rayAt(cam, clamp(sx, W * .02, W * .98), clamp(sy, H * .02, H * .98), W, H);
      const t = (DRAG_Z - ray.origin.z) / ray.direction.z; ray.at(t, tgt);
      // 기계 · 바닥을 통과하지 않도록
      const hh = inst.halfHold;
      if (Math.abs(tgt.x) < HEAD.w / 2 + inst.halfW * .6) tgt.y = Math.max(tgt.y, RIM.y1 + hh * .85);
      tgt.y = Math.max(tgt.y, hh + .05); tgt.x = clamp(tgt.x, -View.halfW + .5, View.halfW - .5); tgt.y = Math.min(tgt.y, View.topY - hh);
    },
    release(){ // 투입구 안이면 분쇄 시작, 밖이면 패드로 복귀
      if (!held || !inst) return; const zone = this.inZone(); held = false;
      if (zone && !Shredder.busy){ Shredder.feed(inst); UI.dropTip(false); }
      else { inst.state = "return"; SFX.swing(); if (!Shredder.busy) Machine.set("idle"); }
    },
    discard(){ // 모드 전환 시: 분쇄 중이 아닌 물건을 즉시 정리
      if (!inst || inst.state === "feed") return; const it = inst; inst = null; held = false; UI.held(null); UI.dropTip(false);
      if (it.onHome){ const cb = it.onHome; it.onHome = null; cb(); } disposeInst(it);
    },
    cancel(){ // 들고 있던 물건을 분쇄하지 않고 안전하게 원래 자리로
      if (!inst) return; const was = held; held = false; inst.auto = 0;
      if (inst.state !== "feed") inst.state = "return"; UI.dropTip(false);
      if (was && !Shredder.busy) Machine.set("idle"); return was;
    },
    autoFeed(){ // 키보드 접근성: 패드 위 아이템을 바로 투입
      if (!inst || Shredder.busy || inst.state === "feed") return;
      held = true; inst.state = "drag"; tgt.set(0, RIM.y1 + inst.halfHold + .3, DRAG_Z); inst.auto = .45;
    },
    inZone(){ if (!inst || (!held && !inst.auto)) return false; const p = inst.group.position; return Math.abs(p.x) < RIM.iw / 2 + .15 && p.y > RIM.y1 - .1 && p.y < RIM.y1 + inst.halfHold + 2.4; },
    nearZone(){ if (!inst || !held) return false; const p = inst.group.position; return Math.abs(p.x) < HEAD.w / 2 + .9 && p.y < RIM.y1 + inst.halfHold + 3.4; },
    update(dt, t){
      for (let i = retiring.length - 1; i >= 0; i--){ const r = retiring[i]; r.rt += dt; r.group.scale.setScalar(Math.max(.001, 1 - r.rt * 5)); r.group.position.y += dt * 2; if (r.rt > .2){ disposeInst(r); retiring.splice(i, 1); } }
      if (!inst || inst.state === "feed") return;
      const g = inst.group, def = inst.def;
      inst.pop = Math.min(1, inst.pop + dt * 3.2);
      if (inst.auto){ inst.auto -= dt; if (inst.auto <= 0){ inst.auto = 0; this.release(); return; } }
      let target, follow = 16, sc = 1;
      if (inst.state === "drag"){ target = tgt; sc = 1.12; }
      else { target = padSpot(); target.y += Math.sin(t * 2.2) * .06; follow = inst.state === "return" ? 7 : 10;
        if (inst.state === "return" && g.position.distanceTo(target) < (inst.home ? .12 : .05)){
          inst.state = "pad";
          if (inst.onHome){ const cb = inst.onHome, it = inst; inst = null; held = false; UI.held(null); disposeInst(it); cb(); return; } // 떠 있던 자리로 돌아오면 원래 물건으로 교체
        } }
      sc *= inst.baseSc || 1;
      prevPos.copy(g.position); g.position.lerp(target, damp(follow, dt));
      vel.copy(g.position).sub(prevPos).divideScalar(Math.max(dt, 1e-3));
      // 드래그 중: 살짝 커지고 · 이동 방향으로 기울어짐
      const pop = inst.pop < 1 ? elastic(inst.pop) : 1;
      inst.sc = lerp(inst.sc ?? 1, sc, damp(12, dt));
      g.scale.setScalar(Math.max(.001, inst.sc * pop));
      qHold.setFromEuler(eT.set(def.hold[0], def.hold[1] + (inst.state === "drag" ? 0 : Math.sin(t * .9) * .25), def.hold[2]));
      qTilt.setFromEuler(eT.set(clamp(vel.y * .035, -.45, .45) + clamp(vel.z * .02, -.2, .2), 0, clamp(-vel.x * .045, -.55, .55)));
      qT.copy(qTilt).multiply(qHold);
      hover = this.inZone();
      if (hover){ qFeed.setFromEuler(eT.set(...def.feed)); qT.slerp(qFeed, .55); }
      g.quaternion.slerp(qT, damp(10, dt));
      if (inst.state === "drag"){ moveSnd -= dt; if (vel.length() > 9 && moveSnd <= 0){ SFX.whiff(); moveSnd = .35; } }
      // 투입구 근처 → READY (LED 점등) · 안내 문구
      if (!Shredder.busy && !(Machine.state === "complete" && Machine.stateT < .55)){ Machine.set(this.nearZone() ? "ready" : "idle"); }
      UI.dropTip(hover && !Shredder.busy);
    }
  };
})();

/* ======================================================================
   Mega 이벤트 — 6번 분쇄할 때마다 보너스 대형 상자가 잠깐 등장
   ====================================================================== */
const Mega = { left: 0, EVERY: 6, onShred(def){ if (window.SHRED_MODE !== "webcam" && !def.mega && ScoreSystem.count % this.EVERY === 0 && !this.left){ this.left = 20; UI.mega(true); UI.toast("MEGA CRATE 등장! 20초 안에 넣으면 점수 x3"); } },
  take(){ this.left = 0; UI.mega(false); }, tick(dt){ if (this.left > 0 && !(Game.inst && Game.inst.def.mega)){ this.left -= dt; UI.megaTimer(this.left / 20); if (this.left <= 0){ this.left = 0; UI.mega(false); } } } };

/* ======================================================================
   View — 카메라 프레이밍(반응형) · 화면 흔들림
   ====================================================================== */
const View = (() => {
  const look = new T.Vector3(0, 3.2, 0); let EL = .42, shakeK = 0, dist = 18; // EL: 내려다보는 각도 (투입구 안 롤러가 보이도록)
  const fit = Kit.mount(stage, cam);
  const v = { halfW: 7, topY: 8, ar: false,
    setAR(on){ v.ar = on; padG.visible = !on; v.frame(); },
    frame(){
      fit(); const a = cam.aspect, tv = Math.tan(cam.fov / 2 * Math.PI / 180);
      if (v.ar) return v.frameAR(a, tv);
      EL = .42;
      // 분쇄기가 화면의 주인공: 기계 + 투입구 위 드래그 공간만 담도록 가깝게 프레이밍
      const portrait = a < .85;
      PAD.set(portrait ? 1.6 : a < 1.25 ? 3.05 : 3.4, 0, portrait ? 3.1 : a < 1.25 ? 1.9 : 1.45); // 로딩 패드: 오른쪽 앞 (세로 화면은 앞쪽)
      padG.position.set(PAD.x, 0, PAD.z); padG.scale.setScalar(portrait ? .78 : .86);
      // 화면에 꼭 들어와야 하는 점들(기계 모서리 · 패드 · 투입구 위 드래그 공간)을 실제로 투영해 가장 가까운 거리를 찾음
      const P = [];
      [-1, 1].forEach(sx => [-1, 1].forEach(sz => { P.push([sx * 2.3, 0, sz * 1.42], [sx * 2.3, HEAD.y1, sz * 1.45], [sx * RIM.ow / 2, RIM.y1, sz * RIM.od / 2]); }));
      [-1, 1].forEach(s2 => P.push([PAD.x + s2 * .8, 0, PAD.z], [PAD.x, 0, PAD.z + s2 * .8], [PAD.x + s2 * .6, 1.5, PAD.z]));
      P.push([0, RIM.y1 + 2.0, .45], [-1.2, RIM.y1 + 1.8, .45], [1.2, RIM.y1 + 1.8, .45]);
      const MX = .94, MY = .9, pv = new T.Vector3();
      const place = () => { cam.position.set(look.x, look.y + Math.sin(EL) * dist, Math.cos(EL) * dist); cam.lookAt(look); cam.updateMatrixWorld(); };
      const ext = () => { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const q of P){ pv.set(...q).project(cam); x0 = Math.min(x0, pv.x); x1 = Math.max(x1, pv.x); y0 = Math.min(y0, pv.y); y1 = Math.max(y1, pv.y); } return { x0, x1, y0, y1 }; };
      look.set(portrait ? .5 : .55, 2.9, 0);
      for (let pass = 0; pass < 3; pass++){
        let lo = 4, hi = 80;
        for (let i = 0; i < 22; i++){ dist = (lo + hi) / 2; place(); const e = ext(); (e.x0 >= -MX && e.x1 <= MX && e.y0 >= -MY && e.y1 <= MY) ? hi = dist : lo = dist; }
        dist = hi; place(); const e = ext(), hv = tv * dist, hw = hv * a;
        look.x += (e.x0 + e.x1) / 2 * hw * .9; look.y += (e.y0 + e.y1) / 2 * hv * .9; // 가운데로 보정
      }
      place();
      v.halfW = tv * a * dist * .9; Fly.half = v.halfW; v.topY = RIM.y1 + 2.6;
    },
    // WEBCAM AR: 카메라 영상 위 중앙 하단에 화면 너비의 약 40%로 분쇄기를 크게. 거의 정면에서 보는 각도
    frameAR(a, tv){
      EL = .2;
      // 너비 기준(화면의 약 40%)과 높이 기준(분쇄기 + 투입구 위 손으로 들 공간이 HUD와 하단 안내 사이에 들어오게) 중 더 먼 거리
      const ratio = a < 1.1 ? .6 : a < 1.45 ? .46 : .42;
      dist = Math.max(4.6 / (ratio * 2 * tv * a), (RIM.y1 + 1.6) / (2 * tv * .8));
      look.set(0, 2.6, 0); const pv = new T.Vector3();
      const place = () => { cam.position.set(look.x, look.y + Math.sin(EL) * dist, Math.cos(EL) * dist); cam.lookAt(look); cam.updateMatrixWorld(); };
      for (let i = 0; i < 6; i++){ place(); pv.set(0, 0, 1.42).project(cam); look.y += (pv.y + .85) * tv * dist * .95; } // 바닥이 화면 아래쪽에 오도록 (조금 더 아래로)
      place();
      // 들고 다닐 수 있는 범위: 드래그 평면(z=.45)에서 보이는 영역
      const ray = new T.Ray(), at = (nx, ny) => { ray.origin.copy(cam.position); ray.direction.set(nx, ny, .5).unproject(cam).sub(cam.position).normalize(); const t = (.45 - ray.origin.z) / ray.direction.z; return ray.at(t, new T.Vector3()); };
      v.halfW = Math.abs(at(.96, 0).x); Fly.half = v.halfW; v.topY = at(0, .72).y;
    },
    shake(k){ shakeK = Math.min(1, shakeK + k); },
    update(dt){ shakeK = Math.max(0, shakeK - dt * 3.2); const s = shakeK * shakeK * .12;
      cam.position.set(look.x + rand(-s, s), look.y + Math.sin(EL) * dist + rand(-s, s), Math.cos(EL) * dist); cam.lookAt(look); }
  };
  new ResizeObserver(() => v.frame()).observe(stage); v.frame();
  return v;
})();

/* ======================================================================
   UI — 상단 점수 · 하단 아이템 트레이 · 팝업 · 별 · 플래시
   ====================================================================== */
const UI = (() => {
  const itemsEl = $("#items"), tip = $("#dropTip"), toastEl = $("#toast");
  const heatBar = $("#heatBar"); const segs = Array.from({ length: 8 }, (_, i) => { const s = document.createElement("i"); s.style.setProperty("--c", `hsl(${lerp(100, 2, i / 7)} 85% 58%)`); heatBar.appendChild(s); return s; });
  // 썸네일: 실제 3D 모델을 한 번 렌더해서 이미지로
  function thumb(def){
    return Kit.snapshot((sc, c) => { Kit.lights(sc, { keyPos: [3, 6, 5], shadowBox: 3 }); const it = def.make(); it.group.rotation.set(...def.thumb); sc.add(it.group);
      const bb = new T.Box3().setFromObject(it.group), ctr = bb.getCenter(new T.Vector3()), r = bb.getSize(new T.Vector3()).length() / 2;
      c.fov = 26; c.aspect = 1.6; c.updateProjectionMatrix(); c.position.set(ctr.x, ctr.y + r * .5, ctr.z + r / Math.tan(13 * Math.PI / 180) * .78); c.lookAt(ctr); }, 320, 200);
  }
  const cards = {};
  function card(def){
    const b = document.createElement("button"); b.className = "item" + (def.mega ? " mega" : ""); b.dataset.id = def.id; b.setAttribute("role", "listitem");
    b.setAttribute("aria-label", `${def.name} — ${def.sub}, ${def.score}점. 끌어서 투입구에 놓거나, 누른 뒤 Enter로 바로 투입`);
    b.innerHTML = `<img alt="" src="${thumb(def)}"><b>${def.name}</b><span class="pts">${def.mega ? "x3 BONUS" : def.score + " PTS"}</span>${def.mega ? '<span class="timer"><i></i></span>' : ""}`;
    cards[def.id] = b; return b;
  }
  ITEMS.forEach(d => itemsEl.appendChild(card(d)));
  const megaCard = card(MEGA); megaCard.hidden = true; itemsEl.appendChild(megaCard);
  const photoCard = card(PHOTO); photoCard.classList.add("photo"); photoCard.hidden = true; itemsEl.prepend(photoCard);
  window.addEventListener("photo-changed", () => { photoCard.querySelector("img").src = thumb(PHOTO); photoCard.hidden = false; photoCard.disabled = Shredder.busy; itemsEl.scrollTop = 0; });
  // 사진 업로드 (두 모드 공용) — 파일은 이 브라우저 안에서만 읽어서 텍스처로 사용
  const photoInput = $("#photoInput");
  const pickPhoto = () => { SFX.unlock(); photoInput.value = ""; photoInput.click(); };
  $("#photoBtn").addEventListener("click", pickPhoto);
  $("#arPhoto").addEventListener("click", pickPhoto);
  photoInput.addEventListener("change", async () => {
    const f = photoInput.files && photoInput.files[0]; if (!f) return;
    try { await Photo.set(f); SFX.pop(1); ui.toast(window.SHRED_MODE === "webcam" ? "사진 업로드 완료! 왼쪽 위에 떠 있는 사진을 집어서 넣어 보세요" : "사진 업로드 완료! 목록 맨 위 MY PHOTO를 투입구에 넣어 보세요"); }
    catch (e){ ui.toast(e.code === "size" ? "사진 파일이 너무 커요 (25MB 이하로 올려 주세요)" : e.code === "type" ? "이미지 파일(JPG · PNG · WEBP 등)만 올릴 수 있어요" : "사진을 읽지 못했어요. 다른 사진으로 시도해 주세요"); }
  });
  const ui = {
    cards,
    lock(on){ Object.values(cards).forEach(c => c.disabled = on); $("#cleanBtn").disabled = on || Debris.cleaning > 0; },
    held(id){ Object.entries(cards).forEach(([k, c]) => c.classList.toggle("held", k === id)); },
    mega(on){ megaCard.hidden = !on; if (on) megaCard.disabled = Shredder.busy; },
    megaTimer(k){ const i = megaCard.querySelector(".timer i"); if (i) i.style.width = k * 100 + "%"; },
    dropTip(on){ tip.classList.toggle("on", on); if (on){ const [x, y] = Kit.toScreen(vTmp2.set(0, RIM.y1 + (Game.inst ? Game.inst.halfHold * 2 + .5 : 1.4), 0), cam, stage.clientWidth, stage.clientHeight); tip.style.left = x + "px"; tip.style.top = Math.max(40, y) + "px"; } },
    toast(m){ toastEl.textContent = m; toastEl.classList.add("on"); clearTimeout(ui._tt); ui._tt = setTimeout(() => toastEl.classList.remove("on"), 2600); },
    overheat(on){ $("#coolTip").hidden = !on; $("#stHeat").classList.toggle("hot", on); },
    complete(def, r){
      const [x, y] = Kit.toScreen(HOP, cam, stage.clientWidth, stage.clientHeight);
      pop(x, y - 30, "+" + r.pts, def.mega ? "mega" : "");
      if (r.combo >= 2) setTimeout(() => pop(x, y + 26, `COMBO ${r.combo} · x${r.mult.toFixed(2).replace(/0$/, "")}`, "small combo t" + r.tier), 120);
      flash(def.mega ? .4 : .22); stars(x, y, def.mega ? 18 : 8 + Math.min(r.combo, 6) * 2);
      SFX.done(); if (r.combo >= 2) { SFX.combo(r.combo * 2); if (r.tier >= 3) SFX.chain(); }
      bump("#stScore"); bump("#stCount"); if (r.combo >= 2) bump("#stCombo");
      sparks.burst(HOP, def.mega ? 80 : 30, { color: COLORS, min: 2, max: 5, g: 6, life: 1, up: 3 });
    },
    update(){
      $("#sScore").textContent = ScoreSystem.total.toLocaleString(); $("#sCount").textContent = ScoreSystem.count;
      const cb = $("#stCombo"); $("#sCombo").textContent = ScoreSystem.combo >= 2 ? `${ScoreSystem.combo} · x${ScoreSystem.mult.toFixed(2).replace(/0$/, "")}` : "—";
      cb.className = "stat combo" + (ScoreSystem.combo >= 2 ? " t" + ScoreSystem.tier() : "") + (cb.classList.contains("bump") ? " bump" : "");
      $("#comboFill").style.width = (ScoreSystem.combo >= 1 ? ScoreSystem.left / ScoreSystem.WINDOW * 100 : 0) + "%";
      const hv = HeatSystem.v / 100; segs.forEach((s, i) => s.classList.toggle("on", hv * 8 > i + .2));
      const f = Debris.fill(); $("#binFill").style.width = f * 100 + "%"; $("#binPct").textContent = Math.round(f * 100) + "%";
      if (HeatSystem.hot) $("#coolSec").textContent = Math.ceil(HeatSystem.cool);
      stage.classList.toggle("grabbing", Game.holding);
    }
  };
  function pop(x, y, txt, cls){ const el = document.createElement("b"); el.className = "pop " + cls; el.textContent = txt; el.style.left = x + "px"; el.style.top = y + "px"; fxEl.appendChild(el); setTimeout(() => el.remove(), 1200); }
  function flash(a){ const el = document.createElement("i"); el.className = "flash"; el.style.setProperty("--a", a); fxEl.appendChild(el); setTimeout(() => el.remove(), 420); }
  function bump(sel){ const e = $(sel); e.classList.remove("bump"); void e.offsetWidth; e.classList.add("bump"); }
  // 별 · 반짝임: 재사용 풀
  const STAR = '<svg viewBox="-12 -12 24 24"><path d="M0-11 3.2-3.4 11-3.4 4.8 1.6 7 9.6 0 5 -7 9.6 -4.8 1.6 -11-3.4 -3.2-3.4Z" fill="FILL" stroke="#3A3345" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  const SPARK = '<svg viewBox="-12 -12 24 24"><path d="M0-11Q1.6-1.6 11 0Q1.6 1.6 0 11Q-1.6 1.6-11 0Q-1.6-1.6 0-11Z" fill="#fff" stroke="FILL" stroke-width="1.6"/></svg>';
  const starPool = Array.from({ length: 28 }, () => { const s = document.createElement("i"); s.className = "star"; fxEl.appendChild(s); return s; }); let si = 0;
  const SCOL = ["#BDF162", "#F4A6B8", "#ACA0CC", "#FFD45E", "#9FD3EE"];
  function stars(x, y, n){ for (let i = 0; i < n; i++){ const s = starPool[si++ % starPool.length], a = rand(0, Math.PI * 2), d = rand(60, 170);
    s.innerHTML = (i % 3 ? STAR : SPARK).replace("FILL", SCOL[i % SCOL.length]); s.style.left = x + "px"; s.style.top = y + "px"; s.style.setProperty("--dx", Math.cos(a) * d + "px"); s.style.setProperty("--dy", Math.sin(a) * d * .8 - 30 + "px"); s.style.setProperty("--s", rand(16, 28) + "px");
    s.classList.remove("go"); void s.offsetWidth; s.classList.add("go"); } }
  return ui;
})();

/* ======================================================================
   MouseInput — 마우스 · 터치 → Game API (나중에 손 인식 입력으로 교체 가능한 어댑터)
   ====================================================================== */
const MouseInput = (() => {
  let active = null; // { id, sx, sy, moved }
  const on = () => window.SHRED_MODE === "normal"; // WEBCAM MODE에서는 손 입력만 받음 (충돌 방지)
  const local = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  // 트레이 카드: 누르면 아이템 등장 + 그대로 끌기 시작
  Object.values(UI.cards).forEach(c => {
    c.addEventListener("pointerdown", e => {
      if (!on() || c.disabled || e.button > 0) return; e.preventDefault(); SFX.unlock();
      if (!Game.select(c.dataset.id)) return;
      active = { id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false, fromCard: true };
      Game.grab(...local(e)); try { c.releasePointerCapture(e.pointerId); } catch (err) {}
    });
    c.addEventListener("keydown", e => { if (on() && (e.key === "Enter" || e.key === " ") && !c.disabled){ e.preventDefault(); SFX.unlock(); if (Game.inst && Game.inst.def.id === c.dataset.id && Game.inst.state === "pad") Game.autoFeed(); else Game.select(c.dataset.id); } });
  });
  // 화면 위 아이템을 다시 잡기
  stage.addEventListener("pointerdown", e => { if (!on() || e.button > 0) return; SFX.unlock(); const [x, y] = local(e); if (Game.hit(x, y) && Game.grab(x, y)){ active = { id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: true }; stage.setPointerCapture?.(e.pointerId); } });
  stage.addEventListener("pointermove", e => { if (active || !on()) return; const [x, y] = local(e); stage.classList.toggle("can-grab", Game.hit(x, y)); });
  window.addEventListener("pointermove", e => { if (!active || e.pointerId !== active.id) return; if (Math.hypot(e.clientX - active.x0, e.clientY - active.y0) > 8) active.moved = true; Game.move(...local(e)); });
  const end = e => { if (!active || e.pointerId !== active.id) return; const a = active; active = null;
    if (a.fromCard && !a.moved){ Game.release(); return; } // 카드를 클릭만 했으면 패드 위에 대기
    Game.release(); };
  window.addEventListener("pointerup", end); window.addEventListener("pointercancel", end);
  window.addEventListener("keydown", e => { if (on() && e.key === "Enter" && document.activeElement === document.body) Game.autoFeed(); });
  return {};
})();

/* ---------- 기타 버튼 ---------- */
$("#cleanBtn").addEventListener("click", () => { SFX.unlock(); if (Shredder.busy) return; if (!Debris.clean()) UI.toast("분쇄통이 이미 비어 있어요"); });
const sndBtn = $("#sndBtn"); const paintSnd = () => { sndBtn.setAttribute("aria-pressed", SFX.on); sndBtn.querySelector("b").textContent = SFX.on ? "ON" : "OFF"; }; paintSnd();
sndBtn.addEventListener("click", () => { SFX.unlock(); SFX.set(!SFX.on); paintSnd(); });

/* ======================================================================
   메인 루프
   ====================================================================== */
let last = performance.now(), clock = 0, wasHot = false;
function frame(now){
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now; clock += dt;
  Game.update(dt, clock); Shredder.update(dt, clock);
  HeatSystem.tick(dt, !!Shredder.job); ScoreSystem.tick(dt, !!Shredder.job || HeatSystem.hot); Mega.tick(dt);
  if (wasHot && !HeatSystem.hot){ UI.overheat(false); Machine.set("idle"); UI.lock(false); SFX.done(); }
  wasHot = HeatSystem.hot;
  if (HeatSystem.hot && Math.random() < .5) sparks.burst(vTmp.set(rand(-1.6, 1.6), RIM.y1, rand(-.6, .6)), 2, { color: [0xffffff, 0xEDEDED], min: .3, max: .9, g: -1.5, life: 1.2, up: 1.2 }); // 증기
  Machine.update(dt, clock); Debris.step(dt); Fly.step(dt); sparks.step(dt, 0); View.update(dt);
  if (Debris.cleaning <= 0 && !Shredder.busy) $("#cleanBtn").disabled = false;
  UI.update();
  R.render(scene, cam);
}
requestAnimationFrame(frame);
window.SHRED = { UI, SFX, stage, cam, scene, RIM, HEAD, ITEM_BY_ID, Photo, hopScreen(){ const r = stage.getBoundingClientRect(), [x, y] = Kit.toScreen(new T.Vector3(0, RIM.y1 + 1.1, .45), cam, r.width, r.height); return [r.left + x, r.top + y]; }, Game, Shredder, ScoreSystem, HeatSystem, Debris, Fly, Machine, ITEMS, View, Mega }; // 테스트 · 디버그용
window.dispatchEvent(new Event("shred-ready"));
})();


/* ---------- 4. 모드 선택 + WEBCAM MODE ---------- */
/* ===== SHRED IT! — 모드 선택 + WEBCAM MODE (FULL SCREEN AR) =====
   · NORMAL MODE  : 기존 레이아웃 · MouseInput 그대로 (window.SHRED_MODE === "normal"일 때만 마우스 작동)
   · WEBCAM MODE  : 전체 화면 미러 카메라 위에 같은 3D 분쇄기 · 같은 아이템 모델을 AR로 합성
                    HandInput이 같은 Game API(select · grab · move · release · cancel)를 호출
                    → 분쇄 애니메이션 · 사운드 · 점수/콤보 · HEAT · 파편은 모두 공용
   · 카메라 영상은 이 브라우저 안에서만 처리 (녹화 · 저장 · 전송 없음). MediaPipe Hands는 jsDelivr CDN에서 처음 한 번 로드 */
(() => {
const boot = () => {
const S = window.SHRED, { Game, UI, SFX, stage, cam, scene, View, Shredder } = S, T = THREE;
const $ = s => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const elastic = k => k <= 0 ? 0 : k >= 1 ? 1 : Math.pow(2, -9 * k) * Math.sin((k * 10 - .75) * (2 * Math.PI) / 3) + 1;
window.SHRED_MODE = null; // 시작 화면에서는 어떤 입력도 게임에 전달하지 않음

/* ---------- 1€ 필터: 느린 움직임은 떨림 없이, 빠른 움직임은 지연 없이 ---------- */
class OneEuro {
  constructor(minCut = 1.1, beta = .008, dCut = 1.2){ this.minCut = minCut; this.beta = beta; this.dCut = dCut; this.x = null; this.dx = 0; }
  reset(){ this.x = null; this.dx = 0; }
  a(cut, dt){ const tau = 1 / (2 * Math.PI * cut); return 1 / (1 + tau / dt); }
  filter(v, dt){
    if (this.x === null){ this.x = v; return v; }
    const dx = (v - this.x) / dt; this.dx += this.a(this.dCut, dt) * (dx - this.dx);
    this.x += this.a(this.minCut + this.beta * Math.abs(this.dx), dt) * (v - this.x); return this.x;
  }
}

/* ---------- 카메라 + MediaPipe Hands ---------- */
const Tracker = (() => {
  const VER = "0.4.1675469240", BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/hands@${VER}/`;
  let stream = null, hands = null, loading = null, busy = false, lastSend = 0, onRes = null;
  const video = $("#camVideo");
  function loadScript(src){ return new Promise((res, rej) => { if (window.Hands) return res(); const s = document.createElement("script"); s.src = src; s.crossOrigin = "anonymous"; s.onload = res; s.onerror = () => rej(Object.assign(new Error("load"), { name: "LibLoadError" })); document.head.appendChild(s); }); }
  async function load(){
    if (hands) return hands; if (loading) return loading;
    loading = (async () => {
      await loadScript(BASE + "hands.js");
      const h = new window.Hands({ locateFile: f => BASE + f });
      h.setOptions({ maxNumHands: 2, modelComplexity: 1, minDetectionConfidence: .6, minTrackingConfidence: .55, selfieMode: false });
      h.onResults(r => onRes && onRes(r));
      await Promise.race([h.initialize(), new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error("timeout"), { name: "LibLoadError" })), 25000))]);
      hands = h; return h;
    })().catch(e => { loading = null; throw e.name ? e : Object.assign(e, { name: "LibLoadError" }); });
    return loading;
  }
  return {
    video,
    get on(){ return !!stream; },
    async startCamera(){
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error("unsupported"), { name: "NotSupportedError" });
      // 상반신과 양손이 함께 보이도록 넓은 화각(16:9)으로 요청
      if (!stream) stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      video.srcObject = stream; video.muted = true; video.playsInline = true;
      await video.play().catch(() => {});
      await new Promise(r => video.readyState >= 2 ? r() : video.addEventListener("loadeddata", r, { once: true }));
    },
    load, onResults(fn){ onRes = fn; },
    // 매 프레임: 약 30fps로 손 인식에 프레임 전달 (영상은 메모리에서만 사용)
    tick(now){
      if (!stream || !hands || busy || video.readyState < 2 || now - lastSend < 33) return;
      busy = true; lastSend = now;
      hands.send({ image: video }).catch(() => {}).finally(() => { busy = false; });
    },
    stop(){ // 카메라 스트림 + 손 추적 종료
      if (stream){ stream.getTracks().forEach(t => t.stop()); stream = null; }
      video.pause(); video.srcObject = null;
      if (hands){ try { hands.close(); } catch (e) {} hands = null; } loading = null; busy = false;
    },
    explain(e){
      const n = e && e.name;
      if (n === "NotAllowedError" || n === "SecurityError") return "카메라 권한이 거부되었어요. 주소창 왼쪽의 자물쇠(또는 카메라) 아이콘에서 카메라를 ‘허용’으로 바꾼 뒤 다시 시도해 주세요.";
      if (n === "NotFoundError" || n === "OverconstrainedError") return "연결된 카메라를 찾지 못했어요. 웹캠이 연결되어 있는지 확인해 주세요.";
      if (n === "NotReadableError") return "다른 앱이 카메라를 사용하고 있어요. 화상회의 앱 등을 닫고 다시 시도해 주세요.";
      if (n === "NotSupportedError") return "이 브라우저에서는 카메라를 쓸 수 없어요. 최신 Chrome · Edge · Safari에서 열어 주세요.";
      if (n === "LibLoadError") return "손 인식 프로그램(MediaPipe Hands)을 불러오지 못했어요. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.";
      return "카메라를 켜지 못했어요. 다시 시도해 주세요.";
    }
  };
})();

/* 카메라 영상(object-fit: cover, 거울)과 정확히 같은 좌표계: 랜드마크 → 화면 픽셀 */
function coverMap(){
  const W = stage.clientWidth, H = stage.clientHeight, vw = Tracker.video.videoWidth || 1280, vh = Tracker.video.videoHeight || 720;
  const s = Math.max(W / vw, H / vh), dw = vw * s, dh = vh * s;
  return { W, H, vw, vh, dw, dh, dx: (W - dw) / 2, dy: (H - dh) / 2 };
}

/* ======================================================================
   AR — 카메라 화면 위에 떠 있는 물건 5개 (같은 3D 모델 · 같은 아이템 정의)
   ====================================================================== */
const AR = (() => {
  // 화면 좌표(NDC) 기준 배치: 왼쪽 PAPER · BOX / 오른쪽 CAN · BLOCKS · KEYBOARD — 가운데(얼굴 · 분쇄기)를 비움
  const LAYOUT = [["photo", -.68, .58], ["paper", -.7, .08], ["box", -.68, -.44], ["can", .72, .48], ["blocks", .73, -.02], ["keyboard", .67, -.5]];
  const SC = .74, DRAG_Z = .45;
  const tagsEl = $("#floatTags");
  const glowTex = (() => { const [c, x] = Kit.canvas(128, 128); const g = x.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, "rgba(189,241,98,.85)"); g.addColorStop(.45, "rgba(189,241,98,.35)"); g.addColorStop(1, "rgba(189,241,98,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
  const glow = new T.Sprite(new T.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, opacity: 0 })); glow.renderOrder = -1; scene.add(glow);
  const ray = new T.Ray(), v3 = new T.Vector3(), eul = new T.Euler();
  let built = false, active = false;
  const F = LAYOUT.map(([id, nx, ny], i) => ({ id, nx, ny, i, def: S.ITEM_BY_ID[id], g: null, home: new T.Vector3(), vis: false, pop: 0, hover: 0, half: .5, r: .8, tag: null, sx: 0, sy: 0, spx: 80 }));
  function build(){
    if (built) return; built = true;
    F.forEach(makeF);
  }
  function makeF(f){
    if (f.g) scene.remove(f.g);
    const it = f.def.make(); f.g = it.group; f.g.traverse(o => { if (o.isMesh){ o.castShadow = true; } });
    f.g.rotation.set(...f.def.hold); f.g.updateMatrixWorld(true);
    const bb = new T.Box3().setFromObject(f.g), sz = bb.getSize(new T.Vector3()); f.half = sz.y / 2 * SC; f.r = sz.length() / 2 * SC;
    f.g.visible = false; scene.add(f.g);
    if (!f.tag){ f.tag = document.createElement("span"); f.tag.className = "ftag off"; f.tag.textContent = f.def.name; tagsEl.appendChild(f.tag); }
  }
  const usable = f => !f.def.photo || S.Photo.ready; // 사진은 업로드한 뒤에만 등장
  window.addEventListener("photo-changed", () => { const f = F.find(q => q.id === "photo"); if (!f || !built) return; const showing = f.vis; makeF(f); if (active && (showing || !(Game.inst && Game.inst.def.id === "photo"))) show(f, .1); });
  // NDC → 드래그 평면(z=.45) 위의 3D 위치
  function at(nx, ny, out){ ray.origin.copy(cam.position); ray.direction.set(nx, ny, .5).unproject(cam).sub(cam.position).normalize(); return ray.at((DRAG_Z - ray.origin.z) / ray.direction.z, out); }
  function layout(){ const a = cam.aspect; F.forEach(f => { const nx = f.nx * (a < 1.3 ? .92 : 1); at(nx, f.ny, f.home); f.home.y = Math.max(f.home.y, f.half + .15); }); }
  function show(f, delay = 0){ f.vis = true; f.pop = -delay; }
  function hide(f){ f.vis = false; if (f.g) f.g.visible = false; if (f.tag) f.tag.classList.add("off"); }
  function update(dt, t, cursor){
    if (!active) return;
    layout();
    const W = stage.clientWidth, H = stage.clientHeight, busy = Shredder.busy;
    let best = null, bd = 1e9;
    for (const f of F){
      if (!f.vis){ f.g.visible = false; f.tag.classList.add("off"); continue; }
      f.pop += dt * 2.4; const s = elastic(clamp(f.pop, 0, 1));
      f.g.visible = f.pop > 0;
      // 아주 미세한 부유 애니메이션
      f.g.position.set(f.home.x, f.home.y + Math.sin(t * 1.15 + f.i * 1.7) * .07, f.home.z);
      f.g.quaternion.setFromEuler(eul.set(f.def.hold[0] + Math.sin(t * .8 + f.i) * .05, f.def.hold[1] + Math.sin(t * .55 + f.i * 2) * .2, f.def.hold[2] + Math.sin(t * .9 + f.i) * .04));
      f.hover = lerp(f.hover, 0, 1 - Math.exp(-dt * 10));
      f.g.scale.setScalar(Math.max(.001, SC * s * (1 + f.hover * .1)));
      // 화면 위치 · 크기 (집기 판정 · 이름표)
      v3.copy(f.g.position).project(cam); f.sx = (v3.x + 1) / 2 * W; f.sy = (1 - v3.y) / 2 * H;
      v3.copy(f.g.position).addScaledVector(cam.up, f.r).project(cam); f.spx = Math.max(70, Math.abs((1 - v3.y) / 2 * H - f.sy) * 1.15);
      v3.set(f.home.x, f.home.y - f.half - .18, f.home.z).project(cam);
      f.tag.style.transform = `translate(${((v3.x + 1) / 2 * W).toFixed(1)}px,${((1 - v3.y) / 2 * H).toFixed(1)}px) translate(-50%,0)`;
      f.tag.classList.toggle("off", f.pop < .6); f.tag.classList.toggle("busy", busy);
      if (cursor && f.pop >= 1 && !busy){ const d = Math.hypot(cursor[0] - f.sx, cursor[1] - f.sy); if (d < f.spx && d < bd){ bd = d; best = f; } }
    }
    F.forEach(f => f.tag.classList.toggle("hover", f === best));
    if (best) best.hover = 1;
    // 잡은 물건 뒤의 은은한 선택 효과
    const it = Game.inst, holding = Game.holding && it;
    glow.material.opacity = lerp(glow.material.opacity, holding ? .9 : 0, 1 - Math.exp(-dt * 10));
    if (it && it.group){ glow.position.copy(it.group.position).add(v3.set(0, 0, -.35)); glow.scale.setScalar((it.halfW || 1) * 3.2 * (1 + Math.sin(t * 6) * .04)); }
    glow.visible = glow.material.opacity > .02;
    return best;
  }
  function grab(f, sx, sy){ // 떠 있던 물건 → 게임 인스턴스로 바꿔서 손에 쥠 (돌아오면 다시 떠 있는 물건으로)
    hide(f);
    const it = Game.select(f.id, { home: f.home.clone(), from: f.g.position.clone(), scale: SC, noPop: true, onHome: () => { if (active) show(f, 0); } });
    if (!it){ show(f, 0); return false; }
    it.group.quaternion.copy(f.g.quaternion);
    if (!Game.grab(sx, sy)){ Game.discard(); return false; }
    return true;
  }
  window.addEventListener("shred-done", e => { if (!active) return; const f = F.find(q => q.id === e.detail); if (f) show(f, .55); }); // 분쇄가 끝나면 같은 자리에 새 물건이 '톡' 나타남
  return {
    start(){ build(); active = true; layout(); F.forEach(hide); },
    reveal(){ F.forEach((f, i) => { if (usable(f) && !(Game.inst && Game.inst.def.id === f.id)) show(f, i * .12); }); },
    stop(){ active = false; F.forEach(hide); glow.visible = false; glow.material.opacity = 0; },
    update, grab, F
  };
})();

/* ======================================================================
   손가락 가림 레이어 — 실제 카메라의 엄지 · 검지 부분만 잘라 3D 위에 다시 그림
   → 잡은 물건이 손가락 '뒤'에 있는 것처럼 보임 (무거운 분할 모델 없이 랜드마크로 처리)
   ====================================================================== */
const Occlusion = (() => {
  const cv = $("#handMask"), cx = cv.getContext("2d");
  let W = 0, H = 0, drawn = false;
  const CHAINS = [[1, 2, 3, 4], [5, 6, 7, 8]];
  return {
    draw(lm, img){
      const m = coverMap();
      if (m.W !== W || m.H !== H){ W = cv.width = m.W; H = cv.height = m.H; }
      cx.globalCompositeOperation = "source-over"; cx.clearRect(0, 0, W, H);
      if (!lm){ drawn = false; return; }
      const P = i => [lm[i].x * m.dw + m.dx, lm[i].y * m.dh + m.dy];
      const size = Math.hypot(P(0)[0] - P(9)[0], P(0)[1] - P(9)[1]), fw = clamp(size * .23, 10, 70);
      cx.strokeStyle = "#fff"; cx.lineCap = "round"; cx.lineJoin = "round";
      CHAINS.forEach((ch, k) => { cx.lineWidth = fw * (k ? .9 : 1.05); cx.beginPath(); ch.forEach((i, j) => { const [x, y] = P(i); j ? cx.lineTo(x, y) : cx.moveTo(x, y); }); cx.stroke(); });
      cx.globalCompositeOperation = "source-in";
      try { cx.drawImage(img || Tracker.video, m.dx, m.dy, m.dw, m.dh); } catch (e) { cx.clearRect(0, 0, W, H); }
      cx.globalCompositeOperation = "source-over"; drawn = true;
    },
    clear(){ if (drawn){ cx.clearRect(0, 0, W, H); drawn = false; } }
  };
})();

/* ======================================================================
   안내 — MOVE BACK A LITTLE · SHOW YOUR HANDS · READY TO SHRED!
   ====================================================================== */
const Guide = (() => {
  const el = $("#arGuide"), t = $("#arGuideT"), s = $("#arGuideS");
  const TXT = { load: ["LOADING…", "손 인식 프로그램을 불러오는 중이에요"], hands: ["SHOW YOUR HANDS", "손을 카메라에 보여 주세요 · 상반신과 양손이 보이면 가장 좋아요"],
    back: ["MOVE BACK A LITTLE", "조금 뒤로 물러나 상반신과 양손이 화면에 보이게 해 주세요"], ready: ["READY TO SHRED!", "엄지와 검지로 집어서(PINCH) 분쇄기 투입구에 넣어 보세요"] };
  let cur = null, small = false;
  return {
    set(k, sm = false){
      if (k === cur && sm === small) return; cur = k; small = sm;
      if (!k){ el.classList.add("out"); setTimeout(() => { if (!cur) el.hidden = true; }, 320); return; }
      el.hidden = false; el.classList.remove("out"); el.dataset.k = k; el.classList.toggle("small", sm);
      t.textContent = TXT[k][0]; s.textContent = TXT[k][1];
    },
    get k(){ return cur; }
  };
})();

/* ======================================================================
   HandInput — 손 → Game API 어댑터 (PINCH · 스무딩 · 한 손만 · 끊김 대비)
   ====================================================================== */
const HandInput = (() => {
  const cur = $("#handCur");
  const PINCH_ON = .32, PINCH_OFF = .46;      // 손 크기 대비 엄지-검지 거리 (상대 기준 + 히스테리시스)
  const GRACE = .9, EDGE_OUT = .35;            // 추적이 끊겨도 기다리는 시간 · 화면 밖으로 나간 뒤 복귀까지
  const TOO_CLOSE = .4;                        // 손 크기가 화면 높이의 이 비율보다 크면 '조금 뒤로'
  const H = { active: false, ready: false, okT: 0, readyT: 0, seen: false, lastSeen: 0, sx: 0, sy: 0, x: 0, y: 0, ratio: 1, size: 0, pinch: false, onCnt: 0, offCnt: 0,
    holding: false, lost: 9, edgeT: 0, edge: false, wrist: null, hover: null, fx: new OneEuro(), fy: new OneEuro(), lm: null, img: null };
  const P = (l, i, w, h) => [l[i].x * w, l[i].y * h];
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  function onResults(r){
    if (!H.active) return;
    const all = r.multiHandLandmarks || [];
    if (!all.length){ H.seen = false; H.lm = null; return; }
    const vw = Tracker.video.videoWidth || 1280, vh = Tracker.video.videoHeight || 720;
    // 여러 손이 보이면 직전에 조작하던 손(손목 위치가 가장 가까운 손)만 사용
    let lm = all[0];
    if (all.length > 1){
      if (H.wrist){ let bd = 1e9; for (const l of all){ const d = Math.hypot(l[0].x - H.wrist[0], l[0].y - H.wrist[1]); if (d < bd){ bd = d; lm = l; } } }
      else { const hs = r.multiHandedness || []; let bs = -1; all.forEach((l, i) => { const s = hs[i] ? hs[i].score : 0; if (s > bs){ bs = s; lm = l; } }); }
    }
    H.wrist = [lm[0].x, lm[0].y]; H.lm = lm; H.img = r.image || null;
    // 상대적 PINCH: 엄지 끝(4)-검지 끝(8) 거리 ÷ 손 크기(손목 0 - 중지 뿌리 9, 검지 뿌리 5 - 새끼 뿌리 17 중 큰 값)
    const t4 = P(lm, 4, vw, vh), i8 = P(lm, 8, vw, vh);
    const size = Math.max(dist(P(lm, 0, vw, vh), P(lm, 9, vw, vh)), dist(P(lm, 5, vw, vh), P(lm, 17, vw, vh)) * 1.25, 1);
    H.ratio = dist(t4, i8) / size; H.size = size / vh;
    // 커서 = 엄지 · 검지 사이. 전체 화면 거울 영상과 같은 좌표 → 화면 속 내 손가락 위에 정확히 표시
    const m = coverMap(), mx = (lm[4].x + lm[8].x) / 2, my = (lm[4].y + lm[8].y) / 2, r0 = stage.getBoundingClientRect();
    const px = mx * m.dw + m.dx, py = my * m.dh + m.dy;
    H.edge = px < 8 || px > m.W - 8 || py < 8 || py > m.H - 8 || mx < .02 || mx > .98 || my < .02 || my > .98;
    H.sx = r0.left + (m.W - clamp(px, 0, m.W)); H.sy = r0.top + clamp(py, 0, m.H);
    H.seen = true; H.lastSeen = performance.now();
    // 히스테리시스 + 연속 2프레임 확인 → 떨림으로 잡았다 놨다 하지 않음
    if (!H.pinch){ H.onCnt = H.ratio < PINCH_ON ? H.onCnt + 1 : 0; if (H.onCnt >= 2){ H.pinch = true; H.onCnt = 0; pinchStart(); } }
    else { H.offCnt = H.ratio > PINCH_OFF ? H.offCnt + 1 : 0; if (H.offCnt >= 2){ H.pinch = false; H.offCnt = 0; pinchEnd(); } }
    Occlusion.draw(lm, H.img);
  }
  const local = () => { const r = stage.getBoundingClientRect(); return [H.x - r.left, H.y - r.top]; };
  function pinchStart(){
    if (H.holding) return;
    const el = document.elementFromPoint(H.x, H.y), btn = el && el.closest(".ar-btn");
    if (btn){ btn.click(); return; } // 하단 EXIT · NORMAL MODE · SOUND 버튼은 집으면 눌림
    if (!H.ready) return;            // 안내(READY) 전에는 게임 조작 안 함
    const [x, y] = local();
    if (Game.inst && Game.inst.state !== "feed" && Game.hit(x, y)){ if (Game.grab(x, y)) H.holding = true; return; } // 돌아가는 중인 물건 다시 잡기
    if (H.hover && AR.grab(H.hover, x, y)) H.holding = true; // 가장 가까운 떠 있는 물건 잡기
  }
  function pinchEnd(){ if (!H.holding) return; H.holding = false; Game.release(); } // 투입구 안 → 분쇄 · 밖 → 원래 자리

  let last = performance.now();
  function frame(now){
    requestAnimationFrame(frame);
    const dt = Math.min(.1, Math.max(.001, (now - last) / 1000)); last = now;
    if (!H.active) return;
    Tracker.tick(now);
    const fresh = H.seen && now - H.lastSeen < 300;
    if (fresh){
      if (H.lost > GRACE){ H.fx.reset(); H.fy.reset(); } // 다시 나타나면 튀지 않게 그 자리에서 시작
      H.lost = 0; H.x = H.fx.filter(H.sx, dt); H.y = H.fy.filter(H.sy, dt);
    } else { H.lost += dt; if (H.lost > .2) Occlusion.clear(); }
    H.edgeT = fresh && H.edge ? H.edgeT + dt : 0;
    // 시작 안내: 손이 보이고 · 너무 가깝지 않으면 READY → 잠시 후 안내가 사라지고 물건이 나타남
    const close = fresh && H.size > TOO_CLOSE;
    if (!H.ready){
      if (Guide.k === "load") {}
      else if (!fresh){ H.okT = 0; Guide.set("hands"); }
      else if (close){ H.okT = 0; Guide.set("back"); }
      else { H.okT += dt; if (H.okT > .6){ Guide.set("ready"); H.readyT += dt; if (H.readyT > 1.1){ H.ready = true; Guide.set(null); AR.reveal(); SFX.activate(); } } }
    } else if (H.lost > 2.5 && !H.holding) Guide.set("hands", true);
    else if (close) Guide.set("back", true);
    else Guide.set(null);
    // 들고 있는 동안: 손을 부드럽게 따라옴 / 손이 사라지면 잠깐 그 자리에서 기다렸다가 안전하게 원래 자리로
    if (H.holding){
      if (!Game.holding){ H.holding = false; }
      else if (H.lost > GRACE || H.edgeT > EDGE_OUT){ H.holding = false; H.pinch = false; Game.cancel(); UI.toast(H.edgeT > EDGE_OUT ? "손이 화면 밖으로 나가서 물건을 제자리로 돌려놨어요" : "손이 보이지 않아 물건을 제자리로 돌려놨어요"); }
      else if (!H.lost) Game.move(...local());
    }
    // 떠 있는 물건: 부유 + 커서와 가장 가까운 물건 강조
    const show = H.lost < .35, r0 = stage.getBoundingClientRect();
    H.hover = AR.update(dt, S.clock ?? now / 1000, show && H.ready && !H.holding ? [H.x - r0.left, H.y - r0.top] : null);
    // 커서
    cur.classList.toggle("on", show); cur.classList.toggle("lost", H.lost > .05);
    cur.style.transform = `translate3d(${H.x}px,${H.y}px,0)`;
    cur.style.setProperty("--r", (4 + clamp((H.ratio - PINCH_ON) / (PINCH_OFF * 2 - PINCH_ON), 0, 1) * 18).toFixed(1) + "px");
    cur.classList.toggle("pinch", H.pinch && !H.holding); cur.classList.toggle("hold", H.holding);
    let canGrab = !!H.hover;
    if (show && !H.holding && !canGrab && Game.inst && Game.inst.state !== "feed"){ const [x, y] = local(); canGrab = Game.hit(x, y); }
    const el = show && !H.holding ? document.elementFromPoint(H.x, H.y) : null, btn = el && el.closest(".ar-btn");
    document.querySelectorAll(".ar-btn.hand-hover").forEach(b => b !== btn && b.classList.remove("hand-hover")); if (btn) btn.classList.add("hand-hover");
    cur.classList.toggle("hover", canGrab || !!btn);
  }
  requestAnimationFrame(frame);
  Tracker.onResults(onResults);
  return {
    start(){ Object.assign(H, { active: true, ready: false, okT: 0, readyT: 0, seen: false, lost: 9, pinch: false, holding: false, onCnt: 0, offCnt: 0, wrist: null, edgeT: 0, lm: null }); H.fx.reset(); H.fy.reset(); Guide.set("hands"); },
    stop(){ if (H.holding) Game.cancel(); Object.assign(H, { active: false, holding: false, pinch: false, seen: false, hover: null }); cur.className = "hand-cur"; Occlusion.clear(); Guide.set(null); },
    feed: onResults, // 테스트용: 가짜 랜드마크 주입
    get state(){ return { ...H, fx: undefined, fy: undefined, lm: undefined, img: undefined }; }
  };
})();

/* ======================================================================
   모드 전환 — 시작 화면 · 카메라 권한 · AR 화면 진입/종료
   ====================================================================== */
const Mode = (() => {
  const start = $("#startScr"), camBox = $("#camBox"), msg = $("#camMsg"), allow = $("#camAllow"), toNormal = $("#camNormal"), modeTxt = $("#modeTxt"), bar = $("#arBar");
  const show = (el, on) => el.hidden = !on;
  function set(m){ window.SHRED_MODE = m; modeTxt.textContent = m === "webcam" ? "WEBCAM" : m === "normal" ? "NORMAL" : "—"; document.body.dataset.mode = m || ""; }
  function arOff(){ HandInput.stop(); AR.stop(); Game.discard(); Tracker.stop(); show(bar, false); View.setAR(false); }
  function toStart(){ if (window.SHRED_MODE === "webcam" || Tracker.on) arOff(); Game.cancel(); set(null); show(camBox, false); show(start, true); requestAnimationFrame(() => View.frame()); }
  function normal(){ SFX.unlock(); if (window.SHRED_MODE === "webcam" || Tracker.on) arOff(); show(start, false); show(camBox, false); set("normal"); requestAnimationFrame(() => View.frame()); }
  function webcamAsk(){ SFX.unlock(); show(start, false); msg.textContent = ""; allow.disabled = false; allow.textContent = "카메라 켜기"; show(toNormal, false); show(camBox, true); allow.focus({ preventScroll: true }); }
  async function webcamGo(){
    allow.disabled = true; show(toNormal, false);
    msg.textContent = "카메라 권한을 요청하는 중… 브라우저 창에서 ‘허용’을 눌러 주세요.";
    try { await Tracker.startCamera(); }
    catch (e){ Tracker.stop(); msg.innerHTML = `<span class="err">${Tracker.explain(e)}</span>`; allow.textContent = "다시 시도"; allow.disabled = false; show(toNormal, true); return; }
    // 권한 허용 → 바로 전체 화면 카메라 (작은 프리뷰 없음)
    Game.discard(); show(camBox, false); set("webcam"); show(bar, true); View.setAR(true); requestAnimationFrame(() => View.frame());
    HandInput.start(); AR.start(); Guide.set("load");
    try { await Tracker.load(); }
    catch (e){ arOff(); set(null); show(camBox, true); msg.innerHTML = `<span class="err">${Tracker.explain(e)}</span>`; allow.textContent = "다시 시도"; allow.disabled = false; show(toNormal, true); return; }
    if (window.SHRED_MODE === "webcam") Guide.set("hands");
  }
  start.querySelectorAll("[data-mode]").forEach(b => b.addEventListener("click", () => b.dataset.mode === "webcam" ? webcamAsk() : normal()));
  allow.addEventListener("click", webcamGo);
  toNormal.addEventListener("click", normal);
  $("#camBack").addEventListener("click", toStart);
  $("#modeBtn").addEventListener("click", toStart);
  $("#arExit").addEventListener("click", toStart);
  $("#arNormal").addEventListener("click", normal);
  const arSnd = $("#arSnd"), paint = () => { arSnd.setAttribute("aria-pressed", SFX.on); arSnd.querySelector("b").textContent = SFX.on ? "ON" : "OFF"; };
  arSnd.addEventListener("click", () => { $("#sndBtn").click(); paint(); }); paint();
  window.addEventListener("pagehide", () => Tracker.stop());
  document.addEventListener("visibilitychange", () => { if (document.hidden && window.SHRED_MODE === "webcam" && Game.holding) Game.cancel(); }); // 탭을 벗어나면 들고 있던 물건은 제자리로
  set(null);
  return { toStart, normal, webcamAsk, set };
})();
window.SHRED_HAND = { Tracker, HandInput, Mode, AR, Guide }; // 테스트 · 디버그용
};
window.SHRED ? boot() : window.addEventListener("shred-ready", boot, { once: true });
})();
