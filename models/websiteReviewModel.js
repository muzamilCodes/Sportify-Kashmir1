const mongoose = require("mongoose");

const websiteReviewSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    title: {
      type: String,
      trim: true,
      maxlength: 120,
      default: "",
    },
    comment: {
      type: String,
      trim: true,
      maxlength: 2000,
      required: true,
    },
    experienceTag: {
      type: String,
      trim: true,
      maxlength: 60,
      default: "Overall Website Experience",
    },
    isVerifiedCustomer: {
      type: Boolean,
      default: false,
    },
    isApproved: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

websiteReviewSchema.index({ isApproved: 1, createdAt: -1 });

module.exports = mongoose.model("WebsiteReview", websiteReviewSchema);
