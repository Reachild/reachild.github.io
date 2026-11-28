/* ============ 页面逻辑：路由 / 考证 / 百科 / 教程 / 排查 / 资源 / 合规 / 社群 ============ */

/* ---- 路由 ---- */
function initRouter(){
  const routes = [...document.querySelectorAll(".page")].map(p => p.id);
  // 顶层导航栏有高度，锚点定位要留出这个间隙，否则标题被压在导航栏下面
  function navH(){
    const hd = document.querySelector("header, .hd, .header");
    return (hd ? hd.getBoundingClientRect().height : 0) + 12;
  }
  function scrollToEl(el, smooth){
    if (!el) return;
    // 手算位置并 clamp 到可滚动范围内：目标在页底时若不夹紧，浏览器会截断，
    // 标题就会被压到固定导航栏下面（用户体验上表现为「定位模糊」）。
    const y = el.getBoundingClientRect().top + window.scrollY - navH();
    const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({ top: Math.min(Math.max(0, y), max), behavior: smooth ? "smooth" : "auto" });
  }
  /* #tutorials/教程标题 → 展开对应手风琴并滚到它（旧版只会跳回页面顶部） */
  let tutHitTimer = 0;
  function focusTut(title){
    if (!title) return false;
    const hit = [...document.querySelectorAll("#tutList .accordion-head")]
      .find(h => (h.querySelector("span") ? h.querySelector("span").textContent.trim() : h.textContent.trim()) === title);
    if (!hit) return false;
    // 每次跳转都先摘掉上一次的高亮，否则连续点不同教程时
    // 旧的 .tut-hit 还在 DOM 里，会被误判为「已命中」而跳过滚动。
    document.querySelectorAll("#tutList .accordion-head.tut-hit").forEach(h => h.classList.remove("tut-hit"));
    const body = hit.nextElementSibling;
    if (body && body.hidden) hit.click();          // 复用现有展开逻辑（含视频绑定）
    hit.classList.add("tut-hit");
    clearTimeout(tutHitTimer);
    tutHitTimer = setTimeout(() => hit.classList.remove("tut-hit"), 2600);
    // 展开会改变上方内容高度，滚动必须分两次：先即时对齐，再等布局稳定后校正一次。
    // 单次延迟滚动在「上一轮平滑滚动还没结束」时会被打断，实测会出现偏几百像素。
    scrollToEl(hit, false);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      setTimeout(() => scrollToEl(hit, false), 180);
    }));
    return true;
  }
  window.__focusTut = focusTut;

  function show(hash){
    const raw = (hash || "#home").replace("#", "");
    const id = raw.split("/")[0];
    const sub = raw.includes("/") ? decodeURIComponent(raw.slice(raw.indexOf("/") + 1)) : "";
    // 锚点可能指向某个页面内部的元素（如工具箱里的 #tool-antenna、
    // 百科里的 #wiki-xxx）。此时应留在所属页面并滚过去，而不是退回首页。
    const anchor = routes.includes(id) ? null : document.getElementById(id);
    const owner = anchor && anchor.closest(".page");
    const target = routes.includes(id) ? id : (owner ? owner.id : "home");
    document.querySelectorAll(".page").forEach(p => p.classList.toggle("active", p.id === target));
    document.querySelectorAll("nav a").forEach(a => a.classList.toggle("active", a.getAttribute("href") === "#" + target));
    window.scrollTo({top: 0});
    if (id === "tutorials" && sub) {                 // 教程深链：展开并定位到具体一篇
      // 教程列表是 initTut() 异步渲染的，首次进入时可能还没生成节点。
      // 旧实现只试一次，导致「刷新后能定位、点链接不能定位」。改为轮询重试。
      const want = sub.trim();
      // 切页时 show() 里有 window.scrollTo({top:0})，会把定位冲掉，
      // 因此第一次定位延迟到布局稳定之后再执行（旧实现 60ms 常常撞车）。
      let tries = 0, settle = 0;
      const tryFocus = () => {
        // 已在目标条目上：再校正两次（应对展开动画/图片撑高后的位移）
        const cur = document.querySelector("#tutList .accordion-head.tut-hit");
        const curTitle = cur ? (cur.querySelector("span") ? cur.querySelector("span").textContent.trim() : cur.textContent.trim()) : "";
        if (cur && curTitle === want) {
          scrollToEl(cur, false);
          if (++settle < 3) setTimeout(tryFocus, 220);
          return;
        }
        if (focusTut(want)) { tries = 0; return; }                        // 命中并已滚过去
        if (++tries < 40) { setTimeout(tryFocus, 100); return; }          // 最多等 4 秒
        // 确实没有这篇（教程库改过名）：老实告诉用户，别把人丢在页面顶部
        const box = document.getElementById("tutList");
        if (box && !document.querySelector(".tut-miss")) {
          const tip = document.createElement("p");
          tip.className = "note tut-miss";
          tip.textContent = `没有找到「${sub}」这篇教程，可能已改名。下面按分组浏览，或用页面上的搜索框找关键词。`;
          box.parentNode.insertBefore(tip, box);
          setTimeout(() => tip.remove(), 6000);
        }
      };
      setTimeout(tryFocus, 60);
      return;
    }
    if (anchor) {                              // 页内锚点：滚动到目标（扣掉导航栏高度）
      setTimeout(() => scrollToEl(anchor, true), 60);
    }
  }
  window.addEventListener("hashchange", () => show(location.hash));
  // 同一个锚点重复点击时 hashchange 不触发，手动再滚一次
  document.addEventListener("click", e => {
    const a = e.target.closest('a[href^="#"]');
    if (a && a.getAttribute("href") === location.hash) { e.preventDefault(); show(location.hash); }
  });
  show(location.hash);
}

/* ---- 菜单（移动端） ---- */
function initMenu(){
  $("#menuBtn").addEventListener("click", () => $("#mainNav").classList.toggle("open"));
  $("#mainNav").addEventListener("click", e => { if (e.target.tagName === "A") $("#mainNav").classList.remove("open"); });
  const init = () => window.initThemeFont && window.initThemeFont();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
}

/* ---- 顶栏：亮/暗主题 + 界面字号（持久化到 localStorage） ---- */
function initThemeFont(){
  const root = document.documentElement;
  const themeBtn = $("#themeBtn"), fsBtn = $("#fsBtn");
  const SCALES = [1, 1.12, 1.24, 1.36];          // 100% / 112% / 124% / 136%
  const LIGHT_BG = "#eef3f9", DARK_BG = "#0b1220";
  const meta = document.querySelector('meta[name="theme-color"]');

  let saved = null, savedFs = null;
  try { saved = localStorage.getItem("ham-theme"); savedFs = parseInt(localStorage.getItem("ham-fs"), 10); } catch(e){}
  const clampIdx = v => Number.isFinite(v) ? Math.max(0, Math.min(SCALES.length - 1, v)) : 0;
  let fsIdx = clampIdx(savedFs);

  // 主题：优先取用户手动选择，其次跟随系统
  function applyTheme(t, persist){
    root.setAttribute("data-theme", t);
    root.style.colorScheme = t === "light" ? "light" : "dark";
    if (meta) meta.setAttribute("content", t === "light" ? LIGHT_BG : DARK_BG);
    if (themeBtn){
      themeBtn.textContent = t === "light" ? "☀" : "☾";
      themeBtn.setAttribute("aria-pressed", t === "light" ? "true" : "false");
      themeBtn.title = t === "light" ? "当前：亮色（点击切换深色）" : "当前：深色（点击切换亮色）";
    }
    if (persist){ try { localStorage.setItem("ham-theme", t); } catch(e){} }
  }
  function applyScale(i, persist){
    const s = SCALES[i] || 1;
    // 只放大正文基准字号，标题/卡片等相对单位会跟着缩放，布局不会错位
    root.style.fontSize = (16 * s) + "px";
    root.style.setProperty("--fs-scale", s);
    if (fsBtn){
      fsBtn.textContent = "A";
      fsBtn.style.fontWeight = String(560 + i * 90);
      fsBtn.title = "界面字号：" + Math.round(s * 100) + "%（点击切换）";
      fsBtn.setAttribute("aria-label", "界面字号 " + Math.round(s * 100) + "%");
    }
    if (persist){ try { localStorage.setItem("ham-fs", String(i)); } catch(e){} }
  }

  const mq = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)");
  applyTheme(saved || (mq && mq.matches ? "light" : "dark"), false);
  applyScale(fsIdx, false);

  if (themeBtn) themeBtn.addEventListener("click", () => {
    applyTheme(root.getAttribute("data-theme") === "light" ? "dark" : "light", true);
  });
  if (fsBtn) fsBtn.addEventListener("click", () => {
    fsIdx = (fsIdx + 1) % SCALES.length;
    applyScale(fsIdx, true);
  });
  // 未手动选过主题时，跟随系统变化
  if (mq && mq.addEventListener) mq.addEventListener("change", e => {
    let manual = null; try { manual = localStorage.getItem("ham-theme"); } catch(err){}
    if (!manual) applyTheme(e.matches ? "light" : "dark", false);
  });
}

/* ---- 通用手风琴 ---- */
function accordion(container, items){
  container.innerHTML = items.map(([t, c], i) =>
    `<div class="accordion-item"><div class="accordion-head" data-i="${i}"><span>${t}</span><span class="arrow">▸</span></div><div class="accordion-body" hidden>${c}</div></div>`).join("");
  container.querySelectorAll(".accordion-head").forEach(h => h.addEventListener("click", () => {
    const b = h.nextElementSibling, open = !b.hidden;
    b.hidden = open; const ar = h.querySelector(".arrow"); ar.textContent = open ? "▸" : "▾"; ar.classList.toggle("open", !open);
  }));
}

/* ---- 考证指南 tabs ---- */
function initExamGuide(){
  const body = $("#examGuideBody");
  function render(tab){
    const g = EXAM_GUIDES[tab];
    body.innerHTML = `<h3>${g.title}</h3>` + g.steps.map((s, i) => `<div class="step"><div class="n">${i + 1}</div><div><b>${s[0]}</b><br><span style="color:var(--tx2)">${s[1]}</span></div></div>`).join("");
  }
  $$("#examGuideTabs .tab").forEach(b => b.addEventListener("click", () => {
    $$("#examGuideTabs .tab").forEach(x => x.classList.remove("active"));
    b.classList.add("active"); render(b.dataset.tab);
  }));
  render("a");
}

/* ---- 模拟考试 ---- */
const quiz = {list: [], cur: 0, answers: [], timer: null, remain: 600};
function initQuiz(){
  const KEY = "ham_wrong_book";
  const wrong = () => JSON.parse(localStorage.getItem(KEY) || "[]");
  const updWrong = () => $("#wrongCount").textContent = wrong().length;
  updWrong();
  $("#wrongClear").addEventListener("click", () => { localStorage.setItem(KEY, "[]"); updWrong(); });
  $("#quizStart").addEventListener("click", () => start());
  window.quizStartKw = kwList => start(kwList);
  $("#quizWrong").addEventListener("click", () => {
    const w = wrong();
    const res = $("#quizResult");
    $("#quizIntro").hidden = true; $("#quizArea").hidden = true; res.hidden = false;
    res.innerHTML = `<h3>📖 错题本（${w.length}）</h3>` + (w.length ? w.map(idx => {
      const q = QUIZ_BANK[idx];
      return `<div class="quiz-q">${q.q}</div><div class="opt correct">${"ABCD"[q.a]}. ${q.o[q.a]}</div><div class="explain">💡 ${q.e}</div>`;
    }).join("") : "<p class='note'>错题本为空，继续保持！</p>") + `<button class="btn" onclick="document.getElementById('quizIntro').hidden=false;document.getElementById('quizResult').hidden=true">返回</button>`;
  });
  $("#quizQuit").addEventListener("click", () => { clearInterval(quiz.timer); backToIntro(); });
  function backToIntro(){
    $("#quizIntro").hidden = false; $("#quizArea").hidden = true; $("#quizResult").hidden = true; updWrong();
  }
  function start(kwList){
    // 随机抽题 + 选项随机重排（避免答案位置固定）；kwList 为教程「学完测一测」传入的知识点关键词
    let pool = QUIZ_BANK;
    if (Array.isArray(kwList) && kwList.length) {
      const core = kwList.slice(0, 2);   // 前两个词为核心词，权重更高
      const scored = QUIZ_BANK.map(q => {
        const txt = (q.q || "") + (q.e || "");
        let s = 0;
        kwList.forEach((k, i) => {
          const c = txt.split(k).length - 1;             // 关键词出现次数
          s += c * (i < 2 ? 2 : 1);                      // 核心词双倍权重
        });
        return { q, s };
      }).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
      if (scored.length >= 3) {
        // 取与最相关题分数接近的（≥60%）为强相关；不足 3 题则退而取前 3 名
        const cut = Math.max(2, scored[0].s * 0.6);
        let kept = scored.filter(x => x.s >= cut).slice(0, 10);
        if (kept.length < 3) kept = scored.slice(0, 3);
        pool = kept.map(x => x.q);
      }
    }
    const n = Math.min(10, pool.length);
    quiz.list = [...pool].sort(() => Math.random() - 0.5).slice(0, n).map(orig => {
      const idx = [...orig.o.keys()].sort(() => Math.random() - 0.5);
      return {orig, q: orig.q, e: orig.e, o: idx.map(i => orig.o[i]), a: idx.indexOf(orig.a)};
    });
    quiz.cur = 0; quiz.answers = Array(quiz.list.length).fill(null);
    quiz.remain = quiz.list.length * 60;
    $("#quizTimer").textContent = `⏱ ${String(Math.floor(quiz.remain / 60)).padStart(2, "0")}:${String(quiz.remain % 60).padStart(2, "0")}`;
    $("#quizIntro").hidden = true; $("#quizResult").hidden = true; $("#quizArea").hidden = false;
    clearInterval(quiz.timer);
    quiz.timer = setInterval(() => {
      quiz.remain--;
      $("#quizTimer").textContent = `⏱ ${String(Math.floor(quiz.remain / 60)).padStart(2, "0")}:${String(quiz.remain % 60).padStart(2, "0")}`;
      if (quiz.remain <= 0) { clearInterval(quiz.timer); finish(true); }
    }, 1000);
    renderQ();
  }
  function renderQ(){
    const q = quiz.list[quiz.cur], picked = quiz.answers[quiz.cur];
    $("#quizProgress").textContent = `第 ${quiz.cur + 1} / ${quiz.list.length} 题`;
    $("#quizQuestion").innerHTML = `<div class="quiz-q">${quiz.cur + 1}. ${q.q}</div>` +
      q.o.map((o, i) => `<div class="opt ${picked === i ? "sel" : ""}" data-i="${i}">${"ABCD"[i]}. ${o}</div>`).join("");
    $$("#quizQuestion .opt").forEach(el => el.addEventListener("click", () => {
      quiz.answers[quiz.cur] = +el.dataset.i; renderQ();
    }));
    $("#quizPrev").disabled = quiz.cur === 0;
    $("#quizNext").textContent = quiz.cur === quiz.list.length - 1 ? "交卷" : "下一题";
  }
  function finish(timeout){
    clearInterval(quiz.timer);
    const KEY2 = "ham_wrong_book";
    const w = wrong();
    let score = 0;
    const review = quiz.list.map((item, i) => {
      const q = item.orig;
      const ok = quiz.answers[i] === item.a;
      if (ok) score++; else if (!w.includes(QUIZ_BANK.indexOf(q))) { w.push(QUIZ_BANK.indexOf(q)); }
      const picked = quiz.answers[i];
      return `<div class="quiz-q">${i + 1}. ${item.q} ${ok ? "✅" : "❌"}</div>
        ${picked !== null ? `<div class="opt ${ok ? "correct" : "wrong"}">你的选择：${"ABCD"[picked]}. ${item.o[picked]}</div>` : `<div class="opt wrong">未作答</div>`}
        ${!ok ? `<div class="opt correct">正确答案：${"ABCD"[item.a]}. ${item.o[item.a]}</div><div class="explain">💡 ${item.e}</div>` : ""}`;
    }).join("");
    localStorage.setItem(KEY2, JSON.stringify(w)); updWrong();
    const pass = score >= Math.ceil(quiz.list.length * 0.6);
    $("#quizArea").hidden = true;
    const res = $("#quizResult");
    res.hidden = false;
    res.innerHTML = `<div class="score-big">${timeout ? "⏰ 时间到！" : ""} ${score} / ${quiz.list.length}</div>
      <p>${pass ? "🎉 通过（≥60%）！继续巩固错题，可以准备正式报名了。" : "💪 未通过，重点复习下方错题解析后再战。"}</p>
      ${review}<button class="btn primary" onclick="document.getElementById('quizStart').click()">再考一轮</button>
      <button class="btn" onclick="document.getElementById('quizIntro').hidden=false;document.getElementById('quizResult').hidden=true">返回</button>`;
  }
  $("#quizPrev").addEventListener("click", () => { if (quiz.cur > 0) { quiz.cur--; renderQ(); } });
  $("#quizNext").addEventListener("click", () => {
    if (quiz.cur < quiz.list.length - 1) { quiz.cur++; renderQ(); }
    else finish(false);
  });
}

/* ---- 避坑指南 / 合规 ---- */
function initStatic(){
  accordion($("#pitfalls"), PITFALLS);
  accordion($("#compList"), COMPLIANCE);
  const fmt = (t, c) => {
    if (typeof tutRichHTML !== "function") return c;
    // 已有富文本结构（含 h4/div）说明是老数据，直接渲染
    return /<(div|h4|ul|table)/.test(c) ? c : tutRichHTML(t, c);
  };
  // 每组加一个「本组 N 篇 · 已展开」的头，并提供一键收起
  $("#tutList").innerHTML = TUTS.map(g =>
    `<h2 class="tut-group">${g.lv}<span class="tut-count">${g.items.length} 篇</span></h2>` +
    `<div class="accordion">${g.items.map(([t, c]) => {
      const m = (typeof TUT_META !== "undefined" && TUT_META[t]) || null;
      const badge = m ? `<span class="tut-meta"><span class="tut-stars">${"★".repeat(m.stars)}${"☆".repeat(3-m.stars)}</span><span class="tut-time">⏱ ${m.time}</span></span>` : "";
      return `<div class="accordion-item"><div class="accordion-head"><span>${t}</span>${badge}<span class="arrow">▸</span></div><div class="accordion-body" hidden>${fmt(t, c)}</div></div>`;
    }).join("")}</div>`).join("");
  $$("#tutList .accordion-head").forEach(h => h.addEventListener("click", () => {
    const b = h.nextElementSibling, open = !b.hidden;
    b.hidden = open; const ar = h.querySelector(".arrow"); ar.textContent = open ? "▸" : "▾"; ar.classList.toggle("open", !open);
    if (!open && typeof tutBindVideos === "function") tutBindVideos(b);
  }));
}

/* ---- 百科 ---- */
function initWiki(){
  const cats = [...new Set(WIKI.map(w => w.cat))];
  function render(kw = ""){
    const k = kw.trim().toLowerCase();
    const list = WIKI.filter(w => !k || (w.t + w.d + w.cat).toLowerCase().includes(k));
    const byCat = {};
    list.forEach(w => (byCat[w.cat] = byCat[w.cat] || []).push(w));
    $("#wikiList").innerHTML = cats.filter(c => byCat[c]).map(c =>
      `<h2>${c}</h2><div class="accordion">${byCat[c].map(w =>
        `<div class="accordion-item"><div class="accordion-head"><span>${w.t}</span><span class="arrow">▸</span></div><div class="accordion-body" hidden>${w.d}</div></div>`).join("")}</div>`).join("")
      || `<p class="note">未找到相关词条，换个关键词试试。</p>`;
    $$("#wikiList .accordion-head").forEach(h => h.addEventListener("click", () => {
      const b = h.nextElementSibling, open = !b.hidden;
      b.hidden = open; const ar = h.querySelector(".arrow"); ar.textContent = open ? "▸" : "▾"; ar.classList.toggle("open", !open);
    }));
  }
  $("#wikiSearch").addEventListener("input", e => {
    render(e.target.value);
    if (typeof vzWikiAutoOpen === "function") vzWikiAutoOpen(e.target.value);
  });
  render();
}

/* ---- 故障排查向导 ---- */
let faultState = {cat: null, sym: null, done: []};
function initFault(){
  renderFaultHome();
  function renderFaultHome(){
    faultState = {cat: null, sym: null, done: []};
    $("#faultPanel").innerHTML = `<p>请选择故障大类：</p><div class="fault-cats">` +
      Object.keys(FAULT_TREE).map(c => `<div class="fault-cat" data-c="${c}">${c}</div>`).join("") + `</div>`;
    $$("#faultPanel .fault-cat").forEach(el => el.addEventListener("click", () => { faultState.cat = el.dataset.c; renderSym(); }));
  }
  function renderSym(){
    const syms = FAULT_TREE[faultState.cat];
    $("#faultPanel").innerHTML = `<p><span class="badge">${faultState.cat}</span> 请选择具体现象：</p><div>` +
      Object.keys(syms).map(s => `<span class="chip" data-s="${s}">${s}</span>`).join("") +
      `</div><div style="margin-top:14px"><button class="btn ghost" id="faultBack">← 重新选择</button></div>`;
    $$("#faultPanel .chip").forEach(el => el.addEventListener("click", () => { faultState.sym = el.dataset.s; faultState.done = []; renderChecks(); }));
    $("#faultBack").addEventListener("click", renderFaultHome);
  }
  function renderChecks(){
    const node = FAULT_TREE[faultState.cat][faultState.sym];
    const i = faultState.done.length;
    if (i < node.checks.length) {
      $("#faultPanel").innerHTML = `<p><span class="badge">${faultState.cat}</span><span class="chip">${faultState.sym}</span></p>
        <div class="quiz-q">自检 ${i + 1}/${node.checks.length}：${node.checks[i]}</div>
        <div class="row"><button class="btn primary" id="ckYes">✅ 是 / 正常</button>
        <button class="btn" id="ckNo">❌ 否 / 异常</button>
        <button class="btn ghost" id="faultRestart">← 从头开始</button></div>
        <div class="note">已确认 ${faultState.done.filter(x => x === "n").length} 项异常。</div>`;
      $("#ckYes").addEventListener("click", () => { faultState.done.push("y"); renderChecks(); });
      $("#ckNo").addEventListener("click", () => { faultState.done.push("n"); renderChecks(); });
      $("#faultRestart").addEventListener("click", renderFaultHome);
    } else {
      const abnormal = faultState.done.filter(x => x === "n").length;
      $("#faultPanel").innerHTML = `<p><span class="badge">${faultState.cat}</span><span class="chip">${faultState.sym}</span></p>
        <div class="quiz-q">🔎 排查结论</div>
        <div class="result"><b>最可能的原因：</b>${node.cause}</div>
        <div class="fix"><b>🔧 解决方案：</b><br>${node.fix}</div>
        ${abnormal ? `<p class="note">你在自检中确认了 ${abnormal} 项异常，优先处理对应环节。</p>` : `<p class="note">自检全部正常但故障仍在？可能为硬件老化或环境因素，建议交叉换设备验证。</p>`}
        <div class="row"><button class="btn primary" id="faultAgain">排查其他故障</button>
        <a class="btn" href="#tutorials">📖 查看相关教程</a></div>`;
      $("#faultAgain").addEventListener("click", renderFaultHome);
    }
  }
}

/* ---- 资源预览（手机端下载受限时可直接查看/长按保存） ---- */
function showPreview(name, text){
  let box = document.getElementById("resPreview");
  if (!box) {
    box = document.createElement("div");
    box.id = "resPreview";
    box.className = "panel";
    const grid = document.getElementById("resGrid");
    grid.parentNode.insertBefore(box, grid.nextSibling);
  }
  const dataUri = "data:text/plain;charset=utf-8," + encodeURIComponent("\ufeff" + text);
  box.innerHTML = `<div class="row" style="justify-content:space-between">
      <h3 style="margin:0">📄 ${name}</h3>
      <div><a class="btn small" href="${dataUri}" download="${name}">⬇ 保存文件</a>
      <button class="btn small ghost" id="resPreviewClose">关闭</button></div>
    </div>
    <p class="note">若手机上未自动下载，可点「保存文件」或在下方长按全选复制。</p>
    <pre class="res-pre">${text.replace(/</g, "&lt;")}</pre>`;
  box.scrollIntoView({behavior: "smooth", block: "start"});
  document.getElementById("resPreviewClose").addEventListener("click", () => box.remove());
}

/* ---- 素材成品图画廊 ---- */
function showMaterial(i){
  const m = MATERIALS[i];
  let box = document.getElementById("matViewer");
  if (!box) {
    box = document.createElement("div");
    box.id = "matViewer";
    box.className = "panel";
    const grid = document.getElementById("resGrid");
    grid.parentNode.insertBefore(box, grid.nextSibling);
  }
  const pngName = m.id + ".png";
  box.innerHTML = `<div class="row" style="justify-content:space-between">
      <h3 style="margin:0"><svg class="mat-ico" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2.5"/><circle cx="8.5" cy="8.5" r="1.6"/><path d="M20.5 15.5 16 11l-8 10"/></svg> ${m.name}</h3>
      <div><a class="btn small" href="${m.uri}" download="${m.id}.svg">⬇ 保存 SVG</a>
      <button class="btn small" id="matPng">⬇ 导出 PNG</button>
      <button class="btn small ghost" id="matClose">关闭</button></div>
    </div>
    <p class="note">${m.desc} 若手机上无法直接下载，可长按图片选择「保存图片」。</p>
    <div class="mat-view"><img src="${m.uri}" alt="${m.name}"></div>`;
  setTimeout(() => box.scrollIntoView({behavior: "smooth", block: "start"}), 30);
  document.getElementById("matClose").addEventListener("click", () => box.remove());
  document.getElementById("matPng").addEventListener("click", () => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.width * 2 || 1200; c.height = img.height * 2 || 800;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      downloadFile(pngName, c.toDataURL("image/png"), "image/png");
    };
    img.src = m.uri;
  });
}

function initMatGallery(){
  if (typeof MATERIALS === "undefined" || !MATERIALS.length) return;
  const wrap = document.createElement("div");
  wrap.id = "matGallery";
  wrap.innerHTML = `<h3 style="margin:18px 0 6px"><svg class="mat-ico" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 0 0 0 18c1.1 0 1.9-.9 1.9-2 0-.5-.2-.9-.5-1.3-.3-.3-.4-.7-.4-1.1 0-.8.7-1.5 1.5-1.5H16a5 5 0 0 0 5-5c0-3.9-4-7.1-9-7.1z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10.5" cy="7.5" r="1"/><circle cx="15" cy="7.5" r="1"/><circle cx="17.5" cy="11" r="1"/></svg> 素材成品图（点击查看大图 / 直接保存）</h3>
    <div class="mat-grid" id="matGrid"></div>`;
  const grid = document.getElementById("resGrid");
  grid.parentNode.insertBefore(wrap, grid.nextSibling);
  document.getElementById("matGrid").innerHTML = MATERIALS.map((m, i) => `
    <div class="mat-card card" data-i="${i}">
      <div class="mat-thumb"><img src="${m.uri}" alt="${m.name}" loading="lazy"></div>
      <h4 style="margin:8px 0 2px">${m.name}</h4>
      <p class="note" style="margin:0 0 8px">${m.desc}</p>
      <button class="btn small" data-i="${i}">查看大图</button>
    </div>`).join("");
  $$("#matGrid [data-i]").forEach(el => el.addEventListener("click", () => showMaterial(+el.dataset.i)));
}

/* ---- 资源中心 ---- */
function initResources(){
  $("#resGrid").innerHTML = RESOURCES.map(r => `<div class="card"><span class="ico">${r.ico}</span><h3>${r.t}</h3><p>${r.d}</p><button class="btn small" data-act="${r.act}" style="margin-top:10px">获取</button></div>`).join("");
  $$("#resGrid [data-act]").forEach(b => b.addEventListener("click", () => doRes(b.dataset.act)));
  initMatGallery();
  function doRes(act){
    if (act === "go-qsl") { location.hash = "#tool-qsl"; document.getElementById("tool-qsl").scrollIntoView({behavior: "smooth"}); return; }
    if (act === "dl-poster") {
      const g = document.getElementById("matGallery");
      if (g) { g.scrollIntoView({behavior: "smooth", block: "start"}); showMaterial(3); return; }
    }
    const f = window.__RES_FILES__ && window.__RES_FILES__[act];
    if (f) { downloadFile(f[0], f[1], "text/plain"); showPreview(f[0], f[1]); return; }
    if (act === "dl-a") downloadFile("A类考点速记手册.txt",
`【A类考点速记手册 · 73radio】
一、法规红线
1. 发射必须"双证"：操作技术能力验证证书 + 电台执照。
2. 设备须为已核准型号（CMIIT ID）。
3. 按执照核定频段/功率/地域操作；A类限V/U段，≤25W。
4. 呼号核配专用，禁止伪造出借。
5. 禁止广播式传播、商业牟利、干扰他台。
二、操作礼仪
1. 发射前先守听；中继需设置频偏+亚音。
2. CQ=普遍呼叫；QRZ?=谁在呼我；QTH=位置；73=致意。
3. 信号报告：RST，语音常用59。
4. 紧急频率145.500/433.500保持畅通；遇求救保持静默可协助。
三、技术常识
1. VSWR≤2可用，>3停用排查。
2. U段中继常见上行=下行+5MHz（即下行-5）；V段常+600kHz。
3. CTCSS亚音常见88.5Hz。
4. LEO卫星145MHz多普勒约±3.5kHz，435MHz约±10kHz。
5. 视距公式 D≈4.12(√h1+√h2) km。
四、考试提示
法规与安全题占比高；模拟考≥60%通过线；错题本反复过三遍。`, "text/plain");
    if (act === "dl-sat") downloadFile("卫星频率表.csv",
`卫星,下行频率MHz,模式,说明
ISS国际空间站,145.800,FM/SSTV/语音,SSTV活动期间收图首选
ISS APRS上行/下行,145.825,AFSK1200,位置信标
NOAA-18,137.9125,APT,气象云图
NOAA-19,137.100,APT,气象云图
NOAA-15,137.620,APT,气象云图
UFO系列(军用),250-270,UHF FM,示例:251.900 仅守听勿传播
IGSO倾斜同步,视具体星,视具体模式,8字轨迹定点守听
CAS-4B,145.825/435.275,线性转发器,U/V段转发`, "text/csv");
    if (act === "dl-rep") downloadFile("全国中继汇总表.csv",
`省份,城市,频段,上行MHz,下行MHz,频偏,亚音Hz,呼号,备注` + "\n" +
      REPEATERS.map(r => [r.prov, r.city, r.band, r.up, r.down, r.offset, r.tone, r.call, r.note].join(",")).join("\n"), "text/csv");
    if (act === "dl-log") downloadFile("QSO日志模板.csv",
"date,time_utc,callsign,band,mode,rst,note\n2026-01-01,08:30,BG0XXX,145MHz(V),FM,59,示例记录", "text/csv");
    if (act === "dl-sdr") downloadFile("SDR调试参数预设.txt",
`【SDR 调试参数预设 · 73radio】
== SDR# / RTL-SDR 通用 ==
采样率: 2.4 MSPS
射频增益: 0起调, 目标噪声底抬升约10dB即停
频率校正PPM: 开机10分钟后按实测校准
FM(中继): 带宽12.5k, 去加重开
SSB: 带宽2.7k(USB/LSB)
CW: 带宽300~500Hz + 窄带滤波
APT气象云图: 带宽35k, FM模式
== OpenWebRX ==
sample_rate: 2.4M
gain: 40dB(手动)
fft_size: 1048576
start_freq: 145.800(卫星场景)
== 卫星守听 ==
LNA增益: 15-20dB, 尽量贴天线安装
多普勒: AOS从高频端向下追踪(145M±3.5k / 435M±10k)
静噪: 保持打开, 信号出现自动解码`, "text/plain");
    if (act === "dl-manual") downloadFile("设备手册导航.txt",
`【主流设备中文手册获取渠道】
八重洲 Yaesu: https://www.yaesu.com (Support-Manuals)
ICOM: https://www.icomjapan.com 或国内代理页
宝峰 Baofeng: 官网/购买页附PDF
RTL-SDR: https://www.rtl-sdr.com (Quick Start Guide)
SDR#: https://airspy.com/?page_id=547
OpenWebRX: https://github.com/ha7ilm/openwebrx
提示: 下载后存至本地"手册"目录, 标注设备S/N方便售后。`, "text/plain");
    if (act === "dl-poster") downloadFile("HAM海报素材说明.txt",
`【HAM海报/QSL素材设计参考】
配色: 深蓝#0f1620 + 电波蓝#2ea6ff + 白
字体: 标题用粗黑体, 正文用思源黑体
构图: 左上呼号大字 + 右上电波弧线 + 下方信息表
QSL标准比例: 140×90mm (约1120×704px @200dpi)
元素灵感: 频率刻度、莫尔斯码点缀、等高线地图`, "text/plain");
  }
}

/* ---- 社群 ---- */
/* initCommunity 已迁移到 assets/community.js（社群互助 v2：本地优先 + 实时协同） */

/* ---- 启动：合并各模块智能整理 agent 产出的扩展内容 ---- */
function mergeExtras(){
  if (typeof WIKI_EXTRA !== "undefined") WIKI.push(...WIKI_EXTRA);
  if (typeof QUIZ_EXTRA !== "undefined") QUIZ_BANK.push(...QUIZ_EXTRA);
  if (typeof PITFALLS_EXTRA !== "undefined") PITFALLS.push(...PITFALLS_EXTRA);
  if (typeof TUTS_EXTRA !== "undefined") {
    TUTS_EXTRA.forEach(g => {
      const ex = TUTS.find(t => t.lv === g.lv);
      if (ex) ex.items.push(...g.items);
      else TUTS.push(g);
    });
  }
  if (typeof COMPLIANCE_EXTRA !== "undefined") COMPLIANCE.push(...COMPLIANCE_EXTRA);
  if (typeof FAULT_TREE_EXTRA !== "undefined") {
    Object.keys(FAULT_TREE_EXTRA).forEach(cat => {
      if (FAULT_TREE[cat]) Object.assign(FAULT_TREE[cat], FAULT_TREE_EXTRA[cat]);
      else FAULT_TREE[cat] = FAULT_TREE_EXTRA[cat];
    });
  }
  if (typeof RESOURCES_EXTRA !== "undefined") RESOURCES.push(...RESOURCES_EXTRA);
  if (typeof RES_FILES !== "undefined") Object.assign(window.__RES_FILES__, RES_FILES);
}

/* ---- 启动 ---- */
window.__RES_FILES__ = {};
document.addEventListener("DOMContentLoaded", () => {
  mergeExtras();
  initRouter();
  initMenu();
  initExamGuide();
  initQuiz();
  initStatic();
  initWiki();
  initFault();
  initResources();
  initCommunity();
  /* 返回顶部 */
  const topBtn = $("#topBtn");
  window.addEventListener("scroll", () => topBtn.classList.toggle("show", window.scrollY > 500));
  topBtn.addEventListener("click", () => window.scrollTo({top: 0, behavior: "smooth"}));
  initFreqTool();
  initRepeater();
  initBands();
  initAntenna();
  initVswr();
  initFeeder();
  initDoppler();
  initSatPass();
  initTone();
  initLog();
  initQSL();
  initRange();
});
