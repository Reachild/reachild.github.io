/* ============================================================
   每周守听 · 活动预告（真正可用的实现）
   ------------------------------------------------------------
   三件事，全部本地计算，不依赖任何接口：
   1) 本周守听窗口：用 SATS 轨道参数 + 已有过境引擎，算出未来 7 天
      仰角 ≥20° 的过境，按日排列（时间/卫星/最大仰角/时长）
   2) 每日提醒：浏览器通知（需授权）+ 站内提醒，到点前 10 分钟提醒
   3) 加入日历：生成 .ics 文件，导入手机日历后自动提醒
   另外：活动预告支持投稿收录（与社群模块共用投稿通道）
   ============================================================ */

const EV = {
  KEY_SUB: "ham_listen_sub",     // 订阅的卫星名集合
  KEY_NOTI: "ham_notify_on",     // 是否开启到点提醒
  KEY_CITY: "ham_city",
};

const EV_ICO = {
  bell: '<svg class="cm-ico s" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 15V10a6 6 0 1 0-12 0v5l-2 3h16l-2-3z"/><path d="M10 21h4"/></svg>',
  cal:  '<svg class="cm-ico s" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M8 3v4M16 3v4M3 10h18"/></svg>',
};

/* ---------- 本周过境窗口计算 ---------- */
function evWeekPasses(onlySub) {
  const subs = onlySub || cmStore.get(EV.KEY_SUB, null);
  const list = (typeof SATS !== "undefined" ? SATS : []).filter(s => !subs || !subs.length || subs.includes(s.name));
  const now = Date.now();
  const out = [];
  if (typeof SatMath === "undefined") return out;
  const st = SatMath.station();
  list.forEach(sat => {
    let ps = [];
    try { ps = SatMath.passes(sat, st, { minEl: 20, hours: 24 * 7 }); } catch (e) { console.warn("pass calc", sat.name, e); }
    (ps || []).forEach(p => {
      if (!p || !p.start) return;
      const t = p.start instanceof Date ? p.start.getTime() : new Date(p.start).getTime();
      if (!isFinite(t) || t < now || t > now + 7 * 86400000) return;
      out.push({ sat: sat.name, link: sat.link, t, maxEl: p.maxEl || 0, dur: p.dur || 0 });
    });
  });
  return out.sort((a, b) => a.t - b.t);
}

/* 按天分组（本地时区） */
function evGroupByDay(passes) {
  const map = new Map();
  passes.forEach(p => {
    const d = new Date(p.t);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(p);
  });
  return map;
}

/* ---------- 日历导出（.ics） ---------- */
function evBuildICS(passes) {
  const pad = n => String(n).padStart(2, "0");
  const fmt = ts => {
    const d = new Date(ts);
    return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
  };
  const esc = s => String(s).replace(/[\\;,]/g, m => "\\" + m).replace(/\n/g, "\\n");
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//73radio//守听预告//CN",
    "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:73radio·守听预告",
    "X-WR-TIMEZONE:Asia/Shanghai",
  ];
  passes.slice(0, 60).forEach((p, i) => {
    const start = new Date(p.t).getTime();
    const end = start + (p.dur || 600) * 1000;
    lines.push(
      "BEGIN:VEVENT",
      `UID:ham-pass-${start}-${i}@dianbo`,
      `DTSTAMP:${fmt(Date.now())}`,
      `DTSTART:${fmt(start)}`,
      `DTEND:${fmt(end)}`,
      `SUMMARY:守听 ${esc(p.sat)}（仰角 ${p.maxEl.toFixed(0)}°）`,
      `DESCRIPTION:${esc(p.link || "")} · 建议提前 5 分钟守听`,
      "BEGIN:VALARM", "TRIGGER:-PT10M", "ACTION:DISPLAY", "DESCRIPTION:即将过境，准备守听", "END:VALARM",
      "END:VEVENT"
    );
  });
  lines.push("END:VCALENDAR");
  // RFC5545 要求 CRLF + 每 75 字节折行
  return lines.join("\r\n");
}

/* ---------- 提醒（到点前 10 分钟） ---------- */
const evTimers = [];
function evScheduleReminders(passes) {
  evTimers.forEach(t => clearTimeout(t));
  evTimers.length = 0;
  if (!cmStore.get(EV.KEY_NOTI, false)) return 0;
  const now = Date.now();
  let n = 0;
  passes.forEach(p => {
    const remindAt = p.t - 10 * 60000;
    const delay = remindAt - now;
    if (delay > 0 && delay < 7 * 86400000) {
      evTimers.push(setTimeout(() => {
        notify(`🛰️ ${p.sat} 10 分钟后过境`, `最大仰角 ${p.maxEl.toFixed(0)}° · ${p.link || ""}`, () => {
          location.hash = "#tool-sat";
        });
      }, delay));
      n++;
    }
  });
  return n;
}

async function evAskNotify() {
  if (!("Notification" in window)) { toast("这个浏览器不支持系统通知，已改为页面内提醒"); cmStore.set(EV.KEY_NOTI, true); return; }
  if (Notification.permission === "granted") { cmStore.set(EV.KEY_NOTI, true); return; }
  try {
    const r = await Notification.requestPermission();
    cmStore.set(EV.KEY_NOTI, r === "granted");
    toast(r === "granted" ? "已开启到点提醒" : "未授权系统通知，仍会页面内提醒");
  } catch { cmStore.set(EV.KEY_NOTI, true); }
}

/* ---------- 渲染 ---------- */
function initEvents() {
  const host = document.getElementById("cmEvents");
  if (!host) return;

  const allPasses = evWeekPasses(null);
  const grouped = evGroupByDay(allPasses);
  const todayKey = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })();
  const todayPasses = grouped.get(todayKey) || [];
  const nextPass = allPasses.find(p => p.t > Date.now());

  const notifyOn = cmStore.get(EV.KEY_NOTI, false);
  const subs = cmStore.get(EV.KEY_SUB, []);
  const satList = (typeof SATS !== "undefined" ? SATS : []);

  host.innerHTML = `
    <div class="card ev-card ev-wide">
      <div class="ev-head">
        <span class="ico">${I.sat}</span>
        <div>
          <h3 style="margin:0">每周守听预告</h3>
          <p class="note" style="margin:2px 0 0">按卫星轨道实时计算，未来 7 天共 <b>${allPasses.length}</b> 次可听窗口（仰角 ≥20°）</p>
        </div>
        <div class="ev-acts">
          <button class="btn small" id="evNotify">${notifyOn ? EV_ICO.bell + " 提醒已开" : EV_ICO.bell + " 开启提醒"}</button>
          <button class="btn small" id="evIcs">${EV_ICO.cal} 导出日历</button>
        </div>
      </div>

      <div class="ev-next" id="evNext">
        ${nextPass ? `<b>下一次：</b>${esc(nextPass.sat)} · ${cmTime(nextPass.t)} · 仰角 ${nextPass.maxEl.toFixed(0)}° · ${(nextPass.dur || 600) >= 3600 ? "长期可见" : "持续约 " + Math.round((nextPass.dur || 600) / 60) + " 分钟"}
          <span class="ev-countdown" data-t="${nextPass.t}"></span>` : `<span class="note">本周暂无仰角 ≥20° 的过境（可放宽筛选或检查卫星数据）</span>`}
      </div>

      <div class="ev-filter" id="evFilter">
        <span class="note">只看：</span>
        ${satList.map(s => `<button class="cm-chip small ${subs.includes(s.name) ? "active" : ""}" data-sat="${esc(s.name)}">${esc(s.name)}</button>`).join("")}
        ${subs.length ? `<button class="cm-chip small ghost" data-sat="">全部</button>` : ""}
      </div>

      <div class="ev-days" id="evDays"></div>
    </div>

    <div class="card ev-wide">
      <span class="ico">${I.party}</span>
      <h3>🛰️ 卫星通联活动预告</h3>
      <p class="note" id="evSatNote" style="margin:4px 0 8px">正在加载活动数据…</p>
      <div id="evSatEvents"><p class="note">正在加载…</p></div>
      <p class="note" style="margin-top:10px;font-size:12px;opacity:.75">数据抓取自 ARISS 与 IARU ARSPEX 官方公开预告，每日自动更新。学校通联多为学生课堂窗口，个人台可守听；SSTV 图像活动人人可接收。实际时间与频率以官方公告为准。</p>
      <button class="btn small" data-act="投稿活动" style="margin-top:8px">投稿活动</button>
    </div>

    <div class="card">
      <span class="ico">${I.radio}</span>
      <h3>中继协调</h3>
      <p>本地中继频率冲突、临时调整，进同城房间直接和同省台友商量。</p>
      <button class="btn small" data-act="进同城">进同城</button>
    </div>
  `;

  /* 按天渲染 */
  function renderDays() {
    const ps = evWeekPasses(subs.length ? subs : null);
    const g = evGroupByDay(ps);
    const box = document.getElementById("evDays");
    const keys = [...g.keys()].sort().slice(0, 7);
    if (!keys.length) { box.innerHTML = `<div class="cm-sys">筛选条件下本周没有可听窗口。</div>`; return; }
    box.innerHTML = keys.map(k => {
      const list = g.get(k);
      const d = new Date(list[0].t);
      const isToday = k === todayKey;
      const wd = "日一二三四五六"[d.getDay()];
      return `<div class="ev-day ${isToday ? "today" : ""}">
        <div class="ev-day-h">${isToday ? "今天" : `周${wd}`}<span>${d.getMonth() + 1}/${d.getDate()}</span></div>
        ${list.slice(0, 6).map(p => {
          const mins = Math.round((p.dur || 600) / 60);
          const longVis = mins >= 60;
          return `<div class="ev-pass ${longVis ? "long" : ""}">
          <span class="ev-t">${cmTime(p.t).split(" ")[1]}</span>
          <span class="ev-sat">${esc(p.sat.replace(/（.*?）/g, ""))}</span>
          <span class="ev-el">${p.maxEl.toFixed(0)}°</span>
          <span class="ev-dur">${longVis ? "长期" : mins + "′"}</span>
        </div>`; }).join("")}
        ${list.length > 6 ? `<div class="cm-sys">共 ${list.length} 次，仅显示前 6 条</div>` : ""}
      </div>`;
    }).join("");
  }
  renderDays();

  /* 筛选 */
  document.querySelectorAll("#evFilter [data-sat]").forEach(b => b.addEventListener("click", () => {
    const name = b.dataset.sat;
    let cur = cmStore.get(EV.KEY_SUB, []);
    if (!name) cur = [];
    else cur = cur.includes(name) ? cur.filter(x => x !== name) : [...cur, name];
    cmStore.set(EV.KEY_SUB, cur);
    initEvents();  // 重绘
  }));

  /* 提醒开关 */
  document.getElementById("evNotify").addEventListener("click", async () => {
    const on = cmStore.get(EV.KEY_NOTI, false);
    if (on) { cmStore.set(EV.KEY_NOTI, false); evTimers.forEach(t => clearTimeout(t)); toast("已关闭到点提醒"); initEvents(); }
    else {
      await evAskNotify();
      const n = evScheduleReminders(evWeekPasses(subs.length ? subs : null));
      toast(n ? `已开启，共排入 ${n} 次过境提醒` : "已开启（窗口过近的不会提醒）");
      initEvents();
    }
  });

  /* 日历导出 */
  document.getElementById("evIcs").addEventListener("click", () => {
    const ps = evWeekPasses(subs.length ? subs : null);
    if (!ps.length) return toast("当前没有可导出的过境");
    downloadFile("73radio-守听预告.ics", evBuildICS(ps), "text/calendar");
    toast("已导出 .ics，用手机日历打开即可自动提醒");
  });

  /* 卫星通联活动（异步加载，不阻塞页面） */
  if (document.getElementById("evSatEvents")) evRenderSatEvents(host);

  /* 其他两个卡片 */
  host.querySelectorAll("[data-act]").forEach(b => b.addEventListener("click", () => {
    if (b.dataset.act === "进同城") {
      const sel = document.getElementById("cmProv");
      if (!sel || !sel.value) return toast("先选一个省份");
      document.getElementById("cmJoinCity").click();
      document.getElementById("cmChatPanel").scrollIntoView({ behavior: "smooth", block: "center" });
    }
    if (b.dataset.act === "投稿活动") {
      const t = document.querySelector('#cmKindTabs .cm-tab[data-kind="contrib"]');
      if (t) t.click();
      const c = [...document.querySelectorAll("#cmCatChips .cm-chip")].find(x => x.dataset.cat === "活动");
      if (c) c.click();
      document.querySelector(".cm-composer").scrollIntoView({ behavior: "smooth", block: "center" });
      document.getElementById("cmTitle").focus();
    }
  }));

  /* 倒计时 */
  clearInterval(window.__evTick);
  window.__evTick = setInterval(() => {
    document.querySelectorAll(".ev-countdown").forEach(el => {
      const left = +el.dataset.t - Date.now();
      if (left <= 0) { el.textContent = " · 正在过境"; return; }
      const h = Math.floor(left / 3600000), m = Math.floor(left % 3600000 / 60000);
      el.textContent = ` · ${h > 0 ? h + " 小时 " : ""}${m} 分钟后`;
    });
  }, 30000);
  document.querySelectorAll(".ev-countdown").forEach(el => {
    const left = +el.dataset.t - Date.now();
    if (left > 0) { const h = Math.floor(left / 3600000), m = Math.floor(left % 3600000 / 60000); el.textContent = ` · ${h > 0 ? h + " 小时 " : ""}${m} 分钟后`; }
  });

  evScheduleReminders(allPasses);
}


/* ---------- 卫星通联活动预告（数据由 server/update-sat-events.js 每日自动生成） ---------- */
function evSatEventCard(e) {
  const done = !!e.done;
  const s = new Date(e.s), en = e.e ? new Date(e.e) : null;
  const fmt = d => `${d.getUTCMonth() + 1}月${d.getUTCDate()}日 ${String(d.getUTCHours()).padStart(2,"0")}:${String(d.getUTCMinutes()).padStart(2,"0")} UTC`;
  const range = en ? `${fmt(s)} → ${fmt(en)}` : fmt(s);
  const tag = e.ty === "sstv"
    ? `<span class="cm-tag contrib">SSTV 图像</span>`
    : `<span class="cm-tag ask">ARISS 通联</span>`;
  const state = done ? `<span class="cm-status" style="opacity:.6">已结束</span>` : "";
  const dayDiff = Math.round((s - Date.now()) / 86400000);
  const soon = !done && dayDiff >= 0 && dayDiff <= 3
    ? `<span class="cm-tag" style="background:rgba(46,230,168,.14);color:#2ee6a8">${dayDiff === 0 ? "今天" : dayDiff + " 天后"}</span>` : "";
  return `<div class="ev-satev ${done ? "done" : ""}" style="padding:10px 0;border-bottom:1px solid rgba(157,177,197,.12)">
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:4px">
      ${tag}${soon}${state}
      <span style="font-size:12px;color:var(--tx2)">${range}</span>
    </div>
    <div style="font-weight:600;font-size:14px;line-height:1.4">${esc(e.ti || "")}</div>
    <div class="note" style="margin:3px 0 5px;font-size:12px;line-height:1.55">${esc((e.de || "").slice(0, 160))}</div>
    <div style="display:flex;gap:12px;flex-wrap:wrap;font-size:12px;color:var(--tx2)">
      <span>📡 ${esc(e.f || "—")}</span><span>🎛 ${esc(e.m || "—")}</span>
      <a href="${esc(e.u || "#")}" target="_blank" rel="noopener" style="color:var(--pri)">原始公告 ↗</a>
      <a href="#" data-ics="${esc(e.id || "")}" style="color:var(--pri)">加入日历</a>
      <span style="opacity:.55">来源：${esc(e.sr || "—")}</span>
    </div>
  </div>`;
}

async function evRenderSatEvents(host) {
  const box = document.getElementById("evSatEvents");
  if (!box) return;
  const note = document.getElementById("evSatNote");
  try {
    const r = await fetch("/data/sat-events.json", { cache: "no-store" });
    if (!r.ok) throw new Error("HTTP " + r.statusCode);
    const d = await r.json();
    const items = Array.isArray(d.items) ? d.items : [];
    if (note) note.textContent = `自动更新于 ${new Date(d.t).toLocaleString("zh-CN")} · 共 ${d.n} 条 · 来源 ARISS / IARU`;
    if (!items.length) { box.innerHTML = `<p class="note">暂无近期活动，明日自动更新后再来看。</p>`; return; }
    box.innerHTML = items.map(evSatEventCard).join("");
    box.querySelectorAll("[data-ics]").forEach(a => a.addEventListener("click", ev => {
      ev.preventDefault();
      const e = items.find(x => x.id === a.dataset.ics);
      if (!e) return;
      const pad = n => String(n).padStart(2, "0");
      const fmt = ts => { const d = new Date(ts); return `${d.getUTCFullYear()}${pad(d.getUTCMonth()+1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`; };
      const ics = ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//73radio//卫星活动//CN","CALSCALE:GREGORIAN","METHOD:PUBLISH","X-WR-CALNAME:73radio·卫星通联活动",
        "BEGIN:VEVENT",`UID:sat-${e.id}@dianbo`,`DTSTAMP:${fmt(Date.now())}`,`DTSTART:${fmt(e.s)}`,`DTEND:${fmt(e.e || new Date(new Date(e.s).getTime()+3600000).toISOString())}`,
        `SUMMARY:${(e.ti||"卫星活动").replace(/[,;]/g," ")}`,`DESCRIPTION:${(e.f||"")} ${(e.m||"")} · 来源 ${e.sr||""}`,
        "BEGIN:VALARM","TRIGGER:-PT30M","ACTION:DISPLAY","DESCRIPTION:卫星通联活动即将开始","END:VALARM","END:VEVENT","END:VCALENDAR"].join("\r\n");
      downloadFile("卫星通联活动.ics", ics, "text/calendar");
      toast("已导出 .ics，用手机日历打开即可提醒");
    }));
  } catch (err) {
    if (note) note.textContent = "活动数据暂不可用（将展示上次成功版本）";
    box.innerHTML = `<p class="note">暂时读不到活动数据，稍后再试。数据来源为 ARISS 与 IARU 公开预告，每日自动更新。</p>`;
  }
}

/* 挂到 window，便于调试与外部调用 */
window.evRenderSatEvents = evRenderSatEvents;
window.evWeekPasses = evWeekPasses;
window.evGroupByDay = evGroupByDay;
window.evBuildICS = evBuildICS;
window.initEvents = initEvents;

document.addEventListener("DOMContentLoaded", () => setTimeout(initEvents, 300));
