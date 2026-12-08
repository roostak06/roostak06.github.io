(() => {
  "use strict";
  const SUPABASE_URL = "https://livlnryfpbsmsnzixxqy.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_CSFsOwJ2-ekzxrKMN5ceQA_MP2KXsbZ";
  const VAPID_PUBLIC_KEY = "BDW7XLu7KoXsO2fArdDGSZOsTrcOW4j_Qleu76UAZXBx-JWKqI4Cr7PHF1G3lg8Bc7Ml7eLJWe3i3u2agunl9Fk"; // Replace after generating VAPID keys; never put the private key here.
  const DEFAULT_CATEGORIES = ["خوراکی محلی","عرقیجات و سرکه","محصولات کشاورزی","خدمات حضوری","صنایع دستی"];
  let CATEGORIES = [...DEFAULT_CATEGORIES];
  const $ = id => document.getElementById(id);
  const state = { client:null, user:null, products:[], profiles:[], support:[], reports:[], view:"overview", categories:[], regions:[], notifications:[], notificationChannel:null, activity:[], sellerCounts:new Map(), loginBusy:false };
  const labels = { pending:"در انتظار بررسی", approved:"تأییدشده", rejected:"ردشده", unavailable:"ناموجود" };
  const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),3000)}
  function init(){
    if(!window.supabase){$("loginMessage").textContent="کتابخانهٔ Supabase بارگذاری نشد؛ اتصال اینترنت را بررسی کن.";return}
    state.client=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey:"roostak-auth",storage:window.localStorage}});
    $("adminLoginForm").addEventListener("submit",e=>{e.preventDefault();login()});
    $("logoutBtn").addEventListener("click",logout);
    $("refreshBtn").addEventListener("click",loadAll);
    $("notificationBell")?.addEventListener("click",()=>$("notificationPanel")?.classList.toggle("hidden"));
    $("markNotificationsRead")?.addEventListener("click",markNotificationsRead);
    $("notificationList")?.addEventListener("click",openNotification);
    $("pushEnableBtn")?.addEventListener("click",enablePushNotifications);
    $("reloadProducts").addEventListener("click",loadProducts);
    $("reloadSupport").addEventListener("click",loadSupport);if($("reloadReports"))$("reloadReports").addEventListener("click",loadReports);
    $("productSearch").addEventListener("input",renderProducts);
    $("productStatus").addEventListener("change",renderProducts);
    $("categoryFilter").addEventListener("change",renderProducts);
    $("sellerSearch").addEventListener("input",renderSellers);
    $("reloadActivity")?.addEventListener("click",loadActivity);
    $("reloadCategories").addEventListener("click",loadCategories);
    $("reloadRegions").addEventListener("click",loadRegions);
    $("regionForm").addEventListener("submit",addRegion);
    $("regionsList").addEventListener("click",handleRegionAction);
    $("categoryForm").addEventListener("submit",addCategory);
    $("categoriesList").addEventListener("click",handleCategoryAction);
    bindCategoryReorder();
    $("nav").addEventListener("click",e=>{const b=e.target.closest("[data-view]");if(b)showView(b.dataset.view)});
    document.querySelectorAll("[data-goto]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.goto)));
    // Sidebar itself has no id in markup; query it directly.
    $("menuToggle").addEventListener("click",()=>document.querySelector(".sidebar").classList.toggle("open"));

    state.client.auth.getSession().then(({data})=>{if(data.session&&!state.user)handleSession(data.session);else if(!data.session)showLogin()});
    state.client.auth.onAuthStateChange((event,session)=>{
      // Never await Supabase calls inside this callback (deadlock risk): defer with setTimeout.
      if(event==="SIGNED_OUT"){setTimeout(showLogin,0);return}
      if(session&&(event==="SIGNED_IN"||event==="INITIAL_SESSION")&&!state.user)setTimeout(()=>handleSession(session),0);
    });
  }
  function showLogin(){
    state.user=null;
    $("appShell").classList.add("login-mode");
    $("loginPanel").classList.remove("hidden");$("dashboard").classList.add("hidden");$("logoutBtn").classList.add("hidden");$("adminEmail").textContent="وارد نشده";
  }
  function setLoginBusy(busy){
    state.loginBusy=busy;
    const button=$("loginBtn");
    button.disabled=busy;
    button.classList.toggle("is-loading",busy);
    button.querySelector(".login-btn-label").textContent=busy?"در حال بررسی اطلاعات…":"ورود امن به پنل";
    button.setAttribute("aria-busy",String(busy));
  }
  function loginErrorMessage(error){
    const raw=String(error?.message||"");
    if(/invalid login credentials/i.test(raw))return "نام کاربری یا رمز عبور اشتباه است.";
    if(/email not confirmed/i.test(raw))return "ایمیل این حساب تأیید نشده است؛ تنظیمات تأیید ایمیل Supabase را بررسی کن.";
    if(/too many requests/i.test(raw))return "تلاش‌های ورود بیش از حد بوده؛ کمی بعد دوباره امتحان کن.";
    if(/fetch|network|failed to fetch/i.test(raw))return "ارتباط با سرور برقرار نشد؛ اتصال اینترنت را بررسی کن.";
    return "ورود انجام نشد: "+(raw||"خطای نامشخص");
  }
  async function login(){
    if(state.loginBusy||!state.client)return;
    const identity=$("loginIdentity").value.trim(), password=$("loginPassword").value;
    $("loginMessage").textContent="";
    if(!identity||!password){$("loginMessage").textContent="نام کاربری و رمز عبور را وارد کن.";(!identity?$("loginIdentity"):$("loginPassword")).focus();return}
    setLoginBusy(true);
    try{
      // Website accounts use the same synthetic email convention as app.js.
      const normalized=identity.toLowerCase();
      const email=normalized.includes("@")?normalized:`${normalized}@users.roostak.invalid`;
      const {data,error}=await state.client.auth.signInWithPassword({email,password});
      if(error)throw error;
      if(!data?.session)throw new Error("ورود انجام شد اما نشست کاربری دریافت نشد؛ دوباره تلاش کن.");
      await handleSession(data.session);
    }catch(error){
      console.error("Roostak admin login failed:",error);
      $("loginMessage").textContent=loginErrorMessage(error);
    }finally{setLoginBusy(false)}
  }
  async function handleSession(session){
    if(!session?.user)return;
    state.user=session.user;
    // Authorization is checked against the existing admin_users table, not a UI flag.
    const {data,error}=await state.client.from("admin_users").select("user_id").eq("user_id",session.user.id).maybeSingle();
    if(error){
      console.error("Admin role check failed:",error);
      await state.client.auth.signOut();showLogin();
      $("loginMessage").textContent="ورود با موفقیت انجام شد، اما بررسی مجوز مدیر ممکن نشد. دسترسی خواندن جدول admin_users و اتصال دیتابیس را بررسی کن.";
      return;
    }
    if(!data){
      await state.client.auth.signOut();showLogin();
      $("loginMessage").textContent="این حساب وارد شد، اما در فهرست مدیران مجاز نیست.";
      return;
    }
    $("appShell").classList.remove("login-mode");
    $("loginPanel").classList.add("hidden");$("dashboard").classList.remove("hidden");$("logoutBtn").classList.remove("hidden");$("adminEmail").textContent=session.user.email||"مدیر";
    await loadAll();
    await initNotifications();
  }
  async function logout(){await state.client.auth.signOut();showLogin()}
  function showView(view){
    state.view=view;
    document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
    document.querySelectorAll(".view").forEach(v=>v.classList.toggle("hidden",v.id!==`view-${view}`));
    const names={overview:"نمای کلی",products:"مدیریت محصولات",sellers:"فروشندگان",activity:"تاریخچه فعالیت‌ها",categories:"مدیریت دسته‌بندی‌ها",regions:"مدیریت مناطق",reports:"گزارش تخلف‌ها",support:"درخواست‌های پشتیبانی",settings:"تنظیمات"};
    $("pageTitle").textContent=names[view]||"پنل مدیریت";
    document.querySelector(".sidebar").classList.remove("open");
    if(view==="products")renderProducts();if(view==="sellers")renderSellers();if(view==="activity")loadActivity();if(view==="categories")loadCategories();if(view==="regions")loadRegions();if(view==="support")renderSupport();if(view==="reports")loadReports();
  }
  async function initNotifications(){
    if(!state.user||!state.client)return;
    await loadNotifications();
    if(state.notificationChannel){try{await state.client.removeChannel(state.notificationChannel)}catch(_){}}
    state.notificationChannel=state.client.channel("roostak-admin-notifications-"+state.user.id)
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"admin_notifications"},async(payload)=>{
        const row=payload.new||{}; await loadNotifications();
        if(row.event_type==="product_pending"){await loadProducts();toast("محصول جدید برای بررسی ثبت شد.");}
        if(row.event_type==="product_report"){await loadReports();toast("گزارش تخلف جدید دریافت شد.");}
      }).subscribe();
    updatePushButton();
  }
  async function loadNotifications(){
    if(!state.client||!state.user)return;
    const {data,error}=await state.client.from("admin_notifications").select("id,event_type,title,body,entity_id,read_at,created_at").order("created_at",{ascending:false}).limit(30);
    if(error){if($("notificationList"))$("notificationList").innerHTML='<p class="empty">اعلان‌ها آماده نیستند؛ فایل supabase-admin-notifications.sql را اجرا کن.</p>';return;}
    state.notifications=data||[];renderNotifications();
  }
  function renderNotifications(){
    const unread=state.notifications.filter(n=>!n.read_at).length;
    const badge=$("notificationBadge");if(badge){badge.textContent=unread>99?"99+":String(unread);badge.classList.toggle("hidden",unread===0)}
    const root=$("notificationList");if(!root)return;
    root.innerHTML=state.notifications.length?state.notifications.map(n=>`<button type="button" class="notification-item ${n.read_at?"":"unread"}" data-notification-id="${escapeHTML(n.id)}" data-notification-type="${escapeHTML(n.event_type)}" data-notification-entity="${escapeHTML(n.entity_id||"")}"><b>${escapeHTML(n.title||"اعلان روستاک")}</b><span>${escapeHTML(n.body||"")}</span><small>${escapeHTML(new Date(n.created_at).toLocaleString("fa-IR"))}</small></button>`).join(""):'<p class="empty">اعلان جدیدی نداری 🌿</p>';
  }
  async function markNotificationsRead(){
    const unread=state.notifications.filter(n=>!n.read_at).map(n=>n.id);if(!unread.length)return;
    const {error}=await state.client.from("admin_notifications").update({read_at:new Date().toISOString()}).in("id",unread);
    if(error){toast("به‌روزرسانی اعلان‌ها انجام نشد.");return;}await loadNotifications();
  }
  async function openNotification(e){
    const b=e.target.closest("[data-notification-id]");if(!b)return;
    const n=state.notifications.find(x=>String(x.id)===b.dataset.notificationId);
    if(n&&!n.read_at){await state.client.from("admin_notifications").update({read_at:new Date().toISOString()}).eq("id",n.id);}
    $("notificationPanel")?.classList.add("hidden");
    if(b.dataset.notificationType==="product_report")showView("reports");else showView("products");
    if(b.dataset.notificationEntity&&b.dataset.notificationType!=="product_report")openProduct(b.dataset.notificationEntity);
    await loadNotifications();
  }
  function urlBase64ToUint8Array(base64String){const padding="=".repeat((4-base64String.length%4)%4);const base64=(base64String+padding).replace(/-/g,"+").replace(/_/g,"/");const raw=atob(base64);return Uint8Array.from([...raw].map(c=>c.charCodeAt(0)));}
  async function updatePushButton(){
    const btn=$("pushEnableBtn");if(!btn)return;
    if(!("serviceWorker" in navigator)||!("PushManager" in window)||!("Notification" in window)){btn.textContent="Push پشتیبانی نمی‌شود";btn.disabled=true;return;}
    if(VAPID_PUBLIC_KEY.startsWith("REPLACE_")){btn.textContent="تنظیم اعلان پوش";btn.title="ابتدا کلید عمومی VAPID را در admin.js تنظیم کن";return;}
    try{const reg=await navigator.serviceWorker.ready;const sub=await reg.pushManager.getSubscription();btn.textContent=sub?"اعلان روی این دستگاه فعال است":"فعال‌سازی اعلان";}catch(_){btn.textContent="فعال‌سازی اعلان";}
  }
  async function enablePushNotifications(){
    if(VAPID_PUBLIC_KEY.startsWith("REPLACE_")){toast("برای فعال‌سازی Push، کلید عمومی VAPID را طبق راهنمای فایل ZIP تنظیم کن.");return;}
    if(!state.user||!state.client)return;
    if(!window.isSecureContext){toast("اعلان پوش فقط روی HTTPS کار می‌کند.");return;}
    try{
      const permission=await Notification.requestPermission();if(permission!=="granted"){toast("مجوز اعلان داده نشد.");return;}
      const reg=await navigator.serviceWorker.ready;
      let sub=await reg.pushManager.getSubscription();if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:urlBase64ToUint8Array(VAPID_PUBLIC_KEY)});
      const {error}=await state.client.from("push_subscriptions").upsert({admin_user_id:state.user.id,endpoint:sub.endpoint,subscription:sub.toJSON()},{onConflict:"endpoint"});
      if(error)throw error;toast("اعلان روی این دستگاه فعال شد.");await updatePushButton();
    }catch(e){console.error(e);toast("فعال‌سازی اعلان انجام نشد؛ تنظیمات Push و جدول دیتابیس را بررسی کن.");}
  }
  async function loadAll(){if(!state.user)return;await Promise.all([loadProducts(),loadProfiles(),loadCategories(),loadRegions()]);await loadSupport();await loadReports();await loadActivity();renderOverview()}
  async function loadProducts(){
    const {data,error}=await state.client.from("products").select("*").order("created_at",{ascending:false}).limit(500);
    if(error){$("productsList").innerHTML=`<div class="empty">خطا در دریافت محصولات: ${escapeHTML(error.message)}</div>`;return}
    state.products=data||[];renderProducts();renderOverview();
  }
  async function loadProfiles(){
    const {data,error}=await state.client.from("profiles").select("*").limit(500);
    if(error){$("sellersList").innerHTML=`<div class="empty">خطا در دریافت فروشندگان: ${escapeHTML(error.message)}</div>`;return}
    state.profiles=data||[];
    const counts=await state.client.rpc("roostak_admin_seller_product_counts");
    if(!counts.error)state.sellerCounts=new Map((counts.data||[]).map(x=>[String(x.seller_id),Number(x.product_count)]));
    renderSellers();renderOverview();
  }
  async function loadReports(){
    if(!state.user)return;
    const {data,error}=await state.client.from("product_reports").select("id,product_id,reporter_id,reason,status,created_at,products(name,category)").order("created_at",{ascending:false}).limit(300);
    if(error){$("reportsList").innerHTML=`<div class="empty">گزارش‌ها در دسترس نیستند؛ فایل supabase-roostak-enhancements.sql را اجرا کن. ${escapeHTML(error.message)}</div>`;return;}
    state.reports=data||[];$("reportsBadge").textContent=state.reports.filter(r=>r.status==="pending").length;
    $("reportsList").innerHTML=state.reports.length?state.reports.map(r=>`<article class="support-row"><div class="support-info"><b>${escapeHTML(r.products?.name||"محصول حذف‌شده")}</b><small>${escapeHTML(r.products?.category||"")} · ${escapeHTML(r.status||"pending")} · ${escapeHTML(r.created_at||"")}</small><p>${escapeHTML(r.reason)}</p></div><div class="row-actions"><button class="secondary" data-report-status="reviewed" data-report-id="${escapeHTML(r.id)}">بررسی شد</button><button class="secondary" data-report-status="dismissed" data-report-id="${escapeHTML(r.id)}">رد گزارش</button><button class="primary" data-open-product="${escapeHTML(r.product_id)}">مشاهده محصول</button></div></article>`).join(""):`<div class="empty">گزارشی ثبت نشده است.</div>`;
    $("reportsList").querySelectorAll("[data-report-status]").forEach(b=>b.addEventListener("click",async()=>{const {error}=await state.client.from("product_reports").update({status:b.dataset.reportStatus}).eq("id",b.dataset.reportId);if(error){toast("ذخیره وضعیت انجام نشد: "+error.message);return;}toast("وضعیت گزارش ذخیره شد.");await loadReports();}));
    $("reportsList").querySelectorAll("[data-open-product]").forEach(b=>b.addEventListener("click",()=>openProduct(b.dataset.openProduct)));
  }
  async function loadSupport(){
    const {data,error}=await state.client.from("support_requests").select("*").order("created_at",{ascending:false}).limit(200);
    if(error){$("supportList").innerHTML=`<div class="empty">خطا در دریافت درخواست‌ها: ${escapeHTML(error.message)}</div>`;return}
    state.support=data||[];renderSupport();
  }
  function sellerName(id){const p=state.profiles.find(x=>x.id===id||x.user_id===id);return p?.display_name||p?.username||"فروشنده"}
  function sellerAvatar(id){const p=state.profiles.find(x=>x.id===id||x.user_id===id);return p?.avatar_url||""}
  function productStatus(p){if(p.is_available===false)return "unavailable";return p.status||"pending"}
  function renderOverview(){
    const pending=state.products.filter(p=>productStatus(p)==="pending");
    $("statPending").textContent=pending.length;$("statApproved").textContent=state.products.filter(p=>productStatus(p)==="approved").length;$("statUnavailable").textContent=state.products.filter(p=>productStatus(p)==="unavailable").length;$("statSellers").textContent=state.profiles.length;$("pendingBadge").textContent=pending.length;
    $("overviewPending").innerHTML=pending.length?pending.slice(0,5).map(p=>miniProduct(p)).join(""):`<div class="empty">محصولی در انتظار بررسی نیست 🌿</div>`;
    $("overviewPending").querySelectorAll("[data-open-product]").forEach(b=>b.addEventListener("click",()=>openProduct(b.dataset.openProduct)));
  }
  function miniProduct(p){return `<div class="seller-row"><img src="${escapeHTML((p.images||[])[0]||"")}" alt=""><div class="seller-info"><b>${escapeHTML(p.name||p.title||"بدون نام")}</b><small>${escapeHTML(sellerName(p.user_id||p.seller_id))} · ${escapeHTML(p.category||"بدون دسته")}</small></div><button class="secondary" data-open-product="${escapeHTML(p.id)}">بررسی</button></div>`}
  function renderProducts(){
    const q=$("productSearch").value.trim().toLowerCase(),status=$("productStatus").value,category=$("categoryFilter").value;
    const filtered=state.products.filter(p=>{
      const name=(p.name||p.title||"").toLowerCase(), seller=sellerName(p.user_id||p.seller_id).toLowerCase();
      return (!q||name.includes(q)||seller.includes(q))&&(status==="all"||productStatus(p)===status)&&(category==="all"||p.category===category);
    });
    $("productsList").innerHTML=filtered.length?filtered.map(p=>{
      const st=productStatus(p), image=Array.isArray(p.images)?p.images[0]:(p.image_url||"");
      return `<article class="product-row"><img src="${escapeHTML(image)}" alt=""><div><h3>${escapeHTML(p.name||p.title||"بدون نام")}</h3><p>${escapeHTML(sellerName(p.user_id||p.seller_id))} · ${escapeHTML(p.category||"بدون دسته")}</p><p>${escapeHTML(p.price?`${p.price} تومان`:"قیمت توافقی")} · <span class="pill ${st}">${escapeHTML(labels[st]||st)}</span></p><p class="product-region-meta">منطقه: <b>${escapeHTML(adminProductRegion(p)||"نامشخص")}</b></p></div><div class="row-actions"><button class="secondary" data-change-product-region="${escapeHTML(p.id)}">تغییر منطقه</button><button class="secondary" data-open-product="${escapeHTML(p.id)}">جزئیات</button><button class="secondary" data-edit-product="${escapeHTML(p.id)}">ویرایش</button><button class="danger" data-delete-product="${escapeHTML(p.id)}">حذف</button>${st==="pending"?`<button class="primary" data-approve="${escapeHTML(p.id)}">تأیید</button><button class="secondary" data-reject="${escapeHTML(p.id)}">رد</button>`:""}${st==="approved"?`<button class="secondary" data-feature="${escapeHTML(p.id)}">${p.is_featured?"حذف از برترها":"محصول برتر"}</button>`:""}</div></article>`;
    }).join(""):`<div class="empty">محصولی با این فیلتر پیدا نشد.</div>`;
    $("productsList").querySelectorAll("[data-change-product-region]").forEach(b=>b.addEventListener("click",()=>changeProductRegion(b.dataset.changeProductRegion)));
    $("productsList").querySelectorAll("[data-open-product]").forEach(b=>b.addEventListener("click",()=>openProduct(b.dataset.openProduct)));
    $("productsList").querySelectorAll("[data-approve]").forEach(b=>b.addEventListener("click",()=>setProductStatus(b.dataset.approve,"approved")));
    $("productsList").querySelectorAll("[data-reject]").forEach(b=>b.addEventListener("click",()=>setProductStatus(b.dataset.reject,"rejected")));
    $("productsList").querySelectorAll("[data-edit-product]").forEach(b=>b.addEventListener("click",()=>editProduct(b.dataset.editProduct)));
    $("productsList").querySelectorAll("[data-delete-product]").forEach(b=>b.addEventListener("click",()=>deleteProduct(b.dataset.deleteProduct)));
    $("productsList").querySelectorAll("[data-feature]").forEach(b=>b.addEventListener("click",()=>toggleFeatured(b.dataset.feature)));
  }
  const ADMIN_ONLINE_REGION = "آنلاین شاپ (همه جا)";
  const ADMIN_DEFAULT_REGIONS = ["شهیدآباد","آوج","هرایین","چوبینه","قهوج","خسروآباد"];
  function adminProductRegion(product){
    const match=String(product?.product_address||"").match(/^\[منطقه:([^\]]+)\]/);
    return match?match[1]:"";
  }
  async function changeProductRegion(id){
    const product=state.products.find(p=>String(p.id)===String(id));
    if(!product)return;
    const activeRegions=state.regions.filter(r=>r.is_active).map(r=>r.name);
    const choices=[...new Set([...(activeRegions.length?activeRegions:ADMIN_DEFAULT_REGIONS),ADMIN_ONLINE_REGION])];
    const current=adminProductRegion(product)||"بدون منطقه مشخص";
    const promptText="منطقه فعلی: "+current+"\n\nشماره منطقه جدید را وارد کن:\n"+choices.map((name,index)=>(index+1)+". "+name).join("\n")+"\n\nبرای لغو، لغو را بزن.";
    const answer=window.prompt(promptText,String(Math.max(1,choices.indexOf(current)+1)));
    if(answer===null)return;
    const trimmed=answer.trim();
    const selected=/^\d+$/.test(trimmed)?choices[Number(trimmed)-1]:choices.find(name=>name===trimmed);
    if(!selected){toast("شماره یا نام منطقه معتبر نیست؛ هیچ تغییری اعمال نشد.");return;}
    if(selected===current){toast("این محصول از قبل در همین منطقه است.");return;}
    const oldAddress=String(product.product_address||"");
    const oldTag=oldAddress.match(/^\[منطقه:[^\]]+\]\s*/);
    const addressTail=oldTag?oldAddress.slice(oldTag[0].length).trim():oldAddress.trim();
    const nextAddress="[منطقه:"+selected+"]"+(addressTail?" "+addressTail:"");
    if(!window.confirm("منطقه محصول «"+(product.name||"بدون نام")+"» به «"+selected+"» تغییر کند؟\nنام، قیمت، تصاویر، فروشنده و سایر اطلاعات محصول دست‌نخورده می‌مانند."))return;
    const {error}=await state.client.from("products").update({product_address:nextAddress}).eq("id",product.id);
    if(error){toast("تغییر منطقه انجام نشد؛ اطلاعات قبلی حفظ شد: "+error.message);return;}
    toast("منطقه محصول تغییر کرد.");
    await loadProducts();
  }
  async function setProductStatus(id,status){
    let rejection_reason=null;
    if(status==="rejected"){rejection_reason=prompt("دلیل رد محصول را برای فروشنده بنویس:");if(rejection_reason===null)return;if(!rejection_reason.trim()){toast("برای رد محصول باید دلیل بنویسی.");return;}rejection_reason=rejection_reason.trim().slice(0,1000);}
    const payload=status==="rejected"?{status,rejection_reason}:{status,rejection_reason:null};
    const {error}=await state.client.from("products").update(payload).eq("id",id);
    if(error){toast("تغییر انجام نشد: "+error.message);return}
    toast(status==="approved"?"محصول تأیید شد":"محصول رد شد و دلیل برای فروشنده ذخیره شد");await loadProducts();
  }
  async function toggleFeatured(id){
    const p=state.products.find(x=>String(x.id)===String(id));if(!p)return;
    const {error}=await state.client.from("products").update({is_featured:!p.is_featured}).eq("id",id);
    if(error){toast("تغییر انجام نشد؛ ممکن است ستون is_featured وجود نداشته باشد.");return}
    toast("وضعیت محصول برتر تغییر کرد");await loadProducts();
  }
  function openProduct(id){
    const p=state.products.find(x=>String(x.id)===String(id));if(!p)return;
    const images=Array.isArray(p.images)?p.images:(p.image_url?[p.image_url]:[]);
    $("productDialogContent").innerHTML=`<h3>${escapeHTML(p.name||p.title||"محصول")}</h3><p>فروشنده: ${escapeHTML(sellerName(p.user_id||p.seller_id))}</p><p>دسته‌بندی: <b>${escapeHTML(p.category||"ثبت نشده")}</b></p><p>قیمت: ${escapeHTML(p.price||"توافقی")}</p><p>${escapeHTML(p.description||"توضیحی ثبت نشده")}</p>${images.map(src=>`<img src="${escapeHTML(src)}" alt="عکس محصول">`).join("")}<div class="dialog-actions">${productStatus(p)==="pending"?`<button class="primary" id="dialogApprove">تأیید محصول</button><button class="secondary" id="dialogReject">رد محصول</button>`:""}<button class="secondary" id="dialogClose">بستن</button></div>`;
    $("productDialog").showModal();
    $("dialogClose").addEventListener("click",()=>$("productDialog").close());
    if($("dialogApprove"))$("dialogApprove").addEventListener("click",async()=>{await setProductStatus(id,"approved");$("productDialog").close()});
    if($("dialogReject"))$("dialogReject").addEventListener("click",async()=>{await setProductStatus(id,"rejected");$("productDialog").close()});
  }
  function renderSellers(){
    const q=normalizeAdminSearch($("sellerSearch").value);
    const list=state.profiles.filter(p=>normalizeAdminSearch([p.display_name,p.username,p.phone].join(" ")).includes(q));
    $("sellersList").innerHTML=list.length?list.map(p=>{
      const id=p.id||p.user_id, count=state.sellerCounts.get(String(id))??state.products.filter(x=>(x.user_id||x.seller_id)===id).length, disabled=!!p.is_disabled;
      return `<div class="seller-row"><img src="${escapeHTML(p.avatar_url||"")}" alt=""><div class="seller-info"><b>${escapeHTML(p.display_name||p.username||"بدون نام")}</b><small>${escapeHTML(p.username||"")} · ${escapeHTML(p.phone||"بدون شماره")} · ${count.toLocaleString("fa-IR")} محصول</small><small><span class="${disabled?"status-disabled":"status-active"}">${disabled?"غیرفعال":"فعال"}</span></small></div><label><input type="checkbox" data-top-seller="${escapeHTML(id)}" ${p.is_top_seller?"checked":""} ${disabled?"disabled":""}> فروشندهٔ برتر</label><div class="row-actions"><button class="secondary" data-toggle-seller="${escapeHTML(id)}" data-disabled="${disabled}">${disabled?"فعال‌سازی":"غیرفعال‌سازی"}</button><button class="danger" data-archive-seller="${escapeHTML(id)}">حذف اکانت</button><button class="secondary" data-reset-password="${escapeHTML(id)}" data-reset-name="${escapeHTML(p.display_name||p.username||"فروشنده")}">تغییر رمز</button></div></div>`;
    }).join(""):`<div class="empty">فروشنده‌ای پیدا نشد.</div>`;
    $("sellersList").querySelectorAll("[data-top-seller]").forEach(ch=>ch.addEventListener("change",()=>setTopSeller(ch.dataset.topSeller,ch.checked)));
    $("sellersList").querySelectorAll("[data-reset-password]").forEach(b=>b.addEventListener("click",()=>resetSellerPassword(b.dataset.resetPassword,b.dataset.resetName)));
    $("sellersList").querySelectorAll("[data-toggle-seller]").forEach(b=>b.addEventListener("click",()=>setSellerDisabled(b.dataset.toggleSeller,b.dataset.disabled!=="true")));
    $("sellersList").querySelectorAll("[data-archive-seller]").forEach(b=>b.addEventListener("click",()=>archiveSeller(b.dataset.archiveSeller)));
  }
  function normalizeAdminSearch(v){return String(v||"").normalize("NFKC").replace(/[يى]/g,"ی").replace(/ك/g,"ک").replace(/[\u064B-\u065F]/g,"").replace(/[۰-۹]/g,d=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).toLocaleLowerCase("fa").trim()}
  async function setSellerDisabled(id,disabled){
    const verb=disabled?"غیرفعال":"فعال";
    if(!confirm(`حساب این فروشنده ${verb} شود؟ ${disabled?"فروشنده دیگر نمی‌تواند محصول ثبت/ویرایش کند یا پیام چت بفرستد.":"دسترسی فعالیت دوباره برقرار می‌شود."}`))return;
    const {error}=await state.client.rpc("roostak_admin_set_seller_disabled",{p_user_id:id,p_disabled:disabled});
    if(error){toast("تغییر وضعیت انجام نشد: "+error.message);return}
    toast(`حساب فروشنده ${disabled?"غیرفعال":"فعال"} شد.`);await loadProfiles();await loadActivity();
  }
  async function archiveSeller(id){
    if(!confirm("اکانت این فروشنده بایگانی شود؟ اطلاعات محصولات و پیام‌های قبلی حفظ می‌شوند؛ اطلاعات تماس عمومی پاک و ورود حساب مسدود می‌شود."))return;
    const {error}=await state.client.rpc("roostak_admin_archive_seller",{p_user_id:id});
    if(error){toast("بایگانی انجام نشد: "+error.message);return}
    const {error:banError}=await state.client.functions.invoke("admin-ban-seller",{body:{userId:id}});
    if(banError){toast("اطلاعات بایگانی شد، اما مسدودسازی ورود انجام نشد؛ تابع admin-ban-seller را دیپلوی و تنظیم کن.");console.error(banError);}
    else toast("اکانت بایگانی شد؛ محصولات و سوابق قبلی حفظ شدند.");
    await loadProfiles();await loadActivity();
  }
  async function editProduct(id){
    const p=state.products.find(x=>String(x.id)===String(id));if(!p)return;
    const name=prompt("نام محصول:",p.name||"");if(name===null)return;
    const description=prompt("توضیحات محصول:",p.description||"");if(description===null)return;
    const price=prompt("قیمت (برای قیمت توافقی خالی بگذار):",p.price||"");if(price===null)return;
    const choices=state.categories.filter(c=>c.is_active).map(c=>c.name);
    if(!choices.includes("متفرقه"))choices.push("متفرقه");
    const current=choices.includes(p.category)?p.category:"متفرقه";
    const category=prompt("دسته‌بندی را دقیقاً از این فهرست وارد کن:\n"+choices.join("، "),current);if(category===null)return;
    if(!choices.includes(category)){toast("دسته‌بندی انتخاب‌شده در فهرست موجود نیست.");return}
    const {error}=await state.client.rpc("roostak_admin_update_product",{p_product_id:id,p_name:name,p_description:description,p_price:price,p_category:category});
    if(error){toast("ویرایش محصول انجام نشد: "+error.message);return}
    toast("اطلاعات محصول ذخیره شد.");await loadProducts();await loadActivity();
  }
  async function deleteProduct(id){
    const p=state.products.find(x=>String(x.id)===String(id));if(!p)return;
    if(!confirm(`محصول «${p.name}» حذف شود؟ این عملیات قابل بازگشت نیست.`))return;
    const {error}=await state.client.rpc("roostak_admin_delete_product",{p_product_id:id});
    if(error){toast("حذف محصول انجام نشد: "+error.message);return}
    toast("محصول حذف شد.");await loadProducts();await loadActivity();
  }
  async function loadActivity(){
    if(!state.user||!$("activityList"))return;
    const {data,error}=await state.client.from("admin_activity_logs").select("id,admin_user_id,action_type,entity_type,entity_id,before_data,after_data,created_at").order("created_at",{ascending:false}).limit(200);
    if(error){$("activityList").innerHTML=`<div class="empty">تاریخچه در دسترس نیست؛ ابتدا migration نسخه v20 را اجرا کن. ${escapeHTML(error.message)}</div>`;return}
    const actionLabels={seller_disabled:"غیرفعال‌سازی فروشنده",seller_enabled:"فعال‌سازی فروشنده",seller_archived:"بایگانی اکانت",product_updated:"ویرایش محصول",product_category_changed:"تغییر دسته‌بندی محصول",product_deleted:"حذف محصول"};
    $("activityList").innerHTML=data?.length?data.map(x=>`<article class="activity-row"><b>${escapeHTML(actionLabels[x.action_type]||x.action_type)}</b><span>${escapeHTML(x.entity_type==="seller"?"فروشنده":"محصول")} · ${escapeHTML(x.entity_id)}<small> · مدیر: ${escapeHTML(x.admin_user_id||"نامشخص")}</small></span><small>${escapeHTML(new Date(x.created_at).toLocaleString("fa-IR"))}</small><details><summary>مشاهده اطلاعات قبل و بعد</summary><pre>${escapeHTML(JSON.stringify({قبل:x.before_data,بعد:x.after_data},null,2))}</pre></details></article>`).join(""):`<div class="empty">هنوز فعالیت مدیریتی ثبت نشده است.</div>`;
  }
  async function resetSellerPassword(userId,name){
    if(!userId){toast("شناسهٔ کاربر پیدا نشد.");return}
    const password=prompt(`رمز جدید برای «${name}» را وارد کن (حداقل ۸ نویسه):`);if(password===null)return;
    if(password.length<8){toast("رمز باید حداقل ۸ نویسه داشته باشد.");return}
    // Make sure the session token is fresh before calling the Edge Function.
    const {data:sess}=await state.client.auth.getSession();
    if(!sess.session){toast("نشست منقضی شده؛ دوباره وارد شو.");showLogin();return}
    const {data,error}=await state.client.functions.invoke("admin-reset-password",{body:{userId,password}});
    if(error){
      let detail="";
      try{const ctx=error.context;if(ctx&&typeof ctx.json==="function"){const j=await ctx.json();detail=j?.error||""}else if(ctx&&typeof ctx.text==="function"){detail=await ctx.text()}}catch(_){}
      const status=error.context?.status;
      let hint="";
      if(status===404||/not\s*found|Failed to send|FunctionsFetchError/i.test(error.message+detail))hint=" (تابع admin-reset-password روی Supabase دیپلوی نشده است)";
      else if(status===403)hint=" (این حساب در جدول admin_users نیست)";
      else if(status===401)hint=" (نشست نامعتبر؛ خروج و ورود دوباره)";
      toast("تغییر رمز انجام نشد"+hint+(detail?": "+detail:""));console.error(error,detail);return}
    if(data?.error){toast("تغییر رمز انجام نشد: "+data.error);return}
    toast("رمز حساب با موفقیت تغییر کرد.");
  }
  function supportResetTarget(s){
    if(s.user_id)return s.user_id;
    const uname=(s.username||"").trim().toLowerCase();
    const p=state.profiles.find(x=>(x.username||"").toLowerCase()===uname);
    return p?(p.user_id||p.id):"";
  }
  async function setTopSeller(id,checked){
    const profile=state.profiles.find(p=>String(p.user_id||p.id)===String(id));if(!profile)return;
    const key="user_id" in profile?"user_id":"id";
    const {error}=await state.client.from("profiles").update({is_top_seller:checked}).eq(key,profile[key]);
    if(error){toast("ذخیره نشد؛ ممکن است ستون is_top_seller یا سیاست دسترسی وجود نداشته باشد.");return}
    toast("تنظیم فروشنده ذخیره شد");await loadProfiles();
  }
  async function loadCategories(){
    const {data,error}=await state.client.from("roostak_categories").select("id,name,is_active,sort_order").order("sort_order",{ascending:true}).order("name",{ascending:true});
    if(error){$("categoriesList").innerHTML=`<div class="empty">جدول دسته‌بندی‌ها آماده نیست. فایل supabase-roostak-features.sql را در SQL Editor اجرا کن. (${escapeHTML(error.message)})</div>`;return}
    state.categories=data||[]; CATEGORIES=state.categories.filter(c=>c.is_active).map(c=>c.name);
    $("settingsCategories").innerHTML=CATEGORIES.map(c=>`<span>${escapeHTML(c)}</span>`).join("");
    const select=$("categoryFilter"), chosen=select.value||"all"; select.innerHTML='<option value="all">همه دسته‌ها</option>'+CATEGORIES.map(c=>`<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join(""); if(CATEGORIES.includes(chosen))select.value=chosen;
    renderCategoriesList();
    renderProducts();
  }
  function syncCategoryViews(){
    CATEGORIES=state.categories.filter(c=>c.is_active).map(c=>c.name);
    if($("settingsCategories"))$("settingsCategories").innerHTML=CATEGORIES.map(c=>`<span>${escapeHTML(c)}</span>`).join("");
  }
  function renderCategoriesList(){
    const list=state.categories,last=list.length-1;
    $("categoriesList").innerHTML=list.length?list.map((c,i)=>`<div class="category-admin-row" draggable="true" data-cat-id="${escapeHTML(c.id)}"><div class="cat-main"><span class="drag-handle" title="برای جابه‌جایی بکشید" aria-hidden="true">⠿</span><div><b>${escapeHTML(c.name)}</b><small>${c.is_active?"فعال":"غیرفعال"}</small></div></div><div class="category-actions"><button class="secondary move-btn" data-move-category="${escapeHTML(c.id)}" data-dir="-1" aria-label="انتقال به بالا" ${i===0?"disabled":""}>▲</button><button class="secondary move-btn" data-move-category="${escapeHTML(c.id)}" data-dir="1" aria-label="انتقال به پایین" ${i===last?"disabled":""}>▼</button><button class="secondary" data-edit-category="${escapeHTML(c.id)}">ویرایش</button><button class="secondary" data-delete-category="${escapeHTML(c.id)}">حذف</button></div></div>`).join(""):`<div class="empty">هنوز دسته‌ای ثبت نشده است.</div>`;
  }
  let savingOrder=false;
  async function saveCategoryOrder(newList){
    if(savingOrder)return;
    savingOrder=true;
    const old=state.categories;
    state.categories=newList;renderCategoriesList();syncCategoryViews();
    try{
      const changed=newList.map((c,i)=>({c,i})).filter(({c,i})=>c.sort_order!==i);
      const results=await Promise.all(changed.map(({c,i})=>state.client.from("roostak_categories").update({sort_order:i}).eq("id",c.id)));
      const bad=results.find(r=>r.error);
      if(bad)throw bad.error;
      newList.forEach((c,i)=>{c.sort_order=i});
      toast("ترتیب دسته‌ها ذخیره شد.");
    }catch(err){
      state.categories=old;renderCategoriesList();syncCategoryViews();
      toast("ذخیرهٔ ترتیب انجام نشد: "+(err?.message||err));
    }finally{savingOrder=false}
  }
  function moveCategory(id,dir){
    const list=[...state.categories],i=list.findIndex(c=>String(c.id)===String(id)),j=i+dir;
    if(i<0||j<0||j>=list.length)return;
    [list[i],list[j]]=[list[j],list[i]];
    saveCategoryOrder(list);
  }
  let dragCatId=null;
  function bindCategoryReorder(){
    const box=$("categoriesList");
    box.addEventListener("click",e=>{const b=e.target.closest("[data-move-category]");if(b&&!b.disabled)moveCategory(b.dataset.moveCategory,Number(b.dataset.dir))});
    box.addEventListener("dragstart",e=>{const row=e.target.closest?.(".category-admin-row");if(!row)return;dragCatId=row.dataset.catId;row.classList.add("dragging");if(e.dataTransfer){e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",dragCatId)}});
    box.addEventListener("dragover",e=>{if(!dragCatId)return;e.preventDefault();const row=e.target.closest(".category-admin-row");box.querySelectorAll(".drag-over").forEach(r=>r.classList.remove("drag-over"));if(row&&row.dataset.catId!==dragCatId)row.classList.add("drag-over")});
    box.addEventListener("dragend",()=>{dragCatId=null;box.querySelectorAll(".dragging,.drag-over").forEach(r=>r.classList.remove("dragging","drag-over"))});
    box.addEventListener("drop",e=>{
      if(!dragCatId)return;e.preventDefault();
      const row=e.target.closest(".category-admin-row"),from=dragCatId;dragCatId=null;
      box.querySelectorAll(".dragging,.drag-over").forEach(r=>r.classList.remove("dragging","drag-over"));
      if(!row||row.dataset.catId===from)return;
      const list=[...state.categories],i=list.findIndex(c=>String(c.id)===String(from)),j=list.findIndex(c=>String(c.id)===String(row.dataset.catId));
      if(i<0||j<0)return;
      const [moved]=list.splice(i,1);list.splice(j,0,moved);
      saveCategoryOrder(list);
    });
  }
  async function addCategory(e){e.preventDefault();const name=$("categoryName").value.trim();if(!name)return;if(state.categories.some(c=>c.name.toLocaleLowerCase("fa")===name.toLocaleLowerCase("fa"))){toast("این دسته قبلاً ثبت شده است.");return}const {error}=await state.client.from("roostak_categories").insert({name,is_active:true,sort_order:state.categories.length});if(error){toast("افزودن دسته انجام نشد: "+error.message);return}$("categoryName").value="";toast("دسته‌بندی اضافه شد.");await loadCategories();}
  async function handleCategoryAction(e){const edit=e.target.closest("[data-edit-category]");const del=e.target.closest("[data-delete-category]");if(edit){const cat=state.categories.find(c=>String(c.id)===edit.dataset.editCategory);if(!cat)return;const name=prompt("نام جدید دسته‌بندی:",cat.name);if(name===null)return;const clean=name.trim();if(!clean){toast("نام دسته خالی است.");return}const {error}=await state.client.from("roostak_categories").update({name:clean}).eq("id",cat.id);if(error){toast("ویرایش انجام نشد: "+error.message);return}toast("دسته‌بندی ویرایش شد.");await loadCategories();}if(del){const cat=state.categories.find(c=>String(c.id)===del.dataset.deleteCategory);if(!cat)return;const {count,error:countError}=await state.client.from("products").select("id",{count:"exact",head:true}).eq("category",cat.name);if(countError){toast("بررسی محصولات این دسته ممکن نشد: "+countError.message);return}if(count>0){const ok=confirm(`این دسته ${count} محصول دارد. حذف دسته باعث می‌شود محصولات فعلی بدون دستهٔ فعال بمانند. ابتدا دستهٔ محصولات را تغییر بده یا حذف را لغو کن.`);if(!ok)return;toast("برای جلوگیری از خراب‌شدن دستهٔ محصولات، ابتدا محصولات این دسته را به دستهٔ دیگری منتقل کن.");return}if(!confirm(`دستهٔ «${cat.name}» حذف شود؟`))return;const {error}=await state.client.from("roostak_categories").delete().eq("id",cat.id);if(error){toast("حذف انجام نشد: "+error.message);return}toast("دسته حذف شد.");await loadCategories();}}
  const FIXED_ONLINE_REGION = "آنلاین شاپ (همه جا)";
  async function loadRegions(){
    const {data,error}=await state.client.from("roostak_regions").select("id,name,is_active,sort_order").order("sort_order",{ascending:true}).order("name",{ascending:true});
    if(error){$("regionsList").innerHTML=`<div class="empty">جدول مناطق آماده نیست. ابتدا فایل <code>supabase-roostak-regions.sql</code> را در SQL Editor اجرا کن. (${escapeHTML(error.message)})</div>`;return}
    state.regions=data||[];
    renderRegionsList();
  }
  function renderRegionsList(){
    const list=state.regions;
    $("regionsList").innerHTML=list.length?list.map(r=>`<div class="category-admin-row" data-region-id="${escapeHTML(r.id)}"><div class="cat-main"><div><b>${escapeHTML(r.name)}</b><small>${r.is_active?"فعال":"غیرفعال"}</small></div></div><div class="category-actions"><button class="secondary" data-edit-region="${escapeHTML(r.id)}">تغییر نام</button><button class="secondary" data-toggle-region="${escapeHTML(r.id)}">${r.is_active?"غیرفعال‌کردن":"فعال‌کردن"}</button></div></div>`).join(""):`<div class="empty">منطقه‌ای ثبت نشده است.</div>`;
  }
  async function addRegion(e){
    e.preventDefault();
    const name=$("regionName").value.trim();
    if(!name)return;
    if(name===FIXED_ONLINE_REGION||name==="همه مناطق"){toast("این نام رزرو شده است.");return}
    if(state.regions.some(r=>r.name.toLocaleLowerCase("fa")===name.toLocaleLowerCase("fa"))){toast("این منطقه قبلاً ثبت شده است.");return}
    const {error}=await state.client.from("roostak_regions").insert({name,is_active:true,sort_order:state.regions.length});
    if(error){toast("افزودن منطقه انجام نشد: "+error.message);return}
    $("regionName").value="";toast("منطقه اضافه شد.");await loadRegions();
  }
  async function handleRegionAction(e){
    const edit=e.target.closest("[data-edit-region]");
    const toggle=e.target.closest("[data-toggle-region]");
    if(edit){
      const region=state.regions.find(r=>String(r.id)===edit.dataset.editRegion);if(!region)return;
      const name=prompt("نام جدید منطقه:",region.name);if(name===null)return;
      const clean=name.trim();
      if(!clean||clean==="همه مناطق"||clean===FIXED_ONLINE_REGION){toast("نام منطقه معتبر نیست.");return}
      if(state.regions.some(r=>String(r.id)!==String(region.id)&&r.name.toLocaleLowerCase("fa")===clean.toLocaleLowerCase("fa"))){toast("این نام قبلاً ثبت شده است.");return}
      if(!confirm(`نام منطقه «${region.name}» به «${clean}» تغییر کند؟ آگهی‌های ثبت‌شده در این منطقه نیز به نام جدید منتقل می‌شوند.`))return;
      const {error}=await state.client.rpc("rename_roostak_region",{p_region_id:region.id,p_new_name:clean});
      if(error){toast("تغییر نام انجام نشد و اطلاعات قبلی حفظ شد: "+error.message);return}
      toast("نام منطقه و برچسب آگهی‌های آن به‌روزرسانی شد.");await loadRegions();
    }
    if(toggle){
      const region=state.regions.find(r=>String(r.id)===toggle.dataset.toggleRegion);if(!region)return;
      const next=!region.is_active;
      if(!next){
        const {count,error}=await state.client.from("products").select("id",{count:"exact",head:true}).like("product_address",`[منطقه:${region.name}]%`);
        if(error){toast("بررسی آگهی‌های منطقه ممکن نشد: "+error.message);return}
        if(count>0&&!confirm(`${count} آگهی به این منطقه وابسته است. با غیرفعال‌کردن، آگهی‌ها حذف نمی‌شوند اما منطقه از انتخاب‌های جدید پنهان می‌شود. ادامه می‌دهی؟`))return;
      }
      const {error}=await state.client.from("roostak_regions").update({is_active:next}).eq("id",region.id);
      if(error){toast("تغییر وضعیت منطقه انجام نشد: "+error.message);return}
      toast(next?"منطقه فعال شد.":"منطقه غیرفعال شد؛ آگهی‌ها حفظ شدند.");await loadRegions();
    }
  }
  function renderSupport(){
    $("supportList").innerHTML=state.support.length?state.support.map(s=>`<article class="support-row"><div class="support-info"><b>${escapeHTML(s.subject||s.type||"درخواست پشتیبانی")}</b><small>${escapeHTML(s.username||s.user_id||"کاربر")} · ${escapeHTML(s.status||"ثبت‌شده")}</small><p>${escapeHTML(s.message||s.description||"بدون توضیح")}</p><small>${escapeHTML(s.created_at||"")}</small></div><div class="row-actions"><button class="primary" data-support-reset="${escapeHTML(supportResetTarget(s))}" data-reset-name="${escapeHTML(s.username||"کاربر")}">تنظیم رمز جدید</button><button class="secondary" data-support-done="${escapeHTML(s.id)}">بستن درخواست</button></div></article>`).join(""):`<div class="empty">درخواستی ثبت نشده یا جدول در دسترس نیست.</div>`;
    $("supportList").querySelectorAll("[data-support-reset]").forEach(b=>b.addEventListener("click",()=>resetSellerPassword(b.dataset.supportReset,b.dataset.resetName)));
    $("supportList").querySelectorAll("[data-support-done]").forEach(b=>b.addEventListener("click",()=>closeSupport(b.dataset.supportDone)));
  }
  async function closeSupport(id){
    const s=state.support.find(x=>String(x.id)===String(id));if(!s)return;
    const {error}=await state.client.from("support_requests").update({status:"closed"}).eq("id",id);
    if(error){toast("تغییر وضعیت درخواست انجام نشد: "+error.message);return}
    toast("درخواست بسته شد");await loadSupport();
  }
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&state.user){loadProducts();loadReports();}});
  window.setInterval(()=>{if(document.visibilityState==="visible"&&state.user){loadProducts();loadReports();}},60000);
  document.addEventListener("DOMContentLoaded",init);
})();
