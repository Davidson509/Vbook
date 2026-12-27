
const SUPABASE_URL = "https://agefoxgrvxlkzcjozuge.supabase.co";

const SUPABASE_KEY = "sb_publishable_u2Ivm2HqWZ66N5vZkSVjAA_zbIjJlcc";

const db = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

const $ = id => document.getElementById(id);


// =====================================
// MESAJ ADMIN
// =====================================

function message(text, error = false) {
  $("adminMessage").textContent = text;
  $("adminMessage").style.color = error ? "red" : "green";
}


// =====================================
// VERIFICATION ADMIN
// =====================================

async function checkAdmin() {
  const { data: { user }, error: userError } =
    await db.auth.getUser();

  if (userError || !user) {
    $("loginSection").classList.remove("hidden");
    $("dashboard").classList.add("hidden");
    return;
  }

  const { data, error } = await db
    .from("admin_users")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !data) {
    await db.auth.signOut();

    $("loginSection").classList.remove("hidden");
    $("dashboard").classList.add("hidden");

    alert("Accès administrateur refusé.");
    return;
  }

  $("loginSection").classList.add("hidden");
  $("dashboard").classList.remove("hidden");

  $("adminIdentity").textContent = user.email;

  await loadDashboard();
}


// =====================================
// CONNEXION ADMIN
// =====================================

$("loginForm").addEventListener("submit", async event => {
  event.preventDefault();

  const button = $("loginForm").querySelector(
    "button[type='submit']"
  );

  button.disabled = true;
  button.textContent = "Connexion...";

  try {
    const { error } = await db.auth.signInWithPassword({
      email: $("adminEmail").value.trim(),
      password: $("adminPassword").value
    });

    if (error) {
      alert("Erreur : " + error.message);
      return;
    }

    await checkAdmin();

  } catch (error) {
    alert("Erreur de connexion : " + error.message);

  } finally {
    button.disabled = false;
    button.textContent = "Se connecter";
  }
});


// =====================================
// DECONNEXION
// =====================================

$("logoutBtn").onclick = async () => {
  await db.auth.signOut();
  location.reload();
};


// =====================================
// CHARGEMENT DASHBOARD
// =====================================

async function loadDashboard() {

  const { data: products, error: pError } = await db
    .from("products")
    .select("*")
    .order("created_at", { ascending: false });

  if (pError) {
    message(pError.message, true);
    return;
  }

  const { data: orders, error: oError } = await db
    .from("orders")
    .select("id, status, customer_name, customer_email, payment_method, receipt_path, product_id, created_at, products(title, price, currency)")
    .order("created_at", { ascending: false });

  if (oError) {
    message(oError.message, true);
    return;
  }

  $("totalProducts").textContent =
    products.filter(p => p.is_active).length;

  $("totalOrders").textContent = orders.length;

  $("pendingOrders").textContent =
    orders.filter(o => o.status === "pending").length;


  // =====================================
  // LIS PWODWI YO
  // =====================================

  const list = $("adminProductList");
  list.innerHTML = "";

  products.forEach(product => {

    const item = document.createElement("div");
    item.className = "admin-product";

    const img = document.createElement("img");
    img.src = product.cover_url || "";
    img.alt = product.title;

    const info = document.createElement("div");
    info.style.flex = "1";

    const title = document.createElement("strong");
    title.textContent = product.title;

    const price = document.createElement("p");
    price.textContent =
      product.price + " " + product.currency;

    const status = document.createElement("p");

    status.textContent = product.is_active
      ? "Statut : Actif"
      : "Statut : Désactivé";

    status.style.color = product.is_active
      ? "green"
      : "#999";

    const toggleButton = document.createElement("button");

    toggleButton.className = product.is_active
      ? "main-btn danger"
      : "main-btn";

    toggleButton.textContent = product.is_active
      ? "Désactiver"
      : "Réactiver";

    toggleButton.onclick = async () => {

      const newStatus = !product.is_active;

      const confirmation = newStatus
        ? "Réactiver ce livre ?"
        : "Désactiver ce livre ? Il disparaîtra de la boutique, mais les anciennes commandes seront conservées.";

      if (!confirm(confirmation)) return;

      toggleButton.disabled = true;

      const { error } = await db
        .from("products")
        .update({ is_active: newStatus })
        .eq("id", product.id);

      if (error) {
        alert("Erreur : " + error.message);
        toggleButton.disabled = false;
        return;
      }

      alert(newStatus
        ? "Livre réactivé avec succès !"
        : "Livre désactivé avec succès !"
      );

      await loadDashboard();
    };

    info.append(title, price, status);
    item.append(img, info, toggleButton);
    list.appendChild(item);
  });


  // =====================================
  // LIS KOMANN KLIYAN YO
  // =====================================

  const orderList = $("adminOrderList");
  orderList.innerHTML = "";

  for (const order of orders) {

    const item = document.createElement("div");

    item.className = "admin-product";
    item.style.flexDirection = "column";
    item.style.alignItems = "stretch";

    const product = Array.isArray(order.products)
      ? order.products[0]
      : order.products;

    const title = document.createElement("strong");

    title.textContent =
      product?.title || "Livre non disponible";

    const details = document.createElement("p");

    details.textContent =
      "Client : " + order.customer_name +
      " | Email : " + order.customer_email +
      " | Paiement : " + order.payment_method +
      " | Statut : " + order.status;

    item.append(title, details);


    // RESI PEMAN

    if (order.receipt_path) {

      const { data: receiptData, error: receiptError } =
        await db.storage
          .from("Payment-receipts")
          .createSignedUrl(order.receipt_path, 300);

      if (!receiptError && receiptData?.signedUrl) {

        const receipt = document.createElement("a");

        receipt.href = receiptData.signedUrl;
        receipt.target = "_blank";
        receipt.rel = "noopener";

        receipt.textContent =
          "Voir le screenshot du paiement";

        item.appendChild(receipt);

      } else {

        const errorText = document.createElement("p");

        errorText.textContent =
          "Resi a pa kapab ouvri : " +
          (receiptError?.message || "Erreur inconnue");

        item.appendChild(errorText);
      }

    } else {

      const noReceipt = document.createElement("p");

      noReceipt.textContent =
        "Pa gen screenshot ki disponib.";

      item.appendChild(noReceipt);
    }


    // APWOBASYON AK REFI KÒMANN

    if (order.status === "pending") {

      const approve = document.createElement("button");

      approve.className = "main-btn";
      approve.textContent = "Approuver";

      approve.onclick = async () => {

        approve.disabled = true;

        const { error } = await db
          .from("orders")
          .update({ status: "approved" })
          .eq("id", order.id);

        if (error) {
          alert(error.message);
          approve.disabled = false;
        } else {
          alert("Kòmann apwouve !");
          await loadDashboard();
        }
      };

      const reject = document.createElement("button");

      reject.className = "main-btn danger";
      reject.textContent = "Refuser";

      reject.onclick = async () => {

        reject.disabled = true;

        const { error } = await db
          .from("orders")
          .update({ status: "rejected" })
          .eq("id", order.id);

        if (error) {
          alert(error.message);
          reject.disabled = false;
        } else {
          alert("Kòmann refize.");
          await loadDashboard();
        }
      };

      item.append(approve, reject);
    }

    orderList.appendChild(item);
  }


  // CHARGER PARAMÈT PEMAN, AFFILIÉS AK RETRÈ YO

  await loadPaymentSettings();
  await loadAffiliates();
  await loadWithdrawals();
}


// =====================================
// GESTION DES AFFILIÉS
// =====================================

async function loadAffiliates() {

  const affiliateList = $("adminAffiliateList");

  if (!affiliateList) return;

  affiliateList.innerHTML = "<p>Chargement des affiliés...</p>";

  const { data: affiliates, error } = await db
    .from("affiliates")
    .select("user_id, full_name, email, referral_code, status")
    .order("full_name", { ascending: true });

  if (error) {
    affiliateList.textContent =
      "Erreur de chargement des affiliés : " + error.message;
    return;
  }

  affiliateList.innerHTML = "";

  if (!affiliates || affiliates.length === 0) {
    affiliateList.textContent =
      "Aucune demande d'affiliation pour le moment.";
    return;
  }

  const pendingCount = affiliates.filter(
    affiliate => affiliate.status === "pending"
  ).length;

  const counter = document.createElement("p");

  counter.textContent =
    "Demandes en attente : " + pendingCount +
    " | Total affiliés : " + affiliates.length;

  affiliateList.appendChild(counter);


  affiliates.forEach(affiliate => {

    const item = document.createElement("div");
    item.className = "affiliate-item";

    const info = document.createElement("div");
    info.className = "affiliate-info";

    const name = document.createElement("strong");
    name.textContent = affiliate.full_name || "Nom non renseigné";

    const email = document.createElement("p");
    email.textContent =
      "Email : " + (affiliate.email || "Non renseigné");

    const referral = document.createElement("p");
    referral.textContent =
      "Code affilié : " +
      (affiliate.referral_code || "Non disponible");

    const status = document.createElement("span");
    status.className = "affiliate-status";

    if (affiliate.status === "approved") {
      status.textContent = "APPROUVÉ";
      status.style.color = "green";
    } else if (affiliate.status === "rejected") {
      status.textContent = "REFUSÉ";
      status.style.color = "red";
    } else {
      status.textContent = "EN ATTENTE";
      status.style.color = "#a66b00";
    }

    info.append(name, email, referral, status);

    item.appendChild(info);


    if (affiliate.status === "pending") {

      const actions = document.createElement("div");
      actions.className = "affiliate-actions";

      const approve = document.createElement("button");

      approve.className = "main-btn approve-btn";
      approve.textContent = "Approuver";

      approve.onclick = async () => {

        if (!confirm(
          "Èske ou vle apwouve " +
          (affiliate.full_name || "moun sa a") +
          " kòm affilié V-BOOK ?"
        )) return;

        approve.disabled = true;

        const { data, error } = await db
          .from("affiliates")
          .update({ status: "approved" })
          .eq("user_id", affiliate.user_id)
          .eq("status", "pending")
          .select("user_id");

        if (error) {
          alert("Erè pandan apwobasyon : " + error.message);
          approve.disabled = false;
          return;
        }

        if (!data || data.length === 0) {
          alert("Demann sa a pa t modifye. Verifye dwa administratè yo.");
          await loadAffiliates();
          return;
        }

        alert("Affilié apwouve avèk siksè !");
        await loadAffiliates();
      };


      const reject = document.createElement("button");

      reject.className = "main-btn reject-btn";
      reject.textContent = "Refuser";

      reject.onclick = async () => {

        if (!confirm(
          "Èske ou vle refize demann affilié sa a ?"
        )) return;

        reject.disabled = true;

        const { data, error } = await db
          .from("affiliates")
          .update({ status: "rejected" })
          .eq("user_id", affiliate.user_id)
          .eq("status", "pending")
          .select("user_id");

        if (error) {
          alert("Erè pandan refi : " + error.message);
          reject.disabled = false;
          return;
        }

        if (!data || data.length === 0) {
          alert("Demann sa a pa t modifye. Verifye dwa administratè yo.");
          await loadAffiliates();
          return;
        }

        alert("Demann affilié la refize.");
        await loadAffiliates();
      };

      actions.append(approve, reject);
      item.appendChild(actions);
    }

    affiliateList.appendChild(item);
  });
}


// =====================================
// DEMANDES DE RETRAIT DES AFFILIÉS
// =====================================

async function loadWithdrawals() {

  const withdrawalList = $("adminWithdrawalList");

  if (!withdrawalList) return;

  withdrawalList.innerHTML =
    "<p>Chargement des demandes de retrait...</p>";

  const { data: withdrawals, error } = await db
    .from("affiliate_withdrawals")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    withdrawalList.textContent =
      "Erreur de chargement des retraits : " + error.message;
    return;
  }

  withdrawalList.innerHTML = "";

  if (!withdrawals || withdrawals.length === 0) {
    withdrawalList.textContent =
      "Aucune demande de retrait pour le moment.";
    return;
  }


  // CHACHE ENFÒMASYON AFILIYE YO

  const affiliateIds = [
    ...new Set(withdrawals.map(w => w.affiliate_id))
  ];

  const { data: affiliates, error: affiliateError } = await db
    .from("affiliates")
    .select("id, full_name, email")
    .in("id", affiliateIds);

  if (affiliateError) {
    withdrawalList.textContent =
      "Erreur de chargement des informations affiliés : " +
      affiliateError.message;
    return;
  }

  const affiliateMap = new Map(
    (affiliates || []).map(a => [a.id, a])
  );


  // KONTÈ DEMAND YO

  const pendingCount = withdrawals.filter(
    w => w.status === "pending"
  ).length;

  const paidCount = withdrawals.filter(
    w => w.status === "paid"
  ).length;

  const rejectedCount = withdrawals.filter(
    w => w.status === "rejected"
  ).length;

  const counter = document.createElement("p");

  counter.textContent =
    "En attente : " + pendingCount +
    " | Payées : " + paidCount +
    " | Refusées : " + rejectedCount;

  withdrawalList.appendChild(counter);


  // AFICHE CHAK DEMANN

  withdrawals.forEach(withdrawal => {

    const affiliate = affiliateMap.get(
      withdrawal.affiliate_id
    );

    const item = document.createElement("div");
    item.className = "withdrawal-item";

    const info = document.createElement("div");
    info.className = "withdrawal-info";

    const name = document.createElement("strong");

    name.textContent =
      affiliate?.full_name || "Affilié inconnu";

    const email = document.createElement("p");

    email.textContent =
      "Email : " + (affiliate?.email || "Non renseigné");

    const amount = document.createElement("p");

    amount.textContent =
      "Montant demandé : " +
      Number(withdrawal.amount).toFixed(2) +
      " " + withdrawal.currency;

    const method = document.createElement("p");

    method.textContent =
      "Méthode : " + withdrawal.payout_method;

    const phone = document.createElement("p");

    phone.textContent =
      "Numéro de paiement : " + withdrawal.payout_number;

    const date = document.createElement("p");

    date.textContent =
      "Date : " +
      new Date(withdrawal.created_at).toLocaleString("fr-FR");

    const status = document.createElement("span");

    status.className = "withdrawal-status";

    if (withdrawal.status === "paid") {
      status.textContent = "PAYÉ";
      status.style.color = "green";
    } else if (withdrawal.status === "rejected") {
      status.textContent = "REFUSÉ";
      status.style.color = "red";
    } else {
      status.textContent = "EN ATTENTE";
      status.style.color = "#a66b00";
    }

    info.append(
      name,
      email,
      amount,
      method,
      phone,
      date,
      status
    );

    item.appendChild(info);


    // BOUTONS DE TRAITEMENT

    if (withdrawal.status === "pending") {

      const actions = document.createElement("div");
      actions.className = "withdrawal-actions";

      // MARQUER COMME PAYÉ

      const paidButton = document.createElement("button");

      paidButton.className = "main-btn paid-btn";
      paidButton.textContent = "Marquer comme payé";

      paidButton.onclick = async () => {

        const confirmation = confirm(
          "Èske ou deja voye " +
          Number(withdrawal.amount).toFixed(2) +
          " " + withdrawal.currency +
          " bay afilye sa a sou " +
          withdrawal.payout_method +
          " nan nimewo " +
          withdrawal.payout_number +
          " ?\n\n" +
          "Peze OK sèlman si peman an deja fèt."
        );

        if (!confirmation) return;

        paidButton.disabled = true;

        const { data, error } = await db
          .from("affiliate_withdrawals")
          .update({
            status: "paid",
            processed_at: new Date().toISOString()
          })
          .eq("id", withdrawal.id)
          .eq("status", "pending")
          .select("id");

        if (error) {
          alert(
            "Erè pandan anrejistreman peman an : " +
            error.message
          );

          paidButton.disabled = false;
          return;
        }

        if (!data || data.length === 0) {
          alert(
            "Demann sa a deja trete oswa li pa disponib ankò."
          );

          await loadWithdrawals();
          return;
        }

        alert("Demann retrè a make kòm PEYE.");

        await loadWithdrawals();
      };


      // REFIZE DEMANN LAN

      const rejectButton = document.createElement("button");

      rejectButton.className =
        "main-btn withdrawal-reject-btn";

      rejectButton.textContent = "Refuser";

      rejectButton.onclick = async () => {

        if (!confirm(
          "Èske ou sèten ou vle refize demann retrè sa a ?"
        )) return;

        rejectButton.disabled = true;

        const { data, error } = await db
          .from("affiliate_withdrawals")
          .update({
            status: "rejected",
            processed_at: new Date().toISOString()
          })
          .eq("id", withdrawal.id)
          .eq("status", "pending")
          .select("id");

        if (error) {
          alert(
            "Erè pandan refi demann lan : " +
            error.message
          );

          rejectButton.disabled = false;
          return;
        }

        if (!data || data.length === 0) {
          alert(
            "Demann sa a deja trete oswa li pa disponib ankò."
          );

          await loadWithdrawals();
          return;
        }

        alert("Demann retrè a refize.");

        await loadWithdrawals();
      };

      actions.append(paidButton, rejectButton);
      item.appendChild(actions);
    }

    withdrawalList.appendChild(item);
  });
}


// =====================================
// PARAMÈT PEMAN
// =====================================

$("paymentForm").addEventListener("submit", async event => {

  event.preventDefault();

  const settings = [
    {
      setting_key: "moncash_number",
      setting_value: $("moncashNumber").value.trim()
    },
    {
      setting_key: "natcash_number",
      setting_value: $("natcashNumber").value.trim()
    }
  ];

  const { error } = await db
    .from("site_settings")
    .upsert(settings, { onConflict: "setting_key" });

  if (error) {
    alert(error.message);
  } else {
    alert("Numéros enregistrés !");
  }
});


async function loadPaymentSettings() {

  const { data, error } = await db
    .from("site_settings")
    .select("*");

  if (error) return;

  data.forEach(setting => {

    if (setting.setting_key === "moncash_number") {
      $("moncashNumber").value =
        setting.setting_value || "";
    }

    if (setting.setting_key === "natcash_number") {
      $("natcashNumber").value =
        setting.setting_value || "";
    }

  });
}


// =====================================
// AJOUT NOUVO LIV
// =====================================

$("productForm").addEventListener("submit", async event => {

  event.preventDefault();

  const title = $("bookTitle").value.trim();
  const titleHT = $("bookTitleHT").value.trim();
  const price = Number($("bookPrice").value);
  const currency = $("bookCurrency").value;
  const description = $("bookDescription").value.trim();

  const coverFile = $("bookCover").files[0];
  const pdfFile = $("bookPDF").files[0];

  if (!coverFile || !pdfFile) {
    message("Chwazi foto ak PDF liv la.", true);
    return;
  }

  message("Anrejistreman an ap fèt...");

  const coverPath =
    `${Date.now()}-${coverFile.name}`;

  const pdfPath =
    `${Date.now()}-${pdfFile.name}`;


  // UPLOAD KOUVÈTI

  const { error: coverError } = await db.storage
    .from("Book-covers")
    .upload(coverPath, coverFile);

  if (coverError) {
    message(coverError.message, true);
    return;
  }

  const { data: coverData } = db.storage
    .from("Book-covers")
    .getPublicUrl(coverPath);


  // UPLOAD PDF

  const { error: pdfError } = await db.storage
    .from("Book-pdfs")
    .upload(pdfPath, pdfFile);

  if (pdfError) {
    message(pdfError.message, true);
    return;
  }


  // ANREJISTRE PWODWI A

  const { error } = await db
    .from("products")
    .insert({
      title: title,
      title_ht: titleHT,
      description: description,
      price: price,
      currency: currency,
      cover_url: coverData.publicUrl,
      pdf_path: pdfPath,
      is_active: true
    });

  if (error) {
    message(error.message, true);
    return;
  }

  $("productForm").reset();

  message("Liv la ajoute avèk siksè !");

  await loadDashboard();
});


// =====================================
// DEMARAJ
// =====================================

checkAdmin();

/* =====================================
   NOTIFICATIONS PUSH ADMIN V-BOOK
===================================== */

const VBOOK_VAPID_PUBLIC_KEY =
  "BBz3NgESvzoS1osd5Ac_sD0OfHHJQp0Lc_rOodR__PZOzVnvZqFgcHwmtXpivyiaYu0cw7sbtuS1TZSxAYXS_9g";

function convertVapidKey(base64String) {
  const padding = "=".repeat(
    (4 - base64String.length % 4) % 4
  );

  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const rawData = window.atob(base64);

  return Uint8Array.from(
    rawData,
    char => char.charCodeAt(0)
  );
}

async function activateAdminPush() {
  const button = document.getElementById("adminPushBtn");
  const message = document.getElementById("adminPushMessage");

  if (!button || !message) return;

  button.disabled = true;
  message.textContent = "Activation en cours...";

  try {
    if (
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window)
    ) {
      throw new Error(
        "Navigateur non compatible avec Web Push."
      );
    }

    // Verifye idantite administratè a
    const {
      data: { user },
      error: userError
    } = await db.auth.getUser();

    if (userError || !user) {
      throw new Error("Connectez-vous comme administrateur.");
    }

    const { data: admin, error: adminError } =
      await db
        .from("admin_users")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle();

    if (adminError || !admin) {
      throw new Error("Accès administrateur refusé.");
    }

    // Mande otorizasyon notifikasyon
    const permission =
      await Notification.requestPermission();

    if (permission !== "granted") {
      throw new Error(
        "Les notifications ne sont pas autorisées."
      );
    }

    // Anrejistre Service Worker
    const registration =
      await navigator.serviceWorker.register(
        "./service-worker.js"
      );

    await navigator.serviceWorker.ready;

    // Kreye abonman telefòn nan
    let subscription =
      await registration.pushManager.getSubscription();

    if (!subscription) {
      subscription =
        await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey:
            convertVapidKey(VBOOK_VAPID_PUBLIC_KEY)
        });
    }

    const pushData = subscription.toJSON();

    // Anrejistre abonman an nan Supabase
    const { error } = await db
      .from("admin_push_subscriptions")
      .upsert({
        user_id: user.id,
        endpoint: pushData.endpoint,
        p256dh: pushData.keys.p256dh,
        auth: pushData.keys.auth,
        updated_at: new Date().toISOString()
      }, {
        onConflict: "endpoint"
      });

    if (error) {
      throw new Error(error.message);
    }

    message.textContent =
      "✓ Notifications administrateur activées !";

    message.style.color = "green";

    // Notifikasyon konfimasyon
    await registration.showNotification(
      "V-BOOK Administration",
      {
        body: "Votre téléphone est connecté aux notifications V-BOOK.",
        icon: "./vbook-icon-192.png",
        data: {
          url: "./admin.html"
        }
      }
    );

  } catch (error) {
    console.error("Erreur Web Push:", error);

    message.textContent =
      "Erreur : " + error.message;

    message.style.color = "red";

  } finally {
    button.disabled = false;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const button =
    document.getElementById("adminPushBtn");

  if (button) {
    button.addEventListener(
      "click",
      activateAdminPush
    );
  }
});
async function testAdminPush() {
  const message = document.getElementById("adminPushMessage");

  try {
    const { data, error } = await db.functions.invoke("send-push", {
      body: {
        title: "V-BOOK Administration",
        message: "🎉 Vrè notifikasyon V-BOOK yo ap mache!"
      }
    });

    if (error) throw error;

    if (!data.success || data.sent === 0) {
      throw new Error(
        data.error || "Aucun téléphone enregistré."
      );
    }

    message.style.color = "green";
    message.textContent =
      "✓ Notification envoyée sur votre téléphone !";

  } catch (error) {
    console.error(error);
    message.style.color = "red";
    message.textContent = "Erreur : " + error.message;
  }
}
document
  .getElementById("testAdminPushBtn")
  ?.addEventListener("click", testAdminPush);
