const CACHE_NAME = "vbook-cache-v1";

const FILES_TO_CACHE = [
  "./",
  "./index.html",
  "./style.css",
  "./manifest.json"
];

// ENSTALASYON SERVICE WORKER

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(FILES_TO_CACHE))
  );

  self.skipWaiting();
});

// AKTIVASYON

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

// RESEVWA NOTIFIKASYON

self.addEventListener("push", event => {

  if (!event.data) return;

  let data = {};

  try {
    data = event.data.json();
  } catch {
    data = {
      title: "V-BOOK",
      body: event.data.text()
    };
  }

  const title = data.title || "V-BOOK";

  const options = {
    body: data.body || "Ou gen yon nouvo notifikasyon.",
    data: {
      url: data.url || "./"
    }
  };

  event.waitUntil(
    self.registration.showNotification(
      title,
      options
    )
  );
});

// LÈ MOUN PEZE NOTIFIKASYON AN

self.addEventListener("notificationclick", event => {

  event.notification.close();

  const target = new URL(
    event.notification.data.url,
    self.location.origin
  );

  if (target.origin !== self.location.origin) {
    return;
  }

  event.waitUntil(
    clients.matchAll({
      type: "window",
      includeUncontrolled: true
    }).then(clientList => {

      for (const client of clientList) {
        if (client.url === target.href) {
          return client.focus();
        }
      }

      return clients.openWindow(target.href);
    })
  );
});
