/* =============================================================
   CHART — 결과지 저장 (chart.html 전용 · chart.js 다음에 불러와요)
   고른 날의 분석을 한 장짜리 결과지 그림(PNG, 1080×1660)으로 그려서 내려받아요.
   그림은 화면을 찍는 게 아니라 기록 데이터로 새로 그려요 → 어느 브라우저에서나 같은 모양
   ============================================================= */
'use strict';
(() => {
  const W = 1080, H = 1660, M = 56;              // 크기 · 바깥 여백
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const C = () => ({
    ink: css('--ink') || '#393344', bg: css('--bg') || '#F3F1E9', lime: css('--lime') || '#BEF05F',
    lavD: css('--lav-d') || '#A99ECF', lavL: css('--lav-l') || '#C9C0DA', muted: css('--muted') || '#8B8693',
    lv: ['--lv-low', '--lv-mod', '--lv-high', '--lv-vhigh'].map(css)
  });
  const OK = "'OkDanDan','Pretendard Variable',Pretendard,sans-serif";
  const PRE = "'Pretendard Variable',Pretendard,'Apple SD Gothic Neo','Noto Sans KR',sans-serif";
  const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

  function rrect(x, y, w, h, r, ctx) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  /* 한국어 줄바꿈: 낱말 단위로 maxW 안에 맞춰요 */
  function wrap(ctx, text, maxW) {
    const out = []; let line = '';
    String(text).split(/\s+/).forEach(w => {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
    });
    if (line) out.push(line);
    return out;
  }
  function label(ctx, t, x, y, c) {          // 작은 소제목
    ctx.font = `700 22px ${PRE}`; ctx.fillStyle = c.muted; ctx.textBaseline = 'alphabetic'; ctx.fillText(t, x, y);
  }

  async function draw(rec) {
    const c = C(), cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    await Promise.all([document.fonts.load(`700 40px 'OkDanDan'`), document.fonts.load(`700 40px 'Pretendard Variable'`)]).catch(() => {});
    const st = STRESS_TYPES[rec.stype], lv = riskLevel(rec.score), d = keyToDate(rec.date);
    const name = (typeof window.getNickname === 'function' && window.getNickname()) || USER.name;
    const stamp = await loadImg(`assets/images/stamps/${rec.stype}.webp`).catch(() => null);

    // 바탕 · 카드
    ctx.fillStyle = c.bg; ctx.fillRect(0, 0, W, H);
    rrect(M, M, W - M * 2, H - M * 2, 36, ctx); ctx.fillStyle = '#FFFFFF'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = c.ink; ctx.stroke();
    const L = M + 64, R = W - M - 64, CW = R - L;

    // 머리: 로고 · 날짜
    ctx.fillStyle = c.ink; ctx.textBaseline = 'alphabetic';
    ctx.font = `700 26px ${OK}`; ctx.fillText('NO MORE STRESS', L, M + 84);
    ctx.textAlign = 'right'; ctx.font = `700 26px ${OK}`;
    ctx.fillText(`${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} ${DOW_EN[d.getDay()]}`, R, M + 84);
    ctx.textAlign = 'left';
    ctx.fillRect(L, M + 112, CW, 2);

    // 제목 + 도장
    ctx.font = `700 76px ${OK}`; ctx.fillText('스트레스 결과지', L, M + 220);
    ctx.font = `600 28px ${PRE}`; ctx.fillStyle = c.muted; ctx.fillText(`${name}님의 ${d.getMonth() + 1}월 ${d.getDate()}일 기록`, L, M + 272);
    if (stamp) {
      ctx.save(); ctx.translate(R - 110, M + 222); ctx.rotate(-10 * Math.PI / 180); ctx.globalAlpha = .92;
      ctx.drawImage(stamp, -112, -112, 224, 224); ctx.restore();
    }

    // 01 유형 · 점수
    let y = M + 370;
    label(ctx, '나의 스트레스 유형', L, y, c);
    ctx.font = `700 64px ${OK}`; ctx.fillStyle = st.color; ctx.fillText(st.ko, L, y + 76);
    ctx.font = `500 26px ${PRE}`; ctx.fillStyle = c.ink;
    wrap(ctx, st.desc, CW * .55).forEach((t, i) => ctx.fillText(t, L, y + 124 + i * 38));
    // 점수 (오른쪽)
    ctx.textAlign = 'right'; label(ctx, '스트레스 지수', R, y, c); ctx.fillStyle = c.ink;
    ctx.font = `700 120px ${OK}`; const sw = ctx.measureText(fmt(rec.score)).width;
    ctx.font = `700 40px ${OK}`; ctx.fillText('/ 10', R, y + 128); const tw = ctx.measureText('/ 10').width;
    ctx.font = `700 120px ${OK}`; ctx.fillText(fmt(rec.score), R - tw - 14, y + 128);
    ctx.textAlign = 'left';
    // 위험 단계 막대
    y += 210;
    const segs = [30, 30, 20, 20], lvIdx = RISK_LEVELS.indexOf(lv); let x = L;
    rrect(L, y, CW, 26, 13, ctx); ctx.save(); ctx.clip();
    segs.forEach((p, i) => { const w = CW * p / 100; ctx.fillStyle = i === lvIdx ? c.lv[i] : '#F1F0F3'; ctx.fillRect(x, y, w, 26); if (i) { ctx.fillStyle = c.ink; ctx.fillRect(x, y, 1.5, 26); } x += w; });
    ctx.restore(); rrect(L, y, CW, 26, 13, ctx); ctx.lineWidth = 2; ctx.strokeStyle = c.ink; ctx.stroke();
    const mx = L + CW * rec.score / SCORE_MAX;
    ctx.fillStyle = c.ink; ctx.beginPath(); ctx.moveTo(mx - 11, y - 22); ctx.lineTo(mx + 11, y - 22); ctx.lineTo(mx, y - 6); ctx.fill();
    ctx.font = `700 20px ${OK}`; x = L;
    ['LOW', 'MODERATE', 'HIGH', 'VERY HIGH'].forEach((t, i) => { ctx.fillStyle = i === lvIdx ? c.ink : c.muted; ctx.fillText(t, x, y + 58); x += CW * segs[i] / 100; });
    ctx.font = `600 26px ${PRE}`; ctx.fillStyle = c.ink;
    wrap(ctx, `${lv.ko} 단계 · ${lv.desc}`, CW).forEach((t, i) => ctx.fillText(t, L, y + 108 + i * 38));

    // 02 영역 (왼쪽) · 해소 (오른쪽)
    y += 200;
    ctx.fillStyle = c.ink; ctx.fillRect(L, y, CW, 2);
    y += 64;
    const half = (CW - 64) / 2, R2 = L + half + 64;
    label(ctx, '스트레스를 받은 영역', L, y, c);
    const areas = Object.entries(rec.types).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const amax = areas[0] ? areas[0][1] : 1;
    areas.forEach(([k, v], i) => {
      const yy = y + 52 + i * 84;
      ctx.font = `700 28px ${PRE}`; ctx.fillStyle = c.ink; ctx.fillText(TYPE_INFO[k].label, L, yy);
      ctx.textAlign = 'right'; ctx.font = `700 28px ${OK}`; ctx.fillText(`${v}%`, L + half, yy); ctx.textAlign = 'left';
      rrect(L, yy + 16, half, 18, 9, ctx); ctx.fillStyle = '#F1F0F3'; ctx.fill();
      rrect(L, yy + 16, Math.max(18, half * v / amax), 18, 9, ctx); ctx.fillStyle = [c.ink, c.lavD, c.lime][i]; ctx.fill();
    });
    label(ctx, '해소 전 → 후', R2, y, c);
    ctx.font = `700 72px ${OK}`; ctx.fillStyle = c.muted; ctx.fillText(fmt(rec.before), R2, y + 96);
    let bx = R2 + ctx.measureText(fmt(rec.before)).width + 22;
    ctx.strokeStyle = c.ink; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(bx, y + 70); ctx.lineTo(bx + 48, y + 70); ctx.moveTo(bx + 34, y + 56); ctx.lineTo(bx + 48, y + 70); ctx.lineTo(bx + 34, y + 84); ctx.stroke();
    ctx.fillStyle = c.ink; ctx.fillText(fmt(rec.after), bx + 72, y + 96);
    const drop = rec.before - rec.after, pct = rec.before ? Math.round(drop / rec.before * 100) : 0;
    ctx.font = `700 26px ${PRE}`; const chip = `−${fmt(drop)}점 · ${pct}% 완화`, cw2 = ctx.measureText(chip).width + 36;
    rrect(R2, y + 128, cw2, 48, 24, ctx); ctx.fillStyle = c.lime; ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = c.ink; ctx.fillText(chip, R2 + 18, y + 161);
    const best = METHOD_ORDER.slice().sort((a, b) => rec.methods[b] - rec.methods[a])[0];
    ctx.font = `600 26px ${PRE}`;
    ctx.fillText(rec.methods[best] > 0 ? `가장 잘 맞았던 방법 · ${METHOD_INFO[best].ko}` : `추천 해소 방식 · ${st.release}`, R2, y + 226);

    // 03 해소 기록
    y += 300;
    ctx.fillStyle = c.ink; ctx.fillRect(L, y, CW, 2);
    y += 64;
    label(ctx, '해소 기록', L, y, c);
    const acts = rec.activities.slice().sort((a, b) => b.effect - a.effect).slice(0, 3).sort((a, b) => a.time.localeCompare(b.time));
    if (!acts.length) { ctx.font = `600 28px ${PRE}`; ctx.fillStyle = c.ink; ctx.fillText(`아직 해소 활동 기록이 없어요. ${st.release} 방식으로 풀어 보세요.`, L, y + 56); }
    acts.forEach((a, i) => {
      const yy = y + 60 + i * 70, info = ACTIVITY_INFO[a.id] || { name: a.id };
      ctx.font = `700 28px ${OK}`; ctx.fillStyle = c.muted; ctx.fillText(a.time, L, yy);
      ctx.font = `700 30px ${PRE}`; ctx.fillStyle = c.ink; ctx.fillText(info.name, L + 120, yy);
      ctx.textAlign = 'right'; ctx.font = `700 30px ${OK}`; ctx.fillText(`−${fmt(a.effect)}`, R, yy); ctx.textAlign = 'left';
      if (i < acts.length - 1) { ctx.fillStyle = '#E4E2E8'; ctx.fillRect(L, yy + 26, CW, 1.5); }
    });

    // 바닥
    ctx.fillStyle = c.ink; ctx.font = `700 22px ${OK}`; ctx.fillText('SUNPLEWE', L, H - M - 48);
    ctx.textAlign = 'right'; ctx.font = `500 22px ${PRE}`; ctx.fillStyle = c.muted;
    const now = new Date();
    ctx.fillText(`${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')} 발행 · nomorestress`, R, H - M - 48);
    ctx.textAlign = 'left';
    return cv;
  }

  async function save() {
    const key = state.selected, rec = DataService.getRecord(key);
    if (!rec) return;
    const btn = $('#saveSheet'); btn.disabled = true; btn.classList.add('is-busy');
    try {
      const cv = await draw(rec);
      const blob = await new Promise(ok => cv.toBlob(ok, 'image/png'));
      const fileName = `NO MORE STRESS 결과지 ${key}.png`;
      // 휴대폰: 공유 시트(사진 저장)가 있으면 그걸로, 아니면 내려받기
      const file = typeof File === 'function' ? new File([blob], fileName, { type: 'image/png' }) : null;
      if (file && navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer:coarse)').matches) {
        await navigator.share({ files: [file], title: 'NO MORE STRESS 결과지' }).catch(() => {});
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
