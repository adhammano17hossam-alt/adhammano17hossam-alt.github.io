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
  const TYPE_DEF = { hoodie: "الهودي", tee: "التيشيرت" };
  const COLOR_LABELS = {
    black: "الأسود", beige: "البيج", cream: "الكريمي", white: "الأبيض", light: "الفاتح",
    red: "الأحمر", blue: "الأزرق", green: "الأخضر", yellow: "الأصفر", pink: "الوردي",
    brown: "البني", gray: "الرمادي", purple: "البنفسجي", orange: "البرتقالي",
  };
  const STYLE_REASONS = {
    winter: "مناسب جداً للشتا والبرد",
    summer: "خفيف ومناسب للجو الحر",
    street: "ستريت ستايل وجرافيك قوي",
    clean: "ناعم وشيك وينفع للمناسبات",
    casual: "ينفع للخروجات واللبس اليومي",
  };
  const HINTS = {
    "beige-graphic-tee": {
      type: "tee", color: "beige",
      tags: ["street", "casual", "summer", "light", "graphic"],
      aliases: ["جرافيك", "الجرافيك", "بيج", "البيج", "جرافيتي", "graphic"],
      descAr: "تيشيرت بيج بجرافيك ستريت — قصة Boxy أوفرسايز وخامة قطن تقيل.",
    },
    "cream-baroque-tee": {
      type: "tee", color: "cream",
      tags: ["clean", "casual", "summer", "light", "classic"],
      aliases: ["باروك", "الباروك", "باروكي", "كريمي", "الكريمي", "baroque"],
      descAr: "تيشيرت كريمي بنقشة باروك ناعمة — قصة Boxy أوفرسايز وشكل شيك وهادي.",
    },
    "black-calligraphy-hoodie": {
      type: "hoodie", color: "black",
      tags: ["street", "winter", "heavy", "warm", "casual", "limited"],
      aliases: ["كاليجرافي", "الكاليجرافي", "كاليجرافى", "كوليجن", "بلاك", "calligraphy"],
      descAr: "هودي أسود بكاليجرافي — خامة فليس تقيلة وقصة Relaxed، قطعة Statement.",
    },
  };
  const DEFAULT_CHIPS = ["رشحلي لوك 🍒", "عندكم إيه؟", "الشحن بكام؟", "المقاسات إيه؟"];
  const SHARE_URL = "https://adhammano17hossam-alt.github.io/";
  const INPUT_PLACEHOLDER = "اسأل كريزة عن لوك أو مقاس أو شحن...";
  const TEXT_SIZE_KEY = "kreezz_bot_text_size_v1";
  const TEXT_SIZE_LABELS = ["عادي", "كبير", "أكبر"];

  // نسخة احتياطية للمنتجات لصفحات السياسات والتتبع (مفيش app.js هناك).
  // على المتجر المصدر الأساسي دايماً هو window.KreezzStore (Supabase/كروت index.html).
  const FALLBACK_PRODUCTS = [
    {
      id: "beige-graphic-tee", title: "Beige Graphic Boxy Tee", price: 550,
      img: "img/tee-beige.jpeg", note: "Heavyweight cotton · Oversized boxy fit", badge: "NEW",
      stock: 6, sizes: ["M", "L", "XL"],
    },
    {
      id: "cream-baroque-tee", title: "Cream Baroque Boxy Tee", price: 550,
      img: "img/tee-cream.jpeg", note: "Heavyweight cotton · Oversized boxy fit", badge: "",
      stock: 6, sizes: ["M", "L", "XL"],
    },
    {
      id: "black-calligraphy-hoodie", title: "Black Calligraphy Hoodie", price: 1000,
      img: "img/hoodie-black-calligraphy.jpeg", note: "Heavyweight fleece · Relaxed fit", badge: "LIMITED",
      stock: 10, sizes: ["M", "L", "XL"],
    },
  ];

  function pageKind() {
    const marker = String(document.body?.dataset?.kzPage || "").toLowerCase();
    if (marker === "policies" || marker === "track") return marker;
    return "store";
  }
  const PAGE = pageKind();
  const STANDALONE = PAGE !== "store" || !window.KreezzStore;
  let liveCatalog = null;

  async function loadStandaloneCatalog() {
    if (!STANDALONE) return;
    try {
      const api = await import("./supabase-client.js");
      const list = await api.dbFetchProducts({ activeOnly: true });
      if (Array.isArray(list) && list.length) liveCatalog = list;
    } catch {}
  }

  /* ------------------------------ Smart language helpers ------------------------------ */

  const AR_PREFIX = "(?:ب|لل|ل|و|ف)?(?:ال)?";
  const STYLE_AR = { winter: "الشتوي", summer: "الصيفي", street: "الستريت", clean: "الهادوي", casual: "الكاجوال" };
  const COLOR_WORDS = {
    black: ["اسود", "سوده", "سودا", "سوداء", "سود", "بلاك", "black"],
    beige: ["بيج", "بيجي", "بيجاوي", "beige", "sand", "رملي", "رمل"],
    cream: ["كريمي", "كريم", "اوف وايت", "اوفوايت", "offwhite", "off white", "ابيض", "بيضا", "بيضه", "بيضاء", "white", "cream", "creamy"],
    light: ["فاتح", "فاتحه", "لايت", "light"],
    red: ["احمر", "حمرا", "حمره", "حمراء", "حمر", "مارون", "ماروني", "نبيتي", "red"],
    blue: ["ازرق", "زرقا", "زرقاء", "زرق", "كحلي", "لبني", "blue", "navy"],
    green: ["اخضر", "خضرا", "خضراء", "خضر", "زيتي", "green", "olive"],
    yellow: ["اصفر", "صفرا", "صفراء", "صفر", "مسترده", "yellow", "mustard"],
    pink: ["وردي", "بمبي", "بينك", "روزي", "فوشيا", "pink"],
    brown: ["بني", "قهوي", "brown"],
    gray: ["رمادي", "رصاصي", "سيلفر", "فضي", "gray", "grey", "silver"],
    purple: ["بنفسجي", "موف", "purple"],
    orange: ["برتقالي", "orange"],
  };
  const SUPPORTED_COLORS = new Set(["black", "beige", "cream", "light"]);
  const TYPE_WORDS = {
    hoodie: ["هودي", "هوديز", "هوديات", "هوديه", "سويت", "سويتشيرت", "سويت شيرت", "سويتات", "جاكت", "جاكيت", "بلوفر", "كارديجان", "تراك", "تراكسوت", "hoodie", "hoodies", "hood", "sweatshirt", "jacket"],
    tee: ["تيشيرت", "تيشيرتات", "تيشرت", "تيشرتات", "تي شيرت", "تي شيرتات", "تشيرت", "تشيرتات", "فانله", "فنله", "توب", "قميص", "بولو", "tee", "tees", "t shirt", "tshirt", "t-shirt", "shirt", "top", "polo"],
  };
  const STYLE_WORDS = {
    winter: ["شتا", "شتاء", "شتي", "شتوي", "شتويه", "شتوية", "برد", "بارد", "بارده", "بردان", "بردانه", "برده", "ساقع", "ساقعه", "سقعه", "دفا", "دفي", "دفيان", "دفيانه", "دفايه", "سخن", "تقيل", "تقيله", "هيفي", "heavy", "winter", "warm", "thick"],
    summer: ["صيف", "صيفي", "صيفيه", "حر", "حراره", "حران", "حرانه", "شوب", "خفيف", "خفيفه", "لايت", "light", "summer", "بحر", "مصيف", "ساحل"],
    street: ["ستريت", "street", "شارع", "جرافيك", "جراف", "جرافيتي", "print", "جامد", "ملفت", "loud", "طبعات", "هيبستير", "تصوير", "فوتوسيشن", "فوتو", "photoshoot", "تريند", "streetwear"],
    clean: ["هادي", "هاديه", "بسيط", "بسيطه", "ناعم", "ناعمه", "كلاسيك", "كلاسيكي", "clean", "minimal", "ساده", "رايق", "رايكه", "شيك", "انيق", "انيقه", "smart", "مناسبه", "فرح", "خطوبه", "زفاف", "عيد", "حفله", "ديت", "عزومه", "عشاء", "سهره", "انترفيو", "مقابله", "رسمي", "فورمال", "wedding", "party", "date", "eid", "formal", "interview"],
    casual: ["خروجه", "خروج", "كاجوال", "يومي", "يوميه", "مشوار", "جامعه", "كليه", "شغل", "خارج", "casual", "everyday", "daily", "outing", "قهوه", "كافيه", "فسحه", "نزهه", "سفر", "رحله", "جيم", "رياضه", "تمرين", "مدرسه", "school", "gym", "sport", "travel", "trip", "office"],
  };
  const STYLE_PHRASES = {
    street: [/(^|\s)(?:هيب\s*هوب|hip\s*hop|high\s*street)(?=\s|$)/],
  };
  const PRODUCT_ALIASES = [
    { id: "black-calligraphy-hoodie", re: /(كاليجرافي|كاليجرافى|كالجرافي|كوليجن|كاليكرافي|كليجرافى|calligraphy)/, words: ["كاليجرافي", "كوليجن", "كاليكرافي"], type: "hoodie", color: "black", style: "street" },
    { id: "cream-baroque-tee", re: /(باروك|باروكي|بروك|الباروك|baroque)/, words: ["باروك", "باروكي", "بروك"], type: "tee", color: "cream", style: "clean" },
    { id: "beige-graphic-tee", re: /(جرافيك|جرافك|جرافيتي|الجرافيك|graphic)/, words: ["جرافيك", "جرافيتي"], type: "tee", color: "beige", style: "street" },
  ];

  const escapeReg = (v) => String(v).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  function wordsSource(words) {
    return words.slice().sort((a, b) => b.length - a.length)
      .map((w) => escapeReg(w).replace(/\\ /g, "\\s+")).join("|");
  }
  const AR_STRIP = /^(?:وال|بال|فال|كال|لل|ال|و|ف|ب|ل|ك)/;
  function baseToken(tok) {
    let t = String(tok || "");
    for (let i = 0; i < 3; i++) {
      const m = t.match(AR_STRIP);
      if (m && t.length - m[0].length >= 3) t = t.slice(m[0].length);
      else break;
    }
    return t;
  }
  function editDistance(a, b, maxDist) {
    const m = a.length;
    const n = b.length;
    if (Math.abs(m - n) > maxDist) return maxDist + 1;
    let prev = Array.from({ length: n + 1 }, (_, i) => i);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      let rowMin = i;
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        const val = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        cur[j] = val;
        if (val < rowMin) rowMin = val;
      }
      if (rowMin > maxDist) return maxDist + 1;
      prev = cur;
    }
    return prev[n];
  }
  function fuzzyWordsMatch(token, words, minLen = 4) {
    const tb = baseToken(token);
    if (tb.length < minLen) return false;
    for (const w of words) {
      if (w.includes(" ")) continue;
      const wb = baseToken(w);
      if (wb.length < minLen || wb[0] !== tb[0]) continue;
      if (wb === tb) return true;
      const max = wb.length >= 8 ? 2 : 1;
      if (editDistance(tb, wb, max) <= max) return true;
    }
    return false;
  }
  const BOUND_END = "(?=\\s|$|[،,.!؟?])";
  const COLOR_RES = Object.fromEntries(Object.entries(COLOR_WORDS).map(([key, words]) => {
    const src = wordsSource(words);
    return [key, { re: new RegExp(`(^|\\s)${AR_PREFIX}(?:${src})${BOUND_END}`, "i"), exact: new RegExp(`^${AR_PREFIX}(?:${src})$`, "i") }];
  }));
  const TYPE_RES = Object.fromEntries(Object.entries(TYPE_WORDS).map(([key, words]) => {
    const src = wordsSource(words);
    return [key, { re: new RegExp(`(^|\\s)${AR_PREFIX}(?:${src})${BOUND_END}`, "i"), exact: new RegExp(`^${AR_PREFIX}(?:${src})$`, "i") }];
  }));
  const STYLE_RES = Object.fromEntries(Object.entries(STYLE_WORDS).map(([key, words]) => {
    const src = wordsSource(words);
    return [key, { re: new RegExp(`(^|\\s)${AR_PREFIX}(?:${src})${BOUND_END}`, "i"), exact: new RegExp(`^${AR_PREFIX}(?:${src})$`, "i") }];
  }));

  function matchColorToken(word) {
    for (const [key, cfg] of Object.entries(COLOR_RES)) if (cfg.exact.test(word)) return key;
    for (const [key, words] of Object.entries(COLOR_WORDS)) if (fuzzyWordsMatch(word, words)) return key;
    return null;
  }
  function matchTypeToken(word) {
    for (const [key, cfg] of Object.entries(TYPE_RES)) if (cfg.exact.test(word)) return key;
    for (const [key, words] of Object.entries(TYPE_WORDS)) if (fuzzyWordsMatch(word, words)) return key;
    return null;
  }
  function matchStyleToken(word) {
    for (const [key, cfg] of Object.entries(STYLE_RES)) if (cfg.exact.test(word)) return key;
    for (const [key, words] of Object.entries(STYLE_WORDS)) if (fuzzyWordsMatch(word, words)) return key;
    return null;
  }
  function extractNegations(s) {
    const neg = { types: [], colors: [], styles: [] };
    const spans = [];
    const skip = new Set([
      "عايز", "عاوزه", "عاوز", "عاوزة", "حابب", "حابه", "بحب", "بفضل",
      "البس", "لبس", "اجيب", "اشتري", "اطلب", "لون", "حاجه", "قطعه",
      "ستايل", "من", "في", "اي", "ده", "دي", "دا", "الف", "و",
    ]);
    const negRe = /(?:^|\s)(?:مش|ما|مو|بلاش|بدون|من\s+غير)(?=\s|$)/g;
    let m;
    while ((m = negRe.exec(s))) {
      let pos = m.index + m[0].length;
      for (let k = 0; k < 4; k++) {
        const rest = s.slice(pos);
        const wm = rest.match(/^\s*([\u0621-\u064Aa-z]+)/);
        if (!wm) break;
        const word = wm[1];
        const start = pos + wm[0].length - word.length;
        const after = pos + wm[0].length;
        if (skip.has(word)) { pos = after; continue; }
        const c = matchColorToken(word);
        const ty = matchTypeToken(word);
        const st = matchStyleToken(word);
        if (!c && !ty && !st) break;
        if (c && !neg.colors.includes(c)) neg.colors.push(c);
        if (ty && !neg.types.includes(ty)) neg.types.push(ty);
        if (st && !neg.styles.includes(st)) neg.styles.push(st);
        spans.push([start, after]);
        break;
      }
      if (pos > negRe.lastIndex) negRe.lastIndex = pos;
    }
    let sp = s;
    for (let i = spans.length - 1; i >= 0; i--) {
      sp = sp.slice(0, spans[i][0]) + " " + sp.slice(spans[i][1]);
    }
    return { neg, sp: sp.replace(/\s+/g, " ").trim() };
  }
  function parseBody(s) {
    const hMeter = s.match(/(?:طولي|الطول|height)\s*(?:حوالي|تقريبا)?\s*([12])[.,](\d{1,2})(?!\d)/);
    const hM = s.match(/(?:طولي|الطول|height)\s*(?:حوالي|تقريبا)?\s*(\d{2,3})(?!\d)/) || s.match(/(\d{2,3})\s*(?:سم|cm)(?!\w)/);
    const wM = s.match(/(?:وزني|الوزن|weight)\s*(?:حوالي|تقريبا)?\s*(\d{2,3})(?!\d)/) || s.match(/(\d{2,3})\s*(?:كيلو|كجم|كيلوجرام|kg)/);
    const h = hMeter
      ? Number(hMeter[1]) * 100 + Number(hMeter[2].padEnd(2, "0"))
      : (hM ? Number(hM[1]) : null);
    const w = wM ? Number(wM[1]) : null;
    const height = h && h >= 140 && h <= 215 ? h : null;
    const weight = w && w >= 40 && w <= 180 ? w : null;
    if (!height && !weight) return null;
    return { height, weight };
  }
  function sizeFromBody(body) {
    if (!body) return null;
    const h = Number(body.height) || 0;
    const w = Number(body.weight) || 0;
    if (!h && !w) return null;
    if ((h && h >= 183) || (w && w >= 92)) return "XL";
    if ((h && h >= 172) || (w && w >= 76)) return "L";
    return "M";
  }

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

  /* ------------------------------ WhatsApp + order helpers ------------------------------ */

  const WA_NUMBER = "201276163965";
  function waLink(message) {
    const text = String(message || "أهلًا KREEZZ 🍒 عندي استفسار").trim();
    return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(text)}`;
  }
  function maskPhones(value) {
    return String(value || "").replace(/(^|[^\d])((?:\+?20|0020|0)?1[0125]\d{8})(?!\d)/g, "$1•••••••••");
  }
  function extractOrderId(text) {
    const upper = norm(text).toUpperCase();
    const m = upper.match(/(?:^|[^A-Z0-9])KZ[-\s]?([A-Z0-9]{3,12})((?:[-\s][A-Z0-9]{2,16})*)/);
    if (!m) return null;
    const parts = [m[1]];
    const extras = (m[2] || "").trim().split(/[-\s]+/).filter(Boolean);
    for (const token of extras) {
      if (/^01[0125]\d{8}$/.test(token)) break;
      parts.push(token);
      if (parts.length >= 3) break;
    }
    const id = `KZ-${parts.join("-")}`.toUpperCase();
    return id.length >= 6 ? id : null;
  }
  function extractPhone(text) {
    const s = norm(text);
    const m = s.match(/(^|[^\d])((?:\+?20|0020|0)?1[0125](?:[\s\-().]?\d){8})(?!\d)/);
    if (!m) return null;
    let digits = m[2].replace(/\D/g, "");
    if (digits.startsWith("0020")) digits = `0${digits.slice(4)}`;
    else if (digits.startsWith("20") && digits.length === 12) digits = `0${digits.slice(2)}`;
    else if (digits.startsWith("1") && digits.length === 10) digits = `0${digits}`;
    return /^01[0125]\d{8}$/.test(digits) ? digits : null;
  }
  function digitsTail(phone) {
    return String(phone || "").replace(/\D/g, "").slice(-10);
  }
  function findLocalOrder(orderId, phone) {
    try {
      const list = JSON.parse(localStorage.getItem("kreezz_orders") || "[]");
      if (!Array.isArray(list)) return null;
      const wanted = String(orderId || "").toUpperCase();
      const tail = digitsTail(phone);
      return list.find((o) => o && String(o.id || "").toUpperCase() === wanted && digitsTail(o.customerPhone) === tail) || null;
    } catch { return null; }
  }
  function withTimeout(promise, ms) {
    return Promise.race([
      promise,
      new Promise((_, reject) => window.setTimeout(() => reject(new Error("timeout")), ms)),
    ]);
  }

  /* ------------------------------ Products & state ------------------------------ */

  function enrich(raw) {
    const hint = HINTS[raw.id] || {};
    const text = `${raw.id} ${raw.title} ${raw.note || ""}`.toLowerCase();
    let type = hint.type || (/hood|هودي|سويت/.test(text) ? "hoodie" : /tee|t-shirt|تيشيرت/.test(text) ? "tee" : "piece");
    let color = hint.color || (
      /black|اسود|سودا/.test(text) ? "black" :
      /beige|بيج/.test(text) ? "beige" :
      /cream|off.?white|white|كريمي|ابيض/.test(text) ? "cream" :
      /red|احمر|مارون|نبيتي/.test(text) ? "red" :
      /green|اخضر|زيتي/.test(text) ? "green" :
      /yellow|اصفر|مسترده/.test(text) ? "yellow" :
      /pink|وردي|بمبي|فوشيا/.test(text) ? "pink" :
      /blue|ازرق|كحلي|لبني|navy/.test(text) ? "blue" :
      /brown|بني|قهوي/.test(text) ? "brown" :
      /gray|grey|رمادي|رصاصي|سيلفر/.test(text) ? "gray" :
      /purple|بنفسجي|موف/.test(text) ? "purple" :
      /orange|برتقالي/.test(text) ? "orange" : ""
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
    if (api && typeof api.getProducts === "function") {
      try { list = api.getProducts() || []; } catch { list = []; }
    } else if (STANDALONE) {
      const source = liveCatalog && liveCatalog.length ? liveCatalog : FALLBACK_PRODUCTS;
      list = source.map((p) => ({ ...p, sizes: [...(p.sizes || ["M", "L", "XL"])] }));
    }
    return list.map(enrich);
  }

  function matchesColor(prod, color) {
    if (color === "light") return prod.color === "cream" || prod.color === "beige";
    return prod.color === color;
  }

  const state = {
    type: null, color: null, styles: [], budget: null, budgetMin: null,
    cheap: false, premium: false, combo: false, productId: null,
    size: null, sizeUnsupported: null, unsupportedColor: null, occasion: null,
    negTypes: [], negColors: [], negStyles: [],
    exclude: new Set(), lastIds: [],
  };

  let tracking = { orderId: null, phone: null, awaiting: false };
  const CHAT_KEY = "kreezz_bot_chat_v1";
  const MAX_CHAT_LOG = 40;
  let chatLog = [];
  let currentChips = [];
  let replaying = false;

  function resetState() {
    state.type = null;
    state.color = null;
    state.styles = [];
    state.budget = null;
    state.budgetMin = null;
    state.cheap = false;
    state.premium = false;
    state.combo = false;
    state.productId = null;
    state.size = null;
    state.sizeUnsupported = null;
    state.unsupportedColor = null;
    state.occasion = null;
    state.negTypes = [];
    state.negColors = [];
    state.negStyles = [];
    state.exclude.clear();
    state.lastIds = [];
    tracking = { orderId: null, phone: null, awaiting: false };
  }

  /* ------------------------------ Chat persistence ------------------------------ */

  function stateSnapshot() {
    return {
      type: state.type, color: state.color,
      styles: state.styles.slice(),
      budget: state.budget, budgetMin: state.budgetMin,
      cheap: state.cheap, premium: state.premium, combo: state.combo,
      productId: state.productId, size: state.size,
      sizeUnsupported: state.sizeUnsupported, unsupportedColor: state.unsupportedColor,
      occasion: state.occasion,
      negTypes: state.negTypes.slice(), negColors: state.negColors.slice(), negStyles: state.negStyles.slice(),
      exclude: Array.from(state.exclude), lastIds: state.lastIds.slice(),
    };
  }

  function applyStateSnapshot(raw) {
    if (!raw || typeof raw !== "object") return;
    const strOrNull = (v) => (typeof v === "string" && v ? v : null);
    const strArr = (v, max = 20) => (Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, max) : []);
    const numOrNull = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
    state.type = strOrNull(raw.type);
    state.color = strOrNull(raw.color);
    state.styles = strArr(raw.styles, 10);
    state.budget = numOrNull(raw.budget);
    state.budgetMin = numOrNull(raw.budgetMin);
    state.cheap = raw.cheap === true;
    state.premium = raw.premium === true;
    state.combo = raw.combo === true;
    state.productId = strOrNull(raw.productId);
    state.size = strOrNull(raw.size);
    state.sizeUnsupported = strOrNull(raw.sizeUnsupported);
    state.unsupportedColor = strOrNull(raw.unsupportedColor);
    state.occasion = strOrNull(raw.occasion);
    state.negTypes = strArr(raw.negTypes, 4);
    state.negColors = strArr(raw.negColors, 10);
    state.negStyles = strArr(raw.negStyles, 6);
    state.exclude.clear();
    strArr(raw.exclude, 20).forEach((id) => state.exclude.add(id));
    state.lastIds = strArr(raw.lastIds, 6);
  }

  function cleanMessageForSave(msg) {
    if (!msg || typeof msg !== "object") return null;
    const role = msg.role === "user" ? "user" : "bot";
    const raw = String(msg.text || "").slice(0, 3000);
    const out = { role, text: role === "user" ? maskPhones(raw) : raw };
    if (Array.isArray(msg.productIds)) {
      const ids = msg.productIds.filter((x) => typeof x === "string").slice(0, 6);
      if (ids.length) out.productIds = ids;
    }
    if (Array.isArray(msg.actions)) {
      const actions = msg.actions
        .filter((a) => a && typeof a === "object" && a.label)
        .slice(0, 5)
        .map((a) => ({
          label: String(a.label).slice(0, 60),
          ...(typeof a.href === "string" ? { href: a.href.slice(0, 2000) } : {}),
          ...(typeof a.action === "string" ? { action: a.action.slice(0, 40) } : {}),
        }))
        .filter((a) => a.href || a.action);
      if (actions.length) out.actions = actions;
    }
    return out;
  }

  function saveChat() {
    try {
      const messages = chatLog.slice(-MAX_CHAT_LOG).map(cleanMessageForSave).filter(Boolean);
      window.localStorage.setItem(CHAT_KEY, JSON.stringify({
        v: 1,
        messages,
        chips: currentChips.filter((c) => typeof c === "string").slice(0, 6),
        state: stateSnapshot(),
      }));
    } catch {}
  }

  function loadChat() {
    try {
      const raw = window.localStorage.getItem(CHAT_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (!data || data.v !== 1) return;
      chatLog = Array.isArray(data.messages)
        ? data.messages.map(cleanMessageForSave).filter(Boolean).slice(-MAX_CHAT_LOG)
        : [];
      currentChips = Array.isArray(data.chips)
        ? data.chips.filter((c) => typeof c === "string").slice(0, 6)
        : [];
      applyStateSnapshot(data.state);
    } catch {
      chatLog = [];
      currentChips = [];
    }
  }

  /* ------------------------------ Intent parsing ------------------------------ */

  function parseSize(s) {
    if (/(اكسترا\s*لارج|اكس\s*اكس\s*لارج|xxl|2xl)/.test(s)) return "XXL";
    if (/3xl/.test(s)) return "3XL";
    if (/(?:^|\s)xl(?=\s|$|[,،.!؟?])/.test(s) || /اكس\s*لارج/.test(s)) return "XL";
    if (/لارج|large|(?:^|\s)l(?=\s|$|[,،.!؟?])/.test(s)) return "L";
    if (/ميديام|ميديم|ميديوم|medium|(?:^|\s)m(?=\s|$|[,،.!؟?])/.test(s)) return "M";
    if (/سمول|small|(?:^|\s)s(?=\s|$|[,،.!؟?])/.test(s)) return "S";
    const m = s.match(/(?:^|\s)(xxl|xl|m|l|s)(?=\s|$|[,،.!؟?])/);
    return m ? m[1].toUpperCase() : null;
  }

  const GOV_MAP = {
    "قاهره": "القاهرة", "جيزه": "الجيزة", "اسكندريه": "الإسكندرية", "دقهليه": "الدقهلية",
    "بحيره": "البحيرة", "فيوم": "الفيوم", "غربيه": "الغربية", "اسماعيليه": "الإسماعيلية",
    "منوفيه": "المنوفية", "منيا": "المنيا", "قليوبيه": "القليوبية", "سويس": "السويس",
    "اسوان": "أسوان", "اسيوط": "أسيوط", "بني سويف": "بني سويف", "بورسعيد": "بورسعيد",
    "دمياط": "دمياط", "شرقيه": "الشرقية", "كفر الشيخ": "كفر الشيخ", "مطروح": "مطروح",
    "اقصر": "الأقصر", "قنا": "قنا", "سوهاج": "سوهاج", "بحر الاحمر": "البحر الأحمر",
    "وادي الجديد": "الوادي الجديد", "جنوب سينا": "جنوب سيناء", "شمال سينا": "شمال سيناء",
  };
  const GOV_NEAR = new Set(["القاهرة", "الجيزة"]);
  const CITY_ALIASES = {
    "الشيخ زايد": "الجيزة", "6 اكتوبر": "الجيزة", "اكتوبر": "الجيزة", "مدينه نصر": "القاهرة",
    "المعادي": "القاهرة", "مصر الجديده": "القاهرة", "حلوان": "القاهرة", "شبرا": "القاهرة",
    "المهندسين": "الجيزة", "فيصل": "الجيزة", "سموحه": "الإسكندرية", "المنصوره": "الدقهلية",
    "طنطا": "الغربية", "المحله": "الغربية", "الزقازيق": "الشرقية", "دمنهور": "البحيرة",
    "بنها": "القليوبية", "الغردقه": "البحر الأحمر", "شرم الشيخ": "جنوب سيناء",
    "دهب": "جنوب سيناء", "مرسي مطروح": "مطروح", "مدينه السادات": "المنوفية",
  };
  const OCCASION_LABELS = {
    formal: "الأفراح والمناسبات", eid: "العيد", photo: "جلسات التصوير", travel: "السفر",
    gym: "الجيم والرياضة", uni: "الجامعة والمدرسة", work: "الشغل", hangout: "الخروجات",
  };
  const OCCASION_STYLES = {
    formal: ["clean"], eid: ["clean"], photo: ["street"], travel: ["casual", "summer"],
    gym: ["casual"], uni: ["casual"], work: ["clean", "casual"], hangout: ["casual"],
  };
  const OCCASION_REASONS = {
    formal: "مناسب جداً للأفراح والمناسبات",
    eid: "مناسب جداً للعيد",
    photo: "مناسب جداً لجلسات التصوير",
    travel: "مناسب جداً للسفر",
    gym: "مناسب جداً للجيم والرياضة",
    uni: "مناسب جداً للجامعة والمدرسة",
    work: "مناسب جداً للشغل",
    hangout: "مناسب جداً للخروجات",
  };

  // Remove governorate/city phrases before color/type/style token matching,
  // so "بني سويف" is a place (not brown) and "لبني سويف" is not light blue.
  const GEO_KEYS = [...Object.keys(GOV_MAP), ...Object.keys(CITY_ALIASES)].sort((a, b) => b.length - a.length);
  function stripGeo(text) {
    let out = text;
    for (const key of GEO_KEYS) {
      out = out.replace(new RegExp(`${AR_PREFIX}${escapeReg(key)}(?=\\s|$|[،,.!؟?])`, "g"), " ");
    }
    return out.replace(/\s+/g, " ").trim();
  }

  function parseIntent(rawText) {
    const s = norm(rawText);
    const negInfo = extractNegations(s);
    const ps = negInfo.sp;
    const geoFree = stripGeo(ps);
    const toks = geoFree.split(/\s+/)
      .map((t) => t.replace(/^[،,.!؟?]+|[،,.!؟?]+$/g, ""))
      .filter(Boolean);
    const baseToks = toks.map(baseToken);
    const baseJoined = " " + baseToks.join(" ") + " ";
    const occRe = (words) => new RegExp(`(?:^|\\s)${AR_PREFIX}(?:${words})(?=\\s|$|[،,.!؟?])`);
    const q = {
      s, type: null, types: [], color: null, colors: [], styles: [],
      budget: null, budgetMin: null,
      size: null, sizeUnsupported: null, sizeFromBody: false, body: null,
      unsupportedColor: null, unsupportedColors: [],
      combo: false, completeLook: false, single: false, cheap: false, premium: false,
      surprise: false, reset: false, exclude: false, clearBudget: false,
      add: false, greeting: false, thanks: false, wants: false,
      productId: null, productIds: [],
      neg: negInfo.neg,
      compare: false, why: false, priceAsk: false, colorsAsk: false,
      fabricAsk: false, sizeQuestion: false,
      track: false, returns: false, shipping: false, payment: false,
      contact: false, ordering: false, fabric: false, promo: false,
      identity: false, catalog: false, design: false,
      deliveryTime: false, gov: null, care: false, privacy: false,
      storeInfo: false, hours: false, gift: false, wholesale: false,
      restock: false, stockAsk: false, suit: false, cancelOrder: false,
      cartAsk: false, cartTotal: false, removeCart: false, cartClear: false,
      checkout: false, gender: false, occasion: null, ack: false,
      bye: false, apology: false, help: false, compliment: false, haggle: false,
      orderId: null, phone: null,
    };

    if (/(من\s+الاول|من\s+جديد|ابدا\s+من\s+جديد|ارجع\s+من\s+الاول|انسى|انسي|الغ\s+اللي\s+فات|الغي\s+الكلام|غير\s+رايي|reset|start\s+over)/.test(ps)) q.reset = true;

    const salaamOnly = /^(?:يا\s+)?(?:سلام|سلامو)(?:\s+(?:يا\s+كريزه|كريزه))?$/.test(ps);
    if (!salaamOnly && (/(السلام\s+عليكم|سلام\s+عليكم|سلامو\s+عليكم)/.test(ps) ||
      /(^|\s)(اهلا|اهلين|مرحبا|هاي|هالو|هلو|صباح\s+الخير|صباح\s+الفل|صباح\s+النور|مساء\s+الخير|مساء\s+الفل|مساء\s+النور|تحياتي|hello+|hi+|hey+|good\s+morning|good\s+evening|good\s+afternoon|ازيك|ازيكم|عامل\s+ايه|عامله\s+ايه|اخبارك|اخبارك\s+ايه|نورت|منور)(?=\s|$|[،,.!؟?!])/.test(ps))) q.greeting = true;
    q.bye = salaamOnly ||
      /^(?:يلا\s+)?(?:باي|مع\s+السلامه|يلا\s+سلام|يلا\s+باي|تصبح\s+علي\s+خير|تصبحي\s+علي\s+خير|goodbye|bye|see\s+you|good\s+night)(?:\s+(?:يا\s+كريزه|كريزه|شكرا|جميله|يا\s+جميله))*$/.test(ps) ||
      /(^|\s)(مع\s+السلامه|يلا\s+سلام|يلا\s+باي|تصبح\s+علي\s+خير|تصبحي\s+علي\s+خير|goodbye|see\s+you)(?=\s|$|[،,.!؟?!])/.test(ps);
    q.thanks = /(شكرا|شكرًا|تسلم|تسلمي|تسلم\s+ايدك|تسلميلي|ميرسي|مرسي|متشكر|متشكره|ممنون|ربنا\s+يكرمك|جزاك\s+الله|الله\s+يخليكي|thanks|thank\s+you|thx)(?=\s|$|[،,.!؟?!])/.test(ps);
    q.compliment = /^(?:جميل|جميله|حلو|حلوه|تحفه|روعه|برافو|عسل|جامد|جامده|توب|فخم|فخمه|نايس|نيس|nice|great|awesome|lovely|perfect|رائع|رائعه)(?:\s+(?:جدا|اوي|اووي|والله|بجد|يا\s+كريزه|كريزه))*$/.test(ps);
    q.apology = /(^|\s)(اسف|اسفه|اسفين|معلش|سوري|سورى|sorry|اعتذر|اعتذاري|غلطت|انا\s+غلطان|انا\s+غلطانه)(?=\s|$|[،,.!؟?!])/.test(ps);

    q.add = /(^|\s)(اضف|اضيف|ضيف|ضيفي|ضيفه|ضيفها|ضيفهم|ضيفو|ضيفوه|اضيفه|اضفه|اضفها|هاته|هاتيه|هاتها|هاتهم|هاتلي|اطلبه|اطلبها|اطلبهم|حطه|حطيه|حطها|حطهم|حطلي|خده|خديها|خدهم|زود|زوده|زوديها|زودهم|add)(?=\s|$|[،,.!؟?])/.test(ps) ||
      /(اضيفه\s+للسله|ضيفه\s+للسله|ضيفهم\s+للسله|add\s+to\s+cart|add\s+it)/.test(ps);
    q.surprise = /(فاجئني|فاجئيني|اي\s+حاجه|مش\s+فارقه|مش\s+فارق|اختار\s+انتي|اختاري\s+انتي|اختاري|شوفي\s+انتي|جيبي\s+حاجه|هات\s+حاجه|انتي\s+اختاري|surprise|random|anything)/.test(ps);
    q.clearBudget = /(مش\s+مهم\s+السعر|مش\s+مهم\s+الفلوس|مش\s+مهم\s+الميزانيه|مهما\s+كان|اي\s+سعر|ignore\s+budget|شوف\s+الطقم|الطقم\s+كامل|خليه\s+كامل)/.test(ps);
    q.restock = /(هيرجع\s+تاني|هيجي\s+تاني|هيتوفر\s+تاني|هيتوفر\s+امتي|هتنزلوا\s+تاني|هتعملوا\s+دروب|دروب\s+جديد|ريستوك|restock|يرجع\s+تاني|ينزل\s+تاني|هينزل\s+تاني|هيجي\s+تاني|مش\s+موجود\s+هيجي|في\s+حاجه\s+هتنزل|ميعاد\s+الدروب|هتغيروا\s+الدروب|دروب\s+تاني|نفسي\s+في\s+حاجه\s+نفدت|امتي\s+هيتوفر|امتي\s+هيرجع|امتي\s+هيجي)/.test(ps);
    q.exclude = /(حاجه\s+تانيه|حاجه\s+تاني|حاجه\s+اخري|حاجه\s+غيره|غير\s+ده|غير\s+دي|غير\s+دا|مش\s+ده|مش\s+دي|مش\s+دا|مش\s+عاجبني|مش\s+عاجباني|مش\s+عاجبنيش|مش\s+حلو|وحش|مش\s+حابب\s+ده|بديل|بديله|غيره|غيرها|تاني|تانيه|تانية|next|another|other|different|something\s+else)/.test(ps);
    if (q.restock) q.exclude = false;
    q.single = /(قطعه\s+واحده|قطعه\s+واحدة|قطعه\s+بس|قطعة\s+واحدة|قطعة\s+بس|حاجه\s+واحده|حاجة\s+واحدة|مش\s+لوك|بلاش\s+لوك|هودي\s+بس|تيشيرت\s+بس|تيشرت\s+بس|one\s+piece|single\s+item|بس\s+قطعه|قطعه\s+فقط)/.test(s);
    const notExpensive = /(مش\s+غالي|ميكونش\s+غالي|مش\s+غاليه|ميكونش\s+غاليه|مش\s+عاليه|بسعر\s+معقول|سعر\s+معقول)/.test(ps);
    const notCheap = /(مش\s+رخيص|مش\s+رخيصه|ميكونش\s+رخيص|ميكونش\s+اوفر|مش\s+اوفر)/.test(ps);
    q.cheap = (/(ارخص|رخيص|رخيصه|علي\s+قدي|علي\s+القد|علي\s+قد\s+الايد|علي\s+اد\s+الايد|قليل|cheap|cheaper|economical|اوفر|ميزانيه\s+محدوده|ميزانيتي\s+محدوده)/.test(ps) && !notCheap) || notExpensive;
    q.premium = (/(اغلي|اغلى|فخمه|افخم|فخامه|بريميوم|premium|luxury|statement|لوك\s+فخم|حاجه\s+غاليه|حاجه\s+غالية|غالي|غاليه|غالى|عايز\s+فخم)/.test(ps) || notCheap) && !notExpensive;
    q.compare = /(الفرق|فرق\s+بين|فرق\s+ايه|ايه\s+الفرق|قارن|مقارنه|مقارنة|compare|difference|ايه\s+الاحسن|ايه\s+احسن|ايه\s+الافضل|ايه\s+افضل|مين\s+احسن|مين\s+الاحسن|مين\s+افضل|مين\s+الافضل|احسن\s+ايه|افضل\s+ايه)/.test(ps);
    q.why = /(^|\s)ليه(?=\s|$|[،.!؟?])|ازاي\s+اخترت|سبب\s+الاختيار|(^|\s)why(?=\s|$|[,.!?])|(^|\s)ليه\s+(ده|دي)(?=\s|$|[،.!؟?])|لماذا|اشرحلي|اشرحيلي/.test(ps);
    q.priceAsk = /(?:^|\s)(?:بكام|بكم|السعر|سعره|سعرها|الاسعار|اسعار|price|cost|تمن|الثمن)(?=\s|$|[،,.!؟?])/.test(ps) ||
      /(كام\s+سعر|سعره\s+كام|سعرها\s+كام|السعر\s+كام|how\s+much|بكام\s+ده|بكام\s+دي|بكام\s+ده|بكام\s+دي)/.test(ps);
    q.colorsAsk = /(?:^|\s)(?:الالوان|الوان|colors)(?=\s|$|[،,.!؟?])/.test(ps) ||
      /(ايه\s+الالوان|ايه\s+الوان|الوان\s+متاحه|الوان\s+القطع|لون\s+متاح|اللون\s+المتاح|what\s+colors|الوانكم)/.test(ps);
    q.wants = /(^|\s)(عايز|عاوزه|عاوز|عاوزة|نفسي|حابب|حابه|محتاج|محتاجه|محتاجين|ابغي|نحب|اريد|want|need)(?=\s|$|[،,.!؟?])/.test(ps);
    q.help = /(^|\s)(ساعدني|ساعدوني|ساعديني|محتاج\s+مساعده|محتاجه\s+مساعده|help|مش\s+عارف|مش\s+عارفه|محتار|محتاره|انصحني|انصحيني|شور\s+عليا|شوري|دلني|دليني|اقترح|اقترحي|اقترحلي|اقترحيلي|رشحلي|رشحيلي|رشح|اقولي|قوليلي|قولي\s+لي|ممكن\s+تساعديني|ممكن\s+تساعدني|شوفلي|شوف\s+لي)(?=\s|$|[،,.!؟?])/.test(ps);

    // Budget
    const rangeM = ps.match(/(?:من|بين|في\s+حدود|حدود|ميزانيه|ميزانيتي)\s*(?:حوالي|تقريبا)?\s*(\d{3,5})\s*(?:ل|الي|الى|و|[-–])\s*(\d{3,5})/) ||
      ps.match(/(?:^|\s)(\d{3,5})\s*(?:ل|الي|الى|[-–])\s*(\d{3,5})(?=\s|$|[،,.!؟?])/);
    if (rangeM) {
      const a = Number(rangeM[1]);
      const b = Number(rangeM[2]);
      if (a >= 200 && b <= 50000 && a < b) { q.budget = b; q.budgetMin = a; }
    }
    if (!q.budget) {
      const kM = ps.match(/(?:^|\s)(?:ب|في|حوالي|تحت|لحد|اقل\s+من)?\s*(\d+(?:[.,]\d+)?)?\s*(?:الف|k)(?=\s|$|[,،.!؟?])/);
      if (kM) {
        const n = Math.round((kM[1] ? Number(kM[1].replace(",", ".")) : 1) * 1000);
        if (n >= 250 && n <= 50000) q.budget = n;
      }
    }
    if (!q.budget) {
      if (/(?:^|\s)(?:ب|في|حوالي|تحت|لحد|اقل\s+من)?\s*(?:الفين|الفان)(?=\s|$|[،,.!؟?])/.test(ps)) q.budget = 2000;
      else if (/(?:تلاته|تلات|ثلاثه|ثلاث)\s*الاف/.test(ps)) q.budget = 3000;
      else if (/(?:اربعه|اربع)\s*الاف/.test(ps)) q.budget = 4000;
      else if (/(?:خمسه|خمس)\s*الاف/.test(ps)) q.budget = 5000;
      else if (/(?:سته|ست)\s*الاف/.test(ps)) q.budget = 6000;
      else if (/(?:عشره|عشر)\s*الاف/.test(ps)) q.budget = 10000;
    }
    if (!q.budget) {
      const kw = ps.match(/(?:ميزانيه|ميزانيتي|في\s+حدود|بحدود|حدود|لحدود|لحد|تحت|اقل\s+من|اقل|معايا|مش\s+اكتر\s+من|بحد\s+اقصي|budget|under|max|ب)\s*(?:حوالي|تقريبا)?\s*(\d{3,5})/);
      if (kw) {
        const n = Number(kw[1]);
        if (n >= 100 && n <= 50000 && !(n >= 2023 && n <= 2027)) q.budget = n;
      }
    }
    if (!q.budget) {
      const cur = ps.match(/(\d{3,5})\s*(?:جنيه|ج|egp|le|pounds?)/);
      if (cur) {
        const n = Number(cur[1]);
        if (n >= 100 && n <= 50000 && !(n >= 2023 && n <= 2027)) q.budget = n;
      }
    }
    if (!q.budget && !q.budgetMin) {
      const any = ps.match(/(?:^|\s)(\d{3,5})(?=\s|$|[,،.!؟?])/);
      if (any) {
        const n = Number(any[1]);
        if (n >= 250 && n <= 5000 && !(n >= 2023 && n <= 2027)) q.budget = n;
      }
    }

    // Size
    let size = parseSize(s);
    if (!size && /(?:مقاس\s*(?:اكبر|كبير\s*اوي)|اكبر\s*مقاس)/.test(s)) size = "XL";
    if (!size && /(?:مقاس\s*اصغر|اصغر\s*مقاس)/.test(s)) size = "M";
    if (!size) {
      const wordSize = s.match(/(?:مقاسي?|مقاس|فيه|عندكم|عايز|عاوزه|محتاج|نفسي|ينفع|يلبس|لبسي|القطعه|التيشيرت|الهودي|قطعه)\s*(?:مقاس\s*)?(صغير|وسط|متوسط|كبير)(?=\s|$|[،,.!؟?])/);
      if (wordSize) size = wordSize[1] === "صغير" ? "S" : wordSize[1] === "كبير" ? "L" : "M";
    }
    if (size) {
      if (["M", "L", "XL"].includes(size)) q.size = size;
      else q.sizeUnsupported = size;
    }
    q.body = parseBody(ps);
    if (!q.size && !q.sizeUnsupported && q.body) {
      const inferred = sizeFromBody(q.body);
      if (inferred) { q.size = inferred; q.sizeFromBody = true; }
    }

    // Type / color / style (prefix-aware + typo-tolerant fuzzy tokens + understands "مش/بلاش/بدون ...")
    for (const [key, cfg] of Object.entries(TYPE_RES)) if (cfg.re.test(geoFree)) q.types.push(key);
    for (const tok of toks) {
      const k = matchTypeToken(tok);
      if (k && !q.types.includes(k)) q.types.push(k);
    }
    q.type = q.types[0] || null;

    for (const [key, cfg] of Object.entries(COLOR_RES)) if (cfg.re.test(geoFree)) q.colors.push(key);
    for (const tok of toks) {
      const k = matchColorToken(tok);
      if (k && !q.colors.includes(k)) q.colors.push(k);
    }
    q.color = q.colors.find((c) => SUPPORTED_COLORS.has(c)) || null;
    q.unsupportedColors = q.colors.filter((c) => !SUPPORTED_COLORS.has(c));
    if (!q.color && q.unsupportedColors.length) q.unsupportedColor = q.unsupportedColors[0];

    for (const [key, cfg] of Object.entries(STYLE_RES)) {
      const phraseHit = (STYLE_PHRASES[key] || []).some((re) => re.test(geoFree));
      if (cfg.re.test(geoFree) || phraseHit) q.styles.push(key);
    }
    for (const tok of toks) {
      if (tok === "هديه" || tok === "هدايا") continue; // gift, not "هادية"
      const k = matchStyleToken(tok);
      if (k && !q.styles.includes(k)) q.styles.push(k);
    }

    // Product-name aliases ("الكاليجرافي" / "الباروك" / "الجرافيك") + typo tolerance
    for (const a of PRODUCT_ALIASES) {
      if (a.re.test(geoFree) || toks.some((t) => fuzzyWordsMatch(t, a.words, 4))) q.productIds.push(a.id);
    }
    q.productId = q.productIds[0] || null;

    // Combo / look
    q.combo = /(^|\s)(طقم|لوك|تنسيق|نسقلي|نسق|كامل|اتنين|قطعتين|اوتفيت|outfit|look|set|combo)(\s|$)/.test(ps) ||
      /(لوك كامل|لوك تاني|لوك تانية|لوك تانى|اعمل لوك|كمّل لوك)/.test(ps) ||
      (q.types.length >= 2 && !q.single);
    q.completeLook = /(?:^|\s)(?:كمل|كملي|اكمل|اكملي)\s+(?:لي\s+)?(?:ال)?لوك(?=\s|$|[،,.!؟?])/.test(ps) ||
      /(?:ال)?لوك\s+ناقص/.test(ps) ||
      /(?:^|\s)(?:كمل|كملي)\s+(?:ال)?(?:اوتفت|طقم|ستايل)(?=\s|$|[،,.!؟?])/.test(ps);
    if (q.completeLook) q.combo = false;

    if (!q.compare && (q.types.length >= 2 || q.productIds.length >= 2) &&
      /(^|\s)(ولا|ام|او|vs)(\s|$)/.test(ps)) q.compare = true;

    // Policy-ish intents
    q.track = /(تتبع|تراك|track|order status|فين اوردر|فين الاوردر|فين طلبي|طلبي فين|فين الطلب|الطلب فين|فين شحنتي|وصل فين|وصل ولا لسه|حاله الاوردر|حاله اوردر|حاله الطلب|الشحنه فين|شحنتي|رقم الاوردر|رقم الطلب|اوردرى|اوردرى فين|طلبي|تتبع الطلب|track order)/.test(ps);
    q.returns = /(استرجاع|استبدال|استبدل|ابدلها|ابدله|تبديل|ارجاع|ترجيع|ريفاند|return|exchange|refund)/.test(ps) ||
      /(?:ارجع|ترجع|هترجع)\s+(?:ال)?(?:قطعه|طلب|اوردر|منتج|حاجه)/.test(ps) ||
      /(رجع|رجعلي|ترجع|هترجع|استرجع|استرداد|refund).*(فلوس|مبلغ|قيمه)|(فلوسي|مبلغي|قيمه\s+الطلب).*(رجع|ترجع|هترجع|رجعت|استرجع|استرداد)|(?:عايز|عاوز|عاوزه|هات|رجعولي|رجعولى)\s+فلوسي/.test(ps);
    q.shipping = /(شحن|توصيل|شيبينج|delivery|shipping|رسوم|بيوصل|بتوصلوا|بتوصلو|محافظات|كل مصر|جميع المحافظات)/.test(ps) ||
      (/(اسكندريه|القاهره|الجيزه)/.test(ps) && /(بتوصلوا|بتوصلو|توصلوا|الشحن|توصيل|رسوم|كام|ازاي)/.test(ps));
    q.payment = /(دفع|فودافون|محفظه|انستاباي|instapay|كاش|cod|فيزا|ماستركارد|كارت|كارد|كروت|بطاقه|بطاقات|credit|debit|card|تحويل|ادفع|payment|wallet|vodafone)/.test(ps);
    q.contact = /(تواصل|واتساب|whatsapp|انستجرام|instagram|تيك توك|tiktok|contact|رقمكم|رقم المتجر)/.test(ps);
    q.ordering = /(ازاي اطلب|اعمل اوردر|اعمل طلب|اطلب اوردر|اطلب ازاي|طريقه الطلب|خطوات الطلب|how to order|order steps|ازاي اعمل طلب|ازاي اشتري|طريقه الشراء|ازاي بطلب)/.test(ps);
    q.sizeQuestion =
      /(المقاسات|مقاسات|جدول المقاسات|مقاس ايه|المقاس كام|مقاس كام|مقاس\s+(?:s|m|l|xl|xxl)\s+(?:كام|ايه|قد\s*ايه)|اعرف\s+مقاسي|مقاسي\s+(?:ايه|كام|قد\s*ايه)|اختار\s+مقاس|انسب\s+مقاس|المقاس\s+المناسب|مقاس\s+مناسب|الفيت|فيت|size guide)/.test(ps) ||
      (/(^|\s)مقاس/.test(ps) && /(قد\s*ايه|قد\s*اي|يساوي|سم|ايه\s+المقاس|المقاس\s+ايه|مقاس\s+ايه)/.test(ps));
    q.fabric = /(خامه|قطن|جوده|فليس|fleece|cotton|quality|خامات|الخامه)/.test(ps);
    q.fabricAsk = q.fabric && !/(^|\s)(عايز|عاوزه|عاوز|عاوزة|حابب|حابه|نفسي|رشحلي|رشحيلي|اقترح|اقترحي)(?=\s|$|[،,.!؟?])/.test(ps);
    q.promo = /(^|\s)(خصم|خصومات|كوبون|كوبونات|عروض|تخفيض|تخفيضات|offer|offers|discount|discounts|coupon|coupons|promo|promotion)(?=\s|$|[،,.!؟?])/.test(ps) ||
      (/(^|\s)عرض(?=\s|$|[،,.!؟?])/.test(ps) && !/عرض\s+كل\s+القطع/.test(ps) && !/اعرض/.test(ps));
    q.identity = /(مين انت|مين انتي|اسمك|انت مين|انتي مين|بوت|bot|ذكاء|who are you|what are you)/.test(ps);
    q.catalog = /(عندكم ايه|عندكو ايه|المنتجات|الكولكشن|الدروب|ايه الجديد|الجديد|القطع المتاحه|المتاح|المتوفر|الموجود|كل القطع|اعرض القطع|كل حاجه|كل حاجة|show all|all products|catalog|collection|products|فيه ايه)/.test(ps);
    q.design = /(ديزاين|تصميم|اشكال|شكل|ستايل|موضه|فاشون|ترند|شياكه|جديد|جديده|جديدة|new\s+arrivals|design|fashion)/.test(ps);

    /* ---------- Expanded understanding: fuzzy intents, policies, availability, cart, small talk ---------- */
    const fuzzy = (words) => toks.some((t) => fuzzyWordsMatch(t, words, 3));
    if (!q.shipping && fuzzy(["شحن", "توصيل", "شيبينج"])) q.shipping = true;
    if (!q.returns && fuzzy(["استرجاع", "استبدال", "ارجاع", "ترجيع", "ريفاند"])) q.returns = true;
    if (!q.payment && fuzzy(["دفع", "فودافون", "انستاباي", "محفظه"])) q.payment = true;
    if (!q.contact && fuzzy(["واتساب", "انستجرام"])) q.contact = true;
    if (!q.sizeQuestion && toks.some((t) => fuzzyWordsMatch(t, ["المقاسات", "مقاسات"], 4))) q.sizeQuestion = true;
    if (!q.fabric && toks.some((t) => fuzzyWordsMatch(t, ["خامه", "قطن", "جوده"], 4))) q.fabric = true;
    q.fabricAsk = q.fabric && !/(^|\s)(عايز|عاوزه|عاوز|عاوزة|حابب|حابه|نفسي|رشحلي|رشحيلي|اقترح|اقترحي)(?=\s|$|[،,.!؟?])/.test(ps);

    // Delivery timing + governorate
    for (const key of Object.keys(GOV_MAP)) {
      if (new RegExp(`${AR_PREFIX}${escapeReg(key)}(?=\\s|$|[،,.!؟?])`).test(ps)) { q.gov = GOV_MAP[key]; break; }
    }
    if (!q.gov) {
      for (const [alias, gov] of Object.entries(CITY_ALIASES)) {
        if (new RegExp(`${AR_PREFIX}${escapeReg(alias)}(?=\\s|$|[،,.!؟?])`).test(ps)) { q.gov = gov; break; }
      }
    }
    q.deliveryTime = /(كام\s+يوم|مده\s+(?:الشحن|التوصيل|الاوردر)|مدة\s+(?:الشحن|التوصيل)|مواعيد\s+(?:ال)?(?:شحن|توصيل)|التوصيل\s+(?:في\s+)?كام|الشحن\s+في\s+كام|بياخد\s+وقت|بياخد\s+كام|ياخد\s+وقت|يوصل\s+امتي|يوصل\s+امتى|هيوصل\s+امتي|هتوصل\s+امتي|امتي\s+يوصل|امتى\s+يوصل|امتي\s+هيوصل|هوصل\s+امتي|delivery\s+time|how\s+long|how\s+many\s+days|نفس\s+اليوم|same\s+day|شحن\s+سريع|توصيل\s+سريع)/.test(ps) ||
      (/(شحن|توصيل|شيبينج)/.test(ps) && /(امتي|امتى|متى|قد\s+ايه|وقت|مده|مدة|اسرع|سريع)/.test(ps));

    q.care = /(غسيل|اغسل|اغسله|غسلها|غسل|العنايه|عنايه|نظافه|تنظيف|مكواه|كوي|يكوي|wash|care\s+instructions|dry\s+clean|تلف\s+بعد\s+الغسيل|باظ\s+بعد\s+الغسيل)/.test(ps);
    q.privacy = /(خصوصيه|privacy|بياناتي|بياناتى|بيانات|معلوماتي|معلوماتى|امان\s+البيانات|تسريب|بتبيعوا\s+بيانات|بتاخدوا\s+بياناتي|data\s+privacy)/.test(ps);
    q.hours = /(مواعيد|مواعيدكم|مواعيد\s+العمل|ساعات\s+العمل|ساعه\s+كام|بتشتغلوا\s+امتي|بتفتحوا\s+امتي|تفتحوا\s+امتي|بتقفلوا\s+امتي|امتي\s+تردوا|بتردوا\s+امتي|الرد\s+امتي|working\s+hours|open\s+hours|شغالين\s+امتي|متواجدين\s+امتي|بتواجدوا\s+امتي)/.test(ps);
    q.storeInfo = /(فروع|فرع|عنوانكم|عنوان\s+المحل|مكانكم|مكان\s+المتجر|فيها\s+فرع|عندكم\s+فرع|محل\s+فيزيائي|في\s+فرع|فين\s+المحل|فين\s+مكانكم|مين\s+انتو|مين\s+انتم|عن\s+المتجر|عن\s+البراند|عن\s+kreezz|براند\s+ايه|شركه\s+ايه|بتصنعوا\s+فين|مصنع|store\s+location|physical\s+store|about\s+kreezz)/.test(ps) ||
      (/(^|\s)(المتجر|المحل|البراند|براند|kreezz|كريز)(?=\s|$|[،,.!؟?])/.test(ps) && /(ايه|فين|مين|ازاي|عرفت|بتاع|بتاعه)/.test(ps));
    q.gift = /(هديه|اهديه|اهديله|اهدي|عايز\s+اهدى|عاوزه\s+اهدى|اجيب\s+هديه|هديه\s+لحد|جيفت|gift|present\s+for|عيد\s+ميلاد|عيد\s+جواز|ذكرى\s+جواز|anniversary|birthday)/.test(ps);
    q.wholesale = /(جمله|بالجمله|جملة|كميات|كميه\s+كبيره|توزيع|بسعر\s+الجمله|wholesale|bulk\s+order|reseller|دروب\s+شوبينج|دروبشيبينج|dropshipping|شراكه|شراكات|تعاون|b2b)/.test(ps);
    q.restock = q.restock || /(ينزل\s+دفعه|دفعه\s+جديده|هينزل\s+حاجه\s+جديده|drop\s+جديد|new\s+drop|امتي\s+الدروب|امتى\s+الدروب)/.test(ps);
    q.cancelOrder = /(الغي\s+(?:ال)?(?:طلب|اوردر|اوردرى|طلبي)|الغاء\s+(?:ال)?(?:طلب|اوردر)|عايز\s+الغي|عاوزه\s+الغي|ممكن\s+الغي|cancel\s+(?:my\s+)?order|تعديل\s+(?:ال)?(?:طلب|اوردر)|تغيير\s+(?:ال)?(?:طلب|اوردر)|عدل\s+(?:ال)?(?:طلب|اوردر)|اعدل\s+(?:ال)?(?:طلب|اوردر|اوردرى|طلبي)|اغير\s+(?:ال)?(?:عنوان|رقم|طلب|اوردر|اوردرى|طلبي)|ممكن\s+اعدل|عايز\s+اعدل|modify\s+order|change\s+(?:my\s+)?address|هغير\s+العنوان|تعدلوا\s+العنوان)/.test(ps);
    if (q.cancelOrder && !/(فين|وصل|تتبع|track)/.test(ps)) q.track = false;

    // Cart management
    q.cartClear = /(?:امسح|مسح|فضي|فرغ|الغي)\s+(?:ال)?سله/.test(ps) ||
      /(?:امسح|مسح|فضي|فرغ|الغي|شيل)\s+كل\s+(?:حاجه|حاجة|اللي|القطع|الكل)\s*(?:من|في)?\s*(?:ال)?سله/.test(ps) ||
      /شيل\s+(?:ال)?سله/.test(ps) ||
      /(?:clear|empty)\s+(?:the\s+)?cart/.test(ps);
    q.removeCart = /(?:شيل|شيله|شيلها|شيلهم|احذف|احذفه|احذفها|امسح|امسحه|امسحها|اخرج|طلع|شيلوا|احذفوا)\s+.*(?:من\s+)?(?:ال)?سله|(?:ال)?سله\s+.*(?:شيل|احذف|امسح)|remove\s+.*(?:from\s+)?cart|delete\s+.*cart/.test(ps);
    if (q.cartClear) q.removeCart = false;
    const cartHow = /(?:^|\s)(?:ازاي|ازاى|طريقه|طريقة|خطوات|how)(?=\s|$|[،,.!؟?])/.test(ps);
    if (cartHow && (q.cartClear || q.removeCart)) {
      q.cartClearHelp = q.cartClear ? "clear" : "remove";
      q.cartClear = false;
      q.removeCart = false;
    }
    q.cartTotal = /(اجمالي\s+(?:ال)?سله|حساب\s+(?:ال)?سله|السله\s+بكام|الاوردر\s+بكام|اجمالي\s+(?:ال)?طلب|total|كام\s+الحساب|الحساب\s+كام|احسبلي|السله\s+وصلت\s+كام|طلبي\s+بكام|اوردرى\s+بكام)/.test(ps);
    q.cartAsk = q.cartTotal || (
      /(?:^|\s)(?:السله|سله|cart)(?=\s|$|[،,.!؟?])/.test(ps) &&
      !q.add && !q.removeCart && !q.cartClear && !/(امسح|فضي|فرغ|شيل|احذف|الغي|اضف|ضيف|حط|زود)/.test(ps)
    );
    q.checkout = /(اكد\s+(?:ال)?(?:طلب|اوردر)|تاكيد\s+(?:ال)?(?:طلب|اوردر)|اكمل\s+(?:ال)?(?:طلب|اوردر)|كمل\s+(?:ال)?(?:طلب|اوردر)|اعمل\s+(?:اوردر|طلب)|اطلب\s+دلوقتي|اطلب\s+الاوردر|checkout|confirm\s+(?:the\s+)?order|place\s+order|يلا\s+نطلب|خلص\s+(?:ال)?طلب|اشتري\s+دلوقتي)/.test(ps);
    if (q.checkout && /(ازاي|إزاي|طريقه|طريقة|خطوات|how)/.test(ps)) q.checkout = false;

    // Stock / availability ("فيه مقاس L؟" / "فيه أسود؟" / "موجود؟")
    q.stockAsk = !q.catalog && !q.add && !q.removeCart && !q.cartClear && !q.cartAsk && (
      /(?:^|\s)(?:فيه|فيهو|عندكم|عندكو|متوفر|متوفره|موجود|موجوده|متاح|متاحه|لسه\s+موجود|لسه\s+متوفر|خلص|خلصت|نفد|نفدت|مش\s+موجود|مش\s+متوفر|available|in\s+stock|sold\s+out)(?=\s|$|[،,.!؟?])/.test(ps) ||
      /(?:^|\s)باقي(?:\s|$|[،,.!؟?])/.test(ps) ||
      /(?:^|\s)في\s+(?:مقاس|لون)/.test(ps)
    );
    if (q.stockAsk && !(q.size || q.sizeUnsupported || q.color || q.unsupportedColor || q.productId || q.type)) {
      const filler = /^(?:فيه|فيهو|عندكم|عندكو|متوفر|متوفره|موجود|موجوده|متاح|متاحه|لسه|باقي|خلاص|خلص|خلصت|نفد|نفدت|مش|يا|ترى|هو|هي|ده|دي|دا|كده|منه|منها|كام|حاجه|حاجة|قطعه|قطعة|في|لحد|الان|دلوقتي|دلوقت|ممكن|اعرف|لو|سمحت|بليز|please|available|in|stock|sold|out)$/;
      const bare = toks.filter((t) => !filler.test(t));
      if (bare.length) q.stockAsk = false;
    }

    // Suitability follow-ups ("ينفع للشتا؟" / "ينفع للفرح؟")
    q.suit = /(?:^|\s)(?:ينفع|تنفع|يناسب|تناسب|مناسب|مناسبه|تمشي|ماشي|يلبس|تلبس|لائق|لائقه)\s+(?:لل|ل|في|مع|علي|على|للبس|للخروج)/.test(ps) ||
      /^(?:هو|هي|ده|دي|دا|القطعه|التيشيرت|الهودي|اللوك|الطقم)?\s*(?:ينفع|يناسب|مناسب)(?:\s|$|[؟?])/.test(s);

    // Occasion context
    if (/عيد\s+ميلاد|birthday/.test(ps)) q.occasion = null;
    else if (/(^|\s)(?:العيد|عيد)(?=\s|$)/.test(ps)) q.occasion = "eid";
    else if (/(فرح|خطوبه|زفاف|كتب\s+كتاب|حفله|مناسبه|ديت|عزومه|عشاء|سهره|انترفيو|مقابله|رسمي|فورمال|wedding|party|date|formal|interview|engagement)/.test(ps)) q.occasion = "formal";
    else if (/(تصوير|فوتوسيشن|فوتو|photoshoot|تريند)/.test(ps)) q.occasion = "photo";
    else if (/(سفر|رحله|مصيف|اجازه|vacation|travel|trip)/.test(ps)) q.occasion = "travel";
    else if (/(جيم|رياضه|تمرين|workout|gym)/.test(ps)) q.occasion = "gym";
    else if (/(جامعه|كليه|مدرسه|محاضره|school|college|university)/.test(ps)) q.occasion = "uni";
    else if (/(شغل|مكتب|office)/.test(ps)) q.occasion = "work";
    else if (/(خروجه|خروج|قهوه|كافيه|فسحه|نزهه|مشوار|outing|hangout)/.test(ps)) q.occasion = "hangout";
    if (q.occasion) {
      for (const st of (OCCASION_STYLES[q.occasion] || [])) {
        if (!q.styles.includes(st)) q.styles.push(st);
      }
    }

    q.gender = /(رجالي|رجالى|حريمي|حريمى|نسائي|ولادي|للرجاله|للرجال|للستات|للنساء|للشباب|للبنات|للولاد|للاطفال|ينفع\s+للبنات|ينفع\s+للشباب|ينفع\s+للرجالة|ينفع\s+للستات|للجنسين)/.test(ps) ||
      /(?:^|\s)(?:unisex|men|women|kids|gender)(?=\s|$|[,.!?])/.test(ps);
    q.authentic = /(اصلي|اصليه|اوريجينال|original|مضمون|مضمونه|تقليد|كوبي|copy|replica|replica\s+brand)/.test(ps);
    q.haggle = /(فصال|فاصل|خصملي|خصم\s+لي|نقص\s+السعر|نزل\s+السعر|اخر\s+سعر|اوفر\s+لي|ممكن\s+اوفر|غالي\s+اوي|غالي\s+عليا|غاليه\s+عليا|غالي\s+علينا|best\s+price|lower\s+price|cheaper\s+price|haggle|negotiate|discount\s+for\s+me|زود\s+الخصم|ممكن\s+تخفيض|تخفيض\s+اكتر|خصم\s+اكتر)/.test(ps);
    if (q.haggle) q.premium = false;

    q.help = q.help || /(بتعرفي\s+تساعديني\s+في\s+ايه|بتساعدي\s+في\s+ايه|ايه\s+اللي\s+بتعمليه|قدراتك|بتعرفي\s+ايه|تقدرى\s+تعملي\s+ايه|تقدر\s+تعمل\s+ايه|ازاي\s+تساعديني|help\s+me|what\s+can\s+you\s+do|بتساعديني\s+في\s+ايه|تساعديني\s+في\s+ايه|تقدر\s+تساعدني|تقدر\s+تساعديني|بتقدر\s+تساعدني|بتقدر\s+تساعديني|تساعدني\s+في|تساعديني\s+في)/.test(ps);
    q.complaint = /(?:وصلني|وصللى|وصللي|استلمت|جالي|جاني|وصلت|جت).*(?:تالف|تلفان|مقطوع|مخروم|موسخ|بايظ|غلط|ناقص|مش\s+زي|مختلف|عيب)|(?:القطعه|الطلب|الاوردر|المنتج).*(?:تالف|مقطوع|مخروم|غلط|ناقص|مش\s+زي\s+الصوره|بايظ|وحش)|(?:عيب\s+مصنع|عيب\s+في\s+القطعه|مش\s+زي\s+الصوره|مش\s+زي\s+الصور)/.test(ps);
    q.ack = /^(?:تمام|اوك|اوكي|اوكيه|ماشي|حسنا|خلاص|طيب|ادينا|ok|okay|done|cool|تمام\s+كده|ماشي\s+كده|طيب\s+كده|حلو\s+كده|تمام\s+شكرا|طيب\s+شكرا)(?:\s+(?:يا\s+كريزه|كريزه|بس|كده|جميله|يا\s+جميله))*$/.test(ps);

    // Order tracking details: order id (KZ-...) + Egyptian mobile number
    q.orderId = extractOrderId(rawText);
    q.phone = extractPhone(rawText);
    const orderActionIntent = q.complaint || q.cancelOrder || q.returns;
    if (!orderActionIntent && q.orderId) q.track = true;
    if (!orderActionIntent && q.phone && tracking.awaiting) q.track = true;
    return q;
  }

  /* ------------------------------ State + scoring ------------------------------ */

  function updateStateFromQuery(q, inventory) {
    if (q.reset || q.surprise) resetState();
    if (q.clearBudget) { state.budget = null; state.budgetMin = null; state.cheap = false; }
    if (!q.exclude && !q.reset && !q.surprise &&
      (q.type || q.color || q.unsupportedColor || q.styles.length || q.productId || q.budget ||
        q.neg.types.length || q.neg.colors.length || q.neg.styles.length)) {
      state.exclude.clear();
    }

    const merge = (arr, vals) => vals.forEach((v) => { if (!arr.includes(v)) arr.push(v); });
    merge(state.negTypes, q.neg.types);
    merge(state.negColors, q.neg.colors);
    merge(state.negStyles, q.neg.styles);
    if (q.color) state.negColors = q.neg.colors.slice();
    if (q.type) state.negTypes = q.neg.types.slice();
    if (q.styles.length) state.negStyles = q.neg.styles.slice();

    const explicitLook = Boolean(q.type || q.color || q.unsupportedColor || q.styles.length || q.productId);

    if (q.unsupportedColor) {
      state.unsupportedColor = q.unsupportedColor;
    } else if (q.color) {
      state.color = q.color;
      state.unsupportedColor = null;
    } else if (q.type || q.styles.length || q.budget || q.combo || q.single || q.exclude || q.productId || q.neg.colors.length) {
      state.unsupportedColor = null;
    }
    if (!q.color && state.color && q.neg.colors.includes(state.color)) state.color = null;

    if (q.type) {
      state.type = q.type;
    } else if (q.styles.length) {
      // New style/vibe (winter, clean, street...) without a type overrides old type context.
      state.type = null;
    } else if (state.type && q.neg.types.includes(state.type)) {
      state.type = null;
    }
    if (q.styles.length) state.styles = q.styles.filter((st) => !q.neg.styles.includes(st));
    else state.styles = state.styles.filter((st) => !q.neg.styles.includes(st));

    if (q.reset || q.surprise) state.occasion = null;
    else if (q.occasion) state.occasion = q.occasion;
    else if (q.type || q.color || q.unsupportedColor || q.styles.length || q.productId || q.budget || q.combo || q.single || q.neg.types.length || q.neg.colors.length || q.neg.styles.length) {
      state.occasion = null;
    }

    // Product-name alias: focus on that piece and drop previous look filters unless specified now.
    if (q.productId) {
      state.productId = q.productId;
      if (!q.type) state.type = null;
      if (!q.color) state.color = null;
      if (!q.unsupportedColor) state.unsupportedColor = null;
      if (!q.styles.length) state.styles = [];
      if (!q.neg.types.length) state.negTypes = [];
      if (!q.neg.colors.length) state.negColors = [];
      if (!q.neg.styles.length) state.negStyles = [];
    } else if (q.type || q.color || q.styles.length || q.combo || q.single || q.neg.types.length || q.neg.colors.length || q.neg.styles.length) {
      state.productId = null;
    }

    // Fresh "cheapest / premium" requests without specifics start from a clean look.
    if ((q.cheap || q.premium) && !explicitLook) {
      state.type = null;
      state.color = null;
      state.styles = [];
      state.unsupportedColor = null;
      state.productId = null;
      if (q.cheap) { state.negTypes = []; state.negColors = []; state.negStyles = []; }
      if (!q.budget) { state.budget = null; state.budgetMin = null; }
    }

    if (q.budget) {
      state.budget = q.budget;
      state.budgetMin = q.budgetMin || null;
      state.cheap = false;
    }
    if (q.cheap) { state.cheap = true; state.premium = false; state.budgetMin = null; }
    else if (q.premium) { state.premium = true; state.cheap = false; state.budgetMin = null; }
    else if (q.type || q.color || q.unsupportedColor || q.styles.length || q.productId || q.budget || q.combo || q.single || q.neg.types.length || q.neg.colors.length || q.neg.styles.length) {
      state.cheap = false;
      state.premium = false;
    }

    if (q.size) {
      state.size = q.size;
      state.sizeUnsupported = null;
    } else if (q.sizeUnsupported) {
      state.sizeUnsupported = q.sizeUnsupported;
    } else if (q.type || q.color || q.unsupportedColor || q.styles.length || q.budget || q.combo || q.single || q.exclude || q.surprise) {
      state.sizeUnsupported = null;
    }
    if (q.combo) state.combo = true;
    else if (q.single) state.combo = false;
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
    if (state.productId) sc += p.id === state.productId ? 40 : -12;
    if (state.type) sc += p.type === state.type ? 12 : -12;
    if (state.color) sc += matchesColor(p, state.color) ? 8 : -5;
    for (const st of state.styles) if (p.tags.includes(st)) sc += 3;
    if (state.negTypes.includes(p.type)) sc -= 30;
    if (state.negColors.includes(p.color)) sc -= 30;
    for (const st of state.negStyles) if (p.tags.includes(st)) sc -= 8;
    if (state.styles.includes("winter")) {
      if (p.tags.includes("winter")) sc += 2;
      if (p.tags.includes("summer") || p.tags.includes("light")) sc -= 5;
    }
    if (state.styles.includes("summer")) {
      if (p.tags.includes("summer")) sc += 5;
      if (p.tags.includes("winter")) sc -= 10;
    }
    if (state.budget) sc += p.price <= state.budget ? 5 : -20;
    if (state.budgetMin) sc += p.price >= state.budgetMin ? 2 : -2;
    if (state.cheap) sc += Math.max(0, 1600 - p.price) / 150;
    if (state.premium) sc += p.price / 300 + (p.tags.includes("limited") ? 2 : 0);
    if (state.occasion) {
      for (const st of (OCCASION_STYLES[state.occasion] || [])) {
        if (p.tags.includes(st)) sc += st === "clean" ? 3 : 2;
      }
      if (state.occasion === "formal" && p.type === "hoodie") sc -= 3;
      if (state.occasion === "photo" && p.tags.includes("graphic")) sc += 2;
      if (state.occasion === "gym" && p.type === "hoodie") sc -= 2;
    }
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
    if (state.budget && p.price <= state.budget) {
      if (state.budgetMin && p.price >= state.budgetMin) bits.push(`سعره ${p.price} جنيه جوه ميزانيتك (${state.budgetMin}–${state.budget} جنيه)`);
      else if (state.budgetMin) bits.push(`سعره ${p.price} جنيه أقل من ميزانيتك (${state.budgetMin}–${state.budget} جنيه)`);
      else bits.push(`سعره ${p.price} جنيه جوه ميزانيتك`);
    }
    if (state.productId && p.id === state.productId) bits.push("دي القطعة اللي قصدتها بالاسم");
    if (state.occasion && OCCASION_REASONS[state.occasion] && (OCCASION_STYLES[state.occasion] || []).some((st) => p.tags.includes(st))) {
      const occWords = { formal: ["مناسبات", "فرح"], eid: ["عيد"], photo: ["تصوير"], travel: ["سفر"], gym: ["جيم", "رياضه"], uni: ["جامعه", "مدرسه"], work: ["شغل"], hangout: ["خروجات", "خروجه"] }[state.occasion] || [];
      if (!bits.some((b) => occWords.some((w) => b.includes(w)))) bits.push(OCCASION_REASONS[state.occasion]);
    }
    if (q.gift) bits.push("مناسب كهدية");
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

  function negPrefix(q) {
    const labels = [];
    for (const t of q.neg.types) labels.push(t === "hoodie" ? "الهودي" : "التيشيرت");
    for (const c of q.neg.colors) labels.push(`لون ${COLOR_LABELS[c] || c}`);
    for (const st of q.neg.styles) labels.push(`ستايل ${STYLE_AR[st] || st}`);
    if (!labels.length) return "";
    return `تمام، هبعد عن ${labels.join(" و ")} 🍒\n\n`;
  }

  function isNegated(p) {
    return state.negTypes.includes(p.type) ||
      state.negColors.includes(p.color) ||
      state.negStyles.some((st) => p.tags.includes(st));
  }

  function applyNegationFilter(pool) {
    if (!pool.length) return { pool, relaxed: false };
    const kept = pool.filter((p) => !isNegated(p));
    if (kept.length) return { pool: kept, relaxed: false };
    state.negTypes = [];
    state.negColors = [];
    state.negStyles = [];
    return { pool, relaxed: true };
  }

  function selectTargets(q, inventory) {
    let pool = inventory.filter((p) => p.stock > 0 && !state.exclude.has(p.id));
    pool = applyNegationFilter(pool).pool;
    if (!pool.length) return [];
    if (state.budget) {
      const within = pool.filter((p) => p.price <= state.budget);
      if (within.length) pool = within;
    }
    if (state.combo) {
      const picks = [pickBest(pool.filter((p) => p.type === "hoodie"), q), pickBest(pool.filter((p) => p.type === "tee"), q)]
        .filter(Boolean).map((p) => p.id);
      if (picks.length) return picks;
    }
    if (state.cheap && !state.premium) {
      return [pool.slice().sort((a, b) => a.price - b.price || scoreProduct(b, q) - scoreProduct(a, q))[0].id];
    }
    if (state.premium) return [pool.slice().sort((a, b) => b.price - a.price || scoreProduct(b, q) - scoreProduct(a, q))[0].id];
    return [pickBest(pool, q).id];
  }

  /* ------------------------------ Responses ------------------------------ */

  function makeSingleResponse(q, pool, inventory, prefix) {
    if (!pool.length) return null;
    let candidates = pool.slice();
    const notes = [];
    let budgetHint = false;

    if (state.budget) {
      const withinMax = candidates.filter((p) => p.price <= state.budget);
      if (withinMax.length) {
        if (state.budgetMin) {
          const withinRange = withinMax.filter((p) => p.price >= state.budgetMin);
          candidates = withinRange.length ? withinRange : withinMax;
        } else {
          candidates = withinMax;
        }
      } else {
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
      notes.push(`مفيش اللون ${COLOR_LABELS[state.unsupportedColor]} في الدروب الحالي 🍒 بس ده أقرب اختيار لذوقك:`);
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
          notes.push(state.budget
            ? `مفيش ${TYPE_AR[state.type]} داخل حدود ميزانيتك (أرخص ${TYPE_AR[state.type]} ${cheapestType.price} جنيه)، فده أقرب اختيار:`
            : `مفيش ${TYPE_AR[state.type]} تاني متاح دلوقتي (أرخص ${TYPE_AR[state.type]} ${cheapestType.price} جنيه)، فده أقرب اختيار:`);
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
      const hoodie = state.negTypes.includes("hoodie") ? null : inventory.find((p) => p.type === "hoodie" && p.stock > 0);
      const budgetPart = state.budget ? ` داخل حدود ميزانيتك (${state.budget} جنيه)` : "";
      notes.push(
        `مفيش قطعة شتوية${budgetPart}` +
        `${hoodie ? ` — الهودي بـ ${hoodie.price} جنيه` : ""}، فده أقرب اختيار خفيف:`
      );
    }

    const intro = state.size
      ? (q.sizeFromBody
        ? `على حسب طولك ووزنك، مقاسك المناسب غالباً ${state.size} 🍒\n\n`
        : `تمام، هجهزلك الاختيار بمقاس ${state.size} 🍒\n\n`)
      : "";
    const lead = prefix || "";
    const text =
      `${intro}${lead}${notes.length ? notes.join("\n") + "\n\n" : ""}اختياري ليك 🍒 «${pick.title}»\n${productReason(pick, q)}.\nالسعر: ${pick.price} جنيه · متبقي ${pick.stock} قطع · المقاسات: ${pick.sizes.join(" / ")}`;

    state.lastIds = [pick.id];
    const waMsg = `أهلًا KREEZZ 🍒 عايز أستفسر عن «${pick.title}» (${pick.price} جنيه)${state.size ? ` — مقاس ${state.size}` : ""}`;
    return {
      text,
      ...productMessage([pick.id], ["اعمل لوك كامل", "عايز حاجة تانية", "اعرض كل القطع"]),
      actions: [
        { label: "جدول المقاسات", action: "size-guide" },
        { label: "كمّل اللوك", action: "complete-look" },
        { label: "شارك الاختيار", action: "share-look" },
        { label: "كمّل على واتساب", href: waLink(waMsg) },
      ],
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
    let prefix = negPrefix(q);
    if (!pool.length) {
      state.exclude.clear();
      pool = available.slice();
      prefix += "دي كل القطع المتاحة حالياً 🍒\n\n";
    }
    const negRes = applyNegationFilter(pool);
    pool = negRes.pool;
    if (negRes.relaxed) prefix += "مفيش قطعة مطابقة لاستثناءاتك، فدي الاختيارات المتاحة 🍒\n\n";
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
    let prefix = negPrefix(q);
    if (!pool.length) {
      state.exclude.clear();
      pool = available.slice();
      prefix += "دي كل القطع المتاحة حالياً 🍒\n\n";
    }
    const negRes = applyNegationFilter(pool);
    pool = negRes.pool;
    if (negRes.relaxed) prefix += "مفيش قطعة مطابقة لاستثناءاتك، فدي الاختيارات المتاحة 🍒\n\n";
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
      const waMsg = `أهلًا KREEZZ 🍒 عايز أستفسر عن اللوك: ${picks.map((p) => `«${p.title}» (${p.price} جنيه)`).join(" + ")}`;
      return {
        text,
        productIds: picks.map((p) => p.id),
        ...productMessage(picks.map((p) => p.id), ["اعرض كل القطع"]),
        actions: [{ label: "كمّل على واتساب", href: waLink(waMsg) }],
      };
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
      const range = state.budgetMin ? `${state.budgetMin}–${state.budget}` : `${state.budget}`;
      text += `الطقم كامل ${total} جنيه — جوه ميزانيتك (${range} جنيه) ✅\n`;
    } else {
      text += `الطقم كامل ${total} جنيه.\n`;
    }
    text += `الشحن 60 جنيه بس لكل الأوردر. تقدر تضيف الاتنين من الكروت تحت 👇`;
    return {
      text,
      ...productMessage([hoodie.id, tee.id], ["ضيف الاتنين للسلة", "عايز قطعة واحدة", "اعرض كل القطع"]),
      actions: [
        { label: "أضف الاتنين للسلة", action: "add-look" },
        { label: "شارك اللوك", action: "share-look" },
        { label: "جدول المقاسات", action: "size-guide" },
        { label: "كمّل على واتساب", href: waLink(`أهلًا KREEZZ 🍒 عايز أستفسر عن اللوك: «${hoodie.title}» (${hoodie.price} جنيه) + «${tee.title}» (${tee.price} جنيه)${state.size ? ` — مقاس ${state.size}` : ""}`) },
      ],
    };
  }

  function completeLookResponse(q, inventory) {
    const available = inventory.filter((p) => p.stock > 0);
    if (!available.length) return catalogResponse(inventory);

    const cart = cartData();
    const cartProducts = cart.items
      .map((it) => inventory.find((p) => p.id === it.id))
      .filter(Boolean);
    const cartTypes = new Set(cartProducts.map((p) => p.type));

    if (cartTypes.has("hoodie") && cartTypes.has("tee")) {
      return {
        text: "اللوك كامل عندك في السلة أصلاً 🍒 عندك هودي وتيشيرت، فمش ناقصه حاجة. تحب نراجع السلة أو نضيف حاجة تانية؟",
        actions: [{ label: "افتح السلة", action: "open-cart" }],
        chips: ["السلة فيها إيه؟", "اعرض كل القطع", "المقاسات إيه؟"],
      };
    }

    const lastProducts = state.lastIds
      .map((id) => available.find((p) => p.id === id))
      .filter(Boolean);
    if (lastProducts.length > 1 && lastProducts.some((p) => p.type === "hoodie") && lastProducts.some((p) => p.type === "tee")) {
      return {
        text: "اللوك اللي رشحتهولك كامل أصلاً (هودي + تيشيرت) 🍒 تحب نضيفه للسلة أو نغيّر حاجة؟",
        productIds: lastProducts.map((p) => p.id),
        chips: ["ضيف الاتنين للسلة", "اعرض كل القطع", "المقاسات إيه؟"],
        actions: [
          { label: "أضف الاتنين للسلة", action: "add-look" },
          { label: "شارك اللوك", action: "share-look" },
        ],
      };
    }

    let anchor = lastProducts.length === 1 ? lastProducts[0] : null;
    if (!anchor) {
      const cartUnique = cartProducts.filter((p, i, arr) => arr.findIndex((x) => x.id === p.id) === i);
      if (cartUnique.length === 1) anchor = cartUnique[0];
      else if (!lastProducts.length && cartUnique.length > 1) {
        const onlyTypes = new Set(cartUnique.map((p) => p.type));
        anchor = onlyTypes.has("tee") ? cartUnique.find((p) => p.type === "tee") : cartUnique[0];
      }
    }
    if (!anchor && lastProducts.length > 1) anchor = lastProducts[0];
    if (!anchor) {
      state.combo = true;
      return comboResponse(q, inventory);
    }

    const existingComplement = cartProducts.find((p) => p.id !== anchor.id && p.type !== anchor.type);
    if (existingComplement) {
      return {
        text: `اللوك كامل أصلاً 🍒 «${anchor.title}» مع «${existingComplement.title}» موجودين في سلتك.`,
        actions: [{ label: "افتح السلة", action: "open-cart" }],
        chips: ["السلة فيها إيه؟", "اعرض كل القطع", "الشحن بكام؟"],
      };
    }

    let pool = available.filter((p) => p.id !== anchor.id && p.type !== anchor.type);
    if (!pool.length) pool = available.filter((p) => p.id !== anchor.id);
    const unexcluded = pool.filter((p) => !state.exclude.has(p.id));
    if (unexcluded.length) pool = unexcluded;
    if (state.size) {
      const withSize = pool.filter((p) => p.sizes.includes(state.size));
      if (withSize.length) pool = withSize;
    }
    if (!pool.length) {
      return {
        text: "مفيش قطعة تانية متاحة دلوقتي تكمّل بيها اللوك 🍒 تابعنا على واتساب عشان تعرف أول ما الدروب الجديد ينزل.",
        productIds: [anchor.id],
        actions: [{ label: "كلّمنا واتساب", href: waLink("أهلًا KREEZZ 🍒 عايز أكمّل لوك") }],
        chips: ["اعرض كل القطع", "طرق التواصل"],
      };
    }

    let pickPool = pool;
    if (state.budget) {
      const remaining = state.budget - anchor.price;
      const within = pool.filter((p) => p.price <= remaining);
      if (within.length) pickPool = within;
    }
    const extra = pickBest(pickPool, q) || pool[0];
    const total = anchor.price + extra.price;
    const extraDesc = extra.descAr || (extra.type === "hoodie"
      ? "هودي خامة تقيلة وقصة Relaxed"
      : "تيشيرت قطن تقيل بقصة Boxy أوفرسايز");
    const anchorInCart = cart.items.some((it) => it.id === anchor.id);
    let text;
    if (anchorInCart) {
      text =
        `عندك «${anchor.title}» في السلة، وناقصها قطعة تكمّل اللوك 🍒\n\n` +
        `• «${extra.title}» — ${extra.price} جنيه: ${extraDesc}.\n\n` +
        `اللوك كامل (الاتنين مع بعض): ${total} جنيه + الشحن 60 جنيه.`;
    } else {
      text =
        `يكمّل اللوك مع «${anchor.title}» 🍒\n\n` +
        `• «${extra.title}» — ${extra.price} جنيه: ${extraDesc}.\n\n` +
        `الاتنين مع بعض: ${total} جنيه + الشحن 60 جنيه.`;
    }
    if (state.size && anchor.sizes.includes(state.size) && extra.sizes.includes(state.size)) {
      text += `\nمقاس ${state.size} متاح في القطعتين.`;
    }
    if (state.budget && total > state.budget) {
      text += `\nملحوظة: الاتنين فوق ميزانيتك (${state.budget} جنيه) — لو تحب نلتزم بالميزانية قولي.`;
    }
    text += anchorInCart
      ? `\n\nتحب أضيف «${extra.title}» للسلة؟`
      : "\n\nتحب أضيفهم الاتنين للسلة؟";
    state.lastIds = anchorInCart ? [extra.id] : [anchor.id, extra.id];
    return {
      text,
      productIds: [anchor.id, extra.id],
      chips: anchorInCart
        ? ["ضيف المكمّل للسلة", "اعرض كل القطع", "المقاسات إيه؟", "الشحن بكام؟"]
        : ["ضيف الاتنين للسلة", "اعرض كل القطع", "المقاسات إيه؟", "الشحن بكام؟"],
      actions: [
        { label: anchorInCart ? "أضف المكمّل للسلة" : "أضف الاتنين للسلة", action: "add-look" },
        { label: "شارك اللوك", action: "share-look" },
        { label: "جدول المقاسات", action: "size-guide" },
        {
          label: "كمّل على واتساب",
          href: waLink(`أهلًا KREEZZ 🍒 عايز أكمّل اللوك: «${anchor.title}» (${anchor.price} جنيه) + «${extra.title}» (${extra.price} جنيه)${state.size ? ` — مقاس ${state.size}` : ""}`),
        },
      ],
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

  function pickProductSize(p, wantedSize) {
    if (wantedSize && p.sizes.includes(wantedSize)) return wantedSize;
    if (p.sizes.includes("L")) return "L";
    return p.sizes[p.sizes.length - 1] || "L";
  }

  function storeAddHref(entries) {
    const encoded = entries.map(({ id, size }) => `${id}:${size}`).join(",");
    return `index.html?add=${encodeURIComponent(encoded)}&open=cart`;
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

    // On policies/track pages there is no storefront cart bridge: hand off to index.html.
    if (STANDALONE || typeof api?.addToCart !== "function") {
      const picks = state.lastIds
        .map((id) => inventory.find((p) => p.id === id))
        .filter((p) => p && p.stock > 0);
      if (!picks.length) {
        return {
          text: "القطعة دي مش متاحة للإضافة دلوقتي 🍒 تحب أرشحلك بديل متاح؟",
          actions: [{ label: "افتح المتجر", href: "index.html" }],
          chips: ["اعرض كل القطع", "رشحلي لوك 🍒"],
        };
      }
      const entries = picks.map((p) => ({ id: p.id, size: pickProductSize(p, wantedSize) }));
      let note = "";
      if (state.sizeUnsupported) {
        note = `\nملحوظة: مقاس ${state.sizeUnsupported} مش متوفر حالياً؛ المقاسات المتاحة M / L / XL.`;
      }
      return {
        text:
          `تمام 🍒 هفتحلك المتجر وأضيف ${picks.length === 1 ? `«${picks[0].title}»` : `${picks.length} قطع`} للسلة على طول.${note}`,
        productIds: picks.map((p) => p.id),
        actions: [
          { label: "أضف للسلة وافتح المتجر", href: storeAddHref(entries) },
          { label: "افتح المتجر", href: "index.html" },
        ],
        chips: ["اعرض كل القطع", "المقاسات إيه؟", "الشحن بكام؟"],
      };
    }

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
        ...(added.length > 1 ? [{ label: "شارك اللوك", action: "share-look" }] : []),
        { label: "كمّل على واتساب", href: waLink(`أهلًا KREEZZ 🍒 ضفت للسلة: ${added.join("، ")} — عايز أستفسر`) },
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
      text: "أهلًا بيك في KREEZZ! أنا كريزة 🍒 مساعدتك في اللوك والمقاسات والشحن والطلب.\nتحب أرشحلك لوك كامل، ولا ندور على قطعة بلون أو ستايل معين؟",
      chips: DEFAULT_CHIPS,
    }),
    thanks: () => ({
      text: "العفو 🍒 لو حابب أرشحلك حاجة أو نساعدك في المقاس أو الشحن أنا موجودة.",
      chips: ["رشحلي لوك 🍒", "المقاسات إيه؟", "الشحن بكام؟"],
    }),
    identity: () => ({
      text:
        "أنا كريزة 🍒 مساعدة الستايل والطلبات في KREEZZ!\n" +
        "• برشحلك قطعة أو لوك على ذوقك وميزانيتك\n" +
        "• بساعدك تختار مقاسك من طولك ووزنك\n" +
        "• بجاوبك عن الشحن والدفع ومواعيد التوصيل والاسترجاع والخصوصية\n" +
        "• بضيف أو بشيل من السلة، وبقولك إجمالي طلبك\n" +
        "• بكمّل اللوك الناقص، وبجهزلك تفاصيله تشاركها مع صحابك\n" +
        "• تقدر تكبّر خط المحادثة أو تسألني بصوتك\n" +
        "قولي ذوقك أو ميزانيتك أو اسألني براحتك.",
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
        "مفيش دفع أونلاين بالفيزا أو الكارت حالياً. الأوردر بيتسجل تلقائياً وتقدر تتابعه من صفحة تتبع الأوردر.",
      actions: [
        { label: "طرق الدفع", href: "policies.html" },
        { label: "تتبع الأوردر", href: "track.html" },
      ],
      chips: ["الشحن بكام؟", "الاسترجاع", "ازاي أطلب؟"],
    }),
    returns: () => ({
      text:
        "عندك 14 يوم للاسترجاع أو الاستبدال 🍒 بشرط المنتج مايكونش تالف أو مستخدم استخدام ضار من العميل، ويكون بحالته الأصلية بالتاج والتغليف.\n" +
        "ولو فيه عيب مصنع، المتجر بيستبدل القطعة أو بيرجّع قيمتها.\n" +
        "لو محتاج ترجيع أو استبدال كلّمنا على واتساب 01276163965 وهنرتب معاك الإجراء خطوة بخطوة.",
      actions: [
        { label: "سياسة الاسترجاع", href: "policies.html" },
        { label: "كلّمنا واتساب", href: waLink("أهلًا KREEZZ 🍒 عايز أستفسر عن استرجاع أو استبدال") },
      ],
      chips: ["الشحن بكام؟", "طرق الدفع", "المقاسات إيه؟"],
    }),
    delivery: (q) => {
      const near = q.gov && GOV_NEAR.has(q.gov);
      const govLine = q.gov
        ? `لمحافظة ${q.gov}: التوصيل عادة ${near ? "1–3 أيام عمل" : "2–5 أيام عمل"}.`
        : "القاهرة والجيزة: 1–3 أيام عمل · باقي المحافظات: 2–5 أيام عمل.";
      return {
        text:
          `مواعيد التوصيل 🚚\n${govLine}\n` +
          "الشحن ثابت 60 جنيه لكل الأوردرات في جميع محافظات مصر، وبيتحوّل مقدماً على المحفظة الإلكترونية 01276163965 قبل تجهيز الشحن، والباقي كاش عند الاستلام.\n\n" +
          "مفيش رسائل واتساب تلقائية — الأوردر بيتسجل في النظام وتقدر تتابعه من صفحة تتبع الأوردر.",
        actions: [
          { label: "سياسة الشحن", href: "policies.html" },
          { label: "تتبع الأوردر", href: "track.html" },
        ],
        chips: ["طرق الدفع", "الاسترجاع", "ازاي أطلب؟", "اعرض كل القطع"],
      };
    },
    care: () => ({
      text:
        "نصايح عامة للحفاظ على القطع 🍒\n" +
        "• اغسلها بماء بارد أو فاتر ومقلوبة على الظهر.\n" +
        "• بلاش كلور أو منظفات قوية، وبلاش مجفف بحرارة عالية.\n" +
        "• الكوي من الداخل على حرارة منخفضة، وبلاش تكوي فوق الطباعة أو النقشة مباشرة.\n" +
        "• لو القطعة فيها نقشة أو طباعة، الغسيل اليدوي الهادي هو الأأمن.\n\n" +
        "لو ظهر عيب مصنع في القطعة، كلّمنا واتساب 01276163965 خلال 14 يوم.",
      chips: ["الخامات إيه؟", "الاسترجاع", "اعرض كل القطع"],
    }),
    privacy: () => ({
      text:
        "خصوصيتك تهمنا 🍒\n" +
        "• بياناتك (الاسم، الموبايل، العنوان) بتستخدم بس لتنفيذ الأوردر والشحن مع شركة التوصيل، ومش بتتباع.\n" +
        "• لو حابب تحذف بياناتك، كلّمنا على واتساب 01276163965.\n" +
        "• كريزة مساعد محلي في المتصفح — مش بتبعت رسايلك لأي مكان، ولو طلبت تتبع أوردر بنستخدم رقم الأوردر والموبايل بس للتأكد من حالة الطلب. المحادثة بتتحفظ على جهازك وتقدر تمسحها بزر «محادثة جديدة».",
      actions: [
        { label: "سياسة الخصوصية", href: "policies.html" },
        { label: "حذف بياناتي واتساب", href: waLink("أهلًا KREEZZ 🍒 عايز أطلب حذف بياناتي") },
      ],
      chips: ["طرق التواصل", "ازاي أطلب؟", "الاسترجاع"],
    }),
    storeInfo: () => ({
      text:
        "KREEZZ متجر أونلاين للملابس في مصر 🍒\n" +
        "مفيش فرع فيزيائي حالياً — الطلبات بتتم من الموقع والشحن متاح لكل محافظات مصر.\n" +
        "للتواصل: واتساب 01276163965 · إنستجرام @kreezz777 · تيك توك @kreezz77.",
      actions: [
        { label: "واتساب", href: waLink("أهلًا KREEZZ 🍒 عندي استفسار عن المتجر") },
        { label: "Instagram", href: "https://www.instagram.com/kreezz777" },
      ],
      chips: ["اعرض كل القطع", "الشحن بكام؟", "طرق التواصل"],
    }),
    hours: () => ({
      text:
        "بنساعدك طول اليوم 🍒\n" +
        "فريق الدعم بيرد عليك على واتساب 01276163965 طول اليوم، وكريزة موجودة على الموقع في أي وقت ترد عليك في اللوك والمقاسات والشحن والطلب.",
      actions: [{ label: "كلّمنا واتساب", href: waLink("أهلًا KREEZZ 🍒 عندي استفسار") }],
      chips: ["طرق التواصل", "الشحن بكام؟", "رشحلي لوك 🍒"],
    }),
    restock: () => ({
      text:
        "مفيش موعد محدد معلن لنزول دفعة أو دروب جديد حالياً 🍒\n" +
        "تابعنا على إنستجرام @kreezz777 وتيك توك @kreezz77 أو كلّمنا واتساب 01276163965 عشان تعرف أول ما أي جديد ينزل.\n" +
        "ولو تحب أرشحلك بديل متاح دلوقتي من الدروب الحالي قولي.",
      actions: [
        { label: "واتساب", href: waLink("أهلًا KREEZZ 🍒 عايز أعرف موعد الريستوك أو الدروب الجديد") },
        { label: "Instagram", href: "https://www.instagram.com/kreezz777" },
        { label: "TikTok", href: "https://www.tiktok.com/@kreezz77" },
      ],
      chips: ["اعرض كل القطع", "رشحلي بديل", "طرق التواصل"],
    }),
    wholesale: () => ({
      text:
        "للطلبات الكبيرة أو الجملة أو التعاون 🍒\n" +
        "كلّمنا على واتساب 01276163965 وهنقولك المتاح والتفاصيل والكميات.",
      actions: [{ label: "كلّمنا واتساب", href: waLink("أهلًا KREEZZ 🍒 عندي استفسار عن الجملة أو التعاون") }],
      chips: ["اعرض كل القطع", "طرق التواصل"],
    }),
    cancelOrder: (q) => {
      const orderPart = q?.orderId ? ` بخصوص أوردر ${q.orderId}` : "";
      return {
        text:
          "لو عايز تلغي أو تعدّل أوردرك 🍒\n" +
          "كلّمنا على واتساب 01276163965 ومعاك رقم الأوردر (بيبدأ بـ KZ-) وهنساعدك حسب حالة الأوردر.\n" +
          "وتقدر تتابع حالة الأوردر من صفحة «تتبع الأوردر».",
        actions: [
          { label: "كلّمنا واتساب", href: waLink(`أهلًا KREEZZ 🍒 عايز أعدّل أو ألغي أوردر${orderPart}`) },
          { label: "تتبع الأوردر", href: "track.html" },
        ],
        chips: ["ازاي أطلب؟", "الاسترجاع", "طرق التواصل"],
      };
    },
    complaint: (q) => {
      const orderPart = q?.orderId ? ` بخصوص أوردر ${q.orderId}` : "";
      return {
        text:
          "آسفين جداً إن ده حصل 🍒\n" +
          "لو القطعة وصلتك تالفة أو فيها عيب مصنع، أو مش زي اللي طلبته، المتجر بيستبدلها أو بيرجّع قيمتها خلال 14 يوم من الاستلام.\n" +
          "ولو حابب تستبدل المقاس أو ترجّع القطعة، لازم تكون بحالتها الأصلية بالتاج والتغليف ومن غير سوء استخدام.\n\n" +
          "كلّمنا على واتساب 01276163965 ومعاك رقم الأوردر (بيبدأ بـ KZ-) وصورة للقطعة، وهنرتب معاك الإجراء على طول.",
        actions: [
          { label: "كلّمنا واتساب", href: waLink(`أهلًا KREEZZ 🍒 القطعة وصلت فيها مشكلة${orderPart}`) },
          { label: "سياسة الاسترجاع", href: "policies.html" },
        ],
        chips: ["الاسترجاع", "تتبع الأوردر", "طرق التواصل"],
      };
    },
    gender: () => ({
      text:
        "القطع كلها بقصات Oversized / Relaxed عملية ومريحة وتنفع للشباب والبنات (Unisex) 🍒\n" +
        "المقاسات المتاحة حالياً M / L / XL — لو تحب أساعدك تختار مقاسك، قولي طولك ووزنك.",
      actions: [{ label: "جدول المقاسات", action: "size-guide" }],
      chips: ["المقاسات إيه؟", "رشحلي لوك 🍒", "اعرض كل القطع"],
    }),
    authentic: () => ({
      text:
        "القطع كلها أصلية من KREEZZ ومختارة بعناية 🍒\n" +
        "الخامات تقيلة والتفاصيل متظبطة، ومفيش قطع مستعملة أو مقلدة. تقدر تعرف الخامة والتفاصيل من وصف كل قطعة.",
      chips: ["الخامات إيه؟", "اعرض كل القطع", "الشحن بكام؟"],
    }),
    haggle: () => ({
      text:
        "مفيش خصم إضافي أو كوبونات شغالة حالياً 🍒 الأسعار المعروضة هي أسعار الدروب، والشحن ثابت 60 جنيه بس لكل أوردر.\n" +
        "لو الميزانية محدودة، التيشيرتات بـ 550 جنيه والهودي بـ 1000 جنيه، وأقدر أرشحلك الأوفر أو حاجة جوه ميزانيتك.",
      chips: ["أرخص حاجة", "عايز حاجة في حدود 600 جنيه", "اعمل لوك كامل", "اعرض كل القطع"],
    }),
    help: () => ({
      text:
        "أنا كريزة 🍒 وهقدر أساعدك في:\n" +
        "• ترشيح قطعة أو لوك على ذوقك وميزانيتك (شتا، صيف، فرح، جامعة، شغل، خروجة...)\n" +
        "• المقاسات واختيار مقاسك من طولك ووزنك\n" +
        "• الشحن والدفع ومواعيد التوصيل لكل المحافظات\n" +
        "• الاسترجاع والاستبدال والخصوصية وطرق التواصل\n" +
        "• إضافة أو حذف من السلة، وإجمالي الطلب، وتتبع الأوردر\n" +
        "• «كمّل اللوك» لاقتراح القطعة اللي تكمّل اختيارك، ومشاركة اللوك\n" +
        "• إدخال صوتي وتكبير خط المحادثة من أزرار الكريزة\n\n" +
        "جرّب تقولي: «عايز هودي للشتا» أو «فيه مقاس L؟» أو «السلة فيها إيه؟».",
      chips: ["عايز هودي للشتا", "فيه مقاس L؟", "السلة فيها إيه؟", "الشحن بكام؟"],
    }),
    ack: () => state.lastIds.length ? ({
      text: "تمام 🍒 تحب أضيف الاختيار للسلة ولا أرشحلك حاجة تانية؟",
      chips: ["ضيفه للسلة", "عايز حاجة تانية", "اعرض كل القطع"],
    }) : ({
      text: "تمام 🍒 تحب أرشحلك قطعة أو لوك، ولا عندك سؤال عن المقاسات أو الشحن؟",
      chips: ["رشحلي لوك 🍒", "المقاسات إيه؟", "الشحن بكام؟"],
    }),
    apology: () => ({
      text: "ولا يهمك خالص 🍒 حصل خير! أنا موجودة أساعدك في أي حاجة — تحب أرشحلك حاجة ولا عندك سؤال؟",
      chips: DEFAULT_CHIPS,
    }),
    compliment: () => ({
      text: "ربنا يخليك 🍒 ده من ذوقك! تحب نكمّل اللوك ولا أضيفه للسلة؟",
      chips: ["ضيفه للسلة", "رشحلي لوك 🍒", "اعرض كل القطع"],
    }),
    bye: () => ({
      text: "سلام يا قمر 🍒 لو احتجت أي حاجة في اللوك أو الأوردر أنا موجودة طول الوقت. نورت KREEZZ!",
      chips: [],
    }),
    track: () => ({
      text:
        "عشان أتابعلك أوردرك 🍒 ابعتلي رقم الأوردر (بيبدأ بـ KZ-) ورقم الموبايل اللي طلبت بيه، أو افتح صفحة تتبع الأوردر.",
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
        { label: "واتساب", href: waLink("أهلًا KREEZZ 🍒 عندي استفسار") },
        { label: "Instagram", href: "https://www.instagram.com/kreezz777" },
        { label: "TikTok", href: "https://www.tiktok.com/@kreezz77" },
      ],
      chips: ["رشحلي لوك 🍒", "الشحن بكام؟", "الاسترجاع"],
    }),
    promo: () => ({
      text:
        "مفيش كوبونات أو خصومات شغالة حالياً 🍒 بس عندك الشحن ثابت 60 جنيه بس لكل مصر، والباقي كاش عند الاستلام.\n" +
        "وتقدر تعمل لوك كامل (هودي + تيشيرت) لو عايز إطلالة مميزة.",
      chips: ["اعمل لوك كامل", "اعرض كل القطع", "الشحن بكام؟"],
    }),
    fallback: () => {
      if (state.lastIds.length) {
        const p = getInventory().find((x) => x.id === state.lastIds[0]);
        return {
          text:
            `مش متأكدة إني فهمت قصدك بالظبط 🍒 بس لو سؤالك عن «${p ? p.title : "الاختيار اللي رشحتهولك"}» أقدر أقولك تفاصيله أو أضيفه للسلة، وممكن كمان أرشحلك حاجة تانية.`,
          chips: ["ضيفه للسلة", "عايز حاجة تانية", "الشحن بكام؟", "اعرض كل القطع"],
        };
      }
      return {
        text:
          "مش متأكدة إني فهمت قصدك بالظبط 🍒 بس أنا معاك في كل حاجة تخص KREEZZ:\n" +
          "• أرشحلك قطعة أو لوك على ذوقك وميزانيتك\n" +
          "• المقاسات واختيار مقاسك، والشحن والدفع والاسترجاع\n" +
          "• السلة والطلب وتتبع الأوردر والخصوصية\n\n" +
          "جرّب تقولي: «عايز هودي أسود» أو «فيه مقاس L؟» أو «الشحن بكام؟».",
        chips: ["رشحلي لوك 🍒", "عايز هودي للشتا", "الشحن بكام؟", "بتقدر تساعدني في إيه؟"],
      };
    },
  };

  function mergeResponses(parts) {
    const clean = (parts || []).filter(Boolean);
    if (!clean.length) return RESPONSES.fallback();
    if (clean.length === 1) return clean[0];
    const text = clean.map((r) => r.text).join("\n\n");
    const productIds = [...new Set(clean.flatMap((r) => r.productIds || []))];
    const actions = [];
    const seenA = new Set();
    for (const r of clean) {
      for (const a of r.actions || []) {
        const k = a.label + (a.href || a.action || "");
        if (!seenA.has(k)) { seenA.add(k); actions.push(a); }
      }
    }
    const chips = [...new Set(clean.flatMap((r) => r.chips || []))].slice(0, 4);
    const out = { text };
    if (productIds.length) out.productIds = productIds;
    if (actions.length) out.actions = actions;
    if (chips.length) out.chips = chips;
    return out;
  }

  function productLine(p) {
    const kind = p.type === "hoodie" ? "فليس تقيل وقصة Relaxed للشتا" : "قطن تقيل وقصة Boxy أوفرسايز للصيف والخروجات";
    return `• ${p.title} — ${p.price} جنيه: ${p.descAr || kind}`;
  }

  function compareResponse(q, inventory) {
    const available = inventory.filter((p) => p.stock > 0);
    state.lastIds = [];
    if (!available.length) return catalogResponse(inventory);

    const byAlias = q.productIds
      .map((id) => available.find((p) => p.id === id))
      .filter(Boolean);
    if (byAlias.length >= 2) {
      const [a, b] = byAlias;
      const cheaper = a.price <= b.price ? a : b;
      const warmer = a.type === "hoodie" ? a : b.type === "hoodie" ? b : a;
      const lines = [
        `مقارنة سريعة بين «${a.title}» و«${b.title}» 🍒`,
        productLine(a),
        productLine(b),
        `• الاختيار الأوفر: ${cheaper.title} (${cheaper.price} جنيه).`,
        `• الاختيار الأدفأ: ${warmer.title}.`,
      ];
      if (a.sizes.join("/") === b.sizes.join("/")) lines.push(`الاتنين متاحين بمقاسات ${a.sizes.join(" / ")}.`);
      return {
        text: lines.join("\n"),
        productIds: [a.id, b.id],
        chips: ["اعمل لوك كامل", "عايز حاجة تانية", "المقاسات إيه؟"],
        actions: [{ label: "جدول المقاسات", action: "size-guide" }],
      };
    }

    if (q.types.includes("tee") && q.types.includes("hoodie")) {
      const tee = available.filter((p) => p.type === "tee").sort((a, b) => a.price - b.price)[0];
      const hood = available.filter((p) => p.type === "hoodie").sort((a, b) => a.price - b.price)[0];
      let text =
        "الفرق بين التيشيرت والهودي عندنا 🍒\n" +
        "• التيشيرت: قطن وزن ثقيل بقصة Oversized Boxy — خفيف ومناسب للصيف والخروجات اليومية.\n" +
        "• الهودي: فليس تقيل بقصة Relaxed — دافي ومناسب للشتا والستريت، وقطعة Statement.\n";
      if (tee) text += `• التيشيرت سعره ${tee.price} جنيه · متاح ${tee.sizes.join(" / ")}.\n`;
      if (hood) text += `• الهودي سعره ${hood.price} جنيه · متاح ${hood.sizes.join(" / ")}.\n`;
      text += "\nلو الجو حر أو عايز حاجة خفيفة → تيشيرت. لو برد أو عايز حاجة تقيلة → هودي. والاتنين مع بعض بيعملوا لوك كامل 🍒";
      const ids = [hood?.id, tee?.id].filter(Boolean);
      return {
        text,
        ...(ids.length ? { productIds: ids } : {}),
        chips: ["اعمل لوك كامل", "عايز هودي", "عايز تيشيرت", "الشحن بكام؟"],
        actions: [{ label: "جدول المقاسات", action: "size-guide" }],
      };
    }

    if (available.length >= 2) {
      const list = available.slice(0, 3);
      const text =
        `دي مقارنة سريعة بين القطع المتاحة حالياً 🍒\n` +
        list.map(productLine).join("\n") +
        "\n\nقولي الجو والمناسبة والميزانية وأنا أرشحلك الأنسب.";
      return {
        text,
        productIds: list.map((p) => p.id),
        chips: ["رشحلي لوك 🍒", "أرخص حاجة", "أفخم حاجة", "اعرض كل القطع"],
        actions: [{ label: "جدول المقاسات", action: "size-guide" }],
      };
    }
    return catalogResponse(inventory);
  }

  function whyResponse(q, inventory) {
    if (!state.lastIds.length) {
      return {
        text: "لسه ما رشحتش حاجة عشان أقولك سبب اختيارها 🍒 قولي ذوقك أو الميزانية أو المناسبة وأنا أرشحلك.",
        chips: DEFAULT_CHIPS,
      };
    }
    const items = state.lastIds.map((id) => inventory.find((p) => p.id === id)).filter(Boolean);
    if (!items.length) return RESPONSES.fallback();
    const lines = items.map((p) => `• «${p.title}»: ${productReason(p, q)}. ${p.descAr || ""}`.trim());
    return {
      text: `اختياري ليك كان مبني على 🍒\n${lines.join("\n")}\n\nلو تحب أغيّر اللون أو الستايل أو الميزانية قولي.`,
      productIds: items.map((p) => p.id),
      chips: ["عايز حاجة تانية", "ايه الألوان المتاحة؟", "اعرض كل القطع"],
    };
  }

  function priceResponse(inventory) {
    const available = inventory.filter((p) => p.stock > 0);
    if (state.lastIds.length) {
      const items = state.lastIds.map((id) => inventory.find((p) => p.id === id)).filter(Boolean);
      if (items.length) {
        const lines = items.map((p) => `• ${p.title} — ${p.price} جنيه`);
        const total = items.reduce((sum, p) => sum + p.price, 0);
        const text = items.length > 1
          ? `سعر اللوك اللي رشحتهولك 🍒\n${lines.join("\n")}\nالإجمالي: ${total} جنيه + الشحن 60 جنيه.`
          : `سعر «${items[0].title}» ${items[0].price} جنيه 🍒 والشحن 60 جنيه لكل الأوردر.`;
        return {
          text,
          productIds: items.map((p) => p.id),
          chips: ["ضيفه للسلة", "اعرض كل القطع", "الشحن بكام؟"],
        };
      }
    }
    if (!available.length) return catalogResponse(inventory);
    const prices = available.map((p) => p.price);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    return {
      text:
        `الأسعار عندنا 🍒\n${available.map((p) => `• ${p.title} — ${p.price} جنيه`).join("\n")}\n` +
        `يعني من ${min} لـ ${max} جنيه، والشحن ثابت 60 جنيه لكل الأوردر.`,
      productIds: available.map((p) => p.id),
      chips: ["رشحلي في حدود 800 جنيه", "أرخص حاجة", "اعرض كل القطع"],
    };
  }

  function colorsResponse(inventory) {
    const available = inventory.filter((p) => p.stock > 0);
    if (!available.length) return catalogResponse(inventory);
    const byColor = new Map();
    available.forEach((p) => {
      if (!byColor.has(p.color)) byColor.set(p.color, []);
      byColor.get(p.color).push(p);
    });
    const lines = [...byColor.entries()].map(([c, arr]) =>
      `• ${COLOR_LABELS[c] || c}: ${arr.map((p) => `${p.title} (${p.price} جنيه)`).join("، ")}`);
    return {
      text:
        `الألوان المتاحة حالياً في الدروب 🍒\n${lines.join("\n")}\n\n` +
        "مفيش ألوان تانية غير دي حالياً؛ قولي اللون أو الستايل اللي بتحبه وأنا أرشحلك.",
      productIds: available.map((p) => p.id),
      chips: ["عايز حاجة سودة", "عايز حاجة بيج", "عايز حاجة كريمي", "رشحلي لوك 🍒"],
    };
  }

  function wantsResponse(inventory) {
    const available = inventory.filter((p) => p.stock > 0);
    const colors = [...new Set(available.map((p) => COLOR_LABELS[p.color]).filter(Boolean))];
    return {
      text:
        "من عينيا 🍒 عشان أرشحلك الأنسب، قولي:\n" +
        "• تحب تيشيرت ولا هودي؟\n" +
        `• اللون المفضل (${colors.join(" / ") || "أسود / بيج / كريمي"})\n` +
        "• المناسبة أو الجو (شتا / صيف / خروجة / ستريت)\n" +
        "• وميزانيتك لو في حدود معينة",
      chips: ["رشحلي لوك 🍒", "عايز هودي", "عايز تيشيرت", "اعرض كل القطع"],
    };
  }

  function readStoredCart() {
    try {
      const raw = window.localStorage.getItem("kreezz_cart_v2");
      const list = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(list)) return [];
      return list
        .filter((it) => it && typeof it.id === "string")
        .map((it) => ({
          id: it.id,
          title: String(it.title || it.id),
          price: Math.max(0, Number(it.price) || 0),
          img: String(it.img || ""),
          size: String(it.size || ""),
          qty: Math.max(1, Math.round(Number(it.qty) || 1)),
        }));
    } catch {
      return [];
    }
  }

  function cartData() {
    const api = store();
    let items = [];
    let totals = null;
    try { items = api?.getCart?.() || []; } catch { items = []; }
    try { totals = api?.getTotals?.() || null; } catch { totals = null; }
    if (!api && STANDALONE) items = readStoredCart();
    if (!Array.isArray(items)) items = [];
    if (!totals) {
      const qty = items.reduce((s, it) => s + (Number(it.qty) || 1), 0);
      const subtotal = items.reduce((s, it) => s + (Number(it.price) || 0) * (Number(it.qty) || 1), 0);
      const shipping = items.length ? 60 : 0;
      totals = { qty, subtotal, shipping, total: subtotal + shipping };
    }
    return { items, totals };
  }

  function standaloneCartResponse(q) {
    const { items, totals } = cartData();
    const isCheckout = Boolean(q?.checkout);
    const base = "السلة وإتمام الطلب موجودين في صفحة المتجر 🍒";
    if (!items.length) {
      return {
        text: `${base}\nالسلة فاضية دلوقتي — تحب أرشحلك لوك أو قطعة نضيفها؟`,
        actions: [{ label: "افتح المتجر", href: "index.html" }],
        chips: ["رشحلي لوك 🍒", "اعرض كل القطع", "الشحن بكام؟"],
      };
    }
    const summary = cartSummaryText(items, totals);
    const cartWaMsg = `أهلًا KREEZZ 🍒 عندي استفسار عن طلبي: ${items.map((it) => `${it.title} (${it.size})${(Number(it.qty) || 1) > 1 ? ` × ${it.qty}` : ""}`).join("، ")} — الإجمالي ${totals.total} جنيه`;
    return {
      text:
        `${base}\n\n${summary}\n\n` +
        (isCheckout
          ? "اضغط «افتح السلة في المتجر» وكمّل بياناتك لتأكيد الأوردر."
          : "تقدر تكمّل الطلب أو تشيل قطعة من صفحة المتجر."),
      actions: [
        { label: "افتح السلة في المتجر", href: "index.html?open=cart" },
        { label: "استفسر على واتساب", href: waLink(cartWaMsg) },
      ],
      chips: ["اعرض كل القطع", "الشحن بكام؟", "طرق الدفع"],
    };
  }

  function cartSummaryText(items, totals) {
    const lines = items.map((it) => {
      const n = Number(it.qty) || 1;
      const price = Number(it.price) || 0;
      return `• ${it.title} — مقاس ${it.size}${n > 1 ? ` × ${n}` : ""} — ${price * n} جنيه`;
    });
    return `🛒 السلة فيها ${totals.qty} قطعة:\n${lines.join("\n")}\n\n` +
      `القطع: ${totals.subtotal} جنيه\nالشحن: ${totals.shipping} جنيه\nالإجمالي: ${totals.total} جنيه`;
  }

  function cartHelpResponse(q) {
    const text = q.cartClearHelp === "clear"
      ? "لمسح كل القطع من السلة 🛒 افتح السلة واضغط «مسح السلة»، أو قولي «امسح السلة» وأنا أفضيها لك."
      : "تشيل قطعة من السلة 🛒 افتح السلة واضغط علامة الحذف على القطعة، أو قولي مثلاً «شيل الهودي من السلة» وأنا أشيلها.";
    return {
      text,
      actions: [{ label: "افتح السلة", action: "open-cart" }],
      chips: ["السلة فيها إيه؟", "امسح السلة", "أكد الطلب"],
    };
  }

  function cartResponse(q) {
    const { items, totals } = cartData();
    const howOpen = /(?:^|\s)(?:ازاي|ازاى|طريقه|طريقة|خطوات|how|فين|افتح)(?=\s|$|[،,.!؟?])/.test(q.s);
    if (!items.length) {
      if (howOpen) {
        return {
          text: "تقدر تفتح السلة من أيقونة السلة 🛒 فوق في الصفحة أو من الزرار اللي تحت. وهي فاضية دلوقتي — تحب أرشحلك قطعة أو لوك نحطه فيها؟",
          actions: [{ label: "افتح السلة", action: "open-cart" }],
          chips: ["رشحلي لوك 🍒", "اعرض كل القطع", "عايز هودي"],
        };
      }
      return {
        text: "السلة فاضية دلوقتي 🍒 تحب أرشحلك قطعة أو لوك تحطه فيها؟",
        chips: ["رشحلي لوك 🍒", "اعرض كل القطع", "عايز هودي", "عايز تيشيرت"],
      };
    }
    const summary = cartSummaryText(items, totals);
    const cartWaMsg = `أهلًا KREEZZ 🍒 عندي استفسار عن طلبي: ${items.map((it) => `${it.title} (${it.size})${(Number(it.qty) || 1) > 1 ? ` × ${it.qty}` : ""}`).join("، ")} — الإجمالي ${totals.total} جنيه`;
    return {
      text: q.cartTotal
        ? `${summary}\n\nالشحن ثابت 60 جنيه لكل أوردر. تحب تكمّل الطلب؟`
        : `${summary}\n\nتحب تشيل حاجة من السلة، ولا تكمّل الطلب؟`,
      actions: [
        { label: "افتح السلة", action: "open-cart" },
        { label: "استفسر على واتساب", href: waLink(cartWaMsg) },
      ],
      chips: ["أكد الطلب", "الشحن بكام؟", "اعرض كل القطع"],
    };
  }

  function cartClearResponse() {
    const api = store();
    const { items } = cartData();
    if (!items.length) {
      return {
        text: "السلة فاضية أصلاً 🍒 تحب أرشحلك حاجة؟",
        chips: ["رشحلي لوك 🍒", "اعرض كل القطع"],
      };
    }
    let ok = false;
    try {
      if (typeof api?.clearCart === "function") ok = Boolean(api.clearCart());
    } catch { ok = false; }
    if (!ok) {
      return {
        text: "للأسف ماقدرتش أمسح السلة دلوقتي 🍒 افتح السلة وامسح القطع منها.",
        actions: [{ label: "افتح السلة", action: "open-cart" }],
        chips: ["اعرض كل القطع"],
      };
    }
    return {
      text: `تم مسح كل القطع من السلة (${items.length} ${items.length === 1 ? "قطعة" : "قطع"}) 🍒 تحب أرشحلك حاجة جديدة؟`,
      chips: ["اعرض كل القطع", "رشحلي لوك 🍒", "عايز هودي"],
    };
  }

  function removeCartResponse(q, inventory) {
    const api = store();
    const { items } = cartData();
    if (!items.length) {
      return {
        text: "السلة فاضية أصلاً، مفيش حاجة أشيلها 🍒",
        chips: ["رشحلي لوك 🍒", "اعرض كل القطع"],
      };
    }
    if (typeof api?.removeFromCart !== "function") {
      return {
        text: "افتح السلة وامسح القطعة منها 🍒",
        actions: [{ label: "افتح السلة", action: "open-cart" }],
        chips: ["السلة فيها إيه؟"],
      };
    }
    const hasFilter = Boolean(q.productId || q.type || q.color || q.unsupportedColor || q.size);
    const matches = (it) => {
      const p = inventory.find((x) => x.id === it.id);
      if (q.productId && it.id !== q.productId) return false;
      if (q.type && (!p || p.type !== q.type)) return false;
      if (q.color && (!p || !matchesColor(p, q.color))) return false;
      if (q.unsupportedColor && (!p || p.color !== q.unsupportedColor)) return false;
      if (q.size && it.size !== q.size) return false;
      return true;
    };
    let targets = [];
    if (hasFilter) {
      targets = items.filter(matches);
      if (!targets.length) {
        return {
          text:
            `مفيش في السلة حاجة مطابقة${q.size ? ` بمقاس ${q.size}` : ""} 🍒 السلة فيها:\n` +
            `${items.map((it) => `• ${it.title} — مقاس ${it.size}`).join("\n")}\n\nقولي اسم القطعة أو لونها/نوعها اللي أشيلها.`,
          actions: [{ label: "افتح السلة", action: "open-cart" }],
          chips: ["السلة فيها إيه؟", "أكد الطلب", "اعرض كل القطع"],
        };
      }
    } else if (state.lastIds.length) {
      targets = items.filter((it) => state.lastIds.includes(it.id));
    }
    if (!targets.length) {
      return {
        text: "قولي القطعة اللي تحب أشيلها من السلة (مثلاً «شيل الهودي من السلة» أو «شيل التيشيرت»).",
        actions: [{ label: "افتح السلة", action: "open-cart" }],
        chips: ["السلة فيها إيه؟", "امسح السلة"],
      };
    }
    const removed = [];
    for (const it of targets) {
      let ok = false;
      try { ok = Boolean(api.removeFromCart(it.id, it.size)); } catch { ok = false; }
      if (ok) removed.push(`${it.title} (${it.size})`);
    }
    if (!removed.length) {
      return {
        text: "للأسف ماقدرتش أشيل القطعة من السلة دلوقتي 🍒 جرّب من جوه السلة.",
        actions: [{ label: "افتح السلة", action: "open-cart" }],
        chips: ["السلة فيها إيه؟"],
      };
    }
    const after = cartData();
    let text = `شلت من السلة 🍒 ${removed.join("، ")}`;
    if (after.items.length) {
      const t = after.totals;
      text += `\n\nالسلة دلوقتي فيها ${t.qty} قطعة — الإجمالي ${t.total} جنيه (منها شحن ${t.shipping} جنيه).`;
    } else {
      text += "\n\nالسلة بقت فاضية 🍒 تحب أرشحلك حاجة تانية؟";
    }
    return {
      text,
      actions: [{ label: "افتح السلة", action: "open-cart" }],
      chips: after.items.length ? ["السلة فيها إيه؟", "أكد الطلب", "عايز حاجة تانية"] : ["رشحلي لوك 🍒", "اعرض كل القطع"],
    };
  }

  function checkoutResponse() {
    const { items, totals } = cartData();
    if (!items.length) {
      return {
        text: "السلة فاضية لسه 🍒 اختار قطعة أو لوك الأول وأضفه للسلة، وبعدها نكمّل الطلب خطوة بخطوة.",
        chips: ["رشحلي لوك 🍒", "اعرض كل القطع", "عايز هودي", "عايز تيشيرت"],
      };
    }
    return {
      text:
        `${cartSummaryText(items, totals)}\n\n` +
        "عشان تكمّل الطلب: اضغط «افتح السلة» واكتب الاسم ورقم الموبايل والعنوان، وبعدها اضغط تأكيد الطلب. " +
        "الأوردر هيتسجل تلقائياً في النظام، والشحن 60 جنيه بيتحوّل مقدماً على المحفظة الإلكترونية 01276163965 والباقي كاش عند الاستلام.",
      actions: [
        { label: "افتح السلة", action: "open-cart" },
        { label: "استفسر على واتساب", href: waLink(`أهلًا KREEZZ 🍒 عندي استفسار قبل تأكيد طلبي: ${items.map((it) => `${it.title} (${it.size})${(Number(it.qty) || 1) > 1 ? ` × ${it.qty}` : ""}`).join("، ")} — الإجمالي ${totals.total} جنيه`) },
        { label: "تتبع الأوردر", href: "track.html" },
      ],
      chips: ["طرق الدفع", "الشحن بكام؟", "الاسترجاع"],
    };
  }

  function stockResponse(q, inventory) {
    const available = inventory.filter((p) => p.stock > 0);
    const hasFilter = Boolean(q.productId || q.type || q.color || q.unsupportedColor || q.size || q.sizeUnsupported);
    const wantedSize = q.size || q.sizeUnsupported || null;

    if (!hasFilter) {
      if (state.lastIds.length) {
        const items = state.lastIds.map((id) => inventory.find((p) => p.id === id)).filter(Boolean);
        if (items.length) {
          const lines = items.map((p) => p.stock > 0
            ? `• «${p.title}» متوفر ✅ — متبقي ${p.stock} قطع · المقاسات: ${p.sizes.join(" / ")}`
            : `• «${p.title}» خلص من المخزون حالياً ❌`);
          const ids = items.filter((p) => p.stock > 0).map((p) => p.id);
          return {
            text: `للتوضيح 🍒\n${lines.join("\n")}`,
            ...(ids.length ? { productIds: ids } : {}),
            chips: ids.length ? ["ضيفه للسلة", "اعرض كل القطع", "عايز حاجة تانية"] : ["اعرض كل القطع", "عايز حاجة تانية"],
          };
        }
      }
      if (!available.length) {
        return {
          text: "للأسف كل قطع الدروب خلصت من المخزون حالياً 🍒 تابعنا على واتساب 01276163965 أو إنستجرام @kreezz777 عشان تعرف أول ما الدروب الجديد ينزل.",
          chips: ["طرق التواصل", "الاسترجاع"],
        };
      }
      const lines = available.map((p) => `• ${p.title} — ${p.price} جنيه · متبقي ${p.stock} · مقاسات ${p.sizes.join(" / ")}`);
      return {
        text: `أيوه في قطع متاحة دلوقتي 🍒\n${lines.join("\n")}\n\nقولي القطعة أو المقاس اللي تسأل عليه.`,
        productIds: available.map((p) => p.id),
        chips: ["اعرض كل القطع", "عايز هودي", "عايز تيشيرت", "الشحن بكام؟"],
        actions: [{ label: "جدول المقاسات", action: "size-guide" }],
      };
    }

    let pool = inventory.slice();
    if (q.productId) pool = pool.filter((p) => p.id === q.productId);
    if (q.type) pool = pool.filter((p) => p.type === q.type);
    if (q.color) pool = pool.filter((p) => matchesColor(p, q.color));
    if (q.unsupportedColor) pool = pool.filter((p) => p.color === q.unsupportedColor);
    if (!q.productId && !q.type && !q.color && !q.unsupportedColor && state.lastIds.length) {
      const ctxPool = pool.filter((p) => state.lastIds.includes(p.id));
      if (ctxPool.length) pool = ctxPool;
    }

    const named = q.productId ? inventory.find((p) => p.id === q.productId) : null;
    const ck0 = q.color || q.unsupportedColor;
    let desc = "";
    if (named) desc = `«${named.title}»`;
    else if (q.type && ck0 && COLOR_LABELS[ck0]) desc = `${TYPE_DEF[q.type] || TYPE_AR[q.type]} ${COLOR_LABELS[ck0]}`;
    else if (q.type) desc = TYPE_DEF[q.type] || TYPE_AR[q.type];
    else if (ck0 && COLOR_LABELS[ck0]) desc = `اللون ${COLOR_LABELS[ck0]}`;
    const inStock = pool.filter((p) => p.stock > 0);
    const sizeOk = (p) => !wantedSize || p.sizes.includes(wantedSize);
    const matches = inStock.filter(sizeOk);

    if (matches.length) {
      const lead = wantedSize
        ? (desc
          ? `أيوه ${desc} متوفر بمقاس ${wantedSize} ✅`
          : `أيوه مقاس ${wantedSize} متوفر ✅`)
        : `أيوه ${desc || "الاختيار ده"} متوفر حالياً ✅`;
      const lines = matches.map((p) => `• ${p.title} — ${p.price} جنيه · متبقي ${p.stock} · المقاسات: ${p.sizes.join(" / ")}`);
      return {
        text: `${lead}\n${lines.join("\n")}`,
        productIds: matches.map((p) => p.id),
        chips: ["ضيفه للسلة", "المقاسات إيه؟", "الشحن بكام؟", "اعرض كل القطع"],
        actions: [{ label: "جدول المقاسات", action: "size-guide" }],
      };
    }

    if (inStock.length) {
      const sizes = [...new Set(inStock.flatMap((p) => p.sizes))];
      const orderedSizes = Object.keys(SIZE_ROWS).filter((s) => sizes.includes(s));
      sizes.forEach((s) => { if (!orderedSizes.includes(s)) orderedSizes.push(s); });
      const closest = wantedSize === "S" ? orderedSizes[0] : (wantedSize === "XXL" || wantedSize === "3XL") ? orderedSizes[orderedSizes.length - 1] : null;
      let text = `للأسف مقاس ${wantedSize} مش متوفر${desc ? " في " + desc : ""} حالياً 🍒\nالمقاسات المتاحة: ${orderedSizes.join(" / ")}`;
      if (closest) text += `\nأقرب مقاس متاح: ${closest}`;
      text += `\n\n${inStock.map((p) => `• ${p.title} — ${p.price} جنيه`).join("\n")}`;
      return {
        text,
        productIds: inStock.map((p) => p.id),
        chips: ["المقاسات إيه؟", "اعرض كل القطع"],
        actions: [
          { label: "جدول المقاسات", action: "size-guide" },
          { label: "اسأل عن المقاس واتساب", href: waLink(`أهلًا KREEZZ 🍒 عايز أعرف لما مقاس ${wantedSize}${desc ? ` في ${desc}` : ""} يرجع تاني`) },
        ],
      };
    }

    if (pool.length) {
      const rest = available.slice(0, 2);
      let text = `للأسف ${desc || "القطعة دي"} خلصت من المخزون حالياً ❌`;
      if (rest.length) {
        text += `\n\nبس في متاح دلوقتي:\n${rest.map((p) => `• ${p.title} — ${p.price} جنيه`).join("\n")}`;
      }
      text += "\n\nتابعنا على إنستجرام @kreezz777 أو واتساب 01276163965 عشان تعرف أول ما ترجع تاني.";
      return {
        text,
        ...(rest.length ? { productIds: rest.map((p) => p.id) } : {}),
        chips: ["اعرض كل القطع", "عايز حاجة تانية", "طرق التواصل"],
        actions: [
          { label: "اسأل عن رجوعه واتساب", href: waLink(`أهلًا KREEZZ 🍒 عايز أعرف لما ${desc || "القطعة"} ترجع تاني`) },
        ],
      };
    }

    const ck = q.unsupportedColor || q.color;
    let whyText;
    if (q.unsupportedColor) whyText = `مفيش اللون ${COLOR_LABELS[q.unsupportedColor] || q.unsupportedColor} في الدروب الحالي 🍒`;
    else if (q.productId) whyText = "القطعة دي مش موجودة في الدروب الحالي 🍒";
    else if (desc) whyText = `مفيش ${desc} في الدروب الحالي 🍒`;
    else whyText = "مفيش حاجة مطابقة في الدروب الحالي 🍒";
    const altPool = available.slice().sort((a, b) => {
      let sa = 0;
      let sb = 0;
      if (q.type) { sa += a.type === q.type ? 1 : 0; sb += b.type === q.type ? 1 : 0; }
      if (ck) { sa += a.color === ck ? 1 : 0; sb += b.color === ck ? 1 : 0; }
      return sb - sa;
    });
    const alts = altPool.slice(0, 3);
    let details = "";
    if (q.unsupportedColor) {
      const avColors = [...new Set(available.map((p) => COLOR_LABELS[p.color]).filter(Boolean))];
      if (avColors.length) details += `\nالألوان المتاحة حالياً: ${avColors.join(" / ")}.`;
    }
    if (wantedSize && available.length) {
      const allSizes = [...new Set(available.flatMap((p) => p.sizes))];
      details += `\nالمقاسات المتاحة حالياً: ${allSizes.join(" / ")}.`;
    }
    if (alts.length) details += `\n\nدي الاختيارات المتاحة:\n${alts.map((p) => `• ${p.title} — ${p.price} جنيه`).join("\n")}`;
    return {
      text: `${whyText}${details}`,
      ...(alts.length ? { productIds: alts.map((p) => p.id) } : {}),
      chips: ["اعرض كل القطع", "عايز حاجة تانية", "الشحن بكام؟"],
    };
  }

  function suitResponse(q, inventory) {
    const available = inventory.filter((p) => p.stock > 0);
    if (!available.length) return catalogResponse(inventory);
    let target = null;
    if (q.productId) target = available.find((p) => p.id === q.productId) || null;
    if (!target && (q.type || q.color)) {
      target = available.find((p) => (!q.type || p.type === q.type) && (!q.color || matchesColor(p, q.color))) || null;
    }
    if (!target && state.lastIds.length) {
      target = state.lastIds.map((id) => available.find((p) => p.id === id)).find(Boolean) || null;
    }
    if (!target) return null;
    state.lastIds = [target.id];

    const wantsWinter = q.styles.includes("winter") || /(شتا|شتاء|برد|بردان|دفا|winter|cold)/.test(q.s);
    const wantsSummer = q.styles.includes("summer") || /(صيف|حر|حراره|summer|hot)/.test(q.s);
    const goodWinter = target.tags.includes("winter");
    const goodSummer = target.tags.includes("summer") || target.tags.includes("light");
    let verdict = "";
    let alt = null;
    let altLead = "";

    if (wantsWinter) {
      if (goodWinter) {
        verdict = `أيوه «${target.title}» ينفع جداً للشتا 🍒 ${target.type === "hoodie" ? "خامته فليس تقيلة وقصته Relaxed دافية" : "خامته تقيلة"} وممكن تلبسه لوحده أو مع طبقة تحته في البرد.`;
      } else {
        alt = available.find((p) => p.tags.includes("winter") && p.id !== target.id) || null;
        altLead = "لو عايز حاجة أدفأ للشتا:";
        verdict = `«${target.title}» خفيف فمش هيدفيك لوحده في الشتا 🍒 ينفع كطبقة تحت هودي أو جاكيت، أو في الجو المعتدل.`;
      }
    } else if (wantsSummer) {
      if (goodSummer) {
        verdict = `أيوه «${target.title}» مناسب للصيف والجو الحر 🍒 ${target.type === "tee" ? "قطنه خفيف وقصته Boxy أوفرسايز مريحة" : "وخفيف نسبياً"} وينفع للخروجات الصيفية.`;
      } else {
        alt = available.find((p) => p.tags.includes("summer") && p.type === "tee" && p.id !== target.id)
          || available.find((p) => p.tags.includes("summer") && p.id !== target.id) || null;
        altLead = "لو عايز حاجة أخف للصيف:";
        verdict = `«${target.title}» تقيل شوية على الحر 🍒 الأفضل في الصيف التيشيرتات الخفيفة.`;
      }
    } else if (q.occasion && OCCASION_LABELS[q.occasion]) {
      const pref = OCCASION_STYLES[q.occasion] || [];
      const fit = pref.some((st) => target.tags.includes(st)) && !(q.occasion === "formal" && target.type === "hoodie");
      if (fit) {
        verdict = `أيوه «${target.title}» ينفع جداً لـ${OCCASION_LABELS[q.occasion]} 🍒 ${target.descAr || productReason(target, q)}.`;
      } else {
        alt = available.find((p) => p.id !== target.id && pref.some((st) => p.tags.includes(st)) && !(q.occasion === "formal" && p.type === "hoodie")) || null;
        altLead = `لو عايز اختيار أنسب لـ${OCCASION_LABELS[q.occasion]}:`;
        verdict = `«${target.title}» ممكن يمشي بس مش الأفضل لـ${OCCASION_LABELS[q.occasion]} لوحده 🍒`;
      }
    } else {
      const reasons = target.descAr || target.note || "قطعة عملية ومريحة";
      verdict = `أيوه «${target.title}» ينفع في اللبس اليومي والخروجات 🍒 ${reasons}.`;
    }

    const ids = [target.id];
    let text = verdict;
    if (alt) {
      ids.push(alt.id);
      text += `\n\n${altLead}\n• ${alt.title} — ${alt.price} جنيه: ${alt.descAr || "اختيار مناسب"}`;
    }
    return {
      text,
      productIds: ids,
      chips: ["ضيفه للسلة", "اعرض كل القطع", "الشحن بكام؟"],
      actions: [{ label: "جدول المقاسات", action: "size-guide" }],
    };
  }

  function giftResponse(inventory) {
    const available = inventory.filter((p) => p.stock > 0);
    if (!available.length) return catalogResponse(inventory);
    const cleanTee = available.find((p) => p.tags.includes("clean") && p.type === "tee") || available.find((p) => p.type === "tee");
    const hoodie = available.find((p) => p.type === "hoodie");
    const ids = [cleanTee?.id, hoodie?.id].filter(Boolean);
    let text = "لو هدية، دي أحلى اختيارات جاهزة من الدروب الحالي 🍒\n";
    if (cleanTee) text += `• «${cleanTee.title}» — ${cleanTee.price} جنيه: شيك وناعم ومناسب لكل الأذواق.\n`;
    if (hoodie) text += `• «${hoodie.title}» — ${hoodie.price} جنيه: قطعة Statement دافية وفخمة.\n`;
    text += "\nكل القطع Unisex ومتاحة بمقاسات M / L / XL، والشحن ثابت 60 جنيه.\nقولي ميزانيتك أو مقاس اللي هتقدمله الهدية وأنا أظبطلك الاختيار.";
    return {
      text,
      productIds: ids,
      chips: ["المقاسات إيه؟", "عايز حاجة في حدود 600 جنيه", "الشحن بكام؟", "اعرض كل القطع"],
      actions: [{ label: "جدول المقاسات", action: "size-guide" }],
    };
  }

  function formatOrderForChat(order, fallbackOrderId) {
    const orderId = String(order.id || fallbackOrderId || "").trim();
    const status = order.orderStatus || "جديد";
    const statusMeta = {
      "جديد": { emoji: "🆕", note: "أوردرك اتسجل عندنا وهنبدأ تجهيزه قريب." },
      "قيد التجهيز": { emoji: "📦", note: "بنحضر أوردرك دلوقتي." },
      "خرج للشحن": { emoji: "🚚", note: "أوردرك خرج للشحن ومع المندوب." },
      "تم التسليم": { emoji: "✅", note: "أوردرك اتسلم — نورت KREEZZ!" },
      "ملغي": { emoji: "❌", note: "الأوردر ده ملغي — لو حابب تعرف السبب كلّمنا واتساب." },
      "تعذر التسليم": { emoji: "⚠️", note: "تعذر تسليم الأوردر وهنكلمك على واتساب لإعادة جدولته." },
    };
    const meta = statusMeta[status] || { emoji: "🍒", note: "" };
    const lines = [`حالة أوردر ${orderId}: ${status} ${meta.emoji}`];
    if (meta.note) lines.push(meta.note);
    if (order.createdAt) {
      try {
        const d = new Date(order.createdAt);
        if (!Number.isNaN(d.getTime())) {
          lines.push(`اتعمل في ${d.toLocaleString("ar-EG", { dateStyle: "medium", timeStyle: "short" })}`);
        }
      } catch {}
    }
    const items = Array.isArray(order.items) ? order.items : [];
    if (items.length) {
      lines.push("", "القطع:");
      items.forEach((it) => {
        const qty = Number(it.qty || 1);
        lines.push(`• ${it.name || it.title || "قطعة"} — مقاس ${it.size || "-"}${qty > 1 ? ` × ${qty}` : ""}`);
      });
    }
    const subtotal = Number(order.subtotal || 0);
    const discount = Number(order.discount || 0);
    const shippingFee = Number(order.shippingFee ?? 60) || 0;
    const productsTotal = Number(order.total ?? subtotal) || 0;
    const grand = productsTotal + shippingFee;
    if (grand > 0 || shippingFee > 0) {
      const discountPart = discount > 0 ? `، بعد خصم ${discount} جنيه` : "";
      lines.push("", `الإجمالي: ${grand} جنيه (منها شحن ${shippingFee} جنيه${discountPart}).`);
    }
    const method = String(order.paymentMethod || "");
    const transfer = String(order.transferStatus || "");
    if (method === "محفظة إلكترونية" && transfer !== "كاش عند الاستلام") {
      lines.push(`الشحن على المحفظة الإلكترونية: ${transfer === "تم التحويل" ? "تم التحويل ✅" : "في انتظار تحويل الشحن"} · ثمن المنتجات كاش عند الاستلام.`);
    } else if (method || transfer) {
      lines.push(`طريقة الدفع: ${method || "-"}${transfer ? ` · حالة الدفع: ${transfer}` : ""}`);
    }
    return {
      text: lines.join("\n"),
      actions: [
        {
          label: "كلّمنا واتساب",
          href: waLink(`أهلًا KREEZZ 🍒 محتاج مساعدة في أوردر ${orderId}${status ? ` (${status})` : ""}`),
        },
        {
          label: "صفحة التتبع",
          href: `track.html?order=${encodeURIComponent(orderId)}`,
        },
      ],
      chips: ["ازاي أطلب؟", "الاسترجاع", "الشحن بكام؟"],
    };
  }

  async function trackResponse(q) {
    const pending = tracking.awaiting ? tracking : { orderId: null, phone: null, awaiting: false };
    const orderId = q.orderId || pending.orderId;
    const phone = q.phone || pending.phone;

    if (!orderId && !phone) {
      tracking = { orderId: null, phone: null, awaiting: true };
      return {
        text:
          "عشان أتابعلك أوردرك 🍒 اكتبلي رقم الأوردر (بيبدأ بـ KZ-) ورقم الموبايل اللي طلبت بيه في رسالة واحدة، أو من صفحة تتبع الأوردر.",
        actions: [
          { label: "افتح صفحة التتبع", href: "track.html" },
          { label: "ازاي أطلب؟", href: "policies.html" },
        ],
        chips: ["ازاي أطلب؟", "الاسترجاع", "الشحن بكام؟"],
      };
    }
    if (orderId && !phone) {
      tracking = { orderId, phone: null, awaiting: true };
      return {
        text: `تمام، رقم الأوردر ${orderId} 🍒 ابعتلي دلوقتي رقم الموبايل اللي طلبت بيه عشان أتأكد وأقولك حالة الأوردر.`,
        chips: [],
      };
    }
    if (phone && !orderId) {
      tracking = { orderId: null, phone, awaiting: true };
      return {
        text: "تمام 🍒 ابعتلي رقم الأوردر (بيبدأ بـ KZ-) عشان أكمللك التتبع.",
        chips: [],
      };
    }

    tracking = { orderId: null, phone: null, awaiting: false };
    let order = null;
    let loadError = null;
    try {
      const api = await withTimeout(import("./supabase-client.js"), 10000);
      order = await withTimeout(api.dbTrackOrder(orderId, phone), 10000);
    } catch (err) {
      loadError = err;
    }
    if (!order) {
      const local = findLocalOrder(orderId, phone);
      if (local) order = local;
    }
    if (order) return formatOrderForChat(order, orderId);

    const trackHref = `track.html?order=${encodeURIComponent(orderId)}`;
    if (loadError) {
      tracking = { orderId, phone: null, awaiting: true };
      return {
        text:
          "حصلت مشكلة وإحنا بنجيب حالة الأوردر 🍒 جرّب تبعت رقم الموبايل تاني بعد شوية، أو افتح صفحة تتبع الأوردر.",
        actions: [
          { label: "افتح صفحة التتبع", href: trackHref },
          { label: "كلّمنا واتساب", href: waLink(`أهلًا KREEZZ 🍒 محتاج مساعدة في أوردر ${orderId}`) },
        ],
        chips: ["ازاي أطلب؟", "الاسترجاع", "طرق التواصل"],
      };
    }
    tracking = { orderId, phone: null, awaiting: true };
    return {
      text:
        `مفيش أوردر بالبيانات دي 🍒 اتأكد إن رقم الأوردر ${orderId} ورقم الموبايل اللي طلبت بيه صح وجرّب تاني.`,
      actions: [
        { label: "افتح صفحة التتبع", href: trackHref },
        { label: "كلّمنا واتساب", href: waLink(`أهلًا KREEZZ 🍒 عايز أستفسر عن أوردر ${orderId}`) },
      ],
      chips: ["ازاي أطلب؟", "الاسترجاع", "طرق التواصل"],
    };
  }

  async function respondTo(rawText) {
    const q = parseIntent(rawText);
    if (q.reset) resetState();
    if (tracking.awaiting && !q.orderId && !q.phone && !q.track && !q.reset) {
      tracking = { orderId: null, phone: null, awaiting: false };
    }
    const inventory = getInventory();
    const hi = /(?:^|\s)(?:ال)?سلام\s+عليكم/.test(q.s) ? "وعليكم السلام ورحمة الله 🌸" : "أهلًا بيك 🍒";
    const withGreeting = (res) => (q.greeting && res ? { ...res, text: `${hi}\n${res.text}` } : res);

    const negSignals = Boolean(q.neg.types.length || q.neg.colors.length || q.neg.styles.length);
    const hasPreferenceSignals = Boolean(
      q.type || q.color || q.unsupportedColor || q.styles.length || q.occasion ||
      q.budget || q.budgetMin || q.cheap || q.premium || q.combo || q.single ||
      q.surprise || q.clearBudget || q.exclude || q.productId || negSignals
    );
    const hasRecSignals = Boolean(hasPreferenceSignals || q.size || q.body);
    const strongRec = Boolean(
      q.color || q.unsupportedColor || q.styles.length || q.occasion ||
      q.budget || q.budgetMin || q.cheap || q.premium || q.combo || q.single ||
      q.size || q.body || q.surprise || q.clearBudget || q.exclude || q.productId || negSignals
    );
    const useRec = hasRecSignals && !(q.fabricAsk && !strongRec);

    if (q.add) {
      const wantsSpecific = Boolean(q.type || q.color || q.unsupportedColor || q.productId ||
        q.styles.length || q.occasion || q.budget || q.cheap || q.premium || q.combo || q.exclude || negSignals);
      if (wantsSpecific) {
        updateStateFromQuery(q, inventory);
        const target = selectTargets(q, inventory);
        if (target.length) state.lastIds = target;
      }
      return handleAdd(q);
    }

    // Cart management
    if (STANDALONE && (q.cartClearHelp || q.cartClear || q.removeCart || q.cartAsk || q.cartTotal || q.checkout)) {
      return standaloneCartResponse(q);
    }
    if (q.cartClearHelp) return cartHelpResponse(q);
    if (q.cartClear) return cartClearResponse();
    if (q.removeCart) return removeCartResponse(q, inventory);
    if (q.cartAsk || q.cartTotal) return cartResponse(q);
    if (q.checkout) return checkoutResponse();

    if (q.completeLook) return withGreeting(completeLookResponse(q, inventory));

    const policy = [];
    if (q.track) policy.push(await trackResponse(q));
    if (q.returns) policy.push(RESPONSES.returns());
    if (q.ordering) policy.push(RESPONSES.ordering());
    if (q.deliveryTime || q.gov) policy.push(RESPONSES.delivery(q));
    else if (q.shipping) policy.push(RESPONSES.shipping());
    if (q.payment) policy.push(RESPONSES.payment());
    if (q.contact) policy.push(RESPONSES.contact());
    if (q.haggle) policy.push(RESPONSES.haggle());
    else if (q.promo) policy.push(RESPONSES.promo());
    if (q.identity) policy.push(RESPONSES.identity());
    if (q.privacy) policy.push(RESPONSES.privacy());
    if (q.hours) policy.push(RESPONSES.hours());
    if (q.storeInfo) policy.push(RESPONSES.storeInfo());
    if (q.care) policy.push(RESPONSES.care());
    if (q.wholesale) policy.push(RESPONSES.wholesale());
    if (q.restock) policy.push(RESPONSES.restock());
    if (q.cancelOrder) policy.push(RESPONSES.cancelOrder(q));
    if (q.complaint) policy.push(RESPONSES.complaint(q));
    if (q.gender) policy.push(RESPONSES.gender());
    if (q.authentic) policy.push(RESPONSES.authentic());

    if (q.track || q.returns || q.ordering || q.contact || q.cancelOrder || q.complaint) {
      return mergeResponses(policy);
    }

    if (q.sizeQuestion) policy.push(RESPONSES.sizeGuide(q));
    else if (q.sizeUnsupported && !hasRecSignals && !q.stockAsk) policy.push(RESPONSES.sizeGuide(q));

    if (q.fabric && (!hasRecSignals || q.fabricAsk)) policy.push(RESPONSES.fabric());
    if (q.help && !hasRecSignals) policy.push(RESPONSES.help());
    if (q.sizeQuestion && !hasPreferenceSignals) return mergeResponses(policy);

    // Stock / availability questions ("فيه مقاس L؟" / "فيه أسود؟" / "موجود؟")
    if (q.stockAsk && !q.compare && !(q.sizeQuestion && !q.size && !q.sizeUnsupported)) {
      const res = stockResponse(q, inventory);
      if (res) {
        const merged = policy.length ? mergeResponses([res, ...policy]) : res;
        return withGreeting(merged);
      }
    }

    // Suitability follow-ups ("ينفع للشتا؟" / "الباروك ينفع للفرح؟")
    const hasSuitTarget = Boolean(state.lastIds.length || q.productId || q.type || q.color);
    if (q.suit && hasSuitTarget && !q.wants && !q.compare && !q.cheap && !q.premium &&
      !q.combo && !q.budget && !q.exclude && !q.size && !q.sizeUnsupported) {
      const res = suitResponse(q, inventory);
      if (res) {
        const merged = policy.length ? mergeResponses([res, ...policy]) : res;
        return withGreeting(merged);
      }
    }

    const wantsCompare = q.compare && !(q.sizeQuestion && !q.types.length && !q.productIds.length);
    if (wantsCompare) return mergeResponses([...policy, compareResponse(q, inventory)]);

    // Gift recommendations (unless user gave specific filters -> handled by normal recommendation)
    if (q.gift && !strongRec) {
      const res = giftResponse(inventory);
      const merged = policy.length ? mergeResponses([res, ...policy]) : res;
      return withGreeting(merged);
    }

    if (useRec) {
      updateStateFromQuery(q, inventory);
      const rec = state.combo ? comboResponse(q, inventory) : singleResponse(q, inventory);
      const merged = policy.length ? mergeResponses([rec, ...policy]) : rec;
      return withGreeting(merged);
    }

    if (policy.length) return mergeResponses(policy);

    if (q.reset) {
      return {
        text: "تمام، بدأنا من الأول 🍒 قولي ذوقك أو المناسبة أو ميزانيتك وأنا أرشحلك أنسب اختيار.",
        chips: DEFAULT_CHIPS,
        clearHistory: true,
      };
    }

    if (q.why) return whyResponse(q, inventory);
    if (q.priceAsk) return priceResponse(inventory);
    if (q.colorsAsk) return colorsResponse(inventory);
    if (q.catalog) return catalogResponse(inventory);
    if (q.design) return designResponse(inventory);
    if (q.gift) return giftResponse(inventory);
    if (q.help) return RESPONSES.help();
    if (q.apology) return RESPONSES.apology();
    if (q.compliment) return RESPONSES.compliment();
    if (q.bye) return RESPONSES.bye();
    if (q.greeting) return RESPONSES.greeting();
    if (q.thanks) return RESPONSES.thanks();
    if (q.ack) return RESPONSES.ack();
    if (q.wants) return wantsResponse(inventory);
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
        <button type="button" class="kz-newchat" id="kzNewChat" aria-label="محادثة جديدة" title="محادثة جديدة">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>
        </button>
        <button type="button" class="kz-textsize" id="kzTextSize" data-size="0" aria-label="حجم الخط: عادي — اضغط للتغيير" title="حجم الخط: عادي — اضغط للتغيير">Aa</button>
        <button type="button" class="kz-close" id="kzClose" aria-label="إغلاق المحادثة">×</button>
      </header>
      <div class="kz-messages" id="kzMessages" role="log" aria-live="polite" aria-relevant="additions text"></div>
      <div class="kz-chips" id="kzChips" aria-label="اقتراحات" hidden></div>
      <form class="kz-form" id="kzForm" autocomplete="off">
        <input id="kzInput" class="kz-input" type="text" maxlength="300" dir="auto" placeholder="${INPUT_PLACEHOLDER}" aria-label="رسالتك لكريزة">
        <button type="button" class="kz-mic" id="kzMic" aria-label="الإدخال الصوتي" title="اسأل بصوتك" aria-pressed="false">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z"/><path d="M19 11a7 7 0 0 1-14 0"/><path d="M12 18v3"/><path d="M8 21h8"/></svg>
        </button>
        <button type="submit" class="kz-send" id="kzSend" aria-label="إرسال">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 3 10 14"/><path d="M21 3l-7 18-4-7-7-4z"/></svg>
        </button>
      </form>
      <p class="kz-status" id="kzStatus" role="status" aria-live="polite" hidden></p>
      <p class="kz-privacy">مساعد محلي 🍒 المحادثة محفوظة على جهازك — الإدخال الصوتي بيتحوّل لنص في المتصفح، وتتبع الأوردر بيستخدم رقم الأوردر والموبايل بس.</p>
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
  const newChatBtn = document.getElementById("kzNewChat");
  const textSizeBtn = document.getElementById("kzTextSize");
  const micBtn = document.getElementById("kzMic");
  const statusEl = document.getElementById("kzStatus");

  let isOpen = false;
  let busy = false;
  let chatEpoch = 0;
  let typingEl = null;
  let teaserTimer = null;
  let sharing = false;
  let textSize = 0;
  let recognition = null;
  let listening = false;
  let voiceSent = false;
  let statusTimer = null;
  const LISTEN_TEXT = "جاري الاستماع... اتكلم براحتك 🎤";
  loadChat();

  function scrollMessages() {
    window.requestAnimationFrame(() => {
      messagesEl.scrollTop = messagesEl.scrollHeight;
    });
  }

  function safeHref(href) {
    const value = String(href || "").trim();
    if (/^https?:\/\//i.test(value)) return value;
    if (/^(?:index\.html|track\.html|policies\.html)(?:[?#][^\s]*)?$/i.test(value)) return value;
    return "";
  }

  /* ------------------------------ Status line, text size, voice ------------------------------ */

  function hideStatus() {
    if (statusTimer) {
      window.clearTimeout(statusTimer);
      statusTimer = null;
    }
    if (!statusEl) return;
    statusEl.hidden = true;
    statusEl.textContent = "";
    statusEl.classList.remove("is-error");
  }

  function setStatus(text, { ms = 4500, error = false } = {}) {
    if (!statusEl) return;
    if (statusTimer) {
      window.clearTimeout(statusTimer);
      statusTimer = null;
    }
    statusEl.textContent = text;
    statusEl.classList.toggle("is-error", Boolean(error));
    statusEl.hidden = false;
    if (ms > 0) {
      statusTimer = window.setTimeout(() => {
        statusTimer = null;
        statusEl.hidden = true;
        statusEl.textContent = "";
        statusEl.classList.remove("is-error");
      }, ms);
    }
  }

  function applyTextSize() {
    root.dataset.textsize = String(textSize);
    if (textSizeBtn) {
      const label = `حجم الخط: ${TEXT_SIZE_LABELS[textSize]}`;
      textSizeBtn.dataset.size = String(textSize);
      textSizeBtn.title = `${label} — اضغط للتكرار`;
      textSizeBtn.setAttribute("aria-label", `${label} — اضغط للتكرار`);
    }
  }

  function loadTextSize() {
    try {
      const n = Number(window.localStorage.getItem(TEXT_SIZE_KEY));
      textSize = Number.isInteger(n) && n >= 0 && n <= TEXT_SIZE_LABELS.length - 1 ? n : 0;
    } catch {
      textSize = 0;
    }
    applyTextSize();
  }

  function setListeningState(on) {
    listening = Boolean(on);
    if (!micBtn) return;
    micBtn.classList.toggle("is-listening", listening);
    micBtn.setAttribute("aria-pressed", listening ? "true" : "false");
    micBtn.setAttribute("aria-label", listening ? "إيقاف الإدخال الصوتي" : "الإدخال الصوتي");
    micBtn.title = listening ? "إيقاف الاستماع" : "اسأل بصوتك";
  }

  function cancelVoice() {
    if (!recognition && !listening) return;
    const rec = recognition;
    recognition = null;
    setListeningState(false);
    try { rec?.abort?.(); } catch {}
    if (statusEl && statusEl.textContent === LISTEN_TEXT) hideStatus();
  }

  function stopVoice() {
    const rec = recognition;
    if (!rec) return;
    try { rec.stop(); } catch {}
  }

  function startVoice() {
    if (listening) {
      stopVoice();
      return;
    }
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Ctor) {
      setStatus("الإدخال الصوتي مش مدعوم في المتصفح ده — اكتب سؤالك عادي 🍒", { ms: 4500 });
      return;
    }
    if (typeof window.isSecureContext === "boolean" && !window.isSecureContext) {
      setStatus("الإدخال الصوتي محتاج اتصال آمن (HTTPS) — اكتب سؤالك عادي 🍒", { ms: 4500 });
      return;
    }
    let rec;
    try {
      rec = new Ctor();
    } catch {
      setStatus("مقدرتش أشغّل الإدخال الصوتي — اكتب سؤالك عادي 🍒", { ms: 4500, error: true });
      return;
    }
    recognition = rec;
    voiceSent = false;
    rec.lang = "ar-EG";
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      if (recognition !== rec) return;
      setListeningState(true);
      setStatus(LISTEN_TEXT, { ms: 0 });
    };

    rec.onresult = (event) => {
      if (recognition !== rec) return;
      let finalText = "";
      let interimText = "";
      try {
        const results = event?.results || [];
        const start = Number(event?.resultIndex) || 0;
        for (let i = start; i < results.length; i++) {
          const result = results[i];
          const chunk = String(result?.[0]?.transcript || "").trim();
          if (!chunk) continue;
          if (result.isFinal) finalText += `${finalText ? " " : ""}${chunk}`;
          else interimText += `${interimText ? " " : ""}${chunk}`;
        }
      } catch {}
      const shown = (finalText || interimText).replace(/\s+/g, " ").trim().slice(0, 300);
      if (shown) inputEl.value = shown;
      if (!finalText.trim()) return;
      const text = finalText.replace(/\s+/g, " ").trim().slice(0, 300);
      if (!text) return;
      voiceSent = true;
      recognition = null;
      setListeningState(false);
      hideStatus();
      try { rec.stop(); } catch {}
      if (!busy) {
        sendMessage(text);
      } else {
        inputEl.value = text;
        setStatus("الرد لسه جاي — اضغط إرسال بعد ما يخلص 🍒", { ms: 3000 });
      }
    };

    rec.onerror = (event) => {
      if (recognition !== rec) return;
      const code = String(event?.error || "");
      if (code === "aborted") return;
      recognition = null;
      setListeningState(false);
      let msg = "حصلت مشكلة في الإدخال الصوتي — اكتب سؤالك عادي 🍒";
      if (code === "not-allowed" || code === "service-not-allowed") {
        msg = "محتاج إذن الميكروفون عشان أسمعك 🎤 فعّل الإذن من إعدادات المتصفح أو اكتب سؤالك.";
      } else if (code === "no-speech") {
        msg = "مسمعتش حاجة 🍒 جرّب تاني أو اكتب سؤالك.";
      } else if (code === "audio-capture") {
        msg = "مفيش ميكروفون متاح 🎤 اكتب سؤالك عادي.";
      } else if (code === "network") {
        msg = "خدمة الإدخال الصوتي مش متاحة دلوقتي — اكتب سؤالك عادي 🍒";
      }
      setStatus(msg, { ms: 5500, error: true });
    };

    rec.onend = () => {
      if (recognition !== rec) return;
      recognition = null;
      setListeningState(false);
      if (!voiceSent && statusEl.textContent === LISTEN_TEXT) {
        hideStatus();
      }
    };

    try {
      rec.start();
    } catch {
      recognition = null;
      setListeningState(false);
      setStatus("مقدرتش أشغّل الإدخال الصوتي — اكتب سؤالك عادي 🍒", { ms: 4500, error: true });
    }
  }

  function currentLookProducts() {
    const inventory = getInventory();
    let ids = state.lastIds.filter((id) => inventory.some((p) => p.id === id));
    if (!ids.length) {
      for (let i = chatLog.length - 1; i >= 0; i--) {
        const m = chatLog[i];
        if (m && m.role === "bot" && Array.isArray(m.productIds) && m.productIds.length) {
          ids = m.productIds.slice(0, 3);
          break;
        }
      }
    }
    return ids
      .map((id) => inventory.find((p) => p.id === id))
      .filter(Boolean)
      .slice(0, 3);
  }

  function buildLookShareText(products) {
    const lines = products.map((p) => `• ${p.title} — ${p.price} جنيه`);
    return `لوك من KREEZZ 🍒\n${lines.join("\n")}\nالشحن 60 جنيه لكل أوردر · المقاسات M / L / XL\n${SHARE_URL}`;
  }

  async function shareLook() {
    if (sharing || busy) return;
    const products = currentLookProducts();
    if (!products.length) {
      pushMessage({
        role: "bot",
        text: "اختار لوك أو قطعة الأول من الدروب وأنا أجهزلك حاجة تشاركها 🍒",
      });
      renderChips(["رشحلي لوك 🍒", "اعرض كل القطع"]);
      return;
    }
    const text = buildLookShareText(products);
    const singles = products.length === 1;
    const waHref = `https://wa.me/?text=${encodeURIComponent(text)}`;
    const chips = singles ? ["ضيفه للسلة", "اعرض كل القطع"] : ["ضيف الاتنين للسلة", "اعرض كل القطع"];
    sharing = true;
    let outcome = "failed";
    try {
      if (typeof navigator.share === "function") {
        try {
          await navigator.share({ title: "لوك من KREEZZ 🍒", text, url: SHARE_URL });
          outcome = "shared";
        } catch (err) {
          if (err && err.name === "AbortError") return;
        }
      }
      if (outcome !== "shared") {
        try {
          if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            outcome = "copied";
          }
        } catch {
          outcome = "failed";
        }
      }
      let reply;
      if (outcome === "shared") {
        reply = "تم تجهيز اللوك للمشاركة 🍒 لو حابب تبعته على واتساب اضغط الزرار.";
      } else if (outcome === "copied") {
        const body = text.split("\n").slice(1).join("\n");
        reply = `نسختلك تفاصيل ${singles ? "القطعة" : "اللوك"} 📋 تقدر تلصقها في أي مكان:\n\n${body}`;
      } else {
        reply = `مقدرتش أنسخ تلقائياً 🍒 دي تفاصيل ${singles ? "القطعة" : "اللوك"} جاهزة للمشاركة:\n\n${text}`;
      }
      pushMessage({
        role: "bot",
        text: reply,
        actions: [{ label: "ابعته واتساب", href: waHref }],
      });
      renderChips(chips);
      if (isOpen) inputEl.focus({ preventScroll: true });
    } finally {
      sharing = false;
    }
  }

  function renderAction(action) {
    const label = esc(action.label || "");
    const href = safeHref(action.href);
    if (href) {
      const external = /^https?:\/\//i.test(href);
      return `<a class="kz-action kz-action-link" href="${esc(href)}"${external ? ' target="_blank" rel="noopener noreferrer"' : ""}>${label}</a>`;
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

  function rememberMessage(msg) {
    const entry = cleanMessageForSave(msg);
    if (!entry) return;
    chatLog.push(entry);
    if (chatLog.length > MAX_CHAT_LOG) chatLog = chatLog.slice(-MAX_CHAT_LOG);
  }

  function pushMessage(msg) {
    appendMessage(msg);
    if (replaying) return;
    rememberMessage(msg);
    saveChat();
  }

  function renderChips(chips, persist = true) {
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
    if (persist && !replaying) {
      currentChips = list.filter((c) => typeof c === "string").slice(0, 6);
      saveChat();
    }
  }

  function showGreeting() {
    const welcome = RESPONSES.greeting();
    pushMessage({ role: "bot", text: welcome.text, productIds: welcome.productIds, actions: welcome.actions });
    renderChips(welcome.chips);
  }

  function restoreChat() {
    replaying = true;
    try {
      chatLog.forEach((msg) => appendMessage(msg));
      renderChips(currentChips.length ? currentChips : DEFAULT_CHIPS, false);
    } finally {
      replaying = false;
    }
  }

  function resetChat() {
    chatEpoch += 1;
    busy = false;
    cancelVoice();
    hideStatus();
    sendBtn.disabled = false;
    removeTyping();
    replaying = true;
    messagesEl.innerHTML = "";
    chatLog = [];
    currentChips = [];
    replaying = false;
    resetState();
    showGreeting();
    if (isOpen) inputEl.focus({ preventScroll: true });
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
      if (chatLog.length) restoreChat();
      else showGreeting();
    }
    window.setTimeout(() => {
      if (isOpen) inputEl.focus({ preventScroll: true });
      scrollMessages();
    }, 80);
  }

  function closeWidget(restoreFocus) {
    if (!isOpen) return;
    cancelVoice();
    hideStatus();
    isOpen = false;
    panel.hidden = true;
    root.classList.remove("is-open");
    launcher.setAttribute("aria-expanded", "false");
    if (restoreFocus) launcher.focus({ preventScroll: true });
  }

  function handleAction(action) {
    if (action === "size-guide") {
      closeWidget();
      if (STANDALONE) window.location.href = "index.html?open=size-guide";
      else store()?.openSizeGuide?.();
    } else if (action === "open-cart") {
      closeWidget();
      if (STANDALONE) window.location.href = "index.html?open=cart";
      else store()?.openCart?.();
    } else if (action === "scroll-drop") {
      closeWidget();
      if (STANDALONE) {
        window.location.href = "index.html#drop";
        return;
      }
      const drop = document.getElementById("drop");
      if (drop) drop.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "start" });
    } else if (action === "complete-look") {
      sendMessage("كمّل اللوك");
    } else if (action === "add-look") {
      sendMessage(state.lastIds.length > 1 ? "ضيف الاتنين للسلة" : "ضيف المكمّل للسلة");
    } else if (action === "share-look") {
      void shareLook();
    }
  }

  function sendMessage(text) {
    if (busy) return;
    const value = String(text || "").trim();
    if (!value) return;
    if (recognition || listening) cancelVoice();
    const epoch = chatEpoch;
    hideTeaser();
    if (!isOpen) openWidget();
    pushMessage({ role: "user", text: value });
    inputEl.value = "";
    renderChips([]);
    busy = true;
    sendBtn.disabled = true;
    showTyping();

    const delay = 520 + Math.min(480, value.length * 12);
    window.setTimeout(() => {
      if (epoch !== chatEpoch) return;
      let pending;
      try {
        pending = Promise.resolve(respondTo(value));
      } catch {
        pending = Promise.resolve(RESPONSES.fallback());
      }
      pending
        .catch(() => RESPONSES.fallback())
        .then((res) => {
          if (epoch !== chatEpoch) return;
          removeTyping();
          const out = res || RESPONSES.fallback();
          if (out.clearHistory) {
            replaying = true;
            messagesEl.innerHTML = "";
            chatLog = [];
            currentChips = [];
            replaying = false;
          }
          pushMessage({
            role: "bot",
            text: out.text,
            productIds: out.productIds,
            actions: out.actions,
          });
          renderChips(out.chips || DEFAULT_CHIPS);
          busy = false;
          sendBtn.disabled = false;
          if (isOpen) inputEl.focus({ preventScroll: true });
        });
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
  newChatBtn?.addEventListener("click", () => resetChat());
  textSizeBtn?.addEventListener("click", () => {
    textSize = (textSize + 1) % TEXT_SIZE_LABELS.length;
    applyTextSize();
    try { window.localStorage.setItem(TEXT_SIZE_KEY, String(textSize)); } catch {}
    if (!listening) setStatus(`حجم الخط: ${TEXT_SIZE_LABELS[textSize]}`, { ms: 1800 });
  });
  micBtn?.addEventListener("click", () => startVoice());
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
      const storeApi = store();
      if (STANDALONE || typeof storeApi?.addToCart !== "function") {
        window.location.href = storeAddHref([{ id, size }]);
        return;
      }
      const added = storeApi?.addToCart?.(id, size);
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

  loadTextSize();
  loadStandaloneCatalog();
  window.setTimeout(maybeShowTeaser, 3200);
})();
