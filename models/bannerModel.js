const mongoose = require("mongoose");

const bannerSchema = new mongoose.Schema(
  {
    image: {
      type: String,
      required: true,
    },
    title: {
      type: String,
      default: "",
    },
    titleHighlight: {
      type: String,
      default: "",
    },
    subtitle: {
      type: String,
      default: "",
    },
    badge: {
      type: String,
      default: "",
    },
    buttonText: {
      type: String,
      default: "Shop Now",
    },
    link: {
      type: String,
      default: "/products",
    },
    order: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

bannerSchema.index({ isActive: 1, order: 1, createdAt: -1 });

module.exports = mongoose.model("Banner", bannerSchema);
