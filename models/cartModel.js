const mongoose = require("mongoose");

const cartSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    products: [
      {
        productId: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
        quantity: { type: Number, required: true, min: 1 },
        size: { type: String, trim: true, default: "" },
        color: { type: String, trim: true, default: "" },
        customName: { type: String, trim: true, maxlength: 24, default: "" },
        customizationFee: { type: Number, default: 0, min: 0 },
      },
    ],
    cartValue: { type: Number, default: 0 },
    couponCode: { type: String, default: null },
    isCouponApplied: { type: Boolean, default: false },
  },
  { timestamps: true }
);

cartSchema.index({ userId: 1 }, { unique: true, sparse: true });

const Cart = mongoose.model("Cart", cartSchema);

module.exports = Cart; // ✅ export directly
