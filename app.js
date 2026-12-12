/* Roostak starter — configure Supabase values before enabling account features. */
const SUPABASE_URL = "https://livlnryfpbsmsnzixxqy.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_CSFsOwJ2-ekzxrKMN5ceQA_MP2KXsbZ";
// Replace this with the VAPID public key generated for the Supabase Edge Function.
const VAPID_PUBLIC_KEY = "BOwpkOqyXwQA6wRFLe7YZMIvRLPDLZOtrhNXDBaK9KD7lbboW8-8LM6Cpt3UBhznQSSluif0yJqZrAHJl7omF3U";
const DEFAULT_CATEGORIES = ["خوراکی محلی", "عرقیجات و سرکه", "محصولات کشاورزی", "خدمات حضوری", "صنایع دستی"];
let CATEGORIES = [...DEFAULT_CATEGORIES];
const INTERNAL_EMAIL_DOMAIN = "users.roostak.invalid";
const PLACEHOLDER_IMAGE = "data:image/svg+xml;charset=UTF-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><rect width="300" height="300" fill="#e7ebe2"/><path d="M60 220l60-70 40 45 35-40 45 65z" fill="#b7c8b4"/><circle cx="196" cy="92" r="24" fill="#d9a441"/></svg>');
const $ = (id) => document.getElementById(id);
const state = { selectedRegion: "", client: null, user: null, profile: null, products: [], installPrompt: null, authMode: "login", images: [], theme: "light", search: "", sellerProfiles: new Map(), ratings: new Map(), myRatings: new Map(), chatChannel: null, activeConversation: null, chatPoll: null, pendingDeleteConversation: null, searchSort: "newest", notificationChannel: null, serviceWorkerRegistration: null };
const modal = $("appModal");
const modalBody = $("modalBody");
const modalTitle = $("modalTitle");

function configured() {
  return !SUPABASE_URL.includes("YOUR-PROJECT") && !SUPABASE_ANON_KEY.includes("YOUR-SUPABASE");
}
function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (ch) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[ch]));
}
function safeUrl(value = "") {
  try { const url = new URL(value); return ["https:", "http:"].includes(url.protocol) ? url.href : ""; } catch { return ""; }
}
const TOAST_ICONS = {
  success: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`,
  error: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`,
  info: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7v.01M12 11v6"/></svg>`
};
const PIN_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.4"/></svg>`;
const CATEGORY_ICONS = [
  [/لبنی|پنیر|کره|ماست/, "🧀"], [/عرق|سرکه|گلاب|شربت/, "🍶"], [/خوراک|غذا|ترشی|مربا|نان|شیرین|عسل/, "🍯"],
  [/کشاورز|میوه|سبزی|غله|برنج|گیاه|محصولات/, "🌾"], [/خدمات|تعمیر|حمل|اقامت|گردشگر/, "🛠️"], [/صنایع|دست|بافت|سفال|فرش|گلیم/, "🧺"]
];
function categoryIcon(name = "") { const hit = CATEGORY_ICONS.find(([re]) => re.test(name)); return hit ? hit[1] : "🌱"; }
function emptyState(icon, title, text) {
  return `<div class="empty-state empty-rich"><span class="empty-icon" aria-hidden="true">${icon}</span><strong>${title}</strong><p>${text}</p></div>`;
}
function toast(message, type) {
  const el = $("toast");
  const kind = type || (/نشد|خطا|ناموفق|نامعتبر|مشکل|نمی‌/.test(message) ? "error" : /ابتدا|وارد/.test(message) ? "info" : /شد|شدند|ذخیره|ارسال|فعال|بازگردانده|کپی/.test(message) ? "success" : "info");
  const icon = document.createElement("span"); icon.className = `toast-icon toast-${kind}`; icon.innerHTML = TOAST_ICONS[kind];
  const text = document.createElement("span"); text.textContent = message;
  el.replaceChildren(icon, text); el.classList.add("show");
  clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove("show"), 3000);
}
function openModal(title, html) {
  modal.classList.remove("product-modal");
  modalTitle.textContent = title; modalBody.innerHTML = `<div class="modal-content">${html}</div>`;
  const shareBtn = $("modalShare"); if (shareBtn) { shareBtn.hidden = true; delete shareBtn.dataset.productId; }
  if (!modal.open) modal.showModal();
}
function closeModal() { if (modal.open) modal.close(); }
$("modalClose").addEventListener("click", closeModal);
modal.addEventListener("click", (event) => { if (event.target === modal) closeModal(); });

function setTheme(theme) {
  state.theme = theme;
  document.body.classList.toggle("dark", theme === "dark");
  localStorage.setItem("roostak-theme", theme);
}
setTheme(localStorage.getItem("roostak-theme") || "light");

function showMain(which) {
  $("appMain").hidden = which !== "home";
  $("authMain").hidden = which !== "auth";
  $("accountMain").hidden = which !== "account";
  // Auth and account are focused screens: no search header or bottom navigation, only a way back home.
  const focused = which === "auth" || which === "account";
  document.querySelector(".site-header").hidden = focused;
  document.querySelector(".bottom-nav").hidden = focused;
  $("backBar").hidden = !focused;
  document.body.classList.toggle("auth-screen", which === "auth");
  document.body.classList.toggle("focused-screen", focused);
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function goHome() { setActiveNav(null); showMain("home"); renderHome(); }
$("homeLink").addEventListener("click", (e) => { e.preventDefault(); goHome(); });
$("backHomeBtn").addEventListener("click", () => goHome());
$("accountEntry").addEventListener("click", () => state.user ? showAccount() : showAuth("login"));
$("accountNav").addEventListener("click", () => state.user ? showAccount() : showAuth("login"));
$("messagesNav").addEventListener("click", () => state.user ? showInbox() : showAuth("login"));
$("categoriesNav").addEventListener("click", async () => { await loadPublicCategories(); openModal("دسته‌بندی‌ها", `<div class="form-stack">${CATEGORIES.map((c,i)=>`<button class="btn btn-outline category-jump" data-index="${i}">${escapeHtml(c)}</button>`).join("")}</div>`); });
modalBody.addEventListener("click", (e) => {
  const jump = e.target.closest(".category-jump");
  if (jump) { closeModal(); showMain("home"); document.querySelector(`[data-category-index="${jump.dataset.index}"]`)?.scrollIntoView({behavior:"smooth",block:"start"}); }
});
$("settingsNav").addEventListener("click", () => openModal("تنظیمات ظاهر", `
  <div class="settings-row"><div><strong>حالت نمایش</strong><p class="form-note">روشن یا تاریک</p></div><button class="btn btn-outline" id="themeToggle">${state.theme === "dark" ? "حالت روشن" : "حالت تاریک"}</button></div>
  <div class="settings-row"><div><strong>رنگ تأکیدی</strong><p class="form-note">رنگ اصلی رابط کاربری</p></div><input id="accentPicker" class="color-input" type="color" value="${getComputedStyle(document.body).getPropertyValue("--green").trim() || "#246B45"}"></div>
  <button class="btn btn-outline" id="resetColors">بازگشت به رنگ اصلی</button>
  <button class="btn btn-outline legal-open" id="legalOpen">قوانین و راهنمای روستاک</button>
`));
modalBody.addEventListener("click", (e) => {
  if (e.target.id === "themeToggle") { setTheme(state.theme === "dark" ? "light" : "dark"); e.target.textContent = state.theme === "dark" ? "حالت روشن" : "حالت تاریک"; }
  if (e.target.id === "resetColors") { document.documentElement.style.removeProperty("--green"); toast("رنگ اصلی بازگردانده شد."); }
  if (e.target.id === "legalOpen") showLegalPage();
});
modalBody.addEventListener("input", (e) => { if (e.target.id === "accentPicker") document.documentElement.style.setProperty("--green", e.target.value); });

/* ---------- Hero actions, active nav, glass header ---------- */
function syncHeroCta() { const b = $("heroSell"); if (b) b.textContent = state.user ? "ثبت محصول جدید" : "فروشنده شو"; }
$("heroShop")?.addEventListener("click", () => { ($("topProductsSection") || document.querySelector(".category-section"))?.scrollIntoView({ behavior: "smooth", block: "start" }); });
$("heroSell")?.addEventListener("click", () => state.user ? showAccount() : showAuth("signup"));
const NAV_IDS = ["categoriesNav", "accountNav", "messagesNav", "settingsNav"];
function setActiveNav(id) { NAV_IDS.forEach(n => $(n)?.classList.toggle("is-active", n === id)); }
NAV_IDS.forEach(id => $(id)?.addEventListener("click", () => setActiveNav(id)));
modal.addEventListener("close", () => setActiveNav(null));
{
  const siteHeader = document.querySelector(".site-header");
  const onScroll = () => siteHeader.classList.toggle("is-scrolled", window.scrollY > 12);
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
}

function renderCategorySections() {
  const root = $("categorySections");
  root.innerHTML = CATEGORIES.map((category, index) => {
    const list = state.products.filter(p => p.category === category && p.status === "approved" && p.is_available !== false && matchesSearch(p) && matchesSelectedRegion(p));
    return `<section class="category-section" data-category-index="${index}"><div class="section-heading"><div><p class="eyebrow">از تولیدکننده‌های محلی</p><h2><span class="cat-icon" aria-hidden="true">${categoryIcon(category)}</span>${escapeHtml(category)}</h2></div></div><div class="product-row">${list.length ? list.map(productCard).join("") : `${emptyState("🌱","هنوز محصولی در این دسته نیست","فروشنده شو و اولین محصول این دسته را معرفی کن.")}`}</div></section>`;
  }).join("");
  renderCategoryChips();
}
function renderCategoryChips() {
  const nav = $("categoryChips"); if (!nav) return;
  nav.innerHTML = CATEGORIES.map((c, i) => `<button type="button" class="chip" data-chip-index="${i}"><span class="cat-icon" aria-hidden="true">${categoryIcon(c)}</span>${escapeHtml(c)}</button>`).join("");
  nav.hidden = !CATEGORIES.length;
}
$("categoryChips").addEventListener("click", e => {
  const chip = e.target.closest("[data-chip-index]"); if (!chip) return;
  $("categoryChips").querySelectorAll(".chip").forEach(c => c.classList.toggle("is-active", c === chip));
  const section = document.querySelector(`.category-section[data-category-index="${chip.dataset.chipIndex}"]`);
  if (section) section.scrollIntoView({ behavior: "smooth", block: "start" });
});
function matchesSearch(p) {
  const q = state.search.trim().toLocaleLowerCase("fa");
  return !q || [p.name, p.description, p.category, p.seller_name].some(v => String(v || "").toLocaleLowerCase("fa").includes(q));
}
const EYE_ICON = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>`;
function viewsBadge(p) {
  // Shown only when the database provides a counter (supabase-views-share.sql applied).
  if (typeof p.view_count !== "number") return "";
  return `<p class="card-views" title="تعداد بازدید">${EYE_ICON}<span>${p.view_count.toLocaleString("fa-IR")}</span></p>`;
}
function isNewProduct(p) {
  const t = Date.parse(p.created_at || ""); return Number.isFinite(t) && Date.now() - t < 7 * 24 * 60 * 60 * 1000;
}
function isFavorite(id) { try { return JSON.parse(localStorage.getItem("roostak-favorites") || "[]").includes(String(id)); } catch { return false; } }
function ratingBadge(p) { const r=state.ratings.get(String(p.id)); return r && r.count ? `<p class="rating-badge" aria-label="امتیاز ${r.avg.toLocaleString("fa-IR",{maximumFractionDigits:1})} از ۵">★ <span>${r.avg.toLocaleString("fa-IR",{maximumFractionDigits:1})}</span> <small>(${r.count.toLocaleString("fa-IR")})</small></p>` : ""; }
function sellerInitial(name) { return escapeHtml(String(name || "ر").trim().charAt(0) || "ر"); }
function shortPlace(p) { const t = String(p.product_address || p.seller_address || "").trim(); return t.length > 26 ? t.slice(0, 25) + "…" : t; }
function productCard(p) {
  const img = p.cover_url || (Array.isArray(p.images) && p.images[0]) || PLACEHOLDER_IMAGE;
  const seller = p.seller_name || "فروشنده محلی";
  const place = shortPlace(p);
  const avatar = p.seller_avatar
    ? `<img class="card-seller-avatar" src="${escapeHtml(p.seller_avatar)}" alt="" loading="lazy">`
    : `<span class="card-seller-avatar card-seller-initial" aria-hidden="true">${sellerInitial(seller)}</span>`;
  const badges = (p.is_featured ? `<span class="badge-featured">★ ویژه</span>` : "") + (isNewProduct(p) ? `<span class="badge-new">جدید</span>` : "");
  return `<article class="product-card" data-product-id="${escapeHtml(p.id)}" tabindex="0" role="button" aria-label="نمایش ${escapeHtml(p.name)}">${badges ? `<div class="card-badges">${badges}</div>` : ""}<button type="button" class="favorite-toggle ${isFavorite(p.id)?"is-favorite":""}" data-favorite-id="${escapeHtml(p.id)}" aria-label="${isFavorite(p.id)?"حذف از علاقه‌مندی‌ها":"ذخیره در علاقه‌مندی‌ها"}" title="علاقه‌مندی" tabindex="-1">${isFavorite(p.id)?"♥":"♡"}</button><div class="product-media"><img class="product-image" src="${escapeHtml(img)}" alt="${escapeHtml(p.name)}" loading="lazy" decoding="async"></div><div class="product-card-info"><h3>${escapeHtml(p.name)}</h3>${p.price ? `<p class="price">${escapeHtml(p.price)}</p>` : ""}<div class="card-seller">${avatar}<span>${escapeHtml(seller)}</span></div>${place ? `<p class="card-place">${PIN_ICON}<span>${escapeHtml(place)}</span></p>` : ""}${ratingBadge(p)}${viewsBadge(p)}</div></article>`;
}
let ROOSTAK_REGIONS = ["شهیدآباد","آوج","هرایین","چوبینه","قهوج","خسروآباد","آنلاین شاپ (همه جا)"];
function productRegion(p) {
  return String(p.product_region || "").trim();
}
function matchesSelectedRegion(p) {
  const productRegionValue = productRegion(p);
  // "همه مناطق" shows every approved product. An online-shop product is
  // visible in every village because it is available nationwide.
  if (!state.selectedRegion) return true;
  if (productRegionValue === "آنلاین شاپ (همه جا)") return true;
  return productRegionValue === state.selectedRegion;
}
function renderHome() {
  const top = state.products.filter(p => p.status === "approved" && p.is_available !== false && p.is_featured && matchesSearch(p) && matchesSelectedRegion(p));
  $("topProducts").innerHTML = top.length ? top.map(productCard).join("") : `${emptyState("⭐","هنوز محصول ویژه‌ای انتخاب نشده","محصولات برتر پس از تأیید و انتخاب توسط مدیر اینجا نمایش داده می‌شوند.")}`;
  const sellers = new Map();
  state.products.filter(p => p.status === "approved" && p.is_available !== false && p.seller_name && p.seller_is_top_seller === true).forEach(p => { if (!sellers.has(p.user_id)) sellers.set(p.user_id, { name:p.seller_name, avatar:p.seller_avatar, username:p.seller_username, address:p.seller_address, bio:p.seller_bio, social:p.seller_social, phone:p.seller_phone }); });
  state.sellerProfiles = sellers;
  $("topSellers").innerHTML = sellers.size ? [...sellers.entries()].slice(0,8).map(([id,s]) => `<button class="seller-tile" data-seller-id="${escapeHtml(id)}"><img class="seller-photo" src="${escapeHtml(s.avatar || PLACEHOLDER_IMAGE)}" alt=""><strong>${escapeHtml(s.name)}</strong></button>`).join("") : `${emptyState("🧑‍🌾","فروشنده‌های منتخب به‌زودی می‌آیند","فروشنده‌های برتر پس از انتخاب مدیر اینجا نمایش داده می‌شوند.")}`;
  renderCategorySections();
}

/* ---------- Live search dropdown (products + sellers) ---------- */
function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .replace(/[\u064A\u0649]/g, "\u06CC")          // ي ى -> ی
    .replace(/\u0643/g, "\u06A9")                  // ك -> ک
    .replace(/[\u0640\u200c\u200d\u200f\u200e]/g, "") // kashida, ZWNJ, ZWJ, direction marks
    .replace(/[\u064B-\u065F\u0670]/g, "")         // Arabic diacritics
    .replace(/[\u06F0-\u06F9]/g, d => String(d.charCodeAt(0) - 0x06F0))
    .replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660))
    .toLocaleLowerCase("fa")
    .replace(/\s+/g, " ")
    .trim();
}
function searchCatalog(query) {
  const q = normalizeText(query);
  if (!q) return { products: [], sellers: [] };
  const tokens = q.split(" ");
  const hit = (...fields) => { const hay = normalizeText(fields.filter(Boolean).join(" ")); return tokens.every(t => hay.includes(t)); };
  const live = state.products.filter(p => p.status === "approved" && p.is_available !== false);
  const products = live.filter(p => hit(p.name, p.seller_name, p.seller_username, p.category)).slice(0, 6);
  const seen = new Map();
  live.forEach(p => {
    const real = p.profiles?.display_name || p.profiles?.username;
    if (!real || seen.has(p.user_id)) return;
    if (hit(p.profiles?.display_name, p.profiles?.username)) seen.set(p.user_id, { id: p.user_id, name: p.profiles?.display_name || p.profiles?.username, username: p.profiles?.username, avatar: p.seller_avatar, count: 0 });
  });
  seen.forEach(s => { s.count = live.filter(p => p.user_id === s.id).length; });
  return { products, sellers: [...seen.values()].slice(0, 5) };
}
function renderSearchResults() {
  const box = $("searchResults"), input = $("searchInput");
  const query = input.value.trim();
  if (!query) { box.hidden = true; box.innerHTML = ""; input.setAttribute("aria-expanded", "false"); return; }
  const { products: foundProducts, sellers } = searchCatalog(query);
  const products = [...foundProducts].sort((a,b) => state.searchSort === "low" ? (Number(a.price)||0)-(Number(b.price)||0) : state.searchSort === "high" ? (Number(b.price)||0)-(Number(a.price)||0) : new Date(b.created_at||0)-new Date(a.created_at||0));
  let html = "";
  if (sellers.length) html += `<p class="search-group">فروشنده‌ها</p>` + sellers.map(s => `<button type="button" class="search-item" role="option" data-search-seller="${escapeHtml(s.id)}"><img src="${escapeHtml(s.avatar || PLACEHOLDER_IMAGE)}" alt="" class="search-thumb round"><span class="search-text"><strong>${escapeHtml(s.name)}</strong><small>${s.username ? "@" + escapeHtml(s.username) + " · " : ""}${s.count} محصول</small></span><span class="search-tag">فروشنده</span></button>`).join("");
  if (products.length) html += `<div class="search-products-head"><p class="search-group">محصولات</p><select id="searchSort" aria-label="مرتب‌سازی نتایج"><option value="newest" ${state.searchSort==="newest"?"selected":""}>جدیدترین</option><option value="low" ${state.searchSort==="low"?"selected":""}>ارزان‌ترین</option><option value="high" ${state.searchSort==="high"?"selected":""}>گران‌ترین</option></select></div>` + products.map(p => `<button type="button" class="search-item" role="option" data-search-product="${escapeHtml(p.id)}"><img src="${escapeHtml(p.cover_url || (Array.isArray(p.images) && p.images[0]) || PLACEHOLDER_IMAGE)}" alt="" class="search-thumb"><span class="search-text"><strong>${escapeHtml(p.name)}</strong><small>${escapeHtml(p.seller_name || "فروشنده محلی")} · ${escapeHtml(p.category || "")}</small><small class="search-price">${escapeHtml(p.price || "قیمت توافقی")}</small></span><span class="search-tag product">محصول</span></button>`).join("");
  if (!html) html = state.products.length ? `<p class="search-empty">نتیجه‌ای برای «${escapeHtml(query)}» پیدا نشد.</p>` : `<p class="search-empty">محصولات هنوز بارگذاری نشده‌اند؛ چند لحظه بعد دوباره امتحان کن.</p>`;
  box.innerHTML = html; box.hidden = false; input.setAttribute("aria-expanded", "true");
}
function closeSearchResults(clear = false) {
  const box = $("searchResults"); box.hidden = true; $("searchInput").setAttribute("aria-expanded", "false");
  if (clear) { $("searchInput").value = ""; box.innerHTML = ""; setSearchOpen(false); }
}
/* Collapsible search: the magnifier in the header opens the bar in place with an animation. */
let searchReadyTimer;
function setSearchOpen(open, focus = true) {
  const header = document.querySelector(".site-header");
  clearTimeout(searchReadyTimer);
  header.classList.toggle("search-open", open);
  $("searchToggle").setAttribute("aria-expanded", String(open));
  if (open) {
    searchReadyTimer = setTimeout(() => header.classList.add("search-ready"), 450); // lets the dropdown overflow once the animation ends
    if (focus) setTimeout(() => $("searchInput").focus({ preventScroll: true }), 160);
  } else {
    header.classList.remove("search-ready");
    closeSearchResults();
  }
}
$("searchToggle").addEventListener("click", () => {
  const open = !document.querySelector(".site-header").classList.contains("search-open");
  if (!open) closeSearchResults(true); else setSearchOpen(true);
});
document.addEventListener("click", e => {
  if (!document.querySelector(".site-header").classList.contains("search-open")) return;
  if (e.target.closest("#searchWrap, #searchToggle")) return;
  if (!$("searchInput").value.trim()) setSearchOpen(false);
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && document.querySelector(".site-header").classList.contains("search-open") && !modal.open) { closeSearchResults(true); $("searchToggle").focus(); }
});
function openSearchItem(item) {
  if (!item) return;
  const sellerId = item.dataset.searchSeller, productId = item.dataset.searchProduct;
  closeSearchResults(true); $("searchInput").blur();
  if (sellerId) showSeller(sellerId); else if (productId) showProduct(productId);
}
$("searchInput").addEventListener("input", renderSearchResults);
$("searchInput").addEventListener("focus", () => { if ($("searchInput").value.trim()) renderSearchResults(); });
$("searchInput").addEventListener("search", renderSearchResults);
$("searchResults").addEventListener("change", e => { if (e.target.id === "searchSort") { state.searchSort=e.target.value; renderSearchResults(); } });
$("searchInput").addEventListener("keydown", e => {
  const items = [...$("searchResults").querySelectorAll(".search-item")];
  const idx = items.indexOf(document.activeElement);
  if (e.key === "Escape") { closeSearchResults(); return; }
  if (e.key === "ArrowDown" && items.length) { e.preventDefault(); items[Math.min(idx + 1, items.length - 1)]?.focus(); }
  if (e.key === "Enter") { e.preventDefault(); openSearchItem(items[0]); }
});
$("searchResults").addEventListener("keydown", e => {
  const items = [...$("searchResults").querySelectorAll(".search-item")], idx = items.indexOf(document.activeElement);
  if (e.key === "ArrowDown") { e.preventDefault(); items[Math.min(idx + 1, items.length - 1)]?.focus(); }
  if (e.key === "ArrowUp") { e.preventDefault(); if (idx <= 0) $("searchInput").focus(); else items[idx - 1].focus(); }
  if (e.key === "Escape") { closeSearchResults(); $("searchInput").focus(); }
});
$("searchResults").addEventListener("click", e => openSearchItem(e.target.closest(".search-item")));
document.addEventListener("click", e => { if (!e.target.closest("#searchWrap")) closeSearchResults(); });

document.addEventListener("click", e => {
  const fav = e.target.closest("[data-favorite-id]");
  if (fav) { e.preventDefault(); e.stopPropagation(); toggleFavorite(fav.dataset.favoriteId); fav.classList.toggle("is-favorite", isFavorite(fav.dataset.favoriteId)); fav.textContent=isFavorite(fav.dataset.favoriteId)?"♥":"♡"; fav.setAttribute("aria-label",isFavorite(fav.dataset.favoriteId)?"حذف از علاقه‌مندی‌ها":"ذخیره در علاقه‌مندی‌ها"); return; }
  const seller = e.target.closest("[data-seller-id]");
  if (seller) { showSeller(seller.dataset.sellerId); return; }
  const card = e.target.closest(".product-card");
  if (card) showProduct(card.dataset.productId);
});
document.addEventListener("keydown", e => {
  if ((e.key === "Enter" || e.key === " ") && e.target.matches(".product-card")) { e.preventDefault(); showProduct(e.target.dataset.productId); }
  if ((e.key === "Enter" || e.key === " ") && e.target.matches("[data-seller-id]")) { e.preventDefault(); showSeller(e.target.dataset.sellerId); }
});
function toggleFavorite(id) { let ids=[]; try { ids=JSON.parse(localStorage.getItem("roostak-favorites")||"[]"); } catch {} ids=ids.map(String); const key=String(id); const exists=ids.includes(key); ids=exists?ids.filter(x=>x!==key):[...ids,key]; localStorage.setItem("roostak-favorites",JSON.stringify(ids)); toast(exists?"از علاقه‌مندی‌ها حذف شد.":"به علاقه‌مندی‌های این گوشی اضافه شد."); }
function showLegalPage() { openModal("قوانین و راهنمای روستاک", `<article class="legal-content"><h3>راهنمای خرید و فروش</h3><p>روستاک فضایی برای معرفی محصولات و خدمات محلی است. پیش از پرداخت، مشخصات، قیمت، روش تحویل و هویت فروشنده را مستقیم بررسی کنید.</p><h3>شرایط فروش</h3><ul><li>فروشنده باید اطلاعات واقعی و توضیحات دقیق ارائه کند.</li><li>قیمت، مقدار، تاریخ تولید/انقضا و شرایط نگهداری را شفاف بنویسید.</li><li>از پرداخت پیش از اطمینان از فروشنده و توافق روشن دربارهٔ تحویل خودداری کنید.</li><li>در صورت مشاهدهٔ محتوای نادرست یا مشکوک، از گزینهٔ گزارش تخلف استفاده کنید.</li></ul><h3>محصولات ممنوع</h3><p>ثبت کالاهای غیرقانونی، داروهای بدون مجوز، مواد مخدر، سلاح، کالای تقلبی، محصولات خطرناک و هر محصول ممنوع طبق قوانین محل مجاز نیست.</p><h3>عرقیجات، سرکه و خوراکی‌ها</h3><ul><li>ترکیبات، مواد اولیه، حجم/وزن، تاریخ تولید و شرایط نگهداری را درست درج کنید.</li><li>از ادعای درمان بیماری یا جایگزین‌کردن محصول با دارو خودداری کنید.</li><li>عرقیجات و خوراکی‌ها باید بهداشتی و مطابق مقررات مربوط تولید و عرضه شوند؛ محصول دست‌ساز به‌معنای معافیت از الزامات ایمنی نیست.</li><li>در صورت نداشتن مجوز یا اطمینان از ایمنی، محصول را منتشر نکنید.</li></ul><p class="form-note">این راهنما جایگزین مشاورهٔ حقوقی یا مقررات رسمی نیست.</p></article>`); }
function digitsOnlyPhone(phone) { return String(phone||"").replace(/[^0-9+]/g, "").replace(/^00/, "+"); }
function contactActions(phone, social) { const tel=digitsOnlyPhone(phone); let html=""; if(tel) html+=`<a class="contact-action call-action" href="tel:${escapeHtml(tel)}">☎ تماس مستقیم</a>`; const url=safeUrl(social); if(url && /t\.me|telegram\.me/i.test(url)) html+=`<a class="contact-action social-action telegram-action" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">تلگرام</a>`; if(url && /rubika\.ir|rubika\.app/i.test(url)) html+=`<a class="contact-action social-action rubika-action" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">روبیکا</a>`; return html?`<div class="contact-actions">${html}</div>`:""; }
async function loadRatings() { if(!state.client)return; try { const {data,error}=await state.client.from("product_ratings").select("product_id,rating,user_id"); if(error)throw error; const grouped=new Map(); state.ratings.clear(); state.myRatings.clear(); (data||[]).forEach(row=>{const key=String(row.product_id),v=grouped.get(key)||{sum:0,count:0};v.sum+=Number(row.rating);v.count++;grouped.set(key,v);if(state.user&&row.user_id===state.user.id)state.myRatings.set(key,Number(row.rating));}); grouped.forEach((v,k)=>state.ratings.set(k,{avg:v.sum/v.count,count:v.count})); renderHome(); } catch(e) { console.warn("Ratings unavailable; run supabase-roostak-enhancements.sql",e.message); } }
async function rateProduct(productId, rating) { if(!state.user){closeModal();return showAuth("login");} const {error}=await state.client.from("product_ratings").upsert({product_id:productId,user_id:state.user.id,rating},{onConflict:"product_id,user_id"}); if(error){toast("ثبت امتیاز انجام نشد؛ migration قابلیت‌ها را در Supabase اجرا کن.");return;} state.myRatings.set(String(productId),rating); await loadRatings(); showProduct(productId); toast("امتیازت ثبت شد؛ ممنون!"); }
async function reportProduct(p) { const reason=prompt("دلیل گزارش را انتخاب یا بنویس (مثلاً اطلاعات نادرست، کالای ممنوع یا محتوای نامناسب):"); if(!reason||!reason.trim())return; const {error}=await state.client.from("product_reports").insert({product_id:p.id,reporter_id:state.user?.id||null,reason:reason.trim().slice(0,500)}); if(error){toast("گزارش ثبت نشد؛ migration قابلیت‌ها را در Supabase اجرا کن.");return;} toast("گزارشت برای بررسی ثبت شد. ممنون."); }
async function showSeller(id) {
  let profileInfo = null;
  try { const {data,error}=await state.client.from("profiles").select("id,username,display_name,avatar_url,bio,phone,phone_public,address,social,social_public").eq("id",id).maybeSingle(); if(!error) profileInfo=data; } catch(e) { console.warn("Seller profile unavailable",e); }
  const products = state.products.filter(p => String(p.user_id) === String(id) && p.status === "approved" && p.is_available !== false);
  const seller = products[0] || null;
  const info = profileInfo ? {name:profileInfo.display_name,avatar:profileInfo.avatar_url,username:profileInfo.username,address:profileInfo.address,bio:profileInfo.bio,social:profileInfo.social_public ? profileInfo.social : null,phone:profileInfo.phone_public ? profileInfo.phone : null} : (state.sellerProfiles.get(id) || (seller ? {name:seller.seller_name,avatar:seller.seller_avatar,username:seller.seller_username,address:seller.seller_address,bio:seller.seller_bio,social:seller.seller_social,phone:seller.seller_phone} : {}));
  const safePhone = info.phone ? `<div class="detail-line"><strong>تلفن عمومی:</strong><a href="tel:${escapeHtml(info.phone)}">${escapeHtml(info.phone)}</a></div>` : "";
  const safeAddress = info.address ? `<div class="detail-line"><strong>محل فعالیت:</strong><span>${escapeHtml(info.address)}</span></div>` : "";
  const socialUrl = safeUrl(info.social);
  const safeSocial = info.social ? `<div class="detail-line"><strong>شبکه اجتماعی:</strong>${socialUrl ? `<a href="${escapeHtml(socialUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(info.social)}</a>` : `<span>${escapeHtml(info.social)}</span>`}</div>` : "";
  openModal(info.name || "فروشندهٔ روستاک", `<div class="seller-profile-card"><img class="seller-profile-avatar" src="${escapeHtml(info.avatar || PLACEHOLDER_IMAGE)}" alt="عکس پروفایل فروشنده"><h3>${escapeHtml(info.name || "فروشندهٔ محلی")}</h3>${info.username ? `<p class="form-note">@${escapeHtml(info.username)}</p>` : ""}${info.bio ? `<p class="seller-bio">${escapeHtml(info.bio)}</p>` : ""}<div class="detail-list">${safeAddress}${safePhone}${safeSocial}</div></div><h3 class="seller-products-title">محصولات این فروشنده</h3><div class="seller-products-grid">${products.length ? products.map(p=>`<button class="seller-product-mini" data-seller-product="${escapeHtml(p.id)}"><img src="${escapeHtml(p.cover_url || (Array.isArray(p.images)&&p.images[0]) || PLACEHOLDER_IMAGE)}" alt=""><span>${escapeHtml(p.name)}</span><b>${escapeHtml(p.price || "قیمت توافقی")}</b></button>`).join("") : `<p class="empty-state">این فروشنده فعلاً محصول تأییدشده‌ای ندارد.</p>`}</div>`);
}
modalBody.addEventListener("click", e => { const product=e.target.closest("[data-seller-product]"); if(product){ const id=product.dataset.sellerProduct; closeModal(); showProduct(id); } });

async function showProduct(id) {
  const p = state.products.find(x => String(x.id) === String(id));
  if (!p) return;
  const images = (Array.isArray(p.images) ? p.images : []).filter(Boolean);
  const gallery = [...new Set([p.cover_url, ...images].filter(Boolean))];
  const heroImage = gallery[0] || PLACEHOLDER_IMAGE;
  const phone = p.seller_phone || "";
  const social = p.seller_social || "";
  const address = p.product_address || p.seller_address || "";
  const socialUrl = safeUrl(social);
  const currentRating=state.myRatings.get(String(p.id))||0; const agg=state.ratings.get(String(p.id));
  openModal(p.name, `
    <div class="product-detail-layout">
      <section class="product-gallery">
        <div class="gallery-stage">
          <img class="product-detail-image" id="productHeroImage" src="${escapeHtml(heroImage)}" alt="${escapeHtml(p.name)}">
          ${gallery.length>1?`<span class="gallery-counter" id="galleryCounter">${(1).toLocaleString("fa-IR")} / ${gallery.length.toLocaleString("fa-IR")}</span><div class="gallery-dots">${gallery.map((_,i)=>`<button type="button" class="gallery-dot ${i===0?'active':''}" data-gallery-image="${i}" aria-label="نمایش تصویر ${i+1}"></button>`).join('')}</div>`:''}
        </div>
        ${gallery.length>1?`<div class="product-thumbnails">${gallery.map((src,i)=>`<button type="button" class="product-thumb ${i===0?'active':''}" data-gallery-image="${i}" aria-label="نمایش تصویر ${i+1}"><img src="${escapeHtml(src)}" alt=""></button>`).join('')}</div>`:''}
      </section>
      <section class="product-detail-main">
        <div class="product-detail-kicker"><span>${escapeHtml(p.category || 'محصول محلی')}</span><span>روستاک</span></div>
        <h3 class="product-detail-name">${escapeHtml(p.name)}</h3>
        <div class="product-detail-price">${escapeHtml(p.price || 'قیمت توافقی')}</div>
        ${agg?`<p class="detail-rating">★ ${agg.avg.toLocaleString("fa-IR",{maximumFractionDigits:1})} از ۵ <small>(${agg.count.toLocaleString("fa-IR")} امتیاز)</small></p>`:""}
        <div class="product-detail-description"><h4>دربارهٔ محصول</h4><p>${escapeHtml(p.description || "فروشنده توضیحی برای این محصول ثبت نکرده است.")}</p></div>
        <div class="product-detail-actions"><button type="button" class="btn btn-primary" id="startProductChat">✉ گفت‌وگو با فروشنده</button><button type="button" class="btn btn-outline" id="favoriteDetailBtn">${isFavorite(p.id)?"♥ ذخیره‌شده":"♡ علاقه‌مندی"}</button></div>
      </section>
    </div>
    <section class="product-info-panel"><h4>اطلاعات فروشنده</h4>
      <button type="button" class="seller-detail seller-detail-clickable" data-seller-id="${escapeHtml(p.user_id)}"><img src="${escapeHtml(p.seller_avatar || PLACEHOLDER_IMAGE)}" alt=""><span><strong>${escapeHtml(p.seller_name || "فروشنده محلی")}</strong><small>مشاهدهٔ پروفایل و سایر محصولات ←</small></span></button>
      <div class="product-contact-grid">
        ${address?`<div class="product-meta"><span>⌖</span><div><small>محل فروش</small><strong>${escapeHtml(address)}</strong></div></div>`:''}
        ${phone?`<div class="product-meta"><span>☎</span><div><small>شماره تماس عمومی</small><strong><a href="tel:${escapeHtml(digitsOnlyPhone(phone))}">${escapeHtml(phone)}</a></strong></div></div>`:''}
        ${social?`<div class="product-meta"><span>◎</span><div><small>شبکه اجتماعی</small><strong>${socialUrl?`<a href="${escapeHtml(socialUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(social)}</a>`:escapeHtml(social)}</strong></div></div>`:''}
        ${!address&&!phone&&!social?'<p class="form-note">فروشنده اطلاعات تماس عمومی ثبت نکرده؛ می‌توانی از گفت‌وگوی داخل سایت استفاده کنی.</p>':''}
      </div>
      ${contactActions(phone, social)}
    </section>
    <section class="product-rating-panel"><div><h4>نظرت دربارهٔ این محصول؟</h4><p class="form-note">امتیازت به دیگر خریداران کمک می‌کند.</p></div><div class="rate-product"><div class="star-picker" role="group" aria-label="امتیاز از یک تا پنج">${[1,2,3,4,5].map(n=>`<button type="button" data-rate="${n}" class="star-button ${n<=currentRating?"selected":""}" aria-label="${n} ستاره">★</button>`).join("")}</div></div></section>
    <div class="product-extra-actions"><button type="button" class="btn btn-outline" id="reportProductBtn">⚑ گزارش تخلف</button></div>
    <div class="sticky-cta"><button type="button" class="btn btn-primary" id="startProductChatSticky">✉ ارتباط با فروشنده</button>${phone?`<a class="btn btn-outline" href="tel:${escapeHtml(digitsOnlyPhone(phone))}">☎ تماس</a>`:''}</div>
  `);
  modal.classList.add("product-modal");
  modalBody.querySelectorAll("[data-rate]").forEach(btn=>btn.addEventListener("click",()=>rateProduct(p.id,Number(btn.dataset.rate))));
  let galleryIndex = 0;
  const setGallery = (i) => {
    if (gallery.length < 2) return;
    galleryIndex = (i + gallery.length) % gallery.length;
    const img = $("productHeroImage"); img.src = gallery[galleryIndex]; img.classList.remove("swap"); void img.offsetWidth; img.classList.add("swap");
    modalBody.querySelectorAll(".product-thumb").forEach((x, k) => x.classList.toggle("active", k === galleryIndex));
    modalBody.querySelectorAll(".gallery-dot").forEach((x, k) => x.classList.toggle("active", k === galleryIndex));
    const c = $("galleryCounter"); if (c) c.textContent = `${(galleryIndex + 1).toLocaleString("fa-IR")} / ${gallery.length.toLocaleString("fa-IR")}`;
  };
  modalBody.querySelectorAll("[data-gallery-image]").forEach(btn => btn.addEventListener("click", () => setGallery(Number(btn.dataset.galleryImage))));
  const stage = modalBody.querySelector(".gallery-stage"); let touchX = null, touchY = null;
  stage?.addEventListener("touchstart", e => { touchX = e.touches[0].clientX; touchY = e.touches[0].clientY; }, { passive: true });
  stage?.addEventListener("touchend", e => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX, dy = e.changedTouches[0].clientY - touchY; touchX = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) setGallery(galleryIndex + (dx < 0 ? 1 : -1)); // RTL: swipe left = next
  }, { passive: true });
  $("favoriteDetailBtn")?.addEventListener("click",()=>{toggleFavorite(p.id);showProduct(p.id);});
  $("reportProductBtn")?.addEventListener("click",()=>reportProduct(p));
  $("startProductChat")?.addEventListener("click",()=>startProductChat(p));
  $("startProductChatSticky")?.addEventListener("click",()=>startProductChat(p));
  const shareBtn = $("modalShare"); if (shareBtn) { shareBtn.dataset.productId = p.id; shareBtn.hidden = false; }
  trackView(p);
}

/* ---------- Buyer / seller messaging ---------- */
function chatError(err){ const m=String(err?.message||''); if(/relation .* does not exist|schema cache/i.test(m)) return 'اول فایل supabase-roostak-chat.sql را در SQL Editor اجرا کن.'; if(/row-level security|permission denied/i.test(m)) return 'دسترسی چت از دیتابیس تأیید نشد؛ سیاست‌های امنیتی چت را بررسی کن.'; return m || 'ارتباط با سرویس پیام‌رسان برقرار نشد.'; }
async function startProductChat(product){
  if(!state.user) { closeModal(); return showAuth('login'); }
  if(state.user.id===product.user_id){ toast('این محصول برای خودت است؛ نمی‌توانی به خودت پیام بدهی.'); return; }
  const btn=$('startProductChat'); if(btn) btn.disabled=true;
  try{
    let {data,error}=await state.client.from('roostak_conversations').select('id,buyer_hidden_at,seller_hidden_at').eq('product_id',product.id).eq('buyer_id',state.user.id).maybeSingle();
    if(error) throw error;
    if(!data){ const result=await state.client.from('roostak_conversations').insert({product_id:product.id,buyer_id:state.user.id,seller_id:product.user_id}).select('id').single(); if(result.error && result.error.code==='23505'){ const retry=await state.client.from('roostak_conversations').select('id').eq('product_id',product.id).eq('buyer_id',state.user.id).single(); if(retry.error) throw retry.error; data=retry.data; } else if(result.error) throw result.error; else data=result.data; }
    if(data.buyer_hidden_at || data.seller_hidden_at){ const {error:restoreError}=await state.client.rpc('roostak_restore_conversation',{p_conversation_id:data.id}); if(restoreError) throw restoreError; }
    await openChat(data.id);
  }catch(err){toast(chatError(err)); if(btn)btn.disabled=false;}
}
async function updateUnreadBadge(){
  const badge=$('messageUnread');if(!badge||!state.user||!state.client)return;
  try{const {data,error}=await state.client.from('roostak_messages').select('id,sender_id,conversation_id,roostak_conversations!inner(buyer_id,seller_id,buyer_hidden_at,seller_hidden_at)').is('read_at',null).neq('sender_id',state.user.id);if(error)throw error;const count=(data||[]).filter(m=>{const c=m.roostak_conversations;return c&&(c.buyer_id===state.user.id?!c.buyer_hidden_at:!c.seller_hidden_at);}).length;badge.hidden=!count;badge.textContent=count>99?'۹۹+':String(count);badge.classList.toggle('has-count',count>0);}catch(e){console.warn('Unread count:',e);}
}
async function showInbox(){
  if(!state.user)return showAuth('login');
  openModal('پیام‌های من','<div class="chat-loading">در حال دریافت گفتگوها…</div>');
  try{
    const {data,error}=await state.client.from('roostak_conversations').select('id,product_id,buyer_id,seller_id,buyer_hidden_at,seller_hidden_at,last_message_at,products(name,cover_url,price),buyer:profiles!roostak_conversations_buyer_id_fkey(display_name,avatar_url),seller:profiles!roostak_conversations_seller_id_fkey(display_name,avatar_url)').or(`buyer_id.eq.${state.user.id},seller_id.eq.${state.user.id}`).order('last_message_at',{ascending:false,nullsFirst:false});
    if(error)throw error;
    const rows=(data||[]).filter(c=>c.buyer_id===state.user.id?!c.buyer_hidden_at:!c.seller_hidden_at);
    if(!rows.length){modalBody.innerHTML='<div class="chat-empty"><span>✉</span><h3>هنوز گفت‌وگویی نداری</h3><p>از صفحهٔ هر محصول می‌توانی مستقیم به فروشنده پیام بدهی.</p></div>';await updateUnreadBadge();return;}
    const ids=rows.map(c=>c.id);
    const msgRes=await state.client.from('roostak_messages').select('conversation_id,sender_id,body,created_at,read_at').in('conversation_id',ids).order('created_at',{ascending:true}).limit(3000);
    if(msgRes.error)throw msgRes.error;
    const grouped=new Map();(msgRes.data||[]).forEach(m=>{if(!grouped.has(m.conversation_id))grouped.set(m.conversation_id,[]);grouped.get(m.conversation_id).push(m);});
    let totalUnread=0;
    const enriched=rows.map(c=>{const msgs=grouped.get(c.id)||[],first=msgs[0],last=msgs[msgs.length-1],unread=msgs.filter(m=>m.sender_id!==state.user.id&&!m.read_at).length;totalUnread+=unread;return {...c,_first:first,_last:last,_unread:unread};});
    enriched.sort((a,b)=>new Date(b._last?.created_at||b.last_message_at||0)-new Date(a._last?.created_at||a.last_message_at||0));
    const badge=$('messageUnread');if(badge){badge.hidden=!totalUnread;badge.textContent=totalUnread>99?'۹۹+':String(totalUnread);badge.classList.toggle('has-count',totalUnread>0);}
    modalBody.innerHTML=`<div class="inbox-list">${enriched.map(c=>{const other=c.buyer_id===state.user.id?c.seller:c.buyer;const direction=c._first?.sender_id===state.user.id?'ارسالی':'دریافتی';const preview=c._last?.body||'هنوز پیامی ارسال نشده';const stamp=c._last?.created_at||c.last_message_at;return `<div class="inbox-item"><button class="inbox-open" data-open-chat="${escapeHtml(c.id)}"><img src="${escapeHtml(other?.avatar_url||PLACEHOLDER_IMAGE)}" alt=""><span class="inbox-copy"><strong>${escapeHtml(other?.display_name||'کاربر روستاک')}</strong><small>${escapeHtml(c.products?.name||'محصول')} · <b class="inbox-direction">${direction}</b></small><small class="inbox-preview">${escapeHtml(preview)}</small><small class="inbox-time">${stamp?new Date(stamp).toLocaleString('fa-IR'):'گفت‌وگوی جدید'}</small></span>${c._unread?`<i class="inbox-unread">${c._unread>99?'۹۹+':c._unread}</i>`:''}<span class="inbox-arrow">‹</span></button><button class="inbox-delete" type="button" data-delete-chat="${escapeHtml(c.id)}" aria-label="حذف گفتگو" title="حذف گفتگو">حذف</button></div>`;}).join('')}</div>`;
  }catch(err){modalBody.innerHTML=`<p class="error-text">${escapeHtml(chatError(err))}</p>`;}
}
function confirmDeleteChat(conversationId){
  state.pendingDeleteConversation=conversationId;
  openModal('حذف گفتگو',`<div class="chat-delete-confirm"><div class="chat-delete-icon">!</div><h3>از پاک کردن این چت مطمئنی؟</h3><p>با تأیید تو، گفتگو و تمام پیام‌های آن برای هر دو طرف به‌صورت دائمی از دیتابیس حذف می‌شوند. این کار قابل بازگشت نیست.</p><div class="chat-delete-actions"><button class="btn chat-delete-red" type="button" data-confirm-delete>حذف</button><button class="btn chat-delete-green" type="button" data-cancel-delete>بازگشت</button></div></div>`);
}
async function deleteOwnChat(){
  const id=state.pendingDeleteConversation;if(!id)return;
  const btn=modalBody.querySelector('[data-confirm-delete]');if(btn)btn.disabled=true;
  try{const {error}=await state.client.rpc('roostak_delete_conversation_permanently',{p_conversation_id:id});if(error)throw error;state.pendingDeleteConversation=null;toast('گفتگو و پیام‌های آن برای همیشه حذف شدند.');await showInbox();}
  catch(err){toast(chatError(err));if(btn)btn.disabled=false;}
}
async function openChat(conversationId){
  state.activeConversation=conversationId;
  if(state.chatChannel){state.client.removeChannel(state.chatChannel);state.chatChannel=null;}
  if(state.chatPoll){clearInterval(state.chatPoll);state.chatPoll=null;}
  openModal('گفت‌وگوی روستاک','<div class="chat-loading">در حال بارگذاری پیام‌ها…</div>');
  try{
    const {data:conv,error:ce}=await state.client.from('roostak_conversations').select('id,product_id,buyer_id,seller_id,products(name,cover_url)').eq('id',conversationId).single(); if(ce)throw ce;
    const otherId=conv.buyer_id===state.user.id?conv.seller_id:conv.buyer_id;
    const {data:person}=await state.client.from('profiles').select('display_name,avatar_url').eq('id',otherId).maybeSingle();
    modalBody.innerHTML=`<div class="chat-shell"><div class="chat-product"><img src="${escapeHtml(conv.products?.cover_url||PLACEHOLDER_IMAGE)}" alt=""><span><strong>${escapeHtml(conv.products?.name||'محصول')}</strong><small>گفت‌وگوی خصوصی خریدار و فروشنده</small></span></div><div class="chat-tools"><button type="button" class="btn btn-outline" data-chat-block="${escapeHtml(otherId)}" data-chat-person="${escapeHtml(person?.display_name||'این کاربر')}">مسدود کردن کاربر</button><button type="button" class="btn btn-outline" data-chat-report="${escapeHtml(otherId)}" data-chat-person="${escapeHtml(person?.display_name||'این کاربر')}" data-chat-conversation="${escapeHtml(conversationId)}">گزارش تخلف</button></div><div class="chat-messages" id="chatMessages" aria-live="polite"><p class="chat-loading">در حال دریافت پیام‌ها…</p></div><form id="chatForm" class="chat-compose"><textarea id="chatInput" rows="1" maxlength="2000" placeholder="پیامت را بنویس…" required></textarea><button class="btn btn-primary" type="submit" aria-label="ارسال پیام">ارسال</button></form><p class="chat-footnote">لطفاً اطلاعات حساس یا رمز عبور را در پیام‌ها ارسال نکن.</p></div>`;
    const load=async()=>{const {data,error}=await state.client.from('roostak_messages').select('id,sender_id,body,created_at,read_at').eq('conversation_id',conversationId).order('created_at',{ascending:true}).limit(300);if(error)throw error;const root=$('chatMessages');if(!root)return;root.innerHTML=(data||[]).map(m=>{const mine=m.sender_id===state.user.id;const direction=mine?'ارسالی':'دریافتی';const status=mine?(m.read_at?' · خوانده‌شده':' · در انتظار خواندن'):'';return `<div class="chat-bubble ${mine?'mine':'theirs'}"><p>${escapeHtml(m.body).replace(/\n/g,'<br>')}</p><small><span class="chat-direction">${direction}</span>${status} · ${new Date(m.created_at).toLocaleTimeString('fa-IR',{hour:'2-digit',minute:'2-digit'})}</small></div>`;}).join('')||'<p class="chat-empty-inline">اولین پیام این گفت‌وگو را بفرست.</p>';root.scrollTop=root.scrollHeight;const unread=(data||[]).filter(m=>m.sender_id!==state.user.id&&!m.read_at).map(m=>m.id);if(unread.length) await state.client.from('roostak_messages').update({read_at:new Date().toISOString()}).in('id',unread);};
    await load();
    $('chatForm').addEventListener('submit',async e=>{e.preventDefault();const input=$('chatInput'),send=e.submitter,body=input.value.trim();if(!body)return;send.disabled=true;try{const {data:blocked,error:blockError}=await state.client.from('roostak_user_blocks').select('blocker_id').or(`and(blocker_id.eq.${state.user.id},blocked_id.eq.${otherId}),and(blocker_id.eq.${otherId},blocked_id.eq.${state.user.id})`).limit(1);if(blockError)throw blockError;if(blocked?.length){toast('ارسال پیام ممکن نیست؛ یکی از کاربران این ارتباط را مسدود کرده است.');return;}const {data:sentMessage,error}=await state.client.from('roostak_messages').insert({conversation_id:conversationId,sender_id:state.user.id,body}).select('id').single();if(error)throw error;input.value='';await load();try{await state.client.functions.invoke('send-chat-push',{body:{conversationId,messageId:sentMessage.id}});}catch(pushErr){console.warn('Push send was not confirmed; chat message itself was sent.',pushErr?.message||pushErr);}}catch(err){toast(chatError(err));}finally{send.disabled=false;input.focus();}});
    state.chatChannel=state.client.channel('roostak-chat-'+conversationId).on('postgres_changes',{event:'*',schema:'public',table:'roostak_messages',filter:`conversation_id=eq.${conversationId}`},()=>load().catch(()=>{})).subscribe();
    state.chatPoll=setInterval(()=>{if(state.activeConversation===conversationId&&modal.open)load().catch(()=>{});else{clearInterval(state.chatPoll);state.chatPoll=null;}},12000);
  }catch(err){modalBody.innerHTML=`<p class="error-text">${escapeHtml(chatError(err))}</p>`;}
}
modalBody.addEventListener('click',async e=>{const del=e.target.closest('[data-delete-chat]');if(del){confirmDeleteChat(del.dataset.deleteChat);return;}if(e.target.closest('[data-confirm-delete]')){deleteOwnChat();return;}if(e.target.closest('[data-cancel-delete]')){state.pendingDeleteConversation=null;showInbox();return;}const block=e.target.closest('[data-chat-block]');if(block){const person=block.dataset.chatPerson||'این کاربر';if(!confirm(`کاربر «${person}» مسدود شود؟ دیگر نمی‌توانید به هم پیام بدهید.`))return;try{const {error}=await state.client.from('roostak_user_blocks').upsert({blocker_id:state.user.id,blocked_id:block.dataset.chatBlock},{onConflict:'blocker_id,blocked_id'});if(error)throw error;toast('کاربر مسدود شد.');await showInbox();}catch(err){toast(chatError(err));}return;}const report=e.target.closest('[data-chat-report]');if(report){const who=report.dataset.chatPerson||'کاربر';openModal('گزارش تخلف',`<form id="reportUserForm" class="form-stack"><p>گزارش دربارهٔ ${escapeHtml(who)}</p><label>دلیل گزارش<select name="reason" required><option value="">انتخاب کن</option><option>مزاحمت یا پیام نامناسب</option><option>کلاهبرداری یا اطلاعات گمراه‌کننده</option><option>نقض قوانین روستاک</option><option>سایر موارد</option></select></label><label>توضیحات (اختیاری)<textarea name="details" rows="3" maxlength="1500"></textarea></label><button class="btn btn-primary" type="submit">ثبت گزارش</button></form>`);$('reportUserForm').addEventListener('submit',async ev=>{ev.preventDefault();const fd=new FormData(ev.currentTarget);try{const {error}=await state.client.from('roostak_reports').insert({reporter_id:state.user.id,reported_user_id:report.dataset.chatReport,conversation_id:report.dataset.chatConversation,reason:String(fd.get('reason')),details:String(fd.get('details')||'')});if(error)throw error;toast('گزارش ثبت شد.');closeModal();}catch(err){toast(chatError(err));}});return;}const b=e.target.closest('[data-open-chat]');if(b)openChat(b.dataset.openChat);});
modal.addEventListener('close',()=>{state.activeConversation=null;if(state.chatChannel){state.client?.removeChannel(state.chatChannel);state.chatChannel=null;}if(state.chatPoll){clearInterval(state.chatPoll);state.chatPoll=null;}});

/* ---------- View counter, sharing and shared-link opening ---------- */
async function loadViewCounts() {
  try {
    const { data, error } = await state.client.from("products").select("id,view_count").eq("status", "approved");
    if (error || !Array.isArray(data)) return; // column not created yet: simply hide the counters
    const counts = new Map(data.map(r => [String(r.id), r.view_count]));
    let any = false;
    state.products.forEach(p => { const v = counts.get(String(p.id)); if (typeof v === "number") { p.view_count = v; any = true; } });
    if (any) renderHome();
  } catch (e) { console.warn(e); }
}
function updateCardViews(p) {
  document.querySelectorAll(`.product-card[data-product-id="${CSS.escape(String(p.id))}"] .card-views span`).forEach(el => { el.textContent = p.view_count.toLocaleString("fa-IR"); });
}
async function trackView(p) {
  if (!state.client || typeof p.view_count !== "number") return;
  if (state.user && state.user.id === p.user_id) return; // owner's own views are not counted
  const KEY = "roostak-viewed", WINDOW = 6 * 60 * 60 * 1000; // one count per product per 6 hours per browser
  let seen = {}; try { seen = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch {}
  const now = Date.now();
  if (seen[p.id] && now - seen[p.id] < WINDOW) return;
  try {
    const { data, error } = await state.client.rpc("increment_product_view", { p_id: p.id });
    if (error) return;
    p.view_count = typeof data === "number" ? data : p.view_count + 1;
    updateCardViews(p);
    Object.keys(seen).forEach(k => { if (now - seen[k] > WINDOW) delete seen[k]; });
    seen[p.id] = now; localStorage.setItem(KEY, JSON.stringify(seen));
  } catch (e) { console.warn(e); }
}
function productShareURL(id) {
  const url = new URL(location.href); url.search = ""; url.hash = ""; url.searchParams.set("product", id); return url.href;
}
async function copyText(text) {
  try { if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return true; } } catch {}
  try {
    const ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;opacity:0;top:0;left:0";
    document.body.appendChild(ta); ta.select(); const ok = document.execCommand("copy"); ta.remove(); return ok;
  } catch { return false; }
}
async function shareProduct(id) {
  const p = state.products.find(x => String(x.id) === String(id)); if (!p) return;
  const url = productShareURL(p.id);
  const data = { title: `${p.name} | روستاک`, text: `${p.name}${p.price ? " — " + p.price : ""}\nاز ${p.seller_name || "فروشنده محلی"} در روستاک`, url };
  if (navigator.share) {
    try { await navigator.share(data); return; } catch (e) { if (e && e.name === "AbortError") return; }
  }
  toast((await copyText(url)) ? "لینک محصول کپی شد." : "کپی نشد؛ لینک: " + url);
}
$("modalShare").addEventListener("click", e => { const id = e.currentTarget.dataset.productId; if (id) shareProduct(id); });
function openSharedProductFromURL() {
  let id = null, chatId = null; try { const u=new URL(location.href); id=u.searchParams.get("product"); chatId=u.searchParams.get("chat"); } catch { return; }
  if(chatId){history.replaceState(null,"",location.pathname+location.hash);if(state.user)openChat(chatId);else toast("برای دیدن پیام، وارد حساب روستاک شو.");return;}
  if (!id) return;
  history.replaceState(null, "", location.pathname + location.hash);
  if (state.products.some(p => String(p.id) === String(id))) showProduct(id);
  else toast("این محصول دیگر در دسترس نیست.");
}

function showAuth(mode = "login") {
  state.authMode = mode; showMain("auth");
  const signup = mode === "signup";
  const passwordFields = signup ? `
    <div class="field auth-field"><label for="password">رمز عبور</label><div class="input-wrap"><input id="password" name="password" type="password" autocomplete="new-password" minlength="5" required placeholder="حداقل ۵ نویسه"><button class="pw-toggle" type="button" data-toggle-password="password" aria-label="نمایش رمز عبور" aria-pressed="false"><svg viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg></button></div><span class="field-msg" id="passwordMsg"></span></div>
    <div class="field auth-field"><label for="confirmPassword">تکرار رمز عبور</label><div class="input-wrap"><input id="confirmPassword" name="confirmPassword" type="password" autocomplete="new-password" minlength="5" required placeholder="رمز را دوباره وارد کن"><button class="pw-toggle" type="button" data-toggle-password="confirmPassword" aria-label="نمایش رمز عبور" aria-pressed="false"><svg viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg></button></div><span class="field-msg" id="confirmMsg"></span></div>` : `
    <div class="field auth-field"><label for="password">رمز عبور</label><div class="input-wrap"><input id="password" name="password" type="password" autocomplete="current-password" minlength="5" required placeholder="رمز عبور"><button class="pw-toggle" type="button" data-toggle-password="password" aria-label="نمایش رمز عبور" aria-pressed="false"><svg viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg></button></div><span class="field-msg" id="passwordMsg"></span></div>`;
  $("authMain").innerHTML = `<section class="auth-shell"><aside class="auth-visual"><div class="auth-brand"><img src="./assets/brand-mark.png" alt=""> روستاک</div><div class="auth-pitch"><h2>${signup ? "از محصولت، یک داستان بساز." : "خوش برگشتی به بازار محلی."}</h2><p>محصولات و هنر محلی؛ ارتباط مستقیم و ساده با آدم‌های پشت آن‌ها.</p></div><span class="auth-visual-foot">بازار محلی، نزدیک‌تر از همیشه</span></aside><div class="auth-card"><div class="auth-inner"><button class="auth-back" id="authBack" type="button">← بازگشت به خانه</button><p class="eyebrow">حساب روستاک</p><h1>${signup ? "ساخت حساب" : "ورود به حساب"}</h1><p class="panel-subtitle">${signup ? "چند قدم کوتاه تا معرفی محصولاتت." : "برای ادامه، اطلاعات حساب را وارد کن."}</p><form id="authForm" class="form-stack" novalidate><div class="field auth-field" id="usernameField"><label for="username">نام کاربری</label><div class="input-wrap"><input id="username" name="username" autocomplete="username" minlength="3" maxlength="24" required placeholder="roostak_user"><span class="username-mark">@</span></div><span class="field-msg" id="usernameMsg">۳ تا ۲۴ نویسه؛ فقط حروف انگلیسی، عدد و زیرخط</span></div>${passwordFields}<p class="error-text" id="authError" aria-live="polite"></p><div class="form-actions"><button class="btn btn-primary" id="authSubmit" type="submit">${signup ? "ساخت حساب" : "ورود"}</button>${signup ? `<button class="text-button" type="button" id="switchAuth">حساب داری؟ ورود</button>` : `<button class="text-button" type="button" id="switchAuth">حساب نداری؟ ساخت حساب</button><button class="text-button" type="button" id="supportButton">ارتباط با پشتیبان</button>`}</div></form></div></div></section>`;
  const form=$("authForm"), submit=$("authSubmit"), userInput=$("username");
  let submitting = false;
  const validUsername=()=>/^[a-zA-Z0-9_]{3,24}$/.test(userInput.value.trim());
  const usernameFeedback = (showLength=false) => {
    const raw = userInput.value;
    const invalidChars = /[^a-zA-Z0-9_]/.test(raw);
    const tooShort = raw.length > 0 && raw.length < 3;
    const tooLong = raw.length > 24;
    const bad = invalidChars || tooLong || (showLength && tooShort);
    const field = $("usernameField"), msg = $("usernameMsg");
    field.classList.toggle("has-error", bad);
    if (invalidChars) msg.textContent = "فقط حروف انگلیسی، عدد و زیرخط (_) مجاز است.";
    else if (tooLong) msg.textContent = "نام کاربری حداکثر ۲۴ نویسه است.";
    else if (showLength && tooShort) msg.textContent = "نام کاربری باید حداقل ۳ نویسه داشته باشد.";
    else msg.textContent = "۳ تا ۲۴ نویسه؛ فقط حروف انگلیسی، عدد و زیرخط";
    return !bad && raw.length > 0;
  };
  const validate = () => {
    const passwordOk = $("password").value.length >= 5;
    const confirmOk = !signup || $("confirmPassword").value === $("password").value;
    submit.disabled = submitting || !(validUsername() && passwordOk && confirmOk);
  };
  form.addEventListener("input", e => {
    if (e.target === userInput) usernameFeedback(false);
    validate();
  });
  userInput.addEventListener("blur", () => { usernameFeedback(true); validate(); });
  $("authBack").addEventListener("click",goHome);
  form.querySelectorAll("[data-toggle-password]").forEach(btn=>btn.addEventListener("click",()=>{const input=$(btn.dataset.togglePassword);const reveal=input.type==="password";input.type=reveal?"text":"password";btn.setAttribute("aria-pressed",String(reveal));btn.setAttribute("aria-label",reveal?"پنهان کردن رمز عبور":"نمایش رمز عبور");}));
  $("switchAuth").addEventListener("click", () => {
    // Switch forms immediately; keep the existing form setup and validation flow.
    showAuth(signup ? "login" : "signup");
  });
  if(!signup)$("supportButton").addEventListener("click",showSupportForm);
  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (submitting) return;
    const user=userInput.value.trim(), password=$("password").value;
    const usernameOk=usernameFeedback(true) && validUsername();
    const passwordOk=password.length >= 5;
    const confirmOk=!signup || $("confirmPassword").value === password;
    $("password").closest(".field").classList.toggle("has-error",!passwordOk);
    $("passwordMsg").textContent=passwordOk?"":"رمز عبور باید حداقل ۵ نویسه باشد.";
    if(signup){
      $("confirmPassword").closest(".field").classList.toggle("has-error",!confirmOk);
      $("confirmMsg").textContent=confirmOk?"":"رمزها با هم مطابقت ندارند.";
    }
    if(!usernameOk || !passwordOk || !confirmOk){ validate(); return; }
    if(!state.client){$("authError").textContent="اتصال Supabase تنظیم نشده است.";return;}
    submitting=true; submit.disabled=true;
    submit.textContent=signup?"در حال ساخت حساب…":"در حال ورود…";
    $("authError").textContent="";
    try {
      const syntheticEmail=`${user.toLowerCase()}@${INTERNAL_EMAIL_DOMAIN}`;
      if(signup){
        const {data,error}=await state.client.auth.signUp({email:syntheticEmail,password,options:{data:{username:user.toLowerCase()}}});
        if(error) throw error;
        if(!data.session) throw new Error("تأیید ایمیل در Supabase فعال است. برای ورود با نام کاربری روستاک، گزینه Confirm email را در تنظیمات Email غیرفعال کن.");
        state.user=data.user;
        await ensureProfile(user.toLowerCase());
        await loadProfile();
        await setupMessageNotifications();
        await showProfileSettings(true);
      } else {
        const {data,error}=await state.client.auth.signInWithPassword({email:syntheticEmail,password});
        if(error) throw error;
        state.user=data.user;
        await loadProfile();
        await setupMessageNotifications();
        if(!state.profile?.display_name) await showProfileSettings(true);
        else await showAccount();
      }
    } catch(err) {
      $("authError").textContent=readableAuthError(err);
      submitting=false;
      submit.textContent=signup?"ساخت حساب":"ورود";
      validate();
    }
  });
}

function readableAuthError(err) {
  const msg = String(err?.message || "");
  if (/already registered|already exists|duplicate/i.test(msg)) return "این نام کاربری قبلاً ثبت شده است.";
  if (/invalid login credentials/i.test(msg)) return "نام کاربری یا رمز عبور درست نیست.";
  if (/password should be at least/i.test(msg)) return "رمز عبور باید حداقل ۵ نویسه باشد.";
  return msg || "خطایی رخ داد؛ دوباره تلاش کن.";
}
async function ensureProfile(username) {
  const { error } = await state.client.from("profiles").upsert({ id: state.user.id, username, display_name: "", phone_public: false, social_public: false }, { onConflict: "id" });
  if (error) throw error;
}
async function loadProfile() {
  if (!state.user || !state.client) return;
  const { data, error } = await state.client.from("profiles").select("*").eq("id", state.user.id).maybeSingle();
  if (error) throw error; state.profile = data;
}
async function showProfileSettings(required = false) {
  if (!state.user) return showAuth("login");
  const p = state.profile || {};
  openModal("تنظیمات پروفایل", `
    ${required ? `<p class="form-note">برای ادامه، نام نمایشی خودت را وارد کن. این فیلد الزامی است.</p>` : ""}
    <form id="profileForm" class="form-stack">
      <div class="field"><label for="displayName">نام <span aria-hidden="true">*</span></label><input id="displayName" required maxlength="60" value="${escapeHtml(p.display_name || "")}" placeholder="نامی که دیگران می‌بینند"></div>
      <div class="field avatar-upload-field"><label>عکس پروفایل</label><div class="avatar-upload-row"><img id="avatarPreview" class="avatar-preview" src="${escapeHtml(p.avatar_url || PLACEHOLDER_IMAGE)}" alt="پیش‌نمایش عکس پروفایل"><div class="avatar-upload-controls"><label class="avatar-pick-button" for="avatarFile">✦ انتخاب عکس از دستگاه</label><input id="avatarFile" type="file" accept="image/*" hidden><small class="form-note">عکس از گوشی یا کامپیوتر انتخاب کن؛ حداکثر ۵ مگابایت.</small></div></div><input id="avatarUrl" type="url" value="${escapeHtml(p.avatar_url || "")}" placeholder="یا لینک عکس را وارد کن (اختیاری)" aria-label="لینک جایگزین عکس پروفایل"></div>
      <div class="field"><label for="profileBio">معرفی کوتاه فروشنده (اختیاری)</label><textarea id="profileBio" maxlength="500" placeholder="کمی دربارهٔ خودت یا محصولاتت بنویس">${escapeHtml(p.bio || "")}</textarea></div>
      <div class="field"><label for="profilePhone">شماره تلفن (اختیاری)</label><input id="profilePhone" type="tel" value="${escapeHtml(p.phone || "")}" placeholder="شماره تماس"></div>
      <label class="checkbox-line"><input id="phonePublic" type="checkbox" ${p.phone_public ? "checked" : ""}> نمایش عمومی شماره تلفن</label>
      <div class="field"><label for="profileAddress">آدرس محل فروش (اختیاری)</label><input id="profileAddress" maxlength="200" value="${escapeHtml(p.address || "")}" placeholder="روستا، محله یا نشانی"></div>
      <div class="field"><label for="profileSocial">شبکه اجتماعی (اختیاری)</label><input id="profileSocial" maxlength="200" value="${escapeHtml(p.social || "")}" placeholder="لینک یا شناسه"></div>
      <label class="checkbox-line"><input id="socialPublic" type="checkbox" ${p.social_public ? "checked" : ""}> نمایش عمومی شبکه اجتماعی</label>
      <p class="error-text" id="profileError"></p>
      <button class="btn btn-primary" type="submit">ذخیره تنظیمات</button>
    </form>`);
  let selectedAvatar = null;
  $("avatarFile").addEventListener("change", async e => { const file=e.target.files?.[0]; if(!file)return; if(!file.type.startsWith("image/")){ $("profileError").textContent="فقط فایل تصویری انتخاب کن.";return;} if(file.size>5*1024*1024){ $("profileError").textContent="حجم عکس باید کمتر از ۵ مگابایت باشد.";e.target.value="";return;} try { selectedAvatar=await compressImage(file,60*1024,400); $("avatarPreview").src=URL.createObjectURL(selectedAvatar); $("avatarUrl").value=""; $("profileError").textContent=""; } catch(err){$("profileError").textContent=err.message||"خواندن عکس ناموفق بود.";} });
  $("profileForm").addEventListener("submit", async e => {
    e.preventDefault();
    const display_name = $("displayName").value.trim();
    if (!display_name) { $("profileError").textContent = "وارد کردن نام الزامی است."; return; }
    let avatar_url = safeUrl($("avatarUrl").value.trim()) || p.avatar_url || null;
    const payload = { display_name, avatar_url, bio: $("profileBio").value.trim() || null, phone: $("profilePhone").value.trim() || null, phone_public: $("phonePublic").checked, address: $("profileAddress").value.trim() || null, social: $("profileSocial").value.trim() || null, social_public: $("socialPublic").checked };
    const button = e.submitter; button.disabled = true;
    try {
      if(selectedAvatar){ const path=`${state.user.id}/${crypto.randomUUID()}.${selectedAvatar.type==="image/webp"?"webp":"jpg"}`; const {error:uploadError}=await state.client.storage.from("profile-images").upload(path,selectedAvatar,{contentType:selectedAvatar.type||"image/jpeg",cacheControl:"31536000",upsert:false}); if(uploadError)throw new Error(uploadError.message.includes("Bucket not found")?"فضای ذخیره عکس پروفایل ساخته نشده؛ فایل SQL قابلیت‌های جدید را در Supabase اجرا کن.":uploadError.message); const {data}=state.client.storage.from("profile-images").getPublicUrl(path); payload.avatar_url=data.publicUrl; }
      const { error } = await state.client.from("profiles").update(payload).eq("id", state.user.id);
      if (error) throw error;
      await loadProfile(); closeModal(); await showAccount(); toast("تنظیمات پروفایل ذخیره شد.");
    } catch(err) { $("profileError").textContent = err.message || "ذخیره‌سازی انجام نشد."; button.disabled = false; }
  });
}
async function showAccount() {
  if (!state.user) return showAuth("login");
  showMain("account");
  try {
    await loadProfile();
    await loadMyProducts();
  } catch (error) {
    console.error("Could not load seller account:", error);
    $("accountMain").innerHTML = `<section class="account-dashboard"><p class="empty-state">بارگذاری اطلاعات حساب انجام نشد. اتصال اینترنت را بررسی و دوباره تلاش کن.</p><button class="btn btn-outline" id="retryAccountBtn" type="button">تلاش دوباره</button></section>`;
    $("retryAccountBtn")?.addEventListener("click", showAccount);
    return;
  }
  const p = state.profile || {};
  const products = state.myProducts || [];
  const total = products.length;
  const approved = products.filter(item => item.status === "approved").length;
  const rejected = products.filter(item => item.status === "rejected").length;
  const pending = products.filter(item => item.status !== "approved" && item.status !== "rejected").length;
  $("accountEntry").innerHTML = p.avatar_url
    ? `<img class="avatar" src="${escapeHtml(p.avatar_url)}" alt="عکس پروفایل">`
    : `<span>${escapeHtml(p.display_name || "حساب من")}</span>`;
  $("accountMain").innerHTML = `
    <section class="account-dashboard">
      <header class="account-profile-card">
        <div class="account-profile-top">
          <img class="account-avatar" src="${escapeHtml(p.avatar_url || PLACEHOLDER_IMAGE)}" alt="عکس پروفایل">
          <div class="account-identity">
            <span class="account-kicker">داشبورد فروشنده</span>
            <h1>${escapeHtml(p.display_name || "نامت را تنظیم کن")}</h1>
            <p class="account-username" dir="ltr">@${escapeHtml(p.username || "")}</p>
          </div>
          <button class="btn btn-outline account-edit-btn" id="editProfileBtn" type="button">ویرایش پروفایل</button>
        </div>
        ${p.bio ? `<p class="account-bio">${escapeHtml(p.bio)}</p>` : `<p class="account-bio account-bio-empty">با نوشتن یک معرفی کوتاه، خودت و محصولاتت را به خریداران معرفی کن.</p>`}
      </header>

      <section class="account-stats" aria-label="آمار محصولات">
        <article class="account-stat account-stat-total"><span>کل محصولات</span><strong>${total}</strong><small>ثبت‌شده در حساب</small></article>
        <article class="account-stat account-stat-approved"><span>تأییدشده</span><strong>${approved}</strong><small>قابل نمایش در بازار</small></article>
        <article class="account-stat account-stat-pending"><span>در انتظار بررسی</span><strong>${pending}</strong><small>در صف بررسی</small></article>
        ${rejected ? `<article class="account-stat account-stat-rejected"><span>ردشده</span><strong>${rejected}</strong><small>نیازمند اصلاح</small></article>` : ""}
      </section>

      <nav class="account-actions" aria-label="عملیات حساب">
        <button class="btn btn-primary account-add-btn" id="addProductBtn" type="button"><span aria-hidden="true">＋</span> افزودن محصول</button>
        <button class="btn btn-outline" id="supportAccountBtn" type="button"><span aria-hidden="true">؟</span> پشتیبانی</button>
        <button class="btn btn-quiet account-signout-btn" id="signOutBtn" type="button"><span aria-hidden="true">↪</span> خروج از حساب</button>
      </nav>

      <section class="account-products-section">
        <div class="account-section-heading">
          <div><span class="account-kicker">مدیریت فروشگاه</span><h2>محصولات من</h2></div>
          <span class="account-products-count">${total} محصول</span>
        </div>
        <div class="product-management-list" id="myProducts"></div>
      </section>
    </section>`;
  $("editProfileBtn").addEventListener("click", () => showProfileSettings(false));
  $("addProductBtn").addEventListener("click", () => showProductForm());
  $("supportAccountBtn").addEventListener("click", showSupportForm);
  $("signOutBtn").addEventListener("click", async () => {
    const button=$("signOutBtn"); button.disabled=true;
    try {
      await state.client.auth.signOut();
      state.user=null; state.profile=null;
      $("accountEntry").textContent="ورود";
      goHome(); toast("از حساب خارج شدی.");
    } catch(error) {
      button.disabled=false; toast(error.message || "خروج از حساب انجام نشد.");
    }
  });
  renderMyProducts();
}
async function loadMyProducts() {
  if (!state.client || !state.user) return;
  const { data, error } = await state.client.from("products").select("*").eq("user_id", state.user.id).order("created_at", { ascending:false });
  if (error) throw error; state.myProducts = data || [];
}
function renderMyProducts() {
  const root = $("myProducts");
  if (!root) return;
  const list = state.myProducts || [];
  root.innerHTML = list.length ? list.map(p => {
    const rejected = p.status === "rejected";
    const approved = p.status === "approved";
    const unavailable = approved && p.is_available === false;
    const statusText = rejected ? "ردشده" : unavailable ? "ناموجود" : approved ? "منتشرشده" : "در انتظار بررسی";
    const statusClass = rejected ? "rejected" : unavailable ? "unavailable" : approved ? "approved" : "pending";
    return `<article class="managed-product">
      <img class="managed-product-image" src="${escapeHtml(p.cover_url || PLACEHOLDER_IMAGE)}" alt="${escapeHtml(p.name)}" loading="lazy">
      <div class="managed-product-info">
        <div class="managed-product-title-row"><h3>${escapeHtml(p.name)}</h3><span class="product-status status-${statusClass}">${statusText}</span></div>
        <p class="managed-product-price">${escapeHtml(p.price || "قیمت اعلام نشده")}</p>
        ${rejected && p.rejection_reason ? `<p class="rejection-reason"><strong>دلیل رد:</strong> ${escapeHtml(p.rejection_reason)}</p>` : ""}
        <div class="managed-actions">
          <button class="btn btn-outline" type="button" data-edit-product="${escapeHtml(p.id)}">ویرایش</button>
          ${approved ? `<button class="btn btn-outline" type="button" data-toggle-availability="${escapeHtml(p.id)}">${unavailable ? "موجود شد" : "ناموجود"}</button>` : ""}
          <button class="btn btn-danger" type="button" data-delete-product="${escapeHtml(p.id)}">حذف</button>
        </div>
      </div>
    </article>`;
  }).join("") : `<div class="account-empty-state"><span class="account-empty-icon" aria-hidden="true">▧</span><h3>هنوز محصولی ثبت نکرده‌ای</h3><p>اولین محصول یا خدمت محلی‌ات را اضافه کن تا در بازار روستاک نمایش داده شود.</p><button class="btn btn-primary" type="button" id="emptyAddProductBtn">＋ افزودن اولین محصول</button></div>`;
  root.querySelector("#emptyAddProductBtn")?.addEventListener("click", () => showProductForm());
  root.querySelectorAll("[data-edit-product]").forEach(btn => btn.addEventListener("click", () => {
    const product = list.find(item => String(item.id) === btn.dataset.editProduct);
    if (product) showProductForm(product);
  }));
  root.querySelectorAll("[data-toggle-availability]").forEach(btn => btn.addEventListener("click", async () => {
    btn.disabled = true;
    const product = list.find(item => String(item.id) === btn.dataset.toggleAvailability);
    const nextAvailable = product?.is_available === false;
    try {
      const { error } = await state.client.rpc("set_product_availability", { product_id: btn.dataset.toggleAvailability, make_available: nextAvailable });
      if (error) throw error;
      await loadMyProducts(); renderMyProducts(); await loadPublicProducts();
      toast(nextAvailable ? "محصول دوباره موجود شد." : "محصول ناموجود شد.");
    } catch (error) {
      btn.disabled = false;
      toast(error.message || "تغییر وضعیت محصول انجام نشد.");
    }
  }));
  root.querySelectorAll("[data-delete-product]").forEach(btn => btn.addEventListener("click", async () => {
    if (!confirm("این محصول حذف شود؟")) return;
    btn.disabled = true;
    const { error } = await state.client.from("products").delete().eq("id", btn.dataset.deleteProduct);
    if (error) { btn.disabled=false; return toast(error.message); }
    await loadMyProducts(); renderMyProducts(); await loadPublicProducts();
    toast("محصول حذف شد.");
  }));
}
async function showProductForm(existing = null) {
  if (!state.user) return showAuth("login");
  await loadPublicCategories();
  const p = state.profile || {}; state.images = [];
  const edit = Boolean(existing);
  const oldImages = Array.isArray(existing?.images) ? existing.images : [];
  openModal(edit ? "ویرایش محصول" : "افزودن محصول", `
    <form id="productForm" class="form-stack product-form">
      <div class="field"><label for="productName">نام محصول / خدمت *</label><input id="productName" required maxlength="100" value="${escapeHtml(existing?.name || "")}"></div>
      <div class="field"><label for="productCategory">دسته‌بندی *</label><select id="productCategory" required><option value="">انتخاب دسته</option>${CATEGORIES.map(c=>`<option ${existing?.category === c ? "selected" : ""}>${escapeHtml(c)}</option>`).join("")}</select></div>
      <div class="field"><label for="productDescription">توضیحات</label><textarea id="productDescription" maxlength="3000" placeholder="درباره محصول یا خدمت بنویس...">${escapeHtml(existing?.description || "")}</textarea></div>
      <div class="field"><label for="productPrice">قیمت (اختیاری)</label><input id="productPrice" maxlength="80" value="${escapeHtml(existing?.price || "")}" placeholder="مثلاً ۱۵۰ هزار تومان یا توافقی"></div>
      <div class="field"><label for="productImages">عکس‌ها (حداکثر ۳ عکس، حجم هر عکس خودکار کم می‌شود)</label><div class="custom-file-picker"><input id="productImages" class="visually-hidden-file" type="file" accept="image/*" multiple><label class="file-picker-button" for="productImages"><span class="file-picker-icon" aria-hidden="true">＋</span><span id="productImagesLabel">انتخاب عکس‌ها</span></label><span class="file-picker-hint">حداکثر ۳ عکس</span></div><div id="imagePreviews" class="image-preview-row"></div><p class="form-note">عکس‌ها پیش از آپلود در مرورگر فشرده می‌شوند.${edit ? " اگر عکس جدید انتخاب نکنی، عکس‌های فعلی حفظ می‌شوند." : ""}</p></div>
      <div class="field"><label>راه‌های ارتباطی</label><p class="form-note">شماره تلفن و شبکه اجتماعی از پروفایل عمومی تو نمایش داده می‌شوند و لازم نیست برای هر محصول دوباره واردشان کنی. برای تغییرشان به تنظیمات پروفایل برو.</p></div>
      <div class="field"><label for="productRegion">محل فروش *</label><select id="productRegion" required><option value="">انتخاب محل فروش</option>${ROOSTAK_REGIONS.map(r=>`<option value="${escapeHtml(r)}" ${productRegion(existing || {})===r ? "selected" : ""}>${escapeHtml(r)}</option>`).join("")}</select><small class="form-note">انتخاب محل فروش برای ثبت محصول الزامی است.</small></div>
      <div class="field"><label for="productAddress">نشانی یا توضیح محل فروش (اختیاری)</label><input id="productAddress" maxlength="170" value="${escapeHtml((existing?.product_address || p.address || ""))}"></div>
      <p class="form-note">محصول پس از ثبت، برای بررسی مدیر ارسال می‌شود و تا تأیید منتشر نخواهد شد.</p>
      <p class="error-text" id="productError"></p><button class="btn btn-primary" type="submit">${edit ? "ذخیره تغییرات و ارسال برای بررسی" : "ثبت برای بررسی"}</button>
    </form>`);
  $("productImages").addEventListener("change", async e => {
    const selected = [...e.target.files]; $("productImagesLabel").textContent = selected.length ? `${selected.length} عکس انتخاب شد` : "انتخاب عکس‌ها";
    if (selected.length > 3) { $("productError").textContent = "حداکثر ۳ عکس می‌توانی انتخاب کنی."; e.target.value=""; return; }
    $("productError").textContent = "";
    try {
      state.images = [];
      for (const file of selected) state.images.push(await compressImage(file, 150 * 1024, 1000));
      $("imagePreviews").innerHTML = state.images.map((blob,i)=>`<div class="image-preview"><img src="${URL.createObjectURL(blob)}" alt="پیش‌نمایش ${i+1}"><button type="button" data-remove-image="${i}" aria-label="حذف عکس">×</button><small>${(blob.size/1024).toFixed(0)} KB</small></div>`).join("");
      $("imagePreviews").querySelectorAll("[data-remove-image]").forEach(btn=>btn.addEventListener("click",()=>{state.images.splice(Number(btn.dataset.removeImage),1); $("productImages").value=""; $("imagePreviews").innerHTML=state.images.map((blob,i)=>`<div class="image-preview"><img src="${URL.createObjectURL(blob)}" alt="پیش‌نمایش ${i+1}"><button type="button" data-remove-image="${i}">×</button></div>`).join("");}));
    } catch(err) { $("productError").textContent = err.message; state.images=[]; }
  });
  $("productForm").addEventListener("submit", async e => {
    e.preventDefault(); const button=e.submitter; button.disabled=true;
    try {
      const uploaded = edit && !state.images.length ? [...oldImages] : [];
      for (const blob of state.images) {
        const path = `${state.user.id}/${crypto.randomUUID()}.${blob.type==="image/webp"?"webp":"jpg"}`;
        const { error } = await state.client.storage.from("product-images").upload(path, blob, { contentType:blob.type||"image/jpeg", cacheControl:"31536000", upsert:false });
        if (error) throw error;
        const { data } = state.client.storage.from("product-images").getPublicUrl(path);
        uploaded.push(data.publicUrl);
      }
      const payload = { user_id:state.user.id, name:$("productName").value.trim(), category:$("productCategory").value, description:$("productDescription").value.trim(), price:$("productPrice").value.trim() || null, images:uploaded, cover_url:uploaded[0] || null, product_phone:null, show_phone:false, product_region:$("productRegion").value, product_address:$("productAddress").value.trim() || null, product_social:null, show_social:false, status:"pending" };
      let result;
      if (edit) {
        payload.status = "pending"; // edited listings go through review again
        result = await state.client.from("products").update(payload).eq("id", existing.id).eq("user_id", state.user.id);
      } else {
        result = await state.client.from("products").insert(payload);
      }
      if (result.error) throw result.error;
      closeModal(); await loadMyProducts(); renderMyProducts(); await loadPublicProducts(); toast(edit ? "تغییرات ذخیره شد و برای بررسی فرستاده شد." : "محصول برای بررسی ثبت شد.");
    } catch(err) { $("productError").textContent = err.message || "ثبت محصول انجام نشد."; button.disabled=false; }
  });
}
async function compressImage(file, maxBytes, maxDim = 1000) {
  if (!file.type.startsWith("image/")) throw new Error("فقط فایل تصویری انتخاب کن.");
  const image = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  let scale = Math.min(1, maxDim / Math.max(image.width,image.height));
  let quality = 0.8, blob = null, mime = "image/webp";
  for (let attempt=0; attempt<20; attempt++) {
    canvas.width = Math.max(1, Math.round(image.width*scale)); canvas.height = Math.max(1, Math.round(image.height*scale));
    const ctx=canvas.getContext("2d"); ctx.fillStyle="#fff"; ctx.fillRect(0,0,canvas.width,canvas.height); ctx.drawImage(image,0,0,canvas.width,canvas.height);
    blob = await new Promise(resolve=>canvas.toBlob(resolve,mime,quality));
    // Some browsers (older Safari) cannot encode WebP and silently return PNG: fall back to JPEG.
    if (blob && mime==="image/webp" && blob.type!=="image/webp") { mime="image/jpeg"; quality=0.8; continue; }
    if (blob && blob.size < maxBytes) return blob;
    if (quality > 0.4) quality -= 0.1; else scale *= 0.85;
  }
  if (!blob || blob.size >= maxBytes) throw new Error("حجم این عکس به کمتر از " + Math.round(maxBytes/1024) + " کیلوبایت نرسید؛ لطفاً عکس دیگری انتخاب کن.");
  return blob;
}
function showSupportForm() {
  const username = state.profile?.username || state.user?.user_metadata?.username || "";
  openModal("ارتباط با پشتیبان", `<p class="form-note">اگر رمزت را فراموش کرده‌ای یا برای ورود مشکل داری، درخواستت را بفرست. رمز عبورت را در پیام ننویس.</p>
    <form id="supportForm" class="form-stack"><div class="field"><label>نام کاربری</label><input id="supportUsername" value="${escapeHtml(username)}" required maxlength="24"></div><div class="field"><label for="supportMessage">توضیحات درخواست</label><textarea id="supportMessage" required maxlength="1200" placeholder="مثلاً رمز عبورم را فراموش کرده‌ام..."></textarea></div><p class="error-text" id="supportError"></p><button class="btn btn-primary" type="submit">ارسال درخواست</button></form>`);
  $("supportForm").addEventListener("submit", async e=>{
    e.preventDefault();
    if (!state.client) { $("supportError").textContent="ابتدا Supabase را تنظیم کن."; return; }
    const btn=e.submitter; btn.disabled=true;
    try {
      const { error } = await state.client.from("support_requests").insert({ user_id:state.user?.id || null, username:$("supportUsername").value.trim(), message:$("supportMessage").value.trim(), request_type:"account_recovery", status:"open" });
      if (error) throw error;
      closeModal(); toast("درخواست پشتیبانی ارسال شد.");
    } catch(err) { $("supportError").textContent=err.message || "ارسال درخواست ناموفق بود."; btn.disabled=false; }
  });
}
async function loadPublicCategories() {
  if (!state.client) return;
  const {data,error}=await state.client.from("roostak_categories").select("name").eq("is_active",true).order("sort_order",{ascending:true}).order("name",{ascending:true});
  if (!error && data?.length) CATEGORIES=data.map(x=>x.name);
}
async function loadPublicRegions() {
  if (!state.client) return;
  const {data,error}=await state.client.from("roostak_regions").select("name").eq("is_active",true).order("sort_order",{ascending:true}).order("name",{ascending:true});
  if (error || !data?.length) return; // Keep the built-in list if migration is not installed yet.
  const onlineShop = "آنلاین شاپ (همه جا)";
  ROOSTAK_REGIONS = [...data.map(x=>x.name).filter(n=>n!==onlineShop), onlineShop];
  const homeSelect = $("homeRegionSelect");
  if (homeSelect) {
    const current = homeSelect.value;
    homeSelect.innerHTML = '<option value="">همه مناطق</option>' +
      ROOSTAK_REGIONS.filter(n=>n!==onlineShop).map(n=>`<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join("");
    if ([...homeSelect.options].some(o=>o.value===current)) homeSelect.value=current;
    else { homeSelect.value=""; state.selectedRegion=""; }
  }
  const productSelect = $("productRegion");
  if (productSelect) {
    const current = productSelect.value;
    productSelect.innerHTML = '<option value="">انتخاب محل فروش</option>' +
      ROOSTAK_REGIONS.map(n=>`<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join("");
    if ([...productSelect.options].some(o=>o.value===current)) productSelect.value=current;
  }
}

async function refreshCategories() {
  const before = CATEGORIES.join("|");
  await loadPublicCategories();
  await loadPublicRegions();
  if (CATEGORIES.join("|") !== before) renderCategorySections();
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") refreshCategories(); });
window.addEventListener("focus", () => refreshCategories());
window.addEventListener("online", () => refreshCategories());
async function loadPublicProducts() {
  if (!state.client) return;
  const { data, error } = await state.client.from("products").select("id,user_id,name,category,description,price,images,cover_url,product_phone,show_phone,product_address,product_region,product_social,show_social,status,is_featured,is_available,created_at,profiles!products_user_id_fkey(username,display_name,avatar_url,bio,phone,phone_public,address,social,social_public,is_top_seller)").eq("status","approved").order("created_at",{ascending:false});
  if (error) { console.warn(error); renderHome(); return; }
  state.products = (data || []).map(p => ({...p, seller_name:p.profiles?.display_name || "فروشنده محلی", seller_is_top_seller:p.profiles?.is_top_seller === true, seller_username:p.profiles?.username, seller_avatar:p.profiles?.avatar_url, seller_phone:p.profiles?.phone_public ? p.profiles?.phone : null, seller_address:p.profiles?.address, seller_social:p.profiles?.social_public ? p.profiles?.social : null, seller_bio:p.profiles?.bio || p.profiles?.description || null}));
  try { localStorage.setItem(PRODUCT_CACHE_KEY, JSON.stringify({t:Date.now(), data:state.products})); } catch(_) {}
  renderHome();
  // Keep the first product render fast; load optional counters and ratings after the main UI.
  const loadSecondaryProductData = async () => {
    await loadViewCounts();
    await loadRatings();
  };
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(() => { loadSecondaryProductData().catch(err => console.warn("Secondary product data:", err)); }, { timeout: 2500 });
  } else {
    window.setTimeout(() => { loadSecondaryProductData().catch(err => console.warn("Secondary product data:", err)); }, 900);
  }
  if ($("searchInput").value.trim()) renderSearchResults();
}
function urlBase64ToUint8Array(base64String){
  const padding='='.repeat((4-base64String.length%4)%4);
  const base64=(base64String+padding).replace(/-/g,'+').replace(/_/g,'/');
  const raw=atob(base64);return Uint8Array.from([...raw].map(ch=>ch.charCodeAt(0)));
}
async function savePushSubscription(subscription){
  if(!state.user||!state.client)throw new Error('برای فعال‌سازی اعلان، ابتدا وارد حساب روستاک شو.');
  const serialized=subscription.toJSON();
  const {error}=await state.client.from('roostak_push_subscriptions').upsert({user_id:state.user.id,endpoint:serialized.endpoint,subscription:serialized,updated_at:new Date().toISOString()},{onConflict:'endpoint'});
  if(error)throw error;
}
async function registerDevicePush({askPermission=false}={}){
  if(!state.user||!state.client)throw new Error('ابتدا وارد حساب روستاک شو.');
  if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window))throw new Error('این مرورگر از اعلان‌های Push پشتیبانی نمی‌کند.');
  if(!VAPID_PUBLIC_KEY||VAPID_PUBLIC_KEY.includes('PASTE_VAPID'))throw new Error('کلید عمومی VAPID هنوز در app.js تنظیم نشده است.');
  let permission=Notification.permission;
  if(askPermission&&permission==='default')permission=await Notification.requestPermission();
  if(permission!=='granted')throw new Error(permission==='denied'?'اجازهٔ اعلان‌ها در تنظیمات مرورگر بسته شده است.':'برای اعلان‌ها باید اجازه بدهی.');
  const registration=state.serviceWorkerRegistration||await navigator.serviceWorker.ready;
  let subscription=await registration.pushManager.getSubscription();
  if(!subscription){subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:urlBase64ToUint8Array(VAPID_PUBLIC_KEY)});}
  await savePushSubscription(subscription);
  const bell=$('notificationBell');if(bell)bell.hidden=true;
  return subscription;
}
async function setupMessageNotifications(){
  if(!state.user||!state.client)return;
  if(state.notificationChannel)state.client.removeChannel(state.notificationChannel);
  state.notificationChannel=state.client.channel('roostak-notifications-'+state.user.id).on('postgres_changes',{event:'INSERT',schema:'public',table:'roostak_notifications',filter:`user_id=eq.${state.user.id}`},payload=>{
    const n=payload.new;if(!n)return;toast(n.body||'پیام جدید دریافت شد.');
    if('Notification' in window && Notification.permission==='granted' && document.visibilityState!=='visible'){
      // Foreground fallback; when the page is closed the service worker receives the Web Push.
      try{const note=new Notification(n.title||'پیام جدید روستاک',{body:n.body||'',icon:'./assets/icon-192.png',tag:'roostak-chat-'+n.conversation_id});note.onclick=()=>{window.focus();state.client.from('roostak_notifications').update({read_at:new Date().toISOString()}).eq('id',n.id).then(()=>{});closeModal();openChat(n.conversation_id);note.close();};}catch{}
    }
    updateUnreadBadge();
  }).subscribe();
  if('Notification' in window&&Notification.permission==='granted'&&'serviceWorker' in navigator&&'PushManager' in window&&VAPID_PUBLIC_KEY&&!VAPID_PUBLIC_KEY.includes('PASTE_VAPID')){
    try{const registration=state.serviceWorkerRegistration||await navigator.serviceWorker.ready;const sub=await registration.pushManager.getSubscription();if(sub)await savePushSubscription(sub);}catch(err){console.warn('Could not sync this device push subscription:',err.message);}
  }
}

const PRODUCT_CACHE_KEY = "roostak-products-cache-v1";
function showCachedProducts() {
  try {
    const c = JSON.parse(localStorage.getItem(PRODUCT_CACHE_KEY) || "null");
    if (c && Array.isArray(c.data) && c.data.length && Date.now() - c.t < 864e5) { state.products = c.data; renderHome(); }
  } catch(_) {}
}
async function init() {
  showCachedProducts();
  const regionSelect = $("homeRegionSelect");
  if (regionSelect) {
    regionSelect.addEventListener("change", () => {
      state.selectedRegion = regionSelect.value;
      renderHome();
      const label = state.selectedRegion || "همه مناطق";
      toast(`نمایش محصولات: ${label}`);
    });
  }
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) { try { state.serviceWorkerRegistration=await navigator.serviceWorker.register("./sw.js"); } catch(err) { console.warn("Service worker registration failed",err); } }
  if ("BeforeInstallPromptEvent" in window) { /* some browsers expose event without constructor */ }
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); state.installPrompt=e; if (!window.matchMedia("(display-mode: standalone)").matches) $("installBtn").hidden=false; });
  window.addEventListener("appinstalled", () => { $("installBtn").hidden=true; state.installPrompt=null; toast("روستاک نصب شد."); });
  const bell = $("notificationBell");
  const syncNotificationBell = async () => {
    if(!('Notification' in window)||!('PushManager' in window)||!('serviceWorker' in navigator)){bell.hidden=true;return;}
    if(Notification.permission==='denied'){bell.hidden=true;return;}
    if(Notification.permission==='default'){bell.hidden=false;return;}
    try{const registration=state.serviceWorkerRegistration||await navigator.serviceWorker.ready;const sub=await registration.pushManager.getSubscription();bell.hidden=!!sub;}catch{bell.hidden=false;}
  };
  bell.addEventListener("click", async () => {
    if(!state.user){toast('برای فعال‌سازی اعلان، ابتدا وارد حساب روستاک شو.');return;}
    try{await registerDevicePush({askPermission:true});toast('اعلان‌های این دستگاه فعال شدند.');}
    catch(err){toast(err.message||'فعال‌سازی اعلان‌ها ممکن نشد.');}
    await syncNotificationBell();
  });
  $("installBtn").addEventListener("click", async () => {
    if (!state.installPrompt) { openModal("نصب روستاک", `<p>اگر گزینهٔ نصب نمایش داده نمی‌شود، از منوی مرورگر گزینهٔ «افزودن به صفحهٔ اصلی» یا «Install app» را انتخاب کن.</p>`); return; }
    state.installPrompt.prompt(); await state.installPrompt.userChoice; state.installPrompt=null; $("installBtn").hidden=true;
  });
  if (window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true) $("installBtn").hidden=true;
  if (configured() && window.supabase) {
    state.client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: "roostak-auth", storage: window.localStorage } });
    if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
    const { data } = await state.client.auth.getSession(); state.user=data.session?.user || null;
    state.client.auth.onAuthStateChange((event, session) => {
      // Only an explicit sign-out clears the user; transient refresh/network hiccups must not log people out.
      if (event === "SIGNED_OUT") { state.user=null; state.profile=null; $("accountEntry").textContent="ورود"; syncHeroCta(); }
      else if (session?.user) { state.user=session.user; syncHeroCta(); }
    });
    // Public data starts loading right away, in parallel; login-only work no longer delays it.
    const catsBefore = CATEGORIES.join("|");
    const publicLoad = Promise.all([loadPublicCategories(), loadPublicRegions(), loadPublicProducts()]);
    if (state.user) { try { await loadProfile(); const name=state.profile?.display_name; $("accountEntry").textContent=name || "حساب من"; await setupMessageNotifications(); } catch(e) { console.warn(e); } }
    syncHeroCta();
    syncNotificationBell().catch(() => {});
    await publicLoad;
    if (CATEGORIES.join("|") !== catsBefore) renderCategorySections();
    await updateUnreadBadge();
    openSharedProductFromURL();
  } else {
    $("topProducts").innerHTML = `<p class="empty-state">برای فعال‌شدن حساب‌ها و محصولات، آدرس و کلید عمومی Supabase را در app.js وارد کن. ظاهر سایت در همین حال قابل مشاهده است.</p>`;
  }
}
init();
