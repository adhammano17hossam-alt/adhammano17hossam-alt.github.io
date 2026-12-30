(function () {
  const WHATSAPP_NUMBER = "201276163965"; // رقم واتساب المتجر بدون +
  const EWALLET_NUMBER = "01276163965"; // رقم المحفظة الإلكترونية اللي بيحوّل عليه الشحن
  const PAYMENT_METHOD = "محفظة إلكترونية"; // طريقة دفع تكلفة الشحن
  // تكلفة الشحن الثابتة للعميل (بتتحوّل على المحفظة الإلكترونية) + أجر توصيل المندوب للأوردر المسلّم.
  const SHIPPING_FEE = 60;
  const COURIER_FEE = 60;

  // Cloudflare Turnstile (تحقق "أنا مش روبوت") — حط هنا الـ Site Key من Cloudflare Dashboard.
  // لو فاضي، التحقق مش هيتعرض (لازم الإعداد ده في الإنتاج).
  const TURNSTILE_SITE_KEY = "0x4AAAAAAG6zxQwvpVccSu2k";

  // المنتجات: المصدر الأساسي جدول products في Supabase (بيتقري تحت).
  // كروت المنتجات المكتوبة في index.html هي النسخة الاحتياطية لو الجدول لسه مش متعمل أو النت قطع.
  const productsGrid = document.querySelector(".products-grid");

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function readProductsFromDom() {
    const map = {};
    document.querySelectorAll(".product-card").forEach((card) => {
      const id = card.querySelector(".add-to-cart-btn[data-id], .quick-add[data-id]")?.dataset.id;
      if (!id) return;
      const title = card.querySelector(".product-info h3")?.textContent.trim() || id;
      const priceText = card.querySelector(".price")?.textContent || "";
      const price = Number(priceText.replace(/[^\d.]/g, "")) || 0;
      const img = card.querySelector(".product-img img")?.getAttribute("src") || "";
      const note = card.querySelector(".product-note")?.textContent.trim() || "";
      const badgeEl = card.querySelector(".product-img .badge");
      const badge = badgeEl?.textContent.trim() || "";
      const badgeStyle = badgeEl?.classList.contains("green") ? "green" : "";
      const sizes = [...card.querySelectorAll(".size-select option")]
        .map((opt) => opt.value.trim())
        .filter(Boolean);

      const headSpans = card.querySelectorAll(".stock-head span");
      const stockMatch = (headSpans[0]?.textContent || "").match(/\d+/);
      const totalMatch = (headSpans[1]?.textContent || "").match(/\d+/);
      const stock = stockMatch ? Number(stockMatch[0]) : 0;
      const stockTotal = totalMatch ? Number(totalMatch[0]) : stock;

      map[id] = {
        id,
        title,
        price,
        img,
        note,
        badge,
        badgeStyle,
        stock,
        stockTotal: Math.max(stock, stockTotal),
        sizes: sizes.length ? sizes : ["M", "L", "XL"],
      };
    });
    return map;
  }

  let PRODUCTS = readProductsFromDom();

  function normalizeProduct(raw) {
    if (!raw || !raw.id) return null;
    const sizes = Array.isArray(raw.sizes)
      ? raw.sizes.map((s) => String(s).trim()).filter(Boolean)
      : [];
    const stock = Math.max(0, Math.round(Number(raw.stock || 0)));
    return {
      id: String(raw.id),
      title: String(raw.title || raw.id),
      price: Math.max(0, Number(raw.price || 0)),
      img: String(raw.img || ""),
      note: String(raw.note || ""),
      badge: String(raw.badge || ""),
      badgeStyle: raw.badgeStyle === "green" ? "green" : "",
      stock,
      stockTotal: Math.max(stock, Math.round(Number(raw.stockTotal || 0))),
      sizes: sizes.length ? sizes : ["M", "L", "XL"],
    };
  }

  function renderProductCard(product, index) {
    const soldOut = product.stock <= 0;
    const pct = soldOut
      ? 0
      : product.stockTotal > 0
        ? Math.min(100, Math.round((product.stock / product.stockTotal) * 100))
        : 100;
    const num = String(index + 1).padStart(2, "0");
    const badgeHtml = product.badge
      ? `<span class="badge${product.badgeStyle === "green" ? " green" : ""}">${escapeHtml(product.badge)}</span>`
      : "";
    const selectedSize = product.sizes.includes("L")
      ? "L"
      : product.sizes[Math.min(1, product.sizes.length - 1)];
    const optionsHtml = product.sizes
      .map(
        (size) =>
          `<option value="${escapeHtml(size)}"${size === selectedSize ? " selected" : ""}>${escapeHtml(size)}</option>`
      )
      .join("");
    const stockHead = soldOut
      ? `<span>Sold Out</span><span>خلص</span>`
      : `<span>Only ${product.stock} left</span><span>of ${product.stockTotal}</span>`;
    const delay = index === 0 ? "" : ` style="--reveal-delay: ${index * 90}ms"`;
    const disabledAttr = soldOut ? " disabled" : "";

    return `
      <article class="product-card${soldOut ? " is-sold-out" : ""}" data-reveal${delay}>
        <div class="product-img">
          ${badgeHtml}
          <span class="product-index" aria-hidden="true">${num}</span>
          <img src="${escapeHtml(product.img)}" alt="KREEZZ ${escapeHtml(product.title)}" loading="lazy">
          <button class="quick-add" type="button" data-id="${escapeHtml(product.id)}" aria-label="Quick add ${escapeHtml(product.title)} to cart"${disabledAttr}>
            <span class="quick-add-label">${soldOut ? "Sold Out" : "Quick Add"}</span>
            <i aria-hidden="true">${soldOut ? "×" : "+"}</i>
          </button>
        </div>
        <div class="product-info">
          <h3>${escapeHtml(product.title)}</h3>
          <p class="price">${product.price.toLocaleString("en-US")} <span>EGP</span></p>
          ${product.note ? `<p class="product-note">${escapeHtml(product.note)}</p>` : ""}
          <div class="stock">
            <div class="stock-head">${stockHead}</div>
            <div class="stock-bar"><i style="--fill: ${pct}%"></i></div>
          </div>
          <div class="product-actions">
            <select class="size-select" aria-label="Select size"${disabledAttr}>${optionsHtml}</select>
            <button class="card-btn add-to-cart-btn" type="button" data-id="${escapeHtml(product.id)}"${disabledAttr}>${soldOut ? "Sold Out" : "Add to Cart"}</button>
          </div>
        </div>
      </article>`;
  }

  // بتستبدل المنتجات المعروضة ببيانات Supabase (أو تسيب كروت HTML لو لسه محملتش)
  function applyProducts(list) {
    const map = {};
    const ordered = [];
    (Array.isArray(list) ? list : []).forEach((raw) => {
      const product = normalizeProduct(raw);
      if (!product || map[product.id]) return;
      map[product.id] = product;
      ordered.push(product);
    });
    PRODUCTS = map;

    if (productsGrid) {
      if (!ordered.length) {
        productsGrid.innerHTML =
          '<p class="products-empty" dir="rtl">مفيش منتجات متاحة حالياً — تابعنا على واتساب عشان تعرف أول ما الـ Drop الجديد ينزل.</p>';
      } else {
        productsGrid.innerHTML = ordered.map((product, i) => renderProductCard(product, i)).join("");
        mountDynamicProductCards();
      }
    }
    syncCartWithProducts();
  }

  function mountDynamicProductCards() {
    if (!productsGrid) return;
    productsGrid.querySelectorAll(".product-card").forEach((card) => bindCardTilt(card));
    if (revealObserver) {
      productsGrid.querySelectorAll("[data-reveal]").forEach((el) => revealObserver.observe(el));
    }

    productsGrid.querySelectorAll(".product-img img").forEach((img) => {
      const wrap = img.closest(".product-img");
      const markLoaded = () => wrap.classList.add("is-loaded");
      img.addEventListener(
        "error",
        () => {
          if (!img.dataset.fallbackDone) {
            img.dataset.fallbackDone = "1";
            const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="750"><rect width="600" height="750" fill="#141418"/><text x="300" y="380" fill="#f5f5f7" font-family="sans-serif" font-size="36" font-weight="700" text-anchor="middle">KREEZZ</text></svg>`;
            img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
          }
          markLoaded();
        },
        { once: true }
      );
      if (img.complete) markLoaded();
      else img.addEventListener("load", markLoaded, { once: true });
    });
  }

  async function loadRemoteProducts() {
    try {
      const api = await import("./supabase-client.js");
      const list = await api.dbFetchProducts({ activeOnly: true });
      if (Array.isArray(list)) applyProducts(list);
    } catch {
      // جدول products لسه مش متعمل أو النت قطع — نسيب كروت index.html زي ما هي
    }
  }

  // لو السعر أو الاسم اتغيروا من الأدمن، نحدّث السلة المحفوظة
  function syncCartWithProducts() {
    let changed = false;
    cart.forEach((item) => {
      const live = PRODUCTS[item.id];
      if (!live) return;
      if (item.price !== live.price || item.title !== live.title || item.img !== live.img) {
        item.title = live.title;
        item.price = live.price;
        item.img = live.img;
        changed = true;
      }
    });
    if (changed) {
      writeJson(STORAGE_KEYS.cart, cart);
      renderCart();
    }
  }

  const STORAGE_KEYS = {
    cart: "kreezz_cart_v2",
    theme: "kreezz_theme_v1",
  };

  // نفس المفاتيح اللي لوحة الإدارة بتقرأ منها
  const ORDERS_KEY = "kreezz_orders";
  const PENDING_ORDERS_KEY = "kreezz_orders_pending_v1";
  const ORDER_DEDUPE_MS = 120000;

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }

  let cart = readJson(STORAGE_KEYS.cart, []);
  try {
    localStorage.removeItem("kreezz_promo_v1");
  } catch {}

  // Theme (Dark / Light)
  const themeToggleBtn = document.getElementById("themeToggleBtn");

  function applyTheme(theme) {
    const next = theme === "light" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    if (themeToggleBtn) {
      themeToggleBtn.textContent = next === "light" ? "Dark" : "Light";
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", next === "light" ? "#f4f1ec" : "#070709");
    }
    writeJson(STORAGE_KEYS.theme, next);
  }

  applyTheme(readJson(STORAGE_KEYS.theme, "dark"));

  themeToggleBtn?.addEventListener("click", () => {
    const current = document.documentElement.dataset.theme === "light" ? "light" : "dark";
    applyTheme(current === "light" ? "dark" : "light");
  });

  // Elements
  const cartDrawer = document.getElementById("cartDrawer");
  const cartOverlay = document.getElementById("cartOverlay");
  const cartItemsEl = document.getElementById("cartItems");
  const cartCountEl = document.getElementById("cartCount");
  const cartTotalEl = document.getElementById("cartTotal");
  const cartSubtotalEl = document.getElementById("cartSubtotal");
  const cartShippingEl = document.getElementById("cartShipping");
  const mobileCartCount = document.getElementById("mobileCartCount");
  const mobileCartTotal = document.getElementById("mobileCartTotal");

  const sizeModal = document.getElementById("sizeModal");
  const sizeOverlay = document.getElementById("sizeModalOverlay");

  const payModal = document.getElementById("payModal");
  const payOverlay = document.getElementById("payOverlay");

  const placeOrderBtn = document.getElementById("placeOrderBtn");

  const footerWaLink = document.getElementById("footerWaLink");
  if (footerWaLink) footerWaLink.href = `https://wa.me/${WHATSAPP_NUMBER}`;

  const cartBtn = document.getElementById("openCartBtn");
  function bumpCartBtn() {
    if (!cartBtn) return;
    cartBtn.classList.remove("is-bumped");
    void cartBtn.offsetWidth;
    cartBtn.classList.add("is-bumped");
  }

  function cartQtyFor(id) {
    return cart.filter((i) => i.id === id).reduce((sum, i) => sum + i.qty, 0);
  }

  function addItemToCart(id, size) {
    const product = PRODUCTS[id];
    if (!product) return null;
    if (product.stock <= 0) {
      showToast(`للأسف ${product.title} خلص من المخزون.`, "error");
      return null;
    }
    if (cartQtyFor(id) >= product.stock) {
      showToast(`الكمية المتاحة من ${product.title}: ${product.stock} بس.`, "error");
      return null;
    }
    const existing = cart.find((i) => i.id === id && i.size === size);
    if (existing) existing.qty += 1;
    else {
      cart.push({
        id: product.id,
        title: product.title,
        price: product.price,
        img: product.img,
        size,
        qty: 1,
      });
    }
    writeJson(STORAGE_KEYS.cart, cart);
    renderCart();
    bumpCartBtn();
    return product;
  }

  const toastStack = document.getElementById("toastStack");

  function showToast(message, type = "info", duration = 3400) {
    if (!toastStack) return;
    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    toast.setAttribute("role", "status");
    const text = document.createElement("span");
    text.setAttribute("dir", "rtl");
    text.textContent = message;
    toast.appendChild(text);
    toastStack.appendChild(toast);
    window.requestAnimationFrame(() => toast.classList.add("is-visible"));
    window.setTimeout(() => {
      toast.classList.remove("is-visible");
      window.setTimeout(() => toast.remove(), 320);
    }, duration);
  }

  function openCart() {
    closeSizeGuide();
    closePayModal();
    cartDrawer?.classList.add("is-open");
    cartOverlay?.classList.add("is-open");
    document.body.classList.add("cart-open");
    document.body.style.overflow = "hidden";
  }

  function closeCart() {
    cartDrawer?.classList.remove("is-open");
    cartOverlay?.classList.remove("is-open");
    document.body.classList.remove("cart-open");
    document.body.style.overflow = "";
  }

  function openSizeGuide() {
    closeCart();
    closePayModal();
    sizeModal?.classList.add("is-open");
    sizeOverlay?.classList.add("is-open");
    document.body.classList.add("size-open");
    document.body.style.overflow = "hidden";
  }

  function closeSizeGuide() {
    sizeModal?.classList.remove("is-open");
    sizeOverlay?.classList.remove("is-open");
    document.body.classList.remove("size-open");
    document.body.style.overflow = "";
  }

  function getShippingFee() {
    return typeof SHIPPING_FEE === "number" && Number.isFinite(SHIPPING_FEE) && SHIPPING_FEE >= 0
      ? SHIPPING_FEE
      : null;
  }

  let payOrder = null;

  function openPayModal(order) {
    payOrder = order;
    closeCart();
    closeSizeGuide();
    const idEl = document.getElementById("payOrderId");
    if (idEl) idEl.textContent = order.id;
    const walletEl = document.getElementById("payWalletNumber");
    if (walletEl) walletEl.textContent = EWALLET_NUMBER;
    const cashEl = document.getElementById("payCashTotal");
    if (cashEl) cashEl.textContent = formatEgp(Number(order.total || 0));
    const shipEl = document.getElementById("payShipAmount");
    const fee = getShippingFee();
    if (shipEl) shipEl.textContent = `مبلغ الشحن المطلوب تحويله: ${formatEgp(fee ?? 60)}`;
    const shipFeeEl = document.getElementById("payShipFee");
    if (shipFeeEl) shipFeeEl.textContent = formatEgp(fee ?? 60);
    const grandEl = document.getElementById("payGrandTotal");
    if (grandEl) grandEl.textContent = formatEgp(Number(order.total || 0) + (fee ?? 60));
    const copyBtn = document.getElementById("copyWalletBtn");
    if (copyBtn) copyBtn.textContent = "نسخ";
    payModal?.classList.add("is-open");
    payOverlay?.classList.add("is-open");
    document.body.classList.add("pay-open");
    document.body.style.overflow = "hidden";
    document.getElementById("closePayBtn")?.focus();
  }

  function closePayModal() {
    payModal?.classList.remove("is-open");
    payOverlay?.classList.remove("is-open");
    document.body.classList.remove("pay-open");
    if (!cartDrawer?.classList.contains("is-open") && !sizeModal?.classList.contains("is-open")) {
      document.body.style.overflow = "";
    }
  }

  document.getElementById("openCartBtn")?.addEventListener("click", openCart);
  document.getElementById("mobileCartBtn")?.addEventListener("click", openCart);
  document.getElementById("closeCartBtn")?.addEventListener("click", closeCart);
  cartOverlay?.addEventListener("click", closeCart);

  document.getElementById("openSizeGuideBtn")?.addEventListener("click", openSizeGuide);
  document.getElementById("closeSizeGuideBtn")?.addEventListener("click", closeSizeGuide);
  sizeOverlay?.addEventListener("click", closeSizeGuide);

  document.getElementById("closePayBtn")?.addEventListener("click", closePayModal);
  payOverlay?.addEventListener("click", closePayModal);

  document.getElementById("copyWalletBtn")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    try {
      await navigator.clipboard.writeText(EWALLET_NUMBER);
      btn.textContent = "تم النسخ";
      showToast("تم نسخ رقم المحفظة", "success");
      window.setTimeout(() => {
        if (btn.isConnected) btn.textContent = "نسخ";
      }, 1600);
    } catch {
      showToast(`انسخ الرقم يدوياً: ${EWALLET_NUMBER}`, "info");
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closePayModal();
      closeCart();
      closeSizeGuide();
    }
  });

  /* ------------------------- Cloudflare Turnstile ------------------------- */

  let turnstileWidgetId = null;
  let turnstileToken = "";
  const turnstileWaiters = [];
  let turnstileScriptPromise = null;
  let orderSubmitting = false;
  let lastSyncAttempt = 0;

  function isTurnstileEnabled() {
    return Boolean(TURNSTILE_SITE_KEY);
  }

  function loadTurnstileScript() {
    if (window.turnstile) return Promise.resolve(true);
    if (turnstileScriptPromise) return turnstileScriptPromise;
    turnstileScriptPromise = new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.defer = true;
      script.onload = () => resolve(true);
      script.onerror = () => {
        turnstileScriptPromise = null;
        resolve(false);
      };
      document.head.appendChild(script);
    });
    return turnstileScriptPromise;
  }

  function resolveTurnstileWaiters(token) {
    while (turnstileWaiters.length) {
      const fn = turnstileWaiters.shift();
      try {
        fn(token || "");
      } catch {}
    }
  }

  async function initTurnstile() {
    if (!isTurnstileEnabled()) return;
    const box = document.getElementById("turnstileBox");
    if (!box) return;
    const loaded = await loadTurnstileScript();
    if (!loaded || !window.turnstile || turnstileWidgetId !== null) return;
    box.hidden = false;
    try {
      turnstileWidgetId = window.turnstile.render(box, {
        sitekey: TURNSTILE_SITE_KEY,
        action: "create-order",
        language: "ar",
        theme: document.documentElement.dataset.theme === "light" ? "light" : "dark",
        callback: (token) => {
          turnstileToken = token || "";
          resolveTurnstileWaiters(turnstileToken);
          if (
            turnstileToken &&
            !syncPromise &&
            !orderSubmitting &&
            Date.now() - lastSyncAttempt > 15000
          ) {
            syncPendingOrders();
          }
        },
        "expired-callback": () => {
          turnstileToken = "";
        },
        "error-callback": () => {
          turnstileToken = "";
          resolveTurnstileWaiters("");
        },
      });
    } catch {
      box.hidden = true;
    }
  }

  function resetTurnstile() {
    turnstileToken = "";
    if (turnstileWidgetId !== null && window.turnstile) {
      try {
        window.turnstile.reset(turnstileWidgetId);
      } catch {}
    }
  }

  function waitForTurnstileToken(timeoutMs = 15000) {
    if (!isTurnstileEnabled()) return Promise.resolve("");
    if (turnstileToken) return Promise.resolve(turnstileToken);
    if (turnstileWidgetId === null || !window.turnstile) return Promise.resolve("");
    return new Promise((resolve) => {
      let settled = false;
      const finish = (token) => {
        if (settled) return;
        settled = true;
        resolve(token || "");
      };
      turnstileWaiters.push(finish);
      window.setTimeout(() => finish(""), timeoutMs);
      try {
        window.turnstile.reset(turnstileWidgetId);
      } catch {
        finish("");
      }
    });
  }

  function getTotals() {
    const qty = cart.reduce((sum, item) => sum + item.qty, 0);
    const subtotal = cart.reduce((sum, item) => sum + item.qty * item.price, 0);
    const shipping = cart.length ? (getShippingFee() ?? 0) : 0;
    return { qty, subtotal, shipping, total: subtotal, grandTotal: subtotal + shipping };
  }

  function formatEgp(amount) {
    return `${amount.toLocaleString("en-US")} EGP`;
  }

  function renderCart() {
    const { qty, subtotal, shipping, total, grandTotal } = getTotals();

    if (cartCountEl) cartCountEl.textContent = String(qty);
    if (mobileCartCount) mobileCartCount.textContent = String(qty);
    if (mobileCartTotal) mobileCartTotal.textContent = formatEgp(grandTotal);
    if (cartTotalEl) cartTotalEl.textContent = formatEgp(grandTotal);
    if (cartSubtotalEl) cartSubtotalEl.textContent = formatEgp(subtotal);
    if (cartShippingEl) cartShippingEl.textContent = formatEgp(shipping);

    if (placeOrderBtn) {
      placeOrderBtn.disabled = orderSubmitting;
      placeOrderBtn.textContent = orderSubmitting
        ? "جاري تأكيد الأوردر..."
        : qty > 0
          ? `تأكيد الأوردر (${qty})`
          : "تأكيد الأوردر";
    }

    if (!cartItemsEl) return;
    if (!cart.length) {
      cartItemsEl.innerHTML = `<p class="empty-cart" dir="rtl">السلة فاضية حالياً.</p>`;
      return;
    }

    cartItemsEl.innerHTML = cart
      .map((item, idx) => {
        const img = item.img || PRODUCTS[item.id]?.img || "";
        const thumb = img
          ? `<img class="cart-thumb" src="${escapeHtml(img)}" alt="" width="52" height="65" loading="lazy">`
          : "";
        const title = escapeHtml(item.title);
        const size = escapeHtml(item.size);
        return `
        <div class="cart-item">
          ${thumb}
          <div class="cart-item-meta">
            <strong>${title}</strong>
            <small>Size: ${size} · ${item.qty} × ${formatEgp(item.price)}</small>
            <small class="cart-item-price">${formatEgp(item.qty * item.price)}</small>
          </div>
          <div class="cart-item-actions">
            <div class="qty-stepper">
              <button type="button" class="qty-btn" data-dec="${idx}" aria-label="Decrease quantity">−</button>
              <span class="qty-value">${item.qty}</span>
              <button type="button" class="qty-btn" data-inc="${idx}" aria-label="Increase quantity">+</button>
            </div>
            <button type="button" class="remove-btn" data-remove="${idx}" aria-label="Remove ${title}">✕</button>
          </div>
        </div>
      `;
      })
      .join("");
  }

  // Product grid clicks (event delegation عشان الكروت تتعرض من جديد لما تيجي من Supabase)
  productsGrid?.addEventListener("click", (e) => {
    const quickBtn = e.target.closest(".quick-add");
    if (quickBtn) {
      const id = quickBtn.dataset.id;
      const size = quickBtn.closest(".product-card")?.querySelector(".size-select")?.value || "L";
      const product = addItemToCart(id, size);
      if (!product) return;

      showToast(`تمت إضافة ${product.title} (${size}) للسلة`, "success");

      const label = quickBtn.querySelector(".quick-add-label");
      const icon = quickBtn.querySelector("i");
      if (label) label.textContent = "Added";
      if (icon) icon.textContent = "✓";
      quickBtn.classList.add("is-added");
      window.clearTimeout(quickBtn._resetTimer);
      quickBtn._resetTimer = window.setTimeout(() => {
        quickBtn.classList.remove("is-added");
        if (label) label.textContent = "Quick Add";
        if (icon) icon.textContent = "+";
      }, 1200);
      return;
    }

    const addBtn = e.target.closest(".add-to-cart-btn");
    if (addBtn) {
      const id = addBtn.dataset.id;
      const size = addBtn.closest(".product-card")?.querySelector(".size-select")?.value || "L";
      if (!addItemToCart(id, size)) return;

      const oldText = addBtn.textContent;
      addBtn.textContent = "Added ✓";
      addBtn.classList.add("is-added");
      setTimeout(() => {
        addBtn.textContent = oldText;
        addBtn.classList.remove("is-added");
      }, 900);

      openCart();
    }
  });

  cartItemsEl?.addEventListener("click", (e) => {
    const inc = e.target.closest("[data-inc]");
    if (inc) {
      const i = Number(inc.dataset.inc);
      const item = cart[i];
      if (item) {
        const stock = PRODUCTS[item.id]?.stock;
        if (typeof stock === "number" && cartQtyFor(item.id) >= stock) {
          showToast(
            stock > 0
              ? `الكمية المتاحة من ${item.title}: ${stock} بس.`
              : `للأسف ${item.title} خلص من المخزون.`,
            "error"
          );
          return;
        }
        item.qty += 1;
      }
      writeJson(STORAGE_KEYS.cart, cart);
      renderCart();
      bumpCartBtn();
      return;
    }

    const dec = e.target.closest("[data-dec]");
    if (dec) {
      const i = Number(dec.dataset.dec);
      if (cart[i]) {
        cart[i].qty -= 1;
        if (cart[i].qty <= 0) cart.splice(i, 1);
      }
      writeJson(STORAGE_KEYS.cart, cart);
      renderCart();
      return;
    }

    const rem = e.target.closest("[data-remove]");
    if (rem) {
      cart.splice(Number(rem.dataset.remove), 1);
      writeJson(STORAGE_KEYS.cart, cart);
      renderCart();
    }
  });

  /* ----------------------------- Orders saving ----------------------------- */

  function createOrderId() {
    const now = new Date();
    const ymd =
      String(now.getFullYear()).slice(2) +
      String(now.getMonth() + 1).padStart(2, "0") +
      String(now.getDate()).padStart(2, "0");
    const stamp = now.getTime().toString(36).slice(-4).toUpperCase().padStart(4, "0");
    // 8 حروف/أرقام عشوائية آمنة (Crypto) بدل 3 عشوائيين ضعفاء
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const bytes = new Uint8Array(8);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    let rand = "";
    for (let i = 0; i < bytes.length; i++) rand += alphabet[bytes[i] % alphabet.length];
    return `KZ-${ymd}-${stamp}${rand}`;
  }

  // بنحفظ الأوردر محلياً فوراً (عشان يظهر في لوحة الإدارة حتى لو النت قطع)
  function queueOrderLocally(order) {
    const local = readJson(ORDERS_KEY, []);
    const list = Array.isArray(local) ? local : [];
    if (!list.some((o) => o.id === order.id)) {
      list.unshift(order);
      writeJson(ORDERS_KEY, list.slice(0, 300));
    }
    const pending = readJson(PENDING_ORDERS_KEY, []);
    const queue = Array.isArray(pending) ? pending.filter((o) => o && o.id) : [];
    if (!queue.some((o) => o.id === order.id)) {
      queue.push(order);
      writeJson(PENDING_ORDERS_KEY, queue.slice(-100));
    }
  }

  function removeFromPending(orderId) {
    const pending = readJson(PENDING_ORDERS_KEY, []);
    const queue = Array.isArray(pending) ? pending.filter((o) => o && o.id !== orderId) : [];
    writeJson(PENDING_ORDERS_KEY, queue);
  }

  // بنرفع الأوردرات المعلّقة (اللي اتعملت وقت قطع النت) عن طريق Edge Function
  let syncPromise = null;
  function syncPendingOrders() {
    if (syncPromise) return syncPromise;
    lastSyncAttempt = Date.now();
    syncPromise = (async () => {
      const pending = readJson(PENDING_ORDERS_KEY, []);
      const queue = Array.isArray(pending) ? pending.filter((o) => o && o.id) : [];
      if (!queue.length) return { synced: 0, failed: 0 };

      if (isTurnstileEnabled() && (turnstileWidgetId === null || !window.turnstile)) {
        return { synced: 0, failed: queue.length };
      }

      let api;
      try {
        api = await import("./supabase-client.js");
      } catch {
        return { synced: 0, failed: queue.length };
      }

      let synced = 0;
      let failed = 0;
      for (const order of queue) {
        let token = "";
        if (isTurnstileEnabled()) {
          token = await waitForTurnstileToken();
          if (!token) {
            failed += 1;
            break;
          }
          turnstileToken = "";
        }
        try {
          await api.dbSubmitOrder(order, token);
          removeFromPending(order.id);
          synced += 1;
        } catch (err) {
          const code = String(err?.code || "");
          const temporary =
            code === "NETWORK_ERROR" ||
            code === "RATE_LIMITED" ||
            code === "RATE_LIMIT_UNAVAILABLE" ||
            code === "TURNSTILE_REQUIRED" ||
            code === "TURNSTILE_FAILED" ||
            code === "TURNSTILE_UNAVAILABLE" ||
            code === "SERVER_ERROR" ||
            code === "SERVER_NOT_CONFIGURED" ||
            code.startsWith("HTTP_");
          if (temporary) {
            failed += 1;
            break;
          }
          // أوردر قديم/غير مطابق لشروط المتجر — مش هينفع يترفع تاني
          removeFromPending(order.id);
          failed += 1;
        }
      }

      const stillPending = readJson(PENDING_ORDERS_KEY, []);
      if ((!Array.isArray(stillPending) || stillPending.length === 0) && isTurnstileEnabled()) {
        resetTurnstile();
      }
      return { synced, failed };
    })().finally(() => {
      syncPromise = null;
    });
    return syncPromise;
  }

  // آخر أوردر اتبعت — لمنع تكرار نفس الأوردر لو العميل داس مرتين بالغلط
  let lastSentOrder = null;

  function buildOrder({ name, phone, address, subtotal, total }) {
    const signature = JSON.stringify([
      phone,
      total,
      cart.map((i) => [i.id, i.size, i.qty]),
    ]);
    const now = Date.now();
    if (
      lastSentOrder &&
      lastSentOrder.signature === signature &&
      now - lastSentOrder.time < ORDER_DEDUPE_MS
    ) {
      return lastSentOrder.order;
    }

    const order = {
      id: createOrderId(),
      createdAt: new Date().toISOString(),
      customerName: name,
      customerPhone: phone,
      customerAddress: address,
      shippingZone: "",
      items: cart.map((i) => ({
        id: i.id,
        name: i.title,
        size: i.size,
        qty: i.qty,
        price: i.price,
      })),
      promoCode: "",
      paymentMethod: PAYMENT_METHOD,
      transferStatus: "لم يحوّل",
      orderStatus: "جديد",
      subtotal,
      discount: 0,
      total,
      shippingFee: getShippingFee() ?? 0,
      courierFee: COURIER_FEE,
      paidAmount: 0,
      paymentChannel: "",
      courierNote: "",
    };

    lastSentOrder = { signature, time: now, order };
    return order;
  }

  function rateLimitMessage(retryAfter) {
    const seconds = Math.max(1, Number(retryAfter) || 60);
    const minutes = Math.max(1, Math.ceil(seconds / 60));
    return `عملت أوردرات كتير في وقت قصير — استنى حوالي ${minutes} دقيقة وجرّب تاني.`;
  }

  function orderErrorMessage(code) {
    if (code === "RATE_LIMITED") {
      return "عملت أوردرات كتير في وقت قصير — استنى شوية وجرّب تاني.";
    }
    if (code === "RATE_LIMIT_UNAVAILABLE") {
      return "مش قدرنا نسجّل الأوردر دلوقتي — جرّب تاني بعد شوية.";
    }
    if (code === "TURNSTILE_REQUIRED" || code === "TURNSTILE_FAILED" || code === "TURNSTILE_UNAVAILABLE") {
      return "التحقق إنك مش روبوت فشل — جرّب تاني.";
    }
    if (code === "PRODUCT_UNAVAILABLE" || code === "INVALID_SIZE") {
      return "في منتج في السلة مش متاح دلوقتي — حدّث الصفحة وجرّب تاني.";
    }
    if (code === "OUT_OF_STOCK") {
      return "الكمية المطلوبة من أحد المنتجات مش متاحة — قلّل الكمية أو اختار منتج تاني.";
    }
    if (typeof code === "string" && code.startsWith("INVALID_ORDER")) {
      return "راجع الكمية والبيانات وجرّب تاني.";
    }
    if (code === "ORIGIN_NOT_ALLOWED") {
      return "الأوردر مش متاح من العنوان ده.";
    }
    return "مش قدرنا نسجّل الأوردر دلوقتي — جرّب تاني أو كلّمنا على واتساب.";
  }

  placeOrderBtn?.addEventListener("click", async () => {
    if (orderSubmitting) return;
    if (!cart.length) {
      showToast("السلة فاضية، ضيف قطعة الأول.", "error");
      return;
    }

    const nameInput = document.getElementById("customerName");
    const phoneInput = document.getElementById("customerPhone");
    const addressInput = document.getElementById("customerAddress");
    const name = nameInput?.value.trim() || "";
    const phone = phoneInput?.value.trim() || "";
    const address = addressInput?.value.trim() || "";

    if (!name || !phone || !address) {
      showToast("من فضلك اكتب الاسم ورقم الموبايل والعنوان.", "error");
      return;
    }

    // 1) التحقق من إن العميل مش روبوت (Cloudflare Turnstile)
    let token = "";
    if (isTurnstileEnabled()) {
      token = turnstileToken;
      if (!token) {
        if (turnstileWidgetId === null || !window.turnstile) {
          showToast("التحقق الأمني لسه بيحمّل — استنى ثانية وجرّب تاني.", "error");
        } else {
          resetTurnstile();
          showToast("علّم على مربع \"التحقق من أنك إنسان\" فوق زرار التأكيد، وبعدها اضغط تأكيد الأوردر تاني.", "error");
        }
        return;
      }
      turnstileToken = "";
    }

    orderSubmitting = true;
    renderCart();

    try {
      const { subtotal, total } = getTotals();
      const order = buildOrder({ name, phone, address, subtotal, total });

      // 2) الأوردر بيتسجل عن طريق Edge Function (Turnstile + تحقق كامل على السيرفر)
      let finalOrder = order;
      let savedOnline = false;
      try {
        const api = await import("./supabase-client.js");
        const serverOrder = await api.dbSubmitOrder(order, token);
        if (serverOrder && typeof serverOrder.total === "number") {
          finalOrder = {
            ...order,
            ...serverOrder,
            items: Array.isArray(serverOrder.items) ? serverOrder.items : order.items,
          };
        }
        savedOnline = true;
      } catch (err) {
        if (err?.code !== "NETWORK_ERROR") {
          resetTurnstile();
          if (err?.code === "RATE_LIMITED") {
            showToast(rateLimitMessage(err?.retryAfter), "error");
          } else {
            showToast(orderErrorMessage(err?.code), "error");
          }
          return;
        }
      }

      // 3) نسخة محلية فوراً — ولو النت كان قطع الأوردر يفضل في الطابور ويتحاول يترفع لوحده
      queueOrderLocally(finalOrder);
      if (savedOnline) removeFromPending(finalOrder.id);
      else window.setTimeout(() => syncPendingOrders(), 15000);
      lastSentOrder = null;

      // 4) نفضّي السلة والبيانات بعد تسجيل الأوردر
      cart = [];
      writeJson(STORAGE_KEYS.cart, cart);
      renderCart();
      if (nameInput) nameInput.value = "";
      if (phoneInput) phoneInput.value = "";
      if (addressInput) addressInput.value = "";

      // 5) نعرض بيانات تحويل الشحن (الأوردر محفوظ تلقائياً في لوحة الإدارة)
      openPayModal(finalOrder);
      if (savedOnline) showToast(`تم تسجيل الأوردر ${finalOrder.id}`, "success");
      else showToast(`النت قطع — الأوردر ${finalOrder.id} محفوظ وهيتسجل أول ما النت يرجع`, "info");
      if (isTurnstileEnabled()) resetTurnstile();
    } finally {
      orderSubmitting = false;
      renderCart();
    }
  });

  // محاولة رفع أي أوردرات معلّقة من زيارات سابقة
  window.setTimeout(() => {
    syncPendingOrders();
  }, 2500);

  window.addEventListener("online", () => {
    syncPendingOrders();
  });

  document.querySelectorAll("img").forEach((img) => {
    img.addEventListener(
      "error",
      () => {
        if (img.dataset.fallbackDone) return;
        img.dataset.fallbackDone = "1";
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="750"><rect width="600" height="750" fill="#141418"/><text x="300" y="380" fill="#f5f5f7" font-family="sans-serif" font-size="36" font-weight="700" text-anchor="middle">KREEZZ</text></svg>`;
        img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      },
      { once: true }
    );
  });

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Skeleton loading: fade product / lookbook images in once decoded
  document.querySelectorAll(".product-img img, .look-media img").forEach((img) => {
    const wrap = img.closest(".product-img, .look-media");
    if (!wrap) return;
    const markLoaded = () => wrap.classList.add("is-loaded");
    if (img.complete) {
      markLoaded();
    } else {
      img.addEventListener("load", markLoaded, { once: true });
      img.addEventListener("error", markLoaded, { once: true });
    }
  });

  // Scroll reveal
  const revealEls = document.querySelectorAll("[data-reveal]");
  let revealObserver = null;
  if ("IntersectionObserver" in window && !prefersReducedMotion) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("in-view");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );
    revealObserver = observer;
    if (revealEls.length) {
      document.documentElement.classList.add("reveal-ready");
      revealEls.forEach((el) => observer.observe(el));
    }
  }

  // Hero 3D parallax: depth-layered content tilt + glow/orb/ring drift (fine pointers only)
  const hero = document.querySelector(".hero");
  if (hero && !prefersReducedMotion && window.matchMedia("(pointer: fine)").matches) {
    const glows = hero.querySelectorAll(".glow");
    hero.addEventListener("pointermove", (e) => {
      const rect = hero.getBoundingClientRect();
      const px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      const py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
      const x = px - 0.5;
      const y = py - 0.5;
      hero.style.setProperty("--hx", x.toFixed(3));
      hero.style.setProperty("--hy", y.toFixed(3));
      hero.style.setProperty("--hero-rx", `${((0.5 - py) * 4.5).toFixed(2)}deg`);
      hero.style.setProperty("--hero-ry", `${(x * 6.5).toFixed(2)}deg`);
      glows.forEach((glow, index) => {
        const dir = index % 2 === 0 ? 1 : -1;
        glow.style.transform = `translate3d(${(x * 26 * dir).toFixed(1)}px, ${(y * 20 * dir).toFixed(1)}px, 0)`;
      });
    });
    hero.addEventListener("pointerleave", () => {
      hero.style.removeProperty("--hx");
      hero.style.removeProperty("--hy");
      hero.style.removeProperty("--hero-rx");
      hero.style.removeProperty("--hero-ry");
      glows.forEach((glow) => {
        glow.style.transform = "";
      });
    });
  }

  // Drop countdown — 72h drop window that renews once it expires
  const countdownEl = document.getElementById("dropCountdown");
  if (countdownEl) {
    const DROP_KEY = "kreezz_drop_deadline_v1";
    const DROP_WINDOW_MS = 72 * 60 * 60 * 1000;
    const cdCells = {
      days: countdownEl.querySelector('[data-cd="days"]'),
      hours: countdownEl.querySelector('[data-cd="hours"]'),
      minutes: countdownEl.querySelector('[data-cd="minutes"]'),
      seconds: countdownEl.querySelector('[data-cd="seconds"]'),
    };
    const cdTiles = {
      days: cdCells.days?.closest(".countdown-cell") || null,
      hours: cdCells.hours?.closest(".countdown-cell") || null,
      minutes: cdCells.minutes?.closest(".countdown-cell") || null,
      seconds: cdCells.seconds?.closest(".countdown-cell") || null,
    };
    const prevCd = { days: null, hours: null, minutes: null, seconds: null };
    const pad2 = (n) => String(n).padStart(2, "0");

    function setCdCell(key, value) {
      const el = cdCells[key];
      if (!el) return;
      if (el.textContent === value) return;
      el.textContent = value;
      if (!prefersReducedMotion && prevCd[key] !== null) {
        const tile = cdTiles[key];
        if (tile) {
          tile.classList.remove("is-ticking");
          void tile.offsetWidth; // restart the 3D tile tick on every change
          tile.classList.add("is-ticking");
        }
      }
      prevCd[key] = value;
    }

    function nextDeadline() {
      const now = Date.now();
      const stored = Number(readJson(DROP_KEY, 0));
      if (stored > now + 60000 && stored - now <= DROP_WINDOW_MS) return stored;
      const fresh = now + DROP_WINDOW_MS;
      writeJson(DROP_KEY, fresh);
      return fresh;
    }

    let deadline = nextDeadline();

    function renderCountdown() {
      const now = Date.now();
      if (now >= deadline) deadline = nextDeadline();
      const diff = Math.max(0, deadline - now);
      const days = Math.floor(diff / 86400000);
      const hours = Math.floor((diff % 86400000) / 3600000);
      const minutes = Math.floor((diff % 3600000) / 60000);
      const seconds = Math.floor((diff % 60000) / 1000);
      setCdCell("days", pad2(days));
      setCdCell("hours", pad2(hours));
      setCdCell("minutes", pad2(minutes));
      setCdCell("seconds", pad2(seconds));
      countdownEl.setAttribute("aria-label", `Time left until Drop 01 closes: ${days} days, ${hours} hours, ${minutes} minutes`);
    }

    renderCountdown();
    window.setInterval(renderCountdown, 1000);
  }

  // Interactive 3D tilt + cursor spotlight (fine pointers only)
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const tiltEnabled = finePointer && !prefersReducedMotion;

  function bindTilt(el, maxX, maxY) {
    if (!tiltEnabled || !el || el.dataset.tiltBound) return;
    el.dataset.tiltBound = "1";

    let rafId = 0;
    let nextTiltX = 0;
    let nextTiltY = 0;

    const applyTilt = () => {
      rafId = 0;
      el.style.setProperty("--tilt-x", `${nextTiltX.toFixed(2)}deg`);
      el.style.setProperty("--tilt-y", `${nextTiltY.toFixed(2)}deg`);
    };

    el.addEventListener("pointermove", (e) => {
      const rect = el.getBoundingClientRect();
      const px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      const py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
      nextTiltX = (0.5 - py) * maxX;
      nextTiltY = (px - 0.5) * maxY;
      el.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
      el.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
      el.classList.add("is-tilting");
      if (!rafId) rafId = window.requestAnimationFrame(applyTilt);
    });

    el.addEventListener("pointerleave", () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      el.classList.remove("is-tilting");
      el.style.removeProperty("--tilt-x");
      el.style.removeProperty("--tilt-y");
    });
  }

  function bindCardTilt(card) {
    bindTilt(card, 7, 9);
  }

  if (tiltEnabled) {
    document.querySelectorAll(".product-card").forEach((card) => bindCardTilt(card));
    document.querySelectorAll(".look-card").forEach((card) => bindTilt(card, 4.2, 5.2));
    document.querySelectorAll(".step-card").forEach((card) => bindTilt(card, 5.5, 7.5));
  }

  // Magnetic buttons (fine pointers only)
  if (finePointer && !prefersReducedMotion) {
    document.querySelectorAll(".btn").forEach((btn) => {
      btn.addEventListener("pointermove", (e) => {
        const rect = btn.getBoundingClientRect();
        const x = e.clientX - (rect.left + rect.width / 2);
        const y = e.clientY - (rect.top + rect.height / 2);
        btn.style.setProperty("--mag-x", `${(x * 0.18).toFixed(1)}px`);
        btn.style.setProperty("--mag-y", `${(y * 0.22).toFixed(1)}px`);
      });
      btn.addEventListener("pointerleave", () => {
        btn.style.removeProperty("--mag-x");
        btn.style.removeProperty("--mag-y");
      });
    });
  }

  // Custom cursor (fine pointers only)
  if (finePointer && !prefersReducedMotion) {
    const root = document.documentElement;
    const dot = document.createElement("div");
    const ring = document.createElement("div");
    dot.className = "cursor-dot";
    ring.className = "cursor-ring";
    dot.setAttribute("aria-hidden", "true");
    ring.setAttribute("aria-hidden", "true");
    document.body.append(dot, ring);
    root.classList.add("has-custom-cursor");

    let mouseX = -100;
    let mouseY = -100;
    let ringX = -100;
    let ringY = -100;
    let rafId = 0;

    const renderRing = () => {
      rafId = 0;
      ringX += (mouseX - ringX) * 0.2;
      ringY += (mouseY - ringY) * 0.2;
      ring.style.transform = `translate3d(${ringX.toFixed(2)}px, ${ringY.toFixed(2)}px, 0) translate(-50%, -50%)`;
      if (Math.abs(mouseX - ringX) + Math.abs(mouseY - ringY) > 0.2) {
        rafId = window.requestAnimationFrame(renderRing);
      }
    };

    document.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      const wasInactive = !root.classList.contains("cursor-active");
      mouseX = e.clientX;
      mouseY = e.clientY;
      if (wasInactive) {
        ringX = mouseX;
        ringY = mouseY;
      }
      root.classList.add("cursor-active");
      dot.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%)`;
      if (!rafId) rafId = window.requestAnimationFrame(renderRing);
    });

    document.addEventListener("pointerover", (e) => {
      const target = e.target instanceof Element ? e.target : null;
      ring.classList.toggle(
        "is-hovering",
        !!target?.closest("a, button, summary, select, input, textarea, label, .product-card")
      );
    });

    root.addEventListener("pointerleave", () => {
      root.classList.remove("cursor-active");
    });
  }

  // Brand intro (shown once per session, skipped with reduced motion)
  const brandIntro = document.getElementById("brandIntro");
  if (brandIntro && document.documentElement.classList.contains("has-intro")) {
    let introClosed = false;
    const closeIntro = () => {
      if (introClosed) return;
      introClosed = true;
      brandIntro.classList.add("is-leaving");
      try {
        sessionStorage.setItem("kreezz_intro_seen", "1");
      } catch {}
      window.setTimeout(() => {
        brandIntro.remove();
        document.documentElement.classList.remove("has-intro");
      }, 650);
    };
    window.addEventListener("load", () => window.setTimeout(closeIntro, 1200), { once: true });
    window.setTimeout(closeIntro, 2800); // fallback if load event is delayed
  }

  // لما الرابط ييجي من صفحات تانية (زي أزرار كريزة على صفحات السياسات والتتبع):
  // نفتح السلة/جدول المقاسات أو نضيف قطعة للسلة بعد ما نقرأ الرابط وننضفه.
  const incomingActions = (() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const openRaw = params.get("open");
      const open = openRaw === "cart" || openRaw === "size-guide" ? openRaw : "";
      const addRaw = params.get("add") || "";
      const adds = addRaw
        .split(",")
        .map((part) => {
          const [rawId, rawSize] = part.split(":");
          const id = String(rawId || "").trim();
          const size = String(rawSize || "").trim().toUpperCase();
          if (!/^[a-z0-9-]{2,64}$/i.test(id)) return null;
          if (size && !/^(?:S|M|L|XL|XXL|3XL)$/.test(size)) return null;
          return { id, size };
        })
        .filter(Boolean)
        .slice(0, 6);
      if (!adds.length && !open) return null;
      params.delete("open");
      params.delete("add");
      const cleanQuery = params.toString();
      const cleanHash = window.location.hash || "";
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ""}${cleanHash}`
      );
      return { open, adds };
    } catch {
      return null;
    }
  })();

  // ✨ حلقة الوصل مع مساعدة الستايل "كريزة" (kreezz-bot.js)
  window.KreezzStore = {
    getProducts() {
      return Object.values(PRODUCTS).map((p) => ({ ...p, sizes: [...p.sizes] }));
    },
    addToCart(id, size) {
      const product = addItemToCart(id, size);
      if (product) showToast(`تمت إضافة ${product.title} (${size}) للسلة 🍒`, "success");
      return product
        ? { id: product.id, title: product.title, price: product.price, stock: product.stock }
        : null;
    },
    openCart,
    openSizeGuide,
    showToast,
    getCart() {
      return cart.map((item) => ({
        id: item.id,
        title: item.title,
        price: item.price,
        size: item.size,
        qty: item.qty,
      }));
    },
    getTotals() {
      const t = getTotals();
      return { qty: t.qty, subtotal: t.subtotal, shipping: t.shipping, total: t.grandTotal };
    },
    removeFromCart(id, size) {
      const idx = cart.findIndex((item) => item.id === id && item.size === size);
      if (idx < 0) return false;
      cart.splice(idx, 1);
      writeJson(STORAGE_KEYS.cart, cart);
      renderCart();
      return true;
    },
    clearCart() {
      if (!cart.length) return false;
      cart.length = 0;
      writeJson(STORAGE_KEYS.cart, cart);
      renderCart();
      return true;
    },
  };

  renderCart();
  // نجيب المنتجات من Supabase في الخلفية — لو فشل نكمل بكروت index.html
  const remoteCatalogReady = loadRemoteProducts();

  if (incomingActions) {
    const { open, adds } = incomingActions;
    window.setTimeout(() => {
      const finish = () => {
        if (open === "cart") openCart();
        else if (open === "size-guide") openSizeGuide();
      };

      if (!adds.length) {
        finish();
        return;
      }

      (async () => {
        let pending = adds.slice();
        const addedTitles = [];
        const tryAdd = () => {
          const missing = [];
          for (const req of pending) {
            const product = PRODUCTS[req.id];
            if (!product) {
              missing.push(req);
              continue;
            }
            const size = req.size && product.sizes.includes(req.size)
              ? req.size
              : (product.sizes.includes("L") ? "L" : product.sizes[0] || "L");
            const added = addItemToCart(req.id, size);
            if (added) addedTitles.push(`${added.title} (${size})`);
          }
          pending = missing;
        };

        tryAdd();
        if (pending.length) {
          await Promise.race([
            remoteCatalogReady,
            new Promise((resolve) => window.setTimeout(resolve, 2500)),
          ]);
          tryAdd();
        }
        if (addedTitles.length) {
          showToast(`تمت إضافة ${addedTitles.join("، ")} للسلة 🍒`, "success");
        }
        if (pending.length) {
          showToast("بعض القطع مش متاحة دلوقتي — جرّب من كارت المنتج.", "info");
        }
      })().finally(finish);
    }, 350);
  }

  // نجهّز تحقق "أنا مش روبوت" (Cloudflare Turnstile) قبل تأكيد الأوردر
  initTurnstile();
})();