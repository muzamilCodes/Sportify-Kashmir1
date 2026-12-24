const jwt = require("jsonwebtoken");
const { Product } = require("../models/productModel");
const { Category } = require("../models/categoryModel");
const { Brand } = require("../models/brandModel");
const { Post } = require("../models/postModel");
const Setting = require("../models/settingModel");
const Order = require("../models/orderModel");
const { User } = require("../models/userModel");
const publicCache = require("../utilities/publicCache");

const STORE_INFO = {
  name: "Sportify Kashmir",
  location: "Main Market Qalamabad, Handwara, Kashmir 193221",
  dispatchOrigin: "Handwara, Kashmir",
  phone: "+91 9682645127",
  whatsapp: "919682645127",
  email: "sportifykashmir68@gmail.com",
  siteUrl: "https://sportify-kashmir1.vercel.app",
};

// Lightweight per-IP rate limiter for AI chat endpoint (60 req / 5 min)
const chatBuckets = new Map();
const CHAT_WINDOW_MS = 5 * 60 * 1000;
const CHAT_MAX_REQ = 60;
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of chatBuckets) {
    if (!bucket || bucket.resetAt <= now) chatBuckets.delete(key);
  }
}, 10 * 60 * 1000);
if (cleanupTimer.unref) cleanupTimer.unref();

function isChatRateLimited(ip) {
  const key = String(ip || "unknown");
  const now = Date.now();
  const bucket = chatBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    chatBuckets.set(key, { count: 1, resetAt: now + CHAT_WINDOW_MS });
    return false;
  }
  if (bucket.count >= CHAT_MAX_REQ) return true;
  bucket.count += 1;
  return false;
}

function getPricing(p) {
  const originalPrice = Math.max(0, Math.round(Number(p?.price) || 0));
  const discountPercent = Math.max(0, Math.min(100, Math.round(Number(p?.discount) || 0)));
  const finalPrice =
    discountPercent > 0
      ? Math.max(0, Math.round(originalPrice - (originalPrice * discountPercent) / 100))
      : originalPrice;
  return {
    originalPrice,
    finalPrice,
    discountPercent,
    isDiscounted: discountPercent > 0 && finalPrice < originalPrice,
  };
}

function isProductInStock(p) {
  if (!p) return false;
  if (p.isArchived === true) return false;
  if (p.isAvailable === false) return false;
  if (p.stock === undefined || p.stock === null) return true;
  return Number(p.stock) > 0;
}

function buildWhatsAppUrl(text) {
  return `https://wa.me/${STORE_INFO.whatsapp}?text=${encodeURIComponent(text)}`;
}

function formatProductCard(p) {
  const pricing = getPricing(p);
  const specHint = [
    p?.batSpecs?.willowGrade,
    p?.batSpecs?.batSize,
    p?.batSpecs?.weightRange,
  ]
    .filter(Boolean)
    .join(" • ");
  const returnTag =
    p?.returnPolicy === "not_returnable" ? "Non-Returnable" : "7-Day Returnable";
  const image = Array.isArray(p?.productImgUrls) && p.productImgUrls[0] ? p.productImgUrls[0] : "/placeholder.svg";
  return {
    id: String(p._id),
    name: p.name,
    price: pricing.finalPrice,
    originalPrice: pricing.isDiscounted ? pricing.originalPrice : undefined,
    tag: pricing.isDiscounted ? `-${pricing.discountPercent}%` : "In Stock",
    image,
    specs: specHint || p.subcategory || returnTag,
    returnPolicy: p?.returnPolicy === "not_returnable" ? "not_returnable" : "return_policy",
  };
}

function sanitizeActionLink(action) {
  if (!action || typeof action !== "object") return null;
  const label = String(action.label || "").trim().slice(0, 60);
  const href = String(action.href || "").trim();
  if (!label || !href) return null;
  if (href.startsWith("/") && !href.startsWith("//")) {
    return { label, href, external: false };
  }
  if (
    href.startsWith(`https://wa.me/${STORE_INFO.whatsapp}`) ||
    href.startsWith("https://sportify-kashmir1.vercel.app")
  ) {
    return { label, href, external: true };
  }
  return null;
}

function detectProvider() {
  if (String(process.env.GEMINI_API_KEY || "").trim()) {
    return {
      provider: "gemini",
      model: String(process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim(),
      label: "Gemini AI",
    };
  }
  if (String(process.env.GROQ_API_KEY || "").trim()) {
    return {
      provider: "groq",
      model: String(process.env.GROQ_MODEL || "openai/gpt-oss-20b").trim(),
      label: "Groq AI",
    };
  }
  if (String(process.env.OPENAI_API_KEY || "").trim()) {
    return {
      provider: "openai",
      model: String(process.env.OPENAI_MODEL || "gpt-4o-mini").trim(),
      label: "OpenAI",
    };
  }
  if (String(process.env.OPENROUTER_API_KEY || "").trim()) {
    return {
      provider: "openrouter",
      model: String(process.env.OPENROUTER_MODEL || "meta-llama/llama-3.3-70b-instruct:free").trim(),
      label: "OpenRouter AI",
    };
  }
  return {
    provider: "smart-local",
    model: "sportify-smart-v2",
    label: "Smart AI",
  };
}

async function getStoreSnapshot() {
  return publicCache.getOrSet("assistant:snapshot", 60_000, async () => {
    const [rawProducts, categories, brands, posts, setting] = await Promise.all([
      Product.find({ isArchived: { $ne: true } })
        .populate("category", "name")
        .populate("brand", "name")
        .sort({ createdAt: -1 })
        .lean()
        .catch(() => []),
      Category.find().select("name subcategories").sort({ name: 1 }).lean().catch(() => []),
      Brand.find().select("name").sort({ name: 1 }).lean().catch(() => []),
      Post.find().select("postTitle shortDesc").sort({ createdAt: -1 }).limit(10).lean().catch(() => []),
      Setting.findOne().select("codFee freeShippingThreshold siteEmail sitePhone siteAddress flashSaleEndsAt announcementText").lean().catch(() => null),
    ]);

    const inStockProducts = rawProducts.filter(isProductInStock);
    return {
      inStockProducts,
      allProductsCount: rawProducts.length,
      categories,
      brands,
      posts,
      codFee: Math.max(0, Number(setting?.codFee || 0)),
      freeShippingThreshold: Number(setting?.freeShippingThreshold || 999),
      sitePhone: setting?.sitePhone || STORE_INFO.phone,
      siteEmail: setting?.siteEmail || STORE_INFO.email,
      siteAddress: setting?.siteAddress || STORE_INFO.location,
      flashSaleActive: Boolean(setting?.flashSaleEndsAt && new Date(setting.flashSaleEndsAt) > new Date()),
      flashSaleEndsAt: setting?.flashSaleEndsAt || null,
      announcementText: setting?.announcementText || "",
    };
  });
}

async function getOptionalUserContext(req) {
  try {
    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) return null;
    const token = authHeader.slice(7).trim();
    if (!token || !process.env.SECRET_KEY) return null;

    const decoded = jwt.verify(token, process.env.SECRET_KEY);
    const userId = decoded?.userId || decoded?.id;
    if (!userId) return null;

    const [user, recentOrders] = await Promise.all([
      User.findById(userId).select("username email isActive").lean(),
      Order.find({ userId })
        .select("orderId invoiceNumber orderStatus paymentStatus paymentMethod totalAmount orderValue createdAt trackingId trackingLocation estimatedDeliveryAt")
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
    ]);
    if (!user || user.isActive === false) return null;
    return { user, recentOrders: recentOrders || [] };
  } catch {
    return null;
  }
}

// Safe arithmetic expression evaluator (no eval / Function)
function evaluateSafeMath(expr) {
  const clean = String(expr || "")
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/,/g, "")
    .replace(/\s+/g, "");
  if (!/^[\d+\-*/().%]+$/.test(clean) || clean.length > 60) return null;

  let pos = 0;
  function peek() {
    return clean[pos];
  }
  function parseExpression() {
    let val = parseTerm();
    while (peek() === "+" || peek() === "-") {
      const op = clean[pos++];
      const right = parseTerm();
      val = op === "+" ? val + right : val - right;
    }
    return val;
  }
  function parseTerm() {
    let val = parseFactor();
    while (peek() === "*" || peek() === "/" || peek() === "%") {
      const op = clean[pos++];
      const right = parseFactor();
      if (op === "*") val *= right;
      else if (op === "/") {
        if (right === 0) return NaN;
        val /= right;
      } else {
        if (right === 0) return NaN;
        val %= right;
      }
    }
    return val;
  }
  function parseFactor() {
    if (peek() === "+") {
      pos++;
      return parseFactor();
    }
    if (peek() === "-") {
      pos++;
      return -parseFactor();
    }
    if (peek() === "(") {
      pos++;
      const val = parseExpression();
      if (clean[pos++] !== ")") return NaN;
      return val;
    }
    const start = pos;
    while (pos < clean.length && /[\d.]/.test(clean[pos])) pos++;
    if (start === pos) return NaN;
    return Number(clean.slice(start, pos));
  }

  try {
    const result = parseExpression();
    if (pos !== clean.length || !Number.isFinite(result)) return null;
    return Math.round(result * 10000) / 10000;
  } catch {
    return null;
  }
}

function tryHandleMathQuery(query) {
  const lower = query.toLowerCase().trim();
  const pctMatch = lower.match(/(\d+(?:\.\d+)?)\s*%\s*(?:of|ka)\s*₹?\s*(\d+(?:\.\d+)?)/i);
  if (pctMatch) {
    const pct = Number(pctMatch[1]);
    const base = Number(pctMatch[2]);
    const result = Math.round(((pct / 100) * base) * 100) / 100;
    return `**${pct}% of ${base}** = **${result.toLocaleString("en-IN")}** (after subtracting discount: **${(base - result).toLocaleString("en-IN")}**).`;
  }
  const mathDiscount = lower.match(/₹?\s*(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*%/i);
  if (mathDiscount) {
    const base = Number(mathDiscount[1]);
    const pct = Number(mathDiscount[2]);
    const savings = Math.round(((pct / 100) * base) * 100) / 100;
    return `**₹${base} − ${pct}%** = **₹${(base - savings).toLocaleString("en-IN")}** (you save **₹${savings.toLocaleString("en-IN")}**).`;
  }
  const exprMatch = query.match(/^(?:what\s+is\s+|calculate\s+|calc\s+|kitna\s+hoga\s+)?([\d\s+\-*/().×÷%]+)\s*[=?]?$/i);
  if (exprMatch && /[+\-*/×÷%]/.test(exprMatch[1]) && /\d/.test(exprMatch[1])) {
    const val = evaluateSafeMath(exprMatch[1]);
    if (val !== null) {
      return `**${exprMatch[1].trim()}** = **${val.toLocaleString("en-IN")}**`;
    }
  }
  return null;
}

const SYNONYMS = {
  bat: ["bat", "bats", "willow", "blade", "balla", "cricket"],
  bats: ["bat", "bats", "willow", "blade", "cricket"],
  cricket: ["cricket", "willow", "bat", "ball", "pad", "glove", "helmet", "stump", "wicket"],
  ball: ["ball", "balls", "genda", "leather", "tennis"],
  football: ["football", "soccer", "stud", "boot", "shin", "goalkeeper", "keeper", "jersey"],
  soccer: ["football", "soccer", "boot", "goalkeeper"],
  gloves: ["glove", "gloves", "goalkeeper", "keeper", "batting"],
  shoe: ["shoe", "shoes", "boot", "boots", "spike", "spikes", "footwear", "joota", "jootay"],
  shoes: ["shoe", "shoes", "boot", "boots", "spike", "spikes", "footwear"],
  gym: ["gym", "fitness", "dumbbell", "barbell", "weight", "band", "mat", "yoga", "belt", "workout"],
  fitness: ["gym", "fitness", "dumbbell", "yoga", "resistance", "training", "workout"],
  badminton: ["badminton", "racket", "racquet", "shuttle", "shuttlecock", "grip"],
  volleyball: ["volleyball", "volley", "net", "knee pad"],
  tennis: ["tennis", "racket", "racquet", "ball"],
  basketball: ["basketball", "basket", "hoop", "net"],
  cycling: ["cycle", "cycling", "bicycle", "helmet", "bottle"],
  wear: ["wear", "t-shirt", "tshirt", "shirt", "jersey", "shorts", "tracksuit", "hoodie", "cap", "kapde", "lower"],
  kit: ["kit", "combo", "bundle", "bag", "set"],
  bag: ["bag", "bags", "kitbag", "backpack", "duffel"],
  running: ["run", "running", "jog", "shoe", "socks", "hydration", "headband"],
};

function extractBudgetRange(lower) {
  const between =
    lower.match(/(?:between|from)\s*₹?\s*(\d{2,6})\s*(?:and|to|-|se)\s*₹?\s*(\d{2,6})/) ||
    lower.match(/₹?\s*(\d{3,6})\s*(?:to|-|se)\s*₹?\s*(\d{3,6})\s*(?:ke beech|tak|mein|under)?/);
  if (between) {
    const a = Number(between[1]);
    const b = Number(between[2]);
    if (Number.isFinite(a) && Number.isFinite(b) && Math.max(a, b) >= 100) {
      return { min: Math.min(a, b), max: Math.max(a, b) };
    }
  }
  const maxMatch =
    lower.match(/(?:under|below|less than|within|max|upto|up to|budget|tak|ke andar)\s*₹?\s*(\d{2,6})/) ||
    lower.match(/₹?\s*(\d{3,6})\s*(?:se kam|under|tak|below|max|ke andar)/);
  if (maxMatch) {
    const val = Number(maxMatch[1]);
    if (Number.isFinite(val) && val >= 50) return { min: null, max: val };
  }
  const minMatch =
    lower.match(/(?:above|over|more than|min|starting from|se upar|se zyada)\s*₹?\s*(\d{2,6})/);
  if (minMatch) {
    const val = Number(minMatch[1]);
    if (Number.isFinite(val) && val >= 50) return { min: val, max: null };
  }
  return { min: null, max: null };
}

function searchProducts(products, rawKeywords, budgetRange = {}, limit = 3) {
  const expanded = new Set();
  for (const raw of rawKeywords) {
    const w = String(raw || "").trim().toLowerCase();
    if (w.length < 2) continue;
    expanded.add(w);
    if (SYNONYMS[w]) {
      for (const s of SYNONYMS[w]) expanded.add(s);
    }
  }
  const keys = Array.from(expanded);

  let pool = products;
  if (budgetRange.min != null) pool = pool.filter((p) => getPricing(p).finalPrice >= budgetRange.min);
  if (budgetRange.max != null) pool = pool.filter((p) => getPricing(p).finalPrice <= budgetRange.max);

  const scored = pool
    .map((p) => {
      const catName = typeof p.category === "object" ? p.category?.name : p.category;
      const brandName = typeof p.brand === "object" ? p.brand?.name : p.brand;
      const specStr = p.batSpecs ? Object.values(p.batSpecs).filter(Boolean).join(" ") : "";
      const tagStr = Array.isArray(p.tags) ? p.tags.join(" ") : "";
      const titleLower = String(p.name || "").toLowerCase();
      const catLower = `${catName || ""} ${p.subcategory || ""}`.toLowerCase();
      const haystack = `${titleLower} ${catLower} ${brandName || ""} ${p.description || ""} ${specStr} ${tagStr}`.toLowerCase();

      let score = 0;
      for (const kw of keys) {
        if (titleLower.includes(kw)) score += 5;
        else if (catLower.includes(kw)) score += 3;
        else if (haystack.includes(kw)) score += 1.5;
      }
      if (score > 0 && Number(p.discount || 0) > 0) score += 0.4;
      if (score > 0 && p.onSale) score += 0.4;
      return { p, score };
    })
    .filter((entry) => (keys.length === 0 ? true : entry.score > 0))
    .sort((a, b) => b.score - a.score || getPricing(a.p).finalPrice - getPricing(b.p).finalPrice);

  return scored.slice(0, limit).map((e) => e.p);
}

function isHinglish(lower) {
  return /\b(bhai|bro|kya|kaise|kaisa|kaisi|haal|chahiye|dikhao|dikhavo|batao|batado|kitne|kitna|kitni|sasta|accha|achha|badiya|kahan|kab|mera|meri|mere|mujhe|aap|tum|kaun|karenge|karna|karo|hoga|hogi|milega|milta|paise|wapas|shukriya|dhanyavad|nahi|haan|han|theek|thik|yaar|dost|plz|pls|zara|bhi|be|hai|hain|ho|hun|hoon)\b/i.test(
    lower
  );
}

function detectFirstName(userCtx) {
  const full = String(userCtx?.user?.username || "").trim();
  if (!full) return "";
  return full.split(/\s+/)[0].slice(0, 24);
}

function buildSystemPrompt(snapshot, userCtx) {
  const catalogLines = snapshot.inStockProducts.slice(0, 45).map((p) => {
    const pr = getPricing(p);
    const cat = typeof p.category === "object" ? p.category?.name : p.category || "";
    const brand = typeof p.brand === "object" ? p.brand?.name : p.brand || "";
    const ret = p.returnPolicy === "not_returnable" ? "Not Returnable" : "7-Day Return Policy";
    const specs = p.batSpecs
      ? Object.entries(p.batSpecs)
          .filter(([, v]) => Boolean(v))
          .map(([k, v]) => `${k}:${v}`)
          .join(", ")
      : "";
    return `- id="${p._id}" | ${p.name} | cat=${cat}${p.subcategory ? `/${p.subcategory}` : ""} | brand=${brand} | price=₹${pr.finalPrice}${pr.isDiscounted ? ` (MRP ₹${pr.originalPrice}, -${pr.discountPercent}%)` : ""} | stock=${p.stock ?? "in"} | ${ret}${specs ? ` | ${specs}` : ""}`;
  });

  const categoriesSummary = snapshot.categories
    .map((c) => `${c.name}${Array.isArray(c.subcategories) && c.subcategories.length ? ` (${c.subcategories.join(", ")})` : ""}`)
    .join("; ");
  const brandsSummary = snapshot.brands.map((b) => b.name).join(", ");
  const postsSummary = snapshot.posts.map((p) => `${p.postTitle} (/blog/${p._id})`).join("; ");

  let userSummary = "Guest shopper (not signed in).";
  if (userCtx?.user) {
    const orderLines = userCtx.recentOrders.map(
      (o) =>
        `  * ${o.orderId || o._id} | status=${o.orderStatus} | payment=${o.paymentMethod}/${o.paymentStatus} | total=₹${o.totalAmount || o.orderValue} | loc=${o.trackingLocation || "Handwara Warehouse"}`
    );
    userSummary = `Signed-in user: ${userCtx.user.username}. Recent orders (${userCtx.recentOrders.length}):\n${orderLines.length ? orderLines.join("\n") : "  * No orders yet."}`;
  }

  return `You are **Sportify AI**, the smart, warm, conversational AI assistant for **Sportify Kashmir** (located exclusively in **Handwara, Kashmir** — never mention Sangam).

PERSONALITY & LANGUAGE:
- You can answer **ANY question** the user asks — greetings (hello, hi, salaam, assalamu alaikum, namaste), small talk (how are you, jokes, thanks), general knowledge, sports rules/coaching/fitness/diet/cricket tips, AND live shopping help at Sportify Kashmir.
- Always mirror the user's language naturally: if they write in Hinglish (Hindi in Roman script), reply in natural friendly Hinglish; if English, reply in crisp friendly English; if they say Assalamu Alaikum / Salaam, greet warmly with Wa Alaikum Assalam!
- Keep replies concise, genuinely helpful, well-formatted with **bold** highlights and clean bullet points when helpful. Never dump unrelated products on greetings or general chat.
- For Sportify Kashmir product recommendations, ONLY cite real products from the LIVE INVENTORY below (exact id, name, price). Never invent fake products, prices, discounts, or policies.

STORE FACTS (Handwara, Kashmir):
- Dispatch Origin: Handwara, Kashmir (${snapshot.siteAddress})
- Phone / WhatsApp: ${snapshot.sitePhone} (https://wa.me/${STORE_INFO.whatsapp})
- Email: ${snapshot.siteEmail}
- Shipping: Kashmir Valley 1–3 business days; Jammu 2–4 days; Rest of India 4–7 days. Free shipping threshold: ₹${snapshot.freeShippingThreshold}.
- Payments: ${snapshot.codFee > 0 ? `COD (₹${snapshot.codFee} fee)` : "Free COD"}, UPI (GPay/PhonePe/Paytm), Cards via Razorpay, Sportify Pay Wallet.
- Returns, Replacements & Refunds: Products marked "7-Day Return Policy" qualify for post-delivery Return or Replacement within 7 days ("Not Returnable" items are excluded). Return flow (refund): Return Requested → Return Approved → Product Received → Refund Processing → Refund Completed (Razorpay refunds take 5–7 working days; wallet refunds are instant). Replacement flow (new product instead of money): Replacement Requested → Approved → Old Product Received → New Product Shipped → Delivered. Once a replacement is approved, refunds are not issued.
- Order cancellation rule: Before delivery = Cancel directly in My Orders without OTP (online-paid orders follow Cancellation Refund: Cancelled → Refund Processing → Refund Completed). After delivery = NO Cancel Order; customer must request a Return or Replacement within 7 days if policy allows.
- Extras: Custom bat name/sticker (+₹199 on eligible bats), 10% Combo Bundles (/bundles), Bat Finder Quiz (/bat-finder), Academy/School Wholesale (/wholesale).
- Flash Sale Active: ${snapshot.flashSaleActive ? `Yes (ends ${snapshot.flashSaleEndsAt})` : "No active timer"}
- Total in-stock products: ${snapshot.inStockProducts.length}
- Categories: ${categoriesSummary || "Cricket, Football, Badminton, Gym & Fitness, Running, Sports Wear"}
- Brands: ${brandsSummary || "Multiple verified sports brands"}
- Blog Guides: ${postsSummary || "None yet"}

CUSTOMER CONTEXT:
${userSummary}

LIVE IN-STOCK INVENTORY (${catalogLines.length} shown of ${snapshot.inStockProducts.length}):
${catalogLines.join("\n")}

RESPONSE FORMAT:
Return ONLY valid JSON with this exact shape:
{
  "reply": "natural conversational response (supports **bold** and newlines)",
  "productIds": ["exact _id strings from LIVE INVENTORY, max 3, empty [] for greetings/general chat"],
  "actions": [{"label": "Short Label", "href": "/relative-route-or-whatsapp-url", "external": false}],
  "followUps": ["2 to 4 short helpful follow-up question pills"]
}
Allowed internal routes: /products, /product/<id>, /sports, /categories, /bat-finder, /bundles, /sale, /orders, /cart, /return-policy, /shipping-policy, /wholesale, /contact, /blog, /size-guide, /reviews, /login, /register, /compare, /profile.`;
}

function parseLlmPayload(rawText, snapshot) {
  let parsed = null;
  const trimmed = String(rawText || "").trim();
  const jsonStart = trimmed.indexOf("{");
  const jsonEnd = trimmed.lastIndexOf("}");
  if (jsonStart !== -1 && jsonEnd > jsonStart) {
    try {
      parsed = JSON.parse(trimmed.slice(jsonStart, jsonEnd + 1));
    } catch {
      parsed = null;
    }
  }

  if (!parsed || typeof parsed.reply !== "string" || !parsed.reply.trim()) {
    if (!trimmed) return null;
    return {
      reply: trimmed,
      products: [],
      actions: [],
      followUps: [],
    };
  }

  const productMap = new Map(snapshot.inStockProducts.map((p) => [String(p._id), p]));
  const products = (Array.isArray(parsed.productIds) ? parsed.productIds : [])
    .map((id) => productMap.get(String(id)))
    .filter(Boolean)
    .slice(0, 3)
    .map(formatProductCard);

  const actions = (Array.isArray(parsed.actions) ? parsed.actions : [])
    .map(sanitizeActionLink)
    .filter(Boolean)
    .slice(0, 3);

  const followUps = (Array.isArray(parsed.followUps) ? parsed.followUps : [])
    .map((f) => String(f || "").trim().slice(0, 48))
    .filter(Boolean)
    .slice(0, 4);

  return {
    reply: parsed.reply.trim(),
    products,
    actions,
    followUps,
  };
}

async function callGemini(systemPrompt, history, message) {
  const apiKey = String(process.env.GEMINI_API_KEY || "").trim();
  const models = [
    String(process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim(),
    "gemini-flash-lite-latest",
    "gemini-3.5-flash",
  ].filter((m, i, a) => m && a.indexOf(m) === i);

  const contents = [
    ...history.map((h) => ({
      role: h.role === "assistant" ? "model" : "user",
      parts: [{ text: h.content }],
    })),
    { role: "user", parts: [{ text: message }] },
  ];

  for (const model of models) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(12_000),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 700,
            responseMimeType: "application/json",
          },
        }),
      }
    );
    if (!res.ok) continue;
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    if (text) return { text, provider: "gemini", model, label: "Gemini AI" };
  }
  return null;
}

async function callOpenAiCompatible({ url, apiKey, model, provider, label, extraHeaders = {} }, systemPrompt, history, message) {
  const messages = [
    { role: "system", content: systemPrompt },
    ...history.map((h) => ({
      role: h.role === "assistant" ? "assistant" : "user",
      content: h.content,
    })),
    { role: "user", content: message },
  ];

  const body = {
    model,
    messages,
    temperature: 0.7,
    max_tokens: 700,
    ...(provider === "openai" || provider === "groq"
      ? { response_format: { type: "json_object" } }
      : {}),
  };

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      ...extraHeaders,
    },
    signal: AbortSignal.timeout(12_000),
    body: JSON.stringify(body),
  });
  if (!res.ok) return null;
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content || "";
  if (!text) return null;
  return { text, provider, model, label };
}

async function tryExternalLlm(systemPrompt, history, message) {
  if (String(process.env.GEMINI_API_KEY || "").trim()) {
    try {
      const r = await callGemini(systemPrompt, history, message);
      if (r) return r;
    } catch (err) {
      console.warn("[assistant] Gemini fallback:", err?.message || err);
    }
  }
  if (String(process.env.GROQ_API_KEY || "").trim()) {
    const groqModels = [
      String(process.env.GROQ_MODEL || "openai/gpt-oss-20b").trim(),
      "qwen/qwen3.8-27b",
    ].filter((m, i, a) => m && a.indexOf(m) === i);
    for (const groqModel of groqModels) {
      try {
        const r = await callOpenAiCompatible(
          {
            url: "https://api.groq.com/openai/v1/chat/completions",
            apiKey: String(process.env.GROQ_API_KEY).trim(),
            model: groqModel,
            provider: "groq",
            label: "Groq AI",
          },
          systemPrompt,
          history,
          message
        );
        if (r) return r;
      } catch (err) {
        console.warn("[assistant] Groq fallback:", err?.message || err);
      }
    }
  }
  if (String(process.env.OPENAI_API_KEY || "").trim()) {
    try {
      const r = await callOpenAiCompatible(
        {
          url: "https://api.openai.com/v1/chat/completions",
          apiKey: String(process.env.OPENAI_API_KEY).trim(),
          model: String(process.env.OPENAI_MODEL || "gpt-4o-mini").trim(),
          provider: "openai",
          label: "OpenAI",
        },
        systemPrompt,
        history,
        message
      );
      if (r) return r;
    } catch (err) {
      console.warn("[assistant] OpenAI fallback:", err?.message || err);
    }
  }
  if (String(process.env.OPENROUTER_API_KEY || "").trim()) {
    try {
      const r = await callOpenAiCompatible(
        {
          url: "https://openrouter.ai/api/v1/chat/completions",
          apiKey: String(process.env.OPENROUTER_API_KEY).trim(),
          model: String(process.env.OPENROUTER_MODEL || "meta-llama/llama-3.3-70b-instruct:free").trim(),
          provider: "openrouter",
          label: "OpenRouter AI",
          extraHeaders: { "HTTP-Referer": STORE_INFO.siteUrl, "X-Title": STORE_INFO.name },
        },
        systemPrompt,
        history,
        message
      );
      if (r) return r;
    } catch (err) {
      console.warn("[assistant] OpenRouter fallback:", err?.message || err);
    }
  }
  return null;
}

// Built-in intelligent conversational engine (Hinglish + English + live MongoDB catalog & orders)
function buildSmartLocalResponse(message, history, snapshot, userCtx) {
  const query = message.trim();
  const lower = query.toLowerCase();
  const hinglish = isHinglish(lower);
  const firstName = detectFirstName(userCtx);
  const nameTag = firstName ? ` ${firstName}` : "";
  const budgetRange = extractBudgetRange(lower);
  const hasBudget = budgetRange.min != null || budgetRange.max != null;

  const base = {
    reply: "",
    products: [],
    actions: [],
    followUps: [],
    comparison: undefined,
  };

  // 1. Safe Math
  const mathAns = tryHandleMathQuery(query);
  if (mathAns) {
    return {
      ...base,
      reply: `${mathAns}\n\n${hinglish ? "Aur koi sawal ya sports product chahiye to bolo!" : "Need anything else calculated or want gear recommendations?"}`,
      followUps: ["Best bat under ₹2500", "Show today's deals", "Shipping & COD info"],
    };
  }

  // 2. Date / Time
  if (/\b(what time|current time|time kya|samay|waqt|aaj ki date|today'?s? date|what date|kitne baje)\b/i.test(lower)) {
    const now = new Date();
    const istTime = now.toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: true });
    const istDate = now.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long", year: "numeric" });
    return {
      ...base,
      reply: hinglish
        ? `Abhi Kashmir / India (IST) mein **${istTime}** ho rahe hain — **${istDate}**. Bataiye kaise madad karoon?`
        : `It is currently **${istTime} IST** on **${istDate}**. How can I help you today?`,
      followUps: ["Show trending products", "Delivery time in Kashmir", "Best cricket bats"],
    };
  }

  // 3. Greetings (Salaam, Hello, Hi, Hey, Namaste, Good Morning, etc.)
  const isPureGreeting =
    /^(?:hi+|hello+|helo+|hlo+|hey+|hy+|yo+|sup|hola|sala+m+|assalam[\w\s]*|aslam[\w\s]*|aoa|salam[\w\s]*|namaste+|namaskar|good\s*(?:morning|afternoon|evening|night)|gm|gn|adaab)[\s!.,?😊👋🙏]*$/i.test(
      lower
    ) ||
    /^(?:hi+|hello+|helo+|hlo+|hey+|sala+m+|assalam[\w\s]*|aoa|namaste)\s+(?:bro|bhai|yaar|friend|dost|sir|ai|bot|assistant|team|sportify)[\s!.,?]*$/i.test(
      lower
    );

  if (isPureGreeting) {
    if (/\b(assalam\w*|aslam\w*|salam\w*|sala+m\w*|aoa)\b/i.test(lower)) {
      return {
        ...base,
        reply: `**Wa Alaikum Assalam${nameTag}!** 😊 Welcome to **Sportify Kashmir (Handwara)**.\n\nMain aapka **Sportify AI** hoon — aap mujhse kuch bhi pooch sakte ho: cricket bats, sizes, sports tips, delivery/COD, apna order status, ya normal baat-cheet! Bataiye aaj kya chahiye?`,
        followUps: ["Best bat under ₹2500", "Mera order kahan hai?", "Today's deals", "Cricket batting tips"],
      };
    }
    if (/good\s*morning|\bgm\b/i.test(lower)) {
      return {
        ...base,
        reply: `**Good Morning${nameTag}!** ☀️ Hope you have an energetic day ahead.\n\nI'm **Sportify AI** from Handwara — ask me anything about sports gear, Kashmir willow bats, fitness tips, orders, or just chat!`,
        followUps: ["Best bat for leather ball", "Morning workout tips", "Show deals"],
      };
    }
    if (/good\s*night|\bgn\b/i.test(lower)) {
      return {
        ...base,
        reply: `**Good Night${nameTag}!** 🌙 Rest well — whenever you're ready for your next match or gear upgrade, I'll be right here at **Sportify Kashmir**.`,
        followUps: ["Show deals tomorrow", "Track my order"],
      };
    }
    if (/good\s*(?:afternoon|evening)/i.test(lower)) {
      return {
        ...base,
        reply: `**Good ${/evening/i.test(lower) ? "Evening" : "Afternoon"}${nameTag}!** 😊 How can I help you today? You can ask me about any sport, cricket bat advice, orders, delivery, or browse our **${snapshot.inStockProducts.length} live in-stock products**.`,
        followUps: ["Best Kashmir willow bats", "Shipping & COD fee", "Track my order"],
      };
    }
    if (/namaste|namaskar/i.test(lower)) {
      return {
        ...base,
        reply: `**Namaste${nameTag}!** 🙏 Welcome to **Sportify Kashmir (Handwara)**.\n\nMain aapki kya madad kar sakta hoon? Products, budget suggestions, bat care, delivery, order tracking, ya koi bhi sports/general sawal pooch sakte ho!`,
        followUps: ["Best bat under ₹2500", "All categories", "Shipping & COD info"],
      };
    }
    return {
      ...base,
      reply: `**Hello${nameTag}!** 👋 Great to hear from you! I'm **Sportify AI** from **Sportify Kashmir (Handwara)**.\n\nAsk me **anything** — say *"kaise ho"*, search gear like *"best bat under ₹2500"*, ask sports/fitness tips, check your orders, or ask about delivery, COD, and returns.`,
      followUps: ["Best bat under ₹2500", "All categories & brands", "Shipping & COD info", "How are you?"],
    };
  }

  // 4. How are you / small talk
  if (/\b(how are you|how r u|hru|kaise ho|kaisa hai|kya haal|how'?s it going|what'?s up|wassup|wsup|kya chal raha|kya kar rahe)\b/i.test(lower)) {
    return {
      ...base,
      reply: hinglish
        ? `Main bilkul **badhiya aur ready hoon${nameTag}**! 😄 Abhi mere paas **${snapshot.inStockProducts.length} in-stock products** live hain Handwara store se.\n\nAap batao aap kaise ho, aur aaj kis cheez mein madad karoon?`
        : `I'm doing **great and ready to help${nameTag}**! 😄 I'm connected to **${snapshot.inStockProducts.length} live in-stock items** from our Handwara store.\n\nHow are you doing? What can I help you with today?`,
      followUps: ["Show trending bats", "Cricket fitness tips", "Tell me a joke", "Deals & offers"],
    };
  }

  // 5. Identity / Capabilities
  if (/\b(who are you|what is your name|your name|tum kaun|aap kaun|kaun ho|who made you|who built you|kisne banaya|are you ai|are you human|are you real|what can you do|kya kar sakte)\b/i.test(lower)) {
    return {
      ...base,
      reply: hinglish
        ? `Main **Sportify AI** hoon — **Sportify Kashmir (Handwara)** ka smart assistant! 🤖\n\nMain yeh sab kar sakta hoon:\n• Kisi bhi sawaal ka friendly jawab (greetings, sports, fitness, rules, diet tips)\n• Live **${snapshot.inStockProducts.length} products** mein se budget aur sport ke hisaab se best suggestions\n• **Bat sizing, Kashmir vs English Willow, knocking-in & oiling** guide\n• **Order status**, delivery time, COD, 7-day return & 5–7 working days refund help\n• Direct calculations (jaise *15% of 2000*) aur live store stats!`
        : `I'm **Sportify AI** — the conversational assistant for **Sportify Kashmir (Handwara)**! 🤖\n\nHere's what I can do for you:\n• Answer general conversation, greetings, sports coaching, fitness & rules questions\n• Recommend real gear from our **${snapshot.inStockProducts.length} live in-stock products** by sport or budget\n• Guide you on **bat sizing, willow grades, knocking-in & care**\n• Check your **order status**, delivery timelines, COD fees, returns & 5–7 working days refunds\n• Run quick discount/price math and point you to the right store page`,
      actions: [
        { label: "Shop All Products", href: "/products" },
        { label: "Bat Finder Quiz", href: "/bat-finder" },
      ],
      followUps: ["Best bat under ₹2500", "All categories", "My order status"],
    };
  }

  // 6. Thanks / Appreciation / Bye / Short acknowledgements
  if (/\b(thank\s*you|thanks|thx|ty|shukriya|dhanyava?d|jazak\s*allah|meharbani|meh?rbani)\b/i.test(lower)) {
    return {
      ...base,
      reply: hinglish
        ? `Aapka bahut shukriya${nameTag}! 😊 Koi bhi aur sawal ho — bats, orders, sports tips, ya normal baat — bina jhijhak pooch lena!`
        : `You're most welcome${nameTag}! 😊 If you need anything else — gear advice, orders, sports tips, or store info — just ask anytime!`,
      followUps: ["Show today's deals", "Track my order", "Contact WhatsApp"],
    };
  }
  if (/\b(bye|goodbye|see you|allah\s*hafiz|khuda\s*hafiz|tata|alvida|cya)\b/i.test(lower)) {
    return {
      ...base,
      reply: hinglish
        ? `**Allah Hafiz${nameTag}!** 👋 Apna khayal rakhna — jab bhi sports gear ya help chahiye ho, **Sportify Kashmir** par wapas aana!`
        : `**Goodbye${nameTag}!** 👋 Take care and enjoy the game — come back anytime you need help at **Sportify Kashmir**!`,
    };
  }
  if (/^(ok|okay|k|okk|hmm|hm|nice|cool|great|good|awesome|super|badiya|achha|accha|theek hai|thik hai|fine|got it|thanks ok|shukriya bhai)[\s!.,👍👌😊]*$/i.test(lower)) {
    return {
      ...base,
      reply: hinglish
        ? `Bilkul! 👍 Jab bhi kuch aur poochhna ho — koi product, budget deal, order status, ya sports tip — bas likh do.`
        : `Awesome! 👍 Let me know anytime if you'd like to explore gear, compare options, check an order, or ask a sports question.`,
      followUps: ["Show best deals", "All categories", "Bat Finder Quiz"],
    };
  }

  // 7. Jokes / Fun / Bored
  if (/\b(joke|funny|hasao|chutkula|make me laugh|bored|bore ho raha)\b/i.test(lower)) {
    const jokes = [
      "Why was the cricket stadium so cool? Because it was filled with **fans**! 😂\n\nWant another one, or ready to find a monster Kashmir willow bat?",
      "Umpire: *'How's that?'*\nBowler: *'LBW, he didn't even move!'*\nBatsman: *'Sir, I'm playing chess in my head!'* 😄\n\nNeed any bat tips or live deals?",
      "Why did the football go to school? To get a little **kicked** into shape! ⚽😂",
    ];
    return {
      ...base,
      reply: jokes[Math.floor(Math.random() * jokes.length)],
      followUps: ["Another joke", "Best bat under ₹2500", "Cricket batting tips"],
    };
  }

  // 8. Love / Compliments / Insults gracefully
  if (/\b(i love you|love u|you are best|smart|amazing|genius|mast ho)\b/i.test(lower)) {
    return {
      ...base,
      reply: hinglish
        ? `Haha shukriya${nameTag}! 😄 Aapka pyaar aur trust hi **Sportify Kashmir** ki taqat hai. Batao aaj kis cheez mein help karoon?`
        : `Aww, thank you${nameTag}! 😄 Glad I could help. What would you like to explore next?`,
      followUps: ["Show trending gear", "Today's deals", "Ask a sports question"],
    };
  }

  // 9. Personal Order Tracking (REAL DB lookup for signed-in user!)
  if (/\b(my order|mera order|order status|where is my order|order kahan|track order|track my order|last order|recent order|mere orders|order history|parcel kahan|package)\b/i.test(lower)) {
    if (!userCtx?.user) {
      return {
        ...base,
        reply: hinglish
          ? `Apna real-time order status dekhne ke liye pehle **Login** karein — login ke baad main yahin aapke latest orders aur tracking details dikha dunga!`
          : `To check your live order status, please **Sign In** first — once signed in, I can pull up your latest orders and tracking details right here!`,
        actions: [
          { label: "Sign In", href: "/login" },
          { label: "Track Orders Page", href: "/orders" },
        ],
      };
    }
    if (!userCtx.recentOrders.length) {
      return {
        ...base,
        reply: hinglish
          ? `${firstName || "Hi"}, aapke account par abhi koi order nahi mila. Jab aap pehla order place karoge, uski live tracking aur invoice yahin mil jayegi!`
          : `Hi ${firstName || "there"}, I don't see any orders on your account yet. Once you place an order, you'll be able to track it live and download invoices here!`,
        actions: [{ label: "Browse Products", href: "/products" }],
        followUps: ["Best bat under ₹2500", "Show today's deals"],
      };
    }
    const lines = userCtx.recentOrders.slice(0, 3).map((o) => {
      const id = o.orderId || String(o._id).slice(-6).toUpperCase();
      const amt = Number(o.totalAmount || o.orderValue || 0).toLocaleString("en-IN");
      return `• **#${id}** — Status: **${o.orderStatus}** | Payment: ${o.paymentMethod}/${o.paymentStatus} | **₹${amt}**`;
    });
    return {
      ...base,
      reply: hinglish
        ? `Yeh rahe aapke latest orders${nameTag}:\n${lines.join("\n")}\n\nFull live tracking, invoice download, ya cancellation/return ke liye **My Orders** kholein:`
        : `Here are your latest orders${nameTag}:\n${lines.join("\n")}\n\nOpen **My Orders** for live tracking, invoice download, cancellations, or returns:`,
      actions: [{ label: "Open My Orders", href: "/orders" }],
      followUps: ["Return & refund policy", "Contact WhatsApp support"],
    };
  }

  // 10. Catalog Stats: categories, brands, product count
  if (/\b(how many products|kitne product|all categories|categories list|kaunse brand|brands list|what do you sell|kya milta|kya bechte|store inventory)\b/i.test(lower)) {
    const catList = snapshot.categories.map((c) => c.name).join(", ") || "Cricket, Football, Badminton, Gym & Fitness";
    const brandList = snapshot.brands.map((b) => b.name).join(", ") || "Verified sports brands";
    return {
      ...base,
      reply: hinglish
        ? `**Sportify Kashmir (Handwara)** mein abhi:\n• **${snapshot.inStockProducts.length} in-stock products** live available hain\n• **Categories:** ${catList}\n• **Brands:** ${brandList}\n• **Flash Sale:** ${snapshot.flashSaleActive ? "Active hai! 🔥" : "Abhi active timer nahi, par discounted items available hain."}`
        : `**Sportify Kashmir (Handwara) Live Catalog:**\n• **${snapshot.inStockProducts.length} in-stock products** ready to dispatch\n• **Categories:** ${catList}\n• **Brands:** ${brandList}\n• **Flash Sale:** ${snapshot.flashSaleActive ? "LIVE now! 🔥" : "No timed flash sale active, but regular discounts are live."}`,
      actions: [
        { label: "All Sports", href: "/sports" },
        { label: "Browse All Products", href: "/products" },
      ],
      followUps: ["Show cheapest products", "Best deals right now", "Best Kashmir willow bats"],
    };
  }

  // 11. Kashmir vs English Willow
  if (
    lower.includes("kashmir vs english") ||
    lower.includes("english willow") ||
    lower.includes("willow vs") ||
    (lower.includes("difference") && lower.includes("willow"))
  ) {
    const products = searchProducts(snapshot.inStockProducts, ["willow", "bat", "cricket"], budgetRange, 2).map(formatProductCard);
    return {
      ...base,
      reply: hinglish
        ? "**Kashmir Willow vs English Willow** — aapke game ke hisaab se comparison:"
        : "Side-by-side comparison for players choosing between **Kashmir Willow** and **English Willow**:",
      comparison: {
        itemA: {
          title: "Kashmir Willow (Handwara)",
          pros: [
            "Denser, tougher timber built for heavy match & tennis impact",
            "Handles Kashmir cold & damp pitch conditions reliably",
            "Ideal for club players & all-rounders",
            "Great value across Grade 1 / 2 / 3 clefts",
          ],
        },
        itemB: {
          title: "English Willow (Pro)",
          pros: [
            "Lighter natural density with crisp ping & rebound",
            "Softer fibers tailored for season leather match balls",
            "Requires regular knocking-in & anti-scuff sheet care",
            "Higher tournament price bracket",
          ],
        },
      },
      products,
      actions: [{ label: "Compare Products", href: "/compare" }],
      followUps: ["Leather vs tennis ball bat", "Bat size & weight guide", "How to knock in a bat"],
    };
  }

  // 12. Leather vs Tennis ball bats
  if (
    (lower.includes("leather") && lower.includes("tennis")) ||
    lower.includes("heavy tennis") ||
    lower.includes("soft tennis")
  ) {
    const kw = lower.includes("tennis") ? ["tennis", "bat", "willow"] : ["leather", "bat", "willow"];
    return {
      ...base,
      reply: "Choosing between a **Leather Ball** and **Tennis Ball** Kashmir Willow blade:",
      comparison: {
        itemA: {
          title: "Leather Ball Bat",
          pros: [
            "Double-pressed dense face for 156g leather/cork balls",
            "Thick 38–42mm edges + pronounced spine",
            "Needs 4,000–6,000 mallet knocks before match play",
          ],
        },
        itemB: {
          title: "Heavy / Soft Tennis Bat",
          pros: [
            "Lighter blade scoop/profile for fast swing speed",
            "Wider sweet spot tuned for Nivia/Cosco heavy tennis",
            "Ready to play quickly with minimal knocking",
          ],
        },
      },
      products: searchProducts(snapshot.inStockProducts, kw, budgetRange, 3).map(formatProductCard),
      actions: [{ label: "Take 60s Bat Finder Quiz", href: "/bat-finder" }],
      followUps: ["Bat size for my height", "Custom name on bat (+₹199)"],
    };
  }

  // 13. Bat Size / Height / Weight / Grade
  if (/\b(size|height|age|weight|harrow|short handle|long handle|grains?|grade|gram|lambai|vajan|wazan)\b/i.test(lower) && !/\b(lose weight|weight loss|gain weight)\b/i.test(lower)) {
    return {
      ...base,
      reply:
        "**Cricket Bat Size, Height & Weight Guide:**\n• **Size 4–5 (Age 8–11 | 4'6\"–5'0\"):** ~850g–980g\n• **Size 6 (Age 11–13 | 5'0\"–5'3\"):** ~980g–1050g\n• **Harrow (Age 12–14 | 5'3\"–5'6\"):** ~1060g–1120g\n• **Short Handle / SH (5'6\"–6'1\"):** Light `1140g–1170g`, Balanced `1180g–1220g`, Power `1230g+`\n• **Long Handle / LH (6'1\"+):** Extra 1-inch cane reach.\n\n**Grades:** Grade 1 has straight clean 7–10+ grains; Grade 2/3 offer strong willow durability at budget prices.",
      products: searchProducts(snapshot.inStockProducts, ["bat", "willow", "cricket"], budgetRange, 2).map(formatProductCard),
      actions: [
        { label: "Bat Finder Quiz", href: "/bat-finder" },
        { label: "View Size Guide", href: "/size-guide" },
      ],
      followUps: ["How to knock in & oil a bat", "Show Kashmir Willow bats"],
    };
  }

  // 14. Bat Care
  if (/\b(knock|oiling|oil|linseed|maintain|crack|toe guard|scuff|seasoning|bat care)\b/i.test(lower)) {
    const carePost = snapshot.posts.find((b) => /knock|oil|care|bat|willow|maint/i.test(b.postTitle || ""));
    return {
      ...base,
      reply:
        "**Kashmir Willow Bat Care Steps:**\n1. **Oiling:** Apply 1–2 tsp *raw linseed oil* lightly on face, edges & back (skip splice/labels). Rest flat for 24 hrs.\n2. **Knocking-In:** Gently tap face, edges & toe with a wooden mallet for 45–60 mins over 2–3 days.\n3. **Protection:** Add an anti-scuff sheet + rubber **toe guard** to prevent pitch moisture damage.\n4. **Storage:** Keep flat or upright in a cool dry room (never in hot cars or damp sheds).",
      actions: [
        ...(carePost ? [{ label: `Read: ${carePost.postTitle.slice(0, 28)}...`, href: `/blog/${carePost._id}` }] : []),
        { label: "All Care Guides", href: "/blog" },
      ],
      followUps: ["Show Combo Kits", "Best leather ball bat"],
    };
  }

  // 15. General Sports, Cricket Coaching, Fitness & Nutrition Knowledge!
  if (/\b(batting tip|how to bat|cover drive|pull shot|yorker|swing bowl|bowling tip|spin bowl|fast bowl|wicketkeep|fielding|cricket rule|lbw|powerplay|drs|dls|super over)\b/i.test(lower)) {
    return {
      ...base,
      reply: hinglish
        ? "**Cricket Skill & Rule Quick Guide:**\n• **Batting Basics:** Head still, eyes level, top-hand control, aur weight ball ki line par transfer karein. *Cover drive* ke liye front foot pitch of the ball par rakhein.\n• **Bowling Basics:** Consistent seam position aur follow-through par focus karein — *yorker* ke liye release point thoda late aur crease line target karein.\n• **Rules (Quick):** Powerplay (overs 1–6 in T20 / 1–10 in ODI) mein sirf 2 fielders 30-yard circle ke bahar. LBW mein pitch, impact aur hitting wickets teenon check hote hain.\n\nKis specific shot, bowling style, ya rule ke baare mein detail chahiye?"
        : "**Cricket Coaching & Rules Quick Guide:**\n• **Batting:** Keep your head still, lead with the top hand, and transfer weight into the line of the ball. For a clean *cover drive*, get your front foot close to the pitch.\n• **Bowling:** Focus on a consistent seam and full follow-through; target the base of the stumps for effective *yorkers*.\n• **Key Rules:** T20 Powerplay (overs 1–6) allows max 2 fielders outside the 30-yard circle. LBW requires checking pitching, impact, and hitting the stumps.\n\nAsk about any specific technique, rule, or gear!",
      products: searchProducts(snapshot.inStockProducts, ["cricket", "bat", "ball"], budgetRange, 2).map(formatProductCard),
      followUps: ["Best bat for leather ball", "Bat weight & size guide", "Fitness tips for cricketers"],
    };
  }

  if (/\b(workout|exercise|fitness tip|muscle|weight loss|lose weight|fat loss|diet|protein|stamina|cardio|warm ?up|stretch|injury|push ?up|squat|plank)\b/i.test(lower)) {
    return {
      ...base,
      reply: hinglish
        ? "**Fitness, Workout & Diet Basics:**\n• **Warm-up (5–10 min):** Dynamic stretches, high knees, arm circles — injury avoid karne ke liye zaroori.\n• **Strength (3–4 days/week):** Push-ups, squats, lunges, planks, aur dumbbells/resistance bands.\n• **Stamina:** Brisk running, intervals, ya skipping rope (15–25 min).\n• **Recovery & Diet:** Har din 2.5–3L paani, 7–8 ghante neend, aur balanced protein (eggs, dal, paneer, chicken, curd). *(Medical condition ho to doctor/coach se zaroor poochhein.)*"
        : "**Fitness, Workout & Nutrition Basics:**\n• **Warm-up (5–10 min):** Dynamic mobility, arm circles, and light jogging to prevent injuries.\n• **Strength (3–4×/week):** Push-ups, squats, lunges, planks, and progressive dumbbell/band training.\n• **Stamina:** Intervals, brisk runs, or jump rope for 15–25 minutes.\n• **Recovery:** 2.5–3L water daily, 7–8 hrs sleep, and steady protein (eggs, lentils, paneer, chicken, yogurt). *(Consult a doctor or certified coach for medical/injury advice.)*",
      products: searchProducts(snapshot.inStockProducts, ["gym", "fitness", "dumbbell", "running"], budgetRange, 2).map(formatProductCard),
      followUps: ["Show Gym & Fitness gear", "Running essentials", "Best deals today"],
    };
  }

  if (/\b(football tip|soccer tip|badminton tip|volleyball tip|tennis tip|racket|shuttle|goalkeeper|striker|dribbl|smash)\b/i.test(lower) && !/\b(buy|price|under|below|show|dikhao|chahiye)\b/i.test(lower)) {
    const sportKey = /badminton|racket|shuttle|smash/i.test(lower)
      ? "badminton"
      : /volleyball/i.test(lower)
      ? "volleyball"
      : /tennis/i.test(lower)
      ? "tennis"
      : "football";
    const tipMap = {
      football: hinglish
        ? "**Football Quick Tips:**\n• First touch soft rakho aur ball body ke close control karo.\n• Weak foot passing roz 10 min practice karo.\n• Firm-ground (FG) studs grass ke liye aur turf shoes artificial ground ke liye best hote hain."
        : "**Football Quick Tips:**\n• Keep a soft first touch and scan before receiving the ball.\n• Practice weak-foot passing for 10 minutes daily.\n• Match your boots to the surface — FG studs for grass, TF shoes for turf.",
      badminton: hinglish
        ? "**Badminton Quick Tips:**\n• Beginners ke liye light/medium flex racket (4U/5U) control aur speed ke liye best hai.\n• Clear shot ke baad hamesha center court par return karo.\n• Leather/feather shuttles smooth flight dete hain, nylon shuttles practice mein zyada tikte hain."
        : "**Badminton Quick Tips:**\n• Beginners should start with a lightweight (4U/5U), flexible racket for easy power and control.\n• Always recover to center court after every shot.\n• Nylon shuttles last longer for practice; feather shuttles offer sharper tournament flight.",
      volleyball: hinglish
        ? "**Volleyball Quick Tips:**\n• Passing (bump) mein arms straight lock rakho aur forearms se contact lo.\n• Knee pads aur cushioned indoor shoes landing injury se bachate hain."
        : "**Volleyball Quick Tips:**\n• Lock straight elbows and use your flat forearms for consistent passing.\n• Knee pads and cushioned grip shoes reduce impact strain during dives and jumps.",
      tennis: hinglish
        ? "**Tennis Quick Tips:**\n• Split-step opponent ke contact se just pehle karo fast reaction ke liye.\n• Balanced mid-headsize racket (100 sq in) power aur control ka best mix deta hai."
        : "**Tennis Quick Tips:**\n• Time a light split-step right as your opponent contacts the ball.\n• A 100 sq in balanced racket gives an ideal blend of forgiveness and control.",
    };
    return {
      ...base,
      reply: tipMap[sportKey],
      products: searchProducts(snapshot.inStockProducts, [sportKey], budgetRange, 2).map(formatProductCard),
      followUps: [`Show ${sportKey} gear`, "Best deals right now", "Shipping & COD info"],
    };
  }

  // 16. Customization
  if (/\b(custom|custom name|sticker|print name|engrav)\b/i.test(lower)) {
    return {
      ...base,
      reply:
        "**Custom Bat Name / Sticker Add-On (+₹199):**\nOpen any eligible cricket bat product page and enter your **Custom Name (up to 24 characters)** before adding to cart. Our **Handwara** workshop applies it before dispatch.",
      products: searchProducts(snapshot.inStockProducts, ["bat", "willow"], budgetRange, 2).map(formatProductCard),
      followUps: ["Build 10% Combo Bundle", "Delivery time for custom bats"],
    };
  }

  // 17. Bundles / Wholesale
  if (/\b(bundle|combo)\b/i.test(lower)) {
    return {
      ...base,
      reply:
        "**Complete Match Kit Combo (Save 10%):**\nPick any in-stock Kashmir Willow bat and pair it with a Grip, Match Ball & Toe Guard in our Bundle Builder for an automatic **10% combo savings**.",
      actions: [{ label: "Open Combo Bundle Builder", href: "/bundles" }],
      products: searchProducts(snapshot.inStockProducts, ["bat", "ball", "grip", "kit"], budgetRange, 3).map(formatProductCard),
      followUps: ["Show today's deals", "Shipping & COD policy"],
    };
  }
  if (/\b(wholesale|bulk|academy|school|club|team order)\b/i.test(lower)) {
    return {
      ...base,
      reply:
        "**Academy, School & Club Wholesale (Handwara):**\nWe supply bulk Kashmir Willow bats, match balls, stumps & team jerseys across Kashmir and India with special volume pricing.",
      actions: [
        { label: "Open Wholesale Enquiry", href: "/wholesale" },
        {
          label: "WhatsApp Bulk Desk",
          href: buildWhatsAppUrl("Assalamu Alaikum! I need academy/school bulk wholesale pricing."),
          external: true,
        },
      ],
      followUps: ["Show cricket bats", "Delivery times"],
    };
  }

  // 18. Return / Refund / Cancel / Invoice
  if (/\b(return|replace|refund|cancel|invoice|bill|wapas|paise wapas|non.?returnable|returnable)\b/i.test(lower)) {
    return {
      ...base,
      reply: hinglish
        ? "**Cancel, Return, Replacement & Refund Policy (Simple Rule):**\n• **Delivery se pehle:** Seedha **Cancel Order** (no OTP). Online-paid orders ka refund: *Cancelled → Refund Processing → Refund Completed* (5–7 working days; Wallet instant).\n• **Delivery ke baad (7-Day Policy):** Cancel nahi hota — eligible products par **Return** ya **Replacement** request kar sakte ho (*Not Returnable* items excluded).\n• **Return Flow (Paise wapas):** *Return Requested → Return Approved → Product Received → Refund Processing → Refund Completed*.\n• **Replacement Flow (Naya product):** *Replacement Requested → Approved → Old Product Received → New Product Shipped → Delivered* (replacement approve hone ke baad refund nahi hota).\n• **Invoice:** Har order ki PDF invoice **My Orders** mein milti hai."
        : "**Cancel, Return, Replacement & Refund Policy (Simple Rule):**\n• **Before Delivery:** **Cancel Order** directly from **My Orders** (no OTP). Prepaid orders follow *Cancelled → Refund Processing → Refund Completed* (5–7 working days via Razorpay; instant for Wallet).\n• **After Delivery (7-Day Policy):** Orders cannot be cancelled — choose **Return** or **Replacement** on eligible items (*Not Returnable* items excluded).\n• **Return Flow (Refund):** *Return Requested → Return Approved → Product Received → Refund Processing → Refund Completed*.\n• **Replacement Flow (New Product):** *Replacement Requested → Approved → Old Product Received → New Product Shipped → Delivered* (no refund once replacement is approved).\n• **Invoice:** Download PDF invoices anytime from **My Orders**.",
      actions: [
        { label: "My Orders", href: "/orders" },
        { label: "Return Policy", href: "/return-policy" },
      ],
      followUps: ["Mera order kahan hai?", "Shipping & COD fee", "Chat on WhatsApp"],
    };
  }

  // 19. Shipping, Delivery, Pincode, Payment, COD, UPI, Google Login
  if (/\b(delivery|shipping|pincode|cod|cash on delivery|upi|razorpay|gpay|phonepe|paytm|payment|wallet|google login|sign in|signup|register|password|handwara|srinagar|jammu|kashmir)\b/i.test(lower)) {
    if (/\b(google login|sign in|signup|register|password)\b/i.test(lower)) {
      return {
        ...base,
        reply: hinglish
          ? "**Account & Login Help:**\n• Aap **Continue with Google** se 1-click mein login/signup kar sakte ho.\n• Normal password ke liye kam se kam **8+ characters**, uppercase (`A–Z`), lowercase (`a–z`), number (`0–9`), aur special symbol (`@ # $ % !`) zaroori hai."
          : "**Account & Login Help:**\n• Use **Continue with Google** for instant 1-click sign-in or sign-up.\n• Standard passwords require **8+ characters** with uppercase (`A–Z`), lowercase (`a–z`), a number (`0–9`), and a special character (`@ # $ % !`).",
        actions: [
          { label: "Sign In", href: "/login" },
          { label: "Create Account", href: "/register" },
        ],
      };
    }
    const codLine =
      snapshot.codFee > 0
        ? `Cash on Delivery (COD, ₹${snapshot.codFee} fee)`
        : "Cash on Delivery (COD, **Free** — no extra fee)";
    return {
      ...base,
      reply: `**Shipping & Payment Info (${STORE_INFO.dispatchOrigin}):**\n• **Kashmir Valley:** 1–3 Business Days\n• **Jammu Region:** 2–4 Business Days\n• **Rest of India:** 4–7 Business Days\n• **Free Shipping:** Orders above **₹${snapshot.freeShippingThreshold.toLocaleString("en-IN")}**\n• **Payments:** ${codLine}, UPI (GPay, PhonePe, Paytm), Cards via Razorpay & Sportify Pay Wallet.`,
      actions: [
        { label: "Shipping Policy", href: "/shipping-policy" },
        { label: "Go to Cart", href: "/cart" },
      ],
      followUps: ["Return & refund policy", "Mera order kahan hai?", "Best deals under ₹2000"],
    };
  }

  // 20. Cheapest / Most expensive / Deals / Offers
  if (/\b(cheapest|lowest price|sabse sasta|most expensive|highest price|mehnga|deal|discount|offer|sale|coupon|spin|sasta)\b/i.test(lower)) {
    let list = [...snapshot.inStockProducts];
    if (budgetRange.min != null) list = list.filter((p) => getPricing(p).finalPrice >= budgetRange.min);
    if (budgetRange.max != null) list = list.filter((p) => getPricing(p).finalPrice <= budgetRange.max);

    let reply = "";
    if (/\b(cheapest|lowest price|sabse sasta|sasta)\b/i.test(lower)) {
      list.sort((a, b) => getPricing(a).finalPrice - getPricing(b).finalPrice);
      reply = hinglish ? "Yeh rahe hamare **sabse budget-friendly in-stock items**:" : "Here are our **most affordable in-stock items**:";
    } else if (/\b(most expensive|highest price|mehnga)\b/i.test(lower)) {
      list.sort((a, b) => getPricing(b).finalPrice - getPricing(a).finalPrice);
      reply = hinglish ? "Yeh rahe hamare **premium / top-tier in-stock items**:" : "Here are our **premium / top-priced in-stock items**:";
    } else {
      const discounted = list.filter((p) => Number(p.discount || 0) > 0);
      list = (discounted.length ? discounted : list).sort((a, b) => Number(b.discount || 0) - Number(a.discount || 0));
      reply = budgetRange.max
        ? `Here are live discounted items under **₹${budgetRange.max.toLocaleString("en-IN")}**:`
        : "Here are live discounted deals currently in stock (plus try our **10% Combo Bundles** & **Spin & Win**!):";
    }
    return {
      ...base,
      reply,
      products: list.slice(0, 3).map(formatProductCard),
      actions: [
        { label: "Explore All Deals", href: "/sale" },
        { label: "10% Combo Bundles", href: "/bundles" },
      ],
      followUps: ["Best Kashmir willow bats", "Shipping & COD info"],
    };
  }

  // 21. Contact / WhatsApp / Support
  if (/\b(whatsapp|phone|call|contact|human|agent|support|number|email|address|location|dukaan|shop kahan)\b/i.test(lower)) {
    return {
      ...base,
      reply: `**Sportify Kashmir Contact Details:**\n• **Address:** ${snapshot.siteAddress}\n• **Phone / WhatsApp:** ${snapshot.sitePhone}\n• **Email:** ${snapshot.siteEmail}\n\nSeedha WhatsApp par bat photos, sizing advice, ya order help le sakte ho!`,
      actions: [
        {
          label: `WhatsApp (${snapshot.sitePhone})`,
          href: buildWhatsAppUrl("Assalamu Alaikum Sportify Kashmir! Need help from Sportify AI."),
          external: true,
        },
        { label: "Contact Page", href: "/contact" },
      ],
      followUps: ["Shipping & COD info", "Mera order kahan hai?"],
    };
  }

  // 22. Product / Catalog Search (including follow-up context like user saying "under 2000" after asking about "bats")
  const stopWords = new Set([
    "show", "me", "best", "for", "the", "and", "with", "under", "below", "above", "from", "want",
    "need", "buy", "price", "rate", "cost", "kitna", "kitne", "chahiye", "kaunsa", "dikhao", "dikhavo",
    "batao", "batado", "hai", "hain", "in", "of", "to", "a", "an", "is", "are", "can", "you", "have",
    "do", "any", "please", "pls", "plz", "give", "find", "looking", "bhai", "bro", "yaar", "koi",
    "achha", "accha", "badiya", "top", "good", "between", "and", "ke", "ka", "ki", "ko", "mein", "par",
    "se", "tak", "aur", "more", "zyada", "what", "which", "who", "how", "why", "when", "where",
  ]);
  let tokens = lower
    .replace(/[^\w\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !stopWords.has(w) && !/^\d+$/.test(w));

  // If user gave only a follow-up budget (e.g. "under 1500" or "aur dikhao"), borrow topic from last user message
  if (tokens.length === 0 && (hasBudget || /\b(more|aur|next|other)\b/i.test(lower))) {
    const prevUser = [...history].reverse().find((h) => h.role === "user")?.content || "";
    tokens = prevUser
      .toLowerCase()
      .replace(/[^\w\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 2 && !stopWords.has(w) && !/^\d+$/.test(w));
  }

  const matched =
    tokens.length > 0 || hasBudget
      ? searchProducts(snapshot.inStockProducts, tokens, budgetRange, 3)
      : [];

  if (matched.length > 0) {
    const budgetText =
      budgetRange.min != null && budgetRange.max != null
        ? ` between **₹${budgetRange.min.toLocaleString("en-IN")}** and **₹${budgetRange.max.toLocaleString("en-IN")}**`
        : budgetRange.max != null
        ? ` under **₹${budgetRange.max.toLocaleString("en-IN")}**`
        : budgetRange.min != null
        ? ` above **₹${budgetRange.min.toLocaleString("en-IN")}**`
        : "";
    return {
      ...base,
      reply: hinglish
        ? `Yeh rahe **Sportify Kashmir (Handwara)** ke best in-stock options${budgetText} *("${query}")* ke liye:`
        : `Here are the best matching in-stock items from **Handwara**${budgetText} for *"${query}"*:`,
      products: matched.map(formatProductCard),
      actions: [{ label: "View All Products", href: `/products${tokens.length ? `?search=${encodeURIComponent(tokens[0])}` : ""}` }],
      followUps: ["Return policy & delivery", "Compare options", "Show deals under ₹2000"],
    };
  }

  // 23. Friendly, intelligent general-chat fallback (no robotic "product not found" on non-shopping messages!)
  const looksLikeShoppingQuery = hasBudget || /\b(buy|price|rate|stock|available|milega|chahiye|dikhao|product|order|bat|ball|shoe|kit|gloves|jersey)\b/i.test(lower);
  if (looksLikeShoppingQuery) {
    return {
      ...base,
      reply: hinglish
        ? `Mujhe *"${query}"* ke liye exact in-stock match abhi catalog mein nahi mila${budgetRange.max ? ` **₹${budgetRange.max.toLocaleString("en-IN")}** ke andar` : ""}.\n\nAap **All Products** dekh sakte ho ya seedha hamari **Handwara team** se WhatsApp par pooch sakte ho — custom order bhi karwa sakte hain!`
        : `I couldn't find an exact in-stock match for **"${query}"**${budgetRange.max ? ` under ₹${budgetRange.max.toLocaleString("en-IN")}` : ""}.\n\nYou can browse our full catalog or ask our **Handwara team** on WhatsApp for custom availability:`,
      actions: [
        { label: "Browse All Products", href: "/products" },
        {
          label: "Ask on WhatsApp",
          href: buildWhatsAppUrl(`Assalamu Alaikum! Looking for: ${query}`),
          external: true,
        },
      ],
      followUps: ["All categories", "Best deals right now", "Best Kashmir willow bats"],
    };
  }

  return {
    ...base,
    reply: hinglish
      ? `Achha sawal hai — *"${query}"*! 😊\n\nMain abhi **sports gear, cricket coaching, fitness & diet tips, bat sizing/care, live orders, delivery/COD, 7-day returns, calculations**, aur hamare **${snapshot.inStockProducts.length} Handwara products** mein best madad kar sakta hoon. Batao kya jaanna chahte ho?`
      : `Good question — *"${query}"*! 😊\n\nI can help right away with **sports gear, cricket & fitness tips, bat sizing & care, live order tracking, delivery/COD, returns & refunds, quick math**, and all **${snapshot.inStockProducts.length} in-stock Handwara products**. What would you like to explore?`,
    followUps: ["How are you?", "Best bat under ₹2500", "Cricket batting tips", "All categories"],
    actions: [
      { label: "Browse Products", href: "/products" },
      {
        label: "WhatsApp Support",
        href: buildWhatsAppUrl(`Assalamu Alaikum! Question: ${query}`),
        external: true,
      },
    ],
  };
}

exports.getAssistantStatus = async (_req, res) => {
  const info = detectProvider();
  return res.status(200).json({
    success: true,
    data: {
      provider: info.provider,
      model: info.model,
      label: info.label,
      fullAiEnabled: info.provider !== "smart-local",
    },
  });
};

exports.chat = async (req, res) => {
  try {
    if (isChatRateLimited(req.ip)) {
      return res.status(429).json({
        success: false,
        message: "Too many assistant messages. Please wait a minute and try again.",
      });
    }

    const message = String(req.body?.message || "").trim().slice(0, 1200);
    if (!message) {
      return res.status(400).json({
        success: false,
        message: "Message is required",
      });
    }

    const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
    const history = rawHistory
      .filter((h) => h && (h.role === "user" || h.role === "assistant") && typeof h.content === "string")
      .slice(-10)
      .map((h) => ({
        role: h.role,
        content: h.content.trim().slice(0, 800),
      }))
      .filter((h) => h.content.length > 0);

    const [snapshot, userCtx] = await Promise.all([
      getStoreSnapshot(),
      getOptionalUserContext(req),
    ]);

    const providerInfo = detectProvider();
    if (providerInfo.provider !== "smart-local") {
      const systemPrompt = buildSystemPrompt(snapshot, userCtx);
      const llmRes = await tryExternalLlm(systemPrompt, history, message);
      if (llmRes?.text) {
        const parsed = parseLlmPayload(llmRes.text, snapshot);
        if (parsed?.reply) {
          return res.status(200).json({
            success: true,
            data: {
              ...parsed,
              provider: llmRes.provider,
              model: llmRes.model,
              label: llmRes.label,
              fullAiEnabled: true,
              indexedCount: snapshot.inStockProducts.length,
            },
          });
        }
      }
    }

    const localRes = buildSmartLocalResponse(message, history, snapshot, userCtx);
    return res.status(200).json({
      success: true,
      data: {
        ...localRes,
        provider: "smart-local",
        model: "sportify-smart-v2",
        label: "Smart AI",
        fullAiEnabled: false,
        indexedCount: snapshot.inStockProducts.length,
      },
    });
  } catch (error) {
    console.error("Assistant chat error:", error?.message || error);
    return res.status(500).json({
      success: false,
      message: "Sportify AI is temporarily busy. Please try again.",
    });
  }
};
