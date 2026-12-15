// BODY TRACK 離線功能（由 tools/build_sw.py 產生，請勿直接修改 sw.js）
// 只在 GitHub 版（主畫面 App）啟用；Claude 版不使用。
const VERSION = 'release-1';
const SHELL = 'bt-shell-' + VERSION;
const FONTS = 'bt-fonts';
const FILES = ["./","index.html","manifest.json","apple-touch-icon.png","icon-192.png","icon-512.png","icon-maskable-512.png"];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('bt-shell-') && k !== SHELL) await caches.delete(k);
    await self.clients.claim();
  })());
});

// 使用者按「更新」後才換新版，避免記錄到一半畫面被換掉
self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // 字型：先用存好的，背景再更新
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith((async () => {
      const c = await caches.open(FONTS);
      const hit = await c.match(req);
      const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => null);
      return hit || (await net) || Response.error();
    })());
    return;
  }
  if (url.origin !== self.location.origin) return;
  const c = () => caches.open(SHELL);
  // 頁面本身（index.html）：先抓網站上的最新版（最多等 3 秒），抓不到就用離線保存的版本。
  // 這樣平常更新只要換掉 index.html，下次打開 App 就是新版。
  if (req.mode === 'navigate' || url.pathname.endsWith('/index.html')) {
    e.respondWith((async () => {
      const cache = await c();
      try {
        const r = await Promise.race([fetch(req, { cache: 'no-cache' }), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 3000))]);
        if (r.ok) { cache.put('./', r.clone()); return r; }
        throw new Error('HTTP ' + r.status);
      } catch {
        return (await cache.match('./')) || (await cache.match('index.html')) || Response.error();
      }
    })());
    return;
  }
  // 其他檔案（圖示等）：用離線保存的版本
  e.respondWith((async () => (await (await c()).match(req, { ignoreSearch: true })) || fetch(req))());
});
