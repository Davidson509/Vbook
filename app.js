
let currentLanguage = "fr";

const SUPABASE_URL = "https://agefoxgrvxlkzcjozuge.supabase.co";
const SUPABASE_KEY = "sb_publishable_u2Ivm2HqWZ66N5vZkSVjAA_zbIjJlcc";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let products = [];
let selectedProduct = null;

// ======================================
// AFFILIATION
// ======================================

let referralCode = "";
let referredAffiliateId = null;
let referralLookupCompleted = false;

function getReferralCode() {
  const params = new URLSearchParams(window.location.search);
  const urlCode = params.get("ref");

  if (urlCode && urlCode.trim()) {
    const cleanCode = urlCode.trim().toUpperCase();

    try {
      localStorage.setItem("vbook_referral_code", cleanCode);
    } catch (error) {
      console.warn("Stockage referral indisponible:", error);
    }

    return cleanCode;
  }

  try {
    return (localStorage.getItem("vbook_referral_code") || "")
      .trim()
      .toUpperCase();
  } catch (error) {
    console.warn("Lecture referral indisponible:", error);
    return "";
  }
}

// Vérification du code affilié
async function loadReferralAffiliate(strict = false) {
  if (referralLookupCompleted) {
    if (strict && referralCode && !referredAffiliateId) {
      throw new Error(
        "Ce lien affilié n'est pas valide ou n'est plus approuvé. Contactez V-BOOK avant de continuer."
      );
    }

    return;
  }

  referralCode = getReferralCode();

  if (!referralCode) {
    referralLookupCompleted = true;
    referredAffiliateId = null;
    return;
  }

  try {
    const { data, error } = await db.rpc(
      "get_approved_affiliate_id",
      {
        p_referral_code: referralCode
      }
    );

    if (error) throw error;

    referredAffiliateId = data || null;
    referralLookupCompleted = true;

    console.log(
      "Affilié reconnu:",
      referredAffiliateId
    );

    if (strict && !referredAffiliateId) {
      throw new Error(
        "Code affilié invalide ou affilié non approuvé."
      );
    }

  } catch (error) {
    console.error(
      "Erreur vérification affiliation:",
      error
    );

    referralLookupCompleted = false;
    referredAffiliateId = null;

    if (strict) {
      throw error;
    }
  }
}

// ======================================
// PAYMENT NUMBERS
// ======================================

let paymentNumbers = {
  moncash_number: "",
  natcash_number: ""
};

const grid = document.getElementById("productGrid");
const modal = document.getElementById("purchaseModal");

// ======================================
// ADMIN LINK
// ======================================

const adminLink = document.getElementById("adminLink");

async function checkAdminLink(userId = null) {
  if (!adminLink) return;

  adminLink.style.display = "none";

  try {
    let currentUserId = userId;

    if (!currentUserId) {
      const { data, error } = await db.auth.getSession();

      if (error) throw error;

      currentUserId = data.session?.user?.id;
    }

    if (!currentUserId) return;

    const { data, error } = await db
      .from("admin_users")
      .select("user_id")
      .eq("user_id", currentUserId)
      .maybeSingle();

    if (error) throw error;

    if (data) {
      adminLink.style.display = "inline-block";
    }

  } catch (error) {
    console.error("Erreur vérification admin:", error);
    adminLink.style.display = "none";
  }
}

checkAdminLink();

db.auth.onAuthStateChange((event, session) => {
  if (session?.user) {
    checkAdminLink(session.user.id);
  } else if (adminLink) {
    adminLink.style.display = "none";
  }
});

// ======================================
// LOAD PAYMENT NUMBERS
// ======================================

async function loadPaymentNumbers() {
  const { data, error } = await db
    .from("site_settings")
    .select("setting_key, setting_value");

  if (error) {
    console.error("Erreur chargement paiement:", error);
    return;
  }

  paymentNumbers = {
    moncash_number: "",
    natcash_number: ""
  };

  (data || []).forEach(setting => {
    if (setting.setting_key === "moncash_number") {
      paymentNumbers.moncash_number = setting.setting_value || "";
    }

    if (setting.setting_key === "natcash_number") {
      paymentNumbers.natcash_number = setting.setting_value || "";
    }
  });

  updatePaymentInfo();
}

function updatePaymentInfo() {
  const method = document.getElementById("paymentMethod");
  const info = document.getElementById("paymentInfo");
  const label = document.getElementById("paymentAccountLabel");
  const number = document.getElementById("paymentAccountNumber");
  const instruction = document.getElementById("paymentInstruction");

  if (!method || !info || !label || !number || !instruction) return;

  const selectedMethod = method.value;

  const accountNumber =
    selectedMethod === "MonCash"
      ? paymentNumbers.moncash_number
      : paymentNumbers.natcash_number;

  info.style.display = "block";

  label.textContent =
    currentLanguage === "fr"
      ? "Numéro " + selectedMethod
      : "Nimewo " + selectedMethod;

  number.textContent =
    accountNumber ||
    (currentLanguage === "fr"
      ? "Numéro non disponible. Contactez l'administration."
      : "Nimewo a poko disponib. Kontakte administratè a.");

  instruction.textContent =
    currentLanguage === "fr"
      ? "Effectuez le paiement sur ce numéro avant d'envoyer votre commande."
      : "Fè peman an sou nimewo sa a anvan ou voye kòmann ou.";
}

const paymentMethodSelect = document.getElementById("paymentMethod");

if (paymentMethodSelect) {
  paymentMethodSelect.addEventListener("change", updatePaymentInfo);
}

// ======================================
// LOAD ACTIVE PRODUCTS
// ======================================

async function loadProducts() {
  if (!grid) {
    console.error("Élément productGrid introuvable.");
    return;
  }

  grid.innerHTML = "<p>Chargement des livres...</p>";

  try {
    const { data, error } = await db
      .from("products")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    if (error) throw error;

    console.log("Livres actifs reçus:", data);
    products = data || [];

    renderProducts();

  } catch (error) {
    console.error("Erreur chargement des livres:", error);

    grid.innerHTML =
      "<p>Erreur de chargement : " + error.message + "</p>";
  }
}

// ======================================
// DISPLAY BOOK CARDS
// ======================================

function renderProducts() {
  if (!grid) return;

  grid.innerHTML = "";

  if (products.length === 0) {
    grid.innerHTML =
      "<p>Aucun livre disponible pour le moment.</p>";
  }

  products.forEach(product => {
    const card = document.createElement("article");
    card.className = "product-card";

    const img = document.createElement("img");
    img.src = product.cover_url || "";
    img.alt = product.title || "Livre";
    img.loading = "lazy";

    img.onerror = () => {
      img.alt = "Image de couverture indisponible";
    };

    const title = document.createElement("h3");

    title.textContent =
      currentLanguage === "ht"
        ? (product.title_ht || product.title)
        : product.title;

    const button = document.createElement("button");
    button.className = "buy-btn";
    button.type = "button";

    button.textContent =
      currentLanguage === "fr"
        ? "Voir le livre"
        : "Gade liv la";

    card.addEventListener("click", () => {
      openBookDetails(product.id);
    });

    button.addEventListener("click", event => {
      event.stopPropagation();
      openBookDetails(product.id);
    });

    card.append(img, title, button);
    grid.appendChild(card);
  });

  const count = document.getElementById("bookCount");

  if (count) {
    count.textContent =
      products.length +
      (currentLanguage === "fr" ? " LIVRES" : " LIV");
  }
}

// ======================================
// BOOK DETAILS MODAL
// ======================================

const bookDetailsModal =
  document.getElementById("bookDetailsModal");

function openBookDetails(id) {
  const product = products.find(item => item.id === id);

  if (!product || !bookDetailsModal) {
    console.error("Livre ou fenêtre de détails introuvable.");
    return;
  }

  selectedProduct = product;

  const cover = document.getElementById("detailsCover");
  const title = document.getElementById("detailsTitle");
  const description = document.getElementById("detailsDescription");
  const price = document.getElementById("detailsPrice");

  if (cover) {
    cover.src = product.cover_url || "";
    cover.alt = product.title || "Livre";
  }

  if (title) {
    title.textContent =
      currentLanguage === "ht"
        ? (product.title_ht || product.title)
        : product.title;
  }

  if (description) {
    description.textContent =
      product.description ||
      (currentLanguage === "fr"
        ? "Aucune description disponible."
        : "Pa gen deskripsyon disponib.");
  }

  if (price) {
    price.textContent =
      Number(product.price).toFixed(2) + " " + product.currency;
  }

  bookDetailsModal.classList.add("show");
}

// ======================================
// CLOSE BOOK DETAILS
// ======================================

const closeBookDetails =
  document.getElementById("closeBookDetails");

if (closeBookDetails && bookDetailsModal) {
  closeBookDetails.addEventListener("click", () => {
    bookDetailsModal.classList.remove("show");
  });

  bookDetailsModal.addEventListener("click", event => {
    if (event.target === bookDetailsModal) {
      bookDetailsModal.classList.remove("show");
    }
  });
}

// ======================================
// BUY FROM BOOK DETAILS
// ======================================

const detailsBuyBtn =
  document.getElementById("detailsBuyBtn");

if (detailsBuyBtn) {
  detailsBuyBtn.addEventListener("click", () => {
    if (!selectedProduct) return;

    const productId = selectedProduct.id;

    if (bookDetailsModal) {
      bookDetailsModal.classList.remove("show");
    }

    openPurchase(productId);
  });
}

// ======================================
// PURCHASE MODAL
// ======================================

function openPurchase(id) {
  selectedProduct = products.find(product => product.id === id);

  if (!selectedProduct || !modal) return;

  const selectedTitle = document.getElementById("selectedTitle");
  const selectedPrice = document.getElementById("selectedPrice");

  if (selectedTitle) {
    selectedTitle.textContent =
      currentLanguage === "ht"
        ? (selectedProduct.title_ht || selectedProduct.title)
        : selectedProduct.title;
  }

  if (selectedPrice) {
    selectedPrice.textContent =
      Number(selectedProduct.price).toFixed(2) +
      " " +
      selectedProduct.currency;
  }

  modal.classList.add("show");
  updatePaymentInfo();
}

const closeModal = document.getElementById("closeModal");

if (closeModal && modal) {
  closeModal.onclick = () => {
    modal.classList.remove("show");
  };

  modal.addEventListener("click", event => {
    if (event.target === modal) {
      modal.classList.remove("show");
    }
  });
}

// ======================================
// LANGUAGE
// ======================================

const languageBtn = document.getElementById("languageBtn");

if (languageBtn) {
  languageBtn.onclick = () => {
    currentLanguage = currentLanguage === "fr" ? "ht" : "fr";

    languageBtn.textContent =
      currentLanguage === "fr" ? "KREYÒL" : "FRANÇAIS";

    document.querySelectorAll("[data-fr]").forEach(element => {
      if (element.dataset[currentLanguage] !== undefined) {
        element.textContent = element.dataset[currentLanguage];
      }
    });

    renderProducts();

    if (
      selectedProduct &&
      bookDetailsModal &&
      bookDetailsModal.classList.contains("show")
    ) {
      openBookDetails(selectedProduct.id);
    }

    updatePaymentInfo();
  };
}

// ======================================
// GENERATE ORDER NUMBER
// ======================================

function generateOrderNumber() {
  const numbers = "0123456789";
  const values = crypto.getRandomValues(new Uint8Array(6));

  const number = Array.from(
    values,
    value => numbers[value % numbers.length]
  ).join("");

  return "VB-" + number;
}

function generateAccessToken() {
  const numbers = "0123456789";
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

  const randomPart = (characters, length) => {
    const values = crypto.getRandomValues(new Uint8Array(length));

    return Array.from(
      values,
      value => characters[value % characters.length]
    ).join("");
  };

  return randomPart(numbers, 4) + randomPart(letters, 2);
}

// ======================================
// ORDER SUBMISSION
// ======================================

const orderForm = document.getElementById("orderForm");

if (orderForm) {
  orderForm.addEventListener("submit", async event => {
    event.preventDefault();

    const customerName =
      document.getElementById("customerName").value.trim();

    const customerEmail =
      document.getElementById("customerEmail").value.trim();

    const paymentMethod =
      document.getElementById("paymentMethod").value;

    const receiptFile =
      document.getElementById("receipt").files[0];

    if (!selectedProduct) {
      alert("Tanpri chwazi yon liv.");
      return;
    }

    const currentNumber =
      paymentMethod === "MonCash"
        ? paymentNumbers.moncash_number
        : paymentNumbers.natcash_number;

    if (!currentNumber) {
      alert(
        currentLanguage === "fr"
          ? "Ce numéro de paiement n'est pas encore disponible."
          : "Nimewo peman sa a poko disponib."
      );
      return;
    }

    if (!receiptFile) {
      alert("Tanpri ajoute foto prèv peman an.");
      return;
    }

    if (receiptFile.size > 5 * 1024 * 1024) {
      alert("Foto a pa dwe depase 5 MB.");
      return;
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (!allowedTypes.includes(receiptFile.type)) {
      alert("Tanpri itilize yon foto JPG, PNG oswa WEBP.");
      return;
    }

    const submitButton = event.submitter;

    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = "Envoi...";
    }

    let receiptPath = null;

    try {
      // VERIFIE KÒD AFILYE A ANVAN KÒMAND LAN
      await loadReferralAffiliate(true);

      const fileExtension =
        receiptFile.name.split(".").pop().toLowerCase();

      receiptPath =
        "receipts/" + crypto.randomUUID() + "." + fileExtension;

      const { error: uploadError } = await db.storage
        .from("Payment-receipts")
        .upload(receiptPath, receiptFile, {
          contentType: receiptFile.type,
          upsert: false
        });

      if (uploadError) throw uploadError;

      const orderId = crypto.randomUUID();
      const accessToken = generateAccessToken();

      let orderNumber = "";
      let orderError = null;
      let orderCreated = false;

      for (let attempt = 0; attempt < 5; attempt++) {
        orderNumber = generateOrderNumber();

        const { error } = await db.from("orders").insert({
          id: orderId,
          order_number: orderNumber,
          access_token: accessToken,
          product_id: selectedProduct.id,
          customer_name: customerName,
          customer_email: customerEmail,
          payment_method: paymentMethod,
          receipt_path: receiptPath,
          status: "pending",
          affiliate_id: referredAffiliateId
        });

        if (!error) {
          orderCreated = true;
          break;
        }

        orderError = error;

        if (error.code === "23505") {
          continue;
        }

        break;
      }

      if (!orderCreated) {
        throw orderError ||
          new Error("Impossible de créer la commande.");
      }

      alert(
        (
          currentLanguage === "fr"
            ? "Commande envoyée ! Conservez ces informations :\n\n"
            : "Kòmann lan voye! Konsève enfòmasyon sa yo:\n\n"
        ) +
        "N° commande: " + orderNumber +
        "\nCode d'accès: " + accessToken +
        (
          currentLanguage === "fr"
            ? "\n\nVous pourrez télécharger votre PDF après approbation."
            : "\n\nOu ap kapab telechaje PDF la apre apwobasyon."
        )
      );

      orderForm.reset();

      if (modal) {
        modal.classList.remove("show");
      }

      selectedProduct = null;

    } catch (error) {
      console.error("Erreur commande:", error);

      if (receiptPath) {
        await db.storage
          .from("Payment-receipts")
          .remove([receiptPath]);
      }

      alert("Erreur lors de l'envoi : " + error.message);

    } finally {
      if (submitButton) {
        submitButton.disabled = false;

        submitButton.textContent =
          currentLanguage === "fr"
            ? "Envoyer ma commande"
            : "Voye kòmann mwen";
      }
    }
  });
}

// ======================================
// START
// ======================================

loadReferralAffiliate();
loadProducts();
loadPaymentNumbers();
