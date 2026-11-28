/* ============ 工具箱交互 ============ */
const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

/* ---- ① 频率换算 ---- */
function initFreqTool(){
  const sel = $("#fqTone");
  CTCSS.forEach(t => sel.insertAdjacentHTML("beforeend", `<option value="${t}">${t} Hz</option>`));
  sel.value = "88.5";
  $("#fqCalc").addEventListener("click", () => {
    const f = parseFloat($("#fqBase").value), dir = $("#fqShiftDir").value;
    const sh = parseFloat($("#fqShift").value), tone = sel.value;
    if (!f || f <= 0) { $("#fqResult").innerHTML = "⚠️ 请输入有效频率"; return; }
    let out = `工作频率：<b>${f.toFixed(4)} MHz</b>\n`;
    if (dir === "0") {
      out += `模式：<b>直频</b>（无中继）\n频偏：无\n亚音：${tone ? "CTCSS " + tone + " Hz" : "无"}\n`;
    } else {
      // 约定：输入的是“接收/下行频率”，负偏时本台发射=下行−偏移，正偏时=下行+偏移
      const txUp = dir === "-" ? f - sh : f + sh;
      out += `中继下行（本台接收）：<b>${f.toFixed(4)} MHz</b>\n中继上行（本台发射）：<b>${txUp.toFixed(4)} MHz</b>\n频偏：${dir === "-" ? "−" : "＋"}${sh} MHz\n亚音：${tone ? "CTCSS " + tone + " Hz" : "无（部分中继必需，请核实）"}\n`;
    }
    out += `\n💡 写频口诀：先设接收频率 → 再设频偏方向与量值 → 最后设亚音。`;
    $("#fqResult").textContent = "";
    $("#fqResult").innerHTML = out.replace(/\n/g, "<br>");
  });
}

/* ---- ② 中继查询 ---- */
function initRepeater(){
  /* 数据策略：
     · 内置 REPEATERS 作为离线示例库（保证 file:// 可用）
     · 若能访问 /api/repeaters，则用官方每日更新数据覆盖，并显示更新时间/条数/来源
     · 用户本地新增（提交或 CSV 导入）单独存 localStorage，优先级最高        */
  const LOCAL_KEY = "ham_rep_local";
  const localRows = () => { try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]"); } catch { return []; } };
  const saveLocal = l => localStorage.setItem(LOCAL_KEY, JSON.stringify(l));

  let rows = REPEATERS.slice();     // 当前展示数据
  let meta = { source: "内置示例库", count: rows.length, total: rows.length, updatedAt: null, tier: "sample" };

  const pSel = $("#repProv"), cSel = $("#repCity");
  const metaText = () => {
    const when = meta.updatedAt ? new Date(meta.updatedAt).toLocaleString("zh-CN", { hour12: false }) : "—";
    const add = meta.count < meta.total ? `（另含示例/本机补录 ${meta.total - meta.count} 条）` : "";
    if (meta.tier === "official") return `每日更新库 · 更新于 ${when} · 官方 ${meta.count} 条，可查 ${meta.total} 条${add}`;
    if (meta.tier === "local") return `本机数据 · 共 ${meta.total} 条`;
    return `示例库 · 共 ${meta.total} 条（连接协同服务后可每日自动更新官方数据）`;
  };
  function paintMeta(){
    const box = $("#repMeta"), txt = $("#repMetaText");
    if (!box || !txt) return;
    txt.textContent = metaText();
    box.className = "rep-meta " + (meta.tier === "official" ? "ok" : meta.tier === "local" ? "warn" : "sample");
  }

  /* 省份下拉：value 恒为省份名，标签带条数；整体重建，避免重复叠加 */
  function rebuildSelectors(){
    const cnt = {};
    rows.forEach(r => { cnt[r.prov] = (cnt[r.prov] || 0) + 1; });
    const provs = Object.keys(cnt).sort((a,b)=>a.localeCompare(b,"zh"));
    const curP = pSel.value;
    pSel.innerHTML = provs.map(p => `<option value="${p}"${p===curP?" selected":""}>${p}(${cnt[p]})</option>`).join("");
    if (!provs.includes(curP) && provs.length) { pSel.value = provs[0]; }
    fillCities();
  }
  function fillCities(){
    const cities = [...new Set(rows.filter(r => r.prov === pSel.value).map(r => r.city))];
    const curC = cSel.value;
    cSel.innerHTML = `<option value="">全部城市</option>` + cities.map(c => `<option${c===curC?" selected":""}>${c}</option>`).join("");
  }

  function renderRep(){
    const prov = pSel.value, city = cSel.value, band = $("#repBand").value, kw = $("#repKw").value.trim().toUpperCase();
    let list = rows.filter(r => r.prov === prov && (!city || r.city === city));
    if (band) list = list.filter(r => r.band === band);
    if (kw) list = list.filter(r => `${r.call}${r.up}${r.down}${r.note||""}${r.modeDetail||""}`.toUpperCase().includes(kw));
    window.HAM_REP_STATE = { rows, meta, drawn: false };
    if (typeof vzDrawRepDist === "function" && !window.HAM_REP_STATE.drawn) {
      window.HAM_REP_STATE.drawn = true;
      try { vzDrawRepDist(rows); } catch (e) { console.warn("[中继] 省份分布绘制失败", e); }
    }
    $("#repTable").innerHTML = `<tr><th>城市</th><th>频段</th><th>上行(发射)</th><th>下行(接收)</th><th>频偏</th><th>亚音/色码</th><th>呼号 / 模式</th></tr>` +
      (list.length ? list.map(r => `<tr>
        <td>${r.city}</td>
        <td><span class="badge">${r.band}</span></td>
        <td>${(+r.up).toFixed(3)}</td>
        <td>${(+r.down).toFixed(3)}</td>
        <td>${r.offset || (r.down - r.up > 0 ? "+" : "") + (r.down - r.up).toFixed(1)}</td>
        <td>${r.tone ? r.tone + " Hz" : r.dcs ? "DCS " + r.dcs : r.cc ? "CC " + r.cc : "—"}</td>
        <td>${r.call || ""} <span class="note">${r.modeDetail || r.mode || ""}</span></td>
      </tr>`).join("")
      : `<tr><td colspan="7">无匹配记录${meta.tier === "sample" ? "（可连接协同服务获取官方数据，或用 CSV 导入本地中继库）" : ""}</td></tr>`);
    paintMeta();
  }

  /* --- 载入远程官方数据 --- */
  async function loadRemote(){
    // file:// 直开且没配置服务器时，直接跳过（避免无意义的跨域报错）
    const savedHub = localStorage.getItem("ham_hub_url") || "";
    if (!location.protocol.startsWith("http") && !savedHub) { paintMeta(); return; }
    const base = location.protocol.startsWith("http") ? "" : savedHub.replace(/^ws/, "http");
    const url = base ? base.replace(/\/$/, "") + "/api/repeaters" : "/api/repeaters";
    try {
      const r = await fetch(url, { cache: "no-store" });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const d = await r.json();
      if (!d.items || !d.items.length) throw new Error("空数据");
      const official = d.items.map(x => ({
        prov: x.prov, city: x.city, band: x.band, up: x.up, down: x.down,
        offset: x.offset, tone: x.tone || "", dcs: x.dcs || "", cc: x.cc || "",
        mode: x.mode || "", modeDetail: x.modeDetail || "", call: x.call || "", note: x.note || "",
        tier: x.tier || "official",
      }));
      // 合并：本地新增 → 官方 → 内置示例（同频去重）
      const key = r => `${r.prov}|${r.city}|${(+r.up).toFixed(4)}|${(+r.down).toFixed(4)}`;
      const seen = new Set();
      rows = [];
      [...localRows(), ...official, ...REPEATERS].forEach(r => {
        const k = key(r);
        if (seen.has(k)) return;
        seen.add(k); rows.push(r);
      });
      meta = { source: "official", count: official.length, total: rows.length, updatedAt: d.meta?.updatedAt || null, tier: "official", errors: d.meta?.errors || [] };
      rebuildSelectors(); renderRep();
      console.log(`[中继] 已载入官方数据 ${official.length} 条，合并后 ${rows.length} 条`);
    } catch (e) {
      console.warn("[中继] 官方数据不可用，使用本地/示例库：", e.message);
      paintMeta();
    }
  }

  pSel.addEventListener("change", () => { fillCities(); renderRep(); });
  cSel.addEventListener("change", renderRep);
  $("#repBand").addEventListener("change", renderRep);
  $("#repKw").addEventListener("input", renderRep);

  rebuildSelectors();
  renderRep();
  loadRemote();

  /* --- 提交本地中继 --- */
  const form = $("#repForm");
  $("#repAdd").addEventListener("click", () => { form.hidden = !form.hidden; if (!form.hidden) $("#rpProv").focus(); });
  $("#rpCancel").addEventListener("click", () => { form.hidden = true; });
  $("#rpSubmit").addEventListener("click", async () => {
    const prov = $("#rpProv").value.trim(), city = $("#rpCity").value.trim() || prov;
    const up = parseFloat($("#rpUp").value), down = parseFloat($("#rpDown").value);
    if (!prov || !up || !down) return toast("省份和上下行频率必填");
    if (!((up >= 144 && up <= 148) || (up >= 430 && up <= 440))) return toast("上行需在 144–148 或 430–440 MHz 内");
    const rec = {
      prov, city, band: up < 148 ? "V段" : "U段", up, down,
      offset: (down - up > 0 ? "+" : "") + (down - up).toFixed(1),
      tone: $("#rpTone").value.trim(), dcs: "", cc: "",
      mode: "模拟", modeDetail: "本机补录", call: $("#rpCall").value.trim().toUpperCase(), note: "本机补录",
    };
    const l = localRows(); l.push(rec); saveLocal(l);
    meta.tier = meta.tier === "official" ? "official" : "local";
    rows.push(rec); meta.total = rows.length;
    rebuildSelectors();
    pSel.value = prov; fillCities(); renderRep();
    form.hidden = true;
    // 判断服务端是否可达：可达→进入待审队列；不可达→给出可直接并入人工库的 CSV 行
    submitRemote(rec).then(r => {
      if (r && r.ok) toast(r.dup ? "该频率已在待审队列中" : "已保存本机，并提交服务端审核（通过后进入每日更新库）");
      else copyCsvLine(rec);
    });
  });

  function copyCsvLine(rec){
    const line = [rec.prov, rec.city, rec.up, rec.down, rec.tone || "", rec.modeDetail, rec.call || "", "本站补录"].join(",");
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(line).then(
        () => toast("已存本机；CSV 行已复制，可并入 data/repeaters-manual.csv 长期收录"),
        () => toast("已保存到本机中继库（未连接服务端，未共享给他人）"));
    } else toast("已保存到本机中继库（未连接服务端，未共享给他人）");
  }

  /* 提交到服务端待审队列（POST /api/repeaters/submit） */
  async function submitRemote(rec){
    const savedHub = localStorage.getItem("ham_hub_url") || "";
    if (!location.protocol.startsWith("http") && !savedHub) return null;
    const base = location.protocol.startsWith("http") ? "" : savedHub.replace(/^ws/, "http").replace(/\/$/, "");
    try {
      const r = await fetch(base + "/api/repeaters/submit", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ prov: rec.prov, city: rec.city, up: rec.up, down: rec.down, tone: rec.tone, call: rec.call, note: rec.note }),
      });
      return await r.json();
    } catch { return null; }
  }

  /* --- 导出 / 导入 CSV --- */
  $("#repExport").addEventListener("click", () => {
    const prov = pSel.value;
    const list = rows.filter(r => !prov || r.prov === prov);
    const head = "省份,城市,上行,下行,亚音,模式,呼号,备注";
    const body = list.map(r => [r.prov, r.city, r.up, r.down, r.tone || "", r.modeDetail || r.mode || "", r.call || "", r.note || ""].join(",")).join("\n");
    downloadFile(`中继库-${prov || "全国"}.csv`, head + "\n" + body, "text/csv");
    toast(`已导出 ${list.length} 条`);
  });
  $("#repImport").addEventListener("change", e => {
    const f = e.target.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      const lines = String(rd.result).split(/\r?\n/).filter(x => x.trim());
      const l = localRows(); let n = 0;
      lines.forEach((line, i) => {
        if (i === 0 && /省份|prov/i.test(line)) return;
        const c = line.split(",");
        if (c.length < 4) return;
        const up = parseFloat(c[2]), down = parseFloat(c[3]);
        if (!c[0] || !up || !down) return;
        l.push({ prov: c[0].trim(), city: (c[1] || c[0]).trim(), band: up < 148 ? "V段" : "U段",
          up, down, offset: (down - up > 0 ? "+" : "") + (down - up).toFixed(1),
          tone: (c[4] || "").trim(), dcs: "", cc: "", mode: "模拟",
          modeDetail: (c[5] || "").trim(), call: (c[6] || "").trim(), note: (c[7] || "CSV 导入").trim() });
        n++;
      });
      saveLocal(l);
      meta.tier = "local";
      rows = [...rows, ...l.slice(-n)]; meta.total = rows.length;
      rebuildSelectors(); renderRep();
      toast(n ? `已导入 ${n} 条到本机中继库` : "没有识别到有效数据，请检查格式");
    };
    rd.readAsText(f, "utf-8");
    e.target.value = "";
  });
}

/* ---- ③ 合法频段 ---- */
function initBands(){
  $("#bandTable").innerHTML = `<tr><th>频段</th><th>频率</th><th>A类功率参考</th><th>用途说明</th><th>等级</th></tr>` +
    BANDS.map(b => `<tr><td>${b[0]}</td><td>${b[1]}</td><td>${b[2]}</td><td>${b[3]}</td><td>${b[4]}</td></tr>`).join("");
}

/* ---- ④ 天线计算 ---- */
function initAntenna(){
  $("#antCalc").addEventListener("click", () => {
    const f = parseFloat($("#antFreq").value), vf = parseFloat($("#antVf").value) || 0.95, t = $("#antType").value;
    if (!f || f <= 0) { $("#antResult").textContent = "⚠️ 请输入有效频率"; return; }
    const lambda = 300 / f;              // 自由空间波长 m
    const half = 143 / f * vf;           // 半波偶极总长（考虑末端效应 143）
    const quarter = 71.3 / f * vf;       // λ/4
    let out = `频率 <b>${f} MHz</b> ｜ 波长 λ ≈ ${lambda.toFixed(3)} m\n`;
    if (t === "dipole") out += `半波偶极总长：<b>${half.toFixed(3)} m</b>\n两臂各：${(half/2).toFixed(3)} m（中点馈电，水平架设）`;
    else if (t === "vee") out += `正 V 偶极总长：<b>${half.toFixed(3)} m</b>（两臂各 ${(half/2).toFixed(3)} m）\n张角建议 90°~120°，张角越小方向性越强、越接近水平偶极。`;
    else if (t === "whip") out += `λ/4 鞭状/吸盘长度：<b>${quarter.toFixed(3)} m</b>\n需要地网（车顶/金属地板/4 根 45° 放倒地网辐条），否则效率大减。`;
    else {
      out += `八木 3 单元尺寸（ Boom 间距参考）：\n反射器 R：${(0.475*lambda*vf).toFixed(3)} m（位于馈电振子后方 ${(0.2*lambda).toFixed(3)} m）\n有源振子 D：${(half/2*2*0.97).toFixed(3)} m（约 ${(0.47*lambda*vf).toFixed(3)} m，中点馈电）\n引向器 X：${(0.445*lambda*vf).toFixed(3)} m（位于馈电振子前方 ${(0.15*lambda).toFixed(3)} m）\n预计增益约 5~6 dBi，前后比 >10 dB。`;
    }
    out += `\n📏 修剪建议：先留 3% 余量，边测驻波边修剪至中心频率。`;
    $("#antResult").textContent = "";
    $("#antResult").innerHTML = out.replace(/\n/g, "<br>");
  });
}

/* ---- ⑤ 驻波换算 ---- */
function initVswr(){
  $("#vswrCalc").addEventListener("click", () => {
    const v = parseFloat($("#vswrIn").value), p = parseFloat($("#pwrIn").value) || 0;
    if (!v || v < 1) { $("#vswrResult").textContent = "⚠️ VSWR ≥ 1"; return; }
    const gamma = (v - 1) / (v + 1);          // 反射系数
    const reflPct = gamma * gamma * 100;      // 反射功率%
    const lossDb = v === 1 ? 0 : -10 * Math.log10(1 - gamma * gamma); // 失配损耗 dB
    const deliver = p * (1 - gamma * gamma);
    let verdict = v <= 1.5 ? '<span class="status-ok">✅ 优秀</span>' : v <= 2 ? '<span class="status-ok">✅ 良好，可正常使用</span>' : v <= 3 ? '<span class="status-bad">⚠️ 偏高，建议排查</span>' : '<span class="status-bad">❌ 危险，建议停用</span>';
    $("#vswrResult").textContent = "";
    $("#vswrResult").innerHTML = `VSWR = <b>${v.toFixed(2)}</b> ${verdict}<br>反射系数 Γ = ${gamma.toFixed(3)}<br>反射功率 = ${reflPct.toFixed(1)}%${p ? `（${(p*gamma*gamma).toFixed(2)} W 被反射）` : ""}<br>失配损耗 = ${lossDb.toFixed(2)} dB${p ? `<br>实际送达天线功率 ≈ <b>${deliver.toFixed(2)} W</b>` : ""}`;
  });
}

/* ---- ⑥ 馈线损耗 ---- */
const CABLES = { // 每100米损耗 dB @频率点（近似）
  rg58:   {name:"RG-58", pts:[[100,7.0],[145,8.5],[435,16.5],[1000,29]]},
  rg213:  {name:"RG-213", pts:[[100,3.8],[145,4.6],[435,9.0],[1000,15.5]]},
  lmr400: {name:"LMR-400", pts:[[100,2.2],[145,2.7],[435,5.1],[1000,8.5]]},
  h155:   {name:"H-155", pts:[[100,3.5],[145,4.3],[435,8.0],[1000,13.5]]},
  "7d-fb":{name:"7D-FB", pts:[[100,3.2],[145,3.9],[435,7.4],[1000,12.5]]},
  "1/2":  {name:"1/2英寸馈管", pts:[[100,1.8],[145,2.2],[435,4.1],[1000,7.2]]},
};
function initFeeder(){
  $("#fdCalc").addEventListener("click", () => {
    const c = CABLES[$("#cableType").value], f = parseFloat($("#fdFreq").value);
    const len = parseFloat($("#fdLen").value), p = parseFloat($("#fdPwr").value) || 0;
    if (!f || !len) { $("#fdResult").textContent = "⚠️ 请输入有效频率与长度"; return; }
    const pts = c.pts, lo = pts[0], hi = pts[pts.length - 1];
    let per100;
    if (f <= lo[0]) per100 = lo[1];
    else if (f >= hi[0]) per100 = hi[1] * Math.pow(f / hi[0], 0.5); // 外推
    else for (let i = 0; i < pts.length - 1; i++) {
      if (f >= pts[i][0] && f <= pts[i+1][0]) {
        const t = (Math.log10(f) - Math.log10(pts[i][0])) / (Math.log10(pts[i+1][0]) - Math.log10(pts[i][0]));
        per100 = pts[i][1] + t * (pts[i+1][1] - pts[i][1]); break;
      }
    }
    const lossDb = per100 / 100 * len;
    const outPwr = p * Math.pow(10, -lossDb / 10);
    $("#fdResult").textContent = "";
    $("#fdResult").innerHTML = `${c.name} @ <b>${f} MHz</b> × <b>${len} m</b><br>损耗 ≈ <b>${lossDb.toFixed(2)} dB</b>（每百米 ${per100.toFixed(1)} dB）${p ? `<br>${p} W 输入 → 到达天线 ≈ <b>${outPwr.toFixed(2)} W</b>（利用率 ${(outPwr/p*100).toFixed(0)}%）` : ""}<br>${lossDb > 3 ? "⚠️ 损耗超过 3dB（功率损失一半以上），建议缩短长度或更换低损电缆/LMR-400/馈管。" : "✅ 损耗在合理范围。"}`;
  });
}

/* ---- ⑦ 多普勒 ---- */
function initDoppler(){
  $("#dpPreset").addEventListener("change", e => {
    const map = {leo_max:7500, leo_typ:5000, leo_edge:1500, igso:5};
    if (map[e.target.value] !== undefined) $("#dpVel").value = map[e.target.value];
  });
  $("#dpCalc").addEventListener("click", () => {
    const f = parseFloat($("#dpFreq").value) * 1e6, v = parseFloat($("#dpVel").value);
    if (!f || v === undefined || isNaN(v)) { $("#dpResult").textContent = "⚠️ 请输入有效参数"; return; }
    const c = 299792458;
    const shift = f * v / c;
    const fmt = (hz) => hz >= 1000 ? (hz/1000).toFixed(2) + " kHz" : hz.toFixed(0) + " Hz";
    $("#dpResult").textContent = "";
    $("#dpResult").innerHTML = `下行频率 <b>${(f/1e6)} MHz</b>，径向速度 <b>${v} m/s</b><br>最大多普勒频偏 ≈ <b>± ${fmt(shift)}</b><br>接近时频率升高 → 从 +${fmt(shift)} 端向下追赶；远离时降至 −${fmt(shift)}。<br>${v > 4000 ? "🛰️ LEO 场景：建议每 30~60 秒手动步进修正一次。" : v > 50 ? "低仰角/过顶边缘场景：漂移缓慢，偶尔修正即可。" : "🛰️ IGSO/同步轨道：径向速度趋近 0，几乎无需频偏补偿。"}`;
  });
}

/* ---- ⑧-pre 卫星轨道计算（全局可复用，供"每周守听"等模块调用） ---- */
const SatMath = (() => {
  const D2R = Math.PI / 180, RE = 6371.0;
  const jd = (date) => date.getTime() / 86400000 + 2440587.5;
  function gmst(date){
    const d = jd(date) - 2451545.0;
    let g = 18.697374558 + 24.06570982441908 * d;
    return ((g % 24) + 24) % 24 * 15 * D2R;
  }
  // 有真实 TLE 时走 SGP4；否则退回内置圆轨道演示模型
  const EPOCH_DEFAULT = 2461041.5;   // 2026-01-01 00:00 UTC
  function satEcef(sat, date){
    if (sat && sat.tle && sat.l1 && sat.l2 && typeof SatLib !== "undefined" && SatLib.ecef) {
      const p = SatLib.ecef(sat, date);
      if (p) return p;
    }
    const epoch = sat.epochDay || EPOCH_DEFAULT;
    const dt = (jd(date) - epoch) * 86400;
    const n = sat.mm * 2 * Math.PI / 86400;
    const a = RE + sat.alt;
    const theta = sat.m0 * D2R + n * dt;
    const xOrb = a * Math.cos(theta), yOrb = a * Math.sin(theta);
    const O = (sat.raan || 0) * D2R;
    const xp = xOrb * Math.cos(O) - yOrb * Math.cos(sat.incl * D2R) * Math.sin(O);
    const yp = xOrb * Math.sin(O) + yOrb * Math.cos(sat.incl * D2R) * Math.cos(O);
    const zi = yOrb * Math.sin(sat.incl * D2R);
    const g = gmst(date);
    return { x: xp * Math.cos(g) + yp * Math.sin(g), y: -xp * Math.sin(g) + yp * Math.cos(g), z: zi };
  }
  /* 观测者站心坐标 → 仰角/方位/距离 */
  function elAz(sat, date, st){
    const p = satEcef(sat, date);
    const lat = st.lat * D2R, lon = st.lon * D2R;
    const sl = Math.sin(lat), cl = Math.cos(lat), so = Math.sin(lon), co = Math.cos(lon);
    const dx = p.x - (RE + (st.alt || 0)) * cl * co;
    const dy = p.y - (RE + (st.alt || 0)) * cl * so;
    const dz = p.z - (RE + (st.alt || 0)) * sl;
    const e = -dx * so + dy * co;                                        // 东（East）
    const nn = -dx * sl * co - dy * sl * so + dz * cl;                   // 北（North）
    const u = dx * cl * co + dy * cl * so + dz * sl;                     // 天（Up）
    const rng = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const el = Math.asin(u / rng) / D2R;
    let az = Math.atan2(e, nn) / D2R; if (az < 0) az += 360;
    return { el, az, rng };
  }
  /* 计算某卫星未来 hours 小时内的过境窗口 */
  function passes(sat, st, opts){
    const o = opts || {};
    const minEl = o.minEl == null ? 20 : o.minEl;
    const hours = o.hours == null ? 48 : o.hours;
    const stepMs = sat.tle ? 60000 : (sat.kind === "IGSO" ? 60000 : 15000);
    const now = o.from ? new Date(o.from) : new Date();
    const out = [];
    let inPass = false, cur = null;
    for (let t = 0; t < hours * 3600000; t += stepMs) {
      const d = new Date(now.getTime() + t);
      const r = elAz(sat, d, st);
      if (r.el >= minEl) {
        if (!inPass) { inPass = true; cur = { start: d, maxEl: r.el, maxElT: d, azAOS: r.az, azMax: r.az, samples: [] }; }
        if (r.el > cur.maxEl) { cur.maxEl = r.el; cur.maxElT = d; cur.azMax = r.az; }
        cur.samples.push({ t: new Date(d), el: r.el, az: r.az });
        cur.end = d; cur.azLOS = r.az;
      } else if (inPass) { inPass = false; out.push(cur); cur = null; }
    }
    if (inPass) out.push(cur);
    out.forEach(p => { p.dur = Math.round((p.end - p.start) / 1000); });
    return out;
  }
  /* 读取页面上的观测点，缺省用北京 */
  function station(){
    const g = id => { const el = document.getElementById(id); return el && el.value !== "" ? +el.value : null; };
    return { lat: g("stLat") ?? 39.9, lon: g("stLon") ?? 116.4, alt: g("stAlt") ?? 50 };
  }
  return { elAz, passes, station, satEcef };
})();
window.SatMath = SatMath;

/* ---- ⑧ 卫星过境预报（圆轨道简化模型） ---- */
function initSatPass(){
  const sel = $("#satSel");
  /* ---------- 自定义 TLE 数据层（localStorage 持久化，供 fillSel 合并到下拉框） ---------- */
  let customs = [];
  try { customs = JSON.parse(localStorage.getItem("ham-tle-custom") || "[]"); } catch (e) { customs = []; }
  const saveCustoms = () => { try { localStorage.setItem("ham-tle-custom", JSON.stringify(customs)); } catch (e) {} };
  function tleFromLines(name, l1, l2, freq){
    const norad = parseInt(l1.slice(2, 7), 10);
    const incl = parseFloat(l2.slice(8, 16)) || 0;
    const mm = parseFloat(l2.slice(52, 63)) || 14;
    const n = mm * 2 * Math.PI / 86400;                  // rad/s
    const a = Math.cbrt(398600.4418 / (n * n));          // 半长轴 km
    return { name, kind: "自定义", cat: "自定义 TLE", alt: Math.round(a - 6378.137), incl,
             mm, raan: 0, m0: 0, link: "", freq: freq || "", norad, tle: true, l1, l2 };
  }
  const customSats = () => customs.map(c => tleFromLines(c.name, c.l1, c.l2, c.freq));
  // 卫星列表默认用内置演示星历；TLE 加载成功后整体替换为真实星历；自定义 TLE 始终追加在末尾
  let baseSats = SATS.slice(), satList = SATS.slice();
  const fillSel = () => {
    satList = baseSats.concat(customSats());
    sel.innerHTML = satList.map((s, i) => `<option value="${i}">${s.name}（${s.cat || s.kind}）</option>`).join("");
    window.__satList = satList;   // 供可视化/多普勒按下拉框索引取当前卫星（含自定义 TLE）
  };
  fillSel();
  const D2R = Math.PI / 180, RE = 6371.0;
  const jd = (date) => date.getTime() / 86400000 + 2440587.5;
  function gmst(date){
    const d = jd(date) - 2451545.0;
    let g = 18.697374558 + 24.06570982441908 * d;
    return ((g % 24) + 24) % 24 * 15 * D2R;
  }
  // 圆轨道位置（ECEF，km）
  // 轨道面按升交点赤经 raan 旋转后再转到 ECEF，历元取 sat.epochDay（儒略日），缺省 2026-01-01
  const EPOCH_DEFAULT = 2461041.5;   // 2026-01-01 00:00 UTC
  function satEcef(sat, date){
    const epoch = sat.epochDay || EPOCH_DEFAULT;
    const dt = (jd(date) - epoch) * 86400;       // 相对历元秒
    const n = sat.mm * 2 * Math.PI / 86400;      // rad/s
    const a = RE + sat.alt;
    const theta = sat.m0 * D2R + n * dt;         // 圆轨道：真近点角=平近点角
    const xOrb = a * Math.cos(theta), yOrb = a * Math.sin(theta);
    // 轨道面内 -> 绕 Z 轴旋转升交点赤经 raan（ECI 方向），再做倾角旋转
    const O = (sat.raan || 0) * D2R;
    const xp = xOrb * Math.cos(O) - yOrb * Math.cos(sat.incl * D2R) * Math.sin(O);
    const yp = xOrb * Math.sin(O) + yOrb * Math.cos(sat.incl * D2R) * Math.cos(O);
    const zi = yOrb * Math.sin(sat.incl * D2R);
    const g = gmst(date);
    const xe = xp * Math.cos(g) + yp * Math.sin(g);
    const ye = -xp * Math.sin(g) + yp * Math.cos(g);
    return {x: xe, y: ye, z: zi};
  }
  function elAz(sat, date, st){
    const p = satEcef(sat, date);
    const dr = RE + st.alt;
    // 站点 ECEF
    const la = st.lat * D2R;
    const sx = dr * Math.cos(la) * Math.cos(st.lon * D2R);
    const sy = dr * Math.cos(la) * Math.sin(st.lon * D2R);
    const sz = dr * Math.sin(la);
    const dx = p.x - sx, dy = p.y - sy, dz = p.z - sz;
    // ENU
    const e = -dx * Math.sin(st.lon*D2R) + dy * Math.cos(st.lon*D2R);
    const n = -dx * Math.sin(la)*Math.cos(st.lon*D2R) - dy*Math.sin(la)*Math.sin(st.lon*D2R) + dz*Math.cos(la);
    const u =  dx * Math.cos(la)*Math.cos(st.lon*D2R) + dy*Math.cos(la)*Math.sin(st.lon*D2R) + dz*Math.sin(la);
    const rng = Math.sqrt(e*e + n*n + u*u);
    const el = Math.asin(u / rng) / D2R;
    let az = Math.atan2(e, n) / D2R; if (az < 0) az += 360;
    return {el, az, rng};
  }
  /* ---------- 过境列表：渲染 + 上一次/下一次导航 ---------- */
  let passIdx = 0;
  const fmtHM = d => d.toLocaleTimeString("zh-CN", {hour:"2-digit", minute:"2-digit"});
  function dayLabel(d){
    const n = new Date(), d0 = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime();
    const k = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - d0) / 86400000);
    if (k === 0) return "今天";
    if (k === 1) return "明天";
    if (k === 2) return "后天";
    return `${d.getMonth() + 1}月${d.getDate()}日`;
  }
  function syncNav(){
    const nav = $("#passNav"), pick = $("#passPick");
    const list = window.__lastPasses || [];
    if (!nav) return;
    if (!list.length) { nav.hidden = true; if (pick) pick.hidden = true; return; }
    nav.hidden = false;
    passIdx = Math.max(0, Math.min(list.length - 1, passIdx));
    const p = list[passIdx];
    const sel = $("#satSel");
    const satName = sel && sel.selectedOptions[0] ? sel.selectedOptions[0].textContent.split("（")[0] : "";
    const elIdx = $("#passIdx"), elWhen = $("#passWhen"), elSat = $("#passSat");
    if (elIdx) elIdx.textContent = `${passIdx + 1} / ${list.length}`;
    if (elWhen) elWhen.textContent = `最大仰角 ${p.maxEl.toFixed(0)}° @ ${dayLabel(p.maxElT)} ${fmtHM(p.maxElT)}`;
    if (elSat) elSat.textContent = satName;
    const prev = $("#passPrev"), next = $("#passNext");
    if (prev) prev.disabled = passIdx <= 0;
    if (next) next.disabled = passIdx >= list.length - 1;
    // 高亮当前行
    const wrap = $("#passTableWrap");
    if (wrap) wrap.querySelectorAll(".pass-row").forEach((tr, i) => tr.classList.toggle("pass-hl", i === passIdx));
    if (pick) {
      const cur = new Date(), soon = (p.start - cur) / 60000;
      let note;
      if (soon < 0) note = "这一次已经开始了，现在就守听";
      else if (soon < 60) note = `还有 ${Math.round(soon)} 分钟开始，提前把频率调好`;
      else note = `${Math.floor(soon / 60)} 小时 ${Math.round(soon % 60)} 分后开始`;
      pick.hidden = false;
      pick.innerHTML = `<span class="pp-ico">📡</span><div><b>AOS ${dayLabel(p.start)} ${fmtHM(p.start)}</b> · 仰角最大 ${p.maxEl.toFixed(0)}° · 持续约 ${Math.max(1, Math.round((p.end - p.start) / 60000))} 分钟<br><span class="pp-note">${note}</span></div>`;
    }
  }
  function showPass(i){
    const list = window.__lastPasses || [];
    if (!list.length) return;
    passIdx = (i + list.length) % list.length;
    window.__curPass = list[passIdx];
    syncNav();
    if (window.__drawPassChart) window.__drawPassChart();
  }
  window.__showPass = showPass;

  $("#satCalc").addEventListener("click", () => {
    const sat = satList[+$("#satSel").value] || satList[0];
    if (!sat) return;
    const st = {lat:+$("#stLat").value, lon:+$("#stLon").value, alt:+$("#stAlt").value || 0};
    const minEl = +$("#minEl").value || 0;
    const now = new Date();
    const hours = 48;
    let passes;
    if (sat.tle && typeof SatLib !== "undefined" && SatLib.loaded) {
      // 真实 TLE：SGP4 + 边界二分细化（AOS/LOS 精确到秒级）
      passes = SatLib.passes(sat, st, { minEl, hours, from: now, step: 20000 });
    } else {
      const stepMs = sat.kind === "IGSO" ? 60000 : 15000;
      passes = [];
      let inPass = false, cur = null;
      for (let t = 0; t < hours * 3600 * 1000; t += stepMs) {
        const d = new Date(now.getTime() + t);
        const r = elAz(sat, d, st);
        if (r.el >= minEl) {
          if (!inPass) { inPass = true; cur = {start: d, maxEl: r.el, maxElT: d, azAOS: r.az, azMax: r.az, samples: []}; }
          if (r.el > cur.maxEl) { cur.maxEl = r.el; cur.maxElT = d; cur.azMax = r.az; }
          cur.samples.push({t: new Date(d), el: r.el, az: r.az});
          cur.end = d; cur.azLOS = r.az;
        } else if (inPass) {
          inPass = false; passes.push(cur); cur = null;
        }
      }
      if (inPass) passes.push(cur);
    }
    window.__lastPasses = passes.slice(0, 12);
    passIdx = 0;
    window.__curPass = window.__lastPasses[0];
    const box = $("#satResult");
    const srcTag = (sat.tle && typeof SatLib !== "undefined" && SatLib.loaded)
      ? `<b style="color:var(--ok)">真实 TLE · SGP4</b> ｜ NORAD ${sat.norad} ｜ TLE 更新于 ${new Date(SatLib.updatedAt).toLocaleString("zh-CN", {month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"})}`
      : `<b style="color:var(--warn)">内置演示星历</b> ｜ 时间误差可达数十分钟，正式通联请用 GPredict / Heavens-Above 复核`;
    const info = `<div class="note">${srcTag}<br>${sat.name} ｜ 轨道高度 ${sat.alt} km ｜ 倾角 ${sat.incl}°${sat.period ? ` ｜ 周期 ≈ ${Math.round(sat.period)} 分钟` : ` ｜ 周期 ≈ ${(1440/sat.mm).toFixed(0)} 分钟`}<br>🔗 ${sat.link}</div>`;
    if (!passes.length) {
      box.innerHTML = info + `<div class="result">未来 48 小时内无 ≥ ${minEl}° 的过境。可以试试：把最低仰角降到 0°，或换一颗卫星（IGSO/静止轨道可能长期可见）。</div>`;
      const nav = $("#passNav"), pick = $("#passPick");
      if (nav) nav.hidden = true; if (pick) pick.hidden = true;
      if (window.__drawPassChart) window.__drawPassChart();
      return;
    }
    box.innerHTML = info + `<div id="passTableWrap"></div>`;
    renderPassTable();
    syncNav();
    if (window.__drawPassChart) window.__drawPassChart();
  });

  // 导航按钮（只绑定一次）
  const prevB = $("#passPrev"), nextB = $("#passNext");
  if (prevB) prevB.addEventListener("click", () => showPass(passIdx - 1));
  if (nextB) nextB.addEventListener("click", () => showPass(passIdx + 1));
  // 左右方向键也切（桌面端）
  document.addEventListener("keydown", e => {
    if (!(window.__lastPasses || []).length || $("#passNav").hidden) return;
    if ($("#passNav").offsetParent === null) return;          // 不可见时不管
    if (/input|textarea|select/i.test(document.activeElement.tagName)) return;
    if (e.key === "ArrowLeft") showPass(passIdx - 1);
    if (e.key === "ArrowRight") showPass(passIdx + 1);
  });

  /* 方位角基准切换：真北（星历/软件默认）↔ 磁北（罗盘指向，已按磁偏角修正） */
  let azMode = "true";
  function curDeclNow(){
    const lat = parseFloat($("#stLat").value), lon = parseFloat($("#stLon").value);
    if (curDecl !== null && curDecl !== undefined) return curDecl;
    return magDecl(lat, lon);
  }
  function renderPassTable(){
    const wrap = $("#passTableWrap"); if (!wrap) return;
    const passes = window.__lastPasses || [];
    const dec = curDeclNow();
    const az = a => azMode === "mag" ? ((a - dec + 360) % 360) : a;
    const fmt = d => d.toLocaleTimeString("zh-CN", {hour:"2-digit", minute:"2-digit"});
    // 跨零点的过境要标出日期，否则 00:20 会被误读成当天
    const now = new Date();
    const day0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const dayNo = d => Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - day0) / 86400000);
    const dayTag = d => {
      const k = dayNo(d);
      if (k === 0) return "";
      const label = k === 1 ? "明天" : k === 2 ? "后天" : `${d.getMonth() + 1}月${d.getDate()}日`;
      return `<i class="pass-day">${label}</i> `;
    };
    const azTag = azMode === "mag"
      ? `🧭 磁北基准（磁偏角 ${dec >= 0 ? "+" : ""}${dec.toFixed(1)}° 已修正）——拿着罗盘找星就用这列`
      : `✦ 真北基准——星历/SDR 软件显示的方位角与这列一致`;
    wrap.innerHTML = `<div class="az-switch"><span class="az-note">${azTag}</span><button class="btn small" id="azToggle">切到${azMode === "mag" ? "真北" : "磁北"}</button></div>` +
      `<div class="table-wrap"><table><tr><th>#</th><th>AOS 升起(本地)</th><th>最大仰角(时间)</th><th>LOS 落下</th><th>方位 AOS→最大→LOS</th><th>持续</th></tr>` +
      passes.map((p, i) => {
        const dur = Math.round((p.end - p.start) / 60000);
        const detail = p.samples.filter((_, k) => k % 4 === 0).map(s => `${fmt(s.t)} ${s.el.toFixed(0)}°/${az(s.az).toFixed(0)}°`).join(" ｜ ");
        const losTag = dayNo(p.end) !== dayNo(p.start)
          ? `<i class="pass-day">翌日 ${p.end.getMonth() + 1}/${p.end.getDate()}</i> `
          : "";
        return `<tr class="pass-row" data-i="${i}"><td>${i+1}</td><td>${dayTag(p.start)}${p.start.toLocaleTimeString("zh-CN")}（Az ${az(p.azAOS).toFixed(0)}°）</td><td><b>${p.maxEl.toFixed(0)}°</b> @ ${fmt(p.maxElT)}</td><td>${losTag}${p.end.toLocaleTimeString("zh-CN")}（Az ${az(p.azLOS).toFixed(0)}°）</td><td>${az(p.azAOS).toFixed(0)}°→${az(p.azMax).toFixed(0)}°→${az(p.azLOS).toFixed(0)}°</td><td>${dur} 分钟</td></tr>` +
          `<tr class="pass-detail" hidden data-d="${i}"><td colspan="6">俯仰/方位时间线：${detail}</td></tr>`;
      }).join("") + `</table></div><p class="note">跨零点的过境已标「明天／后天」日期。点击行展开逐分钟方位/俯仰。预报为简化圆轨道模型（演示级）；方位角为${azMode === "mag" ? "磁北" : "真北"}基准。</p>`;
    const tg = $("#azToggle");
    if (tg) tg.addEventListener("click", () => {
      azMode = azMode === "mag" ? "true" : "mag";
      window.__azMode = azMode; window.__azDecl = dec;
      renderPassTable();
      if (window.__drawPassChart) window.__drawPassChart();   // 罗盘图同步切磁北
    });
    window.__azMode = azMode; window.__azDecl = dec;
    wrap.querySelectorAll(".pass-row").forEach(tr => tr.addEventListener("click", () => {
      const d = wrap.querySelector(`[data-d="${tr.dataset.i}"]`); if (d) d.hidden = !d.hidden;
      // 点行 = 选中这次过境：同步「上一次/下一次」索引与高亮，并重画曲线
      if (window.__showPass) window.__showPass(+tr.dataset.i);
      else { window.__curPass = window.__lastPasses && window.__lastPasses[+tr.dataset.i]; if (window.__drawPassChart) window.__drawPassChart(); }
    }));
  }

  /* ---------- 地面站坐标：自动获取 / 本地记忆 / 常用地点 ---------- */
  const GEO_KEY = "ham_station_geo";
  const msg = $("#stGeoMsg");
  function setMsg(html, type){
    if (!msg) return;
    msg.hidden = false;
    msg.className = "geo-msg" + (type ? " " + type : "");
    msg.innerHTML = html;
  }
  let curDecl = null;   // 已知城市的实测磁偏角；手动改坐标后失效
  function applyGeo(lat, lon, altKm, how, decl){
    $("#stLat").value = (+lat).toFixed(4);
    $("#stLon").value = (+lon).toFixed(4);
    if (altKm !== null && altKm !== undefined && !isNaN(altKm)) $("#stAlt").value = (+altKm).toFixed(3);
    curDecl = typeof decl === "number" ? decl : null;
    const rec = {lat:+lat, lon:+lon, alt: altKm, decl: curDecl, how, t: Date.now()};
    try { localStorage.setItem(GEO_KEY, JSON.stringify(rec)); } catch (e) {}
    const stale = window.__lastPasses && window.__lastPasses.length;
    setMsg(`✅ 已填入 ${(+lat).toFixed(4)}°, ${(+lon).toFixed(4)}°<span class="geo-src">来源：${how}${stale ? "｜坐标已变更，请重新点「预报过境」刷新结果" : ""}</span>`, "ok");
    if (typeof updateGeoExtra === "function") updateGeoExtra();
  }
  // 海拔补偿：GNSS 给的是椭球高，业余使用可直接用；拿不到就保留原值
  function fill(lat, lon, altM, how){
    applyGeo(lat, lon, altM == null ? null : altM / 1000, how);
  }
  function geoByBrowser(){
    if (!navigator.geolocation) { geoByIP("浏览器不支持定位"); return; }
    setMsg("⏳ 正在请求浏览器定位…（若弹出授权请选择「允许」）", "busy");
    navigator.geolocation.getCurrentPosition(
      p => fill(p.coords.latitude, p.coords.longitude, p.coords.altitude, "浏览器 GPS/网络定位"),
      err => {
        const map = {1: "你拒绝了定位授权", 2: "定位信号不可用", 3: "定位超时"};
        geoByIP(map[err.code] || "浏览器定位失败");
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }
    );
  }
  // 兜底：IP 定位（城市级精度，几十公里误差，用于卫星预报足够）
  async function geoByIP(reason){
    setMsg(`⚠️ ${reason}，尝试用 IP 粗略定位…`, "busy");
    const apis = [
      { url: "https://ipapi.co/json/", map: d => ({lat: d.latitude, lon: d.longitude, city: d.city}) },
      { url: "https://ipwho.is/", map: d => ({lat: d.latitude, lon: d.longitude, city: d.city}) },
    ];
    for (const a of apis) {
      try {
        const r = await fetch(a.url, { cache: "no-store" });
        if (!r.ok) continue;
        const d = await r.json();
        const g = a.map(d);
        if (g && typeof g.lat === "number" && typeof g.lon === "number") {
          applyGeo(g.lat, g.lon, null, `IP 定位${g.city ? "（" + g.city + "）" : ""}，精度约城市级`);
          setMsg(`📍 已按 IP 填入 ${g.lat.toFixed(4)}°, ${g.lon.toFixed(4)}°${g.city ? "（" + g.city + "）" : ""}<span class="geo-src">IP 定位精度约几十公里，若要精确请允许浏览器定位或手动微调</span>`, "ok");
          return;
        }
      } catch (e) { /* 换下一个接口 */ }
    }
    setMsg(`❌ 自动定位失败（可能是网络或浏览器限制）。请手动填写坐标，或点下方常用地点快速填入。<span class="geo-src">提示：手机在室外空旷处定位最快</span>`, "err");
  }
  const geoBtn = $("#stGeo");
  if (geoBtn) geoBtn.addEventListener("click", geoByBrowser);
  const clr = $("#stGeoClear");
  if (clr) clr.addEventListener("click", () => {
    try { localStorage.removeItem(GEO_KEY); } catch (e) {}
    setMsg("已清除保存的位置，下次不再自动填入。", "");
  });
  $$(".geo-presets .geo-chip").forEach(c => c.addEventListener("click", () => {
    const dv = parseFloat(c.dataset.decl);
    applyGeo(c.dataset.lat, c.dataset.lon, c.dataset.alt, `常用地点 · ${c.textContent}`, isNaN(dv) ? null : dv);
  }));
  /* ---------- 度分秒复制 + 磁偏角估算 ---------- */
  // 简化偶极子模型：指北针指向地磁北极（2025 年约 80.65°N, 72.68°W），
  // 磁偏角 ≈ 站点到磁极的初始大圆方位角，演示级精度（±2~3°），正式校准请查 WMM。
  function magDecl(lat, lon){
    const R = Math.PI / 180;
    const pLat = 80.65 * R, pLon = -72.68 * R, la = lat * R, lo = lon * R;
    const dLon = pLon - lo;
    const y = Math.sin(dLon) * Math.cos(pLat);
    const x = Math.cos(pLat) * Math.sin(la) - Math.sin(pLat) * Math.cos(la) * Math.cos(dLon);
    let d = Math.atan2(y, x) / R;
    if (d > 180) d -= 360; if (d < -180) d += 360;
    return d;
  }
  function toDms(v, isLat){
    const hemi = isLat ? (v >= 0 ? "N" : "S") : (v >= 0 ? "E" : "W");
    let a = Math.abs(+v);
    let d = Math.floor(a);
    let m = Math.floor((a - d) * 60 + 1e-9);
    let sec = Math.round(((a - d) * 60 - m) * 10);   // 0.1s 精度
    if (sec >= 600) { sec = 0; m++; }
    if (m >= 60) { m = 0; d++; }
    const ss = (sec / 10).toFixed(1);
    return `${d}°${String(m).padStart(2, "0")}′${ss.padStart(4, "0")}″${hemi}`;
  }
  function copyText(txt, btn){
    const done = ok => {
      const old = btn.textContent;
      btn.textContent = ok ? "✅ 已复制" : "❌ 复制失败";
      setTimeout(() => btn.textContent = old, 1500);
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(txt).then(() => done(true), () => done(fallbackCopy(txt)));
    } else done(fallbackCopy(txt));
  }
  function fallbackCopy(txt){
    const ta = document.createElement("textarea");
    ta.value = txt; ta.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (e) {}
    ta.remove();
    return ok;
  }
  const dmsEl = $("#stDms"), declEl = $("#stDecl"), extraEl = $("#stGeoExtra");
  function updateGeoExtra(){
    const lat = parseFloat($("#stLat").value), lon = parseFloat($("#stLon").value);
    if (isNaN(lat) || isNaN(lon)) { extraEl.hidden = true; return; }
    extraEl.hidden = false;
    const dms = `${toDms(lat, true)}  ${toDms(lon, false)}`;
    dmsEl.textContent = dms;
    const isKnown = curDecl !== null;
    const dec = isKnown ? curDecl : magDecl(lat, lon);
    const ew = dec >= 0 ? "东偏" : "西偏";
    const adj = dec >= 0 ? "减" : "加";
    const tag = isKnown ? "WMM 实测值" : "简化模型估算，误差 ±2~8°（东亚偏大）";
    declEl.textContent = `🧭 磁偏角 ${dec >= 0 ? "+" : ""}${dec.toFixed(1)}°（${ew}${Math.abs(dec).toFixed(1)}°，罗盘读数${adj}${Math.abs(dec).toFixed(1)}° 得真北）· ${tag}，正式校准请查 WMM/当地值`;
  }
  ["stLat", "stLon"].forEach(id => $("#" + id).addEventListener("input", () => { curDecl = null; updateGeoExtra(); }));
  $("#stCopyDms").addEventListener("click", function(){ copyText(dmsEl.textContent.replace(/\s+/g, " "), this); });
  $("#stCopyDec").addEventListener("click", function(){
    const la = parseFloat($("#stLat").value), lo = parseFloat($("#stLon").value);
    copyText(`${la.toFixed(4)}, ${lo.toFixed(4)}`, this);
  });
  updateGeoExtra();

  // 首次进入：有历史位置则自动填入并提示（放在绑定后，确保度分秒/磁偏角同步刷新）
  try {
    const saved = JSON.parse(localStorage.getItem(GEO_KEY) || "null");
    if (saved && typeof saved.lat === "number") {
      $("#stLat").value = saved.lat.toFixed(4);
      $("#stLon").value = saved.lon.toFixed(4);
      if (saved.alt != null) $("#stAlt").value = (+saved.alt).toFixed(3);
      curDecl = typeof saved.decl === "number" ? saved.decl : null;
      setMsg(`📌 已沿用上次保存的位置 ${saved.lat.toFixed(4)}°, ${saved.lon.toFixed(4)}°<span class="geo-src">来源：${saved.how || "上次记录"}｜想换位置点「自动定位」或清除</span>`, "");
    }
  } catch (e) {}
  updateGeoExtra();

  /* ---------- 星历：加载 CelesTrak 实时 TLE（每日自动更新，见 .github/workflows） ---------- */
  const tleTxt = $("#tleTxt"), tleNow = $("#tleNow");
  const tleMark = (text, tone) => {
    if (!tleTxt) return;
    tleTxt.textContent = text;
    tleTxt.style.color = tone === "warn" ? "#ffb020" : tone === "ok" ? "var(--ok)" : "var(--tx2)";
  };
  const tleTime = iso => {
    if (!iso) return "未知";
    const d = new Date(iso), p2 = n => String(n).padStart(2, "0");
    return `${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
  };
  let curSatName = "";
  async function loadTle(){
    if (typeof SatLib === "undefined" || !SatLib.ready) {
      tleMark("🛰️ 星历：SGP4 引擎未就绪，暂用内置演示模型", "warn");
      return;
    }
    tleMark("🛰️ 星历：正在获取 CelesTrak 实时 TLE…");
    const ok = await SatLib.load();
    if (!ok) {
      tleMark(`🛰️ 星历：获取失败（${SatLib.error || "网络异常"}）· 已回退内置演示模型`, "warn");
      return;
    }
    const keep = sel.selectedOptions[0] ? sel.selectedOptions[0].textContent.split("（")[0] : "";
    baseSats = SatLib.asSats();
    fillSel();
    // 尽量保持用户原来选的卫星（ISS 优先）
    let ix = satList.findIndex(s => s.name === keep);
    if (ix < 0) ix = satList.findIndex(s => s.norad === 25544);
    if (ix >= 0) sel.value = String(ix);
    // 让「每周守听」等模块也吃到真实星历
    try { SATS.length = 0; satList.forEach(x => SATS.push(x)); } catch (e) {}
    tleMark(`🛰️ 星历：CelesTrak 实时 TLE · ${satList.length} 颗 · 更新于 ${tleTime(SatLib.updatedAt)}`, "ok");
    // 已有结果时按新星历重算一次，避免新旧混用
    if (window.__lastPasses && window.__lastPasses.length) $("#satCalc").click();
    // 错峰刷新每周守听（真实星历比演示模型慢，放空闲时段跑）
    const refresh = () => { if (typeof initEvents === "function") initEvents(); };
    if (window.requestIdleCallback) requestIdleCallback(refresh, { timeout: 4000 }); else setTimeout(refresh, 2500);
  }
  loadTle();
  if (tleNow) tleNow.addEventListener("click", () => { loadTle(); });

  /* ---------- 自定义 TLE 导入 UI（数据层在函数开头，见 customs/customSats） ---------- */
  const tleIn = $("#tleIn"), tleFreq = $("#tleFreq"), tleAddBtn = $("#tleAdd"),
        tleMsg = $("#tleImportMsg"), tleListEl = $("#tleCustomList");
  function showTleMsg(text, ok){
    tleMsg.textContent = text;
    tleMsg.hidden = false;
    tleMsg.style.color = ok ? "var(--ok)" : "#ff5d7d";
    clearTimeout(showTleMsg._t);
    showTleMsg._t = setTimeout(() => { tleMsg.hidden = true; }, 6000);
  }
  function renderCustoms(){
    tleListEl.innerHTML = customs.length
      ? customs.map((c, i) => `<span class="tle-chip">🛰️ ${c.name}${c.freq ? ` · ${c.freq} MHz` : ""} <button class="tle-del" data-i="${i}" title="删除 ${c.name}">✕</button></span>`).join("")
      : `<span class="dim">尚未导入自定义 TLE（CelesTrak 列表之外的卫星、新发射的目标都能算）</span>`;
  }
  renderCustoms();
  if (tleAddBtn) tleAddBtn.addEventListener("click", () => {
    const lines = (tleIn.value || "").split(/\r?\n/).map(x => x.trim()).filter(Boolean);
    const parsed = [];
    for (let i = 1; i + 1 < lines.length; i++) {
      if (/^1 [0-9]/.test(lines[i]) && /^2 [0-9]/.test(lines[i + 1])) {
        const name = (i > 0 && !/^1 |^2 /.test(lines[i - 1])) ? lines[i - 1] : `自定义-${lines[i].slice(2, 7).trim()}`;
        const l1 = lines[i], l2 = lines[i + 1];
        if (l1.length < 60 || l2.length < 60 || l1.slice(2, 7) !== l2.slice(2, 7)) {
          showTleMsg(`「${name}」的 TLE 格式不对：1/2 行的卫星编号不一致或行太短`, false); return;
        }
        parsed.push({ name, l1, l2, freq: (tleFreq && +tleFreq.value > 0) ? tleFreq.value : "" });
        i += 2;
      }
    }
    if (!parsed.length) { showTleMsg("没找到成对的 TLE：需要「卫星名」+「1 …」+「2 …」连续三行（可一次贴多组）", false); return; }
    let added = 0, replaced = 0;
    parsed.forEach(np => {
      const ix = customs.findIndex(c => c.l1.slice(2, 7) === np.l1.slice(2, 7));
      if (ix >= 0) { customs[ix] = np; replaced++; } else { customs.push(np); added++; }
    });
    saveCustoms(); renderCustoms(); fillSel();
    const last = parsed[parsed.length - 1];
    const ix = satList.findIndex(x => x.l1 === last.l1 && x.l2 === last.l2);
    if (ix >= 0) sel.value = String(ix);
    sel.dispatchEvent(new Event("change"));
    const demo = customSats()[customSats().length - 1] || {};
    showTleMsg(`✅ 已导入 ${added} 颗${replaced ? `、替换 ${replaced} 颗` : ""}。选中的目标：高度约 ${demo.alt || "?"} km · 倾角 ${(demo.incl || 0).toFixed(1)}° · 周期 ≈ ${Math.round(1440 / (demo.mm || 14))} 分钟 —— 点「预报过境」即可。`, true);
    tleIn.value = "";
  });
  if (tleListEl) tleListEl.addEventListener("click", e => {
    const d = e.target.closest(".tle-del");
    if (!d) return;
    const gone = customs.splice(+d.dataset.i, 1);
    saveCustoms(); renderCustoms(); fillSel();
    if (gone[0]) showTleMsg(`已删除 ${gone[0].name}`, true);
  });

  // 切换卫星时清掉上一次的结果提示，避免误读
  sel.addEventListener("change", () => {
    curSatName = satList[+sel.value] ? satList[+sel.value].name : "";
    const nav = $("#passNav"); if (nav) nav.hidden = true;
    const pick = $("#passPick"); if (pick) pick.hidden = true;
  });
}

/* ---- ⑨ 亚音查询 ---- */
function initTone(){
  const body = $("#toneBody");
  function render(tab){
    if (tab === "ctcss") body.innerHTML = `<table><tr><th>编码序号</th><th>频率 (Hz)</th></tr>` + CTCSS.map((t,i) => `<tr><td>${i+1}</td><td>${t.toFixed(1)}</td></tr>`).join("") + `</table>`;
    else body.innerHTML = `<table><tr><th>DCS 编码（八进制）</th></tr><tr><td style="white-space:normal">` + DCS.map(d => `<span class="badge">D${d}N</span>`).join(" ") + `</td></tr></table>`;
  }
  $$("#toneTabs .tab").forEach(b => b.addEventListener("click", () => {
    $$("#toneTabs .tab").forEach(x => x.classList.remove("active"));
    b.classList.add("active"); render(b.dataset.tab);
  }));
  render("ctcss");
}

/* ---- ⑩ QSO 日志 ---- */
function initLog(){
  const KEY = "ham_qso_log";
  const load = () => JSON.parse(localStorage.getItem(KEY) || "[]");
  const save = (l) => localStorage.setItem(KEY, JSON.stringify(l));
  const now = new Date();
  $("#qsoDate").value = now.toISOString().slice(0, 10);
  $("#qsoTime").value = now.toISOString().slice(11, 16);
  function render(){
    const list = load().slice().reverse();
    $("#qsoTable").innerHTML = `<tr><th>#</th><th>日期</th><th>UTC</th><th>呼号</th><th>频段</th><th>模式</th><th>报告</th><th>备注</th><th></th></tr>` +
      (list.length ? list.map((r, i) => `<tr><td>${list.length - i}</td><td>${r.date}</td><td>${r.time}</td><td><b>${r.call}</b></td><td>${r.band}</td><td>${r.mode}</td><td>${r.rpt}</td><td style="white-space:normal">${r.note || ""}</td><td><button class="btn small ghost" data-del="${r.id}">删</button></td></tr>`).join("") : `<tr><td colspan="9">暂无记录，开始你的第一次 QSO 吧！</td></tr>`);
    $$("#qsoTable [data-del]").forEach(b => b.addEventListener("click", () => {
      save(load().filter(r => r.id !== b.dataset.del)); render();
    }));
  }
  $("#qsoAdd").addEventListener("click", () => {
    const call = $("#qsoCall").value.trim().toUpperCase();
    if (!call) { alert("请填写对方呼号"); return; }
    const l = load();
    l.push({id: Date.now().toString(36), date: $("#qsoDate").value, time: $("#qsoTime").value, call, band: $("#qsoBand").value, mode: $("#qsoMode").value, rpt: $("#qsoRpt").value, note: $("#qsoNote").value});
    save(l); render();
    ["qsoCall","qsoRpt","qsoNote"].forEach(id => $("#" + id).value = "");
  });
  $("#qsoExport").addEventListener("click", () => {
    const rows = [["date","time_utc","callsign","band","mode","rst","note"], ...load().map(r => [r.date, r.time, r.call, r.band, r.mode, r.rpt, r.note])];
    downloadFile("qso_log.csv", rows.map(r => r.map(c => `"${(c||"").toString().replace(/"/g,'""')}"`).join(",")).join("\n"), "text/csv");
  });
  $("#qsoClear").addEventListener("click", () => { if (confirm("确定清空全部日志？")) { save([]); render(); } });
  render();
}

/* ---- ⑪ QSL 卡片 ---- */
function initQSL(){
  const cv = $("#qslCanvas"), ctx = cv.getContext("2d");
  const ids = ["qslCall","qslName","qslQth","qslDate","qslMode","qslRpt","qslTo","qslMsg"];
  function draw(){
    const g = ctx.createLinearGradient(0, 0, cv.width, cv.height);
    g.addColorStop(0, "#0d2b4e"); g.addColorStop(0.55, "#123a66"); g.addColorStop(1, "#0a5c72");
    ctx.fillStyle = g; ctx.fillRect(0, 0, cv.width, cv.height);
    // 装饰电波
    ctx.strokeStyle = "rgba(120,200,255,.35)"; ctx.lineWidth = 3;
    for (let i = 1; i <= 4; i++) { ctx.beginPath(); ctx.arc(cv.width - 120, 110, i * 26, Math.PI * 0.85, Math.PI * 1.95); ctx.stroke(); }
    ctx.fillStyle = "rgba(120,200,255,.5)"; ctx.beginPath(); ctx.arc(cv.width - 120, 110, 8, 0, 7); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.textAlign = "left";
    ctx.font = "bold 78px Arial"; ctx.fillText($("#qslCall").value.toUpperCase() || "CALL", 56, 120);
    ctx.font = "26px Arial"; ctx.fillStyle = "#9fd4ff";
    ctx.fillText("QSL CARD  ·  业余无线电通联确认卡", 56, 165);
    ctx.font = "bold 52px Arial"; ctx.fillStyle = "#fff";
    ctx.fillText("TO: " + ($("#qslTo").value.toUpperCase() || "……"), 56, 250);
    ctx.font = "30px Arial"; ctx.fillStyle = "#e8f4ff";
    const rows = [
      ["日期 Date", $("#qslDate").value, "频率/模式", $("#qslMode").value],
      ["QTH", $("#qslQth").value, "信号报告 RST", $("#qslRpt").value],
      ["Operator", $("#qslName").value, "留言", $("#qslMsg").value],
    ];
    rows.forEach((r, i) => {
      const y = 320 + i * 72;
      ctx.fillStyle = "#9fd4ff"; ctx.font = "24px Arial"; ctx.fillText(`${r[0]}:`, 56, y);
      ctx.fillStyle = "#fff"; ctx.font = "bold 30px Arial"; ctx.fillText(r[1] || "—", 170, y);
      if (r[2]) { ctx.fillStyle = "#9fd4ff"; ctx.font = "24px Arial"; ctx.fillText(`${r[2]}:`, 560, y); ctx.fillStyle = "#fff"; ctx.font = "bold 30px Arial"; ctx.fillText(r[3] || "—", 760, y); }
    });
    ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 4; ctx.strokeRect(14, 14, cv.width - 28, cv.height - 28);
    ctx.fillStyle = "#9fd4ff"; ctx.font = "22px Arial"; ctx.textAlign = "center";
    ctx.fillText("73!  ·  Best regards from " + ($("#qslQth").value || ""), cv.width / 2, cv.height - 40);
  }
  ids.forEach(id => $("#" + id).addEventListener("input", draw));
  $("#qslGen").addEventListener("click", () => { draw(); downloadFile(`QSL_${$("#qslCall").value.toUpperCase()}_${$("#qslTo").value.toUpperCase()}.png`, cv.toDataURL("image/png"), "image/png"); });
  draw();
}

/* ---- ⑫ 通联距离 ---- */
function initRange(){
  $("#rgCalc").addEventListener("click", () => {
    const h1 = +$("#rgH1").value, h2 = +$("#rgH2").value, q = +$("#rgQ").value;
    if (h1 <= 0 || h2 <= 0) { $("#rgResult").textContent = "⚠️ 请输入有效高度"; return; }
    const los = 4.12 * (Math.sqrt(h1) + Math.sqrt(h2));
    const est = los * q;
    $("#rgResult").textContent = "";
    $("#rgResult").innerHTML = `视距上限 ≈ <b>${los.toFixed(1)} km</b><br>结合设备/天线条件预估 ≈ <b>${est.toFixed(1)} km</b><br>${est < 5 ? "ℹ️ 短距场景：本地直频足够，若需扩展请接入中继。" : est < 30 ? "ℹ️ 中距场景：手台+外接天线可达，城区注意遮挡。" : "ℹ️ 远距场景：建议基地台/车台 + 高增益天线，或使用中继接力。"}`;
  });
}

/* 通用下载 */
/* 下载：短内容用 data URI，长内容用 Blob；均失败则降级为新窗口手动保存 */
function downloadFile(name, data, mime){
  const isData = typeof data === "string" && data.startsWith("data:");
  const text = isData ? "" : "\ufeff" + data;
  const uri = isData ? data : "data:" + (mime || "application/octet-stream") + ";charset=utf-8," + encodeURIComponent(text);

  function tryLink(href){
    const a = document.createElement("a");
    a.href = href; a.download = name; a.rel = "noopener"; a.style.display = "none";
    document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 1000);
  }

  // 长文本（>8KB）优先走 Blob，避免超长 data URI 被浏览器限制
  if (!isData && text.length > 8000 && typeof Blob !== "undefined" && URL.createObjectURL) {
    try {
      const url = URL.createObjectURL(new Blob([text], {type: mime || "text/plain;charset=utf-8"}));
      tryLink(url);
      setTimeout(() => URL.revokeObjectURL(url), 8000);
      return;
    } catch (e) { /* 继续降级 */ }
  }
  try {
    tryLink(uri);
    // 文本类资源：下载同时在资源中心显示预览（手机端下载受限时的兜底）
    if (!isData && typeof showPreview === "function" && document.getElementById("resGrid") && /^text\//.test(mime || "")) {
      showPreview(name, data);
    }
    return;
  } catch (e) { }

  // 最终降级：新窗口展示，用户复制/长按保存
  try {
    if (isData) {
      const w = window.open("", "_blank");
      if (w) w.document.write(`<title>${name}</title><body style="margin:0;background:#0b1220"><img src="${data}" style="max-width:100%" alt="${name}"><p style="color:#9db1c5;font-family:sans-serif;padding:12px">长按图片保存：${name}</p></body>`);
    } else {
      const w = window.open("", "_blank");
      if (w) w.document.write(`<title>${name}</title><body style="background:#0b1220;color:#e8eef5;font:14px/1.7 monospace;padding:16px"><div style="color:#9db1c5;font-family:sans-serif;margin-bottom:10px">全选复制以下内容，保存为 <b>${name}</b>：</div><textarea style="width:100%;height:80vh;background:#111b2e;color:#e8eef5;border:1px solid #263653;border-radius:8px;padding:10px;font:13px/1.6 monospace">${data.replace(/</g, "&lt;")}</textarea></body>`);
    }
  } catch (e2) {
    alert("当前浏览器不支持自动下载，请手动保存：" + name);
  }
}
