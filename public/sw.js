const STATIC_CACHE = "cinnoir-static-v6";
const STATIC_ASSETS = [
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
  "/favicon.ico",
];

const PRIVATE_ROUTE_PREFIXES = [
  "/api/",
  "/auth/",
  "/profile",
  "/noirtracker",
  "/watchlist",
  "/friends",
  "/settings",
];

const OFFLINE_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>CINNOIR — Offline</title>
  <style>
    body { margin:0; min-height:100vh; display:grid; place-items:center; background:#08090A; color:#E4E5E7; font-family:system-ui,-apple-system,sans-serif; padding:24px; text-align:center; }
    .box { max-width:420px; border:1px solid rgba(255,255,255,0.08); background:#111214; border-radius:12px; padding:28px; }
    h1 { margin:0 0 8px; font-size:20px; letter-spacing:0.18em; color:#E4E5E7; }
    p { margin:0 0 18px; font-size:14px; color:#92979E; line-height:1.5; }
    button { background:#791B24; color:#FFFFFF; border:0; border-radius:8px; padding:10px 18px; font-weight:600; cursor:pointer; }
  </style>
</head>
<body>
  <div class="box">
    <h1>CINNOIR</h1>
    <p>You are currently offline. Reconnect to browse live cinema catalogues and sync your personal vault.</p>
    <button onclick="location.reload()">Retry Connection</button>
  </div>
</body>
</html>`;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith("cinnoir-static-") && k !== STATIC_CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // NEVER cache API routes, auth routes, or private user pages in Service Worker
  if (PRIVATE_ROUTE_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(
        () =>
          new Response(OFFLINE_HTML, {
            status: 503,
            headers: { "Content-Type": "text/html; charset=utf-8" },
          })
      )
    );
    return;
  }

  // Cache-first only for immutable Next.js static bundles and app icons
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok) event.waitUntil(cache.put(request, response.clone()).catch(() => {}));
        return response;
      })
    );
  }
});
