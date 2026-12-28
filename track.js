import {
  dbTrackOrder,
  isMissingFunctionError,
  isMissingTableError,
} from "./supabase-client.js";

const ORDERS_KEY = "kreezz_orders";
const STEP_ORDER = ["جديد", "قيد التجهيز", "خرج للشحن", "تم التسليم"];
const DEFAULT_SHIPPING_FEE = 60;
const WA_NUMBER = "201276163965";

function waLink(message) {
  return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(String(message || "").trim())}`;
}

const form = document.getElementById("trackForm");
const idInput = document.getElementById("trackOrderId");
const phoneInput = document.getElementById("trackPhone");
const submitBtn = document.getElementById("trackSubmitBtn");
const messageEl = document.getElementById("trackMessage");
const resultEl = document.getElementById("trackResult");

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatEgp(amount) {
  return `${Number(amount || 0).toLocaleString("en-US")} EGP`;
}

function formatDate(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString("ar-EG", { dateStyle: "medium", timeStyle: "short" });
}

function digitsTail(phone) {
  return String(phone || "").replace(/\D/g, "").slice(-10);
}

function setMessage(text, type = "error") {
  if (!messageEl) return;
  messageEl.hidden = !text;
  messageEl.className = `track-message ${type === "info" ? "is-info" : "is-error"}`;
  messageEl.textContent = text || "";
}

// لو الأوردر لسه محفوظ محلياً على نفس الجهاز (قبل ما الجدول يتعمل أو النت يقطع)
function findLocalOrder(orderId, phone) {
  try {
    const list = JSON.parse(localStorage.getItem(ORDERS_KEY) || "[]");
    if (!Array.isArray(list)) return null;
    const phoneTail = digitsTail(phone);
    return (
      list.find(
        (o) =>
          o &&
          String(o.id || "").toUpperCase() === orderId &&
          digitsTail(o.customerPhone) === phoneTail
      ) || null
    );
  } catch {
    return null;
  }
}

function renderResult(order) {
  const status = order.orderStatus || "جديد";

  document.getElementById("trackOrderNum").textContent = order.id || "";
  document.getElementById("trackDate").textContent = order.createdAt
    ? `اتعمل في ${formatDate(order.createdAt)}`
    : "";

  const pill = document.getElementById("trackStatusPill");
  pill.textContent = status;
  const failedStatus = status === "تعذر التسليم";
  pill.className =
    "track-status-pill" +
    (status === "تم التسليم"
      ? " is-delivered"
      : status === "ملغي" || failedStatus
        ? " is-cancelled"
        : "");

  const stepsEl = document.getElementById("trackSteps");
  const cancelledEl = document.getElementById("trackCancelled");
  const failedEl = document.getElementById("trackFailed");
  if (status === "ملغي") {
    stepsEl.hidden = true;
    cancelledEl.hidden = false;
    if (failedEl) failedEl.hidden = true;
  } else {
    stepsEl.hidden = false;
    cancelledEl.hidden = true;
    if (failedEl) failedEl.hidden = !failedStatus;
    const currentIndex = failedStatus ? 2 : Math.max(0, STEP_ORDER.indexOf(status));
    stepsEl.querySelectorAll(".track-step").forEach((li, idx) => {
      li.classList.toggle("is-done", idx < currentIndex);
      li.classList.toggle("is-current", idx === currentIndex);
    });
  }

  const items = Array.isArray(order.items) ? order.items : [];
  const itemsEl = document.getElementById("trackItems");
  itemsEl.innerHTML = items.length
    ? items
        .map((item) => {
          const qty = Number(item.qty || 1);
          const lineTotal = formatEgp(Number(item.price || 0) * qty);
          return `
            <li>
              <div>
                <strong>${escapeHtml(item.name || item.title || "Item")}</strong>
                <small>المقاس: ${escapeHtml(item.size || "-")} · الكمية: ${qty}</small>
              </div>
              <span>${lineTotal}</span>
            </li>`;
        })
        .join("")
    : `<li><span>مفيش قطع مسجلة في الأوردر ده.</span></li>`;

  document.getElementById("trackSubtotal").textContent = formatEgp(order.subtotal);

  const discount = Number(order.discount || 0);
  const discountRow = document.getElementById("trackDiscountRow");
  discountRow.hidden = discount <= 0;
  if (discount > 0) {
    document.getElementById("trackPromo").textContent = order.promoCode
      ? `(${order.promoCode})`
      : "";
    document.getElementById("trackDiscount").textContent = `-${formatEgp(discount)}`;
  }

  const shippingFee = Number(order.shippingFee ?? DEFAULT_SHIPPING_FEE) || 0;
  const shippingEl = document.getElementById("trackShipping");
  if (shippingEl) shippingEl.textContent = formatEgp(shippingFee);
  document.getElementById("trackTotal").textContent = formatEgp(
    Number(order.total || 0) + shippingFee
  );
  const method = order.paymentMethod || "-";
  const transfer = order.transferStatus || "-";
  const isWalletShipping = method === "محفظة إلكترونية" && transfer !== "كاش عند الاستلام";
  document.getElementById("trackMeta").textContent = isWalletShipping
    ? `الشحن: 60 جنيه على المحفظة الإلكترونية (${transfer === "تم التحويل" ? "تم تحويل الشحن" : "في انتظار تحويل الشحن"}) · ثمن المنتجات: كاش عند الاستلام`
    : `طريقة الدفع: ${method} · حالة الدفع: ${transfer} · ثمن المنتجات: كاش عند الاستلام`;

  const waHelp = document.getElementById("trackWaHelp");
  if (waHelp) {
    const orderId = order.id || "";
    waHelp.href = waLink(
      `أهلًا KREEZZ 🍒 محتاج مساعدة في أوردر ${orderId} (حالته: ${status})`
    );
    waHelp.hidden = false;
  }

  resultEl.hidden = false;
  resultEl.scrollIntoView({
    behavior: prefersReducedMotion ? "auto" : "smooth",
    block: "nearest",
  });
}

async function handleSubmit(e) {
  e.preventDefault();
  const orderId = (idInput?.value || "").trim().toUpperCase();
  const phone = (phoneInput?.value || "").trim();

  resultEl.hidden = true;

  if (!orderId || !phone) {
    setMessage("اكتب رقم الأوردر ورقم الموبايل اللي طلبت بيهم.");
    return;
  }
  if (digitsTail(phone).length < 8) {
    setMessage("اكتب رقم موبايل صحيح.");
    return;
  }

  const oldLabel = submitBtn.textContent;
  submitBtn.disabled = true;
  submitBtn.textContent = "جارٍ البحث...";
  setMessage("جارٍ البحث عن الأوردر...", "info");

  try {
    const order = await dbTrackOrder(orderId, phone);
    if (order) {
      setMessage("");
      renderResult(order);
      const url = new URL(window.location.href);
      url.searchParams.set("order", order.id);
      window.history.replaceState(null, "", url);
      return;
    }

    // مفيش نتيجة من السيرفر — نجرب نشوف لو الأوردر محفوظ محلياً على الجهاز
    const local = findLocalOrder(orderId, phone);
    if (local) {
      setMessage(
        "الأوردر ده محفوظ على الجهاز ده بس ولسه مش متزامن مع السيرفر — دي آخر حالة معروفة.",
        "info"
      );
      renderResult(local);
      return;
    }

    setMessage("مفيش أوردر بالبيانات دي. اتأكد من رقم الأوردر ورقم الموبايل وجرب تاني.");
  } catch (err) {
    const serviceDown = isMissingFunctionError(err) || isMissingTableError(err);

    // لو الخدمة لسه مش متظبطة، ممكن نلاقيه محلياً على نفس الجهاز
    const local = serviceDown ? findLocalOrder(orderId, phone) : null;
    if (local) {
      setMessage(
        "خدمة التتبع على السيرفر لسه مش مفعّلة — عرضنا لك نسخة الأوردر المحفوظة على الجهاز ده.",
        "info"
      );
      renderResult(local);
      return;
    }

    if (serviceDown) {
      setMessage(
        "خدمة تتبع الأوردرات لسه مش مفعّلة على السيرفر. صاحب الموقع لازم يشغّل ملف supabase/schema.sql."
      );
    } else if (err?.message && /fetch|network|load failed/i.test(err.message)) {
      setMessage("تعذر الاتصال بالسيرفر. اتأكد من النت وجرب تاني.");
    } else {
      setMessage("حصلت مشكلة وإحنا بنجيب الأوردر. جرب تاني بعد شوية.");
    }
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = oldLabel;
  }
}

form?.addEventListener("submit", handleSubmit);

// تعبئة رقم الأوردر تلقائياً لو جاي من رابط ?order=KZ-...
try {
  const preset = new URLSearchParams(window.location.search).get("order");
  if (preset && idInput) {
    idInput.value = preset.trim().toUpperCase();
    phoneInput?.focus();
  }
} catch {}
