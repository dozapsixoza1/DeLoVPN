const { neon } = require("@neondatabase/serverless");
const { Bot, InlineKeyboard, webhookCallback } = require("grammy");
const crypto = require("node:crypto");

const sql = process.env.DATABASE_URL ? neon(process.env.DATABASE_URL) : null;
const bot = process.env.BOT_TOKEN ? new Bot(process.env.BOT_TOKEN) : null;
const DAY = 86400000;
const plans = { week:{days:7,stars:75}, month:{days:30,stars:250}, quarter:{days:90,stars:650} };
const REQUIRED_CHANNEL = "@DeLovpn1";
const locales = {en:{join:"Subscribe to our channel to use DeLo VPN.",subscribe:"Subscribe to channel",check:"I subscribed — check",notYet:"Subscription not found. Subscribe and check again.",verified:"Subscription verified. Send /start to continue.",adminError:"Subscription check unavailable. Contact the owner."},ru:{join:"Чтобы пользоваться DeLo VPN, сначала подпишитесь на наш канал.",subscribe:"Подписаться на канал",check:"Я подписался — проверить",notYet:"Подписка не найдена. Подпишитесь и нажмите «Проверить» ещё раз.",verified:"Подписка подтверждена. Отправьте /start, чтобы продолжить.",adminError:"Проверка подписки недоступна. Свяжитесь с владельцем."},hy:{join:"DeLo VPN-ից օգտվելու համար նախ բաժանորդագրվեք մեր ալիքին։",subscribe:"Բաժանորդագրվել ալիքին",check:"Բաժանորդագրվել եմ — ստուգել",notYet:"Բաժանորդագրությունը չի գտնվել։ Բաժանորդագրվեք և կրկին ստուգեք։",verified:"Բաժանորդագրությունը հաստատված է։ Շարունակելու համար ուղարկեք /start։",adminError:"Բաժանորդագրության ստուգումն անհասանելի է։ Կապվեք ադմինի հետ։"}};
const localeFor = code => String(code||"").toLowerCase().startsWith("ru")?"ru":String(code||"").toLowerCase().startsWith("hy")?"hy":"en";
async function isSubscribed(id){if(!bot)return false;const m=await bot.api.getChatMember(REQUIRED_CHANNEL,id);return ["creator","administrator","member"].includes(m.status)||(m.status==="restricted"&&m.is_member===true);}
function subscriptionKeyboard(locale="en"){const t=locales[locale]||locales.en;return new InlineKeyboard().url(t.subscribe,"https://t.me/DeLovpn1").row().text(t.check,"check_subscription");}
async function askSubscription(ctx,locale="en"){const t=locales[locale]||locales.en;try{await ctx.reply(t.join,{reply_markup:subscriptionKeyboard(locale)});}catch(e){await ctx.reply(t.adminError);}}
let schemaReady;
async function dbReady() {
  if (!sql) throw new Error("DATABASE_URL is not configured");
  if (!schemaReady) schemaReady = (async()=>{
    await sql`CREATE TABLE IF NOT EXISTS users (telegram_id TEXT PRIMARY KEY, username TEXT, first_name TEXT, trial_started_at BIGINT NOT NULL, trial_ends_at BIGINT NOT NULL, access_until BIGINT NOT NULL DEFAULT 0, referred_by TEXT, first_paid_at BIGINT, blocked BOOLEAN NOT NULL DEFAULT FALSE, locale TEXT NOT NULL DEFAULT 'en', created_at BIGINT NOT NULL)`;
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS locale TEXT NOT NULL DEFAULT 'en'`;
    await sql`CREATE TABLE IF NOT EXISTS referrals (inviter_id TEXT NOT NULL, invited_id TEXT UNIQUE NOT NULL, created_at BIGINT NOT NULL, rewarded_at BIGINT)`;
    await sql`CREATE TABLE IF NOT EXISTS payments (id BIGSERIAL PRIMARY KEY, telegram_id TEXT NOT NULL, plan_key TEXT NOT NULL, stars INTEGER NOT NULL, days INTEGER NOT NULL, payload TEXT UNIQUE NOT NULL, telegram_charge_id TEXT UNIQUE, status TEXT NOT NULL DEFAULT 'pending', created_at BIGINT NOT NULL)`;
    await sql`CREATE TABLE IF NOT EXISTS promo_codes (code TEXT PRIMARY KEY, bonus_days INTEGER NOT NULL, max_uses INTEGER NOT NULL, used_count INTEGER NOT NULL DEFAULT 0, active BOOLEAN NOT NULL DEFAULT TRUE, created_by TEXT NOT NULL, created_at BIGINT NOT NULL, expires_at BIGINT)`;
    await sql`CREATE TABLE IF NOT EXISTS promo_redemptions (id BIGSERIAL PRIMARY KEY, code TEXT NOT NULL, telegram_id TEXT NOT NULL, redeemed_at BIGINT NOT NULL, UNIQUE(code,telegram_id))`;
  })();
  return schemaReady;
}
const isAdmin = id => !!process.env.ADMIN_ID && String(id)===String(process.env.ADMIN_ID);
const clean = s => String(s||"").trim().toUpperCase().replace(/[^A-Z0-9_-]/g,"").slice(0,32);
function verify(initData) {
  if(!initData||!process.env.BOT_TOKEN) return null;
  const p=new URLSearchParams(initData), hash=p.get("hash"); if(!hash)return null; p.delete("hash");
  const data=[...p.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>k+"="+v).join("\n");
  const secret=crypto.createHmac("sha256","WebAppData").update(process.env.BOT_TOKEN).digest();
  const expected=crypto.createHmac("sha256",secret).update(data).digest("hex");
  const a=Buffer.from(hash,"hex"),b=Buffer.from(expected,"hex");
  if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return null;
  const ts=Number(p.get("auth_date")||0); if(!ts||Date.now()/1000-ts>86400)return null;
  try{return JSON.parse(p.get("user")||"null")}catch{return null}
}
async function getUser(id){const rows=await sql`SELECT * FROM users WHERE telegram_id=${String(id)} LIMIT 1`;return rows[0]||null}
async function addDays(id,days){
  const u=await getUser(id);if(!u)throw new Error("User not found");
  const until=Math.max(Date.now(),Number(u.trial_ends_at),Number(u.access_until))+days*DAY;
  await sql`UPDATE users SET access_until=${until} WHERE telegram_id=${String(id)}`;return until;
}
async function redeem(id,raw,locale="en"){
  const messages={en:{invalidInput:"Enter a valid promo code.",start:"Send /start to the bot first.",blocked:"Account restricted.",invalid:"Promo code is invalid, expired or used up.",applied:n=>"Promo applied! "+n+" bonus days added.",used:"This promo code was already used or is unavailable."},ru:{invalidInput:"Введите корректный промокод.",start:"Сначала отправьте боту /start.",blocked:"Аккаунт ограничен.",invalid:"Промокод недействителен, истёк или лимит использований исчерпан.",applied:n=>"Промокод активирован! Добавлено "+n+" дн.",used:"Вы уже использовали этот промокод или он недоступен."},hy:{invalidInput:"Մուտքագրեք վավեր պրոմոկոդ։",start:"Նախ ուղարկեք բոտին /start։",blocked:"Հաշիվը սահմանափակված է։",invalid:"Պրոմոկոդը սխալ է, ժամկետանց է կամ օգտագործման սահմանաչափը լրացել է։",applied:n=>"Պրոմոկոդն ակտիվացված է։ Ավելացվել է "+n+" օր։",used:"Այս պրոմոկոդն արդեն օգտագործվել է կամ անհասանելի է։"}};
  const t=messages[locale]||messages.en;
  const code=clean(raw);if(!code)return {ok:false,message:t.invalidInput};
  const u=await getUser(id);if(!u)return {ok:false,message:t.start};
  if(u.blocked)return {ok:false,message:t.blocked};
  try{
    const rows=await sql`UPDATE promo_codes SET used_count=used_count+1 WHERE code=${code} AND active=TRUE AND used_count<max_uses AND (expires_at IS NULL OR expires_at>${Date.now()}) RETURNING bonus_days`;
    if(!rows.length)return {ok:false,message:t.invalid};
    const days=Number(rows[0].bonus_days);
    await sql`INSERT INTO promo_redemptions(code,telegram_id,redeemed_at) VALUES(${code},${String(id)},${Date.now()})`;
    const until=await addDays(id,days);
    return {ok:true,message:t.applied(days),endsAt:until};
  }catch(e){return {ok:false,message:t.used}}
}
if(bot){
 bot.use(async(ctx,next)=>{
  const data=ctx.callbackQuery?.data||"",command=ctx.message?.text||"";
  if(command.startsWith("/start")||command.startsWith("/language")||data==="check_subscription"||data.startsWith("lang_"))return next();
  if(!ctx.from)return next();
  try{if(await isSubscribed(ctx.from.id))return next();}catch(e){console.error("Channel membership check failed:",e.message);}
  let savedLocale=localeFor(ctx.from.language_code);try{await dbReady();const saved=await getUser(ctx.from.id);savedLocale=saved?.locale||savedLocale;}catch(_){}await askSubscription(ctx,savedLocale);
 });
 bot.command("language",async ctx=>{
  const kb=new InlineKeyboard().text("🇷🇺 Русский","lang_ru").row().text("🇬🇧 English","lang_en").row().text("🇦🇲 Հայերեն","lang_hy");
  await ctx.reply("Choose your language / Выберите язык / Ընտրեք լեզուն:",{reply_markup:kb});
 });
 bot.callbackQuery("show_language",async ctx=>{await ctx.answerCallbackQuery();const kb=new InlineKeyboard().text("🇷🇺 Русский","lang_ru").row().text("🇬🇧 English","lang_en").row().text("🇦🇲 Հայերեն","lang_hy");await ctx.reply("Choose your language / Выберите язык / Ընտրեք լեզուն:",{reply_markup:kb});});
 bot.callbackQuery(/^lang_(ru|en|hy)$/,async ctx=>{
  await ctx.answerCallbackQuery();
  await dbReady();const locale=ctx.match[1];await sql`UPDATE users SET locale=${locale} WHERE telegram_id=${String(ctx.from.id)}`;const labels={ru:"Язык изменён на русский.",en:"Language changed to English.",hy:"Լեզուն փոխվել է հայերենի։"};await ctx.reply(labels[locale]);
 });
 bot.callbackQuery("check_subscription",async ctx=>{
  await ctx.answerCallbackQuery();
  let ok=false;try{ok=await isSubscribed(ctx.from.id);}catch(e){console.error("Subscription check failed:",e.message);}
  const locale=localeFor(ctx.from.language_code),t=locales[locale]||locales.en;
  await ctx.reply(ok?t.verified:t.notYet,{reply_markup:ok?undefined:subscriptionKeyboard(locale)});
 });
 bot.command("start",async ctx=>{
  let subscribed=false;try{subscribed=await isSubscribed(ctx.from.id);}catch(e){console.error("Subscription check failed:",e.message);}
  if(!subscribed){let locale=localeFor(ctx.from.language_code);try{await dbReady();const saved=await getUser(ctx.from.id);locale=saved?.locale||locale;}catch(_){}return askSubscription(ctx,locale);}
  await dbReady(); const id=String(ctx.from.id),existing=await getUser(id);
  if(!existing){
   const arg=String(ctx.match||""),inv=arg.startsWith("ref_")?arg.slice(4):null;
   const inviter=inv&&inv!==id&&await getUser(inv)?inv:null,now=Date.now();
   await sql`INSERT INTO users(telegram_id,username,first_name,trial_started_at,trial_ends_at,access_until,referred_by,locale,created_at) VALUES(${id},${ctx.from.username||null},${ctx.from.first_name||""},${now},${now+3*DAY},0,${inviter},${localeFor(ctx.from.language_code)},${now})`;
   if(inviter)await sql`INSERT INTO referrals(inviter_id,invited_id,created_at) VALUES(${inviter},${id},${now}) ON CONFLICT DO NOTHING`;
  }
  const me=await bot.api.getMe();
  const locale=existing?.locale||localeFor(ctx.from.language_code);const botText={ru:{open:"🚀 Открыть DeLo VPN",plans:"💎 Тарифы",access:"🔐 Мой доступ",fresh:"Ваш пробный период на 3 дня начался.",back:"С возвращением.",prep:"VPN-серверы готовятся."},en:{open:"🚀 Open DeLo VPN",plans:"💎 Plans",access:"🔐 My access",fresh:"Your 3-day free trial has started.",back:"Welcome back.",prep:"VPN servers are being prepared."},hy:{open:"🚀 Բացել DeLo VPN",plans:"💎 Սակագներ",access:"🔐 Իմ հասանելիությունը",fresh:"Ձեր 3-օրյա փորձաշրջանը սկսվել է։",back:"Բարի վերադարձ։",prep:"VPN սերվերները պատրաստվում են։"}};const w=botText[locale]||botText.en;const kb=new InlineKeyboard().webApp(w.open,process.env.APP_URL||"https://t.me/"+me.username).row().text(w.plans,"plans").text(w.access,"access").row().text("🌐 Язык / Language","show_language");
  await ctx.replyWithPhoto("https://s.fotora.ru/521367ce0fd404ca.png",{caption:"🛡️ DeLo VPN\n\n"+(!existing?w.fresh:w.back)+"\n"+w.prep,reply_markup:kb});
 });
 bot.callbackQuery("plans",async ctx=>{await ctx.answerCallbackQuery();await dbReady();const u=await getUser(ctx.from.id),l=u?.locale||localeFor(ctx.from.language_code);const m={ru:"Продажа подписок пока закрыта: VPN-инфраструктура ещё готовится. Оплата не списывается.",en:"Subscriptions are not on sale yet. VPN infrastructure is not ready; no payment will be taken.",hy:"Բաժանորդագրությունները դեռ հասանելի չեն․ VPN ենթակառուցվածքը պատրաստվում է։ Վճար չի գանձվի։"};await ctx.reply(m[l]||m.en);});
 bot.callbackQuery("access",async ctx=>{await ctx.answerCallbackQuery();await dbReady();const u=await getUser(ctx.from.id),end=Math.max(Number(u?.trial_ends_at||0),Number(u?.access_until||0)),l=u?.locale||localeFor(ctx.from.language_code);const m={ru:end>Date.now()?"Доступ активен до ":"Пробный период или доступ завершён.",en:end>Date.now()?"Access active until ":"Trial/access expired.",hy:end>Date.now()?"Հասանելիությունն ակտիվ է մինչև ":"Փորձաշրջանը կամ հասանելիությունն ավարտվել է։"};await ctx.reply((m[l]||m.en)+(end>Date.now()?new Date(end).toLocaleString():""));});
 bot.command("promo",async ctx=>{await dbReady();const u=await getUser(ctx.from.id),r=await redeem(ctx.from.id,ctx.match,u?.locale||localeFor(ctx.from.language_code));await ctx.reply(r.message);});
 bot.command("promo_create",async ctx=>{
  if(!isAdmin(ctx.from.id))return ctx.reply("Только для владельца.");
  await dbReady();
  const owner=await getUser(ctx.from.id),locale=owner?.locale||localeFor(ctx.from.language_code);
  const parts=String(ctx.match||"").trim().split(/\s+/).filter(Boolean);
  const manual=parts.length>=3,raw=manual?parts[0]:null,days=Number(manual?parts[1]:parts[0]),uses=Number(manual?parts[2]:parts[1]);
  if(!Number.isInteger(days)||days<1||days>3650||!Number.isInteger(uses)||uses<1||uses>100000)
    return ctx.reply("Форматы:\n/promo_create CODE DAYS MAX_USES — свой код\n/promo_create DAYS MAX_USES — создать 2 кода автоматически");
  const codes=[];
  if(manual){
    const code=clean(raw);if(!code)return ctx.reply("Некорректный промокод.");
    try{await sql`INSERT INTO promo_codes(code,bonus_days,max_uses,created_by,created_at) VALUES(${code},${days},${uses},${String(ctx.from.id)},${Date.now()})`;codes.push(code);}
    catch{return ctx.reply("Такой промокод уже существует.");}
  }else{
    for(let i=0;i<2;i++){
      let created=null;
      for(let attempt=0;attempt<5&&!created;attempt++){
        const candidate="DELO-"+crypto.randomBytes(3).toString("hex").toUpperCase();
        const rows=await sql`INSERT INTO promo_codes(code,bonus_days,max_uses,created_by,created_at) VALUES(${candidate},${days},${uses},${String(ctx.from.id)},${Date.now()}) ON CONFLICT(code) DO NOTHING RETURNING code`;
        if(rows.length)created=candidate;
      }
      if(!created)return ctx.reply("Не удалось сгенерировать уникальный код. Попробуй ещё раз.");
      codes.push(created);
    }
  }
  const labels={ru:"🎁 Промокоды DeLo VPN",en:"🎁 DeLo VPN promo codes",hy:"🎁 DeLo VPN պրոմոկոդեր"};
  const message=(labels[locale]||labels.en)+"\n\n"+codes.map(code=>"🔑 "+code).join("\n")+"\n\n⏳ Бонус: "+days+" дн.\n👥 Лимит: "+uses+" активаций\n\nАктивировать: /promo CODE";
  let published=false;try{await bot.api.sendMessage("@DeLovpn1",message);published=true;}catch(e){console.error("Promo channel publication failed:",e.message);}
  await ctx.reply("Создано: "+codes.join(", ")+".\n"+(published?"Опубликовано в @DeLovpn1.":"Промокоды созданы, но публикация не удалась. Проверь, что бот — администратор @DeLovpn1 с правом отправки сообщений."));
});
bot.command("promo_disable",async ctx=>{if(!isAdmin(ctx.from.id))return ctx.reply("Owner only.");await dbReady();const code=clean(ctx.match);const r=await sql`UPDATE promo_codes SET active=FALSE WHERE code=${code}`;await ctx.reply("Promo disabled if it existed.");});
 bot.command("admin",async ctx=>{if(!isAdmin(ctx.from.id))return ctx.reply("Owner only.");await dbReady();const u=await sql`SELECT COUNT(*)::int AS n FROM users`;const p=await sql`SELECT COUNT(*)::int AS n,COALESCE(SUM(stars),0)::int AS stars FROM payments WHERE status='paid'`;await ctx.reply("DeLo VPN admin\nUsers: "+u[0].n+"\nPaid orders: "+p[0].n+"\nStars: "+p[0].stars);});
}
const webhook = bot ? webhookCallback(bot,"http",{secretToken:process.env.WEBHOOK_SECRET}) : null;
async function api(req,res){
 await dbReady();
 if(req.method==="GET"&&req.url==="/api/health")return res.status(200).json({ok:true,service:"DeLo VPN",vpnProvisioning:false});
 const user=verify(req.headers["x-telegram-init-data"]);
 if(!user)return res.status(401).json({error:"Open DeLo VPN from Telegram."});
 try{if(!(await isSubscribed(user.id)))return res.status(403).json({error:"Subscribe to @DeLovpn1 to use DeLo VPN.",subscriptionRequired:true,channel:"https://t.me/DeLovpn1"});}
 catch(e){console.error("Mini App channel check failed:",e.message);return res.status(503).json({error:"Subscription check unavailable. Contact the owner."});}
 const u=await getUser(user.id);if(!u)return res.status(404).json({error:"Send /start to the bot first."});if(u.blocked)return res.status(403).json({error:"Account restricted."});
 const path=req.url.split("?")[0];
 if(req.method==="POST"&&path==="/api/language"){const locale=req.body?.locale;if(!["ru","en","hy"].includes(locale))return res.status(400).json({error:"Unsupported language."});await sql`UPDATE users SET locale=${locale} WHERE telegram_id=${String(user.id)}`;return res.json({ok:true,locale});}
 if(req.method==="GET"&&path==="/api/me"){
  const refs=await sql`SELECT COUNT(*)::int AS n FROM referrals WHERE inviter_id=${String(user.id)}`;
  const end=Math.max(Number(u.trial_ends_at),Number(u.access_until));
  return res.json({id:user.id,firstName:user.first_name,username:user.username||null,trialEndsAt:Number(u.trial_ends_at),accessUntil:Number(u.access_until),accessActive:end>Date.now(),accessEndsAt:end,referrals:refs[0].n,vpnReady:false,plans});
 }
 if(req.method==="POST"&&path==="/api/redeem-promo"){const r=await redeem(user.id,req.body?.code,u.locale||"en");return res.status(r.ok?200:400).json(r);}
 if(req.method==="GET"&&path==="/api/referrals"){
  const me=await bot.api.getMe(),r=await sql`SELECT COUNT(*)::int AS n FROM referrals WHERE inviter_id=${String(user.id)}`;
  return res.json({link:"https://t.me/"+me.username+"?start=ref_"+user.id,count:r[0].n});
 }
 if(!isAdmin(user.id))return res.status(403).json({error:"Owner only."});
 if(req.method==="GET"&&path==="/api/admin/overview"){
  const a=await sql`SELECT COUNT(*)::int AS users,COUNT(*) FILTER(WHERE GREATEST(trial_ends_at,access_until)>${Date.now()} AND blocked=FALSE)::int AS active FROM users`;
  const p=await sql`SELECT COUNT(*) FILTER(WHERE status='paid')::int AS orders,COALESCE(SUM(stars) FILTER(WHERE status='paid'),0)::int AS stars FROM payments`;
  const c=await sql`SELECT COUNT(*)::int AS n FROM promo_codes`;return res.json({users:a[0].users,active:a[0].active,orders:p[0].orders,stars:p[0].stars,promoCount:c[0].n});
 }
 if(req.method==="GET"&&path==="/api/admin/promos")return res.json(await sql`SELECT code,bonus_days,max_uses,used_count,active,expires_at FROM promo_codes ORDER BY created_at DESC LIMIT 100`);
 if(req.method==="POST"&&path==="/api/admin/promos"){
  const code=clean(req.body?.code),days=Number(req.body?.days),uses=Number(req.body?.maxUses||1);
  if(!code||!Number.isInteger(days)||days<1||!Number.isInteger(uses)||uses<1)return res.status(400).json({error:"Check code, days and usage limit."});
  try{await sql`INSERT INTO promo_codes(code,bonus_days,max_uses,created_by,created_at) VALUES(${code},${days},${uses},${String(user.id)},${Date.now()})`;return res.json({ok:true});}catch{return res.status(409).json({error:"Promo code already exists."});}
 }
 if(req.method==="POST"&&path.startsWith("/api/admin/promos/")&&path.endsWith("/disable")){
  const code=clean(decodeURIComponent(path.split("/")[4]));await sql`UPDATE promo_codes SET active=FALSE WHERE code=${code}`;return res.json({ok:true});
 }
 if(req.method==="GET"&&path==="/api/admin/users")return res.json(await sql`SELECT telegram_id,username,first_name,trial_ends_at,access_until,blocked,created_at FROM users ORDER BY created_at DESC LIMIT 100`);
 if(req.method==="POST"&&path.startsWith("/api/admin/users/")&&path.endsWith("/block")){
  const id=path.split("/")[4];if(id===String(user.id))return res.status(400).json({error:"Cannot block owner."});
  await sql`UPDATE users SET blocked=${!!req.body?.blocked} WHERE telegram_id=${id}`;return res.json({ok:true});
 }
 if(req.method==="GET"&&path==="/api/admin/payments")return res.json(await sql`SELECT id,telegram_id,plan_key,stars,days,status,created_at FROM payments ORDER BY created_at DESC LIMIT 100`);
 return res.status(404).json({error:"Not found"});
}
module.exports = async (req,res)=>{
 try{
  if(req.url.startsWith("/api/setup-webhook")){
   if(!bot)return res.status(500).json({error:"BOT_TOKEN missing"});
   if(!process.env.WEBHOOK_SECRET)return res.status(500).json({error:"WEBHOOK_SECRET missing"});
   const base=(process.env.APP_URL||"").replace(/\/$/,"");
   if(!base)return res.status(400).json({error:"Set APP_URL first"});
   const target=base+"/api/telegram";
   const current=await bot.api.getWebhookInfo();
   if(current.url===target)return res.status(200).json({ok:true,alreadyConfigured:true,webhook:target});
   if(current.url)return res.status(409).json({ok:false,error:"A different webhook is already configured. It was not changed."});
   await bot.api.setWebhook(target,{secret_token:process.env.WEBHOOK_SECRET,allowed_updates:bot.allowedUpdates});
   return res.status(200).json({ok:true,webhook:target});
  }
  if(req.url.startsWith("/api/telegram")){if(!webhook)return res.status(500).send("BOT_TOKEN missing");return await webhook(req,res);}
  if(req.url.startsWith("/api/")){if(req.method==="GET"&&req.url.split("?")[0]==="/api/health")return res.status(200).json({ok:true,service:"DeLo VPN",vpnProvisioning:false});return await api(req,res);}
  return res.status(404).send("Not found");
 }catch(e){console.error("DeLo VPN function error",e);return res.status(500).json({error:"Service temporarily unavailable."});}
};
