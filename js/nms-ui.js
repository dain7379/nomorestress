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
      { id: "clean", name: "정리 또는 청소하기", file: "" }, { id: "bubble", name: "비눗방울 불기", file: "" }, { id: "pingpong", name: "탁구", file: "" } ] },
    { no: "04", id: "RESTORE", ko: "조용히 쉬어가기", items: [
      { id: "meditate", name: "명상", file: "" }, { id: "noise", name: "백색소음", file: "" }, { id: "stretch", name: "스트레칭", file: "" },
      { id: "tea", name: "차 마시기(다도)", file: "" }, { id: "pray", name: "기도", file: "" } ] }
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
    let open = "";
    function setOpen(next){
      open = next === open ? "" : next;            // 같은 버튼 → 닫기
      root.dataset.open = open;
      if (open === "cz") refreshSecs();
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
  }
  window.NMSUI = { init, GAMES, ASSETS };
})();
