/* ============ 手持罗盘：让天顶轨迹跟着手机转 ============
   原理：手机磁力计给出「机头朝向（heading）+ 俯仰/横滚」，
   我们把「当前卫星方向」映射到手机屏幕上，机头对准卫星时目标落在准星中心。
   支持：iOS 13+ 需用户手势授权 DeviceOrientationEvent.requestPermission；
        Android Chrome 用 deviceorientationabsolute（绝对方向，含磁偏）；
        无磁力计时降级为不旋转的静态盘，并提示。
*/
(function () {
  const D2R = Math.PI / 180;
  const state = {
    active: false,          // 是否已启动监听
    supported: null,        // 是否支持
    heading: null,          // 机头磁方位（0=磁北）
    pitch: 0, roll: 0,      // 屏幕俯仰/横滚
    raf: null,
    rafKey: null,
    target: null,           // {az, el} 当前卫星方向（真北基准）
    decl: 0,                // 磁偏角（西偏为负）
    el: null,
    wrap: null,
    gotEvent: false,        // 是否真的收到过传感器事件
    gotHeading: false,      // 是否拿到过有效的朝向数值
    pending: false,         // 启动中（等待授权/首帧数据）
  };

  /* ---- 姿态事件 ---- */
  function onOrient(e) {
    state.gotEvent = true;
    // alpha: 绕 z 轴（0-360），配合 screen.orientation 得到机头朝向
    let heading = null;
    if (typeof e.webkitCompassHeading === "number" && !isNaN(e.webkitCompassHeading)) {
      heading = e.webkitCompassHeading;            // iOS：已是罗盘朝向（顺时针，0=磁北）
      state.hasAbs = true;
    } else if (e.absolute && typeof e.alpha === "number") {
      heading = (360 - e.alpha) % 360;             // Android 绝对方向：alpha 逆时针
      state.hasAbs = true;
    } else if (typeof e.alpha === "number") {
      heading = (360 - e.alpha) % 360;             // 相对方向：只能算相对转动，仍可用于"转手机看角度差"
      state.hasAbs = false;
    }
    if (heading !== null && !isNaN(heading)) {
      const so = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
      state.heading = (heading + so + 360) % 360;
      state.gotHeading = true;   // 只有真正拿到朝向值才算可用（空事件不算）
    }
    state.pitch = e.beta || 0;
    state.roll = e.gamma || 0;
  }

  function isFlatEnough() {
    // 手机大致竖直举着时 beta 约 90；平放桌面 beta≈0
    return state.pitch === null ? true : Math.abs(state.pitch) > 35;
  }

  /* ---- 渲染 ---- */
  function render() {
    const w = state.wrap;
    if (!w) return;
    const hdg = state.heading;
    const tgt = state.target;
    if (hdg === null || !tgt) { w.innerHTML = hintHTML(); return; }

    // 目标相对机头的方位差（磁方位 - 机头），-180~180
    const tgtAzMag = (tgt.az - state.decl + 360) % 360;
    let rel = ((tgtAzMag - hdg + 540) % 360) - 180;

    const size = Math.min(w.clientWidth || 300, 340);
    const R = size / 2 - 26;
    const cx = size / 2, cy = size / 2 + 6;
    let s = "";

    // 屏幕坐标系：手机竖举时，屏幕上方=机头方向；目标按其相对方位夹角放置
    // 环半径按仰角：仰角 0° 在最外圈，90° 在圆心
    const rr = R * (1 - Math.max(0, Math.min(90, tgt.el)) / 90);
    const ang = (rel - 90) * D2R;
    const tx = cx + Math.cos(ang) * rr, ty = cy + Math.sin(ang) * rr;

    s += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="rgba(56,182,255,.05)" stroke="rgba(120,180,240,.35)"/>`;
    s += `<circle cx="${cx}" cy="${cy}" r="${R * 0.66}" fill="none" stroke="rgba(120,180,240,.22)" stroke-dasharray="4 5"/>`;
    s += `<circle cx="${cx}" cy="${cy}" r="${R * 0.33}" fill="none" stroke="rgba(120,180,240,.22)" stroke-dasharray="4 5"/>`;
    [0, 90, 180, 270].forEach(d => {
      const a = (d - 90) * D2R;
      s += `<line x1="${cx + Math.cos(a) * (R - 10)}" y1="${cy + Math.sin(a) * (R - 10)}" x2="${cx + Math.cos(a) * R}" y2="${cy + Math.sin(a) * R}" stroke="rgba(120,180,240,.45)"/>`;
    });
    // 屏幕上方 = 手机指向方向；给一个朝上的箭头，避免误认为是方位刻度
    s += `<path d="M${cx} ${cy - R - 2}l-6 -11h12z" fill="#9fdcff" opacity=".85"/>`;
    s += `<text x="${cx}" y="${cy - R - 18}" font-size="12" font-weight="700" fill="#9fdcff" text-anchor="middle" font-family="system-ui,sans-serif">手机朝向 ${hdg.toFixed(0)}°</text>`;
    // 四角加方位提示（随转动更新）
    const card = (d, lbl, ax, ay, anch) => {
      const a = (d - 90) * D2R;
      return `<text x="${cx + Math.cos(a) * (R * 0.80)}" y="${cy + Math.sin(a) * (R * 0.80) + 4}" font-size="9.5" fill="rgba(159,220,255,.45)" text-anchor="middle" font-family="system-ui,sans-serif">${lbl}</text>`;
    };
    const name4 = d => { const v = ((d % 360) + 360) % 360; const n = ["北","东北","东","东南","南","西南","西","西北"]; return n[Math.round(v / 45) % 8] + " " + v.toFixed(0) + "°"; };
    s += `<text x="${cx}" y="${cy - R + 16}" font-size="9.5" fill="rgba(159,220,255,.45)" text-anchor="middle" font-family="system-ui,sans-serif">${name4(hdg)}</text>`;

    // 当前卫星方向
    const inView = Math.abs(rel) <= 60 && tgt.el > 0;
    const col = inView ? "#2ee6a8" : "#ffb020";
    s += `<line x1="${cx}" y1="${cy}" x2="${tx}" y2="${ty}" stroke="${col}" stroke-width="2" stroke-dasharray="5 4" opacity=".8"/>`;
    s += `<circle cx="${tx}" cy="${ty}" r="16" fill="${col}" opacity=".18"/>`;
    s += `<circle cx="${tx}" cy="${ty}" r="9" fill="none" stroke="${col}" stroke-width="2.5"/>`;
    s += `<circle cx="${tx}" cy="${ty}" r="3.5" fill="${col}"/>`;
    s += `<text x="${tx}" y="${ty + 30}" font-size="11" font-weight="700" fill="${col}" text-anchor="middle" font-family="system-ui,sans-serif">仰角 ${tgt.el.toFixed(0)}°</text>`;

    // 中心准星（代表手机正前方/机头所指方向）
    s += `<path d="M${cx - 14} ${cy}H${cx - 5}M${cx + 5} ${cy}H${cx + 14}M${cx} ${cy - 14}V${cy - 5}M${cx} ${cy + 5}V${cy + 14}" stroke="#fff" stroke-width="1.6" opacity=".55"/>`;
    s += `<circle cx="${cx}" cy="${cy}" r="2" fill="#fff" opacity=".7"/>`;

    // 转向提示
    const dir = Math.abs(rel) < 8 ? "对准了！抬头看" : (rel > 0 ? `向右转 ${Math.abs(rel).toFixed(0)}°` : `向左转 ${Math.abs(rel).toFixed(0)}°`);
    s += `<text x="${cx}" y="${cy + R + 26}" font-size="13" font-weight="700" fill="${Math.abs(rel) < 8 ? "#2ee6a8" : "#e6eefa"}" text-anchor="middle" font-family="system-ui,sans-serif">${dir}</text>`;

    w.innerHTML = `<div class="cmp-stage" style="width:${size}px;height:${size + 34}px">
      <svg viewBox="0 0 ${size} ${size + 24}" width="${size}" height="${size + 24}" xmlns="http://www.w3.org/2000/svg">${s}</svg>
    </div>`;
  }

  function hintHTML() {
    return `<div class="cmp-hint">📱 点「启动手持罗盘」后，把手机举在胸前慢慢转一圈，绿色目标圈会告诉你卫星在哪个方向——转向目标圈，再按「仰角」抬头。</div>`;
  }

  /* ---- 启动 / 停止 ---- */
  async function start() {
    if (state.active) return true;
    state.pending = true;
    if (state.supported === null) state.supported = "DeviceOrientationEvent" in window;
    if (!state.supported) {
      state.pending = false; if (state.onChange) state.onChange();
      uiMsg("❌ 当前设备/浏览器不支持方向传感器，请用手机浏览器打开本页。桌面端只能看静态罗盘图。", "err");
      return false;
    }
    // iOS 13+ 需手势内授权
    if (typeof DeviceOrientationEvent.requestPermission === "function") {
      try {
        const res = await DeviceOrientationEvent.requestPermission();
        if (res !== "granted") { state.pending = false; if (state.onChange) state.onChange(); uiMsg("⚠️ 你拒绝了传感器权限，无法跟随转动。可在浏览器设置里重新允许。", "err"); return false; }
      } catch (e) {
        state.pending = false; if (state.onChange) state.onChange();
        uiMsg("⚠️ 传感器授权失败（需 https 且手机浏览器直接打开）。", "err");
        return false;
      }
    }
    window.addEventListener("deviceorientationabsolute", onOrient, true);
    window.addEventListener("deviceorientation", onOrient, true);
    state.active = true; state.pending = false;
    state.gotEvent = false; state.gotHeading = false;
    if (state.onChange) state.onChange();   // 此处 active 已为 true，按钮才切到「停止」
    uiMsg("⏳ 正在等待传感器数据…请轻轻晃动手机", "busy");
    tick();
    // 1.6 秒内没有收到任何方向事件 → 说明设备没有可用传感器（多为桌面电脑/无磁力计）
    setTimeout(() => {
      if (!state.active) return;
      if (!state.gotHeading) {
        state.active = false;
        cancelAnimationFrame(state.raf); state.raf = null;
        window.removeEventListener("deviceorientationabsolute", onOrient, true);
        window.removeEventListener("deviceorientation", onOrient, true);
        render();
        uiMsg("❌ 没有检测到方向传感器数据。手持罗盘需要手机（含磁力计/陀螺仪）并用 https 打开；桌面电脑只能用上面的静态天顶图。", "err");
        if (state.onFail) state.onFail();
        if (state.onChange) state.onChange();
        return;
      }
      uiMsg("✅ 已启动：举起手机慢慢转动，目标圈会跟着你的朝向变化。", "ok");
    }, 1600);
    return true;
  }
  function stop() {
    window.removeEventListener("deviceorientationabsolute", onOrient, true);
    window.removeEventListener("deviceorientation", onOrient, true);
    state.active = false;
    state.heading = null;
    if (state.onChange) state.onChange();
    cancelAnimationFrame(state.raf);
    state.raf = null;
    render();
    uiMsg("已停止跟随。", "");
  }
  function tick() {
    if (!state.active) return;
    render();
    state.raf = requestAnimationFrame(tick);
  }

  function uiMsg(html, type) {
    const m = document.getElementById("cmpMsg");
    if (!m) return;
    m.hidden = !html;
    m.className = "geo-msg" + (type ? " " + type : "");
    m.innerHTML = html;
  }

  /* ---- 对外接口 ---- */
  window.HandCompass = {
    mount(el) {
      if (state.wrap === el && state.active) return;   // 同一节点重复挂载不重置状态
      state.wrap = el;
      if (!state.active) el.innerHTML = hintHTML();
      else render();
    },
    setTarget(az, el, decl) {
      state.target = { az, el };
      state.decl = decl || 0;
      if (state.active) render();
    },
    start, stop,
    onFail: null,   // 启动失败回调（由调用方复位按钮）
    onChange: null, // 状态变化回调
    get active() { return state.active; },
    get pending() { return state.pending; },
    get heading() { return state.heading; },
  };
})();
