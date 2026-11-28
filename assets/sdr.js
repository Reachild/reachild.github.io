/* ---- SDR 全球守听地图 ---- */
(function () {
  const NODES = window.SDR_NODES || [];
  const LAND = window.SDR_LAND || "";
  const host = document.getElementById("sdrMap");
  if (!host || !NODES.length) return;

  const W = 720, H = 360;
  const px = lon => (lon + 180) / 360 * W;
  const py = lat => (90 - lat) / 180 * H;
  const GEO_KEY = "ham_station_geo";
  const VIEW_ALL = [0, 0, W, H];
  const VIEW_CN  = [504, 70, 130, 106];   // 中国窗口：东经 72–137、北纬 55–2（含曾母暗沙）

  /* ---------- 区域 / 距离 ---------- */
  function regionOf(lat, lon) {
    if (lat >= 5 && lat <= 55 && lon >= 70 && lon <= 150) return "东亚·东南亚";
    if (lat <= 5 && lat >= -50 && lon >= 110 && lon <= 180) return "大洋洲";
    if (lat >= 34 && lat <= 72 && lon >= -25 && lon <= 45) return "欧洲";
    if (lat >= -36 && lat <= 34 && lon >= -20 && lon <= 52) return "非洲";
    if (lat >= 7 && lat <= 75 && lon >= -170 && lon <= -50) return "北美";
    if (lat >= -56 && lat <= 13 && lon >= -85 && lon <= -30) return "南美";
    if (lat >= -10 && lon >= 25) return "亚洲";
    return "其他";
  }
  function haversine(a1, o1, a2, o2) {
    const R = 6371, r = Math.PI / 180;
    const dA = (a2 - a1) * r, dO = (o2 - o1) * r;
    const h = Math.sin(dA / 2) ** 2 + Math.cos(a1 * r) * Math.cos(a2 * r) * Math.sin(dO / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function myGeo() {
    try {
      const g = JSON.parse(localStorage.getItem(GEO_KEY) || "null");
      if (g && isFinite(g.lat) && isFinite(g.lon)) return g;
    } catch (e) {}
    return null;
  }

  /* ---------- 节点预处理 ---------- */
  const ITEMS = NODES.map((n, i) => {
    const [lat, lon, loc, ant, lo, hi, u, um, url] = n;
    return { i, lat, lon, loc, ant, lo, hi, u, um, url, region: regionOf(lat, lon), dist: null, off: false, full: um > 0 && u >= um };
  });
  function stampDistance() {
    const me = myGeo();
    ITEMS.forEach(it => { it.dist = me ? haversine(me.lat, me.lon, it.lat, it.lon) : null; });
    return me;
  }
  let me = stampDistance();

  /* ---------- 状态 ---------- */
  const st = { q: "", region: "全部", freeOnly: false, sort: me ? "dist" : "free", limit: 40 };

  /* ---------- 地图 ---------- */
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("class", "sdr-map");
  svg.setAttribute("viewBox", VIEW_ALL.join(" "));
  svg.setAttribute("preserveAspectRatio", "xMidYMid meet");

  let grid = "";
  for (let lon = -180; lon <= 180; lon += 30) grid += `M${px(lon)},0V${H}`;
  for (let lat = -60; lat <= 60; lat += 30) grid += `M0,${py(lat)}H${W}`;
  const gGrid = document.createElementNS(NS, "path");
  gGrid.setAttribute("d", grid); gGrid.setAttribute("class", "sdr-grid");
  const gLand = document.createElementNS(NS, "path");
  gLand.setAttribute("d", LAND); gLand.setAttribute("class", "sdr-land");
  svg.append(gLand, gGrid);

  const gDots = document.createElementNS(NS, "g");
  ITEMS.forEach(it => {
    const c = document.createElementNS(NS, "circle");
    c.setAttribute("cx", px(it.lon).toFixed(1));
    c.setAttribute("cy", py(it.lat).toFixed(1));
    c.setAttribute("r", (1.7 + Math.min(1.8, it.um / 10)).toFixed(2));
    c.setAttribute("class", "sdr-dot " + (it.full ? "full" : "open"));
    c.dataset.i = it.i;
    gDots.appendChild(c);
    it.el = c;
  });
  svg.appendChild(gDots);

  const gMe = document.createElementNS(NS, "g");
  if (me) {
    const c1 = document.createElementNS(NS, "circle");
    c1.setAttribute("cx", px(me.lon)); c1.setAttribute("cy", py(me.lat));
    c1.setAttribute("r", 5); c1.setAttribute("class", "sdr-me-ring");
    const c2 = document.createElementNS(NS, "circle");
    c2.setAttribute("cx", px(me.lon)); c2.setAttribute("cy", py(me.lat));
    c2.setAttribute("r", 1.6); c2.setAttribute("class", "sdr-me-dot");
    gMe.append(c1, c2);
    svg.appendChild(gMe);
  }
  host.appendChild(svg);

  /* ---------- 独立窗口判定 ---------- */
  const STANDALONE = (["standalone", "window-controls-overlay", "fullscreen", "minimal-ui"]
    .some(m => window.matchMedia && window.matchMedia(`(display-mode: ${m})`).matches))
    || navigator.standalone === true;

  /* ---------- https 能力判定：只有 kiwisdr 官方反代域名支持 https ----------
     IP:8073 直连节点是 http，https 页面无权对它做任何探测（混合内容拦截），
     点击时只能直接尝试打开。 */
  function canTLS(url) {
    return /\.proxy\.kiwisdr\.com$/i.test(String(url).split("/")[0]);
  }

  /* ---------- 实时在线检测（用户浏览器视角） ---------- */
  /* 用 <img> 探测：只关心「TCP/TLS 是否建立」。
     onload / onerror 都代表服务器给了响应（在线）；只有超时才算无响应。
     （no-cors fetch 在部分 PWA 里会直接 resolve 出不透明响应，导致假「在线」） */
  function probeTLS(url, timeout) {
    return new Promise(resolve => {
      if (!canTLS(url)) return resolve(null);
      const t0 = Date.now();
      const img = new Image();
      let done = false;
      const finish = ok => {
        if (done) return; done = true;
        clearTimeout(timer);
        img.onload = img.onerror = null;
        img.src = "";                       // 断开请求
        resolve({ ok, ms: Date.now() - t0 });
      };
      const timer = setTimeout(() => finish(false), timeout || 6000);
      img.onload = () => finish(true);
      img.onerror = () => finish(true);     // 有响应但没图 → 服务器活着
      img.referrerPolicy = "no-referrer";
      img.src = "https://" + url + "/favicon.ico?_=" + Date.now();
    });
  }
  /* 探测顺序：favicon → 根路径（有些反代不带 favicon，避免误判离线） */
  function probeAny(url, deadline) {
    const left = () => Math.max(1200, deadline - Date.now());
    return new Promise(resolve => {
      probeTLS(url, Math.min(3500, left())).then(r => {
        if (r && r.ok) return resolve(r);
        probePath(url, "/", Math.min(4000, left()), "https").then(resolve);
      });
    });
  }
  function probePath(url, path, timeout, scheme) {
    return new Promise(resolve => {
      const t0 = Date.now();
      const img = new Image();
      let done = false;
      const finish = ok => {
        if (done) return; done = true;
        clearTimeout(timer); img.onload = img.onerror = null; img.src = "";
        resolve({ ok, ms: Date.now() - t0, scheme: scheme || "https" });
      };
      const timer = setTimeout(() => finish(false), timeout || 4000);
      img.onload = () => finish(true);
      img.onerror = () => finish(true);
      img.referrerPolicy = "no-referrer";
      img.src = (scheme || "https") + "://" + url + path + "?_probe=" + Date.now();
    });
  }
  async function sdrCheck(hosts) {
    const out = {};
    await Promise.all(hosts.map(async h => { const r = await probeTLS(h); if (r) out[h] = r; }));
    return out;
  }

  /* ---------- 状态卡 ---------- */
  function sdrCardHTML(icon, color, title, sub, note, buttons) {
    return '<div style="max-width:330px;width:100%;text-align:center;color:#dbe7f7;font-size:13px;line-height:1.7;'
      + 'background:linear-gradient(165deg,#14213a,#0b1220);border:1px solid ' + color + ';'
      + 'border-radius:16px;padding:22px 18px;box-shadow:0 12px 40px rgba(0,0,0,.6)">'
      + '<div style="font-size:26px;margin-bottom:8px">' + icon + '</div>'
      + '<b style="color:' + color + '">' + title + '</b>'
      + '<div style="opacity:.7;margin:8px 0;word-break:break-all">' + sub + '</div>'
      + '<div style="opacity:.6;font-size:12px">' + note + '</div>'
      + '<div style="display:flex;gap:8px;justify-content:center;margin-top:14px;flex-wrap:wrap">' + buttons + '</div>'
      + '</div>';
  }
  function btnHTML(id, label, primary) {
    return '<button id="' + id + '" class="btn small ' + (primary ? "primary" : "ghost") + '" style="width:auto">' + label + '</button>';
  }
  /* 卡片里的「真链接」：这是移动端/PWA 里唯一 100% 能打开外站的元素，
     任何自动打开失败时用户点它即可（点击本身就是一个合法手势）。 */
  function linkHTML(href, label) {
    return '<a id="sdrGoLink" class="btn small primary" href="' + href + '" target="_blank" rel="noopener noreferrer" '
      + 'style="width:auto;text-decoration:none;display:inline-flex;align-items:center">' + label + '</a>';
  }
  function sdrShowCard(inner) {
    sdrClose();
    const d = document.createElement("div");
    d.id = "sdrOpen";
    d.style.cssText = "position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;background:rgba(4,8,14,.9);padding:20px";
    d.innerHTML = inner;
    document.body.appendChild(d);
    d.__shown = Date.now();
    return d;
  }
  function sdrClose() { const el = document.getElementById("sdrOpen"); if (el) el.remove(); }

  function bindCopy(d, url, scheme, btn) {
    const full = scheme + "://" + url;
    const done = () => { btn.textContent = "已复制 ✓"; setTimeout(sdrClose, 1200); };
    if (navigator.clipboard) navigator.clipboard.writeText(full).then(done).catch(() => {
      const ta = document.createElement("textarea"); ta.value = full;
      ta.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(ta);
      ta.select(); try { document.execCommand("copy"); done(); } catch (_) {} ta.remove();
    });
  }

  function sdrLoading(url, scheme, onCancel) {
    const full = scheme + "://" + url;
    const d = sdrShowCard(sdrCardHTML("📡", "#8fe0ff", "正在连接接收机…", full,
      "新窗口通常 3–10 秒出界面。<br>如果没弹出窗口，点下面这个按钮。",
      linkHTML(full, "打开接收机 ↗") + btnHTML("sdrOpenCancel", "取消")));
    const c = d.querySelector("#sdrOpenCancel");
    if (c) c.onclick = () => { sdrClose(); if (onCancel) onCancel(); };
    return d;
  }
  function sdrManual(url, scheme) {
    const full = scheme + "://" + url;
    const d = sdrShowCard(sdrCardHTML("👆", "#8fe0ff", "请点下面的按钮打开", full,
      "浏览器没有自动弹窗（常见于已安装的 PWA / 部分手机浏览器）。点按钮即可，不影响收听。",
      linkHTML(full, "打开接收机 ↗") + btnHTML("sdrOpenCopy", "复制地址") + btnHTML("sdrOpenBack", "关闭")));
    const k = d.querySelector("#sdrOpenCopy"); if (k) k.onclick = () => bindCopy(d, url, scheme, k);
    const b = d.querySelector("#sdrOpenBack"); if (b) b.onclick = sdrClose;
  }
  function sdrFail(url, scheme, note, onRetry) {
    const full = scheme + "://" + url;
    const d = sdrShowCard(sdrCardHTML("🔌", "#ffb020", "这个节点没有响应", full,
      note || "实测无法建立连接：节点已离线、人数已满，或当前网络封锁了该地址。",
      linkHTML(full, "仍然打开 ↗") + btnHTML("sdrGoRetry", "重试")
      + btnHTML("sdrOpenCopy", "复制") + btnHTML("sdrOpenBack", "关闭")));
    const q = id => d.querySelector("#" + id);
    const r = q("sdrGoRetry");  if (r) r.onclick = () => { sdrClose(); if (onRetry) onRetry(); };
    const k = q("sdrOpenCopy"); if (k) k.onclick = () => bindCopy(d, url, scheme, k);
    const b = q("sdrOpenBack"); if (b) b.onclick = sdrClose;

  }

  /* ---------- 打开外链 ---------- */
  function openExternal(url, scheme) {
    const full = (scheme || "https") + "://" + url;
    try { const w = window.open(full, "_blank"); if (w) return true; } catch (e) {}
    try {
      const a = document.createElement("a");
      a.href = full; a.target = "_blank"; a.rel = "noopener noreferrer";
      a.style.display = "none"; document.body.appendChild(a);
      a.click(); a.remove(); return true;
    } catch (e) {}
    return false;
  }

  /* 新窗口状态：none 没窗口 / closed 被关 / blank 还停在空白 / moved 已进入目标站点
     注意：赋值 location.href 后，href 不会立刻变（约 0.4–1s 才提交），
     提交后变成跨域，读取会抛错 —— 抛错本身就说明「进去了」。 */
  function navState(w) {
    if (!w) return "none";
    if (w.closed) return "closed";
    try {
      const h = w.location.href;
      if (h && h !== "about:blank") return "moved";
      return "blank";
    } catch (e) { return "moved"; }
  }
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  /* 点击 → 同步开窗 → 持续观察窗口是否真的进了节点站 */
  async function openWithCheck(url) {
    let w = null;
    try { w = window.open("", "_blank"); } catch (e) { w = null; }

    const probeable = canTLS(url);
    const first = "http";                       // 顶层导航用 http 不会被混合内容拦
    const go = sc => {
      if (w && !w.closed) { try { w.location.href = sc + "://" + url; return; } catch (e) {} }
      openExternal(url, sc);
    };

    if (!w) {                                   // PWA / 浏览器拦截了自动开窗
      sdrManual(url, first);
      openExternal(url, first);
      return;
    }

    let moved = false, stopped = false, cancelled = false;
    sdrLoading(url, first, () => { cancelled = true; stopped = true; try { if (w && !w.closed) w.close(); } catch (e) {} });
    go(first);

    const watch = setInterval(() => {
      if (stopped || cancelled) { clearInterval(watch); return; }
      const s2 = navState(w);
      if (s2 === "moved") { moved = true; clearInterval(watch); sdrClose(); }
      else if (s2 === "closed" || s2 === "none") {
        clearInterval(watch); stopped = true;
        if (!moved) sdrManual(url, first);
      }
    }, 250);
    setTimeout(() => { clearInterval(watch); }, 30000);   // 最长观察 30 秒

    if (!probeable) {                           // 直连 IP:8073，无法探测，给它 20 秒
      await sleep(20000);
      if (!moved && !stopped) sdrManual(url, first);
      return;
    }

    await sleep(4500);                          // 正常节点 0.4–3 秒就提交
    if (moved) return;
    const r = await probeAny(url, Date.now() + 6000);
    console.log("[SDR] probe", url, r);
    if (moved) return;
    if (r && r.ok) { go(r.scheme || "https"); await sleep(3000); if (moved) return; }
    stopped = true;
    sdrFail(url, first, r && r.ok
      ? "探测有响应，但浏览器没能打开界面；可能人数已满或需要登录。"
      : null, () => openWithCheck(url));
    if (w && !w.closed) { try { w.stop(); } catch (e) {} }
  }

  /* 安全网：用户从别的窗口切回来时，卡住的加载卡自动收起 */
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    const el = document.getElementById("sdrOpen");
    if (el && el.__shown && Date.now() - el.__shown > 1500 && el.innerText.indexOf("正在连接") >= 0) sdrClose();
  });
  function markAlive(url, st2) {
    const it = ITEMS.find(x => x.url === url);
    if (it && it.el) { it.off = false; it.el.classList.remove("off"); }
    updateBadge(url, { ok: true, ms: st2.ms });
  }
  function updateBadge(url, st2) {
    if (!listEl) return;
    const sel = '.sdr-badge[data-u="' + (window.CSS && CSS.escape ? CSS.escape(url) : url) + '"]';
    const b = listEl.querySelector(sel);
    if (!b) return;
    b.textContent = st2.ok ? "在线 " + st2.ms + "ms" : "无响应";
    b.className = "sdr-badge " + (st2.ok ? "ok" : "down");
  }

  window.__sdrBuild = "v14";
  console.log("[SDR] build", window.__sdrBuild, "| nodes", ITEMS.length, "| standalone", STANDALONE);

  /* ---------- 悬停提示 ---------- */
  function showTip(it, ev) {
    const box = host.getBoundingClientRect();
    const occ = it.um ? `${it.u}/${it.um} 人在用` : "占用未知";
    tip.innerHTML = `<b>${it.loc}</b>`
      + (it.ant ? `<span>${it.ant}</span>` : "")
      + `<span>${it.region} · 覆盖 ${it.lo}–${it.hi} MHz · ${occ}${it.dist != null ? ` · 距你约 ${Math.round(it.dist)} km` : ""}</span>`
      + `<em>${it.full ? "已满，可能连不上" : "点击打开收听"} · ${it.url}</em>`;
    tip.style.display = "block";
    const x = ev.clientX - box.left, y = ev.clientY - box.top;
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    tip.style.left = Math.min(Math.max(8, x - tw / 2), box.width - tw - 8) + "px";
    tip.style.top  = (y - th - 12 < 8 ? y + 16 : y - th - 12) + "px";
  }
  function hideTip() { tip.style.display = "none"; }

  svg.addEventListener("mouseover", e => {
    const t = e.target.closest(".sdr-dot");
    if (t) showTip(ITEMS[+t.dataset.i], e);
  });
  svg.addEventListener("mousemove", e => {
    const t = e.target.closest(".sdr-dot");
    if (t) showTip(ITEMS[+t.dataset.i], e); else hideTip();
  });
  svg.addEventListener("mouseleave", hideTip);
  svg.addEventListener("click", e => {
    const t = e.target.closest(".sdr-dot");
    if (!t) return;
    const url = ITEMS[+t.dataset.i].url;
    try { openWithCheck(url); } catch (err) { window.open("https://" + url, "_blank"); }
  });

  /* ---------- 筛选与列表 ---------- */
  const listEl = document.getElementById("sdrList");
  const statEl = document.getElementById("sdrStat");
  const moreEl = document.getElementById("sdrMore");
  const qEl = document.getElementById("sdrQ");
  const sortEl = document.getElementById("sdrSort");
  const freeEl = document.getElementById("sdrFree");
  const zoomEl = document.getElementById("sdrZoom");

  function filtered() {
    const q = st.q.trim().toLowerCase();
    let out = ITEMS.filter(it => {
      if (st.region !== "全部" && it.region !== st.region) return false;
      if (st.freeOnly && it.full) return false;
      if (!q) return true;
      return (it.loc + " " + it.ant + " " + it.url + " " + it.region).toLowerCase().includes(q);
    });
    const sorters = {
      dist: (a, b) => (a.full - b.full) || ((a.dist ?? 1e9) - (b.dist ?? 1e9)) || a.u - b.u,
      free: (a, b) => (a.full - b.full) || (a.u / (a.um || 1)) - (b.u / (b.um || 1)) || a.loc.localeCompare(b.loc),
      name: (a, b) => a.loc.localeCompare(b.loc)
    };
    return out.sort(sorters[st.sort] || sorters.free);
  }

  function render() {
    const list = filtered();
    const vis = new Set(list.map(it => it.i));
    ITEMS.forEach(it => it.el.style.display = vis.has(it.i) ? "" : "none");

    const nearest = me ? list.reduce((m, it) => (it.dist != null && it.dist < m ? it.dist : m), Infinity) : Infinity;
    statEl.innerHTML = `<b>${list.length}</b> 个节点符合条件`
      + (isFinite(nearest) ? `｜最近 <b>${Math.round(nearest)} km</b>`
                           : `｜<a href="#tool-satpass" class="sdr-link">填好地面站坐标</a>可按距离排序`)
      + `｜在线总数 ${ITEMS.length}`;

    const rows = list.slice(0, st.limit).map(it => {
      const occ = it.um ? `${it.u}/${it.um}` : "?";
      const badge = it.off ? `<span class="sdr-badge down" data-u="${esc(it.url)}">无响应</span>`
        : it.full ? `<span class="sdr-badge full" data-u="${esc(it.url)}">已满</span>`
        : `<span class="sdr-badge ok" data-u="${esc(it.url)}">空闲</span>`;
      return `<div class="sdr-row">
        <div class="sdr-main"><b>${esc(it.loc)}</b>
          <span class="sdr-sub">${esc(it.ant || it.region)}</span></div>
        <div class="sdr-meta"><span>${it.lo}–${it.hi} MHz</span><span>${occ} 人</span>
          ${it.dist != null ? `<span>${Math.round(it.dist)} km</span>` : ""}${badge}</div>
        <a class="btn small primary sdr-go" style="white-space:nowrap" href="http://${esc(it.url)}">收听</a>
      </div>`;
    }).join("");
    listEl.innerHTML = rows || `<p class="sdr-empty">没有匹配的节点，换个关键词试试（可搜地名 / 呼号 / 国家）。</p>`;
    listEl.querySelectorAll(".sdr-row a").forEach(a => {
      a.addEventListener("click", e => {
        e.preventDefault();
        const url = a.getAttribute("href").replace(/^https?:\/\//, "");
        try { openWithCheck(url); } catch (err) { window.open("https://" + url, "_blank"); }
      });
    });
    moreEl.hidden = list.length <= st.limit;
    moreEl.textContent = `显示更多（剩余 ${Math.max(0, list.length - st.limit)}）`;
    // 批量实时检测可见的 https 节点（直连 http 节点浏览器无权探测，保持原徽标）
    clearTimeout(window.__sdrProbeT);
    window.__sdrProbeT = setTimeout(() => {
      sdrCheck(list.slice(0, st.limit).map(x => x.url)).then(res => {
        Object.keys(res).forEach(u => {
          updateBadge(u, res[u]);
          const it = ITEMS.find(x => x.url === u);
          if (it && it.el) { it.off = !res[u].ok; it.el.classList.toggle("off", !res[u].ok); }
        });
      });
    }, 300);
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  /* ---------- 交互绑定 ---------- */
  if (qEl) qEl.addEventListener("input", () => { st.q = qEl.value; st.limit = 40; render(); });

  document.querySelectorAll("#sdrRegions .sdr-chip").forEach(ch => {
    ch.addEventListener("click", () => {
      document.querySelectorAll("#sdrRegions .sdr-chip").forEach(x => x.classList.remove("on"));
      ch.classList.add("on");
      st.region = ch.dataset.r; st.limit = 40;
      /* 视图跟随区域：东亚/中国大陆类 → 中国窗口；其他 → 全球 */
      if (zoomEl) {
        const wantCN = /东亚|大陆|中国/.test(ch.dataset.r || "");
        const isCN = svg.getAttribute("viewBox") === VIEW_CN.join(" ");
        if (wantCN !== isCN) {
          zoomEl.dataset.mode = wantCN ? "cn" : "all";
          zoomEl.textContent = wantCN ? "🌍 看全球" : "🔍 放大东亚";
          svg.setAttribute("viewBox", (wantCN ? VIEW_CN : VIEW_ALL).join(" "));
          svg.classList.toggle("zoomed", wantCN);
        }
      }
      render();
    });
  });

  if (freeEl) freeEl.addEventListener("click", () => {
    st.freeOnly = !st.freeOnly;
    freeEl.classList.toggle("on", st.freeOnly);
    st.limit = 40; render();
  });

  if (sortEl) { sortEl.value = st.sort; sortEl.addEventListener("change", () => { st.sort = sortEl.value; render(); }); }

  if (moreEl) moreEl.addEventListener("click", () => { st.limit += 60; render(); });

  if (zoomEl) zoomEl.addEventListener("click", () => {
    const cn = zoomEl.dataset.mode !== "cn";
    zoomEl.dataset.mode = cn ? "cn" : "all";
    zoomEl.textContent = cn ? "🌍 看全球" : "🔍 放大东亚";
    svg.setAttribute("viewBox", (cn ? VIEW_CN : VIEW_ALL).join(" "));
    svg.classList.toggle("zoomed", cn);
  });

  /* 坐标变更后重算距离 */
  window.addEventListener("storage", e => { if (e.key === GEO_KEY) { me = stampDistance(); render(); } });
  const geoRefresh = document.getElementById("sdrGeoRefresh");
  if (geoRefresh) geoRefresh.addEventListener("click", () => {
    me = stampDistance();
    if (!me) { location.hash = "#tool-satpass"; return; }
    render();
  });

  render();
})();
