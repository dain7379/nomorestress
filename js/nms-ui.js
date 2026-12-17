/* =============================================================
   NO MORE STRESS — 게임 오른쪽 아래 MENU 스크립트 (감각 게임 공통)
   -------------------------------------------------------------
   게임 HTML 맨 아래에서 NMSUI.init({ ... }) 로 불러요.
     current        : 게임 id
     host           : MENU 를 넣을 곳 (게임 바깥 칸, 예: ".game-popit")
     sections       : MENU 안에 넣을 것 (move = 원래 버튼 · 창을 그대로 옮김)
     show           : 원래 버튼으로 열던 창을 MENU 안에서 항상 보이게
     titles         : 이 화면이 보이는 동안은 MENU 를 숨겨요 (시작 화면)
     startOpen      : true 면 게임을 시작할 때 MENU 가 열려 있어요
     closeOnOutside : false 면 게임 화면을 눌러도 MENU 가 닫히지 않아요
     sheet          : true 면 세로 휴대폰에서 MENU 가 '높이 조절 시트'가 돼요 (아래 '휴대폰 시트' 구역)
                      처음엔 화면 반만 덮고, 맨 위 손잡이를 끌면 작게(35%) · 반(50%) · 크게(85%) 중 가까운 높이에 멈춰요.
                      손잡이를 톡 누르면 반 ↔ 크게. 고른 높이는 기억해 둬요.
     lift           : sheet 와 함께 — MENU 가 열려 있는 동안 위로 올려서 보이는 칸 가운데에 둘 장면 (예: ["#piGl", "#piFx"])
   지금 sheet · lift 를 쓰는 게임: 슬라임 · 슬랑이 · 뾱뾱이 · 팝잇 · 동물 쓰다듬기
   ============================================================= */

/* ==========================================================================
   NO MORE STRESS — 공통 게임 UI 스크립트 (모든 게임 페이지 동일)
   · 오른쪽 상단은 캐릭터 아이콘용 안전 영역으로 비워 둠 (GAMES · ASSETS 는 추후 아이콘/게임 목록용 데이터로만 보관)
   사용: NMSUI.init({ current: "boxing", sections: [...] })
   · 게임 목록 링크 / 이미지 경로는 아래 GAMES · ASSETS 만 고치면 모든 게임에 같은 형태로 적용
   ========================================================================== */
(() => {
  /* ---- 게임 목록: file 이 비어 있으면 '준비 중' (링크 없음) ---- */
  const GAMES = [
    { no: "01", id: "SMASH", ko: "마음껏 털어내기", items: [
      { id: "scream",   name: "소리지르기",   file: "소리지르기_수정_17.html" },
      { id: "boxing",   name: "복싱",         file: "game-boxing.html" },
      { id: "shred",    name: "분쇄하기",     file: "분쇄하기5.html" },
      { id: "smash",    name: "물건 부수기",  file: "game-smash.html" },
      { id: "rip",      name: "종이 찢기",    file: "종이찢기.html" },
      { id: "graffiti", name: "그래피티",     file: "GRAFFITI-STUDIO_4차.html" } ] },
    { no: "02", id: "SENSORY", ko: "감각에 집중하기", items: [
      { id: "bubblewrap", name: "뾱뾱이", file: "" }, { id: "slime", name: "슬라임", file: "" }, { id: "slangi", name: "슬랑이 왁뿌", file: "" },
      { id: "pet", name: "동물 쓰다듬기", file: "" }, { id: "popit", name: "팝잇", file: "" }, { id: "origami", name: "종이접기", file: "" } ] },
    { no: "03", id: "ENJOY", ko: "즐겁게 기분 전환", items: [
      { id: "eat", name: "음식 먹기", file: "" }, { id: "rock", name: "락 듣기", file: "" }, { id: "shop", name: "쇼핑하기", file: "" },
      { id: "clean", name: "청소하기", file: "" }, { id: "bubble", name: "비눗방울 불기", file: "" }, { id: "pingpong", name: "탁구", file: "" } ] },
    { no: "04", id: "RESTORE", ko: "조용히 쉬어가기", items: [
      { id: "meditate", name: "명상", file: "" }, { id: "noise", name: "백색소음", file: "" }, { id: "stretch", name: "스트레칭", file: "" },
      { id: "tea", name: "차 마시기", file: "" }, { id: "pray", name: "기도", file: "" } ] }
  ];
  /* ---- 이미지 자리: 나중에 경로(또는 data URI)만 넣으면 표시됨 ---- */
  const ASSETS = {
    character: "",            // 오른쪽 상단 캐릭터 아이콘 (추후 #nmsSafe 영역에 배치)
    games: {}                 // 예: { scream: "icons/scream.png", boxing: "icons/boxing.png" }
  };

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ICON_CZ = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 5h8M15 5h2M3 10h3M10 10h7M3 15h9M16 15h1"/><circle cx="13" cy="5" r="2"/><circle cx="8" cy="10" r="2"/><circle cx="14" cy="15" r="2"/></svg>';
  const ICON_UP = '<svg class="chev" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 7.5 6 4l3.5 3.5"/></svg>';

  function init(cfg){
    const current = cfg.current;
    const me = GAMES.flatMap(c => c.items.map(g => ({ ...g, cat: c }))).find(g => g.id === current) || { name: document.title, cat: GAMES[0] };
    const img = (src, alt) => src ? `<img src="${esc(src)}" alt="${esc(alt || "")}">` : "";

    /* ---------- DOM ---------- */
    const root = document.createElement("div");
    root.className = "nms-ui nms-gui"; root.id = "nmsUI"; root.dataset.open = "";
    root.innerHTML = `
      <div class="nms-safe" id="nmsSafe" aria-hidden="true"></div>
      <section class="nms-cz" id="nmsCz" aria-label="게임 설정">
        <div class="nms-cz-panel" aria-hidden="true"><div class="nms-cz-in">
          <button class="nms-grip" id="nmsGrip" type="button" aria-label="메뉴 높이 바꾸기 (끌거나 눌러요)" hidden><i></i></button>
          <div class="nms-cz-h"><b>MENU</b><small>${esc(me.name)} 설정</small></div>
          <div class="nms-cz-body" id="nmsCzBody"></div>
        </div></div>
        <button class="nms-cz-btn" id="nmsCzBtn" type="button" aria-expanded="false" aria-controls="nmsCzBody"><span class="ic">${ICON_CZ}</span><span class="lb">MENU</span>${ICON_UP}</button>
      </section>`;
    (cfg.host && document.querySelector(cfg.host) || document.body).appendChild(root);   // host: 게임 디자인이 바깥 칸 안에서만 적용되는 게임용
    const $ = id => root.querySelector("#" + id);
    const panel = root.querySelector(".nms-cz-panel"), czBody = $("nmsCzBody");

    /* ---------- 게임별 설정을 메뉴 안으로 (원래 요소를 그대로 옮겨 기능 · 이벤트 유지) ---------- */
    (cfg.show || []).forEach(sel => document.querySelectorAll(sel).forEach(el => {
      el.hidden = false;
      new MutationObserver(() => { if (el.hidden) el.hidden = false; }).observe(el, { attributes: true, attributeFilter: ["hidden"] });
    }));
    const secs = [];
    (cfg.sections || []).forEach(s => {
      const sec = document.createElement("div"); sec.className = "nms-sec";
      sec.innerHTML = `<p class="nms-sec-h">${esc(s.label)}</p><div class="nms-sec-b"></div>`;
      const body = sec.lastElementChild;
      (s.move || []).forEach(sel => document.querySelectorAll(sel).forEach(el => body.appendChild(el)));
      (s.proxy || []).forEach(sel => {                       // 원래 자리(예: 햄버거 메뉴)는 두고 같은 기능 버튼을 메뉴에도
        const src = document.querySelector(sel); if (!src) return;
        const b = document.createElement("button"); b.type = "button"; b.className = "nms-proxy";
        const sync = () => { b.innerHTML = src.innerHTML; const p = src.getAttribute("aria-pressed"); if (p != null) b.setAttribute("aria-pressed", p); };
        b.addEventListener("click", () => { src.click(); sync(); });
        new MutationObserver(sync).observe(src, { attributes: true, childList: true, subtree: true, characterData: true }); sync();
        body.appendChild(b);
      });
      if (body.children.length){ czBody.appendChild(sec); secs.push(sec); }
    });
    const empty = document.createElement("p"); empty.className = "nms-empty"; empty.textContent = "이 화면에서 바꿀 수 있는 설정이 없어요."; czBody.appendChild(empty);
    const visible = el => !el.hidden && getComputedStyle(el).display !== "none";
    function refreshSecs(){
      let any = false;
      secs.forEach(sec => { const on = [...sec.lastElementChild.children].some(visible); if (sec.hidden !== !on) sec.hidden = !on; any = any || on; });
      if (empty.hidden !== any) empty.hidden = any;   // 값이 바뀔 때만 써서 관찰자 루프 방지
    }

    /* ---------- 메뉴 상태: 한 번에 하나만 ---------- */
    let open = "", sheet = null;
    function setOpen(next){
      open = next === open ? "" : next;            // 같은 버튼 → 닫기
      root.dataset.open = open;
      if (open === "cz") refreshSecs();
      if (sheet) sheet.sync();                     // 휴대폰 시트: 높이 · 장면 올리기
      panel.setAttribute("aria-hidden", open !== "cz"); panel.inert = open !== "cz";
      $("nmsCzBtn").setAttribute("aria-expanded", open === "cz");
    }
    const close = () => { if (open) setOpen(open); };
    $("nmsCzBtn").addEventListener("click", () => setOpen("cz"));
    // 바깥을 누르면 닫힘 (게임 조작은 그대로 전달)
    if (cfg.closeOnOutside !== false) document.addEventListener("pointerdown", e => { if (open && !root.contains(e.target)) close(); }, true);
    document.addEventListener("keydown", e => { if (e.key === "Escape" && open){ close(); } }, true);
    // 메뉴 안 조작이 게임 입력(펀치 · 찢기 · 스페이스 등)으로 새어 나가지 않게 (끝 이벤트는 게임의 드래그 종료를 위해 그대로 통과)
    ["pointerdown", "pointermove", "mousedown", "mousemove", "touchstart", "touchmove", "wheel", "dblclick", "contextmenu"]
      .forEach(t => root.addEventListener(t, e => e.stopPropagation(), { passive: true }));
    root.addEventListener("keydown", e => { if (e.key !== "Escape") e.stopPropagation(); });
    root.addEventListener("keyup", e => e.stopPropagation());
    if (secs.length) new MutationObserver(ms => { if (open === "cz" && ms.some(m => !m.target.classList?.contains("nms-sec") && m.target !== empty)) refreshSecs(); }).observe(czBody, { attributes: true, subtree: true, attributeFilter: ["hidden", "class", "style"] });

    /* ---------- 레이아웃: 실제 헤더 높이에 맞춰 안전 영역 · 메뉴 최대 높이 계산 ---------- */
    const hdr = cfg.header ? document.querySelector(cfg.header) : document.querySelector("body > header, header");
    function place(){
      let top = 0;
      if (hdr){ const r = hdr.getBoundingClientRect(), cs = getComputedStyle(hdr); if (cs.display !== "none" && cs.visibility !== "hidden" && r.height > 0 && r.top < 60) top = Math.max(0, r.bottom); }
      document.documentElement.style.setProperty("--nmsm-top", top + "px");
    }
    place(); addEventListener("resize", place); if (hdr && window.ResizeObserver) new ResizeObserver(place).observe(hdr);
    setInterval(place, 1000);                        // 모드 전환으로 헤더 모양이 바뀌는 게임 대비
    document.body.classList.add("nmsm-on");
    // 설정 요소를 옮겨 게임 화면 폭이 바뀐 경우 캔버스 크기 다시 계산
    requestAnimationFrame(() => dispatchEvent(new Event("resize")));
    /* ---------- 타이틀(시작 전) 화면에서는 MENU 숨김 · 게임 시작 후에만 표시 ---------- */
    const titles = cfg.titles || [];
    const shown = el => {
      if (el.hidden) return false;
      if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
      const cs = getComputedStyle(el), r = el.getBoundingClientRect();
      return cs.display !== "none" && cs.visibility !== "hidden" && +cs.opacity > .05 && r.width > 0 && r.height > 0;
    };
    let onTitle = null, startOpened = false;
    function syncTitle(){
      const t = titles.some(sel => [...document.querySelectorAll(sel)].some(shown));
      if (t === onTitle) return; onTitle = t;
      if (t) close();
      root.classList.toggle("nms-hide", t); $("nmsCz").inert = t;
      if (!t && cfg.startOpen && !startOpened){ startOpened = true; if (open !== "cz") setOpen("cz"); }
    }
    syncTitle(); setInterval(syncTitle, 200);
    document.addEventListener("click", () => setTimeout(syncTitle, 30), true);
    document.addEventListener("transitionend", syncTitle, true);
    window.NMSUI.close = close; window.NMSUI.open = k => { if (open !== k) setOpen(k); };
    if (cfg.sheet) sheet = setupSheet(root, cfg, () => open === "cz");
  }

  /* ---------- 휴대폰 시트: 손잡이로 MENU 높이 조절 + 장면 올리기 (cfg.sheet · cfg.lift) ----------
     세로 휴대폰(폭 700px 이하)에서만 켜져요. PC · 가로 화면은 지금 그대로예요.
     SNAP: MENU 전체(탭 포함)가 화면 높이의 몇 %를 덮을지. 처음은 가운데(반).
     장면 올리기: MENU 에 가려지지 않은 위쪽 칸의 가운데로 3D 화면을 translate 로 올려요.
       (게임들은 터치 좌표를 화면 위 실제 위치로 계산해서, 올려도 누르는 곳이 어긋나지 않아요) */
  function setupSheet(root, cfg, isOpen){
    const MQ = matchMedia("(max-width: 700px) and (orientation: portrait)");
    const SNAP = [0.35, 0.5, 0.85], DEF = 1, KEY = "nms:menuSheet";
    const grip = root.querySelector("#nmsGrip"), cz = root.querySelector("#nmsCz"), tab = root.querySelector("#nmsCzBtn");
    const safe = root.querySelector("#nmsSafe");
    let idx = DEF, h = 0, drag = null, lifted = [];
    try { const v = +localStorage.getItem(KEY); if (v >= 0 && v < SNAP.length && localStorage.getItem(KEY) !== null) idx = v; } catch (e) {}
    const on = () => MQ.matches;
    // MENU 안쪽 칸이 될 수 있는 가장 큰 높이 (게이지 아래 ~ 탭 위)
    const maxIn = () => Math.max(120, innerHeight - (safe ? safe.getBoundingClientRect().bottom : 0) - tab.offsetHeight - 14);
    // 내용이 다 보이는 높이 (내용이 짧으면 그보다 크게 열지 않아요 · 빈 칸이 생기지 않게)
    const inner = root.querySelector(".nms-cz-in"), body = root.querySelector("#nmsCzBody");
    const fitIn = () => [...inner.children].reduce((sum, el) => sum + (el === body ? body.scrollHeight : el.hidden ? 0 : el.offsetHeight), 0) + 2;
    const topIn = () => Math.min(maxIn(), fitIn());
    const inFor = i => Math.min(topIn(), Math.max(120, Math.round(innerHeight * SNAP[i] - tab.offsetHeight)));
    function setH(px){ h = px; root.style.setProperty("--nmsm-sheet-h", Math.round(px) + "px"); }
    // 장면 올리기: 보이는 칸(헤더 아래 ~ MENU 위)의 가운데 = 장면의 가운데
    function lift(){
      const want = on() && isOpen() && cfg.lift;
      const els = want ? cfg.lift.flatMap(sel => [...document.querySelectorAll(sel)]) : [];
      lifted.forEach(el => { if (!els.includes(el)) el.style.removeProperty("translate"); });
      lifted = els;
      if (!els.length) return;
      // 올리기 전 자리 = 지금 자리 − 지금 올라가 있는 만큼 (움직이는 도중이어도 정확해요)
      const base = els[0], t = getComputedStyle(base).translate.split(" ");
      const cur = t.length > 1 ? parseFloat(t[1]) || 0 : 0;
      const r = base.getBoundingClientRect(), top0 = r.top - cur;
      const visTop = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nmsm-top")) || 0;
      const visBot = innerHeight - (h + tab.offsetHeight);
      const dy = Math.max(0, Math.round((top0 + r.height / 2) - (visTop + visBot) / 2));
      els.forEach(el => { el.classList.add("nms-lift"); el.style.translate = "0 " + (-dy) + "px"; });
    }
    function sync(){
      const active = on();
      root.classList.toggle("nms-sheet", active);
      grip.hidden = !active;
      if (active && !drag) setH(inFor(idx));
      lift();
    }
    function snapTo(i){ idx = Math.max(0, Math.min(SNAP.length - 1, i)); try { localStorage.setItem(KEY, idx); } catch (e) {} setH(inFor(idx)); lift(); }
    // 손잡이 끌기 · 톡 누르기
    grip.addEventListener("pointerdown", e => {
      if (!on()) return;
      drag = { y: e.clientY, h0: h, moved: 0 };
      try { grip.setPointerCapture(e.pointerId); } catch (err) {}
      root.classList.add("nms-sheet-drag");
    });
    grip.addEventListener("pointermove", e => {
      if (!drag) return;
      const d = drag.y - e.clientY; drag.moved = Math.max(drag.moved, Math.abs(d));
      setH(Math.min(topIn(), Math.max(80, drag.h0 + d))); lift();
    });
    const end = () => {
      if (!drag) return;
      const moved = drag.moved; drag = null;
      root.classList.remove("nms-sheet-drag");
      if (moved < 6) { snapTo(idx === SNAP.length - 1 ? DEF : SNAP.length - 1); return; }   // 톡: 반 ↔ 크게
      let best = 0; SNAP.forEach((f, i) => { if (Math.abs(inFor(i) - h) < Math.abs(inFor(best) - h)) best = i; });
      snapTo(best);
    };
    grip.addEventListener("pointerup", end); grip.addEventListener("pointercancel", end);
    grip.addEventListener("click", e => e.preventDefault());
    grip.addEventListener("keydown", e => {                    // 키보드: ↑ 크게 · ↓ 작게
      if (e.key === "ArrowUp") { e.preventDefault(); snapTo(idx + 1); }
      if (e.key === "ArrowDown") { e.preventDefault(); snapTo(idx - 1); }
    });
    (MQ.addEventListener ? MQ.addEventListener("change", sync) : MQ.addListener(sync));
    addEventListener("resize", () => { if (!drag) sync(); });
    sync();
    return { sync };
  }
  window.NMSUI = { init, GAMES, ASSETS };
})();
