const crypto = require("crypto");
const Coupon = require("../models/couponModel");
const SpinRecord = require("../models/spinRecordModel");
const { SPIN_WHEEL_CONFIG, pickWeightedSlice } = require("../config/spinWheelConfig");
const { calculateCouponDiscount } = require("../utilities/couponHelper");

const DEVICE_COOKIE_NAME = "sk_spin_device";

function getSpinCooldownMs() {
  if (SPIN_WHEEL_CONFIG.enforceSingleSpinLifetime) return 0;
  const days = Number(SPIN_WHEEL_CONFIG.cooldownDays ?? 0);
  return days > 0 ? days * 24 * 60 * 60 * 1000 : 0;
}

function isSpinInCooldown(record) {
  if (!record) return false;
  const cooldownMs = getSpinCooldownMs();
  if (cooldownMs <= 0) return true; // Lifetime single spin per account/device
  if (!record.createdAt) return true;
  return new Date(record.createdAt).getTime() + cooldownMs > Date.now();
}

function getNextSpinAt(record) {
  const cooldownMs = getSpinCooldownMs();
  if (cooldownMs <= 0 || !record?.createdAt) return null;
  return new Date(new Date(record.createdAt).getTime() + cooldownMs);
}

function extractClientIp(req) {
  const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return fwd || req.ip || req.connection?.remoteAddress || "";
}

function buildFingerprintHash(req) {
  const ip = extractClientIp(req);
  const ua = String(req.headers["user-agent"] || "").slice(0, 120);
  if (!ip && !ua) return "";
  return crypto.createHash("sha256").update(`${ip}|${ua}`).digest("hex");
}

function getOrCreateDeviceId(req) {
  const cookieId = String(req.cookies?.[DEVICE_COOKIE_NAME] || "").trim();
  const headerId = String(req.headers["x-device-id"] || req.body?.deviceId || req.query?.deviceId || "").trim();
  const candidate = cookieId || headerId;
  if (candidate && /^[a-zA-Z0-9_-]{8,80}$/.test(candidate)) {
    return { deviceId: candidate, isNew: !cookieId };
  }
  return { deviceId: `skdev_${crypto.randomBytes(12).toString("hex")}`, isNew: true };
}

async function findExistingSpin({ userId, deviceId, fingerprintHash }) {
  // When logged in, scope strictly to the user account so every user gets their own spin
  // even when multiple accounts share the same phone/laptop/browser.
  if (userId) {
    return SpinRecord.findOne({ userId }).sort({ createdAt: -1 }).lean();
  }
  const orConditions = [];
  if (deviceId) orConditions.push({ deviceId });
  if (fingerprintHash) orConditions.push({ fingerprintHash });
  if (orConditions.length === 0) return null;
  return SpinRecord.findOne({ $or: orConditions }).sort({ createdAt: -1 }).lean();
}

// 1. Get All Coupons (Admin gets full list; Public gets only active non-spin promo codes without user PII)
exports.getAllCoupons = async (req, res) => {
  try {
    let isAdminCaller = false;
    if (req.userId) {
      const { User } = require("../models/userModel");
      const caller = await User.findById(req.userId).select("isAdmin").lean();
      isAdminCaller = Boolean(caller && (caller.isAdmin === true || String(caller.isAdmin) === "true"));
    }

    if (isAdminCaller) {
      const coupons = await Coupon.find().select("-usedBy").sort({ createdAt: -1 });
      return res.status(200).json({ success: true, data: coupons });
    }

    const publicCoupons = await Coupon.find({
      isActive: true,
      expiryDate: { $gt: new Date() },
      code: { $not: /^SPIN/i },
    })
      .select("code discountType discountValue maxDiscountAmount minOrderValue expiryDate membersOnly")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      data: publicCoupons,
    });
  } catch (error) {
    console.error("Get coupons error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch coupons",
    });
  }
};

// 2. Add New Coupon (Admin)
exports.addCoupon = async (req, res) => {
  try {
    const {
      code,
      discountType,
      discountValue,
      maxDiscountAmount,
      minOrderValue,
      startDate,
      expiryDate,
      usageLimit,
      perUserLimit,
      membersOnly,
    } = req.body;

    if (!code || !discountValue || !expiryDate) {
      return res.status(400).json({
        success: false,
        message: "Code, discount value, and expiry date are required",
      });
    }

    const cleanCode = String(code).trim().toUpperCase();
    const existing = await Coupon.findOne({ code: cleanCode });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: "Coupon code already exists",
      });
    }

    const newCoupon = await Coupon.create({
      code: cleanCode,
      discountType: discountType || "Percentage",
      discountValue: Number(discountValue),
      maxDiscountAmount: Number(maxDiscountAmount || 0),
      minOrderValue: Number(minOrderValue || 0),
      startDate: startDate ? new Date(startDate) : new Date(),
      expiryDate: new Date(expiryDate),
      usageLimit: Number(usageLimit || 0),
      perUserLimit: Number(perUserLimit || 1),
      membersOnly: Boolean(membersOnly),
    });

    return res.status(201).json({
      success: true,
      message: "Coupon created successfully",
      data: newCoupon,
    });
  } catch (error) {
    console.error("Add coupon error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to create coupon",
    });
  }
};

// 3. Edit / Update Coupon (Admin)
exports.updateCoupon = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      code,
      discountType,
      discountValue,
      maxDiscountAmount,
      minOrderValue,
      startDate,
      expiryDate,
      usageLimit,
      perUserLimit,
      isActive,
      membersOnly,
    } = req.body;

    const coupon = await Coupon.findById(id);
    if (!coupon) {
      return res.status(404).json({ success: false, message: "Coupon not found" });
    }

    if (code) coupon.code = String(code).trim().toUpperCase();
    if (discountType) coupon.discountType = discountType;
    if (discountValue !== undefined) coupon.discountValue = Number(discountValue);
    if (maxDiscountAmount !== undefined) coupon.maxDiscountAmount = Number(maxDiscountAmount);
    if (minOrderValue !== undefined) coupon.minOrderValue = Number(minOrderValue);
    if (startDate) coupon.startDate = new Date(startDate);
    if (expiryDate) coupon.expiryDate = new Date(expiryDate);
    if (usageLimit !== undefined) coupon.usageLimit = Number(usageLimit);
    if (perUserLimit !== undefined) coupon.perUserLimit = Number(perUserLimit);
    if (isActive !== undefined) coupon.isActive = Boolean(isActive);
    if (membersOnly !== undefined) coupon.membersOnly = Boolean(membersOnly);

    await coupon.save();

    return res.status(200).json({
      success: true,
      message: "Coupon updated successfully",
      data: coupon,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 4. Toggle Coupon Status (Admin)
exports.toggleCouponStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const coupon = await Coupon.findById(id);
    if (!coupon) {
      return res.status(404).json({
        success: false,
        message: "Coupon not found",
      });
    }

    coupon.isActive = !coupon.isActive;
    await coupon.save();

    return res.status(200).json({
      success: true,
      message: `Coupon ${coupon.isActive ? "activated" : "deactivated"} successfully`,
      data: coupon,
    });
  } catch (error) {
    console.error("Toggle coupon error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to update coupon status",
    });
  }
};

// 5. Delete Coupon (Admin)
exports.deleteCoupon = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Coupon.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Coupon not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Coupon deleted successfully",
    });
  } catch (error) {
    console.error("Delete coupon error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to delete coupon",
    });
  }
};

// 6. Validate Coupon during Checkout (Customer)
exports.validateCoupon = async (req, res) => {
  try {
    const { code, orderAmount = 0 } = req.body;
    const userId = req.userId;

    if (!code) {
      return res.status(400).json({ success: false, message: "Coupon code is required" });
    }

    const subtotal = Number(orderAmount);
    const { coupon, code: cleanCode, discountAmount, freeShipping } = await calculateCouponDiscount(
      code,
      subtotal,
      userId
    );

    const savingsLabel = freeShipping
      ? `Coupon ${cleanCode} applied! Free shipping unlocked on this order.`
      : `Coupon applied! You saved ₹${discountAmount}`;

    return res.status(200).json({
      success: true,
      message: savingsLabel,
      data: {
        code: cleanCode,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        discountAmount: Number(discountAmount.toFixed(2)),
        freeShipping: Boolean(freeShipping),
        minOrderValue: Number(coupon.minOrderValue || 0),
        expiryDate: coupon.expiryDate || null,
        finalAmount: Number(Math.max(0, subtotal - discountAmount).toFixed(2)),
      },
    });
  } catch (error) {
    const status = error.statusCode || 500;
    return res.status(status).json({ success: false, message: error.message });
  }
};

// 5b. Public Spin Wheel Configuration (single editable config on server)
exports.getSpinConfig = async (_req, res) => {
  return res.status(200).json({
    success: true,
    data: {
      enabled: SPIN_WHEEL_CONFIG.enabled,
      autoOpenDelayMs: SPIN_WHEEL_CONFIG.autoOpenDelayMs,
      installPromptDelayMs: SPIN_WHEEL_CONFIG.installPromptDelayMs,
      singleSpinLifetime: Boolean(SPIN_WHEEL_CONFIG.enforceSingleSpinLifetime),
      cooldownDays: Number(SPIN_WHEEL_CONFIG.cooldownDays ?? 0),
      winningProbabilityPercent: Number(SPIN_WHEEL_CONFIG.winningProbabilityPercent ?? 20),
      slices: SPIN_WHEEL_CONFIG.slices.map((s) => ({
        id: s.id,
        label: s.label,
        discountType: s.discountType,
        discountValue: s.discountValue,
        minOrderValue: s.minOrderValue,
        validityHours: s.validityHours,
        weight: s.weight,
        bg: s.bg,
        color: s.color,
        icon: s.icon,
        title: s.title,
      })),
    },
  });
};

// 5c. Check if current logged-in user has already spun
exports.getSpinStatus = async (req, res) => {
  try {
    const userId = req.userId || null;
    const { deviceId, isNew } = getOrCreateDeviceId(req);

    if (isNew || !req.cookies?.[DEVICE_COOKIE_NAME]) {
      const isProd = process.env.NODE_ENV === "production";
      res.cookie(DEVICE_COOKIE_NAME, deviceId, {
        httpOnly: true,
        secure: isProd,
        sameSite: isProd ? "none" : "lax",
        maxAge: 365 * 24 * 60 * 60 * 1000,
      });
    }

    // Spin & Win requires login — never show or bind another user's spin state to guests
    if (!userId) {
      return res.status(200).json({
        success: true,
        data: { hasSpun: false, requiresLogin: true, deviceId, record: null, nextSpinAt: null },
      });
    }

    const existing = await findExistingSpin({ userId });

    if (!existing || !isSpinInCooldown(existing)) {
      return res.status(200).json({
        success: true,
        data: { hasSpun: false, requiresLogin: false, deviceId, record: null, nextSpinAt: null },
      });
    }

    let couponUsed = false;
    if (existing.couponCode) {
      const couponDoc = await Coupon.findOne({ code: existing.couponCode })
        .select("isActive usedCount usageLimit")
        .lean();
      couponUsed = Boolean(
        !couponDoc ||
          !couponDoc.isActive ||
          (couponDoc.usageLimit > 0 && couponDoc.usedCount >= couponDoc.usageLimit)
      );
    }

    return res.status(200).json({
      success: true,
      data: {
        hasSpun: true,
        deviceId,
        nextSpinAt: getNextSpinAt(existing),
        record: {
          sliceId: existing.sliceId,
          sliceIndex: existing.sliceIndex,
          label: existing.label,
          title: existing.title,
          discountType: existing.discountType,
          discountValue: existing.discountValue,
          minOrderValue: existing.minOrderValue,
          couponCode: couponUsed ? "" : existing.couponCode,
          couponUsed,
          expiresAt: existing.expiresAt,
        },
      },
    });
  } catch (error) {
    console.error("Spin status error:", error);
    return res.status(500).json({ success: false, message: "Failed to check spin status" });
  }
};

// 6. Execute Server-Verified Single Spin (1 spin per account or per device)
exports.generateSpinCoupon = async (req, res) => {
  try {
    if (!SPIN_WHEEL_CONFIG.enabled) {
      return res.status(403).json({ success: false, message: "Spin wheel is currently paused" });
    }

    const userId = req.userId || null;
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Please login first to spin the wheel!",
      });
    }
    const { deviceId } = getOrCreateDeviceId(req);
    const fingerprintHash = buildFingerprintHash(req);

    const existing = await findExistingSpin({ userId });
    if (existing && isSpinInCooldown(existing)) {
      let couponUsed = false;
      if (existing.couponCode) {
        const couponDoc = await Coupon.findOne({ code: existing.couponCode })
          .select("isActive usedCount usageLimit")
          .lean();
        couponUsed = Boolean(
          !couponDoc ||
            !couponDoc.isActive ||
            (couponDoc.usageLimit > 0 && couponDoc.usedCount >= couponDoc.usageLimit)
        );
      }

      const nextSpinAt = getNextSpinAt(existing);
      return res.status(200).json({
        success: true,
        alreadySpun: true,
        message: nextSpinAt
          ? `You can spin the wheel once per week. Next spin unlocks on ${nextSpinAt.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}.`
          : "You have already used this week's spin.",
        data: {
          sliceId: existing.sliceId,
          sliceIndex: existing.sliceIndex,
          label: existing.label,
          title: existing.title,
          discountType: existing.discountType,
          discountValue: existing.discountValue,
          minOrderValue: existing.minOrderValue,
          code: couponUsed ? "" : existing.couponCode || "",
          couponUsed,
          expiresAt: existing.expiresAt,
          deviceId,
          nextSpinAt,
        },
      });
    }

    const { slice, sliceIndex } = pickWeightedSlice(SPIN_WHEEL_CONFIG.slices);
    let createdCode = "";
    let expiryDate = null;

    const isEligibleDiscountSlice =
      slice.discountType === "Percentage" &&
      Number(slice.discountValue || 0) > 0 &&
      Number(slice.discountValue || 0) < 100;

    if (isEligibleDiscountSlice) {
      const randSuffix = crypto.randomBytes(2).toString("hex").toUpperCase();
      createdCode = `SPIN${slice.discountValue}-${randSuffix}`;

      const validityHours = Math.max(1, Number(slice.validityHours || 48));
      expiryDate = new Date(Date.now() + validityHours * 60 * 60 * 1000);

      await Coupon.create({
        code: createdCode,
        discountType: slice.discountType,
        discountValue: Number(slice.discountValue || 0),
        maxDiscountAmount: Number(slice.maxDiscountAmount || 0),
        minOrderValue: Number(slice.minOrderValue || 0),
        startDate: new Date(),
        expiryDate,
        usageLimit: 1,
        perUserLimit: 1,
        isActive: true,
      });
    }

    const record = await SpinRecord.create({
      userId,
      deviceId,
      fingerprintHash,
      sliceId: slice.id,
      sliceIndex,
      label: slice.label,
      title: slice.title,
      discountType: slice.discountType,
      discountValue: Number(slice.discountValue || 0),
      minOrderValue: Number(slice.minOrderValue || 0),
      couponCode: createdCode,
      expiresAt: expiryDate,
    });

    const isProd = process.env.NODE_ENV === "production";
    res.cookie(DEVICE_COOKIE_NAME, deviceId, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? "none" : "lax",
      maxAge: 365 * 24 * 60 * 60 * 1000,
    });

    return res.status(201).json({
      success: true,
      alreadySpun: false,
      message: createdCode ? `Won ${slice.label}! Code: ${createdCode}` : slice.title,
      data: {
        sliceId: record.sliceId,
        sliceIndex: record.sliceIndex,
        label: record.label,
        title: record.title,
        discountType: record.discountType,
        discountValue: record.discountValue,
        minOrderValue: record.minOrderValue,
        code: record.couponCode,
        couponUsed: false,
        expiresAt: record.expiresAt,
        nextSpinAt: getNextSpinAt(record),
        deviceId,
      },
    });
  } catch (error) {
    console.error("Spin coupon generate error:", error);
    return res.status(500).json({ success: false, message: error.message || "Failed to execute spin" });
  }
};

