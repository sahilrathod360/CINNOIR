const STATIC_CACHE = "cinnoir-static-v2";
const STATIC_ASSETS = [
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
  "/favicon.ico"
];

const OFFLINE_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>CINNOIR — Offline</title>
  <style>
    body { margin:0; min-height:100vh; display:grid; place-items:center; background:#0B0C0E; color:#EDEAE3; font-family:system-ui,-apple-system,sans-serif; padding:24px; text-align:center; }
    .box { max-width:420px; border:1px solid rgba(255,255,255,0.1); background:#131519; border-radius:12px; padding:28px; }
    h1 { margin:0 0 8px; font-size:20px; letter-spacing:0.12em; color:#2DD4BF; }
    p { margin:0 0 18px; font-size:14px; color:#8E8E98; line-height:1.5; }
    button { background:#2DD4BF; color:#041514; border:0; border-radius:8px; padding:10px 18px; font-weight:600; cursor:pointer; }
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
      Promise.all(keys.filter((k) => k !== STATIC_CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // NEVER cache API routes or private user HTML; provide safe offline fallback on navigation failure
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) {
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
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        });
      })
    );
  }
});
