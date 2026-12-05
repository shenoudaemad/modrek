/* Modrek service worker: offline shell. Network first for pages, never touches API calls. */
const V = 'modrek-v122';
const SHELL = ['/app', '/offline', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/apple-touch-icon.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => Promise.all(SHELL.map(u => c.add(new Request(u, {cache: 'reload'})).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
function timeout(ms, p) { return new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('timeout')), ms); p.then(v => { clearTimeout(t); res(v); }, e => { clearTimeout(t); rej(e); }); }); }
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (r.mode === 'navigate') {
    if (u.origin !== location.origin) return;
    e.respondWith((async () => {
      const c = await caches.open(V);
      try {
        const res = await timeout(6000, fetch(r));
        if (res.ok && (u.pathname === '/app' || u.pathname === '/')) c.put(u.pathname, res.clone());
        return res;
      } catch (_) {
        return (await c.match(u.pathname)) || (await c.match('/app')) || (await c.match('/offline')) || Response.error();
      }
    })());
    return;
  }
  if (u.origin === location.origin && u.pathname.startsWith('/js/')) {
    e.respondWith(caches.open(V).then(async c => {
      const m = await c.match(r);
      const net = fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }).catch(() => m);
      return m || net;
    }));
    return;
  }
  if (u.origin === location.origin && (u.pathname.startsWith('/icons/') || u.pathname === '/manifest.webmanifest')) {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); return res; })));
    return;
  }
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(V).then(async c => {
      const m = await c.match(r);
      const net = fetch(r).then(res => { if (res.ok || res.type === 'opaque') c.put(r, res.clone()); return res; }).catch(() => m);
      return m || net;
    }));
  }
});
