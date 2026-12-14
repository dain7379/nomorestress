/* =============================================================
   SUNPLEWE — HOME (index.html 전용)
   인트로 영상 → NO MORE STRESS 타이틀 → START 를 누르면 analyze.html
   ============================================================= */
'use strict';

/* START → ANALYZE */
$('#startBtn').addEventListener('click', () => { location.href = 'analyze.html'; });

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
  requestAnimationFrame(() => $('#title').classList.add('show'));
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

/* 타이틀: 'NO MORE' 폭을 'STRESS' 폭에 맞춰 양끝 정렬 */
function fitTitle() {
  const t1 = $('.t-1'), t2 = $('.t-2');
  t1.style.removeProperty('--t1-fs');
  const fs = parseFloat(getComputedStyle(t1).fontSize);
  const w1 = t1.getBoundingClientRect().width, w2 = t2.getBoundingClientRect().width;
  if (w1 && w2) t1.style.setProperty('--t1-fs', fs * w2 / w1 + 'px');
}
// 시안처럼 'NO MORE' 는 'STRESS' 보다 작게 두어요 (양끝 맞춤을 다시 쓰려면 아래 두 줄의 주석을 푸세요)
// document.fonts.ready.then(fitTitle);
// addEventListener('resize', fitTitle);

startIntro();
