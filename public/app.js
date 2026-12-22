(() => {
 const tg=window.Telegram?.WebApp, notice=document.getElementById("notice");
 const dictionaries={
 en:{welcome:"Welcome to DeLo VPN",choose:"Choose your language to continue",tag:"PRIVATE",tagline:"Your privacy. Your freedom.",eyebrow:"PERSONAL VPN",hero:"Privacy, made simple.",intro:"Manage your subscription, discover plans and keep your digital life more private.",checking:"Checking your access…",loading:"Loading your secure account",connect:"VPN servers are being prepared",fine:"VPN connection is not available until infrastructure is deployed.",account:"Your account",subscription:"Subscription",servers:"Servers",locations:"Server locations",coming:"Coming soon",referrals:"Referrals",invite:"Invite friends to DeLo",link:"Get my link ↗",support:"Support",need:"Need a hand?",contact:"Contact support ↗",offer:"SPECIAL OFFER",promoTitle:"Have a promo code?",promoText:"Redeem a code to add bonus days to your DeLo account.",placeholder:"ENTER PROMO CODE",apply:"Apply",pricing:"SIMPLE PRICING",plans:"Choose your plan",week:"One-week access",month:"Monthly access",quarter:"Quarterly access",continue:"Continue in Telegram",owner:"OWNER CONSOLE",dashboard:"Admin dashboard",users:"Users",active:"Active access",orders:"Paid orders",stars:"Stars received",create:"Create promo code",days:"Days",uses:"Uses",createBtn:"Create promo",recentUsers:"Recent users",payments:"Recent payments",footer:"Privacy starts here",openTelegram:"Open through Telegram",launch:"Launch DeLo VPN from your Telegram bot.",activeStatus:"Your access is active",expired:"Your access has expired",until:"Access until ",extend:"Choose a plan to extend your access.",noSub:"No active subscription",inviteCount:" invited",enterCode:"Enter a promo code first.",promoApplied:"Promo applied.",created:"Promo code created.",disabled:"Promo disabled.",copied:"Referral link copied.",language:"Language"},
 ru:{welcome:"Добро пожаловать в DeLo VPN",choose:"Выберите язык, чтобы продолжить",tag:"ЗАЩИТА",tagline:"Твоя приватность. Твоя свобода.",eyebrow:"ЛИЧНЫЙ VPN",hero:"Приватность — это просто.",intro:"Управляйте подпиской, выбирайте тарифы и защищайте свою цифровую жизнь.",checking:"Проверяем доступ…",loading:"Загружаем ваш аккаунт",connect:"VPN-серверы готовятся",fine:"VPN-подключение станет доступно после запуска инфраструктуры.",account:"Ваш аккаунт",subscription:"Подписка",servers:"Серверы",locations:"Локации серверов",coming:"Скоро",referrals:"Рефералы",invite:"Приглашайте друзей в DeLo",link:"Моя ссылка ↗",support:"Поддержка",need:"Нужна помощь?",contact:"Связаться с поддержкой ↗",offer:"СПЕЦИАЛЬНОЕ ПРЕДЛОЖЕНИЕ",promoTitle:"Есть промокод?",promoText:"Активируйте код и получите дополнительные дни доступа.",placeholder:"ВВЕДИТЕ ПРОМОКОД",apply:"Применить",pricing:"ПРОСТЫЕ ТАРИФЫ",plans:"Выберите тариф",week:"Доступ на неделю",month:"Доступ на месяц",quarter:"Доступ на три месяца",continue:"Продолжить в Telegram",owner:"ПАНЕЛЬ ВЛАДЕЛЬЦА",dashboard:"Панель администратора",users:"Пользователи",active:"Активный доступ",orders:"Оплаченные заказы",stars:"Получено звёзд",create:"Создать промокод",days:"Дни",uses:"Использований",createBtn:"Создать промокод",recentUsers:"Последние пользователи",payments:"Последние платежи",footer:"Приватность начинается здесь",openTelegram:"Откройте через Telegram",launch:"Запустите DeLo VPN через Telegram-бота.",activeStatus:"Доступ активен",expired:"Срок доступа истёк",until:"Доступ до ",extend:"Выберите тариф, чтобы продлить доступ.",noSub:"Нет активной подписки",inviteCount:" приглашено",enterCode:"Сначала введите промокод.",promoApplied:"Промокод применён.",created:"Промокод создан.",disabled:"Промокод отключён.",copied:"Реферальная ссылка скопирована.",language:"Язык"},
 hy:{welcome:"Բարի գալուստ DeLo VPN",choose:"Շարունակելու համար ընտրեք լեզուն",tag:"ԱՆՎՏԱՆԳ",tagline:"Ձեր գաղտնիությունը։ Ձեր ազատությունը։",eyebrow:"ԱՆՁՆԱԿԱՆ VPN",hero:"Գաղտնիությունը՝ հեշտ։",intro:"Կառավարեք բաժանորդագրությունը և պաշտպանեք ձեր թվային կյանքը։",checking:"Ստուգվում է հասանելիությունը…",loading:"Բեռնվում է ձեր հաշիվը",connect:"VPN սերվերները պատրաստվում են",fine:"VPN կապը հասանելի կլինի ենթակառուցվածքի գործարկումից հետո։",account:"Ձեր հաշիվը",subscription:"Բաժանորդագրություն",servers:"Սերվերներ",locations:"Սերվերների տեղակայումը",coming:"Շուտով",referrals:"Հրավիրումներ",invite:"Հրավիրեք ընկերներին DeLo",link:"Իմ հղումը ↗",support:"Աջակցություն",need:"Օգնությո՞ւն է պետք",contact:"Կապվել աջակցության հետ ↗",offer:"ՀԱՏՈՒԿ ԱՌԱՋԱՐԿ",promoTitle:"Ունե՞ք պրոմոկոդ",promoText:"Օգտագործեք կոդը՝ լրացուցիչ օրեր ստանալու համար։",placeholder:"ՄՈՒՏՔԱԳՐԵՔ ՊՐՈՄՈԿՈԴԸ",apply:"Կիրառել",pricing:"ՊԱՐԶ ՍԱԿԱԳՆԵՐ",plans:"Ընտրեք սակագինը",week:"Մեկ շաբաթվա հասանելիություն",month:"Մեկ ամսվա հասանելիություն",quarter:"Երեք ամսվա հասանելիություն",continue:"Շարունակել Telegram-ում",owner:"ՍԵՓԱԿԱՆԱՏԻՐՈՋ ՎԱՀԱՆԱԿ",dashboard:"Ադմինի վահանակ",users:"Օգտատերեր",active:"Ակտիվ հասանելիություն",orders:"Վճարված պատվերներ",stars:"Ստացված Stars",create:"Ստեղծել պրոմոկոդ",days:"Օրեր",uses:"Օգտագործումներ",createBtn:"Ստեղծել պրոմոկոդ",recentUsers:"Վերջին օգտատերերը",payments:"Վերջին վճարումները",footer:"Գաղտնիությունը սկսվում է այստեղից",openTelegram:"Բացեք Telegram-ի միջոցով",launch:"Գործարկեք DeLo VPN-ը Telegram բոտից։",activeStatus:"Հասանելիությունն ակտիվ է",expired:"Հասանելիության ժամկետն ավարտվել է",until:"Հասանելի է մինչև ",extend:"Ընտրեք սակագին՝ երկարացնելու համար։",noSub:"Ակտիվ բաժանորդագրություն չկա",inviteCount:" հրավիրված",enterCode:"Նախ մուտքագրեք պրոմոկոդը։",promoApplied:"Պրոմոկոդը կիրառվեց։",created:"Պրոմոկոդը ստեղծվեց։",disabled:"Պրոմոկոդն անջատվեց։",copied:"Հրավերի հղումը պատճենվեց։",language:"Լեզու"}
 };
 let currentLanguage=localStorage.getItem("delo-language");
 const languageScreen=document.getElementById("language-screen"),appContent=document.getElementById("app-content");
 function applyLanguage(lang){
  currentLanguage=dictionaries[lang]?lang:"en";localStorage.setItem("delo-language",currentLanguage);
  const d=dictionaries[currentLanguage];document.documentElement.lang=currentLanguage;
  const set=(selector,value)=>{const el=document.querySelector(selector);if(el)el.textContent=value;};
  set("#language-screen h1",d.welcome);set("#language-screen p",d.choose);set(".brand-copy p",d.tagline);set(".secure","🌐 "+currentLanguage.toUpperCase());
  set(".hero .eyebrow",d.eyebrow);set(".hero h2",d.hero);set(".hero>p",d.intro);set("#status-title",d.checking);set("#status-subtitle",d.loading);set("#connect",d.connect);set(".fineprint",d.fine);set(".section-head h2",d.account);
  const tiles=document.querySelectorAll(".tile");
  if(tiles[0]){tiles[0].querySelector("h3").textContent=d.subscription;tiles[0].querySelector("button").textContent=d.plans+" ↗";}
  if(tiles[1]){tiles[1].querySelector("h3").textContent=d.servers;tiles[1].querySelector("p").textContent=d.locations;tiles[1].querySelector(".muted").textContent=d.coming;}
  if(tiles[2]){tiles[2].querySelector("h3").textContent=d.referrals;tiles[2].querySelector("p").textContent=d.invite;tiles[2].querySelector("button").textContent=d.link;}
  if(tiles[3]){tiles[3].querySelector("h3").textContent=d.support;tiles[3].querySelector("p").textContent=d.need;tiles[3].querySelector("button").textContent=d.contact;}
  const panels=document.querySelectorAll(".panel");
  if(panels[0]){panels[0].querySelector(".eyebrow").textContent=d.offer;panels[0].querySelector("h2").textContent=d.promoTitle;panels[0].querySelector("p").textContent=d.promoText;panels[0].querySelector("input").placeholder=d.placeholder;panels[0].querySelector("button").textContent=d.apply;}
  if(panels[1]){panels[1].querySelector(".eyebrow").textContent=d.pricing;panels[1].querySelector("h2").textContent=d.plans;const small=panels[1].querySelectorAll(".plan small");[d.week,d.month,d.quarter].forEach((v,i)=>{if(small[i])small[i].textContent=v;});panels[1].querySelector(".dark-button").textContent=d.continue;}
  set(".admin-title .eyebrow",d.owner);set(".admin-title h2",d.dashboard);const stats=document.querySelectorAll(".stat small");[d.users,d.active,d.orders,d.stars].forEach((v,i)=>{if(stats[i])stats[i].textContent=v;});
  const headings=document.querySelectorAll(".admin-panel h3");[d.create,d.recentUsers,d.payments].forEach((v,i)=>{if(headings[i])headings[i].textContent=v;});set("footer","DeLo VPN • "+d.footer);
 }
 function showLanguagePicker(){languageScreen.classList.remove("hidden");appContent.classList.add("hidden");}
 function enterApp(lang){applyLanguage(lang);languageScreen.classList.add("hidden");appContent.classList.remove("hidden");if(tg?.initData){fetch("/api/language",{method:"POST",headers:{"Content-Type":"application/json","x-telegram-init-data":tg.initData},body:JSON.stringify({locale:lang})}).catch(()=>{});}}
 document.querySelectorAll("[data-language]").forEach(b=>b.addEventListener("click",()=>enterApp(b.dataset.language)));
 document.getElementById("language-switch")?.addEventListener("click",showLanguagePicker);
 if(currentLanguage)enterApp(currentLanguage);else showLanguagePicker();

 if(tg){tg.ready();tg.expand();tg.setHeaderColor?.("#ffffff");tg.setBackgroundColor?.("#f5f6f8");}
 const initData=tg?.initData||"";
 const api=async(path,options={})=>{
  if(!initData)throw new Error("Open this Mini App inside Telegram.");
  const response=await fetch(path,{...options,headers:{"Content-Type":"application/json","x-telegram-init-data":initData,...(options.headers||{})}});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||"Request failed.");
  return data;
 };
 const say=(message,error=false)=>{notice.textContent=message;notice.className=error?"error":"success";};
 const fmt=(time)=>time?new Date(time).toLocaleString():"—";
 async function loadAccount(){
  if(!initData){document.getElementById("status-title").textContent=dictionaries[currentLanguage||"en"].openTelegram;document.getElementById("status-subtitle").textContent=dictionaries[currentLanguage||"en"].launch;say("Account access is available inside Telegram.",true);return;}
  try{
   const u=await api("/api/me");
   document.getElementById("user-name").textContent=u.firstName||"DeLo member";
   document.getElementById("status-title").textContent=u.accessActive?dictionaries[currentLanguage||"en"].activeStatus:dictionaries[currentLanguage||"en"].expired;
   document.getElementById("status-subtitle").textContent=u.accessActive?dictionaries[currentLanguage||"en"].until+fmt(u.accessEndsAt):dictionaries[currentLanguage||"en"].extend;
   document.getElementById("subscription-state").textContent=u.accessActive?dictionaries[currentLanguage||"en"].until+fmt(u.accessEndsAt):dictionaries[currentLanguage||"en"].noSub;
   document.getElementById("status-dot").classList.toggle("active",u.accessActive);
   document.getElementById("referral-count").textContent=u.referrals+dictionaries[currentLanguage||"en"].inviteCount;
   if(u.vpnReady===false)document.getElementById("connect").textContent="VPN servers are being prepared";
   if(String(u.id)===String(window.__unusedAdminId||"")){}
   try{await loadAdmin();}catch(_){}
  }catch(e){say(e.message,true);document.getElementById("status-title").textContent="Unable to load account";}
 }
 async function loadAdmin(){
  const overview=await api("/api/admin/overview");
  document.getElementById("admin-section").classList.remove("hidden");
  document.getElementById("stat-users").textContent=overview.users;
  document.getElementById("stat-active").textContent=overview.active;
  document.getElementById("stat-orders").textContent=overview.orders;
  document.getElementById("stat-stars").textContent=overview.stars;
  const promos=await api("/api/admin/promos");
  document.getElementById("promo-list").innerHTML=promos.length?promos.map(p=>'<div class="admin-row"><div><b>'+escapeHtml(p.code)+'</b><small>'+p.bonus_days+' days · '+p.used_count+'/'+p.max_uses+' uses · '+(p.active?'active':'disabled')+'</small></div>'+(p.active?'<button data-disable="'+escapeHtml(p.code)+'">Disable</button>':'')+'</div>').join(""):'<p class="muted">No promo codes yet.</p>';
  const users=await api("/api/admin/users");
  document.getElementById("user-list").innerHTML=users.length?users.slice(0,12).map(u=>'<div class="admin-row"><div><b>'+escapeHtml(u.first_name||u.telegram_id)+'</b><small>'+escapeHtml(u.username?'@'+u.username:u.telegram_id)+' · '+(Math.max(u.trial_ends_at,u.access_until)>Date.now()?'access active':'expired')+'</small></div><button data-user="'+escapeHtml(u.telegram_id)+'" data-block="'+(u.blocked?0:1)+'">'+(u.blocked?'Unblock':'Block')+'</button></div>').join(""):'<p class="muted">No users yet.</p>';
  const payments=await api("/api/admin/payments");
  document.getElementById("payment-list").innerHTML=payments.length?payments.slice(0,12).map(p=>'<div class="admin-row"><div><b>'+p.stars+' ⭐ · '+escapeHtml(p.plan_key)+'</b><small>'+escapeHtml(p.telegram_id)+' · '+escapeHtml(p.status)+'</small></div><small>'+fmt(p.created_at)+'</small></div>').join(""):'<p class="muted">No payments yet.</p>';
 }
 function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
 document.getElementById("redeem-promo").addEventListener("click",async()=>{
  const code=document.getElementById("promo-code").value.trim().toUpperCase();
  if(!code)return say(dictionaries[currentLanguage||"en"].enterCode,true);
  try{const r=await api("/api/redeem-promo",{method:"POST",body:JSON.stringify({code})});say(r.message||dictionaries[currentLanguage||"en"].promoApplied);document.getElementById("promo-code").value="";await loadAccount();}
  catch(e){say(e.message,true);}
 });
 document.getElementById("create-promo").addEventListener("click",async()=>{
  const code=document.getElementById("new-promo-code").value.trim().toUpperCase(),days=Number(document.getElementById("new-promo-days").value),maxUses=Number(document.getElementById("new-promo-uses").value||1);
  try{await api("/api/admin/promos",{method:"POST",body:JSON.stringify({code,days,maxUses})});say(dictionaries[currentLanguage||"en"].created);document.getElementById("new-promo-code").value="";document.getElementById("new-promo-days").value="";document.getElementById("new-promo-uses").value="";await loadAdmin();}
  catch(e){say(e.message,true);}
 });
 document.getElementById("promo-list").addEventListener("click",async e=>{
  const code=e.target.dataset.disable;if(!code)return;
  try{await api("/api/admin/promos/"+encodeURIComponent(code)+"/disable",{method:"POST",body:"{}"});say(dictionaries[currentLanguage||"en"].disabled);await loadAdmin();}catch(err){say(err.message,true);}
 });
 document.getElementById("user-list").addEventListener("click",async e=>{
  const id=e.target.dataset.user;if(!id)return;
  try{await api("/api/admin/users/"+encodeURIComponent(id)+"/block",{method:"POST",body:JSON.stringify({blocked:e.target.dataset.block==="1"})});say("User status updated.");await loadAdmin();}catch(err){say(err.message,true);}
 });
 document.getElementById("share-referral").addEventListener("click",async()=>{
  try{const r=await api("/api/referrals");if(tg?.openTelegramLink)tg.openTelegramLink("https://t.me/share/url?url="+encodeURIComponent(r.link)+"&text="+encodeURIComponent("Try DeLo VPN"));else if(navigator.clipboard){await navigator.clipboard.writeText(r.link);say(dictionaries[currentLanguage||"en"].copied);}document.getElementById("referral-count").textContent=r.count+" invited";}
  catch(e){say(e.message,true);}
 });
 document.querySelectorAll("[data-action]").forEach(b=>b.addEventListener("click",()=>{
  const action=b.dataset.action;
  if(!tg)return say("Open this Mini App inside Telegram.",true);
  if(action==="plans")tg.sendData(JSON.stringify({action:"plans"}));
  if(action==="support")tg.sendData(JSON.stringify({action:"support"}));
 }));
 loadAccount();
})();