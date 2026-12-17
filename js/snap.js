/* =============================================================
   SUNPLEWE — 파트별 스크롤 스냅 + 오른쪽 가운데 이동 버튼 (solution · analyze · game 공통)
   사용: const snap = SoftSnap({ el: 스크롤되는요소, points: () => [멈출 scrollTop 들], busy: () => 지금 스냅하면 안 되는지, free: y => 이 위치는 그냥 둘지 })
   - 스크롤을 멈추면 반드시 파트 하나에 붙어요.
       · 조금만 움직였으면(BACK, 화면 높이 비율) 원래 파트로 되돌아가고
       · 그보다 더 움직였으면 움직인 방향의 다음 파트로 넘어가요.
   - 오른쪽 끝 가운데 ↑ ↓ 버튼으로 이전 · 다음 파트로 이동해요.
   - 코드로 스크롤할 때는 snap.hold(ms) 로 잠깐 스냅을 멈춰요.
   ============================================================= */
(function () {
  'use strict';
  const BACK = 0.15;          // 이 비율보다 적게 움직이면 원래 파트로
  const SETTLE_MS = 60;       // 스크롤이 멈추고 나서 붙기까지 (ms)
  const CSS = `
.snapnav{position:fixed;right:1rem;top:calc(50% + 4rem);transform:translateY(-50%);z-index:60;display:flex;flex-direction:column;gap:.6rem}
.snapnav button{width:4.4rem;height:4.4rem;min-width:34px;min-height:34px;border-radius:50%;border:1px solid #393344;background:rgba(255,255,255,.92);color:#393344;display:grid;place-items:center;cursor:pointer;box-shadow:0 .4rem 1.2rem rgba(57,51,68,.12);transition:background .2s,transform .2s,opacity .2s}
.snapnav button:hover{background:#BEF05F;transform:translateY(-1px)}
.snapnav button:disabled{opacity:.3;pointer-events:none}
.snapnav svg{width:1.4rem;height:1.4rem;min-width:11px;min-height:11px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
@media (prefers-reduced-motion:reduce){.snapnav button{transition:none}}
@media (max-width:1023px){.snapnav{display:none!important}}   /* 모바일 · 태블릿: 화살표 없이 손가락으로만 */`;

  window.SoftSnap = function ({ el, points, busy = () => false, free = () => false }) {   // free(y): 긴 파트 안을 읽는 중이면 true → 그 자리에 둬요
    const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    let lastY = el.scrollTop, holdUntil = 0, timer = 0;
    const list = () => {
      const max = el.scrollHeight - el.clientHeight;
      const p = points().map(v => Math.max(0, Math.min(max, Math.round(v))));
      return [...new Set(p)].sort((a, b) => a - b);
    };
    const to = y => {
      holdUntil = performance.now() + 900; lastY = y;
      el.scrollTo({ top: y, behavior: reduced() ? 'auto' : 'smooth' });
    };
    function settle() {
      if (performance.now() < holdUntil || busy() || free(el.scrollTop)) { lastY = el.scrollTop; update(); return; }
      const y = el.scrollTop, p = list(), vh = el.clientHeight, dir = Math.sign(y - lastY);
      if (!p.length) return;
      const fwd = dir >= 0 ? 1 : -1;
      const behind = p.filter(v => (v - y) * fwd <= 0).sort((a, b) => Math.abs(a - y) - Math.abs(b - y))[0];
      const ahead = p.filter(v => (v - y) * fwd > 0).sort((a, b) => Math.abs(a - y) - Math.abs(b - y))[0];
      let target;
      if (behind !== undefined && (Math.abs(behind - y) <= vh * BACK || ahead === undefined || !dir)) target = behind;
      else target = ahead !== undefined ? ahead : behind;
      if (!dir) target = p.reduce((b, v) => Math.abs(v - y) < Math.abs(b - y) ? v : b, p[0]);   // 방향을 모르면 가장 가까운 곳
      lastY = y;
      if (target !== undefined && Math.abs(target - y) > 2) to(target);
      update();
    }
    const kick = ms => { clearTimeout(timer); timer = setTimeout(settle, ms); };
    if ('onscrollend' in window) el.addEventListener('scrollend', () => kick(SETTLE_MS));
    el.addEventListener('scroll', () => { kick(260); requestAnimationFrame(update); }, { passive: true });   // scrollend 가 없는 브라우저 대비

    /* 오른쪽 끝 가운데 ↑ ↓ */
    if (!document.getElementById('snapnav-css')) { const st = document.createElement('style'); st.id = 'snapnav-css'; st.textContent = CSS; document.head.appendChild(st); }
    const nav = document.createElement('div');
    nav.className = 'snapnav';
    nav.innerHTML = `<button type="button" data-d="-1" aria-label="이전 영역으로"><svg viewBox="0 0 14 14"><path d="M2 9l5-5 5 5"/></svg></button>
      <button type="button" data-d="1" aria-label="다음 영역으로"><svg viewBox="0 0 14 14"><path d="M2 5l5 5 5-5"/></svg></button>`;
    document.body.appendChild(nav);
    const [up, down] = nav.querySelectorAll('button');
    function go(d) {
      const y = el.scrollTop, p = list();
      const t = d > 0 ? p.find(v => v > y + 4) : [...p].reverse().find(v => v < y - 4);
      if (t !== undefined) to(t);
    }
    function update() {
      const y = el.scrollTop, p = list();
      up.disabled = !p.some(v => v < y - 4);
      down.disabled = !p.some(v => v > y + 4);
    }
    nav.addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(+b.dataset.d); });
    addEventListener('resize', update);
    requestAnimationFrame(update);
    return { go, update, hold(ms = 900) { holdUntil = performance.now() + ms; }, to };
  };
})();
