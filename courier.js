import {
  supabase,
  signInWithEmail,
  signOutUser,
  getSessionUser,
  isAdminUser,
  isCourierUser,
  dbFetchOrders,
  dbUpdateOrder,
  isMissingColumnError,
  isMissingTableError,
} from "./supabase-client.js";

const READY_STATUSES = ["جديد", "قيد التجهيز"];
const DELIVERY_STATUSES = [...READY_STATUSES, "خرج للشحن", "تم التسليم", "تعذر التسليم"];
const STATUS_LABELS = {
  "جديد": "جديد — جاهز للاستلام",
  "قيد التجهيز": "قيد التجهيز — جاهز للاستلام",
  "خرج للشحن": "معايا — خرج للشحن",
  "تم التسليم": "تم التسليم",
  "تعذر التسليم": "تعذر التسليم",
};
const CHANNELS = ["", "كاش", "محفظة إلكترونية"];
const COURIER_FEE_DEFAULT = 60;
const SHIPPING_FEE_DEFAULT = 60;
const DELIVERY_SORT = {
  "جديد": 0,
  "قيد التجهيز": 1,
  "خرج للشحن": 2,
  "تعذر التسليم": 3,
  "تم التسليم": 4,
};

let orders = [];
let currentUser = null;
let activeFilter = "all";
let noticeTimer = null;
let isLoadingOrders = false;

/* --------------------------------- Helpers -------------------------------- */

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatDate(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString("ar-EG", { dateStyle: "short", timeStyle: "short" });
}

function formatEgp(amount) {
  const value = Number(amount || 0);
  const sign = value < 0 ? "-" : "";
  return `${sign}${Math.abs(value).toLocaleString("en-US")} EGP`;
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

function getRemaining(order) {
  return Math.max(0, Number(order?.total || 0) - Number(order?.paidAmount || 0));
}

function getCourierFee(order) {
  const fee = Number(order?.courierFee);
  return Number.isFinite(fee) && fee >= 0 ? fee : COURIER_FEE_DEFAULT;
}

function getShippingFee(order) {
  const fee = Number(order?.shippingFee);
  return Number.isFinite(fee) && fee >= 0 ? fee : SHIPPING_FEE_DEFAULT;
}

function getDeliveryDurationMs(order) {
  if (!order?.deliveredAt) return null;
  const end = new Date(order.deliveredAt).getTime();
  const start = new Date(order.shippedAt || order.createdAt || 0).getTime();
  if (!Number.isFinite(end) || !Number.isFinite(start) || end < start) return null;
  return end - start;
}

function statusClass(status) {
  if (status === "تم التسليم") return "is-delivered";
  if (status === "تعذر التسليم") return "is-failed";
  if (READY_STATUSES.includes(status)) return "is-ready";
  return "is-pending";
}

function computeStats(list) {
  const delivered = list.filter((o) => o.orderStatus === "تم التسليم");
  const ready = list.filter((o) => READY_STATUSES.includes(o.orderStatus));
  const pending = list.filter((o) => o.orderStatus === "خرج للشحن");
  const failed = list.filter((o) => o.orderStatus === "تعذر التسليم");

  const cash = list
    .filter((o) => o.paymentChannel === "كاش")
    .reduce((sum, o) => sum + Number(o.paidAmount || 0), 0);
  const wallet = list
    .filter((o) => o.paymentChannel === "محفظة إلكترونية")
    .reduce((sum, o) => sum + Number(o.paidAmount || 0), 0);
  const collected = list.reduce((sum, o) => sum + Number(o.paidAmount || 0), 0);
  const remaining = list.reduce((sum, o) => sum + getRemaining(o), 0);
  const dues = delivered.reduce((sum, o) => sum + getCourierFee(o), 0);
  const netCash = cash - dues;

  const durations = delivered.map((o) => getDeliveryDurationMs(o)).filter((v) => v != null);
  const avgDuration = durations.length
    ? durations.reduce((sum, v) => sum + v, 0) / durations.length
    : null;

  return {
    total: list.length,
    deliveredCount: delivered.length,
    readyCount: ready.length,
    pendingCount: pending.length,
    failedCount: failed.length,
    cash,
    wallet,
    collected,
    remaining,
    dues,
    netCash,
    avgDuration,
  };
}

function sortOrders(list) {
  return [...list].sort((a, b) => {
    const orderDiff =
      (DELIVERY_SORT[a.orderStatus] ?? 9) - (DELIVERY_SORT[b.orderStatus] ?? 9);
    if (orderDiff !== 0) return orderDiff;
    return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
  });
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
  const btn = document.getElementById("courierLoginBtn");
  const emailEl = document.getElementById("courierEmail");
  const passEl = document.getElementById("courierPass");
  if (btn) {
    btn.disabled = busy;
    btn.textContent = busy ? "جارٍ الدخول..." : "دخول للوحة";
  }
  if (emailEl) emailEl.disabled = busy;
  if (passEl) passEl.disabled = busy;
}

async function getCourierSession() {
  let user = null;
  try {
    user = await getSessionUser();
  } catch {
    return null;
  }
  if (!user) return null;

  if (!isCourierUser(user) && !isAdminUser(user)) {
    try { await signOutUser(); } catch {}
    const errEl = document.getElementById("courierLoginError");
    if (errEl) errEl.textContent = "الحساب ده مش حساب مندوب (لازم role: courier) ولا حساب أدمن.";
    return null;
  }
  return user;
}

async function syncAuthView() {
  const loginScreen = document.getElementById("courierLoginScreen");
  const dashboard = document.getElementById("courierDashboard");
  const adminLink = document.getElementById("courierAdminLink");
  const user = await getCourierSession();
  const authed = !!user;
  currentUser = user;

  if (loginScreen) loginScreen.hidden = authed;
  if (dashboard) dashboard.hidden = !authed;
  if (adminLink) adminLink.hidden = !isAdminUser(user);

  if (authed) {
    await loadOrders();
  } else {
    orders = [];
    renderAll();
    const noticeEl = document.getElementById("courierNotice");
    if (noticeEl) noticeEl.hidden = true;
  }
}

async function handleCourierLogin(e) {
  if (e) e.preventDefault();
  const email = (document.getElementById("courierEmail")?.value || "").trim();
  const pass = document.getElementById("courierPass")?.value || "";
  const errEl = document.getElementById("courierLoginError");
  const noticeEl = document.getElementById("courierNotice");

  if (errEl) errEl.textContent = "";
  if (noticeEl) noticeEl.hidden = true;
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
    if (!isCourierUser(user) && !isAdminUser(user)) {
      await signOutUser();
      if (errEl) {
        errEl.textContent =
          "الحساب ده مش حساب مندوب. لازم يكون في App Metadata بتاعه \"role\": \"courier\" (أو حساب أدمن).";
      }
      return;
    }
    const passEl = document.getElementById("courierPass");
    if (passEl) passEl.value = "";
    await syncAuthView();
  } catch (err) {
    if (errEl) errEl.textContent = mapLoginError(err);
  } finally {
    setLoginBusy(false);
  }
}

/* -------------------------------- Loading --------------------------------- */

function mapLoadError(err) {
  const msg = String(err?.message || "");
  if (isMissingColumnError(err) || isMissingTableError(err)) {
    return "قاعدة البيانات محتاجة ترقية — شغّل ملف supabase/schema.sql من SQL Editor الأول.";
  }
  if (err?.code === "42501" || /permission denied|row-level security/i.test(msg)) {
    return "الحساب ده مش عنده صلاحية عرض أوردرات التوصيل (لازم role: courier).";
  }
  return "تعذر تحميل الأوردرات — اتأكد من النت وجرب تحديث.";
}

function mapUpdateError(err) {
  const msg = String(err?.message || "");
  if (/COURIER_UPDATE_FORBIDDEN/.test(msg)) return "التعديل ده مش مسموح للمندوب.";
  if (/COURIER_STATUS_FORBIDDEN/.test(msg)) {
    return "الحالة دي مش مسموحة من حساب المندوب — اضغط تحديث وجرب تاني أو راجع الإدارة.";
  }
  if (/INVALID_PAID_AMOUNT/.test(msg)) return "المبلغ المدفوع غير صحيح.";
  if (/COURIER_DELIVERED_LOCKED/.test(msg)) {
    return "الأوردر ده اتسلّم خلاص وبيانات التحصيل مقفولة — التعديل من لوحة الإدارة فقط.";
  }
  if (/COURIER_PAYMENT_REQUIRED/.test(msg)) {
    return "لازم تحدد المبلغ المدفوع وطريقة الدفع قبل تسجيل التسليم.";
  }
  if (isMissingColumnError(err) || isMissingTableError(err)) {
    return "قاعدة البيانات محتاجة ترقية — شغّل ملف supabase/schema.sql من SQL Editor الأول.";
  }
  if (err?.code === "42501" || /permission denied|row-level security/i.test(msg)) {
    return "الحساب ده مش عنده صلاحية تعديل الأوردر (لازم role: courier).";
  }
  if (err?.code === "23514") return "البيانات مش مطابقة لشروط قاعدة البيانات.";
  if (/failed to fetch|network|load failed/i.test(msg)) {
    return "تعذر الاتصال بالسيرفر — التعديل ماتحفظش، جرب تاني.";
  }
  return "تعذر حفظ التحديث. جرب تاني.";
}

function isEditingCard() {
  const active = document.activeElement;
  if (!active || typeof active.closest !== "function") return false;
  if (!active.closest("#courierOrders")) return false;
  return ["INPUT", "SELECT", "TEXTAREA"].includes(active.tagName);
}

function hasBusyCard() {
  return !!document.querySelector("#courierOrders .courier-card.is-busy");
}

async function loadOrders({ silent = false } = {}) {
  if (isLoadingOrders) return;
  if (silent && (isEditingCard() || hasBusyCard())) return;

  const statusEl = document.getElementById("courierDbStatus");
  isLoadingOrders = true;
  try {
    const remote = await dbFetchOrders();
    orders = sortOrders(
      (remote || []).filter((o) => o && DELIVERY_STATUSES.includes(o.orderStatus))
    );
    if (statusEl) statusEl.hidden = true;
  } catch (err) {
    if (silent && orders.length) {
      // لو التحديث التلقائي فشل مؤقتاً نحتفظ بالبيانات المعروضة
    } else {
      orders = [];
      if (statusEl) {
        statusEl.hidden = false;
        statusEl.className = "db-status is-warning";
        statusEl.textContent = mapLoadError(err);
      }
    }
  } finally {
    isLoadingOrders = false;
  }
  renderAll();
}

/* ------------------------------- Rendering -------------------------------- */

function showNotice(text) {
  const el = document.getElementById("courierNotice");
  if (!el) return;
  el.textContent = text;
  el.hidden = false;
  if (noticeTimer) window.clearTimeout(noticeTimer);
  noticeTimer = window.setTimeout(() => {
    el.hidden = true;
  }, 3500);
}

function getFilteredOrders() {
  if (activeFilter === "ready") return orders.filter((o) => READY_STATUSES.includes(o.orderStatus));
  if (activeFilter === "pending") return orders.filter((o) => o.orderStatus === "خرج للشحن");
  if (activeFilter === "delivered") return orders.filter((o) => o.orderStatus === "تم التسليم");
  if (activeFilter === "failed") return orders.filter((o) => o.orderStatus === "تعذر التسليم");
  return orders;
}

function renderStats(stats) {
  const setText = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  };
  setText("cStatDues", formatEgp(stats.dues));
  setText("cStatDelivered", String(stats.deliveredCount));
  setText("cStatReady", String(stats.readyCount));
  setText("cStatPending", String(stats.pendingCount));
  setText("cStatFailed", String(stats.failedCount));
  setText("cStatCollected", formatEgp(stats.collected));
  setText("cStatCash", formatEgp(stats.cash));
  setText("cStatWallet", formatEgp(stats.wallet));
  setText("cStatRemaining", formatEgp(stats.remaining));
  setText("cStatNetCash", formatEgp(stats.netCash));
  setText("cStatAvgDuration", formatDuration(stats.avgDuration));
}

function renderFilterCounts(stats) {
  const setText = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(value);
  };
  setText("cCountAll", stats.total);
  setText("cCountReady", stats.readyCount);
  setText("cCountPending", stats.pendingCount);
  setText("cCountDelivered", stats.deliveredCount);
  setText("cCountFailed", stats.failedCount);
  document.querySelectorAll("[data-cfilter]").forEach((tab) => {
    const isActive = tab.dataset.cfilter === activeFilter;
    tab.classList.toggle("is-active", isActive);
    tab.setAttribute("aria-pressed", isActive ? "true" : "false");
  });
}

function buildOrderCard(order) {
  const remaining = getRemaining(order);
  const paid = Number(order.paidAmount || 0);
  const isDelivered = order.orderStatus === "تم التسليم";
  const isFailed = order.orderStatus === "تعذر التسليم";
  const isReady = READY_STATUSES.includes(order.orderStatus);
  const itemsHtml = (order.items || [])
    .map(
      (i) =>
        `<li>${escapeHtml(i.name || i.title)} (${escapeHtml(i.size)}) × ${Number(i.qty || 1)} — ${formatEgp(Number(i.price || 0) * Number(i.qty || 1))}</li>`
    )
    .join("");
  const channelOptions = CHANNELS.map(
    (ch) =>
      `<option value="${escapeHtml(ch)}" ${ch === (order.paymentChannel || "") ? "selected" : ""}>${
        ch || "اختار طريقة الدفع"
      }</option>`
  ).join("");
  const durationMs = getDeliveryDurationMs(order);
  const statusLabel = STATUS_LABELS[order.orderStatus] || order.orderStatus;
  const transferLabel = order.transferStatus || "لم يحوّل";

  return `
    <article class="courier-card" data-order-id="${escapeHtml(order.id)}">
      <header class="courier-card-head">
        <div>
          <span class="order-id">${escapeHtml(order.id)}</span>
          <span class="order-date">${escapeHtml(formatDate(order.createdAt))}</span>
        </div>
        <span class="status-pill ${statusClass(order.orderStatus)}">${escapeHtml(statusLabel)}</span>
      </header>

      <div class="courier-card-body">
        <div class="courier-customer">
          <strong>${escapeHtml(order.customerName)}</strong>
          <a href="tel:${escapeHtml(order.customerPhone)}">${escapeHtml(order.customerPhone)}</a>
          <p>${escapeHtml(order.customerAddress || "—")}</p>
          ${
            order.shippedAt
              ? `<span class="order-date">خرج للشحن: ${escapeHtml(formatDate(order.shippedAt))}</span>`
              : ""
          }
        </div>
        <ul class="items-list">${itemsHtml}</ul>
      </div>

      <div class="courier-money">
        <div><span>المنتجات</span><strong>${formatEgp(order.total)}</strong></div>
        <div><span>المدفوع</span><strong>${formatEgp(paid)}</strong></div>
        <div><span>الباقي</span><strong>${formatEgp(remaining)}</strong></div>
        <div><span>طريقة دفع العميل</span><strong>${escapeHtml(order.paymentChannel || "لسه متسجلش")}</strong></div>
        <div>
          <span>الشحن (${formatEgp(getShippingFee(order))})</span>
          <strong>${escapeHtml(transferLabel)}</strong>
        </div>
      </div>

      ${
        isDelivered
          ? `<p class="courier-done">تم التسليم ${escapeHtml(formatDate(order.deliveredAt))}${
              durationMs != null ? ` · مدة التوصيل: ${escapeHtml(formatDuration(durationMs))}` : ""
            }${durationMs != null ? ` · حساب التوصيل: ${formatEgp(getCourierFee(order))}` : ""}</p>`
          : ""
      }

      ${
        isDelivered
          ? `<div class="courier-form">
              <p class="courier-pickup-hint">الأوردر ده اتسلّم وبيانات التحصيل مقفولة — أي تعديل من لوحة الإدارة فقط.</p>
              ${
                order.courierNote
                  ? `<p class="courier-pickup-hint">ملاحظة: ${escapeHtml(order.courierNote)}</p>`
                  : ""
              }
            </div>`
          : isReady
          ? `<div class="courier-form courier-pickup">
              <p class="courier-pickup-hint">الأوردر جاهز للاستلام. اضغط الزر أول ما تستلمه عشان حالته تتحول لـ "خرج للشحن" وتظهر مع الأوردرات اللي معاك.</p>
              <div class="courier-actions">
                <button type="button" class="btn-primary btn-inline courier-pickup-btn">استلمت الأوردر — خرج للشحن</button>
              </div>
              <p class="courier-error" role="alert"></p>
            </div>`
          : `<div class="courier-form">
              <label class="field-inline">
                المبلغ المدفوع (EGP)
                <input type="number" class="courier-paid" min="0" max="${Number(order.total || 0)}" step="1" inputmode="decimal"
                  value="${paid > 0 ? paid : ""}" placeholder="${remaining}">
              </label>
              <button type="button" class="btn-mini courier-full-btn">دفع كامل المبلغ (${formatEgp(remaining)})</button>

              <label class="field-inline">
                طريقة الدفع
                <select class="courier-channel">${channelOptions}</select>
              </label>

              <label class="field-inline courier-note-field">
                ملاحظة للمندوب (اختياري)
                <input type="text" class="courier-note" maxlength="500" value="${escapeHtml(order.courierNote || "")}"
                  placeholder="مثلاً: العميل طلب إعادة المحاولة بكرة">
              </label>

              <p class="courier-error" role="alert"></p>

              <div class="courier-actions">
                ${
                  isFailed
                    ? `<button type="button" class="btn-primary btn-inline courier-pickup-btn">معايا تاني — خرج للشحن</button>`
                    : ""
                }
                ${
                  !isDelivered
                    ? `<button type="button" class="btn-primary btn-inline courier-deliver-btn">تم التسليم</button>`
                    : ""
                }
                ${
                  !isDelivered
                    ? `<button type="button" class="btn-outline-danger courier-fail-btn">${
                        isFailed ? "تأكيد تعذر التسليم" : "تعذر التسليم"
                      }</button>`
                    : ""
                }
                <button type="button" class="btn-ghost courier-save-btn">حفظ التحصيل / الملاحظة</button>
              </div>
            </div>`
      }
    </article>
  `;
}

function renderOrders() {
  const stats = computeStats(orders);
  renderStats(stats);
  renderFilterCounts(stats);

  const container = document.getElementById("courierOrders");
  const empty = document.getElementById("courierEmpty");
  if (!container) return;

  const filtered = getFilteredOrders();
  container.innerHTML = filtered.map(buildOrderCard).join("");
  if (empty) empty.hidden = filtered.length > 0;
}

function renderAll() {
  renderOrders();
}

/* -------------------------------- Actions --------------------------------- */

function setCardBusy(card, busy) {
  card.classList.toggle("is-busy", busy);
  card.querySelectorAll("button, input, select").forEach((el) => {
    el.disabled = busy;
  });
}

async function handleCardAction(card, nextStatus) {
  const id = card.dataset.orderId;
  const order = orders.find((o) => o.id === id);
  if (!order) return;

  const paidInput = card.querySelector(".courier-paid");
  const channelSelect = card.querySelector(".courier-channel");
  const noteInput = card.querySelector(".courier-note");
  const errorEl = card.querySelector(".courier-error");

  if (errorEl) errorEl.textContent = "";

  const total = Number(order.total || 0);
  const remaining = getRemaining(order);
  const rawPaid = (paidInput?.value || "").trim();
  let paid = rawPaid === "" ? 0 : Number(rawPaid);
  let channel = channelSelect?.value || "";

  if (!Number.isFinite(paid) || paid < 0) {
    if (errorEl) errorEl.textContent = "اكتب مبلغ مدفوع صحيح.";
    return;
  }

  if (nextStatus === "تم التسليم" && rawPaid === "") {
    paid = remaining;
  }

  if (paid > total) {
    if (errorEl) errorEl.textContent = `المدفوع أكبر من إجمالي الأوردر (${formatEgp(total)}).`;
    return;
  }

  if (nextStatus === "تم التسليم") {
    if (total > 0 && paid <= 0) {
      if (errorEl) errorEl.textContent = "لازم تسجل المبلغ المدفوع قبل ما تأكد التسليم.";
      return;
    }
    if (!channel) {
      if (errorEl) errorEl.textContent = "اختار طريقة الدفع قبل تسجيل التسليم.";
      return;
    }
  }

  if (paid > 0 && !channel) {
    if (errorEl) {
      errorEl.textContent = "اختار طريقة الدفع: العميل دفع كاش ولا حوّل على المحفظة؟";
    }
    return;
  }

  const patch = {
    paidAmount: Math.round(paid * 100) / 100,
    paymentChannel: channel,
    courierNote: (noteInput?.value || "").trim().slice(0, 500),
  };
  if (nextStatus) patch.orderStatus = nextStatus;

  setCardBusy(card, true);
  try {
    await dbUpdateOrder(id, patch);
    await loadOrders();
    if (nextStatus === "تم التسليم") {
      showNotice(`تم تسجيل تسليم الأوردر ${id}. حساب التوصيل: ${formatEgp(getCourierFee(order))}`);
    } else if (nextStatus === "تعذر التسليم") {
      showNotice(`تم تسجيل تعذر تسليم الأوردر ${id}.`);
    } else {
      showNotice(`تم حفظ بيانات التحصيل للأوردر ${id}.`);
    }
  } catch (err) {
    setCardBusy(card, false);
    if (errorEl) errorEl.textContent = mapUpdateError(err);
  }
}

async function handlePickup(card) {
  const id = card.dataset.orderId;
  const order = orders.find((o) => o.id === id);
  if (!order) return;

  const errorEl = card.querySelector(".courier-error");
  if (errorEl) errorEl.textContent = "";

  setCardBusy(card, true);
  try {
    await dbUpdateOrder(id, { orderStatus: "خرج للشحن" });
    await loadOrders();
    showNotice(`تم استلام الأوردر ${id} — حالته الآن "خرج للشحن".`);
  } catch (err) {
    setCardBusy(card, false);
    if (errorEl) errorEl.textContent = mapUpdateError(err);
  }
}

function handleListClick(e) {
  const btn = e.target.closest("button");
  if (!btn) return;
  const card = btn.closest(".courier-card");
  if (!card) return;
  const orderId = card.dataset.orderId;
  const order = orders.find((o) => o.id === orderId);
  if (!order) return;

  if (btn.classList.contains("courier-pickup-btn")) {
    handlePickup(card);
    return;
  }
  if (btn.classList.contains("courier-full-btn")) {
    const paidInput = card.querySelector(".courier-paid");
    const channelSelect = card.querySelector(".courier-channel");
    if (paidInput) paidInput.value = String(getRemaining(order));
    if (channelSelect && !channelSelect.value) channelSelect.focus();
    return;
  }
  if (btn.classList.contains("courier-deliver-btn")) {
    handleCardAction(card, "تم التسليم");
    return;
  }
  if (btn.classList.contains("courier-fail-btn")) {
    handleCardAction(card, "تعذر التسليم");
    return;
  }
  if (btn.classList.contains("courier-save-btn")) {
    handleCardAction(card, null);
  }
}

/* ---------------------------------- Init ---------------------------------- */

function updateClock() {
  const el = document.getElementById("courierLiveClock");
  if (el) el.textContent = new Date().toLocaleString("ar-EG");
}

function init() {
  document.getElementById("courierLoginForm")?.addEventListener("submit", handleCourierLogin);

  document.getElementById("courierLogoutBtn")?.addEventListener("click", async () => {
    try { await signOutUser(); } catch {}
    await syncAuthView();
  });

  document.getElementById("courierRefreshBtn")?.addEventListener("click", async () => {
    const btn = document.getElementById("courierRefreshBtn");
    if (btn) btn.disabled = true;
    await loadOrders();
    if (btn) btn.disabled = false;
  });

  document.getElementById("courierOrders")?.addEventListener("click", handleListClick);

  document.querySelectorAll("[data-cfilter]").forEach((tab) => {
    tab.addEventListener("click", () => {
      activeFilter = tab.dataset.cfilter || "all";
      renderAll();
    });
  });

  updateClock();
  window.setInterval(updateClock, 1000);

  // تحديث تلقائي كل 15 ثانية عشان الأوردرات الجديدة تظهر للمندوب فوراً
  window.setInterval(() => {
    if (document.hidden || !currentUser) return;
    loadOrders({ silent: true });
  }, 15000);

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && currentUser) loadOrders({ silent: true });
  });
  window.addEventListener("focus", () => {
    if (currentUser) loadOrders({ silent: true });
  });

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
