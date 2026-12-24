const { User } = require("../models/userModel");
const Setting = require("../models/settingModel");
const Coupon = require("../models/couponModel");
const { Product } = require("../models/productModel");
const publicCache = require("../utilities/publicCache");
const {
  getMembershipRules,
  isMembershipActive,
  getRemainingDuration,
  getSaleAccessState,
} = require("../utilities/membershipHelper");

async function getOrCreateSetting() {
  let setting = await Setting.findOne();
  if (!setting) setting = await Setting.create({});
  return setting;
}

// 1. User: Live My Membership status, rules, active member coupons, member-discount items & early access
exports.getMyMembership = async (req, res) => {
  try {
    const userId = req.userId;
    const now = new Date();
    const [user, setting, memberCoupons, discountProducts] = await Promise.all([
      User.findById(userId)
        .select("username email mobile isPrime primePlan primeMemberId primeStartedAt primeExpiresAt primePaymentId")
        .lean(),
      getOrCreateSetting(),
      Coupon.find({
        isActive: true,
        expiryDate: { $gt: now },
        code: { $not: /^SPIN/i },
        membersOnly: true,
      })
        .select("code discountType discountValue maxDiscountAmount minOrderValue startDate expiryDate membersOnly")
        .sort({ createdAt: -1 })
        .lean(),
      Product.find({
        isArchived: { $ne: true },
        isAvailable: { $ne: false },
        memberDiscountPercent: { $gt: 0 },
      })
        .select("name price discount memberDiscountPercent productImgUrls stock")
        .sort({ memberDiscountPercent: -1, createdAt: -1 })
        .limit(12)
        .lean(),
    ]);

    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const rules = getMembershipRules(setting);
    const isActive = isMembershipActive(user, now);
    const isExpired = Boolean(
      user.primeExpiresAt && new Date(user.primeExpiresAt).getTime() <= now.getTime()
    );
    const remaining = getRemainingDuration(user.primeExpiresAt, now);
    const earlyAccess = getSaleAccessState(setting, user, now);

    return res.status(200).json({
      success: true,
      data: {
        isActive,
        isExpired,
        memberId: user.primeMemberId || null,
        plan: user.primePlan || "none",
        planName:
          user.primePlan === "annual"
            ? "1 Year Membership"
            : user.primePlan === "quarterly"
            ? "3 Months Membership"
            : user.primePlan === "monthly"
            ? "1 Month Membership"
            : user.primePlan === "trial"
            ? "Legacy Trial"
            : "No Active Plan",
        startedAt: user.primeStartedAt || null,
        expiresAt: user.primeExpiresAt || null,
        remaining,
        paymentId: user.primePaymentId || null,
        rules,
        earlyAccess,
        memberCoupons: rules.memberCouponsEnabled ? memberCoupons : [],
        memberDiscountProducts: rules.memberDiscountEnabled ? discountProducts : [],
      },
    });
  } catch (error) {
    console.error("getMyMembership error:", error);
    return res.status(500).json({ success: false, message: error.message || "Failed to load membership" });
  }
};

// 2. Public: Membership rules & pricing (no PII)
exports.getPublicMembershipRules = async (_req, res) => {
  try {
    const setting = await getOrCreateSetting();
    const rules = getMembershipRules(setting);
    const earlyAccess = getSaleAccessState(setting, null);
    return res.status(200).json({
      success: true,
      data: {
        rules,
        earlyAccess,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 3. Admin: Overview — rules + ALL users who have/had membership + stats + member discount products
exports.getAdminMembershipOverview = async (_req, res) => {
  try {
    const now = new Date();
    const [setting, memberUsers, discountProducts, memberCoupons] = await Promise.all([
      getOrCreateSetting(),
      User.find({
        $or: [
          { isPrime: true },
          { primePlan: { $in: ["monthly", "quarterly", "annual", "trial"] } },
          { primeExpiresAt: { $ne: null } },
          { primeMemberId: { $exists: true, $ne: null, $ne: "" } },
        ],
      })
        .select("username email mobile isPrime primePlan primeMemberId primeStartedAt primeExpiresAt primePaymentId createdAt")
        .sort({ primeExpiresAt: -1, createdAt: -1 })
        .lean(),
      Product.find({ isArchived: { $ne: true } })
        .select("name price discount memberDiscountPercent stock isAvailable productImgUrls")
        .sort({ memberDiscountPercent: -1, name: 1 })
        .lean(),
      Coupon.find({ membersOnly: true })
        .select("code discountType discountValue minOrderValue expiryDate isActive usedCount")
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const rules = getMembershipRules(setting);
    const members = memberUsers.map((u) => {
      const active = isMembershipActive(u, now);
      const remaining = getRemainingDuration(u.primeExpiresAt, now);
      return {
        _id: u._id,
        username: u.username,
        email: u.email,
        mobile: u.mobile || "",
        memberId: u.primeMemberId || "—",
        plan: u.primePlan || "none",
        startedAt: u.primeStartedAt || null,
        expiresAt: u.primeExpiresAt || null,
        paymentId: u.primePaymentId || "",
        isActive: active,
        status: active ? "active" : "expired",
        remaining,
      };
    });

    const stats = {
      total: members.length,
      active: members.filter((m) => m.isActive).length,
      expired: members.filter((m) => !m.isActive).length,
      monthly: members.filter((m) => m.plan === "monthly").length,
      quarterly: members.filter((m) => m.plan === "quarterly").length,
      annual: members.filter((m) => m.plan === "annual").length,
    };

    return res.status(200).json({
      success: true,
      data: {
        rules,
        flashSaleStartsAt: setting.flashSaleStartsAt || null,
        flashSaleEndsAt: setting.flashSaleEndsAt || null,
        stats,
        members,
        products: discountProducts,
        memberCoupons,
      },
    });
  } catch (error) {
    console.error("getAdminMembershipOverview error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 4. Admin: Update membership rules & early access start date
exports.updateMembershipRules = async (req, res) => {
  try {
    const setting = await getOrCreateSetting();
    const {
      freeDeliveryEnabled,
      freeDeliveryMinOrder,
      memberDiscountEnabled,
      earlyAccessEnabled,
      earlyAccessHours,
      memberCouponsEnabled,
      monthlyPrice,
      quarterlyPrice,
      annualPrice,
      flashSaleStartsAt,
      flashSaleEndsAt,
    } = req.body || {};

    const current = getMembershipRules(setting);
    setting.membershipRules = {
      freeDeliveryEnabled:
        freeDeliveryEnabled !== undefined ? Boolean(freeDeliveryEnabled) : current.freeDeliveryEnabled,
      freeDeliveryMinOrder:
        freeDeliveryMinOrder !== undefined
          ? Math.max(0, Number(freeDeliveryMinOrder) || 0)
          : current.freeDeliveryMinOrder,
      memberDiscountEnabled:
        memberDiscountEnabled !== undefined ? Boolean(memberDiscountEnabled) : current.memberDiscountEnabled,
      earlyAccessEnabled:
        earlyAccessEnabled !== undefined ? Boolean(earlyAccessEnabled) : current.earlyAccessEnabled,
      earlyAccessHours:
        earlyAccessHours !== undefined
          ? Math.max(0, Number(earlyAccessHours) || 0)
          : current.earlyAccessHours,
      memberCouponsEnabled:
        memberCouponsEnabled !== undefined ? Boolean(memberCouponsEnabled) : current.memberCouponsEnabled,
      monthlyPrice:
        monthlyPrice !== undefined ? Math.max(1, Number(monthlyPrice) || 99) : current.monthlyPrice,
      quarterlyPrice:
        quarterlyPrice !== undefined ? Math.max(1, Number(quarterlyPrice) || 299) : current.quarterlyPrice,
      annualPrice:
        annualPrice !== undefined ? Math.max(1, Number(annualPrice) || 999) : current.annualPrice,
    };

    if (flashSaleStartsAt !== undefined) {
      if (!flashSaleStartsAt) {
        setting.flashSaleStartsAt = null;
      } else {
        const dt = new Date(flashSaleStartsAt);
        if (!Number.isNaN(dt.getTime())) setting.flashSaleStartsAt = dt;
      }
    }
    if (flashSaleEndsAt !== undefined) {
      if (!flashSaleEndsAt) {
        setting.flashSaleEndsAt = null;
      } else {
        const dt = new Date(flashSaleEndsAt);
        if (!Number.isNaN(dt.getTime())) setting.flashSaleEndsAt = dt;
      }
    }

    await setting.save();
    publicCache.del("settings:public");
    publicCache.del("products:sale");

    return res.status(200).json({
      success: true,
      message: "Membership rules updated successfully!",
      data: {
        rules: getMembershipRules(setting),
        flashSaleStartsAt: setting.flashSaleStartsAt,
        flashSaleEndsAt: setting.flashSaleEndsAt,
      },
    });
  } catch (error) {
    console.error("updateMembershipRules error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 5. Admin: Set extra member discount % on a product
exports.updateProductMemberDiscount = async (req, res) => {
  try {
    const { productId } = req.params;
    const pct = Math.max(0, Math.min(90, Number(req.body?.memberDiscountPercent || 0)));
    const product = await Product.findByIdAndUpdate(
      productId,
      { $set: { memberDiscountPercent: pct } },
      { new: true }
    ).select("name price discount memberDiscountPercent");
    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }
    publicCache.delPrefix("products:");
    return res.status(200).json({
      success: true,
      message: pct > 0 ? `Set ${pct}% member discount on ${product.name}` : `Removed member discount from ${product.name}`,
      data: product,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 6. Admin: Manually grant / extend / revoke a user's membership
exports.manageUserMembership = async (req, res) => {
  try {
    const { userId } = req.params;
    const { action, plan = "annual", days } = req.body || {};
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    if (action === "revoke") {
      user.isPrime = false;
      user.primeExpiresAt = new Date(Date.now() - 1000);
      await user.save();
      return res.status(200).json({
        success: true,
        message: `Membership revoked for ${user.username}`,
      });
    }

    const baseDate =
      user.primeExpiresAt && new Date(user.primeExpiresAt).getTime() > Date.now()
        ? new Date(user.primeExpiresAt)
        : new Date();
    const expiry = new Date(baseDate);
    if (days && Number(days) > 0) {
      expiry.setDate(expiry.getDate() + Number(days));
    } else if (plan === "annual") {
      expiry.setFullYear(expiry.getFullYear() + 1);
    } else if (plan === "quarterly") {
      expiry.setMonth(expiry.getMonth() + 3);
    } else {
      expiry.setMonth(expiry.getMonth() + 1);
    }

    user.isPrime = true;
    user.primePlan = ["monthly", "quarterly", "annual"].includes(plan) ? plan : "monthly";
    user.primeMemberId = user.primeMemberId || "SK-" + Math.floor(100000 + Math.random() * 900000);
    if (!user.primeStartedAt) user.primeStartedAt = new Date();
    user.primeExpiresAt = expiry;
    await user.save();

    return res.status(200).json({
      success: true,
      message: `Membership extended for ${user.username} until ${expiry.toLocaleDateString("en-IN")}`,
      data: {
        isActive: true,
        expiresAt: expiry,
        remaining: getRemainingDuration(expiry),
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
