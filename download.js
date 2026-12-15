
const SUPABASE_URL = "https://agefoxgrvxlkzcjozuge.supabase.co";
const SUPABASE_KEY = "sb_publishable_u2Ivm2HqWZ66N5vZkSVjAA_zbIjJlcc";

const db = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

const form = document.getElementById("downloadForm");
const button = document.getElementById("downloadButton");
const message = document.getElementById("downloadMessage");

if (form) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const orderNumber = document
      .getElementById("downloadOrderId")
      .value.trim()
      .toUpperCase();

    const accessToken = document
      .getElementById("downloadToken")
      .value.trim()
      .toUpperCase();

    const email = document
      .getElementById("downloadEmail")
      .value.trim();

    button.disabled = true;
    button.textContent = "Vérification...";
    message.textContent = "";

    try {
      const { data, error } = await db.functions.invoke(
        "download-book",
        {
          body: {
            order_number: orderNumber,
            access_token: accessToken,
            email: email
          }
        }
      );

      if (error) throw error;

      if (!data || !data.download_url) {
        throw new Error(
          data?.error || "Lien de téléchargement indisponible."
        );
      }

      message.textContent =
        "Paiement approuvé ! Votre livre est prêt. ";

      const link = document.createElement("a");
      link.href = data.download_url;
      link.textContent = "Télécharger mon PDF";
      link.target = "_self";

      message.appendChild(link);

    } catch (error) {
      console.error("Erreur téléchargement:", error);

      message.textContent =
        error.message ||
        "Impossible de vérifier votre commande.";

    } finally {
      button.disabled = false;
      button.textContent = "Vérifier ma commande";
    }
  });
}
