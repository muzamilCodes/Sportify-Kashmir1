const Coupon = require("../models/couponModel");

function badRequest(message) {
  const err = new Error(message);
  err.statusCode = 400;
  return err;
}

/**
 * Validates a coupon code on the server and returns the exact discount amount.
 */
async function calculateCouponDiscount(couponCode, subtotal, userId) {
  if (!couponCode || !String(couponCode).trim()) {
    return { coupon: null, code: "", discountAmount: 0 };
  }

  const cleanCode = String(couponCode).trim().toUpperCase();
  const coupon = await Coupon.findOne({ code: cleanCode, isActive: true });
  if (!coupon) {
    throw badRequest("Invalid or inactive coupon code");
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

  if (userId && coupon.perUserLimit > 0) {
    const userUsage = (coupon.usedBy || []).find(
      (u) => u.user && u.user.toString() === userId.toString()
    );
    if (userUsage && userUsage.count >= coupon.perUserLimit) {
      throw badRequest(
        `You have already used this coupon maximum (${coupon.perUserLimit}) allowed time(s)`
      );
    }
  }

  let discountAmount = 0;
  if (coupon.discountType === "Percentage") {
    discountAmount = (orderSubtotal * coupon.discountValue) / 100;
    if (coupon.maxDiscountAmount > 0 && discountAmount > coupon.maxDiscountAmount) {
      discountAmount = coupon.maxDiscountAmount;
    }
  } else {
    discountAmount = coupon.discountValue;
  }

  discountAmount = Math.min(discountAmount, orderSubtotal);
  discountAmount = Math.max(0, Math.round(discountAmount * 100) / 100);

  return { coupon, code: cleanCode, discountAmount };
}

/**
 * Records a coupon usage for a completed order and deactivates single-use/exhausted coupons.
 */
async function markCouponUsed(code, userId) {
  if (!code) return;
  try {
    const cleanCode = String(code).trim().toUpperCase();
    const coupon = await Coupon.findOne({ code: cleanCode });
    if (!coupon) return;

    coupon.usedCount = (coupon.usedCount || 0) + 1;

    if (userId) {
      const userUsageIndex = (coupon.usedBy || []).findIndex(
        (u) => u.user && u.user.toString() === userId.toString()
      );
      if (userUsageIndex >= 0) {
        coupon.usedBy[userUsageIndex].count += 1;
      } else {
        coupon.usedBy.push({ user: userId, count: 1 });
      }
    }

    if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
      coupon.isActive = false;
    }

    await coupon.save();
  } catch (err) {
    console.error("[Coupon] Error marking coupon as used:", err);
  }
}

module.exports = { calculateCouponDiscount, markCouponUsed };
