/* =============================================================
   NO MORE STRESS — 종이접기 · ORIGAMI (game/game-origami.html 전용)
   -------------------------------------------------------------
   목차
   0. 게임 결과 모으기            ← 나중에 CHART 에 저장할 때 여기만 고치면 돼요
   1. 설정값 · 목록               ← 색종이 · 글씨체 · 기분 · 도안 목록은 여기서 고쳐요
   2. 화면 요소 · 상태 · 저장(localStorage)
   3. 접기 엔진 (종이를 조각으로 나누고, 접는 선을 축으로 돌려요)
   4. 접기 동작 도우미 (반 접기 · 뒤집기 · 펴기 · 모아 접기 · 꽃잎 접기 · 안으로 뒤집어 접기
                        · 가위로 자르기 4-13 · 한 점에 모아 접기 4-14 · 물풍선 접기 4-15)
   5. 도안: 종이학 · 하트 · 행운의 별 · 비행기 · 나비 (참고 도안 순서대로)  ← 새 도안은 여기에 같은 모양으로 추가해요
   6. 종이 그림 (색 · 무늬 · 질감 · 문구)
   7. 3D 장면 (카메라 · 빛 · 종이 · 안내선)
   8. 접기 진행 (끌기 · 도와줘 · 되돌리기 · 처음부터)
   9. 완성 · 감상 · 펼쳐 보기
   10. 유리병 (유리 · 작품 · 반짝임 · 흔들림 · 넣기 · 꺼내기)
   11. 배경 테마
   12. 효과음 (Web Audio 로 합성 — 외부 파일 없음)
   13. 오른쪽 패널 (종이 · 문구 · 도안 고르기)
   14. 화면 전환 · 버튼
   15. 매 프레임 · 시작
   길이 단위: 정사각형 색종이 한 변 = 2
   ============================================================= */

import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';


/* ---------- 0. 게임 결과 모으기 ----------
   작품을 유리병에 넣을 때 한 번 불려요.
   result = { model(도안), steps(단계 수), playSec(접은 시간 초), hints(도와줘 횟수),
              undos(되돌리기 횟수), mood(기분 태그 또는 ''), hasText(문구를 썼는지) }
   지금은 다음 페이지에서 쓸 수 있게 잠시 보관만 해요. */
function onGameResult(result) {
  try { sessionStorage.setItem('nms:lastGame', JSON.stringify({ game: 'origami', at: Date.now(), ...result })); } catch (e) {}
}


/* ---------- 1. 설정값 · 목록 ---------- */
// 1-1. 색종이 — group 으로 묶어서 보여 줘요. grad 는 두 색 그라데이션, pattern 은 무늬
const PAPERS = [
  { group: '단색', items: [
    { id: 'red', name: '빨강', c: '#e0444e' }, { id: 'yellow', name: '노랑', c: '#f5cf3d' },
    { id: 'green', name: '초록', c: '#4caf6d' }, { id: 'blue', name: '파랑', c: '#3f7fd6' },
    { id: 'pink', name: '분홍', c: '#f07aa0' }, { id: 'purple', name: '보라', c: '#8b6cd6' }
  ] },
  { group: '파스텔', items: [
    { id: 'p-pink', name: '연분홍', c: '#f7c6d4' }, { id: 'p-lemon', name: '레몬', c: '#f4e9a8' },
    { id: 'p-mint', name: '민트', c: '#c4ead6' }, { id: 'p-sky', name: '하늘', c: '#c6dcf5' }
  ] },
  { group: '그라데이션', items: [
    { id: 'g-sunset', name: '노을', c: '#f4a3a0', grad: ['#ee8aa8', '#f9c98f'] },
    { id: 'g-sea', name: '바다', c: '#5aa0dc', grad: ['#8fd6ec', '#3d63c9'] },
    { id: 'g-aurora', name: '오로라', c: '#9fcfd8', grad: ['#a6f0c6', '#9b8cf0'] }
  ] },
  { group: '무늬', items: [
    { id: 't-star', name: '별', c: '#2f3f8f', pattern: 'star', ink: '#f5d56a' },
    { id: 't-flower', name: '꽃', c: '#f7c6d4', pattern: 'flower', ink: '#ffffff' },
    { id: 't-check', name: '체크', c: '#f3e8d2', pattern: 'check', ink: '#e0444e' },
    { id: 't-dot', name: '도트', c: '#c6dcf5', pattern: 'dot', ink: '#ffffff' }
  ] }
];
// 목록에서 뺀 예전 색 — 이미 유리병에 넣은 작품이 그대로 보이도록 남겨 둬요 (고르는 목록에는 안 나와요)
const OLD_PAPERS = [
  { id: 'orange', c: '#f08a3c' }, { id: 'navy', c: '#2f3f8f' }, { id: 'p-peach', c: '#fbd3b5' }, { id: 'p-lilac', c: '#d9cdf2' },
  { id: 'm-rose', c: '#c99a9e' }, { id: 'm-sage', c: '#a3b59b' }, { id: 'm-blue', c: '#8fa0b5' }, { id: 'm-mocha', c: '#b29a87' }, { id: 'm-coal', c: '#5b5b66' },
  { id: 'g-peach', c: '#ffdcc8', grad: ['#ffc9d9', '#ffeab5'] }, { id: 'g-night', c: '#4d4290', grad: ['#1b2350', '#8a6cd6'] }
];
const PAPER_BY_ID = {};
// 고른 종이 정보 (나만의 종이면 직접 고른 색 · 무늬 · 사진)
function paperOf(d) {
  if (d.paper === 'custom' && d.custom) {
    const cu = d.custom;
    return { id: 'custom', c: cu.c, grad: cu.grad ? [cu.c, cu.grad] : null, pattern: cu.pattern || '', ink: cu.ink, img: cu.img || '' };
  }
  return PAPER_BY_ID[d.paper] || PAPERS[0].items[0];
}
const paperKey = d => d.paper === 'custom' && d.custom ? 'custom:' + JSON.stringify(d.custom) : d.paper;
PAPERS.forEach(g => g.items.forEach(p => { PAPER_BY_ID[p.id] = p; }));
OLD_PAPERS.forEach(p => { PAPER_BY_ID[p.id] = p; });

// 1-2. 질감 — normal: 뒷면이 흰 색종이 / hanji: 앞뒤가 같은 색, 섬유 결이 보여요 (유리병 안에서 둥실 떠요)
const TEXTURES = [
  { id: 'normal', name: '일반 색종이', sub: '뒷면은 흰색 · 병 바닥에 쌓여요' },
  { id: 'hanji', name: '한지', sub: '앞뒤 같은 색 · 병 안에서 둥실 떠요' }
];

// 1-2-1. 뒷면 색 (앞면과 다른 색으로 양면 색종이를 만들 수 있어요)
const BACKS = [['흰색', '#fbf8f1'], ['빨강', '#e0444e'], ['노랑', '#f5cf3d'], ['초록', '#4caf6d'], ['파랑', '#3f7fd6'], ['분홍', '#f07aa0'], ['보라', '#8b6cd6'],
  ['연분홍', '#f7c6d4'], ['레몬', '#f4e9a8'], ['민트', '#c4ead6'], ['하늘', '#c6dcf5']];
// 1-3. 글씨체 · 글씨 색
const FONTS = [
  { id: 'basic', name: '기본', family: 'Pretendard, "Apple SD Gothic Neo", sans-serif', size: 74, weight: 600 },
  { id: 'pen', name: '손글씨', family: '"Nanum Pen Script", cursive', size: 108, weight: 400 },
  { id: 'batang', name: '명조', family: '"Gowun Batang", serif', size: 72, weight: 700 }
];
const INKS = [
  { id: 'ink', name: '먹색', c: '#2b2833' }, { id: 'navy', name: '남색', c: '#25306b' },
  { id: 'white', name: '흰색', c: '#ffffff' }, { id: 'red', name: '빨강', c: '#c8323c' },
  { id: 'violet', name: '보라', c: '#6b56a8' }
];

// 1-4. 기분 태그
const MOODS = ['HAPPY', 'SAD', 'TIRED', 'EXCITED', 'CALM'];

// 1-5. 도안 목록 — ready:false 인 도안은 "준비 중"으로 보이고 눌리지 않아요
//      새 도안을 만들면 5번 구역에 단계 목록을 추가하고 MODEL_STEPS 에 연결한 뒤 ready:true 로 바꿔요
//      level 0 = 난이도 없음 (자유 접기)
const MODELS = [
  { id: 'crane', name: '종이학', level: 3, ready: true },
  { id: 'heart', name: '하트', level: 1, ready: true },
  { id: 'star', name: '행운의 별', level: 2, ready: true, sub: '띠로 접어요' },
  { id: 'butterfly', name: '나비', level: 2, ready: true },
  { id: 'plane', name: '비행기', level: 1, ready: true, sub: '긴 종이' },
  { id: 'free', name: '자유 접기', level: 0, ready: true, sub: '접고 · 오리고 마음대로' }
];

// 1-6. 그 밖의 값
const CFG = {
  STORE_KEY: 'nms:origami:v1',
  SNAP: 0.72,          // 손을 뗐을 때 이만큼(0~1) 이상 접혀 있으면 끝까지 접혀요
  AUTO_DONE: 0.985,    // 끌다가 여기까지 오면 바로 접혀요
  IDLE_HINT: 5.5,      // 가만히 있으면 이 시간(초) 뒤에 접는 방향을 살짝 보여줘요
  JAR_MAX_SHOW: 48,    // 유리병 안에 실제로 그리는 최대 작품 수 (넘으면 최근 것만)
  JAR_POS: new THREE.Vector3(4.4, -0.25, 0)   // 유리병 위치 (작업 공간 오른쪽)
};


/* ---------- 2. 화면 요소 · 상태 · 저장 ---------- */
const $ = id => document.getElementById(id);
const root = $('origami');
if (!root) throw new Error('[origami] #origami 없음');

const el = {
  stage: $('orStage'), steps: $('orSteps'), sound: $('orSound'), jarBtn: $('orJarBtn'), toast: $('orToast'),
  setup: $('orSetup'), papers: $('orPapers'), textures: $('orTextures'), backs: $('orBacks'), text: $('orText'), count: $('orCount'),
  fonts: $('orFonts'), inks: $('orInks'), moods: $('orMoods'), models: $('orModels'), prev: $('orPrev'), next: $('orNext'),
  guide: $('orGuide'), bar: $('orBar'), stepNo: $('orStepNo'), stepAll: $('orStepAll'), stepTitle: $('orStepTitle'), stepDesc: $('orStepDesc'),
  undo: $('orUndo'), help: $('orHelp'), restart: $('orRestart'),
  done: $('orDone'), doneLabel: $('orDoneLabel'), doneTitle: $('orDoneTitle'), name: $('orName'), doneText: $('orDoneText'),
  doneMood: $('orDoneMood'), doneDate: $('orDoneDate'), unfoldBtn: $('orUnfold'), toJar: $('orToJar'), backJar: $('orBackJar'),
  jar: $('orJar'), jarName: $('orJarName'), jarCount: $('orJarCount'), detail: $('orDetail'), detailName: $('orDetailName'),
  detailText: $('orDetailText'), detailMood: $('orDetailMood'), detailDate: $('orDetailDate'), takeOut: $('orTakeOut'),
  openItem: $('orOpenItem'), delItem: $('orDelete'), newBtn: $('orNew'), jarTip: $('orJarTip'),
  freeFlip: $('orFlip'), freeCut: $('orCut'), freeDir: $('orDir'), freeClear: $('orClearLine'), freeDone: $('orFinish'),
  jarStyle: $('orJarStyle'), stepSep: $('orStepSep')
};

const clamp01 = x => Math.max(0, Math.min(1, x));
const ease = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const easeOut = k => 1 - Math.pow(1 - k, 3);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const today = d => { d = d ? new Date(d) : new Date(); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`; };

// 2-1. 저장되는 데이터
//   jars  : 유리병 목록 (지금은 첫 번째 병만 화면에 보여요 — 여러 병으로 늘릴 수 있는 구조)
//   draft : 지금 접고 있는 종이 (새로고침해도 이어서 접을 수 있어요)
function defaultData() {
  return {
    theme: 'night', sound: true,
    jars: [{ id: 'jar-1', name: '나의 유리병', items: [] }],
    draft: newDraft()
  };
}
function newDraft(prev) {
  return {
    paper: prev ? prev.paper : 'p-pink', texture: prev ? prev.texture : 'normal', back: prev ? prev.back || '' : '',
    text: '', font: prev ? prev.font : 'basic', ink: prev ? prev.ink : 'ink', mood: '',
    custom: prev && prev.custom ? prev.custom : { c: '#f2b8c6', grad: '', pattern: '', ink: '#ffffff', img: '' },
    model: prev ? prev.model : 'crane', stage: 'setup', step: 0, startAt: 0, hints: 0, undos: 0, freeOps: []
  };
}
let DATA;
try { DATA = JSON.parse(localStorage.getItem(CFG.STORE_KEY)); } catch (e) { DATA = null; }
if (!DATA || !Array.isArray(DATA.jars)) DATA = defaultData();
if (!DATA.jars.length) DATA.jars.push({ id: 'jar-1', name: '나의 유리병', items: [] });
if (!DATA.draft) DATA.draft = newDraft();
if (!DATA.draft.custom) DATA.draft.custom = newDraft().custom;
if (!DATA.draft.freeOps) DATA.draft.freeOps = [];
if (!DATA.images) DATA.images = {};
DATA.jars.forEach(j => { if (!j.style) j.style = { shape: 'jar', tint: '#dfe9ff', lid: '#c9a27a', light: false }; });
let saveTimer = 0;
function save(now) {
  clearTimeout(saveTimer);
  const go = () => { try { localStorage.setItem(CFG.STORE_KEY, JSON.stringify(DATA)); } catch (e) {} };
  if (now) go(); else saveTimer = setTimeout(go, 250);
}
const jar = () => DATA.jars[0];
const D = () => DATA.draft;

// 2-2. 게임 상태 (저장하지 않는 것)
const S = {
  stage: 'setup',      // setup · fold · done · jar · view
  sec: 'paper',        // 오른쪽 패널에서 보고 있는 칸
  F: null,             // 접기 엔진 (3번 구역)
  step: 0, snaps: [], runTok: 0,
  cur: null,           // 지금 움직이는 단계 { rec, t, mode:'wait'|'auto'|'drag', ... }
  idle: 0, nudge: null,
  viewItem: null,      // 유리병에서 꺼내 본 작품
  unfolded: false, busy: false,
  time: 0
};


/* ---------- 3. 접기 엔진 ----------
   종이를 여러 조각(facet)으로 나눠서 다뤄요.
   - 조각마다 "원래 종이 위 좌표(uv)"와 "지금 공간에서의 위치(행렬 M)"를 가지고 있어요.
   - 접을 때는 접는 선으로 조각을 자르고, 한쪽 조각들을 그 선을 축으로 돌려요.
   - 단계마다 돌리는 축과 각도를 미리 정해 두고(rec), 0~1 사이 진행 값(t)으로 그 사이 모습을 계산해요.
     → 매 프레임 물리 계산을 하지 않아서 가벼워요.
   - 글씨와 무늬는 uv 좌표에 붙어 있어서 종이와 함께 접히고, 다시 펴면 그대로 나타나요. */
const GAP = 0.0016;   // 겹친 종이 층 사이 간격 (화면에서 깜빡이지 않게)
const S2 = Math.SQRT1_2;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

class Fold {
  constructor(shape) {   // shape = 종이 모양 (없으면 정사각형). 비행기는 가로로 긴 직사각형
    this.facets = [{ id: 0, uv: (shape || [[-1, -1], [1, -1], [1, 1], [-1, 1]]).map(p => p.slice()), M: new THREE.Matrix4(), hist: {}, opk: {}, tags: [] }];
    this.nid = 1; this.recs = []; this.ctx = { kites: [], neck: null }; this._adj = null;
    this.gone = [];      // 가위로 잘려 나간 조각 { f, k:잘린 단계 } — 되돌리기 · 펼치기 때만 다시 보여요
    this.deform = null;  // 마지막에 종이를 부풀리는 모양 (별) — { k, fn }
  }
  clone() {
    const f = new Fold();
    f.facets = this.facets.map(x => ({ id: x.id, uv: x.uv.map(p => p.slice()), M: x.M.clone(), hist: Object.assign({}, x.hist), opk: Object.assign({}, x.opk), tags: x.tags.slice() }));
    f.nid = this.nid; f.recs = this.recs.slice(); f.ctx = Object.assign({}, this.ctx, { kites: this.ctx.kites.slice() });
    f.gone = this.gone.slice(); f.deform = this.deform;
    return f;
  }
  wpts(f, M) { M = M || f.M; return f.uv.map(([u, v]) => V3(u, v, 0).applyMatrix4(M)); }
  cen(f) { const P = this.wpts(f), c = V3(0, 0, 0); P.forEach(p => c.add(p)); return c.multiplyScalar(1 / P.length); }
  uvc(f) { let a = 0, b = 0; f.uv.forEach(p => { a += p[0]; b += p[1]; }); return [a / f.uv.length, b / f.uv.length]; }
  z(f) { return f.M.elements[14]; }
  zRange(list) { let lo = Infinity, hi = -Infinity; (list || this.facets).forEach(f => { const z = this.z(f); lo = Math.min(lo, z); hi = Math.max(hi, z); }); return [lo, hi]; }
  byId(id) { return this.facets.find(f => f.id === id); }
  setOf(rec) { return this.facets.filter(f => f.opk[rec.k] >= 0); }

  // 3-1. 접는 선(무한 직선)으로 조각 자르기 — 평평한 상태에서만 써요
  split(L, filter) {
    const out = []; let changed = false;
    this.facets.forEach(f => {
      if (filter && !filter(f)) { out.push(f); return; }
      const P = this.wpts(f);
      const s = P.map(p => L.d[0] * (p.y - L.p[1]) - L.d[1] * (p.x - L.p[0]));
      if (!(Math.max(...s) > 1e-6 && Math.min(...s) < -1e-6)) { out.push(f); return; }
      const A = [], B = [], n = f.uv.length;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, si = s[i], sj = s[j], ui = f.uv[i], uj = f.uv[j];
        if (si >= -1e-6) A.push(ui.slice());
        if (si <= 1e-6) B.push(ui.slice());
        if ((si > 1e-6 && sj < -1e-6) || (si < -1e-6 && sj > 1e-6)) {
          const t = si / (si - sj), q = [ui[0] + (uj[0] - ui[0]) * t, ui[1] + (uj[1] - ui[1]) * t];
          A.push(q); B.push(q.slice());
        }
      }
      [A, B].forEach(poly => {
        if (polyArea(poly) < 1e-9) return;
        out.push({ id: this.nid++, uv: poly, M: f.M.clone(), hist: Object.assign({}, f.hist), opk: Object.assign({}, f.opk), tags: f.tags.slice() });
      });
      changed = true;
    });
    this.facets = out;
    if (changed) this._adj = null;
  }
  // 3-2. 이웃 조각 (원래 종이에서 변을 맞대고 있는 조각)
  adj() {
    if (this._adj) return this._adj;
    const F = this.facets, map = new Map();
    F.forEach(f => map.set(f.id, []));
    const box = F.map(f => { const a = [9, 9, -9, -9]; f.uv.forEach(p => { a[0] = Math.min(a[0], p[0]); a[1] = Math.min(a[1], p[1]); a[2] = Math.max(a[2], p[0]); a[3] = Math.max(a[3], p[1]); }); return a; });
    for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) {
      const a = box[i], b = box[j];
      if (a[0] > b[2] + 1e-6 || b[0] > a[2] + 1e-6 || a[1] > b[3] + 1e-6 || b[1] > a[3] + 1e-6) continue;
      if (shareEdge(F[i].uv, F[j].uv)) { map.get(F[i].id).push(F[j]); map.get(F[j].id).push(F[i]); }
    }
    return (this._adj = map);
  }
  // 3-3. 이어진 조각 모으기 (접힐 한 덩어리 찾기)
  flood(seeds, pred) {
    const A = this.adj(), seen = new Set(), q = [], out = [];
    seeds.forEach(s => { if (s && !seen.has(s.id)) { seen.add(s.id); q.push(s); } });
    while (q.length) {
      const f = q.pop(); out.push(f);
      A.get(f.id).forEach(g => { if (!seen.has(g.id) && pred(g)) { seen.add(g.id); q.push(g); } });
    }
    return out;
  }
  // 3-4. 어떤 점에서 맨 위(또는 맨 아래)에 있는 조각
  at(x, y, filter, bottom) {
    let best = null, bz = bottom ? Infinity : -Infinity;
    this.facets.forEach(f => {
      if (filter && !filter(f)) return;
      if (!inPoly(x, y, this.wpts(f))) return;
      const z = this.z(f);
      if (bottom ? z < bz : z > bz) { bz = z; best = f; }
    });
    return best;
  }
  side(f, L) { const c = this.cen(f); return Math.sign(L.d[0] * (c.y - L.p[1]) - L.d[1] * (c.x - L.p[0])); }
  sideP(x, y, L) { return Math.sign(L.d[0] * (y - L.p[1]) - L.d[1] * (x - L.p[0])); }

  // 3-5. 단계 기록 시작 — 지금 모습을 기억해 두고 (되돌리기 · 펼치기에 써요)
  begin(rec) {
    const k = this.recs.length;
    rec.k = k; this.recs.push(rec);
    this.facets.forEach(f => { f.hist[k] = f.M.clone(); if (!(k in f.opk)) f.opk[k] = -1; });
    return rec;
  }
  // 3-6. 진행 값 t(0~1)일 때 조각의 위치
  pose(rec, f, t, out) {
    out = out || new THREE.Matrix4();
    if (rec.custom) return rec.custom(f, t, out, this);
    let j = f.opk[rec.k];
    out.copy(f.hist[rec.k]);
    if (j === undefined || j < 0) return out;
    const R = _m1.identity();
    while (j >= 0) { const op = rec.ops[j]; R.premultiply(opMat(op, t, _m2)); j = op.parent; }
    return out.premultiply(R);
  }
  // 3-7. 단계를 끝까지 접은 모습으로 확정
  bake(rec) {
    this.facets.forEach(f => {
      this.pose(rec, f, 1, f.M);
      if (rec.flat !== false) flatten(f.M);
      if (rec.after) rec.after(f);
    });
    if (rec.finish) rec.finish(this);
    if (rec.flat !== false) this.compress();
  }
  // 3-9. 종이 바깥 테두리 — 다른 조각과 맞닿지 않은 변 (가위로 자른 자리도 테두리가 돼요)
  border(f) {
    if (this._bk !== this.facets) { this._bk = this.facets; this._bmap = new Map(); }
    if (this._bmap.has(f.id)) return this._bmap.get(f.id);
    const nb = (this.adj().get(f.id) || []), n = f.uv.length, out = [];
    for (let i = 0; i < n; i++) {
      const e = [f.uv[i], f.uv[(i + 1) % n]];
      out.push(!nb.some(g => shareEdge(e, g.uv, true)));
    }
    this._bmap.set(f.id, out);
    return out;
  }
  // 3-8. 층 사이 간격 줄이기 — 순서는 그대로 두고 높이만 촘촘하게 (여러 번 접어도 두꺼워지지 않게)
  compress() {
    const zs = [...new Set(this.facets.map(f => Math.round(this.z(f) * 1e5)))].sort((a, b) => a - b);
    const rank = new Map(zs.map((z, i) => [z, i]));
    const mid = (zs.length - 1) / 2;
    this.facets.forEach(f => { f.M.elements[14] = (rank.get(Math.round(this.z(f) * 1e5)) - mid) * GAP; });
  }
}
// 도안마다 종이 모양 — 비행기는 A4 처럼 가로로 긴 직사각형 (가로 : 세로 = 1.41 : 1)
const PAPER_SHAPE = { plane: [[-1, -S2], [1, -S2], [1, S2], [-1, S2]] };
const newFold = model => new Fold(PAPER_SHAPE[model]);
const _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _m3 = new THREE.Matrix4(), _m4 = new THREE.Matrix4();
function opMat(op, t, out) {
  out = out || new THREE.Matrix4();
  out.makeTranslation(op.p.x, op.p.y, op.p.z);
  out.multiply(_m3.makeRotationAxis(op.d, op.ang * t));
  out.multiply(_m4.makeTranslation(-op.p.x, -op.p.y, -op.p.z));
  return out;
}
function flatten(M) {
  const e = M.elements;
  e[2] = 0; e[6] = 0; e[8] = 0; e[9] = 0; e[10] = e[10] < 0 ? -1 : 1;
  for (let i = 0; i < 16; i++) if (Math.abs(e[i]) < 1e-9) e[i] = 0;
}
function polyArea(P) { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; }
function inPoly(x, y, P) {
  let s = 0;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length];
    const c = (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
    if (Math.abs(c) < 1e-9) continue;
    if (s === 0) s = Math.sign(c); else if (Math.sign(c) !== s) return false;
  }
  return true;
}
function shareEdge(A, B, seg) {
  for (let i = 0; i < (seg ? 1 : A.length); i++) {
    const a0 = A[i], a1 = A[(i + 1) % A.length], dx = a1[0] - a0[0], dy = a1[1] - a0[1], len = Math.hypot(dx, dy);
    if (len < 1e-9) continue;
    for (let j = 0; j < B.length; j++) {
      const b0 = B[j], b1 = B[(j + 1) % B.length];
      const c0 = (dx * (b0[1] - a0[1]) - dy * (b0[0] - a0[0])) / len, c1 = (dx * (b1[1] - a0[1]) - dy * (b1[0] - a0[0])) / len;
      if (Math.abs(c0) > 1e-6 || Math.abs(c1) > 1e-6) continue;
      const t0 = ((b0[0] - a0[0]) * dx + (b0[1] - a0[1]) * dy) / (len * len), t1 = ((b1[0] - a0[0]) * dx + (b1[1] - a0[1]) * dy) / (len * len);
      if ((Math.min(1, Math.max(t0, t1)) - Math.max(0, Math.min(t0, t1))) * len > 1e-5) return true;
    }
  }
  return false;
}


/* ---------- 4. 접기 동작 도우미 ----------
   rec 하나 = 한 번의 접는 동작. 모두 "접는 선(L)"과 "어느 쪽을 접을지"로 정해요.
   L = { p:[x,y] 선 위의 한 점, d:[dx,dy] 선 방향 }
   handle = 손으로 잡고 끌 지점 (안내 점이 여기에 떠요) */
function line(a, b) { const d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(d[0], d[1]); return { p: a.slice(), d: [d[0] / l, d[1] / l] }; }
// 돌리는 방향: 'front' = 화면 쪽으로 넘어와요 (골짜기 접기), 'back' = 뒤로 넘어가요
function angSign(L, pz, x, y, dir) {
  const op = { p: V3(L.p[0], L.p[1], pz), d: V3(L.d[0], L.d[1], 0), ang: Math.PI / 2 };
  const v = V3(x, y, pz).applyMatrix4(opMat(op, 1));
  return ((v.z - pz > 0) === (dir === 'front')) ? 1 : -1;
}
function hingeOp(L, z, sx, sy, dir, ang, parent) {
  return { p: V3(L.p[0], L.p[1], z), d: V3(L.d[0], L.d[1], 0), ang: (ang || Math.PI) * angSign(L, z, sx, sy, dir), parent: parent === undefined ? -1 : parent };
}
function handleOf(F, pt, set) {
  const ids = new Set(set.map(f => f.id));
  let f = F.at(pt[0], pt[1], g => ids.has(g.id));
  if (!f) { let bd = Infinity; set.forEach(g => F.wpts(g).forEach(p => { const d = Math.hypot(p.x - pt[0], p.y - pt[1]); if (d < bd) { bd = d; f = g; } })); }
  const uv = V3(pt[0], pt[1], F.z(f)).applyMatrix4(f.M.clone().invert());
  return { fid: f.id, uv: [uv.x, uv.y] };
}

// 4-1. 반 접기 (한 덩어리를 선을 축으로 180도 넘기기)
function simpleFold(F, o) {
  const L = o.line, filt = o.filter || (() => true);
  F.split(L, null);
  const sg = F.sideP(o.seed[0], o.seed[1], L);
  const pred = f => filt(f) && F.side(f, L) === sg;
  const seed = F.at(o.seed[0], o.seed[1], pred, o.bottom);
  if (!seed) return null;
  const set = o.all ? F.facets.filter(pred) : F.flood([seed], pred);
  const [zl, zh] = F.zRange();
  const z = o.dir === 'back' ? zl - GAP * 0.5 : zh + GAP * 0.5;
  const rec = { ops: [hingeOp(L, z, o.seed[0], o.seed[1], o.dir || 'front')], line: L, crease: o.crease };
  F.begin(rec);
  set.forEach(f => { f.opk[rec.k] = 0; });
  rec.handle = handleOf(F, o.handle, set);
  return rec;
}
// 4-2. 안으로 뒤집어 접기 (목 · 꼬리 · 머리) — 앞쪽 층과 뒤쪽 층이 서로 반대로 돌아 안으로 들어가요
function reverseFold(F, o) {
  const L = o.line, filt = o.filter || (() => true);
  F.split(L, null);
  const sg = F.sideP(o.seed[0], o.seed[1], L);
  const pred = f => filt(f) && F.side(f, L) === sg;
  const set = F.flood([F.at(o.seed[0], o.seed[1], pred)], pred);
  const [sl, sh] = F.zRange(set), mid = (sl + sh) / 2, squeeze = o.squeeze || 0.45;
  const rec = { ops: [hingeOp(L, mid, o.seed[0], o.seed[1], 'back'), hingeOp(L, mid, o.seed[0], o.seed[1], 'front')], line: L };
  rec.after = f => { if (f.opk[rec.k] >= 0) { const e = f.M.elements; e[14] = mid + (e[14] - mid) * squeeze; } };
  F.begin(rec);
  set.forEach(f => { f.opk[rec.k] = F.z(f) > mid ? 0 : 1; });
  rec.handle = handleOf(F, o.handle, set);
  return rec;
}
// 4-3. 종이 뒤집기 (세로 가운데 선을 축으로 전체를 넘겨요)
function turnOver(F) {
  const [zl, zh] = F.zRange(), L = { p: [0, 0], d: [0, 1] };
  const rec = { ops: [hingeOp(L, (zl + zh) / 2, 0.5, 0, 'front')], line: null, turn: true };
  F.begin(rec);
  F.facets.forEach(f => { f.opk[rec.k] = 0; });
  let best = [0, 0], bx = -Infinity;
  F.facets.forEach(f => F.wpts(f).forEach(p => { if (p.x > bx + 1e-6 || (Math.abs(p.x - bx) < 1e-6 && Math.abs(p.y) < Math.abs(best[1]))) { bx = p.x; best = [p.x, p.y]; } }));
  rec.handle = handleOf(F, [best[0] - 0.02, best[1]], F.facets);
  return rec;
}
// 4-4. 펴기 — 앞에서 접은 단계(recs)를 거꾸로 돌려요
function unfold(F, recs) {
  const rec = {
    line: null,
    custom(f, t, out, Fd) {
      for (const r of recs) if (f.opk[r.k] >= 0) return Fd.pose(r, f, 1 - t, out);
      return out.copy(f.hist[rec.k]);
    }
  };
  F.begin(rec);
  // 펴고 나면 그 단계들 전의 모습으로 (층 높이까지 그대로 — 사이에 정리된 높이 때문에 층 순서가 꼬이지 않게)
  const k0 = Math.min(...recs.map(r => r.k));
  rec.after = f => { if (f.hist[k0]) f.M.copy(f.hist[k0]); };
  return rec;
}
// 4-5. 모아 접기 (사각 기본형) — 접힌 자국 8개를 따라 네 모서리가 한 점으로 모여요
//      가운데 점에서 뻗은 자국(대각선 4 · 가운데선 4)의 방향을 시간에 따라 정하고,
//      자국 두 개 사이의 삼각형 조각을 그 방향에 맞춰 돌려요. (조각끼리 떨어지지 않아요)
function collapse(F) {
  const ray = a => V3(Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180), 0);
  const C = [45, 135, 225, 315], Mi = [0, 90, 180, 270];
  const secOf = f => { const c = F.cen(f); let a = Math.atan2(c.y, c.x) * 180 / Math.PI; if (a < 0) a += 360; return Math.floor(a / 45) % 8; };
  const zOrder = { 2: 1.5, 1: 0.5, 0: -0.5, 7: -1.5, 3: 1.5, 4: 0.5, 5: -0.5, 6: -1.5 };
  const c = S2, e1 = V3(c, c, 0), e2 = V3(-c, c, 0), e3 = V3(0, 0, 1);
  const Gm = new THREE.Matrix4().makeBasis(V3(1, 0, 0), V3(0, 0, 1), V3(0, -1, 0)).multiply(new THREE.Matrix4().makeBasis(e1, e2, e3).transpose());
  const qG = new THREE.Quaternion().setFromRotationMatrix(Gm), q0 = new THREE.Quaternion();
  const sm = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  const dir = (pol, az) => V3(Math.sin(pol) * Math.cos(az), Math.sin(pol) * Math.sin(az), Math.cos(pol));
  const frame = (a, b, out) => { const x = a.clone().normalize(), z = a.clone().cross(b).normalize(), y = z.clone().cross(x); return out.makeBasis(x, y, z); };
  const fr0 = [], tgt = [45, 45, 225, 225];
  for (let s = 0; s < 8; s++) fr0.push(frame(ray(45 * s), ray(45 * s + 45), new THREE.Matrix4()).transpose());
  const R = new THREE.Matrix4(), Gt = new THREE.Matrix4(), T = new THREE.Matrix4();
  const rec = {
    line: null,
    custom(f, t, out) {
      const s = f.opk[rec.k];
      const s1 = sm(t / 0.55), s2 = sm((t - 0.45) / 0.55);
      const al = (Math.PI / 2) * (1 - s1);
      const Rr = Math.hypot(Math.cos(al), c * Math.sin(al)), ph = Math.atan2(c * Math.sin(al), Math.cos(al));
      const be = ph + Math.acos(Math.min(1, c / Rr));
      const corner = i => dir(al, C[i] * Math.PI / 180);
      const mid = i => dir(be, (Mi[i] + (tgt[i] - Mi[i]) * s2) * Math.PI / 180);
      const rA = s % 2 === 0 ? mid(s / 2) : corner((s - 1) / 2);
      const rB = s % 2 === 0 ? corner(s / 2) : mid(((s + 1) / 2) % 4);
      frame(rA, rB, R).multiply(fr0[s]);
      const g = sm((t - 0.35) / 0.65);
      Gt.makeRotationFromQuaternion(q0.clone().slerp(qG, g));
      const sep = e2.clone().multiplyScalar(zOrder[s] * GAP * 2 * s2);
      out.copy(f.hist[rec.k]);
      out.elements[14] = 0;
      out.premultiply(R).premultiply(T.makeTranslation(sep.x, sep.y, sep.z)).premultiply(Gt).premultiply(T.makeTranslation(0, S2 * g, 0));
      return out;
    }
  };
  F.begin(rec);
  F.facets.forEach(f => { f.opk[rec.k] = secOf(f); });
  rec.handle = handleOf(F, [-0.98, 0.98], F.facets);
  return rec;
}
// 4-6. 사각 기본형에서 쓰는 점들 (T 위 · B 아래 · L0/R0 양옆 · K/K2 가로 접는 선의 양 끝)
const PT = { B: [0, -S2], L0: [-S2, 0], R0: [S2, 0], K: [-(Math.SQRT2 - 1), 1 - S2], K2: [Math.SQRT2 - 1, 1 - S2] };

function kite(F, side) {
  const k = side < 0 ? PT.K : PT.K2;
  const r = simpleFold(F, { line: line(PT.B, k), seed: [(k[0] + side * S2) / 3, (k[1] + PT.B[1]) / 3], handle: [side * (S2 - 0.01), 0] });
  F.ctx.kites.push(r.k);
  return r;
}
// 4-7. 꽃잎 접기 — 아래 꼭짓점을 위로 들어 올리면, 양옆이 접힌 자국을 따라 가운데로 모여요
function petal(F, tag) {
  const top = F.at(0, -0.6), [cu, cv] = F.uvc(top), qu = Math.sign(cu), qv = Math.sign(cv);
  const inQ = f => { const [u, v] = F.uvc(f); return Math.sign(u) === qu && Math.sign(v) === qv; };
  const H = { p: [0, PT.K[1]], d: [1, 0] }, BL = line(PT.B, PT.K), BR = line(PT.B, PT.K2);
  F.split(H);
  const below = f => F.cen(f).y < PT.K[1];
  const sL = F.sideP(PT.L0[0], PT.L0[1], BL), sR = F.sideP(PT.R0[0], PT.R0[1], BR);
  const lift = F.facets.filter(f => inQ(f) && below(f));
  const cL = lift.filter(f => F.side(f, BL) === sL), cR = lift.filter(f => F.side(f, BR) === sR);
  const pL = f => !inQ(f) && below(f) && F.side(f, BL) === sL, pR = f => !inQ(f) && below(f) && F.side(f, BR) === sR;
  const A = F.adj();
  const nb = (set, pred) => { const s = []; set.forEach(f => A.get(f.id).forEach(g => { if (pred(g)) s.push(g); })); return s; };
  const Lp = F.flood(nb(cL, pL), pL), Rp = F.flood(nb(cR, pR), pR);
  const zh = F.zRange()[1], lh = F.zRange(lift)[1];
  const rec = {
    line: H,
    ops: [
      hingeOp(H, zh + GAP * 0.5, 0, -0.6, 'front'),
      hingeOp(BL, lh - GAP * 0.25, PT.L0[0] * 0.9, 0, 'back', Math.PI, 0),
      hingeOp(BR, lh - GAP * 0.25, PT.R0[0] * 0.9, 0, 'back', Math.PI, 0),
      hingeOp(BL, F.zRange(Lp)[1] + GAP * 0.3, PT.L0[0] * 0.9, 0, 'front'),
      hingeOp(BR, F.zRange(Rp)[1] + GAP * 0.3, PT.R0[0] * 0.9, 0, 'front')
    ]
  };
  F.begin(rec);
  lift.forEach(f => { f.opk[rec.k] = 0; f.tags.push(tag); });
  cL.forEach(f => { f.opk[rec.k] = 1; }); cR.forEach(f => { f.opk[rec.k] = 2; });
  Lp.forEach(f => { f.opk[rec.k] = 3; }); Rp.forEach(f => { f.opk[rec.k] = 4; });
  rec.handle = handleOf(F, [0, -S2 + 0.02], lift);
  return rec;
}
// 4-8. 다리 가늘게 접기
function narrow(F, side) {
  const k = side < 0 ? PT.K : PT.K2;
  const a = [k[0] - PT.B[0], k[1] - PT.B[1]], la = Math.hypot(a[0], a[1]);
  const d = [a[0] / la, a[1] / la + 1], ld = Math.hypot(d[0], d[1]);
  const L = { p: PT.B.slice(), d: [d[0] / ld, d[1] / ld] }, y = -0.05;
  const xe = PT.B[0] + a[0] / a[1] * (y - PT.B[1]), xc = PT.B[0] + L.d[0] / L.d[1] * (y - PT.B[1]);
  return simpleFold(F, { line: L, seed: [(xe + xc) / 2, y], handle: [k[0] - side * 0.02, k[1] - 0.012] });
}
// 4-8-1. 목 · 꼬리 (다리를 안으로 뒤집어 올리기)
function legReverse(F, side) {
  // 그림 9~10 처럼: 목(왼쪽)은 거의 똑바로 서고, 꼬리(오른쪽)는 옆으로 길게 뻗어요
  const phi = (side < 0 ? 10 : 35) * Math.PI / 180;
  const L = { p: [0, 0.24], d: [side * Math.cos(phi), -Math.sin(phi)] };
  const r = reverseFold(F, { line: L, seed: [side * 0.03, -0.55], handle: [side * 0.004, -S2 + 0.02], filter: f => side * F.cen(f).x > 0 });
  if (side < 0) F.ctx.neck = r.k;
  return r;
}
// 4-9. 머리 (목 끝을 안으로 뒤집어 꺾기)
function headReverse(F) {
  const nk = F.recs[F.ctx.neck], set = F.setOf(nk), L0 = nk.line;
  let tip = null, bd = -1;
  set.forEach(f => F.wpts(f).forEach(p => { const d = Math.abs(L0.d[0] * (p.y - L0.p[1]) - L0.d[1] * (p.x - L0.p[0])); if (d > bd) { bd = d; tip = [p.x, p.y]; } }));
  let bx = 0, by = 0, bn = 0;
  set.forEach(f => F.wpts(f).forEach(p => { if (Math.hypot(p.x - tip[0], p.y - tip[1]) > 0.05) { bx += p.x; by += p.y; bn++; } }));
  let ax = [tip[0] - bx / bn, tip[1] - by / bn]; const la = Math.hypot(ax[0], ax[1]); ax = [ax[0] / la, ax[1] / la];
  const s = Math.sign(ax[0]) || 1, rot = -37 * s * Math.PI / 180;
  const c = [tip[0] - ax[0] * 0.17, tip[1] - ax[1] * 0.17];
  const L = { p: c, d: [ax[0] * Math.cos(rot) - ax[1] * Math.sin(rot), ax[0] * Math.sin(rot) + ax[1] * Math.cos(rot)] };
  return reverseFold(F, { line: L, seed: [tip[0] - ax[0] * 0.05, tip[1] - ax[1] * 0.05], handle: [tip[0] - ax[0] * 0.015, tip[1] - ax[1] * 0.015], squeeze: 0.6, filter: f => f.opk[nk.k] >= 0 });
}
// 4-10. 날개 펼치기 (꽃잎 접기로 올린 두 날개를 앞뒤로 내려요 — 마지막 단계라 평평하지 않아요)
function wings(F) {
  const H = { p: [0, PT.K[1]], d: [1, 0] };
  const a = F.facets.filter(f => f.tags.includes('wingF')), b = F.facets.filter(f => f.tags.includes('wingB'));
  const front = F.zRange(a)[1] > F.zRange(b)[1] ? a : b, back = front === a ? b : a;
  const rec = { line: H, flat: false, ops: [hingeOp(H, F.zRange(front)[0], 0, 1, 'front', 1.32), hingeOp(H, F.zRange(back)[1], 0, 1, 'back', 1.32)] };
  F.begin(rec);
  front.forEach(f => { f.opk[rec.k] = 0; }); back.forEach(f => { f.opk[rec.k] = 1; });
  rec.handle = handleOf(F, [0, 1.25], front);
  return rec;
}


// 4-11. 여러 곳을 한 번에 접기 (예: 네 모서리를 동시에) — o = [선의 점1, 점2, 잡을 점, 방향, 거르기, 각도, 모든 층]
function multiFold(F, list, handlePt) {
  list.forEach(o => F.split(o.line, null));
  const [zl, zh] = F.zRange();
  const rec = { ops: [], line: list[0].line };
  const sets = list.map((o, i) => {
    const filt = o.filter || (() => true);
    const sg = F.sideP(o.seed[0], o.seed[1], o.line);
    const pred = f => filt(f) && F.side(f, o.line) === sg;
    const set = o.all ? F.facets.filter(pred) : F.flood([F.at(o.seed[0], o.seed[1], pred)], pred);
    const z = o.dir === 'back' ? zl - GAP * (0.5 + i * 0.1) : zh + GAP * (0.5 + i * 0.1);
    rec.ops.push(hingeOp(o.line, z, o.seed[0], o.seed[1], o.dir || 'front', o.ang));
    return set;
  });
  if (list.some(o => o.ang)) rec.flat = false;
  F.begin(rec);
  sets.forEach((set, i) => set.forEach(f => { f.opk[rec.k] = i; }));
  rec.handle = handleOf(F, handlePt || list[0].seed, sets[0]);
  return rec;
}
// 짧게 쓰는 도우미: fd = 선 하나로 접기, mf = 여러 선으로 한 번에 접기
const fd = (a, b, seed, handle, dir, filter, all, bottom) => F => simpleFold(F, { line: line(a, b), seed, handle: handle || seed, dir, filter: filter && (f => filter(F, f)), all, bottom });
const mf = (list, h) => F => multiFold(F, list.map(o => ({ line: line(o[0], o[1]), seed: o[2], dir: o[3], filter: o[4] && (f => o[4](F, f)), ang: o[5] || 0, all: o[6] })), h);
// 4-12. 종이를 그 자리에서 돌리기 (손으로 끌지 않고 저절로)
function rotateAll(F, deg) {
  const rec = { line: null, ops: [{ p: V3(0, 0, 0), d: V3(0, 0, 1), ang: deg * Math.PI / 180, parent: -1 }] };
  F.begin(rec); F.facets.forEach(f => { f.opk[rec.k] = 0; });
  return rec;
}
// 4-13. 가위로 자르기 — 선을 따라 모든 층을 한 번에 잘라요. drop 쪽 조각은 떨어져 나가요
//        (잘린 조각은 F.gone 에 남아서, 되돌리기 · 펼쳐 보기 때 다시 붙는 모습이 보여요)
function cutPaper(F, o) {
  const cuts = o.cuts || [{ line: o.line, drop: o.drop }];
  cuts.forEach(c => F.split(c.line, null));
  const which = f => { for (let i = 0; i < cuts.length; i++) if (F.side(f, cuts[i].line) === F.sideP(cuts[i].drop[0], cuts[i].drop[1], cuts[i].line)) return i; return -1; };
  const set = F.facets.filter(f => which(f) >= 0);
  if (!set.length || set.length === F.facets.length) return null;
  // 떨어지는 방향: 잘린 쪽으로 살짝 + 아래로
  const away = cuts.map(c => { const L = c.line, sg = F.sideP(c.drop[0], c.drop[1], L); return [-L.d[1] * sg, L.d[0] * sg]; });
  const rec = {
    line: cuts[0].line, cut: true,
    custom(f, t, out) {
      out.copy(f.hist[rec.k]);
      const i = f.opk[rec.k];
      if (!(i >= 0)) return out;
      const k = t * t, n = away[i];
      return out.premultiply(_m2.makeTranslation(n[0] * 0.5 * t, n[1] * 0.5 * t - 1.6 * k, -0.4 * t));
    }
  };
  F.begin(rec);
  set.forEach(f => { f.opk[rec.k] = which(f); });
  rec.finish = Fd => {
    const ids = new Set(set.map(f => f.id));
    Fd.facets.forEach(f => { if (ids.has(f.id)) Fd.gone.push({ f, k: rec.k }); });
    Fd.facets = Fd.facets.filter(f => !ids.has(f.id)); Fd._adj = null;
  };
  rec.handle = handleOf(F, o.handle || cuts[0].drop, set);
  return rec;
}
// 4-14. 한 점에 모인 접는 선들을 따라 모아 접기 (물풍선 · 고깔 벌리기 등)
//   o.A = 모이는 점, o.rays = { 이름: t => 방향 }, o.groups = [{ pick, a, b, z }]
//   덩어리마다 두 선(a, b)의 방향으로 자리를 정해요. 이웃 덩어리와 같은 선을 쓰니 움직이는 동안에도 종이가 떨어지지 않아요.
//   z = 다 접은 뒤의 층 순서 (클수록 위)
function rayMorph(F, o) {
  const [zl, zh] = F.zRange(), zm = (zl + zh) / 2;
  const A = V3(o.A[0], o.A[1], zm);
  const span = (zh - zl) * 0.3 + GAP * 2;
  const basis = (a, b, out) => { const n = a.clone().cross(b).normalize(); return out.makeBasis(a, b, n); };
  const inv0 = o.groups.map(g => basis(o.rays[g.a](0), o.rays[g.b](0), new THREE.Matrix4()).invert());
  const Lm = new THREE.Matrix4(), Tm = new THREE.Matrix4();
  const sm = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  const rec = {
    line: null,
    custom(f, t, out) {
      out.copy(f.hist[rec.k]);
      const i = f.opk[rec.k];
      if (!(i >= 0)) return out;
      const g = o.groups[i];
      basis(o.rays[g.a](t), o.rays[g.b](t), Lm).multiply(inv0[i]);
      out.premultiply(Tm.makeTranslation(-A.x, -A.y, -A.z)).premultiply(Lm).premultiply(Tm.makeTranslation(A.x, A.y, A.z));
      const e = out.elements, zEnd = zm + (g.z || 0) * span + (e[14] - zm) * 0.3;
      e[14] += (zEnd - e[14]) * sm((t - 0.6) / 0.4);
      return out;
    }
  };
  F.begin(rec);
  F.facets.forEach(f => { for (let i = 0; i < o.groups.length; i++) if (o.groups[i].pick(F, f)) { f.opk[rec.k] = i; break; } });
  rec.handle = handleOf(F, o.handle, F.facets.filter(f => f.opk[rec.k] >= 0));
  // 잡는 점은 처음 자리 → 다 접힌 자리로 곧게 움직여요 (종이는 입체로 벌어졌다 눌리지만, 손은 곧게 끌면 돼요)
  const hf = F.byId(rec.handle.fid), hp = V3(rec.handle.uv[0], rec.handle.uv[1], 0);
  const p0 = hp.clone().applyMatrix4(rec.custom(hf, 0, new THREE.Matrix4())), p1 = hp.clone().applyMatrix4(rec.custom(hf, 1, new THREE.Matrix4()));
  const zTop = zh + 0.01;
  rec.handlePath = t => V3(p0.x + (p1.x - p0.x) * t, p0.y + (p1.y - p0.y) * t, zTop);
  return rec;
}
// 4-15. 물풍선 모아 접기 — 점 C 에서 뻗은 접힌 자국 8개를 따라, 위쪽이 앞으로 내려오고 양옆이 안으로 들어가요
//   아래쪽(C 아래 세모와 그 밑 종이)은 그대로 있어요. s = C 에서 꼭짓점까지 가로 거리 (자국 방향만 써요)
//   움직임은 실제 종이처럼 각 조각이 휘지 않게 계산해요 (옆 조각이 안쪽으로 들어가는 각도 θ 에 맞춰 위쪽이 내려와요)
const _wbCache = [];
function wbGamma(th) {
  const f = g => 0.5 * (1 + Math.cos(th)) + 0.5 * Math.cos(g) * (Math.cos(th) - 1) + S2 * Math.sin(g) * Math.sin(th) - 1;
  if (th < 1e-4) return 0;
  if (th > Math.PI - 1e-4) return Math.PI;
  let lo = 1e-5, hi = th;
  if (f(lo) * f(hi) > 0) return th;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (f(lo) * f(m) <= 0) hi = m; else lo = m; }
  return (lo + hi) / 2;
}
function waterbomb(F, C, below, handle) {
  const sm = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  const th = t => Math.PI * sm(t), ga = t => wbGamma(th(t)), s = S2;
  const rays = {
    d225: () => V3(-s, -s, 0), d315: () => V3(s, -s, 0),
    m180: t => { const a = th(t); return V3(-0.5 - 0.5 * Math.cos(a), -0.5 + 0.5 * Math.cos(a), s * Math.sin(a)); },
    m0: t => { const a = th(t); return V3(0.5 + 0.5 * Math.cos(a), -0.5 + 0.5 * Math.cos(a), s * Math.sin(a)); },
    d135: t => { const g = ga(t); return V3(-s, s * Math.cos(g), s * Math.sin(g)); },
    d45: t => { const g = ga(t); return V3(s, s * Math.cos(g), s * Math.sin(g)); }
  };
  const ang = (F2, f) => { const c = F2.cen(f); let a = Math.atan2(c.y - C[1], c.x - C[0]) * 180 / Math.PI; return a < 0 ? a + 360 : a; };
  const inTop = (F2, f) => !below(F2, f);
  const sec = (lo, hi) => (F2, f) => inTop(F2, f) && ang(F2, f) > lo && ang(F2, f) < hi;
  return rayMorph(F, { A: C, rays, handle, groups: [
    { pick: sec(45, 135), a: 'd135', b: 'd45', z: 3 },     // 위 가운데 — 앞으로 내려와 맨 위
    { pick: sec(135, 180), a: 'd135', b: 'm180', z: 2 },   // 왼쪽 위 — 안으로
    { pick: sec(180, 225), a: 'm180', b: 'd225', z: 1 },   // 왼쪽 아래 — 안으로
    { pick: sec(0, 45), a: 'm0', b: 'd45', z: 2 },
    { pick: sec(315, 360.1), a: 'd315', b: 'm0', z: 1 }
  ] });
}


/* ---------- 5. 도안: 종이학 ----------
   단계 하나 = { title, desc, ph:[동작들], drag: 손으로 끄는 동작 번호 }
   drag 가 아닌 동작(펴기 등)은 저절로 움직여요. */
const U1 = F => unfold(F, [F.recs[F.recs.length - 1]]);
const U2 = F => unfold(F, F.ctx.kites.splice(-2).map(k => F.recs[k]));
const CRANE_STEPS = [
  { title: '반으로 접었다 펴기', desc: '반짝이는 점(아래 가장자리)을 위로 끌어 올려 반으로 접어요. 자국만 남기고 다시 펴져요.',
    ph: [F => simpleFold(F, { line: { p: [0, 0], d: [1, 0] }, seed: [0, -0.9], handle: [0, -0.99], crease: true }), U1], drag: 0 },
  { title: '옆으로 반 접었다 펴기', desc: '왼쪽 가장자리를 오른쪽 끝까지 끌어 접어요.',
    ph: [F => simpleFold(F, { line: { p: [0, 0], d: [0, 1] }, seed: [-0.9, 0], handle: [-0.99, 0], crease: true }), U1], drag: 0 },
  { title: '종이 뒤집기', desc: '오른쪽 끝을 잡고 왼쪽으로 넘겨 종이를 뒤집어요.', ph: [turnOver], drag: 0 },
  { title: '대각선으로 접었다 펴기', desc: '오른쪽 아래 꼭짓점을 왼쪽 위 꼭짓점까지 끌어요.',
    ph: [F => simpleFold(F, { line: line([-1, -1], [1, 1]), seed: [0.6, -0.6], handle: [0.98, -0.98], crease: true }), U1], drag: 0 },
  { title: '반대쪽 대각선도', desc: '왼쪽 아래 꼭짓점을 오른쪽 위 꼭짓점까지 끌어요.',
    ph: [F => simpleFold(F, { line: line([-1, 1], [1, -1]), seed: [-0.6, -0.6], handle: [-0.98, -0.98], crease: true }), U1], drag: 0 },
  { title: '접어 모으기', desc: '왼쪽 위 꼭짓점을 아래로 끌어내리면, 접힌 자국을 따라 종이가 오므라들며 마름모가 돼요.', ph: [collapse], drag: 0 },
  { title: '왼쪽을 가운데로', desc: '앞장의 왼쪽 끝을 가운데 선까지 접어요.', ph: [F => kite(F, -1)], drag: 0 },
  { title: '오른쪽도 가운데로', desc: '앞장의 오른쪽 끝도 가운데 선까지 접어요.', ph: [F => kite(F, 1)], drag: 0 },
  { title: '꽃잎 접기', desc: '접은 곳이 다시 펴지면, 아래 꼭짓점을 위로 끝까지 들어 올려요. 양옆이 가운데로 모여요.',
    ph: [U2, F => petal(F, 'wingF')], drag: 1 },
  { title: '뒤집기', desc: '오른쪽 끝을 왼쪽으로 넘겨 뒤집어요.', ph: [turnOver], drag: 0 },
  { title: '왼쪽을 가운데로', desc: '이쪽 면도 똑같이, 왼쪽 끝을 가운데 선까지 접어요.', ph: [F => kite(F, -1)], drag: 0 },
  { title: '오른쪽도 가운데로', desc: '오른쪽 끝도 가운데 선까지 접어요.', ph: [F => kite(F, 1)], drag: 0 },
  { title: '꽃잎 접기', desc: '아래 꼭짓점을 위로 끝까지 들어 올려요. 이제 학의 기본 모양이 돼요.',
    ph: [U2, F => petal(F, 'wingB')], drag: 1 },
  { title: '다리 가늘게 (왼쪽)', desc: '아래쪽 앞장의 왼쪽 가장자리를 가운데 선에 맞춰 접어요.', ph: [F => narrow(F, -1)], drag: 0 },
  { title: '다리 가늘게 (오른쪽)', desc: '오른쪽 가장자리도 가운데 선에 맞춰 접어요.', ph: [F => narrow(F, 1)], drag: 0 },
  { title: '뒤집기', desc: '한 번 더 뒤집어요.', ph: [turnOver], drag: 0 },
  { title: '다리 가늘게 (왼쪽)', desc: '이쪽도 왼쪽 가장자리를 가운데 선에 맞춰 접어요.', ph: [F => narrow(F, -1)], drag: 0 },
  { title: '다리 가늘게 (오른쪽)', desc: '오른쪽 가장자리도 가운데 선에 맞춰 접어요.', ph: [F => narrow(F, 1)], drag: 0 },
  { title: '목 만들기', desc: '왼쪽 다리 끝을 위로 끌어 올려요. 안쪽으로 뒤집히며 목이 돼요.', ph: [F => legReverse(F, -1)], drag: 0 },
  { title: '꼬리 만들기', desc: '오른쪽 다리 끝도 위로 끌어 올려 꼬리를 만들어요.', ph: [F => legReverse(F, 1)], drag: 0 },
  { title: '머리 만들기', desc: '목 끝을 바깥 아래로 살짝 꺾어 머리를 만들어요.', ph: [headReverse], drag: 0 },
  { title: '날개 펼치기', desc: '위로 솟은 날개를 앞으로 끌어 내려요. 뒤 날개도 함께 펼쳐져요.', ph: [wings], drag: 0 }
];

/* ---------- 5-1. 도안: 하트 · 행운의 별 · 비행기 · 나비 ----------
   다 접었을 때 색 있는 면이 바깥으로 보이도록, 도안마다 시작 면을 맞춰 두었어요.
   종이는 처음부터 끝까지 한 장으로 이어져 있어요 (가위로 자르는 별만 잘린 조각이 떨어져 나가요). */
const R2 = Math.SQRT2, H2 = R2 / 2;
const FLIP0 = { title: '뒤집고 시작하기', desc: '오른쪽 끝을 잡고 왼쪽으로 넘겨요. 색 있는 면이 아래로 가요.', ph: [turnOver], drag: 0 };
// 하트 (참고 도안 15단계) — 흰 면이 위로 오게 마름모로 놓고 시작해요
//   봉우리 모서리 접기: 겹친 종이를 모두 함께, 화면 쪽(앞)으로 접어요. 마지막에 뒤집으면 뒤로 숨어요
const heartFold = (side, kind) => F => {
  const pick = (F2, f) => side * F2.cen(f).x > 0;
  if (kind === 'top') return multiFold(F, [{ line: line([-1, 0.93], [1, 0.93]), seed: [side * 0.354, 1.03], dir: 'front', filter: f => pick(F, f), all: true }], [side * 0.354, 1.045]);
  const x = side * 0.74;
  return multiFold(F, [{ line: line([x, 0], [x, 1]), seed: [side * 0.85, 0.53], dir: 'front', filter: f => pick(F, f), all: true }], [side * 0.87, 0.53]);
};
const HEART_STEPS = [
  { title: '뒤집어 마름모로 놓기', desc: '오른쪽 끝을 잡고 왼쪽으로 넘겨요. 흰 면이 위로 오고, 종이가 마름모로 돌아가요.', ph: [turnOver, F => rotateAll(F, 45)], drag: 0 },
  { title: '반으로 접었다 펴기', desc: '오른쪽 꼭짓점을 왼쪽 꼭짓점까지 넘겨 반으로 접어요. 자국만 남기고 다시 펴져요.',
    ph: [F => simpleFold(F, { line: { p: [0, 0], d: [0, 1] }, seed: [1, 0], handle: [R2 - 0.02, 0], crease: true }), U1], drag: 0 },
  { title: '반대쪽도 접었다 펴기', desc: '아래 꼭짓점을 위 꼭짓점까지 올려 접어요. 자국만 남기고 다시 펴져요.',
    ph: [F => simpleFold(F, { line: { p: [0, 0], d: [1, 0] }, seed: [0, -1], handle: [0, -R2 + 0.02], crease: true }), U1], drag: 0 },
  { title: '위 꼭짓점을 가운데로', desc: '위 꼭짓점을 가운데 점까지 내려 접어요. (위쪽 점선)', ph: [fd([-1, H2], [1, H2], [0, 1.2], [0, R2 - 0.02])], drag: 0 },
  { title: '아래 꼭짓점을 위로', desc: '아래 꼭짓점을 방금 접은 위쪽 가장자리까지 올려 접어요. (아래쪽 점선)', ph: [fd([-1, -H2 / 2], [1, -H2 / 2], [0, -1.1], [0, -R2 + 0.02])], drag: 0 },
  { title: '오른쪽 올려 접기', desc: '오른쪽 아래 가장자리를 가운데 선에 맞춰 위로 올려 접어요.', ph: [fd([0, -H2 / 2], [1, 1 - H2 / 2], [1.0, 0], [R2 - 0.02, 0])], drag: 0 },
  { title: '왼쪽도 올려 접기', desc: '왼쪽도 똑같이 가운데 선에 맞춰 올려 접어요.', ph: [fd([0, -H2 / 2], [-1, 1 - H2 / 2], [-1.0, 0], [-R2 + 0.02, 0])], drag: 0 },
  { title: '뒤집기', desc: '오른쪽 끝을 잡고 왼쪽으로 넘겨 뒤집어요.', ph: [turnOver], drag: 0 },
  { title: '오른쪽 봉우리 위 접기', desc: '오른쪽 봉우리의 뾰족한 위쪽을 앞으로 조금 접어요.', ph: [heartFold(1, 'top')], drag: 0 },
  { title: '왼쪽 봉우리 위 접기', desc: '왼쪽 봉우리도 똑같이 접어요.', ph: [heartFold(-1, 'top')], drag: 0 },
  { title: '왼쪽 옆 모서리 접기', desc: '왼쪽 옆의 뾰족한 모서리를 앞으로 접어요.', ph: [heartFold(-1, 'side')], drag: 0 },
  { title: '오른쪽 옆 모서리 접기', desc: '오른쪽 옆 모서리도 접어요.', ph: [heartFold(1, 'side')], drag: 0 },
  { title: '뒤집으면 완성', desc: '한 번 더 뒤집으면 하트 완성!', ph: [turnOver], drag: 0 }
];
// 행운의 별 (참고 도안: Lucky Star) — 정사각형에서 긴 띠를 잘라, 오각형 매듭 → 띠 감기 → 끝 끼우기 → 눌러 부풀리기
//   띠 너비 SW, 오각형 한 변 SS (띠 너비 = 한 변 × sin72° 라서 감을 때마다 띠가 오각형에 딱 맞게 겹쳐요)
const SW = 0.18, SS = SW / Math.sin(2 * Math.PI / 5);
const STAR = (() => {
  // 띠 아래 가장자리(y = -1)에 한 변이 놓인 정오각형 — 왼쪽 끝에서 조금 떨어진 곳
  const R = SS / (2 * Math.sin(Math.PI / 5)), x0 = -1 + 0.16;
  const V = [];
  for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 - Math.PI / 5 + i * 2 * Math.PI / 5; V.push([R * Math.cos(a), R * Math.sin(a)]); }
  const dx = x0 - V[0][0], dy = -1 - V[0][1];
  const P = V.map(v => [v[0] + dx, v[1] + dy]);
  return { P, R, C: [dx, dy] };
})();
const starEdge = i => line(STAR.P[i % 5], STAR.P[(i + 1) % 5]);
// 띠 감기 한 번: 오각형 변 e 를 따라, 띠 끝 쪽(아직 감지 않은 부분)을 넘겨요
function starWrap(F, e, dir) {
  const L = starEdge(e);
  F.split(L, null);
  // 띠의 끝 조각 (원래 종이에서 x 가 가장 큰 곳)
  let end = null; F.facets.forEach(f => { if (!end || F.uvc(f)[0] > F.uvc(end)[0]) end = f; });
  const sg = F.side(end, L);
  const set = sg ? F.flood([end], f => F.side(f, L) === sg) : [];
  if (!set.length || set.length === F.facets.length) {   // 더 감을 띠가 없으면 가만히
    const r0 = { line: null, ops: [] }; F.begin(r0); r0.handle = handleOf(F, [F.cen(end).x, F.cen(end).y], [end]); return r0;
  }
  const [zl, zh] = F.zRange(), c = F.cen(end);
  const rec = { ops: [hingeOp(L, dir === 'back' ? zl - GAP * 0.5 : zh + GAP * 0.5, c.x, c.y, dir)], line: L };
  F.begin(rec);
  set.forEach(f => { f.opk[rec.k] = 0; });
  rec.handle = handleOf(F, [c.x, c.y], set);
  return rec;
}
// 감는 순서: 변 1 → 3 → 0 → 2 → 4 → 1 … (뒤 · 앞 번갈아)
const STAR_ORDER = [1, 3, 0, 2, 4];
const starWraps = (from, n) => Array.from({ length: n }, (_, i) => F => starWrap(F, STAR_ORDER[(from + i) % 5], (from + i) % 2 ? 'front' : 'back'));
// 별 부풀리기 — 오각형 변 가운데를 안쪽으로 누르면 가운데가 볼록 솟아요 (앞면은 앞으로, 뒷면은 뒤로)
function starPuff(F) {
  const C = STAR.C, R = STAR.R;
  for (let i = 0; i < 5; i++) F.split(line(C, STAR.P[i]), null);
  const [zl, zh] = F.zRange(), zm = (zl + zh) / 2, half = Math.max(GAP, (zh - zl) / 2);
  const a0 = Math.atan2(STAR.P[0][1] - C[1], STAR.P[0][0] - C[0]);
  const fn = (p, f, t) => {
    const x = p.x - C[0], y = p.y - C[1], r = Math.hypot(x, y); if (r < 1e-9) { p.z = zm + (p.z - zm) / half * 0.42 * R * t; return; }
    const ph = Math.atan2(y, x) - a0, m = (1 + Math.cos(5 * ph)) / 2;        // 꼭짓점 1 · 변 가운데 0
    const k = 1 - 0.3 * (1 - m) * Math.min(1, r / (R * 0.81)) * t;
    p.x = C[0] + x * k; p.y = C[1] + y * k;
    const rho = Math.min(1, r / R);
    p.z = zm + (p.z - zm) * (1 + t * (0.42 * R * (1 - rho) * (1 - rho * 0.35) / half - 1) * (1 - rho * 0));
  };
  const rec = { line: null, flat: false, deform: fn, custom(f, t, out) { return out.copy(f.hist[rec.k]); } };
  F.begin(rec);
  rec.finish = Fd => { Fd.deform = { k: rec.k, fn }; };
  rec.handle = handleOf(F, [STAR.P[1][0] - 0.01, STAR.P[1][1] + 0.01], F.facets);
  // 끄는 길: 오른쪽 아래 변의 가운데를 손톱으로 눌러 안쪽으로 밀어 넣는 방향
  const m = [(STAR.P[1][0] + STAR.P[2][0]) / 2, (STAR.P[1][1] + STAR.P[2][1]) / 2];
  const zt = zh + 0.01;
  rec.handlePath = t => V3(m[0] + (C[0] - m[0]) * 0.45 * t, m[1] + (C[1] - m[1]) * 0.45 * t, zt);
  return rec;
}
const STAR_STEPS = [
  { title: '긴 띠 자르기', desc: '행운의 별은 긴 종이 띠로 접어요. 위쪽 종이를 잡고 위로 끌어 올리면 가위가 아래쪽 띠만 남기고 잘라요.',
    ph: [F => cutPaper(F, { cuts: [{ line: { p: [0, -1 + SW], d: [1, 0] }, drop: [0, 0] }], handle: [0.3, 0.3] })], drag: 0 },
  { title: '매듭 묶기', desc: '띠의 오른쪽을 잡고 넘겨요. 왼쪽 끝 가까이에 매듭이 생기며 납작한 오각형이 돼요.', dur: 0.5,
    ph: starWraps(0, 2), drag: 0 },
  { title: '끝 접어 넣기', desc: '매듭 밖으로 나온 짧은 끝을 뒤로 접어 매듭 안에 끼워 넣어요.',
    ph: [F => { const L = starEdge(4); F.split(L, null);
      let st = null; F.facets.forEach(f => { if (!st || F.uvc(f)[0] < F.uvc(st)[0]) st = f; });
      const sg = F.side(st, L), set = F.flood([st], f => F.side(f, L) === sg), [zl, zh] = F.zRange(), c = F.cen(st);
      const rec = { ops: [hingeOp(L, zl - GAP * 0.5, c.x, c.y, 'back')], line: L };
      F.begin(rec); set.forEach(f => { f.opk[rec.k] = 0; }); rec.handle = handleOf(F, [c.x - 0.02, c.y], set); return rec; }], drag: 0 },
  { title: '띠 감기', desc: '긴 띠를 오각형 둘레를 따라 감아요. 한 번 넘기면 나머지는 저절로 끝까지 감겨요.', dur: 0.32,
    ph: starWraps(2, 5), drag: 0 },
  { title: '눌러 부풀리기', desc: '오각형 변의 가운데를 손톱으로 살짝 눌러요. 가운데가 볼록 솟으며 행운의 별 완성!', ph: [starPuff], drag: 0 }
];
// 비행기 (참고 도안: 탈것 · 비행기 7단계) — 가로로 긴 직사각형 종이, 색 있는 면이 위
//   ① 가운데 자국 · 왼쪽 두 모서리를 가운데로  ② 뾰족한 끝을 점선대로 비켜서 넘기기  ③ 새 모서리를 가운데로
//   ④ 뾰족 나온 끝을 앞으로  ⑤ 뒤로 반 접기  ⑥ 날개를 수평이 되게 접기 (앞 · 뒤)  ⑦ 날개 펴서 완성
const PH = S2;          // 종이 반쪽 높이 (가로 2 : 세로 1.41)
const PC = -0.2;        // ② 비켜서 접는 세로선 위치 (세모 밑변보다 조금 오른쪽)
const PW = 0.25;        // ⑥ 날개 접는 선이 꼬리 쪽에서 닿는 높이
const PLANE_STEPS = [
  { title: '① 가운데 자국 내기', desc: '아래 가장자리를 위 가장자리까지 올려 접었다 펴요. 가운데에 가로 자국이 생겨요.',
    ph: [F => simpleFold(F, { line: { p: [0, 0], d: [1, 0] }, seed: [0, -0.6], handle: [0, -PH + 0.01], crease: true }), U1], drag: 0 },
  { title: '① 중심에 맞춰 접기', desc: '왼쪽 위 모서리를 가운데 선까지 내려 접어요. 아래 모서리도 이어서 접혀요.', dur: 0.6,
    ph: [fd([-1, 0], [-1 + PH, PH], [-0.95, 0.65], [-0.99, PH - 0.01]), fd([-1, 0], [-1 + PH, -PH], [-0.95, -0.65], [-0.99, -PH + 0.01])], drag: 0 },
  { title: '② 점선대로 비켜서 접기', desc: '뾰족한 왼쪽 끝을 점선(세모 밑변보다 조금 오른쪽)에서 오른쪽으로 넘겨 접어요.',
    ph: [F => { const r = simpleFold(F, { line: { p: [PC, 0], d: [0, 1] }, seed: [-0.6, 0], handle: [-0.99, 0], all: true }); F.ctx.p2 = r.k; return r; }], drag: 0 },
  { title: '③ 중심에 맞춰 접기', desc: '새로 생긴 왼쪽 위 모서리를 가운데 선까지 내려 접어요. 아래 모서리도 이어서 접혀요.', dur: 0.6,
    ph: [F => multiFold(F, [{ line: line([PC, 0], [PC + PH, PH]), seed: [PC + 0.05, PH - 0.05], dir: 'front', all: true }], [PC + 0.01, PH - 0.01]),
         F => multiFold(F, [{ line: line([PC, 0], [PC + PH, -PH]), seed: [PC + 0.05, -PH + 0.05], dir: 'front', all: true }], [PC + 0.01, -PH + 0.01])], drag: 0 },
  { title: '④ 뾰족 나온 부분을 앞으로', desc: '날개 끝 사이로 뾰족 나온 끝을 왼쪽으로 넘겨 접어요. 날개가 풀리지 않게 잡아 줘요.',
    ph: [F => simpleFold(F, { line: { p: [PC + PH, 0], d: [0, 1] }, seed: [PC + PH + 0.04, 0], handle: [2 * PC + 1 - 0.01, 0], all: true, filter: f => F.cen(f).x > PC + PH && f.opk[F.ctx.p2] >= 0 })], drag: 0 },
  { title: '⑤ 뒤로 반 접기', desc: '아래 반을 뒤로 넘겨 위쪽에 맞춰 접어요.',
    ph: [F => { const r = simpleFold(F, { line: { p: [0, 0], d: [1, 0] }, seed: [0.6, -0.4], handle: [0.6, -PH + 0.01], dir: 'back', all: true }); F.ctx.p5 = r.k; return r; }], drag: 0 },
  { title: '⑥ 날개 접기', desc: '앞쪽 날개를 점선(코끝에서 꼬리 쪽으로 비스듬히)대로 내려 접어요. 뒤쪽 날개도 이어서 접혀요.', dur: 0.6,
    ph: [F => { const r = simpleFold(F, { line: line([PC, 0], [1, PW]), seed: [0.7, 0.6], handle: [0.99, PH - 0.01], all: true, filter: f => !(f.opk[F.ctx.p5] >= 0) }); F.ctx.wF = r.k; return r; },
         F => { const r = simpleFold(F, { line: line([PC, 0], [1, PW]), seed: [0.7, 0.6], handle: [0.99, PH - 0.01], dir: 'back', bottom: true, all: true, filter: f => f.opk[F.ctx.p5] >= 0 }); F.ctx.wB = r.k; return r; }], drag: 0 },
  { title: '⑦ 날개 펴기', desc: '앞 날개를 잡고 살짝 들어 올려 수평으로 펴요. 뒤 날개도 함께 펴지면 비행기 완성!',
    ph: [F => { const L = line([PC, 0], [1, PW]);
      const [zl, zh] = F.zRange(), rec = { line: L, flat: false, ops: [hingeOp(L, zh, 0.7, 0.05, 'back', Math.PI / 2), hingeOp(L, zl, 0.7, 0.05, 'front', Math.PI / 2)] };
      F.begin(rec);
      F.facets.forEach(f => { if (f.opk[F.ctx.wF] >= 0) f.opk[rec.k] = 0; else if (f.opk[F.ctx.wB] >= 0) f.opk[rec.k] = 1; });
      rec.handle = handleOf(F, [0.95, PW - 0.02], F.facets.filter(f => f.opk[rec.k] === 0));
      return rec; }], drag: 0 }
];
// 나비 (참고 도안 8단계) — 대각선 자국 → 반 접기 → 물풍선 기본형(세모) → 앞장 모서리 올리기 → 뒤집어 위 꼭짓점 내리기 → 끝 접어 올리기 → 반으로 접어 날개
const BF_WB = (F, f) => f.opk[F.ctx.bfWB];   // 물풍선 모아 접기에서 어느 조각이었는지 (0 = 앞장 가운데, -1 = 뒤 가운데)
const BUTTERFLY_STEPS = [
  { title: '대각선으로 접었다 펴기', desc: '오른쪽 아래 꼭짓점을 왼쪽 위 꼭짓점까지 끌어 접어요. 펴지면 반대쪽 대각선도 저절로 접었다 펴져요.', dur: 0.55,
    ph: [F => simpleFold(F, { line: line([-1, -1], [1, 1]), seed: [0.6, -0.6], handle: [0.98, -0.98], crease: true }), U1,
         F => simpleFold(F, { line: line([-1, 1], [1, -1]), seed: [-0.6, -0.6], handle: [-0.98, -0.98], crease: true }), U1], drag: 0 },
  { title: '위를 아래로 반 접기', desc: '위 가장자리를 아래 가장자리까지 내려 접어요.',
    ph: [F => simpleFold(F, { line: { p: [0, 0], d: [1, 0] }, seed: [0, 0.9], handle: [0, 0.99], crease: true })], drag: 0 },
  { title: '양옆을 밀어 넣어 세모 만들기', desc: '살짝 펼친 뒤, 위쪽 가운데를 아래로 끌어요. 양옆이 접힌 자국을 따라 안으로 들어가며 세모가 돼요.',
    ph: [U1, F => { const r = waterbomb(F, [0, 0], () => false, [0, 0.98]); F.ctx.bfWB = r.k; return r; }], drag: 1 },
  { title: '앞장 모서리 올리기', desc: '앞장의 양쪽 아래 모서리를 위 꼭짓점까지 올려 접어요.',
    ph: [F => { const r = multiFold(F, [
      { line: line([0, -1], [-0.5, -0.5]), seed: [-0.8, -0.95], dir: 'front', filter: f => BF_WB(F, f) === 0, all: true },
      { line: line([0, -1], [0.5, -0.5]), seed: [0.8, -0.95], dir: 'front', filter: f => BF_WB(F, f) === 0, all: true }], [-0.97, -0.985]); F.ctx.bfFlap = r.k; return r; }], drag: 0 },
  { title: '뒤집기', desc: '오른쪽 끝을 잡고 왼쪽으로 넘겨 뒤집어요.', ph: [turnOver], drag: 0 },
  { title: '위 꼭짓점 내려 접기', desc: '위 꼭짓점을 아래로 내려 접어요. 끝이 아래 가장자리 밖으로 조금 나와요.',
    ph: [F => { const r = simpleFold(F, { line: { p: [0, -0.56], d: [1, 0] }, seed: [0, -0.1], handle: [0, -0.02], all: true, filter: f => !(BF_WB(F, f) >= 0) }); F.ctx.bfTop = r.k; return r; }], drag: 0 },
  { title: '끝 접어 올리기', desc: '밖으로 나온 끝을 가장자리에 맞춰 뒤로 접어 올려요. 그다음 종이를 뒤집어 돌려요.',
    ph: [F => simpleFold(F, { line: { p: [0, -1], d: [1, 0] }, seed: [0, -1.06], handle: [0, -1.1], dir: 'back', all: true, filter: f => f.opk[F.ctx.bfTop] >= 0 }),
         turnOver, F => rotateAll(F, 180)], drag: 0 },
  { title: '반으로 접어 날개 세우기', desc: '가운데 선을 따라 양쪽 날개를 살짝 들어 올려요. 아래 날개도 살짝 벌어지며 나비 완성!',
    ph: [bfWings], drag: 0 }
];
// 나비 마무리 — 가운데 선을 따라 양쪽 날개를 V자로 세우고, 앞장 모서리(아래 날개)는 접힌 선을 따라 살짝 벌려요
function bfWings(F) {
  const C = { p: [0, 0], d: [0, 1] };
  F.split(C, null);
  const kf = F.ctx.bfFlap, r4 = F.recs[kf];
  const [zl, zh] = F.zRange();
  const ops = [hingeOp(C, zl, -0.6, 0.6, 'back', 0.62), hingeOp(C, zl, 0.6, 0.6, 'back', 0.62)];
  // 아래 날개가 붙은 선 — 4단계에서 접은 선을 지금 자리로 옮겨 와요
  [0, 1].forEach(i => {
    const f = F.facets.find(g => g.opk[kf] === i); if (!f) return;
    const inv = f.hist[kf].clone().invert(), L = r4.ops[i];
    const z = f.hist[kf].elements[14];
    const a = V3(L.p.x, L.p.y, z).applyMatrix4(inv).applyMatrix4(f.M), b = V3(L.p.x + L.d.x, L.p.y + L.d.y, z).applyMatrix4(inv).applyMatrix4(f.M);
    const c = F.cen(f), H = line([a.x, a.y], [b.x, b.y]);
    ops.push(hingeOp(H, zh, c.x, c.y, 'front', 0.55, F.cen(f).x < 0 ? 0 : 1));
  });
  const rec = { line: C, flat: false, ops };
  F.begin(rec);
  F.facets.forEach(f => { const x = F.cen(f).x; f.opk[rec.k] = f.opk[kf] >= 0 ? (x < 0 ? 2 : 3) : (x < 0 ? 0 : 1); });
  rec.handle = handleOf(F, [-0.95, 0.95], F.facets.filter(f => f.opk[rec.k] === 0));
  return rec;
}
const MODEL_STEPS = { crane: CRANE_STEPS, heart: HEART_STEPS, star: STAR_STEPS, plane: PLANE_STEPS, butterfly: BUTTERFLY_STEPS };
// 다 접은 뒤 보여 주는 각도 (종이학은 비스듬히, 평평한 작품은 거의 정면)
const steps = () => MODEL_STEPS[D().model] || CRANE_STEPS;

// 5-1. 다 접은 모양 (유리병 속 작품 · 미리보기에 써요) — 도안마다 한 번만 계산해요
const finalCache = {};
function finalFold(model) {
  if (finalCache[model]) return finalCache[model];
  const F = newFold(model);
  (MODEL_STEPS[model] || CRANE_STEPS).forEach(st => st.ph.forEach(ph => F.bake(ph(F))));
  return (finalCache[model] = F);
}


/* ---------- 6. 종이 그림 ----------
   캔버스에 종이 앞면/뒷면을 그려서 3D 종이에 붙여요. (uv 좌표 그대로라 접히면 그림도 함께 접혀요) */
const TEX = 1024;
function seeded(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function paperBase(c, size, p) {
  // 바탕: 그라데이션 또는 단색
  if (p.grad) {
    const g = c.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, p.grad[0]); g.addColorStop(1, p.grad[1]);
    c.fillStyle = g;
  } else c.fillStyle = p.c || '#f2b8c6';
  c.fillRect(0, 0, size, size);
  // 불러온 사진: 정사각형에 꽉 차게 (넘치는 곳은 잘라요 · 투명한 곳은 바탕색이 보여요)
  const im = p.img ? loadImg(p.img) : null;
  if (im) {
    const s = Math.min(im.naturalWidth, im.naturalHeight);
    c.drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, size, size);
  }
  if (!p.pattern) return;
  c.save();
  c.fillStyle = p.ink; c.strokeStyle = p.ink;
  const n = 8, cell = size / n;
  if (p.pattern === 'star') {
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const cx = (x + 0.5 + (y % 2) * 0.5) * cell, cy = (y + 0.5) * cell, r = cell * 0.2;
      c.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
      c.closePath(); c.fill();
    }
  } else if (p.pattern === 'flower') {
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const cx = (x + 0.5 + (y % 2) * 0.5) * cell, cy = (y + 0.5) * cell, r = cell * 0.13;
      c.globalAlpha = 0.95;
      for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; c.beginPath(); c.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, r * 0.85, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = '#f5cf3d'; c.beginPath(); c.arc(cx, cy, r * 0.55, 0, Math.PI * 2); c.fill(); c.fillStyle = p.ink;
    }
  } else if (p.pattern === 'check') {
    c.globalAlpha = 0.28;
    for (let i = 0; i < n; i += 1) { c.fillRect(i * cell + cell * 0.3, 0, cell * 0.4, size); c.fillRect(0, i * cell + cell * 0.3, size, cell * 0.4); }
  } else if (p.pattern === 'dot') {
    for (let y = 0; y < n * 1.5; y++) for (let x = 0; x < n * 1.5; x++) {
      const cl = cell / 1.5; c.beginPath(); c.arc((x + 0.5 + (y % 2) * 0.5) * cl, (y + 0.5) * cl, cl * 0.16, 0, Math.PI * 2); c.fill();
    }
  }
  c.restore();
}
// 6-0. 불러온 사진 — 저장된 그림(DATA.images)을 이미지로 한 번만 만들어 둬요
const imgObjs = {};
let imgTick = 0;
function loadImg(id) {
  const src = DATA.images[id]; if (!src) return null;
  let im = imgObjs[id];
  if (!im) {
    im = imgObjs[id] = new Image();
    im.onload = () => { imgTick++; texKey = ''; refreshTexture(); if (S.stage === 'setup') renderSetup(); syncJarMaterials(); };
    im.src = src;
  }
  return im.complete && im.naturalWidth ? im : null;
}
function paperGrain(c, size, hanji, seed) {
  const r = seeded(seed);
  c.save();
  if (hanji) {
    // 한지: 얼룩 + 가는 섬유
    for (let i = 0; i < 90; i++) {
      c.globalAlpha = 0.05; c.fillStyle = r() < 0.5 ? '#ffffff' : '#000000';
      c.beginPath(); c.arc(r() * size, r() * size, size * (0.02 + r() * 0.08), 0, Math.PI * 2); c.fill();
    }
    c.lineCap = 'round';
    for (let i = 0; i < 260; i++) {
      c.globalAlpha = 0.12 + r() * 0.12; c.strokeStyle = r() < 0.7 ? '#ffffff' : '#000000';
      c.lineWidth = 0.6 + r() * 1.2;
      const x = r() * size, y = r() * size, a = r() * Math.PI * 2, l = size * (0.02 + r() * 0.07);
      c.beginPath(); c.moveTo(x, y);
      c.quadraticCurveTo(x + Math.cos(a + 0.6) * l * 0.5, y + Math.sin(a + 0.6) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
      c.stroke();
    }
  } else {
    // 일반 색종이: 아주 옅은 결
    for (let i = 0; i < 1400; i++) { c.globalAlpha = 0.035; c.fillStyle = r() < 0.5 ? '#ffffff' : '#000000'; c.fillRect(r() * size, r() * size, 2, 2); }
  }
  c.restore();
}
function backColor(p, texture, back) {
  if (back) return back;                         // 뒷면 색을 직접 골랐으면 그 색
  if (texture === 'hanji') return p.grad ? p.grad[1] : p.c;
  return '#fbf8f1';
}
// 6-1. 접힌 자국 (접었다 편 곳에 옅은 선)
function drawCreases(c, size, creases) {
  c.save();
  creases.forEach(([a, b]) => {
    const P = q => [(q[0] + 1) / 2 * size, (1 - (q[1] + 1) / 2) * size];
    const A = P(a), B = P(b);
    c.globalAlpha = 0.16; c.strokeStyle = '#000'; c.lineWidth = size / 512;
    c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.stroke();
    c.globalAlpha = 0.25; c.strokeStyle = '#fff';
    c.beginPath(); c.moveTo(A[0] + 1.5, A[1] + 1.5); c.lineTo(B[0] + 1.5, B[1] + 1.5); c.stroke();
  });
  c.restore();
}
// 6-2. 문구 (줄바꿈 · 가운데 정렬)
function drawMessage(c, size, d) {
  const txt = (d.text || '').trim();
  if (!txt) return;
  const font = FONTS.find(f => f.id === d.font) || FONTS[0];
  const ink = (INKS.find(i => i.id === d.ink) || INKS[0]).c;
  const fs = font.size * size / 1024;
  c.save();
  c.font = `${font.weight} ${fs}px ${font.family}`;
  c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle';
  const maxW = size * (PAPER_SHAPE[d.model] ? 0.6 : 0.66), lines = [];   // 비행기(직사각형)는 좁게
  txt.split('\n').forEach(par => {
    let lineTxt = '';
    for (const ch of par) {
      if (c.measureText(lineTxt + ch).width > maxW && lineTxt) { lines.push(lineTxt); lineTxt = ch.trim() ? ch : ''; }
      else lineTxt += ch;
    }
    lines.push(lineTxt);
  });
  const show = lines.slice(0, 5), lh = fs * 1.32;
  c.globalAlpha = 0.92;
  // 손글씨처럼 살짝 기울여요
  c.translate(size / 2, size / 2); c.rotate(-0.035);
  show.forEach((ln, i) => c.fillText(ln, 0, (i - (show.length - 1) / 2) * lh));
  c.restore();
}
function paperCanvases(d, size, withText, creases) {
  const p = paperOf(d);
  const hanji = d.texture === 'hanji';
  const front = document.createElement('canvas'); front.width = front.height = size;
  const fc = front.getContext('2d');
  paperBase(fc, size, p); paperGrain(fc, size, hanji, 7);
  if (creases) drawCreases(fc, size, creases);
  if (withText) drawMessage(fc, size, d);
  const back = document.createElement('canvas'); back.width = back.height = size;
  const bc = back.getContext('2d');
  bc.fillStyle = backColor(p, d.texture, d.back); bc.fillRect(0, 0, size, size);
  if (hanji && p.grad && !d.back) { bc.globalAlpha = 0.6; paperBase(bc, size, { grad: [p.grad[1], p.grad[0]] }); bc.globalAlpha = 1; }
  paperGrain(bc, size, hanji, 11);
  if (creases) drawCreases(bc, size, creases);
  return { front, back, color: p.grad ? p.grad[0] : p.c };
}


/* ---------- 7. 3D 장면 ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: el.stage, antialias: true, alpha: true });
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);
const hemi = new THREE.HemisphereLight(0xffffff, 0x9a94b8, 1.45);
const sun = new THREE.DirectionalLight(0xffffff, 1.7);
sun.position.set(2.5, 3.5, 5);
scene.add(hemi, sun);

// 7-1. 작업 중인 종이 — 같은 모양에 앞면 재질 · 뒷면 재질 두 겹 (앞뒤가 자연스럽게 이어져요)
const paperGroup = new THREE.Group();       // 감상할 때 이 묶음을 돌려요
const paperOffset = new THREE.Group();      // 작품 가운데를 맞추는 묶음
paperGroup.add(paperOffset); scene.add(paperGroup);
const paperGeo = new THREE.BufferGeometry();
const texFront = new THREE.CanvasTexture(document.createElement('canvas'));
const texBack = new THREE.CanvasTexture(document.createElement('canvas'));
[texFront, texBack].forEach(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; });
const matFront = new THREE.MeshStandardMaterial({ map: texFront, roughness: 0.86, metalness: 0, side: THREE.FrontSide });
const matBack = new THREE.MeshStandardMaterial({ map: texBack, roughness: 0.9, metalness: 0, side: THREE.BackSide });
const meshFront = new THREE.Mesh(paperGeo, matFront), meshBack = new THREE.Mesh(paperGeo, matBack);
paperOffset.add(meshFront, meshBack);
// 종이 가장자리 선 (얇게 — 겹친 층이 잘 보이게)
const edgeGeo = new THREE.BufferGeometry();
const edgeMat = new THREE.LineBasicMaterial({ color: 0x3a3345, transparent: true, opacity: 0.22 });
const edges = new THREE.LineSegments(edgeGeo, edgeMat);
paperOffset.add(edges);
// 종이 뒤 부드러운 그림자
function softTex(size, inner) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d'), g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, `rgba(255,255,255,${inner})`); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const glowTex = softTex(64, 1);
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: softTex(128, 1), color: 0x0b0a1a, transparent: true, opacity: 0.32, depthWrite: false }));
shadow.renderOrder = -1;
scene.add(shadow);

// 7-2. 종이 모양을 정점 배열로 쓰기 (단계가 바뀌거나 움직일 때만)
let geoCap = 0;
const box = new THREE.Box3();
function writePaper(F, matFn, geo, edgeG, opt) {
  opt = opt || {};
  const list = opt.extra && opt.extra.length ? F.facets.concat(opt.extra) : F.facets;
  const alive = opt.extra && opt.extra.length ? new Set(F.facets) : null;
  let tris = 0; list.forEach(f => { tris += f.uv.length - 2; });
  if (!geo.userData.cap || geo.userData.cap < tris) {
    const cap = Math.ceil(tris * 1.3) + 8;
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cap * 9), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(cap * 9), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(cap * 6), 2));
    geo.userData.cap = cap;
  }
  const pos = geo.attributes.position.array, nor = geo.attributes.normal.array, uvs = geo.attributes.uv.array;
  const eds = [];
  let o = 0, ou = 0;
  const M = new THREE.Matrix4(), a = V3(0, 0, 0), b = V3(0, 0, 0), n = V3(0, 0, 0);
  box.makeEmpty();
  list.forEach(f => {
    matFn(f, M);
    const P = f.uv.map(([u, v]) => V3(u, v, 0).applyMatrix4(M));
    if (opt.deform) P.forEach(p => opt.deform(p, f));
    for (let k = 1; k < P.length - 1; k++) {
      n.copy(a.subVectors(P[k], P[0]).cross(b.subVectors(P[k + 1], P[0]))).normalize();
      for (const j of [0, k, k + 1]) {
        pos[o] = P[j].x; pos[o + 1] = P[j].y; pos[o + 2] = P[j].z;
        nor[o] = n.x; nor[o + 1] = n.y; nor[o + 2] = n.z; o += 3;
        uvs[ou] = (f.uv[j][0] + 1) / 2; uvs[ou + 1] = (f.uv[j][1] + 1) / 2; ou += 2;
      }
    }
    P.forEach(p => box.expandByPoint(p));
    if (edgeG) {
      const bd = !alive || alive.has(f) ? F.border(f) : null;
      for (let i = 0; i < P.length; i++) {
        if (bd && !bd[i]) continue;
        const q = P[(i + 1) % P.length]; eds.push(P[i].x, P[i].y, P[i].z, q.x, q.y, q.z);
      }
    }
  });
  geo.setDrawRange(0, o / 3);
  geo.attributes.position.needsUpdate = true; geo.attributes.normal.needsUpdate = true; geo.attributes.uv.needsUpdate = true;
  geo.computeBoundingSphere();
  if (edgeG) { edgeG.setAttribute('position', new THREE.Float32BufferAttribute(eds, 3)); edgeG.computeBoundingSphere(); }
  return box;
}
let paperDirty = true;
// 지금 보여 줄 잘린 조각 · 부풀리기 (되돌리거나 펼칠 때 잘린 조각이 제자리로 돌아와요)
function paperOpt(F, cur) {
  const opt = {};
  if (cur && cur.rewind && F.gone.length) opt.extra = F.gone.filter(g => cur.rec.k <= g.k).map(g => g.f);
  const D0 = F.deform;
  if (D0) {
    if (!cur || cur.rec.k > D0.k) opt.deform = (p, f) => D0.fn(p, f, 1);
    else if (cur.rec.k === D0.k) { const t = cur.t; opt.deform = (p, f) => D0.fn(p, f, t); }
  } else if (cur && cur.rec.deform) { const t = cur.t, fn = cur.rec.deform; opt.deform = (p, f) => fn(p, f, t); }
  return opt;
}
const _pm = new THREE.Matrix4();
function refreshPaper() {
  const F = S.F; if (!F) return;
  const cur = S.cur;
  writePaper(F, (f, M) => (cur ? F.pose(cur.rec, f, cur.t, M) : M.copy(f.M)), paperGeo, edgeGeo, paperOpt(F, cur));
  // 손으로 끄는 동안에는 화면 크기를 고정해요 (종이가 손가락 밑에서 미끄러지지 않게)
  if (!cur || cur.mode === 'auto') {
    view.size = Math.max(box.max.x - box.min.x, box.max.y - box.min.y, 0.4);
    box.getCenter(view.center);
  }
  paperDirty = false;
}

// 7-3. 종이 그림 바꾸기
let creases = [];
let texKey = '';
function refreshTexture(force) {
  const d = S.viewItem || D();
  const key = [paperKey(d), d.texture, d.back || '', d.text, d.font, d.ink, creases.length, imgTick].join('|');
  if (!force && key === texKey) return;
  texKey = key;
  const cv = paperCanvases(d, TEX, true, creases);
  texFront.image = cv.front; texBack.image = cv.back;
  texFront.needsUpdate = true; texBack.needsUpdate = true;
  matBack.roughness = d.texture === 'hanji' ? 1 : 0.9;
  matFront.roughness = d.texture === 'hanji' ? 1 : 0.86;
  edgeMat.color.set(d.texture === 'hanji' ? 0x8a8296 : 0x3a3345);
}

// 7-4. 안내선: 접는 선(점선) · 끄는 길(점) · 잡을 곳(반짝이는 점)
const guide = new THREE.Group(); scene.add(guide);
const dashMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false });
const dashMesh = new THREE.Mesh(new THREE.BufferGeometry(), dashMat); dashMesh.renderOrder = 10; guide.add(dashMesh);
const dotTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.beginPath(); x.arc(16, 16, 13, 0, Math.PI * 2); x.fill(); return new THREE.CanvasTexture(c); })();
const pathMat = new THREE.PointsMaterial({ size: 7, sizeAttenuation: false, map: dotTex, transparent: true, opacity: 0.8, depthTest: false, color: 0xbdf162 });
const pathPts = new THREE.Points(new THREE.BufferGeometry(), pathMat); pathPts.renderOrder = 11; guide.add(pathPts);
const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.13, 14), new THREE.MeshBasicMaterial({ color: 0xbdf162, depthTest: false, transparent: true }));
arrow.renderOrder = 11; guide.add(arrow);
const handleSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xbdf162, depthTest: false, transparent: true, blending: THREE.AdditiveBlending }));
const handleDot = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xffffff, depthTest: false, transparent: true }));
handleSpr.renderOrder = 12; handleDot.renderOrder = 13;
guide.add(handleSpr, handleDot);
guide.visible = false;

function setDash(a, b, z, mesh) {
  mesh = mesh || dashMesh;
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, w = 0.008;
  const nx = -uy * w, ny = ux * w, pos = [];
  for (let s = 0; s < len; s += 0.07) {
    const e = Math.min(len, s + 0.04);
    const p0 = [a.x + ux * s, a.y + uy * s], p1 = [a.x + ux * e, a.y + uy * e];
    pos.push(p0[0] + nx, p0[1] + ny, z, p0[0] - nx, p0[1] - ny, z, p1[0] - nx, p1[1] - ny, z,
             p0[0] + nx, p0[1] + ny, z, p1[0] - nx, p1[1] - ny, z, p1[0] + nx, p1[1] + ny, z);
  }
  mesh.geometry.dispose();
  mesh.geometry = new THREE.BufferGeometry();
  mesh.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
}
// 단계가 시작될 때 안내선 만들기
function buildGuide(rec) {
  const F = S.F;
  const hf = F.byId(rec.handle.fid);
  const hp = V3(rec.handle.uv[0], rec.handle.uv[1], 0);
  const M = new THREE.Matrix4(), path = [];
  for (let i = 0; i <= 48; i++) {
    if (rec.handlePath) { path.push(rec.handlePath(i / 48)); continue; }   // 종이가 움직이지 않는 동작(별 부풀리기)은 정해 둔 길로
    F.pose(rec, hf, i / 48, M); path.push(hp.clone().applyMatrix4(M));
  }
  rec.path = path;
  const pts = [];
  for (let i = 3; i < 46; i += 3) pts.push(path[i].x, path[i].y, path[i].z + 0.01);
  pathPts.geometry.dispose();
  pathPts.geometry = new THREE.BufferGeometry();
  pathPts.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const end = path[48], before = path[44];
  arrow.position.copy(end);
  arrow.quaternion.setFromUnitVectors(V3(0, 1, 0), end.clone().sub(before).normalize());
  dashMesh.visible = !!rec.line;
  if (rec.line) {
    const L = rec.line, set = F.setOf(rec).length ? F.setOf(rec) : F.facets;
    let lo = Infinity, hi = -Infinity;
    set.forEach(f => F.wpts(f).forEach(p => {
      const dist = Math.abs(L.d[0] * (p.y - L.p[1]) - L.d[1] * (p.x - L.p[0]));
      if (dist > 0.02) return;
      const s = (p.x - L.p[0]) * L.d[0] + (p.y - L.p[1]) * L.d[1]; lo = Math.min(lo, s); hi = Math.max(hi, s);
    }));
    if (!(hi > lo)) { lo = -0.5; hi = 0.5; }
    const z = F.zRange()[1] + 0.02;
    setDash(V3(L.p[0] + L.d[0] * (lo - 0.08), L.p[1] + L.d[1] * (lo - 0.08), 0), V3(L.p[0] + L.d[0] * (hi + 0.08), L.p[1] + L.d[1] * (hi + 0.08), 0), z);
  }
}
function handlePos(rec, t) {
  if (rec.handlePath) return rec.handlePath(t);
  const f = S.F.byId(rec.handle.fid);
  return V3(rec.handle.uv[0], rec.handle.uv[1], 0).applyMatrix4(S.F.pose(rec, f, t, _pm));
}

// 7-5. 카메라 — 보고 있는 것의 크기에 맞춰 부드럽게 따라가요
const view = { center: V3(0, 0, 0), size: 2, target: V3(0, 0, 0), dist: 7, yaw: 0, pitch: 0, zoom: 1, look: V3(0, 0, 0) };
const camTarget = V3(0, 0, 0);
let W = 1, H = 1;
function resize() {
  const r = root.getBoundingClientRect();
  // 헤더 아래 남은 높이에 맞추기
  const h = Math.max(520, window.innerHeight - Math.max(0, r.top + window.scrollY));
  root.style.height = h + 'px';
  W = Math.max(1, root.clientWidth); H = Math.max(1, root.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(W, H, false);
  camera.aspect = W / H; camera.updateProjectionMatrix();
}
// 메뉴들이 가리지 않는 빈 공간(픽셀)을 재요 — 그 안에 종이나 유리병이 꽉 차게 보여요
let freeRect = null, freeT = 0;
function measureFree() {
  const rr = root.getBoundingClientRect();
  let x0 = 0, x1 = W, y0 = 0, y1 = H;
  const top = root.querySelector('.origami__top').getBoundingClientRect();
  y0 = top.bottom - rr.top + 10;
  const tools = root.querySelector('.origami__tools').getBoundingClientRect();   // 배경 · 소리 버튼이 위쪽에 있으면(좁은 화면) 그 아래부터
  if (tools.top - rr.top < H / 2) y0 = Math.max(y0, tools.bottom - rr.top + 10);
  [el.setup, el.done, el.jar, el.guide].forEach(p => {
    if (p.hidden) return;
    const r = p.getBoundingClientRect();
    y1 = Math.min(y1, r.top - rr.top - 10);   // 패널 · 안내가 모두 아래쪽 가운데에 있어서, 그 위 빈 공간에 맞춰요 (차 마시기처럼 배치)
  });
  if (y1 - y0 < 160) y1 = Math.min(H, y0 + 160);
  freeRect = { x0, x1, y0, y1 };
}
function updateCamera(dt) {
  const k = 1 - Math.exp(-dt * 4);
  freeT -= dt;
  if (!freeRect || freeT <= 0) { measureFree(); freeT = 0.25; }
  let center, size;
  if (S.stage === 'jar' || S.camJar) { const sh = jarShape(); center = CFG.JAR_POS.clone().add(V3(0, JAR_BOTTOM + sh.top / 2, 0)); size = sh.top + 1.0; }
  else {
    center = view.center.clone().applyMatrix4(paperOffset.matrixWorld);
    size = view.size * (S.stage === 'done' || S.stage === 'view' ? 1.15 : 1.05) / view.zoom;
  }
  const fr = freeRect, fw = fr.x1 - fr.x0, fh = fr.y1 - fr.y0;
  const tanH = Math.tan(camera.fov * Math.PI / 360);
  const dist = size * H / (2 * tanH * Math.min(fw, fh) * 0.86) + 0.4;
  view.dist += (dist - view.dist) * k;
  const unit = H / (2 * view.dist * tanH);
  const cx = (fr.x0 + fr.x1) / 2, cy = (fr.y0 + fr.y1) / 2;
  const tgt = center.clone().add(V3(-(cx - W / 2) / unit, (cy - H / 2) / unit, 0));
  camTarget.lerp(tgt, k);
  // 살짝 아래에서 올려다보는 각도 (입체감)
  camera.position.set(camTarget.x, camTarget.y - view.dist * 0.12, camTarget.z + view.dist);
  camera.lookAt(camTarget.x, camTarget.y, camTarget.z);
  // 그림자
  shadow.visible = S.stage !== 'jar' && !S.camJar;
  shadow.position.set(view.center.x + 0.12, view.center.y - 0.16, -0.45).applyMatrix4(paperOffset.matrixWorld);
  shadow.scale.setScalar(view.size * 1.7);
}


/* ---------- 8. 접기 진행 ---------- */
// 8-1. 접기 처음 시작 · 이어서 접기 (저장된 단계까지 바로 접어 둬요)
function startFolding(resume) {
  if (isFree()) { startFree(resume); return; }
  S.runTok++;
  S.F = newFold(D().model); S.snaps = []; creases = [];
  const target = resume ? Math.min(D().step || 0, steps().length) : 0;
  for (let i = 0; i < target; i++) {
    S.snaps[i] = { F: S.F.clone(), creases: creases.slice() };
    steps()[i].ph.forEach(ph => { const r = ph(S.F); S.F.bake(r); addCrease(r); });
  }
  if (!resume) { D().step = 0; D().startAt = Date.now(); D().hints = 0; D().undos = 0; }
  S.cur = null; paperDirty = true; S.live = true; S.unfolded = false; S.viewItem = null;
  paperGroup.quaternion.identity(); paperOffset.position.set(0, 0, 0); S.displayK = 0;
  refreshTexture(true);
  if (target >= steps().length) { finishFold(true); return; }
  setStage('fold');
  runStep(target);
}
// 접었다 편 자국을 종이 그림에 남기기 (사각 기본형 전까지만)
function addCrease(rec) {
  if (!rec.crease || !rec.line) return;
  const L = rec.line, f = S.F.facets[0];
  const inv = f.hist[rec.k].clone().invert();
  const a = V3(L.p[0] - L.d[0] * 3, L.p[1] - L.d[1] * 3, f.hist[rec.k].elements[14]).applyMatrix4(inv);
  const b = V3(L.p[0] + L.d[0] * 3, L.p[1] + L.d[1] * 3, f.hist[rec.k].elements[14]).applyMatrix4(inv);
  // 종이 안쪽으로 자르기
  const seg = clipSeg([a.x, a.y], [b.x, b.y]);
  if (seg) creases.push(seg);
}
function clipSeg(a, b) {
  let t0 = 0, t1 = 1; const dx = b[0] - a[0], dy = b[1] - a[1];
  const p = [-dx, dx, -dy, dy], q = [a[0] + 1, 1 - a[0], a[1] + 1, 1 - a[1]];
  for (let i = 0; i < 4; i++) {
    if (Math.abs(p[i]) < 1e-12) { if (q[i] < 0) return null; continue; }
    const r = q[i] / p[i];
    if (p[i] < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r);
  }
  return t0 < t1 ? [[a[0] + dx * t0, a[1] + dy * t0], [a[0] + dx * t1, a[1] + dy * t1]] : null;
}

// 8-2. 한 단계 진행: 저절로 움직이는 동작은 재생하고, 손으로 끄는 동작은 기다려요
async function runStep(i) {
  const tok = S.runTok;
  S.step = i; D().step = i; save();
  if (i >= steps().length) { finishFold(); return; }
  if (!S.snaps[i]) S.snaps[i] = { F: S.F.clone(), creases: creases.slice() };
  const st = steps()[i];
  updateGuide(true);
  for (let p = 0; p < st.ph.length; p++) {
    const rec = st.ph[p](S.F);
    if (p === st.drag) await waitDrag(rec, tok);
    else await autoPlay(rec, st.dur || 0.75, tok);
    if (tok !== S.runTok) return;
    S.F.bake(rec); addCrease(rec);
    S.cur = null; paperDirty = true;
    if (p === st.drag) SND.crease();
  }
  refreshTexture();
  runStep(i + 1);
}
function play(dur, fn) { return new Promise(res => tween(dur, fn, res)); }
async function autoPlay(rec, dur, tok) {
  S.cur = { rec, t: 0, mode: 'auto' };
  await play(dur, k => { if (tok === S.runTok && S.cur) { S.cur.t = ease(k); paperDirty = true; } });
}
// 8-3. 손으로 끌기 기다리기
function waitDrag(rec, tok) {
  return new Promise(res => {
    S.cur = { rec, t: 0, mode: 'wait', resolve: res, tok };
    S.idle = 0;
    buildGuide(rec);
    guide.visible = true;
  });
}
function completeDrag(speed) {
  const cur = S.cur; if (!cur || cur.mode === 'done') return;
  cur.mode = 'done'; guide.visible = false;
  const from = cur.t;
  tween(speed || 0.28, k => { cur.t = from + (1 - from) * easeOut(k); paperDirty = true; }, () => { if (cur.tok === S.runTok) cur.resolve(); });
}
// 화면 좌표로 바꾸기
function toScreen(v) { const p = v.clone().applyMatrix4(paperOffset.matrixWorld).project(camera); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H]; }
// 끄는 위치에 가장 잘 맞는 진행 값 t 찾기
function tFromPointer(cur, x, y) {
  const P = cur.rec.path; if (!P) return cur.t;
  const qx = cur.h0[0] + (x - cur.p0[0]), qy = cur.h0[1] + (y - cur.p0[1]);
  const S2D = P.map(toScreen);
  // 길이가 짧은 접기도 잘 따라오도록, 한 번에 크게 건너뛰지 않게 하는 값을 길이에 맞춰요
  let len = 0; for (let i = 1; i < S2D.length; i++) len += Math.hypot(S2D[i][0] - S2D[i - 1][0], S2D[i][1] - S2D[i - 1][1]);
  const stick = Math.min(60, len * 0.15);
  let bestT = cur.t, best = Infinity;
  for (let i = 0; i < P.length - 1; i++) {
    const a = S2D[i], b = S2D[i + 1];
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1;
    const u = clamp01(((qx - a[0]) * dx + (qy - a[1]) * dy) / l2);
    const t = (i + u) / (P.length - 1);
    const d = Math.hypot(a[0] + dx * u - qx, a[1] + dy * u - qy) + Math.abs(t - cur.t) * stick;
    if (d < best) { best = d; bestT = t; }
  }
  return bestT;
}
const pointer = { down: false, id: null, x: 0, y: 0, lx: 0, ly: 0, moved: 0, vx: 0, pinch: null };
function onDown(e) {
  SND.ensure();
  el.stage.setPointerCapture(e.pointerId);
  if (pointer.down && e.pointerType === 'touch') { pointer.pinch = { d: 0 }; return; }
  pointer.down = true; pointer.id = e.pointerId; pointer.x = pointer.lx = e.clientX; pointer.y = pointer.ly = e.clientY; pointer.moved = 0;
  el.stage.classList.add('is-grabbing');
  const r = el.stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  const cur = S.cur;
  if (S.stage === 'fold' && isFree() && (!cur || cur.mode === 'wait')) { freeDown(x, y); return; }
  pointer.jarItem = S.stage === 'jar' ? itemAt(x, y) : null;
  pointer.jarDrag = false;
  if (S.stage === 'fold' && cur && cur.mode === 'wait') {
    S.nudge = null;
    cur.mode = 'drag'; cur.p0 = [x, y]; cur.h0 = toScreen(handlePos(cur.rec, cur.t)); cur.t0 = cur.t;
    S.idle = 0;
  }
}
function onMove(e) {
  if (!pointer.down || e.pointerId !== pointer.id) return;
  const r = el.stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  const dx = e.clientX - pointer.lx, dy = e.clientY - pointer.ly;
  pointer.lx = e.clientX; pointer.ly = e.clientY; pointer.moved += Math.abs(dx) + Math.abs(dy);
  const cur = S.cur;
  if (S.stage === 'fold' && isFree() && S.free.press) {
    if (Math.hypot(x - S.free.press.x, y - S.free.press.y) > 8) { clearTimeout(S.free.press.timer); S.free.press = null; }
    return;
  }
  if (S.stage === 'fold' && isFree() && S.free.drawing) { freeMoveLine(x, y); return; }
  if (S.stage === 'fold' && cur && cur.mode === 'drag') {
    const t = tFromPointer(cur, x, y);
    const prev = cur.t;
    cur.t += (t - cur.t) * 0.6; paperDirty = true;
    SND.rustle(Math.abs(cur.t - prev) * 30);
    if (cur.t >= CFG.AUTO_DONE) { completeDrag(0.15); pointer.down = false; }
  } else if (S.stage === 'done' || S.stage === 'view') {
    view.yaw += dx * 0.008; view.pitch = Math.max(-1, Math.min(1, view.pitch + dy * 0.006));
  } else if (S.stage === 'jar' && pointer.jarItem && (pointer.jarDrag || pointer.moved > 6)) {
    // 작품을 끌면 병 안에서 자리를 옮겨요
    if (!pointer.jarDrag) { pointer.jarDrag = true; selectItem(pointer.jarItem); }
    dragItem(pointer.jarItem, x, y);
  } else if (S.stage === 'jar') {
    JAR.spinV += dx * 0.0035; JAR.wobV += dx * 0.012;
  }
}
function onUp(e) {
  if (e.pointerId !== pointer.id) return;
  const wasDown = pointer.down;
  pointer.down = false; el.stage.classList.remove('is-grabbing');
  const cur = S.cur;
  if (S.stage === 'fold' && isFree() && S.free.press) { clearTimeout(S.free.press.timer); S.free.press = null; toast('연두색 선을 길게 누르면 다시 맞출 수 있어요'); return; }
  if (S.stage === 'fold' && isFree() && S.free.drawing) { freeUpLine(); return; }
  if (S.stage === 'fold' && cur && cur.mode === 'drag') {
    if (cur.t >= CFG.SNAP) completeDrag();
    else {
      cur.mode = 'back';
      const from = cur.t;
      tween(0.35, k => { cur.t = from * (1 - easeOut(k)); paperDirty = true; }, () => {
        if (cur.mode !== 'back') return;
        if (cur.free) { S.F = cur.free.snap; S.cur = null; guide.visible = false; paperDirty = true; return; }   // 자유 접기: 접기 취소
        cur.mode = 'wait'; S.idle = 0;
      });
      if (from > 0.08) toast('조금 더 끝까지 끌어 주세요');
    }
  } else if (S.stage === 'jar' && pointer.jarDrag) {
    pointer.jarDrag = false; save(); SND.clink(0.35); JAR.wobV += 0.6;
  } else if (S.stage === 'jar' && wasDown && pointer.moved < 8) {
    const r = el.stage.getBoundingClientRect();
    jarClick(e.clientX - r.left, e.clientY - r.top);
  }
}
el.stage.addEventListener('pointerdown', onDown);
el.stage.addEventListener('pointermove', onMove);
el.stage.addEventListener('pointerup', onUp);
el.stage.addEventListener('pointercancel', onUp);
el.stage.addEventListener('wheel', e => {
  if (S.stage !== 'done' && S.stage !== 'view') return;
  e.preventDefault();
  view.zoom = Math.max(0.6, Math.min(2.2, view.zoom * (e.deltaY > 0 ? 0.92 : 1.08)));
}, { passive: false });
// 두 손가락 확대
const touches = new Map();
el.stage.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') touches.set(e.pointerId, [e.clientX, e.clientY]); });
el.stage.addEventListener('pointermove', e => {
  if (!touches.has(e.pointerId)) return;
  const before = [...touches.values()]; touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (touches.size === 2 && (S.stage === 'done' || S.stage === 'view')) {
    const after = [...touches.values()];
    const d0 = Math.hypot(before[0][0] - before[1][0], before[0][1] - before[1][1]), d1 = Math.hypot(after[0][0] - after[1][0], after[0][1] - after[1][1]);
    if (d0 > 0) view.zoom = Math.max(0.6, Math.min(2.2, view.zoom * d1 / d0));
  }
});
['pointerup', 'pointercancel'].forEach(t => el.stage.addEventListener(t, e => touches.delete(e.pointerId)));

// 8-4. 가만히 있으면 접는 방향을 살짝 보여줘요
function updateIdle(dt) {
  const cur = S.cur;
  if (S.stage !== 'fold' || !cur || cur.mode !== 'wait') return;
  S.idle += dt;
  if (S.idle > CFG.IDLE_HINT && !S.nudge) S.nudge = { t: 0 };
  if (S.nudge) {
    S.nudge.t += dt;
    const k = S.nudge.t / 1.6;
    cur.t = 0.16 * Math.sin(Math.PI * Math.min(1, k)); paperDirty = true;
    if (k >= 1) { cur.t = 0; S.nudge = null; S.idle = CFG.IDLE_HINT - 3.5; }
  }
}

// 8-5. 도와줘 — 이번 단계를 천천히 대신 접어 보여줘요
function help() {
  const cur = S.cur;
  if (!cur || (cur.mode !== 'wait' && cur.mode !== 'back')) return;
  S.nudge = null; D().hints++;
  completeDrag(1.4);
}
// 8-6. 되돌리기 — 바로 앞 단계 처음으로 (거꾸로 펼쳐지는 모습으로)
async function undo(toStart) {
  if (S.busy || S.stage !== 'fold') return;
  const target = toStart ? 0 : Math.max(0, S.step - (S.cur && S.cur.t > 0.001 && S.cur.mode !== 'wait' ? 0 : 1));
  const snap = S.snaps[target]; if (!snap) return;
  if (!toStart && target === S.step && !(S.cur && S.cur.t > 0)) return;
  S.busy = true; const tok = ++S.runTok;
  guide.visible = false; S.nudge = null;
  if (!toStart) D().undos++;
  // 지금 움직이던 동작부터 거꾸로
  const n0 = snap.F.recs.length;
  const fast = toStart ? 0.09 : 0.3;
  if (S.cur && S.cur.t > 0) { const c = S.cur, from = c.t; await play(fast, k => { c.t = from * (1 - ease(k)); paperDirty = true; }); }
  for (let r = S.F.recs.length - 1; r >= n0; r--) {
    const rec = S.F.recs[r];
    if (S.cur && S.cur.rec === rec) continue;
    S.cur = { rec, t: 1, mode: 'auto', rewind: true };
    await play(fast, k => { S.cur.t = 1 - ease(k); paperDirty = true; });
  }
  if (tok !== S.runTok) { S.busy = false; return; }
  S.F = snap.F.clone(); creases = snap.creases.slice(); S.snaps.length = target + 1;
  S.cur = null; paperDirty = true; S.busy = false;
  refreshTexture();
  if (toStart) { D().startAt = Date.now(); }
  runStep(target);
}

// 8-8. 자유 접기 — 접을 선을 직접 긋고, 접을 쪽을 끌어 넘겨요
//      선 끝은 꼭짓점 · 모서리 가운데에 자석처럼 붙고, 각도는 15도 단위에 가까우면 맞춰져요
const isFree = () => D().model === 'free';
S.free = { line: null, a: null, b: null, drawing: false, dir: 'front', snaps: [], cut: false };
const freeDash = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xbdf162, transparent: true, opacity: 0.95, depthTest: false }));
freeDash.renderOrder = 14; freeDash.visible = false; scene.add(freeDash);
// 선 양 끝 동그라미 (길게 눌러 옮길 수 있다는 표시)
const freeEnds = [0, 1].map(() => { const e = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xbdf162, depthTest: false, transparent: true })); e.renderOrder = 15; e.visible = false; e.scale.setScalar(0.06); scene.add(e); return e; });
function freeReplay(F, ops, snaps) {
  ops.forEach(o => {
    if (snaps) snaps.push(F.clone());
    const r = o.turn ? turnOver(F) : o.cut ? cutPaper(F, { cuts: [{ line: line(o.a, o.b), drop: o.drop }] }) : simpleFold(F, { line: line(o.a, o.b), seed: o.seed, handle: o.seed, dir: o.dir });
    if (r) F.bake(r);
  });
  return F;
}
function startFree(resume) {
  S.runTok++;
  S.F = new Fold(); S.snaps = []; creases = [];
  S.free.snaps = []; S.free.line = null; S.free.drawing = false; freeDash.visible = false;
  if (!resume) { D().freeOps = []; D().startAt = Date.now(); D().hints = 0; D().undos = 0; }
  freeReplay(S.F, D().freeOps, S.free.snaps);
  S.cur = null; paperDirty = true; S.live = true; S.unfolded = false; S.viewItem = null;
  paperGroup.quaternion.identity(); paperOffset.position.set(0, 0, 0); S.displayK = 0;
  refreshTexture(true);
  if (resume && D().stage === 'done') { finishFold(true); return; }
  setStage('fold'); updateGuide(true);
}
// 화면 좌표 → 종이 평면 위의 점
const _ray = new THREE.Raycaster(), _plane = new THREE.Plane();
function worldAt(x, y) {
  _ray.setFromCamera(new THREE.Vector2(x / W * 2 - 1, -(y / H) * 2 + 1), camera);
  _plane.set(V3(0, 0, 1), -(S.F.zRange()[1] + 0.002));
  return _ray.ray.intersectPlane(_plane, V3(0, 0, 0));
}
// 가까운 꼭짓점 · 모서리 가운데에 붙이기
function snapPoint(w) {
  const pts = [];
  S.F.facets.forEach(f => { const P = S.F.wpts(f); P.forEach((p, i) => { const q = P[(i + 1) % P.length]; pts.push(p, V3((p.x + q.x) / 2, (p.y + q.y) / 2, p.z)); }); });
  const sw = toScreen(w);
  let best = null, bd = 16;
  pts.forEach(p => { const sp = toScreen(p); const d = Math.hypot(sp[0] - sw[0], sp[1] - sw[1]); if (d < bd) { bd = d; best = p; } });
  return best ? { p: V3(best.x, best.y, w.z), snapped: true } : { p: w, snapped: false };
}
function showFreeLine() {
  const a = S.free.a, b = S.free.b;
  if (!a || !b || a.distanceTo(b) < 0.02) { freeDash.visible = false; freeEnds.forEach(e => { e.visible = false; }); return; }
  const d = b.clone().sub(a).normalize(), ext = view.size * 1.2 + 0.5;
  setDash(a.clone().addScaledVector(d, -ext), b.clone().addScaledVector(d, ext), S.F.zRange()[1] + 0.02, freeDash);
  freeDash.visible = true;
  const col = S.free.cut ? 0xff8fa3 : 0xbdf162;   // 가위 모드는 분홍 선
  freeDash.material.color.setHex(col); freeEnds.forEach(e => e.material.color.setHex(col));
  const z = S.F.zRange()[1] + 0.03;
  freeEnds[0].position.set(a.x, a.y, z); freeEnds[1].position.set(b.x, b.y, z);
  freeEnds.forEach(e => { e.visible = true; e.scale.setScalar(S.free.drawing ? 0.09 : 0.06); });
}
function freeDown(x, y) {
  if (S.busy) return;
  const w = worldAt(x, y); if (!w) return;
  // 연두색 선 위를 길게 누르면 → 가까운 쪽 끝을 다시 움직일 수 있어요
  if (S.free.line && S.free.a && S.free.b) {
    const A = toScreen(S.free.a), B = toScreen(S.free.b);
    const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1;
    if (Math.abs(dx * (y - A[1]) - dy * (x - A[0])) / L < 18) {
      const nearA = Math.hypot(x - A[0], y - A[1]) < Math.hypot(x - B[0], y - B[1]);
      S.free.press = { x, y, timer: setTimeout(() => {
        S.free.press = null;
        if (nearA) { const t = S.free.a; S.free.a = S.free.b; S.free.b = t; }   // 움직일 끝을 b 로
        S.free.line = null; S.free.drawing = true;
        freeEnds.forEach(e => e.scale.setScalar(0.09));
        SND.tone(520, 700, 0.08, 0.06); toast('선 끝을 움직여 다시 맞춰요');
        freeMoveLine(x, y);
      }, 380) };
      return;
    }
  }
  if (!S.free.line) {                     // 1) 접을 선 긋기 시작
    S.free.drawing = true;
    S.free.a = snapPoint(w).p; S.free.b = S.free.a.clone();
    showFreeLine();
    return;
  }
  // 2) 접을 쪽 잡기 (가위 모드면: 잘라 낼 쪽 누르기)
  const L = S.free.line;
  if (S.free.cut) { freeCutAt(w); return; }
  if (!S.F.at(w.x, w.y)) { toast('종이 위를 잡고 선 너머로 끌어 주세요'); return; }
  if (Math.abs(L.d[0] * (w.y - L.p[1]) - L.d[1] * (w.x - L.p[0])) < 0.03) { toast('선에서 조금 떨어진 곳을 잡아 주세요'); return; }
  const snap = S.F.clone();
  const op = { a: S.free.a2, b: S.free.b2, seed: [w.x, w.y], dir: S.free.dir };
  const rec = simpleFold(S.F, { line: L, seed: op.seed, handle: op.seed, dir: op.dir });
  if (!rec) { S.F = snap; return; }
  buildGuide(rec); guide.visible = true;
  S.cur = { rec, t: 0, mode: 'drag', p0: [x, y], h0: toScreen(handlePos(rec, 0)), t0: 0, tok: S.runTok, free: { snap, op }, resolve: freeCommit };
  paperDirty = true;
}
function freeMoveLine(x, y) {
  const w = worldAt(x, y); if (!w) return;
  const sp = snapPoint(w);
  let b = sp.p;
  if (!sp.snapped) {                      // 각도 맞추기 (15도 단위)
    const a = S.free.a, ang = Math.atan2(b.y - a.y, b.x - a.x), step = Math.PI / 12;
    const near = Math.round(ang / step) * step;
    if (Math.abs(near - ang) < 0.06) { const len = Math.hypot(b.x - a.x, b.y - a.y); b = V3(a.x + Math.cos(near) * len, a.y + Math.sin(near) * len, b.z); }
  }
  S.free.b = b; showFreeLine();
}
function freeUpLine() {
  S.free.drawing = false;
  const a = S.free.a, b = S.free.b;
  if (!a || !b || a.distanceTo(b) < 0.08) { S.free.a = S.free.b = null; freeDash.visible = false; freeEnds.forEach(e => { e.visible = false; }); updateGuide(); return; }
  S.free.line = line([a.x, a.y], [b.x, b.y]);
  S.free.a2 = [a.x, a.y]; S.free.b2 = [b.x, b.y];
  showFreeLine();
  SND.tone(660, 880, 0.08, 0.05);
  updateGuide(true);
}
function freeCommit() {
  const c = S.cur; if (!c) return;
  S.F.bake(c.rec);
  S.free.snaps.push(c.free.snap); D().freeOps.push(c.free.op);
  S.cur = null; paperDirty = true;
  freeClearLine();
  SND.crease(); save(); updateGuide(true);
}
// 가위로 자르기 — 그은 선을 따라 겹친 종이를 모두 자르고, 누른 쪽이 떨어져 나가요
async function freeCutAt(w) {
  const L = S.free.line;
  if (!S.F.at(w.x, w.y)) { toast('잘라 낼 쪽 종이를 눌러 주세요'); return; }
  if (Math.abs(L.d[0] * (w.y - L.p[1]) - L.d[1] * (w.x - L.p[0])) < 0.03) { toast('선에서 조금 떨어진 곳을 눌러 주세요'); return; }
  const snap = S.F.clone();
  const op = { cut: 1, a: S.free.a2, b: S.free.b2, drop: [w.x, w.y] };
  const rec = cutPaper(S.F, { cuts: [{ line: L, drop: op.drop }] });
  if (!rec) { S.F = snap; paperDirty = true; toast('이쪽을 자르면 종이가 하나도 안 남아요'); return; }
  S.busy = true; freeClearLine(); SND.snip();
  await autoPlay(rec, 0.8, S.runTok);
  S.F.bake(rec); S.cur = null; paperDirty = true;
  S.free.snaps.push(snap); D().freeOps.push(op); save();
  S.busy = false; updateGuide(true);
}
function freeClearLine() { S.free.line = null; S.free.a = S.free.b = null; freeDash.visible = false; freeEnds.forEach(e => { e.visible = false; }); updateGuide(); }
async function freeFlip() {
  if (S.busy || S.cur) return;
  S.busy = true; freeClearLine();
  const snap = S.F.clone(), rec = turnOver(S.F);
  await autoPlay(rec, 0.7, S.runTok);
  S.F.bake(rec); S.cur = null; paperDirty = true;
  S.free.snaps.push(snap); D().freeOps.push({ turn: 1 }); save();
  S.busy = false; updateGuide(true);
}
async function freeUndo() {
  if (S.busy || S.cur || !S.free.snaps.length) return;
  S.busy = true; freeClearLine(); D().undos++;
  const rec = S.F.recs[S.F.recs.length - 1];
  S.cur = { rec, t: 1, mode: 'auto', rewind: true };
  await play(0.3, k => { S.cur.t = 1 - ease(k); paperDirty = true; });
  S.F = S.free.snaps.pop(); D().freeOps.pop(); save();
  S.cur = null; paperDirty = true; S.busy = false; updateGuide(true);
}
async function freeRestart() {
  if (S.busy || S.cur) return;
  S.busy = true; freeClearLine();
  for (let r = S.F.recs.length - 1; r >= 0; r--) {
    S.cur = { rec: S.F.recs[r], t: 1, mode: 'auto', rewind: true };
    await play(0.1, k => { S.cur.t = 1 - ease(k); paperDirty = true; });
  }
  S.F = new Fold(); S.free.snaps = []; D().freeOps = []; D().startAt = Date.now(); save();
  S.cur = null; paperDirty = true; S.busy = false; updateGuide(true);
}

// 8-7. 아래 안내 글
function updateGuide(pop) {
  const free = isFree();
  root.classList.toggle('is-free', free);
  el.freeDir.textContent = S.free.dir === 'front' ? '앞으로 접기' : '뒤로 접기';
  el.freeDir.setAttribute('aria-pressed', String(S.free.dir === 'back'));
  el.freeClear.hidden = !(free && S.free.line);
  if (free) {
    const n = D().freeOps.length;
    const cuts = D().freeOps.filter(o => o.cut).length;
    el.stepNo.textContent = n - cuts; el.stepAll.textContent = cuts ? `번 접음 · ${cuts}번 자름` : '번 접음'; el.stepSep.hidden = true;
    el.freeCut.setAttribute('aria-pressed', String(!!S.free.cut));
    el.freeCut.textContent = S.free.cut ? '가위 끄기' : '가위';
    el.freeDir.hidden = !!S.free.cut;
    if (S.free.cut) {
      el.stepTitle.textContent = S.free.line ? '잘라 낼 쪽 누르기' : '자를 선 긋기';
      el.stepDesc.textContent = S.free.line
        ? '분홍 선 너머 잘라 낼 쪽을 눌러요. 겹친 종이가 모두 잘려 나가요.'
        : '종이 위를 끌어 자를 선을 그어요. 꼭짓점 · 모서리 가운데에 자석처럼 붙어요.';
    } else {
      el.stepTitle.textContent = S.free.line ? '접을 쪽 넘기기' : '접을 선 긋기';
      el.stepDesc.textContent = S.free.line
        ? `접을 쪽 종이를 잡고 연두색 선 너머로 끌어요. (지금: ${S.free.dir === 'front' ? '앞으로' : '뒤로'} 접기)`
        : '종이 위를 끌어 접을 선을 그어요. 꼭짓점 · 모서리 가운데에 자석처럼 붙어요.';
    }
    if (S.free.line) el.stepDesc.textContent += ' 선을 길게 누르면 다시 맞출 수 있어요.';
    el.bar.style.width = '0';
    el.undo.disabled = !S.free.snaps.length;
    if (pop) { el.guide.classList.remove('is-pop'); void el.guide.offsetWidth; el.guide.classList.add('is-pop'); }
    return;
  }
  el.stepSep.hidden = false;
  const all = steps().length, i = Math.min(S.step, all - 1), st = steps()[i];
  el.stepNo.textContent = i + 1; el.stepAll.textContent = all;
  el.stepTitle.textContent = st.title; el.stepDesc.textContent = st.desc;
  el.bar.style.width = (S.step / all * 100) + '%';
  el.undo.disabled = S.step === 0;
  if (pop) { el.guide.classList.remove('is-pop'); void el.guide.offsetWidth; el.guide.classList.add('is-pop'); }
}


/* ---------- 9. 완성 · 감상 · 펼쳐 보기 ---------- */
const DISPLAY_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.32, -0.62, 0.04));
const FLAT_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.22, -0.34, 0));
const displayQ = model => (model === 'crane' || model === 'plane' ? DISPLAY_Q : FLAT_Q);
const viewQ = new THREE.Quaternion();
function finishFold(instant) {
  S.cur = null; guide.visible = false;
  D().stage = 'done'; save();
  view.yaw = 0; view.pitch = 0; view.zoom = 1;
  refreshPaper();
  setStage('done');
  fillDone({ name: D().name || modelName(D().model), text: D().text, mood: D().mood, date: Date.now() });
  el.bar.style.width = '100%';
  const c = view.center.clone();
  tween(instant ? 0.01 : 1.3, k => { paperOffset.position.copy(c).multiplyScalar(-ease(k)); S.displayK = ease(k); });
  if (!instant) { SND.chime(); toast('완성! 끌어서 이리저리 돌려 보세요'); }
}
const modelName = id => id === 'free' ? '나만의 작품' : (MODELS.find(m => m.id === id) || MODELS[0]).name;
function fillDone(it) {
  el.name.value = it.name || '';
  const has = !!(it.text || '').trim();
  el.doneText.textContent = has ? it.text : '문구 없이 접었어요';
  el.doneText.classList.toggle('is-empty', !has);
  el.doneMood.hidden = !it.mood; el.doneMood.textContent = it.mood || '';
  el.doneDate.textContent = today(it.date);
}
// 감상 회전 (끌어서 돌린 값 + 기본 비스듬한 각도)
function updateDisplay(dt) {
  if (S.stage === 'done' || S.stage === 'view' || S.flying) {
    if (!pointer.down && !S.unfolded && !S.flying) view.yaw += dt * 0.25;
    const user = new THREE.Quaternion().setFromEuler(new THREE.Euler(view.pitch, view.yaw, 0, 'YXZ'));
    const goal = S.unfolded ? new THREE.Quaternion() : displayQ((S.viewItem || D()).model).clone().premultiply(user);
    viewQ.slerp(goal, 1 - Math.exp(-dt * 5));
    if (!S.flying) paperGroup.quaternion.copy(new THREE.Quaternion().slerp(viewQ, S.displayK ?? 1));
  }
}
// 9-1. 펼쳐 보기 · 다시 접기 — 접은 순서를 거꾸로 / 그대로 재생해요
async function toggleUnfold() {
  if (S.busy) return;
  S.busy = true; el.unfoldBtn.disabled = true;
  const F = S.F, recs = F.recs;
  if (!S.unfolded) {
    S.unfolded = true;
    const c0 = paperOffset.position.clone();
    tween(0.6, k => { paperOffset.position.copy(c0).multiplyScalar(1 - ease(k)); });
    for (let r = recs.length - 1; r >= 0; r--) {
      if (recs[r].cut) continue;            // 가위로 자른 곳은 펼쳐도 그대로예요
      S.cur = { rec: recs[r], t: 1, mode: 'auto' };
      await play(r === 5 ? 0.6 : 0.16, k => { S.cur.t = 1 - ease(k); paperDirty = true; SND.rustle(0.15); });
    }
    S.cur = { rec: recs[0], t: 0, mode: 'auto' }; paperDirty = true;
    el.unfoldBtn.textContent = '다시 접기';
    toast(F.gone.length ? '가위로 오린 모양 그대로 펼쳐졌어요' : ((S.viewItem || D()).text || '').trim() ? '처음에 쓴 문구가 그대로 있어요' : '처음의 네모난 종이로 돌아왔어요');
  } else {
    for (let r = 0; r < recs.length; r++) {
      if (recs[r].cut) continue;
      S.cur = { rec: recs[r], t: 0, mode: 'auto' };
      await play(r === 5 ? 0.6 : 0.14, k => { S.cur.t = ease(k); paperDirty = true; SND.rustle(0.15); });
    }
    S.cur = null; paperDirty = true;
    refreshPaper();
    const c = view.center.clone();
    tween(0.6, k => { paperOffset.position.copy(c).multiplyScalar(-ease(k)); });
    S.unfolded = false;
    el.unfoldBtn.textContent = '펼쳐 보기';
    SND.crease();
  }
  el.unfoldBtn.disabled = false; S.busy = false;
}


/* ---------- 10. 유리병 ---------- */
const JAR = { group: new THREE.Group(), items: new Map(), spin: 0, spinV: 0, wob: 0, wobV: 0, lid: null, selected: null, sparkle: null };
JAR.group.position.copy(CFG.JAR_POS);
scene.add(JAR.group);
const JAR_BOTTOM = -1.15;
// 10-0. 병 모양 목록 — prof: 옆모습 윤곽 [반지름, 높이] (돌려서 병을 만들어요)
//        lid: 뚜껑 종류 · slotR: 작품이 놓이는 반지름 · floatY: 한지가 떠다니는 높이 · mouth: 넣을 때 들어가는 입구 높이
const bowlProf = (() => {
  const p = [[0.001, 0.04], [0.52, 0.04]];
  for (let d = -62; d <= 52; d += 8) { const a = d * Math.PI / 180; p.push([1.15 * Math.cos(a), 1.05 + 1.15 * Math.sin(a)]); }
  p.push([0.74, 2.0], [0.8, 2.04], [0.78, 2.08]);
  return p;
})();
const SHAPES = {
  jar:     { name: '유리병', prof: [[0.001, 0], [0.86, 0], [0.98, 0.04], [1.04, 0.2], [1.05, 1.6], [1.0, 1.95], [0.78, 2.2], [0.68, 2.32], [0.7, 2.42], [0.66, 2.5]],
             lid: 'cork', lidR: [0.6, 0.55], lidY: 2.42, mouth: 3.1, slotR: 0.55, floatY: [1.1, 1.85], top: 2.6 },
  lantern: { name: '랜턴', prof: [[0.001, 0.02], [0.84, 0.02], [0.88, 0.08], [0.88, 2.0], [0.84, 2.08], [0.6, 2.12]],
             lid: 'cap', lidY: 2.1, mouth: 3.3, slotR: 0.5, floatY: [1.0, 1.6], top: 3.0, frame: true },
  bowl:    { name: '어항', prof: bowlProf, lid: 'none', mouth: 2.9, slotR: 0.62, floatY: [0.95, 1.55], top: 2.2 },
  bottle:  { name: '호리병', prof: [[0.001, 0], [0.7, 0], [0.78, 0.08], [0.8, 1.35], [0.7, 1.7], [0.42, 1.98], [0.34, 2.3], [0.37, 2.4], [0.33, 2.48]],
             lid: 'cork', lidR: [0.38, 0.33], lidY: 2.4, mouth: 3.1, slotR: 0.42, floatY: [0.85, 1.3], top: 2.75 }
};
const TINTS = [['투명', '#dfe9ff'], ['하늘', '#bfe3ff'], ['분홍', '#ffd0de'], ['민트', '#c9f2e0'], ['호박', '#ffd9a0'], ['보라', '#ddd0ff']];
const LIDS = [['코르크', '#c9a27a'], ['나무', '#8a5a3b'], ['은색', '#b9bcc6'], ['금색', '#d8b55a'], ['먹색', '#3a3345']];
const jarStyle = () => jar().style;
const jarShape = () => SHAPES[jarStyle().shape] || SHAPES.jar;

// 10-1. 유리 — 테두리가 밝게 빛나는 간단한 유리 셰이더 (무거운 굴절 계산 없이)
const glassMat = side => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side,
  uniforms: { tint: { value: new THREE.Color(0xdfe9ff) }, strength: { value: side === THREE.BackSide ? 0.45 : 1 } },
  vertexShader: `varying vec3 vN; varying vec3 vV;
    void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform vec3 tint; uniform float strength; varying vec3 vN; varying vec3 vV;
    void main(){
      vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
      float f = pow(1.0 - abs(dot(n, vV)), 2.4);
      float streak = smoothstep(0.07, 0.0, abs(n.x + 0.55)) * 0.6 + smoothstep(0.035, 0.0, abs(n.x - 0.72)) * 0.3;
      float a = (0.07 + f * 0.55 + streak * 0.55) * strength;
      gl_FragColor = vec4(mix(tint, vec3(1.0), streak + f * 0.3), a);
    }`
});
const GLASS = { back: glassMat(THREE.BackSide), front: glassMat(THREE.FrontSide) };
const lidMat = new THREE.MeshStandardMaterial({ color: 0xc9a27a, roughness: 0.85, metalness: 0.1 });
const lightSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffd59a, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
lightSpr.renderOrder = 19;

// 10-2. 반짝이는 별가루 (점 36개 — 가끔씩만 빛나요)
const sparkleMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { time: { value: 0 }, scale: { value: 1 } },
  vertexShader: `attribute float ph; uniform float time; uniform float scale; varying float vA;
    void main(){ vec3 p = position; p.y += sin(time * 0.3 + ph) * 0.05;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      float s = pow(max(0.0, sin(time * 0.55 + ph)), 24.0); vA = s;
      gl_PointSize = (3.0 + 16.0 * s) * scale * (6.0 / -mv.z); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying float vA;
    void main(){ vec2 q = gl_PointCoord - 0.5; float d = length(q);
      float c = smoothstep(0.5, 0.0, d) * 0.6 + smoothstep(0.08, 0.0, abs(q.x)) * smoothstep(0.5, 0.0, abs(q.y)) * 0.6 + smoothstep(0.08, 0.0, abs(q.y)) * smoothstep(0.5, 0.0, abs(q.x)) * 0.6;
      gl_FragColor = vec4(1.0, 0.97, 0.82, c * vA); }`
});
JAR.sparkle = sparkleMat;
JAR.inner = new THREE.Group(); JAR.group.add(JAR.inner);

// 10-3. 병 만들기 · 다시 만들기 (모양을 바꾸면 껍데기만 새로 만들어요. 안의 작품은 그대로)
function buildContainer() {
  const st = jarStyle(), sh = jarShape();
  if (JAR.shell) { JAR.group.remove(JAR.shell); JAR.shell.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  const shell = new THREE.Group(); JAR.shell = shell; JAR.group.add(shell);
  GLASS.back.uniforms.tint.value.set(st.tint); GLASS.front.uniforms.tint.value.set(st.tint);
  lidMat.color.set(st.lid);
  lidMat.metalness = ['#b9bcc6', '#d8b55a'].includes(st.lid) ? 0.6 : 0.1;
  lidMat.roughness = ['#b9bcc6', '#d8b55a'].includes(st.lid) ? 0.35 : 0.85;
  // 유리
  const geo = new THREE.LatheGeometry(sh.prof.map(([x, y]) => new THREE.Vector2(x, y + JAR_BOTTOM)), 64);
  const back = new THREE.Mesh(geo, GLASS.back), front = new THREE.Mesh(geo, GLASS.front);
  back.renderOrder = 20; front.renderOrder = 22;
  shell.add(back, front);
  // 뚜껑
  const lid = new THREE.Group();
  if (sh.lid === 'cork') {
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(sh.lidR[0], sh.lidR[1], 0.34, 32), lidMat);
    cork.position.y = 0.12; lid.add(cork);
  } else if (sh.lid === 'cap') {
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 1.0, 0.45, 32), lidMat); cone.position.y = 0.22;
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.14, 20), lidMat); knob.position.y = 0.5;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 10, 32), lidMat); ring.position.y = 0.8;
    lid.add(cone, knob, ring);
  }
  lid.position.y = JAR_BOTTOM + (sh.lidY || sh.top);
  shell.add(lid); JAR.lid = lid; JAR.lidY = lid.position.y;
  // 랜턴 테두리 (기둥 4개 · 받침)
  if (sh.frame) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.04, 0.14, 32), lidMat); base.position.y = JAR_BOTTOM - 0.05;
    shell.add(base);
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + i * Math.PI / 2;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.1, 8), lidMat);
      bar.position.set(Math.cos(a) * 0.93, JAR_BOTTOM + 1.05, Math.sin(a) * 0.93);
      shell.add(bar);
    }
  }
  // 바닥 그림자
  const shd = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.2), new THREE.MeshBasicMaterial({ map: softTex(128, 1), color: 0x0b0a1a, transparent: true, opacity: 0.35, depthWrite: false }));
  shd.rotation.x = -Math.PI / 2; shd.position.y = JAR_BOTTOM - 0.12;
  shell.add(shd);
  // 별가루 — 병 크기에 맞춰 흩뿌려요
  const N = 36, pos = new Float32Array(N * 3), ph = new Float32Array(N), r = seeded(5);
  for (let i = 0; i < N; i++) {
    const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * sh.slotR * 1.5;
    pos[i * 3] = Math.cos(a) * rr; pos[i * 3 + 1] = JAR_BOTTOM + 0.15 + r() * (sh.floatY[1] + 0.1); pos[i * 3 + 2] = Math.sin(a) * rr; ph[i] = r() * 100;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('ph', new THREE.BufferAttribute(ph, 1));
  const pts = new THREE.Points(g, sparkleMat); pts.renderOrder = 21;
  shell.add(pts);
  // 안쪽 불빛
  lightSpr.position.set(0, JAR_BOTTOM + sh.floatY[0] * 0.8, 0);
  lightSpr.scale.setScalar(sh.slotR * 5);
  lightSpr.material.color.set(st.tint === '#dfe9ff' ? '#ffd59a' : st.tint);
  shell.add(lightSpr);
  lightSpr.visible = !!st.light;
  syncJarMaterials(true);
}

// 10-5. 작품 하나를 3D 로 만들기 (도안 모양은 공유하고, 종이 그림만 따로)
const itemGeoCache = {}, itemTexCache = {};
// 작품이 접힌 모양 (자유 접기는 저장해 둔 접기 순서를 다시 재생해서 만들어요)
function itemFold(it) {
  if (it.model === 'free') return freeReplay(new Fold(), it.folds || []);
  return finalFold(it.model);
}
function itemGeometry(it) {
  const key = it.model === 'free' ? 'free:' + it.id : it.model;
  if (itemGeoCache[key]) return itemGeoCache[key];
  const F = itemFold(it), geo = new THREE.BufferGeometry();
  const b = writePaper(F, (f, M) => M.copy(f.M), geo, null, paperOpt(F, null));
  const c = b.getCenter(V3(0, 0, 0));
  geo.translate(-c.x, -c.y, -c.z);
  geo.userData.size = Math.max(b.max.x - b.min.x, b.max.y - b.min.y);
  return (itemGeoCache[key] = geo);
}
function itemMaterials(it) {
  const key = paperKey(it) + '|' + it.texture + '|' + (it.back || '') + '|' + imgTick;
  if (!itemTexCache[key]) {
    const cv = paperCanvases(it, 128, false, null);
    const tf = new THREE.CanvasTexture(cv.front), tb = new THREE.CanvasTexture(cv.back);
    tf.colorSpace = tb.colorSpace = THREE.SRGBColorSpace;
    const color = new THREE.Color(cv.color);
    itemTexCache[key] = {
      front: new THREE.MeshStandardMaterial({ map: tf, roughness: 0.85, emissive: color, emissiveIntensity: 0.18, side: THREE.FrontSide }),
      back: new THREE.MeshStandardMaterial({ map: tb, roughness: 0.9, emissive: color, emissiveIntensity: 0.1, side: THREE.BackSide }),
      color
    };
  }
  return itemTexCache[key];
}
function makeItemObject(it) {
  const geo = itemGeometry(it), m = itemMaterials(it);
  const o = new THREE.Group();
  const fm = new THREE.Mesh(geo, m.front), bm = new THREE.Mesh(geo, m.back);
  fm.userData.itemId = it.id; bm.userData.itemId = it.id;
  o.add(fm, bm);
  // 은은한 빛
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: m.color, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.setScalar(geo.userData.size * 1.6); glow.renderOrder = 15;
  o.add(glow); o.userData.glow = glow;
  return o;
}
// 10-6. 병 안 자리: 일반 색종이는 바닥에 차곡차곡, 한지는 위쪽에서 둥실
function slotFor(it, index) {
  const r = seeded(hashStr(it.id)), sh = jarShape();
  const floaty = it.texture === 'hanji';
  const sc = 0.78 / (itemGeometry(it).userData.size || 2.5);      // 작품 크기를 비슷하게 맞춰요
  const R = sh.slotR;
  if (it.place) {   // 직접 옮겨 놓은 자리 (병 모양이 바뀌어도 병 안에 있도록 맞춰요)
    const p = clampInJar(V3(it.place[0], it.place[1], it.place[2]));
    return { pos: p, rot: new THREE.Euler((r() - 0.5) * 0.6, r() * Math.PI * 2, (r() - 0.5) * 0.5), sc, floaty, ph: r() * 10 };
  }
  if (floaty) {
    const a = r() * Math.PI * 2, rr = R * (0.2 + r() * 0.75);
    return { pos: V3(Math.cos(a) * rr, JAR_BOTTOM + sh.floatY[0] + r() * (sh.floatY[1] - sh.floatY[0]), Math.sin(a) * rr), rot: new THREE.Euler((r() - 0.5) * 0.6, r() * Math.PI * 2, (r() - 0.5) * 0.5), sc, floaty, ph: r() * 10 };
  }
  const layerN = R < 0.5 ? 4 : 6, layer = Math.floor(index / layerN), j = index % layerN;
  const a = j / layerN * Math.PI * 2 + layer * 0.9 + (r() - 0.5) * 0.4, rr = R * (layer % 2 ? 0.87 : 0.76 + (j % 2) * 0.2);
  return { pos: V3(Math.cos(a) * rr * (j === 0 && layer % 3 === 2 ? 0 : 1), JAR_BOTTOM + 0.2 + layer * 0.2 + r() * 0.05, Math.sin(a) * rr), rot: new THREE.Euler((r() - 0.5) * 0.9, r() * Math.PI * 2, (r() - 0.5) * 0.7), sc, floaty: false, ph: r() * 10 };
}
// 불러온 사진이 늦게 준비되거나, 불빛을 켜고 끌 때 작품 재질을 다시 맞춰요
function syncJarMaterials(lightOnly) {
  if (!lightOnly) {
    Object.keys(itemTexCache).forEach(k => delete itemTexCache[k]);
    JAR.items.forEach(o => JAR.inner.remove(o)); JAR.items.clear();
    syncJar();
  }
  const on = jar().style && jar().style.light;
  Object.values(itemTexCache).forEach(m => { m.front.emissiveIntensity = on ? 0.42 : 0.18; m.back.emissiveIntensity = on ? 0.3 : 0.1; });
}
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
// 10-7. 저장된 목록과 병 속 3D 작품 맞추기
function syncJar() {
  const items = jar().items.slice(-CFG.JAR_MAX_SHOW);
  const keep = new Set(items.map(i => i.id));
  JAR.items.forEach((o, id) => { if (!keep.has(id)) { JAR.inner.remove(o); JAR.items.delete(id); } });
  let stackI = 0;
  items.forEach(it => {
    let o = JAR.items.get(it.id);
    if (!o) { o = makeItemObject(it); JAR.inner.add(o); JAR.items.set(it.id, o); }
    const slot = slotFor(it, it.texture === 'hanji' ? 0 : stackI++);
    o.userData.slot = slot; o.userData.item = it;
    if (!o.userData.flying) { o.position.copy(slot.pos); o.rotation.copy(slot.rot); o.scale.setScalar(slot.sc); }
    o.visible = !(S.viewItem && S.viewItem.id === it.id);
    // 작품이 많으면 빛 효과를 줄여서 가볍게
    o.userData.glow.visible = items.length <= 24;
  });
  el.jarCount.textContent = jar().items.length ? `작품 ${jar().items.length}개` + (jar().items.length > CFG.JAR_MAX_SHOW ? ` (최근 ${CFG.JAR_MAX_SHOW}개만 보여요)` : '') : '아직 비어 있어요';
  el.jarName.value = jar().name;
}
function updateJar(dt) {
  JAR.sparkle.uniforms.time.value = S.time;
  if (lightSpr.visible) lightSpr.material.opacity = 0.5 + Math.sin(S.time * 2.3) * 0.05 + Math.sin(S.time * 7.1) * 0.03;
  JAR.sparkle.uniforms.scale.value = renderer.getPixelRatio() * H / 800;
  JAR.spinV *= Math.exp(-dt * 2.5); JAR.spin += JAR.spinV;
  JAR.group.rotation.y = JAR.spin;
  // 흔들림 (스프링)
  JAR.wobV += -JAR.wob * 40 * dt; JAR.wobV *= Math.exp(-dt * 3.2); JAR.wob += JAR.wobV * dt;
  JAR.wob = Math.max(-1.2, Math.min(1.2, JAR.wob));
  JAR.items.forEach(o => {
    const s = o.userData.slot; if (!s || o.userData.flying) return;
    const w = JAR.wob * (s.floaty ? 0.5 : 0.22);
    o.rotation.set(s.rot.x + Math.sin(s.ph) * w, s.rot.y, s.rot.z + Math.cos(s.ph) * w);
    o.position.copy(s.pos);
    if (s.floaty) { o.position.y += Math.sin(S.time * 0.7 + s.ph) * 0.06; o.position.x += Math.sin(s.ph * 3) * JAR.wob * 0.08; o.rotation.y += S.time * 0.08; }
    const sel = JAR.selected === o.userData.item?.id;
    o.scale.setScalar(s.sc * (sel ? 1.18 + Math.sin(S.time * 4) * 0.03 : 1));
  });
}
// 10-8. 병 누르기: 작품을 눌렀으면 자세히 보기, 아니면 살랑 흔들기
const ray = new THREE.Raycaster();
function jarClick(x, y) {
  ray.setFromCamera(new THREE.Vector2(x / W * 2 - 1, -(y / H) * 2 + 1), camera);
  const meshes = []; JAR.items.forEach(o => { if (o.visible) meshes.push(o.children[0], o.children[1]); });
  const hit = ray.intersectObjects(meshes, false)[0];
  JAR.wobV += hit ? 1.2 : 3.5;
  SND.clink(hit ? 0.5 : 0.8);
  if (hit) selectItem(hit.object.userData.itemId);
  else if (!JAR.selected) toast('작품을 눌러 보세요');
}
// 10-11. 병 꾸미기 — 모양 · 유리 색 · 뚜껑(테두리) 색 · 안쪽 불빛
function renderJarStyle() {
  const st = jarStyle(), box = el.jarStyle;
  box.textContent = '';
  const title = t => { const p = document.createElement('p'); p.className = 'origami__mini'; p.textContent = t; return p; };
  const row = kids => { const r = document.createElement('div'); r.className = 'origami__chips'; r.append(...kids); return r; };
  const apply = (rerender) => { save(); buildContainer(); syncJar(); if (rerender) renderJarStyle(); };
  box.append(title('병 모양'), row(Object.keys(SHAPES).map(k => makeBtn('origami__chip', SHAPES[k].name, st.shape === k, () => {
    st.shape = k; if (k === 'lantern' && !st.lightSet) st.light = true;
    JAR.items.forEach(o => { o.userData.slot = null; });
    apply(true);
  }))));
  const swatchRow = (list, key, label) => {
    const kids = list.map(([n, c]) => { const b = makeBtn('origami__swatch origami__swatch--ink', null, st[key] === c, () => { st[key] = c; apply(true); }, n); b.style.background = c; return b; });
    const l = document.createElement('label'); l.className = 'origami__color';
    const i = document.createElement('input'); i.type = 'color'; i.value = st[key];
    i.addEventListener('input', () => { st[key] = i.value; save(); buildContainer(); });
    i.addEventListener('change', () => renderJarStyle());
    const t = document.createElement('span'); t.textContent = '직접'; l.append(i, t);
    box.append(title(label), row([...kids, l]));
  };
  swatchRow(TINTS, 'tint', '유리 색');
  swatchRow(LIDS, 'lid', jarStyle().shape === 'lantern' ? '테두리 · 뚜껑 색' : '뚜껑 색');
  box.append(title('불빛'), row([makeBtn('origami__chip', st.light ? '불빛 켜짐' : '불빛 꺼짐', !!st.light, () => { st.light = !st.light; st.lightSet = true; apply(true); })]));
}
function selectItem(id) {
  const it = jar().items.find(i => i.id === id); if (!it) return;
  JAR.selected = id; delArmed = 0; el.delItem.textContent = '병에서 빼기';
  el.detail.hidden = false; el.jarTip.hidden = true;
  el.detailName.textContent = it.name || modelName(it.model);
  const has = !!(it.text || '').trim();
  el.detailText.textContent = has ? it.text : '문구 없이 접었어요';
  el.detailText.classList.toggle('is-empty', !has);
  el.detailMood.hidden = !it.mood; el.detailMood.textContent = it.mood || '';
  el.detailDate.textContent = today(it.date) + ' 접음';
}
// 10-12. 작품 옮기기 · 빼기 — 작품을 끌면 병 안에서 자리를 옮기고, '병에서 빼기'를 두 번 누르면 없어져요
function clampInJar(p) {
  const sh = jarShape(), R = sh.slotR * 1.05, r = Math.hypot(p.x, p.z);
  if (r > R) { p.x *= R / r; p.z *= R / r; }
  p.y = Math.max(JAR_BOTTOM + 0.15, Math.min(JAR_BOTTOM + Math.min(sh.top, sh.mouth) - 0.3, p.y));
  return p;
}
function itemAt(x, y) {
  ray.setFromCamera(new THREE.Vector2(x / W * 2 - 1, -(y / H) * 2 + 1), camera);
  const meshes = []; JAR.items.forEach(o => { if (o.visible) meshes.push(o.children[0], o.children[1]); });
  const hit = ray.intersectObjects(meshes, false)[0];
  return hit ? hit.object.userData.itemId : null;
}
const _dragPlane = new THREE.Plane(), _inv = new THREE.Matrix4();
function dragItem(id, x, y) {
  const o = JAR.items.get(id); if (!o) return;
  const wp = o.getWorldPosition(V3(0, 0, 0));
  _dragPlane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(V3(0, 0, 0)).negate(), wp);
  ray.setFromCamera(new THREE.Vector2(x / W * 2 - 1, -(y / H) * 2 + 1), camera);
  const hit = ray.ray.intersectPlane(_dragPlane, V3(0, 0, 0)); if (!hit) return;
  JAR.inner.updateMatrixWorld();
  const local = clampInJar(hit.applyMatrix4(_inv.copy(JAR.inner.matrixWorld).invert()));
  const it = jar().items.find(i => i.id === id); if (!it) return;
  it.place = [local.x, local.y, local.z];
  if (o.userData.slot) o.userData.slot.pos.copy(local);
}
let delArmed = 0;
function removeItem() {
  const id = JAR.selected, list = jar().items, i = list.findIndex(x => x.id === id);
  if (i < 0) return;
  if (Date.now() - delArmed > 2600) {   // 실수로 지우지 않게 한 번 더 확인
    delArmed = Date.now(); el.delItem.textContent = '한 번 더 누르면 빠져요';
    setTimeout(() => { if (Date.now() - delArmed >= 2500) el.delItem.textContent = '병에서 빼기'; }, 2600);
    return;
  }
  delArmed = 0; el.delItem.textContent = '병에서 빼기';
  list.splice(i, 1);
  JAR.selected = null; el.detail.hidden = true; el.jarTip.hidden = false;
  cleanImages(); save(); syncJar();
  JAR.wobV += 2; SND.clink(0.6);
  toast('작품을 병에서 뺐어요');
}
// 10-9. 유리병에 넣기 — 작아지면서 뚜껑이 열린 병 안으로 쏙
async function putInJar() {
  if (S.busy) return;
  if (S.unfolded) await toggleUnfold();
  S.busy = true;
  const isNew = S.stage === 'done';
  const it = isNew ? {
    id: uid(), model: D().model, paper: D().paper, texture: D().texture, back: D().back || '', text: D().text, font: D().font, ink: D().ink,
    custom: D().paper === 'custom' ? JSON.parse(JSON.stringify(D().custom)) : null,
    folds: D().model === 'free' ? D().freeOps.slice() : null,
    mood: D().mood, name: (el.name.value || '').trim() || modelName(D().model), date: new Date().toISOString()
  } : S.viewItem;
  if (!isNew) it.name = (el.name.value || '').trim() || it.name;
  el.done.hidden = true;
  S.camJar = true; S.flying = true;
  // 이 작품이 들어갈 자리
  if (isNew) jar().items.push(it);
  const items = jar().items.slice(-CFG.JAR_MAX_SHOW);
  let stackI = 0, slot = null;
  items.forEach(x => { const s = slotFor(x, x.texture === 'hanji' ? 0 : stackI++); if (x.id === it.id) slot = s; });
  slot = slot || slotFor(it, 0);
  const startPos = paperGroup.position.clone(), startQ = paperGroup.quaternion.clone();
  const scale0 = paperGroup.scale.x;
  const size = itemGeometry(it).userData.size;
  const endScale = slot.sc;
  await play(0.5, k => { JAR.lid.position.y = JAR.lidY + 0.55 * ease(k); JAR.lid.rotation.z = 0.35 * ease(k); });
  const mouth = CFG.JAR_POS.clone().add(V3(0, JAR_BOTTOM + jarShape().mouth, 0));
  const endWorld = slot.pos.clone().applyAxisAngle(V3(0, 1, 0), JAR.spin).add(CFG.JAR_POS);
  const endQ = new THREE.Quaternion().setFromEuler(slot.rot).premultiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), JAR.spin));
  SND.whoosh();
  await play(1.1, k => {
    const e = ease(k);
    const a = startPos.clone().lerp(mouth, e); a.y += Math.sin(Math.PI * e) * 0.8;
    paperGroup.position.copy(a);
    paperGroup.scale.setScalar(scale0 + (endScale * 1.2 - scale0) * e);
    paperGroup.quaternion.copy(startQ).slerp(endQ, e);
  });
  await play(0.7, k => {
    const e = easeOut(k);
    paperGroup.position.copy(mouth).lerp(endWorld, e);
    paperGroup.scale.setScalar(endScale * (1.2 - 0.2 * e));
  });
  SND.clink(1);
  // 실제 병 속 작품으로 바꾸기
  paperGroup.visible = false;
  S.viewItem = null;
  syncJar();
  JAR.wobV += 2.5;
  await play(0.5, k => { JAR.lid.position.y = JAR.lidY + 0.55 * (1 - ease(k)); JAR.lid.rotation.z = 0.35 * (1 - ease(k)); });
  if (isNew) {
    onGameResult({
      model: it.model, steps: it.model === 'free' ? (it.folds || []).length : steps().length, playSec: Math.round((Date.now() - (D().startAt || Date.now())) / 1000),
      hints: D().hints || 0, undos: D().undos || 0, mood: it.mood || '', hasText: !!(it.text || '').trim()
    });
    DATA.draft = newDraft(D());
  }
  save(true);
  paperGroup.position.set(0, 0, 0); paperGroup.scale.setScalar(1);
  S.flying = false; S.busy = false;
  setStage('jar');
  selectItem(it.id);
}
// 10-10. 꺼내 보기 · 펼쳐 보기 — 병에서 작품을 꺼내 작업 공간에서 크게 봐요
async function takeOut(unfoldNow) {
  const it = jar().items.find(i => i.id === JAR.selected); if (!it || S.busy) return;
  S.busy = true; S.live = false;
  S.viewItem = it;
  S.F = it.model === 'free' ? itemFold(it) : finalFold(it.model).clone(); creases = [];
  S.cur = null; paperDirty = true; refreshPaper();
  refreshTexture(true);
  syncJar();
  paperOffset.position.copy(view.center).multiplyScalar(-1);
  S.displayK = 1;
  view.yaw = 0; view.pitch = 0; view.zoom = 1;
  viewQ.copy(displayQ(it.model));
  paperGroup.visible = true;
  // 병 자리에서 작업 공간으로 날아와요
  const o = JAR.items.get(it.id);
  const from = CFG.JAR_POS.clone().add(V3(0, 1.5, 0));
  S.camJar = false;
  setStage('view');
  fillDone({ name: it.name, text: it.text, mood: it.mood, date: it.date });
  SND.whoosh();
  S.flying = true;
  await play(0.9, k => {
    const e = ease(k);
    paperGroup.position.copy(from).lerp(V3(0, 0, 0), e);
    paperGroup.scale.setScalar(0.25 + 0.75 * e);
    paperGroup.quaternion.copy(viewQ);
  });
  S.flying = false; S.busy = false;
  if (o) o.visible = false;
  if (unfoldNow) toggleUnfold();
}


/* ---------- 11. 배경 테마 ----------
   테마를 바꿔도 종이·유리병 상태는 그대로예요. (빛 색만 살짝 바뀌어요) */
const THEMES = {
  night: { hemi: [0xeef0ff, 0x8c86b0, 1.5], sun: [0xf2f2ff, 1.8] },
  sunset: { hemi: [0xffe6dc, 0xb08a98, 1.35], sun: [0xffd2b0, 1.7] },
  morning: { hemi: [0xffffff, 0xa8b8c8, 1.4], sun: [0xfffaf0, 1.8] },
  rainy: { hemi: [0xe6ecf2, 0x8a92a0, 1.3], sun: [0xdde4ee, 1.3] }
};
function setTheme(id) {
  if (!THEMES[id]) id = 'night';
  DATA.theme = id; save();
  root.dataset.theme = id;
  root.querySelectorAll('.origami__themes button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.theme === id)));
  const th = THEMES[id];
  hemi.color.set(th.hemi[0]); hemi.groundColor.set(th.hemi[1]); hemi.intensity = th.hemi[2];
  sun.color.set(th.sun[0]); sun.intensity = th.sun[1];
  SND.rain(id === 'rainy');
}
(function buildSky() {
  // 별: 작은 점 하나에 box-shadow 로 여러 개 복제 (요소 2개로 별 160개)
  const r = seeded(42);
  const stars = (n, a) => Array.from({ length: n }, () => `${Math.round(r() * 2400)}px ${Math.round(r() * 1100)}px 0 rgba(255,255,240,${(a * (0.5 + r() * 0.5)).toFixed(2)})`).join(',');
  $('orStarsA').style.boxShadow = stars(70, 1); $('orStarsB').style.boxShadow = stars(90, 0.8);
  // 비 (가는 줄 40개) · 창문 빗방울 (22개)
  const rain = $('orRain');
  for (let i = 0; i < 40; i++) {
    const d = document.createElement('i');
    d.style.left = (r() * 110) + '%'; d.style.animationDuration = (0.7 + r() * 0.6) + 's'; d.style.animationDelay = (-r() * 2) + 's'; d.style.opacity = 0.3 + r() * 0.5;
    rain.appendChild(d);
  }
  const drops = $('orDrops');
  for (let i = 0; i < 22; i++) {
    const b = document.createElement('b'), s = 6 + r() * 16;
    b.style.width = s + 'px'; b.style.height = (s * (1 + r() * 0.3)) + 'px';
    b.style.left = (r() * 100) + '%'; b.style.top = (r() * 90) + '%';
    if (r() < 0.3) { b.className = 'is-slide'; b.style.animationDuration = (6 + r() * 8) + 's'; b.style.animationDelay = (-r() * 8) + 's'; }
    drops.appendChild(b);
  }
})();


/* ---------- 12. 효과음 ----------
   종이 바스락 · 접는 소리 · 유리 찰랑 · 빗소리 — 모두 잡음/음을 합성해서 만들어요 (파일 없음) */
const SND = {
  ac: null, buf: null, rainNode: null, last: 0,
  ensure() {
    if (!this.ac) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      this.ac = new AC();
      const n = this.ac.sampleRate * 2; this.buf = this.ac.createBuffer(1, n, this.ac.sampleRate);
      const d = this.buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      if (DATA.theme === 'rainy') this.rain(true);
    }
    if (this.ac.state === 'suspended') this.ac.resume();
    return this.ac;
  },
  ok() { return DATA.sound && this.ac && this.ac.state === 'running'; },
  noise(dur, type, freq, q, peak, delay) {
    if (!this.ok()) return;
    const ac = this.ac, t = ac.currentTime + (delay || 0);
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = this.buf; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + Math.min(0.03, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(ac.destination);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  },
  tone(f0, f1, dur, peak, delay, type) {
    if (!this.ok()) return;
    const ac = this.ac, t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.05);
  },
  rustle(amount) {            // 종이를 끌 때 바스락
    const now = performance.now();
    if (amount < 0.05 || now - this.last < 55) return;
    this.last = now;
    this.noise(0.09 + Math.random() * 0.05, 'bandpass', 2400 + Math.random() * 2600, 0.9, Math.min(0.09, 0.025 + amount * 0.05));
  },
  crease() {                  // 꾹 — 접는 소리
    this.noise(0.22, 'highpass', 3200, 0.7, 0.09);
    this.noise(0.12, 'lowpass', 500, 0.8, 0.12, 0.02);
  },
  clink(v) {                  // 유리 찰랑
    this.tone(1900, 1850, 0.5, 0.05 * v); this.tone(2870, 2800, 0.35, 0.03 * v, 0.01); this.tone(4100, 4000, 0.2, 0.015 * v, 0.02);
  },
  whoosh() { this.noise(0.5, 'bandpass', 900, 0.6, 0.05); },
  snip() {                    // 싹둑 — 가위 소리
    [0, 0.13].forEach(d => { this.noise(0.07, 'highpass', 4200, 0.8, 0.08, d); this.tone(2400, 1500, 0.05, 0.02, d + 0.01, 'triangle'); });
  },
  chime() { [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, f, 0.9, 0.05, i * 0.11)); },
  rain(on) {                  // 잔잔한 빗소리
    if (!this.ac) return;
    if (on && !this.rainNode && DATA.sound) {
      const ac = this.ac, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = this.buf; s.loop = true; f.type = 'lowpass'; f.frequency.value = 1300; g.gain.value = 0;
      g.gain.setTargetAtTime(0.06, ac.currentTime, 0.8);
      s.connect(f).connect(g).connect(ac.destination); s.start();
      this.rainNode = { s, g };
    } else if ((!on || !DATA.sound) && this.rainNode) {
      const n = this.rainNode; this.rainNode = null;
      n.g.gain.setTargetAtTime(0, this.ac.currentTime, 0.3); setTimeout(() => n.s.stop(), 1500);
    }
  }
};


/* ---------- 13. 오른쪽 패널 ---------- */
function makeBtn(cls, label, pressed, onClick, title) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = cls; b.setAttribute('aria-pressed', String(!!pressed));
  if (label !== null) b.textContent = label;
  if (title) { b.title = title; b.setAttribute('aria-label', title); }
  b.addEventListener('click', onClick);
  return b;
}
const swatchCache = {};
function renderSetup() {
  const d = D();
  // 13-1. 색종이
  el.papers.textContent = '';
  PAPERS.forEach(g => {
    const h = document.createElement('p'); h.className = 'origami__group'; h.textContent = g.group;
    const wrap = document.createElement('div'); wrap.className = 'origami__swatches';
    g.items.forEach(p => {
      const b = makeBtn('origami__swatch', null, d.paper === p.id, () => { d.paper = p.id; save(); renderSetup(); refreshTexture(); }, p.name);
      if (!swatchCache[p.id]) swatchCache[p.id] = paperCanvases({ paper: p.id, texture: 'normal' }, 72, false, null).front.toDataURL();
      b.style.background = `url(${swatchCache[p.id]}) center/cover`;
      wrap.appendChild(b);
    });
    el.papers.append(h, wrap);
  });
  renderCustomPaper(d);
  el.textures.textContent = '';
  TEXTURES.forEach(t => {
    const b = makeBtn('origami__chip', t.name, d.texture === t.id, () => { d.texture = t.id; save(); renderSetup(); refreshTexture(); });
    const s = document.createElement('small'); s.textContent = t.sub; b.appendChild(s);
    el.textures.appendChild(b);
  });
  // 13-1-3. 뒷면 색 — 기본(일반: 흰색 · 한지: 앞면과 같은 색) 또는 직접 고르기
  el.backs.textContent = '';
  const backOk = (c) => { d.back = c; save(); renderSetup(); refreshTexture(); };
  el.backs.appendChild(makeBtn('origami__chip', d.texture === 'hanji' ? '기본 (앞면과 같게)' : '기본 (흰색)', !d.back, () => backOk('')));
  BACKS.forEach(([n, c]) => { const b = makeBtn('origami__swatch origami__swatch--ink', null, d.back === c, () => backOk(c), n); b.style.background = c; el.backs.appendChild(b); });
  {
    const l = document.createElement('label'); l.className = 'origami__color';
    const i = document.createElement('input'); i.type = 'color'; i.value = d.back || '#fbf8f1';
    i.addEventListener('input', () => { d.back = i.value; save(); refreshTexture(); });
    i.addEventListener('change', () => renderSetup());
    const t = document.createElement('span'); t.textContent = '직접'; l.append(i, t);
    el.backs.appendChild(l);
  }
  // 13-2. 문구
  if (document.activeElement !== el.text) el.text.value = d.text;
  el.count.textContent = [...d.text].length;
  el.fonts.textContent = '';
  FONTS.forEach(f => {
    const b = makeBtn('origami__chip', f.name, d.font === f.id, () => { d.font = f.id; save(); renderSetup(); loadFont(f).then(() => refreshTexture(true)); });
    b.style.fontFamily = f.family;
    el.fonts.appendChild(b);
  });
  el.inks.textContent = '';
  INKS.forEach(i => {
    const b = makeBtn('origami__swatch origami__swatch--ink', null, d.ink === i.id, () => { d.ink = i.id; save(); renderSetup(); refreshTexture(); }, i.name);
    b.style.background = i.c;
    el.inks.appendChild(b);
  });
  el.moods.textContent = '';
  MOODS.forEach(m => el.moods.appendChild(makeBtn('origami__chip', m, d.mood === m, () => { d.mood = d.mood === m ? '' : m; save(); renderSetup(); })));
  // 13-3. 도안
  el.models.textContent = '';
  MODELS.forEach(m => {
    const b = document.createElement(m.ready ? 'button' : 'div');
    b.className = 'origami__model' + (m.ready ? '' : ' is-soon');
    if (m.ready) {
      b.type = 'button'; b.setAttribute('aria-pressed', String(d.model === m.id));
      b.addEventListener('click', () => {
        if (d.model === m.id) return;
        // 접던 중에 도안을 바꾸면 새 도안은 처음부터 접어요
        if (d.stage === 'fold') { d.stage = 'setup'; d.step = 0; d.freeOps = []; S.live = false; toast('도안이 바뀌어서 처음부터 접어요'); }
        d.model = m.id; save(); renderSetup(); showSec('model');
        if (d.stage === 'setup' && !S.cur) { S.F = newFold(m.id); paperDirty = true; }   // 종이 모양 미리 보기 (비행기는 직사각형)
      });
    }
    const pic = document.createElement('div'); pic.className = 'origami__model-pic';
    if (m.id === 'free') pic.innerHTML = SILHOUETTES.free;
    else if (m.ready) { const img = document.createElement('img'); img.alt = ''; img.src = modelThumb(m.id); pic.appendChild(img); }
    else pic.innerHTML = SILHOUETTES[m.id] || '';
    const nm = document.createElement('span'); nm.className = 'origami__model-name'; nm.textContent = m.name;
    const lv = document.createElement('span'); lv.className = 'origami__model-level';
    lv.textContent = m.level ? '난이도 ' + '●'.repeat(m.level) + '○'.repeat(3 - m.level) + (m.sub ? ' · ' + m.sub : '') : (m.sub || '');
    b.append(pic, nm, lv);
    if (!m.ready) { const s = document.createElement('span'); s.className = 'origami__model-soon'; s.textContent = '준비 중'; b.appendChild(s); }
    el.models.appendChild(b);
  });
}
// 13-1-2. 나만의 종이 — 바탕 색 · 그라데이션 · 무늬 · 무늬 색 · 사진 불러오기
const PATTERNS = [{ id: '', name: '없음' }, { id: 'star', name: '별' }, { id: 'flower', name: '꽃' }, { id: 'check', name: '체크' }, { id: 'dot', name: '도트' }];
function renderCustomPaper(d) {
  const cu = d.custom;
  const h = document.createElement('p'); h.className = 'origami__group'; h.textContent = '나만의 종이';
  const box = document.createElement('div'); box.className = 'origami__custom' + (d.paper === 'custom' ? ' is-on' : '');
  // 처음에는 접혀 있고, 누르면 펼쳐져요
  if (!S.customOpen && d.paper !== 'custom') {
    const open = makeBtn('origami__chip', '+ 나만의 종이 만들기 (색 · 무늬 · 사진)', false, () => { S.customOpen = true; renderSetup(); });
    el.papers.append(h, open);
    return;
  }
  const useCustom = () => {
    d.paper = 'custom'; save(); refreshTexture();
    box.classList.add('is-on');
    el.papers.querySelectorAll('.origami__swatch').forEach(b => b.setAttribute('aria-pressed', 'false'));
  };
  const colorRow = (label, value, onInput) => {
    const l = document.createElement('label'); l.className = 'origami__color';
    const i = document.createElement('input'); i.type = 'color'; i.value = value;
    i.addEventListener('input', () => { onInput(i.value); useCustom(); });
    const t = document.createElement('span'); t.textContent = label;
    l.append(i, t); return l;
  };
  const row = (...kids) => { const r = document.createElement('div'); r.className = 'origami__chips'; r.append(...kids); return r; };
  // 바탕 색 · 그라데이션
  const gradBtn = makeBtn('origami__chip', '그라데이션', !!cu.grad, () => { cu.grad = cu.grad ? '' : '#ffffff'; useCustom(); renderSetup(); });
  box.appendChild(row(colorRow('바탕 색', cu.c, v => { cu.c = v; }), gradBtn));
  if (cu.grad) box.appendChild(row(colorRow('두 번째 색', cu.grad, v => { cu.grad = v; })));
  // 무늬
  const pats = PATTERNS.map(pt => makeBtn('origami__chip', pt.name, (cu.pattern || '') === pt.id, () => { cu.pattern = pt.id; useCustom(); renderSetup(); }));
  const ph = document.createElement('p'); ph.className = 'origami__mini'; ph.textContent = '무늬';
  box.append(ph, row(...pats));
  if (cu.pattern) box.appendChild(row(colorRow('무늬 색', cu.ink, v => { cu.ink = v; })));
  // 사진 · 그림 불러오기
  const up = document.createElement('label'); up.className = 'origami__chip origami__upload';
  const file = document.createElement('input'); file.type = 'file'; file.accept = 'image/*';
  file.addEventListener('change', () => { importImage(file.files[0], d); file.value = ''; });
  up.append(document.createTextNode(cu.img ? '다른 사진 불러오기' : '사진 · 그림 불러오기'), file);
  const kids = [up];
  if (cu.img) kids.push(makeBtn('origami__chip', '사진 빼기', false, () => { cu.img = ''; cleanImages(); useCustom(); renderSetup(); }));
  box.appendChild(row(...kids));
  // 미리보기 칸 (누르면 나만의 종이 쓰기)
  const pick = makeBtn('origami__swatch origami__swatch--custom', null, d.paper === 'custom', () => { useCustom(); renderSetup(); }, '나만의 종이 쓰기');
  pick.style.background = `url(${paperCanvases({ paper: 'custom', custom: cu, texture: 'normal' }, 72, false, null).front.toDataURL()}) center/cover`;
  box.prepend(row(pick, Object.assign(document.createElement('span'), { className: 'origami__mini', textContent: d.paper === 'custom' ? '지금 쓰는 종이예요' : '아래에서 꾸민 뒤 눌러 쓰기' })));
  el.papers.append(h, box);
}
// 사진을 512×512 로 줄여서 브라우저에 저장해요 (사진 원본은 저장하지 않아요)
function importImage(f, d) {
  if (!f || !/^image\//.test(f.type)) { toast('그림 파일만 불러올 수 있어요'); return; }
  const url = URL.createObjectURL(f), im = new Image();
  im.onload = () => {
    const N = 512, cv = document.createElement('canvas'); cv.width = cv.height = N;
    const s = Math.min(im.naturalWidth, im.naturalHeight);
    cv.getContext('2d').drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, N, N);
    URL.revokeObjectURL(url);
    const id = 'img-' + uid(), old = d.custom.img;
    const px = cv.getContext('2d').getImageData(0, 0, N, N).data;
    let alpha = false; for (let i = 3; i < px.length; i += 64) if (px[i] < 250) { alpha = true; break; }
    DATA.images[id] = alpha ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', 0.85);   // 투명한 곳이 있으면 그대로 살려요
    d.custom.img = id; d.paper = 'custom';
    cleanImages();
    try { localStorage.setItem(CFG.STORE_KEY, JSON.stringify(DATA)); }
    catch (e) { delete DATA.images[id]; d.custom.img = old; toast('저장 공간이 부족해서 사진을 넣지 못했어요'); }
    renderSetup(); refreshTexture();
  };
  im.onerror = () => { URL.revokeObjectURL(url); toast('그림을 읽지 못했어요'); };
  im.src = url;
}
// 어디에도 쓰이지 않는 사진은 지워요 (저장 공간 아끼기)
function cleanImages() {
  const used = new Set();
  const add = x => { if (x && x.custom && x.custom.img) used.add(x.custom.img); };
  add(D()); DATA.jars.forEach(j => j.items.forEach(add));
  Object.keys(DATA.images).forEach(id => { if (!used.has(id)) { delete DATA.images[id]; delete imgObjs[id]; } });
}
// 아직 없는 도안은 간단한 실루엣
const SILHOUETTES = {
  free: '<svg viewBox="0 0 100 100"><rect x="18" y="18" width="64" height="64" rx="3" fill="none" stroke="#3a3345" stroke-width="3" opacity=".5"/><path d="M18 70 L70 18" stroke="#bdf162" stroke-width="5" stroke-dasharray="7 6"/><path d="M62 52 q14 6 10 22" fill="none" stroke="#3a3345" stroke-width="3" stroke-linecap="round"/><path d="M66 72 l6 4 l3 -7" fill="none" stroke="#3a3345" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  heart: '<svg viewBox="0 0 100 100"><path d="M50 84 L16 48 Q8 36 16 26 Q28 14 42 24 L50 32 L58 24 Q72 14 84 26 Q92 36 84 48 Z" fill="#3a3345" opacity=".25"/></svg>',
  star: '<svg viewBox="0 0 100 100"><path d="M50 10 L61 38 L91 39 L67 57 L76 87 L50 70 L24 87 L33 57 L9 39 L39 38 Z" fill="#3a3345" opacity=".25"/></svg>',
  butterfly: '<svg viewBox="0 0 100 100"><path d="M50 50 L14 22 L10 58 L46 56 L24 84 L50 64 L76 84 L54 56 L90 58 L86 22 Z" fill="#3a3345" opacity=".25"/></svg>',
  plane: '<svg viewBox="0 0 100 100"><path d="M10 62 L88 38 L60 58 L90 66 L58 64 Z" fill="#3a3345" opacity=".25"/></svg>',
};
// 다 접은 모양 미리보기 그림 (한 번만 그려서 재사용)
const thumbCache = {};
let thumbR = null;     // 미리보기 그림용 작은 화면 (하나만 만들어 계속 써요)
function modelThumb(model) {
  const key = model + '|' + paperKey(D()) + '|' + D().texture + '|' + imgTick;
  if (thumbCache[key]) return thumbCache[key];
  if (!thumbR) { thumbR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); thumbR.setSize(168, 168); thumbR.outputColorSpace = THREE.SRGBColorSpace; }
  const r2 = thumbR;
  const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xffffff, 0x8a84a0, 1.3));
  const dl = new THREE.DirectionalLight(0xffffff, 1.5); dl.position.set(2, 3, 4); sc.add(dl);
  const o = makeItemObject({ id: 'thumb', model, paper: D().paper, texture: D().texture, custom: D().custom });
  o.remove(o.userData.glow);
  o.quaternion.copy(displayQ(model)); sc.add(o);
  const sz = o.children[0].geometry.userData.size || 2;
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20); cam.position.set(0, -0.1 * sz, sz * 1.75 + 0.3); cam.lookAt(0, 0, 0);
  r2.render(sc, cam);
  const url = r2.domElement.toDataURL();
  return (thumbCache[key] = url);
}
function loadFont(f) {
  if (!document.fonts || !document.fonts.load) return Promise.resolve();
  return document.fonts.load(`${f.weight} 40px ${f.family}`).catch(() => {});
}
el.text.addEventListener('input', () => {
  const chars = [...el.text.value];
  if (chars.length > 40) el.text.value = chars.slice(0, 40).join('');
  D().text = el.text.value; el.count.textContent = [...el.text.value].length;
  save(); refreshTexture();
});


/* ---------- 14. 화면 전환 · 버튼 ---------- */
const SECS = ['paper', 'text', 'model'];
function showSec(sec) {
  S.sec = sec;
  el.setup.querySelectorAll('.origami__sec').forEach(s => { s.hidden = s.dataset.sec !== sec; });
  const i = SECS.indexOf(sec);
  el.prev.disabled = i === 0;
  const started = D().stage === 'fold';
  el.next.textContent = i < 2 ? '다음' : (started ? '이어서 접기' : '접기 시작');
  if (sec === 'model') renderSetup();
  updateTop();
}
function setStage(stage) {
  S.stage = stage; freeT = 0;
  if (stage !== 'fold') { freeDash.visible = false; freeEnds.forEach(e => { e.visible = false; }); }
  else if (isFree() && S.free.line) showFreeLine();
  root.dataset.stage = stage;
  el.setup.hidden = stage !== 'setup';
  el.guide.hidden = stage !== 'fold';
  el.done.hidden = stage !== 'done' && stage !== 'view';
  el.jar.hidden = stage !== 'jar';
  el.toJar.hidden = stage !== 'done';
  el.backJar.hidden = stage !== 'view';
  el.doneLabel.textContent = stage === 'view' ? 'FROM MY JAR' : 'COMPLETE';
  el.doneTitle.textContent = stage === 'view' ? '꺼내 본 작품' : modelName(D().model) + ' 완성!';
  el.unfoldBtn.textContent = S.unfolded ? '다시 접기' : '펼쳐 보기';
  if (stage === 'jar') { S.camJar = true; paperGroup.visible = false; syncJar(); renderJarStyle(); el.newBtn.textContent = D().stage === 'fold' && D().step > 0 ? '이어서 접기' : '새 종이 접기'; }
  else { S.camJar = false; if (!S.flying) paperGroup.visible = true; }
  if (stage === 'setup') { paperGroup.quaternion.identity(); S.displayK = 0; }
  if (stage !== 'jar') { JAR.selected = null; el.detail.hidden = true; el.jarTip.hidden = false; }
  updateTop();
}
function updateTop() {
  const map = { setup: SECS.indexOf(S.sec), fold: 3, done: 4, view: 4, jar: -1 };
  const on = map[S.stage];
  const items = el.steps.querySelectorAll('li > *');
  items.forEach((b, i) => { b.classList.toggle('is-on', i === on); b.classList.toggle('is-past', on > i); b.parentElement.classList.toggle('is-done', on > i); });
  el.steps.querySelectorAll('button').forEach(b => { b.disabled = S.stage === 'done' || S.stage === 'view' || S.busy; });
}
// 14-1. 위쪽 단계 버튼 (종이 · 문구 · 도안) — 접는 중에도 종이를 바꿀 수 있어요 (접은 상태는 그대로)
el.steps.querySelectorAll('button[data-go]').forEach(b => b.addEventListener('click', () => {
  if (S.busy || S.stage === 'done' || S.stage === 'view') return;
  if (S.stage === 'fold' && S.cur && S.cur.mode === 'drag') return;
  if (S.stage === 'jar') returnFromJar();
  setStage('setup'); showSec(b.dataset.go);
}));
el.prev.addEventListener('click', () => { const i = SECS.indexOf(S.sec); if (i > 0) showSec(SECS[i - 1]); });
el.next.addEventListener('click', () => {
  const i = SECS.indexOf(S.sec);
  if (i < 2) { showSec(SECS[i + 1]); return; }
  // 접기 시작 · 이어서 접기
  if (D().stage === 'fold') { if (S.live && S.snaps.length) { setStage('fold'); updateGuide(true); } else startFolding(true); return; }
  D().stage = 'fold'; save();
  startFolding(false);
});
el.undo.addEventListener('click', () => (isFree() ? freeUndo() : undo(false)));
el.help.addEventListener('click', help);
el.freeFlip.addEventListener('click', freeFlip);
el.freeDir.addEventListener('click', () => { S.free.dir = S.free.dir === 'front' ? 'back' : 'front'; updateGuide(); });
el.freeClear.addEventListener('click', freeClearLine);
el.freeCut.addEventListener('click', () => { if (S.busy || S.cur) return; S.free.cut = !S.free.cut; showFreeLine(); updateGuide(true); });
el.freeDone.addEventListener('click', () => {
  if (S.busy || S.cur) return;
  if (!D().freeOps.some(o => !o.turn)) { toast('먼저 한 번 이상 접어 주세요'); return; }
  freeClearLine(); finishFold();
});
let restartArm = 0;
el.restart.addEventListener('click', () => {
  if (Date.now() - restartArm > 3000) { restartArm = Date.now(); el.restart.textContent = '정말요?'; setTimeout(() => { el.restart.textContent = '처음부터'; }, 3000); return; }
  restartArm = 0; el.restart.textContent = '처음부터';
  if (isFree()) freeRestart(); else undo(true);
});
el.unfoldBtn.addEventListener('click', toggleUnfold);
el.toJar.addEventListener('click', putInJar);
el.backJar.addEventListener('click', putInJar);
el.name.addEventListener('input', () => {
  if (S.stage === 'view' && S.viewItem) { S.viewItem.name = el.name.value.trim() || S.viewItem.name; save(); }
  else { D().name = el.name.value; save(); }
});
el.jarName.addEventListener('input', () => { jar().name = el.jarName.value.trim() || '나의 유리병'; save(); });
el.takeOut.addEventListener('click', () => takeOut(false));
el.openItem.addEventListener('click', () => takeOut(true));
el.delItem.addEventListener('click', removeItem);
el.jarBtn.addEventListener('click', () => {
  if (S.busy || S.stage === 'jar' || S.flying) return;
  if (S.stage === 'fold' && S.cur && S.cur.mode === 'drag') return;
  if (S.stage === 'view') { putInJar(); return; }
  if (S.stage === 'done') { toast('먼저 "유리병에 넣기"를 눌러 보세요'); return; }
  S.prevStage = S.stage;
  setStage('jar');
});
function returnFromJar() {
  paperGroup.visible = true;
}
el.newBtn.addEventListener('click', () => {
  if (S.busy) return;
  returnFromJar();
  if (D().stage === 'fold') { if (S.live && S.snaps.length) { setStage('fold'); updateGuide(true); } else startFolding(true); return; }
  // 새 종이: 펼친 정사각형으로
  S.runTok++; S.F = newFold(D().model); S.live = true; S.cur = null; S.snaps = []; creases = []; S.unfolded = false; S.viewItem = null;
  paperGroup.quaternion.identity(); paperOffset.position.set(0, 0, 0); S.displayK = 0;
  paperDirty = true; refreshTexture(true);
  setStage('setup'); showSec('paper');
});
el.sound.addEventListener('click', () => {
  DATA.sound = !DATA.sound; save();
  el.sound.setAttribute('aria-pressed', String(DATA.sound));
  el.sound.textContent = DATA.sound ? 'SOUND ON' : 'SOUND OFF';
  if (DATA.sound) SND.ensure();
  SND.rain(DATA.sound && DATA.theme === 'rainy');
});
root.querySelectorAll('.origami__themes button').forEach(b => b.addEventListener('click', () => { SND.ensure(); setTheme(b.dataset.theme); }));
root.addEventListener('pointerdown', () => SND.ensure(), { once: true });

let toastTimer = 0;
function toast(text) {
  el.toast.textContent = text; el.toast.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.toast.hidden = true; }, 2600);
}


/* ---------- 15. 매 프레임 · 시작 ---------- */
const tweens = [];
function tween(dur, fn, done) { tweens.push({ t: 0, dur: Math.max(0.001, dur), fn, done }); }
function updateTweens(dt) {
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i]; tw.t += dt;
    const k = Math.min(1, tw.t / tw.dur);
    tw.fn(k);
    if (k >= 1) { tweens.splice(i, 1); tw.done && tw.done(); }
  }
}
function updateGuideVisual() {
  const cur = S.cur;
  if (!guide.visible || !cur || !cur.rec.path) return;
  const hp = handlePos(cur.rec, cur.t);
  const pulse = 1 + Math.sin(S.time * 4) * 0.15;
  const sz = Math.max(0.16, view.size * 0.09);
  handleSpr.position.copy(hp); handleSpr.scale.setScalar(sz * 2.2 * pulse);
  handleDot.position.copy(hp); handleDot.scale.setScalar(sz * 0.45);
  const dragging = cur.mode === 'drag';
  pathMat.opacity = dragging ? 0.35 : 0.85; dashMat.opacity = dragging ? 0.5 : 0.9;
  handleSpr.material.opacity = dragging ? 0.5 : 0.9;
  guide.matrix.copy(paperOffset.matrixWorld); guide.matrixAutoUpdate = false;
}

let last = performance.now(), running = false;
function frame(now) {
  if (!running) return;
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  S.time += dt;
  try {
    updateTweens(dt);
    updateIdle(dt);
    if (paperDirty) refreshPaper();
    updateDisplay(dt);
    scene.updateMatrixWorld();
    updateCamera(dt);
    updateGuideVisual();
    JAR.group.visible = S.stage === 'jar' || !!S.camJar;
    if (JAR.group.visible) updateJar(dt);
    renderer.render(scene, camera);
  } catch (e) { console.error('[origami]', e); }
  requestAnimationFrame(frame);
}
// 화면이 안 보이면 멈춰요 (다른 탭 · 창 최소화)
function setRunning(on) {
  if (on === running) return;
  running = on;
  if (on) { last = performance.now(); requestAnimationFrame(frame); }
  else if (SND.ac && SND.ac.state === 'running') SND.ac.suspend();
}
document.addEventListener('visibilitychange', () => setRunning(!document.hidden));
// 주소 끝에 ?debug 가 있을 때만 점검용으로 열어 둬요 (평소에는 쓰지 않아요)
if (location.search.includes('debug')) window.__or = { S, toScreen, handlePos, D, DATA, JAR, camera, V3, itemAt, pointer };
window.addEventListener('pagehide', () => save(true));
window.addEventListener('resize', resize);

// 시작
(function start() {
  resize();
  buildContainer();
  setTheme(DATA.theme);
  el.sound.setAttribute('aria-pressed', String(DATA.sound));
  el.sound.textContent = DATA.sound ? 'SOUND ON' : 'SOUND OFF';
  const d = D();
  renderSetup();
  loadFont(FONTS.find(f => f.id === d.font) || FONTS[0]).then(() => { texKey = ''; refreshTexture(); });
  if (d.stage === 'fold') startFolding(true);
  else if (d.stage === 'done') startFolding(true);
  else { S.F = newFold(d.model); S.live = true; refreshTexture(true); setStage('setup'); showSec('paper'); }
  syncJar();
  // 페이지 주소 끝에 #jar 가 있으면 유리병부터 보여줘요
  if (location.hash === '#jar') setStage('jar');
  setRunning(!document.hidden);
  root.classList.add('is-ready');
})();
