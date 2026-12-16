/* =============================================================
   SUNPLEWE — HOME (index.html 전용)
   인트로 영상 → NO MORE STRESS 타이틀 → START 를 누르면 analyze.html
   ============================================================= */
'use strict';

/* =============================================================
   타이틀 연출
   - 등장: 배경 줌아웃 → 로고가 쾅 내려찍힘(화면 흔들림 · 번쩍 · 링 · 별 튀김) → 구름 빼꼼 → 앞발 탁 → START
   - START: 구름이 부들부들 부풀다가 펑! 터지고 → 분석(analyze.html) 시작
   타이밍은 css/home.css 의 animation-delay 와 맞춰 두었어요
   ============================================================= */
const TITLE = $('#title');
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const T_SLAM_HIT = 400 + 720 * 0.55;   // 로고가 바닥에 닿는 순간(ms) = tSlam delay + 55%
const T_PAW_HIT = 1620 + 160;          // 앞발이 로고를 잡는 순간

function fxBox() { return $('.t-fx', TITLE).getBoundingClientRect(); }
function centerOf(el, fy = 0.5) {
  const r = el.getBoundingClientRect(), b = fxBox();
  return { x: r.left - b.left + r.width / 2, y: r.top - b.top + r.height * fy, w: r.width, h: r.height };
}
const rnd = (a, b) => a + Math.random() * (b - a);
function retrigger(cls, ms) { TITLE.classList.remove(cls); void TITLE.offsetWidth; TITLE.classList.add(cls); setTimeout(() => TITLE.classList.remove(cls), ms); }
function flash(peak = .7, ms = 380) {
  $('.t-flash', TITLE).animate([{ opacity: peak }, { opacity: 0 }], { duration: ms, easing: 'cubic-bezier(.2,.8,.2,1)' });
}
function spawn(cls, x, y, size, frames, opt) {
  const el = document.createElement('i');
  el.className = cls;
  el.style.width = el.style.height = size + 'px';
  if (opt.color) el.style.background = opt.color;
  if (opt.h) el.style.height = opt.h + 'px';
  el.style.left = x + 'px'; el.style.top = y + 'px';
  $('.t-fx', TITLE).appendChild(el);
  const a = el.animate(frames, { duration: opt.dur, easing: opt.ease || 'cubic-bezier(.15,.75,.25,1)', delay: opt.delay || 0, fill: 'both' });
  a.onfinish = () => el.remove();
}
/* 쇼크웨이브 링 */
function ring(c, size, color) {
  spawn('t-ring', c.x - size / 2, c.y - size / 2, size,
    [{ transform: 'scale(.15)', opacity: 1 }, { transform: 'scale(1)', opacity: 0 }],
    { dur: 650, color: 'transparent' });
  const el = $('.t-fx', TITLE).lastElementChild; if (color) el.style.borderColor = color;
}
/* 별 튀김 + 집중선 */
function sparks(c, n, spread, colors) {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2 + rnd(-.2, .2), d = spread * rnd(.6, 1.15), s = rem * rnd(1.6, 3.4);
    const dx = Math.cos(ang) * d, dy = Math.sin(ang) * d;
    spawn('t-spark', c.x - s / 2, c.y - s / 2, s,
      [{ transform: 'translate(0,0) scale(.3) rotate(0deg)', opacity: 1 },
       { transform: `translate(${dx}px,${dy}px) scale(1) rotate(${rnd(-260, 260)}deg)`, opacity: 1, offset: .7 },
       { transform: `translate(${dx * 1.1}px,${dy * 1.1 + rem * 3}px) scale(.4) rotate(${rnd(-360, 360)}deg)`, opacity: 0 }],
      { dur: rnd(650, 950), color: colors[i % colors.length] });
  }
}
function speedLines(c, n, r0, r1) {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * 360 + rnd(-6, 6), len = rnd(r1 * .25, r1 * .45);
    spawn('t-line', c.x, c.y - rem * .45, len,
      [{ transform: `rotate(${ang}deg) translateX(${r0}px) scaleX(.2)`, opacity: 0 },
       { transform: `rotate(${ang}deg) translateX(${r0 + r1 * .3}px) scaleX(1)`, opacity: 1, offset: .35 },
       { transform: `rotate(${ang}deg) translateX(${r0 + r1}px) scaleX(.1)`, opacity: 0 }],
      { dur: 520, h: rem * rnd(.5, 1) });
  }
}

/* 등장 */
function playTitle() {
  TITLE.classList.add('show');
  if (REDUCED) return;
  setTimeout(() => {               // 로고 착지: 쾅!
    const c = centerOf($('.t-logo', TITLE), .55);
    retrigger('shake', 520);
    flash(.55, 320);
    ring(c, c.w * 1.25);
    speedLines(c, 22, c.w * .42, c.w * .5);
    sparks(c, 14, c.w * .62, ['#BEF05F', '#FFFFFF', '#B79CF0', '#FFE36A']);
  }, T_SLAM_HIT);
  setTimeout(() => {               // 앞발로 로고를 탁 잡으면 로고가 살짝 눌려요
    TITLE.classList.remove('grab'); void TITLE.offsetWidth; TITLE.classList.add('grab');
    const c = centerOf($('.t-paws', TITLE), .85);
    sparks(c, 6, c.w * .45, ['#FFFFFF', '#BEF05F']);
  }, T_PAW_HIT);
}

/* START → 구름 펑 → ANALYZE */
let going = false;
$('#startBtn').addEventListener('click', () => {
  if (going) return; going = true;
  const go = () => { location.href = 'analyze.html'; };
  if (REDUCED) return go();
  $('#startBtn').disabled = true;
  TITLE.classList.add('go');
  const cloud = $('.t-cloud', TITLE), paws = $('.t-paws', TITLE);
  // 1) 부들부들 떨면서 부풀기
  const jitter = [];
  for (let i = 0; i <= 12; i++) {
    const k = i / 12, amp = 1.5 + k * 4;
    jitter.push({ transform: `translate(${i % 2 ? amp : -amp}%,${rnd(-1, 1) * amp * .6}%) scale(${1 + k * .22}) rotate(${(i % 2 ? 1 : -1) * k * 3}deg)`,
                  filter: `brightness(${1 + k * .35})` });
  }
  const tremble = { duration: 520, easing: 'linear', fill: 'forwards' };
  cloud.animate(jitter, tremble); paws.animate(jitter, tremble);
  // 2) 펑!
  setTimeout(() => {
    const c = centerOf(cloud, .45);
    const pop = [{ transform: 'scale(1.25)', opacity: 1, filter: 'brightness(1.4)' }, { transform: 'scale(1.7)', opacity: 0, filter: 'brightness(2)' }];
    cloud.animate(pop, { duration: 140, fill: 'forwards' }); paws.animate(pop, { duration: 140, fill: 'forwards' });
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    for (let i = 0; i < 24; i++) {           // 연기 덩어리 (앞 6개는 가운데에 뭉쳐 있다가 크게 부풀어요)
      const core = i < 6, ang = (i / (core ? 6 : 18)) * Math.PI * 2 + rnd(-.25, .25);
      const d = c.w * (core ? rnd(.1, .3) : rnd(.6, 1.35)), s = rem * (core ? rnd(10, 15) : rnd(6, 12));
      const dx = Math.cos(ang) * d, dy = Math.sin(ang) * d * .8;
      spawn('t-puff', c.x - s / 2, c.y - s / 2, s,
        [{ transform: 'translate(0,0) scale(.35)', opacity: 1 },
         { transform: `translate(${dx * .8}px,${dy * .8}px) scale(1.15)`, opacity: 1, offset: .5 },
         { transform: `translate(${dx}px,${dy - rem * 2}px) scale(1.5)`, opacity: 0 }],
        { dur: core ? rnd(650, 800) : rnd(800, 1100) });
    }
    ring(c, c.w * 2.2);
    ring(c, c.w * 1.4, '#FFFFFF');
    speedLines(c, 26, c.w * .4, c.w * .9);
    sparks(c, 18, c.w * 1.1, ['#BEF05F', '#FFFFFF', '#B79CF0', '#FFE36A']);
    flash(.45, 260);
    retrigger('shake-big', 640);
    $('.t-logo', TITLE).animate([{ transform: 'none' }, { transform: 'translateY(-2%) scale(1.06)' }, { transform: 'none' }],
      { duration: 520, easing: 'cubic-bezier(.34,1.45,.64,1)' });
  }, 520);
  // 3) 분석 페이지로
  setTimeout(() => TITLE.classList.add('leaving'), 1350);
  setTimeout(go, 1700);
});

/* 인트로: 영상 재생 → 끝나면(또는 SKIP) 타이틀 페이드 인
   같은 탭에서 이미 한 번 봤으면(다른 메뉴에 갔다가 HOME 으로 돌아오면) 바로 타이틀을 보여 줘요.
   매번 영상을 보고 싶으면 INTRO_ONCE 를 false 로 바꾸세요. */
const INTRO_ONCE = true;
const INTRO_SEEN_KEY = 'nms-intro-seen';
let introDone = false;
function finishIntro() {
  if (introDone) return;
  introDone = true;
  try { sessionStorage.setItem(INTRO_SEEN_KEY, '1'); } catch (e) {}
  $('#intro').classList.add('done');
  $('#introVideo').pause();
  $('#soundBtn').hidden = true;
  requestAnimationFrame(playTitle);
}
function startIntro() {
  let seen = false; try { seen = INTRO_ONCE && sessionStorage.getItem(INTRO_SEEN_KEY) === '1'; } catch (e) {}
  if (seen) { $('#intro').style.transition = 'none'; finishIntro(); return; }
  const v = $('#introVideo');
  if (!v.getAttribute('src')) v.src = ASSETS.introVideo;
  v.addEventListener('ended', finishIntro, { once: true });
  v.addEventListener('error', finishIntro, { once: true });
  v.muted = false;
  const p = v.play();
  if (p && p.catch) p.catch(() => {
    // 브라우저가 소리 있는 자동 재생을 막으면: 음소거로 먼저 재생하고, 클릭 한 번에 소리 켜기
    v.muted = true;
    $('#soundBtn').hidden = false;
    const unmute = e => {
      if (e && e.target.closest && e.target.closest('#skipIntro')) return;
      v.muted = false; $('#soundBtn').hidden = true;
      if (v.paused && !introDone) v.play().catch(() => {});
      removeEventListener('pointerdown', unmute, true); removeEventListener('keydown', unmute, true);
    };
    addEventListener('pointerdown', unmute, true); addEventListener('keydown', unmute, true);
    v.play().catch(finishIntro);
  });
}
$('#skipIntro').addEventListener('click', finishIntro);

startIntro();

/* 분석 페이지에서 '뒤로'로 돌아오면(페이지가 그대로 복원돼요) 구름과 버튼을 원래대로 */
addEventListener('pageshow', e => {
  if (!e.persisted) return;
  going = false;
  $('#startBtn').disabled = false;
  TITLE.classList.remove('go', 'leaving', 'shake', 'shake-big');
  [$('.t-cloud', TITLE), $('.t-paws', TITLE), $('.t-logo', TITLE)].forEach(el => el.getAnimations().forEach(a => { if (!(a instanceof CSSAnimation)) a.cancel(); }));
  $('.t-fx', TITLE).replaceChildren();
});
