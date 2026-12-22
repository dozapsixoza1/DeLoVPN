require("dotenv").config();
const express = require("express");
const { Bot, InlineKeyboard } = require("grammy");
const Database = require("better-sqlite3");
const crypto = require("crypto");
const path = require("path");

const { BOT_TOKEN, APP_URL, ADMIN_ID, SUPPORT_USERNAME } = process.env;
if (!BOT_TOKEN) throw new Error("BOT_TOKEN is required. Copy .env.example to .env.");
const app = express();
const bot = new Bot(BOT_TOKEN);
const db = new Database(process.env.DB_PATH || "delo-vpn.sqlite");
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
app.use(express.json({ limit: "32kb" }));
app.use(express.static(path.join(__dirname, "public")));

const DAY = 86400000;
const TRIAL_DAYS = 3;
const plans = {
  week: { title: "7 days", days: 7, stars: 75 },
  month: { title: "30 days", days: 30, stars: 250 },
  quarter: { title: "90 days", days: 90, stars: 650 }
};

db.exec('CREATE TABLE IF NOT EXISTS users (telegram_id TEXT PRIMARY KEY, username TEXT, first_name TEXT, trial_started_at INTEGER NOT NULL, trial_ends_at INTEGER NOT NULL, access_until INTEGER NOT NULL DEFAULT 0, referred_by TEXT, created_at INTEGER NOT NULL, blocked INTEGER NOT NULL DEFAULT 0);' +
'CREATE TABLE IF NOT EXISTS referrals (inviter_id TEXT NOT NULL, invited_id TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL, rewarded_at INTEGER);' +
'CREATE TABLE IF NOT EXISTS payments (id INTEGER PRIMARY KEY AUTOINCREMENT, telegram_id TEXT NOT NULL, plan_key TEXT NOT NULL, stars INTEGER NOT NULL, days INTEGER NOT NULL, payload TEXT NOT NULL UNIQUE, telegram_charge_id TEXT UNIQUE, status TEXT NOT NULL DEFAULT "pending", created_at INTEGER NOT NULL);' +
'CREATE TABLE IF NOT EXISTS promo_codes (code TEXT PRIMARY KEY, bonus_days INTEGER NOT NULL CHECK(bonus_days > 0), max_uses INTEGER NOT NULL CHECK(max_uses > 0), used_count INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1, created_by TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER);' +
'CREATE TABLE IF NOT EXISTS promo_redemptions (id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL, telegram_id TEXT NOT NULL, redeemed_at INTEGER NOT NULL, UNIQUE(code,telegram_id));' +
'CREATE TABLE IF NOT EXISTS vpn_nodes (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, country TEXT NOT NULL, region TEXT NOT NULL, status TEXT NOT NULL DEFAULT "planned", created_at INTEGER NOT NULL);');
try { db.exec("ALTER TABLE users ADD COLUMN access_until INTEGER NOT NULL DEFAULT 0"); } catch (_) {}
try { db.exec("ALTER TABLE users ADD COLUMN blocked INTEGER NOT NULL DEFAULT 0"); } catch (_) {}
try { db.exec("ALTER TABLE users ADD COLUMN first_paid_at INTEGER"); } catch (_) {}
try { db.exec("ALTER TABLE referrals ADD COLUMN rewarded_at INTEGER"); } catch (_) {}
try { db.exec("ALTER TABLE promo_codes ADD COLUMN expires_at INTEGER"); } catch (_) {}

function isAdmin(id) { return !!ADMIN_ID && String(id) === String(ADMIN_ID); }
function normalizeCode(v) { return String(v || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 32); }
function userRecord(id) { return db.prepare("SELECT * FROM users WHERE telegram_id=?").get(String(id)); }
function hasAccess(u) { return !!u && !u.blocked && Math.max(u.trial_ends_at || 0, u.access_until || 0) > Date.now(); }
function extendAccess(id, days) {
  const u = userRecord(id);
  if (!u) throw new Error("User not found");
  const until = Math.max(Date.now(), u.trial_ends_at || 0, u.access_until || 0) + days * DAY;
  db.prepare("UPDATE users SET access_until=? WHERE telegram_id=?").run(until, String(id));
  return until;
}
function registerUser(ctx) {
  const id = String(ctx.from.id);
  if (userRecord(id)) return false;
  const raw = String(ctx.match || "");
  const inviter = raw.startsWith("ref_") ? raw.slice(4) : "";
  const validInviter = inviter && inviter !== id && userRecord(inviter) ? inviter : null;
  const now = Date.now();
  db.prepare("INSERT INTO users(telegram_id,username,first_name,trial_started_at,trial_ends_at,access_until,referred_by,created_at) VALUES(?,?,?,?,?,0,?,?)")
    .run(id, ctx.from.username || null, ctx.from.first_name || "", now, now + TRIAL_DAYS * DAY, validInviter, now);
  if (validInviter) db.prepare("INSERT OR IGNORE INTO referrals(inviter_id,invited_id,created_at) VALUES(?,?,?)").run(validInviter,id,now);
  return true;
}
function redeemPromo(id, raw) {
  const code = normalizeCode(raw);
  if (!code) return { ok:false, message:"Enter a valid promo code." };
  const u = userRecord(id);
  if (!u) return { ok:false, message:"Start the bot before redeeming a code." };
  if (u.blocked) return { ok:false, message:"Your account is restricted. Contact support." };
  const p = db.prepare("SELECT * FROM promo_codes WHERE code=? AND active=1").get(code);
  if (!p || (p.expires_at && p.expires_at < Date.now())) return { ok:false, message:"This promo code is invalid or expired." };
  if (p.used_count >= p.max_uses) return { ok:false, message:"This promo code has reached its limit." };
  if (db.prepare("SELECT 1 FROM promo_redemptions WHERE code=? AND telegram_id=?").get(code,String(id))) return { ok:false, message:"You have already used this code." };
  try {
    const end = db.transaction(() => {
      const fresh = db.prepare("SELECT * FROM promo_codes WHERE code=? AND active=1").get(code);
      if (!fresh || fresh.used_count >= fresh.max_uses || (fresh.expires_at && fresh.expires_at < Date.now())) throw new Error("PROMO_UNAVAILABLE");
      db.prepare("INSERT INTO promo_redemptions(code,telegram_id,redeemed_at) VALUES(?,?,?)").run(code,String(id),Date.now());
      const until = extendAccess(id,fresh.bonus_days);
      db.prepare("UPDATE promo_codes SET used_count=used_count+1 WHERE code=?").run(code);
      return until;
    })();
    return {ok:true,message:"Promo applied! "+p.bonus_days+" bonus days added.",endsAt:end};
  } catch (e) {
    if (e.message === "PROMO_UNAVAILABLE" || String(e.code || "").includes("CONSTRAINT")) return {ok:false,message:"This promo code is no longer available or was already used."};
    throw e;
  }
}
function verifyInitData(initData) {
  if (!initData) return null;
  const params = new URLSearchParams(initData), hash = params.get("hash");
  if (!hash) return null;
  params.delete("hash");
  const check = [...params.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>k+"="+v).join("\n");
  const secret = crypto.createHmac("sha256","WebAppData").update(BOT_TOKEN).digest();
  const expected = crypto.createHmac("sha256",secret).update(check).digest("hex");
  const a=Buffer.from(hash,"hex"), b=Buffer.from(expected,"hex");
  if (a.length!==b.length || !crypto.timingSafeEqual(a,b)) return null;
  const authDate=Number(params.get("auth_date")||0);
  if (!authDate || Date.now()/1000-authDate>86400 || authDate>Date.now()/1000+60) return null;
  try { return JSON.parse(params.get("user")||"null"); } catch (_) { return null; }
}
function auth(req,res,next) {
  const user=verifyInitData(req.get("x-telegram-init-data"));
  if (!user) return res.status(401).json({error:"Open DeLo VPN from the Telegram bot."});
  const record=userRecord(user.id);
  if (!record) return res.status(404).json({error:"Send /start to the bot first."});
  if (record.blocked) return res.status(403).json({error:"Account restricted."});
  req.tgUser=user; req.dbUser=record; next();
}
function owner(req,res) { return isAdmin(req.tgUser.id); }
function mainKeyboard() {
  const kb=new InlineKeyboard();
  if (APP_URL) kb.webApp("Open DeLo VPN",APP_URL);
  kb.row().text("Plans","plans").text("My access","access");
  kb.row().text("Invite friends","referrals").text("Support","support");
  return kb;
}
async function showPlans(ctx) {
  const kb=new InlineKeyboard().text("7 days · 75 ⭐","buy_week").row().text("30 days · 250 ⭐","buy_month").row().text("90 days · 650 ⭐","buy_quarter");
  await ctx.reply("Choose your DeLo VPN subscription:",{reply_markup:kb});
}

bot.command("start",async ctx=>{
  const fresh=registerUser(ctx),u=userRecord(ctx.from.id);
  await ctx.reply("🛡️ DeLo VPN\n\n"+(fresh?"Your 3-day free trial has started.":"Welcome back.")+"\nAccess: "+(hasAccess(u)?"active":"expired")+".\n\nOpen the Mini App to manage your account.",{reply_markup:mainKeyboard()});
});
bot.command("plans",showPlans);
bot.command("paysupport",ctx=>ctx.reply("For payment help, contact "+(SUPPORT_USERNAME?"@"+SUPPORT_USERNAME.replace(/^@/,""):"the service owner")+"."));
bot.callbackQuery("plans",async ctx=>{await ctx.answerCallbackQuery();await showPlans(ctx);});
bot.callbackQuery("access",async ctx=>{
  await ctx.answerCallbackQuery(); const u=userRecord(ctx.from.id),end=Math.max(u?.trial_ends_at||0,u?.access_until||0);
  await ctx.reply(end>Date.now()?"Your access is active until "+new Date(end).toLocaleString()+".":"Your access has expired. Use /plans to subscribe.");
});
bot.callbackQuery("referrals",async ctx=>{
  await ctx.answerCallbackQuery(); const count=db.prepare("SELECT COUNT(*) n FROM referrals WHERE inviter_id=?").get(String(ctx.from.id)).n;
  const me=await bot.api.getMe(); await ctx.reply("Your referral link:\nhttps://t.me/"+me.username+"?start=ref_"+ctx.from.id+"\nInvited: "+count);
});
bot.callbackQuery("support",async ctx=>{await ctx.answerCallbackQuery();await ctx.reply("Support: "+(SUPPORT_USERNAME?"@"+SUPPORT_USERNAME.replace(/^@/,""):"contact the service owner"));});
for (const [key,p] of Object.entries(plans)) bot.callbackQuery("buy_"+key,async ctx=>{
  await ctx.answerCallbackQuery();
  if (process.env.VPN_PROVISIONING_ENABLED !== "true") return ctx.reply("DeLo VPN subscriptions are not on sale yet. The VPN network is still being prepared. No payment has been taken.");
  const payload="delo:"+key+":"+ctx.from.id+":"+crypto.randomUUID();
  db.prepare("INSERT INTO payments(telegram_id,plan_key,stars,days,payload,created_at) VALUES(?,?,?,?,?,?)").run(String(ctx.from.id),key,p.stars,p.days,payload,Date.now());
  await ctx.replyWithInvoice({title:"DeLo VPN — "+p.title,description:"VPN subscription for "+p.title,payload,currency:"XTR",prices:[{label:p.title,amount:p.stars}]});
});
bot.on("pre_checkout_query",async ctx=>{
  const q=ctx.preCheckoutQuery,p=db.prepare("SELECT * FROM payments WHERE payload=? AND telegram_id=? AND status='pending'").get(q.invoice_payload,String(ctx.from.id));
  if(!p||p.stars!==q.total_amount||q.currency!=="XTR") return ctx.answerPreCheckoutQuery(false,"This invoice is invalid or expired.");
  return ctx.answerPreCheckoutQuery(true);
});
bot.on("message:successful_payment",async ctx=>{
  const pay=ctx.message.successful_payment,p=db.prepare("SELECT * FROM payments WHERE payload=? AND telegram_id=?").get(pay.invoice_payload,String(ctx.from.id));
  if(!p||p.status==="paid"||p.stars!==pay.total_amount||pay.currency!=="XTR") return;
  const result=db.transaction(()=>{
    db.prepare("UPDATE payments SET status='paid',telegram_charge_id=? WHERE payload=?").run(pay.telegram_payment_charge_id,pay.invoice_payload);
    const end=extendAccess(ctx.from.id,p.days);
    const current=userRecord(ctx.from.id);
    if(!current.first_paid_at){
      db.prepare("UPDATE users SET first_paid_at=? WHERE telegram_id=?").run(Date.now(),String(ctx.from.id));
      const referral=db.prepare("SELECT inviter_id,rewarded_at FROM referrals WHERE invited_id=?").get(String(ctx.from.id));
      if(referral && !referral.rewarded_at){
        extendAccess(referral.inviter_id,3);
        db.prepare("UPDATE referrals SET rewarded_at=? WHERE invited_id=?").run(Date.now(),String(ctx.from.id));
        return {end,rewarded:true,inviter:referral.inviter_id};
      }
    }
    return {end,rewarded:false};
  })();
  if(result.rewarded) await bot.api.sendMessage(Number(result.inviter),"🎉 Your friend made their first DeLo VPN purchase. You received 3 bonus days!");
  await ctx.reply("Payment received: "+p.stars+" ⭐\nSubscription recorded until "+new Date(result.end).toLocaleString()+".\nVPN server activation is pending infrastructure setup.");
});
bot.on("message:web_app_data",async ctx=>{
  let d;try{d=JSON.parse(ctx.message.web_app_data.data||"{}");}catch(_){return ctx.reply("Invalid action.");}
  if(d.action==="plans") return showPlans(ctx);
  if(d.action==="support") return ctx.reply("Support: "+(SUPPORT_USERNAME?"@"+SUPPORT_USERNAME.replace(/^@/,""):"contact the service owner"));
  if(d.action==="redeem_promo") return ctx.reply(redeemPromo(ctx.from.id,d.code).message);
});
bot.command("promo_create",async ctx=>{
  if(!isAdmin(ctx.from.id))return ctx.reply("Owner only.");
  const parts=String(ctx.match||"").trim().split(/\s+/).filter(Boolean),manual=parts.length>=3;
  const raw=manual?parts[0]:null,days=Number(manual?parts[1]:parts[0]),uses=Number(manual?parts[2]:parts[1]);
  if(!Number.isInteger(days)||days<1||days>3650||!Number.isInteger(uses)||uses<1||uses>100000)
    return ctx.reply("Formats:\n/promo_create CODE DAYS MAX_USES — custom code\n/promo_create DAYS MAX_USES — generate 2 codes");
  const codes=[];
  if(manual){
    const code=normalizeCode(raw);if(!code)return ctx.reply("Invalid promo code.");
    try{db.prepare("INSERT INTO promo_codes(code,bonus_days,max_uses,created_by,created_at) VALUES(?,?,?,?,?)").run(code,days,uses,String(ctx.from.id),Date.now());codes.push(code);}
    catch(_){return ctx.reply("That code already exists.");}
  }else{
    for(let i=0;i<2;i++){
      let created=null;
      for(let attempt=0;attempt<5&&!created;attempt++){
        const candidate="DELO-"+crypto.randomBytes(3).toString("hex").toUpperCase();
        try{db.prepare("INSERT INTO promo_codes(code,bonus_days,max_uses,created_by,created_at) VALUES(?,?,?,?,?)").run(candidate,days,uses,String(ctx.from.id),Date.now());created=candidate;}catch(_){}
      }
      if(!created)return ctx.reply("Could not generate a unique code. Try again.");
      codes.push(created);
    }
  }
  const message="🎁 DeLo VPN promo codes\n\n"+codes.map(code=>"🔑 "+code).join("\n")+"\n\n⏳ Bonus: "+days+" days\n👥 Limit: "+uses+" activations\n\nRedeem: /promo CODE";
  let published=false;try{await bot.api.sendMessage("@DeLovpn1",message);published=true;}catch(e){console.error("Promo channel publication failed:",e.message);}
  await ctx.reply("Created: "+codes.join(", ")+".\n"+(published?"Published in @DeLovpn1.":"Codes created, but channel publishing failed. Make the bot an admin with permission to post messages."));
});
bot.command("promo_disable",async ctx=>{
  if(!isAdmin(ctx.from.id)) return ctx.reply("Owner only.");
  const code=normalizeCode(ctx.match);if(!code)return ctx.reply("Usage: /promo_disable CODE");
  const r=db.prepare("UPDATE promo_codes SET active=0 WHERE code=?").run(code);await ctx.reply(r.changes?"Disabled "+code+".":"Code not found.");
});
bot.command("promo",async ctx=>ctx.reply(redeemPromo(ctx.from.id,ctx.match).message));
bot.command("admin",async ctx=>{
  if(!isAdmin(ctx.from.id)) return ctx.reply("Owner only.");
  const users=db.prepare("SELECT COUNT(*) n FROM users").get().n,orders=db.prepare("SELECT COUNT(*) n FROM payments WHERE status='paid'").get().n,stars=db.prepare("SELECT COALESCE(SUM(stars),0) n FROM payments WHERE status='paid'").get().n;
  await ctx.reply("DeLo VPN admin\nUsers: "+users+"\nPaid orders: "+orders+"\nStars received: "+stars+"\nOpen Mini App for the admin dashboard.");
});
bot.command("refund",async ctx=>{
  if(!isAdmin(ctx.from.id)) return ctx.reply("Owner only.");
  const charge=String(ctx.match||"").trim(),p=db.prepare("SELECT * FROM payments WHERE telegram_charge_id=? AND status='paid'").get(charge);
  if(!p)return ctx.reply("Paid payment not found. Usage: /refund TELEGRAM_PAYMENT_CHARGE_ID");
  try{await bot.api.refundStarPayment(Number(p.telegram_id),charge);db.prepare("UPDATE payments SET status='refunded' WHERE telegram_charge_id=?").run(charge);await ctx.reply("Stars refunded. Review subscription access separately.");}
  catch(e){await ctx.reply("Refund failed: "+String(e.description||e.message||"Telegram API error"));}
});

app.get("/health",(_req,res)=>res.json({ok:true,service:"DeLo VPN",vpnProvisioning:false,mode:"MVP"}));
app.use("/api",auth);
app.get("/api/me",(req,res)=>{
  const u=userRecord(req.tgUser.id),end=Math.max(u.trial_ends_at,u.access_until),referrals=db.prepare("SELECT COUNT(*) n FROM referrals WHERE inviter_id=?").get(String(req.tgUser.id)).n;
  res.json({id:req.tgUser.id,firstName:req.tgUser.first_name,username:req.tgUser.username||null,trialEndsAt:u.trial_ends_at,accessUntil:u.access_until,accessActive:hasAccess(u),accessEndsAt:end,referrals,vpnReady:false,plans});
});
app.post("/api/redeem-promo",(req,res)=>{const r=redeemPromo(req.tgUser.id,req.body?.code);res.status(r.ok?200:400).json(r);});
app.get("/api/referrals",async(req,res)=>{
  const me=await bot.api.getMe(),count=db.prepare("SELECT COUNT(*) n FROM referrals WHERE inviter_id=?").get(String(req.tgUser.id)).n;
  res.json({link:"https://t.me/"+me.username+"?start=ref_"+req.tgUser.id,count});
});
app.get("/api/admin/overview",(req,res)=>{
  if(!owner(req))return res.status(403).json({error:"Owner only."});
  const users=db.prepare("SELECT COUNT(*) n FROM users").get().n,active=db.prepare("SELECT COUNT(*) n FROM users WHERE MAX(trial_ends_at,access_until)>? AND blocked=0").get(Date.now()).n;
  const orders=db.prepare("SELECT COUNT(*) n FROM payments WHERE status='paid'").get().n,stars=db.prepare("SELECT COALESCE(SUM(stars),0) n FROM payments WHERE status='paid'").get().n,promoCount=db.prepare("SELECT COUNT(*) n FROM promo_codes").get().n;
  res.json({users,active,orders,stars,promoCount});
});
app.get("/api/admin/promos",(req,res)=>{if(!owner(req))return res.status(403).json({error:"Owner only."});res.json(db.prepare("SELECT code,bonus_days,max_uses,used_count,active,expires_at FROM promo_codes ORDER BY created_at DESC LIMIT 100").all());});
app.post("/api/admin/promos",(req,res)=>{
  if(!owner(req))return res.status(403).json({error:"Owner only."});
  const code=normalizeCode(req.body?.code),days=Number(req.body?.days),uses=Number(req.body?.maxUses||1);
  if(!code||!Number.isInteger(days)||days<1||days>3650||!Number.isInteger(uses)||uses<1||uses>100000)return res.status(400).json({error:"Check code, bonus days and usage limit."});
  try{db.prepare("INSERT INTO promo_codes(code,bonus_days,max_uses,created_by,created_at) VALUES(?,?,?,?,?)").run(code,days,uses,String(req.tgUser.id),Date.now());res.json({ok:true});}catch(_){res.status(409).json({error:"Promo code already exists."});}
});
app.post("/api/admin/promos/:code/disable",(req,res)=>{if(!owner(req))return res.status(403).json({error:"Owner only."});const r=db.prepare("UPDATE promo_codes SET active=0 WHERE code=?").run(normalizeCode(req.params.code));res.json({ok:!!r.changes});});
app.get("/api/admin/users",(req,res)=>{if(!owner(req))return res.status(403).json({error:"Owner only."});res.json(db.prepare("SELECT telegram_id,username,first_name,trial_ends_at,access_until,blocked,created_at FROM users ORDER BY created_at DESC LIMIT 100").all());});
app.post("/api/admin/users/:id/block",(req,res)=>{if(!owner(req))return res.status(403).json({error:"Owner only."});const id=String(req.params.id);if(id===String(req.tgUser.id))return res.status(400).json({error:"You cannot block the owner."});const r=db.prepare("UPDATE users SET blocked=? WHERE telegram_id=?").run(req.body?.blocked?1:0,id);res.json({ok:!!r.changes});});
app.get("/api/admin/payments",(req,res)=>{if(!owner(req))return res.status(403).json({error:"Owner only."});res.json(db.prepare("SELECT id,telegram_id,plan_key,stars,days,status,created_at FROM payments ORDER BY created_at DESC LIMIT 100").all());});

const port=Number(process.env.PORT||3000);
app.listen(port,()=>console.log("DeLo VPN API listening on "+port));
bot.start();
