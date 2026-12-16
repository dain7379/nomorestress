/* =============================================================
   CHART — 결과지 저장 (chart.html 전용 · chart.js 다음에 불러와요)
   고른 날의 분석을 '스트레스 기록지' 한 장(PNG, 1080×1716)으로 그려서 내려받아요.
   서류 양식처럼 칸을 나누고, 맨 아래 담당 캐릭터 이름 옆 (인) 자리에 결과 도장을 찍어요.
   그림은 화면을 찍는 게 아니라 기록 데이터로 새로 그려요 → 어느 브라우저에서나 같은 모양
   ============================================================= */
'use strict';
(() => {
  const W = 1080, H = 1716;
  const X0 = 56, X1 = W - 56;                     // 양식 테두리 좌우
  const LAB = 196;                                // 왼쪽 항목 칸 폭
  const PAPER = '#FBFAF6', LABBG = '#F0EEE7';
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const OK = "'OkDanDan','Pretendard Variable',Pretendard,sans-serif";
  const PRE = "'Pretendard Variable',Pretendard,'Apple SD Gothic Neo','Noto Sans KR',sans-serif";
  const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

  function wrap(ctx, text, maxW) {               // 낱말 단위 줄바꿈
    const out = []; let line = '';
    String(text).split(/\s+/).forEach(w => {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
    });
    if (line) out.push(line);
    return out;
  }

  async function draw(rec) {
    const ink = css('--ink') || '#393344', lime = css('--lime') || '#BEF05F', sub = '#5E5868';
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    await Promise.all([document.fonts.load(`700 40px 'OkDanDan'`), document.fonts.load(`700 40px 'Pretendard Variable'`)]).catch(() => {});
    const st = STRESS_TYPES[rec.stype], lv = riskLevel(rec.score), d = keyToDate(rec.date);
    const ch = CHARACTERS[st.char];
    const name = (typeof window.getNickname === 'function' && window.getNickname()) || USER.name;
    const stamp = await loadImg(`assets/images/stamps/${rec.stype}.webp`).catch(() => null);
    // 증명사진 칸: 캐릭터 프로필 그림
    const folder = { punchy: 'punchy', cozy: 'cozy', dopi: 'dopi', holly: 'molly' }[st.char];
    const photo = await loadImg(`assets/images/profile/${folder}.webp`).catch(() => null);   // 프로필 카드와 같은 2D 그림
    const logo = await loadImg('assets/images/home/logo.webp').catch(() => null);
    const TINT = { punchy: ['#F9D6DC', '#F2AEBB'], cozy: ['#E6DDF6', '#C9B8EC'], dopi: ['#F1F8C4', '#D9EC8C'], holly: ['#DAE7F8', '#A6C6EC'] }[st.char];
    const T = (t, x, y, font, color = ink, align = 'left') => { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(t, x, y); ctx.textAlign = 'left'; };
    const hline = (y, w = 1.5) => { ctx.fillStyle = ink; ctx.fillRect(X0, y, X1 - X0, w); };
    const row = (y, h, label) => {              // 항목 칸 (왼쪽 회색 칸 + 세로선)
      ctx.fillStyle = LABBG; ctx.fillRect(X0, y, LAB, h);
      ctx.fillStyle = ink; ctx.fillRect(X0 + LAB, y, 1.5, h);
      T(label, X0 + LAB / 2, y + h / 2 + 9, `700 25px ${PRE}`, ink, 'center');
      hline(y + h);
    };
    const C0 = X0 + LAB + 36, CW = X1 - 36 - C0;  // 내용 칸

    // 종이
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);

    // 머리: 왼쪽 로고 / 오른쪽 제목 · 번호 · 날짜
    if (logo) { const lw = 300, lh = lw * logo.height / logo.width; ctx.drawImage(logo, X0 - 6, 214 - lh - 6, lw, lh); }
    else T('NO MORE STRESS', X0, 190, `700 44px ${OK}`);
    T(`No. ${rec.date.replace(/-/g, '')}`, X1, 84, `700 22px ${OK}`, sub, 'right');
    T('스트레스 기록지', X1, 158, `700 60px ${OK}`, ink, 'right');
    T(`${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${DOW_KO[d.getDay()]}요일`, X1, 204, `600 26px ${PRE}`, sub, 'right');

    // 양식 시작
    let y = 236;
    ctx.fillStyle = ink; ctx.fillRect(X0, y, X1 - X0, 4);       // 굵은 윗선
    y += 4;
    // 이름 · 담당
    const photoTop = y, PW = 212;                 // 오른쪽 증명사진 칸 (이름 · 유형 두 줄 높이)
    const half = (X1 - X0 - PW) / 2;
    ctx.fillStyle = LABBG; ctx.fillRect(X0, y, LAB, 76); ctx.fillRect(X0 + half, y, LAB, 76);
    ctx.fillStyle = ink; ctx.fillRect(X0 + LAB, y, 1.5, 76); ctx.fillRect(X0 + half, y, 1.5, 76); ctx.fillRect(X0 + half + LAB, y, 1.5, 76);
    T('이름', X0 + LAB / 2, y + 47, `700 25px ${PRE}`, ink, 'center');
    T(`${name}`, X0 + LAB + 32, y + 49, `700 30px ${PRE}`);
    T('담당 캐릭터', X0 + half + LAB / 2, y + 47, `700 25px ${PRE}`, ink, 'center');
    T(`${ch.name}`, X0 + half + LAB + 32, y + 49, `700 30px ${PRE}`);
    hline(y + 76); y += 76;

    // 유형
    row(y, 176, '유형');
    T(st.ko, C0, y + 72, `700 50px ${OK}`, st.color);
    ctx.font = `500 25px ${PRE}`; ctx.fillStyle = ink;
    wrap(ctx, st.desc, CW - PW).slice(0, 2).forEach((t, i) => ctx.fillText(t, C0, y + 116 + i * 34));
    y += 176;
    // 증명사진 칸 그리기
    {
      const px = X1 - PW, ph = y - photoTop;
      const g = ctx.createRadialGradient(px + PW / 2, photoTop + ph * .55, 10, px + PW / 2, photoTop + ph * .55, PW * .9);
      g.addColorStop(0, '#FFFFFF'); g.addColorStop(.45, TINT[0]); g.addColorStop(1, TINT[1]);
      ctx.fillStyle = g; ctx.fillRect(px, photoTop, PW, ph);
      if (photo) {                              // 증명사진처럼 얼굴 중심 확대 (화면 프로필 카드와 같은 값)
        const f = { punchy: [1.25, .43, .4], cozy: [1.25, .5, .38], dopi: [1, .52, .29], holly: [1.12, .5, .35] }[st.char];
        const iw = PW * f[0], ih = photo.height * iw / photo.width;
        ctx.save(); ctx.beginPath(); ctx.rect(px, photoTop, PW, ph); ctx.clip();
        ctx.drawImage(photo, px + PW / 2 - f[1] * iw, photoTop + ph / 2 - f[2] * ih, iw, ih); ctx.restore();
      }
      ctx.fillStyle = ink; ctx.fillRect(px, photoTop, 1.5, ph);
      hline(y);
    }

    // 지수 : 큰 숫자 + 네모 체크
    row(y, 224, '스트레스 지수');
    ctx.font = `700 104px ${OK}`; const nw = ctx.measureText(fmt(rec.score)).width;
    T(fmt(rec.score), C0, y + 124, `700 104px ${OK}`);
    T('/ 10', C0 + nw + 14, y + 124, `700 34px ${OK}`, sub);
    const steps = ['낮음', '보통', '높음', '매우 높음'], cur = RISK_LEVELS.indexOf(lv);
    steps.forEach((t, i) => {                  // 2 × 2 네모 체크
      const cx = C0 + 320 + (i % 2) * 220, by = y + 40 + Math.floor(i / 2) * 50;
      ctx.lineWidth = 2.5; ctx.strokeStyle = ink;
      if (i === cur) { ctx.fillStyle = lime; ctx.fillRect(cx, by, 30, 30); }
      ctx.strokeRect(cx, by, 30, 30);
      if (i === cur) {                         // 체크 표시
        ctx.beginPath(); ctx.moveTo(cx + 6, by + 15); ctx.lineTo(cx + 13, by + 23); ctx.lineTo(cx + 25, by + 7);
        ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
      }
      T(t, cx + 44, by + 25, `${i === cur ? 800 : 500} 26px ${PRE}`, i === cur ? ink : sub);
    });
    ctx.font = `500 24px ${PRE}`; ctx.fillStyle = sub;
    wrap(ctx, lv.desc, CW).slice(0, 2).forEach((t, i) => ctx.fillText(t, C0, y + 172 + i * 32));
    y += 224;

    // 원인 : 영역 3개를 가로로
    row(y, 150, '원인');
    const areas = Object.entries(rec.types).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const colW = CW / 3;
    areas.forEach(([k, v], i) => {
      const ax = C0 + i * colW;
      T(TYPE_INFO[k].label, ax, y + 62, `${i ? 600 : 800} 28px ${PRE}`);
      T(`${v}%`, ax, y + 112, `700 40px ${OK}`, i ? sub : ink);
      if (i === 0) { ctx.fillStyle = lime; ctx.fillRect(ax, y + 122, Math.min(colW - 40, 120), 8); }
    });
    y += 150;

    // 해소
    row(y, 170, '해소');
    ctx.font = `700 72px ${OK}`; const bw = ctx.measureText(fmt(rec.before)).width;
    T(fmt(rec.before), C0, y + 100, `700 72px ${OK}`, sub);
    ctx.strokeStyle = ink; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const ax0 = C0 + bw + 24;
    ctx.beginPath(); ctx.moveTo(ax0, y + 74); ctx.lineTo(ax0 + 52, y + 74); ctx.moveTo(ax0 + 36, y + 58); ctx.lineTo(ax0 + 52, y + 74); ctx.lineTo(ax0 + 36, y + 90); ctx.stroke();
    T(fmt(rec.after), ax0 + 76, y + 100, `700 72px ${OK}`);
    const drop = rec.before - rec.after, pct = rec.before ? Math.round(drop / rec.before * 100) : 0;
    T(`${fmt(drop)}점 줄었어요 (${pct}%)`, C0 + 400, y + 78, `800 30px ${PRE}`);
    const best = METHOD_ORDER.slice().sort((a, b) => rec.methods[b] - rec.methods[a])[0];
    T(rec.methods[best] > 0 ? `잘 맞은 방법 · ${METHOD_INFO[best].ko}` : `추천 방식 · ${METHOD_INFO[st.release] ? METHOD_INFO[st.release].ko : st.release}`, C0 + 400, y + 120, `500 25px ${PRE}`, sub);
    y += 170;

    // 한 일
    const acts = rec.activities.slice().sort((a, b) => b.effect - a.effect).slice(0, 3).sort((a, b) => a.time.localeCompare(b.time));
    const actH = Math.max(110, 40 + acts.length * 52);
    row(y, actH, '한 일');
    if (!acts.length) T('아직 해소 활동 기록이 없어요.', C0, y + 64, `500 26px ${PRE}`, sub);
    acts.forEach((a, i) => {
      const yy = y + 58 + i * 52, info = ACTIVITY_INFO[a.id] || { name: a.id };
      T(a.time, C0, yy, `700 24px ${OK}`, sub);
      T(info.name, C0 + 110, yy, `600 27px ${PRE}`);
      T(`−${fmt(a.effect)}`, X1 - 36, yy, `700 26px ${OK}`, ink, 'right');
    });
    y += actH;

    // 다음엔
    const topType = Object.entries(rec.types).sort((a, b) => b[1] - a[1])[0][0];
    const sol = (SOLUTIONS[topType] || [])[0];
    row(y, 120, '다음엔');
    ctx.font = `700 30px ${PRE}`;
    const solText = sol ? sol.title : `${st.release} 방식으로 풀어 보기`;
    T(solText, C0, y + 58, `700 30px ${PRE}`);
    if (sol) T(`${sol.time} · ${TYPE_INFO[topType].label}`, C0, y + 96, `500 23px ${PRE}`, sub);
    y += 120;
    ctx.fillStyle = ink; ctx.fillRect(X0, y - 1.5, X1 - X0, 4);  // 굵은 아랫선

    // 맺음: 위와 같이 기록합니다. + 담당 캐릭터 (인) 도장
    const now = new Date();
    T('위와 같이 기록합니다.', W / 2, y + 86, `600 28px ${PRE}`, ink, 'center');
    T(`${now.getFullYear()}년 ${now.getMonth() + 1}월 ${now.getDate()}일`, W / 2, y + 130, `500 24px ${PRE}`, sub, 'center');
    const sy = y + 214;
    T('담당', X1 - 330, sy, `600 26px ${PRE}`, sub);
    T(ch.name, X1 - 262, sy, `700 36px ${OK}`);
    T('(인)', X1 - 40, sy, `600 26px ${PRE}`, sub, 'right');
    if (stamp) {
      ctx.save(); ctx.translate(X1 - 74, sy - 12); ctx.rotate(-12 * Math.PI / 180); ctx.globalAlpha = .88;
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(stamp, -92, -92, 184, 184); ctx.restore();
    }
    T('SUNPLEWE', X0, sy, `700 22px ${OK}`, sub);
    return cv;
  }

  async function save() {
    const key = state.selected, rec = DataService.getRecord(key);
    if (!rec) return;
    const btn = $('#saveSheet'); btn.disabled = true; btn.classList.add('is-busy');
    try {
      const cv = await draw(rec);
      const blob = await new Promise(ok => cv.toBlob(ok, 'image/png'));
      const fileName = `NO MORE STRESS 기록지 ${key}.png`;
      // 휴대폰: 공유 시트(사진 저장)가 있으면 그걸로, 아니면 내려받기
      const file = typeof File === 'function' ? new File([blob], fileName, { type: 'image/png' }) : null;
      if (file && navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer:coarse)').matches) {
        await navigator.share({ files: [file], title: 'NO MORE STRESS 기록지' }).catch(() => {});
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = fileName;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }
    } finally { btn.disabled = false; btn.classList.remove('is-busy'); }
  }
  $('#saveSheet').addEventListener('click', save);
  window.NMS_SHEET = { draw };   // 테스트용
})();
