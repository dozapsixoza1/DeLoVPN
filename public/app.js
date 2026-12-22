(() => {
 const tg=window.Telegram?.WebApp, notice=document.getElementById("notice");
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
  if(!initData){document.getElementById("status-title").textContent="Open through Telegram";document.getElementById("status-subtitle").textContent="Launch DeLo VPN from your Telegram bot.";say("Account access is available inside Telegram.",true);return;}
  try{
   const u=await api("/api/me");
   document.getElementById("user-name").textContent=u.firstName||"DeLo member";
   document.getElementById("status-title").textContent=u.accessActive?"Your access is active":"Your access has expired";
   document.getElementById("status-subtitle").textContent=u.accessActive?"Access until "+fmt(u.accessEndsAt):"Choose a plan to extend your access.";
   document.getElementById("subscription-state").textContent=u.accessActive?"Active until "+fmt(u.accessEndsAt):"No active subscription";
   document.getElementById("status-dot").classList.toggle("active",u.accessActive);
   document.getElementById("referral-count").textContent=u.referrals+" invited";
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
  if(!code)return say("Enter a promo code first.",true);
  try{const r=await api("/api/redeem-promo",{method:"POST",body:JSON.stringify({code})});say(r.message||"Promo applied.");document.getElementById("promo-code").value="";await loadAccount();}
  catch(e){say(e.message,true);}
 });
 document.getElementById("create-promo").addEventListener("click",async()=>{
  const code=document.getElementById("new-promo-code").value.trim().toUpperCase(),days=Number(document.getElementById("new-promo-days").value),maxUses=Number(document.getElementById("new-promo-uses").value||1);
  try{await api("/api/admin/promos",{method:"POST",body:JSON.stringify({code,days,maxUses})});say("Promo code created.");document.getElementById("new-promo-code").value="";document.getElementById("new-promo-days").value="";document.getElementById("new-promo-uses").value="";await loadAdmin();}
  catch(e){say(e.message,true);}
 });
 document.getElementById("promo-list").addEventListener("click",async e=>{
  const code=e.target.dataset.disable;if(!code)return;
  try{await api("/api/admin/promos/"+encodeURIComponent(code)+"/disable",{method:"POST",body:"{}"});say("Promo disabled.");await loadAdmin();}catch(err){say(err.message,true);}
 });
 document.getElementById("user-list").addEventListener("click",async e=>{
  const id=e.target.dataset.user;if(!id)return;
  try{await api("/api/admin/users/"+encodeURIComponent(id)+"/block",{method:"POST",body:JSON.stringify({blocked:e.target.dataset.block==="1"})});say("User status updated.");await loadAdmin();}catch(err){say(err.message,true);}
 });
 document.getElementById("share-referral").addEventListener("click",async()=>{
  try{const r=await api("/api/referrals");if(tg?.openTelegramLink)tg.openTelegramLink("https://t.me/share/url?url="+encodeURIComponent(r.link)+"&text="+encodeURIComponent("Try DeLo VPN"));else if(navigator.clipboard){await navigator.clipboard.writeText(r.link);say("Referral link copied.");}document.getElementById("referral-count").textContent=r.count+" invited";}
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