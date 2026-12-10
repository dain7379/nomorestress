/* =============================================================
   NO MORE STRESS — RELEASE · 복싱 (PUNCHING BAG GAME) (game/game-boxing.html 전용)
   -------------------------------------------------------------
   목차
   0. 게임 결과 모으기  ← 나중에 CHART 에 저장할 때 여기만 고치면 돼요
   1. 효과음 (Web Audio 로 합성 — 외부 파일 없음)
   2. 3D KIT (렌더러 · 조명 · 재질 · 파편 · 파티클)
   3. WEBCAM MODE — 손 추적 (MediaPipe Hands)
   4. 샌드백 3종 (CUTE · SCARY · COOL)
   5. PUNCHING BAG GAME 본체 (MAIN → 샌드백 고르기 → 3·2·1 → 플레이 → 결과)
   원래 파일에서 바꾼 곳:
   · 게임 자체 헤더·메뉴를 빼고 사이트 공통 헤더 사용
   · 게임 결과는 0번 onGameResult() 로 보내요
   ============================================================= */


/* ---------- 0. 게임 결과 모으기 ----------
   마지막 결과 화면(YOU DID IT!)이 뜰 때 한 번 불려요. (해소 정도를 고른 뒤)
   result = { score, hits, bestCombo, relief(해소 정도 1~10), bag('cute' | 'scary' | 'cool'), mode('normal' | 'webcam') }
   지금은 다음 페이지에서 쓸 수 있게 잠시 보관만 해요. */
function onGameResult(result) {
  try { sessionStorage.setItem('nms:lastGame', JSON.stringify({ game: 'boxing', at: Date.now(), ...result })); } catch (e) {}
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
  // 디스토션 (SCARY 거친 타격음)
  let curve = null;
  function distCurve(){ if (curve) return curve; const n = 1024; curve = new Float32Array(n); for (let i = 0; i < n; i++){ const x = i / n * 2 - 1; curve[i] = (3 + 18) * x * 20 * Math.PI / 180 / (Math.PI + 18 * Math.abs(x)); } return curve; }
  function growl({ t = 0, dur = .3, f = 60, f2 = 35, gain = .3, lp = 500 }){
    const a = ctx(); if (!a) return; const now = a.currentTime + t;
    const o = a.createOscillator(); o.type = "sawtooth"; o.frequency.setValueAtTime(f, now); o.frequency.exponentialRampToValueAtTime(f2, now + dur);
    const ws = a.createWaveShaper(); ws.curve = distCurve(); ws.oversample = "2x";
    const fl = a.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.value = lp;
    const g = a.createGain(); g.gain.setValueAtTime(gain, now); g.gain.exponentialRampToValueAtTime(.001, now + dur);
    o.connect(ws); ws.connect(fl); fl.connect(g); g.connect(master); o.start(now); o.stop(now + dur + .02);
  }
  // 샌드백별 타격음 — 연타해도 귀가 아프지 않게 간격 제한 + 매번 음높이 살짝 변화
  let lastHit = 0, recent = 0;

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
    // kind: cute | scary | cool, p: 펀치 세기 (0.4 ~ 1.35)
    hit(kind, p = .7) {
      const a = ctx(); if (!a) return;
      const now = a.currentTime, gap = now - lastHit;
      if (gap < .045) return;                       // 너무 촘촘한 중복 재생 방지
      recent = gap < .25 ? Math.min(recent + 1, 6) : 0; lastHit = now;
      const v = r(.9, 1.1), loud = Math.min(1.25, .45 + p * .6) * (1 - recent * .07); // 세게 칠수록 크고 무겁게
      const heavy = p > 1;
      if (kind === "cute"){
        // 말랑한 팝 + 통통 튀는 보잉 + 부드러운 쿵
        tone({ dur: .14, f: 150 * v, f2: 80, gain: .32 * loud });
        tone({ dur: .07, f: 700 * v, f2: 1150 * v, type: "sine", gain: .1 * loud });
        burst({ dur: .05, type: "lowpass", f: 1400, gain: .25 * loud });
        if (p > .78 || Math.random() < .35){ const b = r(240, 320) * v; tone({ t: .02, dur: .22, f: b, f2: b * 2.1, type: "triangle", gain: .07 * loud }); tone({ t: .12, dur: .14, f: b * 2, f2: b * 1.4, type: "triangle", gain: .04 * loud }); }
        if (heavy) tone({ t: .03, dur: .16, f: 1200 * v, f2: 1800 * v, type: "sine", gain: .05 });
      } else if (kind === "scary"){
        // 낮고 무거운 쿵 + 일그러진 그르렁 + 낮은 균열음
        tone({ dur: .38, f: 74 * v, f2: 30, gain: .58 * loud });
        growl({ dur: .26 + p * .1, f: 62 * v, f2: 34, gain: .22 * loud, lp: 380 + p * 260 });
        burst({ dur: .16, type: "lowpass", f: 700 * v, f2: 140, gain: .65 * loud });
        burst({ t: .015, dur: .05, type: "bandpass", f: 420 * v, q: 3, gain: .35 * loud });
        if (heavy){ burst({ t: .05, dur: .09, type: "bandpass", f: 260, q: 5, gain: .4 }); growl({ t: .06, dur: .45, f: 46, f2: 28, gain: .12, lp: 260 }); }
      } else {
        // 날카로운 펀치 + 금속성 쨍 + 폭발하는 듯한 쿵
        tone({ dur: .17, f: 118 * v, f2: 46, gain: .5 * loud });
        burst({ dur: .03, type: "highpass", f: 3200 * v, gain: .4 * loud });
        burst({ dur: .1, type: "bandpass", f: 1600 * v, q: 1.2, gain: .3 * loud });
        const base = r(760, 900) * v; [1, 1.59, 2.61, 3.53].forEach((m, i) => tone({ t: .005, dur: .3 + p * .25 - i * .04, f: base * m * r(.98, 1.02), type: "sine", gain: (.05 - i * .009) * loud }));
        if (heavy){ burst({ t: .01, dur: .28, type: "lowpass", f: 1300, f2: 110, gain: .7 }); tone({ t: .01, dur: .3, f: 70, f2: 32, gain: .35 }); }
      }
    },
    // 보스 등장: 낮게 울리는 럼블 → 상승음 → 쾅
    bossIntro(kind) {
      const a = ctx(); if (!a) return;
      tone({ dur: 1.6, f: 42, f2: 60, type: "sawtooth", gain: .12 }); burst({ dur: 1.5, type: "lowpass", f: 200, f2: 900, gain: .35 });
      tone({ t: .2, dur: 1.2, f: 180, f2: 720, type: kind === "cute" ? "triangle" : "sawtooth", gain: .05 });
      if (kind === "cute"){ [523, 659, 784, 1046].forEach((f, i) => tone({ t: 1.3 + i * .08, dur: .18, f, type: "triangle", gain: .08 })); tone({ t: 1.35, dur: .3, f: 220, f2: 520, type: "triangle", gain: .1 }); }
      else if (kind === "scary"){ growl({ t: 1.2, dur: 1.1, f: 70, f2: 30, gain: .3, lp: 520 }); burst({ t: 1.2, dur: .5, type: "lowpass", f: 600, f2: 90, gain: .8 }); }
      else { [0, .12].forEach(d => { tone({ t: 1.2 + d, dur: .25, f: 95, f2: 40, gain: .5 }); burst({ t: 1.2 + d, dur: .05, type: "highpass", f: 3000, gain: .4 }); }); [880, 1400, 2300].forEach((f, i) => tone({ t: 1.25, dur: .6 - i * .1, f, gain: .04 })); }
      burst({ t: 1.2, dur: .35, type: "lowpass", f: 1200, f2: 100, gain: .7 }); tone({ t: 1.2, dur: .4, f: 80, f2: 34, gain: .5 });
    },
    // 승리 팡파레
    victory() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone({ t: i * .11, dur: i === 5 ? .5 : .14, f, type: "triangle", gain: .09 })); [262, 392, 523].forEach(f => tone({ t: .55, dur: .6, f, type: "sine", gain: .05 })); },
    end() { [523, 392, 330, 262].forEach((f, i) => tone({ t: i * .12, dur: .18, f, type: "triangle", gain: .09 })); }
  };
  return S;
})();


/* ---------- 2. 3D KIT (렌더러 · 조명 · 재질 · 파편 · 파티클) ---------- */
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


/* ---------- 3. WEBCAM MODE — 손 추적 (MediaPipe Hands) ---------- */
/* ===== WEBCAM MODE — 손 추적 (MediaPipe Hands) =====
   · 카메라 영상은 이 브라우저 안에서만 분석해요. 녹화 · 저장 · 서버 전송을 하지 않아요.
   · 손 인식 프로그램은 처음 한 번 jsDelivr CDN에서 내려받아요 (영상은 보내지 않음).
   · 결과 좌표는 거울 화면 기준(x → 1 - x)으로 바꿔 전달해요. */
(() => {
  const VER = "0.4.1675469240";
  const BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/hands@${VER}/`;
  let stream = null, video = null, hands = null, loading = null, busy = false, lastSend = 0;
  const state = { status: "idle", list: [], at: 0 }; // status: idle | loading | ready | failed

  const loadScript = src => new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.crossOrigin = "anonymous"; s.onload = res; s.onerror = () => rej(new Error("load")); document.head.appendChild(s); });
  function load(){
    if (hands) return Promise.resolve(hands);
    if (loading) return loading;
    state.status = "loading";
    loading = (async () => {
      if (!window.Hands) await loadScript(BASE + "hands.js");
      const h = new window.Hands({ locateFile: f => BASE + f });
      h.setOptions({ maxNumHands: 2, modelComplexity: 0, minDetectionConfidence: .6, minTrackingConfidence: .5, selfieMode: false });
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
    state.at = performance.now();
  }

  window.HandTrack = {
    state,
    get on(){ return !!stream; },
    async start(el){
      video = el;
      if (!stream){
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error("unsupported"), { name: "NotSupportedError" });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      }
      video.srcObject = stream; video.muted = true; video.playsInline = true;
      await video.play().catch(() => {});
      await new Promise(r => video.readyState >= 2 ? r() : video.addEventListener("loadeddata", r, { once: true }));
      load().catch(() => {});
      return true;
    },
    stop(){ if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; state.list = []; if (video){ video.pause(); video.srcObject = null; } },
    // 약 30fps로 손 인식에 프레임 전달
    tick(now){
      if (!stream || !hands || busy || !video || video.readyState < 2 || now - lastSend < 30) return;
      busy = true; lastSend = now;
      hands.send({ image: video }).catch(() => {}).finally(() => { busy = false; });
    },
    fresh(){ return performance.now() - state.at < 400; },
    explain(e){
      const n = e && e.name;
      if (n === "NotAllowedError" || n === "SecurityError") return "카메라 권한이 거부되었어요. 주소창 왼쪽의 자물쇠(또는 카메라) 아이콘에서 카메라를 ‘허용’으로 바꾼 뒤 다시 시도해 주세요.";
      if (n === "NotFoundError" || n === "OverconstrainedError") return "연결된 카메라를 찾지 못했어요. 웹캠이 연결되어 있는지 확인해 주세요.";
      if (n === "NotReadableError") return "다른 앱이 카메라를 사용하고 있어요. 화상회의 앱 등을 닫고 다시 시도해 주세요.";
      if (n === "NotSupportedError") return "이 브라우저에서는 카메라를 사용할 수 없어요. 최신 Chrome · Edge · Safari에서 파일을 직접 열어 주세요.";
      return "카메라를 켜지 못했어요. 다시 시도해 주세요.";
    }
  };
})();


/* ---------- 4. 샌드백 3종 (CUTE · SCARY · COOL) ---------- */
/* ===== 샌드백 3종 (CUTE · SCARY · COOL) =====
   모두 같은 실제 샌드백 실루엣(캡슐형 가죽 몸통 + 상단 캡 + 체인)을 쓰고,
   색 · 표면 그래픽 · 재질 · 부속으로만 개성을 다르게 표현 */
(() => {
  const { T, M, TEX, rand, clamp } = Kit;
  const R = .44, LEN = 1.25;          // 몸통 반지름 · 원통 길이
  const PIVOT_Y = 3.85, L = 2.25;     // 천장 고리 높이 · 고리~몸통 중심 거리
  const CW = 1024, CH = 800;          // 표면 그래픽 캔버스 (u: 둘레, v: 높이)
  const FX = 512;                     // 정면 중앙 (몸통을 180° 돌려 u=.5가 카메라를 향함)

  const DESIGNS = {
    cute:  { id: "cute",  name: "CUTE",  line: "파스텔 · 귀여운 얼굴 · 하트와 별", base: "#F6B9CB", accent: "#BFEBD9", accent2: "#FFF0A0", ink: "#3A2D3A", spot: 0xFFE4EE },
    scary: { id: "scary", name: "SCARY", line: "몬스터 얼굴 · 흉터 · 연기",       base: "#2B2331", accent: "#9CFF3D", accent2: "#5B1F2A", ink: "#0E0B10", spot: 0xC9FFB0 },
    cool:  { id: "cool",  name: "COOL",  line: "블랙 · 레드 · 메탈 · 볼드 타이포", base: "#151317", accent: "#E2443B", accent2: "#C9CCD2", ink: "#000000", spot: 0xFFE2D6 }
  };
  const ORDER = ["cute", "scary", "cool"];

  /* ---------- 표면 그래픽 그리기 ---------- */
  const cnv = (w = CW, h = CH) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; };
  function grunge(x, alpha, color, n = 900, rmax = 3){ for (let i = 0; i < n; i++){ x.fillStyle = color.replace("A", (Math.random() * alpha).toFixed(3)); x.beginPath(); x.arc(Math.random() * CW, Math.random() * CH, Math.random() * rmax, 0, 7); x.fill(); } }
  function stitchesH(x, y, col, w = 2.4){ x.strokeStyle = col; x.lineWidth = w; for (let i = 0; i < CW; i += 16){ x.beginPath(); x.moveTo(i, y); x.lineTo(i + 8, y); x.stroke(); } }
  function seamV(x, xx, col){ x.fillStyle = "rgba(0,0,0,.28)"; x.fillRect(xx - 2, 0, 4, CH); x.strokeStyle = col; x.lineWidth = 2; for (let j = 120; j < CH - 120; j += 16){ x.beginPath(); x.moveTo(xx + 10, j); x.lineTo(xx + 10, j + 8); x.moveTo(xx - 10, j); x.lineTo(xx - 10, j + 8); x.stroke(); } }
  function star(x, cx, cy, r, fill, rot = 0){ x.save(); x.translate(cx, cy); x.rotate(rot); x.beginPath(); for (let i = 0; i < 10; i++){ const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .48 : r; x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } x.closePath(); x.fillStyle = fill; x.fill(); x.restore(); }
  function heart(x, cx, cy, s, fill, rot = 0){ x.save(); x.translate(cx, cy); x.rotate(rot); x.scale(s / 20, s / 20); x.beginPath(); x.moveTo(0, 6); x.bezierCurveTo(-14, -4, -10, -18, 0, -10); x.bezierCurveTo(10, -18, 14, -4, 0, 6); x.closePath(); x.fillStyle = fill; x.fill(); x.restore(); }
  const inFace = (px, py) => Math.abs(px - FX) < 190 && py > 200 && py < 600;

  function paintCute(x, e){
    const d = DESIGNS.cute;
    x.fillStyle = d.base; x.fillRect(0, 0, CW, CH);
    grunge(x, .05, "rgba(120,40,70,A)", 700, 2);
    // 위아래 민트 · 레몬 띠 + 스티치
    x.fillStyle = d.accent; x.fillRect(0, 60, CW, 70); x.fillRect(0, CH - 150, CW, 70);
    x.fillStyle = d.accent2; x.fillRect(0, 130, CW, 14); x.fillRect(0, CH - 164, CW, 14);
    stitchesH(x, 72, "rgba(255,255,255,.9)"); stitchesH(x, 118, "rgba(255,255,255,.9)"); stitchesH(x, CH - 138, "rgba(255,255,255,.9)"); stitchesH(x, CH - 92, "rgba(255,255,255,.9)");
    seamV(x, 0, "rgba(255,255,255,.85)"); seamV(x, CW, "rgba(255,255,255,.85)");
    // 흩뿌린 별 · 하트 · 물방울 점 (얼굴 영역은 비움)
    const R2 = Kit.mulberry(7);
    for (let i = 0; i < 70; i++){
      const px = R2() * CW, py = 170 + R2() * (CH - 360); if (inFace(px, py)) continue;
      const k = R2();
      if (k < .3) star(x, px, py, 10 + R2() * 12, ["#FFE27A", "#FFFFFF", "#B8E6FF"][i % 3], R2() * 3);
      else if (k < .55) heart(x, px, py, 14 + R2() * 12, ["#FF7FA2", "#FFFFFF", "#C9A8F0"][i % 3], R2() - .5);
      else { x.fillStyle = "rgba(255,255,255,.75)"; x.beginPath(); x.arc(px, py, 4 + R2() * 6, 0, 7); x.fill(); }
    }
    // 얼굴: 반짝이는 큰 눈 · 볼터치 · ω 입
    [-62, 62].forEach(dx => {
      x.fillStyle = "#2B2330"; x.beginPath(); x.ellipse(FX + dx, 330, 34, 44, 0, 0, 7); x.fill();
      x.fillStyle = "#fff"; x.beginPath(); x.ellipse(FX + dx - 11, 314, 11, 14, 0, 0, 7); x.fill();
      x.beginPath(); x.arc(FX + dx + 12, 348, 5.5, 0, 7); x.fill();
      x.fillStyle = "rgba(255,110,140,.55)"; x.beginPath(); x.ellipse(FX + dx * 1.62, 392, 34, 18, 0, 0, 7); x.fill();
    });
    x.strokeStyle = "#2B2330"; x.lineWidth = 7; x.lineCap = "round";
    x.beginPath(); x.arc(FX - 15, 384, 15, .15, Math.PI - .15); x.stroke(); x.beginPath(); x.arc(FX + 15, 384, 15, .15, Math.PI - .15); x.stroke();
    // 브랜드 배지
    // 배지 크기를 글자 폭에 맞춤 (좌우 여백 28px)
    x.save(); x.translate(FX, 520); x.font = "38px OkDanDan"; x.textAlign = "center"; x.textBaseline = "middle";
    const bw = Math.ceil(x.measureText("NO MORE STRESS").width) + 48, bh = 60;
    x.fillStyle = "#fff"; x.strokeStyle = d.ink; x.lineWidth = 5;
    x.beginPath(); x.roundRect(-bw / 2, -bh / 2, bw, bh, bh / 2); x.fill(); x.stroke();
    x.fillStyle = "#E86B92"; x.fillText("NO MORE STRESS", 0, 3); x.restore();
    heart(x, FX - bw / 2 - 34, 520, 22, "#FF7FA2", -.3); star(x, FX + bw / 2 + 34, 520, 18, "#FFE27A", .2);
  }
  function paintScary(x, e){
    const d = DESIGNS.scary;
    const g = x.createLinearGradient(0, 0, 0, CH); g.addColorStop(0, "#1B161F"); g.addColorStop(.5, d.base); g.addColorStop(1, "#1B161F");
    x.fillStyle = g; x.fillRect(0, 0, CW, CH);
    // 썩은 듯한 초록 얼룩 · 그런지
    for (let i = 0; i < 26; i++){ const px = rand(0, CW), py = rand(80, CH - 80), r = rand(30, 110); const rg = x.createRadialGradient(px, py, 0, px, py, r); rg.addColorStop(0, "rgba(60,85,48,.38)"); rg.addColorStop(1, "rgba(60,85,48,0)"); x.fillStyle = rg; x.fillRect(px - r, py - r, r * 2, r * 2); }
    grunge(x, .35, "rgba(0,0,0,A)", 1400, 3);
    // 거친 철 띠 + 리벳
    x.fillStyle = "#3A343F"; x.fillRect(0, 66, CW, 50); x.fillRect(0, CH - 140, CW, 50);
    x.fillStyle = "#6A6370"; for (let i = 8; i < CW; i += 40){ x.beginPath(); x.arc(i, 91, 6, 0, 7); x.fill(); x.beginPath(); x.arc(i, CH - 115, 6, 0, 7); x.fill(); }
    // 꿰맨 흉터 (옆면)
    const scar = (x0, y0, len, ang) => { x.save(); x.translate(x0, y0); x.rotate(ang); x.strokeStyle = "#5B1F2A"; x.lineWidth = 9; x.beginPath(); x.moveTo(0, 0); for (let k = 0; k <= len; k += 20) x.lineTo(k, Math.sin(k * .09) * 6); x.stroke();
      x.strokeStyle = "#CFC6B4"; x.lineWidth = 3; for (let k = 10; k < len; k += 22){ x.beginPath(); x.moveTo(k - 6, -12); x.lineTo(k + 6, 12); x.stroke(); } x.restore(); };
    scar(120, 260, 220, .4); scar(780, 520, 200, -.5); scar(860, 250, 120, 1.2); scar(150, 560, 160, -.2);
    // 발톱 자국
    for (let k = 0; k < 3; k++){ x.strokeStyle = "rgba(0,0,0,.6)"; x.lineWidth = 7; x.beginPath(); x.moveTo(300 + k * 18, 600); x.quadraticCurveTo(320 + k * 18, 650, 300 + k * 22, 700); x.stroke(); }
    // 얼굴: 치켜뜬 발광 눈 · 톱니 이빨 입
    [-1, 1].forEach(s => {
      x.save(); x.translate(FX + s * 68, 318); x.scale(s, 1);
      x.fillStyle = "#0B0A0C"; x.beginPath(); x.moveTo(-58, 10); x.quadraticCurveTo(0, -46, 54, -22); x.quadraticCurveTo(10, 40, -58, 10); x.fill(); // 눈두덩
      x.fillStyle = "#D4FF4A"; x.beginPath(); x.moveTo(-46, 8); x.quadraticCurveTo(0, -30, 42, -14); x.quadraticCurveTo(8, 28, -46, 8); x.fill();
      x.fillStyle = "#C0201E"; x.beginPath(); x.ellipse(0, 0, 6, 16, 0, 0, 7); x.fill();
      x.strokeStyle = "#0B0A0C"; x.lineWidth = 12; x.lineCap = "round"; x.beginPath(); x.moveTo(-60, -40); x.lineTo(48, -18); x.stroke(); // 찌푸린 눈썹
      x.restore();
    });
    x.save(); x.translate(FX, 450);
    x.fillStyle = "#0B0A0C"; x.beginPath(); x.moveTo(-150, -20); x.quadraticCurveTo(0, 30, 150, -20); x.quadraticCurveTo(0, 110, -150, -20); x.fill();
    x.fillStyle = "#E8E0C8"; for (let i = -6; i <= 6; i++){ const tx = i * 22, ty = -12 + Math.abs(i) * -1.5 + 10; x.beginPath(); x.moveTo(tx - 10, ty); x.lineTo(tx + 10, ty); x.lineTo(tx, ty + 26); x.fill(); }
    for (let i = -5; i <= 5; i++){ const tx = i * 24, ty = 60 - Math.abs(i) * 5; x.beginPath(); x.moveTo(tx - 10, ty); x.lineTo(tx + 10, ty); x.lineTo(tx, ty - 22); x.fill(); }
    x.fillStyle = "#86C93A"; [[-60, 60], [40, 52], [96, 30]].forEach(([dx, dy]) => { x.beginPath(); x.ellipse(dx, dy + 24, 7, 22, 0, 0, 7); x.fill(); x.beginPath(); x.arc(dx, dy + 46, 9, 0, 7); x.fill(); });
    x.restore();
    // 발광 맵: 눈과 침만 빛남
    e.fillStyle = "#000"; e.fillRect(0, 0, CW, CH);
    [-1, 1].forEach(s => { e.save(); e.translate(FX + s * 68, 318); e.scale(s, 1); e.fillStyle = "#B8FF30"; e.beginPath(); e.moveTo(-46, 8); e.quadraticCurveTo(0, -30, 42, -14); e.quadraticCurveTo(8, 28, -46, 8); e.fill(); e.fillStyle = "#300"; e.beginPath(); e.ellipse(0, 0, 6, 16, 0, 0, 7); e.fill(); e.restore(); });
    e.save(); e.translate(FX, 450); e.fillStyle = "rgba(110,200,40,.6)"; [[-60, 60], [40, 52], [96, 30]].forEach(([dx, dy]) => { e.beginPath(); e.arc(dx, dy + 46, 9, 0, 7); e.fill(); }); e.restore();
  }
  function paintCool(x, e){
    const d = DESIGNS.cool;
    x.fillStyle = d.base; x.fillRect(0, 0, CW, CH);
    grunge(x, .06, "rgba(255,255,255,A)", 900, 1.6);
    // 날카로운 레드 사선 · 셰브론
    x.fillStyle = d.accent;
    x.beginPath(); x.moveTo(0, 180); x.lineTo(CW, 120); x.lineTo(CW, 150); x.lineTo(0, 210); x.fill();
    x.beginPath(); x.moveTo(0, CH - 200); x.lineTo(CW, CH - 260); x.lineTo(CW, CH - 230); x.lineTo(0, CH - 170); x.fill();
    for (let i = 0; i < 4; i++){ const cx = FX + 300 + i * 26; x.beginPath(); x.moveTo(cx, 300); x.lineTo(cx + 18, 330); x.lineTo(cx, 360); x.lineTo(cx + 9, 360); x.lineTo(cx + 27, 330); x.lineTo(cx + 9, 300); x.fill(); }
    for (let i = 0; i < 4; i++){ const cx = FX - 300 - i * 26; x.beginPath(); x.moveTo(cx, 300); x.lineTo(cx - 18, 330); x.lineTo(cx, 360); x.lineTo(cx - 9, 360); x.lineTo(cx - 27, 330); x.lineTo(cx - 9, 300); x.fill(); }
    // 번개
    x.beginPath(); x.moveTo(FX + 160, 440); x.lineTo(FX + 120, 520); x.lineTo(FX + 150, 520); x.lineTo(FX + 115, 610); x.lineTo(FX + 195, 500); x.lineTo(FX + 160, 500); x.lineTo(FX + 195, 440); x.closePath(); x.fill();
    // 볼드 타이포
    x.textAlign = "center"; x.textBaseline = "alphabetic";
    x.font = "96px OkDanDan"; x.fillStyle = d.accent; x.fillText("NO MORE", FX + 5, 345); x.fillStyle = "#F2F0E8"; x.fillText("NO MORE", FX, 340);
    x.font = "112px OkDanDan"; x.fillStyle = d.accent; x.fillText("STRESS", FX + 5, 465); x.fillStyle = "#F2F0E8"; x.fillText("STRESS", FX, 460);
    x.font = "600 22px Pretendard, sans-serif"; x.fillStyle = "#9A979E"; x.fillText("HEAVY BAG · 40KG · PRO SERIES", FX - 30, 520);
    x.fillStyle = d.accent; x.fillRect(FX - 230, 492, 460, 4);
    // 메탈 플레이트 느낌의 띠
    const mg = x.createLinearGradient(0, 60, 0, 118); mg.addColorStop(0, "#5D6066"); mg.addColorStop(.5, "#DADDE3"); mg.addColorStop(1, "#55585E");
    x.fillStyle = mg; x.fillRect(0, 60, CW, 58); x.fillRect(0, CH - 128, CW, 58);
    x.fillStyle = "#2C2E33"; for (let i = 12; i < CW; i += 48){ x.beginPath(); x.arc(i, 89, 5, 0, 7); x.fill(); x.beginPath(); x.arc(i, CH - 99, 5, 0, 7); x.fill(); }
    seamV(x, 0, "rgba(226,68,59,.9)"); seamV(x, CW, "rgba(226,68,59,.9)");
    // 발광: 레드 라인만 살짝
    e.fillStyle = "#000"; e.fillRect(0, 0, CW, CH);
  }

  /* ---------- 체인 ---------- */
  function chainLinks(n, mat){ const g = new T.Group(), geo = new T.TorusGeometry(.045, .013, 8, 16); for (let i = 0; i < n; i++){ const l = new T.Mesh(geo, mat); l.castShadow = true; l.scale.set(1, 1.5, 1); g.add(l); } return g; }
  function placeChain(chain, a, b){ const n = chain.children.length, dir = b.clone().sub(a), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.clone().normalize());
    chain.children.forEach((l, i) => { l.position.copy(a).addScaledVector(dir, (i + .5) / n); l.quaternion.copy(q); if (i % 2) l.rotateY(Math.PI / 2); }); }

  /* ---------- 샌드백 한 세트 ---------- */
  function makeRig(id){
    const d = DESIGNS[id];
    const root = new T.Group();
    const pivot = new T.Group(); pivot.position.y = PIVOT_Y; root.add(pivot);
    const bagG = new T.Group(); bagG.position.y = -L; pivot.add(bagG);
    const bag = new T.Group(); bagG.add(bag);
    // 표면 캔버스 (기본 그래픽 + 누적 손상) · 범프 · 발광
    const [c, x] = cnv(), [ec, ex] = cnv(), [bc, bx] = cnv(512, 400);
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const emap = new T.CanvasTexture(ec); emap.colorSpace = T.SRGBColorSpace;
    const bmap = new T.CanvasTexture(bc);
    const matO = {
      cute:  { roughness: .62, sheen: 1, sheenColor: new T.Color(0xffffff), sheenRoughness: .6, clearcoat: .15, clearcoatRoughness: .6 },
      scary: { roughness: .72, clearcoat: .2, clearcoatRoughness: .7, emissive: new T.Color(0xffffff), emissiveIntensity: 1.1 },
      cool:  { roughness: .32, clearcoat: .9, clearcoatRoughness: .18, metalness: .05 }
    }[id];
    const mat = new T.MeshPhysicalMaterial({ map, bumpMap: bmap, bumpScale: id === "cool" ? .6 : 1, envMapIntensity: id === "cool" ? 1.1 : .7, ...matO });
    if (id === "scary") mat.emissiveMap = emap;
    const geo = new T.CapsuleGeometry(R, LEN, 18, 64);
    // 캡슐 기본 UV는 둥근 끝부분에 v가 몰려 있어 그래픽이 세로로 늘어남 → 높이 기준으로 v를 다시 계산
    { const p = geo.attributes.position, uv = geo.attributes.uv, h = LEN / 2 + R; for (let i = 0; i < p.count; i++) uv.setY(i, (p.getY(i) + h) / (2 * h)); uv.needsUpdate = true; }
    const body = new T.Mesh(geo, mat); body.rotation.y = Math.PI; body.castShadow = true; body.receiveShadow = true; bag.add(body);
    // 상단 캡 · 고리 · 디자인별 부속
    const capMat = id === "cute" ? M.rubber(0xBFEBD9) : id === "scary" ? M.brushed(0x3A343F, { roughness: .7 }) : M.metal(0xD6D9DE, { roughness: .16 });
    const cap = new T.Mesh(new T.CylinderGeometry(.33, .41, .13, 48), capMat); cap.position.y = .9; cap.castShadow = true; bag.add(cap);
    const ring = new T.Mesh(new T.TorusGeometry(.12, .026, 10, 24), M.metal(0xD8D4DE)); ring.rotation.x = Math.PI / 2; ring.position.y = .99; bag.add(ring);
    const extras = [];
    if (id === "cool"){ // 크롬 밴드
      [.52, -.62].forEach(y => { const b = new T.Mesh(new T.CylinderGeometry(R + .012, R + .012, .07, 64, 1, true), M.metal(0xC9CCD2, { roughness: .14, side: T.DoubleSide })); b.position.y = y; b.castShadow = true; bag.add(b); extras.push(b); });
      const bot = new T.Mesh(new T.SphereGeometry(.16, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.metal(0xD6D9DE, { roughness: .16 })); bot.position.y = -1.03; bot.scale.y = .5; bag.add(bot); extras.push(bot);
    }
    if (id === "scary"){ // 스파이크 리벳 (실루엣은 그대로, 작은 돌기만)
      for (let i = 0; i < 12; i++){ const a = i / 12 * Math.PI * 2; const s = new T.Mesh(new T.ConeGeometry(.035, .09, 10), M.brushed(0x6A6370)); s.position.set(Math.sin(a) * .37, .92, Math.cos(a) * .37); s.lookAt(s.position.clone().multiplyScalar(2).setY(1.4)); s.rotateX(Math.PI / 2); bag.add(s); extras.push(s); }
    }
    if (id === "cute"){ // 리본
      const rib = M.plastic(0xFF8FB0);
      const l = new T.Mesh(new T.SphereGeometry(.12, 24, 16), rib); l.scale.set(1.2, .7, .45); l.position.set(-.13, .97, .3); l.rotation.z = .4; bag.add(l);
      const r2 = l.clone(); r2.position.x = .13; r2.rotation.z = -.4; bag.add(r2);
      const k = new T.Mesh(new T.SphereGeometry(.055, 16, 12), rib); k.position.set(0, .97, .34); bag.add(k); extras.push(l, r2, k);
    }
    // 체인: 고리 → 스위블 → 네 갈래
    const steel = M.metal(id === "cute" ? 0xE6E2EA : 0xBFC2C8);
    const mainChain = chainLinks(7, steel); pivot.add(mainChain);
    const legs = [0, 1, 2, 3].map(() => { const ch = chainLinks(4, steel); pivot.add(ch); return ch; });
    const swivel = new T.Mesh(new T.SphereGeometry(.05, 16, 12), steel); pivot.add(swivel);
    const sw = new T.Vector3(0, -L + 1.38, 0); placeChain(mainChain, new T.Vector3(0, 0, 0), sw); swivel.position.copy(sw);
    [[.22, .22], [-.22, .22], [.22, -.22], [-.22, -.22]].forEach(([px, pz], i) => placeChain(legs[i], sw, new T.Vector3(px * 1.1, -L + .96, pz * 1.1)));

    const pos = geo.attributes.position, orig = pos.array.slice(), nrm = geo.attributes.normal.array.slice();
    const rig = {
      id, d, root, pivot, bagG, bag, body, mat, extras, chains: [mainChain, ...legs, swivel],
      th: new T.Vector2(), thv: new T.Vector2(), psi: 0, psiv: 0, sq: 0, sqDir: new T.Vector3(0, 0, 1),
      weights: new Float32Array(pos.count), cur: new Float32Array(pos.count), curMax: 0, perm: new Float32Array(pos.count), permTotal: 0,
      level: 0,     // 누적 손상 단계 0(정상) ~ 1(폭발 직전) — 게임에서 점수 진행도로 넣어 줌
      tears: [],    // 찢어진 자리 (몸통 로컬 좌표) — 후반에 솜 · 연기 · 스파크가 새어 나옴
      hits: 0, broken: false, idleT: rand(0, 6),
      paint(){
        x.globalCompositeOperation = "source-over"; x.globalAlpha = 1; ex.globalAlpha = 1;
        (id === "cute" ? paintCute : id === "scary" ? paintScary : paintCool)(x, ex);
        // 범프: 잔주름 + 가죽 결
        bx.fillStyle = "#808080"; bx.fillRect(0, 0, 512, 400);
        bx.globalAlpha = .5; bx.drawImage(Kit.noiseCanvas(256, 70, 3, 11, 1.3), 0, 0, 512, 400); bx.globalAlpha = 1;
        bx.fillStyle = "rgba(0,0,0,.35)"; [0, 512].forEach(xx => bx.fillRect(xx - 2, 0, 4, 400));
        map.needsUpdate = emap.needsUpdate = bmap.needsUpdate = true;
      },
      reset(){
        this.paint(); this.perm.fill(0); this.cur.fill(0); this.curMax = 0; this.permTotal = 0; this.hits = 0; this.broken = false; this.level = 0; this.tears.length = 0; this._lp = null;
        this.bag.position.set(0, 0, 0); this.bag.rotation.set(0, 0, 0);
        const a = pos.array; a.set(orig); pos.needsUpdate = true; geo.computeVertexNormals();
        this.th.set(0, 0); this.thv.set(0, 0); this.psi = this.psiv = this.sq = 0;
        this.body.visible = true; cap.visible = ring.visible = true; extras.forEach(m => m.visible = true); this.bag.scale.set(1, 1, 1);
        this.chains.forEach(ch => ch.visible = true);
      },
      /* 타격: 진자 운동 + 맞은 자리 움푹(일부는 영구 변형) + 표면 손상 누적 */
      strike(point, dir, power, uv){
        const lv = this.level, k = power * .26 * (1 + lv * .7); // 무거운 샌드백: 묵직하게 밀림 · 망가질수록 크게 흔들림
        this.thv.x += -dir.z * k; this.thv.y += dir.x * k;
        const center = bag.getWorldPosition(new T.Vector3());
        const torque = point.clone().sub(center).cross(dir.clone().multiplyScalar(power));
        this.psiv += torque.y * 4;
        const lp = body.worldToLocal(point.clone());
        this._lp = lp;
        // 연타해도 이전 움푹 자국이 툭 끊기지 않도록: 새 자국을 기존 자국 위에 더함 (최대치 제한)
        const amt = (.13 * power + .05) * (1 + lv * .5), cur = this.cur;
        for (let i = 0; i < this.weights.length; i++){ const dx = orig[i * 3] - lp.x, dy = orig[i * 3 + 1] - lp.y, dz = orig[i * 3 + 2] - lp.z, w = Math.exp(-(dx * dx + dy * dy + dz * dz) / .055); this.weights[i] = w; cur[i] = Math.min(.28, Math.max(cur[i], w * amt) + w * amt * .25); }
        this.curMax = .28; this.sq = Math.min(.16, this.sq * .5 + .07 * power * (1 + lv * .6));
        // 영구 변형: 칠수록 조금씩 찌그러짐 (손상 단계가 높을수록 더 깊게)
        const cap = .13 + lv * .07;
        if (this.permTotal < 1.6){ const add = .016 * power * (1 + lv); for (let i = 0; i < this.perm.length; i++) this.perm[i] = Math.min(cap, this.perm[i] + this.weights[i] * add); this.permTotal += add * 3; }
        this.hits++;
        if (uv) this.damage(uv, power);
      },
      // force: 폭발 직전처럼 단계와 상관없이 균열 · 찢어짐을 그릴 때
      damage(uv, power, force){
        const px = uv.x * CW, py = (1 - uv.y) * CH, n = this.hits, lv = this.level;
        const pal = { cute: { sc: "rgba(255,255,255,.8)", cr: "rgba(120,30,60,.75)", tear: "#FFFFFF" }, scary: { sc: "rgba(170,210,140,.5)", cr: "rgba(0,0,0,.9)", tear: "#6DFF2A" }, cool: { sc: "rgba(200,205,215,.65)", cr: "rgba(60,62,70,.95)", tear: "#9EA3AB" } }[id];
        // 1) 움푹 · 주름 (매 타격)
        const rg = x.createRadialGradient(px, py, 0, px, py, 46 + power * 20); rg.addColorStop(0, `rgba(0,0,0,${.16 + power * .1})`); rg.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = rg; x.fillRect(px - 70, py - 70, 140, 140);
        const bpx = px / 2, bpy = py / 2, br = bx.createRadialGradient(bpx, bpy, 0, bpx, bpy, 26 + power * 10); br.addColorStop(0, `rgba(0,0,0,${.22 + power * .1})`); br.addColorStop(1, "rgba(0,0,0,0)"); bx.fillStyle = br; bx.fillRect(bpx - 40, bpy - 40, 80, 80);
        bx.strokeStyle = "rgba(0,0,0,.25)"; bx.lineWidth = 1.5; for (let i = 0; i < 3; i++){ bx.beginPath(); const a = rand(0, 7); bx.moveTo(bpx, bpy); bx.quadraticCurveTo(bpx + Math.cos(a) * 14, bpy + Math.sin(a) * 14, bpx + Math.cos(a + .4) * 28, bpy + Math.sin(a + .4) * 28); bx.stroke(); }
        // 2) 긁힌 자국 (8타 이후)
        if (n > 5 || lv > .15 || force){ x.strokeStyle = pal.sc; x.lineCap = "round"; for (let i = 0; i < 2 + (power > .9); i++){ const a = rand(-.6, .6) + (Math.random() < .5 ? 0 : Math.PI / 2), l = rand(30, 80); x.lineWidth = rand(1.2, 2.6); x.beginPath(); x.moveTo(px + rand(-30, 30), py + rand(-30, 30)); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); } }
        // 3) 균열 (22타 이후, 가지치며 뻗음)
        if (force || ((n > 15 || lv > .4) && (n % 2 === 0 || power > .9))){
          const crack = (cx, cy, a, len, w, depth) => { if (depth > 3 || len < 8) return; const ex2 = cx + Math.cos(a) * len, ey = cy + Math.sin(a) * len;
            x.strokeStyle = pal.cr; x.lineWidth = w; x.beginPath(); x.moveTo(cx, cy); x.lineTo(ex2, ey); x.stroke();
            if (id === "scary"){ ex.strokeStyle = "rgba(255,70,30,.9)"; ex.lineWidth = Math.max(1, w * .5); ex.beginPath(); ex.moveTo(cx, cy); ex.lineTo(ex2, ey); ex.stroke(); }
            crack(ex2, ey, a + rand(-.7, .7), len * .65, w * .7, depth + 1); if (Math.random() < .55) crack(ex2, ey, a + rand(-1.2, 1.2), len * .5, w * .6, depth + 1); };
          for (let i = 0; i < 3; i++) crack(px, py, rand(0, 7), rand(30, 60), 4, 0);
        }
        // 4) 작은 찢어짐 (40타 이후 5타마다) — 속이 비쳐 보임
        if (force || (n > 28 && n % 4 === 0) || (lv > .6 && n % 3 === 0)){
          if (this._lp && !force && this.tears.length < 14) this.tears.push(this._lp.clone());
          const a = rand(-.5, .5), w = rand(26, 42), h = rand(8, 14);
          x.save(); x.translate(px, py); x.rotate(a);
          x.fillStyle = "#0C0A0D"; x.beginPath(); x.ellipse(0, 0, w, h, 0, 0, 7); x.fill();
          x.fillStyle = pal.tear; for (let i = 0; i < 7; i++){ x.beginPath(); x.arc(rand(-w * .6, w * .6), rand(-h * .4, h * .4), rand(3, 7), 0, 7); x.fill(); }
          x.strokeStyle = pal.sc; x.lineWidth = 2; for (let i = -w; i <= w; i += 8){ x.beginPath(); x.moveTo(i, -h - 2); x.lineTo(i + 3, -h - 7); x.moveTo(i, h + 2); x.lineTo(i + 3, h + 7); x.stroke(); }
          x.restore();
          if (id === "scary"){ ex.fillStyle = "rgba(110,255,40,.8)"; ex.beginPath(); ex.ellipse(px, py, w * .7, h * .6, a, 0, 7); ex.fill(); }
          bx.fillStyle = "rgba(0,0,0,.6)"; bx.beginPath(); bx.ellipse(bpx, bpy, w / 2, h / 2, a, 0, 7); bx.fill();
        }
        map.needsUpdate = bmap.needsUpdate = true; if (id === "scary") emap.needsUpdate = true;
      },
      step(dt, t){
        const g = 9.8 / L;
        // 무게감 있는 진자 (감쇠 적음) + 비틀림 스프링
        this.thv.x += (-g * this.th.x - .55 * this.thv.x) * dt; this.thv.y += (-g * this.th.y - .55 * this.thv.y) * dt;
        const lim = .38 + this.level * .12; this.th.x = clamp(this.th.x + this.thv.x * dt, -lim, lim); this.th.y = clamp(this.th.y + this.thv.y * dt, -lim, lim);
        this.psiv += (-5 * this.psi - .8 * this.psiv) * dt; this.psi += this.psiv * dt;
        pivot.rotation.set(this.th.x, 0, this.th.y);
        bagG.rotation.y = this.psi;
        // 맞는 순간 납작하게 눌렸다가 출렁이며 복원
        this.sq = Math.max(0, this.sq - dt * .45);
        const wob = Math.sin(t * 26) * this.sq * .5;
        bag.scale.set(1 + this.sq + wob, 1 - this.sq * .6, 1 + this.sq - wob);
        // 손상 후반: 맞지 않아도 미세하게 떨림
        if (this.level > .5 && !this.broken){ const k = (this.level - .5) * .03; bag.rotation.z = Math.sin(t * 31) * k; bag.rotation.x = Math.sin(t * 27 + 1) * k * .6; }
        if (this.curMax > .0004 || this.permDirty){
          const dec = Math.pow(.004, dt), cur = this.cur; this.curMax *= dec;
          const a = pos.array, pm = this.perm;
          for (let i = 0; i < cur.length; i++){ cur[i] *= dec; const k = cur[i] + pm[i]; a[i * 3] = orig[i * 3] - nrm[i * 3] * k; a[i * 3 + 1] = orig[i * 3 + 1] - nrm[i * 3 + 1] * k; a[i * 3 + 2] = orig[i * 3 + 2] - nrm[i * 3 + 2] * k; }
          pos.needsUpdate = true; geo.computeVertexNormals(); this.permDirty = this.curMax > .0004;
        }
        mainChain.children.forEach((l, i) => l.rotation.z = Math.sin(t * 3 + i) * .015 + this.thv.y * .02);
      },
      /* 폭발용 조각: 몸통을 실제 곡면 패널(원통 조각 + 위아래 둥근 조각)로 잘라 원래 표면 그래픽 그대로 입히고,
         안쪽 면에는 속재료 색을 붙여 두께가 있어 보이게 함. 월드 좌표의 메시 배열을 반환 */
      shatter(){
        body.updateWorldMatrix(true, false);
        const H = LEN / 2 + R, out = [], inner = new T.MeshStandardMaterial({ color: { cute: 0xFFF6F8, scary: 0x0E0B10, cool: 0x2A2C31 }[id], roughness: .9, side: T.BackSide });
        const outer = mat.clone(); outer.side = T.FrontSide;
        const make = (g, flipFix) => {
          g.computeBoundingBox(); const c = g.boundingBox.getCenter(new T.Vector3()); g.translate(-c.x, -c.y, -c.z); g.computeVertexNormals();
          const m = new T.Mesh(g, outer); m.castShadow = true;
          const inn = new T.Mesh(g, inner); inn.scale.setScalar(.97); m.add(inn);
          const M4 = body.matrixWorld.clone().multiply(new T.Matrix4().makeTranslation(c.x, c.y, c.z));
          M4.decompose(m.position, m.quaternion, m.scale); m.userData.r = .12; out.push(m);
        };
        // 원통 부분: 4줄 × 7칸, 크기를 조금씩 다르게
        const rows = 4, cols = 7, step = Math.PI * 2 / cols;
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++){
          const h = LEN / rows, y0 = -LEN / 2 + r * h + h / 2, th0 = c * step + (r % 2) * step * .5;
          const g = new T.CylinderGeometry(R, R, h, 8, 2, true, th0, step);
          const uv = g.attributes.uv, ps = g.attributes.position;
          for (let i = 0; i < uv.count; i++){ ps.setY(i, ps.getY(i) + y0); uv.setXY(i, ((th0 + uv.getX(i) * step) / (Math.PI * 2)) % 1.0001, (ps.getY(i) + H) / (2 * H)); }
          make(g);
        }
        // 위아래 둥근 부분: 각각 4조각
        [1, -1].forEach(s => { for (let q = 0; q < 4; q++){
          const g = new T.SphereGeometry(R, 10, 6, q * Math.PI / 2, Math.PI / 2, s > 0 ? 0 : Math.PI / 2, Math.PI / 2);
          const uv = g.attributes.uv, ps = g.attributes.position; let u0 = null;
          for (let i = 0; i < uv.count; i++){ ps.setY(i, ps.getY(i) + s * LEN / 2); let u = (Math.atan2(ps.getX(i), ps.getZ(i)) / (Math.PI * 2) + 1) % 1; if (u0 === null) u0 = u; if (u - u0 > .5) u -= 1; if (u0 - u > .5) u += 1; uv.setXY(i, u, (ps.getY(i) + H) / (2 * H)); }
          make(g);
        } });
        return out;
      },
      // 몸통 등 실제 메시를 숨기고 조각을 만들기 위한 정보
      hide(){ body.visible = false; cap.visible = ring.visible = false; extras.forEach(m => m.visible = false); this.broken = true; },
      cap, ring
    };
    rig.paint();
    return rig;
  }

  window.Bags = { DESIGNS, ORDER, makeRig, PIVOT_Y, L, R, LEN };
})();


/* ---------- 5. PUNCHING BAG GAME 본체 (MAIN → 샌드백 고르기 → 3·2·1 → 플레이 → 결과) ---------- */
/* ===== NO MORE STRESS — PUNCHING BAG GAME =====
   MAIN → BAG SELECT → (WEBCAM: 카메라 권한) → 3·2·1 → 60초 PLAY → TIME UP → 파괴 연출 → RESULT
   NORMAL / WEBCAM 모드는 입력 방식만 다르고 샌드백 · 점수 · 타이머 · 효과는 모두 공유 */
(() => {
const { T, M, TEX, rand, clamp } = Kit;
const $ = s => document.querySelector(s);
const lerp = (a, b, k) => a + (b - a) * k;
const ease = k => 1 - Math.pow(1 - k, 3);

/* ===== 게임 설정 (여기 숫자만 바꾸면 난이도 조정) ===== */
const CONFIG = {
  GOAL_SCORE: 7500,          // 이 점수에 도달하면 샌드백이 자동으로 폭발하며 게임 종료 (펀치 약 75~210번)
  WEBCAM_SCALE: .6,          // WEBCAM MODE는 실제로 팔을 뻗어야 해서 쉽게 지침 → 목표 점수를 60%로 (4,500점)
  // PLAY ANOTHER GAME 버튼이 이동할 게임 선택 페이지 주소.
  // ▶ 아직 연결할 페이지가 없어서 비워 둠. 페이지가 생기면 여기에 주소만 넣으면 됨 (예: "games.html")
  GAME_SELECT_URL: siteURL("game.html")   // 사이트 GAME 목록 (js/game-common.js 의 siteURL)
};

/* ---------- 상단바 · 메뉴 · 토스트 (SCREAM OUT과 같은 규칙) ---------- */
const toastEl = $("#toast"); let toastT = 0;
function toast(m, ms = 3600){ toastEl.textContent = m; toastEl.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove("on"), ms); }
// (게임 자체 헤더 메뉴는 빼고 사이트 공통 메뉴를 써요 · 효과음 버튼은 게임 화면 왼쪽 아래에 있어요)
const soundBtn = $("#soundBtn");
function paintSound(){ soundBtn.setAttribute("aria-pressed", SFX.on); soundBtn.querySelector("b").textContent = SFX.on ? "ON" : "OFF"; }
soundBtn.addEventListener("click", () => { SFX.set(!SFX.on); paintSound(); }); paintSound();

/* ---------- 3D: 콘크리트 방 ---------- */
const stage = $("#stage"), fxLayer = $("#fx");
const scene = new T.Scene(); scene.environment = Kit.env();
const BG = new T.Color(0x151417);
scene.background = BG.clone(); scene.fog = new T.Fog(0x151417, 11, 26);
const cam = new T.PerspectiveCamera(40, 1, .1, 80);
const fit = Kit.mount(stage, cam);
const renderer = Kit.renderer(); renderer.toneMappingExposure = 1.1;
new ResizeObserver(() => fit()).observe(stage);

const SLOTS = { cute: -2.9, scary: 0, cool: 2.9 };
function buildRoom(){
  // 바닥: 거친 콘크리트 + 고무 매트 + 경고 띠
  const fl = new T.Mesh(new T.PlaneGeometry(30, 20), new T.MeshStandardMaterial({ map: TEX.concrete("#4A484B"), roughness: .9, bumpMap: TEX.grain(), bumpScale: 1.2, color: 0x8a8890 }));
  fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; scene.add(fl);
  const [hc, hx] = Kit.canvas(512, 64); for (let i = -2; i < 20; i++){ hx.fillStyle = i % 2 ? "#E8C23A" : "#1A181C"; hx.beginPath(); hx.moveTo(i * 32, 64); hx.lineTo(i * 32 + 32, 0); hx.lineTo(i * 32 + 64, 0); hx.lineTo(i * 32 + 32, 64); hx.fill(); }
  const hz = new T.CanvasTexture(hc); hz.colorSpace = T.SRGBColorSpace; hz.wrapS = T.RepeatWrapping;
  Object.values(SLOTS).forEach(x => {
    const mat = new T.Mesh(new T.CircleGeometry(1.15, 48), M.rubber(0x26242A)); mat.rotation.x = -Math.PI / 2; mat.position.set(x, .006, 0); mat.receiveShadow = true; scene.add(mat);
    const tape = hz.clone(); tape.repeat.set(12, 1); tape.needsUpdate = true;
    const ring = new T.Mesh(new T.RingGeometry(1.15, 1.27, 64), new T.MeshStandardMaterial({ map: tape, roughness: .7 })); ring.rotation.x = -Math.PI / 2; ring.position.set(x, .008, 0); ring.receiveShadow = true; scene.add(ring);
  });
  // 벽: 거친 콘크리트 패널 (거푸집 이음 · 타이 구멍)
  const [wc, wx] = Kit.canvas(1024, 512); wx.drawImage(TEX.concrete("#56535A").image, 0, 0, 1024, 512); wx.drawImage(TEX.concrete("#56535A").image, 512, 0, 512, 512);
  wx.fillStyle = "rgba(0,0,0,.35)"; for (let i = 1; i < 4; i++) wx.fillRect(i * 256 - 2, 0, 4, 512); wx.fillRect(0, 254, 1024, 3);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++){ wx.fillStyle = "rgba(0,0,0,.5)"; wx.beginPath(); wx.arc(i * 256 + 40, j * 256 + 40, 7, 0, 7); wx.arc(i * 256 + 216, j * 256 + 216, 7, 0, 7); wx.fill(); }
  for (let i = 0; i < 30; i++){ wx.strokeStyle = `rgba(0,0,0,${rand(.05, .2)})`; wx.lineWidth = rand(1, 6); const x0 = rand(0, 1024); wx.beginPath(); wx.moveTo(x0, rand(0, 100)); wx.lineTo(x0 + rand(-20, 20), rand(200, 512)); wx.stroke(); } // 물 흘러내린 자국
  const wt = new T.CanvasTexture(wc); wt.colorSpace = T.SRGBColorSpace; wt.wrapS = wt.wrapT = T.RepeatWrapping; wt.repeat.set(2, 1);
  const wallM = new T.MeshStandardMaterial({ map: wt, roughness: .95, bumpMap: TEX.grain(), bumpScale: 1.4, color: 0x9a979e });
  const back = new T.Mesh(new T.PlaneGeometry(30, 9), wallM); back.position.set(0, 4.5, -4); back.receiveShadow = true; scene.add(back);
  [-9, 9].forEach(x => { const w = new T.Mesh(new T.PlaneGeometry(14, 9), wallM); w.position.set(x, 4.5, 3); w.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; w.receiveShadow = true; scene.add(w); });
  // 벽 스텐실 (은은하게)
  const [sc, sx] = Kit.canvas(1024, 256); sx.font = "150px OkDanDan"; sx.textAlign = "center"; sx.textBaseline = "middle"; sx.fillStyle = "rgba(20,19,22,.55)"; sx.fillText("NO MORE STRESS", 512, 132);
  const stx = new T.CanvasTexture(sc); stx.colorSpace = T.SRGBColorSpace;
  const sten = new T.Mesh(new T.PlaneGeometry(7, 1.75), new T.MeshStandardMaterial({ map: stx, transparent: true, roughness: 1, depthWrite: false })); sten.position.set(0, 5.4, -3.98); scene.add(sten);
  // 천장 H빔 + 고리
  const steel = M.brushed(0x55535A, { roughness: .55 });
  const beam = new T.Group();
  const web = new T.Mesh(new T.BoxGeometry(11, .34, .06), steel), fT = new T.Mesh(new T.BoxGeometry(11, .05, .3), steel), fB = fT.clone(); fT.position.y = .17; fB.position.y = -.17;
  beam.add(web, fT, fB); beam.traverse(m => m.castShadow = true); beam.position.set(0, Bags.PIVOT_Y + .24, 0); scene.add(beam);
  Object.values(SLOTS).forEach(x => { const h = new T.Mesh(new T.TorusGeometry(.07, .022, 10, 20), M.metal(0xC9C5CF)); h.position.set(x, Bags.PIVOT_Y + .02, 0); scene.add(h); });
  // 배관 · 환풍구 · 케이지 등 (작은 디테일)
  const pipeM = M.brushed(0x3F3D44, { roughness: .6 });
  const p1 = new T.Mesh(new T.CylinderGeometry(.09, .09, 30, 20), pipeM); p1.rotation.z = Math.PI / 2; p1.position.set(0, 6.6, -3.75); p1.castShadow = true; scene.add(p1);
  const p2 = new T.Mesh(new T.CylinderGeometry(.06, .06, 9, 16), pipeM); p2.position.set(-6.2, 4.5, -3.8); scene.add(p2);
  const p3 = p2.clone(); p3.position.x = 6.4; scene.add(p3);
  const vent = new T.Mesh(new T.BoxGeometry(1.1, .6, .06), M.brushed(0x6A6870)); vent.position.set(5.3, 2.4, -3.96); scene.add(vent);
  for (let i = 0; i < 6; i++){ const s = new T.Mesh(new T.BoxGeometry(1, .03, .05), M.brushed(0x2D2B31)); s.position.set(5.3, 2.17 + i * .09, -3.92); scene.add(s); }
  [-4.6, 4.6].forEach(x => { const lamp = new T.Mesh(new T.SphereGeometry(.09, 16, 12), new T.MeshStandardMaterial({ color: 0xFFE3B0, emissive: 0xFFC46A, emissiveIntensity: 2 })); lamp.position.set(x, 3.4, -3.8); scene.add(lamp);
    const cage = new T.Mesh(new T.SphereGeometry(.14, 8, 6), new T.MeshStandardMaterial({ color: 0x222024, wireframe: true })); cage.position.copy(lamp.position); scene.add(cage);
    const pl = new T.PointLight(0xFFB85A, 3, 4, 2); pl.position.set(x, 3.3, -3.5); scene.add(pl); });
}
buildRoom();
const hemi = new T.HemisphereLight(0x8C8796, 0x141216, .55); scene.add(hemi);
const rim = new T.DirectionalLight(0x9FB4FF, .7); rim.position.set(-4, 5, -6); scene.add(rim);
const fill = new T.DirectionalLight(0xffffff, .35); fill.position.set(2, 3, 8); scene.add(fill);

/* ---------- 샌드백 3개 + 스포트라이트 ---------- */
const rigs = {};
const spots = {};
function coneTex(){ const [c, x] = Kit.canvas(64, 256); const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, "rgba(255,255,255,.55)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 256); const t = new T.CanvasTexture(c); return t; }
const coneT = coneTex();
Bags.ORDER.forEach(id => {
  const r = Bags.makeRig(id); r.root.position.x = SLOTS[id]; scene.add(r.root); rigs[id] = r;
  const sp = new T.SpotLight(Bags.DESIGNS[id].spot, 120, 14, .42, .55, 1.5); sp.position.set(SLOTS[id] + .4, 7.2, 1.8); sp.target.position.set(SLOTS[id], 1.2, 0);
  sp.castShadow = true; sp.shadow.mapSize.set(1024, 1024); sp.shadow.bias = -.0004; scene.add(sp, sp.target);
  const cone = new T.Mesh(new T.ConeGeometry(1.9, 6.2, 40, 1, true), new T.MeshBasicMaterial({ map: coneT, color: Bags.DESIGNS[id].spot, transparent: true, opacity: .09, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
  cone.position.set(SLOTS[id] + .2, 4.1, .9); cone.lookAt(SLOTS[id] + .6, 10, 3.6); cone.rotateX(-Math.PI / 2); scene.add(cone);
  spots[id] = { sp, cone, k: 1 };
});
// 공기 중 먼지 (스포트라이트 안에서 반짝임)
const motes = new Kit.Sparks(scene, 300, { size: .025, opacity: .55 });
for (let i = 0; i < 300; i++) motes.burst(new T.Vector3(rand(-5, 5), rand(.3, 6), rand(-2, 3)), 1, { color: 0xD8D2C4, min: 0, max: .05, g: 0, life: 99999 });

/* ---------- 글러브 ---------- */
function buildGlove(left){
  const g = new T.Group();
  const red = new T.MeshPhysicalMaterial({ color: 0xD8473A, roughness: .35, clearcoat: .8, clearcoatRoughness: .2, bumpMap: TEX.fine(), bumpScale: .2 });
  const fist = new T.Mesh(new T.SphereGeometry(.2, 32, 24), red); fist.scale.set(1, .9, 1.25); fist.castShadow = true; g.add(fist);
  const thumb = new T.Mesh(new T.SphereGeometry(.085, 20, 16), red); thumb.position.set(left ? .16 : -.16, -.04, .02); thumb.scale.set(1, 1.3, 1.6); g.add(thumb);
  const cuff = new T.Mesh(new T.CylinderGeometry(.14, .15, .24, 28), M.rubber(0x2A2630)); cuff.rotation.x = Math.PI / 2; cuff.position.z = -.3; cuff.castShadow = true; g.add(cuff);
  const strap = new T.Mesh(new T.CylinderGeometry(.165, .165, .07, 28), M.plastic(0xBDF162)); strap.rotation.x = Math.PI / 2; strap.position.z = -.3; g.add(strap);
  g.scale.setScalar(.78); g.visible = false; scene.add(g); return g;
}
const gloves = { R: buildGlove(false), L: buildGlove(true) };
Object.values(gloves).forEach(g => { g.userData = { punchT: 9, to: new T.Vector3(), sx: 0, sy: 0, seen: 0 }; });

/* ---------- 효과 풀: 충격파 링 · 파티클 · 연기 · 모양 스프라이트 · 파편 ---------- */
const dust = new Kit.Sparks(scene, 900, { size: .05, opacity: .8 });
const dots = new Kit.Sparks(scene, 2400, { size: .07, opacity: 1 });
const sparks = new Kit.Sparks(scene, 2400, { size: .05, additive: true, opacity: 1 });
const ringGeo = new T.TorusGeometry(1, .03, 8, 64);
const rings = Array.from({ length: 20 }, () => { const m = new T.Mesh(ringGeo, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); m.visible = false; m.userData = { t: 9, dur: 1 }; scene.add(m); return m; });
function spriteTex(draw){ const [c, x] = Kit.canvas(128, 128); draw(x); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }
const TX = {
  smoke: spriteTex(x => { for (let i = 0; i < 7; i++){ const px = 64 + rand(-22, 22), py = 64 + rand(-22, 22), r = rand(26, 44); const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, "rgba(255,255,255,.55)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); } }),
  heart: spriteTex(x => { x.translate(64, 70); x.scale(4.2, 4.2); x.beginPath(); x.moveTo(0, 6); x.bezierCurveTo(-14, -4, -10, -18, 0, -10); x.bezierCurveTo(10, -18, 14, -4, 0, 6); x.fillStyle = "#fff"; x.fill(); }),
  star: spriteTex(x => { x.translate(64, 66); x.beginPath(); for (let i = 0; i < 10; i++){ const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 24 : 54; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fillStyle = "#fff"; x.fill(); }),
  burst: spriteTex(x => { x.translate(64, 64); x.beginPath(); for (let i = 0; i < 24; i++){ const a = i / 24 * Math.PI * 2, r = i % 2 ? rand(20, 30) : rand(50, 62); x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); const g = x.createRadialGradient(0, 0, 0, 0, 0, 62); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(.6, "rgba(255,255,255,.75)"); g.addColorStop(1, "rgba(255,255,255,.2)"); x.fillStyle = g; x.fill(); }),
  glow: spriteTex(x => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(.3, "rgba(255,255,255,.5)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); })
};
const sprites = Array.from({ length: 140 }, () => { const s = new T.Sprite(new T.SpriteMaterial({ map: TX.smoke, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; s.userData = { t: 9, dur: 1 }; scene.add(s); return s; });
function spawnSprite(kind, pos, o){
  const s = sprites.find(m => !m.visible) || sprites[(Math.random() * sprites.length) | 0];
  s.material.map = TX[kind]; s.material.blending = o.add ? T.AdditiveBlending : T.NormalBlending; s.material.color.setHex(o.color ?? 0xffffff); s.material.rotation = rand(0, 6); s.material.needsUpdate = true;
  s.position.copy(pos); s.visible = true;
  s.userData = { t: 0, dur: o.life ?? 1, v: o.v || new T.Vector3(), g: o.g ?? 0, s0: o.s0 ?? .2, s1: o.s1 ?? .6, op: o.op ?? 1, spin: o.spin ?? 0, drag: o.drag ?? 1.2 };
}
function stepSprites(dt){
  sprites.forEach(s => { if (!s.visible) return; const d = s.userData; d.t += dt; const q = d.t / d.dur; if (q >= 1){ s.visible = false; return; }
    d.v.y -= d.g * dt; d.v.multiplyScalar(Math.exp(-d.drag * dt)); s.position.addScaledVector(d.v, dt);
    s.scale.setScalar(lerp(d.s0, d.s1, ease(q))); s.material.opacity = d.op * (q < .1 ? q / .1 : 1 - (q - .1) / .9); s.material.rotation += d.spin * dt; });
}
function shockwave(point, normal, size, color, dur = .5, op = .9, add = false){
  const m = rings.find(r => !r.visible) || rings[0];
  m.material.color.setHex(color); m.material.blending = add ? T.AdditiveBlending : T.NormalBlending; m.material.needsUpdate = true;
  m.position.copy(point).addScaledVector(normal, .03); m.lookAt(point.clone().add(normal)); m.visible = true;
  m.userData = { t: 0, dur, size, op };
}
function stepRings(dt){ rings.forEach(m => { if (!m.visible) return; const d = m.userData; d.t += dt; const q = d.t / d.dur; if (q >= 1){ m.visible = false; return; } const s = .05 + ease(q) * d.size; m.scale.set(s, s, s * .5); m.material.opacity = d.op * (1 - q); }); }
const bodies = new Kit.Bodies(scene, () => 0);
let debris = [];

/* ---------- 상태 ---------- */
let selId = "cute";
try { const v = localStorage.getItem("nms-bag"); if (Bags.DESIGNS[v]) selId = v; } catch (e) {}
const S = { phase: "main", mode: "normal", score: 0, hits: 0, combo: 0, best: 0, lastHit: -9, clock: 0, shake: 0, destroyT: 0,
  ended: false, endReason: "", finalShown: false, relief: 5, pausedFrom: "play", leakT: 0 };
// 모드별 실제 목표 점수 · 보스 체력 (50 단위로 반올림)
const modeK = () => S.mode === "webcam" ? CONFIG.WEBCAM_SCALE : 1;
const goalScore = () => Math.round(CONFIG.GOAL_SCORE * modeK() / 50) * 50;
function paintGoal(){ document.querySelectorAll("#goalTxt").forEach(el => el.textContent = goalScore().toLocaleString("en-US")); }
document.querySelectorAll("#introGoal").forEach(el => el.textContent = CONFIG.GOAL_SCORE.toLocaleString("en-US"));
const fighting = () => S.phase === "play" && !S.ended;   // 종료(STOP · 자동 폭발) 이후에는 어떤 입력도 타격으로 처리하지 않음
const rig = () => rigs[selId];
// 메인 타이틀 화면 전용 샌드백: 페이지를 처음 열 때 한 번만 무작위로 고르고, 루프 안에서는 절대 바꾸지 않음 (selId와 별개)
const titleBagId = Bags.ORDER[Math.floor(Math.random() * Bags.ORDER.length)];
// 지금 화면에서 보여야 할 샌드백 (카메라 · 표시 · 위치가 모두 이 값을 따름)
const focusId = () => S.phase === "main" ? titleBagId : selId;

/* ---------- 카메라 연출 ---------- */
const camPos = new T.Vector3(0, 2.2, 7), camLook = new T.Vector3(0, 2, 0), camPosT = camPos.clone(), camLookT = camLook.clone();
function camTarget(){
  const x = SLOTS[focusId()], portrait = stage.clientWidth < stage.clientHeight, a = stage.clientWidth / Math.max(1, stage.clientHeight);
  if (S.phase === "main"){ camPosT.set(x, 2.3, portrait ? 10.5 : 6.9); camLookT.set(x, portrait ? 1.75 : 2.05, 0); }
  else if (S.phase === "select"){ const z = Math.max(9.4, 3.9 / (Math.tan(20 * Math.PI / 180) * a)); camPosT.set(0, 2.5, z); camLookT.set(0, 2.05, 0); }
  else { camPosT.set(x, 1.95, portrait ? 7.4 : 5.3); camLookT.set(x, 1.75, 0); }
}
let shakeK = 0; const kick = a => shakeK = Math.min(1.4, shakeK + a);

/* ---------- 화면 전환 ---------- */
const show = (id, on) => $(id).hidden = !on;
const screen = (id, on) => $(id).classList.toggle("out", !on);
function setPlayUI(on){ show("#hud", on); if (!on) show("#goalBar", false); }
function visibleRigs(){ Bags.ORDER.forEach(id => { const on = S.phase === "select" || id === focusId(); rigs[id].root.visible = on; spots[id].sp.visible = on; spots[id].cone.visible = on; }); }
function toMain(){
  stopCam(); clearDebris();
  ["#camBox", "#countBox", "#surveyBox", "#pauseBox", "#endBox"].forEach(s => show(s, false)); setPlayUI(false); show("#hint", false); comboUI(0); clearFx();
  S.phase = "main"; screen("#mainScreen", true); screen("#selectScreen", false);
  rig().reset(); rigs[titleBagId].reset(); // 파괴된 상태로 남지 않게 항상 온전한 샌드백
  visibleRigs(); gloveVis();
}
document.querySelectorAll("[data-mode]").forEach(b => b.addEventListener("click", () => { SFX.unlock(); S.mode = b.dataset.mode; toSelect(); }));
function toSelect(){
  ["#camBox", "#countBox", "#surveyBox", "#pauseBox", "#endBox"].forEach(s => show(s, false)); setPlayUI(false); show("#hint", false); comboUI(0); clearDebris(); clearFx();
  Bags.ORDER.forEach(id => rigs[id].reset());
  S.phase = "select"; screen("#mainScreen", false); screen("#selectScreen", true); visibleRigs(); gloveVis();
  $("#selMode").textContent = S.mode === "webcam" ? "WEBCAM MODE" : "NORMAL MODE"; paintLabels();
}
// 샌드백 라벨 (3D 위치를 따라다님)
const labelsEl = $("#bagLabels");
labelsEl.innerHTML = Bags.ORDER.map(id => `<button class="bag-label" role="radio" data-bag="${id}"><b class="font-display">${Bags.DESIGNS[id].name}</b></button>`).join("");
labelsEl.addEventListener("click", e => { const b = e.target.closest("[data-bag]"); if (b) choose(b.dataset.bag); });
function choose(id){ if (selId !== id){ SFX.swing(); rigs[id].thv.y += .5; } selId = id; try { localStorage.setItem("nms-bag", id); } catch (e) {} paintLabels(); }
function paintLabels(){ labelsEl.querySelectorAll("[data-bag]").forEach(b => b.setAttribute("aria-checked", b.dataset.bag === selId)); }
addEventListener("keydown", e => {
  if (S.phase === "select"){ const i = Bags.ORDER.indexOf(selId); if (e.key === "ArrowLeft") choose(Bags.ORDER[(i + 2) % 3]); if (e.key === "ArrowRight") choose(Bags.ORDER[(i + 1) % 3]); if (e.key === "Enter") $("#startBtn").click(); }
  if (e.key === "Escape"){ if (fighting()) pause(); else if (S.phase === "paused") resume(); }
});
$("#backBtn").addEventListener("click", toMain);
$("#startBtn").addEventListener("click", () => { SFX.unlock(); screen("#selectScreen", false); S.phase = "ready"; visibleRigs(); if (S.mode === "webcam" && !HandTrack.on) camCheck(); else countdown(); });

/* ---------- 웹캠 ---------- */
const camVideo = $("#camVideo"), camDraw = $("#camDraw"), camSt = $("#camSt");
function camCheck(){ S.phase = "cam"; $("#camMsg").textContent = ""; $("#camAllow").disabled = false; $("#camAllow").textContent = "카메라 켜기"; show("#camNormal", false); show("#camBox", true); $("#camAllow").focus({ preventScroll: true }); }
$("#camAllow").addEventListener("click", async () => {
  const b = $("#camAllow"); b.disabled = true; $("#camMsg").textContent = "카메라 권한을 요청하는 중… 브라우저 창에서 ‘허용’을 눌러 주세요.";
  try { await HandTrack.start(camVideo); }
  catch (e){ $("#camMsg").innerHTML = `<span class="err">${HandTrack.explain(e)}</span> 카메라 없이 하려면 ‘NORMAL MODE로 하기’를 눌러 주세요.`; b.textContent = "다시 시도"; b.disabled = false; show("#camNormal", true); return; }
  show("#camBox", false); show("#camPrev", true); show("#camToggle", true); setCamPreview(camPreviewOn); countdown();
});
$("#camNormal").addEventListener("click", () => { S.mode = "normal"; show("#camBox", false); countdown(); toast("NORMAL MODE로 바꿨어요. 샌드백을 클릭해서 펀치하세요."); });
$("#camBack").addEventListener("click", () => { show("#camBox", false); toSelect(); });
function stopCam(){ HandTrack.stop(); show("#camPrev", false); show("#camToggle", false); stage.classList.remove("cam-on"); Object.values(gloves).forEach(g => g.visible = false); }
/* 손캠 미리보기 ON/OFF — 화면에 보이는 미리보기만 숨김.
   카메라 스트림 · 손 추적 · 펀치 판정은 그대로 계속 동작 (video 요소는 DOM에 남아 재생 중) */
let camPreviewOn = true;                                   // 기본값 ON (세션 동안 사용자의 선택 유지)
const camToggle = $("#camToggle");
function setCamPreview(on){
  camPreviewOn = on;
  $("#camPrev").classList.toggle("off", !on);
  stage.classList.toggle("cam-on", on && HandTrack.on);            // 모바일: 미리보기와 겹치지 않게 진행 바 · 안내 위치 조정
  camToggle.setAttribute("aria-pressed", on); camToggle.querySelector("b").textContent = on ? "ON" : "OFF";
  camToggle.setAttribute("aria-label", on ? "손캠 미리보기 끄기" : "손캠 미리보기 켜기");
}
camToggle.addEventListener("click", e => { e.stopPropagation(); setCamPreview(!camPreviewOn); });

/* ---------- 흐름: 3·2·1 → PLAY → TIME UP → 파괴 → RESULT ---------- */
function reset(){
  // 새 게임: 점수 · 타격 · 콤보 · 손상 · 폭발 · 설문 · 종료 상태 · 파티클 · 입력 상태를 모두 처음으로
  Object.assign(S, { score: 0, hits: 0, combo: 0, best: 0, lastHit: -9, ended: false, endReason: "", finalShown: false, relief: 5, destroyT: 0, leakT: 0 });
  prevHud = {}; comboUI(0); clearFx(); clearDebris(); Object.keys(handHist).forEach(k => delete handHist[k]); ptr.down = false; ptr.hist = [];
  Object.values(gloves).forEach(g => g.userData.punchT = 9);
  rigs[selId].reset();
}
function countdown(){
  reset(); S.phase = "count"; visibleRigs(); setPlayUI(true); show("#pauseBtn", false); show("#stopBtn", false); show("#countBox", true); gloveVis();
  const num = $("#countNum"); let n = 3;
  const tick = () => {
    if (S.phase !== "count") return;
    const last = n === 0; num.textContent = last ? "FIGHT!" : n; num.classList.remove("go-anim"); void num.offsetWidth; num.classList.add("go-anim"); SFX.tick(last);
    if (last) return setTimeout(() => { show("#countBox", false); if (S.phase === "count"){ S.phase = "play"; paintGoal(); show("#goalBar", true); show("#pauseBtn", true); show("#stopBtn", true); $("#stopBtn").disabled = false; hint(); } }, 500);
    n--; setTimeout(tick, 800);
  };
  tick();
}
function hint(){
  const h = $("#hint");
  if (!fighting()){ h.hidden = true; return; }
  h.hidden = S.hits > 0; h.textContent = S.mode === "webcam" ? "주먹을 앞으로 뻗어 펀치!" : "클릭해서 펀치!";
}
function pause(){ if (!fighting()) return; S.pausedFrom = S.phase; S.phase = "paused"; show("#pauseBox", true); }
function resume(){ if (S.phase !== "paused") return; S.phase = S.pausedFrom; show("#pauseBox", false); }
$("#pauseBtn").addEventListener("click", pause); $("#resumeBtn").addEventListener("click", resume); $("#quitBtn").addEventListener("click", toMain);
/* ---------- 게임 종료: 목표 점수 자동 폭발 또는 STOP ----------
   두 경로 모두 endGame() 하나로만 들어오고, S.ended로 한 번만 실행됨 */
function endGame(reason){
  if (S.ended || S.phase !== "play") return;
  S.ended = true; S.endReason = reason;                         // 이 순간부터 마우스 · 웹캠 입력은 타격으로 처리되지 않음
  $("#stopBtn").disabled = true; show("#pauseBtn", false); show("#stopBtn", false); show("#hint", false); show("#goalBar", false);
  const r = rig(), [sx, sy] = Kit.toScreen(r.bag.getWorldPosition(new T.Vector3()), cam, W(), Hh());
  popup(W() / 2, Math.max(120, sy - 160), reason === "goal" ? "MAX POWER!" : "STOP!", "big " + { cute: "pink", scary: "green", cool: "red" }[selId]);
  destroy();
}
$("#stopBtn").addEventListener("click", e => { e.stopPropagation(); SFX.unlock(); endGame("stop"); });   // 점수 · 콤보는 그대로 유지
/* ---------- 스트레스 해소도 (1~10 슬라이더) ---------- */
const svRange = $("#svRange"), svNum = $("#svNum"), svLine = $("#svLine");
const reliefLine = v => v <= 2 ? "아직 스트레스가 많이 남아 있어요" : v <= 4 ? "조금은 해소된 것 같아요" : v <= 6 ? "어느 정도 해소되었어요" : v <= 8 ? "꽤 시원하게 해소되었어요" : v === 9 ? "거의 다 날려 버렸어요!" : "스트레스 완전 해소!";
function paintSlider(){ const v = clamp(+svRange.value || 5, 1, 10); svNum.textContent = v; svLine.textContent = reliefLine(v); svRange.style.setProperty("--p", ((v - 1) / 9 * 100) + "%"); svRange.setAttribute("aria-valuetext", `${v} — ${reliefLine(v)}`); }
svRange.addEventListener("input", paintSlider);
function survey(){
  if (S.phase === "survey" || S.finalShown) return;
  S.phase = "survey"; setPlayUI(false); svRange.value = 5; paintSlider(); show("#surveyBox", true);
  setTimeout(() => svRange.focus({ preventScroll: true }), 350);
}
$("#surveyForm").addEventListener("submit", e => { e.preventDefault(); if (S.phase !== "survey") return; S.relief = clamp(+svRange.value || 5, 1, 10); show("#surveyBox", false); final(); });
/* ---------- 최종 결과 ---------- */
const reliefMsg = v => v <= 3 ? "아직 스트레스가 조금 남아 있으셨군요!" : v <= 6 ? "어느 정도 스트레스가 해소되셨군요!" : v <= 9 ? "스트레스가 꽤 해소되셨군요!" : "스트레스를 완전히 날려 버리셨군요!";
function final(){
  if (S.finalShown) return; S.finalShown = true;
  S.phase = "final";
  $("#eMsg").textContent = reliefMsg(S.relief); 
  $("#eScore").textContent = Math.round(S.score).toLocaleString("en-US"); $("#eHits").textContent = S.hits; $("#eBest").textContent = S.best; $("#eBag").textContent = Bags.DESIGNS[selId].name;
  const el = $("#eRelief"), target = S.relief, t0 = performance.now(), dur = 900; el.textContent = "0";
  const step = now => { const k = Math.min(1, (now - t0) / dur); el.textContent = Math.round(ease(k) * target); if (k < 1 && S.phase === "final") requestAnimationFrame(step); };
  requestAnimationFrame(step);
  show("#endBox", true); $("#changeBtn").focus({ preventScroll: true });
  onGameResult({ score: Math.round(S.score), hits: S.hits, bestCombo: S.best, relief: S.relief, bag: selId, mode: S.mode });   // 0번 구역으로 결과 보내기
}
$("#changeBtn").addEventListener("click", () => { show("#endBox", false); reset(); toSelect(); });
$("#otherGameBtn").addEventListener("click", () => {
  // ▶ 게임 선택 페이지 연결 위치: CONFIG.GAME_SELECT_URL에 주소를 넣으면 그 페이지로 이동
  if (CONFIG.GAME_SELECT_URL){ location.href = CONFIG.GAME_SELECT_URL; return; }
  toast("다른 게임 선택 페이지는 아직 연결되지 않았어요.");
});
$("#homeBtn").addEventListener("click", () => { show("#endBox", false); reset(); toMain(); });

/* ---------- HUD ---------- */
const H = { score: $("#hScore"), hits: $("#hHits"), combo: $("#hCombo"), best: $("#hBest"), chipC: $("#chipCombo"), cb: $("#comboBig"), cn: $("#comboNum"), goal: $("#goalFill") };
let prevHud = {};
function hud(){
  const v = { score: Math.round(S.score), hits: S.hits, combo: S.combo, best: S.best };
  for (const k in v) if (prevHud[k] !== v[k]){ H[k].textContent = k === "score" ? v[k].toLocaleString("en-US") : v[k]; prevHud[k] = v[k]; }
  H.goal.style.width = Math.min(100, S.score / goalScore() * 100) + "%";
  H.chipC.classList.toggle("hot", S.combo >= 5);
}
function comboUI(n){ H.cb.classList.toggle("on", n >= 3); if (n >= 3){ H.cn.textContent = n; H.cb.classList.remove("bump"); void H.cb.offsetWidth; H.cb.classList.add("bump"); } }
function popup(x, y, txt, cls = "", rot = 0){ const el = document.createElement("b"); el.className = "pop font-display " + cls; el.textContent = txt; el.style.left = x + "px"; el.style.top = y + "px"; el.style.setProperty("--r", rot + "deg"); fxLayer.appendChild(el); setTimeout(() => el.remove(), 1000); }
function flash(color, a){ const el = document.createElement("i"); el.className = "flash"; el.style.background = color; if (color === "#000000") el.style.mixBlendMode = "normal"; el.style.setProperty("--a", a); fxLayer.appendChild(el); setTimeout(() => el.remove(), 480); }

/* ---------- 펀치 판정 · 타격 ---------- */
const W = () => stage.clientWidth, Hh = () => stage.clientHeight;
function pickBag(x, y){ return Kit.pick(cam, x, y, W(), Hh(), [rig().body], false); }
// 화면 위 손/커서 위치가 샌드백을 살짝 벗어나도 가장 가까운 면을 때리도록 보정 (웹캠용)
function pickNear(x, y){
  let h = pickBag(x, y); if (h) return h;
  const b = rig().bag.getWorldPosition(new T.Vector3()), [cx, cy] = Kit.toScreen(b, cam, W(), Hh());
  const [ex] = Kit.toScreen(b.clone().add(new T.Vector3(Bags.R, 0, 0)), cam, W(), Hh()), rx = Math.abs(ex - cx), [, ty] = Kit.toScreen(b.clone().add(new T.Vector3(0, .9, 0)), cam, W(), Hh()), ry = Math.abs(cy - ty);
  return pickBag(cx + clamp(x - cx, -rx * .8, rx * .8), cy + clamp(y - cy, -ry * .9, ry * .9)) || pickBag(cx, cy);
}
const WORDS = { cute: ["POW!", "BOING!", "POP!", "BOING!"], scary: ["CRACK!", "THUD!", "GRRR!", "CRACK!"], cool: ["BOOM!", "SMASH!", "BANG!", "BOOM!"] };
function punch(hit, dirHint, power, glove){
  if (!fighting() || !hit) return;
  const r = rig(), now = S.clock;
  const ray = new T.Vector3().subVectors(hit.point, cam.position).normalize();
  const dir = ray.clone(); dir.y *= .3;
  if (dirHint){ dir.x += dirHint[0] * 1.3; dir.y += -dirHint[1] * .25; }
  dir.normalize();
  // 콤보: 0.9초 안에 다시 맞히면 이어짐
  S.combo = now - S.lastHit < .9 ? S.combo + 1 : 1; S.lastHit = now; S.best = Math.max(S.best, S.combo); S.hits++;
  const p = clamp(power + Math.min(S.combo, 30) * .012, .4, 1.35);
  const pts = Math.round((10 + p * 30) * (1 + Math.min(S.combo, 40) * .05));
  S.score += pts;
  r.level = clamp(S.score / goalScore(), 0, 1);                     // 누적 손상 단계 (점수 진행도)
  r.strike(hit.point, dir, p, hit.uv);
  const n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : ray.clone().negate();
  impact(hit.point, n, dir, p);
  // 글러브 펀치 모션
  if (glove){ const u = glove.userData; u.punchT = 0; u.to.copy(hit.point).addScaledVector(ray, -.2); }
  const [sx, sy] = Kit.toScreen(hit.point, cam, W(), Hh());
  popup(sx + rand(-20, 20), sy - 30, "+" + pts, "pts");
  const tier = tierOf(p);
  if (tier === 2 || S.combo % 10 === 0 || Math.random() < [.08, .3][tier] ) popup(sx + rand(-80, 80), sy - 90, WORDS[selId][(Math.random() * WORDS[selId].length) | 0], (tier === 2 ? "big " : "mid ") + { cute: "pink bouncy", scary: "green shaky", cool: "red sharp" }[selId], rand(-12, 12));
  if (S.combo >= 5 && S.combo % 5 === 0){ popup(W() / 2, Hh() * .3, `${S.combo} COMBO!`, "combo"); SFX.combo(S.combo); }
  comboUI(S.combo); hint();
  if (S.score >= goalScore()) endGame("goal");                       // 목표 점수 → 자동 폭발
}
// 세기 단계: LIGHT < .8 ≤ MEDIUM < 1.0 ≤ STRONG
const tierOf = p => p >= 1 ? 2 : p >= .8 ? 1 : 0;
const fragGeo = () => new T.BoxGeometry(rand(.03, .07), rand(.008, .02), rand(.04, .1));
const fragMats = [M.metal(0xC9CCD2, { roughness: .18 }), M.metal(0x8E9299, { roughness: .3 }), M.plastic(0xE2443B)];
function impact(point, n, dir, p){
  const id = selId, tier = tierOf(p), k = 1 + Math.min(S.combo, 30) * .03;
  const c = (a) => Math.round(a * [.55, 1, 1.7][tier] * k);              // 세기 · 콤보에 따라 양이 달라짐
  const away = n.clone().multiplyScalar(.65).add(dir.clone().negate().multiplyScalar(.35)).normalize();
  const jitter = () => new T.Vector3(rand(-1, 1), rand(-.6, 1), rand(-.4, .6));
  if (id === "cute"){
    // CUTE: 파스텔 · 민트 · 핑크 입자, 하트와 별, 말랑한 퍼프
    dots.burst(point, c(26), { color: [0xFFB7CF, 0xFF8FB0, 0xBFEBD9, 0x9FE3C8, 0xFFF0A0, 0xffffff], min: .8, max: 2.2 + tier * 1.2, g: 3.2, life: .9 + tier * .25, dir: away, spread: .85 });
    spawnSprite("glow", point.clone().addScaledVector(n, .04), { color: [0xFFE4EE, 0xD9FFF0, 0xFFF6C8][S.hits % 3], s0: .15, s1: .45 + tier * .3, life: .3, op: .85 });
    for (let i = 0; i < c(4); i++) spawnSprite(i % 2 ? "heart" : "star", point, { color: [0xFF7FA2, 0xBFEBD9, 0xFFE27A, 0xFFB7CF, 0xC9A8F0][(i + S.hits) % 5], v: away.clone().multiplyScalar(rand(1.4, 2.6 + tier)).add(jitter()), g: 3.2, s0: .06, s1: rand(.14, .22) + tier * .05, life: rand(.8, 1.2), spin: rand(-5, 5), drag: .8 });
    shockwave(point, n, .2 + tier * .14, [0xFFB7CF, 0xBFEBD9, 0xFFF0A0][S.hits % 3], .4, .85);
    if (tier === 2){ setTimeout(() => shockwave(point, n, .55, 0xffffff, .45, .7), 70); for (let i = 0; i < 8; i++) spawnSprite("star", point, { color: 0xFFF6C8, v: new T.Vector3(Math.cos(i / 8 * 6.28), Math.sin(i / 8 * 6.28), .4).multiplyScalar(3), g: 0, s0: .05, s1: .12, life: .5, spin: 6, drag: 3 }); }
  } else if (id === "scary"){
    // SCARY: 검은 연기, 초록 에너지 스파크, 빨강 · 보라 섬광, 어두운 에너지 버스트
    for (let i = 0; i < c(3); i++) spawnSprite("smoke", point.clone().addScaledVector(away, .08), { color: [0x1A171D, 0x2A2430, 0x0E0C10][i % 3], v: away.clone().multiplyScalar(rand(.5, 1.4)).add(new T.Vector3(rand(-.4, .4), rand(.2, .9), 0)), g: -.45, s0: .25, s1: rand(.7, 1.2) + tier * .4, life: rand(1, 1.6), op: .88, spin: rand(-1, 1), drag: 1.6 });
    sparks.burst(point, c(30), { color: [0x9CFF3D, 0x6DFF2A, 0xD4FF4A], min: 1.4, max: 3.5 + tier * 1.8, g: 2, life: .55 + tier * .15, dir: away, spread: .75 });
    dots.burst(point, c(16), { color: [0x0B090D, 0x2B2331, 0x3B2F45], min: .8, max: 2.6, g: 5, life: .8, dir: away, spread: .7 });
    spawnSprite("burst", point.clone().addScaledVector(n, .05), { color: [0x7A2BB8, 0xC0201E][S.hits % 2], add: true, s0: .25, s1: .6 + tier * .45, life: .26, op: .9, spin: 2 });
    shockwave(point, n, .24 + tier * .16, 0x3B1D4D, .38, .95);
    if (tier >= 1) setTimeout(() => shockwave(point, n, .38 + tier * .2, 0x9CFF3D, .42, .7, true), 50);
    if (tier === 2){ spawnSprite("burst", point.clone().addScaledVector(n, .06), { color: 0x0B090D, s0: .3, s1: 1.2, life: .35, op: .95, spin: -3 }); flash("#7A1030", .22); }
  } else {
    // COOL: 빨강 · 주황 불꽃, 금속 파편, 밝은 섬광, 날카로운 충격파, 폭발 버스트
    sparks.burst(point, c(46), { color: [0xFF4A3A, 0xFF8A3D, 0xFFD27A, 0xFFFFFF], min: 2.5, max: 5.5 + tier * 3, g: 9, life: .45 + tier * .15, dir: away, spread: .7 });
    spawnSprite("glow", point.clone().addScaledVector(n, .05), { color: 0xFFFFFF, add: true, s0: .2, s1: .55 + tier * .45, life: .14, op: 1 });
    spawnSprite("burst", point.clone().addScaledVector(n, .06), { color: 0xFF5A2A, add: true, s0: .25, s1: .6 + tier * .6, life: .24, op: .95, spin: 4 });
    shockwave(point, n, .2 + tier * .12, 0xFFFFFF, .22, 1, true);
    setTimeout(() => shockwave(point, n, .3 + tier * .22, 0xFF4A3A, .3, .9, true), 40);
    for (let i = 0; i < [1, 3, 6][tier]; i++){ const m = new T.Mesh(fragGeo(), fragMats[i % 3]); m.position.copy(point).addScaledVector(n, .05); m.castShadow = true; m.userData.r = .03;
      bodies.add(m, away.clone().multiplyScalar(rand(2, 4 + tier * 1.5)).add(jitter()), new T.Vector3(rand(-20, 20), rand(-20, 20), rand(-20, 20)), { life: 1.6, rest: .4 }); }
    if (tier === 2) flash("#FFB070", .28);
  }
  kick([.08, .2, .42][tier] + Math.min(S.combo, 20) * .01);
  SFX.hit(id, p);
  if (S.combo >= 10 && S.combo % 10 === 0) flash(id === "cute" ? "#FFD6E4" : id === "scary" ? "#9CFF3D" : "#FF4A3A", .25);
}

/* ---------- NORMAL MODE: 마우스 클릭 · 휘두르기 ---------- */
const ptr = { x: 0, y: 0, down: false, hist: [], last: 0 };
const glovePos = new T.Vector3(), vOff = new T.Vector3();
function xy(e){ const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
stage.addEventListener("pointermove", e => {
  const [x, y] = xy(e); ptr.x = x; ptr.y = y; const now = performance.now(); ptr.hist.push([x, y, now]); ptr.hist = ptr.hist.filter(h => now - h[2] < 90);
  if (fighting() && S.mode === "normal"){ stage.style.cursor = pickBag(x, y) ? "none" : "default"; if (ptr.down) flick(); }
  else if (S.phase === "select"){ const h = Kit.pick(cam, x, y, W(), Hh(), Bags.ORDER.map(id => rigs[id].body), false); stage.style.cursor = h ? "pointer" : "default"; }
  else stage.style.cursor = "default";
});
stage.addEventListener("pointerdown", e => {
  if (e.target.closest("button, a, .card, .cam-prev")) return;
  const [x, y] = xy(e); ptr.x = x; ptr.y = y; ptr.down = true; ptr.hist = [[x, y, performance.now()]]; SFX.unlock();
  if (S.phase === "select"){ const h = Kit.pick(cam, x, y, W(), Hh(), Bags.ORDER.map(id => rigs[id].body), false); if (h) choose(Bags.ORDER.find(id => rigs[id].body === h.object)); return; }
  if (!fighting() || S.mode !== "normal") return;
  click(x, y, rand(.62, .74), null);
});
addEventListener("pointerup", () => ptr.down = false);
function click(x, y, power, dir2){
  const now = performance.now(); if (now - ptr.last < 95) return; ptr.last = now;
  const h = pickBag(x, y);
  const g = gloves.R, u = g.userData; u.punchT = 0;
  if (!h){ const r = Kit.rayAt(cam, x, y, W(), Hh()); u.to.copy(r.origin).addScaledVector(r.direction, 4.2); SFX.swing(); if (S.combo > 2) popup(x, y - 20, "MISS", ""); S.combo = 0; comboUI(0); return; }
  punch(h, dir2, power, g);
}
function flick(){
  const h = ptr.hist; if (h.length < 2) return;
  const a = h[0], b = h[h.length - 1], dt = Math.max(.016, (b[2] - a[2]) / 1000), vx = (b[0] - a[0]) / dt, vy = (b[1] - a[1]) / dt, sp = Math.hypot(vx, vy);
  if (sp < 1000) return;
  click(b[0], b[1], clamp(sp / 3000, .7, 1.2), [vx / sp, vy / sp]); ptr.hist = [];
}

/* ---------- WEBCAM MODE: 손 추적 → 펀치 판정 ----------
   · 앞으로 뻗는 펀치: 손의 크기(카메라와의 거리)가 짧은 시간에 커지면 인식
   · 옆으로 휘두르는 훅: 손이 화면에서 빠르게 이동하면 인식
   · 손마다 쿨다운 0.28초 */
const handHist = {};
let handsOverride = null; // 테스트용
function handsNow(){ return handsOverride || (HandTrack.fresh() ? HandTrack.state.list : []); }
function webcamInput(now){
  const list = handsNow(), seen = {};
  list.forEach((h, i) => {
    const side = h.id === "Left" ? "L" : h.id === "Right" ? "R" : (h.palm.x < .5 ? "L" : "R");
    if (seen[side]) return; seen[side] = 1;
    const st = handHist[side] ||= { hist: [], last: 0 };
    st.hist.push({ t: now, x: h.palm.x, y: h.palm.y, s: h.size }); st.hist = st.hist.filter(p => now - p.t < 260);
    const g = gloves[side], u = g.userData; u.sx = h.palm.x * W(); u.sy = h.palm.y * Hh(); u.seen = now; u.fist = h.fist;
    if (!fighting()) return;
    const cur = st.hist[st.hist.length - 1], old = st.hist.find(p => now - p.t <= 170) || st.hist[0];
    const dt = Math.max(.04, (cur.t - old.t) / 1000);
    const growth = cur.s / Math.max(.01, old.s), aspect = W() / Hh();
    const dx = (cur.x - old.x) * aspect, dy = cur.y - old.y, speed = Math.hypot(dx, dy) / dt;
    const forward = growth > 1.2 && dt < .22, hook = speed > 1.9;
    if ((forward || hook) && now - st.last > 280){
      st.last = now; st.hist = [cur];
      const power = clamp(Math.max((growth - 1) * 2.4, speed / 2.6), .55, 1.25) * (h.fist ? 1.1 : 1);
      const hit = pickNear(u.sx, u.sy);
      punch(hit, hook && !forward ? [dx / (Math.hypot(dx, dy) || 1), dy / (Math.hypot(dx, dy) || 1)] : null, power, g);
    }
  });
}
function drawPreview(){
  const c = camDraw, x = c.getContext("2d"), w = c.clientWidth, h = c.clientHeight;
  if (c.width !== w * 2){ c.width = w * 2; c.height = h * 2; }
  x.setTransform(2, 0, 0, 2, 0, 0); x.clearRect(0, 0, w, h);
  // object-fit: cover 보정 (4:3 영상 기준)
  const vw = camVideo.videoWidth || 640, vh = camVideo.videoHeight || 480, s = Math.max(w / vw, h / vh), ox = (vw * s - w) / 2, oy = (vh * s - h) / 2;
  const P = p => [p.x * vw * s - ox, p.y * vh * s - oy];
  const lines = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 10, 11, 12], [9, 13, 14, 15, 16], [13, 17, 18, 19, 20], [0, 17]];
  handsNow().forEach(hd => {
    x.strokeStyle = "#BDF162"; x.lineWidth = 2; lines.forEach(l => { x.beginPath(); l.forEach((k, i) => { const [px, py] = P(hd.lm[k]); i ? x.lineTo(px, py) : x.moveTo(px, py); }); x.stroke(); });
    x.fillStyle = "#F2F0E8"; hd.lm.forEach(p => { const [px, py] = P(p); x.beginPath(); x.arc(px, py, 2.2, 0, 7); x.fill(); });
  });
  const st = HandTrack.state.status;
  const n = handsNow().length, msg = st === "failed" ? "손 인식 불러오기 실패" : st !== "ready" ? "준비 중…" : n ? `손 ${n}개 인식` : "손을 보여 주세요";
  if (camSt.textContent !== msg) camSt.textContent = msg;
}
const GLOVE_PHASES = ["count", "play", "paused"];
function gloveVis(){ if (S.mode !== "webcam" || !GLOVE_PHASES.includes(S.phase)) gloves.L.visible = false; if (!GLOVE_PHASES.includes(S.phase)) gloves.R.visible = false; }
function stepGloves(dt, now){
  const playing = GLOVE_PHASES.includes(S.phase);
  Object.entries(gloves).forEach(([side, g]) => {
    const u = g.userData;
    let sx, sy, vis;
    if (S.mode === "webcam"){ vis = playing && now - u.seen < 500; sx = u.sx; sy = u.sy; }
    else { vis = playing && side === "R" && u.punchT < .34; sx = ptr.x; sy = ptr.y; } // 마우스: 펀치하는 순간에만 글러브가 날아옴
    g.visible = !!vis; if (!vis) return;
    const r = Kit.rayAt(cam, sx, sy, W(), Hh());
    const rest = r.origin.clone().addScaledVector(r.direction, S.mode === "webcam" ? 2.6 : 3); if (S.mode !== "webcam") rest.add(vOff.set(.32, -.28, 0)); // 커서를 가리지 않게 오른쪽 아래
    u.punchT += dt; const pt = u.punchT, k = pt < .07 ? pt / .07 : pt < .3 ? 1 - (pt - .07) / .23 : 0;
    glovePos.copy(rest).lerp(u.to, k * k * (3 - 2 * k));
    g.position.lerp(glovePos, pt < .3 ? .6 : .3);
    g.lookAt(g.position.clone().add(r.direction)); g.rotateY(side === "R" ? -.45 : .45); g.rotateX(.35); g.rotateZ(side === "R" ? -.35 : .35); // 옆모습이 보이게 비스듬히
  });
}

/* ---------- 파괴 연출 (디자인마다 다름) ---------- */
function clearDebris(){ debris.forEach(m => { m.parent && m.parent.remove(m); }); debris = []; bodies.clear(); }
/* 폭발 순서: ① 짧은 진동 → ② 내부 충격으로 팽창 · 흔들림 → ③ 표면이 갈라지고 찢어짐 → ④ 조각으로 분리되어 바깥으로 튐
   → ⑤ 중력으로 떨어짐 → ⑥ 잔여 파티클이 사라짐 → ⑦ 설문으로 부드럽게 전환 */
const LEAK = { cute: [0xFFFFFF, 0xFFE4EE, 0xBFEBD9], scary: [0x1A171D, 0x9CFF3D, 0x3B2F45], cool: [0xFFD27A, 0xFF8A3D, 0xFFFFFF] };
function destroy(){
  if (S.phase === "destroy") return;
  S.phase = "destroy"; S.destroyT = 0; S.ripT = 0; comboUI(0);
  SFX.squeak && SFX.squeak();
  setTimeout(() => { if (S.phase === "destroy") explode(); }, 1250);
}
// ③ 표면이 갈라지는 단계: 매 프레임 조금씩 균열 · 찢어짐을 그리고 틈에서 파티클이 새어 나옴
function buildUp(dt){
  const r = rig(), q = S.destroyT;
  const vib = q < .35 ? (.35 - q) * .1 + .02 : .02 + (q - .35) * .07;               // ① 진동 → ② 점점 거세짐
  const swell = q < .35 ? 0 : ease(Math.min(1, (q - .35) / .9)) * .16;                // ② 부풀어 오름
  r.bag.scale.set(1 + swell + Math.sin(q * 50) * .012, 1 + swell * .7, 1 + swell + Math.cos(q * 47) * .012);
  r.bag.position.set(rand(-vib, vib), rand(-vib, vib) * .4, rand(-vib, vib) * .6);
  S.ripT -= dt;
  if (q > .35 && S.ripT <= 0){ S.ripT = .08; r.damage({ x: rand(.25, .75), y: rand(.2, .8) }, 1.2, true);
    const c = r.bag.getWorldPosition(new T.Vector3()), p = c.clone().add(new T.Vector3(rand(-.4, .4), rand(-.8, .8), .42));
    dots.burst(p, 10, { color: LEAK[selId], min: .5, max: 2, g: selId === "cool" ? 8 : 2, life: .7, dir: new T.Vector3(rand(-.5, .5), .2, 1).normalize(), spread: .6 });
    if (selId === "cool") sparks.burst(p, 14, { color: LEAK.cool, min: 2, max: 5, g: 9, life: .4 });
    if (selId === "scary" && Math.random() < .5) spawnSprite("smoke", p, { color: 0x16131A, v: new T.Vector3(rand(-.3, .3), .8, .3), g: -.3, s0: .2, s1: .8, life: 1, op: .8 }); }
  kick(dt * 1.2);
}
function explode(){
  const r = rig(), center = r.bag.getWorldPosition(new T.Vector3()), id = selId;
  r.bag.scale.set(1, 1, 1); r.bag.position.set(0, 0, 0); r.body.updateWorldMatrix(true, false);
  const pieces = r.shatter();                                         // 실제 표면 그래픽을 입은 곡면 조각들
  r.hide(); r.chains.forEach(ch => ch.visible = true);
  // ④ 조각: CUTE는 통통 튀고, SCARY는 무겁게 찢겨 떨어지고, COOL은 빠르고 날카롭게
  const spd = { cute: [3, 6], scary: [2.5, 5.5], cool: [5, 10] }[id], bounce = { cute: .55, scary: .15, cool: .35 }[id];
  pieces.forEach(m => { const out = m.position.clone().sub(center); out.y *= .6; out.z += .35; out.normalize();
    bodies.add(m, out.multiplyScalar(rand(...spd)).add(new T.Vector3(0, rand(2, 4.5), rand(1, 3))), new T.Vector3(rand(-9, 9), rand(-9, 9), rand(-9, 9)).multiplyScalar(id === "cool" ? 1.5 : 1), { life: 9, rest: bounce }); });
  r.thv.set(rand(-1, 1), rand(-1.5, 1.5));
  if (id === "cute"){
    // 하트 · 별 · 솜털 · 파스텔 입자 — 부드럽고 통통 튀는 폭발
    const fluff = new T.MeshStandardMaterial({ color: 0xFFFFFF, roughness: 1 });
    for (let i = 0; i < 40; i++){ const m = new T.Mesh(new T.IcosahedronGeometry(rand(.05, .12), 1), fluff); m.position.copy(center).add(new T.Vector3(rand(-.3, .3), rand(-.6, .6), rand(-.2, .3))); m.castShadow = true; m.userData.r = .08;
      bodies.add(m, new T.Vector3(rand(-3.5, 3.5), rand(2, 6.5), rand(-1, 4.5)), new T.Vector3(rand(-6, 6), rand(-6, 6), rand(-6, 6)), { life: 9, rest: .6 }); }
    dots.burst(center, 700, { color: [0xFFB7CF, 0xBFEBD9, 0xFFF0A0, 0xC9A8F0, 0xB8E6FF, 0xffffff], min: 2, max: 8, g: 3.5, life: 2.2 });
    for (let i = 0; i < 40; i++) spawnSprite(i % 2 ? "heart" : "star", center, { color: [0xFF7FA2, 0xFFE27A, 0xB8E6FF, 0xC9A8F0, 0xffffff][i % 5], v: new T.Vector3(rand(-5, 5), rand(1, 7), rand(-2, 5)), g: 2.5, s0: .1, s1: rand(.2, .36), life: rand(1.6, 2.4), spin: rand(-5, 5), drag: .7 });
    for (let i = 0; i < 8; i++) spawnSprite("smoke", center, { color: [0xFFE4EE, 0xD9FFF0, 0xFFF6C8][i % 3], v: new T.Vector3(rand(-1.5, 1.5), rand(0, 1.5), rand(0, 1.5)), g: -.2, s0: .5, s1: rand(1.6, 2.4), life: 1.4, op: .8, drag: 1.4 });
    [0, 120, 240].forEach((d, i) => setTimeout(() => shockwave(center, new T.Vector3(0, 0, 1), 2.2 + i, [0xFFB7CF, 0xBFEBD9, 0xFFF0A0][i], 1, .9), d));
    flash("#FFE4EE", .4); SFX.balloon && SFX.balloon(1.4); SFX.hit("cute", 1.3); popup(W() / 2, Hh() * .35, "BYE BYE!", "big pink bouncy", -6);
  } else if (id === "scary"){
    // 어두운 연기 · 검은 파편 · 붉고 초록빛 에너지 — 찢어지며 부서지는 강한 연출
    for (let i = 0; i < 30; i++) spawnSprite("smoke", center.clone().add(new T.Vector3(rand(-.4, .4), rand(-.8, .8), rand(-.2, .4))), { color: [0x16131A, 0x241F2A, 0x0C0A0E, 0x2E3A26][i % 4], v: new T.Vector3(rand(-2.5, 2.5), rand(0, 2.6), rand(-1, 2.5)), g: -.35, s0: .4, s1: rand(1.6, 3), life: rand(2, 3), op: .9, spin: rand(-.8, .8), drag: 1 });
    for (let i = 0; i < 22; i++){ const s = rand(.04, .1), m = new T.Mesh(new T.TetrahedronGeometry(s), new T.MeshStandardMaterial({ color: 0x0E0B10, roughness: .6 })); m.position.copy(center).add(new T.Vector3(rand(-.3, .3), rand(-.6, .6), .2)); m.castShadow = true; m.userData.r = s;
      bodies.add(m, new T.Vector3(rand(-5, 5), rand(1, 6), rand(0, 5)), new T.Vector3(rand(-12, 12), rand(-12, 12), rand(-12, 12)), { life: 9, rest: .15 }); }
    sparks.burst(center, 260, { color: [0x9CFF3D, 0xD4FF4A], min: 2, max: 7, g: 2, life: 1.6 });
    sparks.burst(center, 200, { color: [0xFF3A2A, 0xC0201E], min: 2, max: 6, g: 2, life: 1.4 });
    spawnSprite("burst", center, { color: 0x7A1030, add: true, s0: .6, s1: 3.6, life: .45, op: 1, spin: 2 });
    for (let i = 0; i < 4; i++) setTimeout(() => shockwave(center, new T.Vector3(0, 0, 1), 2 + i * .9, i % 2 ? 0x9CFF3D : 0x3B1D4D, 1.1, .9, !!(i % 2)), i * 110);
    flash("#000000", .55); flash("#9CFF3D", .18); SFX.shatter && SFX.shatter(false); SFX.hit("scary", 1.3); popup(W() / 2, Hh() * .35, "GONE!", "big green shaky", 5);
  } else {
    // 금속 파편 · 스파크 · 날카로운 조각 — 빠르고 깔끔한 기계적 폭발
    sparks.burst(center, 1400, { color: [0xFFD27A, 0xFF8A3D, 0xFFFFFF, 0xFF4A3A, 0xFFE9B0], min: 4, max: 14, g: 8, life: 1.4 });
    spawnSprite("glow", center, { color: 0xFF5A2A, add: true, s0: .5, s1: 5, life: .45, op: 1 });
    spawnSprite("glow", center, { color: 0xFFFFFF, add: true, s0: .3, s1: 2.6, life: .25, op: 1 });
    const metal = M.metal(0xC9CCD2, { roughness: .2 }), redm = M.plastic(0xE2443B);
    for (let i = 0; i < 32; i++){ const s = rand(.05, .13), m = new T.Mesh(new T.BoxGeometry(s, s * rand(.15, .4), s * rand(.6, 1.6)), i % 4 ? metal : redm); m.position.copy(center).add(new T.Vector3(rand(-.3, .3), rand(-.7, .7), rand(-.2, .3))); m.castShadow = true; m.userData.r = s * .5;
      bodies.add(m, new T.Vector3(rand(-7, 7), rand(2, 8), rand(-1, 7)), new T.Vector3(rand(-16, 16), rand(-16, 16), rand(-16, 16)), { life: 9, rest: .4 }); }
    for (let i = 0; i < 3; i++) setTimeout(() => shockwave(center, new T.Vector3(0, 0, 1), 2.4 + i * 1.1, i ? 0xFF4A3A : 0xFFFFFF, .6, 1, true), i * 70);
    flash("#FFB070", .5); SFX.shatter && SFX.shatter(true); SFX.hit("cool", 1.3); popup(W() / 2, Hh() * .35, "DESTROYED!", "big red sharp", -4);
  }
  SFX.punch(1.3); kick(1.4);
  // ⑥ 파편이 떨어지고 입자가 잦아든 뒤 → ⑦ 설문으로 부드럽게
  setTimeout(() => { if (S.phase === "destroy"){ $("#veil").classList.add("soft"); } }, 2300);
  setTimeout(() => { if (S.phase === "destroy"){ $("#veil").classList.remove("soft"); survey(); } }, 2900);
}
// 파티클 · 충격파 · 스프라이트를 모두 비움 (새 게임 · 화면 전환 시)
function clearFx(){
  [dust, dots, sparks].forEach(s => { s.life.fill(0); for (let i = 0; i < s.n; i++) s.p[i * 3 + 1] = -999; s.pts.geometry.attributes.position.needsUpdate = true; });
  sprites.forEach(s => s.visible = false); rings.forEach(m => m.visible = false); $("#veil").classList.remove("on", "soft");
}

/* ---------- 루프 ---------- */
let last = performance.now();
function frame(now){
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  const frozen = S.phase === "paused";
  if (!frozen){
    S.clock += dt;
    if (fighting() && S.clock - S.lastHit > .9 && S.combo){ S.combo = 0; comboUI(0); }   // 시간 제한 없음 — 콤보만 시간으로 끊김
    // 손상 후반: 찢어진 틈에서 솜 · 연기 · 스파크가 조금씩 새어 나옴
    if (S.phase === "play" && rig().level > .6 && rig().tears.length){ S.leakT -= dt; if (S.leakT <= 0){ const r = rig(); S.leakT = .5 - (r.level - .6) * .7;
      const p = r.body.localToWorld(r.tears[(Math.random() * r.tears.length) | 0].clone());
      if (selId === "cool") sparks.burst(p, 6, { color: LEAK.cool, min: 1, max: 2.5, g: 9, life: .4 });
      else if (selId === "scary") spawnSprite("smoke", p, { color: 0x16131A, v: new T.Vector3(rand(-.2, .2), .5, .2), g: -.2, s0: .1, s1: .45, life: 1.1, op: .7 });
      else dots.burst(p, 4, { color: LEAK.cute, min: .2, max: .6, g: 1.2, life: 1.2 }); } }
    Bags.ORDER.forEach(id => { const r = rigs[id]; if (!r.root.visible) return;
      // 선택 화면 · 메인 화면: 살짝 흔들리며 대기
      if (S.phase === "main" || S.phase === "select"){ r.idleT += dt; r.thv.y += Math.sin(r.idleT * .9) * .012 * (id === focusId() ? 1.6 : 1); }
      r.step(dt, S.clock); });
    if (S.phase === "destroy"){ const r = rig(); if (!r.broken){ S.destroyT += dt; buildUp(dt); } }
    else rig().bag.position.set(0, 0, 0);
  }
  if (S.mode === "webcam" && HandTrack.on){ HandTrack.tick(now); webcamInput(now); if (camPreviewOn) drawPreview(); }
  stepGloves(frozen ? 0 : dt, now);
  // 스포트라이트: 선택한 샌드백을 강조
  Bags.ORDER.forEach(id => { const on = S.phase !== "select" || id === selId; spots[id].k = lerp(spots[id].k, on ? 1 : .35, .1); spots[id].sp.intensity = 120 * spots[id].k; spots[id].cone.material.opacity = .09 * spots[id].k; });
  // 효과
  const fdt = frozen ? 0 : dt;
  dust.step(fdt, .02); dots.step(fdt, .02); sparks.step(fdt, .02); motes.step(fdt * .15); stepSprites(fdt); stepRings(fdt); bodies.step(fdt);
  // 카메라 (세로 화면 선택 화면에서는 멀리서 보므로 안개를 뒤로)
  camTarget(); scene.fog.far = Math.max(26, camPos.z + 14); scene.fog.near = Math.max(11, camPos.z + 2);
  const ck = 1 - Math.exp(-dt * 3.2); camPos.lerp(camPosT, ck); camLook.lerp(camLookT, ck);
  shakeK = Math.max(0, shakeK - dt * 2.4); const sh = shakeK * shakeK * .09;
  cam.position.set(camPos.x + rand(-sh, sh), camPos.y + rand(-sh, sh), camPos.z + rand(-sh, sh) * .4); cam.lookAt(camLook);
  // 선택 화면 라벨 위치
  if (S.phase === "select"){ Bags.ORDER.forEach(id => { const el = labelsEl.querySelector(`[data-bag="${id}"]`); const [lx, ly] = Kit.toScreen(new T.Vector3(SLOTS[id], .05, 0), cam, W(), Hh()); el.style.left = lx + "px"; el.style.top = Math.min(Hh() - 150, ly + 6) + "px"; }); }
  hud();
  renderer.render(scene, cam);
}
camTarget(); camPos.copy(camPosT); camLook.copy(camLookT);
visibleRigs();
// OkDanDan으로 그린 표면 글자를 위해 폰트를 기다렸다가 다시 칠함
(document.fonts ? Promise.all([document.fonts.load("80px OkDanDan"), document.fonts.load("600 22px Pretendard")]) : Promise.resolve()).then(() => Bags.ORDER.forEach(id => rigs[id].paint())).catch(() => {});
requestAnimationFrame(frame);
window.BAG = { S, rigs, setHands: l => handsOverride = l, feed: (l, t) => { handsOverride = l; webcamInput(t); }, punchAt: (x, y, p = .8) => click(x, y, p, null), CONFIG, win: () => { S.score = goalScore(); endGame("goal"); }, stop: () => endGame("stop") }; // 테스트 · 디버그용
})();
