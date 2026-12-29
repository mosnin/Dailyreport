const CACHE_NAME = "reports-v10";
const STATIC_ASSETS = ["/manifest.json", "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => (k.startsWith("dailyreport-") || k.startsWith("applied-iq-") || k.startsWith("reports-")) && k !== CACHE_NAME)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

// No document, sign-in response or account-specific data enters Cache Storage.
// The offline launch page is a fixed answer with no saved URL or account details.
function offline() {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#000000"><title>Reports · Offline</title>
<style>
body{margin:0;background:#000;color:#eee;font:16px/1.45 system-ui;display:grid;place-items:center;min-height:100dvh}
main{padding:24px;text-align:center}h1{font-size:24px;letter-spacing:-.035em;margin:16px 0 4px}p{color:#aaa;margin:0 0 24px}
a{display:inline-block;padding:12px 22px;border-radius:12px;background:#f9ffe5;color:#000;font-weight:600;text-decoration:none}
</style></head><body><main><img src="/icons/icon-192.png" height="62" width="62" alt="Reports">
<h1>You’re offline</h1><p>Reconnect to open your workspace.</p><a href="">Try again</a></main></body></html>`, {
    status: 503,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (STATIC_ASSETS.includes(url.pathname) && !url.search) {
    event.respondWith(fetch(request).catch(async () =>
      (await caches.match(request, { cacheName: CACHE_NAME })) ?? Response.error()));
  } else if (request.mode === "navigate" && ["/", "/launch", "/today"].includes(url.pathname)) {
    event.respondWith(fetch(request).catch(offline));
  }
});

self.addEventListener("push", (event) => {
  let data = { title: "Reports", body: "Your daily report is ready to write.", url: "/reports/daily" };
  try {
    data = { ...data, ...event.data.json() };
  } catch {}

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      data: { url: data.url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const fallback = new URL("/reports/daily", self.location.origin);
  let destination = fallback;
  try {
    const target = new URL(event.notification.data?.url, fallback);
    if (target.origin === self.location.origin && event.notification.data?.url) destination = target;
  } catch {}
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((tabs) => {
      // Never navigate a different open journal away from an unsaved edit.
      const tab = tabs.find((client) => client.url === destination.href);
      return tab ? tab.focus() : clients.openWindow(destination.href);
    }),
  );
});
