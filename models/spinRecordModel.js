const mongoose = require("mongoose");

const spinRecordSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    deviceId: {
      type: String,
      trim: true,
      default: "",
      index: true,
    },
    fingerprintHash: {
      type: String,
      trim: true,
      default: "",
      index: true,
    },
    sliceId: {
      type: String,
      required: true,
      trim: true,
    },
    sliceIndex: {
      type: Number,
      required: true,
    },
    label: {
      type: String,
      required: true,
      trim: true,
    },
    title: {
      type: String,
      default: "",
      trim: true,
    },
    discountType: {
      type: String,
      enum: ["Percentage", "Fixed Amount", "Free Shipping", "None"],
      required: true,
    },
    discountValue: {
      type: Number,
      default: 0,
    },
    minOrderValue: {
      type: Number,
      default: 0,
    },
    couponCode: {
      type: String,
      default: "",
      uppercase: true,
      trim: true,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

spinRecordSchema.index({ createdAt: -1 });

module.exports = mongoose.model("SpinRecord", spinRecordSchema);
