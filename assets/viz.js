/* ============ 可视化引擎（纯SVG，零依赖） ============ */
const VZ = {
  colors: ["#38b6ff","#7c5cff","#ff5d7d","#2ee6a8","#ffb020","#4dd0e1","#f06292","#aed581","#ff8a65","#9575cd"],
  axis: "rgba(157,177,197,.55)", grid: "rgba(38,54,83,.7)"
};
function vzSvg(w, h, inner){ return `<svg viewBox="0 0 ${w} ${h}" style="width:100%;max-width:${w}px;display:block;margin:8px auto" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`; }
function vzText(x, y, s, size, fill, anchor, weight){
  return `<text x="${x}" y="${y}" font-size="${size||11}" fill="${fill||VZ.axis}" text-anchor="${anchor||"middle"}" ${weight?`font-weight="${weight}"`:""}>${s}</text>`;
}

/* 水平条形图 */
function vzHBar(items, opts){
  opts = opts || {};
  const W = opts.w || 640, rowH = 30, padL = opts.padL || 150, padR = 70, H = items.length * rowH + 30;
  const max = Math.max(...items.map(i => i.v)) || 1;
  let s = "";
  items.forEach((it, i) => {
    const y = 20 + i * rowH, bw = (it.v / max) * (W - padL - padR);
    const c = it.c || VZ.colors[i % VZ.colors.length];
    s += vzText(padL - 8, y + 15, it.k, 12, "#cfe0f0", "end");
    s += `<rect x="${padL}" y="${y + 3}" width="${Math.max(bw,2)}" height="20" rx="6" fill="${c}" opacity=".85"><title>${it.k}: ${it.v}</title></rect>`;
    s += vzText(padL + Math.max(bw,2) + 8, y + 17, it.fmt || it.v, 11.5, "#9fdcff", "start", "700");
  });
  return vzSvg(W, H, s);
}

/* 折线图 */
function vzLine(pts, opts){
  opts = opts || {};
  const W = opts.w || 640, H = opts.h || 240, padL = 46, padB = 28, padT = 14, padR = 14;
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = opts.y0 ?? Math.min(...ys), y1 = opts.y1 ?? Math.max(...ys);
  const X = v => padL + (v - x0) / (x1 - x0) * (W - padL - padR);
  const Y = v => padT + (1 - (v - y0) / (y1 - y0 || 1)) * (H - padT - padB);
  let s = "";
  for (let gy = 0; gy <= 4; gy++) {
    const v = y0 + (y1 - y0) * gy / 4, y = Y(v);
    s += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="${VZ.grid}" stroke-width="1"/>`;
    s += vzText(padL - 6, y + 4, (opts.yFmt ? opts.yFmt(v) : Math.round(v)), 10, VZ.axis, "end");
  }
  const path = pts.map((p, i) => (i ? "L" : "M") + X(p.x).toFixed(1) + "," + Y(p.y).toFixed(1)).join(" ");
  s += `<path d="${path}" fill="none" stroke="${opts.color || "#38b6ff"}" stroke-width="2.5" stroke-linejoin="round"/>`;
  s += `<path d="${path} L${X(x1)},${Y(y0)} L${X(x0)},${Y(y0)} Z" fill="${opts.color || "#38b6ff"}" opacity=".12"/>`;
  pts.forEach((p, i) => { if (opts.marks && opts.marks.includes(i)) s += `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="4" fill="#fff" stroke="${opts.color || "#38b6ff"}" stroke-width="2"/>`; });
  s += vzText(padL, H - 8, opts.xLab || "", 10.5, VZ.axis, "start");
  s += vzText(W - padR, H - 8, opts.xLab2 || "", 10.5, VZ.axis, "end");
  s += vzText(W / 2, H - 8, opts.title || "", 11.5, "#cfe0f0", "middle", "700");
  return vzSvg(W, H, s);
}

/* 环形图 */
function vzDonut(pct, label, sub){
  const W = 200, H = 200, r = 70, cx = 100, cy = 100, C = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, pct));
  return vzSvg(W, H,
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${VZ.grid}" stroke-width="16"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="url(#dg)" stroke-width="16" stroke-linecap="round"
      stroke-dasharray="${(C * p).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 ${cx} ${cy})"/>` +
    `<defs><linearGradient id="dg"><stop offset="0" stop-color="#38b6ff"/><stop offset="1" stop-color="#7c5cff"/></linearGradient></defs>` +
    vzText(cx, cy - 2, label, 26, "#eef3fa", "middle", "800") +
    vzText(cx, cy + 24, sub, 11, VZ.axis));
}

/* 罗盘（方位图）
   预留 #vzDot（当前时刻卫星位置）与 #vzArc（已走过的轨迹）两个可实时更新的节点，
   供「随预演移动」时逐帧改写，无需重绘整张图。 */
function vzCompass(samples, cur, azOffset){
  const W = 280, H = 290, cx = 140, cy = 132, R = 98;
  const off = azOffset || 0;   // 磁偏角：切到磁北时把真北刻度整体偏移
  let s = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="rgba(56,182,255,.05)" stroke="${VZ.grid}"/>`;
  s += `<circle cx="${cx}" cy="${cy}" r="${R * 0.55}" fill="none" stroke="${VZ.grid}" stroke-dasharray="4 4"/>`;
  // 仰角刻度环：0° 外圈 / 30° / 60°，让"离天顶多近"有参照
  s += `<circle cx="${cx}" cy="${cy}" r="${(R / 3).toFixed(1)}" fill="none" stroke="${VZ.grid}" stroke-dasharray="2 5" opacity=".7"/>`;
  s += `<circle cx="${cx}" cy="${cy}" r="${(R * 2 / 3).toFixed(1)}" fill="none" stroke="${VZ.grid}" stroke-dasharray="2 5" opacity=".7"/>`;
  s += vzText(cx + 3, cy - R / 3 - 3, "60°", 8.5, "rgba(157,177,197,.7)", "start");
  s += vzText(cx + 3, cy - R * 2 / 3 - 3, "30°", 8.5, "rgba(157,177,197,.7)", "start");
  [[0,"北"],[90,"东"],[180,"南"],[270,"西"]].forEach(([d0, t]) => {
    const d = (d0 + off + 360) % 360;
    const a = (d - 90) * Math.PI / 180;
    s += `<line x1="${cx + Math.cos(a) * (R - 12)}" y1="${cy + Math.sin(a) * (R - 12)}" x2="${cx + Math.cos(a) * R}" y2="${cy + Math.sin(a) * R}" stroke="${VZ.axis}"/>`;
    s += vzText(cx + Math.cos(a) * (R + 12), cy + Math.sin(a) * (R + 12) + 4, t, 12, "#9fdcff", "middle", "700");
  });
  if (samples && samples.length) {
    const path = samples.map((p, i) => {
      const a = (p.az - 90) * Math.PI / 180, rr = R * (1 - p.el / 90);   // 卫星轨迹按真实方位绘制
      return (i ? "L" : "M") + (cx + Math.cos(a) * rr).toFixed(1) + "," + (cy + Math.sin(a) * rr).toFixed(1);
    }).join(" ");
    s += `<path d="${path}" fill="none" stroke="#2ee6a8" stroke-width="2.5"/>`;
    s += `<path id="vzArc" d="" fill="none" stroke="#ffb020" stroke-width="3.2" stroke-linecap="round" opacity="0"/>`;
    // 起止点
    const a0 = samples[0], a1 = samples[samples.length - 1];
    const pos = q => [cx + Math.cos((q.az - 90) * Math.PI / 180) * R * (1 - q.el / 90), cy + Math.sin((q.az - 90) * Math.PI / 180) * R * (1 - q.el / 90)];
    const [sx, sy] = pos(a0), [ex, ey] = pos(a1);
    s += `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="3.4" fill="none" stroke="#2ee6a8" stroke-width="1.8" opacity=".9"><title>AOS 升起 Az ${a0.az.toFixed(0)}°</title></circle>`;
    s += `<circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="3.4" fill="none" stroke="#ff5d7d" stroke-width="1.8" opacity=".9"><title>LOS 落下 Az ${a1.az.toFixed(0)}°</title></circle>`;
    const m = samples[Math.floor(samples.length / 2)];
    const a = (m.az - 90) * Math.PI / 180, rr = R * (1 - m.el / 90);
    s += `<circle cx="${cx + Math.cos(a) * rr}" cy="${cy + Math.sin(a) * rr}" r="4" fill="#ff5d7d" opacity=".85"><title>最大仰角 ${m.el.toFixed(0)}° @ Az ${m.az.toFixed(0)}°</title></circle>`;
    // 当前时刻标记（默认隐藏，预演时出现）
    s += `<g id="vzDot" opacity="0">
      <circle r="11" fill="#ffb020" opacity=".22"/>
      <circle r="5.2" fill="#ffd97a" stroke="#fff" stroke-width="1.6"/>
    </g>`;
  }
  s += vzText(cx, H - 4, cur || "卫星过境轨迹（俯视天球）", 11, "#cfe0f0", "middle", "700");
  return vzSvg(W, H, s);
}

/* ============ 各模块可视化挂载 ============ */
function vzInit(){
  /* 首页：全站内容一览条形图 */
  const homeSec = document.querySelector("#home .card-grid");
  if (homeSec && !document.getElementById("vzHome")) {
    const box = document.createElement("div");
    box.id = "vzHome";
    const n = document.querySelectorAll(".page").length;
    const items = [
      {k:"📚 百科词条", v: document.querySelectorAll("#wikiList .accordion-item").length || 34},
      {k:"🎓 在线题库", v: QUIZ_BANK.length},
      {k:"🧰 在线工具", v: document.querySelectorAll(".tool-card").length},
      {k:"🛠️ 实操教程", v: document.querySelectorAll("#tutList .accordion-item").length},
      {k:"🔍 排查场景", v: Object.values(FAULT_TREE).reduce((a, c) => a + Object.keys(c).length, 0)},
      {k:"📦 资源条目", v: RESOURCES.length},
      {k:"⚖️ 合规解读", v: COMPLIANCE.length},
    ];
    box.innerHTML = `<h2>全站内容一览（实时统计）</h2>` + vzHBar(items, {padL: 120});
    homeSec.parentNode.insertBefore(box, homeSec);
  }

  /* 百科：分类分布环形+条形 */
  const wikiList = document.getElementById("wikiList");
  if (wikiList && !document.getElementById("vzWiki")) {
    const cnt = {};
    WIKI.forEach(w => cnt[w.cat] = (cnt[w.cat] || 0) + 1);
    const items = Object.keys(cnt).map(k => ({k, v: cnt[k]}));
    const box = document.createElement("div");
    box.id = "vzWiki";
    box.innerHTML = `<h2>知识结构分布</h2>` + vzHBar(items, {padL: 110});
    wikiList.parentNode.insertBefore(box, wikiList);
  }

  /* 合法频段：频谱示意图（对数轴） */
  const bandCard = document.getElementById("tool-bands");
  if (bandCard && !document.getElementById("vzSpectrum")) {
    const segs = [
      {f: 1.8, f2: 2.0, t: "160m"}, {f: 3.5, f2: 3.9, t: "80m"}, {f: 7.0, f2: 7.2, t: "40m"},
      {f: 14.0, f2: 14.35, t: "20m"}, {f: 21.0, f2: 21.45, t: "15m"}, {f: 28.0, f2: 29.7, t: "10m"},
      {f: 144, f2: 146, t: "2m"}, {f: 430, f2: 440, t: "70cm"}, {f: 1240, f2: 1300, t: "23cm"},
    ];
    const W = 660, H = 110, padL = 30, padR = 30;
    const lf = f => Math.log10(f), lo = lf(1.5), hi = lf(1400);
    const X = f => padL + (lf(f) - lo) / (hi - lo) * (W - padL - padR);
    let s = `<line x1="${padL}" y1="66" x2="${W - padR}" y2="66" stroke="${VZ.axis}" stroke-width="2"/>`;
    segs.forEach((g, i) => {
      const x1 = X(g.f), x2 = X(g.f2), c = VZ.colors[i % VZ.colors.length];
      s += `<rect x="${x1}" y="50" width="${Math.max(x2 - x1, 3)}" height="16" rx="3" fill="${c}" opacity=".9"><title>${g.t}: ${g.f}-${g.f2} MHz</title></rect>`;
      s += vzText((x1 + x2) / 2, 44, g.t, 10.5, "#cfe0f0", "middle", "700");
    });
    [2, 10, 50, 145, 435, 1280].forEach(f => s += vzText(X(f), 82, f + "M", 9.5, VZ.axis));
    s += vzText(padL, 20, "业余频段频谱分布（对数轴 · 发射频段）", 12, "#9fdcff", "start", "700");
    s += vzText(W - padR, 102, "蓝色区域为需 B/C 类的短波段；右侧为 A 类可用 V/U 段", 10, VZ.axis, "end");
    const box = document.createElement("div"); box.id = "vzSpectrum";
    box.innerHTML = vzSvg(W, H, s);
    bandCard.insertBefore(box, bandCard.querySelector(".table-wrap"));
  }

  /* 中继查询：省份分布统计 */
  const repCard = document.getElementById("tool-repeater");
  if (repCard && !document.getElementById("vzRep")) {
    const box = document.createElement("div"); box.id = "vzRep";
    box.innerHTML = `<h3 style="margin-top:14px">📊 中继库省份分布</h3><div id="vzRepBody"></div>`;
    repCard.appendChild(box);
    window.vzDrawRepDist = (rows) => {
      const cnt = {};
      (rows && rows.length ? rows : REPEATERS).forEach(r => cnt[r.prov] = (cnt[r.prov] || 0) + 1);
      const items = Object.keys(cnt).map(k => ({k, v: cnt[k]})).sort((a, b) => b.v - a.v);
      document.getElementById("vzRepBody").innerHTML = vzHBar(items, {padL: 70, w: 480});
    };
    // 若中继模块已先渲染，用真实数据重画；否则等它加载完再画
    if (window.HAM_REP_STATE) window.vzDrawRepDist(window.HAM_REP_STATE.rows);
  }

  /* VSWR 工具：反射功率曲线 + 当前点 */
  const vswrBtn = document.getElementById("vswrCalc");
  if (vswrBtn) vswrBtn.addEventListener("click", () => {
    const v = parseFloat($("#vswrIn").value) || 1;
    const pts = []; for (let x = 1; x <= 6.01; x += 0.1) { const g = (x - 1) / (x + 1); pts.push({x, y: g * g * 100}); }
    const g0 = (v - 1) / (v + 1), y0 = g0 * g0 * 100;
    const chart = vzLine(pts, {y0: 0, y1: 100, yFmt: val => val + "%", title: "反射功率占比 vs VSWR", xLab: "1.0", xLab2: "6.0", marks: []});
    const idx = Math.min(Math.round((v - 1) / 0.1), pts.length - 1);
    const marked = vzLine(pts.map((p, i) => i === idx ? {x: p.x, y: y0} : p), {y0: 0, y1: 100, yFmt: val => val + "%", title: `当前 VSWR=${v.toFixed(2)} → 反射 ${y0.toFixed(1)}%`, xLab: "VSWR 1.0", xLab2: "6.0"});
    let host = document.getElementById("vzVswr");
    if (!host) { host = document.createElement("div"); host.id = "vzVswr"; document.getElementById("tool-vswr").appendChild(host); }
    host.innerHTML = marked;
  });

  /* 馈线工具：各电缆损耗对比柱状图 */
  const fdBtn = document.getElementById("fdCalc");
  if (fdBtn) fdBtn.addEventListener("click", () => {
    const f = parseFloat($("#fdFreq").value) || 435, len = parseFloat($("#fdLen").value) || 10;
    const items = Object.keys(CABLES).map((k, i) => {
      const c = CABLES[k], pts = c.pts;
      let per = pts[pts.length - 1][1];
      if (f <= pts[0][0]) per = pts[0][1];
      else for (let j = 0; j < pts.length - 1; j++) if (f >= pts[j][0] && f <= pts[j + 1][0]) {
        const t = (Math.log10(f) - Math.log10(pts[j][0])) / (Math.log10(pts[j + 1][0]) - Math.log10(pts[j][0]));
        per = pts[j][1] + t * (pts[j + 1][1] - pts[j][1]); break;
      }
      return {k: c.name, v: +(per / 100 * len).toFixed(2), fmt: (per / 100 * len).toFixed(2) + " dB", c: per / 100 * len > 3 ? "#ff5d7d" : VZ.colors[i % VZ.colors.length]};
    });
    let host = document.getElementById("vzFd");
    if (!host) { host = document.createElement("div"); host.id = "vzFd"; document.getElementById("tool-feeder").appendChild(host); }
    host.innerHTML = `<h3 style="margin-top:12px">📊 各电缆 @${f}MHz × ${len}m 损耗对比</h3>` + vzHBar(items.sort((a, b) => a.v - b.v), {padL: 130, w: 560});
  });

  /* 多普勒工具：过顶频偏曲线 */
  const dpBtn = document.getElementById("dpCalc");
  if (dpBtn) dpBtn.addEventListener("click", () => {
    const f = parseFloat($("#dpFreq").value) * 1e6, v = parseFloat($("#dpVel").value) || 0;
    const shift = f * v / 299792458;
    const pts = []; for (let t = 0; t <= 720; t += 15) pts.push({x: t, y: shift * Math.cos((t - 360) / 360 * Math.PI / 2) / 1000 * (t < 360 ? 1 : 1)});
    // 简化：线性接近→远离
    const pts2 = []; for (let t = 0; t <= 720; t += 15) pts2.push({x: t, y: shift / 1000 * (1 - t / 360)});
    let host = document.getElementById("vzDp");
    if (!host) { host = document.createElement("div"); host.id = "vzDp"; document.getElementById("tool-doppler").appendChild(host); }
    const fmt = val => val.toFixed(1);
    host.innerHTML = vzLine(pts2, {y0: -shift / 1000, y1: shift / 1000, yFmt: fmt, title: `过顶多普勒曲线（±${(shift/1000).toFixed(2)} kHz @ ${(f/1e6).toFixed(3)} MHz）`, xLab: "AOS 升起", xLab2: "LOS 落下（横轴: 秒）", color: "#7c5cff"});
  });

  /* 卫星过境：仰角曲线 + 罗盘轨迹 */
  const satBtn = document.getElementById("satCalc");
  if (satBtn) satBtn.addEventListener("click", () => setTimeout(vzPassChart, 600));
  window.__drawPassChart = vzPassChart;
  /* 多普勒：改下行频率即重算（不重跑轨道，直接按新频率重画） */
  const dpApply = document.getElementById("dpApply");
  if (dpApply) dpApply.addEventListener("click", () => renderDoppler(window.__curPass));
  const dpFreqIn = document.getElementById("dpSatFreq");
  if (dpFreqIn) dpFreqIn.addEventListener("change", () => renderDoppler(window.__curPass));

  /* 考试成绩环形图：监听结果出现 */
  const resEl = document.getElementById("quizResult");
  if (resEl) new MutationObserver(() => {
    const m = resEl.querySelector(".score-big");
    if (m && !document.getElementById("vzScore")) {
      const mt = m.textContent.match(/(\d+)\s*\/\s*(\d+)/);
      if (mt) {
        const d = document.createElement("div"); d.id = "vzScore";
        d.style.cssText = "display:flex;gap:20px;align-items:center;justify-content:center;flex-wrap:wrap";
        const score = +mt[1], total = +mt[2];
        d.innerHTML = vzDonut(score / total, `${Math.round(score / total * 100)}%`, "得分率") + vzDonut(1 - score / total, `${total - score}`, "错题数");
        resEl.insertBefore(d, resEl.querySelector("p"));
      }
    }
  }).observe(resEl, {childList: true});
}

/* 卫星过境仰角曲线 + 罗盘 */
function vzPassChart(){
  const p = window.__curPass;
  let host = document.getElementById("vzPass");
  if (!host) {
    host = document.createElement("div"); host.id = "vzPass";
    document.getElementById("tool-satpass").appendChild(host);
  }
  if (!p || !p.samples || p.samples.length < 2) { host.innerHTML = ""; return; }
  const name = $("#satSel").selectedOptions[0].textContent.split("（")[0];
  const peak = p.samples.reduce((a, b) => b.el > a.el ? b : a, p.samples[0]);
  const dayNo2 = d => Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()).getTime()) / 86400000);
  const dayTagOf = d => {
    const n = new Date();
    const d0 = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime();
    const k = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - d0) / 86400000);
    return k === 1 ? "明天 " : k === 2 ? "后天 " : k > 2 ? `${d.getMonth() + 1}月${d.getDate()}日 ` : "";
  };
  host.innerHTML = `<h3 style="margin-top:14px">📈 过境可视化 · ${name} · ${dayTagOf(p.start)}${p.start.toLocaleTimeString("zh-CN")} → ${dayNo2(p.end) !== dayNo2(p.start) ? dayTagOf(p.end) : ""}${p.end.toLocaleTimeString("zh-CN")}</h3>
    <div class="pass-play" id="passPlay">
      <div class="pp-row">
        <button class="btn primary small" id="ppToggle" title="空格键也可播放/暂停">▶ 随预演</button>
        <button class="btn small" id="ppReset" title="回到 AOS 升起时刻">⟲ 回到起点</button>
        <label class="cmp-pick">倍速 <select id="ppSpeed">
          <option value="1">1× 实时</option>
          <option value="8" selected>8×</option>
          <option value="20">20×</option>
          <option value="60">60×</option>
          <option value="120">120×</option>
        </select></label>
        <label class="pp-track">
          <input type="range" id="ppSeek" min="0" max="1000" value="0" step="1" aria-label="过境时间轴">
        </label>
      </div>
      <div class="pp-read" id="ppRead">
        <span class="pp-clock">--:--:--</span>
        <span class="pp-chip">仰角 <b>--°</b></span>
        <span class="pp-chip">方位 <b>--°</b></span>
        <span class="pp-chip">距离 <b>-- km</b></span>
        <span class="pp-phase">已就绪 · 点「随预演」开始</span>
      </div>
      <div class="pp-bar"><i id="ppBar"></i></div>
    </div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;align-items:flex-start">
      <div style="flex:1;min-width:300px;position:relative">${vzLine(p.samples.map(s => ({x: (s.t - p.start) / 60000, y: s.el})), {y0: 0, y1: 90, yFmt: v => v + "°", title: "仰角随时间变化（横轴: 分钟）", xLab: "AOS", xLab2: "LOS", color: "#2ee6a8", marks: [Math.floor(p.samples.length / 2)]})}<svg id="ppCurveLayer" class="pp-curve" viewBox="0 0 640 240" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><g id="ppCurveDot" opacity="0"><circle class="halo" r="10"/><circle class="core" r="4.6"/></g></svg></div>
      <div style="flex:0 0 270px">${vzCompass(p.samples, (window.__azMode === "mag" ? "天顶轨迹（磁北罗盘）" : "天顶轨迹（真北罗盘）"), window.__azMode === "mag" ? (window.__azDecl || 0) : 0)}</div>
    </div>
    <div class="cmp-block">
      <div class="cmp-head">
        <b>📱 手持罗盘 · 跟随手机转向</b>
        <span class="cmp-sub">把手机举在胸前，跟着提示左右转到目标圈，再按仰角抬头对星</span>
      </div>
      <div class="cmp-actions">
        <button class="btn primary small" id="cmpStart">启动手持罗盘</button>
        <button class="btn small" id="cmpStop" style="display:none">停止</button>
        <label class="cmp-pick">跟踪目标 <select id="cmpTarget"></select></label>
      </div>
      <div id="cmpMsg" class="geo-msg" hidden></div>
      <div id="cmpStage" class="cmp-wrap"></div>
      <p class="note">绿圈 = 卫星方向，中心准星 = 手机机头朝向。仰角用颜色提示：<b style="color:#2ee6a8">绿色</b>表示目标已在你前方 ±60° 视野内，可以抬头；<b style="color:#ffb020">橙色</b>表示目标在侧后方，需要转身。磁方位已按当前站点磁偏角换算；未启动传感器时显示静态天顶图。</p>
    </div>`;
  // 手持罗盘初始化
  const tSel = host.querySelector("#cmpTarget");
  const opts = p.samples.map((s, i) => `<option value="${i}">${s.t.toLocaleTimeString("zh-CN",{hour:"2-digit",minute:"2-digit"})} · 仰角 ${s.el.toFixed(0)}° / 方位 ${s.az.toFixed(0)}°</option>`).join("");
  tSel.innerHTML = `<option value="peak">⭐ 最大仰角时刻（${peak.t.toLocaleTimeString("zh-CN",{hour:"2-digit",minute:"2-digit"})} · ${peak.el.toFixed(0)}°）</option>` + opts;
  const declNow = window.__azDecl || 0;
  let cmpFollow = true;              // 预演播放期间：手持罗盘是否自动跟随当前时刻
  function pushTarget(){
    const v = tSel.value;
    const s = v === "peak" ? peak : p.samples[+v];
    if (window.HandCompass) window.HandCompass.setTarget(s.az, s.el, declNow);
  }
  tSel.addEventListener("change", () => { cmpFollow = false; pushTarget(); });
  if (window.HandCompass) {
    window.HandCompass.mount(host.querySelector("#cmpStage"));
    pushTarget();
    const bs = host.querySelector("#cmpStart"), bp = host.querySelector("#cmpStop");
    const syncBtns = () => {
      const on = !!window.HandCompass.active;
      bs.style.display = on ? "none" : "";
      bp.style.display = on ? "" : "none";
    };
    window.HandCompass.onChange = syncBtns;
    bs.addEventListener("click", () => window.HandCompass.start());
    bp.addEventListener("click", () => window.HandCompass.stop());
    syncBtns();
    // 状态轮询兜底：无论回调时序如何，按钮终会与真实状态一致
    if (window.__cmpPoll) clearInterval(window.__cmpPoll);
    window.__cmpPoll = setInterval(() => {
      if (!document.body.contains(bs)) { clearInterval(window.__cmpPoll); return; }
      syncBtns();
    }, 300);
  }
  /* ---------- 过境预演引擎 ---------- */
  mountPassPlayer(host, p, name, {
    onSample(s){
      if (cmpFollow && window.HandCompass) window.HandCompass.setTarget(s.az, s.el, declNow);
      if (window.__dopplerLive) window.__dopplerLive(+s.t);
    }
  });
  renderDoppler(p);
}

/* 过境预演：把整段时间轴上插值出的 (el, az, range) 映射到曲线图、罗盘与手持罗盘 */
function mountPassPlayer(host, p, name, hooks){
  hooks = hooks || {};
  const S = p.samples, n = S.length;
  const t0 = +p.start, t1 = +p.end, span = Math.max(t1 - t0, 1);
  const st = (typeof SatMath !== "undefined" && SatMath.station) ? SatMath.station() : null;
  // 当前卫星：优先用工具⑧下拉框的实时选择（__curSatIndex 历史上从未被赋值，导致距离一直显示 "-- km"）
  const selEl = document.getElementById("satSel");
  const satIx = selEl ? +selEl.value : (window.__curSatIndex != null ? window.__curSatIndex : null);
  const sList = window.__satList || (typeof SATS !== "undefined" ? SATS : []);
  const satObj = (satIx != null && sList[satIx]) ? sList[satIx] : null;

  const el = id => host.querySelector(id);
  const btn = el("#ppToggle"), reset = el("#ppReset"), spd = el("#ppSpeed"), seek = el("#ppSeek"),
        read = el("#ppRead"), bar = el("#ppBar"),
        dot = host.querySelector("#vzDot"), arc = host.querySelector("#vzArc"),
        cdot = host.querySelector("#ppCurveDot");
  if (!btn || !seek) return;

  // 曲线图坐标系：与 vzLine(W=640,H=240,padL=46,padB=28,padT=14,padR=14) 完全一致
  const CW = 640, CH = 240, PL = 46, PR = 14, PT = 14, PB = 28, xMax = span / 60000;
  const cxOf = m => PL + (m / xMax) * (CW - PL - PR);
  const cyOf = e => PT + (1 - e / 90) * (CH - PT - PB);
  // 罗盘坐标系：与 vzCompass(W=280,H=290,cx=140,cy=132,R=98) 一致
  const CCX = 140, CCY = 132, CR = 98;
  const azOff = window.__azMode === "mag" ? (window.__azDecl || 0) : 0;

  // 在 samples 中二分定位 + 线性插值（时间片 15 s，插值误差可忽略）
  function at(t){
    if (t <= +S[0].t) return { t: new Date(+S[0].t), el: S[0].el, az: S[0].az };
    if (t >= +S[n - 1].t) return { t: new Date(+S[n - 1].t), el: S[n - 1].el, az: S[n - 1].az };
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (+S[m].t <= t) lo = m; else hi = m; }
    const a = S[lo], b = S[hi], k = (t - +a.t) / (+b.t - +a.t || 1);
    let dAz = ((b.az - a.az + 540) % 360) - 180;    // 处理跨 0° 回绕
    return { t: new Date(t), el: a.el + (b.el - a.el) * k, az: (a.az + dAz * k + 360) % 360 };
  }
  // 剩余的"在当前时刻重新算一遍"：拿真实轨道模型验证，取插值更平滑
  function sampleAt(t){
    const s = at(t);
    return s;
  }

  let cur = t0, playing = false, rate = +spd.value || 8, raf = 0, last = 0, lastPaint = 0;
  window.__ppPlaying = () => playing;

  function fmtClock(d){
    return d.toLocaleTimeString("zh-CN", { hour12: false }) ;
  }
  function phaseOf(t){
    if (t <= t0 + 1500) return "🚀 刚刚升起（AOS）";
    if (t >= t1 - 1500) return "🌇 即将落下（LOS）";
    const pk = +p.maxElT;
    if (Math.abs(t - pk) < 3000) return "⭐ 接近最大仰角";
    return t < pk ? "⬆ 上升段" : "⬇ 下降段";
  }

  function paint(){
    const s = sampleAt(cur);
    const prog = (cur - t0) / span;
    // 读数
    let rngTxt = "-- km";
    if (satObj && st && typeof SatMath !== "undefined") {
      try { rngTxt = Math.round(SatMath.elAz(satObj, s.t, st).rng) + " km"; } catch (e) { rngTxt = "-- km"; }
    }
    const mmss = Math.floor((cur - t0) / 1000);
    read.innerHTML = `<span class="pp-clock">${fmtClock(s.t)}</span>
      <span class="pp-chip">仰角 <b>${s.el.toFixed(0)}°</b></span>
      <span class="pp-chip">方位 <b>${s.az.toFixed(0)}°</b></span>
      <span class="pp-chip">距离 <b>${rngTxt}</b></span>
      <span class="pp-chip dim">T+${String(Math.floor(mmss / 60)).padStart(2, "0")}:${String(mmss % 60).padStart(2, "0")}</span>
      <span class="pp-phase">${phaseOf(cur)}</span>`;
    bar.style.width = (prog * 100).toFixed(2) + "%";
    if (document.activeElement !== seek) seek.value = String(Math.round(prog * 1000));

    // 曲线上的游标
    if (cdot) {
      cdot.setAttribute("opacity", "1");
      const x = cxOf((cur - t0) / 60000).toFixed(1), y = cyOf(s.el).toFixed(1);
      cdot.setAttribute("transform", `translate(${x},${y})`);
    }
    // 罗盘上的卫星点 + 已飞过的轨迹
    if (dot) {
      dot.setAttribute("opacity", "1");
      const rad = CR * (1 - Math.max(0, Math.min(90, s.el)) / 90);
      const a = (s.az - 90) * Math.PI / 180;
      const x = (CCX + Math.cos(a) * rad).toFixed(1), y = (CCY + Math.sin(a) * rad).toFixed(1);
      dot.setAttribute("transform", `translate(${x},${y})`);
      dot.querySelector("circle").setAttribute("fill", s.el > 0 ? "#ffb020" : "#ff5d7d");
      if (arc) {
        const done = S.filter(q => +q.t <= cur);
        if (done.length >= 1) {
          const pts = done.map(q => [CCX + Math.cos((q.az - 90) * Math.PI / 180) * CR * (1 - q.el / 90),
                                     CCY + Math.sin((q.az - 90) * Math.PI / 180) * CR * (1 - q.el / 90)]);
          pts.push([+x, +y]);
          arc.setAttribute("d", pts.map((q, i) => (i ? "L" : "M") + q[0].toFixed(1) + "," + q[1].toFixed(1)).join(" "));
          arc.setAttribute("opacity", ".95");
        } else { arc.setAttribute("d", ""); arc.setAttribute("opacity", "0"); }
      }
    }
    if (hooks.onSample) hooks.onSample(s);
  }

  function tick(ts){
    if (!playing) return;
    if (!last) last = ts;
    const dt = Math.min(ts - last, 250);   // 切后台回来时不要瞬间跳完
    last = ts;
    cur += dt * rate;
    if (cur >= t1) { cur = t1; paint(); stop(true); return; }
    if (ts - lastPaint > 32) { paint(); lastPaint = ts; }   // ≈30fps，省电
    raf = requestAnimationFrame(tick);
  }
  function play(){
    if (cur >= t1 - 400) cur = t0;    // 播完了再点 = 从头重播
    playing = true; last = 0; lastPaint = 0;
    btn.innerHTML = "⏸ 暂停预演";
    btn.classList.add("on");
    raf = requestAnimationFrame(tick);
  }
  function stop(finished){
    playing = false;
    cancelAnimationFrame(raf); raf = 0;
    btn.innerHTML = finished ? "↻ 重新预演" : "▶ 随预演";
    btn.classList.remove("on");
    if (finished) {
      const ph = read.querySelector(".pp-phase");
      if (ph) ph.textContent = "✅ 本次过境结束（LOS）";
    }
  }
  function setCur(t){
    cur = Math.max(t0, Math.min(t1, t));
    paint();
  }

  btn.addEventListener("click", () => { playing ? stop() : play(); });
  reset.addEventListener("click", () => { stop(); setCur(t0); });
  spd.addEventListener("change", () => { rate = +spd.value || 8; });
  let seeking = false;
  const onSeek = () => { setCur(t0 + span * (+seek.value / 1000)); };
  seek.addEventListener("input", () => { seeking = true; onSeek(); });
  seek.addEventListener("change", () => { seeking = false; });
  seek.addEventListener("pointerdown", () => { if (playing) { playing = false; cancelAnimationFrame(raf); raf = 0; btn.innerHTML = "▶ 继续预演"; } });

  // 键盘：聚焦在可视化区域时空格播放/暂停，←/→ 逐帧（1/50 段）
  host.addEventListener("keydown", e => {
    if (e.key === " " && e.target.tagName !== "INPUT" && e.target.tagName !== "SELECT") {
      e.preventDefault(); playing ? stop() : play();
    } else if (e.key === "ArrowRight") { e.preventDefault(); stop(); setCur(cur + span / 50); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); stop(); setCur(cur + -span / 50); }
  });

  // 初始态：停在 AOS
  paint();
  window.__ppState = () => ({ cur, playing, rate, t0, t1 });
  window.__ppSet = t => setCur(t);
  window.__ppPlay = play;
}

/* ============ 视频课堂 ============ */
const VIDEOS = [
 {
  "cat": "🎓 考证速通",
  "items": [
   {
    "bv": "BV1HG4y1j79t",
    "t": "一个视频教你取得无线电执照",
    "a": "森纳映画",
    "play": 1525946,
    "dur": "15:19",
    "d": "15 分钟讲清考证全流程，B站最高播放的入门科普，先建立整体认知"
   },
   {
    "bv": "BV1vCk5BBEct",
    "t": "0 基础速通 · 新版 A 类题库（法规常识）",
    "a": "爱玩无线电的小晟",
    "play": 55627,
    "dur": "36:6",
    "d": "法规是 A 类考试最大失分点，这集专攻"
   },
   {
    "bv": "BV1sp4y1r7mQ",
    "t": "零基础 A 类考试蒙猜大法",
    "a": "康熙橙子",
    "play": 36673,
    "dur": "123:39",
    "d": "时间紧时的应急策略，但建议先认真刷本站题库"
   },
   {
    "bv": "BV1Z4411u7EH",
    "t": "萌新入门指南（新手向）",
    "a": "HamZone",
    "play": 288833,
    "dur": "5:43",
    "d": "5 分钟建立 HAM 全景概念"
   },
   {
    "bv": "BV1xY4y1W74N",
    "t": "业余无线电新手入门 · 长课",
    "a": "BD4EPV",
    "play": 48579,
    "dur": "87:1",
    "d": "87 分钟系统课，愿意深挖的看这个"
   },
   {
    "bv": "BV1TJ4112742",
    "t": "26 个英文字母的无线电读法",
    "a": "洞玖拐",
    "play": 70051,
    "dur": "1:55",
    "d": "字母解释法，通联第一步"
   },
   {
    "bv": "BV1YK41117b4",
    "t": "字母解释法标准发音",
    "a": "业余无线电世界",
    "play": 48252,
    "dur": "1:50",
    "d": "跟着跟读，一次矫正口音"
   }
  ]
 },
 {
  "cat": "📡 科普纪录",
  "items": [
   {
    "bv": "BV1QuzhYCESt",
    "t": "为什么互联网这么发达，还有人在玩无线电",
    "a": "差评君",
    "play": 915266,
    "dur": "15:41",
    "d": "回答「为什么要玩 HAM」这个灵魂问题"
   },
   {
    "bv": "BV13Y41187xA",
    "t": "业余无线电基础入门（30 分钟）",
    "a": "为韶山破风",
    "play": 88172,
    "dur": "30:5",
    "d": "体系化基础课，适合系统学习"
   },
   {
    "bv": "BV1hz4y117U5",
    "t": "如何选择你的第一台 SDR 设备",
    "a": "BI8FFH",
    "play": 131591,
    "dur": "15:29",
    "d": "SDR 入门避坑指南，百元到千元怎么选"
   },
   {
    "bv": "BV1mV411E7JH",
    "t": "5·12 汶川地震 · 业余无线电与抗震救灾",
    "a": "成都M哥",
    "play": 117039,
    "dur": "3:26",
    "d": "为什么要考证的真实答案：应急通信"
   }
  ]
 },
 {
  "cat": "📶 天线系列",
  "items": [
   {
    "bv": "BV1zF411V7Ce",
    "t": "金属棒摆成阵，就能远距离接收？揭秘八木天线",
    "a": "萌萌战队",
    "play": 201617,
    "dur": "4:49",
    "d": "20 万播放的天线原理科普，天线为什么会有方向性"
   },
   {
    "bv": "BV1nF411p7bi",
    "t": "不到 20 元自制 UV 双段八木天线",
    "a": "木四点09",
    "play": 68962,
    "dur": "5:11",
    "d": "成本极低的手工八木，配合本站天线计算器食用"
   },
   {
    "bv": "BV1q34y1t7ew",
    "t": "自制单 U 段五单元八木（仿真+制作+调试）",
    "a": "麦叔星球",
    "play": 27902,
    "dur": "13:34",
    "d": "带仿真对比，理解为什么这样切尺寸"
   },
   {
    "bv": "BV1Mg411K7KH",
    "t": "废卷尺做 3 单元 U 段八木，连 100 公里外中继",
    "a": "成都M哥",
    "play": 35722,
    "dur": "12:0",
    "d": "材料随意但参数要对，看完你会重新理解增益"
   },
   {
    "bv": "BV1N4411d7XU",
    "t": "天线入门 10 · 驻波比",
    "a": "宅台长",
    "play": 11307,
    "dur": "11:27",
    "d": "驻波比系统讲解，配合本站工具⑤"
   },
   {
    "bv": "BV1fz4y1t7Kq",
    "t": "用矢量网络分析仪测驻波比",
    "a": "硬核玖锦",
    "play": 24599,
    "dur": "3:34",
    "d": "有网分就用实测，数据比你猜的准得多"
   }
  ]
 },
 {
  "cat": "🛰️ 卫星专项",
  "items": [
   {
    "bv": "BV1v34y1K7YV",
    "t": "保姆级教程：新手 HAM 抄收卫星通联",
    "a": "BCL厂长",
    "play": 46855,
    "dur": "2:57",
    "d": "从听到抄全过程，新手第一步"
   },
   {
    "bv": "BV15y4y1B7rU",
    "t": "「打卫星」入门的正确姿势",
    "a": "成都M哥",
    "play": 37499,
    "dur": "12:47",
    "d": "设备、软件、多普勒追踪一站打通"
   },
   {
    "bv": "BV1zb4y1X7qT",
    "t": "如何接收 NOAA 气象卫星云图",
    "a": "成都M哥",
    "play": 43994,
    "dur": "9:53",
    "d": "RTL-SDR 收 APT 云图的完整流程"
   },
   {
    "bv": "BV1Uh411Z72A",
    "t": "100 元的手台也能打卫星",
    "a": "成都M哥",
    "play": 33417,
    "dur": "5:7",
    "d": "最低成本方案，证明设备不是门槛"
   },
   {
    "bv": "BV1u44y1T7T2",
    "t": "百元手台原配天线接收卫星信号",
    "a": "麦叔星球",
    "play": 21460,
    "dur": "7:0",
    "d": "原装天线能到什么水平，心里有底"
   }
  ]
 }
];

/* 本地生成视频专属封面（SVG，无需网络，避免黑块/通用占位图） */
function vzCover(v, cat, idx){
  const themes = {
    "🎓 考证速通": ["#123a66", "#2ea6ff", "证书"],
    "📡 科普纪录": ["#2a1d4d", "#8b5cf6", "电波"],
    "📶 天线系列": ["#0d3b33", "#2ee6a8", "天线"],
    "🛰️ 卫星专项": ["#0f2f45", "#4dd0e1", "卫星"],
  };
  const th = themes[cat] || ["#16233c", "#38b6ff", "无线"];
  const W = 320, H = 180;
  // 标题按宽度换行
  const clean = v.t.replace(/【[^】]*】/g, "").replace(/^[\s·]+|[\s·]+$/g, "");
  const lines = [];
  let buf = "";
  for (const ch of clean) {
    buf += ch;
    // 只在空格/标点后换行，避免把 "01" 之类拆开
    if (/[\s·、，,：:（）()]/.test(ch) && buf.trim().length >= 8) { lines.push(buf.trim()); buf = ""; }
    else if (buf.length >= 18) { lines.push(buf); buf = ""; }
  }
  if (buf.trim()) lines.push(buf.trim());
  const shown = lines.slice(0, 2).map(l => l.length > 19 ? l.slice(0, 19) + "…" : l);
  let art = "";
  if (th[2] === "证书") {
    art = `<g opacity=".28"><rect x="228" y="34" width="72" height="52" rx="5" fill="none" stroke="#8fd6ff" stroke-width="2"/><path d="M240 50h48M240 60h48M240 70h28" stroke="#8fd6ff" stroke-width="2"/><circle cx="292" cy="82" r="7" fill="#8fd6ff" opacity=".6"/></g>`;
  } else if (th[2] === "天线") {
    art = `<g opacity=".30" stroke="#7fffd0" stroke-width="2" fill="none"><path d="M262 140V46M244 60h36M248 75h28M252 90h20M256 105h12"/><circle cx="262" cy="46" r="3" fill="#7fffd0"/></g>`;
  } else if (th[2] === "卫星") {
    art = `<g opacity=".30" stroke="#9fe8f5" stroke-width="1.6" fill="none"><circle cx="258" cy="70" r="34" stroke-dasharray="3 4"/><circle cx="258" cy="70" r="13" fill="#9fe8f5" opacity=".35"/><ellipse cx="258" cy="70" rx="44" ry="16" transform="rotate(-22 258 70)"/><circle cx="276" cy="55" r="3.5" fill="#fff"/></g>`;
  } else {
    art = `<g opacity=".26" stroke="#c4b5fd" stroke-width="2" fill="none">${[1,2,3,4].map(i => `<path d="M250 ${60 - i*7}a${i*14} ${i*14} 0 0 1 0 ${i*28}"/>`).join("")}<circle cx="250" cy="60" r="4" fill="#c4b5fd"/></g>`;
  }
  const svg = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
    <defs><linearGradient id="cg${idx}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${th[0]}"/><stop offset="1" stop-color="#0b1220"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#cg${idx})"/>
    ${art}
    <rect x="0" y="136" width="${W}" height="44" fill="rgba(8,14,26,.78)"/>
    ${shown.slice(-2).map((l, i) => `<text x="14" y="${154 + i * 17}" font-size="12" font-weight="700" fill="#dceaf7">${l.replace(/&/g,"&amp;").replace(/</g,"&lt;")}</text>`).join("")}
    <rect x="16" y="24" width="4" height="15" rx="2" fill="${th[1]}"/>
    <text x="26" y="36" font-size="10.5" fill="${th[1]}" font-weight="700">${th[2]}课堂</text>
  </svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

function fmtPlay(n){
  n = n || 0;
  return n >= 10000 ? (n / 10000).toFixed(1).replace(/\.0$/, "") + "万" : String(n);
}

function vzInitVideos(){
  const host = document.getElementById("videoList");
  if (!host) return;
  let cur = VIDEOS[0].cat;
  function render(){
    const g = VIDEOS.find(v => v.cat === cur);
    host.innerHTML = `<div class="tabs">${VIDEOS.map(v => `<button class="tab ${v.cat === cur ? "active" : ""}" data-c="${v.cat}">${v.cat}</button>`).join("")}</div>
      <div class="card-grid">${g.items.map((v, i) => `
        <div class="card video-card">
          <div class="video-cover" data-i="${i}">
            <img class="video-thumb" src="${vzCover(v, cur, i)}" alt="${v.t}">
            <span class="play">▶</span>
            ${v.a ? `<div class="video-src">${v.a}</div>` : ""}
            <div class="video-badge">${v.dur || ""}</div>
          </div>
          <h3 class="video-name">${v.t}</h3>
          <p>${v.d || "点击封面直接播放"}</p>
          <div class="video-meta">▶ ${fmtPlay(v.play)} 播放 · ${v.dur || ""}</div>
          <a class="btn small" style="margin-top:8px" target="_blank" rel="noopener" href="https://www.bilibili.com/video/${v.bv}">↗ 在B站打开</a>
        </div>`).join("")}</div>
      <p class="note">视频来自哔哩哔哩公开内容，版权归原作者所有；点击封面即在页内播放（需联网）。封面为本站生成的示意图；视频链接均经官方搜索接口核实存在，若原作者删除则需更新收录。</p>`;
    host.querySelectorAll(".tab").forEach(b => b.addEventListener("click", () => { cur = b.dataset.c; render(); }));
    host.querySelectorAll(".video-cover").forEach(cov => cov.addEventListener("click", () => {
      if (cov.classList.contains("playing")) return;
      const v = g.items[+cov.dataset.i];
      const src = `https://player.bilibili.com/player.html?bvid=${v.bv}&page=1&high_quality=1&danmaku=0&autoplay=0`;
      cov.innerHTML = `<iframe src="${src}" scrolling="no" frameborder="0" allowfullscreen="true" webkitallowfullscreen="true" mozallowfullscreen="true" referrerpolicy="no-referrer-when-downgrade" style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe>
        <div class="video-fallback">加载较慢或显示空白？<a href="https://www.bilibili.com/video/${v.bv}" target="_blank" rel="noopener">点此在B站观看 ↗</a></div>`;
      cov.classList.add("playing");
    }));
  }
  render();
}

document.addEventListener("DOMContentLoaded", () => { vzInit(); vzInitVideos(); });

/* ============ 百科知识点配图（按词条标题匹配，注入折叠体） ============ */
const WIKI_FIGS = {};

/* 1) 电离层跳径 */
WIKI_FIGS["电波传播与频率划分"] = () => {
  const W = 480, H = 250;
  const sky = 26, ground = 206;
  // 电离层层带（自上而下 F/E/D）
  let s = `<rect x="0" y="${sky}" width="${W}" height="${ground-sky}" fill="rgba(56,182,255,.04)"/>`;
  const layer = (y1, y2, color, name, note) => {
    s += `<rect x="24" y="${y1}" width="${W-48}" height="${y2-y1}" rx="6" fill="${color}" opacity=".16"/>`;
    s += vzText(32, y1 + (y2-y1)/2 + 4, name, 9.5, "#9fdcff", "start", "700");
    s += vzText(W - 32, y1 + (y2-y1)/2 + 4, note, 9, VZ.axis, "end");
  };
  layer(38, 70, "#7c9dff", "F 层", "夜间仅剩 F 层 → 远距更好");
  layer(96, 118, "#4dd0e1", "E 层", "白天 110km 易吸收/反射");
  layer(132, 154, "#ffb020", "D 层", "白天吸收强，夜间消失");
  // 地面
  s += `<line x1="24" y1="${ground}" x2="${W-24}" y2="${ground}" stroke="${VZ.axis}" stroke-width="2"/>`;
  // 白天：一跳打到 E 层，跳距短、损耗大
  s += `<path d="M 70 ${ground} Q 150 100 250 ${ground}" fill="none" stroke="#ffb020" stroke-width="2.4" opacity=".95"/>`;
  s += `<path d="M 250 ${ground} Q 330 100 430 ${ground}" fill="none" stroke="#ffb020" stroke-width="2.4" opacity=".55"/>`;
  s += vzText(160, 96, "白天：E/F 层反射，跳距短", 9.5, "#ffb020", "middle", "700");
  // 夜间：一跳经 F 层，跳距大
  s += `<path d="M 60 ${ground} Q 240 12 420 ${ground}" fill="none" stroke="#2ee6a8" stroke-width="2.4"/>`;
  s += vzText(240, 52, "夜间：F 层一次跳 ≈ 3000km", 9.5, "#2ee6a8", "middle", "700");
  s += `<circle cx="60" cy="${ground}" r="4.5" fill="#ff5d7d"/><circle cx="70" cy="${ground}" r="4.5" fill="#ff5d7d"/><circle cx="420" cy="${ground}" r="4.5" fill="#ff5d7d"/>`;
  s += vzText(24, 18, "短波 3–30MHz：靠电离层反射 → 可全球通联", 10.5, "#cfe0f0", "start", "700");
  s += vzText(24, 226, "UV 段 145/435MHz：直接穿透电离层，只能视距/中继/卫星中继 —— 所以远距离要靠'中继台架高'", 9.5, "#9fdcff", "start");
  s += vzText(24, 244, "频率越高绕射越弱、越需要视距；频率越低天电噪声越大。这就是'6m 靠 Es，2m 靠中继'的由来", 9.5, VZ.axis, "start");
  return vzSvg(W, H, s);
};

/* 2) 调制模式带宽对比（对数条形） */
WIKI_FIGS["调制模式：FM / SSB / CW 一图流"] = () => {
  // 条形按对数刻度画，右侧标签用真实带宽（50Hz 与 25kHz 差 500 倍，线性画不出来）
  const items = [
    {k:"CW 等幅电报", v:50, f:"≈50 Hz"},
    {k:"FT8", v:50, f:"≈50 Hz（13字符完成QSO）"},
    {k:"SSB 语音", v:2700, f:"≈2.7 kHz"},
    {k:"FM 窄带", v:12500, f:"≈12.5 kHz"},
    {k:"FM 宽带", v:25000, f:"≈25 kHz"},
  ].map(i => ({k:i.k, v:Math.log10(i.v) * 60, fmt:i.f}));
  // 标签统一放右侧留白区，避免长标签被裁
  return vzHBar(items.map(i => ({...i, v:Math.log10(i.v/50) * 55})), {padL:105, w:480}) +
    `<p class="note" style="text-align:center">条长按对数刻度画（50Hz 到 25kHz 差 500 倍）。带宽越窄抗弱信号越强、传输越慢：CW/FT8 能通别人完全听不见的信号，代价是"打字机速度"。</p>`;
};

/* 3) 驻波比 → 反射功率/实际输出 */
WIKI_FIGS["驻波比 VSWR 与阻抗匹配"] = () => {
  const pts = []; for (let x = 1; x <= 6.01; x += 0.25) { const g = (x-1)/(x+1); pts.push({x, y: g*g*100}); }
  return vzLine(pts, {y0:0, y1:100, w:480, h:200, yFmt:v=>v+"%", title:"", xLab:"VSWR 1.0（全匹配）", xLab2:"6.0（危险）", marks:[]}) +
    `<p class="note" style="text-align:center">曲线 = 反射回功放的功率占比。VSWR=2 时约 11%，=3 时约 25%，高驻波持续发射可能烧功放末级。</p>`;
};

/* 4) dB 换算阶梯 */
WIKI_FIGS["增益 dB 与功率换算速记"] = () => {
  const items = [
    {k:"-10 dB", v:10, f:"功率 ÷10"},
    {k:"-3 dB", v:50, f:"÷2（半功率点）"},
    {k:"0 dB", v:100, f:"基准"},
    {k:"+3 dB", v:200, f:"×2"},
    {k:"+6 dB", v:400, f:"×4（高度翻倍≈+6dB）"},
    {k:"+10 dB", v:1000, f:"×10"},
    {k:"+20 dB", v:10000, f:"×100"},
  ];
  return vzHBar(items.map(i=>({k:i.k, v:Math.log10(i.v)*33, fmt:i.f})), {padL:90, w:480}) +
    `<p class="note" style="text-align:center">条长按对数刻度画：每 +10dB = 功率 ×10；天线增益 dBi = dBd + 2.15。</p>`;
};

/* 5) 馈线损耗对比（435MHz / 10m） */
WIKI_FIGS["天线与馈线基础"] = () => {
  const items = [
    {k:"RG-58 细缆", v:3.1, f:"3.1 dB（≈剩一半！）"},
    {k:"7D-FB", v:1.1, f:"1.1 dB"},
    {k:"LMR-400", v:0.85, f:"0.85 dB"},
    {k:"1/2\" 馈管", v:0.55, f:"0.55 dB"},
  ];
  return vzHBar(items, {padL:110, w:480}) +
    `<p class="note" style="text-align:center">435MHz 下 10 米馈线的典型损耗。细缆在 U 段损耗惊人——功率还没出门就先折半。</p>`;
};

/* 6) 中继通联示意 */
WIKI_FIGS["UV 段本地与中继通联"] = () => {
  const W = 480, H = 210;
  let s = `<defs><marker id="arr" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#38b6ff"/></marker>
  <marker id="arr2" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#ff5d7d"/></marker></defs>`;
  const box = (x,y,w,h,t,sub,c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${c}" stroke="${VZ.grid}"/>` + vzText(x+w/2, y+h/2-2, t, 12.5, "#eef3fa", "middle", "700") + vzText(x+w/2, y+h/2+16, sub, 10, VZ.axis);
  s += box(20, 80, 110, 56, "手台 A", "BR1XYZ", "rgba(56,182,255,.12)");
  s += box(185, 60, 110, 56, "中继台", "山顶/高楼", "rgba(46,230,168,.12)");
  s += box(350, 80, 110, 56, "手台 B", "BR2ABC", "rgba(124,92,255,.12)");
  // 上行：A → 中继（斜线上方标注）
  s += `<line x1="130" y1="96" x2="183" y2="86" stroke="#38b6ff" stroke-width="2" marker-end="url(#arr)"/>`;
  s += vzText(150, 70, "上行", 9.5, "#38b6ff", "middle", "700") + vzText(150, 58, "434.500", 9, "#38b6ff", "middle");
  // 下行：中继 → B
  s += `<line x1="297" y1="86" x2="350" y2="96" stroke="#ff5d7d" stroke-width="2" marker-end="url(#arr2)"/>`;
  s += vzText(330, 70, "下行", 9.5, "#ff5d7d", "middle", "700") + vzText(330, 58, "439.500", 9, "#ff5d7d", "middle");
  s += vzText(240, 150, "中继：一根天线同时收 434.5 / 发 439.5，把'听不到'变成'都听得见'", 9.5, VZ.axis, "middle");
  s += vzText(240, 170, "频偏 -5.0MHz（U段常见）· CTCSS 88.5Hz · 紧急频率 433.500 保持畅通", 9.5, "#ffb020", "middle");
  s += vzText(240, 190, "A 发射 = 上行频率 + 亚音；所有人收听 = 下行频率", 9.5, "#cfe0f0", "middle");
  return vzSvg(W, H, s);
};

/* 7) 三类卫星轨道 */
WIKI_FIGS["卫星轨道基础：LEO / IGSO / GEO"] = () => {
  const W = 480, H = 262, cx = 240, cy = 252;
  const orb = (r, color, label, dash) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="1.6" ${dash?`stroke-dasharray="5 5"`:""} opacity=".85"/>` + vzText(cx + r * 0.72, cy - r * 0.72 + 4, label, 10.5, color, "start", "700");
  let s = `<circle cx="${cx}" cy="${cy}" r="30" fill="rgba(56,182,255,.18)" stroke="#38b6ff"/><circle cx="${cx-8}" cy="${cy-6}" r="7" fill="#2ee6a8"/>`;
  s += orb(70, "#38b6ff", "LEO 400–1500km", false);
  s += orb(120, "#ffb020", "IGSO 3.6万km 8字轨迹", true);
  s += orb(175, "#7c5cff", "GEO 3.6万km 静止", false);
  s += vzText(cx, cy + 52, "地球 / 地面站", 10, "#cfe0f0", "middle", "700");
  s += `<circle cx="${cx+70}" cy="${cy-2}" r="5" fill="#38b6ff"/>`;
  s += `<circle cx="${cx+120}" cy="${cy-4}" r="5" fill="#ffb020"/>`;
  s += `<circle cx="${cx+175}" cy="${cy-2}" r="5" fill="#7c5cff"/>`;
  s += vzText(cx, 24, "LEO：单次过境 5–15 分钟 · IGSO：长时间定点可见 · GEO：永远不动", 10, VZ.axis, "middle");
  s += vzText(cx, 40, "守听难度：GEO < IGSO < LEO（要追多普勒）；ISS 在 LEO，145.800MHz", 10, "#9fdcff", "middle");
  return vzSvg(W, H, s);
};

/* 8) 多普勒曲线 */
WIKI_FIGS["多普勒频偏原理与补偿"] = () => {
  const pts = [];
  for (let t = 0; t <= 100; t += 2) {
    const x = t / 50 - 1;                 // -1（AOS）→ 1（LOS）
    const el = Math.sin((t / 100) * Math.PI);   // 仰角 0 → 1 → 0
    const v = Math.cos((t / 100) * Math.PI);    // 径向速度：AOS 接近最快（+），过顶为 0，LOS 远离（-）
    pts.push({x: t, y: v * (0.6 + 0.4 * el) * 3.5});  // kHz，随仰角略减
  }
  return vzLine(pts, {y0:-3.8, y1:3.8, w:480, h:210, yFmt:v=>(v>0?"+":"")+v.toFixed(1)+"k", xLab:"AOS 升出地平线", xLab2:"LOS 落下", marks:[]}) +
    `<p class="note" style="text-align:center">145MHz LEO 过境：接近时频率偏高（+3.5kHz 量级），过顶瞬间归零，离开后偏低。435MHz 漂移约 ±10kHz。策略：AOS 从高频端开始，每 30–60 秒向下追一步。</p>`;
};

/* 9) 半波偶极结构 */
WIKI_FIGS["入门天线 DIY：2m 偶极 / 正 V / 螺旋"] = () => {
  const W = 480, H = 200;
  let s = "";
  const y = 88;
  s += `<rect x="150" y="${y-7}" width="86" height="14" rx="3" fill="rgba(56,182,255,.2)" stroke="#38b6ff"/>`;
  s += `<rect x="110" y="${y-4}" width="40" height="8" rx="3" fill="rgba(255,176,32,.35)" stroke="#ffb020"/>`;
  s += `<rect x="236" y="${y-4}" width="40" height="8" rx="3" fill="rgba(255,176,32,.35)" stroke="#ffb020"/>`;
  s += `<line x1="193" y1="${y}" x2="193" y2="170" stroke="${VZ.axis}" stroke-width="1.6" stroke-dasharray="4 4"/>`;
  s += `<path d="M 193 170 q 0 18 26 18" fill="none" stroke="${VZ.axis}" stroke-width="1.4"/>`;
  s += vzText(226, 196, "同轴馈线 → 电台", 9.5, VZ.axis);
  s += vzText(130, 70, "振子 48.5cm", 10, "#ffb020", "middle") + vzText(256, 70, "振子 48.5cm", 10, "#ffb020", "middle");
  s += vzText(193, 56, "2m 半波偶极：总长 143/f(MHz) 米", 11, "#9fdcff", "middle", "700");
  s += vzText(60, 120, "中点馈电", 9.5, "#38b6ff") + vzText(60, 136, "两头绝缘子", 9.5, VZ.axis);
  s += vzText(400, 120, "水平架设", 9.5, "#cfe0f0") + vzText(400, 136, "离地 ≥λ/4", 9.5, VZ.axis);
  s += vzText(240, 24, "修剪法：先做长 5%，驻波最低点偏低频 → 逐段剪短，直到最低点落在目标频率", 9.5, VZ.axis, "middle");
  return vzSvg(W, H, s);
};

/* 10) 接地拓扑 */
WIKI_FIGS["接地系统与防雷"] = () => {
  const W = 480, H = 222;
  let s = `<defs><marker id="arr3" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#2ee6a8"/></marker></defs>`;
  const box = (x,y,w,t,c) => `<rect x="${x}" y="${y}" width="${w}" height="40" rx="8" fill="${c}" stroke="${VZ.grid}"/>` + vzText(x+w/2, y+24, t, 11, "#eef3fa", "middle", "700");
  s += box(30, 40, 110, "天线/避雷器", "rgba(255,176,32,.12)");
  s += box(185, 40, 110, "同轴浪涌保护", "rgba(46,230,168,.12)");
  s += box(340, 40, 110, "电台外壳", "rgba(56,182,255,.12)");
  s += `<rect x="185" y="140" width="110" height="30" rx="6" fill="rgba(124,92,255,.15)" stroke="#7c5cff"/>` + vzText(240, 160, "接地排（单点）", 10.5, "#cfe0f0", "middle", "700");
  [85, 240, 395].forEach(x => s += `<line x1="${x}" y1="80" x2="240" y2="140" stroke="#2ee6a8" stroke-width="1.8" marker-end="url(#arr3)"/>`);
  s += `<line x1="240" y1="170" x2="240" y2="200" stroke="#7c5cff" stroke-width="2.5"/>` + vzText(258, 214, "接地体（<4Ω 理想）", 9.5, VZ.axis);
  s += vzText(240, 24, "铁律：单点接地 · 线短而粗 · 雷雨断天线（最便宜的保护）", 10.5, "#ffb020", "middle", "700");
  return vzSvg(W, H, s);
};

/* 11) SDR 接收链路 */
WIKI_FIGS["SDR 与软件定义电台入门"] = () => {
  const W = 480, H = 170;
  let s = "";
  const box = (x, w, t, c, sub) => `<rect x="${x}" y="55" width="${w}" height="44" rx="8" fill="${c}" stroke="${VZ.grid}"/>` + vzText(x+w/2, 74, t, 10.5, "#eef3fa", "middle", "700") + vzText(x+w/2, 90, sub, 9, VZ.axis);
  s += box(20, 100, "天线", "rgba(56,182,255,.12)", "信号源头");
  s += box(130, 100, "LNA 低噪放", "rgba(46,230,168,.12)", "紧贴天线装");
  s += box(250, 100, "SDR", "rgba(124,92,255,.12)", "USB 采样");
  s += box(370, 90, "软件解码", "rgba(255,176,32,.12)", "电脑/手机");
  s += `<line x1="120" y1="77" x2="130" y2="77" stroke="#2ee6a8" stroke-width="2"/><line x1="230" y1="77" x2="250" y2="77" stroke="#2ee6a8" stroke-width="2"/><line x1="350" y1="77" x2="370" y2="77" stroke="#2ee6a8" stroke-width="2"/>`;
  s += vzText(240, 30, "顺序铁律：先放大、后传输 —— LNA 必须紧贴天线，而不是放在电脑旁边", 10.5, "#ffb020", "middle", "700");
  s += vzText(240, 130, "软件生态：SDR#（Win 入门）· SDR++ · GQRX（Linux）· OpenWebRX（自建网页多人共用）", 9.5, VZ.axis, "middle");
  s += vzText(240, 150, "RTL-SDR 覆盖 24MHz–1.7GHz；收短波需 Direct Sampling 或上变频", 9.5, "#9fdcff", "middle");
  return vzSvg(W, H, s);
};

/* 12) ISS 过境仰角曲线 */
WIKI_FIGS["ARISS / ISS 通联与 SSTV 接收"] = () => {
  const pts = [];
  for (let t = 0; t <= 100; t += 2) {
    const x = t / 100 * Math.PI;
    pts.push({x: t, y: Math.sin(x) * 60});
  }
  return vzLine(pts, {y0:0, y1:70, w:480, h:190, yFmt:v=>Math.round(v)+"°", xLab:"AOS 0 分钟", xLab2:"LOS 约 10 分钟", marks:[]}) +
    `<p class="note" style="text-align:center">ISS 一次典型过境的仰角曲线（最高 60° 的好过境）。提前 5 分钟就位：FM 模式、亚音关、145.800MHz，手机开 Robot36 等 SSTV App 即可收图。</p>`;
};

/* 搜索：有关键词时自动展开命中的词条 */
function vzWikiAutoOpen(kw){
  if (!kw || !kw.trim()) return;
  setTimeout(() => {
    document.querySelectorAll("#wikiList .accordion-item").forEach(it => {
      const body = it.querySelector(".accordion-body");
      if (body && body.hidden) it.querySelector(".accordion-head").click();
    });
  }, 30);
}

/* 注入器：监控 #wikiList 变化，把配图插入对应词条折叠体 */
function vzWikiInject(){
  const list = document.getElementById("wikiList");
  if (!list) return;
  const inject = () => {
    list.querySelectorAll(".accordion-item").forEach(item => {
      const head = item.querySelector(".accordion-head span");
      const body = item.querySelector(".accordion-body");
      if (!head || !body || body.dataset.figDone) return;
      const fig = WIKI_FIGS[head.textContent.trim()];
      if (fig) {
        body.dataset.figDone = "1";
        const text = body.innerHTML;
        body.innerHTML =
          `<div class="wiki-toggle"><button class="wk-btn on" data-v="fig">图解</button><button class="wk-btn" data-v="txt">文字</button></div>` +
          `<div class="wiki-fig">${fig()}</div>` +
          `<div class="wiki-txt" hidden>${text}</div>`;
        body.querySelectorAll(".wk-btn").forEach(btn => btn.addEventListener("click", () => {
          const figOn = btn.dataset.v === "fig";
          body.querySelector(".wiki-fig").hidden = !figOn;
          body.querySelector(".wiki-txt").hidden = figOn;
          body.querySelectorAll(".wk-btn").forEach(x => x.classList.toggle("on", x === btn));
        }));
      }
    });
  };
  inject();
  new MutationObserver(inject).observe(list, {childList: true, subtree: false});
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", vzWikiInject);
else vzWikiInject();

/* 13) FT8 时序 */
WIKI_FIGS["FT8/WSJT-X 入门"] = () => {
  const W = 480, H = 170;
  let s = "";
  for (let i = 0; i < 2; i++) {
    const x0 = 40 + i * 220;
    s += `<rect x="${x0}" y="40" width="90" height="26" rx="5" fill="rgba(46,230,168,.2)" stroke="#2ee6a8"/>` + vzText(x0+45, 57, i? "台 B 发" : "台 A 发", 10.5, "#cfe0f0", "middle", "700");
    s += `<rect x="${x0+95}" y="40" width="90" height="26" rx="5" fill="rgba(124,92,255,.2)" stroke="#7c5cff"/>` + vzText(x0+140, 57, i? "台 A 回" : "台 B 收", 10.5, "#cfe0f0", "middle", "700");
  }
  // 底部时间轴：两个 15 秒周期
  s += `<line x1="40" y1="104" x2="440" y2="104" stroke="${VZ.axis}" stroke-width="1.2"/>`;
  [[40,"0s"],[150,"15s"],[260,"30s"],[370,"45s"],[440,"60s"]].forEach(([x,t]) => {
    s += `<line x1="${x}" y1="100" x2="${x}" y2="108" stroke="${VZ.axis}"/>` + vzText(x, 120, t, 8.5, VZ.axis);
  });
  s += vzText(95, 96, "发 13s + 空 2s", 8.5, "#2ee6a8") + vzText(315, 96, "发 13s + 空 2s", 8.5, "#7c5cff");
  s += vzText(240, 26, "FT8：15 秒一个周期，13 秒收/发交替，13 字符完成一次 QSO", 10.5, "#9fdcff", "middle", "700");
  s += vzText(240, 142, "信号 -20dB 也能解码（人耳完全听不见）；电脑对时必须 ±1 秒内", 9.5, "#ffb020", "middle");
  s += vzText(240, 160, "常用频率：14.074 / 7.074 / 50.313 MHz", 9.5, VZ.axis, "middle");
  return vzSvg(W, H, s);
};

/* 14) APRS 链路 */
WIKI_FIGS["APRS 原理与玩法"] = () => {
  const W = 480, H = 150;
  let s = "";
  const box = (x, w, t, c) => `<rect x="${x}" y="45" width="${w}" height="40" rx="8" fill="${c}" stroke="${VZ.grid}"/>` + vzText(x+w/2, 69, t, 10.5, "#eef3fa", "middle", "700");
  s += box(20, 105, "车台+GPS", "rgba(56,182,255,.12)");
  s += box(150, 105, "APRS 中继", "rgba(46,230,168,.12)");
  s += box(280, 90, "IGate", "rgba(124,92,255,.12)");
  s += box(395, 70, "互联网", "rgba(255,176,32,.12)");
  [125,255,370].forEach((x,i)=> s += `<line x1="${x}" y1="65" x2="${x+25}" y2="65" stroke="#2ee6a8" stroke-width="2"/>`);
  s += vzText(240, 24, "位置信标 144.640–144.660MHz → digipeater → IGate → aprs.fi 全球可见", 10.5, "#9fdcff", "middle", "700");
  s += vzText(240, 110, "玩法：车迹跟踪 · 气象站 · 短消息 · ISS 上 145.825 也能发信标", 9.5, VZ.axis, "middle");
  s += vzText(240, 132, "频率因地区而异，发信标前先查当地 APRS 频率", 9.5, "#ffb020", "middle");
  return vzSvg(W, H, s);
};

/* 15) 太阳活动指数（周期曲线 + 频段建议） */
WIKI_FIGS["太阳活动指数 SSN/K指数/A指数"] = () => {
  const pts = [];
  for (let y = 0; y <= 22; y += 0.5) {
    const v = 45 + 80 * Math.sin((y - 3) / 22 * 2 * Math.PI) + 16 * Math.sin(y * 2.1);
    pts.push({x: y, y: Math.max(8, Math.round(v))});
  }
  const chart = vzLine(pts, {y0:0, y1:170, w:480, h:190, yFmt:v=>Math.round(v), xLab:"第 0 年", xLab2:"第 22 年（约两个 11 年周期）", marks:[]});
  // 频段建议条
  const W = 480, H = 96;
  let s = `<rect x="20" y="16" width="200" height="56" rx="10" fill="rgba(255,176,32,.12)" stroke="#ffb020"/>`;
  s += vzText(120, 40, "高年（SSN>100）", 11, "#ffb020", "middle", "700");
  s += vzText(120, 60, "10m/6m DX 活跃，15/12m 也常开", 9.5, "#cfe0f0", "middle");
  s += `<rect x="260" y="16" width="200" height="56" rx="10" fill="rgba(56,182,255,.10)" stroke="#38b6ff"/>`;
  s += vzText(360, 40, "低年（SSN<30）", 11, "#38b6ff", "middle", "700");
  s += vzText(360, 60, "靠 40/80m 夜间，20m 白天短窗口", 9.5, "#cfe0f0", "middle");
  s += vzText(240, 90, "K 指数 <3 且 A 指数 <10 时传播最干净稳定；K≥5 有地磁暴，可能全频段衰落", 9.5, VZ.axis, "middle");
  return chart + vzSvg(W, H, s);
};

/* 16) 中继原理：频偏与亚音 */
WIKI_FIGS["中继台工作原理"] = () => {
  const W = 480, H = 170;
  let s = `<defs><marker id="arr4" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#38b6ff"/></marker></defs>`;
  // 接收→解码→发射 三步
  const box=(x,w,t,c,sub)=>`<rect x="${x}" y="50" width="${w}" height="46" rx="8" fill="${c}" stroke="${VZ.grid}"/>`+vzText(x+w/2,70,t,10.5,"#eef3fa","middle","700")+vzText(x+w/2,88,sub,9,VZ.axis);
  s += box(20, 140, "① 接收机", "rgba(56,182,255,.12)", "收 434.x 上行+亚音");
  s += box(170, 140, "② 双工器/控制器", "rgba(46,230,168,.12)", "一根天线同时收发");
  s += box(320, 140, "③ 发射机", "rgba(124,92,255,.12)", "发 439.x 大功率");
  s += `<line x1="160" y1="73" x2="170" y2="73" stroke="#2ee6a8" stroke-width="2"/><line x1="310" y1="73" x2="320" y2="73" stroke="#2ee6a8" stroke-width="2"/>`;
  s += vzText(240, 26, "亚音 = 中继的门禁：没带正确 CTCSS，中继装作没听见你", 10.5, "#ffb020", "middle", "700");
  s += vzText(240, 125, "双工器让一根天线同时收（434.x）发（439.x）互不干扰", 9.5, VZ.axis, "middle");
  s += vzText(240, 148, "忘记设上行亚音 = '收得到中继但叫不开它' 的最常见原因", 9.5, "#ff5d7d", "middle");
  return vzSvg(W, H, s);
};

/* 17) Es 季节分布（月历热度） */
WIKI_FIGS["V段反常传播（Es）"] = () => {
  const W = 480, H = 242;
  const months = ["1月","2月","3月","4月","5月","6月","7月","8月","9月","10月","11月","12月"];
  const heat = [0.1, 0.12, 0.3, 0.5, 0.8, 1.0, 0.95, 0.85, 0.4, 0.2, 0.12, 0.1];
  let s = vzText(240, 22, "Es 高发月份（北半球，越亮越活跃）", 10.5, "#9fdcff", "middle", "700");
  const cw = 36, ch = 52, y0 = 44;
  months.forEach((m, i) => {
    const h = heat[i], x = 26 + i * cw, hh = 10 + h * (ch - 10);
    s += `<rect x="${x}" y="${y0 + ch - hh}" width="${cw - 6}" height="${hh}" rx="5" fill="#38b6ff" opacity="${(0.18 + h * 0.82).toFixed(2)}"/>`;
    s += vzText(x + (cw - 6) / 2, y0 + ch + 14, m, 8.5, "#cfe0f0");
    if (h >= 0.8) s += vzText(x + (cw - 6) / 2, y0 + ch - hh - 5, "峰", 9, "#ffb020", "middle", "700");
  });
  s += `<line x1="26" y1="${y0 + ch}" x2="${W - 26}" y2="${y0 + ch}" stroke="${VZ.axis}"/>`;
  s += vzText(240, 134, "5–8 月最热闹，7 月前后最猛；上午寂静、下午突发的『惊变』很常见", 9.5, "#ffb020", "middle");
  // 跳距示意（单独一行弧线 + 两端方框）
  const box=(x,w,t,c)=>`<rect x="${x}" y="188" width="${w}" height="30" rx="7" fill="${c}" stroke="${VZ.grid}"/>`+vzText(x+w/2,207,t,10,"#eef3fa","middle","700");
  s += box(26, 96, "你的手台", "rgba(56,182,255,.12)");
  s += box(356, 100, "1000–2000km 外", "rgba(46,230,168,.12)");
  s += `<path d="M 122 190 Q 239 150 356 190" fill="none" stroke="#2ee6a8" stroke-width="2"/>`;
  s += vzText(239, 168, "Es 云 ≈ 临时镜子", 9.5, "#2ee6a8", "middle", "700");
  s += vzText(240, 234, "蹲守：6m 段 + 2m 信标常开；发现异常满屏信号立即呼叫；关注 Es 预报与爱好者群消息", 9.5, VZ.axis, "middle");
  return vzSvg(W, H, s);
};

/* 18) DMR 时隙/色码/组呼 */
WIKI_FIGS["数字中继 DMR：时隙/色码/组呼"] = () => {
  const W = 480, H = 230;
  let s = "";
  // 两条时隙并行
  s += vzText(240, 24, "一条 439.575 载波 = 两个并行『虚拟中继』", 10.5, "#9fdcff", "middle", "700");
  s += `<rect x="30" y="40" width="420" height="40" rx="8" fill="rgba(56,182,255,.10)" stroke="#38b6ff"/>`;
  s += vzText(50, 64, "TS1", 12, "#38b6ff", "start", "800") + vzText(150, 64, "全国组 TG460 · 小李在说", 10, "#cfe0f0", "start");
  s += `<rect x="30" y="88" width="420" height="40" rx="8" fill="rgba(46,230,168,.10)" stroke="#2ee6a8"/>`;
  s += vzText(50, 112, "TS2", 12, "#2ee6a8", "start", "800") + vzText(150, 112, "本地组 TG7 · 老王在说", 10, "#cfe0f0", "start");
  s += vzText(240, 146, "同一频率、同一时刻，两路人马互不干扰 —— 数字中继容量 ×2 的秘密", 9.5, VZ.axis, "middle");
  // 写频参数卡
  s += `<rect x="60" y="162" width="360" height="34" rx="8" fill="rgba(255,176,32,.10)" stroke="#ffb020"/>`;
  s += vzText(240, 184, "写频示例：439.575 · TS2 · CC5 · TG460027", 11, "#ffb020", "middle", "700");
  s += vzText(240, 214, "色码 CC = 数字版亚音（0–15，必须与中继一致）· 组呼 TG = 虚拟频道 · 手机装 DroidStar 可先联网试听", 9.5, "#cfe0f0", "middle");
  return vzSvg(W, H, s);
};

/* 19) QSL 换卡流程 */
WIKI_FIGS["QSL 换卡流程（纸质/电子/eQSL/LoTW）"] = () => {
  const W = 480, H = 262;
  let s = "";
  const box=(x,y,w,h,t,sub,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="${c}" stroke="${VZ.grid}"/>`+vzText(x+w/2,y+h/2-3,t,10.5,"#eef3fa","middle","700")+(sub?vzText(x+w/2,y+h/2+14,sub,8.5,VZ.axis):"");
  s += box(180, 16, 120, 38, "① QSO 通联", "呼号/时间/波段", "rgba(56,182,255,.12)");
  s += box(180, 70, 120, 38, "② 记日志", "纸笔或本站工具⑩", "rgba(56,182,255,.12)");
  s += `<line x1="240" y1="54" x2="240" y2="70" stroke="#38b6ff" stroke-width="2"/>`;
  s += `<line x1="240" y1="108" x2="240" y2="126" stroke="${VZ.axis}" stroke-width="1.3"/>`;
  s += `<rect x="112" y="112" width="256" height="20" rx="6" fill="#0b1220"/>`;
  s += vzText(240, 126, "③ 三条换卡路线（可同时进行）", 9.5, "#9fdcff", "middle", "700");
  // 三分支
  s += box(26, 140, 132, 44, "纸质卡", "打印 / 委托 bureau", "rgba(255,176,32,.10)");
  s += box(174, 140, 132, 44, "eQSL.cc", "电子卡，秒收秒发", "rgba(46,230,168,.10)");
  s += box(322, 140, 132, 44, "LoTW", "ARRL 官方，权重最高", "rgba(124,92,255,.10)");
  [[120,128,92,140],[240,132,240,140],[360,128,388,140]].forEach(([x1,y1,x2,y2])=>s+=`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${VZ.axis}" stroke-width="1.3"/>`);
  s += box(110, 200, 260, 34, "④ 确认数够了 → 兑 DXCC / WAS 等奖项", "", "rgba(255,93,125,.10)");
  s += `<line x1="92" y1="184" x2="160" y2="200" stroke="${VZ.axis}" stroke-width="1.2"/><line x1="240" y1="184" x2="240" y2="200" stroke="${VZ.axis}" stroke-width="1.2"/><line x1="388" y1="184" x2="320" y2="200" stroke="${VZ.axis}" stroke-width="1.2"/>`;
  s += vzText(240, 252, "建议：日志尽早录进 LoTW —— 一张『实体卡』抵不过 LoTW 一行确认的公信力", 9.5, "#ffb020", "middle");
  return vzSvg(W, H, s);
};

/* 多普勒自动补偿：SGP4 斜距变化率 → 频偏曲线 + 追频表 + 预演实时读数 */
let __dpCache = null;   // {t0, span, pts:[{t,el,az,shiftK}], fMHz}
function dopplerSample(sat, tMs, st){
  const rngA = SatMath.elAz(sat, new Date(tMs - 2500), st).rng;
  const rngB = SatMath.elAz(sat, new Date(tMs + 2500), st).rng;
  return (rngB - rngA) / 5;                        // km/s（中差分）
}
function renderDoppler(p){
  const block = document.getElementById("dopplerBlock");
  if (!block) return;
  const sel = document.getElementById("satSel");
  const sList = window.__satList || (typeof SATS !== "undefined" ? SATS : []);
  const sat = (sel && sel.value !== "" && sList[+sel.value]) ? sList[+sel.value] : null;
  const st = (typeof SatMath !== "undefined" && SatMath.station) ? SatMath.station() : null;
  const fIn = document.getElementById("dpSatFreq");
  if (!p || !p.samples || p.samples.length < 2 || !sat || !st) { block.hidden = true; __dpCache = null; return; }
  const fMHz = (fIn && +fIn.value > 0) ? +fIn.value : (parseFloat(sat.freq) || 145.8);
  if (fIn && !(+fIn.value > 0)) fIn.value = fMHz.toFixed(3);
  const C = 299792.458;                             // km/s
  const t0 = +p.start, t1 = +p.end, span = t1 - t0;
  const N = 64, pts = [];
  for (let i = 0; i <= N; i++) {
    const t = t0 + span * i / N;
    const r = SatMath.elAz(sat, new Date(t), st);
    const shiftK = -(dopplerSample(sat, t, st) / C) * fMHz * 1e3;   // kHz（接近为正）
    pts.push({ t, el: r.el, az: r.az, shiftK });
  }
  const peak = Math.max(...pts.map(q => Math.abs(q.shiftK)), 0.001);
  const yPad = Math.ceil(peak * 1.12 * 10) / 10;
  const name = sel.selectedOptions[0] ? sel.selectedOptions[0].textContent.split("（")[0] : sat.name;
  __dpCache = { t0, span, pts, fMHz };
  const at = t => {
    const k = Math.max(0, Math.min(1, (t - t0) / span));
    const i = Math.min(pts.length - 2, Math.floor(k * (pts.length - 1)));
    const a = pts[i], b = pts[i + 1], w = k * (pts.length - 1) - i;
    return { shiftK: a.shiftK + (b.shiftK - a.shiftK) * w, el: a.el + (b.el - a.el) * w };
  };
  window.__dopplerAt = at;

  const curveEl = document.getElementById("dpCurve"), tabEl = document.getElementById("dpTable");
  const fmtK = v => (v >= 0 ? "+" : "") + v.toFixed(1);
  curveEl.innerHTML = vzLine(pts.map(q => ({ x: (q.t - t0) / 60000, y: q.shiftK })), {
    y0: -yPad, y1: yPad, yFmt: fmtK,
    title: `频偏 kHz · ${name} @ ${fMHz.toFixed(3)} MHz`,
    xLab: "AOS", xLab2: "LOS", color: "#ffb020"
  });
  // 追频表：≤6 分钟过境逐 30 秒一行，≤14 分钟逐分钟，更长按 13 等分
  const stepMs = span <= 6 * 60000 ? 30000 : (span <= 14 * 60000 ? 60000 : span / 13);
  const rows = [];
  for (let t = t0; t <= t1 + 1; t += stepMs) {
    const q = at(Math.min(t, t1));
    rows.push({ t: new Date(Math.min(t, t1)), el: q.el, shiftK: q.shiftK });
  }
  tabEl.innerHTML = `<div class="table-wrap"><table>
    <thead><tr><th>时刻</th><th>仰角</th><th>频偏</th><th>应调频率（接收）</th></tr></thead>
    <tbody>${rows.map(r => `<tr><td>${r.t.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", second: stepMs < 60000 ? "2-digit" : undefined })}</td><td>${r.el.toFixed(0)}°</td><td>${fmtK(r.shiftK)} kHz</td><td><b>${(fMHz + r.shiftK / 1000).toFixed(4)}</b> MHz</td></tr>`).join("")}</tbody>
  </table></div>
  <p class="note">AOS 瞬间频偏 <b style="color:#2ee6a8">${fmtK(pts[0].shiftK)} kHz</b>，LOS 时 <b style="color:#ff5d7d">${fmtK(pts[pts.length - 1].shiftK)} kHz</b>，全程摆幅 ${(peak * 2).toFixed(1)} kHz @ ${fMHz.toFixed(3)} MHz。</p>`;

  const live = document.getElementById("dpLive");
  window.__dopplerLive = t => {
    if (!__dpCache) return;
    const q = at(t);
    live.innerHTML = `当前应调 <b>${(fMHz + q.shiftK / 1000).toFixed(4)} MHz</b>（频偏 ${fmtK(q.shiftK)} kHz · 仰角 ${q.el.toFixed(0)}°）`;
  };
  live.innerHTML = `点「随预演」后，这里实时显示该调到的频率`;
  block.hidden = false;
}
