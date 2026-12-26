// Sportify Kashmir Backend Server
const path = require("path");
const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const mongoose = require("mongoose");
const connectDb = require("./config/connectDb");
const sendEmail = require("./utilities/emailService");

const compression = require("compression");
const app = express();
const port = process.env.PORT || 4000;

// Connect DB at startup
connectDb();

// Trust first proxy (Render/Cloudflare) so req.ip reflects the real client IP for rate limiting
app.set("trust proxy", 1);

// Enforce HTTPS in production when behind a reverse proxy
app.use((req, res, next) => {
  if (
    process.env.NODE_ENV === "production" &&
    req.headers["x-forwarded-proto"] &&
    String(req.headers["x-forwarded-proto"]).split(",")[0].trim().toLowerCase() === "http"
  ) {
    return res.redirect(301, `https://${req.headers.host}${req.originalUrl}`);
  }
  next();
});

// Middlewares
app.disable("x-powered-by");
app.use(compression());

// ✅ CORS configuration (MUST be first middleware so all requests & preflights pass)
const configuredFrontendOrigins = [
  process.env.FRONTEND_URL,
  ...(process.env.FRONTEND_URLS || '').split(','),
  process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null,
].filter(Boolean);

const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:3001',
  'http://localhost:4000',
  'https://sportify-kashmir1.vercel.app',
  ...configuredFrontendOrigins,
].filter(Boolean);

const corsOptions = {
  origin: function(origin, callback) {
    if (!origin) return callback(null, true);
    
    const cleanOrigin = origin.replace(/\/$/, "");
    const isAllowed = allowedOrigins.some(o => {
      const cleanO = o ? o.replace(/\/$/, "") : "";
      return cleanOrigin === cleanO;
    });
    const isProjectPreview =
      /^https:\/\/sportify-kashmir1(?:-[a-z0-9-]+)?\.vercel\.app$/i.test(cleanOrigin) ||
      /^https:\/\/sportify-kashmir1(?:-[a-z0-9-]+)?\.onrender\.com$/i.test(cleanOrigin);
    const isPrivate172 = /^http:\/\/172\.(?:1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}(?::\d+)?$/.test(cleanOrigin);

    const isDevLocalOrigin =
      process.env.NODE_ENV !== "production" &&
      (
        cleanOrigin.startsWith('http://localhost:') ||
        cleanOrigin.startsWith('http://127.0.0.1:') ||
        cleanOrigin.startsWith('http://10.') ||
        cleanOrigin.startsWith('http://192.168.') ||
        isPrivate172
      );

    if (
      isAllowed ||
      isProjectPreview ||
      isDevLocalOrigin ||
      cleanOrigin === 'https://sportify-kashmir1.vercel.app'
    ) {
      callback(null, true);
    } else {
      console.warn('🚫 Blocked unlisted CORS origin:', origin);
      callback(null, false);
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Cache-Control', 'cache-control', 'Pragma', 'Expires', 'X-Device-Id'],
  optionsSuccessStatus: 200
};

app.use(cors(corsOptions));
app.options("*", cors(corsOptions));

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(self)");
  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
  if (process.env.NODE_ENV === "production") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  next();
});
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: true, limit: "100kb" }));
app.use(cookieParser());

const requestBuckets = new Map();
const rateCleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [k, v] of requestBuckets) {
    if (!v || v.resetAt <= now) requestBuckets.delete(k);
  }
}, 15 * 60 * 1000);
if (rateCleanupTimer.unref) rateCleanupTimer.unref();

const SENSITIVE_RATE_PREFIXES = [
  "/user/login",
  "/user/google-auth",
  "/user/register",
  "/user/send-otp",
  "/user/resend-otp",
  "/user/verify-otp",
  "/user/verify-reset-otp",
  "/user/forgot-pass",
  "/user/forgot-password",
  "/user/reset-password",
  "/user/change/password",
];

const CONTACT_RATE_PREFIXES = ["/contact/submit"];

app.use((req, res, next) => {
  if (req.method === "OPTIONS") return next();
  const isLoginPath = req.path === "/user/login" || req.path.startsWith("/user/login/");
  const isAuthPath = SENSITIVE_RATE_PREFIXES.some((prefix) => req.path.startsWith(prefix));
  const isContactPath = CONTACT_RATE_PREFIXES.some((prefix) => req.path.startsWith(prefix));
  const bucketType = isLoginPath ? "login" : isAuthPath ? "auth" : isContactPath ? "contact" : "api";
  const key = `${req.ip}:${bucketType}`;
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const limit = isLoginPath ? 15 : isAuthPath ? 40 : isContactPath ? 20 : 1000;
  const bucket = requestBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    requestBuckets.set(key, { count: 1, resetAt: now + windowMs });
  } else if (bucket.count >= limit) {
    res.setHeader("Retry-After", Math.ceil((bucket.resetAt - now) / 1000));
    return res.status(429).json({ success: false, message: "Too many requests. Please try again later." });
  } else {
    bucket.count += 1;
  }
  next();
});

app.use((req, res, next) => {
  const rejectOperators = (value) => {
    if (!value || typeof value !== "object") return false;
    return Object.entries(value).some(([key, nested]) => key.startsWith("$") || key.includes(".") || rejectOperators(nested));
  };
  if (rejectOperators(req.body) || rejectOperators(req.query) || rejectOperators(req.params)) {
    return res.status(400).json({ success: false, message: "Invalid request data" });
  }
  next();
});

// Auto-reconnect / check DB connection before handling requests
app.use(async (req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    await connectDb();
  }
  next();
});

// Static uploads
// Upload filenames are immutable, so let browsers/CDNs reuse optimized image sources.
app.use("/uploads", express.static(require("path").join(__dirname, "uploads"), {
  maxAge: "7d",
  immutable: true,
  setHeaders: (res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
  },
}));

// Routes
app.use("/user", require("./routes/userRoutes"));
app.use("/product", require("./routes/productRoutes"));
app.use("/reviews", require("./routes/reviewRoutes"));
app.use("/api/reviews", require("./routes/reviewRoutes"));
app.use("/stock-notifications", require("./routes/stockNotificationRoutes"));
app.use("/category", require("./routes/categoryRoutes"));
app.use("/brand", require("./routes/brandRoutes"));
app.use("/orders", require("./routes/orderRoutes"));
app.use("/api/orders", require("./routes/orderRoutes"));
app.use("/addresses", require("./routes/addressRoutes"));
app.use("/cart", require("./routes/cartRoutes"));
app.use("/api/payment", require("./routes/paymentRoutes"));
app.use("/refund", require("./routes/refundRoutes"));
app.use("/returns", require("./routes/returnRoutes"));
app.use("/api/returns", require("./routes/returnRoutes"));
app.use("/shipping", require("./routes/shippingRoutes"));
app.use("/api/shipping", require("./routes/shippingRoutes"));
app.use("/admin", require("./routes/adminRoutes"));
app.use("/contact", require("./routes/contactRoutes"));
app.use("/posts", require("./routes/postRoutes"));
app.use("/coupon", require("./routes/couponRoutes"));
app.use("/coupons", require("./routes/couponRoutes"));
app.use("/banners", require("./routes/bannerRoutes"));
app.use("/notifications", require("./routes/notificationRoutes"));
app.use("/membership", require("./routes/membershipRoutes"));
app.use("/api/membership", require("./routes/membershipRoutes"));
app.use("/assistant", require("./routes/assistantRoutes"));
app.use("/api/assistant", require("./routes/assistantRoutes"));


// Health check
app.get("/", (req, res) => {
  res.status(200).json({ success: true, message: "API is running!" });
});

app.get("/health/notifications", (req, res) => {
  res.json({
    success: true,
    email: sendEmail.getConfig(),
    whatsapp: {
      twilioConfigured: Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_WHATSAPP_FROM),
      apiConfigured: Boolean(process.env.WHATSAPP_API_URL),
      templateConfigured: Boolean(process.env.TWILIO_WHATSAPP_CONTENT_SID),
    },
  });
});

// 404 handler
app.use("*", (req, res) => {
  res.status(404).json({ success: false, message: "Route not found" });
});

// Error handler
app.use((err, req, res, next) => {
  console.error("Error:", process.env.NODE_ENV === "production" ? err.message : err.stack);
  if (err.code === "LIMIT_UNEXPECTED_FILE") {
    return res.status(400).json({ success: false, message: `Unexpected upload field "${err.field || "unknown"}". Use "images" for product images.` });
  }
  if (err.name === "MulterError" || (err.message && err.message.startsWith("Only image files are allowed"))) {
    return res.status(400).json({ success: false, message: err.message });
  }
  const safeMessage =
    process.env.NODE_ENV === "production"
      ? "Something went wrong!"
      : err.message || "Something went wrong!";
  res.status(500).json({ success: false, message: safeMessage });
});

// Start server
app.listen(port, () => {
  console.log(`🚀 Server running on port ${port}`);
  console.log("[notifications] email configuration:", sendEmail.getConfig());
  console.log("[notifications] WhatsApp configured:", Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_WHATSAPP_FROM) || Boolean(process.env.WHATSAPP_API_URL));
});
