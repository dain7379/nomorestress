/* =============================================================
   CHART — 결과지 저장 (chart.html 전용 · chart.js 다음에 불러와요)
   고른 날의 분석을 '스트레스 기록지' 한 장(PNG, 폭 1080)으로 그려서 내려받아요.
   서류 양식처럼 칸을 나누고, 맨 아래 담당 캐릭터 이름 옆 (인) 자리에 결과 도장을 찍어요.
   그림은 화면을 찍는 게 아니라 기록 데이터로 새로 그려요 → 어느 브라우저에서나 같은 모양
   ============================================================= */
'use strict';
(() => {
  const W = 1080;   // 높이는 내용에 맞춰 정해져요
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

  /* 낱말 단위로 두 줄을 비슷한 길이로 나눠요 (한 줄에 들어가면 한 줄) */
  function balance(ctx, text, maxW) {
    const words = String(text).split(/\s+/);
    if (ctx.measureText(text).width <= maxW) return [text];
    let best = null;
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
      const w = Math.max(ctx.measureText(a).width, ctx.measureText(b).width);
      if (w <= maxW && (!best || w < best.w)) best = { w, lines: [a, b] };
    }
    return best ? best.lines : wrap(ctx, text, maxW);
  }
  /* 문장마다 새 줄, 긴 문장은 두 줄로 고르게 */
  const sentences = t => String(t).split(/(?<=[.!?])\s+/);

  async function draw(rec) {
    const ink = css('--ink') || '#393344', lime = css('--lime') || '#BEF05F', sub = '#5E5868';
    const LAV = css('--lav') || '#B4A5D3';
    const GAME = ['#F6BCC3', '#C2C8F7', '#ADE8F4', '#F4F2A0', '#E6DDF6'];   // 게임 목록 색 (핑크 · 라벤더 · 하늘 · 노랑)
    const cv = document.createElement('canvas'); cv.width = W; cv.height = 2400;   // 다 그린 뒤 내용 높이에 맞춰 잘라요
    const ctx = cv.getContext('2d');
    await Promise.all([document.fonts.load(`700 40px 'OkDanDan'`), document.fonts.load(`700 40px 'Pretendard Variable'`)]).catch(() => {});
    const st = STRESS_TYPES[rec.stype], lv = riskLevel(rec.score), d = keyToDate(rec.date);
    const ch = CHARACTERS[st.char];
    const name = (typeof window.getNickname === 'function' && window.getNickname()) || USER.name;
    const stamp = await loadImg(`assets/images/stamps/${rec.stype}.webp`).catch(() => null);
    const folder = { punchy: 'punchy', cozy: 'cozy', dopi: 'dopi', holly: 'molly' }[st.char];
    const photo = await loadImg(`assets/images/profile/${folder}.webp`).catch(() => null);
    const logo = await loadImg('assets/images/home/logo.webp').catch(() => null);
    const TINT = { punchy: ['#F9D6DC', '#F2AEBB'], cozy: ['#E6DDF6', '#C9B8EC'], dopi: ['#F1F8C4', '#D9EC8C'], holly: ['#DAE7F8', '#A6C6EC'] }[st.char];
    const T = (t, x, y, font, color = ink, align = 'left') => { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(t, x, y); ctx.textAlign = 'left'; };
    const hline = (y, w = 1.5, x0 = X0, x1 = X1) => { ctx.fillStyle = ink; ctx.fillRect(x0, y, x1 - x0, w); };
    const PAD = 34;                                // 칸 안쪽 여백 (위 · 아래 · 왼쪽 모두)
    const C0 = X0 + LAB + PAD, CW = X1 - PAD - C0;
    const row = (y, h, label) => {
      ctx.fillStyle = LABBG; ctx.fillRect(X0, y, LAB, h);
      ctx.fillStyle = ink; ctx.fillRect(X0 + LAB, y, 1.5, h);
      T(label, X0 + LAB / 2, y + h / 2 + 9, `700 25px ${PRE}`, ink, 'center');
      hline(y + h);
    };

    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, cv.height);

    // ── 머리: 왼쪽 로고 · 오른쪽 제목과 날짜 (둘 다 아랫선을 맞춤)
    const TOP = 64, LOGO_W = 300, logoH = logo ? LOGO_W * logo.height / logo.width : 120;
    const headBase = TOP + logoH;                  // 로고 아래끝 = 날짜 글자 아래끝
    if (logo) ctx.drawImage(logo, X0 - 6, TOP, LOGO_W, logoH);
    T('스트레스 기록지', X1, headBase - 40, `700 58px ${OK}`, ink, 'right');
    T(`${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${DOW_KO[d.getDay()]}요일 · No.${rec.date.replace(/-/g, '')}`, X1, headBase - 4, `500 19px ${PRE}`, sub, 'right');

    // ── 양식
    let y = headBase + 32;
    ctx.fillStyle = ink; ctx.fillRect(X0, y, X1 - X0, 4); y += 4;
    const PW = 212, photoTop = y, half = (X1 - X0 - PW) / 2;
    // 이름 · 담당 캐릭터
    const NH = 80;
    ctx.fillStyle = LABBG; ctx.fillRect(X0, y, LAB, NH); ctx.fillRect(X0 + half, y, LAB, NH);
    ctx.fillStyle = ink; ctx.fillRect(X0 + LAB, y, 1.5, NH); ctx.fillRect(X0 + half, y, 1.5, NH); ctx.fillRect(X0 + half + LAB, y, 1.5, NH);
    T('이름', X0 + LAB / 2, y + NH / 2 + 9, `700 25px ${PRE}`, ink, 'center');
    T(name, X0 + LAB + PAD, y + NH / 2 + 11, `700 30px ${PRE}`);
    T('담당 캐릭터', X0 + half + LAB / 2, y + NH / 2 + 9, `700 25px ${PRE}`, ink, 'center');
    T(ch.name, X0 + half + LAB + PAD, y + NH / 2 + 11, `700 30px ${PRE}`);
    hline(y + NH); y += NH;

    // 유형 (설명은 두 줄로 고르게)
    ctx.font = `500 25px ${PRE}`;
    const tLines = balance(ctx, st.desc, CW - PW);
    const TH = PAD + 52 + 18 + tLines.length * 36 + PAD - 8;
    row(y, TH, '유형');
    T(st.ko, C0, y + PAD + 46, `700 50px ${OK}`, st.color);
    tLines.forEach((t, i) => T(t, C0, y + PAD + 52 + 18 + 24 + i * 36, `500 25px ${PRE}`));
    y += TH;
    // 증명사진 (이름 · 유형 두 줄 높이)
    {
      const px = X1 - PW, ph = y - photoTop;
      const g = ctx.createRadialGradient(px + PW / 2, photoTop + ph * .55, 10, px + PW / 2, photoTop + ph * .55, PW * .9);
      g.addColorStop(0, '#FFFFFF'); g.addColorStop(.45, TINT[0]); g.addColorStop(1, TINT[1]);
      ctx.fillStyle = g; ctx.fillRect(px, photoTop, PW, ph);
      if (photo) {
        const f = { punchy: [1.3, .44, .04], cozy: [1.85, .5, .04], dopi: [1.05, .52, .03], holly: [1.15, .5, .03] }[st.char];   // [확대, 가로 가운데, 머리 끝 위치] 얼굴 크게 · 머리는 안 잘리게
        const iw = PW * f[0], ih = photo.height * iw / photo.width;
        ctx.save(); ctx.beginPath(); ctx.rect(px, photoTop, PW, ph); ctx.clip();
        ctx.drawImage(photo, px + PW / 2 - f[1] * iw, photoTop + ph * f[2], iw, ih); ctx.restore();
      }
      ctx.fillStyle = ink; ctx.fillRect(px, photoTop, 1.5, ph);
      hline(y);
    }

    // 스트레스 지수 : 큰 숫자 · 2×2 체크 · 설명(문장마다 한 줄)
    ctx.font = `500 24px ${PRE}`;
    const lvLines = sentences(lv.desc).flatMap(t => balance(ctx, t, CW));
    const SH = PAD + 120 + 22 + lvLines.length * 34 + PAD - 6;
    row(y, SH, '스트레스 지수');
    ctx.font = `700 128px ${OK}`; const nw = ctx.measureText(fmt(rec.score)).width;
    T(fmt(rec.score), C0, y + PAD + 110, `700 128px ${OK}`);
    T('/ 10', C0 + nw + 16, y + PAD + 110, `700 34px ${OK}`, sub);
    const steps = ['낮음', '보통', '높음', '매우 높음'], cur = RISK_LEVELS.indexOf(lv);
    steps.forEach((t, i) => {
      const cx = C0 + 340 + (i % 2) * 220, by = y + PAD + 16 + Math.floor(i / 2) * 52;
      ctx.lineWidth = 2.5; ctx.strokeStyle = ink;
      if (i === cur) { ctx.fillStyle = lime; ctx.fillRect(cx, by, 30, 30); }
      ctx.strokeRect(cx, by, 30, 30);
      if (i === cur) { ctx.beginPath(); ctx.moveTo(cx + 6, by + 15); ctx.lineTo(cx + 13, by + 23); ctx.lineTo(cx + 25, by + 7); ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); }
      T(t, cx + 44, by + 25, `${i === cur ? 800 : 500} 26px ${PRE}`, i === cur ? ink : sub);
    });
    lvLines.forEach((t, i) => T(t, C0, y + PAD + 120 + 22 + 20 + i * 34, `500 24px ${PRE}`, sub));
    y += SH;

    // 원인 : 칸 자체를 비율대로 나눠 우리 색으로 칠해요 (큰 순서: 남색 · 연보라 · 라임 · 그 외는 빗금)
    // 원인이 4가지 이상이면 큰 3개만 남기고 나머지는 '그 외'로 묶어요
    const RH = 140;
    row(y, RH, '원인');
    {
      let areas = Object.entries(rec.types).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([k, v]) => [TYPE_INFO[k].label, v]);
      if (areas.length >= 4) areas = [...areas.slice(0, 3), ['그 외', areas.slice(3).reduce((t, [, v]) => t + v, 0)]];
      const FILL = ['#3A3345', '#ACA0CC', '#BDF162'], TXT = ['#FFFFFF', ink, ink];
      const total = areas.reduce((t, [, v]) => t + v, 0) || 1;
      const ax0 = X0 + LAB + 1.5, aw = X1 - ax0;
      let ax = ax0;
      areas.forEach(([label, v], i) => {
        const w = i === areas.length - 1 ? ax0 + aw - ax : Math.round(aw * v / total);
        const etc = label === '그 외';
        ctx.save(); ctx.beginPath(); ctx.rect(ax, y, w, RH); ctx.clip();
        if (etc) {                                   // 그 외: 종이색 + 빗금
          ctx.fillStyle = PAPER; ctx.fillRect(ax, y, w, RH);
          ctx.strokeStyle = 'rgba(58,51,69,.28)'; ctx.lineWidth = 2;
          for (let k = -RH; k < w; k += 14) { ctx.beginPath(); ctx.moveTo(ax + k, y + RH); ctx.lineTo(ax + k + RH, y); ctx.stroke(); }
        } else { ctx.fillStyle = FILL[i]; ctx.fillRect(ax, y, w, RH); }
        if (i) { ctx.fillStyle = ink; ctx.fillRect(ax, y, 1.5, RH); }
        const color = etc ? ink : TXT[i];
        const lx = ax + (w >= 150 ? 26 : w / 2), al = w >= 150 ? 'left' : 'center';
        if (w >= 110) {                              // 이름이 칸보다 길면 글씨를 줄여서 칸 안에 (최소 17px)
          let fs = w >= 150 ? 26 : 20;
          ctx.font = `${i ? 700 : 800} ${fs}px ${PRE}`;
          while (fs > 17 && ctx.measureText(label).width > w - 44) { fs--; ctx.font = `${i ? 700 : 800} ${fs}px ${PRE}`; }
          T(label, lx, y + 58, `${i ? 700 : 800} ${fs}px ${PRE}`, color, al);
        }
        T(`${v}%`, lx, y + (w >= 110 ? 106 : 82), `700 ${w >= 150 ? 40 : 28}px ${OK}`, color, al);
        ctx.restore();
        ax += w;
      });
      hline(y + RH);
    }
    y += RH;

    // 해소 : 숫자 뒤에 원 (점수만큼 크기 차이)
    const BH = 216;
    row(y, BH, '해소');
    {
      const cy = y + 92, rOf = v => 22 + 42 * Math.min(1, v / SCORE_MAX);   // 점수가 클수록 큰 원
      const rb = rOf(rec.before), ra = rOf(rec.after);
      const bx = C0 + 66, axx = bx + rb + 104 + ra;
      ctx.fillStyle = LAV; ctx.beginPath(); ctx.arc(bx, cy, rb, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = lime; ctx.beginPath(); ctx.arc(axx, cy, ra, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = ink;
      ctx.beginPath(); ctx.arc(bx, cy, rb, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(axx, cy, ra, 0, Math.PI * 2); ctx.stroke();
      T(fmt(rec.before), bx, cy + 17, `700 46px ${OK}`, ink, 'center');
      T(fmt(rec.after), axx, cy + 17, `700 46px ${OK}`, ink, 'center');
      const m0 = bx + rb + 22, m1 = axx - ra - 22;    // 화살표
      ctx.strokeStyle = ink; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(m0, cy); ctx.lineTo(m1, cy); ctx.moveTo(m1 - 13, cy - 13); ctx.lineTo(m1, cy); ctx.lineTo(m1 - 13, cy + 13); ctx.stroke();
      const ly = cy + rOf(SCORE_MAX) + 34;           // 원 아래 이름 (가장 큰 원 기준으로 줄 맞춤)
      T('해소 전', bx, ly, `600 20px ${PRE}`, sub, 'center');
      T('해소 후', axx, ly, `600 20px ${PRE}`, sub, 'center');
      const drop = rec.before - rec.after, pct = rec.before ? Math.round(drop / rec.before * 100) : 0;
      const best = METHOD_ORDER.slice().sort((a, b) => rec.methods[b] - rec.methods[a])[0];
      // 오른쪽 글: 원이 가장 클 때의 오른쪽 끝(C0+428) 뒤 고정 위치, 두 줄 묶음의 가운데 = 원의 가운데
      const tx = C0 + 404;   // 원 묶음(가장 클 때 C0+360) 뒤 · 오른쪽 여백도 넉넉하게
      ctx.fillStyle = '#E4E2E8'; ctx.fillRect(tx - 32, cy - 52, 1.5, 104);   // 얇은 구분선
      T(`${fmt(drop)}점 줄었어요 (${pct}%)`, tx, cy - 8, `800 28px ${PRE}`);
      T(rec.methods[best] > 0 ? `잘 맞은 방법 · ${METHOD_INFO[best].ko}` : `추천 방식 · ${st.release}`, tx, cy + 32, `500 23px ${PRE}`, sub);
    }
    y += BH;

    // 한 일
    const acts = rec.activities.slice().sort((a, b) => b.effect - a.effect).slice(0, 3).sort((a, b) => a.time.localeCompare(b.time));
    const AH = PAD * 2 + Math.max(1, acts.length) * 50 - 14;
    row(y, AH, '한 일');
    if (!acts.length) T('아직 해소 활동 기록이 없어요.', C0, y + PAD + 26, `500 26px ${PRE}`, sub);
    acts.forEach((a, i) => {
      const yy = y + PAD + 26 + i * 50, info = ACTIVITY_INFO[a.id] || { name: a.id };
      T(a.time, C0, yy, `700 24px ${OK}`, sub);
      T(info.name, C0 + 110, yy, `600 27px ${PRE}`);
      T(`−${fmt(a.effect)}`, X1 - PAD, yy, `700 26px ${OK}`, ink, 'right');
    });
    y += AH;

    // 다음엔
    const topType = Object.entries(rec.types).sort((a, b) => b[1] - a[1])[0][0];
    const sol = (SOLUTIONS[topType] || [])[0];
    const XH = PAD * 2 + 30 + (sol ? 40 : 0);
    row(y, XH, '다음엔');
    T(sol ? sol.title : `${st.release} 방식으로 풀어 보기`, C0, y + PAD + 26, `700 30px ${PRE}`);
    if (sol) T(`${sol.time} · ${TYPE_INFO[topType].label}`, C0, y + PAD + 26 + 40, `500 23px ${PRE}`, sub);
    y += XH;
    ctx.fillStyle = ink; ctx.fillRect(X0, y - 1.5, X1 - X0, 4);

    // ── 맺음: 아래 기준선 = 도장 아래끝 = SUNPLEWE 글자 아래끝
    //    '위와 같이 기록합니다' 묶음은 양식 아랫선 ~ 기준선 사이 가운데
    const now = new Date(), formEnd = y, baseLine = formEnd + 250;
    const mid = (formEnd + baseLine) / 2;
    T('위와 같이 기록합니다.', W / 2, mid - 6, `600 28px ${PRE}`, ink, 'center');
    T(`${now.getFullYear()}년 ${now.getMonth() + 1}월 ${now.getDate()}일`, W / 2, mid + 34, `500 23px ${PRE}`, sub, 'center');
    const SR = 84, scy = baseLine - SR;            // 도장 가운데
    const sy = scy + 12;                           // 서명 글자 아래끝 (도장 가운데 높이)
    T('SUNPLEWE', X0, baseLine, `700 22px ${OK}`, sub);
    T('(인)', X1 - 56, sy, `600 26px ${PRE}`, sub, 'right');
    ctx.font = `700 36px ${OK}`; const nmW = ctx.measureText(ch.name).width;
    T(ch.name, X1 - 170, sy, `700 36px ${OK}`, ink, 'right');
    T('담당', X1 - 170 - nmW - 18, sy, `600 26px ${PRE}`, sub, 'right');
    if (stamp) {
      ctx.save(); ctx.translate(X1 - 78, scy); ctx.rotate(-12 * Math.PI / 180); ctx.globalAlpha = .88;
      ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(stamp, -SR, -SR, SR * 2, SR * 2); ctx.restore();
    }
    // 내용 높이에 맞춰 자르기 (아래 여백 = 위 여백과 같게)
    const Hn = Math.round(baseLine + TOP);   // 아래 여백 = 위 여백
    const out = document.createElement('canvas'); out.width = W; out.height = Hn;
    out.getContext('2d').drawImage(cv, 0, 0);
    return out;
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
