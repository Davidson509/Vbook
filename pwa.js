const VBOOK_PWA = {
  registration: null
};

async function initPWA() {
  if (!("serviceWorker" in navigator)) {
    console.log("Navigatè a pa sipòte Service Worker.");
    return;
  }

  try {
    const registration =
      await navigator.serviceWorker.register(
        "./service-worker.js",
        { scope: "./" }
      );

    VBOOK_PWA.registration = registration;

    console.log("V-BOOK Service Worker anrejistre.");
  } catch (error) {
    console.error("Erè Service Worker:", error);
  }
}

function getNotificationPermission() {
  if (!("Notification" in window)) {
    return "unsupported";
  }

  return Notification.permission;
}

async function requestNotificationPermission() {
  if (!("Notification" in window)) {
    return "unsupported";
  }

  if (Notification.permission === "denied") {
    return "denied";
  }

  return await Notification.requestPermission();
}

async function showVbookNotification(title, message, url) {
  if (getNotificationPermission() !== "granted") {
    return;
  }

  const registration =
    VBOOK_PWA.registration ||
    await navigator.serviceWorker.ready;

  await registration.showNotification(title, {
    body: message,
    data: {
      url: url || "./"
    }
  });
}

window.VBOOK_PWA = {
  init: initPWA,
  getPermission: getNotificationPermission,
  requestPermission: requestNotificationPermission,
  notify: showVbookNotification
};

window.addEventListener("load", initPWA);
