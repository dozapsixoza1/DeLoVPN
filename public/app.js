(() => {
  const tg = window.Telegram?.WebApp;
  const notice = document.getElementById("notice");
  if (tg) { tg.ready(); tg.expand(); }
  const initData = tg?.initData || "";
  async function loadAccount() {
    if (!initData) {
      document.getElementById("status-title").textContent = "Open through Telegram";
      document.getElementById("status-subtitle").textContent = "Launch DeLo VPN from the bot to view your access.";
      notice.textContent = "Account authentication is available only inside Telegram.";
      return;
    }
    try {
      const response = await fetch("/api/me", { headers: { "x-telegram-init-data": initData } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load account");
      document.getElementById("status-title").textContent = data.trialActive ? "Free trial is active" : "Trial period ended";
      document.getElementById("status-subtitle").textContent = data.trialActive
        ? "Expires " + new Date(data.trialEndsAt).toLocaleString()
        : "Choose a plan in the Telegram bot to continue.";
      document.querySelector(".dot").style.background = data.trialActive ? "#279b65" : "#d69b37";
    } catch (error) { notice.textContent = error.message; }
  }
  document.getElementById("redeem-promo").addEventListener("click", () => {
    const code = document.getElementById("promo-code").value.trim().toUpperCase();
    if (!code) { notice.textContent = "Enter a promo code first."; return; }
    if (!tg) { notice.textContent = "Open this Mini App inside Telegram to redeem a code."; return; }
    tg.sendData(JSON.stringify({ action: "redeem_promo", code }));
  });
  document.querySelectorAll("[data-action]").forEach(button => button.addEventListener("click", () => {
    const action = button.dataset.action;
    if (action === "plans") tg?.sendData(JSON.stringify({ action: "plans" }));
    else if (action === "referrals") tg?.sendData(JSON.stringify({ action: "referrals" }));
    else if (action === "support") tg?.sendData(JSON.stringify({ action: "support" }));
    if (!tg) notice.textContent = "Open this Mini App inside Telegram.";
  }));
  loadAccount();
})();