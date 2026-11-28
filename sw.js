/* 73radio Service Worker：离线缓存 */
const CACHE = "ham-cache-v67";
const CORE = ["/", "/manifest.json", "/app-latest.html", "/assets/icon-192.png?v=104", "/assets/icon-512.png?v=104", "/assets/icon-maskable-512.png?v=104", "/assets/logo-mark.svg?v=104", "/assets/moderation.js", "/data/sat-events.json"];

self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(async c => {
    // 逐项缓存，单项失败不影响其它（托管可能只放行首页）
    for (const u of CORE) {
      try { await c.add(u); } catch (err) { /* 跳过不可达资源 */ }
    }
  }));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;          // 外链（B站播放器、IP定位等）不缓存

  // 版本/更新元数据：必须网络优先，否则缓存会让用户看到旧版本号
  if (url.pathname === "/data/app-release.json" || url.pathname === "/data/updates.json") {
    e.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
        return res;
      }).catch(() => caches.match(req))
    );
    return;
  }

  // 页面导航：网络优先，失败回退缓存首页（站点是单文件应用）
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put("/", copy));
        return res;
      }).catch(() => caches.match("/"))
    );
    return;
  }
  // 同源静态资源：缓存优先，后台更新
  e.respondWith(
    caches.match(req).then(hit => {
      const net = fetch(req).then(res => {
        if (res.ok) caches.open(CACHE).then(c => c.put(req, res.clone()));
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
