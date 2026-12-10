// Only the application shell is persistent. Account and display responses stay in page memory.
const root = new URL(self.registration.scope);
const atRoot = (path) => new URL(path, root).href;
const namespace = 'fire-kasina:' + root.pathname + ':';
const SHELL = namespace + 'shell:test-7c3b0ef4c584',
  DEVICE = root.pathname === '/' ? 'fk-device' : namespace + 'device',
  BINDING = atRoot('.push-binding');
const assets = [
  'display.html','account-sample.json','house-sample.json','house-view.json','member-seed.json','sample-api.js','sql-wasm-browser.wasm',
  './', 'app.js', 'app-path.js', 'account-settings.js', 'icons.js', 'time.js', 'style.css', 'shared.css', 'shared.js', 'eink-init.js', 'eink.css',
  'duty-alert.js', 'chore-balance.js', 'house-display.js', 'house-display.css', 'outing-note.js', 'board-updates.js',
  'notifications.js', 'arrival.js', 'practice.js', 'practice-stats.js', 'practice.css',
  'practice-voice.js', 'practice-images.js', 'practice-backup.js', 'backup-format.js', 'journal-mail.js', 'album.js',
  'whangaparaoa-coast.webp', 'mark.svg', 'favicon.ico', 'favicon.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable.png',
  'manifest.webmanifest',
].map(atRoot);
const navigationPaths = ['./', 'index.html', 'display', 'display.html'].map((path) => new URL(path, root).pathname);
self.addEventListener('install', (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL);
      await cache.addAll(assets.map((url) => new Request(url, { cache: 'reload' })));
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name !== SHELL && (name.startsWith(namespace + 'shell:') || (root.pathname === '/' && /^fk-shell-v\d+$/.test(name))))
          await caches.delete(name);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const navigation = e.request.mode === 'navigate' && navigationPaths.includes(u.pathname);
  const key = navigation ? root.href : u.origin + u.pathname;
  if (!navigation && !assets.includes(key)) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(SHELL);
      try {
        const response = await fetch(e.request, {cache:'no-cache'});
        if (response.ok) await cache.put(key, response.clone());
        return response;
      } catch {
        return (await cache.match(key)) || Response.error();
      }
    })(),
  );
});
async function binding() {
  return (await (await caches.open(DEVICE)).match(BINDING))?.text();
}
self.addEventListener('message', (e) => {
  if (e.data?.type !== 'push-binding') return;
  e.waitUntil(
    (async () => {
      const current = await binding(),
        next = e.data.binding;
      if (next === current) return;
      const cache = await caches.open(DEVICE);
      if (typeof next === 'string' && next.length < 256) await cache.put(BINDING, new Response(next));
      else await cache.delete(BINDING);
      for (const notification of await self.registration.getNotifications()) notification.close();
    })(),
  );
});
self.addEventListener('push', (e) =>
  e.waitUntil(
    (async () => {
      const msg = e.data?.json();
      if (!msg?.binding || !msg.jobId || msg.binding !== (await binding())) return;
      const q = new URLSearchParams({ id: msg.jobId, binding: msg.binding });
      try {
        const res = await fetch(atRoot('api/push/active?' + q), { cache: 'no-store', credentials: 'same-origin' });
        if (!res.ok) return;
        const job = await res.json();
        if (!job.active || msg.binding !== (await binding())) return;
        await self.registration.showNotification(job.title, {
          body: job.body,
          tag: job.tag,
          icon: atRoot('icon-192.png'),
          badge: atRoot('icon-192.png'),
          data: { view: job.view === 'gaps' ? 'gaps' : null },
        });
      } catch {
        /* A reminder must still be current when shown. */
      }
    })(),
  ),
);
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    (async () => {
      const windows = await clients.matchAll({ type: 'window', includeUncontrolled: true });
      const entryPaths = [root.pathname, new URL('index.html', root).pathname];
      const app = windows.find((c) => entryPaths.includes(new URL(c.url).pathname));
      const gaps = e.notification.data?.view === 'gaps';
      const target = atRoot(gaps ? '#calendar/gaps' : './');
      if (app) {
        const destination = gaps ? await app.navigate(target) : app;
        if (destination) await destination.focus();
        else await clients.openWindow(target);
      } else await clients.openWindow(target);
    })(),
  );
});
