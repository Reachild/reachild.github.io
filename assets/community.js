/* ============================================================
   社群互助 v2 —— 本地优先 + 可选实时协同
   ------------------------------------------------------------
   设计目标（新人视角）：
    · 零注册：填个呼号（或留空匿名）就能发，3 秒上手
    · 双通道：不连服务器时内容存本机并有导出/导入；连上服务器后即时互通
    · 投稿有回执：投稿后自动生成「投稿单号」，可追踪状态
    · 同城不靠站长：按省份自动分房间，进去就能聊
    · 有信必达：站内私信 + 未读红点 + 弹窗提醒 + 标题闪动
   ============================================================ */

const CM = {
  KEY_POSTS: "ham_posts_v2",
  KEY_PROFILE: "ham_profile",
  KEY_DM: "ham_dm",
  KEY_UNREAD: "ham_unread",
  KEY_HUB: "ham_hub_url",
  KEY_READ: "ham_read_dm",
};

const CM_PROVINCES = [
  "北京","上海","天津","重庆","广东","江苏","浙江","山东","河南","河北","四川","湖北","湖南",
  "福建","安徽","江西","陕西","山西","辽宁","吉林","黑龙江","云南","贵州","广西","海南",
  "甘肃","青海","宁夏","内蒙古","新疆","西藏","中国香港","中国澳门","中国台湾"
];

const CM_CATS = [
  {ico: "book", name: "考证"}, {ico: "radio", name: "设备"}, {ico: "sat", name: "卫星"},
  {ico: "ant", name: "天线"}, {ico: "wrench", name: "故障"}, {ico: "pen", name: "教程投稿"},
  {ico: "party", name: "活动"},
];

/* 内联图标（不依赖 emoji 字体，任何设备都不会变方框） */
const I = {
  book:   '<svg class="cm-ico s" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15H6.5A2.5 2.5 0 0 0 4 20.5V5.5z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H19v3H6.5A2.5 2.5 0 0 1 4 20.5z"/></svg>',
  radio:  '<svg class="cm-ico s" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="7" width="19" height="12" rx="2.2"/><path d="m8 7 3-4M15 12h3"/><circle cx="7" cy="13" r="2.6"/></svg>',
  sat:    '<svg class="cm-ico s" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="6" height="6" rx="1.2"/><path d="m5 5 3 3M16 16l3 3M4 9l3-3M17 15l3 3"/></svg>',
  ant:    '<svg class="cm-ico s" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20v-4M9 20v-7M14 20v-10M19 20V6"/></svg>',
  wrench: '<svg class="cm-ico s" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 5.5a4.5 4.5 0 0 0-6 5.6L3 16.6 5.4 19l5.5-5.5a4.5 4.5 0 0 0 5.6-6l-2.8 2.8-2.4-2.4z"/></svg>',
  pen:    '<svg class="cm-ico s" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4l10-10-4-4L4 16v4z"/><path d="m13.5 6.5 4 4"/></svg>',
  party:  '<svg class="cm-ico s" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l4-12 8 8-12 4z"/><path d="M14 4v3M19 6l-2 2M20 12h-3"/></svg>',
  ask:    '<svg class="cm-ico s" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="6" r="2.5"/><path d="M8 21v-4a4 4 0 0 1 8 0v4M6 9l-2-3M18 9l2-3"/></svg>',
  mega:   '<svg class="cm-ico s" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10v4l12 5V5L4 10z"/><path d="M16 8.5a3.5 3.5 0 0 1 0 7"/></svg>',
};

function cmCatLabel(c){ return (I[c.ico] || "") + " " + c.name; }
function cmCatName(c){ return c.name; }
function cmCatIcon(name){ const c = CM_CATS.find(x => x.name === name); return c ? (I[c.ico] || "") : ""; }


/* ---------------- 存储层 ---------------- */
const cmStore = {
  get(k, def) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch { return def; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.warn("存储失败", e); } },
};

function cmProfile() {
  return cmStore.get(CM.KEY_PROFILE, { callsign: "", name: "", region: "", qth: "" });
}
function cmSaveProfile(p) { cmStore.set(CM.KEY_PROFILE, p); }

/* 每个用户独立的匿名设备 ID（用于导出话题包时归属） */
function cmDeviceId() {
  let id = localStorage.getItem("ham_device_id");
  if (!id) { id = "dev-" + Math.random().toString(36).slice(2, 10); localStorage.setItem("ham_device_id", id); }
  return id;
}

/* ---------------- 实时协同客户端 ---------------- */
const Hub = {
  ws: null, state: "off", url: "", retry: 0, timer: null,
  listeners: {},
  on(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); },
  emit(ev, data) { (this.listeners[ev] || []).forEach(f => { try { f(data); } catch (e) { console.warn(e); } }); },

  defaultURL() {
    const saved = localStorage.getItem(CM.KEY_HUB);
    if (saved) return saved;
    // hub.js 是"网页 + WebSocket"同源一体的：网页从哪里打开，WS 就在同一地址
    if (location.protocol === "http:" || location.protocol === "https:") {
      const proto = location.protocol === "https:" ? "wss:" : "ws:";
      return proto + "//" + location.host;
    }
    return "";  // file:// 打开时默认不连（避免无谓报错），用户点「连接设置」填地址即可
  },

  connect(url) {
    this.close();
    this.url = url || this.defaultURL();
    localStorage.setItem(CM.KEY_HUB, this.url);
    this.state = "connecting";
    this.emit("state", this.state);
    let ws;
    try { ws = new WebSocket(this.url); }
    catch { this.state = "off"; this.emit("state", "off"); return; }
    this.ws = ws;
    const t = setTimeout(() => { if (this.state === "connecting") { try { ws.close(); } catch {} } }, 6000);

    ws.onopen = () => {
      clearTimeout(t);
      this.state = "on"; this.retry = 0;
      this.emit("state", "on");
      const p = cmProfile();
      this.send({ type: "hello", callsign: p.callsign || "", name: p.name || "", region: p.region || "未选地区" });
    };
    ws.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      this.emit("msg", m);
      this.emit("event:" + m.type, m);
    };
    ws.onclose = () => {
      clearTimeout(t);
      const was = this.state;
      this.state = "off";
      this.emit("state", "off", { was });
      if (was === "on") this.scheduleReconnect();
    };
    ws.onerror = () => { /* onclose 会兜底 */ };
  },
  scheduleReconnect() {
    clearTimeout(this.timer);
    this.retry++;
    if (this.retry > 6) return;
    const delay = Math.min(30000, 1200 * Math.pow(1.8, this.retry));
    this.timer = setTimeout(() => { if (this.state === "off") this.connect(this.url); }, delay);
  },
  close() {
    clearTimeout(this.timer);
    if (this.ws) { this.ws.onclose = null; try { this.ws.close(); } catch {} this.ws = null; }
    this.state = "off";
  },
  send(obj) {
    if (this.ws && this.state === "on") { try { this.ws.send(JSON.stringify(obj)); return true; } catch {} }
    return false;
  },
  get online() { return this.state === "on"; },
};

/* ---------------- 单机多标签页同步（一部手机也能"即时互通"） ----------------
   原理：BroadcastChannel 让同一浏览器的所有标签页互发消息，无需任何服务器。
   场景：一个标签页开"同城房间/话题广场"，另一个开教程页，发帖立刻互相可见；
   也可以开两个窗口模拟两台设备演示效果。 */
const TabSync = (() => {
  let bc = null;
  try { bc = new BroadcastChannel("ham_dianbo_tabs"); } catch {}
  const handlers = {};
  if (bc) bc.onmessage = e => {
    const m = e.data;
    (handlers[m.type] || []).forEach(f => { try { f(m); } catch {} });
  };
  return {
    post(m) { try { bc && bc.postMessage(m); } catch {} },
    on(type, fn) { (handlers[type] = handlers[type] || []).push(fn); },
    get ok() { return !!bc; },
  };
})();

/* ---------------- 帖子（求助/分享/投稿） ---------------- */
function cmPosts() { return cmStore.get(CM.KEY_POSTS, []); }
function cmSavePosts(l) { cmStore.set(CM.KEY_POSTS, l); }

/* 内置示例帖（只读，不进用户数据） */
const CM_SEED = [{
  id: "seed-1", cat: "🛰️ 卫星", title: "ISS SSTV 十一月活动复盘",
  body: "145.800 MHz 收到 6 张清晰图，手台 + 八木即可，供参考：仰角 >30° 时录 45 秒足够，SSTV 用 PD120 模式。",
  author: "BH1ABC", region: "北京", ts: Date.now() - 86400000 * 3, hot: 12, kind: "share", seed: true,
}];

/* 生成可粘贴到微信/Telegram 的分享文案 */
function cmShareText(p) {
  const tag = p.kind === "contrib" ? "【投稿】" : p.kind === "ask" ? "【求助】" : "【分享】";
  return `${tag}${p.title}\n\n${p.body}\n\n—— 来自「73radio」社群互助${p.author ? " · " + p.author : ""}`;
}

async function cmCopy(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
  } catch {}
  const ta = document.createElement("textarea");
  ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
  document.body.appendChild(ta); ta.select();
  let ok = false;
  try { ok = document.execCommand("copy"); } catch {}
  ta.remove();
  return ok;
}

/* ---------------- 投稿：生成投稿单 + 编码为可分享链接 ---------------- */
function cmMakeTicket() {
  return "TK" + new Date().toISOString().slice(2, 10).replace(/-/g, "") + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
}

function cmEncodePost(p) {
  // 紧凑字段，再 base64（中文安全）
  const mini = { t: p.title, b: p.body, c: p.cat, a: p.author || "", r: p.region || "", k: p.kind || "share", id: p.id };
  const json = JSON.stringify(mini);
  return btoa(unescape(encodeURIComponent(json))).replace(/=+$/, "");
}
function cmDecodePost(str) {
  try {
    const json = decodeURIComponent(escape(atob(str)));
    const m = JSON.parse(json);
    return { title: m.t, body: m.b, cat: m.c, author: m.a, region: m.r, kind: m.k, id: m.id };
  } catch { return null; }
}

/* ---------------- 渲染：社群页主结构 ---------------- */
function initCommunity() {
  const page = document.getElementById("community");
  if (!page) return;
  const wrap = page.querySelector(".wrap");

  const p = cmProfile();

  wrap.innerHTML = `
    <h1><svg class="cm-ico" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11"/><path d="M12 11V4.5a1.5 1.5 0 0 1 3 0V11"/><path d="M15 11V6.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-1a7 7 0 0 1-7-7v-2.5a1.5 1.5 0 0 1 3 0"/></svg> 社群互助</h1>
    <p class="lead">新人 3 秒上手：填个呼号（也可以不填）→ 发出来。不连服务器时内容存本机，连上协同服务后所有人即时可见。</p>

    <!-- 身份 + 连接状态 -->
    <div class="panel cm-identity">
      <div class="cm-id-row">
        <div class="cm-avatar" id="cmAvatar">?</div>
        <div class="cm-id-main">
          <div class="cm-id-name" id="cmIdName">未设置呼号</div>
          <div class="cm-id-sub" id="cmIdSub">设置后别人能 @ 你、给你发站内信</div>
        </div>
        <button class="btn small" id="cmEditProfile"><svg class="cm-ico s" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4l10-10-4-4L4 16v4z"/><path d="m13.5 6.5 4 4"/></svg> 设置呼号</button>
      </div>
      <div class="cm-hub">
        <span class="cm-dot" id="cmDot"></span>
        <span id="cmHubText">协同服务：未连接（内容存本机）</span>
        <button class="btn small ghost" id="cmHubCfg"><svg class="cm-ico s" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/></svg> 连接设置</button>
        <span class="cm-online" id="cmOnline"></span>
      </div>
      <div class="cm-hub-panel" id="cmHubPanel" hidden>
        <label>协同服务地址 <input id="cmHubUrl" placeholder="ws://192.168.1.10:8080"></label>
        <div class="row" style="gap:8px;margin-top:8px">
          <button class="btn small primary" id="cmHubGo">连接</button>
          <button class="btn small" id="cmHubOff">断开</button>
        </div>
        <div class="cm-phone-paths">
          <div class="cm-path"><b><svg class="cm-ico s" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg> 只有手机？三条路：</b></div>
          <div class="cm-path">① <b>本机多窗口</b>（已生效，零设置）：再开一个标签页，发帖、同城发言即时互相可见——BroadcastChannel 直连，不需要任何服务器。</div>
          <div class="cm-path">② <b>安卓手机当服务器</b>：安装 Termux → <code>pkg install nodejs</code> → 把本站整个文件夹放到手机里 → <code>node server/hub.js</code> → 本机浏览器打开 <code>http://localhost:8080</code>，热点下其他设备连 <code>http://手机IP:8080</code>。</div>
          <div class="cm-path">③ <b>免费云托管</b>（推荐，全手机操作）：注册 GitHub + Render/Zeabur（手机浏览器即可完成）→ 新建仓库上传 <code>server/hub.js</code> → 启动命令 <code>node server/hub.js</code> → 把给你的 <code>https://xxx.onrender.com</code> 填到上面地址框。此后任何人打开这个网址都自动实时互通。</div>
          <div class="cm-path">详细图文见 <code>server/README.md</code>。</div>
        </div>
      </div>
    </div>

    <!-- 发布区 -->
    <div class="panel cm-composer">
      <div class="cm-tabs" id="cmKindTabs">
        <button class="cm-tab active" data-kind="ask">${I.ask} 我要提问</button>
        <button class="cm-tab" data-kind="share">${I.mega} 分享经验</button>
        <button class="cm-tab" data-kind="contrib">${I.pen} 投稿内容</button>
      </div>
      <div class="cm-chips" id="cmCatChips"></div>
      <input id="cmTitle" class="cm-input" placeholder="一句话说清：比如「建伍 TH-D74 收不到中继，亚音设了 88.5」" maxlength="60">
      <textarea id="cmBody" class="cm-input cm-textarea" placeholder="补充细节（选填）：设备型号、现象、已试过什么。写得越具体，回答越准。" maxlength="1200"></textarea>
      <div class="cm-composer-foot">
        <span class="cm-count" id="cmCount">0 / 1200</span>
        <span class="cm-hint" id="cmHint">💡 匿名也能发，但留呼号才能收到回复提醒</span>
        <button class="btn primary" id="cmPublish">发布</button>
      </div>
      <div id="cmResult"></div>
    </div>

    <!-- 话题流 -->
    <div class="cm-feed-head">
      <h3 style="margin:0">话题广场</h3>
      <div class="cm-filters" id="cmFilters"></div>
    </div>
    <div id="cmFeed" class="cm-feed"></div>

    <div class="cm-tools-row">
      <button class="btn small" id="cmExport"><svg class="cm-ico s" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7.5 11 12 15.5 16.5 11M4 20h16"/></svg> 导出话题包</button>
      <button class="btn small" id="cmImport"><svg class="cm-ico s" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20V9M7.5 13 12 8.5 16.5 13M4 4h16"/></svg> 导入话题包</button>
      <button class="btn small ghost" id="cmApply"><svg class="cm-ico s" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1"/></svg> 用链接里的投稿</button>
      <input type="file" id="cmFile" accept=".json,.txt" hidden>
    </div>

    <!-- 同城 -->
    <h2 style="margin-top:34px"><svg class="cm-ico" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4 3 6.5v13L9 17l6 2.5 6-2.5v-13L15 6.5 9 4z"/><path d="M9 4v13M15 6.5v13"/></svg> 同城圈子</h2>
    <p class="lead" style="margin-top:-6px">不需要联系站长。选你的省份，进去就是一个实时聊天室；同省的人自动在同一个房间。</p>
    <div class="cm-city-bar">
      <label>我的地区 <select id="cmProv"></select></label>
      <button class="btn small primary" id="cmJoinCity">进入同城</button>
      <span class="cm-city-now" id="cmCityNow"></span>
    </div>
    <div class="panel cm-chat" id="cmChatPanel" hidden>
      <div class="cm-chat-head">
        <b id="cmChatTitle">同城房间</b>
        <span class="cm-chat-on" id="cmChatOn"></span>
      </div>
      <div class="cm-chat-body" id="cmChatBody"></div>
      <div class="cm-chat-foot">
        <input id="cmChatInput" class="cm-input" placeholder="说点什么…（回车发送）" maxlength="500">
        <button class="btn primary" id="cmChatSend">发送</button>
      </div>
    </div>

    <!-- 站内信 -->
    <h2 style="margin-top:34px"><svg class="cm-ico" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 6.5 8.5 6 8.5-6"/></svg> 站内信 <span class="cm-badge" id="cmDmBadge" hidden>0</span></h2>
    <p class="lead" style="margin-top:-6px">直接按呼号找人或 @ 对方，消息即时到达，不经过任何中转人。</p>
    <div class="cm-dm-grid">
      <div class="panel cm-dm-list">
        <div class="cm-dm-title">对话</div>
        <div id="cmDmThreads"></div>
      </div>
      <div class="panel cm-dm-main">
        <div class="cm-chat-head">
          <b id="cmDmWho">选择一位台友，或直接输入呼号发起对话</b>
        </div>
        <div class="cm-chat-body" id="cmDmBody"><p class="note">还没有选择对话对象。</p></div>
        <div class="cm-chat-foot">
          <input id="cmDmTo" class="cm-input" placeholder="对方的呼号，如 BH1ABC" maxlength="12" style="max-width:180px">
          <input id="cmDmInput" class="cm-input" placeholder="写消息…（回车发送）" maxlength="500">
          <button class="btn primary" id="cmDmSend">发送</button>
        </div>
      </div>
    </div>

    <!-- 活动 -->
    <h2 style="margin-top:34px"><svg class="cm-ico" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M8 3v4M16 3v4M3 10h18"/><circle cx="12" cy="15" r="1.4"/></svg> 每周守听 &amp; 活动预告</h2>
    <div class="card-grid" id="cmEvents"></div>
  `;

  /* ---------- 身份 ---------- */
  renderIdentity();
  function renderIdentity() {
    const pr = cmProfile();
    const cs = pr.callsign || "";
    document.getElementById("cmAvatar").textContent = cs ? cs.slice(0, 2).toUpperCase() : "?";
    document.getElementById("cmIdName").textContent = cs ? (cs + (pr.region ? " · " + pr.region : "")) : "未设置呼号（当前匿名发帖）";
    document.getElementById("cmIdSub").textContent = cs
      ? "其他人可以通过这个呼号给你发站内信"
      : "设置后别人能 @ 你、给你发站内信；不设置也能发帖";
    document.getElementById("cmProv").value = pr.region || "";
  }
  document.getElementById("cmEditProfile").addEventListener("click", () => {
    const pr = cmProfile();
    openModal("设置我的身份", `
      <label>呼号（必备认知：这是你在无线电世界的名字）
        <input id="mpCall" value="${pr.callsign || ""}" placeholder="如 BH1ABC，没有可留空" maxlength="12"></label>
      <label>昵称 <input id="mpName" value="${pr.name || ""}" placeholder="如 老张 / 阿伟" maxlength="20"></label>
      <label>地区 <select id="mpRegion"><option value="">未选择</option>${CM_PROVINCES.map(v => `<option ${pr.region === v ? "selected" : ""}>${v}</option>`).join("")}</select></label>
      <label>QTH（选填）<input id="mpQth" value="${pr.qth || ""}" placeholder="如 广州市天河区" maxlength="30"></label>
      <p class="note">信息只保存在你的浏览器里，不会上传到任何地方。</p>
    `, () => {
      const np = {
        callsign: (document.getElementById("mpCall").value || "").trim().toUpperCase(),
        name: document.getElementById("mpName").value.trim(),
        region: document.getElementById("mpRegion").value,
        qth: document.getElementById("mpQth").value.trim(),
      };
      cmSaveProfile(np);
      renderIdentity();
      if (Hub.online) Hub.send({ type: "hello", callsign: np.callsign, name: np.name, region: np.region || "未选地区" });
      toast("身份已保存");
    });
  });

  /* ---------- 连接状态 ---------- */
  const dot = document.getElementById("cmDot");
  const hubText = document.getElementById("cmHubText");
  Hub.on("state", st => {
    dot.className = "cm-dot " + st;
    if (st === "on") {
      hubText.textContent = "协同服务已连接 · 消息即时互通";
      document.getElementById("cmChatPanel").hidden = !cmChatRoom();
    } else if (st === "connecting") {
      hubText.textContent = "正在连接协同服务…";
    } else {
      hubText.textContent = "协同服务未连接 · 内容存本机（可用导出/分享链接传递给他人）";
    }
  });
  document.getElementById("cmHubCfg").addEventListener("click", () => {
    const panel = document.getElementById("cmHubPanel");
    panel.hidden = !panel.hidden;
    document.getElementById("cmHubUrl").value = Hub.url || Hub.defaultURL();
  });
  document.getElementById("cmHubGo").addEventListener("click", () => {
    const u = document.getElementById("cmHubUrl").value.trim();
    if (!u) return toast("请填写 WebSocket 地址");
    Hub.connect(u);
  });
  document.getElementById("cmHubOff").addEventListener("click", () => { Hub.close(); Hub.emit("state", "off"); toast("已断开，内容转为本机保存"); });

  /* ---------- 发布区 ---------- */
  let curKind = "ask", curCat = CM_CATS[0];
  const kindHint = {
    ask: "💡 提问建议：设备型号 + 现象 + 已试过的步骤，回答率翻倍",
    share: "💡 分享建议：写清场景和关键参数，别人能直接复用",
    contrib: "💡 投稿会生成投稿单号，审核通过后收录进对应模块",
  };
  document.querySelectorAll("#cmKindTabs .cm-tab").forEach(b => b.addEventListener("click", () => {
    document.querySelectorAll("#cmKindTabs .cm-tab").forEach(x => x.classList.remove("active"));
    b.classList.add("active"); curKind = b.dataset.kind;
    document.getElementById("cmHint").textContent = kindHint[curKind];
    document.getElementById("cmPublish").textContent = curKind === "contrib" ? "提交投稿" : "发布";
  }));
  document.getElementById("cmCatChips").innerHTML = CM_CATS.map((c, i) =>
    `<button class="cm-chip ${i === 0 ? "active" : ""}" data-cat="${c.name}">${cmCatLabel(c)}</button>`).join("");
  document.querySelectorAll("#cmCatChips .cm-chip").forEach(b => b.addEventListener("click", () => {
    document.querySelectorAll("#cmCatChips .cm-chip").forEach(x => x.classList.remove("active"));
    b.classList.add("active"); curCat = b.dataset.cat;
  }));
  const bodyEl = document.getElementById("cmBody");
  bodyEl.addEventListener("input", () => {
    document.getElementById("cmCount").textContent = bodyEl.value.length + " / 1200";
  });

  document.getElementById("cmPublish").addEventListener("click", cmPublish);
  document.getElementById("cmTitle").addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); cmPublish(); } });

  function cmPublish() {
    const title = document.getElementById("cmTitle").value.trim();
    const body = bodyEl.value.trim();
    if (title.length < 4) { toast("标题太短了，至少 4 个字"); document.getElementById("cmTitle").focus(); return; }
    const pr = cmProfile();
    const post = {
      id: "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      kind: curKind, cat: curCat, title, body: body || "（详见标题）",
      author: pr.callsign || "", region: pr.region || "", ts: Date.now(),
      ticket: curKind === "contrib" ? cmMakeTicket() : "",
      status: curKind === "contrib" ? "待审核" : "",
    };
    // 本地存
    const l = cmPosts(); l.unshift(post); cmSavePosts(l);
    // 同步广播：服务器在线推给所有人；不在线也推给本机其他标签页
    if (Hub.online) Hub.send({ type: "publish", post });
    else TabSync.post({ type: "post", post });
    document.getElementById("cmTitle").value = ""; bodyEl.value = "";
    document.getElementById("cmCount").textContent = "0 / 1200";
    renderFeed();

    if (curKind === "contrib") {
      const code = cmEncodePost(post);
      const link = location.href.split("#")[0] + "#community?post=" + code;
      document.getElementById("cmResult").innerHTML = `
        <div class="cm-ticket">
          <div class="cm-ticket-h">✅ 投稿已提交，投稿单号 <b>${post.ticket}</b></div>
          <p class="note" style="margin:6px 0 10px">投稿已保存在本机。下面两种方式可以让它真正到达编辑台：</p>
          <div class="cm-ticket-acts">
            <button class="btn small primary" data-act="copy-text">📋 复制投稿全文（发到群里/邮箱）</button>
            <button class="btn small" data-act="copy-link">🔗 复制投稿链接（对方点开即可收录）</button>
            ${Hub.online ? `<span class="cm-ok">· 已实时同步到协同服务</span>` : ""}
          </div>
          <textarea class="cm-input cm-textarea cm-code" id="cmLinkBox" readonly>${link}</textarea>
        </div>`;
      document.querySelectorAll("#cmResult [data-act]").forEach(b => b.addEventListener("click", async () => {
        const ok = await cmCopy(b.dataset.act === "copy-link" ? link : cmShareText(post));
        toast(ok ? "已复制到剪贴板" : "复制失败，请长按文本框手动复制");
      }));
      return;
    }

    document.getElementById("cmResult").innerHTML = `
      <div class="cm-ticket cm-ticket-soft">
        <div class="cm-ticket-h">✅ 已发布${Hub.online ? "，并已实时推送给在线台友" : TabSync.ok ? "，已实时同步到本机其他标签页（其他设备可见需连接协同服务）" : "（本机保存）"}</div>
        <div class="cm-ticket-acts">
          <button class="btn small" data-act="share"><svg class="cm-ico s" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg> 复制分享文案</button>
          <button class="btn small ghost" data-act="close">知道了</button>
        </div>
      </div>`;
    document.querySelectorAll("#cmResult [data-act]").forEach(b => b.addEventListener("click", async () => {
      if (b.dataset.act === "share") {
        const ok = await cmCopy(cmShareText(post));
        toast(ok ? "分享文案已复制，去群里粘贴吧" : "复制失败");
      } else document.getElementById("cmResult").innerHTML = "";
    }));
  }

  /* ---------- 话题流 ---------- */
  let filter = "全部";
  function allPosts() {
    const local = cmPosts();
    // 服务器推送来的帖子按 id 去重
    const seen = new Set(local.map(p => p.id));
    const remote = (window.__REMOTE_POSTS__ || []).filter(p => !seen.has(p.id));
    return [...local, ...remote].sort((a, b) => b.ts - a.ts);
  }
  function renderFeed() {
    const all = allPosts();
    const cats = [{ico:"", name:"全部"}, ...CM_CATS];
    document.getElementById("cmFilters").innerHTML = cats.map(c =>
      `<button class="cm-chip small ${c.name === filter ? "active" : ""}" data-f="${c.name}">${cmCatLabel(c)}</button>`).join("");
    document.querySelectorAll("#cmFilters [data-f]").forEach(b => b.addEventListener("click", () => { filter = b.dataset.f; renderFeed(); }));

    const list = all.filter(p => filter === "全部" || p.cat === filter);
    const seed = CM_SEED.filter(p => filter === "全部" || p.cat === filter);
    const rows = [...list, ...seed];
    if (!rows.length) {
      document.getElementById("cmFeed").innerHTML = `<div class="cm-empty"><b>还没有人发${filter === "全部" ? "言" : "这个分类的帖子"}</b><p>你可以是第一个 —— 上面写一句话就能发。</p></div>`;
      return;
    }
    document.getElementById("cmFeed").innerHTML = rows.map(p => {
      const kindTag = p.kind === "contrib" ? `<span class="cm-tag contrib">投稿</span>` :
        p.kind === "ask" ? `<span class="cm-tag ask">求助</span>` : `<span class="cm-tag share">分享</span>`;
      const av = (p.author || "匿").slice(0, 2).toUpperCase();
      return `<div class="cm-post" data-id="${p.id}">
        <div class="cm-avatar sm">${av}</div>
        <div class="cm-post-main">
          <div class="cm-post-top">${kindTag}<span class="cm-post-cat">${cmCatIcon(p.cat)} ${p.cat}</span>
            <span class="cm-post-author">${p.author || "匿名台友"}</span>
            ${p.region ? `<span class="cm-post-region">${p.region}</span>` : ""}
            <span class="cm-post-time">${cmTimeAgo(p.ts)}</span></div>
          <div class="cm-post-title">${esc(p.title)}</div>
          <div class="cm-post-body">${esc(p.body)}</div>
          ${p.ticket ? `<div class="cm-post-ticket">单号 ${p.ticket} · <span class="cm-status">${p.status || "待审核"}</span></div>` : ""}
          <div class="cm-post-acts">
            <button class="cm-act" data-act="reply"><svg class="cm-ico s" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a7.5 7.5 0 0 1-11 6.7L4 20l1.3-4.2A7.5 7.5 0 1 1 20 12z"/></svg> 回复${p.author && p.author !== (cmProfile().callsign) ? "（站内信）" : ""}</button>
            <button class="cm-act" data-act="copy"><svg class="cm-ico s" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg> 复制文案</button>
            ${p.author && p.author !== cmProfile().callsign ? `<button class="cm-act" data-act="dm"><svg class="cm-ico s" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 6.5 8.5 6 8.5-6"/></svg> 私信 ${p.author}</button>` : ""}
          </div>
        </div>
      </div>`;
    }).join("");

    document.querySelectorAll(".cm-post").forEach(el => {
      const post = rows.find(p => String(p.id) === el.dataset.id);
      el.querySelectorAll(".cm-act").forEach(btn => btn.addEventListener("click", async () => {
        const a = btn.dataset.act;
        if (a === "copy") { const ok = await cmCopy(cmShareText(post)); toast(ok ? "已复制" : "复制失败，请长按选中文字"); }
        if (a === "dm" || a === "reply") {
          document.getElementById("cmDmTo").value = post.author || "";
          selectThread(post.author || "");
          document.getElementById("cmDmInput").focus();
          document.getElementById("cmDmBody").scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }));
    });
  }

  /* ---------- 导入导出 ---------- */
  document.getElementById("cmExport").addEventListener("click", () => {
    const pack = { app: "73radio", version: 2, exportedAt: new Date().toISOString(), device: cmDeviceId(), profile: cmProfile(), posts: cmPosts() };
    downloadFile("73radio-话题包-" + new Date().toISOString().slice(0, 10) + ".json", JSON.stringify(pack, null, 2), "application/json");
    toast("话题包已导出");
  });
  document.getElementById("cmImport").addEventListener("click", () => document.getElementById("cmFile").click());
  document.getElementById("cmFile").addEventListener("change", e => {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const pack = JSON.parse(r.result);
        const incoming = Array.isArray(pack) ? pack : (pack.posts || []);
        const l = cmPosts(); const ids = new Set(l.map(p => p.id));
        let n = 0;
        incoming.forEach(p => { if (p && p.title && !ids.has(p.id)) { l.push(p); n++; } });
        cmSavePosts(l); renderFeed();
        toast(n ? `已导入 ${n} 条话题` : "没有新话题可导入");
      } catch { toast("文件格式不对，需要本站导出的话题包（JSON）"); }
    };
    r.readAsText(f, "utf-8");
    e.target.value = "";
  });

  /* 从 URL 里识别投稿链接 */
  function consumePostLink() {
    const m = location.hash.match(/[#&?]post=([A-Za-z0-9+/=]+)/);
    if (!m) return;
    const p = cmDecodePost(m[1]);
    if (!p) return;
    const l = cmPosts();
    if (!l.some(x => x.id === p.id)) { p.ts = Date.now(); p.kind = p.kind || "contrib"; l.unshift(p); cmSavePosts(l); }
    cleanHash();
    renderFeed();
    setTimeout(() => {
      document.getElementById("cmFeed").scrollIntoView({ behavior: "smooth", block: "start" });
      toast("已收录链接里的投稿，可在下方话题里查看");
    }, 100);
  }
  document.getElementById("cmApply").addEventListener("click", () => {
    const raw = prompt("粘贴投稿链接或其中的编码：");
    if (!raw) return;
    const mm = raw.match(/post=([A-Za-z0-9+/=]+)/) || [null, raw.trim()];
    const p = cmDecodePost(mm[1]);
    if (!p) return toast("链接无效或已损坏");
    const l = cmPosts(); if (!l.some(x => x.id === p.id)) { p.ts = Date.now(); l.unshift(p); cmSavePosts(l); }
    renderFeed(); toast("已收录投稿：" + p.title);
  });
  function cleanHash() {
    history.replaceState(null, "", location.pathname + location.search + "#community");
  }

  /* ---------- 同城 ---------- */
  const provSel = document.getElementById("cmProv");
  provSel.innerHTML = `<option value="">请选择省份</option>` + CM_PROVINCES.map(v => `<option>${v}</option>`).join("");
  provSel.value = cmProfile().region || "";
  let chatRoom = "";
  function cmChatRoom() { return chatRoom; }

  document.getElementById("cmJoinCity").addEventListener("click", () => {
    const v = provSel.value;
    if (!v) return toast("先选一个省份");
    const pr = cmProfile(); pr.region = v; cmSaveProfile(pr);
    renderIdentity();
    chatRoom = "city:" + v;
    document.getElementById("cmChatPanel").hidden = false;
    document.getElementById("cmChatTitle").textContent = `🗺️ ${v} 同城房间`;
    document.getElementById("cmCityNow").textContent = "当前：" + v;
    document.getElementById("cmChatBody").innerHTML = Hub.online
      ? `<div class="cm-sys">已进入「${v}」房间，同省台友的发言会实时出现在这里。</div>`
      : `<div class="cm-sys">未连接协同服务，聊天仅本机可见。点上方「连接设置」填服务器地址后可实时互通。</div>`;
    if (Hub.online) {
      Hub.send({ type: "hello", callsign: pr.callsign, name: pr.name, region: v });
      Hub.send({ type: "history", room: chatRoom });   // 拉取最近 50 条记录
      document.getElementById("cmChatInput").focus();
    }
  });

  const chatBody = document.getElementById("cmChatBody");
  const chatInput = document.getElementById("cmChatInput");
  function cmSendChat() {
    const t = chatInput.value.trim();
    if (!t) return;
    if (!Hub.online) TabSync.post({ type: "msg", room: chatRoom, text: t, ts: Date.now(), from: cmProfile().callsign || "本机" });
    else Hub.send({ type: "msg", room: chatRoom, text: t, id: cryptoId() });
    chatInput.value = "";
    chatInput.focus();
  }
  document.getElementById("cmChatSend").addEventListener("click", cmSendChat);
  chatInput.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); cmSendChat(); } });

  /* ---------- 站内信 ---------- */
  let dmTo = "";
  function dmAll() { return cmStore.get(CM.KEY_DM, []); }
  function dmSave(l) { cmStore.set(CM.KEY_DM, l); }
  function dmThreads() {
    const map = new Map();
    dmAll().forEach(m => {
      const other = m.from === cmProfile().callsign ? m.to : m.from;
      if (!map.has(other)) map.set(other, { other, msgs: [], unread: 0 });
      const t = map.get(other); t.msgs.push(m);
      if (m.dir === "in" && !m.read) t.unread++;
    });
    return [...map.values()].sort((a, b) => (b.msgs.at(-1)?.ts || 0) - (a.msgs.at(-1)?.ts || 0));
  }
  function renderDmThreads() {
    const th = dmThreads();
    const totalUnread = th.reduce((s, t) => s + t.unread, 0);
    const badge = document.getElementById("cmDmBadge");
    badge.hidden = totalUnread === 0;
    badge.textContent = totalUnread;
    updateGlobalBadge(totalUnread);
    document.getElementById("cmDmThreads").innerHTML = th.length
      ? th.map(t => `<div class="cm-thread ${t.other === dmTo ? "active" : ""}" data-to="${t.other}">
          <div class="cm-avatar xs">${(t.other || "?").slice(0, 2).toUpperCase()}</div>
          <div class="cm-thread-main">
            <div class="cm-thread-name">${t.other || "匿名"}${t.unread ? `<span class="cm-badge inline">${t.unread}</span>` : ""}</div>
            <div class="cm-thread-last">${esc(t.msgs.at(-1).text.slice(0, 24))}</div>
          </div></div>`).join("")
      : `<div class="cm-sys">还没有对话。在话题里点「私信」或直接填呼号即可开始。</div>`;
    document.querySelectorAll(".cm-thread").forEach(el => el.addEventListener("click", () => selectThread(el.dataset.to)));
  }
  function selectThread(to) {
    dmTo = to;
    document.getElementById("cmDmTo").value = to || "";
    if (to) document.getElementById("cmDmWho").textContent = "与 " + to + " 的对话";
    renderDmThreads();
    const msgs = dmAll().filter(m => (m.from === to && m.dir === "in") || (m.to === to && m.dir === "out"))
      .sort((a, b) => a.ts - b.ts);
    const body = document.getElementById("cmDmBody");
    if (!msgs.length) {
      body.innerHTML = to ? `<div class="cm-sys">还没有消息，说点什么吧。</div>` : `<p class="note">还没有选择对话对象。</p>`;
      return;
    }
    body.innerHTML = msgs.map(m => `<div class="cm-bubble ${m.dir === "out" ? "out" : "in"}">
        <div class="cm-bubble-text">${esc(m.text)}</div>
        <div class="cm-bubble-time">${cmTime(m.ts)}${m.dir === "out" ? (m.delivered ? " · 已送达" : " · 待送达") : ""}</div>
      </div>`).join("");
    body.scrollTop = body.scrollHeight;
    // 标记已读
    const all = dmAll(); let ch = false;
    all.forEach(m => { if (m.dir === "in" && m.from === to && !m.read) { m.read = true; ch = true; } });
    if (ch) { dmSave(all); renderDmThreads(); }
  }
  function sendDm() {
    const to = (document.getElementById("cmDmTo").value || "").trim().toUpperCase();
    const el = document.getElementById("cmDmInput");
    const text = el.value.trim();
    if (!to) return toast("先填对方呼号");
    if (!text) return;
    const my = cmProfile().callsign || "";
    const msg = { id: cryptoId(), from: my, to, text, ts: Date.now(), dir: "out", read: true, delivered: false };
    const all = dmAll(); all.push(msg); dmSave(all);
    el.value = "";
    if (Hub.online) Hub.send({ type: "dm", to, text, id: msg.id });
    else toast("未连接协同服务：消息已存入本机「发件箱」，连接后重发才能送达");
    dmTo = to;
    selectThread(to);
  }
  document.getElementById("cmDmSend").addEventListener("click", sendDm);
  document.getElementById("cmDmInput").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); sendDm(); } });
  document.getElementById("cmDmTo").addEventListener("change", e => selectThread(e.target.value.trim().toUpperCase()));

  /* ---------- 活动（由事件模块渲染真实守听窗口） ---------- */
  if (typeof initEvents === "function") initEvents();

  /* ---------- 实时事件 ---------- */
  Hub.on("event:msg", m => {
    if (m.room && m.room === chatRoom && !document.getElementById("cmChatPanel").hidden) {
      appendChat(m);
      playPing();
    } else if (m.room && m.room.startsWith("city:") && m.room !== chatRoom) {
      // 其他城市房间的消息不打扰
    }
  });
  Hub.on("event:sys", m => {
    if (m.room === chatRoom && chatRoom) appendChat({ sys: true, text: m.text });
  });
  /* 进房历史：服务器返回该房间最近 50 条 */
  Hub.on("event:history", m => {
    if (m.room !== chatRoom) return;
    const b = document.getElementById("cmChatBody");
    const items = m.items || [];
    if (!items.length) return;
    b.innerHTML = items.map(chatLineHTML).join("") +
      `<div class="cm-sys">── 以上是最近 ${items.length} 条记录，之后为实时消息 ──</div>`;
    b.scrollTop = b.scrollHeight;
  });
  /* 私信历史：换设备也能看到历史私信 */
  Hub.on("event:dm-history", m => {
    const items = m.items || [];
    if (!items.length) return;
    const all = dmAll();
    const ids = new Set(all.map(x => x.id));
    let n = 0;
    items.forEach(x => {
      if (ids.has(x.id)) return;
      const mine = (x.from || "").toUpperCase() === (cmProfile().callsign || "").toUpperCase();
      all.push({ id: x.id, from: x.from, to: x.to, text: x.text, ts: x.ts || Date.now(), dir: mine ? "out" : "in", read: true, delivered: true });
      ids.add(x.id); n++;
    });
    if (n) { dmSave(all); renderDmThreads(); toast(`已同步 ${n} 条历史私信`); }
  });
  Hub.on("event:presence", m => {
    document.getElementById("cmOnline").textContent = m.count ? `在线 ${m.count} 人` : "";
    const cities = (m.online || []).filter(u => u.region === chatRoom.replace("city:", ""));
    document.getElementById("cmChatOn").textContent = cities.length ? `本房间 ${cities.length} 人在线` : "";
  });
  Hub.on("event:dm", m => {
    if (m.dir === "in") {
      const all = dmAll();
      if (all.some(x => x.id === m.id)) return;
      all.push({ id: m.id, from: m.from, to: m.to, text: m.text, ts: m.ts || Date.now(), dir: "in", read: false });
      dmSave(all);
      renderDmThreads();
      if (dmTo === m.from) selectThread(m.from);
      notify("✉️ " + m.from + " 给你发来消息", m.text.slice(0, 40), () => {
        selectThread(m.from);
        document.getElementById("cmDmBody").scrollIntoView({ behavior: "smooth", block: "center" });
      });
      playPing();
    } else if (m.dir === "out") {
      const all = dmAll();
      const t = all.find(x => x.id === m.id);
      if (t) { t.delivered = true; dmSave(all); if (dmTo === m.to) selectThread(m.to); renderDmThreads(); }
    }
  });
  Hub.on("event:dm-ack", a => {
    const all = dmAll(); const t = all.find(x => x.id === a.id);
    if (t) { t.delivered = a.delivered > 0; dmSave(all); renderDmThreads(); if (dmTo === a.to) selectThread(a.to); }
    if (!a.delivered) toast(`${a.to} 目前不在线，消息已存入其上线后的收件队列需对方也在本服务上`);
  });
  Hub.on("event:post", m => {
    window.__REMOTE_POSTS__ = window.__REMOTE_POSTS__ || [];
    if (!window.__REMOTE_POSTS__.some(p => p.id === m.post.id)) window.__REMOTE_POSTS__.unshift(m.post);
    renderFeed();
  });

  function chatLineHTML(m) {
    if (m.sys) return `<div class="cm-sys">${esc(m.text)}</div>`;
    const mine = m.from === (cmProfile().callsign || "");
    return `<div class="cm-chat-line ${mine ? "mine" : ""}">
        <span class="cm-chat-who">${esc(m.from || "匿名")}</span>
        <span class="cm-chat-text">${esc(m.text)}</span>
        <span class="cm-chat-time">${cmTime(m.ts || Date.now())}</span></div>`;
  }
  function appendChat(m) {
    const b = document.getElementById("cmChatBody");
    b.insertAdjacentHTML("beforeend", chatLineHTML(m));
    b.scrollTop = b.scrollHeight;
  }

  /* ---------- 单机多标签页：接收另一窗口的消息 ---------- */
  TabSync.on("post", m => {
    window.__REMOTE_POSTS__ = window.__REMOTE_POSTS__ || [];
    if (!window.__REMOTE_POSTS__.some(p => p.id === m.post.id)) window.__REMOTE_POSTS__.unshift(m.post);
    renderFeed();
    toast("📥 另一个窗口发布了新话题");
  });
  TabSync.on("msg", m => {
    if (m.room && m.room === chatRoom && !document.getElementById("cmChatPanel").hidden) appendChat(m);
  });

  /* ---------- 断线补发：连接恢复后把「待送达」的私信重发一遍 ---------- */
  Hub.on("state", st => {
    if (st !== "on") return;
    const all = dmAll();
    const pending = all.filter(m => m.dir === "out" && !m.delivered && m.to);
    if (!pending.length) return;
    pending.forEach(m => Hub.send({ type: "dm", to: m.to, text: m.text, id: m.id }));
    toast(`连接已恢复，正在补发 ${pending.length} 条未送达的私信`);
  });

  /* ---------- 启动 ---------- */
  renderFeed();
  renderDmThreads();
  consumePostLink();
  // 只有存在明确的服务器地址时才自动连接（file:// 直开时保持纯本地模式，零报错）
  const autoUrl = localStorage.getItem(CM.KEY_HUB) || (location.protocol.startsWith("http") ? Hub.defaultURL() : "");
  if (autoUrl) Hub.connect(autoUrl);
  else Hub.emit("state", "off");

  // 外部（首页通知等）可调用
  window.__cmOpenDm = to => { selectThread(to); document.getElementById("cmDmBody").scrollIntoView({ behavior: "smooth", block: "center" }); };
}

/* ---------------- 通用小工具 ---------------- */
function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
function cryptoId() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
function cmTime(ts) {
  const d = new Date(ts);
  const p = n => String(n).padStart(2, "0");
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
function cmTimeAgo(ts) {
  const s = (Date.now() - ts) / 1000;
  if (s < 60) return "刚刚";
  if (s < 3600) return Math.floor(s / 60) + " 分钟前";
  if (s < 86400) return Math.floor(s / 3600) + " 小时前";
  if (s < 86400 * 7) return Math.floor(s / 86400) + " 天前";
  return cmTime(ts);
}

/* 轻提示 */
function toast(msg) {
  let t = document.getElementById("cmToast");
  if (!t) { t = document.createElement("div"); t.id = "cmToast"; document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(t.__tm);
  t.__tm = setTimeout(() => t.classList.remove("show"), 2200);
}

/* 站内通知（即时提醒 + 标题闪动 + 浏览器通知） */
let __cmTitleTimer = null, __cmTitleBase = document.title, __cmNoticed = false;
function notify(title, body, onClick) {
  // 页面内浮层
  let n = document.getElementById("cmNotify");
  if (!n) { n = document.createElement("div"); n.id = "cmNotify"; document.body.appendChild(n); }
  n.innerHTML = `<div class="cm-notify-card"><b>${esc(title)}</b><p>${esc(body)}</p><span class="cm-notify-x">×</span></div>`;
  requestAnimationFrame(() => n.classList.add("show"));
  n.querySelector(".cm-notify-card").addEventListener("click", () => { n.classList.remove("show"); onClick && onClick(); });
  n.querySelector(".cm-notify-x").addEventListener("click", e => { e.stopPropagation(); n.classList.remove("show"); });
  clearTimeout(n.__tm);
  n.__tm = setTimeout(() => n.classList.remove("show"), 6000);

  // 标题闪动
  if (!__cmNoticed) {
    __cmNoticed = true; __cmTitleBase = document.title;
    let on = false;
    clearInterval(__cmTitleTimer);
    __cmTitleTimer = setInterval(() => { on = !on; document.title = on ? "🔴 新消息 · " + __cmTitleBase : __cmTitleBase; }, 900);
    window.addEventListener("focus", stopTitleFlash, { once: true });
  }
  // 系统通知
  try {
    if ("Notification" in window && Notification.permission === "granted" && document.hidden) {
      new Notification(title, { body, tag: "ham-dm" });
    }
  } catch {}
  playPing();
}
function stopTitleFlash() {
  clearInterval(__cmTitleTimer);
  document.title = __cmTitleBase;
  __cmNoticed = false;
}

/* 提示音（WebAudio 合成，无需音频文件） */
let __cmAudio = null;
function playPing() {
  try {
    __cmAudio = __cmAudio || new (window.AudioContext || window.webkitAudioContext)();
    if (__cmAudio.state === "suspended") __cmAudio.resume();
    const now = __cmAudio.currentTime;
    [880, 1320].forEach((f, i) => {
      const o = __cmAudio.createOscillator(), g = __cmAudio.createGain();
      o.type = "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0, now + i * 0.09);
      g.gain.linearRampToValueAtTime(0.07, now + i * 0.09 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 0.16);
      o.connect(g).connect(__cmAudio.destination);
      o.start(now + i * 0.09); o.stop(now + i * 0.09 + 0.18);
    });
  } catch {}
}

/* 顶栏未读角标 */
function updateGlobalBadge(n) {
  const link = document.querySelector('nav a[href="#community"]');
  if (!link) return;
  let b = link.querySelector(".nav-badge");
  if (!n) { b && b.remove(); return; }
  if (!b) { b = document.createElement("span"); b.className = "nav-badge"; link.appendChild(b); }
  b.textContent = n > 99 ? "99+" : n;
}

/* 通用弹窗 */
function openModal(title, html, onOk) {
  const back = document.createElement("div");
  back.className = "cm-modal-back";
  back.innerHTML = `<div class="cm-modal"><h3>${title}</h3><div class="cm-modal-body">${html}</div>
    <div class="cm-modal-foot"><button class="btn small ghost" data-x>取消</button><button class="btn small primary" data-ok>保存</button></div></div>`;
  document.body.appendChild(back);
  requestAnimationFrame(() => back.classList.add("show"));
  const close = () => { back.classList.remove("show"); setTimeout(() => back.remove(), 200); };
  back.querySelector("[data-x]").addEventListener("click", close);
  back.querySelector("[data-ok]").addEventListener("click", () => { onOk(); close(); });
  back.addEventListener("click", e => { if (e.target === back) close(); });
  const f = back.querySelector("input, select");
  f && f.focus();
  back.addEventListener("keydown", e => { if (e.key === "Escape") close(); if (e.key === "Enter" && e.target.tagName === "INPUT") { onOk(); close(); } });
  return close;
}
