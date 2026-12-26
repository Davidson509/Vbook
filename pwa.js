
const VBOOK_PWA = {
  registration: null
};

let deferredInstallPrompt = null;

// DEMARE SERVICE WORKER
async function initPWA() {
  if (!("serviceWorker" in navigator)) {
    return;
  }

  try {
    VBOOK_PWA.registration =
      await navigator.serviceWorker.register(
        "./service-worker.js"
      );
  } catch (error) {
    console.error("Service Worker:", error);
  }
}

// OTORIZASYON NOTIFIKASYON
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

  return await Notification.requestPermission();
}

// VOYE NOTIFIKASYON TÈS
async function showVbookNotification(title, message, url) {
  if (getNotificationPermission() !== "granted") {
    return;
  }

  const registration =
    await navigator.serviceWorker.ready;

  await registration.showNotification(title, {
    body: message,
    icon: "./vbook-icon-192.png",
    badge: "./vbook-icon-192.png",
    data: {
      url: url || "./"
    }
  });
}

// VERIFYE SI APP LA ENSTALE
function isVBookInstalled() {
  return window.matchMedia(
    "(display-mode: standalone)"
  ).matches || window.navigator.standalone === true;
}

// DEMARE BOUTON YO
function setupPWAButtons() {
  const installBtn =
    document.getElementById("installAppBtn");

  const notificationBtn =
    document.getElementById("enableNotificationsBtn");

  const message =
    document.getElementById("pwaMessage");

  function showMessage(text) {
    if (message) {
      message.textContent = text;
    } else {
      alert(text);
    }
  }

  if (installBtn) {
    installBtn.hidden =
      !deferredInstallPrompt || isVBookInstalled();

    installBtn.addEventListener("click", async () => {
      if (!deferredInstallPrompt) {
        showMessage(
          "Ouvrez le menu Chrome et sélectionnez Installer l'application."
        );
        return;
      }

      try {
        const prompt = deferredInstallPrompt;
        await prompt.prompt();

        const choice = await prompt.userChoice;

        if (choice.outcome === "accepted") {
          showMessage("Installation lancée !");
        }

        deferredInstallPrompt = null;
        installBtn.hidden = true;
      } catch (error) {
        console.error(error);
        showMessage("Impossible de lancer l'installation.");
      }
    });
  }

  if (notificationBtn) {
    notificationBtn.addEventListener("click", async () => {
      try {
        if (!("Notification" in window)) {
          showMessage(
            "Votre navigateur ne prend pas en charge les notifications."
          );
          return;
        }

        const permission =
          await requestNotificationPermission();

        if (permission === "granted") {
          notificationBtn.textContent =
            "✓ Notifications autorisées";

          showMessage("Notifications activées !");

          await showVbookNotification(
            "V-BOOK 📚",
            "Vos notifications fonctionnent !",
            "./"
          );

        } else if (permission === "denied") {
          showMessage(
            "Les notifications sont bloquées. Autorisez-les dans les paramètres de Chrome."
          );
        } else {
          showMessage(
            "Vous devez autoriser les notifications."
          );
        }

      } catch (error) {
        console.error(error);
        showMessage(
          "Erreur : " + error.message
        );
      }
    });
  }
}

// INSTALLATION PWA
window.addEventListener(
  "beforeinstallprompt",
  event => {
    event.preventDefault();
    deferredInstallPrompt = event;

    const btn =
      document.getElementById("installAppBtn");

    if (btn && !isVBookInstalled()) {
      btn.hidden = false;
    }
  }
);

window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;

  const btn =
    document.getElementById("installAppBtn");

  if (btn) {
    btn.hidden = true;
  }
});

// API PUBLIQUE
window.VBOOK_PWA = {
  init: initPWA,
  getPermission: getNotificationPermission,
  requestPermission: requestNotificationPermission,
  notify: showVbookNotification
};

window.addEventListener("load", () => {
  initPWA();
  setupPWAButtons();
});
