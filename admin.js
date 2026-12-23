import {
  supabase,
  signInWithEmail,
  signOutUser,
  getSessionUser,
  isAdminUser,
  dbFetchOrders,
  dbCreateOrder,
  dbUpdateOrder,
  dbDeleteOrder,
  dbClearOrders,
  isMissingTableError,
  isMissingColumnError,
  dbFetchProducts,
  dbCreateProduct,
  dbUpdateProduct,
  dbDeleteProduct,
} from "./supabase-client.js";

const ORDERS_KEY = "kreezz_orders";
const PENDING_KEY = "kreezz_orders_pending_v1";
const LOGS_KEY = "kreezz_admin_logs";

const ORDER_STATUSES = ["جديد", "قيد التجهيز", "خرج للشحن", "تم التسليم", "تعذر التسليم", "ملغي"];
const TRANSFER_STATUSES = ["لم يحوّل", "تم التحويل", "كاش عند الاستلام"];
const PAYMENT_CHANNELS = ["", "كاش", "محفظة إلكترونية"];
const READY_STATUSES = ["جديد", "قيد التجهيز"];
const DELIVERY_STATUSES = [...READY_STATUSES, "خرج للشحن", "تم التسليم", "تعذر التسليم"];
const DELIVERY_STATUS_LABELS = {
  "جديد": "جاهز للمندوب",
  "قيد التجهيز": "جاهز للمندوب",
  "خرج للشحن": "مع المندوب",
  "تم التسليم": "تم التسليم",
  "تعذر التسليم": "تعذر التسليم",
};
const COURIER_FEE_DEFAULT = 60;

let ordersCache = [];
let unsyncedIds = new Set();
let dbState = "unknown"; // unknown | online | offline | missing-table

let productsCache = [];
let productsDbState = "unknown"; // unknown | online | offline | missing-table
let slugManuallyEdited = false;
let productsLoaded = false;

/* ------------------------------- Local data ------------------------------- */

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getLocalOrders() {
  try {
    const list = JSON.parse(localStorage.getItem(ORDERS_KEY) || "[]");
    return Array.isArray(list) ? list.filter((o) => o && o.id) : [];
  } catch {
    return [];
  }
}
function saveLocalOrders(orders) {
  try { localStorage.setItem(ORDERS_KEY, JSON.stringify(orders.slice(0, 300))); } catch {}
}

function getPendingOrders() {
  try {
    const list = JSON.parse(localStorage.getItem(PENDING_KEY) || "[]");
    return Array.isArray(list) ? list.filter((o) => o && o.id) : [];
  } catch {
    return [];
  }
}
function savePendingOrders(orders) {
  try { localStorage.setItem(PENDING_KEY, JSON.stringify(orders.slice(-100))); } catch {}
}

function getLogs() {
  try { return JSON.parse(localStorage.getItem(LOGS_KEY) || "[]"); } catch { return []; }
}
function pushLog(text) {
  const logs = getLogs();
  logs.unshift({ time: new Date().toLocaleString("ar-EG"), text });
  try { localStorage.setItem(LOGS_KEY, JSON.stringify(logs.slice(0, 150))); } catch {}
  renderLogs();
}

function formatDate(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString("ar-EG", { dateStyle: "short", timeStyle: "short" });
}

function formatEgp(amount) {
  return `${Number(amount || 0).toLocaleString("en-US")} EGP`;
}

function formatDuration(ms) {
  if (ms == null || !Number.isFinite(ms) || ms < 0) return "—";
  const totalMinutes = Math.max(0, Math.round(ms / 60000));
  if (totalMinutes < 1) return "أقل من دقيقة";
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  const parts = [];
  if (days) parts.push(`${days} يوم`);
  if (hours) parts.push(`${hours} ساعة`);
  if (minutes && !days) parts.push(`${minutes} دقيقة`);
  return parts.join(" و ");
}

function getDeliveryDurationMs(order) {
  if (!order?.deliveredAt) return null;
  const end = new Date(order.deliveredAt).getTime();
  const start = new Date(order.shippedAt || order.createdAt || 0).getTime();
  if (!Number.isFinite(end) || !Number.isFinite(start) || end < start) return null;
  return end - start;
}

function getRemainingAmount(order) {
  return Math.max(0, Number(order?.total || 0) - Number(order?.paidAmount || 0));
}

function getCourierFee(order) {
  const fee = Number(order?.courierFee);
  return Number.isFinite(fee) && fee >= 0 ? fee : COURIER_FEE_DEFAULT;
}

function getShippingFee(order) {
  const fee = Number(order?.shippingFee);
  return Number.isFinite(fee) && fee >= 0 ? fee : 60;
}

function deliveryStatusClass(status) {
  if (status === "تم التسليم") return "is-delivered";
  if (status === "تعذر التسليم") return "is-failed";
  if (READY_STATUSES.includes(status)) return "is-ready";
  return "is-pending";
}

/* ------------------------------ Orders sync ------------------------------- */

// بنرفع الأوردرات المحلية اللي لسه متسجلتش على Supabase (لو الجدول موجود)
async function flushPendingOrders() {
  const pending = getPendingOrders();
  if (!pending.length) return { synced: 0, failed: 0, error: null };

  const remaining = [];
  let synced = 0;
  let lastError = null;

  for (let i = 0; i < pending.length; i += 1) {
    const order = pending[i];
    try {
      await dbCreateOrder(order);
      synced += 1;
    } catch (err) {
      if (err?.code === "23505") {
        synced += 1; // متسجل بالفعل
      } else {
        lastError = err;
        remaining.push(order);
        if (isMissingTableError(err)) {
          remaining.push(...pending.slice(i + 1));
          break;
        }
      }
    }
  }

  savePendingOrders(remaining);
  return { synced, failed: remaining.length, error: lastError };
}

async function loadOrders() {
  await flushPendingOrders();

  try {
    const remote = await dbFetchOrders();
    const remoteIds = new Set(remote.map((o) => o.id));
    const localOnly = getLocalOrders().filter((o) => !remoteIds.has(o.id));

    ordersCache = [...localOnly, ...remote].sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
    unsyncedIds = new Set(localOnly.map((o) => o.id));
    saveLocalOrders(ordersCache);
    dbState = "online";
  } catch (err) {
    ordersCache = getLocalOrders();
    unsyncedIds = new Set(ordersCache.map((o) => o.id));
    dbState = isMissingTableError(err) ? "missing-table" : "offline";
  }

  renderDbStatus();
  return ordersCache;
}

function renderDbStatus() {
  const el = document.getElementById("dbStatus");
  if (!el) return;
  el.classList.remove("is-warning", "is-error", "is-ok");

  if (dbState === "online") {
    if (unsyncedIds.size > 0) {
      el.hidden = false;
      el.classList.add("is-warning");
      el.textContent = `في ${unsyncedIds.size} أوردر محلي لسه متسجلش على Supabase — اضغط "تحديث" للمحاولة تاني.`;
    } else {
      el.hidden = true;
    }
    return;
  }

  el.hidden = false;
  if (dbState === "missing-table") {
    el.classList.add("is-warning");
    el.innerHTML =
      'جدول الأوردرات لسه مش متعمل على Supabase — شغّل ملف <code>supabase/schema.sql</code> من SQL Editor. ' +
      "الأوردرات الجديدة بتتحفظ مؤقتاً على الجهاز ده، وهتترفع تلقائياً أول ما الجدول يتعمل.";
  } else if (dbState === "offline") {
    el.classList.add("is-warning");
    el.textContent = "تعذر الاتصال بـ Supabase — بتعرض الأوردرات المحفوظة على الجهاز ده بس. جرّب زرار \"تحديث\".";
  } else {
    el.hidden = true;
  }
}

/* ------------------------------- Products -------------------------------- */

function sortProducts(list) {
  return [...list].sort(
    (a, b) =>
      (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0) ||
      String(a.createdAt || "").localeCompare(String(b.createdAt || "")) ||
      String(a.id).localeCompare(String(b.id))
  );
}

async function loadProducts() {
  try {
    const remote = await dbFetchProducts();
    productsCache = sortProducts(remote);
    productsDbState = "online";
  } catch (err) {
    productsDbState = isMissingTableError(err) ? "missing-table" : "offline";
  }
  renderProductsStatus();
  renderProductsAdmin();
  return productsCache;
}

function renderProductsStatus() {
  const el = document.getElementById("productsStatus");
  const countEl = document.getElementById("productsCount");
  if (countEl) {
    countEl.textContent = productsDbState === "online" ? String(productsCache.length) : "";
  }
  if (!el) return;

  el.classList.remove("is-warning", "is-error", "is-ok");
  if (productsDbState === "online") {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  if (productsDbState === "missing-table") {
    el.classList.add("is-warning");
    el.innerHTML =
      'جدول المنتجات لسه مش متعمل على Supabase — شغّل ملف <code>supabase/schema.sql</code> من SQL Editor. ' +
      "لحد ما يتعمل، المتجر بيعرض المنتجات المكتوبة في <code>index.html</code> ومش هتقدر تعدّلها من هنا.";
  } else if (productsDbState === "offline") {
    el.classList.add("is-warning");
    el.textContent = "تعذر الاتصال بـ Supabase — مش هتقدر تعدّل المنتجات دلوقتي. جرّب زرار \"تحديث\".";
  } else {
    el.hidden = true;
  }
}

const PRODUCT_FALLBACK_IMG = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="92" height="116"><rect width="92" height="116" fill="#eee"/><text x="46" y="62" fill="#999" font-family="sans-serif" font-size="12" font-weight="700" text-anchor="middle">KREEZZ</text></svg>'
)}`;

function renderProductsAdmin() {
  const tbody = document.getElementById("productsTbody");
  const emptyState = document.getElementById("productsEmpty");
  if (!tbody) return;

  tbody.innerHTML = "";
  if (emptyState) {
    emptyState.hidden = !(productsDbState === "online" && productsCache.length === 0);
  }

  productsCache.forEach((product) => {
    const stock = Number(product.stock || 0);
    const total = Number(product.stockTotal || 0);
    const stockClass = stock <= 0 ? " is-out" : stock <= 3 ? " is-low" : "";
    const stockText = stock <= 0 ? "Sold Out — خلص" : `متاح ${stock} من ${total}`;
    const badgeHtml = product.badge
      ? `<span class="badge-tag${product.badgeStyle === "green" ? " is-green" : ""}">${escapeHtml(product.badge)}</span>`
      : '<span class="order-date">—</span>';
    const sizesHtml = (product.sizes || []).map(escapeHtml).join(" · ") || "—";

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>
        <div class="prod-cell">
          <img class="prod-thumb" src="${escapeHtml(product.img)}" alt="" loading="lazy">
          <div>
            <strong>${escapeHtml(product.title)}</strong>
            <span class="order-date">${escapeHtml(product.id)}</span>
          </div>
        </div>
      </td>
      <td class="price-cell"><strong>${Number(product.price || 0).toLocaleString("en-US")} EGP</strong></td>
      <td>
        <div class="stock-cell">
          <span class="stock-pill${stockClass}">${escapeHtml(stockText)}</span>
        </div>
      </td>
      <td><span class="sizes-cell">${sizesHtml}</span></td>
      <td>${badgeHtml}</td>
      <td>${Number(product.sortOrder || 0)}</td>
      <td>
        <button type="button" class="status-toggle ${product.active ? "is-on" : "is-off"}" data-toggle-active="${escapeHtml(product.id)}">
          ${product.active ? "ظاهر في المتجر" : "مخفي"}
        </button>
      </td>
      <td>
        <div class="row-actions">
          <button type="button" class="btn-mini" data-edit-product="${escapeHtml(product.id)}">تعديل</button>
          <button type="button" class="btn-mini del" data-del-product="${escapeHtml(product.id)}">حذف</button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });

  tbody.querySelectorAll(".prod-thumb").forEach((img) => {
    img.addEventListener("error", () => { img.src = PRODUCT_FALLBACK_IMG; }, { once: true });
  });

  tbody.querySelectorAll("[data-edit-product]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const product = productsCache.find((p) => p.id === btn.dataset.editProduct);
      if (product) openProductModal(product);
    });
  });

  tbody.querySelectorAll("[data-toggle-active]").forEach((btn) => {
    btn.addEventListener("click", () => handleToggleProduct(btn.dataset.toggleActive, btn));
  });

  tbody.querySelectorAll("[data-del-product]").forEach((btn) => {
    btn.addEventListener("click", () => handleDeleteProduct(btn.dataset.delProduct, btn));
  });
}

function slugifyTitle(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 49);
}

function updateProductPreview() {
  const preview = document.getElementById("productImgPreview");
  const value = (document.getElementById("productImg")?.value || "").trim();
  if (!preview) return;
  if (!value) {
    preview.hidden = true;
    preview.removeAttribute("src");
    return;
  }
  preview.hidden = false;
  preview.src = value;
}

function setProductFormError(text) {
  const el = document.getElementById("productFormError");
  if (el) el.textContent = text || "";
}

function setProductFormBusy(busy) {
  const saveBtn = document.getElementById("saveProductBtn");
  if (saveBtn) {
    saveBtn.disabled = busy;
    saveBtn.textContent = busy ? "جارٍ الحفظ..." : "حفظ المنتج";
  }
}

function openProductModal(product = null) {
  const modal = document.getElementById("productModal");
  if (!modal) return;
  const editing = !!product;
  const nextSort =
    productsCache.reduce((max, p) => Math.max(max, Number(p.sortOrder) || 0), 0) + 1;

  document.getElementById("productModalTitle").textContent = editing ? "تعديل المنتج" : "منتج جديد";
  document.getElementById("productEditingId").value = editing ? product.id : "";
  document.getElementById("productTitle").value = editing ? product.title : "";

  const idInput = document.getElementById("productId");
  idInput.value = editing ? product.id : "";
  idInput.disabled = editing;
  slugManuallyEdited = editing;

  document.getElementById("productPrice").value = editing ? product.price : "";
  document.getElementById("productImg").value = editing ? product.img : "";
  document.getElementById("productBadge").value = editing ? product.badge : "";
  document.getElementById("productBadgeStyle").value = editing ? product.badgeStyle || "" : "";
  document.getElementById("productNote").value = editing ? product.note : "";
  document.getElementById("productStockTotal").value = editing ? product.stockTotal : 20;
  document.getElementById("productStock").value = editing ? product.stock : 20;
  document.getElementById("productSizes").value = editing
    ? (product.sizes || []).join(", ")
    : "M, L, XL";
  document.getElementById("productSortOrder").value = editing ? product.sortOrder : nextSort;
  document.getElementById("productActive").checked = editing ? !!product.active : true;

  setProductFormError("");
  setProductFormBusy(false);
  updateProductPreview();

  modal.hidden = false;
  const overlay = document.getElementById("productModalOverlay");
  if (overlay) overlay.hidden = false;
  document.body.style.overflow = "hidden";
  document.getElementById("productTitle")?.focus();
}

function closeProductModal() {
  const modal = document.getElementById("productModal");
  if (!modal) return;
  modal.hidden = true;
  const overlay = document.getElementById("productModalOverlay");
  if (overlay) overlay.hidden = true;
  document.body.style.overflow = "";
  setProductFormError("");
  setProductFormBusy(false);
}

function mapProductError(err) {
  const msg = String(err?.message || "");
  if (err?.code === "23505") return "فيه منتج تاني بنفس المعرف (Slug) ده.";
  if (err?.code === "NOT_APPLIED") return "التعديل ماتطبقش — تأكد إن الحساب ده أدمن.";
  if (err?.code === "23514" || err?.code === "23502" || err?.code === "23503") {
    return "البيانات مش مطابقة لقيود القاعدة — راجع الأرقام والمقاسات والمعرف.";
  }
  if (err?.code === "42501" || /row-level security|permission denied/i.test(msg)) {
    return "مش مسموح بالتعديل — تأكد إن الحساب ده أدمن.";
  }
  if (/failed to fetch|network|load failed/i.test(msg)) {
    return "تعذر الاتصال بالسيرفر. اتأكد من النت وجرب تاني.";
  }
  return "حصلت مشكلة وإحنا بنحفظ المنتج. جرب تاني.";
}

function readProductForm() {
  const editingId = (document.getElementById("productEditingId")?.value || "").trim();
  const editing = !!editingId;
  const title = (document.getElementById("productTitle")?.value || "").trim();
  let id = (document.getElementById("productId")?.value || "").trim().toLowerCase();
  const priceRaw = document.getElementById("productPrice")?.value ?? "";
  const img = (document.getElementById("productImg")?.value || "").trim();
  const badge = (document.getElementById("productBadge")?.value || "").trim().toUpperCase();
  const badgeStyle = document.getElementById("productBadgeStyle")?.value === "green" ? "green" : "";
  const note = (document.getElementById("productNote")?.value || "").trim();
  const stockTotalRaw = document.getElementById("productStockTotal")?.value ?? "";
  const stockRaw = document.getElementById("productStock")?.value ?? "";
  const sizesRaw = (document.getElementById("productSizes")?.value || "").trim();
  const sortRaw = document.getElementById("productSortOrder")?.value ?? "0";
  const active = !!document.getElementById("productActive")?.checked;

  if (!title) return { error: "اكتب اسم المنتج." };
  if (title.length > 120) return { error: "اسم المنتج أطول من 120 حرف." };

  if (!editing) {
    if (!id) id = slugifyTitle(title) || `product-${Date.now().toString(36)}`;
    if (!/^[a-z0-9][a-z0-9-]{0,48}$/.test(id)) {
      return { error: "المعرف لازم يكون حروف إنجليزي صغيرة أو أرقام أو شرطات (يبدأ بحرف أو رقم، لحد 49 حرف)." };
    }
    if (productsCache.some((p) => p.id === id)) {
      return { error: "فيه منتج تاني بنفس المعرف (Slug) ده." };
    }
  }

  const price = Number(priceRaw);
  if (priceRaw === "" || !Number.isFinite(price) || price < 0) {
    return { error: "اكتب سعر صحيح (0 أو أكتر)." };
  }
  if (!img) return { error: "حط رابط الصورة." };
  if (img.length > 500) return { error: "رابط الصورة طويل أوي." };

  const stockTotal = Number(stockTotalRaw);
  if (stockTotalRaw === "" || !Number.isInteger(stockTotal) || stockTotal < 0) {
    return { error: "اكتب المخزون الكلي بشكل صحيح (رقم صحيح 0 أو أكتر)." };
  }
  const stock = Number(stockRaw);
  if (stockRaw === "" || !Number.isInteger(stock) || stock < 0) {
    return { error: "اكتب المخزون المتبقي بشكل صحيح (رقم صحيح 0 أو أكتر)." };
  }
  if (stock > stockTotal) {
    return { error: "المخزون المتبقي مش ممكن يكون أكبر من المخزون الكلي." };
  }

  const sizes = sizesRaw
    .split(/[,،\n]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  if (!sizes.length) return { error: "اكتب مقاس واحد على الأقل (مثلاً: M, L, XL)." };
  if (sizes.length > 8) return { error: "أقصى عدد مقاسات 8." };
  if (sizes.some((s) => s.length > 10)) return { error: "فيه مقاس طويل أوي — اكتب المقاسات زي M, L, XL." };

  const sortOrder = Number(sortRaw);
  const payload = {
    title,
    price,
    img,
    badge,
    badgeStyle,
    note,
    stock,
    stockTotal,
    sizes,
    active,
    sortOrder: Number.isFinite(sortOrder) ? Math.round(sortOrder) : 0,
  };
  if (!editing) payload.id = id;
  return { payload, editing, editingId };
}

async function handleProductSubmit(e) {
  e.preventDefault();
  setProductFormError("");
  const parsed = readProductForm();
  if (parsed.error) {
    setProductFormError(parsed.error);
    return;
  }

  setProductFormBusy(true);
  let saved = false;
  try {
    if (parsed.editing) {
      const updated = await dbUpdateProduct(parsed.editingId, parsed.payload);
      productsCache = productsCache.map((p) =>
        p.id === parsed.editingId ? updated || { ...p, ...parsed.payload } : p
      );
      pushLog(`تعديل المنتج ${parsed.editingId} (${parsed.payload.title})`);
    } else {
      const created = await dbCreateProduct(parsed.payload);
      productsCache = [...productsCache, created || parsed.payload];
      pushLog(`إضافة منتج جديد: ${parsed.payload.id} — ${parsed.payload.title}`);
    }
    productsCache = sortProducts(productsCache);
    productsDbState = "online";
    saved = true;
  } catch (err) {
    if (isMissingTableError(err)) {
      productsDbState = "missing-table";
      renderProductsStatus();
      setProductFormError("جدول المنتجات لسه مش متعمل على Supabase — شغّل supabase/schema.sql الأول.");
    } else {
      setProductFormError(mapProductError(err));
    }
  } finally {
    setProductFormBusy(false);
  }

  if (saved) {
    closeProductModal();
    renderProductsStatus();
    renderProductsAdmin();
  }
}

async function handleToggleProduct(productId, btn) {
  const product = productsCache.find((p) => p.id === productId);
  if (!product) return;
  if (btn) btn.disabled = true;
  try {
    const updated = await dbUpdateProduct(productId, { active: !product.active });
    productsCache = productsCache.map((p) =>
      p.id === productId ? updated || { ...p, active: !p.active } : p
    );
    pushLog(`${product.active ? "إخفاء" : "إظهار"} المنتج ${productId} في المتجر`);
    renderProductsAdmin();
  } catch (err) {
    if (isMissingTableError(err)) {
      productsDbState = "missing-table";
      renderProductsStatus();
    }
    pushLog(`فشل تغيير حالة المنتج ${productId}: ${mapProductError(err)}`);
    renderProductsAdmin();
  }
}

async function handleDeleteProduct(productId, btn) {
  const product = productsCache.find((p) => p.id === productId);
  const label = product ? `${product.title} (${product.id})` : productId;
  const confirmed = confirm(
    `حذف المنتج "${label}" نهائياً من المتجر؟\nملاحظة: الأوردرات القديمة هتفضل محفوظة زي ما هي.`
  );
  if (!confirmed) return;
  if (btn) btn.disabled = true;
  try {
    await dbDeleteProduct(productId);
    productsCache = productsCache.filter((p) => p.id !== productId);
    pushLog(`حذف المنتج ${productId}`);
    renderProductsStatus();
    renderProductsAdmin();
  } catch (err) {
    if (isMissingTableError(err)) {
      productsDbState = "missing-table";
      renderProductsStatus();
    }
    pushLog(`فشل حذف المنتج ${productId}: ${mapProductError(err)}`);
    if (btn) btn.disabled = false;
  }
}

let activeView = "orders";
function switchView(view) {
  activeView = ["orders", "delivery", "products"].includes(view) ? view : "orders";
  const ordersView = document.getElementById("ordersView");
  const deliveryView = document.getElementById("deliveryView");
  const productsView = document.getElementById("productsView");
  if (ordersView) ordersView.hidden = activeView !== "orders";
  if (deliveryView) deliveryView.hidden = activeView !== "delivery";
  if (productsView) productsView.hidden = activeView !== "products";
  document.querySelectorAll(".view-tab").forEach((tab) => {
    const isActive = tab.dataset.view === activeView;
    tab.classList.toggle("is-active", isActive);
    tab.setAttribute("aria-pressed", isActive ? "true" : "false");
  });
  if (activeView === "delivery") renderDelivery();
  if (activeView === "products") {
    renderProductsStatus();
    renderProductsAdmin();
  }
}

/* --------------------------------- Auth ----------------------------------- */

function mapLoginError(err) {
  const msg = String(err?.message || "");
  if (/invalid login credentials/i.test(msg)) return "الإيميل أو كلمة المرور غير صح.";
  if (/email not confirmed/i.test(msg)) {
    return "الإيميل ده لسه مش متأكد. فعّله من Supabase أو اعمل المستخدم من Dashboard.";
  }
  if (/rate limit|too many/i.test(msg)) return "محاولات كتير، استنى شوية وجرب تاني.";
  if (/failed to fetch|network|load failed/i.test(msg)) {
    return "تعذر الاتصال بالسيرفر. اتأكد من النت وجرب تاني.";
  }
  return "تعذر تسجيل الدخول. جرب تاني.";
}

function setLoginBusy(busy) {
  const btn = document.getElementById("adminLoginBtn");
  const emailEl = document.getElementById("adminEmail");
  const passEl = document.getElementById("adminPass");
  if (btn) {
    btn.disabled = busy;
    btn.textContent = busy ? "جارٍ الدخول..." : "دخول للوحة";
  }
  if (emailEl) emailEl.disabled = busy;
  if (passEl) passEl.disabled = busy;
}

async function getAdminSession() {
  let user = null;
  try {
    user = await getSessionUser();
  } catch {
    return null;
  }
  if (!user) return null;

  if (!isAdminUser(user)) {
    try { await signOutUser(); } catch {}
    const errEl = document.getElementById("loginError");
    if (errEl) errEl.textContent = "الحساب المسجّل ده مش حساب أدمن.";
    return null;
  }
  return user;
}

async function syncAuthView() {
  const loginScreen = document.getElementById("loginScreen");
  const dashboard = document.getElementById("dashboard");
  const user = await getAdminSession();
  const authed = !!user;

  if (loginScreen) loginScreen.hidden = authed;
  if (dashboard) dashboard.hidden = !authed;

  if (authed) {
    await Promise.all([loadOrders(), loadProducts()]);
    renderOrders();
    renderProductsAdmin();
    renderProductsStatus();
    renderLogs();
  } else {
    ordersCache = [];
    unsyncedIds = new Set();
    dbState = "unknown";
    productsCache = [];
    productsDbState = "unknown";
    renderProductsAdmin();
    renderProductsStatus();
  }
}

async function handleAdminLogin(e) {
  if (e) e.preventDefault();
  const email = (document.getElementById("adminEmail")?.value || "").trim();
  const pass = document.getElementById("adminPass")?.value || "";
  const errEl = document.getElementById("loginError");

  if (errEl) errEl.textContent = "";
  if (!email || !pass) {
    if (errEl) errEl.textContent = "اكتب الإيميل وكلمة المرور.";
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    if (errEl) errEl.textContent = "اكتب إيميل صحيح.";
    return;
  }

  setLoginBusy(true);
  try {
    await signInWithEmail(email, pass);
    const user = await getSessionUser();
    if (!isAdminUser(user)) {
      await signOutUser();
      if (errEl) errEl.textContent = "الحساب ده مش حساب أدمن. لازم يكون في App Metadata بتاعه \"role\": \"admin\".";
      return;
    }
    const passEl = document.getElementById("adminPass");
    if (passEl) passEl.value = "";
    pushLog("دخول المدير إلى لوحة التحكم");
    await syncAuthView();
  } catch (err) {
    if (errEl) errEl.textContent = mapLoginError(err);
  } finally {
    setLoginBusy(false);
  }
}

/* ------------------------------- Rendering -------------------------------- */

function renderStats(orders) {
  const activeOrders = orders.filter((o) => o.orderStatus !== "ملغي");
  const newCount = orders.filter((o) => o.orderStatus === "جديد").length;
  const pendingPay = orders.filter(
    (o) => o.transferStatus === "لم يحوّل" && o.orderStatus !== "ملغي"
  ).length;
  const revenue = activeOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);

  const totalEl = document.getElementById("statTotalOrders");
  const newEl = document.getElementById("statNewOrders");
  const pendingEl = document.getElementById("statPendingPay");
  const revEl = document.getElementById("statRevenue");

  if (totalEl) totalEl.textContent = String(orders.length);
  if (newEl) newEl.textContent = String(newCount);
  if (pendingEl) pendingEl.textContent = String(pendingPay);
  if (revEl) revEl.textContent = `${revenue.toLocaleString()} EGP`;
}

function getFilteredOrders() {
  const q = (document.getElementById("searchInput")?.value || "").trim().toLowerCase();
  const statusF = document.getElementById("statusFilter")?.value || "ALL";
  const paymentF = document.getElementById("paymentFilter")?.value || "ALL";
  const methodF = document.getElementById("methodFilter")?.value || "ALL";

  return ordersCache.filter((o) => {
    const matchesSearch =
      !q ||
      String(o.id || "").toLowerCase().includes(q) ||
      String(o.customerName || "").toLowerCase().includes(q) ||
      String(o.customerPhone || "").toLowerCase().includes(q);

    const matchesStatus = statusF === "ALL" || o.orderStatus === statusF;
    const matchesPayment = paymentF === "ALL" || o.transferStatus === paymentF;
    const matchesMethod = methodF === "ALL" || o.paymentMethod === methodF;

    return matchesSearch && matchesStatus && matchesPayment && matchesMethod;
  });
}

function buildSelectOptions(options, current) {
  return options
    .map(
      (opt) =>
        `<option value="${escapeHtml(opt)}" ${opt === current ? "selected" : ""}>${escapeHtml(opt)}</option>`
    )
    .join("");
}

function renderOrders() {
  const ordersTbody = document.getElementById("ordersTbody");
  const emptyState = document.getElementById("emptyState");
  if (!ordersTbody) return;

  renderStats(ordersCache);

  const filtered = getFilteredOrders();
  ordersTbody.innerHTML = "";
  if (emptyState) emptyState.hidden = filtered.length > 0;

  filtered.forEach((order) => {
    const itemsHtml = (order.items || [])
      .map(
        (i) =>
          `<li>${escapeHtml(i.name || i.title)} (${escapeHtml(i.size)}) × ${Number(i.qty || 1)}</li>`
      )
      .join("");

    const localTag = unsyncedIds.has(order.id)
      ? '<span class="sync-tag">محلي — لسه مش على القاعدة</span>'
      : "";

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>
        <span class="order-id">${escapeHtml(order.id)}</span>
        <span class="order-date">${escapeHtml(formatDate(order.createdAt))}</span>
        ${localTag}
      </td>
      <td>
        <strong>${escapeHtml(order.customerName)}</strong><br>
        <span dir="ltr">${escapeHtml(order.customerPhone)}</span>
      </td>
      <td>
        <div>${escapeHtml(order.shippingZone || "")}</div>
        <div class="order-date">${escapeHtml(order.customerAddress || "")}</div>
      </td>
      <td>
        <ul class="items-list">${itemsHtml}</ul>
        ${order.promoCode ? `<span class="promo-tag">كود: ${escapeHtml(order.promoCode)}</span>` : ""}
      </td>
      <td>${escapeHtml(order.paymentMethod || "كاش عند الاستلام")}</td>
      <td>
        <strong>${Number(order.total || 0).toLocaleString()} EGP</strong>
        <div class="order-date">+ شحن ${formatEgp(getShippingFee(order))}</div>
      </td>
      <td>
        <strong>${formatEgp(order.paidAmount || 0)}</strong>
        <div class="order-date">باقي ${formatEgp(getRemainingAmount(order))}${order.paymentChannel ? ` · ${escapeHtml(order.paymentChannel)}` : ""}</div>
      </td>
      <td>
        <select class="row-select transfer-select" data-id="${escapeHtml(order.id)}">
          ${buildSelectOptions(TRANSFER_STATUSES, order.transferStatus)}
        </select>
      </td>
      <td>
        <select class="row-select status-select" data-id="${escapeHtml(order.id)}">
          ${buildSelectOptions(ORDER_STATUSES, order.orderStatus)}
        </select>
      </td>
      <td>${escapeHtml(formatDuration(getDeliveryDurationMs(order)))}</td>
      <td>
        <div class="row-actions">
          <button type="button" class="btn-mini copy-btn" data-id="${escapeHtml(order.id)}">نسخ</button>
          <button type="button" class="btn-mini del" data-del="${escapeHtml(order.id)}">حذف</button>
        </div>
      </td>
    `;
    ordersTbody.appendChild(tr);
  });

  ordersTbody.querySelectorAll(".transfer-select").forEach((sel) => {
    sel.addEventListener("change", () => updateOrderField(sel.dataset.id, "transferStatus", sel.value));
  });
  ordersTbody.querySelectorAll(".status-select").forEach((sel) => {
    sel.addEventListener("change", () => updateOrderField(sel.dataset.id, "orderStatus", sel.value));
  });

  ordersTbody.querySelectorAll(".copy-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const order = ordersCache.find((o) => o.id === btn.dataset.id);
      if (!order) return;
      const summary = `${order.id} | ${order.customerName} | ${order.customerPhone} | ${order.total} EGP | ${order.orderStatus}`;
      try {
        await navigator.clipboard.writeText(summary);
        btn.textContent = "تم";
        setTimeout(() => { btn.textContent = "نسخ"; }, 1200);
      } catch {
        btn.textContent = "تعذر";
      }
    });
  });

  ordersTbody.querySelectorAll("[data-del]").forEach((btn) => {
    btn.addEventListener("click", () => handleDeleteOrder(btn.dataset.del, btn));
  });

  renderDelivery();
}

/* ------------------------------ Delivery tab ------------------------------ */

function renderDelivery() {
  const deliveryOrders = ordersCache.filter((o) => DELIVERY_STATUSES.includes(o.orderStatus));
  const ready = deliveryOrders.filter((o) => READY_STATUSES.includes(o.orderStatus));
  const delivered = deliveryOrders.filter((o) => o.orderStatus === "تم التسليم");
  const pending = deliveryOrders.filter((o) => o.orderStatus === "خرج للشحن");
  const failed = deliveryOrders.filter((o) => o.orderStatus === "تعذر التسليم");

  const cash = deliveryOrders
    .filter((o) => o.paymentChannel === "كاش")
    .reduce((sum, o) => sum + Number(o.paidAmount || 0), 0);
  const wallet = deliveryOrders
    .filter((o) => o.paymentChannel === "محفظة إلكترونية")
    .reduce((sum, o) => sum + Number(o.paidAmount || 0), 0);
  const totalPaid = deliveryOrders.reduce((sum, o) => sum + Number(o.paidAmount || 0), 0);
  const remaining = deliveryOrders.reduce((sum, o) => sum + getRemainingAmount(o), 0);
  const dues = delivered.reduce((sum, o) => sum + getCourierFee(o), 0);
  const netCash = cash - dues;

  const durations = delivered.map((o) => getDeliveryDurationMs(o)).filter((v) => v != null);
  const avgDuration = durations.length
    ? durations.reduce((sum, v) => sum + v, 0) / durations.length
    : null;

  const setText = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  };
  setText("delivReady", String(ready.length));
  setText("delivPending", String(pending.length));
  setText("delivDelivered", String(delivered.length));
  setText("delivFailed", String(failed.length));
  setText("delivTotalPaid", formatEgp(totalPaid));
  setText("delivCash", formatEgp(cash));
  setText("delivWallet", formatEgp(wallet));
  setText("delivRemaining", formatEgp(remaining));
  setText("delivDues", formatEgp(dues));
  setText("delivNetCash", `${netCash < 0 ? "-" : ""}${formatEgp(Math.abs(netCash))}`);
  setText("delivAvgDuration", formatDuration(avgDuration));

  const tbody = document.getElementById("deliveryTbody");
  const empty = document.getElementById("deliveryEmpty");
  if (!tbody) return;

  const sorted = [...deliveryOrders].sort(
    (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  );
  tbody.innerHTML = "";
  if (empty) empty.hidden = sorted.length > 0;

  sorted.forEach((order) => {
    const itemsHtml = (order.items || [])
      .map(
        (i) =>
          `<li>${escapeHtml(i.name || i.title)} (${escapeHtml(i.size)}) × ${Number(i.qty || 1)}</li>`
      )
      .join("");
    const durationMs = getDeliveryDurationMs(order);
    const statusLabel = DELIVERY_STATUS_LABELS[order.orderStatus] || order.orderStatus;
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>
        <span class="order-id">${escapeHtml(order.id)}</span>
        <span class="order-date">${escapeHtml(formatDate(order.createdAt))}</span>
      </td>
      <td>
        <strong>${escapeHtml(order.customerName)}</strong><br>
        <span dir="ltr">${escapeHtml(order.customerPhone)}</span>
      </td>
      <td>${escapeHtml(order.customerAddress || "")}</td>
      <td><ul class="items-list">${itemsHtml}</ul></td>
      <td>
        <strong>${formatEgp(getShippingFee(order))}</strong>
        <div class="order-date">${escapeHtml(order.transferStatus || "")}</div>
      </td>
      <td><strong>${formatEgp(order.paidAmount || 0)}</strong></td>
      <td>${formatEgp(getRemainingAmount(order))}</td>
      <td>
        ${
          order.paymentChannel
            ? `<span class="channel-pill">${escapeHtml(order.paymentChannel)}</span>`
            : "—"
        }
      </td>
      <td>
        <span class="status-pill ${deliveryStatusClass(order.orderStatus)}">${escapeHtml(statusLabel)}</span>
      </td>
      <td>
        ${escapeHtml(formatDuration(durationMs))}
        ${order.deliveredAt ? `<div class="order-date">${escapeHtml(formatDate(order.deliveredAt))}</div>` : ""}
      </td>
      <td class="courier-note-cell">${escapeHtml(order.courierNote || "—")}</td>
    `;
    tbody.appendChild(tr);
  });
}

/* -------------------------------- Actions --------------------------------- */

async function updateOrderField(orderId, field, value) {
  const nowIso = new Date().toISOString();
  ordersCache = ordersCache.map((o) => {
    if (o.id !== orderId) return o;
    const next = { ...o, [field]: value };
    if (field === "orderStatus") {
      if (value === "خرج للشحن") {
        next.shippedAt = o.shippedAt || nowIso;
        next.deliveredAt = null;
      } else if (value === "تم التسليم") {
        next.shippedAt = o.shippedAt || nowIso;
        next.deliveredAt = o.deliveredAt || nowIso;
      } else if (value === "تعذر التسليم") {
        next.shippedAt = o.shippedAt || nowIso;
        next.deliveredAt = null;
      } else {
        next.shippedAt = null;
        next.deliveredAt = null;
      }
    }
    return next;
  });
  saveLocalOrders(ordersCache);

  // لو الأوردر لسه في طابور الرفع، نحدّث النسخة المعلّقة كمان
  const pending = getPendingOrders();
  if (pending.some((o) => o.id === orderId)) {
    savePendingOrders(pending.map((o) => (o.id === orderId ? { ...o, [field]: value } : o)));
  }

  renderOrders();
  const label = field === "orderStatus" ? "حالة الأوردر" : "حالة التحويل";

  if (unsyncedIds.has(orderId)) {
    pushLog(`تحديث محلي لـ ${orderId}: ${label} → ${value} (لسه مش على القاعدة)`);
    return;
  }

  try {
    await dbUpdateOrder(orderId, { [field]: value });
    pushLog(`تحديث ${orderId}: ${label} → ${value}`);
  } catch (err) {
    if (isMissingTableError(err)) dbState = "missing-table";
    renderDbStatus();
    pushLog(`فشل مزامنة تحديث ${orderId} مع القاعدة — التعديل محفوظ محلياً`);
  }
}

async function handleDeleteOrder(orderId, btn) {
  const wasLocalOnly = unsyncedIds.has(orderId);

  ordersCache = ordersCache.filter((o) => o.id !== orderId);
  unsyncedIds.delete(orderId);
  saveLocalOrders(ordersCache);
  savePendingOrders(getPendingOrders().filter((o) => o.id !== orderId));
  renderOrders();
  renderDbStatus();

  if (wasLocalOnly) {
    pushLog(`حذف الأوردر المحلي ${orderId}`);
    return;
  }

  if (btn) btn.disabled = true;
  try {
    await dbDeleteOrder(orderId);
    pushLog(`حذف الأوردر ${orderId} من القاعدة`);
  } catch (err) {
    if (isMissingTableError(err)) dbState = "missing-table";
    renderDbStatus();
    pushLog(`تعذر حذف ${orderId} من القاعدة — اتحذف من الجهاز بس`);
  } finally {
    if (btn) btn.disabled = false;
  }
}

function exportCsv() {
  const rows = getFilteredOrders();
  if (rows.length === 0) return;

  const headers = [
    "Order ID", "Date", "Customer Name", "Phone", "Zone", "Address",
    "Items", "Promo", "Payment Method", "Transfer Status", "Order Status",
    "Total (EGP)", "Shipping Fee (EGP)", "Courier Fee (EGP)", "Paid (EGP)",
    "Remaining (EGP)", "Payment Channel", "Shipped At", "Delivered At",
    "Delivery Duration (min)", "Courier Note",
  ];
  // حماية من CSV Formula Injection لو عميل كتب اسم/عنوان/ملاحظة تبدأ بـ = + - @
  const neutralizeCsv = (val) => {
    const str = String(val ?? "");
    return /^(?:\s*[=+\-@]|[\t\r])/.test(str) ? `'${str}` : str;
  };
  const escapeCsv = (val) => `"${neutralizeCsv(val).replace(/"/g, '""')}"`;

  const csvLines = [
    headers.map(escapeCsv).join(","),
    ...rows.map((o) => {
      const itemsText = (o.items || [])
        .map((i) => `${i.name || i.title} (${i.size}) x${i.qty}`)
        .join(" | ");
      const durationMs = getDeliveryDurationMs(o);
      return [
        o.id, o.createdAt, o.customerName, o.customerPhone, o.shippingZone,
        o.customerAddress, itemsText, o.promoCode || "", o.paymentMethod,
        o.transferStatus, o.orderStatus, o.total, getShippingFee(o), getCourierFee(o),
        Number(o.paidAmount || 0), getRemainingAmount(o), o.paymentChannel || "",
        o.shippedAt || "", o.deliveredAt || "",
        durationMs == null ? "" : Math.round(durationMs / 60000),
        o.courierNote || "",
      ]
        .map(escapeCsv)
        .join(",");
    }),
  ];

  const bom = "\uFEFF";
  const blob = new Blob([bom + csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `kreezz-orders-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  pushLog(`تصدير ${rows.length} أوردر إلى CSV`);
}

function renderLogs() {
  const list = document.getElementById("logsList");
  if (!list) return;
  const logs = getLogs();
  list.innerHTML = logs.length
    ? logs.map((l) => `<li><span>${escapeHtml(l.text)}</span><time>${escapeHtml(l.time)}</time></li>`).join("")
    : `<li><span>لا توجد نشاطات مسجلة.</span><time></time></li>`;
}

/* ---------------------------------- Init ---------------------------------- */

function updateClock() {
  const el = document.getElementById("liveClock");
  if (el) el.textContent = new Date().toLocaleString("ar-EG");
}

function init() {
  document.getElementById("adminLoginForm")?.addEventListener("submit", handleAdminLogin);

  document.getElementById("logoutBtn")?.addEventListener("click", async () => {
    pushLog("خروج المدير من لوحة التحكم");
    try { await signOutUser(); } catch {}
    await syncAuthView();
  });

  ["searchInput", "statusFilter", "paymentFilter", "methodFilter"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", renderOrders);
    document.getElementById(id)?.addEventListener("change", renderOrders);
  });

  document.querySelectorAll(".view-tab").forEach((tab) => {
    tab.addEventListener("click", () => switchView(tab.dataset.view));
  });

  document.getElementById("refreshBtn")?.addEventListener("click", async () => {
    const btn = document.getElementById("refreshBtn");
    if (btn) btn.disabled = true;
    await Promise.all([loadOrders(), loadProducts()]);
    renderOrders();
    renderProductsAdmin();
    renderProductsStatus();
    pushLog("تحديث البيانات");
    if (btn) btn.disabled = false;
  });

  /* ------------------------------ Product modal ----------------------------- */

  document.getElementById("addProductBtn")?.addEventListener("click", () => openProductModal());
  document.getElementById("closeProductModalBtn")?.addEventListener("click", closeProductModal);
  document.getElementById("cancelProductBtn")?.addEventListener("click", closeProductModal);
  document.getElementById("productModalOverlay")?.addEventListener("click", closeProductModal);
  document.getElementById("productForm")?.addEventListener("submit", handleProductSubmit);

  document.getElementById("productTitle")?.addEventListener("input", (e) => {
    const idInput = document.getElementById("productId");
    if (!idInput || idInput.disabled || slugManuallyEdited) return;
    idInput.value = slugifyTitle(e.target.value);
  });

  document.getElementById("productId")?.addEventListener("input", (e) => {
    slugManuallyEdited = true;
    const cleaned = e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-");
    if (cleaned !== e.target.value) e.target.value = cleaned;
  });

  document.getElementById("productImg")?.addEventListener("input", updateProductPreview);
  document.getElementById("productImgPreview")?.addEventListener("error", (e) => {
    e.target.hidden = true;
  });

  // لو قلّل المخزون الكلي عن المتبقي، نعدّل المتبقي تلقائياً
  document.getElementById("productStockTotal")?.addEventListener("input", (e) => {
    const stockInput = document.getElementById("productStock");
    if (!stockInput) return;
    const total = Number(e.target.value);
    const stock = Number(stockInput.value);
    if (Number.isFinite(total) && Number.isFinite(stock) && stock > total) {
      stockInput.value = String(Math.max(0, total));
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !document.getElementById("productModal")?.hidden) {
      closeProductModal();
    }
  });

  document.getElementById("exportCsvBtn")?.addEventListener("click", exportCsv);

  document.getElementById("clearOrdersBtn")?.addEventListener("click", async () => {
    if (!confirm("هل أنت متأكد من مسح كل الأوردرات؟")) return;
    ordersCache = [];
    unsyncedIds = new Set();
    saveLocalOrders([]);
    savePendingOrders([]);
    renderOrders();
    try {
      await dbClearOrders();
      pushLog("تم مسح جميع الأوردرات من القاعدة");
    } catch (err) {
      if (isMissingTableError(err)) dbState = "missing-table";
      renderDbStatus();
      pushLog("تعذر مسح الأوردرات من القاعدة — اتمسحت من الجهاز بس");
    }
  });

  document.getElementById("clearLogsBtn")?.addEventListener("click", () => {
    try { localStorage.removeItem(LOGS_KEY); } catch {}
    renderLogs();
  });

  updateClock();
  setInterval(updateClock, 1000);

  // لو المدير عمل خروج من تاب تاني
  supabase.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") window.setTimeout(() => syncAuthView(), 0);
  });

  syncAuthView();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
