/* SUNPLEWE — 3D 캐릭터 (Three.js · GLB). 로드 실패 시 코드로 만든 캐릭터로 대체 */
let THREE;
try {
  THREE = await import('three');
} catch (err) {
  document.documentElement.classList.add('no-3d');
  throw err;
}

const pointer = { x: innerWidth / 2, y: innerHeight / 2 };
window.addEventListener('pointermove', e => { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (k, dt) => 1 - Math.exp(-dt * k);

/* =========================================================
   공통 재질 · 지오메트리
   ========================================================= */
function clayTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    const v = 110 + Math.random() * 40 | 0;
    g.fillStyle = `rgba(${v},${v},${v},${0.18 + Math.random() * 0.25})`;
    g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, 0.6 + Math.random() * 2.4, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3);
  return t;
}
const BUMP = clayTexture();

/* 인스턴스별 재질 등록 (기록 없는 날 회색 처리를 위해 원래 색을 보관) */
function makeKit() {
  const mats = [];
  const reg = m => {
    m.userData.base = m.color.clone();
    const l = m.color.r * 0.3 + m.color.g * 0.59 + m.color.b * 0.11;
    m.userData.gray = new THREE.Color(l * 0.72 + 0.24, l * 0.72 + 0.24, l * 0.72 + 0.25);
    mats.push(m); return m;
  };
  return {
    mats,
    clay: (hex, o = {}) => reg(new THREE.MeshPhysicalMaterial({
      color: hex, roughness: 0.62, metalness: 0, sheen: 0.8, sheenRoughness: 0.55, sheenColor: new THREE.Color('#ffffff'),
      clearcoat: 0.06, clearcoatRoughness: 0.6, bumpMap: BUMP, bumpScale: 0.35, ...o
    })),
    gloss: hex => reg(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.2, metalness: 0 })),
    basic: (hex, o = {}) => reg(new THREE.MeshBasicMaterial({ color: hex, ...o }))
  };
}

const SKIN = '#F7DCCB';
const sphere = (r, w = 32, h = 24) => new THREE.SphereGeometry(r, w, h);
const mesh = (geo, mat, pos, scale, rot) => {
  const m = new THREE.Mesh(geo, mat);
  if (pos) m.position.set(...pos);
  if (scale) Array.isArray(scale) ? m.scale.set(...scale) : m.scale.setScalar(scale);
  if (rot) m.rotation.set(...rot);
  return m;
};
const capsuleH = (r, len, mat, tilt = 0) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 14), mat); m.rotation.z = Math.PI / 2 + tilt; return m; };
const group = (...kids) => { const g = new THREE.Group(); kids.forEach(k => g.add(k)); return g; };

/* 달걀형 몸통 */
function eggGeo({ sx, sy, sz, wid, flat = 0.84 }) {
  const g = new THREE.SphereGeometry(1, 80, 64), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const w = 1 + wid * Math.max(0, -y);
    x *= sx * w; z *= sz * w; y *= sy;
    if (y < -flat * sy) y = -flat * sy + (y + flat * sy) * 0.35;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}
/* 몸통 표면 위에 얼굴 요소를 붙이는 도우미 */
function surface({ sx, sy, sz, wid }) {
  const surf = (x, y) => {
    const y0 = y / sy, w = 1 + wid * Math.max(0, -y0);
    const zz = 1 - y0 * y0 - (x / (sx * w)) ** 2;
    return V3(x, y, Math.sqrt(Math.max(zz, 0.0001)) * sz * w);
  };
  const place = (obj, x, y, lift, parent) => {
    const holder = new THREE.Group(), pt = surf(x, y);
    const n = V3(pt.x / (sx * sx), pt.y / (sy * sy), pt.z / (sz * sz)).normalize();
    holder.position.copy(pt).addScaledVector(n, lift);
    holder.lookAt(holder.position.clone().add(n));
    holder.add(obj); parent.add(holder);
    return holder;
  };
  return { surf, place };
}
/* 끝으로 갈수록 가늘어지는 소용돌이 튜브 (xy 평면) */
function spiralGeo({ r0 = 0.4, turns = 1.35, shrink = 0.78, rise = 0.22, rad = [0.25, 0.1] } = {}) {
  const pts = [];
  for (let i = 0; i <= 80; i++) {
    const t = i / 80, a = Math.PI * 0.5 - t * Math.PI * 2 * turns, r = r0 * (1 - shrink * t);
    pts.push(V3(-r * Math.cos(a), r * Math.sin(a), t * rise));
  }
  const curve = new THREE.CatmullRomCurve3(pts), TS = 120, RS = 18;
  const g = new THREE.TubeGeometry(curve, TS, 1, RS, false), pos = g.attributes.position;
  for (let i = 0; i <= TS; i++) {
    const c = curve.getPointAt(i / TS), r = lerp(rad[0], rad[1], Math.pow(i / TS, 0.8));
    for (let j = 0; j <= RS; j++) {
      const k = i * (RS + 1) + j;
      const v = V3(pos.getX(k), pos.getY(k), pos.getZ(k)).sub(c).multiplyScalar(r).add(c);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  return { geo: g, start: curve.getPointAt(0), end: curve.getPointAt(1), rad };
}
function spiral(mat, opt) {
  const s = spiralGeo(opt);
  return group(new THREE.Mesh(s.geo, mat), mesh(sphere(s.rad[0], 20, 16), mat, s.start.toArray()), mesh(sphere(s.rad[1], 14, 10), mat, s.end.toArray()));
}
function starShape(R = 0.125, r = 0.055) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R; i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(Math.cos(a) * q, Math.sin(a) * q); }
  return s;
}
const starMesh = (mat, R, r) => new THREE.Mesh(new THREE.ExtrudeGeometry(starShape(R, r), { depth: 0.03, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.018, bevelSegments: 3 }), mat);
const marks = mat => group(...[-1, 1].map(s => mesh(new THREE.CapsuleGeometry(0.024, 0.07, 4, 10), mat, [s * 0.055, 0, 0])));
function feet(parent, mat, list) {
  return list.map(([x, y, z, s = 1]) => { const f = mesh(sphere(0.3), mat, [x, y, z], [1.15 * s, 0.56 * s, 1.35 * s]); parent.add(f); return f; });
}
function base(kit, opt) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  body.add(new THREE.Mesh(eggGeo(opt), kit.clay(opt.skin || SKIN)));
  const stress = new THREE.Group(), relax = new THREE.Group(); body.add(stress, relax);
  return { root, body, stress, relax, S: surface(opt) };
}
const ease = (o, key, target, k, dt) => { o[key] = lerp(o[key], target, damp(k, dt)); };

/* =========================================================
   팡치 — 화가 쌓이면 가시가 돋는 친구 (분노표출형)
   ========================================================= */
function buildPunchy() {
  const kit = makeKit();
  const opt = { sx: 0.95, sy: 1.02, sz: 0.9, wid: 0.12 };
  const b = base(kit, opt), { S } = b;
  const coral = kit.clay('#EE5B40'), ink = kit.gloss('#22202A'), white = kit.clay('#FFFFFF', { roughness: 0.3 }), cuff = kit.clay('#F6F1EE');
  // 머리를 덮는 산호색 후드 (얼굴은 크림색 타원으로 드러남)
  b.body.add(mesh(sphere(1, 64, 48), coral, [0, 0.42, -0.1], [1.07, 0.84, 0.74]));
  S.place(marks(ink), 0, 0.4, 0.01, b.body);
  feet(b.body, coral, [[-0.44, -0.87, 0.3], [0.44, -0.87, 0.3]]);
  // ── 100% : 뾰족 가시 · 동그란 눈 · 권투 글러브
  const spikeGeo = new THREE.LatheGeometry([[0, -0.1], [0.26, 0], [0.22, 0.2], [0.14, 0.42], [0.06, 0.6], [0.015, 0.68], [0, 0.69]].map(([x, y]) => new THREE.Vector2(x, y)), 20);
  const up = V3(0, 1, 0);
  for (let i = 0; i <= 12; i++) {
    const th = (-35 + i * 20.8) * Math.PI / 180, dir = V3(Math.cos(th), Math.sin(th), 0);
    const m = new THREE.Mesh(spikeGeo, coral);
    m.quaternion.setFromUnitVectors(up, V3(dir.x, dir.y, -0.22).normalize());
    m.position.set(dir.x * 0.86, 0.3 + dir.y * 0.84, -0.3);
    m.scale.setScalar(i % 2 ? 1.15 : 0.95);
    b.stress.add(m);
  }
  const eyes = [-1, 1].map(s => {
    const ball = mesh(sphere(0.165, 28, 20), white, null, [1, 1, 0.75]);
    const pupil = mesh(sphere(0.07, 18, 14), ink, [0, 0.035, 0.11]);
    S.place(group(ball, pupil), s * 0.23, 0.14, 0.03, b.stress);
    return pupil;
  });
  const gloves = [-1, 1].map(s => {
    const g = group(
      mesh(sphere(0.34, 32, 24), coral, null, [1, 1.08, 1.1]),
      mesh(sphere(0.2, 20, 16), coral, [s * -0.2, 0.12, 0.12], [0.9, 0.7, 0.8]),   // 엄지
      mesh(sphere(1, 20, 14), cuff, [s * 0.16, -0.24, 0.02], [0.22, 0.13, 0.24])   // 흰 손목 밴드
    );
    g.position.set(s * 0.36, -0.4, 0.86); g.userData.s = s;
    b.stress.add(g); return g;
  });
  // ── 0% : 몽글몽글 갈기 · 감은 눈
  for (let i = 0; i <= 12; i++) {
    const th = (-35 + i * 20.8) * Math.PI / 180;
    b.relax.add(mesh(sphere(0.3, 24, 18), coral, [Math.cos(th) * 0.9, 0.3 + Math.sin(th) * 0.86, -0.2], [1, 1, 0.8]));
  }
  [-1, 1].forEach(s => S.place(capsuleH(0.03, 0.17, ink), s * 0.23, 0.12, 0.012, b.relax));

  return {
    ...b, mats: kit.mats,
    update(dt, t, form) {
      if (form === 'stress') {
        gloves.forEach(g => { g.position.z = 0.86 + Math.max(0, Math.sin(t * 6 + (g.userData.s > 0 ? Math.PI : 0))) * 0.16; });
        eyes.forEach(p => { p.position.x = Math.sin(t * 1.3) * 0.02; });
        return { y: Math.abs(Math.sin(t * 6)) * 0.03, rz: Math.sin(t * 3) * 0.04, rx: 0.02, sy: 1, look: 0.7 };
      }
      return { y: 0.04 + Math.sin(t * 1.4) * 0.05, rz: Math.sin(t * 0.8) * 0.03, rx: -0.03, sy: 1 + Math.sin(t * 1.4) * 0.02, look: 0.9 };
    }
  };
}

/* =========================================================
   코지 — 지치면 귀가 축 늘어지는 친구 (감각집중형)
   ========================================================= */
function buildCozy() {
  const kit = makeKit();
  const opt = { sx: 1.02, sy: 0.98, sz: 0.92, wid: 0.14 };
  const b = base(kit, opt), { S } = b;
  const lav = kit.clay('#C9A0E8'), lavD = kit.clay('#B68AE0'), ink = kit.gloss('#25202D'), skin = kit.clay(SKIN), pillowMat = kit.clay('#F7F4F6');
  b.body.add(mesh(sphere(1, 64, 48), lav, [0, 0.66, -0.14], [1.05, 0.42, 0.92]));  // 보라 후드
  S.place(marks(ink), 0, 0.4, 0.01, b.body);
  feet(b.body, lavD, [[-0.45, -0.86, 0.32], [0.45, -0.86, 0.32]]);
  const arms = [-1, 1].map(s => { const a = mesh(sphere(0.2, 24, 18), skin, [s * 0.6, -0.5, 0.95]); a.userData.s = s; b.body.add(a); return a; });
  // ── 100% : 축 처진 긴 귀 · 다크서클 · 베개
  [-1, 1].forEach(s => b.stress.add(mesh(sphere(1, 40, 30), lav, [s * 1.0, -0.06, -0.06], [0.36, 0.9, 0.28], [0, 0, s * 0.3])));
  const blush = kit.clay('#B98BE0');
  [-1, 1].forEach(s => {
    const lid = capsuleH(0.026, 0.18, ink, s * -0.14);
    const half = mesh(new THREE.CircleGeometry(0.085, 24, Math.PI, Math.PI), ink, [0, -0.005, 0.004]);
    const bag = mesh(new THREE.TorusGeometry(0.1, 0.036, 12, 28, Math.PI), blush, [0, -0.035, -0.01], null, [0, 0, Math.PI]);
    S.place(group(half, lid, bag), s * 0.31, 0.12, 0.012, b.stress);
  });
  const pillow = group(mesh(sphere(1, 40, 30), pillowMat, null, [0.64, 0.46, 0.2]),
    ...[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, y]) => mesh(sphere(0.12, 16, 12), pillowMat, [x * 0.52, y * 0.36, 0], [1, 1, 0.8])));
  pillow.position.set(-0.02, -0.5, 1.0); pillow.rotation.z = 0.1; pillow.scale.setScalar(0.88);
  b.stress.add(pillow);
  // ── 0% : 돌돌 말린 귀 · 감은 눈 · 별 머그컵
  [-1, 1].forEach(s => {
    const c = spiral(lav); c.scale.x = s; c.position.set(s * 0.92, 0.2, 0.16); c.rotation.y = s * 0.62; b.relax.add(c);
  });
  [-1, 1].forEach(s => S.place(capsuleH(0.042, 0.2, ink, s * 0.12), s * 0.33, 0.06, 0.012, b.relax));
  const mug = new THREE.Group();
  const cupOut = mesh(new THREE.CylinderGeometry(0.27, 0.25, 0.44, 36, 1, true), lav);
  const cupIn = mesh(new THREE.CylinderGeometry(0.25, 0.23, 0.42, 36, 1, true), lav);
  const cupInMat = lav.clone(); cupInMat.side = THREE.BackSide; cupInMat.userData = lav.userData; kit.mats.push(cupInMat); cupIn.material = cupInMat;
  mug.add(cupOut, cupIn,
    mesh(new THREE.CircleGeometry(0.25, 36), lav, [0, -0.22, 0], null, [Math.PI / 2, 0, 0]),
    mesh(new THREE.CircleGeometry(0.245, 36), kit.gloss('#C79A7B'), [0, 0.15, 0], null, [-Math.PI / 2, 0, 0]),
    mesh(new THREE.TorusGeometry(0.26, 0.022, 10, 40), lav, [0, 0.22, 0], null, [Math.PI / 2, 0, 0]),
    mesh(new THREE.TorusGeometry(0.11, 0.04, 12, 24, Math.PI * 1.3), lav, [0.28, 0, 0], null, [0, 0, -Math.PI * 0.65]));
  const star = starMesh(kit.clay('#FFF6EA')); star.position.set(0, -0.01, 0.255); mug.add(star);
  const steamMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false });
  const steam = [0, 1, 2].map(i => { const s = mesh(sphere(0.06 - i * 0.008, 12, 10), steamMat.clone()); mug.add(s); return s; });
  mug.position.set(0, -0.42, 1.04); mug.rotation.x = 0.12;
  b.relax.add(mug);
  const ARM = { stress: [0.58, -0.58, 1.0], relax: [0.33, -0.42, 1.0] };

  return {
    ...b, mats: kit.mats,
    update(dt, t, form) {
      const [ax, ay, az] = ARM[form];
      arms.forEach(a => { ease(a.position, 'x', a.userData.s * ax, 8, dt); ease(a.position, 'y', ay, 8, dt); ease(a.position, 'z', az, 8, dt); });
      if (form === 'stress') {
        pillow.rotation.z = 0.1 + Math.sin(t * 0.55) * 0.03;
        return { y: -0.05 + Math.sin(t * 1.1) * 0.012, rz: Math.sin(t * 0.55) * 0.05, rx: 0.16, sy: 1 + Math.sin(t * 1.1) * 0.022, look: 0.35 };
      }
      steam.forEach((s, i) => {
        const ph = (t * 0.35 + i / 3) % 1;
        s.position.set(Math.sin(ph * 6 + i) * 0.05, 0.28 + ph * 0.55, 0);
        s.material.opacity = Math.sin(ph * Math.PI) * 0.55; s.scale.setScalar(0.7 + ph * 0.8);
      });
      return { y: Math.sin(t * 1.5) * 0.035, rz: Math.sin(t * 0.8) * 0.03, rx: 0.02, sy: 1 + Math.sin(t * 1.5) * 0.02, look: 0.7 };
    }
  };
}

/* =========================================================
   도피 — 현실에서 도망치고 싶은 눈자루 친구 (기분전환형)
   ========================================================= */
function buildDopi() {
  const kit = makeKit();
  const opt = { sx: 1, sy: 0.92, sz: 0.95, wid: 0.06 };
  const b = base(kit, opt), { S } = b;
  const lime = kit.clay('#CBEA3C', { roughness: 0.4, clearcoat: 0.35, clearcoatRoughness: 0.3 });
  const ink = kit.gloss('#1E1B22'), white = kit.clay('#FFFFFF', { roughness: 0.25 }), skin = kit.clay(SKIN);
  // 흘러내리는 슬라임 모자
  const capG = new THREE.SphereGeometry(1, 96, 48, 0, Math.PI * 2, 0, Math.PI * 0.4), cp = capG.attributes.position;
  const yTop = Math.cos(Math.PI * 0.29), yBot = Math.cos(Math.PI * 0.4);
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
    const k = Math.min(1, Math.max(0, (yTop - y) / (yTop - yBot)));
    const drip = Math.pow(0.5 + 0.5 * Math.sin(Math.atan2(z, x) * 7 + 0.6), 3) * 0.17 * k;
    cp.setY(i, y - drip);
  }
  capG.computeVertexNormals();
  b.body.add(mesh(capG, lime, [0, 0.02, 0], [1.05, 0.98, 1.04]));
  // 입 (동그랗게 벌린 입)
  S.place(group(mesh(new THREE.CircleGeometry(0.13, 32), kit.gloss('#E5524C'), null, [0.9, 1.15, 1]),
    mesh(new THREE.TorusGeometry(0.125, 0.03, 12, 32), kit.clay('#F4B3A6'), null, [0.9, 1.15, 1])), 0, -0.08, 0.012, b.body);
  feet(b.body, skin, [[-0.32, -0.83, 0.28, 0.85], [0.32, -0.83, 0.28, 0.85]]);
  const arms = [-1, 1].map(s => { const a = mesh(sphere(0.21, 24, 18), skin, [s * 1.0, -0.2, 0.1]); a.userData.s = s; b.body.add(a); return a; });
  // 눈자루
  const stalks = [-1, 1].map(s => {
    const pivot = new THREE.Group(); pivot.position.set(s * 0.26, 0.82, 0.05);
    const stalk = mesh(new THREE.CapsuleGeometry(0.1, 0.55, 6, 16), skin, [s * 0.1, 0.32, 0]);
    stalk.rotation.z = -s * 0.32;
    const eye = new THREE.Group(); eye.position.set(s * 0.23, 0.74, 0.06);
    const ball = mesh(sphere(0.25, 32, 24), white);
    const pupil = mesh(sphere(0.09, 18, 14), ink, [0, 0, 0.2]);
    const lid = mesh(new THREE.SphereGeometry(0.262, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), skin, null, null, [0.28, 0, 0]);
    const lidRim = mesh(new THREE.TorusGeometry(0.258, 0.022, 8, 40), skin, null, null, [Math.PI / 2 + 0.28, 0, 0]);
    const lids = group(lid, lidRim); eye.add(ball, pupil, lids);
    pivot.add(stalk, eye); b.body.add(pivot);
    return { pivot, pupil, lids, s };
  });
  // ── 0% : 쇼핑백
  const bag = (hex, withStar) => {
    const m = kit.clay(hex);
    const g = group(mesh(new THREE.BoxGeometry(0.52, 0.56, 0.26, 2, 2, 2), m),
      mesh(new THREE.TorusGeometry(0.13, 0.026, 8, 20, Math.PI), m, [-0.06, 0.28, 0.08]),
      mesh(new THREE.TorusGeometry(0.13, 0.026, 8, 20, Math.PI), m, [-0.06, 0.28, -0.08]));
    if (withStar) { const st = starMesh(kit.clay('#FFFFFF'), 0.13, 0.058); st.position.set(0, 0, 0.13); g.add(st); }
    return g;
  };
  const bagL = bag('#A877DC', true), bagR = bag('#C6E02B', false);
  bagL.position.set(-1.0, -0.5, 0.55); bagR.position.set(1.02, -0.58, 0.5); bagR.rotation.y = -0.4; bagL.rotation.y = 0.35;
  b.relax.add(bagL, bagR);
  const ARM = { stress: [1.0, -0.2, 0.1], relax: [0.86, 0.02, 0.48] };

  return {
    ...b, mats: kit.mats,
    update(dt, t, form) {
      const [ax, ay, az] = ARM[form];
      arms.forEach(a => { ease(a.position, 'x', a.userData.s * ax, 8, dt); ease(a.position, 'y', ay, 8, dt); ease(a.position, 'z', az, 8, dt); });
      const st = form === 'stress';
      stalks.forEach(o => {
        o.lids.visible = !st;
        ease(o.pupil.position, 'y', st ? 0.01 : -0.09, 10, dt);
        ease(o.pupil.position, 'z', st ? 0.2 : 0.18, 10, dt);
        o.pivot.rotation.z = st ? Math.sin(t * 9 + o.s) * 0.07 : -o.s * 0.08 + Math.sin(t * 1.2 + o.s) * 0.05;
        o.pivot.rotation.x = st ? -0.05 : 0.18;
      });
      if (st) return { y: Math.abs(Math.sin(t * 4.2)) * 0.09, rz: Math.sin(t * 2.1) * 0.03, rx: -0.04, sy: 1 + Math.sin(t * 8.4) * 0.02, look: 0.9 };
      bagL.rotation.z = Math.sin(t * 1.6) * 0.12; bagR.rotation.z = -Math.sin(t * 1.6 + 0.6) * 0.12;
      return { y: Math.sin(t * 1.6) * 0.03, rz: Math.sin(t * 0.8) * 0.06, rx: 0.02, sy: 1 + Math.sin(t * 1.6) * 0.015, look: 0.6 };
    }
  };
}

/* =========================================================
   몰리 — 마음이 가라앉으면 혀가 축 늘어지는 외눈 친구 (과민반응형)
   ========================================================= */
function buildHolly() {
  const kit = makeKit();
  const opt = { sx: 0.88, sy: 1.22, sz: 0.8, wid: 0.12, skin: '#4E3D4C' };
  const b = base(kit, opt), { S } = b;
  const plum = kit.clay('#4E3D4C'), lav = kit.clay('#C79DEA'), ink = kit.gloss('#1C1820'), white = kit.clay('#FBF7F2', { roughness: 0.3 }),
    vein = kit.basic('#E0574C'), cream = kit.clay('#F7DDCD');
  feet(b.body, lav, [[-0.5, -1.06, 0.28, 0.9], [0, -1.08, 0.42, 0.9], [0.5, -1.06, 0.28, 0.9]]);
  const arms = [-1, 1].map(s => { const a = mesh(sphere(0.27, 24, 18), plum, [s * 0.84, -0.42, 0.22], [1, 1.2, 1]); b.body.add(a); return a; });
  // ── 100% : 뿔 · 충혈된 외눈 · 축 늘어진 혀
  [-1, 1].forEach(s => {
    const h = group(mesh(new THREE.CapsuleGeometry(0.17, 0.4, 6, 16), plum), mesh(sphere(0.17), plum, [0, 0.2, 0]));
    h.position.set(s * 0.42, 1.22, -0.06); h.rotation.z = -s * 0.32; b.stress.add(h);
  });
  const eyeS = group(mesh(sphere(0.26, 32, 24), white, null, [1, 1, 0.6]), mesh(sphere(0.1, 18, 14), ink, [0, -0.01, 0.14]));
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + 0.3, v = mesh(new THREE.CapsuleGeometry(0.008, 0.05, 3, 6), vein, [Math.cos(a) * 0.19, Math.sin(a) * 0.19, 0.12]);
    v.rotation.z = a + Math.PI / 2; eyeS.add(v);
  }
  S.place(eyeS, 0, 0.36, 0.03, b.stress);
  const tongue = mesh(new THREE.CapsuleGeometry(0.2, 0.86, 8, 20), lav, null, [1, 1, 0.42]);
  const tongueHolder = S.place(tongue, 0, -0.48, 0.08, b.stress);
  // ── 0% : 둥근 귀 · 감은 눈 · 돌돌 말린 혀 · 헤드폰
  [-1, 1].forEach(s => b.relax.add(mesh(sphere(0.28, 28, 20), plum, [s * 0.55, 1.08, -0.06], [1, 1, 0.8])));
  S.place(group(mesh(new THREE.CircleGeometry(0.23, 36), cream), mesh(sphere(0.23, 28, 16), cream, [0, 0, -0.02], [1, 1, 0.22]), capsuleH(0.036, 0.24, ink)), 0, 0.36, 0.03, b.relax);
  const curl = spiral(lav, { r0: 0.2, turns: 1.3, shrink: 0.75, rise: 0.08, rad: [0.085, 0.045] });
  S.place(curl, 0, -0.12, 0.06, b.relax);
  b.relax.add(mesh(new THREE.TorusGeometry(0.93, 0.065, 12, 48, Math.PI), cream, [0, 0.52, 0]));
  [-1, 1].forEach(s => b.relax.add(
    mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.2, 32), lav, [s * 0.95, 0.52, 0], null, [0, 0, Math.PI / 2]),
    mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.08, 28), cream, [s * 0.83, 0.52, 0], null, [0, 0, Math.PI / 2])));

  return {
    ...b, mats: kit.mats,
    update(dt, t, form) {
      if (form === 'stress') {
        tongueHolder.rotation.z = Math.sin(t * 1.4) * 0.05;
        return { y: -0.04, x: Math.sin(t * 34) * 0.006, rz: Math.sin(t * 29) * 0.01, rx: 0.06, sy: 0.97 + Math.sin(t * 1.6) * 0.012, look: 0.5 };
      }
      const beat = Math.abs(Math.sin(t * 3.6));
      return { y: beat * 0.04, rz: Math.sin(t * 1.8) * 0.05, rx: Math.sin(t * 3.6) * 0.05, sy: 1 - (1 - beat) * 0.02, look: 0.6 };
    }
  };
}

/* =========================================================
   첨부 GLB 모델 사용 (팡치 · 코지 · 도피 · 몰리, 100% = 스트레스 / 0% = 해소)
   로드에 실패하면 위의 코드로 만든 캐릭터로 대체
   ========================================================= */
// 캐릭터별 룩 조절값: grade(텍스처 색 보정 여부) · base(전체 밝기) · lift(채도 높은 부분 밝기) · sat(채도) · hue(색상 이동) · glow(그림자 옅게) · roughness(광택)
const GLB_LOOKS = {
  punchy: { grade: true,  shared: true, wide: 0, roughness: 0.85, lift: 0.28, sat: 0.9, hue: -3, glow: 0.28 },
  cozy:   { grade: true, shared: false, wide: 0.95, roughness: 0.95, base: 0.03, lift: 0.55, sat: 0.75, hue: 0,  glow: 0.26 },   // 연보라 파스텔
  dopi:   { grade: true, shared: false, wide: 0.82, roughness: 0.95, base: 0.03, lift: 0.45, sat: 0.95,  hue: -3, glow: 0.26 },   // 연라임 · 살구
  holly:  { grade: true, shared: false, wide: 0.82, roughness: 0.95, base: 0.15, lift: 0.15, sat: 0.4,  hue: 0,  glow: 0.24 }    // 차분한 플럼 · 라벤더
};
const GLB_SRC = {};
try {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const loader = new GLTFLoader();
  const parse = url => loader.loadAsync(url).then(g => g.scene);
  // 텍스처 색 보정 (팡치: 진한 주황 → 부드러운 코랄)
  const grade = (tex, L) => {
    const img = tex.image, S = Math.min(2048, img.width);
    const cv = document.createElement('canvas'); cv.width = cv.height = S;
    const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, S, S);
    const d = g.getImageData(0, 0, S, S), px = d.data;
    for (let i = 0; i < px.length; i += 4) {
      const r = px[i] / 255, gg = px[i + 1] / 255, b = px[i + 2] / 255;
      const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), l = (mx + mn) / 2, dd = mx - mn;
      const w = Math.min(1, Math.max(0, (l - 0.14) / 0.26));   // 눈동자 같은 어두운 부분은 보정하지 않음
      if (dd < 1e-4) { if (L.base) { const v = (l + L.base * w * (1 - l)) * 255; px[i] = px[i + 1] = px[i + 2] = v; } continue; }
      let sat = l > 0.5 ? dd / (2 - mx - mn) : dd / (mx + mn), h;
      if (mx === r) h = ((gg - b) / dd + (gg < b ? 6 : 0)); else if (mx === gg) h = (b - r) / dd + 2; else h = (r - gg) / dd + 4;
      h = h / 6 + L.hue / 360;
      const l2 = l + ((L.base || 0) + L.lift * sat) * (1 - l) * w, s2 = Math.min(1, sat * (1 + (L.sat - 1) * w));
      const q = l2 < 0.5 ? l2 * (1 + s2) : l2 + s2 - l2 * s2, p = 2 * l2 - q;
      const hue = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
      px[i] = hue(h + 1 / 3) * 255; px[i + 1] = hue(h) * 255; px[i + 2] = hue(h - 1 / 3) * 255;
    }
    g.putImageData(d, 0, 0);
    const t = new THREE.CanvasTexture(cv);
    t.flipY = tex.flipY; t.colorSpace = tex.colorSpace; t.wrapS = tex.wrapS; t.wrapT = tex.wrapT; t.anisotropy = 4;
    return t;
  };
  // 100%·0% 두 모델을 같은 배율로 맞추고, 발바닥을 그림자 위치에 맞춤
  const H = 2.55, FOOT = -1.0;
  const load = async kind => {
    const src = ASSETS.models[kind];
    if (!src || !src.stress || !src.relax) return;
    const [stress, relax] = await Promise.all([parse(src.stress), parse(src.relax)]);
    const L = GLB_LOOKS[kind];
    const size = o => new THREE.Box3().setFromObject(o).getSize(V3(0, 0, 0));
    // shared: 두 모델에 같은 배율(팡치) / 아니면 모델마다 높이·폭 기준으로 같은 크기에 맞춤
    const kOf = o => { const z = size(o); return H / Math.max(z.y, z.x * L.wide, 1e-6); };
    const kShared = kOf(stress);
    const fit = obj => {
      const box = new THREE.Box3().setFromObject(obj), c = box.getCenter(V3(0, 0, 0));
      const g = new THREE.Group(); obj.position.set(-c.x, -box.min.y, -c.z); g.add(obj);
      g.scale.setScalar(L.shared ? kShared : kOf(obj)); g.position.y = FOOT; return g;
    };
    if (L.grade) {
      const graded = new Map();
      [stress, relax].forEach(sc => sc.traverse(o => {
        if (!o.isMesh || !o.material.map) return;
        const m = o.material;
        if (!graded.has(m.map)) graded.set(m.map, grade(m.map, L));
        m.map = graded.get(m.map);
      }));
    }
    GLB_SRC[kind] = { stress: fit(stress), relax: fit(relax) };
  };
  await Promise.all(Object.keys(GLB_LOOKS).map(k => load(k).catch(err => console.error(`[3D] ${k} GLB 모델을 불러오지 못했습니다 — 기본 캐릭터로 대체:`, err))));
} catch (err) {
  console.error('[3D] GLB 로더를 불러오지 못했습니다 — 기본 캐릭터로 대체:', err);
}
/* 캐릭터별 움직임 (stress = 100% / relax = 0%) */
const GLB_MOTION = {
  punchy: {   // 분노표출형: 씩씩대며 들썩 / 해소 후 둥실
    stress: t => ({ y: Math.abs(Math.sin(t * 6)) * 0.03, rz: Math.sin(t * 3) * 0.04, rx: 0.02, sy: 1, look: 0.7 }),
    relax:  t => ({ y: 0.04 + Math.sin(t * 1.4) * 0.05, rz: Math.sin(t * 0.8) * 0.03, rx: -0.03, sy: 1 + Math.sin(t * 1.4) * 0.02, look: 0.9 })
  },
  cozy: {     // 감각집중형: 멍하니 처짐 / 해소 후 느긋하게 숨쉬기
    stress: t => ({ y: -0.03, rz: Math.sin(t * 0.9) * 0.05, rx: 0.06, sy: 0.98 + Math.sin(t * 1.2) * 0.01, look: 0.5 }),
    relax:  t => ({ y: 0.02 + Math.sin(t * 1.1) * 0.03, rz: Math.sin(t * 0.7) * 0.04, rx: -0.02, sy: 1 + Math.sin(t * 1.1) * 0.02, look: 0.8 })
  },
  dopi: {     // 기분전환형: 어디론가 가고 싶어 좌우로 들썩 / 해소 후 신나게 통통
    stress: t => ({ y: Math.abs(Math.sin(t * 4)) * 0.025, x: Math.sin(t * 2) * 0.05, rz: Math.sin(t * 2) * 0.06, rx: 0, sy: 1, look: 0.9 }),
    relax:  t => { const beat = Math.abs(Math.sin(t * 3.2)); return { y: beat * 0.07, rz: Math.sin(t * 1.6) * 0.04, rx: 0, sy: 1 - (1 - beat) * 0.03, look: 0.8 }; }
  },
  holly: {    // 과민반응형: 예민하게 움찔 / 해소 후 리듬 타기
    stress: t => ({ y: -0.02, x: Math.sin(t * 31) * 0.005, rz: Math.sin(t * 1.3) * 0.03, rx: 0.05, sy: 0.98 + Math.sin(t * 1.6) * 0.012, look: 0.5 }),
    relax:  t => ({ y: Math.abs(Math.sin(t * 2.4)) * 0.04, rz: Math.sin(t * 1.2) * 0.06, rx: 0, sy: 1, look: 0.8 })
  }
};
function buildGLB(kind) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const stress = new THREE.Group(), relax = new THREE.Group(); body.add(stress, relax);
  const mats = [], L = GLB_LOOKS[kind], M = GLB_MOTION[kind];
  const add = (src, parent) => {
    const m = src.clone(true);
    m.traverse(o => {
      if (!o.isMesh) return;
      const mat = o.material = o.material.clone();
      mat.roughness = L.roughness; mat.metalness = 0;
      if (mat.map) { mat.emissive = new THREE.Color(1, 1, 1); mat.emissiveMap = mat.map; mat.emissiveIntensity = L.glow; }   // 그림자를 옅게
      mat.userData.base = mat.color.clone();
      mat.userData.gray = new THREE.Color(0.86, 0.85, 0.86);
      mats.push(mat);
    });
    parent.add(m);
  };
  add(GLB_SRC[kind].stress, stress); add(GLB_SRC[kind].relax, relax);
  return { root, body, stress, relax, mats, update: (dt, t, form) => M[form](t) };
}

/* GLB 모델이 있으면 사용하고, 없으면 코드로 만든 캐릭터로 대체 */
const FALLBACK = { punchy: buildPunchy, cozy: buildCozy, dopi: buildDopi, holly: buildHolly };
const BUILDERS = Object.fromEntries(Object.keys(FALLBACK).map(k => [k, GLB_SRC[k] ? () => buildGLB(k) : FALLBACK[k]]));
const GLB_FRAME = { punchy: { s: 0.9, y: -0.04 }, cozy: { s: 0.9, y: -0.04 }, dopi: { s: 0.9, y: -0.04 }, holly: { s: 0.9, y: -0.04 } };
const FALLBACK_FRAME = { punchy: { s: 0.9, y: -0.07 }, cozy: { s: 1, y: 0 }, dopi: { s: 0.85, y: -0.14 }, holly: { s: 0.8, y: 0.0 } };
const FRAME = Object.fromEntries(Object.keys(FALLBACK).map(k => [k, GLB_SRC[k] ? GLB_FRAME[k] : FALLBACK_FRAME[k]]));

/* =========================================================
   인스턴스 · 상태 전환 · 애니메이션
   ========================================================= */
/* 기록 없는 날: 캐릭터를 흑백으로 (uGray 0 = 컬러 · 1 = 흑백) */
function grayable(mat) {
  if (mat.userData.uGray) return;
  const u = { value: 0 }; mat.userData.uGray = u;
  mat.onBeforeCompile = sh => {
    sh.uniforms.uGray = u;
    sh.fragmentShader = 'uniform float uGray;\n' + sh.fragmentShader.replace('#include <dithering_fragment>',
      '#include <dithering_fragment>\n  float gL = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));\n  gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(gL * 0.9 + 0.07), uGray);');
  };
  mat.needsUpdate = true;
}
function createInstance(kind) {
  const c = BUILDERS[kind]();
  const all = new Set();
  c.root.traverse(o => { if (o.material) [].concat(o.material).forEach(m => all.add(m)); });
  all.forEach(grayable);
  c.mats = [...all];
  const frame = new THREE.Group(); frame.add(c.root);
  frame.position.y = FRAME[kind].y;
  const inst = { ...c, kind, frame, form: 'stress', pop: 1, appear: 1, tint: 0, tintT: 0, gaze: { x: 0, y: 0 } };
  setForm(inst, 'stress');
  return inst;
}
function setForm(inst, form) {
  if (inst.form !== form) inst.pop = 0;
  inst.form = form;
  inst.stress.visible = form === 'stress';
  inst.relax.visible = form === 'relax';
}
const backOut = x => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
function tickInstance(inst, dt, t, canvas, cx) {
  const P = inst.update(dt, t, inst.form);
  inst.pop = Math.min(1, inst.pop + dt * 2.2);
  inst.appear = Math.min(1, inst.appear + dt * 2.4);
  const popS = Math.sin(inst.pop * Math.PI) * (1 - inst.pop) * 0.5;
  inst.root.position.set(P.x || 0, P.y || 0, 0);
  inst.root.rotation.set(P.rx || 0, 0, P.rz || 0);
  inst.root.scale.set(1 + popS * 0.4, (P.sy || 1) * (1 - popS * 0.5), 1 + popS * 0.4);
  inst.frame.scale.setScalar(FRAME[inst.kind].s * Math.max(0.001, backOut(inst.appear)));
  // 마우스를 향하는 시선
  const r = canvas.getBoundingClientRect();
  const px = r.left + r.width * cx, py = r.top + r.height * 0.45;
  const mx = Math.max(-1, Math.min(1, (pointer.x - px) / (innerWidth * 0.5)));
  const my = Math.max(-1, Math.min(1, (pointer.y - py) / (innerHeight * 0.5)));
  inst.gaze.x = lerp(inst.gaze.x, mx, damp(5, dt)); inst.gaze.y = lerp(inst.gaze.y, my, damp(5, dt));
  const look = P.look ?? 1;
  inst.body.rotation.y = inst.gaze.x * 0.42 * look;
  inst.body.rotation.x = inst.gaze.y * 0.2 * look;
  // 기록 없는 날: 흑백
  if (Math.abs(inst.tint - inst.tintT) > 0.002) {
    inst.tint = lerp(inst.tint, inst.tintT, damp(4, dt));
    inst.mats.forEach(m => m.userData.uGray.value = inst.tint);
  }
}

/* ---------- 렌더러 공통 ---------- */
function makeStage(canvas, opts) {
  const { fov, pos, look, rim = '#C9B8F0' } = opts;
  const box = canvas.parentElement;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 60);
  camera.position.set(...pos); camera.lookAt(...look);
  scene.add(new THREE.HemisphereLight('#FFF8EE', '#B9AED6', 1.55));
  const key = new THREE.DirectionalLight('#FFFFFF', 1.75); key.position.set(2.5, 4, 5); scene.add(key);
  const fill = new THREE.DirectionalLight('#FFE9E0', 0.45); fill.position.set(-4, 1, 3); scene.add(fill);
  const back = new THREE.DirectionalLight(rim, 0.9); back.position.set(-2, 3, -4); scene.add(back);
  const resize = () => {
    const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    if (opts.minHalfW) {   // 좁은 화면: 양옆 캐릭터가 잘리지 않게 화각을 넓혀요
      const t = Math.max(Math.tan(fov * Math.PI / 360), opts.minHalfW / (opts.dist * camera.aspect));
      camera.fov = Math.atan(t) * 360 / Math.PI;
    }
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(box); resize();
  return { renderer, scene, camera, box };
}
function shadowBlob() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, 'rgba(57,51,68,0.26)'); gr.addColorStop(1, 'rgba(57,51,68,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.scale.set(2.6, 1.5, 1);
  return m;
}
function runWhenVisible(el, tick) {
  let visible = true, raf = 0, last = performance.now();
  const loop = now => { const dt = Math.min(0.05, (now - last) / 1000); last = now; tick(dt, now / 1000); raf = requestAnimationFrame(loop); };
  const start = () => { if (!raf && visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }).observe(el);
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
  start();
}

/* ---------- HERO : 오늘의 캐릭터 ---------- */
function createHero(canvas) {
  const st = makeStage(canvas, { fov: 27, pos: [0, 0.35, 7.6], look: [0, -0.02, 0] });
  const shadow = shadowBlob(); shadow.position.y = -1.04; st.scene.add(shadow);
  const insts = {};
  let active = null;
  const get = kind => { if (!insts[kind]) { insts[kind] = createInstance(kind); st.scene.add(insts[kind].frame); } return insts[kind]; };
  // 기록 없는 날: 캐릭터 대신 흑백 스트레스 덩어리(구름) 3D
  const cloudBox = new THREE.Group(); cloudBox.visible = false; st.scene.add(cloudBox);
  let cloud = null, cloudWant = false, cloudIn = 0, loading = false;
  const gaze = { x: 0, y: 0 };
  async function ensureCloud() {
    if (cloud || loading || !ASSETS.stressCloud) return;
    loading = true;
    try {
      if (!CLOUD_SRC) CLOUD_SRC = await loadCloud();
      cloud = CLOUD_SRC.clone(true);
      const gray = m => { const c = m.clone(); grayable(c); c.userData.uGray.value = 1; return c; };   // 흑백 (원본 구름 색은 그대로 두고 복제해서)
      cloud.traverse(o => { if (o.material) o.material = Array.isArray(o.material) ? o.material.map(gray) : gray(o.material); });
      cloud.scale.multiplyScalar(2.35);
      cloudBox.add(cloud);
    } catch (err) { console.error('[3D] 스트레스 덩어리 GLB 를 불러오지 못했습니다:', err); }
    loading = false;
  }
  function apply(d) {
    const inst = get(d.kind);
    cloudWant = !!d.empty;
    if (cloudWant) { ensureCloud(); cloudIn = 0; }
    Object.values(insts).forEach(i => i.frame.visible = !cloudWant && i === inst);
    if (active !== inst) { inst.appear = 0; active = inst; }
    setForm(inst, d.form);
    inst.tintT = 0;
  }
  apply(window.__CHAR || { kind: 'cozy', form: 'relax' });
  if (active) { active.appear = 1; active.pop = 1; active.tint = 0; active.mats.forEach(m => m.userData.uGray.value = 0); }
  window.addEventListener('character:state', e => apply(e.detail));
  runWhenVisible(st.box, (dt, t) => {
    if (cloudWant && cloud) {
      cloudBox.visible = true;
      cloudIn = Math.min(1, cloudIn + dt * 2);
      const r = canvas.getBoundingClientRect();
      const mx = Math.max(-1, Math.min(1, (pointer.x - (r.left + r.width / 2)) / (innerWidth * 0.5)));
      const my = Math.max(-1, Math.min(1, (pointer.y - (r.top + r.height / 2)) / (innerHeight * 0.5)));
      gaze.x = lerp(gaze.x, mx, damp(4, dt)); gaze.y = lerp(gaze.y, my, damp(4, dt));
      const s = backOut(cloudIn), puff = 1 + Math.sin(t * 2.2) * 0.015;
      cloudBox.position.set(Math.sin(t * 9) * 0.005, 0.12 + Math.sin(t * 1.3) * 0.06, 0);   // 둥실 · 부글부글
      cloudBox.rotation.set(gaze.y * 0.18, gaze.x * 0.35, Math.sin(t * 0.9) * 0.05);
      cloudBox.scale.set(s * puff, s / puff, s);
      shadow.scale.set(2.4, 1.3, 1);
    } else {
      cloudBox.visible = false;
      if (active && active.frame.visible) {
        tickInstance(active, dt, t, canvas, 0.5);
        const lift = Math.max(0, active.root.position.y);
        shadow.scale.set(2.6 * (1 - lift * 0.6), 1.5 * (1 - lift * 0.6), 1);
      }
    }
    st.renderer.render(st.scene, st.camera);
  });
}

/* ---------- RELEASE : 100% → 0% 변화 ---------- */
function createMorph(canvas) {
  const st = makeStage(canvas, { fov: 26, pos: [0, 0.3, 8.6], look: [0, -0.24, 0], minHalfW: 3.4, dist: 8.6 });
  const X = 1.95;
  const shadows = [-1, 1].map(s => { const m = shadowBlob(); m.position.set(s * X, -1.04, 0); st.scene.add(m); return m; });
  const pairs = {};
  let cur = null;
  const get = kind => {
    if (!pairs[kind]) {
      const a = createInstance(kind), b = createInstance(kind);
      setForm(a, 'stress'); setForm(b, 'relax');
      a.frame.position.x = -X; b.frame.position.x = X;
      st.scene.add(a.frame, b.frame);
      pairs[kind] = [a, b];
    }
    return pairs[kind];
  };
  function apply(d) {
    if (d.empty) return;
    const p = get(d.kind);
    Object.values(pairs).forEach(q => q.forEach(i => i.frame.visible = q === p));
    if (cur !== p) { p.forEach((i, n) => { i.appear = -n * 0.25; }); cur = p; }
  }
  apply(window.__CHAR || { kind: 'cozy' });
  if (cur) cur.forEach(i => i.appear = 1);
  window.addEventListener('character:state', e => apply(e.detail));
  runWhenVisible(st.box, (dt, t) => {
    if (cur) {
      tickInstance(cur[0], dt, t, canvas, 0.25);
      tickInstance(cur[1], dt, t + 1.3, canvas, 0.75);
    }
    st.renderer.render(st.scene, st.camera);
  });
}

/* ---------- ANALYZE : 결과 캐릭터 (히어로 · 추천 영역 좌우) ---------- */
function createResultView(canvas, { form, rot = [0, 0, 0], cam, shadow = false, phase = 0 }) {
  const st = makeStage(canvas, cam);
  let sh = null;
  if (shadow) { sh = shadowBlob(); sh.position.y = -1.04; st.scene.add(sh); }
  const insts = {};
  let active = null;
  function apply(d) {
    if (!insts[d.kind]) {
      const i = createInstance(d.kind); setForm(i, form);
      i.frame.rotation.set(...rot);
      st.scene.add(i.frame); insts[d.kind] = i;
    }
    const inst = insts[d.kind];
    Object.values(insts).forEach(i => i.frame.visible = i === inst);
    if (active !== inst) { inst.appear = 0; active = inst; }
  }
  apply(window.__RESULT || { kind: 'punchy' });
  if (active) active.appear = 1;
  window.addEventListener('result:type', e => apply(e.detail));
  runWhenVisible(st.box, (dt, t) => {
    if (active) {
      tickInstance(active, dt, t + phase, canvas, 0.5);
      if (sh) { const lift = Math.max(0, active.root.position.y); sh.scale.set(2.6 * (1 - lift * 0.6), 1.5 * (1 - lift * 0.6), 1); }
    }
    st.renderer.render(st.scene, st.camera);
  });
}

/* ---------- SOLUTION : BEHAVIOR PATTERN — 스트레스 구름 + 스트레스 상태 캐릭터 ---------- */
let CLOUD_SRC = null;
async function loadCloud() {
  if (!ASSETS.stressCloud) return null;
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const sc = (await new GLTFLoader().loadAsync(ASSETS.stressCloud)).scene;
  const box = new THREE.Box3().setFromObject(sc), c = box.getCenter(V3(0, 0, 0)), z = box.getSize(V3(0, 0, 0));
  sc.position.set(-c.x, -c.y, -c.z);
  sc.traverse(o => { if (o.isMesh) { o.material.roughness = Math.max(0.7, o.material.roughness ?? 0.7); o.material.metalness = 0; } });
  const g = new THREE.Group(); g.add(sc); g.scale.setScalar(1 / Math.max(z.x, z.y)); return g;
}
function createBehaviorView(canvas) {
  const st = makeStage(canvas, { fov: 26, pos: [0, 0.2, 7.6], look: [0, 0.05, 0] });
  // 캐릭터 (오른쪽 아래)
  const holder = new THREE.Group(); holder.position.set(0.95, -0.42, 0.2); holder.scale.setScalar(0.74); holder.rotation.y = -0.28; st.scene.add(holder);
  const sh = shadowBlob(); sh.position.y = -1.04; holder.add(sh);
  const insts = {}; let active = null;
  function apply(d) {
    if (!insts[d.kind]) { const i = createInstance(d.kind); setForm(i, 'stress'); holder.add(i.frame); insts[d.kind] = i; }
    const inst = insts[d.kind];
    Object.values(insts).forEach(i => i.frame.visible = i === inst);
    if (active !== inst) { inst.appear = 0; active = inst; }
  }
  apply(window.__RESULT || { kind: 'punchy' });
  if (active) active.appear = 1;
  window.addEventListener('result:type', e => apply(e.detail));
  // 구름 (왼쪽 위)
  const cloudBox = new THREE.Group(); cloudBox.position.set(-0.78, 0.5, -0.2); st.scene.add(cloudBox);
  let cloud = null, cloudIn = 0;
  if (CLOUD_SRC) { cloud = CLOUD_SRC.clone(true); cloud.scale.multiplyScalar(2.05); cloudBox.add(cloud); }
  const gaze = { x: 0, y: 0 };
  runWhenVisible(st.box, (dt, t) => {
    if (active) tickInstance(active, dt, t, canvas, 0.72);
    if (cloud) {
      cloudIn = Math.min(1, cloudIn + dt * 1.8);
      const r = canvas.getBoundingClientRect();
      const mx = Math.max(-1, Math.min(1, (pointer.x - (r.left + r.width * 0.3)) / (innerWidth * 0.5)));
      const my = Math.max(-1, Math.min(1, (pointer.y - (r.top + r.height * 0.35)) / (innerHeight * 0.5)));
      gaze.x = lerp(gaze.x, mx, damp(4, dt)); gaze.y = lerp(gaze.y, my, damp(4, dt));
      cloudBox.position.y = 0.5 + Math.sin(t * 1.3) * 0.06;            // 둥실둥실
      cloudBox.position.x = -0.78 + Math.sin(t * 9) * 0.006;           // 부글부글 떨림
      cloudBox.rotation.set(gaze.y * 0.18, 0.22 + gaze.x * 0.35, Math.sin(t * 0.9) * 0.05);
      const s = backOut(cloudIn), puff = 1 + Math.sin(t * 2.2) * 0.015;
      cloudBox.scale.set(s * puff, s / puff, s);
    }
    st.renderer.render(st.scene, st.camera);
  });
}


/* ---------- CHART : 내 캐릭터 화면 — 스트레스 100% 3D 캐릭터를 손가락으로 360도 돌려 봐요 ---------- */
function createMyChar(canvas) {
  const st = makeStage(canvas, { fov: 26, pos: [0, 0.3, 7.0], look: [0, 0.02, 0] });
  const sh = shadowBlob(); sh.position.y = -1.04; st.scene.add(sh);
  const insts = {}; let active = null;
  const spin = { y: 0, v: 0.35, drag: false, x0: 0, y0: 0, idle: 0 };
  function apply(d) {
    if (!d || !d.kind) return;
    if (!insts[d.kind]) { const i = createInstance(d.kind); setForm(i, 'stress'); st.scene.add(i.frame); insts[d.kind] = i; }
    const inst = insts[d.kind];
    Object.values(insts).forEach(i => i.frame.visible = i === inst);
    if (active !== inst) { inst.appear = 0; active = inst; spin.y = 0; }
  }
  window.addEventListener('mychar:show', e => apply(e.detail));
  if (window.__MYCHAR) apply(window.__MYCHAR);
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', e => { spin.drag = true; spin.x0 = e.clientX; spin.v = 0; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (!spin.drag) return;
    const dx = e.clientX - spin.x0; spin.x0 = e.clientX;
    spin.y += dx * 0.012; spin.v = dx * 0.6; spin.idle = 0;
  });
  const up = () => { spin.drag = false; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  document.documentElement.classList.add('mc-has-3d');
  runWhenVisible(st.box, (dt, t) => {
    if (active) {
      if (!spin.drag) {
        spin.idle += dt;
        spin.v = lerp(spin.v, spin.idle > 2.5 ? 0.35 : 0, damp(2, dt));   // 손을 떼고 잠시 뒤엔 천천히 저절로 돌아요
        spin.y += spin.v * dt;
      }
      tickInstance(active, dt, t, canvas, 0.5);
      active.body.rotation.y = 0; active.body.rotation.x = 0;
      active.frame.rotation.y = spin.y;
      const lift = Math.max(0, active.root.position.y); sh.scale.set(2.6 * (1 - lift * 0.6), 1.5 * (1 - lift * 0.6), 1);
    }
    st.renderer.render(st.scene, st.camera);
  });
}
/* 페이지마다 있는 캔버스만 그려요 (chart.html: charCanvas · morphCanvas / solution.html: arEmotionCanvas · arBehaviorCanvas) */
try {
  const on = (id, fn) => { const el = document.getElementById(id); if (el) fn(el); };
  on('charCanvas', el => createHero(el));
  on('morphCanvas', el => createMorph(el));
  on('mcCanvas', el => createMyChar(el));
  on('arHeroCanvas', el => createResultView(el, { form: 'stress', shadow: true, cam: { fov: 27, pos: [0, 0.35, 7.2], look: [0, 0.05, 0] } }));
  on('arLeft', el => createResultView(el, { form: 'relax', rot: [0, 0.42, -0.2], phase: 0, cam: { fov: 26, pos: [0, 0.3, 7.0], look: [0, 0.25, 0] } }));
  on('arRight', el => createResultView(el, { form: 'stress', rot: [0, -0.38, 0.1], phase: 1.7, cam: { fov: 26, pos: [0, 0.3, 7.0], look: [0, 0.25, 0] } }));
  // SOLUTION 02 EMOTIONAL RESPONSE : 스트레스가 풀린 모습 (relax = 0%)
  on('arEmotionCanvas', el => createResultView(el, { form: 'relax', shadow: true, cam: { fov: 26, pos: [0, 0.3, 6.5], look: [0, 0.02, 0] } }));
  // SOLUTION 03 BEHAVIOR PATTERN : 스트레스 상태(stress = 100%) + 스트레스 구름
  if (document.getElementById('arBehaviorCanvas')) {
    try { CLOUD_SRC = await loadCloud(); } catch (err) { console.error('[3D] 스트레스 구름 GLB 를 불러오지 못했습니다:', err); }
    on('arBehaviorCanvas', el => createBehaviorView(el));
  }
  window.__3D_READY = true;
} catch (err) {
  console.error(err);
  document.documentElement.classList.add('no-3d');
}
