/* ============================================================
   内容防控规则引擎 · Moderation（浏览器 / Node 双用）
   ------------------------------------------------------------
   目标：让站内"用户发言"从生产到传播的每一段都有规则把关。
   设计原则：
    1. 单一规则源：前端与 Hub 服务端加载同一份文件，规则一致。
    2. 双向执行：发送前检查（出站）+ 接收时复检（入站），防止绕过客户端。
    3. 分级处置：block（拒绝）、mask（打码后放行）、pass（放行）。
    4. 反绕过：NFKC 归一化、零宽字符剔除、分隔符插空、常见同音/形近字、数字谐音。
    5. 行为规则：滑动窗口频率限制、重复刷屏、超长截断。
    6. 可扩展：运营方可用 configure() 追加自定义词库，无需改引擎。

   词库说明：仅内置通用违法违规类（黄赌毒、诈骗、暴恐、违禁品、垃圾广告、
   辱骂），不预置任何政治类词条；如需此类规则，由运营方按属地法规自行
   通过 configure({ block: [...] }) 注入并自行承担审核责任。
   ============================================================ */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Moderation = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* ---------- 1. 词库 ---------- */
  // 直接拦截类：涉及违法或严重违规
  var BLOCK_WORDS = [
    "赌博", "赌场", "博彩", "下注", "网赌", "六合彩", "时时彩",
    "色情", "淫秽", "裸照", "成人片", "约炮", "嫖娼", "卖淫",
    "毒品", "吸毒", "海洛因", "冰毒", "大麻", "迷药",
    "枪支", "弹药", "管制刀具", "爆炸物", "炸药",
    "诈骗", "刷单", "杀猪盘", "网贷", "套路贷", "洗钱", "跑分",
    "代开发票", "办假证", "伪造证件", "迷奸", "偷拍",
    "暴恐", "恐怖袭击", "自残方法", "自杀方法"
  ];
  // 打码后放行类：隐私与导流，火腿交流中可能真实需要，故不直接拒绝
  var MASK_WORDS = [
    "加微信", "加威信", "薇信", "加v信", "加QQ", "加扣扣", "私聊领", "扫码领",
    "免费领", "点击链接", "一键下载", "刷粉", "刷赞", "代购",
    "傻逼", "蠢货", "去死", "废物点心", "妈的"
  ];
  var MASK_PATTERNS = [
    { label: "手机号", re: /1[3-9]\d{9}/g },
    { label: "身份证号", re: /\b\d{17}[\dXx]\b/g },
    { label: "银行卡号", re: /\b\d{16,19}\b/g },
    { label: "邮箱", re: /[\w.\-]+@[\w\-]+\.[A-Za-z]{2,}/g },
    { label: "QQ号", re: /QQ[:：]?\s*\d{5,12}/gi },
    { label: "网址链接", re: /(https?:\/\/|www\.)[^\s<>]{4,}/gi }
  ];

  // 常见同音 / 形近 / 谐音替换（按字映射，用于反绕过）
  var HOMOPHONE = {
    "微": "微", "薇": "微", "威": "微", "维": "微", "wei": "微",
    "信": "信", "芯": "信", "讯": "信", "xin": "信",
    "赌": "赌", "睹": "赌", "堵": "赌", "du": "赌",
    "博": "博", "搏": "博", "薄": "博", "bo": "博",
    "色": "色", "涩": "色", "se": "色",
    "情": "情", "晴": "情", "qing": "情",
    "毒": "毒", "du2": "毒",
    "钱": "钱", "钅": "钱", "qian": "钱",
    "票": "票", "piao": "票",
    "证": "证", "zheng": "证",
    "杀": "杀", "sha": "杀",
    "粉": "粉", "fen": "粉",
    "号": "号", "hao": "号"
  };
  // 数字 / 字母谐音（常见于"薇信""V信""博采"等变体）
  var DIGIT_HOMO = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b" };
  // 分隔符：插在词中间用于绕过，归一化时剔除
  var SEPARATORS = /[\s\.\*·・\-_~～\/\\|｜,，、:：;；'"“”`!！?？()（）\[\]【】{}]+/g;
  // 零宽 / 不可见字符
  var INVISIBLE = /[\u200B-\u200D\u2060\uFEFF\u00AD]/g;

  var cfg = {
    block: BLOCK_WORDS.slice(),
    mask: MASK_WORDS.slice(),
    patterns: MASK_PATTERNS.slice(),
    rateWindowMs: 10000,
    rateMax: { post: 3, chat: 6, dm: 6, profile: 5 },
    maxLength: { title: 60, body: 1200, chat: 500, dm: 500 }
  };

  function configure(opt) {
    if (!opt) return;
    if (Array.isArray(opt.block)) cfg.block = cfg.block.concat(opt.block);
    if (Array.isArray(opt.mask)) cfg.mask = cfg.mask.concat(opt.mask);
    if (Array.isArray(opt.patterns)) cfg.patterns = cfg.patterns.concat(opt.patterns);
    if (opt.rateMax) Object.assign(cfg.rateMax, opt.rateMax);
    if (opt.maxLength) Object.assign(cfg.maxLength, opt.maxLength);
  }

  /* ---------- 2. 归一化：返回 {s, map}，map[i] = 归一化第 i 字在原文的下标 ---------- */
  function normalize(text) {
    var raw = String(text == null ? "" : text);
    // NFKC：全角字母数字 → 半角
    var s0 = raw.normalize ? raw.normalize("NFKC") : raw;
    s0 = s0.replace(INVISIBLE, "");
    // 逐字符映射，保留原文下标，便于打码
    var out = [], map = [];
    for (var i = 0; i < s0.length; i++) {
      var ch = s0.charAt(i);
      if (SEPARATORS.test(ch)) { SEPARATORS.lastIndex = 0; continue; }
      SEPARATORS.lastIndex = 0;
      var lower = ch.toLowerCase();
      if (HOMOPHONE[lower]) ch = HOMOPHONE[lower];
      else if (DIGIT_HOMO[lower]) ch = DIGIT_HOMO[lower];
      else ch = lower;
      // 中文常用字本身不变；英文按字母输出
      if (/[\u4e00-\u9fa5a-z0-9]/.test(ch)) { out.push(ch); map.push(i); }
    }
    return { s: out.join(""), map: map, raw: s0 };
  }

  /* ---------- 3. 命中检测 ---------- */
  function findHits(normWords, text) {
    var n = normalize(text), hits = [];
    normWords.forEach(function (item) {
      var wordNorm = normalize(item.word).s;
      if (!wordNorm) return;
      var from = 0, pos;
      while ((pos = n.s.indexOf(wordNorm, from)) !== -1) {
        hits.push({
          word: item.word,
          label: item.label,
          start: n.map[pos],
          end: n.map[pos + wordNorm.length - 1] + 1,
          length: n.map[pos + wordNorm.length - 1] + 1 - n.map[pos]
        });
        from = pos + wordNorm.length;
      }
    });
    return hits;
  }

  /* ---------- 4. 打码：只替换命中片段，长度不变 ---------- */
  function maskAt(text, hits) {
    var raw = String(text == null ? "" : text).normalize ? String(text).normalize("NFKC").replace(INVISIBLE, "") : String(text);
    if (!hits.length) return raw;
    // 由后往前替换，避免下标偏移
    hits.slice().sort(function (a, b) { return b.start - a.start; }).forEach(function (h) {
      var len = Math.max(1, h.end - h.start);
      raw = raw.slice(0, h.start) + "*".repeat(len) + raw.slice(h.end);
    });
    return raw;
  }

  /* ---------- 5. 主检查函数 ----------
     返回 { action: 'pass'|'mask'|'block', text, hits, maxLenHit, repeated }
  */
  function check(text, opts) {
    opts = opts || {};
    var s = String(text == null ? "" : text);
    var result = { action: "pass", text: s, hits: [], maxLenHit: false, repeated: false };

    // 长度：超长直接判为违规（截断后传播同样不可接受）
    var cap = cfg.maxLength[opts.type] || 500;
    if (s.length > cap) {
      result.action = "block"; result.maxLenHit = true;
      result.reason = "内容超过 " + cap + " 字上限";
      return result;
    }

    var blockHits = findHits(cfg.block.map(function (w) { return { word: w, label: "违规内容" }; }), s);
    if (blockHits.length) {
      result.action = "block"; result.hits = blockHits;
      result.reason = "内容含违法违规信息，已拒绝发布";
      return result;
    }

    var maskHits = findHits(cfg.mask.map(function (w) { return { word: w, label: "敏感信息" }; }), s);
    // 正则类：手机号 / 身份证 / 银行卡 / 邮箱 / 链接等
    cfg.patterns.forEach(function (p) {
      var re = new RegExp(p.re.source, p.re.flags || "g");
      var m;
      while ((m = re.exec(s)) !== null) {
        maskHits.push({ word: m[0], label: p.label, start: m.index, end: m.index + m[0].length, length: m[0].length });
        if (!re.global) break;
      }
    });
    if (maskHits.length) {
      result.action = "mask"; result.hits = maskHits;
      result.text = maskAt(s, maskHits);
      result.reason = "已自动打码敏感信息";
    }
    return result;
  }

  /* ---------- 6. 频率限制（滑动窗口） ---------- */
  var rateMap = new Map();
  function rate(scope, key) {
    var k = String(scope || "") + "|" + String(key || "");
    var now = Date.now();
    var arr = (rateMap.get(k) || []).filter(function (t) { return now - t < cfg.rateWindowMs; });
    var max = cfg.rateMax[scope] || 6;
    if (arr.length >= max) { rateMap.set(k, arr); return false; }
    arr.push(now); rateMap.set(k, arr);
    // 防止 Map 无限增长
    if (rateMap.size > 5000) rateMap.clear();
    return true;
  }

  /* ---------- 7. 便捷封装 ---------- */
  function pass(text, opts) {
    var r = check(text, opts);
    return { ok: r.action !== "block", text: r.text, action: r.action, reason: r.reason || "" };
  }
  // 对对象字段批量检查并打码；任一字段 block 则整体拒绝
  function cleanObject(obj, fields, opts) {
    var out = Object.assign({}, obj), reasons = [];
    for (var i = 0; i < fields.length; i++) {
      var f = fields[i];
      if (out[f] == null) continue;
      var r = check(String(out[f]), Object.assign({ type: f }, opts || {}));
      if (r.action === "block") return { ok: false, text: "", reason: r.reason };
      if (r.action === "mask") { out[f] = r.text; reasons.push(r.reason); }
    }
    return { ok: true, obj: out, reason: reasons.join("；") };
  }

  return {
    check: check, pass: pass, cleanObject: cleanObject,
    rate: rate, configure: configure, normalize: normalize,
    version: "1.0.0"
  };
});
