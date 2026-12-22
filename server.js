require("dotenv").config();
const express = require("express");
const { Bot, InlineKeyboard } = require("grammy");
const Database = require("better-sqlite3");
const crypto = require("crypto");
const path = require("path");

const { BOT_TOKEN, APP_URL, ADMIN_ID } = process.env;
if (!BOT_TOKEN) throw new Error("BOT_TOKEN is required. Copy .env.example to .env.");
if (!APP_URL) console.warn("APP_URL is empty: Mini App buttons will not work until configured.");

const db = new Database(process.env.DB_PATH || "delo-vpn.sqlite");
db.pragma("journal_mode = WAL");
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  telegram_id TEXT PRIMARY KEY, username TEXT, first_name TEXT,
  trial_started_at INTEGER NOT NULL, trial_ends_at INTEGER NOT NULL,
  referred_by TEXT, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS referrals (
  inviter_id TEXT NOT NULL, invited_id TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT, telegram_id TEXT NOT NULL,
  stars INTEGER NOT NULL, payload TEXT NOT NULL UNIQUE,
  telegram_charge_id TEXT UNIQUE, status TEXT NOT NULL DEFAULT 'pending',
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS promo_codes (
  code TEXT PRIMARY KEY, bonus_days INTEGER NOT NULL CHECK(bonus_days > 0),
  max_uses INTEGER NOT NULL CHECK(max_uses > 0), used_count INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1, created_by TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS promo_redemptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL,
  telegram_id TEXT NOT NULL, redeemed_at INTEGER NOT NULL,
  UNIQUE(code, telegram_id)
);
`);

const bot = new Bot(BOT_TOKEN);
const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const TRIAL_MS = 3 * 24 * 60 * 60 * 1000;
const plans = {
  week: { title: "7 дней", stars: 75, days: 7 },
  month: { title: "30 дней", stars: 250, days: 30 },
  quarter: { title: "90 дней", stars: 650, days: 90 }
};

function registerUser(ctx) {
  const id = String(ctx.from.id);
  const exists = db.prepare("SELECT telegram_id FROM users WHERE telegram_id=?").get(id);
  if (exists) return false;
  const raw = ctx.match || "";
  const inviter = raw.startsWith("ref_") ? raw.slice(4) : null;
  const validInviter = inviter && inviter !== id &&
    db.prepare("SELECT telegram_id FROM users WHERE telegram_id=?").get(inviter) ? inviter : null;
  const now = Date.now();
  db.prepare(`INSERT INTO users
    (telegram_id,username,first_name,trial_started_at,trial_ends_at,referred_by,created_at)
    VALUES (?,?,?,?,?,?,?)`).run(id, ctx.from.username || null, ctx.from.first_name || "", now, now + TRIAL_MS, validInviter, now);
  if (validInviter) db.prepare("INSERT OR IGNORE INTO referrals(inviter_id,invited_id,created_at) VALUES(?,?,?)").run(validInviter,id,now);
  return true;
}


function normalizePromo(value) {
  return String(value || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 32);
}

function redeemPromo(telegramId, rawCode) {
  const code = normalizePromo(rawCode);
  if (!code) return { ok: false, message: "Enter a valid promo code." };
  const user = db.prepare("SELECT telegram_id,trial_ends_at FROM users WHERE telegram_id=?").get(String(telegramId));
  if (!user) return { ok: false, message: "Send /start to the bot before redeeming a code." };
  const promo = db.prepare("SELECT * FROM promo_codes WHERE code=? AND active=1").get(code);
  if (!promo) return { ok: false, message: "This promo code does not exist or is no longer active." };
  if (promo.used_count >= promo.max_uses) return { ok: false, message: "This promo code has reached its usage limit." };
  if (db.prepare("SELECT 1 FROM promo_redemptions WHERE code=? AND telegram_id=?").get(code, String(telegramId))) {
    return { ok: false, message: "You have already used this promo code." };
  }
  try {
    const apply = db.transaction(() => {
      const current = db.prepare("SELECT * FROM promo_codes WHERE code=? AND active=1").get(code);
      if (!current || current.used_count >= current.max_uses) throw new Error("PROMO_EXHAUSTED");
      db.prepare("INSERT INTO promo_redemptions(code,telegram_id,redeemed_at) VALUES(?,?,?)")
        .run(code, String(telegramId), Date.now());
      const now = Date.now();
      const base = Math.max(user.trial_ends_at, now);
      const newEnd = base + current.bonus_days * 24 * 60 * 60 * 1000;
      db.prepare("UPDATE users SET trial_ends_at=? WHERE telegram_id=?").run(newEnd, String(telegramId));
      db.prepare("UPDATE promo_codes SET used_count=used_count+1 WHERE code=?").run(code);
      return newEnd;
    });
    const end = apply();
    return { ok: true, message: `Promo applied! ${promo.bonus_days} bonus days added. Access until ${new Date(end).toLocaleString()}.`, endsAt: end };
  } catch (error) {
    if (error.message === "PROMO_EXHAUSTED") return { ok: false, message: "This promo code has just reached its usage limit." };
    if (String(error.code || "").includes("CONSTRAINT")) return { ok: false, message: "You have already used this promo code." };
    throw error;
  }
}

function isAdmin(ctx) {
  return Boolean(ADMIN_ID && String(ctx.from.id) === String(ADMIN_ID));
}

bot.command("promo_create", async (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply("This command is available to the service owner only.");
  const parts = String(ctx.match || "").trim().split(/\\s+/);
  const code = normalizePromo(parts[0]);
  const days = Number(parts[1]);
  const uses = Number(parts[2] || 1);
  if (!code || !Number.isInteger(days) || days < 1 || days > 3650 || !Number.isInteger(uses) || uses < 1 || uses > 100000) {
    return ctx.reply("Usage: /promo_create CODE DAYS MAX_USES\\nExample: /promo_create WELCOME7 7 100");
  }
  try {
    db.prepare("INSERT INTO promo_codes(code,bonus_days,max_uses,created_by,created_at) VALUES(?,?,?,?,?)")
      .run(code, days, uses, String(ctx.from.id), Date.now());
    await ctx.reply(`Promo ${code} created: ${days} bonus days, ${uses} total redemptions.`);
  } catch {
    await ctx.reply("That promo code already exists. Choose another code.");
  }
});

bot.command("promo_disable", async (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply("This command is available to the service owner only.");
  const code = normalizePromo(ctx.match);
  if (!code) return ctx.reply("Usage: /promo_disable CODE");
  const result = db.prepare("UPDATE promo_codes SET active=0 WHERE code=?").run(code);
  await ctx.reply(result.changes ? `Promo ${code} disabled.` : "Promo code not found.");
});

bot.command("promo", async (ctx) => {
  const result = redeemPromo(ctx.from.id, ctx.match);
  await ctx.reply(result.message);
});

function mainKeyboard() {
  const kb = new InlineKeyboard();
  if (APP_URL) kb.webApp("Open DeLo VPN", APP_URL);
  kb.row().text("Plans", "plans").text("My access", "access");
  kb.row().text("Invite friends", "referrals").text("Support", "support");
  return kb;
}

bot.command("start", async (ctx) => {
  const fresh = registerUser(ctx);
  const user = db.prepare("SELECT trial_ends_at FROM users WHERE telegram_id=?").get(String(ctx.from.id));
  const trialText = fresh ? "Your 3-day free trial has started." : "Welcome back to DeLo VPN.";
  await ctx.reply(
    `🛡️ DeLo VPN\\n\\n${trialText}\\nTrial status: ${user && user.trial_ends_at > Date.now() ? "active" : "expired"}.\\n\\nManage your access in the Mini App.`,
    { reply_markup: mainKeyboard() }
  );
});

bot.command("plans", async (ctx) => showPlans(ctx));
bot.callbackQuery("plans", async (ctx) => { await ctx.answerCallbackQuery(); await showPlans(ctx); });
async function showPlans(ctx) {
  const kb = new InlineKeyboard()
    .text("7 days · 75 ⭐", "buy_week").row()
    .text("30 days · 250 ⭐", "buy_month").row()
    .text("90 days · 650 ⭐", "buy_quarter");
  await ctx.reply("Choose a DeLo VPN plan. Prices are starter examples and can be changed by the owner.", { reply_markup: kb });
}

for (const [key, plan] of Object.entries(plans)) {
  bot.callbackQuery("buy_" + key, async (ctx) => {
    await ctx.answerCallbackQuery();
    const payload = `delo:${key}:${ctx.from.id}:${crypto.randomUUID()}`;
    db.prepare("INSERT INTO payments(telegram_id,stars,payload,created_at) VALUES(?,?,?,?)")
      .run(String(ctx.from.id), plan.stars, payload, Date.now());
    await ctx.replyWithInvoice({
      title: `DeLo VPN — ${plan.title}`,
      description: `VPN subscription for ${plan.title}`,
      payload,
      currency: "XTR",
      prices: [{ label: plan.title, amount: plan.stars }]
    });
  });
}

bot.on("pre_checkout_query", async (ctx) => ctx.answerPreCheckoutQuery(true));
bot.on("message:successful_payment", async (ctx) => {
  const p = ctx.message.successful_payment;
  const row = db.prepare("SELECT * FROM payments WHERE payload=? AND telegram_id=?").get(p.invoice_payload, String(ctx.from.id));
  if (!row || row.status === "paid") return;
  db.prepare("UPDATE payments SET status='paid',telegram_charge_id=? WHERE payload=?")
    .run(p.telegram_payment_charge_id, p.invoice_payload);
  // Paid access is recorded; actual VPN access is not issued until a VPN node/provisioner is configured.
  await ctx.reply("Payment received ⭐ Your order is recorded. VPN activation will be available after the service's VPN server is connected.");
});

bot.callbackQuery("access", async (ctx) => {
  await ctx.answerCallbackQuery();
  const u = db.prepare("SELECT trial_ends_at FROM users WHERE telegram_id=?").get(String(ctx.from.id));
  await ctx.reply(u ? (u.trial_ends_at > Date.now() ? `Your free trial is active until ${new Date(u.trial_ends_at).toLocaleString()}.` : "Your free trial has ended. Choose a plan with /plans.") : "Send /start first.");
});
bot.callbackQuery("referrals", async (ctx) => {
  await ctx.answerCallbackQuery();
  const count = db.prepare("SELECT COUNT(*) n FROM referrals WHERE inviter_id=?").get(String(ctx.from.id)).n;
  const link = `https://t.me/${(await bot.api.getMe()).username}?start=ref_${ctx.from.id}`;
  await ctx.reply(`Your referral link:\\n${link}\\nInvited users: ${count}`);
});
bot.callbackQuery("support", async (ctx) => { await ctx.answerCallbackQuery(); await ctx.reply("For support, contact the service administrator."); });

bot.on("message:web_app_data", async (ctx) => {
  let data;
  try { data = JSON.parse(ctx.message.web_app_data.data || "{}"); } catch { return ctx.reply("Invalid Mini App action."); }
  if (data.action === "plans") return showPlans(ctx);
  if (data.action === "referrals") return bot.api.sendMessage(ctx.from.id, "Use the Invite friends button in the bot menu to get your personal link.");
  if (data.action === "support") return ctx.reply("For support, contact the service administrator.");
  if (data.action === "redeem_promo") {
    const result = redeemPromo(ctx.from.id, data.code);
    return ctx.reply(result.message);
  }
});

function verifyInitData(initData) {
  if (!initData || !BOT_TOKEN) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return null;
  params.delete("hash");
  const dataCheck = [...params.entries()].sort(([a],[b]) => a.localeCompare(b)).map(([k,v]) => `${k}=${v}`).join("\n");
  const secret = crypto.createHmac("sha256", "WebAppData").update(BOT_TOKEN).digest();
  const expected = crypto.createHmac("sha256", secret).update(dataCheck).digest("hex");
  const a = Buffer.from(hash, "hex"), b = Buffer.from(expected, "hex");
  if (a.length !== b.length || !crypto.timingSafeEqual(a,b)) return null;
  const authDate = Number(params.get("auth_date") || 0);
  if (!authDate || Date.now()/1000 - authDate > 86400) return null;
  try { return JSON.parse(params.get("user") || "null"); } catch { return null; }
}

app.get("/api/me", (req,res) => {
  const user = verifyInitData(req.get("x-telegram-init-data"));
  if (!user) return res.status(401).json({ error: "Open this app from the DeLo VPN Telegram bot." });
  const record = db.prepare("SELECT trial_started_at,trial_ends_at FROM users WHERE telegram_id=?").get(String(user.id));
  if (!record) return res.status(404).json({ error: "Send /start to the bot first." });
  res.json({ firstName: user.first_name, trialActive: record.trial_ends_at > Date.now(), trialEndsAt: record.trial_ends_at });
});

app.get("/health", (_req,res) => res.json({ ok: true, service: "DeLo VPN", vpnProvisioning: process.env.VPN_PROVISIONING_ENABLED === "true" }));

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`DeLo VPN server listening on ${port}`));
bot.start();
