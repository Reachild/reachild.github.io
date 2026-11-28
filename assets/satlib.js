/* ============ 真实 TLE 星历（SGP4）：/data/tle.json 由 server/update-tle.js 每日生成 ============ */
/* 依赖 assets/sgp4.js 暴露的全局 satellite（satellite.js v5） */
const SatLib = (() => {
  const D2R = Math.PI / 180, R2D = 180 / Math.PI;
  let items = [];                       // 原始条目（含中文名/频率/分类）
  let loaded = false, updatedAt = null, error = null;

  function hasSgp4() { return typeof satellite !== "undefined" && satellite && satellite.twoline2satrec; }

  function satrecOf(it) {
    if (it.__rec !== undefined) return it.__rec;
    if (!hasSgp4()) return (it.__rec = null);
    try {
      const rec = satellite.twoline2satrec(it.l1, it.l2);
      it.__rec = rec && rec.error === 0 ? rec : null;
    } catch (e) { it.__rec = null; }
    return it.__rec;
  }

  /* 观测者（经纬度/海拔）看卫星：返回 {el, az, rng}，单位 度/度/公里 */
  function look(it, date, st) {
    const rec = satrecOf(it);
    if (!rec) return null;
    let pv;
    try { pv = satellite.propagate(rec, date); } catch (e) { return null; }
    if (!pv || !pv.position || typeof pv.position === "boolean") return null;
    const gmst = satellite.gstime(date);
    const ecf = satellite.eciToEcf(pv.position, gmst);
    const obs = { longitude: st.lon * D2R, latitude: st.lat * D2R, height: st.alt || 0 };
    const la = satellite.ecfToLookAngles(obs, ecf);
    return { el: la.elevation * R2D, az: la.azimuth * R2D, rng: la.rangeSat };
  }

  /* 返回 ECEF 坐标（km），供旧圆轨道接口复用 */
  function ecef(it, date) {
    const rec = satrecOf(it);
    if (!rec) return null;
    let pv; try { pv = satellite.propagate(rec, date); } catch (e) { return null; }
    if (!pv || !pv.position || typeof pv.position === "boolean") return null;
    const gmst = satellite.gstime(date);
    const e = satellite.eciToEcf(pv.position, gmst);
    return { x: e.x, y: e.y, z: e.z };
  }

  /* 二分细化仰角穿越时刻（误差 < 1 秒） */
  function bisect(it, st, tA, tB, minEl) {
    let lo = tA, hi = tB;
    const up = (look(it, new Date(hi), st) || { el: 0 }).el >= minEl;   // true=hi 在过境内
    for (let k = 0; k < 18 && hi - lo > 500; k++) {
      const mid = (lo + hi) / 2;
      const inMid = (look(it, new Date(mid), st) || { el: 0 }).el >= minEl;
      if (inMid === up) hi = mid; else lo = mid;
    }
    return new Date(up ? hi : lo);
  }

  /* 未来 hours 小时内的过境窗口；结构对齐 tools.js 的 pass 对象 */
  function passes(it, st, opt) {
    const o = opt || {};
    const minEl = o.minEl == null ? 5 : o.minEl;
    const hours = o.hours == null ? 48 : o.hours;
    const step = o.step || 20000;                 // 20 秒主扫描
    const t0 = o.from ? +o.from : Date.now();
    const tEnd = t0 + hours * 3600000;
    const out = [];
    let inPass = false, cur = null, prevT = null, prevIn = false;

    for (let t = t0; t <= tEnd; t += step) {
      const d = new Date(t);
      const r = look(it, d, st);
      if (!r) return out;
      const inside = r.el >= minEl;
      if (inside) {
        if (!inPass) {
          inPass = true;
          const start = prevT != null ? bisect(it, st, prevT, t, minEl) : d;
          cur = { start, maxEl: r.el, maxElT: d, azAOS: r.az, azMax: r.az, samples: [] };
        }
        if (r.el > cur.maxEl) { cur.maxEl = r.el; cur.maxElT = d; cur.azMax = r.az; }
        cur.samples.push({ t: d, el: r.el, az: r.az });
        cur.end = d; cur.azLOS = r.az;
      } else if (inPass) {
        const end = bisect(it, st, prevT, t, minEl);
        cur.end = end;
        // 用 LOS 时刻的真实方位补最后一点
        const rl = look(it, end, st); if (rl) cur.azLOS = rl.az;
        inPass = false; out.push(cur); cur = null;
      }
      prevT = t; prevIn = inside;
    }
    if (inPass && cur) { cur.end = new Date(tEnd); out.push(cur); }
    out.forEach(p => { p.dur = Math.max(0, Math.round((p.end - p.start) / 1000)); });
    return out;
  }

  /* 单点插值（预演用）：按时间戳取 el/az/rng */
  function at(it, date, st) { return look(it, date, st); }

  async function load() {
    if (!hasSgp4()) { error = "SGP4 引擎未加载"; return false; }
    try {
      const r = await fetch("/data/tle.json", { cache: "no-store" });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const d = await r.json();
      items = (d.items || []).filter(x => x && x.l1 && x.l2);
      updatedAt = d.updatedAt || null;
      loaded = items.length > 0;
      if (!loaded) error = "TLE 文件为空";
      return loaded;
    } catch (e) {
      error = e.message || String(e);
      return false;
    }
  }

  /* 转成 tools.js / events.js 能直接消费的卫星对象 */
  function asSats() {
    return items.map((it, i) => ({
      name: it.name, kind: it.kind || "LEO", alt: it.alt || 0, incl: it.incl || 0,
      mm: 1440 / (it.period || 100), raan: 0, m0: 0, link: it.link || "",
      norad: it.norad, cat: it.cat || "", freq: it.freq || "",
      tle: true, l1: it.l1, l2: it.l2, idx: i,
    }));
  }

  return {
    load, passes, look, at, asSats, ecef,
    get items() { return items; },
    get loaded() { return loaded; },
    get updatedAt() { return updatedAt; },
    get error() { return error; },
    get ready() { return hasSgp4(); },
  };
})();
window.SatLib = SatLib;
