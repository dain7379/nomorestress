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
  // 2) 펑! — 구름 그림을 그대로 잘라 낸 몽글몽글한 조각들이 흩어지면서 연기처럼 부풀고 흐려져요
  setTimeout(() => {
    const r = cloud.getBoundingClientRect(), box = fxBox();
    const x0 = r.left - box.left, y0 = r.top - box.top, cw = r.width, ch = r.height;
    const src = cloud.currentSrc || cloud.src, rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    // 조각의 무늬는 구름 윗부분(눈 · 입 · 앞발이 없는 털 부분)에서 떠 와요 → 눈이 여러 개 날아다니지 않게
    const chunk = (u, v, size, o) => {
      const el = document.createElement('i');
      el.className = 't-chunk';
      const sx = rnd(.32, .68) * cw - size / 2, sy = rnd(.27, .33) * ch - size / 2;
      Object.assign(el.style, {
        left: x0 + u * cw - size / 2 + 'px', top: y0 + v * ch - size / 2 + 'px', width: size + 'px', height: size + 'px',
        backgroundImage: `url("${src}")`, backgroundSize: `${cw}px ${ch}px`, backgroundPosition: `${-sx}px ${-sy}px`
      });
      $('.t-fx', TITLE).appendChild(el);
      const a = el.animate(o.frames, { duration: o.dur, easing: o.ease || 'cubic-bezier(.12,.7,.3,1)', fill: 'both' });
      a.onfinish = () => el.remove();
    };
    // 뭉게구름 덩어리 (구름 모양 안쪽을 고르게 덮는 자리들)
    const spots = [[.36,.22],[.52,.16],[.66,.24],[.18,.42],[.34,.4],[.5,.38],[.67,.4],[.83,.44],
                   [.1,.64],[.27,.62],[.43,.6],[.58,.6],[.74,.62],[.9,.66],[.2,.84],[.38,.82],[.62,.82],[.8,.84]];
    spots.forEach(([u, v]) => {
      let dx = u - .5, dy = v - .55; const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
      const dist = cw * rnd(.45, 1), size = cw * rnd(.27, .33), rot = rnd(-40, 40);
      chunk(u, v, size, {
        dur: rnd(950, 1350),
        frames: [
          { transform: 'translate(0,0) scale(1.02) rotate(0deg)', opacity: 1, filter: 'brightness(1.3) blur(0px)' },
          { transform: `translate(${dx * dist * .55}px,${dy * dist * .55 - rem}px) scale(1.18) rotate(${rot * .5}deg)`, opacity: 1, filter: 'brightness(1.05) blur(0px)', offset: .3 },
          { transform: `translate(${dx * dist * .8}px,${dy * dist * .8 - rem * 3}px) scale(1.45) rotate(${rot * .8}deg)`, opacity: .85, filter: `brightness(1) blur(${rem * .3}px)`, offset: .6 },
          { transform: `translate(${dx * dist}px,${dy * dist - rem * 5}px) scale(1.75) rotate(${rot}deg)`, opacity: 0, filter: `brightness(1) blur(${rem * 1.4}px)` }]
      });
    });
    // 가운데에서 천천히 퍼지는 연기 (같은 구름 질감을 크게 흐려서)
    for (let k = 0; k < 6; k++) {
      const u = .5 + rnd(-.18, .18), v = .5 + rnd(-.12, .12), ang = (k / 6) * Math.PI * 2;
      chunk(u, v, cw * .32, {
        dur: rnd(1400, 1800), ease: 'cubic-bezier(.2,.6,.3,1)',
        frames: [
          { transform: 'translate(0,0) scale(.9)', opacity: 0, filter: 'blur(0px)' },
          { transform: 'translate(0,0) scale(2)', opacity: .55, filter: `blur(${rem * .6}px)`, offset: .25 },
          { transform: `translate(${Math.cos(ang) * cw * .3}px,${Math.sin(ang) * ch * .25 - rem * 6}px) scale(4.2)`, opacity: 0, filter: `blur(${rem * 2.4}px)` }]
      });
    }
    // 진짜 구름은 조각들 아래에서 부풀며 금방 사라져요 (얼굴은 여기서 같이 사라짐)
    const pop = [{ opacity: 1, transform: 'scale(1.22)', filter: 'brightness(1.35)' }, { opacity: 0, transform: 'scale(1.4)', filter: 'brightness(1.6)' }];
    cloud.animate(pop, { duration: 160, easing: 'ease-out', fill: 'forwards' }); paws.animate(pop, { duration: 160, easing: 'ease-out', fill: 'forwards' });
    retrigger('shake', 520);
    $('.t-logo', TITLE).animate([{ transform: 'none' }, { transform: 'translateY(-1.5%) scale(1.04)' }, { transform: 'none' }],
      { duration: 560, easing: 'cubic-bezier(.34,1.45,.64,1)' });
  }, 520);
  // 3) 분석 페이지로
  setTimeout(() => TITLE.classList.add('leaving'), 1550);
  setTimeout(go, 1900);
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
/* 소리 버튼: 소리가 나고 있으면 '소리 끄기', 꺼져 있으면 '소리 켜기' — 누를 때마다 바뀌어요 */
function setSound(on) {
  const v = $('#introVideo'), btn = $('#soundBtn'), label = on ? '소리 끄기' : '소리 켜기';
  v.muted = !on;
  if (on && v.paused && !introDone) v.play().catch(() => {});
  btn.classList.toggle('on', on);
  btn.setAttribute('aria-label', label);
  btn.setAttribute('aria-pressed', String(!on));
  $('span', btn).textContent = label;
}
$('#soundBtn').addEventListener('click', () => setSound($('#introVideo').muted));
/* 휴대폰에서는 인트로 영상 없이 바로 타이틀 (영상 파일도 내려받지 않아요)
   휴대폰 = 화면 폭 760px 이하이거나, 터치 화면이면서 짧은 쪽이 600px 이하 */
const IS_PHONE = matchMedia('(max-width: 760px)').matches ||
  (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) <= 600);
/* 휴대폰 홈: 위쪽 메인 메뉴는 숨기고, START 아래에 로그인만 (LOGIN 버튼을 그대로 옮겨서 auth.js 가 그대로 연결해요) */
if (IS_PHONE) {
  document.documentElement.classList.add('home-phone');
  const lg = document.querySelector('header.nav .login'), ui = document.querySelector('.t-ui');
  if (lg && ui) { lg.classList.add('home-login'); ui.appendChild(lg); }
}
function startIntro() {
  let seen = false; try { seen = INTRO_ONCE && sessionStorage.getItem(INTRO_SEEN_KEY) === '1'; } catch (e) {}
  if (seen || IS_PHONE) { $('#intro').style.transition = 'none'; finishIntro(); return; }
  const v = $('#introVideo');
  if (!v.getAttribute('src')) v.src = ASSETS.introVideo;
  v.addEventListener('ended', finishIntro, { once: true });
  v.addEventListener('error', finishIntro, { once: true });
  $('#soundBtn').hidden = false;
  setSound(true);
  const p = v.play();
  if (p && p.catch) p.catch(() => {
    // 브라우저가 소리 있는 자동 재생을 막으면: 음소거로 먼저 재생하고, 화면을 한 번 누르면 소리 켜기 (소리 버튼 · SKIP 은 제외)
    setSound(false);
    const unmute = e => {
      if (e && e.target.closest && e.target.closest('#skipIntro, #soundBtn')) return;
      if (!introDone) setSound(true);
      removeEventListener('pointerdown', unmute, true); removeEventListener('keydown', unmute, true);
    };
    addEventListener('pointerdown', unmute, true); addEventListener('keydown', unmute, true);
    $('#soundBtn').addEventListener('click', () => { removeEventListener('pointerdown', unmute, true); removeEventListener('keydown', unmute, true); }, { once: true });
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
