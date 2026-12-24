/* ==========================================================================
   كريزة 🍒 — مساعدة الستايل الذكية لمتجر KREEZZ
   - مساعد محلي بالكامل (بدون إرسال أي بيانات لأي سيرفر خارجي).
   - بيفهم العربي المصري والإنجليزي البسيط، بيرشح قطع/لوكات من منتجات المتجر
     الحقيقية (Supabase)، وبيضيف للسلة مباشرة.
   - بيتكلم مع app.js من خلال window.KreezzStore.
   ========================================================================== */
(function () {
  "use strict";

  if (document.getElementById("kreezzBot")) return;

  const store = () => window.KreezzStore;
  const TYPE_AR = { hoodie: "هودي", tee: "تيشيرت" };
  const COLOR_LABELS = {
    black: "الأسود", beige: "البيج", cream: "الكريمي", white: "الأبيض", light: "الفاتح",
    red: "الأحمر", blue: "الأزرق", green: "الأخضر", yellow: "الأصفر", pink: "الوردي",
    brown: "البني", gray: "الرمادي", purple: "البنفسجي", orange: "البرتقالي",
  };
  const STYLE_REASONS = {
    winter: "مناسب جداً للشتا والبرد",
    summer: "خفيف ومناسب للجو الحر",
    street: "ستريت ستايل وجرافيك قوي",
    clean: "ناعم وبسيط وشيك",
    casual: "ينفع للخروجات واللبس اليومي",
  };
  const HINTS = {
    "beige-graphic-tee": {
      type: "tee", color: "beige",
      tags: ["street", "casual", "summer", "light", "graphic"],
      descAr: "تيشيرت بيج بجرافيك ستريت — قصة Boxy أوفرسايز وخامة قطن تقيل.",
    },
    "cream-baroque-tee": {
      type: "tee", color: "cream",
      tags: ["clean", "casual", "summer", "light", "classic"],
      descAr: "تيشيرت كريمي بنقشة باروك ناعمة — قصة Boxy أوفرسايز وشكل شيك وهادي.",
    },
    "black-calligraphy-hoodie": {
      type: "hoodie", color: "black",
      tags: ["street", "winter", "heavy", "warm", "casual", "limited"],
      descAr: "هودي أسود بكاليجرافي — خامة فليس تقيلة وقصة Relaxed، قطعة Statement.",
    },
  };
  const DEFAULT_CHIPS = ["رشحلي لوك 🍒", "عندكم إيه؟", "الشحن بكام؟", "المقاسات إيه؟"];

  /* ------------------------------ Cherry mascot ------------------------------ */

  let svgSeq = 0;

  function cherrySVG() {
    const id = `kzGrad${++svgSeq}`;
    return `
      <svg class="kz-cherry-svg" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
        <defs>
          <radialGradient id="${id}" cx="34%" cy="26%" r="82%">
            <stop offset="0%" stop-color="#ff92a6"/>
            <stop offset="42%" stop-color="#ef2143"/>
            <stop offset="100%" stop-color="#9c0620"/>
          </radialGradient>
        </defs>
        <g class="kz-cherry-stems" fill="none" stroke="#2f9e53" stroke-width="4.2" stroke-linecap="round">
          <path d="M42 52 C44 34 54 24 60 17"/>
          <path d="M78 52 C76 34 66 24 60 17"/>
        </g>
        <path class="kz-leaf" d="M61 18 C70 5 87 7 93 20 C81 27 67 26 61 18 Z" fill="#36b45e"/>
        <path class="kz-leaf-vein" d="M65 18 C72 16 80 16 88 20" fill="none" stroke="#1f7a3e" stroke-width="2" stroke-linecap="round"/>
        <g class="kz-cherry kz-cherry-left">
          <circle cx="42" cy="72" r="26" fill="url(#${id})"/>
          <ellipse cx="33" cy="61" rx="5" ry="3" fill="#ffffff" opacity="0.5" transform="rotate(-30 33 61)"/>
          <g class="kz-eye"><ellipse cx="35" cy="72" rx="3.7" ry="4.9" fill="#1b0a0e"/><circle cx="36.2" cy="70.4" r="1.3" fill="#ffffff"/></g>
          <g class="kz-eye kz-eye-delay"><ellipse cx="49" cy="72" rx="3.7" ry="4.9" fill="#1b0a0e"/><circle cx="50.2" cy="70.4" r="1.3" fill="#ffffff"/></g>
          <ellipse cx="31" cy="81" rx="4.2" ry="2.6" fill="#ff9db0" opacity="0.85"/>
          <ellipse cx="53" cy="81" rx="4.2" ry="2.6" fill="#ff9db0" opacity="0.85"/>
          <path d="M39 81 Q42 85 45 81" fill="none" stroke="#5c0614" stroke-width="2.2" stroke-linecap="round"/>
        </g>
        <g class="kz-cherry kz-cherry-right">
          <circle cx="79" cy="72" r="26" fill="url(#${id})"/>
          <ellipse cx="70" cy="61" rx="5" ry="3" fill="#ffffff" opacity="0.5" transform="rotate(-30 70 61)"/>
          <g class="kz-eye"><ellipse cx="72" cy="72" rx="3.7" ry="4.9" fill="#1b0a0e"/><circle cx="73.2" cy="70.4" r="1.3" fill="#ffffff"/></g>
          <g class="kz-eye kz-eye-delay"><ellipse cx="86" cy="72" rx="3.7" ry="4.9" fill="#1b0a0e"/><circle cx="87.2" cy="70.4" r="1.3" fill="#ffffff"/></g>
          <ellipse cx="68" cy="81" rx="4.2" ry="2.6" fill="#ff9db0" opacity="0.85"/>
          <ellipse cx="90" cy="81" rx="4.2" ry="2.6" fill="#ff9db0" opacity="0.85"/>
          <path d="M76 81 Q79 85 82 81" fill="none" stroke="#5c0614" stroke-width="2.2" stroke-linecap="round"/>
        </g>
        <path d="M104 33 l2.3 5.2 5.2 2.3 -5.2 2.3 -2.3 5.2 -2.3 -5.2 -5.2 -2.3 5.2 -2.3z" fill="#ffd166" opacity="0.9"/>
      </svg>`;
  }

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]
    ));
  }

  function norm(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/[\u064B-\u0652\u0640]/g, "")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
      .replace(/\s+/g, " ")
      .trim();
  }

  /* ------------------------------ Products & state ------------------------------ */

  function enrich(raw) {
    const hint = HINTS[raw.id] || {};
    const text = `${raw.id} ${raw.title} ${raw.note || ""}`.toLowerCase();
    let type = hint.type || (/hood|هودي|سويت/.test(text) ? "hoodie" : /tee|t-shirt|تيشيرت/.test(text) ? "tee" : "piece");
    let color = hint.color || (
      /black|اسود/.test(text) ? "black" :
      /beige|بيج/.test(text) ? "beige" :
      /cream|off.?white|white|كريمي|ابيض/.test(text) ? "cream" : ""
    );
    let tags = Array.isArray(hint.tags) ? hint.tags.slice() : (
      type === "hoodie" ? ["street", "winter", "heavy", "warm", "casual"]
        : type === "tee" ? ["casual", "summer", "light"] : ["casual"]
    );
    return {
      id: String(raw.id),
      title: String(raw.title || raw.id),
      price: Math.max(0, Number(raw.price) || 0),
      img: String(raw.img || ""),
      note: String(raw.note || ""),
      badge: String(raw.badge || ""),
      stock: Math.max(0, Math.round(Number(raw.stock) || 0)),
      sizes: Array.isArray(raw.sizes) && raw.sizes.length ? raw.sizes.map(String) : ["M", "L", "XL"],
      type, color, tags, descAr: hint.descAr || "",
    };
  }

  function getInventory() {
    const api = store();
    let list = [];
    try { list = api?.getProducts?.() || []; } catch { list = []; }
    return list.map(enrich);
  }

  function matchesColor(prod, color) {
    if (color === "light") return prod.color === "cream" || prod.color === "beige";
    return prod.color === color;
  }

  const state = {
    type: null, color: null, styles: [], budget: null,
    cheap: false, premium: false, combo: false,
    size: null, sizeUnsupported: null, unsupportedColor: null,
    exclude: new Set(), lastIds: [],
  };

  function resetState() {
    state.type = null;
    state.color = null;
    state.styles = [];
    state.budget = null;
    state.cheap = false;
    state.premium = false;
    state.combo = false;
    state.size = null;
    state.sizeUnsupported = null;
    state.unsupportedColor = null;
    state.exclude.clear();
    state.lastIds = [];
  }

  /* ------------------------------ Intent parsing ------------------------------ */

  function parseSize(s) {
    if (/(اكسترا\s*لارج|اكس\s*اكس\s*لارج|xxl|2xl)/.test(s)) return "XXL";
    if (/3xl/.test(s)) return "3XL";
    if (/(?:^|\s)xl(?=\s|$|[,،.!؟?])/.test(s) || /اكس\s*لارج/.test(s)) return "XL";
    if (/لارج|large/.test(s)) return "L";
    if (/ميديام|ميديم|ميديوم|medium/.test(s)) return "M";
    if (/سمول|small/.test(s)) return "S";
    const m = s.match(/(?:^|\s)(xxl|xl|m|l)(?=\s|$|[,،.!؟?])/);
    return m ? m[1].toUpperCase() : null;
  }

  function parseIntent(rawText) {
    const s = norm(rawText);
    const q = {
      s, type: null, color: null, styles: [], budget: null,
      size: null, sizeUnsupported: null, unsupportedColor: null,
      combo: false, cheap: false, premium: false, surprise: false,
      reset: false, exclude: false, clearBudget: false, add: false,
      greeting: false, thanks: false,
    };

    if (/(من الاول|من جديد|ابدا من جديد|انسى|انسي|غير رايي|reset|start over)/.test(s)) q.reset = true;
    if (/(السلام عليكم|سلام عليكم|سلامو عليكم)/.test(s) ||
      /(^|\s)(سلام|سلامو|اهلا|اهلين|مرحبا|هاي|هلو|صباح|مساء|hello|hi|hey|ازيك|ازيكم|عامل ايه|اخبارك)(\s|$)/.test(s)) q.greeting = true;
    if (/(شكرا|شكرًا|تسلم|ميرسي|thanks|thank you|thx|جميل جدا)/.test(s)) q.thanks = true;

    q.add = /(^|\s)(اضف|ضيف|ضيفه|اضيفه|اضفه|اضفها|هاته|هاتيه|هاتها|اطلبه|اطلبها|حطه|حطيه|خده|خديها|add)(\s|$)/.test(s) ||
      /(اضيفه للسله|ضيفه للسله|add to cart|add it)/.test(s);
    q.surprise = /(فاجئني|فاجئيني|اي حاجه|مش فارقه|مش فارق|اختار انت|اختاري انت|surprise)/.test(s);
    q.clearBudget = /(مش مهم السعر|مش مهم الفلوس|مهما كان|اي سعر|ignore budget|شوف الطقم|الطقم كامل)/.test(s);
    q.exclude = /(حاجه تانيه|حاجه تانية|تاني|تانيه|تانية|غير ده|غير دي|مش عاجبني|مش عاجبني|مش حلو|وحش|next|another|other)/.test(s);
    q.cheap = /(ارخص|رخيص|رخيصه|علي قدي|قليل|cheap|cheaper)/.test(s);
    q.premium = /(اغلي|فخم|فخمه|افخم|بريميوم|premium|luxury|statement)/.test(s);

    // Budget
    const kw = s.match(/(?:ميزانيه|ميزانيتي|ميزانيتى|في حدود|بحدود|حدود|لحد|تحت|اقل من|اقل|معايا|budget|under|max|ب)\s*(?:حوالي|تقريبا)?\s*(\d{3,5})/);
    if (kw) {
      const n = Number(kw[1]);
      if (n >= 100 && n <= 50000) q.budget = n;
    }
    if (!q.budget) {
      const cur = s.match(/(\d{3,5})\s*(?:جنيه|ج|egp|le|pounds?)/);
      if (cur) {
        const n = Number(cur[1]);
        if (n >= 100 && n <= 50000) q.budget = n;
      }
    }
    if (!q.budget) {
      const any = s.match(/(?:^|\s)(\d{3,5})(?=\s|$|[,،.!؟?])/);
      if (any) {
        const n = Number(any[1]);
        if (n >= 250 && n <= 5000 && !(n >= 2024 && n <= 2026)) q.budget = n;
      }
    }

    // Size
    const size = parseSize(s);
    if (size) {
      if (["M", "L", "XL"].includes(size)) q.size = size;
      else q.sizeUnsupported = size;
    }

    // Type
    if (/(^|\s)(هودي|هوديز|سويت|سويتشيرت|سويت\s*شيرت|hoodie|hoodies|hood)(\s|$)/.test(s) || /سويت\s*شيرت/.test(s)) {
      q.type = "hoodie";
    } else if (/(^|\s)(تيشيرت|تيشيرتات|فانله|فنله|توب|قميص|tee|tees|t-shirt|tshirt)(\s|$)/.test(s) || /تي\s*شيرت/.test(s)) {
      q.type = "tee";
    }

    // Color
    if (/(^|\s)(اسود|سودا|سوده|سوداء|بلاك|black|غامق|دارك|dark)(\s|$)/.test(s)) q.color = "black";
    else if (/(^|\s)(بيج|بيجي|بيجاوي|beige|sand|رملي|رمل)(\s|$)/.test(s)) q.color = "beige";
    else if (/(^|\s)(كريمي|كريم|اوف\s*وايت|اوفوايت|offwhite|off\s*white|ابيض|بيضا|بيضه|white|cream|creamy)(\s|$)/.test(s)) q.color = "cream";
    else if (/(^|\s)(فاتح|فاتحه|لايت|light)(\s|$)/.test(s)) q.color = "light";

    const otherColors = [
      ["red", "احمر|حمرا|حمره|حمراء", "red"],
      ["blue", "ازرق|زرقا|زرقاء", "blue"],
      ["green", "اخضر|خضرا|خضراء", "green"],
      ["yellow", "اصفر|صفرا|صفراء", "yellow"],
      ["pink", "وردي|بمبي|بينك", "pink"],
      ["brown", "بني|بني", "brown"],
      ["gray", "رمادي|رصاصي", "gray|grey"],
      ["purple", "بنفسجي|موف", "purple"],
      ["orange", "برتقالي", "orange"],
    ];
    if (!q.color && !/فاتح/.test(s)) {
      for (const [key, ar, en] of otherColors) {
        if (new RegExp(`(^|\\s)(${ar}|${en})(\\s|$)`).test(s)) { q.unsupportedColor = key; break; }
      }
    }

    // Styles
    const styleMatchers = {
      winter: /(^|\s)(شتا|شتاء|شتوي|شتويه|شتوية|للشتا|للشتاء|للشتوي|برد|بردان|برده|دفا|دفي|دفايه|سخن|تقيل|تقيله|هيفي|heavy|winter|warm|thick)(\s|$)/,
      summer: /(^|\s)(صيف|صيفي|صيفيه|للصيف|للصيفي|حر|حراره|خفيف|خفيفه|لايت|light|summer)(\s|$)/,
      street: /(ستريت|street|شارع|هيب\s*هوب|hiphop|hip\s*hop|جرافيك|جراف|print|جامد|ملفت|loud|طبعات)/,
      clean: /(هادي|هاديه|بسيط|بسيطه|ناعم|ناعمه|كلاسيك|clean|minimal|ساده|رايق|رايكه|شيك|انيق|انيقه|smart)/,
      casual: /(خروجه|خروج|للخروج|للخروجه|كاجوال|يومي|يوميه|مشوار|للمشوار|جامعه|للجامعه|كليه|للكليه|شغل|للشغل|خارج|casual|everyday|daily|outing)/,
    };
    for (const [key, re] of Object.entries(styleMatchers)) {
      if (re.test(s)) q.styles.push(key);
    }

    // Combo / look
    q.combo = /(^|\s)(طقم|لوك|تنسيق|نسقلي|نسق|كامل|اتنين|قطعتين|اوتفيت|outfit|look|set|combo)(\s|$)/.test(s) ||
      /(لوك كامل|لوك تاني|لوك تانية|لوك تانى|اعمل لوك|كمّل لوك)/.test(s);

    // Policy-ish intents
    q.track = /(تتبع|تراك|track|order status|فين اوردر|فين الاوردر|فين طلبي|فين شحنتي|وصل فين|حاله الاوردر|حاله اوردر|الشحنه فين|شحنتي|رقم الاوردر)/.test(s);
    q.returns = /(استرجاع|استبدال|ارجاع|ترجيع|return|exchange|refund|فلوسي)/.test(s);
    q.shipping = /(شحن|توصيل|شيبينج|delivery|shipping|رسوم|بيوصل|محافظات|اسكندريه|القاهره|الجيزه|كل مصر|جميع المحافظات)/.test(s);
    q.payment = /(دفع|فودافون|محفظه|انستاباي|instapay|كاش|cod|فيزا|ماستركارد|تحويل|ادفع|payment|wallet|vodafone)/.test(s);
    q.contact = /(تواصل|واتساب|whatsapp|انستجرام|instagram|تيك توك|tiktok|contact|رقمكم|رقم المتجر)/.test(s);
    q.ordering = /(ازاي اطلب|اعمل اوردر|اطلب ازاي|طريقه الطلب|خطوات الطلب|how to order|السله|order steps|ازاي اعمل طلب)/.test(s);
    q.sizeQuestion =
      /(المقاسات|مقاسات|جدول المقاسات|مقاس ايه|المقاس كام|مقاس كام|الفيت|فيت|size guide|مقاس ايه)/.test(s) ||
      (/(^|\s)مقاس/.test(s) && /(كام|ايه|قد\s*ايه|قد\s*اي|يساوي|سم)/.test(s));
    q.fabric = /(خامه|قطن|جوده|فليس|fleece|cotton|quality|خامات|الخامه)/.test(s);
    q.promo = /(^|\s)(خصم|خصومات|كوبون|كوبونات|عرض|عروض|تخفيض|تخفيضات|اوفر|offer|offers|discount|discounts|coupon|coupons|promo|promotion)(\s|$)/.test(s);
    q.identity = /(مين انت|مين انتي|اسمك|انت مين|انتي مين|بوت|bot|ذكاء|who are you|what are you)/.test(s);
    q.catalog = /(عندكم ايه|عندكو ايه|المنتجات|الكولكشن|الدروب|ايه الجديد|الجديد|القطع المتاحه|المتاح|المتوفر|الموجود|كل القطع|اعرض القطع|show all|all products|catalog|collection|products|فيه ايه)/.test(s);
    q.design = /(ديزاين|تصميم|اشكال|شكل|ستايل|موضه|فاشون|ترند|شياكه|design|fashion)/.test(s);
    return q;
  }

  /* ------------------------------ State + scoring ------------------------------ */

  function updateStateFromQuery(q, inventory) {
    if (q.reset) resetState();
    if (q.clearBudget) { state.budget = null; state.cheap = false; }
    if (q.surprise) {
      state.type = null; state.color = null; state.styles = []; state.budget = null;
      state.cheap = false; state.premium = false; state.combo = false;
      state.unsupportedColor = null; state.exclude.clear();
    }
    if (q.unsupportedColor) {
      state.unsupportedColor = q.unsupportedColor;
    } else if (q.color) {
      state.color = q.color;
      state.unsupportedColor = null;
    } else if (q.type || q.styles.length || q.budget || q.combo || q.surprise || q.exclude) {
      state.unsupportedColor = null;
    }
    if (q.type) {
      state.type = q.type;
    } else if (q.styles.length) {
      // New style/vibe (winter, clean, street...) without a type overrides old type context.
      state.type = null;
    }
    if (q.styles.length) state.styles = q.styles.slice();
    if (q.budget) { state.budget = q.budget; state.cheap = false; }
    if (q.cheap) { state.cheap = true; state.premium = false; }
    if (q.premium) { state.premium = true; state.cheap = false; }
    if (q.size) {
      state.size = q.size;
      state.sizeUnsupported = null;
    } else if (q.sizeUnsupported) {
      state.sizeUnsupported = q.sizeUnsupported;
    } else if (q.type || q.color || q.unsupportedColor || q.styles.length || q.budget || q.combo || q.surprise) {
      state.sizeUnsupported = null;
    }
    if (q.combo) state.combo = true;
    else if (q.type || (q.exclude && !q.combo)) state.combo = false;
    if (q.exclude && state.lastIds.length) {
      const lastItems = state.lastIds.map((id) => inventory.find((p) => p.id === id)).filter(Boolean);
      if (state.combo) {
        lastItems.filter((p) => p.type === "tee").forEach((p) => state.exclude.add(p.id));
      } else {
        lastItems.forEach((p) => state.exclude.add(p.id));
      }
    }
  }

  function scoreProduct(p, q) {
    let sc = 1;
    if (state.type) sc += p.type === state.type ? 8 : -4;
    if (state.color) sc += matchesColor(p, state.color) ? 8 : -2;
    for (const st of state.styles) if (p.tags.includes(st)) sc += 3;
    if (state.styles.includes("winter")) {
      if (p.tags.includes("winter")) sc += 2;
      if (p.tags.includes("summer") || p.tags.includes("light")) sc -= 5;
    }
    if (state.styles.includes("summer")) {
      if (p.tags.includes("summer")) sc += 2;
      if (p.tags.includes("winter")) sc -= 3;
    }
    if (state.budget) sc += p.price <= state.budget ? 5 : -20;
    if (state.cheap) sc += Math.max(0, 1600 - p.price) / 150;
    if (state.premium) sc += p.price / 300 + (p.tags.includes("limited") ? 2 : 0);
    if (p.tags.includes("limited") && !state.cheap) sc += 0.6;
    if (p.stock > 0 && p.stock <= 5) sc += 0.3;
    // Keyword hits from the raw query (useful for future product names/notes)
    const titleTokens = norm(`${p.title} ${p.note} ${p.tags.join(" ")}`).split(" ");
    for (const token of q.s.split(" ")) {
      if (token.length >= 3 && titleTokens.includes(token)) sc += 0.8;
    }
    return sc;
  }

  function pickBest(list, q) {
    if (!list.length) return null;
    const scored = list.map((p) => ({ p, sc: scoreProduct(p, q) }));
    scored.sort((a, b) => b.sc - a.sc || a.p.price - b.p.price || a.p.stock - b.p.stock);
    return scored[0].p;
  }

  function productReason(p, q) {
    const bits = [];
    if (state.type && p.type === state.type) {
      bits.push(p.type === "hoodie" ? "هودي خامة تقيلة وقصة Relaxed" : "تيشيرت قطن تقيل بقصة Oversized Boxy");
    }
    if (state.color && matchesColor(p, state.color)) bits.push(`باللون ${COLOR_LABELS[state.color]} اللي طلبته`);
    for (const st of state.styles) {
      if (p.tags.includes(st)) bits.push(STYLE_REASONS[st]);
    }
    if (state.budget && p.price <= state.budget) bits.push(`سعره ${p.price} جنيه جوه ميزانيتك`);
    if (state.premium) bits.push("أفخم قطعة في الدروب الحالي");
    if (state.cheap && !state.premium) bits.push("أرخص اختيار متاح");
    if (p.stock <= 6) bits.push(`متبقي ${p.stock} قطع بس`);
    if (!bits.length) bits.push("اختيار متوازن من الدروب الحالي");
    return bits.join("، ");
  }

  function baseChips(extra) {
    return [...new Set([...(extra || []), "الشحن بكام؟", "المقاسات إيه؟"])].slice(0, 4);
  }

  function productMessage(ids, extra) {
    return { productIds: ids, chips: baseChips(extra) };
  }

  /* ------------------------------ Responses ------------------------------ */

  function makeSingleResponse(q, pool, inventory, prefix) {
    if (!pool.length) return null;
    let candidates = pool.slice();
    const notes = [];
    let budgetHint = false;

    if (state.budget) {
      const within = candidates.filter((p) => p.price <= state.budget);
      if (within.length) candidates = within;
      else {
        budgetHint = true;
        const cheapest = candidates.slice().sort((a, b) => a.price - b.price)[0];
        notes.push(`ميزانيتك ${state.budget} جنيه أقل من أرخص قطعة متاحة حالياً (${cheapest.title} بـ ${cheapest.price} جنيه)، بس دي أقرب حاجة ليك:`);
      }
    }

    if (state.cheap && !state.premium) {
      candidates.sort((a, b) => a.price - b.price || scoreProduct(b, q) - scoreProduct(a, q));
    } else if (state.premium) {
      candidates.sort((a, b) => b.price - a.price);
    }
    const pick = (state.cheap && !state.premium) || state.premium ? candidates[0] : pickBest(candidates, q);

    if (!pick) return null;

    if (state.unsupportedColor) {
      notes.push(`مفيش لون ${COLOR_LABELS[state.unsupportedColor]} في الدروب الحالي 🍒 بس ده أقرب اختيار لذوقك:`);
    }
    if (state.sizeUnsupported) {
      notes.push(`ملحوظة: مقاس ${state.sizeUnsupported} مش متوفر حالياً؛ المقاسات المتاحة M / L / XL.`);
    }
    if (state.type) {
      const typeAvailable = inventory.filter((p) => p.stock > 0 && p.type === state.type);
      const typeInCandidates = candidates.some((p) => p.type === state.type);
      if (!typeInCandidates) {
        if (typeAvailable.length) {
          const cheapestType = typeAvailable.slice().sort((a, b) => a.price - b.price)[0];
          notes.push(`مفيش ${TYPE_AR[state.type]} داخل حدود ميزانيتك (أرخص ${TYPE_AR[state.type]} ${cheapestType.price} جنيه)، فده أقرب اختيار:`);
        } else {
          notes.push(`مفيش ${TYPE_AR[state.type]} متاح حالياً في الدروب، فده أقرب اختيار:`);
        }
      }
    }
    if (state.color && !state.unsupportedColor && !matchesColor(pick, state.color)) {
      const typeExplained = state.type && !candidates.some((p) => p.type === state.type);
      if (!typeExplained) {
        const what = state.type ? TYPE_AR[state.type] : "حاجة";
        notes.push(`مفيش ${what} باللون ${COLOR_LABELS[state.color]} متاح حالياً، بس ده أقرب اختيار:`);
      }
    }
    if (state.styles.includes("winter") && !pick.tags.includes("winter")) {
      const hoodie = inventory.find((p) => p.type === "hoodie" && p.stock > 0);
      notes.push(
        `مفيش قطعة شتوية داخل حدود ميزانيتك${state.budget ? ` (${state.budget} جنيه)` : ""}` +
        `${hoodie ? ` — الهودي بـ ${hoodie.price} جنيه` : ""}، فده أقرب اختيار خفيف:`
      );
    }

    const intro = state.size ? `تمام، هجهزلك الاختيار بمقاس ${state.size} 🍒\n\n` : "";
    const lead = prefix || "";
    const text =
      `${intro}${lead}${notes.length ? notes.join("\n") + "\n\n" : ""}اختياري ليك 🍒 «${pick.title}»\n${productReason(pick, q)}.\nالسعر: ${pick.price} جنيه · متبقي ${pick.stock} قطع · المقاسات: ${pick.sizes.join(" / ")}`;

    state.lastIds = [pick.id];
    return {
      text,
      ...productMessage([pick.id], ["اعمل لوك كامل", "عايز حاجة تانية", "اعرض كل القطع"]),
      actions: [{ label: "جدول المقاسات", action: "size-guide" }],
    };
  }

  function singleResponse(q, inventory) {
    const available = inventory.filter((p) => p.stock > 0);
    if (!available.length) {
      return {
        text: "للأسف كل قطع الدروب خلصت من المخزون حالياً 🍒 تابعنا على واتساب 01276163965 أو إنستجرام @kreezz777 عشان تعرف أول ما الدروب الجديد ينزل.",
        chips: ["طرق التواصل", "الاسترجاع"],
      };
    }
    let pool = available.filter((p) => !state.exclude.has(p.id));
    let prefix = "";
    if (!pool.length) {
      state.exclude.clear();
      pool = available.slice();
      prefix = "دي كل القطع المتاحة حالياً 🍒\n\n";
    }
    const res = makeSingleResponse(q, pool, inventory, prefix);
    if (res) return res;
    return { text: "مش لاقية اختيار مناسب دلوقتي 🍒 جرّب تقولي ميزانيتك أو اللون اللي بتحبه.", chips: DEFAULT_CHIPS };
  }

  function comboReason() {
    const parts = [];
    if (state.styles.includes("winter")) parts.push("الهودي تقيل ودافي للشتا، والتيشيرت تحته يعمل طبقة ستريت نضيفة");
    if (state.styles.includes("street")) parts.push("الأسود مع الرسمة/الجرافيك يطلع ستريت ستايل قوي");
    if (state.styles.includes("clean")) parts.push("التباين بين الغامق والفاتح يطلع شيك وبسيط");
    if (state.styles.includes("summer")) parts.push("التيشيرت خفيف للحر، والهودي ينفع بالليل أو للبرد");
    if (!parts.length) parts.push("مزيج الهودي مع التيشيرت دايماً بيدي لوك متكامل ومريح");
    return parts.slice(0, 2).join("، ") + ".";
  }

  function comboResponse(q, inventory) {
    const available = inventory.filter((p) => p.stock > 0);
    let pool = available.filter((p) => !state.exclude.has(p.id));
    let prefix = "";
    if (!pool.length) {
      state.exclude.clear();
      pool = available.slice();
      prefix = "دي كل القطع المتاحة حالياً 🍒\n\n";
    }
    if (!pool.length) return singleResponse(q, inventory);

    const hoodies = pool.filter((p) => p.type === "hoodie");
    const tees = pool.filter((p) => p.type === "tee");
    if (!hoodies.length || !tees.length) {
      const picks = pool.slice().sort((a, b) => scoreProduct(b, q) - scoreProduct(a, q)).slice(0, 2);
      if (picks.length === 1) {
        const res = makeSingleResponse(q, pool, inventory, `${prefix}مفيش لوك كامل (هودي + تيشيرت) متاح دلوقتي، بس ده أقرب اختيار 🍒\n\n`);
        if (res) { res.chips = [...new Set(["اعرض كل القطع", ...res.chips])].slice(0, 4); return res; }
      }
      state.lastIds = picks.map((p) => p.id);
      const text = `${prefix}مفيش لوك كامل (هودي + تيشيرت) متاح دلوقتي، بس دول أحلى اختيارين من المتاح 🍒:\n${picks.map((p) => `• ${p.title} — ${p.price} جنيه`).join("\n")}`;
      return { text, productIds: picks.map((p) => p.id), ...productMessage(picks.map((p) => p.id), ["اعرض كل القطع"]) };
    }

    const hoodie = pickBest(hoodies, q);
    const tee = pickBest(tees, q);
    const total = hoodie.price + tee.price;

    if (state.budget && total > state.budget) {
      const within = pool.filter((p) => p.price <= state.budget);
      if (within.length) {
        const lead = `${prefix}اللوك الكامل (${hoodie.title} + ${tee.title}) بـ ${total} جنيه، يعني فوق ميزانيتك (${state.budget} جنيه) 🍒\n\nأقرب اختيار جوه الميزانية:\n\n`;
        const res = makeSingleResponse(q, pool, inventory, lead);
        if (res) {
          res.chips = [...new Set(["شوف الطقم كامل", ...res.chips])].slice(0, 4);
          return res;
        }
      }
      const cheapest = pool.slice().sort((a, b) => a.price - b.price)[0];
      state.lastIds = [cheapest.id];
      const text = `${prefix}اللوك الكامل (${hoodie.title} + ${tee.title}) بـ ${total} جنيه، وأرخص قطعة متاحة عندنا ${cheapest.title} بـ ${cheapest.price} جنيه — ميزانيتك ${state.budget} جنيه أقل من أرخص قطعة حالياً 🍒\n\nده أقرب اختيار:\n\n${productReason(cheapest, q)}.\nالسعر: ${cheapest.price} جنيه · متبقي ${cheapest.stock} قطع`;
      return {
        text,
        ...productMessage([cheapest.id], ["اعرض كل القطع", "المقاسات إيه؟"]),
        actions: [{ label: "جدول المقاسات", action: "size-guide" }],
      };
    }

    state.lastIds = [hoodie.id, tee.id];
    let text =
      `${prefix}لوك مقترح من كريزة 🍒\n\n` +
      `🧥 ${hoodie.title} — ${hoodie.price} جنيه\n` +
      `👕 ${tee.title} — ${tee.price} جنيه\n\n` +
      `${comboReason()}\n`;
    if (state.budget) {
      text += `الطقم كامل ${total} جنيه — جوه ميزانيتك (${state.budget} جنيه) ✅\n`;
    } else {
      text += `الطقم كامل ${total} جنيه.\n`;
    }
    text += `الشحن 60 جنيه بس لكل الأوردر. تقدر تضيف الاتنين من الكروت تحت 👇`;
    return {
      text,
      ...productMessage([hoodie.id, tee.id], ["عايز قطعة واحدة", "اعرض كل القطع"]),
      actions: [{ label: "جدول المقاسات", action: "size-guide" }],
    };
  }

  function catalogResponse(inventory) {
    const available = inventory.filter((p) => p.stock > 0);
    if (!available.length) {
      return {
        text: "للأسف كل قطع الدروب خلصت من المخزون حالياً 🍒 تابعنا على واتساب 01276163965 أو إنستجرام @kreezz777 عشان تعرف أول ما الدروب الجديد ينزل.",
        chips: ["طرق التواصل", "الاسترجاع"],
      };
    }
    state.lastIds = [];
    const lines = available.map((p) => `• ${p.title} — ${p.price} جنيه${p.badge ? ` (${p.badge})` : ""} · متبقي ${p.stock}`);
    const text =
      `دي القطع المتاحة حالياً في دروب KREEZZ 🍒\n\n${lines.join("\n")}\n\n` +
      `اضغط «أضف للسلة» على اللي يعجبك، أو قولي ذوقك وميزانيتك وأنا أرشحلك الأنسب.`;
    return {
      text,
      productIds: available.map((p) => p.id),
      chips: ["رشحلي لوك 🍒", "عايز حاجة سودة", "المقاسات إيه؟", "الشحن بكام؟"],
      actions: [{ label: "جدول المقاسات", action: "size-guide" }],
    };
  }

  function designResponse(inventory) {
    const available = inventory.filter((p) => p.stock > 0);
    if (!available.length) return catalogResponse(inventory);
    state.lastIds = [];
    const lines = available.map((p) => `• ${p.title}: ${p.descAr || p.note || "قطعة من الدروب الحالي."}`);
    const text =
      `تصميمات الدروب الحالي 🍒\n${lines.join("\n")}\n\n` +
      `كل القطع بقصات أوفرسايز/مريحة وخامات تقيلة. تحب أرشحلك حاجة حسب اللون أو الجو أو المناسبة؟`;
    return {
      text,
      productIds: available.map((p) => p.id),
      chips: ["رشحلي لوك 🍒", "عايز حاجة سودة", "حاجة للشتا", "حاجة صيف"],
      actions: [{ label: "جدول المقاسات", action: "size-guide" }],
    };
  }

  function handleAdd(q) {
    const api = store();
    if (!state.lastIds.length) {
      return {
        text: "قولي الأول تحب أرشحلك إيه 🍒 وأنا أجهزلك الاختيار، وبعدها أضيفه للسلة على طول.",
        chips: ["رشحلي لوك 🍒", "اعرض كل القطع"],
      };
    }
    const inventory = getInventory();
    const wantedSize = q.size || state.size;
    if (q.sizeUnsupported) state.sizeUnsupported = q.sizeUnsupported;
    const added = [];
    const failed = [];
    for (const id of state.lastIds) {
      const p = inventory.find((x) => x.id === id);
      if (!p) continue;
      const size = wantedSize && p.sizes.includes(wantedSize)
        ? wantedSize
        : p.sizes.includes("L") ? "L" : p.sizes[p.sizes.length - 1];
      let res = null;
      try { res = api?.addToCart?.(p.id, size) || null; } catch { res = null; }
      if (res) added.push(`${p.title} (${size})`);
      else failed.push(p.title);
    }
    if (!added.length) {
      return {
        text: "للأسف ماقدرتش أضيفه للسلة دلوقتي 🍒 جرّب من كارت المنتج تحت أو قولي اختيار تاني.",
        chips: ["اعرض كل القطع", "عايز حاجة تانية"],
      };
    }
    let text = added.length === 1
      ? `تمت إضافة «${added[0]}» للسلة 🍒`
      : `تمت إضافة ${added.length} قطع للسلة 🍒:\n${added.map((x) => `• ${x}`).join("\n")}`;
    if (state.sizeUnsupported) {
      text += `\nملحوظة: مقاس ${state.sizeUnsupported} مش متوفر حالياً؛ المقاسات المتاحة M / L / XL.`;
    }
    if (failed.length) text += `\nتعذرت إضافة: ${failed.join("، ")}.`;
    text += `\n\nتحب تكمّل الطلب؟ اضغط «افتح السلة» واكتب اسمك ورقم موبايلك وعنوانك.`;
    return {
      text,
      actions: [
        { label: "افتح السلة", action: "open-cart" },
        { label: "تتبع الأوردر", href: "track.html" },
      ],
      chips: ["اعرض كل القطع", "المقاسات إيه؟", "الشحن بكام؟"],
    };
  }

  const SIZE_ROWS = {
    M: "الصدر 56 سم · الطول 70 سم",
    L: "الصدر 59 سم · الطول 73 سم",
    XL: "الصدر 62 سم · الطول 76 سم",
  };

  const SUPPORTED_SIZES_TEXT =
    "المقاسات المتاحة في الدروب: M / L / XL — والفيت Oversized Boxy.\n" +
    "• M: الصدر 56 سم · الطول 70 سم\n" +
    "• L: الصدر 59 سم · الطول 73 سم\n" +
    "• XL: الصدر 62 سم · الطول 76 سم";

  const RESPONSES = {
    greeting: () => ({
      text: "أهلًا بيك في KREEZZ! أنا كريزة 🍒 مساعدتك عشان تختار لوك يليق بيك.\nتحب أرشحلك لوك كامل، ولا ندور على قطعة بلون أو ستايل معين؟",
      chips: DEFAULT_CHIPS,
    }),
    thanks: () => ({
      text: "العفو 🍒 لو حابب أرشحلك حاجة أو نساعدك في المقاس أو الشحن أنا موجودة.",
      chips: ["رشحلي لوك 🍒", "المقاسات إيه؟", "الشحن بكام؟"],
    }),
    identity: () => ({
      text: "أنا كريزة 🍒 مساعدة الستايل في KREEZZ!\nبساعدك تختار قطعة أو لوك كامل، أعرف المقاسات والشحن والدفع، وأقدر أضيف اختيارك للسلة على طول.\nقولي ذوقك أو ميزانيتك وأنا أرشحلك.",
      chips: DEFAULT_CHIPS,
    }),
    shipping: () => ({
      text:
        "الشحن ثابت 60 جنيه لكل الأوردرات في جميع محافظات مصر 🚚\n" +
        "بيتحوّل مقدماً على المحفظة الإلكترونية: 01276163965 قبل تجهيز الشحن.\n" +
        "أما ثمن المنتجات فبيتدفع كاش عند الاستلام (InstaPay قريب).\n\n" +
        "مفيش رسائل واتساب تلقائية — الأوردر بيتسجل في النظام وتقدر تتابعه من صفحة تتبع الأوردر.",
      actions: [
        { label: "سياسة الشحن والاسترجاع", href: "policies.html" },
        { label: "اطلب من الدروب", action: "scroll-drop" },
      ],
      chips: ["طرق الدفع", "الاسترجاع", "المقاسات إيه؟", "رشحلي لوك 🍒"],
    }),
    payment: () => ({
      text:
        "الدفع عندنا بسيط 🍒\n" +
        "• الشحن (60 جنيه ثابت لكل أوردر): تحويل مقدم على المحفظة الإلكترونية 01276163965.\n" +
        "• ثمن المنتجات: كاش عند الاستلام.\n" +
        "• إنستاباي: قريب جداً.\n\n" +
        "مفيش دفع أونلاين بالفيزا حالياً. الأوردر بيتسجل تلقائياً وتقدر تتابعه من صفحة تتبع الأوردر.",
      actions: [
        { label: "طرق الدفع", href: "policies.html" },
        { label: "تتبع الأوردر", href: "track.html" },
      ],
      chips: ["الشحن بكام؟", "الاسترجاع", "ازاي أطلب؟"],
    }),
    returns: () => ({
      text:
        "عندك 14 يوم للاسترجاع أو الاستبدال 🍒 بشرط المنتج مايكونش تالف أو مستخدم استخدام ضار من العميل، ويكون بحالته الأصلية.\n" +
        "لو محتاج ترجيع أو استبدال كلّمنا على واتساب 01276163965 وهنرتب معاك الإجراء خطوة بخطوة.",
      actions: [
        { label: "سياسة الاسترجاع", href: "policies.html" },
        { label: "كلّمنا واتساب", href: "https://wa.me/201276163965" },
      ],
      chips: ["الشحن بكام؟", "طرق الدفع", "المقاسات إيه؟"],
    }),
    track: () => ({
      text:
        "لمتابعة أوردرك 🍒 افتح صفحة «تتبع الأوردر» واكتب رقم الأوردر + رقم الموبايل اللي طلبت بيه.\n" +
        "رقم الأوردر بيبدأ بـ KZ- وهتلاقيه في رسالة التأكيد على الموقع.",
      actions: [{ label: "افتح تتبع الأوردر", href: "track.html" }],
      chips: ["ازاي أطلب؟", "الاسترجاع", "الشحن بكام؟"],
    }),
    ordering: () => ({
      text:
        "الطلب من KREEZZ سهل 🍒\n" +
        "1) اختار القطعة والمقاس من الدروب وأضفها للسلة.\n" +
        "2) اضغط «السلة» واكتب الاسم ورقم الموبايل والعنوان.\n" +
        "3) أكد الأوردر وهيتسجل تلقائياً في النظام.\n" +
        "4) حوّل 60 جنيه الشحن على المحفظة الإلكترونية 01276163965، والباقي كاش عند الاستلام.\n\n" +
        "مفيش رسالة أو إيصال بيتبعت على واتساب — تقدر تتابع حالة الأوردر من صفحة تتبع الأوردر.",
      actions: [
        { label: "اختار من الدروب", action: "scroll-drop" },
        { label: "افتح السلة", action: "open-cart" },
        { label: "تتبع الأوردر", href: "track.html" },
      ],
      chips: ["طرق الدفع", "المقاسات إيه؟", "الشحن بكام؟"],
    }),
    sizeGuide: (q) => {
      let text = "";
      if (q.sizeUnsupported) {
        text += `مقاس ${q.sizeUnsupported} مش متوفر في الدروب الحالي 🍒\n\n`;
      }
      if (q.size && SIZE_ROWS[q.size]) {
        text += `مقاس ${q.size}: ${SIZE_ROWS[q.size]}\n\n`;
      }
      text += SUPPORTED_SIZES_TEXT + "\n\nلو مقاسك مش واضح، قولي طولك ووزنك أو مقاسك في تيشيرت عادي وأنا أساعدك تختار.";
      return {
        text,
        actions: [{ label: "افتح جدول المقاسات", action: "size-guide" }],
        chips: ["رشحلي لوك 🍒", "عايز تيشيرت", "عايز هودي"],
      };
    },
    fabric: () => ({
      text:
        "الخامات كلها تقيلة ومختارة بعناية 🍒\n" +
        "• التيشيرتات: قطن وزن ثقيل بقصة Oversized Boxy.\n" +
        "• الهودي: فليس تقيل بقصة Relaxed ومريحة.\n" +
        "قولي الجو أو المناسبة وأنا أرشحلك الأنسب.",
      chips: ["رشحلي لوك 🍒", "عايز تيشيرت", "عايز هودي", "المقاسات إيه؟"],
    }),
    contact: () => ({
      text:
        "تقدر تتواصل معانا 🍒\n" +
        "• واتساب: 01276163965\n" +
        "• إنستجرام: @kreezz777\n" +
        "• تيك توك: @kreezz77\n" +
        "بنساعدك في الاختيار والمقاسات ومتابعة الأوردر.",
      actions: [
        { label: "واتساب", href: "https://wa.me/201276163965" },
        { label: "Instagram", href: "https://www.instagram.com/kreezz777" },
        { label: "TikTok", href: "https://www.tiktok.com/@kreezz77" },
      ],
      chips: ["رشحلي لوك 🍒", "الشحن بكام؟", "الاسترجاع"],
    }),
    promo: () => ({
      text:
        "مفيش كوبونات أو خصومات شغالة حالياً 🍒 بس عندك الشحن ثابت 60 جنيه بس لكل مصر، والباقي كاش عند الاستلام.\n" +
        "وتقدر تعمل لوك كامل (هودي + تيشيرت) لو عايز إطلالة مميزة.",
      chips: ["اعمل لوك كامل", "عرض كل القطع", "الشحن بكام؟"],
    }),
    fallback: () => ({
      text:
        "مش متأكدة إني فهمت قصدك 🍒 لكن أقدر أساعدك في: اختيار لوك أو قطعة، المقاسات، الشحن والدفع، الاسترجاع، أو تتبع الأوردر.\n" +
        "جرّب تقولي مثلاً «رشحلي لوك» أو «عايز حاجة سودة».",
      chips: DEFAULT_CHIPS,
    }),
  };

  function respondTo(rawText) {
    const q = parseIntent(rawText);
    if (q.reset) resetState();
    if (q.add) return handleAdd(q);

    const inventory = getInventory();
    const hasRecSignals = Boolean(
      q.type || q.color || q.unsupportedColor || q.styles.length ||
      q.budget || q.cheap || q.premium || q.combo || q.size || q.surprise ||
      q.clearBudget || q.exclude
    );

    if (q.track) return RESPONSES.track();
    if (q.returns) return RESPONSES.returns();
    if (q.ordering) return RESPONSES.ordering();
    if (q.payment) return RESPONSES.payment();
    if (q.shipping) return RESPONSES.shipping();
    if (q.contact) return RESPONSES.contact();
    if (q.promo) return RESPONSES.promo();
    if (q.fabric && !hasRecSignals) return RESPONSES.fabric();
    if (q.identity) return RESPONSES.identity();
    const sizeInfoOnly = q.sizeQuestion && !(
      q.type || q.color || q.unsupportedColor || q.styles.length ||
      q.budget || q.cheap || q.premium || q.combo || q.surprise || q.exclude || q.clearBudget
    );
    if (sizeInfoOnly || (q.sizeUnsupported && !hasRecSignals)) return RESPONSES.sizeGuide(q);

    if (q.catalog && !hasRecSignals) return catalogResponse(inventory);
    if (q.design && !hasRecSignals) return designResponse(inventory);

    if (hasRecSignals) {
      updateStateFromQuery(q, inventory);
      if (state.combo) return comboResponse(q, inventory);
      return singleResponse(q, inventory);
    }

    if (q.greeting) return RESPONSES.greeting();
    if (q.thanks) return RESPONSES.thanks();
    if (q.reset) {
      return {
        text: "تمام، بدأنا من الأول 🍒 قولي ذوقك أو المناسبة أو ميزانيتك وأنا أرشحلك أنسب اختيار.",
        chips: DEFAULT_CHIPS,
      };
    }
    return RESPONSES.fallback();
  }

  /* ------------------------------ Widget UI ------------------------------ */

  const reduceMotion = () => {
    try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; }
  };

  const root = document.createElement("div");
  root.id = "kreezzBot";
  root.className = "kreezz-bot";
  root.innerHTML = `
    <div class="kz-teaser" id="kzTeaser" aria-hidden="true">
      <button type="button" class="kz-teaser-open" id="kzTeaserOpen">عايزة أساعدك تختار لوك؟ 🍒</button>
      <button type="button" class="kz-teaser-close" id="kzTeaserClose" aria-label="إغلاق التنبيه">×</button>
    </div>
    <section class="kz-panel" id="kzPanel" role="dialog" aria-label="كريزة — مساعدة الستايل في KREEZZ" aria-modal="false" hidden>
      <header class="kz-header">
        <div class="kz-avatar">${cherrySVG()}</div>
        <div class="kz-head-text">
          <strong>كريزة 🍒</strong>
          <span>مساعدة الستايل في KREEZZ</span>
        </div>
        <button type="button" class="kz-close" id="kzClose" aria-label="إغلاق المحادثة">×</button>
      </header>
      <div class="kz-messages" id="kzMessages" role="log" aria-live="polite" aria-relevant="additions text"></div>
      <div class="kz-chips" id="kzChips" aria-label="اقتراحات" hidden></div>
      <form class="kz-form" id="kzForm" autocomplete="off">
        <input id="kzInput" class="kz-input" type="text" maxlength="300" dir="auto" placeholder="اسأل كريزة عن لوك أو مقاس أو شحن..." aria-label="رسالتك لكريزة">
        <button type="submit" class="kz-send" id="kzSend" aria-label="إرسال">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 3 10 14"/><path d="M21 3l-7 18-4-7-7-4z"/></svg>
        </button>
      </form>
      <p class="kz-privacy">مساعد ذكي محلي 🍒 مش بيبعت بياناتك لأي مكان</p>
    </section>
    <button type="button" class="kz-launcher" id="kzLauncher" aria-label="افتح محادثة كريزة" aria-expanded="false" aria-controls="kzPanel">
      <span class="kz-launcher-cherry">${cherrySVG()}</span>
      <span class="kz-launcher-dot" aria-hidden="true"></span>
    </button>`;
  document.body.appendChild(root);

  const panel = document.getElementById("kzPanel");
  const messagesEl = document.getElementById("kzMessages");
  const chipsEl = document.getElementById("kzChips");
  const formEl = document.getElementById("kzForm");
  const inputEl = document.getElementById("kzInput");
  const sendBtn = document.getElementById("kzSend");
  const launcher = document.getElementById("kzLauncher");
  const closeBtn = document.getElementById("kzClose");
  const teaser = document.getElementById("kzTeaser");
  const teaserOpen = document.getElementById("kzTeaserOpen");
  const teaserClose = document.getElementById("kzTeaserClose");

  let isOpen = false;
  let busy = false;
  let typingEl = null;
  let teaserTimer = null;

  function scrollMessages() {
    window.requestAnimationFrame(() => {
      messagesEl.scrollTop = messagesEl.scrollHeight;
    });
  }

  function renderAction(action) {
    const label = esc(action.label || "");
    if (action.href) {
      const external = /^https?:\/\//i.test(action.href);
      return `<a class="kz-action kz-action-link" href="${esc(action.href)}"${external ? ' target="_blank" rel="noopener noreferrer"' : ""}>${label}</a>`;
    }
    return `<button type="button" class="kz-action" data-action="${esc(action.action || "")}">${label}</button>`;
  }

  function renderProductCard(p) {
    const selected = state.size && p.sizes.includes(state.size)
      ? state.size
      : (p.sizes.includes("L") ? "L" : p.sizes[0]);
    const options = p.sizes.map((s) =>
      `<option value="${esc(s)}"${s === selected ? " selected" : ""}>${esc(s)}</option>`
    ).join("");
    const img = p.img ? `<img class="kz-product-img" src="${esc(p.img)}" alt="${esc(p.title)}" loading="lazy">` : "";
    return `
      <div class="kz-product" data-id="${esc(p.id)}">
        ${img}
        <div class="kz-product-body">
          <strong class="kz-product-title">${esc(p.title)}</strong>
          <span class="kz-product-meta">${Number(p.price)} جنيه · متبقي ${p.stock} قطع</span>
          <div class="kz-product-actions">
            <select class="kz-size-select" aria-label="اختر مقاس ${esc(p.title)}">${options}</select>
            <button type="button" class="kz-add-btn" data-id="${esc(p.id)}">أضف للسلة</button>
          </div>
        </div>
      </div>`;
  }

  function appendMessage(msg) {
    if (!msg) return;
    if (msg.role === "user") {
      const row = document.createElement("div");
      row.className = "kz-msg kz-msg-user";
      const bubble = document.createElement("div");
      bubble.className = "kz-bubble kz-bubble-user";
      bubble.textContent = msg.text;
      row.appendChild(bubble);
      messagesEl.appendChild(row);
      scrollMessages();
      return;
    }

    const row = document.createElement("div");
    row.className = "kz-msg kz-msg-bot";
    const avatar = document.createElement("div");
    avatar.className = "kz-msg-avatar";
    avatar.innerHTML = cherrySVG();
    const col = document.createElement("div");
    col.className = "kz-bubble-col";

    if (msg.text) {
      const bubble = document.createElement("div");
      bubble.className = "kz-bubble kz-bubble-bot";
      bubble.textContent = msg.text;
      col.appendChild(bubble);
    }

    if (Array.isArray(msg.productIds) && msg.productIds.length) {
      const inventory = getInventory();
      const products = msg.productIds
        .map((id) => inventory.find((p) => p.id === id))
        .filter(Boolean);
      if (products.length) {
        const cards = document.createElement("div");
        cards.className = "kz-products";
        cards.innerHTML = products.map(renderProductCard).join("");
        col.appendChild(cards);
      }
    }

    if (Array.isArray(msg.actions) && msg.actions.length) {
      const actionsEl = document.createElement("div");
      actionsEl.className = "kz-actions";
      actionsEl.innerHTML = msg.actions.map(renderAction).join("");
      col.appendChild(actionsEl);
    }

    row.append(avatar, col);
    messagesEl.appendChild(row);
    scrollMessages();
  }

  function renderChips(chips) {
    const list = Array.isArray(chips) && chips.length ? chips : [];
    chipsEl.innerHTML = "";
    chipsEl.hidden = list.length === 0;
    list.forEach((text) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "kz-chip";
      btn.textContent = text;
      btn.addEventListener("click", () => sendMessage(text));
      chipsEl.appendChild(btn);
    });
  }

  function showTyping() {
    removeTyping();
    typingEl = document.createElement("div");
    typingEl.className = "kz-msg kz-msg-bot kz-typing-row";
    typingEl.innerHTML =
      `<div class="kz-msg-avatar">${cherrySVG()}</div>` +
      `<div class="kz-bubble kz-bubble-bot kz-typing" role="status" aria-label="كريزة بتكتب">` +
      `<span></span><span></span><span></span></div>`;
    messagesEl.appendChild(typingEl);
    scrollMessages();
  }

  function removeTyping() {
    if (typingEl) {
      typingEl.remove();
      typingEl = null;
    }
  }

  function hideTeaser() {
    if (teaserTimer) {
      window.clearTimeout(teaserTimer);
      teaserTimer = null;
    }
    teaser.classList.remove("is-visible");
    teaser.setAttribute("aria-hidden", "true");
  }

  function maybeShowTeaser() {
    if (isOpen || teaser.classList.contains("is-visible")) return;
    try {
      if (sessionStorage.getItem("kreezz_bot_teaser_seen") === "1") return;
      sessionStorage.setItem("kreezz_bot_teaser_seen", "1");
    } catch {}
    teaser.classList.add("is-visible");
    teaser.setAttribute("aria-hidden", "false");
    teaserTimer = window.setTimeout(() => {
      if (!isOpen) hideTeaser();
    }, 9000);
  }

  function openWidget() {
    if (isOpen) return;
    isOpen = true;
    hideTeaser();
    panel.hidden = false;
    root.classList.add("is-open");
    launcher.setAttribute("aria-expanded", "true");
    if (!messagesEl.children.length) {
      const welcome = RESPONSES.greeting();
      appendMessage({ role: "bot", text: welcome.text, productIds: welcome.productIds, actions: welcome.actions });
      renderChips(welcome.chips);
    }
    window.setTimeout(() => {
      if (isOpen) inputEl.focus({ preventScroll: true });
      scrollMessages();
    }, 80);
  }

  function closeWidget(restoreFocus) {
    if (!isOpen) return;
    isOpen = false;
    panel.hidden = true;
    root.classList.remove("is-open");
    launcher.setAttribute("aria-expanded", "false");
    if (restoreFocus) launcher.focus({ preventScroll: true });
  }

  function handleAction(action) {
    if (action === "size-guide") {
      closeWidget();
      store()?.openSizeGuide?.();
    } else if (action === "open-cart") {
      closeWidget();
      store()?.openCart?.();
    } else if (action === "scroll-drop") {
      closeWidget();
      const drop = document.getElementById("drop");
      if (drop) drop.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "start" });
    }
  }

  function sendMessage(text) {
    if (busy) return;
    const value = String(text || "").trim();
    if (!value) return;
    hideTeaser();
    if (!isOpen) openWidget();
    appendMessage({ role: "user", text: value });
    inputEl.value = "";
    renderChips([]);
    busy = true;
    sendBtn.disabled = true;
    showTyping();

    const delay = 520 + Math.min(480, value.length * 12);
    window.setTimeout(() => {
      removeTyping();
      let res;
      try {
        res = respondTo(value);
      } catch {
        res = RESPONSES.fallback();
      }
      appendMessage({
        role: "bot",
        text: res.text,
        productIds: res.productIds,
        actions: res.actions,
      });
      renderChips(res.chips || DEFAULT_CHIPS);
      busy = false;
      sendBtn.disabled = false;
      if (isOpen) inputEl.focus({ preventScroll: true });
    }, delay);
  }

  formEl.addEventListener("submit", (e) => {
    e.preventDefault();
    sendMessage(inputEl.value);
  });

  launcher.addEventListener("click", () => {
    if (isOpen) closeWidget();
    else openWidget();
  });
  closeBtn.addEventListener("click", () => closeWidget(true));
  teaserOpen.addEventListener("click", () => openWidget());
  teaserClose.addEventListener("click", (e) => {
    e.stopPropagation();
    hideTeaser();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isOpen) closeWidget(true);
  });

  messagesEl.addEventListener("click", (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;

    const actionBtn = target.closest("[data-action]");
    if (actionBtn) {
      handleAction(actionBtn.getAttribute("data-action"));
      return;
    }

    const addBtn = target.closest(".kz-add-btn");
    if (addBtn) {
      const id = addBtn.getAttribute("data-id");
      const card = addBtn.closest(".kz-product");
      const size = card?.querySelector(".kz-size-select")?.value || "L";
      if (!id) return;
      const added = store()?.addToCart?.(id, size);
      if (added) {
        addBtn.textContent = "تمت الإضافة ✓";
        addBtn.classList.add("is-added");
        addBtn.disabled = true;
        card?.classList.add("is-added");
        window.setTimeout(() => {
          addBtn.textContent = "أضف للسلة";
          addBtn.classList.remove("is-added");
          addBtn.disabled = false;
          card?.classList.remove("is-added");
        }, 1400);
      }
    }
  });

  window.setTimeout(maybeShowTeaser, 3200);
})();
