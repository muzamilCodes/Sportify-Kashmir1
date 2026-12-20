const Review = require("../models/reviewModel");
const WebsiteReview = require("../models/websiteReviewModel");
const { Product } = require("../models/productModel");
const Order = require("../models/orderModel");
const publicCache = require("../utilities/publicCache");

function buildRatingSummary(reviews) {
  const summary = reviews.reduce(
    (acc, review) => {
      acc.count += 1;
      acc.total += Number(review.rating || 0);
      const r = Math.min(5, Math.max(1, Math.round(Number(review.rating || 0))));
      acc.distribution[r] = (acc.distribution[r] || 0) + 1;
      return acc;
    },
    { count: 0, total: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } }
  );

  return {
    count: summary.count,
    average: summary.count ? Number((summary.total / summary.count).toFixed(1)) : 0,
    distribution: summary.distribution,
  };
}

// 1. List Approved Reviews for a Product (Public)
exports.list = async (req, res) => {
  try {
    const reviews = await Review.find({ product: req.params.productId, isApproved: true })
      .populate("user", "username profilePic")
      .sort({ createdAt: -1 })
      .lean();

    res.set("Cache-Control", "public, max-age=30, stale-while-revalidate=120");
    return res.json({
      success: true,
      data: reviews,
      summary: buildRatingSummary(reviews),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 1b. Recent Approved Reviews Across Store (Public for Homepage Reviews Section)
exports.listRecentApproved = async (req, res) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 6, 1), 12);
    const reviews = await publicCache.getOrSet(`reviews:recent:${limit}`, 60_000, () =>
      Review.find({ isApproved: true })
        .populate("user", "username profilePic")
        .populate("product", "name productImgUrls")
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean()
    );

    res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
    return res.status(200).json({
      success: true,
      data: reviews,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 1c. Check Buyer Review Eligibility (Any Signed-In Customer Can Review; Verified Badge When Purchased)
exports.eligibility = async (req, res) => {
  try {
    const orderMatch = await Order.findOne({
      userId: req.userId,
      "products.productId": req.params.productId,
      orderStatus: { $in: ["confirmed", "shipped", "out_for_delivery", "delivered"] },
    })
      .select("_id orderStatus")
      .lean();

    const existingReview = await Review.findOne({
      product: req.params.productId,
      user: req.userId,
    })
      .select("_id rating title comment images")
      .lean();

    return res.json({
      success: true,
      canReview: true,
      isVerifiedPurchase: Boolean(orderMatch),
      existingReview: existingReview || null,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 1d. Upload up to 3 Review Photos (Authenticated Customer)
exports.uploadReviewPhoto = async (req, res) => {
  try {
    const files = Array.isArray(req.files) ? req.files : [];
    if (files.length === 0) {
      return res.status(400).json({ success: false, message: "No photo files selected" });
    }
    const urls = files.slice(0, 3).map((file) =>
      file.filename
        ? `/uploads/${file.filename}`
        : `data:${file.mimetype};base64,${file.buffer.toString("base64")}`
    );
    return res.status(200).json({
      success: true,
      urls,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 2. Create or Update Product Review (Any Authenticated Customer; Verified Badge if Purchased)
exports.create = async (req, res) => {
  try {
    const { rating, title, comment, images } = req.body;
    const userId = req.userId;
    const productId = req.params.productId;

    if (!rating || !comment?.trim()) {
      return res.status(400).json({ success: false, message: "Rating (1-5) and comment are required" });
    }

    const ratingNum = Number(rating);
    if (ratingNum < 1 || ratingNum > 5) {
      return res.status(400).json({ success: false, message: "Rating must be between 1 and 5 stars" });
    }

    const product = await Product.findById(productId).select("_id name");
    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }

    const orderMatch = await Order.findOne({
      userId: userId,
      "products.productId": productId,
      orderStatus: { $in: ["confirmed", "shipped", "out_for_delivery", "delivered"] },
    }).select("_id");

    const cleanImages = Array.isArray(images)
      ? images.filter((u) => typeof u === "string" && u.trim().length > 0).slice(0, 4)
      : [];

    const updateDoc = {
      $set: {
        rating: ratingNum,
        title: title ? String(title).trim() : "",
        comment: String(comment).trim(),
        images: cleanImages,
        isVerifiedPurchase: Boolean(orderMatch),
        isApproved: true,
        ...(orderMatch ? { order: orderMatch._id } : {}),
      },
      ...(!orderMatch ? { $unset: { order: 1 } } : {}),
    };

    const review = await Review.findOneAndUpdate(
      { product: product._id, user: userId },
      updateDoc,
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).populate("user", "username profilePic");

    publicCache.delPrefix("reviews:");
    publicCache.delPrefix("products:");
    return res.status(201).json({
      success: true,
      data: review,
      message: orderMatch
        ? "Verified purchase review submitted successfully!"
        : "Product review submitted successfully!",
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: "You have already reviewed this product" });
    }
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 3. Delete Own Product Review (Customer)
exports.deleteMyReview = async (req, res) => {
  try {
    const { id } = req.params;
    const review = await Review.findOneAndDelete({ _id: id, user: req.userId });
    if (!review) {
      return res.status(404).json({ success: false, message: "Review not found or unauthorized" });
    }
    publicCache.delPrefix("reviews:");
    publicCache.delPrefix("products:");
    return res.status(200).json({ success: true, message: "Review deleted successfully" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 4. Admin: List All Product Reviews with status & filters
exports.adminListReviews = async (req, res) => {
  try {
    const { status, page = 1, limit = 30 } = req.query;
    const query = {};
    if (status === "approved") query.isApproved = true;
    if (status === "pending" || status === "rejected") query.isApproved = false;

    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const total = await Review.countDocuments(query);
    const reviews = await Review.find(query)
      .populate("user", "username email mobile profilePic")
      .populate("product", "name price productImgUrls")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean();

    return res.status(200).json({
      success: true,
      data: reviews,
      pagination: {
        total,
        page: pageNum,
        pages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 5. Admin: Toggle Product Review Approval
exports.adminToggleApproval = async (req, res) => {
  try {
    const { id } = req.params;
    const { isApproved } = req.body;
    const review = await Review.findById(id);
    if (!review) {
      return res.status(404).json({ success: false, message: "Review not found" });
    }

    review.isApproved = isApproved !== undefined ? Boolean(isApproved) : !review.isApproved;
    await review.save();
    publicCache.delPrefix("reviews:");
    publicCache.delPrefix("products:");

    return res.status(200).json({
      success: true,
      data: review,
      message: `Review ${review.isApproved ? "approved" : "hidden"} successfully`,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 6. Admin: Delete Any Product Review
exports.adminDeleteReview = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Review.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: "Review not found" });
    }
    publicCache.delPrefix("reviews:");
    publicCache.delPrefix("products:");
    return res.status(200).json({ success: true, message: "Review permanently deleted" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ===================== WEBSITE / STORE REVIEWS =====================

// W1. Public: List Approved Website Reviews + Rating Summary
exports.listWebsiteReviews = async (req, res) => {
  try {
    const limit = req.query.limit ? Math.min(Math.max(Number(req.query.limit) || 20, 1), 100) : 50;
    const payload = await publicCache.getOrSet(`reviews:website:${limit}`, 60_000, async () => {
      const allApproved = await WebsiteReview.find({ isApproved: true })
        .populate("user", "username profilePic")
        .sort({ createdAt: -1 })
        .lean();

      return {
        data: allApproved.slice(0, limit),
        summary: buildRatingSummary(allApproved),
      };
    });

    res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
    return res.status(200).json({
      success: true,
      data: payload.data,
      summary: payload.summary,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// W2. Customer: Get Own Website Review & Verified Customer Status
exports.getMyWebsiteReview = async (req, res) => {
  try {
    const [existingReview, hasOrder] = await Promise.all([
      WebsiteReview.findOne({ user: req.userId }).lean(),
      Order.exists({
        userId: req.userId,
        orderStatus: { $in: ["confirmed", "shipped", "out_for_delivery", "delivered"] },
      }),
    ]);

    return res.status(200).json({
      success: true,
      data: existingReview || null,
      isVerifiedCustomer: Boolean(hasOrder),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// W3. Customer: Create or Update Website Review
exports.upsertWebsiteReview = async (req, res) => {
  try {
    const { rating, title, comment, experienceTag } = req.body || {};

    if (!rating || !String(comment || "").trim()) {
      return res.status(400).json({
        success: false,
        message: "Rating (1-5) and review comment are required",
      });
    }

    const ratingNum = Number(rating);
    if (Number.isNaN(ratingNum) || ratingNum < 1 || ratingNum > 5) {
      return res.status(400).json({
        success: false,
        message: "Rating must be between 1 and 5 stars",
      });
    }

    const hasOrder = await Order.exists({
      userId: req.userId,
      orderStatus: { $in: ["confirmed", "shipped", "out_for_delivery", "delivered"] },
    });

    const review = await WebsiteReview.findOneAndUpdate(
      { user: req.userId },
      {
        $set: {
          rating: ratingNum,
          title: title ? String(title).trim().slice(0, 120) : "",
          comment: String(comment).trim().slice(0, 2000),
          experienceTag: experienceTag
            ? String(experienceTag).trim().slice(0, 60)
            : "Overall Website Experience",
          isVerifiedCustomer: Boolean(hasOrder),
          isApproved: true,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).populate("user", "username profilePic");

    publicCache.delPrefix("reviews:website:");
    return res.status(201).json({
      success: true,
      data: review,
      message: "Thank you! Your website review has been published.",
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// W4. Customer: Delete Own Website Review
exports.deleteMyWebsiteReview = async (req, res) => {
  try {
    const deleted = await WebsiteReview.findOneAndDelete({ user: req.userId });
    if (!deleted) {
      return res.status(404).json({ success: false, message: "Website review not found" });
    }
    publicCache.delPrefix("reviews:website:");
    return res.status(200).json({ success: true, message: "Your website review was deleted" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// W5. Admin: List All Website Reviews
exports.adminListWebsiteReviews = async (req, res) => {
  try {
    const { status } = req.query;
    const query = {};
    if (status === "approved") query.isApproved = true;
    if (status === "pending" || status === "rejected") query.isApproved = false;

    const reviews = await WebsiteReview.find(query)
      .populate("user", "username email mobile profilePic")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      data: reviews,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// W6. Admin: Toggle Website Review Approval
exports.adminToggleWebsiteReviewApproval = async (req, res) => {
  try {
    const { id } = req.params;
    const { isApproved } = req.body;
    const review = await WebsiteReview.findById(id);
    if (!review) {
      return res.status(404).json({ success: false, message: "Website review not found" });
    }

    review.isApproved = isApproved !== undefined ? Boolean(isApproved) : !review.isApproved;
    await review.save();
    publicCache.delPrefix("reviews:website:");

    return res.status(200).json({
      success: true,
      data: review,
      message: `Website review ${review.isApproved ? "approved" : "hidden"} successfully`,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// W7. Admin: Delete Website Review
exports.adminDeleteWebsiteReview = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await WebsiteReview.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: "Website review not found" });
    }
    publicCache.delPrefix("reviews:website:");
    return res.status(200).json({ success: true, message: "Website review deleted permanently" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
