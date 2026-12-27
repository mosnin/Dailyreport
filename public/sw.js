const CACHE_NAME = "reports-v9";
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

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET" || !STATIC_ASSETS.includes(new URL(event.request.url).pathname)) return;
  if (new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(event.request).catch(() => caches.match(event.request)));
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
