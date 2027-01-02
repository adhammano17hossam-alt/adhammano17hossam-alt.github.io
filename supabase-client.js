// @supabase/supabase-js v2.121.0 is vendored locally in vendor/ and loaded by a classic script tag before this module.
const { createClient } = globalThis.supabase;

const SUPABASE_URL = "https://szkivfqidionibnyndiu.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_rLf5lwfWyNye6_OpsVMfYQ_ZvDCXOGD";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

/* -------------------------------------------------------------------------- */
/*                                   Auth                                     */
/* -------------------------------------------------------------------------- */

export async function signInWithGoogle() {
  const safeOrigin =
    window.location.protocol === "file:"
      ? "http://127.0.0.1:5500"
      : window.location.origin + window.location.pathname;

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: safeOrigin },
  });
  if (error) throw error;
  return data;
}

export async function signInWithEmail(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function sendPhoneOtp(phone) {
  const { data, error } = await supabase.auth.signInWithOtp({ phone });
  if (error) throw error;
  return data;
}

export async function verifyPhoneOtp(phone, token) {
  const { data, error } = await supabase.auth.verifyOtp({
    phone,
    token,
    type: "sms",
  });
  if (error) throw error;
  return data;
}

export async function signOutUser() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function getSessionUser() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data?.session?.user ?? null;
}

// الأدمن فقط: لازم يكون في App Metadata بتاع المستخدم {"role": "admin"}
export function isAdminUser(user) {
  return user?.app_metadata?.role === "admin";
}

// المندوب: لازم يكون في App Metadata بتاع المستخدم {"role": "courier"}
export function isCourierUser(user) {
  return user?.app_metadata?.role === "courier";
}

/* -------------------------------------------------------------------------- */
/*                              Products (Supabase)                           */
/* -------------------------------------------------------------------------- */

const PRODUCT_FIELD_TO_COLUMN = {
  id: "id",
  title: "title",
  price: "price",
  img: "img",
  note: "note",
  badge: "badge",
  badgeStyle: "badge_style",
  stock: "stock",
  stockTotal: "stock_total",
  sizes: "sizes",
  active: "active",
  sortOrder: "sort_order",
};

function rowToProduct(row) {
  const sizes = Array.isArray(row.sizes) ? row.sizes.map(String).filter(Boolean) : [];
  return {
    id: row.id,
    title: row.title || "",
    price: Number(row.price || 0),
    img: row.img || "",
    note: row.note || "",
    badge: row.badge || "",
    badgeStyle: row.badge_style === "green" ? "green" : "",
    stock: Math.max(0, Math.round(Number(row.stock || 0))),
    stockTotal: Math.max(0, Math.round(Number(row.stock_total || 0))),
    sizes: sizes.length ? sizes : ["M", "L", "XL"],
    active: row.active !== false,
    sortOrder: Number(row.sort_order || 0),
    createdAt: row.created_at || "",
    updatedAt: row.updated_at || "",
  };
}

function productToRow(product) {
  const row = {};
  for (const [field, column] of Object.entries(PRODUCT_FIELD_TO_COLUMN)) {
    if (product[field] === undefined) continue;
    row[column] = product[field];
  }
  if (row.price !== undefined) row.price = Math.max(0, Number(row.price) || 0);
  if (row.stock !== undefined) row.stock = Math.max(0, Math.round(Number(row.stock) || 0));
  if (row.stockTotal !== undefined) {
    row.stockTotal = Math.max(0, Math.round(Number(row.stockTotal) || 0));
  }
  if (row.sortOrder !== undefined) row.sortOrder = Math.round(Number(row.sortOrder) || 0);
  if (row.sizes !== undefined) {
    row.sizes = (Array.isArray(row.sizes) ? row.sizes : [])
      .map((s) => String(s).trim())
      .filter(Boolean);
  }
  if (row.active !== undefined) row.active = Boolean(row.active);
  return row;
}

// المنتجات للواجهة: activeOnly بيرجّع الظاهر في المتجر بس (للأدمن سيبها false عشان يشوف المخفي كمان)
export async function dbFetchProducts({ activeOnly = false } = {}) {
  let query = supabase
    .from("products")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (activeOnly) query = query.eq("active", true);
  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map(rowToProduct);
}

// إضافة منتج جديد (للأدمن فقط حسب RLS)
export async function dbCreateProduct(product) {
  const { data, error } = await supabase
    .from("products")
    .insert(productToRow(product))
    .select("*");
  if (error) throw error;
  if (!data || !data.length) {
    const denied = new Error("PRODUCT_CREATE_NOT_APPLIED");
    denied.code = "NOT_APPLIED";
    throw denied;
  }
  return rowToProduct(data[0]);
}

// تعديل منتج (للأدمن فقط) — يرجع المنتج بعد التعديل
export async function dbUpdateProduct(productId, patch) {
  const payload = productToRow(patch);
  delete payload.id;
  if (!Object.keys(payload).length) return null;

  const { data, error } = await supabase
    .from("products")
    .update(payload)
    .eq("id", productId)
    .select("*");
  if (error) throw error;
  if (!data || !data.length) {
    const denied = new Error("PRODUCT_UPDATE_NOT_APPLIED");
    denied.code = "NOT_APPLIED";
    throw denied;
  }
  return rowToProduct(data[0]);
}

export async function dbDeleteProduct(productId) {
  const { data, error } = await supabase
    .from("products")
    .delete()
    .eq("id", productId)
    .select("id");
  if (error) throw error;
  if (!data || !data.length) {
    const denied = new Error("PRODUCT_DELETE_NOT_APPLIED");
    denied.code = "NOT_APPLIED";
    throw denied;
  }
  return true;
}

/* -------------------------------------------------------------------------- */
/*                              Orders (Supabase)                             */
/* -------------------------------------------------------------------------- */

const FIELD_TO_COLUMN = {
  id: "id",
  createdAt: "created_at",
  customerName: "customer_name",
  customerPhone: "customer_phone",
  customerAddress: "customer_address",
  shippingZone: "shipping_zone",
  items: "items",
  promoCode: "promo_code",
  paymentMethod: "payment_method",
  transferStatus: "transfer_status",
  orderStatus: "order_status",
  subtotal: "subtotal",
  discount: "discount",
  total: "total",
  shippingFee: "shipping_fee",
  courierFee: "courier_fee",
  shippedAt: "shipped_at",
  deliveredAt: "delivered_at",
  paidAmount: "paid_amount",
  paymentChannel: "payment_channel",
  courierNote: "courier_note",
};

function rowToOrder(row) {
  return {
    id: row.id,
    createdAt: row.created_at,
    customerName: row.customer_name || "",
    customerPhone: row.customer_phone || "",
    customerAddress: row.customer_address || "",
    shippingZone: row.shipping_zone || "",
    items: Array.isArray(row.items) ? row.items : [],
    promoCode: row.promo_code || "",
    paymentMethod: row.payment_method || "كاش عند الاستلام",
    transferStatus: row.transfer_status || "لم يحوّل",
    orderStatus: row.order_status || "جديد",
    subtotal: Number(row.subtotal || 0),
    discount: Number(row.discount || 0),
    total: Number(row.total || 0),
    shippingFee: Number(row.shipping_fee ?? 60),
    courierFee: Number(row.courier_fee ?? 60),
    shippedAt: row.shipped_at || null,
    deliveredAt: row.delivered_at || null,
    paidAmount: Number(row.paid_amount || 0),
    paymentChannel: row.payment_channel || "",
    courierNote: row.courier_note || "",
  };
}

function orderToRow(order) {
  const row = {};
  for (const [field, column] of Object.entries(FIELD_TO_COLUMN)) {
    if (order[field] === undefined) continue;
    let value = order[field];
    if (field === "promoCode" && !value) value = null;
    if (field === "shippingZone" && !value) value = "";
    if (field === "paymentChannel" && !value) value = "";
    if (field === "courierNote" && !value) value = "";
    if (field === "paidAmount") value = Math.max(0, Number(value) || 0);
    if ((field === "shippingFee" || field === "courierFee") && value !== null) {
      value = Math.max(0, Number(value) || 0);
    }
    row[column] = value;
  }
  if (Array.isArray(row.items)) {
    row.items = row.items.map((item) => ({
      id: String(item.id ?? ""),
      name: String(item.name ?? item.title ?? ""),
      size: String(item.size ?? ""),
      qty: Number(item.qty || 1),
      price: Number(item.price || 0),
    }));
  }
  return row;
}

export function isMissingColumnError(error) {
  return (
    error?.code === "PGRST204" ||
    error?.code === "42703" ||
    /could not find the .*column|column .* does not exist/i.test(String(error?.message || ""))
  );
}

export function isMissingTableError(error) {
  return (
    error?.code === "PGRST205" ||
    error?.code === "42P01" ||
    /could not find the table|relation .* does not exist/i.test(String(error?.message || ""))
  );
}

// كل الأوردرات (للأدمن فقط حسب RLS)
export async function dbFetchOrders() {
  const { data, error } = await supabase
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data || []).map(rowToOrder);
}

// حفظ أوردر جديد (للأدمن من لوحة الإدارة / رفع الأوردرات المعلّقة المحلية)
export async function dbCreateOrder(order) {
  const { error } = await supabase.from("orders").insert(orderToRow(order));
  if (error) throw error;
  return order;
}

// إنشاء أوردر من المتجر عن طريق Edge Function (Turnstile + تحقق على السيرفر)
export class OrderApiError extends Error {
  constructor(code, status = 0, retryAfter = 0) {
    super(code);
    this.name = "OrderApiError";
    this.code = code;
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

export async function dbSubmitOrder(order, turnstileToken) {
  let res;
  try {
    const signal = typeof AbortSignal !== "undefined" && AbortSignal.timeout
      ? AbortSignal.timeout(20000)
      : undefined;
    res = await fetch(`${SUPABASE_URL}/functions/v1/create-order`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify({ order, turnstileToken: turnstileToken || "" }),
      signal,
    });
  } catch {
    throw new OrderApiError("NETWORK_ERROR", 0);
  }

  let data = null;
  try {
    data = await res.json();
  } catch {}

  if (res.ok && data?.ok) return data.order || order;

  const code = typeof data?.error === "string" && data.error ? data.error : `HTTP_${res.status}`;
  const retryAfter = Math.max(0, Math.ceil(Number(data?.retryAfter) || 0));
  throw new OrderApiError(code, res.status, retryAfter);
}

// تعديل حقول أوردر (للأدمن فقط) — يرجع true لو اتعدّل فعلاً
export async function dbUpdateOrder(orderId, patch) {
  const payload = {};
  for (const [field, value] of Object.entries(patch || {})) {
    if (field === "id" || field === "createdAt") continue;
    const column = FIELD_TO_COLUMN[field];
    if (!column) continue;
    payload[column] = value;
  }
  if (!Object.keys(payload).length) return false;

  const { data, error } = await supabase
    .from("orders")
    .update(payload)
    .eq("id", orderId)
    .select("id");
  if (error) throw error;
  if (!data || !data.length) {
    const denied = new Error("ORDER_UPDATE_NOT_APPLIED");
    denied.code = "NOT_APPLIED";
    throw denied;
  }
  return true;
}

export async function dbDeleteOrder(orderId) {
  const { data, error } = await supabase
    .from("orders")
    .delete()
    .eq("id", orderId)
    .select("id");
  if (error) throw error;
  if (!data || !data.length) {
    const denied = new Error("ORDER_DELETE_NOT_APPLIED");
    denied.code = "NOT_APPLIED";
    throw denied;
  }
  return true;
}

export async function dbClearOrders() {
  const { data, error } = await supabase
    .from("orders")
    .delete()
    .gte("created_at", "1970-01-01T00:00:00Z")
    .select("id");
  if (error) throw error;
  return (data || []).length;
}

/* -------------------------------------------------------------------------- */
/*                            Order tracking (RPC)                            */
/* -------------------------------------------------------------------------- */

// بيرجع الأوردر لو رقم الأوردر + رقم الموبايل متطابقين، وغير كده null
export async function dbTrackOrder(orderId, phone) {
  const { data, error } = await supabase.rpc("track_order", {
    p_order_id: String(orderId || "").trim(),
    p_phone: String(phone || "").trim(),
  });
  if (error) throw error;
  return data || null;
}

export function isMissingFunctionError(error) {
  return (
    error?.code === "PGRST202" ||
    error?.code === "42883" ||
    /could not find the function|function .* does not exist/i.test(String(error?.message || ""))
  );
}
