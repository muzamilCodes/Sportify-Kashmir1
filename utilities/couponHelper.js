const Coupon = require("../models/couponModel");
const Order = require("../models/orderModel");
const { User } = require("../models/userModel");
const Setting = require("../models/settingModel");
const { getMembershipRules, isMembershipActive } = require("./membershipHelper");

function badRequest(message) {
  const err = new Error(message);
  err.statusCode = 400;
  return err;
}

/**
 * Calculates shipping charge from subtotal, pincode, threshold, and Free Shipping promo.
 */
function calculateShippingCharge(
  subtotal,
  pincode,
  freeShippingThreshold = 999,
  freeShippingCoupon = false,
  membershipOpts = null
) {
  const orderSubtotal = Number(subtotal || 0);
  const threshold = Number(freeShippingThreshold || 999);
  const freeViaMember = Boolean(
    membershipOpts?.isActiveMember &&
      membershipOpts?.freeDeliveryEnabled &&
      orderSubtotal >= Number(membershipOpts?.freeDeliveryMinOrder || 0)
  );
  if (orderSubtotal <= 0 || orderSubtotal >= threshold || freeShippingCoupon || freeViaMember) {
    return 0;
  }
  const cleanPin = String(pincode || "").trim();
  if (cleanPin.startsWith("19")) return 49;
  const northIndiaPrefixes = ["11", "12", "13", "14", "15", "16", "17", "18", "20", "24"];
  if (northIndiaPrefixes.some((p) => cleanPin.startsWith(p))) return 79;
  return 99;
}

/**
 * Validates a coupon code on the server and returns the exact discount amount & freeShipping flag.
 */
async function calculateCouponDiscount(couponCode, subtotal, userId) {
  if (!couponCode || !String(couponCode).trim()) {
    return { coupon: null, code: "", discountAmount: 0, freeShipping: false };
  }

  const cleanCode = String(couponCode).trim().toUpperCase();
  let coupon = await Coupon.findOne({ code: cleanCode, isActive: true });

  // Built-in First-Order Discount (FIRST10: 10% off up to ₹500 on orders >= ₹999 for first-time buyers)
  if (!coupon && cleanCode === "FIRST10") {
    const orderSubtotal = Number(subtotal || 0);
    if (orderSubtotal < 999) {
      throw badRequest("FIRST10 requires a minimum order value of ₹999");
    }
    if (userId) {
      const priorOrders = await Order.countDocuments({
        userId,
        orderStatus: { $ne: "cancelled" },
      });
      if (priorOrders > 0) {
        throw badRequest("FIRST10 is valid only on your first order");
      }
    }
    const discountAmount = Math.min(
      500,
      Math.round(((orderSubtotal * 10) / 100) * 100) / 100
    );
    return {
      coupon: {
        code: "FIRST10",
        discountType: "Percentage",
        discountValue: 10,
        maxDiscountAmount: 500,
        isFirstOrderPromo: true,
      },
      code: "FIRST10",
      discountAmount,
      freeShipping: false,
    };
  }

  if (!coupon) {
    throw badRequest("Invalid or inactive coupon code");
  }

  // Enforce Member-Only Coupons server-side
  if (coupon.membersOnly === true) {
    const [settingDoc, userDoc] = await Promise.all([
      Setting.findOne().select("membershipRules").lean().catch(() => null),
      userId ? User.findById(userId).select("isPrime primeExpiresAt").lean().catch(() => null) : Promise.resolve(null),
    ]);
    const rules = getMembershipRules(settingDoc);
    if (!rules.memberCouponsEnabled) {
      throw badRequest("Member-only coupons are currently paused by the store.");
    }
    if (!userId || !isMembershipActive(userDoc)) {
      throw badRequest(
        "This coupon is for active Sportify Members only. Please activate or renew your membership."
      );
    }
  }

  const now = new Date();
  if (coupon.startDate && now < coupon.startDate) {
    throw badRequest("This coupon is not active yet");
  }
  if (coupon.expiryDate && now > coupon.expiryDate) {
    throw badRequest("This coupon has expired");
  }

  const orderSubtotal = Number(subtotal || 0);
  if (coupon.minOrderValue > 0 && orderSubtotal < coupon.minOrderValue) {
    throw badRequest(`Minimum order amount of ₹${coupon.minOrderValue} required for this coupon`);
  }

  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
    throw badRequest("This coupon has reached its maximum total usage limit");
  }

  // Disallow Free Shipping, Fixed Amount, 100%+ and already-ordered spin-wheel coupons
  if (cleanCode.startsWith("SPIN")) {
    if (
      coupon.discountType !== "Percentage" ||
      Number(coupon.discountValue || 0) <= 0 ||
      Number(coupon.discountValue || 0) >= 100
    ) {
      throw badRequest("This promotional spin reward is no longer valid");
    }
    const priorSpinOrder = await Order.exists({
      couponCode: cleanCode,
      orderStatus: { $ne: "cancelled" },
    });
    if (priorSpinOrder) {
      throw badRequest("This spin coupon has already been redeemed");
    }
  }

  // Enforce strict per-user limit (defaults to 1 use per user even if perUserLimit was 0/omitted)
  // against BOTH Coupon.usedBy and non-cancelled Order history.
  const effectivePerUserLimit =
    cleanCode.startsWith("SPIN")
      ? 1
      : Number(coupon.perUserLimit || 0) > 0
        ? Number(coupon.perUserLimit)
        : 1;

  if (userId) {
    const userUsage = (coupon.usedBy || []).find(
      (u) => u.user && u.user.toString() === userId.toString()
    );
    const recordedCount = userUsage ? Number(userUsage.count || 0) : 0;
    const priorOrdersWithCode = await Order.countDocuments({
      userId,
      couponCode: cleanCode,
      orderStatus: { $ne: "cancelled" },
    });
    if (Math.max(recordedCount, priorOrdersWithCode) >= effectivePerUserLimit) {
      throw badRequest(
        effectivePerUserLimit === 1
          ? "You have already used this coupon code"
          : `You have already used this coupon maximum (${effectivePerUserLimit}) allowed time(s)`
      );
    }
  }

  let discountAmount = 0;
  let freeShipping = false;
  if (coupon.discountType === "Free Shipping") {
    freeShipping = true;
    discountAmount = 0;
  } else if (coupon.discountType === "Percentage") {
    discountAmount = (orderSubtotal * coupon.discountValue) / 100;
    if (coupon.maxDiscountAmount > 0 && discountAmount > coupon.maxDiscountAmount) {
      discountAmount = coupon.maxDiscountAmount;
    }
  } else {
    discountAmount = coupon.discountValue;
  }

  discountAmount = Math.min(discountAmount, orderSubtotal);
  discountAmount = Math.max(0, Math.round(discountAmount * 100) / 100);

  return { coupon, code: cleanCode, discountAmount, freeShipping };
}

/**
 * Records a coupon usage for a completed order and deactivates single-use/exhausted coupons.
 */
async function markCouponUsed(code, userId) {
  if (!code) return;
  try {
    const cleanCode = String(code).trim().toUpperCase();
    // Atomic increment guarding usageLimit under concurrent checkouts
    const updated = await Coupon.findOneAndUpdate(
      {
        code: cleanCode,
        isActive: true,
        $or: [{ usageLimit: { $lte: 0 } }, { $expr: { $lt: ["$usedCount", "$usageLimit"] } }],
      },
      { $inc: { usedCount: 1 } },
      { new: true }
    );
    if (!updated) return;

    if (userId) {
      const userUsageIndex = (updated.usedBy || []).findIndex(
        (u) => u.user && u.user.toString() === userId.toString()
      );
      if (userUsageIndex >= 0) {
        updated.usedBy[userUsageIndex].count += 1;
      } else {
        updated.usedBy.push({ user: userId, count: 1 });
      }
    }

    if (updated.usageLimit > 0 && updated.usedCount >= updated.usageLimit) {
      updated.isActive = false;
    }

    await updated.save();
  } catch (err) {
    console.error("[Coupon] Error marking coupon as used:", err);
  }
}

module.exports = { calculateCouponDiscount, markCouponUsed, calculateShippingCharge };
