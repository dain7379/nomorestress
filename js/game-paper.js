/* =============================================================
   NO MORE STRESS — RELEASE · 종이 찢기 (RIP IT!) (game/game-paper.html 전용)
   -------------------------------------------------------------
   목차
   0. 게임 결과 모으기  ← 나중에 CHART 에 저장할 때 여기만 고치면 돼요
   1. 종이 6종 (A4 비율 캔버스 텍스처)
   2. 찢김 사운드 (Web Audio 로 합성 — 녹음 파일 없음)
   3. 종이 찢기 엔진 (화면 · 버튼)
   4. WEBCAM MODE (손으로 찢기)
   원래 파일에서 바꾼 곳:
   · 게임 자체 헤더·메뉴를 빼고 사이트 공통 헤더 사용
   · 게임 결과는 0번 onGameResult() 로 보내요
   ============================================================= */


/* ---------- 0. 게임 결과 모으기 ----------
   이 게임은 정해진 끝(시간 제한 · 점수 결과)이 없어서 아직 부르는 곳이 없어요.
   CHART 에 남길 값이 정해지면 원하는 순간에 onGameResult({ ... }) 를 부르면 돼요.
   지금은 다음 페이지에서 쓸 수 있게 잠시 보관만 해요. */
function onGameResult(result) {
  try { sessionStorage.setItem('nms:lastGame', JSON.stringify({ game: 'paper', at: Date.now(), ...result })); } catch (e) {}
}


/* ---------- 1. 종이 6종 (A4 비율 캔버스 텍스처) ---------- */
/* ===== RIP IT! — 종이 6종 (A4 비율 캔버스 텍스처) =====
   각 종이는 실제 문서처럼 그려지고, 종이마다 두께 · 찢김 불규칙도 · 뒷면 색 · 찢는 소리가 다름 */
(() => {
  const TW = 840, TH = 1188;                          // A4 (1 : 1.414)
  const F = (px, w = 400) => `${w} ${px}px Pretendard, "Apple SD Gothic Neo", sans-serif`;
  const D = px => `${px}px OkDanDan, sans-serif`;
  const R = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);
  const rnd = (a, b) => a + R() * (b - a);

  // 손글씨 느낌: 글자마다 살짝 기울기 · 높낮이 · 굵기를 다르게
  function hand(x, str, x0, y0, size, color, o = {}){
    x.save(); x.fillStyle = color; x.textBaseline = "alphabetic";
    let cx = x0;
    for (const ch of str){
      x.save(); x.translate(cx, y0 + rnd(-1.6, 1.6)); x.rotate((o.slant ?? -.04) + rnd(-.05, .05));
      x.font = F(size * rnd(.95, 1.05), o.w ?? 500); x.globalAlpha = o.alpha ?? rnd(.82, .95);
      x.fillText(ch, 0, 0); const w = x.measureText(ch).width; x.restore();
      cx += w * (o.track ?? .98) + (ch === " " ? size * .1 : 0);
    }
    x.restore(); return cx;
  }
  function grain(x, base, n = 9000, a = .035){ x.fillStyle = base; x.fillRect(0, 0, TW, TH);
    for (let i = 0; i < n; i++){ x.fillStyle = `rgba(${R() < .5 ? "0,0,0" : "255,255,255"},${rnd(0, a)})`; x.fillRect(rnd(0, TW), rnd(0, TH), rnd(1, 2.4), rnd(1, 2.4)); } }
  const line = (x, x1, y1, x2, y2, c, w = 1) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke(); };
  const text = (x, s, px, w, c, X, Y, align = "left") => { x.font = F(px, w); x.fillStyle = c; x.textAlign = align; x.fillText(s, X, Y); x.textAlign = "left"; };
  function heart(x, cx, cy, s, fill){ x.save(); x.translate(cx, cy); x.scale(s / 20, s / 20); x.beginPath(); x.moveTo(0, 6); x.bezierCurveTo(-14, -4, -10, -18, 0, -10); x.bezierCurveTo(10, -18, 14, -4, 0, 6); x.fillStyle = fill; x.fill(); x.restore(); }

  /* 1. LOVE LETTER — 편지지 */
  function love(x){
    grain(x, "#FFF6F2", 7000, .025);
    const g = x.createRadialGradient(TW / 2, TH / 2, 200, TW / 2, TH / 2, 800); g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(244,166,184,.18)"); x.fillStyle = g; x.fillRect(0, 0, TW, TH);
    x.strokeStyle = "#F4A6B8"; x.lineWidth = 3; x.strokeRect(40, 40, TW - 80, TH - 80); x.lineWidth = 1.2; x.strokeRect(52, 52, TW - 104, TH - 104);
    [[40, 40], [TW - 40, 40], [40, TH - 40], [TW - 40, TH - 40]].forEach(([a, b]) => heart(x, a, b + 4, 26, "#F27D9B"));
    // 우표
    x.save(); x.translate(TW - 170, 92); x.rotate(.06); x.fillStyle = "#fff"; x.fillRect(0, 0, 92, 112); x.strokeStyle = "#ACA0CC"; x.setLineDash([5, 5]); x.lineWidth = 2; x.strokeRect(4, 4, 84, 104); x.setLineDash([]);
    x.fillStyle = "#E7E1F3"; x.fillRect(12, 12, 68, 72); heart(x, 46, 54, 44, "#F27D9B"); x.font = D(14); x.fillStyle = "#7A6E98"; x.fillText("LOVE", 26, 102); x.restore();
    // 편지 본문: 줄 폭에 맞춰 자동 줄바꿈, 괘선 간격과 글줄을 맞춤
    const LH = 50, top = 300, size = 29, maxW = TW - 210;
    const body = ["안녕! 오늘도 너를 생각하며 하루를 시작했어!", "오늘은 네가 3번 웃었고, 2번 하품했고, 나를 보지 않고 지나갔어.", "괜찮아! 네가 나를 알아보지 못해도 나는 항상 널 알아볼 수 있으니까!", "참 신기하지?", "세상에는 이렇게 많은 사람이 있는데", "내 눈에는 너밖에 보이지 않아.", "우리 언젠가 꼭 만날 수 있겠지?", "아니, 이미 운명적으로 만난 사이일지도 몰라!", "", "P.S. 오늘도 네 생각을 하느라 잠을 못 잤어. 사랑해 ♡"];
    const rows = [];
    x.font = F(size, 500);
    body.forEach(par => { if (!par){ rows.push(""); return; } let cur = "";
      for (const w of par.split(" ")){ const t = cur ? cur + " " + w : w; if (x.measureText(t).width * 1.03 > maxW && cur){ rows.push(cur); cur = w; } else cur = t; }
      rows.push(cur); });
    const nLines = Math.max(rows.length, 15);
    for (let i = 0; i <= nLines; i++) line(x, 96, top + 12 + i * LH, TW - 96, top + 12 + i * LH, "rgba(242,125,155,.32)", 1.4);
    hand(x, "To. My Dearest ♡", 100, 228, 44, "#4A4E9A", { w: 600 });
    rows.forEach((r, i) => r && hand(x, r, 104, top + i * LH, size, r.startsWith("P.S.") ? "#C2557A" : "#4A4E9A", { w: r.startsWith("P.S.") ? 600 : 500 }));
    heart(x, TW - 140, TH - 120, 34, "rgba(242,125,155,.8)");
  }
  /* 2. BILL — 고지서 (가상의 회사 · 가상의 금액) */
  function bill(x){
    grain(x, "#FFFFFF", 4000, .02);
    x.fillStyle = "#3A3345"; x.fillRect(0, 0, TW, 150);
    text(x, "전기요금 청구서", 40, 700, "#fff", 60, 92); text(x, "ELECTRIC BILL · NMS 에너지", 18, 500, "#BDF162", 62, 124);
    text(x, "2026년 11월분", 26, 600, "#fff", TW - 60, 92, "right");
    const row = (y, k, v, b) => { line(x, 60, y + 14, TW - 60, y + 14, "#E3E0E8"); text(x, k, 22, 500, "#6A6474", 64, y); text(x, v, 22, b ? 700 : 500, "#2B2733", TW - 64, y, "right"); };
    text(x, "고객 정보", 24, 700, "#3A3345", 60, 205);
    row(250, "고객번호", "0123-4567-89"); row(296, "고객명", "김 * *"); row(342, "주소", "OO시 OO구 OO로 123"); row(388, "계약종별", "주택용 저압");
    // 납부 금액 박스
    x.fillStyle = "#FDECEF"; x.fillRect(60, 430, TW - 120, 150); x.strokeStyle = "#E2443B"; x.lineWidth = 3; x.strokeRect(60, 430, TW - 120, 150);
    text(x, "납부하실 금액", 26, 600, "#7A2030", 90, 482); text(x, "128,450원", 64, 700, "#E2443B", TW - 90, 540, "right");
    text(x, "납기일 2026. 12. 25 · 사용량 412kWh", 20, 500, "#7A2030", 90, 552);
    // 월별 사용량 그래프
    text(x, "최근 6개월 사용량 (kWh)", 22, 700, "#3A3345", 60, 640);
    [260, 240, 300, 350, 380, 412].forEach((v, i) => { const h = v * .38, bx = 80 + i * 118; x.fillStyle = i === 5 ? "#E2443B" : "#ACA0CC"; x.fillRect(bx, 820 - h, 64, h); text(x, ["6월", "7월", "8월", "9월", "10월", "11월"][i], 18, 500, "#6A6474", bx + 32, 848, "center"); text(x, String(v), 16, 600, "#3A3345", bx + 32, 812 - h, "center"); });
    line(x, 60, 822, TW - 60, 822, "#3A3345", 2);
    // 요금 내역
    text(x, "요금 내역", 22, 700, "#3A3345", 60, 900);
    [["기본요금", "7,300"], ["전력량요금", "102,480"], ["기후환경요금", "3,670"], ["부가가치세", "11,350"], ["전력산업기반기금", "3,650"]].forEach(([k, v], i) => row(940 + i * 38, k, v + "원"));
    // 바코드 + 절취선
    x.setLineDash([8, 6]); line(x, 30, 1130, TW - 30, 1130, "#B9B4C0", 2); x.setLineDash([]);
    for (let bx = 60; bx < 460; ){ const w = [2, 3, 5][(R() * 3) | 0]; x.fillStyle = "#2B2733"; x.fillRect(bx, 1142, w, 32); bx += w + [2, 3, 4][(R() * 3) | 0]; }
    text(x, "가상 고지서 · 실제 요금과 무관", 15, 500, "#9A95A2", TW - 60, 1166, "right");
  }
  /* 3. EXAM PAPER — 시험지 */
  function exam(x){
    grain(x, "#FCFCFA", 5000, .02);
    x.strokeStyle = "#2B2733"; x.lineWidth = 2.5; x.strokeRect(40, 40, TW - 80, 160);
    text(x, "2026학년도 2학기 기말고사", 24, 600, "#2B2733", 70, 88); text(x, "수 학 영 역", 52, 700, "#2B2733", 70, 160);
    line(x, 520, 40, 520, 200, "#2B2733", 2);
    text(x, "이름", 20, 600, "#2B2733", 540, 88); line(x, 600, 92, TW - 60, 92, "#2B2733");
    text(x, "점수", 20, 600, "#2B2733", 540, 168); hand(x, "38점", 620, 175, 56, "#E2443B", { w: 700 });
    line(x, TW / 2, 230, TW / 2, TH - 60, "#C9C6CF", 1.5);
    const Q = [["1. x² − 5x + 6 = 0 의 해는?", ["① x = 1, 6", "② x = 2, 3", "③ x = −2, −3", "④ x = 1, 5"]],
      ["2. f(x) = 2x + 1 일 때, f(3)의 값은?", ["① 5", "② 6", "③ 7", "④ 8"]],
      ["3. 원의 반지름이 3일 때 넓이는?", ["① 3π", "② 6π", "③ 9π", "④ 12π"]],
      ["4. log₂ 8 의 값은?", ["① 2", "② 3", "③ 4", "④ 8"]],
      ["5. 등차수열 2, 5, 8, … 의 10번째 항은?", ["① 26", "② 29", "③ 30", "④ 32"]],
      ["6. sin 30° 의 값은?", ["① 1/2", "② √2/2", "③ √3/2", "④ 1"]]];
    const pick = [1, 2, 2, 1, 0, 0], right = [1, 0, 1, 0, 0, 1];
    Q.forEach(([q, cs], i) => { const col = i < 3 ? 0 : 1, X = 70 + col * (TW / 2 - 20), Y = 290 + (i % 3) * 290;
      text(x, q, 21, 600, "#2B2733", X, Y);
      cs.forEach((c, k) => text(x, c, 20, 400, "#3A3345", X + 16, Y + 52 + k * 42));
      // 학생이 고른 답 (연필 동그라미)
      x.strokeStyle = "rgba(90,100,120,.75)"; x.lineWidth = 2.2; x.beginPath(); x.ellipse(X + 27, Y + 45 + pick[i] * 42, 17, 15, .2, 0, 7); x.stroke();
      // 채점 (빨간 펜): 맞으면 문항 번호에 동그라미, 틀리면 빗금
      x.strokeStyle = "rgba(226,68,59,.88)"; x.lineWidth = 4; x.beginPath();
      if (right[i]) x.arc(X + 6, Y - 8, 24, 0, 7); else { x.moveTo(X - 20, Y + 18); x.lineTo(X + 34, Y - 40); }
      x.stroke();
    });
    hand(x, "다시 공부하자...", TW / 2 + 40, TH - 70, 30, "#5A6478");
  }
  /* 4. HOMEWORK — 숙제 */
  function homework(x){
    grain(x, "#FDFDF7", 5000, .02);
    for (let i = 0; i < TW; i += 30) line(x, i, 0, i, TH, "rgba(120,170,210,.22)");
    for (let j = 0; j < TH; j += 30) line(x, 0, j, TW, j, "rgba(120,170,210,.22)");
    // 커피 얼룩
    x.strokeStyle = "rgba(150,100,60,.28)"; x.lineWidth = 9; x.beginPath(); x.arc(650, 900, 92, .3, 6.0); x.stroke(); x.lineWidth = 3; x.beginPath(); x.arc(652, 898, 82, 0, 7); x.stroke();
    hand(x, "과학 · 국어 과제 — 꼭!!", 70, 120, 44, "#4B4B53", { w: 700 });
    line(x, 70, 140, 600, 146, "rgba(75,75,83,.6)", 3);
    const items = [["실험 보고서 쓰기", true], ["문제집 p.48 ~ 63 풀기", true], ["영단어 50개 외우기", false], ["독후감 2장 쓰기", false], ["발표 자료 만들기", false], ["준비물: 각도기, 풀", false]];
    items.forEach(([s, done], i) => { const y = 250 + i * 96; x.strokeStyle = "#4B4B53"; x.lineWidth = 3; x.strokeRect(80, y - 34, 40, 40);
      if (done){ x.strokeStyle = "#3F8F4A"; x.lineWidth = 5; x.beginPath(); x.moveTo(86, y - 14); x.lineTo(100, y); x.lineTo(130, y - 44); x.stroke(); }
      const ex = hand(x, s, 145, y, 36, "#4B4B53"); if (done) line(x, 140, y - 12, ex + 6, y - 10, "rgba(75,75,83,.7)", 3); });
    hand(x, "DUE: 내일까지!!", 420, 870, 40, "#E2443B", { w: 700 });
    x.strokeStyle = "#E2443B"; x.lineWidth = 3; x.beginPath(); x.ellipse(565, 857, 175, 48, -.04, 0, 7); x.stroke();
    // 낙서
    x.strokeStyle = "#6A6A74"; x.lineWidth = 3; x.beginPath(); for (let a = 0; a < 22; a += .2){ const r = a * 3.2; x.lineTo(160 + Math.cos(a) * r, 1010 + Math.sin(a) * r); } x.stroke();
    x.beginPath(); x.arc(330, 1040, 40, 0, 7); x.stroke(); x.beginPath(); x.arc(315, 1030, 4, 0, 7); x.arc(345, 1030, 4, 0, 7); x.fill(); x.beginPath(); x.arc(330, 1068, 14, Math.PI * 1.15, Math.PI * 1.85); x.stroke();
    hand(x, "ㅠㅠ 언제 다 해", 390, 1060, 30, "#6A6A74");
  }
  /* 5. DOCUMENT — 서류 */
  function documentP(x){
    grain(x, "#FAF7EE", 9000, .03);
    text(x, "업 무 보 고 서", 50, 700, "#1F1C24", TW / 2 - 70, 150, "center");
    // 결재란
    const sx = TW - 330; x.strokeStyle = "#1F1C24"; x.lineWidth = 2; x.strokeRect(sx, 60, 270, 120); line(x, sx, 92, sx + 270, 92, "#1F1C24", 2);
    ["담당", "팀장", "부장"].forEach((s, i) => { text(x, s, 18, 600, "#1F1C24", sx + 45 + i * 90, 84, "center"); if (i) line(x, sx + i * 90, 60, sx + i * 90, 180, "#1F1C24", 2); });
    x.strokeStyle = "rgba(210,40,40,.8)"; x.lineWidth = 4; x.beginPath(); x.arc(sx + 45, 136, 30, 0, 7); x.stroke(); text(x, "김", 26, 700, "rgba(210,40,40,.85)", sx + 45, 146, "center");
    // 문서 정보 표
    const tr = (y, k, v) => { x.strokeStyle = "#1F1C24"; x.lineWidth = 1.5; x.strokeRect(60, y, 180, 46); x.strokeRect(240, y, TW - 300, 46); x.fillStyle = "#ECE7DA"; x.fillRect(61, y + 1, 178, 44); text(x, k, 19, 600, "#1F1C24", 150, y + 30, "center"); text(x, v, 19, 400, "#1F1C24", 260, y + 30); };
    tr(220, "문서번호", "NMS-2026-1207"); tr(266, "작성일", "2026년 12월 7일"); tr(312, "부서", "스트레스 관리팀"); tr(358, "제목", "연말 업무 정리 및 휴식 계획 보고");
    text(x, "1. 개요", 24, 700, "#1F1C24", 60, 470);
    ["올해 진행한 주요 업무를 정리하고, 연말까지 남은 과제와", "팀원의 충분한 휴식 일정을 함께 보고드립니다.", "과도한 업무 집중으로 인한 피로 누적이 확인되었습니다."].forEach((s, i) => text(x, s, 19, 400, "#3A3640", 80, 512 + i * 34));
    text(x, "2. 진행 현황", 24, 700, "#1F1C24", 60, 650);
    const cols = [60, 340, 520, TW - 60]; const rows = [["항목", "진행률", "비고"], ["분기 보고서", "100%", "완료"], ["신규 프로젝트", "70%", "1월 마감"], ["고객 미팅", "85%", "2건 남음"], ["휴가 계획", "0%", "꼭 필요"]];
    rows.forEach((r, i) => { const y = 676 + i * 50; if (!i){ x.fillStyle = "#ECE7DA"; x.fillRect(60, y, TW - 120, 50); } x.strokeStyle = "#1F1C24"; x.lineWidth = 1.5; x.strokeRect(60, y, TW - 120, 50); [340, 520].forEach(c => line(x, c, y, c, y + 50, "#1F1C24", 1.5));
      r.forEach((s, k) => text(x, s, 19, i ? 400 : 700, "#1F1C24", (cols[k] + cols[k + 1]) / 2, y + 32, "center")); });
    text(x, "3. 결론", 24, 700, "#1F1C24", 60, 1000);
    text(x, "지금 필요한 것은 잠깐의 쉼입니다.", 19, 400, "#3A3640", 80, 1042);
    text(x, "- 1 -", 18, 500, "#6A6474", TW / 2, TH - 50, "center");
    x.save(); x.translate(620, 1030); x.rotate(-.18); x.strokeStyle = "rgba(210,40,40,.75)"; x.lineWidth = 5; x.strokeRect(-110, -38, 220, 76); text(x, "검토 필요", 34, 700, "rgba(210,40,40,.8)", 0, 12, "center"); x.restore();
  }
  /* 6. NOTEBOOK — 공책 */
  function notebookBase(x, date){
    grain(x, "#FFFEF8", 4000, .018);
    for (let y = 150; y < TH - 30; y += 46) line(x, 0, y, TW, y, "rgba(90,140,210,.42)", 1.6);
    line(x, 120, 0, 120, TH, "rgba(226,68,59,.6)", 2);
    text(x, "DATE .  " + date, 20, 600, "#8A93A8", TW - 60, 100, "right"); line(x, TW - 260, 108, TW - 60, 108, "#8A93A8");
  }
  function notebook(x){
    notebookBase(x, "12 .  07");
    const lines = [["오늘 할 일", 600], ["- 메일 답장하기", 500], ["- 장보기 (우유, 계란, 사과)", 500], ["- 운동 30분 하기", 500], ["- 방 청소", 500], ["- 일찍 자기!!", 600], ["", 0], ["생각 메모", 600], ["너무 많이 생각하지 말기.", 500], ["하나씩, 천천히.", 500]];
    lines.forEach(([s, w], i) => s && hand(x, s, 150, 186 + i * 92 - 46 * (i > 0 ? 1 : 0) + (i ? 46 : 0) - 46, 34, "#555B68", { w }));
    // 작은 별 낙서
    x.strokeStyle = "#555B68"; x.lineWidth = 2.5; x.beginPath();
    for (let k = 0; k < 5; k++){ const a = -Math.PI / 2 + k * Math.PI * .8; x[k ? "lineTo" : "moveTo"](640 + Math.cos(a) * 40, 600 + Math.sin(a) * 40); } x.closePath(); x.stroke();
    hand(x, "괜찮아!", 600, 690, 30, "#E2443B", { w: 600 });
  }

  const P = [
    { id: "love", en: "LOVE LETTER", ko: "편지지", draw: love, back: "#F8ECE8", thick: .8, rough: 2.2, fiber: .9 },
    { id: "bill", en: "BILL", ko: "고지서", draw: bill, back: "#F1F1EE", thick: 1, rough: 2.6, fiber: 1 },
    { id: "exam", en: "EXAM PAPER", ko: "시험지", draw: exam, back: "#F2F1EC", thick: 1.1, rough: 2.8, fiber: 1 },
    { id: "homework", en: "HOMEWORK", ko: "숙제", draw: homework, back: "#F4F4EC", thick: 1, rough: 3, fiber: 1.1 },
    { id: "document", en: "DOCUMENT", ko: "서류", draw: documentP, back: "#EDE8DA", thick: 1.5, rough: 3.6, fiber: 1.4 },
    { id: "notebook", en: "NOTEBOOK", ko: "공책", draw: notebook, back: "#F5F3EA", thick: .8, rough: 2.2, fiber: .9 }
  ];
  /* 7. MY NOTE — 기본 공책에 사용자가 직접 쓴 글 (손글씨 느낌, 줄마다 한 줄씩) */
  let memoText = "";
  function memo(x){
    const d = new Date(); notebookBase(x, String(d.getMonth() + 1).padStart(2, "0") + " .  " + String(d.getDate()).padStart(2, "0"));
    const size = 34, maxW = TW - 150 - 60, rows = [];
    x.font = F(size, 500);
    for (const par of memoText.split(/\r?\n/)){
      if (!par.trim()){ rows.push(""); continue; }
      let cur = "";
      const fits = t => x.measureText(t).width * 1.04 <= maxW;
      for (const w of par.split(" ")){                 // 단어 단위로 줄바꿈, 너무 긴 단어만 글자 단위로
        const t = cur ? cur + " " + w : w;
        if (fits(t)){ cur = t; continue; }
        if (cur) rows.push(cur);
        cur = "";
        for (const ch of w){ if (!fits(cur + ch) && cur){ rows.push(cur); cur = ""; } cur += ch; }
      }
      rows.push(cur);
    }
    const maxRows = Math.floor((TH - 40 - 150) / 46);
    if (rows.length > maxRows){ rows.length = maxRows; rows[maxRows - 1] = rows[maxRows - 1].slice(0, -1) + "…"; }
    rows.forEach((r, i) => r && hand(x, r, 150, 186 + i * 46, size, "#454B5C", { w: 500 }));
  }
  P.push({ id: "memo", en: "MY NOTE", ko: "내 메모", draw: memo, back: "#F5F3EA", thick: .8, rough: 2.2, fiber: .9, memo: true });

  /* 8. MY IMAGE — 사용자가 올린 이미지를 A4 인화지에 프린트한 것처럼 (브라우저 안에서만 처리, 업로드·저장 없음) */
  let customImg = null;
  // 이미지 원본 비율 그대로 종이 크기를 정함 (면적은 A4와 비슷하게 맞춰 찢는 감각 유지)
  function customSize(){
    if (!customImg) return { w: TW, h: TH };
    const iw = customImg.naturalWidth || customImg.width, ih = customImg.naturalHeight || customImg.height;
    const k = Math.sqrt(TW * TH / (iw * ih));
    return { w: Math.max(200, Math.round(iw * k)), h: Math.max(200, Math.round(ih * k)) };
  }
  function custom(x){
    const c = x.canvas;
    x.fillStyle = "#FFFFFF"; x.fillRect(0, 0, c.width, c.height);
    if (!customImg) return;
    x.imageSmoothingQuality = "high";
    x.drawImage(customImg, 0, 0, c.width, c.height);
  }
  P.push({ id: "custom", en: "MY IMAGE", ko: "내 이미지", draw: custom, back: "#F3F3F0", thick: 1.1, rough: 2.6, fiber: 1, custom: true });
  const cache = {};
  function setImage(img){ customImg = img; delete cache.custom; }
  function setMemo(t){ memoText = t; delete cache.memo; }
  function texture(id){
    if (cache[id]) return cache[id];
    const c = document.createElement("canvas"), sz = id === "custom" ? customSize() : { w: TW, h: TH }; c.width = sz.w; c.height = sz.h; const x = c.getContext("2d");
    P.find(p => p.id === id).draw(x); return cache[id] = c;
  }
  window.Papers = { TW, TH, LIST: P, texture, setImage, setMemo, get hasImage(){ return !!customImg; }, get memo(){ return memoText; }, reset(){ for (const k in cache) delete cache[k]; } };
})();


/* ---------- 2. 찢김 사운드 (Web Audio 로 합성 — 녹음 파일 없음) ---------- */
/* ===== RIP IT! — ASMR 찢김 사운드 (Web Audio 합성, 녹음 · 외부 음원 없음) =====
   연속 섬유 노이즈(드래그 속도로 세기 조절) + 무작위 크랙 그레인 + 분리 순간 스냅 + 착지 톡 */
(() => {
  let ctx = null, master = null, on = true, vol = .7;
  let bed = null, grains = [], noiseBuf = null, prof = null, lastGrain = 0, live = 0;
  // 종이별 소리 성격: 중심 주파수 / 대역폭 / 그레인 밀도 / 저역(두께) / 밝기
  const PROFILES = {
    love:     { f: 3800, q: .9, rate: 34, glen: [.006, .018], low: .05, hp: 1400, bed: .55, snap: 3200, gain: .8 },
    bill:     { f: 2600, q: 1.1, rate: 60, glen: [.004, .014], low: .12, hp: 700, bed: .45, snap: 2400, gain: .9 },
    exam:     { f: 3000, q: 1.4, rate: 48, glen: [.005, .02], low: .15, hp: 900, bed: .6, snap: 2800, gain: 1 },
    homework: { f: 2200, q: .8, rate: 72, glen: [.004, .024], low: .14, hp: 600, bed: .5, snap: 2100, gain: .9 },
    document: { f: 1300, q: .9, rate: 40, glen: [.01, .035], low: .38, hp: 220, bed: .7, snap: 1100, gain: 1.05 },
    notebook: { f: 4200, q: 1.2, rate: 52, glen: [.004, .012], low: .04, hp: 1600, bed: .5, snap: 3600, gain: .75 }
  };
  function init(){
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = on ? vol * .9 : 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
    master.connect(comp); comp.connect(ctx.destination);
    // 2초 분량의 핑크 노이즈 (반복이 들리지 않도록 재생 위치를 매번 랜덤)
    const n = ctx.sampleRate * 2; noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate); const d = noiseBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < n; i++){ const w = Math.random() * 2 - 1; b0 = .997 * b0 + w * .029; b1 = .985 * b1 + w * .032; b2 = .95 * b2 + w * .048; d[i] = (b0 + b1 + b2 + w * .18) * .9; }
    // 크랙 그레인 8종 (섬유가 '툭툭' 끊기는 미세한 파열음)
    for (let g = 0; g < 8; g++){
      const len = Math.floor(ctx.sampleRate * (.012 + g * .004)), b = ctx.createBuffer(1, len, ctx.sampleRate), c = b.getChannelData(0);
      for (let i = 0; i < len; i++){ const t = i / len, env = Math.pow(1 - t, 2.2 + g * .3) * (t < .04 ? t / .04 : 1); c[i] = (Math.random() * 2 - 1) * env * (Math.random() < .12 ? 1.8 : 1); }
      grains.push(b);
    }
  }
  PROFILES.memo = PROFILES.notebook;            // 내 메모 = 공책 소리
  function unlock(){ init(); if (ctx && ctx.state !== "running") ctx.resume().catch(() => {}); }
  // 업로드 이미지(custom) 등 별도 프로필이 없는 종이는 기본 종이(시험지 A4) 소리를 사용
  function setPaper(id){ prof = PROFILES[id] || PROFILES.exam; }

  /* 드래그 시작 → 연속 찢김 소리 체인 생성 */
  function begin(){
    if (!ctx || !prof) return; end(true);
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = prof.hp;
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = prof.f; bp.Q.value = prof.q;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 520; lp.Q.value = .7;
    const g = ctx.createGain(); g.gain.value = 0; const gl = ctx.createGain(); gl.gain.value = 0;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    src.connect(hp); hp.connect(bp); bp.connect(g); src.connect(lp); lp.connect(gl);
    const out = pan || master; g.connect(out); gl.connect(out); if (pan) pan.connect(master);
    src.start(0, Math.random() * 1.8);
    bed = { src, g, gl, bp, pan, level: 0 };
  }
  /* 매 프레임: speed = 0..1 (드래그 속도), x = -1..1 (화면 좌우 위치) */
  function drive(speed, x, dt){
    if (!bed || !ctx) return;
    const t = ctx.currentTime, s = Math.min(1, speed);
    bed.level += (s - bed.level) * Math.min(1, dt * 14);
    const L = bed.level;
    bed.g.gain.setTargetAtTime(L * .22 * prof.bed * prof.gain, t, .025);
    bed.gl.gain.setTargetAtTime(L * .5 * prof.low * prof.gain, t, .03);
    bed.bp.frequency.setTargetAtTime(prof.f * (.8 + L * .45) * (1 + (Math.random() - .5) * .25), t, .03);
    if (bed.pan) bed.pan.pan.setTargetAtTime(Math.max(-.6, Math.min(.6, x * .6)), t, .05);
    // 섬유 크랙: 속도에 비례하는 확률적 발생 (기계적 반복 방지)
    const want = prof.rate * (.15 + s * 1.2) * dt;
    let k = want + (Math.random() < want % 1 ? 1 : 0); k = Math.floor(k);
    for (let i = 0; i < Math.min(k, 4); i++) grain(t + Math.random() * dt, .12 + s * .3, x);
  }
  function grain(when, amp, x = 0){
    if (!ctx || live > 24) return;
    const b = grains[(Math.random() * grains.length) | 0], src = ctx.createBufferSource(); src.buffer = b;
    src.playbackRate.value = .7 + Math.random() * .9;
    const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = prof.f * (.6 + Math.random() * 1.1); f.Q.value = .8 + Math.random() * 1.5;
    const g = ctx.createGain(); g.gain.value = amp * prof.gain * (.4 + Math.random() * .6);
    src.connect(f); f.connect(g);
    if (ctx.createStereoPanner){ const p = ctx.createStereoPanner(); p.pan.value = Math.max(-.7, Math.min(.7, x * .6 + (Math.random() - .5) * .2)); g.connect(p); p.connect(master); } else g.connect(master);
    live++; src.onended = () => live--; src.start(Math.max(when, ctx.currentTime));
  }
  /* 손을 놓으면 자연스럽게 페이드아웃 */
  function end(now){
    if (!bed || !ctx) return; const b = bed; bed = null; const t = ctx.currentTime;
    b.g.gain.cancelScheduledValues(t); b.gl.gain.cancelScheduledValues(t);
    b.g.gain.setTargetAtTime(0, t, now ? .01 : .06); b.gl.gain.setTargetAtTime(0, t, now ? .01 : .06);
    b.src.stop(t + (now ? .08 : .4));
  }
  /* 완전히 분리되는 순간: 짧고 선명한 마무리 '찌익' */
  function snap(size = .5, x = 0){
    if (!ctx || !prof) return; const t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 1.1;
    f.frequency.setValueAtTime(prof.snap * 1.5, t); f.frequency.exponentialRampToValueAtTime(prof.snap * .7, t + .14);
    const g = ctx.createGain(); const a = (.16 + size * .18) * prof.gain;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + .16 + size * .08);
    src.connect(f); f.connect(g);
    let out = master; if (ctx.createStereoPanner){ const p = ctx.createStereoPanner(); p.pan.value = Math.max(-.6, Math.min(.6, x * .6)); p.connect(master); out = p; } g.connect(out);
    src.start(t, Math.random() * 1.6); src.stop(t + .3);
    for (let i = 0; i < 4 + size * 4; i++) grain(t + Math.random() * .09, .28, x);
    if (prof.low > .2){ // 두꺼운 서류는 낮은 '툭' 추가
      const o = ctx.createOscillator(), og = ctx.createGain(); o.type = "sine"; o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(70, t + .1);
      og.gain.setValueAtTime(.12 * prof.gain, t); og.gain.exponentialRampToValueAtTime(.001, t + .12); o.connect(og); og.connect(out); o.start(t); o.stop(t + .14);
    }
  }
  let lastLand = 0;
  /* 조각이 바닥에 닿을 때: 아주 작은 '사락' */
  function land(size = .3, x = 0){
    if (!ctx || !prof) return; const t = ctx.currentTime; if (t - lastLand < .045) return; lastLand = t;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.playbackRate.value = .8 + Math.random() * .5;
    const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1800 + Math.random() * 1800 - prof.low * 1200; f.Q.value = .7;
    const g = ctx.createGain(); const a = (.03 + size * .05) * prof.gain;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + .01); g.gain.exponentialRampToValueAtTime(.0008, t + .09 + size * .06);
    src.connect(f); f.connect(g);
    if (ctx.createStereoPanner){ const p = ctx.createStereoPanner(); p.pan.value = Math.max(-.7, Math.min(.7, x * .7)); g.connect(p); p.connect(master); } else g.connect(master);
    src.start(t, Math.random() * 1.7); src.stop(t + .2);
  }
  /* 조각을 집어 들 때 아주 작은 바스락 */
  function pick(){ if (!ctx || !prof) return; const t = ctx.currentTime; for (let i = 0; i < 3; i++) grain(t + i * .02 + Math.random() * .02, .08); }
  function apply(){ if (master) master.gain.setTargetAtTime(on ? vol * .9 : 0, ctx.currentTime, .04); }
  window.RipSound = {
    unlock, setPaper, begin, drive, end, snap, land, pick,
    setOn(v){ on = v; apply(); }, setVolume(v){ vol = Math.max(0, Math.min(1, v)); apply(); },
    get on(){ return on; }, get volume(){ return vol; }
  };
})();


/* ---------- 3. 종이 찢기 엔진 (화면 · 버튼) ---------- */
/* ===== RIP IT! — 종이 찢기 엔진 =====
   · 조각은 종이 텍스처 좌표의 다각형(clip)으로 존재 → 드래그 경로를 따라 다각형을 실제로 둘로 분할
   · 찢긴 가장자리 = 불규칙 경로 + 흰 섬유 단면(rim) + 바깥으로 삐져나온 섬유
   · 조각은 독립 객체: 흔들림 · 낙하(팔랑임 · 뒤집힘) · 바닥에 쌓임 · 다시 찢기 가능 · 사라지지 않음 */
(() => {
  const CONFIG = { BACK_URL: "", HOME_URL: "" };   // 시리즈 목록 / 메인 페이지 주소가 생기면 넣으면 됨
  const $ = id => document.getElementById(id);
  const stage = $("stage"), cv = $("cv"), g = cv.getContext("2d");
  const layer = document.createElement("canvas"), lg = layer.getContext("2d");
  let TW = Papers.TW, TH = Papers.TH; const { LIST } = Papers;   // 종이마다 크기가 다를 수 있음 (업로드 이미지 = 원본 비율)
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  let W = 0, H = 0, DPR = 1, S = 1;           // S = 텍스처 1px → 화면 px
  let paper = null, tex = null, pieces = [], parts = [], seq = 0, landSeq = 0;
  let layerDirty = true, playing = false, tore = false;
  let tear = null;                            // 현재 찢는 중인 정보
  const STEP = 7;                             // 경로 샘플 간격 (텍스처 px)
  const MIN_AREA = 1700;                      // 이보다 작은 조각은 더 찢지 않음

  /* ---------- 기하 ---------- */
  function area(poly){ let a = 0; for (let i = 0, n = poly.length; i < n; i++){ const p = poly[i], q = poly[(i + 1) % n]; a += p.x * q.y - q.x * p.y; } return a / 2; }
  function centroid(poly){
    let a = 0, cx = 0, cy = 0;
    for (let i = 0, n = poly.length; i < n; i++){ const p = poly[i], q = poly[(i + 1) % n], f = p.x * q.y - q.x * p.y; a += f; cx += (p.x + q.x) * f; cy += (p.y + q.y) * f; }
    a /= 2; return { x: cx / (6 * a), y: cy / (6 * a) };
  }
  function inside(poly, x, y){
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++){ const a = poly[i], b = poly[j];
      if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) c = !c; }
    return c;
  }
  function inter(a, b, c, d){            // 선분 ab · cd 교차 → {u(ab 위치), v(cd 위치)}
    const r1 = b.x - a.x, r2 = b.y - a.y, s1 = d.x - c.x, s2 = d.y - c.y, den = r1 * s2 - r2 * s1;
    if (Math.abs(den) < 1e-9) return null;
    const u = ((c.x - a.x) * s2 - (c.y - a.y) * s1) / den, v = ((c.x - a.x) * r2 - (c.y - a.y) * r1) / den;
    return u >= 0 && u <= 1 && v >= 0 && v <= 1 ? { u, v } : null;
  }
  function boundaryHit(poly, a, b, minU = -1){      // 선분 a→b가 처음 만나는 외곽선
    let best = null;
    for (let i = 0, n = poly.length; i < n; i++){
      const h = inter(a, b, poly[i], poly[(i + 1) % n]);
      if (h && h.u > minU && (!best || h.u < best.u)) best = { u: h.u, edge: i, t: h.v, x: a.x + (b.x - a.x) * h.u, y: a.y + (b.y - a.y) * h.u };
    }
    return best;
  }
  function crossesPath(pts, a, b, skipLast, minU = -1){
    for (let i = 0; i < pts.length - 1 - skipLast; i++){ const h = inter(a, b, pts[i], pts[i + 1]); if (h && h.u > minU) return true; }
    return false;
  }
  const crossesAny = (lines, a, b) => lines.some(L => crossesPath(L, a, b, 0, 1e-6));

  /* ---------- 조각 ---------- */
  function makePiece(poly, parent){
    const c = centroid(poly), p = { id: ++seq, poly, c, area: Math.abs(area(poly)),
      x: 0, y: 0, a: 0, fl: 0, vx: 0, vy: 0, va: 0, vf: 0, state: "hang", hx: 0, hy: 0, wob: 0, wv: 0, calm: false, t: 0, land: 0 };
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, ext = 0;
    for (const q of poly){ x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); ext = Math.max(ext, Math.hypot(q.x - c.x, q.y - c.y)); }
    p.bb = { x: Math.max(0, Math.floor(x0) - 2), y: Math.max(0, Math.floor(y0) - 2) }; p.bb.w = Math.min(TW, Math.ceil(x1) + 2) - p.bb.x; p.bb.h = Math.min(TH, Math.ceil(y1) + 2) - p.bb.y;
    p.ext = ext;
    // 찢긴 단면 섬유 (바깥 방향으로 삐져나온 가는 털)
    const sgn = area(poly) > 0 ? 1 : -1, fib = [];
    for (let i = 0, n = poly.length; i < n; i++){
      const a = poly[i]; if (!a.t) continue; const b = poly[(i + 1) % n];
      const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy); if (L < .1) continue;
      const nx = dy / L * sgn, ny = -dx / L * sgn;                  // 바깥 법선
      const cnt = Math.floor(L / 4 * paper.fiber * rnd(.5, 1.3));
      for (let k = 0; k < cnt; k++){
        const u = Math.random(), len = rnd(1.2, 5.5) * paper.fiber * (Math.random() < .12 ? 2 : 1), ang = rnd(-.8, .8);
        const ca = Math.cos(ang), sa = Math.sin(ang), ox = nx * ca - ny * sa, oy = nx * sa + ny * ca;
        const bx = a.x + dx * u - nx * .6, by = a.y + dy * u - ny * .6;
        fib.push(bx, by, bx + ox * len, by + oy * len);
      }
    }
    p.fib = fib;
    if (parent){ const s = toScreen(parent, c.x, c.y); p.x = s.x; p.y = s.y; p.a = parent.a; p.fl = parent.fl; }
    return p;
  }
  function fresh(){
    const poly = [{ x: 0, y: 0, t: 0 }, { x: TW, y: 0, t: 0 }, { x: TW, y: TH, t: 0 }, { x: 0, y: TH, t: 0 }];
    const p = makePiece(poly); home(p); p.x = p.hx; p.y = p.hy - 26; p.a = -.012; p.state = "hang";
    pieces = [p]; parts = []; tear = null; layerDirty = true;
  }
  function home(p){ p.hx = W / 2; p.hy = H * .5; }

  /* ---------- 좌표 변환 ---------- */
  function toScreen(p, lx, ly){
    const fx = Math.cos(p.fl), dx = (lx - p.c.x) * S * fx, dy = (ly - p.c.y) * S, c = Math.cos(p.a), s = Math.sin(p.a);
    return { x: p.x + dx * c - dy * s, y: p.y + dx * s + dy * c };
  }
  function toLocal(p, sx, sy){
    const fx = Math.cos(p.fl), dx = sx - p.x, dy = sy - p.y, c = Math.cos(p.a), s = Math.sin(p.a);
    return { x: (dx * c + dy * s) / (S * fx) + p.c.x, y: (-dx * s + dy * c) / S + p.c.y };
  }
  function hitTest(sx, sy){
    for (let i = pieces.length - 1; i >= 0; i--){
      const p = ordered[i]; if (!p || Math.abs(Math.cos(p.fl)) < .3) continue;
      if (Math.hypot(sx - p.x, sy - p.y) > p.ext * S + 4) continue;
      const l = toLocal(p, sx, sy); if (inside(p.poly, l.x, l.y)) return p;
    }
    return null;
  }

  /* ---------- 그리기 순서: 걸린 종이 → 바닥 조각(쌓인 순서) → 움직이는 조각 ---------- */
  let ordered = [];
  function reorder(){
    const rank = p => p.state === "hang" ? 0 : p.state === "rest" ? 1 : 2;
    ordered = pieces.slice().sort((a, b) => rank(a) - rank(b) || (a.land - b.land) || (a.id - b.id));
    if (tear){ ordered.splice(ordered.indexOf(tear.p), 1); ordered.push(tear.p); }
  }
  const isStatic = p => (!tear || tear.p !== p) && (p.state === "rest" || (p.state === "hang" && p.calm));

  function pathPoly(x, poly){ x.beginPath(); x.moveTo(poly[0].x, poly[0].y); for (let i = 1; i < poly.length; i++) x.lineTo(poly[i].x, poly[i].y); x.closePath(); }
  function drawPiece(x, p){
    const fx = Math.cos(p.fl), back = fx < 0, af = Math.abs(fx);
    x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.scale(S * fx, S); x.translate(-p.c.x, -p.c.y);
    pathPoly(x, p.poly);
    // 그림자 (높이에 따라 깊이감)
    const lift = p.state === "hang" ? 1 : p.state === "rest" ? .18 : p.state === "grab" ? .7 : .55;
    x.save(); x.shadowColor = `rgba(58,51,69,${.2 + lift * .16})`; x.shadowBlur = (4 + lift * 26) * DPR; x.shadowOffsetX = 0; x.shadowOffsetY = (1.5 + lift * 12) * DPR;
    x.fillStyle = back ? paper.back : "#fff"; x.fill(); x.restore();
    x.save(); x.clip();
    const b = p.bb;
    if (!back) x.drawImage(tex, b.x, b.y, b.w, b.h, b.x, b.y, b.w, b.h);
    else { x.fillStyle = paper.back; x.fillRect(b.x, b.y, b.w, b.h); x.globalAlpha = .075; x.drawImage(tex, b.x, b.y, b.w, b.h, b.x, b.y, b.w, b.h); x.globalAlpha = 1;
      x.fillStyle = "rgba(0,0,0,.035)"; x.fillRect(b.x, b.y, b.w, b.h); }
    if (af < .985){ x.fillStyle = `rgba(20,18,26,${(1 - af) * .45})`; x.fillRect(b.x, b.y, b.w, b.h); }
    x.restore();
    // 찢긴 단면: 흰 섬유층(종이 속살) → 앞/뒤 두께가 보이도록
    x.lineJoin = "round"; x.lineCap = "round";
    const n = p.poly.length;
    for (let pass = 0; pass < 2; pass++){
      x.beginPath(); let open = false;
      for (let i = 0; i < n; i++){ const a = p.poly[i], c = p.poly[(i + 1) % n];
        if (a.t){ if (!open){ x.moveTo(a.x, a.y); open = true; } x.lineTo(c.x, c.y); } else open = false; }
      if (!pass){ x.strokeStyle = "rgba(60,50,60,.16)"; x.lineWidth = paper.thick * 5.2; }
      else { x.strokeStyle = back ? "#FFFFFF" : "rgba(253,252,247,.97)"; x.lineWidth = paper.thick * 3.1; }
      x.stroke();
    }
    if (p.fib.length){
      x.beginPath(); const f = p.fib; for (let i = 0; i < f.length; i += 4){ x.moveTo(f[i], f[i + 1]); x.lineTo(f[i + 2], f[i + 3]); }
      x.strokeStyle = "rgba(255,255,253,.85)"; x.lineWidth = 1.05 + paper.thick * .35; x.stroke();
    }
    x.restore();
  }
  function drawCrack(x){
    const t = tear; if (!t || t.pts.length < 2) return; const p = t.p, fx = Math.cos(p.fl);
    x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.scale(S * fx, S); x.translate(-p.c.x, -p.c.y);
    x.lineJoin = "round"; x.lineCap = "round";
    x.beginPath(); x.moveTo(t.pts[0].x, t.pts[0].y); for (const q of t.pts) x.lineTo(q.x, q.y);
    x.strokeStyle = "rgba(58,51,69,.6)"; x.lineWidth = 3.6 + paper.thick * 1.2; x.stroke();
    x.translate(.9, -1.1); x.strokeStyle = "rgba(255,255,255,.95)"; x.lineWidth = 1.7 + paper.thick * .6; x.stroke();
    x.restore();
  }
  function renderLayer(){
    lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, layer.width, layer.height); lg.setTransform(DPR, 0, 0, DPR, 0, 0);
    for (const p of ordered) if (isStatic(p)) drawPiece(lg, p);
    layerDirty = false;
  }
  function render(){
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    if (!playing) return;
    if (layerDirty) renderLayer();
    g.drawImage(layer, 0, 0);
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    for (const p of ordered) if (!isStatic(p)) drawPiece(g, p);
    drawCrack(g);
    // 그은 궤적 (짧게 남았다 사라짐)
    const now = performance.now();
    while (trail.length && now - trail[0].t > 260) trail.shift();
    if (trail.length > 1){ g.lineCap = "round"; g.lineJoin = "round";
      for (let i = 1; i < trail.length; i++){ const a = trail[i - 1], b = trail[i], k = 1 - (now - b.t) / 260;
        g.strokeStyle = `rgba(58,51,69,${.32 * k})`; g.lineWidth = 1 + 3 * k; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); } }
    for (const q of parts){ g.save(); g.translate(q.x, q.y); g.rotate(q.r); g.globalAlpha = Math.min(1, q.life * 2.5);
      g.fillStyle = q.c; g.fillRect(-q.s / 2, -q.s * .3, q.s, q.s * .6); g.restore(); }
  }

  /* ---------- 물리 ---------- */
  function lowest(p){ let m = -1e9; for (const q of p.poly){ const s = toScreen(p, q.x, q.y); if (s.y > m) m = s.y; } return m; }
  function update(dt){
    let changed = false;
    for (const p of pieces){
      if (tear && tear.p === p) continue;
      p.t += dt;
      if (p.state === "hang"){
        // 걸려 있는 종이: 원래 자리로 부드럽게 돌아오며 살짝 흔들림
        p.vx += ((p.hx - p.x) * 60 - p.vx * 11) * dt; p.vy += ((p.hy - p.y) * 60 - p.vy * 11) * dt;
        p.wv += (-46 * p.wob - 3.4 * p.wv) * dt; p.wob += p.wv * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.a += ((p.wob) - p.a) * Math.min(1, dt * 20);
        const calm = Math.abs(p.wob) < .0015 && Math.abs(p.wv) < .004 && Math.hypot(p.hx - p.x, p.hy - p.y) < .3 && Math.hypot(p.vx, p.vy) < 1;
        if (calm && !p.calm){ p.x = p.hx; p.y = p.hy; p.a = p.wob = 0; changed = true; }
        if (!calm && p.calm) changed = true;
        p.calm = calm;
      } else if (p.state === "fall"){
        // 종이 낙하: 공기 저항으로 팔랑팔랑 · 천천히 회전 · 가끔 뒤집힘
        p.vy += 980 * dt; if (p.vy > p.vt) p.vy += (p.vt - p.vy) * Math.min(1, dt * 5);
        p.vx += (Math.sin(p.t * p.fq + p.seed) * p.sw + p.drift * 1.6 - p.vx * 1.6) * dt;
        p.va += (Math.cos(p.t * p.fq * .9 + p.seed) * p.spin - p.va) * dt * 2.2;
        p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; p.fl += p.vf * dt;
        const m = p.ext * S * .75;
        if (p.x < m){ p.x = m; p.vx = Math.abs(p.vx) * .3; } if (p.x > W - m){ p.x = W - m; p.vx = -Math.abs(p.vx) * .3; }
        if (p.y > p.floorY - p.ext * S && lowest(p) >= p.floorY){
          p.state = "settle"; p.st = 0; p.fl0 = p.fl; p.fl1 = Math.round(p.fl / Math.PI) * Math.PI; p.vy = 0;
          RipSound.land(clamp(Math.sqrt(p.area / (TW * TH)) * 2, .1, 1), p.x / W * 2 - 1);
          for (let k = 0; k < 3; k++) dust(p.x + rnd(-p.ext, p.ext) * S * .5, p.floorY, .4);
        }
      } else if (p.state === "settle"){
        // 바닥에 닿으며 납작하게 내려앉기
        p.st += dt * 5.5; const e = Math.min(1, p.st), k = 1 - Math.pow(1 - e, 3);
        p.fl = p.fl0 + (p.fl1 - p.fl0) * k; p.x += p.vx * dt * (1 - e); p.a += p.va * dt * (1 - e) * .5;
        const lo = lowest(p); if (lo > p.floorY) p.y -= (lo - p.floorY);
        if (e >= 1){ p.state = "rest"; p.vx = p.vy = p.va = 0; p.land = ++landSeq; reorder(); if (!layerDirty){ lg.setTransform(DPR, 0, 0, DPR, 0, 0); drawPiece(lg, p); } }
      }
    }
    if (changed){ reorder(); layerDirty = true; }
    for (let i = parts.length - 1; i >= 0; i--){ const q = parts[i]; q.life -= dt; if (q.life <= 0){ parts.splice(i, 1); continue; }
      q.vy += 520 * dt; q.vx *= 1 - dt * 2; q.vy *= 1 - dt * 1.4; q.x += q.vx * dt; q.y += q.vy * dt; q.r += q.vr * dt;
      if (q.y > H - 6){ q.y = H - 6; q.vy *= -.2; q.vx *= .6; } }
  }
  function dust(x, y, k = 1, col){
    if (parts.length > 220) return;
    parts.push({ x, y, vx: rnd(-90, 90) * k, vy: rnd(-160, -20) * k, r: rnd(0, 6), vr: rnd(-12, 12), s: rnd(1.6, 3.6), life: rnd(.35, .8), c: col || (Math.random() < .5 ? "#FFFFFF" : Math.random() < .5 ? paper.back : "#ACA0CC") });
  }
  function fall(p, vx, vy){
    p.state = "fall"; p.calm = false; p.t = 0; p.vx = vx; p.vy = vy;
    const sz = Math.sqrt(p.area / (TW * TH));                      // 작을수록 더 팔랑거림
    p.vt = 150 + sz * 260 + rnd(-20, 30); p.fq = rnd(2.4, 4.2) * (1.3 - sz * .5); p.sw = rnd(140, 300) * (1.1 - sz * .6); p.seed = rnd(0, 6.28);
    p.drift = rnd(-70, 70); p.spin = rnd(-1.4, 1.4) * (1.2 - sz); p.va = rnd(-1, 1); p.vf = Math.random() < .55 - sz * .5 ? rnd(2, 5.5) * (Math.random() < .5 ? -1 : 1) : 0;
    p.floorY = H - 6 - Math.pow(Math.random(), 1.3) * H * .15;
  }

  /* ---------- 찢기 ---------- */
  function startTear(p, sx, sy, entry){
    const l = entry ? { x: entry.x, y: entry.y } : toLocal(p, sx, sy);   // entry = 종이 밖에서 그어 들어온 지점(가장자리)
    if (p.state === "fall" || p.state === "settle"){ p.vx = p.vy = p.va = p.vf = 0; p.fl = Math.round(p.fl / Math.PI) * Math.PI; p.state = "grab"; }
    if (p.state === "hang"){ p.calm = false; p.vx = p.vy = 0; }
    tear = { p, entry, spine: [{ x: l.x, y: l.y }], pts: [{ x: l.x, y: l.y }], off: 0, raw: { x: l.x, y: l.y }, stuck: false, sx, sy, moved: 0, gain: 0, len: 0 };
    reorder(); layerDirty = true;
    stage.classList.add("tearing");
    RipSound.begin(); RipSound.pick();
  }
  function moveTear(sx, sy){
    const t = tear; if (!t || t.stuck) return;
    const p = t.p, l = toLocal(p, sx, sy);
    let last = t.spine[t.spine.length - 1], dx = l.x - last.x, dy = l.y - last.y, d = Math.hypot(dx, dy);
    while (d >= STEP){
      const ux = dx / d, uy = dy / d, nx = -uy, ny = ux;
      const sp = { x: last.x + ux * STEP, y: last.y + uy * STEP };
      // 경로 흔들림: 종이 섬유를 따라 불규칙하게 (랜덤워크)
      t.off = clamp((t.off + rnd(-1, 1) * paper.rough) * .8, -paper.rough * 2.6, paper.rough * 2.6);
      const early = t.entry && t.pts.length < 3; if (early) t.off = 0;   // 가장자리에서 들어온 직후엔 흔들림 없이 안쪽으로
      const j = early ? 0 : rnd(-.45, .45) * paper.rough;
      const q = { x: sp.x + nx * (t.off + j), y: sp.y + ny * (t.off + j) };
      const prev = t.pts[t.pts.length - 1];
      const hit = boundaryHit(p.poly, prev, q, 1e-6);
      if (hit){ t.pts.push({ x: hit.x, y: hit.y }); t.exit = hit; t.spine.push(sp); finishTear(); return; }
      if (crossesPath(t.pts, prev, q, 1)){ t.stuck = true; return; }
      t.pts.push(q); t.spine.push(sp); t.len += STEP; t.gain += STEP;
      // 찢어지는 지점의 미세한 섬유 가루
      if (Math.random() < .35){ const s = toScreen(p, q.x, q.y); dust(s.x, s.y, .45); }
      last = sp; dx = l.x - sp.x; dy = l.y - sp.y; d = Math.hypot(dx, dy);
    }
  }
  /* 시작점/끝점에서 바깥 가장자리까지 자연스럽게 찢김을 이어감 */
  function extend(poly, from, dir, avoid, curl){
    const out = []; let a = Math.atan2(dir.y, dir.x), cur = { x: from.x, y: from.y }, off = 0;
    for (let i = 0; i < 600; i++){
      a += rnd(-.16, .16) + curl;
      const sp = { x: cur.x + Math.cos(a) * STEP, y: cur.y + Math.sin(a) * STEP };
      off = clamp((off + rnd(-1, 1) * paper.rough) * .8, -paper.rough * 2.4, paper.rough * 2.4);
      const nx = -Math.sin(a), ny = Math.cos(a);
      const q = { x: sp.x + nx * off, y: sp.y + ny * off };
      const prev = out.length ? out[out.length - 1] : from;
      const hit = boundaryHit(poly, prev, q);
      if (hit && crossesAny(avoid, prev, { x: hit.x, y: hit.y })) return null;
      if (hit) return { pts: out, hit };
      if (crossesAny(avoid, prev, q) || crossesPath(out, prev, q, 1)) return null;
      out.push(q); cur = sp;
    }
    return null;
  }
  function dirOf(pts, fromEnd){
    const n = pts.length; if (n < 2) return null;
    const a = fromEnd ? pts[n - 1] : pts[0]; let b = null, L = 0;
    for (let k = 1; k < n; k++){ b = fromEnd ? pts[n - 1 - k] : pts[k]; L = Math.hypot(a.x - b.x, a.y - b.y); if (L > 30) break; }
    if (!b || L < 1) return null; return { x: (a.x - b.x) / L, y: (a.y - b.y) / L };
  }
  function walk(poly, from, to){
    const n = poly.length, out = [];
    if (from.edge === to.edge && to.t > from.t) return out;
    let k = (from.edge + 1) % n;
    for (let guard = 0; guard <= n; guard++){ out.push({ ...poly[k] }); if (k === to.edge) break; k = (k + 1) % n; }
    return out;
  }
  function split(poly, cut, A, B){
    const mid = cut.slice(1, -1), rimA = paper.thick * rnd(.7, 1.3);
    const p1 = [{ x: A.x, y: A.y, t: rimA }, ...mid.map(q => ({ x: q.x, y: q.y, t: rimA })), { x: B.x, y: B.y, t: poly[B.edge].t }, ...walk(poly, B, A)];
    const p2 = [{ x: B.x, y: B.y, t: rimA }, ...mid.slice().reverse().map(q => ({ x: q.x, y: q.y, t: rimA })), { x: A.x, y: A.y, t: poly[A.edge].t }, ...walk(poly, A, B)];
    return [p1, p2];
  }
  function finishTear(){
    const t = tear; tear = null; if (!swipe) stage.classList.remove("tearing");
    const p = t.p; RipSound.end();
    let result = null;
    if (t.len >= 14 || t.exit || (t.entry && t.len >= STEP)){
      const path = t.pts, orig = Math.abs(area(p.poly));
      for (let attempt = 0; attempt < 10 && !result; attempt++){
        const spread = attempt < 3 ? 0 : (attempt - 2) * .25;
        let back;
        if (t.entry) back = { pts: [], hit: t.entry };                  // 밖에서 들어온 경우: 시작점이 이미 가장자리
        else {
          let d0 = dirOf(t.spine, false); if (!d0) break;
          if (spread){ const a = Math.atan2(d0.y, d0.x) + rnd(-spread, spread); d0 = { x: Math.cos(a), y: Math.sin(a) }; }
          back = extend(p.poly, path[0], d0, [path], rnd(-.012, .012)); if (!back) continue;
        }
        let fwdPts = [], B = t.exit;
        if (!B){
          let d1 = dirOf(t.spine, true); if (!d1) break;
          if (spread){ const a = Math.atan2(d1.y, d1.x) + rnd(-spread, spread); d1 = { x: Math.cos(a), y: Math.sin(a) }; }
          const fwd = extend(p.poly, path[path.length - 1], d1, [path, [path[0], ...back.pts]], rnd(-.012, .012)); if (!fwd) continue;
          // 앞뒤 연장선이 서로 겹치면 다시 시도
          let bad = false; for (let i = 0; i < fwd.pts.length - 1 && !bad; i++) if (crossesPath(back.pts, fwd.pts[i], fwd.pts[i + 1], 0)) bad = true;
          if (bad) continue;
          fwdPts = fwd.pts; B = fwd.hit;
        }
        const A = back.hit;
        const body = path.slice(t.entry ? 1 : 0, t.exit ? -1 : path.length);
        const cut = [{ x: A.x, y: A.y }, ...back.pts.slice().reverse(), ...body, ...fwdPts, { x: B.x, y: B.y }];
        const [q1, q2] = split(p.poly, cut, A, B);
        if (q1.length < 3 || q2.length < 3) continue;
        const a1 = Math.abs(area(q1)), a2 = Math.abs(area(q2));
        if (Math.abs(a1 + a2 - orig) > orig * .004 || a1 < 25 || a2 < 25) continue;
        result = { q1, q2, a1, a2, cut };
      }
    }
    if (!result){ if (p.state === "grab") fall(p, 0, 0); reorder(); layerDirty = true; return; }
    applySplit(p, result);
  }
  function applySplit(p, r){
    const A = makePiece(r.q1, p), B = makePiece(r.q2, p);
    const big = r.a1 >= r.a2 ? A : B, small = big === A ? B : A;
    pieces.splice(pieces.indexOf(p), 1, A, B);
    // 분리 방향: 찢긴 선 중앙 → 각 조각 중심
    const m = r.cut[(r.cut.length / 2) | 0], ms = toScreen(p, m.x, m.y);
    const away = q => { const dx = q.x - ms.x, dy = q.y - ms.y, L = Math.hypot(dx, dy) || 1; return { x: dx / L, y: dy / L }; };
    const sz = Math.sqrt(small.area / (TW * TH));
    if (p.state === "hang"){
      big.state = "hang"; big.hx = big.x; big.hy = big.y;
      const d = away(big); big.vx = d.x * 30; big.vy = d.y * 20; big.wv = (d.x > 0 ? 1 : -1) * rnd(.25, .5) * (1 - sz); big.wob = p.a;
      const e = away(small); fall(small, e.x * rnd(60, 120), Math.min(0, e.y) * 60 - rnd(0, 40));
      small.va = (e.x > 0 ? 1 : -1) * rnd(.5, 1.6) * (1 - sz * .9); small.spin *= (1 - sz * .8);
    } else {
      for (const q of [A, B]){ const d = away(q); fall(q, d.x * rnd(50, 110), -rnd(60, 150) + d.y * 30); q.va = d.x * rnd(.5, 1.5); }
    }
    // 분리 순간: 짧은 마무리 소리 + 섬유 가루
    RipSound.snap(clamp(sz * 2.2, .15, 1), ms.x / W * 2 - 1);
    for (let i = 0; i < r.cut.length; i += 3){ const q = r.cut[i], s = toScreen(p, q.x, q.y); if (Math.random() < .5) dust(s.x, s.y, .7); }
    reorder(); layerDirty = true;
    if (!tore){ tore = true; $("hint").classList.add("off"); }
  }

  /* ---------- 입력 ---------- */
  let px = 0, py = 0, lastX = 0, lastY = 0, down = false;
  function pos(e){ const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  /* 드래그 = 칼질처럼 그은 경로: 종이 위에서 시작하면 그 자리부터, 종이 밖에서 시작해도 경로가 종이를 지나가면 한 번에 찢김 */
  let swipe = null; const trail = [];
  function swipeTo(x, y){
    const L = swipe.last, d = Math.hypot(x - L.x, y - L.y), n = Math.max(1, Math.ceil(d / 4));
    for (let i = 1; i <= n; i++){
      const sx = L.x + (x - L.x) * i / n, sy = L.y + (y - L.y) * i / n;
      if (tear) moveTear(sx, sy);
      else {
        const p = hitTest(sx, sy);
        if (p && p.area >= MIN_AREA){
          const h = boundaryHit(p.poly, toLocal(p, swipe.px, swipe.py), toLocal(p, sx, sy));
          if (h){ startTear(p, sx, sy, h); moveTear(sx, sy); }
        }
      }
      swipe.px = sx; swipe.py = sy;
    }
    swipe.last = { x, y };
    trail.push({ x, y, t: performance.now() }); if (trail.length > 40) trail.shift();
  }
  // 입력 어댑터: 마우스 · 터치(pointer)와 웹캠 손 인식이 같은 함수로 찢기 엔진을 조작 (화면 좌표 = 캔버스 CSS 픽셀)
  let source = "pointer";                      // "pointer" | "hand" — WEBCAM MODE에서는 손만 입력
  function inDown(q){
    if (!playing) return false; RipSound.unlock();
    const p = hitTest(q.x, q.y);
    down = true; px = lastX = q.x; py = lastY = q.y;
    swipe = { last: { x: q.x, y: q.y }, px: q.x, py: q.y }; trail.length = 0; trail.push({ x: q.x, y: q.y, t: performance.now() });
    stage.classList.add("tearing");
    if (p && p.area >= MIN_AREA) startTear(p, q.x, q.y);
    else if (p) RipSound.pick();
    return true;
  }
  function inMove(q){
    px = q.x; py = q.y;
    if (swipe){ swipeTo(q.x, q.y); return; }
    if (playing && !down) stage.classList.toggle("can-tear", !!hitTest(q.x, q.y));
  }
  const up = () => { down = false; swipe = null; if (tear) finishTear(); stage.classList.remove("tearing"); };
  cv.addEventListener("pointerdown", e => { if (source !== "pointer" || e.button > 0) return; if (inDown(pos(e))) cv.setPointerCapture(e.pointerId); });
  cv.addEventListener("pointermove", e => { if (source === "pointer") inMove(pos(e)); });
  cv.addEventListener("pointerup", () => { if (source === "pointer") up(); }); cv.addEventListener("pointercancel", () => { if (source === "pointer") up(); });
  window.addEventListener("blur", up);
  window.addEventListener("focus", () => playing && RipSound.unlock());

  /* ---------- 루프 ---------- */
  let prevT = performance.now();
  function frame(now){
    const dt = Math.min(.05, (now - prevT) / 1000); prevT = now;
    if (playing){
      update(dt);
      if (tear){
        const sp = Math.hypot(px - lastX, py - lastY) / Math.max(dt, .001);
        const prog = tear.gain; tear.gain = 0;
        RipSound.drive(tear.stuck ? 0 : clamp(sp / 900, 0, 1) * (prog > 0 ? 1 : .25), px / W * 2 - 1, dt);
      }
      lastX = px; lastY = py;
      render();
    }
    requestAnimationFrame(frame);
  }

  function resize(){
    const r = stage.getBoundingClientRect(), oW = W, oH = H, oS = S;
    W = r.width; H = r.height; DPR = Math.min(2, window.devicePixelRatio || 1);
    cv.width = layer.width = Math.round(W * DPR); cv.height = layer.height = Math.round(H * DPR);
    S = source === "hand" ? Math.min(H * .8 / TH, W * .62 / TW) : Math.min(H * .69 / TH, W * .6 / TW); // WEBCAM: 손으로 조작하기 쉽게 더 크게
    if (oW && pieces.length){
      for (const p of pieces){ p.x = p.x / oW * W; p.y = p.y / oH * H; p.hx = p.hx / oW * W; p.hy = p.hy / oH * H; if (p.floorY) p.floorY = p.floorY / oH * H;
        if (p.state === "rest"){ const lo = lowest(p); if (lo > H - 2) p.y -= lo - (H - 2); } }
    }
    layerDirty = true;
  }
  window.addEventListener("resize", resize);

  /* ---------- UI ---------- */
  const toast = (m => { let t; return s => { m.textContent = s; m.classList.add("on"); clearTimeout(t); t = setTimeout(() => m.classList.remove("on"), 2200); }; })($("toast"));
  let chosen = null;
  function buildCards(){
    const box = $("papers"); box.innerHTML = "";
    LIST.forEach((p, i) => {
      const b = document.createElement("button"); b.className = "pcard"; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", String(chosen === p.id)); b.dataset.id = p.id;
      b.style.setProperty("--rt", (i % 2 ? 1.6 : -1.6) + "deg");
      const th = document.createElement("div"); th.className = "thumb";
      const empty = (p.custom && !Papers.hasImage) || (p.memo && !Papers.memo);
      if (empty){
        th.className = "up-ph";
        th.innerHTML = p.custom ? '<i class="font-display">+</i><b class="font-display" style="font-size:15px">UPLOAD</b><span>클릭하거나 이미지를<br>끌어다 놓기</span>'
                                : '<i class="font-display">✎</i><b class="font-display" style="font-size:15px">WRITE</b><span>공책에 직접<br>글 쓰기</span>';
      } else {
        const c = document.createElement("canvas"); c.width = 240; c.height = 340;
        const src = Papers.texture(p.id), cx = c.getContext("2d");
        if (p.custom){ th.classList.add("fit"); const k = Math.min(240 / src.width, 340 / src.height), w = src.width * k, h = src.height * k;
          cx.shadowColor = "rgba(58,51,69,.28)"; cx.shadowBlur = 8; cx.shadowOffsetY = 3; cx.drawImage(src, (240 - w) / 2, (340 - h) / 2, w, h); }
        else cx.drawImage(src, 0, 0, 240, 340);
        th.appendChild(c);
      }
      b.append(th); b.insertAdjacentHTML("beforeend", `<b class="font-display">${p.en}</b><small>${p.ko}</small>`);
      b.addEventListener("click", () => {
        RipSound.unlock();
        if (p.custom && !Papers.hasImage) return $("fileIn").click();
        if (p.memo && !Papers.memo) return openMemo();
        if (chosen === p.id) return $("startBtn").click(); choose(p.id);
      });
      b.addEventListener("dblclick", () => { if (!empty) $("startBtn").click(); });
      if (p.custom || p.memo){
        const w = document.createElement("div"); w.className = "pwrap"; w.appendChild(b);
        if (!empty){ const r = document.createElement("button"); r.className = "re-up"; r.textContent = p.custom ? "다른 이미지" : "다시 쓰기";
          r.addEventListener("click", e => { e.stopPropagation(); p.custom ? $("fileIn").click() : openMemo(); }); w.appendChild(r); }
        box.appendChild(w);
      } else box.appendChild(b);
    });
  }
  /* 내 메모: 기본 공책에 직접 쓴 글 (브라우저 안에서만 사용, 저장 · 전송 없음) */
  const memoBox = $("memoBox"), memoIn = $("memoIn");
  function openMemo(){ memoIn.value = Papers.memo; memoCount(); memoBox.hidden = false; setTimeout(() => memoIn.focus(), 50); }
  function memoCount(){ $("memoCount").textContent = memoIn.value.length + " / 300"; $("memoOk").disabled = !memoIn.value.trim(); }
  memoIn.addEventListener("input", memoCount);
  $("memoCancel").addEventListener("click", () => { memoBox.hidden = true; });
  memoBox.addEventListener("pointerdown", e => { if (e.target === memoBox) memoBox.hidden = true; });
  $("memoOk").addEventListener("click", () => {
    const t = memoIn.value.trim(); if (!t) return;
    Papers.setMemo(t); memoBox.hidden = true; buildCards(); choose("memo"); toast("공책에 적었어요. START를 눌러 찢어 보세요!");
  });
  memoIn.addEventListener("keydown", e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) $("memoOk").click(); if (e.key === "Escape") memoBox.hidden = true; });

  /* 이미지 업로드: 파일은 브라우저 안에서만 읽어 종이 텍스처로 그림 (서버 전송 · 저장 없음) */
  function loadImage(file){
    if (!file) return;
    if (!/^image\//.test(file.type)){ toast("이미지 파일만 올릴 수 있어요."); return; }
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { Papers.setImage(img); URL.revokeObjectURL(url); buildCards(); choose("custom"); toast("이미지를 종이에 인쇄했어요. START를 눌러 찢어 보세요!"); };
    img.onerror = () => { URL.revokeObjectURL(url); toast("이 이미지는 열 수 없어요. JPG · PNG · WEBP 파일을 사용해 주세요."); };
    img.src = url;
  }
  $("fileIn").addEventListener("change", e => { RipSound.unlock(); loadImage(e.target.files[0]); e.target.value = ""; });
  const pickEl = $("pick");
  ["dragenter", "dragover"].forEach(t => pickEl.addEventListener(t, e => { e.preventDefault(); pickEl.classList.add("drag"); }));
  ["dragleave", "drop"].forEach(t => pickEl.addEventListener(t, e => { e.preventDefault(); if (t === "drop" || e.target === pickEl) pickEl.classList.remove("drag"); }));
  pickEl.addEventListener("drop", e => loadImage(e.dataTransfer.files[0]));
  function choose(id){
    chosen = id; document.querySelectorAll(".pcard").forEach(b => b.setAttribute("aria-checked", String(b.dataset.id === id)));
    $("startBtn").disabled = false; RipSound.setPaper(id); RipSound.pick();
  }
  function begin(){
    if (!chosen) return; RipSound.unlock();
    paper = LIST.find(p => p.id === chosen); tex = Papers.texture(paper.id); TW = tex.width; TH = tex.height; RipSound.setPaper(paper.id);
    $("pnEn").textContent = paper.en; $("pnKo").textContent = paper.ko;
    $("pick").classList.add("out"); $("hud").hidden = $("snd").hidden = false;
    const h = $("hint"); h.hidden = false; h.classList.toggle("off", tore);
    playing = true; resize(); fresh(); reorder();
  }
  function toPick(){
    if (tear){ RipSound.end(true); tear = null; }
    playing = false; stage.classList.remove("can-tear", "tearing");
    window.RIP_CAM && RIP_CAM.leave();
    $("pick").classList.remove("out"); $("hud").hidden = $("snd").hidden = $("hint").hidden = true; render();
  }
  $("startBtn").addEventListener("click", () => { RipSound.unlock(); if (window.RIP_CAM && RIP_CAM.mode === "webcam") return RIP_CAM.start(); begin(); });
  $("resetBtn").addEventListener("click", () => { if (tear){ RipSound.end(true); tear = null; } fresh(); reorder(); RipSound.pick(); });
  $("changeBtn").addEventListener("click", toPick);
  $("backBtn").addEventListener("click", () => {
    if (CONFIG.BACK_URL) location.href = CONFIG.BACK_URL;
    else toPick();
  });
  const sBtn = $("soundBtn"), vol = $("vol");
  sBtn.addEventListener("click", () => { const on = !RipSound.on; RipSound.setOn(on); sBtn.setAttribute("aria-pressed", on); sBtn.textContent = on ? "SOUND ON" : "SOUND OFF"; vol.disabled = !on; });
  vol.addEventListener("input", () => { RipSound.setVolume(vol.value / 100); vol.style.setProperty("--p", vol.value + "%"); });
  // (게임 자체 헤더 메뉴는 빼고 사이트 공통 메뉴를 써요)

  $("startBtn").disabled = true;
  const fontsReady = document.fonts ? Promise.all([document.fonts.load('400 20px Pretendard'), document.fonts.load('600 20px Pretendard'), document.fonts.load('20px OkDanDan')]).catch(() => {}) : Promise.resolve();
  fontsReady.then(() => { Papers.reset(); buildCards(); });
  resize(); requestAnimationFrame(frame);

  // 테스트용 훅
  window.RIP = { get pieces(){ return pieces; }, get tear(){ return tear; }, choose, begin, toPick, toScreen, get S(){ return S; },
    // WEBCAM 입력 어댑터용
    input: { down: (x, y) => inDown({ x, y }), move: (x, y) => inMove({ x, y }), up }, hit: (x, y) => !!hitTest(x, y),
    setSource(s){ if (s === source) return; up(); source = s; resize(); for (const p of pieces) if (p.state === "hang"){ home(p); p.calm = false; } layerDirty = true; },
    get source(){ return source; }, get playing(){ return playing; }, get chosen(){ return chosen; }, toast };
})();


/* ---------- 4. WEBCAM MODE (손으로 찢기) ---------- */
/* ===== RIP IT! — WEBCAM MODE (손으로 찢기 AR) =====
   · 전체 화면 거울 카메라 위에 같은 종이(같은 찢기 엔진 · 같은 RipSound)를 띄움
   · HandInput 어댑터: MediaPipe Hands → 엄지 · 검지 PINCH(히스테리시스) → RIP.input.down / move / up (마우스 드래그와 같은 좌표)
   · NORMAL MODE는 그대로 (WEBCAM 중에는 pointer 입력을 받지 않고, 종이 선택 화면으로 나가면 원래대로)
   · 카메라 영상은 이 브라우저 안에서만 처리 (녹화 · 저장 · 전송 없음). MediaPipe Hands는 jsDelivr CDN에서 처음 한 번 로드 */
(() => {
  const $ = id => document.getElementById(id), stage = $("stage");
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* 1€ 필터: 느린 움직임은 떨림 없이, 빠른 움직임은 지연 없이 */
  class OneEuro {
    constructor(minCut = 1.4, beta = .012, dCut = 1.2){ this.minCut = minCut; this.beta = beta; this.dCut = dCut; this.x = null; this.dx = 0; }
    reset(){ this.x = null; this.dx = 0; }
    a(cut, dt){ const tau = 1 / (2 * Math.PI * cut); return 1 / (1 + tau / dt); }
    filter(v, dt){ if (this.x === null){ this.x = v; return v; } const dx = (v - this.x) / dt; this.dx += this.a(this.dCut, dt) * (dx - this.dx); this.x += this.a(this.minCut + this.beta * Math.abs(this.dx), dt) * (v - this.x); return this.x; }
  }

  /* ---------- 카메라 + MediaPipe Hands ---------- */
  const Tracker = (() => {
    const VER = "0.4.1675469240", BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/hands@${VER}/`;
    let stream = null, hands = null, loading = null, busy = false, lastSend = 0, onRes = null;
    const video = $("camVideo");
    const loadScript = src => new Promise((res, rej) => { if (window.Hands) return res(); const s = document.createElement("script"); s.src = src; s.crossOrigin = "anonymous"; s.onload = res; s.onerror = () => rej(Object.assign(new Error("load"), { name: "LibLoadError" })); document.head.appendChild(s); });
    async function load(){
      if (hands) return; if (loading) return loading;
      loading = (async () => {
        await loadScript(BASE + "hands.js");
        const h = new window.Hands({ locateFile: f => BASE + f });
        h.setOptions({ maxNumHands: 2, modelComplexity: 1, minDetectionConfidence: .6, minTrackingConfidence: .55, selfieMode: false });
        h.onResults(r => onRes && onRes(r));
        await Promise.race([h.initialize(), new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error("timeout"), { name: "LibLoadError" })), 25000))]);
        hands = h;
      })().catch(e => { loading = null; throw e.name ? e : Object.assign(e, { name: "LibLoadError" }); });
      return loading;
    }
    return {
      video, get on(){ return !!stream; }, get ready(){ return !!hands; },
      async startCamera(){
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error("unsupported"), { name: "NotSupportedError" });
        if (!stream) stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
        stream.getVideoTracks().forEach(t => t.addEventListener("ended", () => onLost && onLost()));
        video.srcObject = stream; video.muted = true; video.playsInline = true;
        await video.play().catch(() => {});
        await new Promise(r => video.readyState >= 2 ? r() : video.addEventListener("loadeddata", r, { once: true }));
      },
      load, onResults(fn){ onRes = fn; },
      tick(now){ // 약 30fps로 손 인식에 프레임 전달 (영상은 메모리에서만 사용)
        if (!stream || !hands || busy || video.readyState < 2 || now - lastSend < 33) return;
        busy = true; lastSend = now;
        hands.send({ image: video }).catch(() => {}).finally(() => { busy = false; });
      },
      stopCamera(){ if (stream){ stream.getTracks().forEach(t => t.stop()); stream = null; } video.pause(); video.srcObject = null; busy = false; },
      close(){ this.stopCamera(); if (hands){ try { hands.close(); } catch (e) {} hands = null; } loading = null; },
      explain(e){
        const n = e && e.name;
        if (n === "NotAllowedError" || n === "SecurityError") return "카메라 권한이 거부되었어요. 주소창 왼쪽의 자물쇠(또는 카메라) 아이콘에서 카메라를 ‘허용’으로 바꾼 뒤 다시 시도해 주세요.";
        if (n === "NotFoundError" || n === "OverconstrainedError") return "연결된 카메라를 찾지 못했어요. 웹캠이 연결되어 있는지 확인해 주세요.";
        if (n === "NotReadableError") return "다른 앱이 카메라를 사용하고 있어요. 화상회의 앱 등을 닫고 다시 시도해 주세요.";
        if (n === "NotSupportedError") return "이 브라우저에서는 카메라를 쓸 수 없어요. 최신 Chrome · Edge · Safari에서 열어 주세요.";
        if (n === "LibLoadError") return "손 인식 프로그램(MediaPipe Hands)을 불러오지 못했어요. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.";
        if (n === "CameraLost") return "카메라 연결이 끊어졌어요. 다시 연결한 뒤 ‘다시 시도’를 눌러 주세요.";
        return "카메라를 켜지 못했어요. 다시 시도해 주세요.";
      }
    };
  })();
  let onLost = null;

  /* 카메라 영상(object-fit: cover · 거울)과 같은 좌표계: 랜드마크(0~1) → 캔버스 CSS 픽셀 */
  function toPx(p){
    const W = stage.clientWidth, H = stage.clientHeight, vw = Tracker.video.videoWidth || 1280, vh = Tracker.video.videoHeight || 720;
    const s = Math.max(W / vw, H / vh), dw = vw * s, dh = vh * s, dx = (W - dw) / 2, dy = (H - dh) / 2;
    return [W - (p.x * dw + dx), p.y * dh + dy];
  }

  /* ======================================================================
     HandInput — 손 → 찢기 엔진 (PINCH = 마우스 누름, 손 이동 = 드래그, 떼기 = 놓기)
     ====================================================================== */
  const HandInput = (() => {
    const cur = $("handCur"), stEl = $("camSt"), stTxt = $("camStTxt");
    const PINCH_ON = .3, PINCH_OFF = .45;      // 손 크기 대비 엄지-검지 거리 (시작 · 해제 임계값을 다르게 → 깜빡임 없음)
    const LOST_END = .25;                       // 손이 이만큼 안 보이면 진행 중인 찢기를 안전하게 끝냄
    const H = { active: false, seen: false, lastSeen: 0, rx: 0, ry: 0, x: 0, y: 0, ratio: 1, pinch: false, onCnt: 0, offCnt: 0, tearing: false, lost: 9, wrist: null, fx: new OneEuro(), fy: new OneEuro() };
    const P = (l, i, w, h) => [l[i].x * w, l[i].y * h];
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    function onResults(r){
      if (!H.active) return;
      const all = r.multiHandLandmarks || [];
      if (!all.length){ H.seen = false; return; }
      let lm = all[0]; // 두 손이 보이면 직전에 쓰던 손
      if (all.length > 1 && H.wrist){ let bd = 1e9; for (const l of all){ const d = Math.hypot(l[0].x - H.wrist[0], l[0].y - H.wrist[1]); if (d < bd){ bd = d; lm = l; } } }
      H.wrist = [lm[0].x, lm[0].y];
      const vw = Tracker.video.videoWidth || 1280, vh = Tracker.video.videoHeight || 720;
      const size = Math.max(dist(P(lm, 0, vw, vh), P(lm, 9, vw, vh)), dist(P(lm, 5, vw, vh), P(lm, 17, vw, vh)) * 1.25, 1);
      H.ratio = dist(P(lm, 4, vw, vh), P(lm, 8, vw, vh)) / size;
      [H.rx, H.ry] = toPx({ x: (lm[4].x + lm[8].x) / 2, y: (lm[4].y + lm[8].y) / 2 }); // 커서 = 엄지 · 검지 사이
      H.seen = true; H.lastSeen = performance.now();
      if (!H.pinch){ H.onCnt = H.ratio < PINCH_ON ? H.onCnt + 1 : 0; if (H.onCnt >= 2){ H.pinch = true; H.onCnt = 0; } }
      else { H.offCnt = H.ratio > PINCH_OFF ? H.offCnt + 1 : 0; if (H.offCnt >= 2){ H.pinch = false; H.offCnt = 0; } }
    }
    function endTear(){ if (H.tearing){ H.tearing = false; RIP.input.up(); } }
    let last = performance.now();
    function frame(now){
      requestAnimationFrame(frame);
      const dt = Math.min(.1, Math.max(.001, (now - last) / 1000)); last = now;
      if (!H.active) return;
      Tracker.tick(now);
      const fresh = H.seen && now - H.lastSeen < 200;
      if (fresh){ if (H.lost > .6){ H.fx.reset(); H.fy.reset(); } H.lost = 0; H.x = H.fx.filter(H.rx, dt); H.y = H.fy.filter(H.ry, dt); }
      else H.lost += dt;
      const W = stage.clientWidth, Hh = stage.clientHeight, x = clamp(H.x, 0, W), y = clamp(H.y, 0, Hh);
      // PINCH 상태 → 기존 엔진의 드래그와 똑같이 전달
      if (H.lost > LOST_END || !RIP.playing){ if (H.tearing) endTear(); if (H.lost > LOST_END) H.pinch = false; }
      else if (H.pinch && !H.tearing){ if (RIP.input.down(x, y)) H.tearing = true; }
      else if (H.pinch && H.tearing) RIP.input.move(x, y);
      else if (!H.pinch && H.tearing) endTear();
      else if (!H.lost) RIP.input.move(x, y); // 찢기 전: 종이 위인지 표시만
      // 커서
      const show = H.lost < .4;
      cur.classList.toggle("on", show); cur.classList.toggle("lost", H.lost > .08);
      cur.classList.toggle("pinch", H.tearing); cur.classList.toggle("over", !H.tearing && show && RIP.hit(x, y));
      cur.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
      cur.style.setProperty("--r", (3 + clamp((H.ratio - PINCH_ON) / (PINCH_OFF * 2 - PINCH_ON), 0, 1) * 14).toFixed(1) + "px"); // 손가락이 가까워질수록 바깥 링이 좁아짐
      const st = !Tracker.on ? "off" : !Tracker.ready ? "load" : fresh || H.lost < .4 ? (H.tearing ? "rip" : "on") : "wait";
      if (stEl.dataset.s !== st){ stEl.dataset.s = st; stTxt.textContent = { off: "CAMERA OFF", load: "LOADING HAND AI…", on: "HAND OK · PINCH TO RIP", rip: "RIPPING!", wait: "SHOW YOUR HAND" }[st]; }
    }
    requestAnimationFrame(frame);
    Tracker.onResults(onResults);
    return {
      start(){ Object.assign(H, { active: true, seen: false, lost: 9, pinch: false, tearing: false, onCnt: 0, offCnt: 0, wrist: null }); H.fx.reset(); H.fy.reset(); },
      stop(){ endTear(); Object.assign(H, { active: false, pinch: false, seen: false }); cur.className = "hand-cur"; },
      feed: onResults, get state(){ return { ...H, fx: undefined, fy: undefined }; }
    };
  })();

  /* ======================================================================
     모드 · 카메라 흐름 — 시작 화면 모드 선택 → (WEBCAM) 카메라 권한 → 손 인식 로드 → 게임
     ====================================================================== */
  const box = $("camBox"), msg = $("camMsg"), allow = $("camAllow"), toNormal = $("camNormal"), hint = $("hint");
  const HINT_N = hint.textContent, HINT_C = "엄지와 검지를 붙인 채(PINCH) 손을 움직이면 그 길을 따라 찢어져요";
  let mode = "normal", busy = false;
  function setMode(m){
    mode = m;
    document.querySelectorAll(".mode[data-mode]").forEach(b => b.setAttribute("aria-checked", String(b.dataset.mode === m)));
    if (m === "normal"){ Tracker.close(); } // NORMAL로 바꾸면 카메라 · MediaPipe 자원 모두 정리
  }
  document.querySelectorAll(".mode[data-mode]").forEach(b => b.addEventListener("click", () => { RipSound.unlock(); setMode(b.dataset.mode); RipSound.pick(); }));
  function fail(e){ busy = false; msg.innerHTML = `<span class="err">${Tracker.explain(e)}</span>`; allow.textContent = "다시 시도"; allow.disabled = false; toNormal.hidden = false; }
  async function go(){
    if (busy) return; busy = true; allow.disabled = true; toNormal.hidden = true;
    msg.textContent = "카메라 권한을 요청하는 중… 브라우저 창에서 ‘허용’을 눌러 주세요.";
    try { await Tracker.startCamera(); } catch (e){ Tracker.stopCamera(); return fail(e); }
    msg.textContent = "카메라 연결 완료! 손 인식 프로그램을 불러오는 중… (처음 한 번은 몇 초 걸려요)";
    try { await Tracker.load(); } catch (e){ Tracker.stopCamera(); return fail(e); }
    busy = false; box.hidden = true; enter();
  }
  function enter(){ // 전체 화면 카메라 + 큰 종이 + 손 입력
    document.body.classList.add("cam"); hint.textContent = HINT_C;
    RIP.setSource("hand"); RIP.begin(); HandInput.start();
  }
  function start(){ // START (WEBCAM 선택 시)
    if (!RIP.chosen) return;
    if (Tracker.on && Tracker.ready) return enter();
    msg.textContent = ""; allow.textContent = "카메라 켜기"; allow.disabled = false; toNormal.hidden = true; box.hidden = false; allow.focus({ preventScroll: true });
  }
  function leave(){ // 종이 선택 화면으로 돌아감: 카메라 스트림 정리 · 마우스 입력 복귀
    HandInput.stop(); Tracker.stopCamera(); document.body.classList.remove("cam"); hint.textContent = HINT_N; RIP.setSource("pointer");
  }
  allow.addEventListener("click", go);
  $("camBack").addEventListener("click", () => { box.hidden = true; Tracker.stopCamera(); });
  toNormal.addEventListener("click", () => { box.hidden = true; setMode("normal"); RIP.begin(); });
  onLost = () => { if (!document.body.classList.contains("cam")) return; HandInput.stop(); Tracker.stopCamera(); RIP.toast("카메라 연결이 끊어졌어요"); RIP.toPick(); box.hidden = false; fail({ name: "CameraLost" }); };
  document.addEventListener("visibilitychange", () => { if (document.hidden && mode === "webcam") RIP.input.up(); });
  window.addEventListener("pagehide", () => Tracker.close());
  window.RIP_CAM = { get mode(){ return mode; }, start, leave, setMode, Tracker, HandInput };
})();
