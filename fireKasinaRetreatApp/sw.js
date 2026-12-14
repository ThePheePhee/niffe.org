const root = new URL(self.registration.scope);
const atRoot = (path) => new URL(path, root).href;
const namespace = "fire-kasina:" + root.pathname + ":";
const SHELL = namespace + "shell:live-335f60b210a3", DEVICE = root.pathname === "/" ? "fk-device" : namespace + "device", BINDING = atRoot(".push-binding");
function supportsWasmBigInt() {
  try {
    const bytes = Uint8Array.from([
      0,
      97,
      115,
      109,
      1,
      0,
      0,
      0,
      1,
      5,
      1,
      96,
      0,
      1,
      126,
      3,
      2,
      1,
      0,
      7,
      5,
      1,
      1,
      116,
      0,
      0,
      10,
      6,
      1,
      4,
      0,
      66,
      0,
      11
    ]);
    return typeof new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports.t() === "bigint";
  } catch {
    return false;
  }
}
const assets = [
  supportsWasmBigInt() ? "sql-wasm-browser.wasm" : "sqlite-legacy.js",
  "account-sample.json",
  "house-sample.json",
  "house-view.json",
  "member-seed.json",
  "sample-api.js",
  "house-api.js",
  "./",
  "display.html",
  "app.js",
  "app-path.js",
  "account-settings.js",
  "icons.js",
  "time.js",
  "style.css",
  "shared.css",
  "shared.js",
  "browser-compat.js",
  "eink-init.js",
  "eink.css",
  "duty-alert.js",
  "chore-balance.js",
  "house-display.js",
  "house-display.css",
  "outing-note.js",
  "board-updates.js",
  "food-report.js",
  "pre-retreat.js",
  "useful-information.js",
  "recipes.js",
  "notifications.js",
  "arrival.js",
  "practice.js",
  "practice-stats.js",
  "practice.css",
  "practice-voice.js",
  "practice-images.js",
  "practice-backup.js",
  "backup-format.js",
  "journal-mail.js",
  "album.js",
  "whangaparaoa-coast.webp",
  "mark.svg",
  "favicon.ico",
  "favicon.png",
  "apple-touch-icon.png",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable.png",
  "manifest.webmanifest",
  "setup.html"
].map(atRoot);
const navigationKeys = new Map(["./", "index.html", "display", "display.html"].map((path) => [new URL(path, root).pathname, path.startsWith("display") ? atRoot("display.html") : root.href]));
self.addEventListener(
  "install",
  (e) => e.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL);
      await cache.addAll(assets.map((url) => new Request(url, { cache: "reload" })));
      await self.skipWaiting();
    })()
  )
);
self.addEventListener(
  "activate",
  (e) => e.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name !== SHELL && (name.startsWith(namespace + "shell:") || root.pathname === "/" && /^fk-shell-v\d+$/.test(name)))
          await caches.delete(name);
      await self.clients.claim();
    })()
  )
);
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  const navigation = e.request.mode === "navigate" && navigationKeys.get(u.pathname);
  const key = navigation || u.origin + u.pathname;
  if (!navigation && !assets.includes(key)) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(SHELL);
      try {
        const response = await fetch(e.request, { cache: "no-cache" });
        if (response.ok) await cache.put(key, response.clone());
        return response;
      } catch {
        return await cache.match(key) || Response.error();
      }
    })()
  );
});
async function binding() {
  var _a;
  return (_a = await (await caches.open(DEVICE)).match(BINDING)) == null ? void 0 : _a.text();
}
self.addEventListener("message", (e) => {
  var _a;
  if (((_a = e.data) == null ? void 0 : _a.type) !== "push-binding") return;
  e.waitUntil(
    (async () => {
      var _a2;
      const current = await binding(), next = e.data.binding;
      if (next === current) return;
      const cache = await caches.open(DEVICE);
      if (typeof next === "string" && next.length < 256) await cache.put(BINDING, new Response(next));
      else await cache.delete(BINDING);
      for (const notification of await self.registration.getNotifications())
        if (((_a2 = notification.data) == null ? void 0 : _a2.view) !== "roster") notification.close();
    })()
  );
});
self.addEventListener(
  "push",
  (e) => e.waitUntil(
    (async () => {
      var _a;
      const msg = (_a = e.data) == null ? void 0 : _a.json();
      if (!(msg == null ? void 0 : msg.binding) || !msg.jobId || msg.binding !== await binding()) return;
      const q = new URLSearchParams({ id: msg.jobId, binding: msg.binding });
      try {
        const res = await fetch(atRoot("api/push/active?" + q), { cache: "no-store", credentials: "same-origin" });
        if (!res.ok) return;
        const job = await res.json();
        if (!job.active || msg.binding !== await binding()) return;
        await self.registration.showNotification(job.title, {
          body: job.body,
          tag: job.tag,
          icon: atRoot("icon-192.png"),
          badge: atRoot("icon-192.png"),
          data: { view: job.view === "gaps" ? "gaps" : null }
        });
      } catch {
      }
    })()
  )
);
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(
    (async () => {
      var _a, _b;
      const windows = await clients.matchAll({ type: "window", includeUncontrolled: true });
      const entryPaths = [root.pathname, new URL("index.html", root).pathname];
      const app = windows.find((c) => entryPaths.includes(new URL(c.url).pathname));
      const gaps = ((_a = e.notification.data) == null ? void 0 : _a.view) === "gaps";
      const target = atRoot(gaps ? "#calendar/gaps" : ((_b = e.notification.data) == null ? void 0 : _b.view) === "roster" ? "#house" : "./");
      if (app) {
        const destination = gaps ? await app.navigate(target) : app;
        if (destination) await destination.focus();
        else await clients.openWindow(target);
      } else await clients.openWindow(target);
    })()
  );
});
