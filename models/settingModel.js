const mongoose = require("mongoose");

const settingSchema = new mongoose.Schema(
  {
    siteName: {
      type: String,
      default: "Sportify Kashmir",
    },
    siteEmail: {
      type: String,
      default: "sportifykashmir68@gmail.com",
    },
    sitePhone: {
      type: String,
      default: "+91 9682645127",
    },
    siteAddress: {
      type: String,
      default: "Handwara, Qalamabad, Kashmir 193221",
    },
    currency: {
      type: String,
      default: "INR",
    },
    timezone: {
      type: String,
      default: "Asia/Kolkata",
    },
    freeShippingThreshold: {
      type: Number,
      default: 999,
    },
    codFee: {
      type: Number,
      default: 0,
      min: 0,
    },
    maintenanceMode: {
      type: Boolean,
      default: false,
    },
    logoUrl: {
      type: String,
      default: "",
    },
    bannerUrl: {
      type: String,
      default: "",
    },
    faviconUrl: {
      type: String,
      default: "/logo.png",
    },
    announcementText: {
      type: String,
      default: "",
    },
    flashSaleEndsAt: {
      type: Date,
      default: null,
    },
    flashSaleDurationHours: {
      type: Number,
      default: null,
      min: 0,
    },
    flashSaleLastNotifiedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Setting", settingSchema);
