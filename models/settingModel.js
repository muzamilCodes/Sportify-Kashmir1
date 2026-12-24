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
    flashSaleStartsAt: {
      type: Date,
      default: null,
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
    membershipRules: {
      freeDeliveryEnabled: { type: Boolean, default: true },
      freeDeliveryMinOrder: { type: Number, default: 0, min: 0 },
      memberDiscountEnabled: { type: Boolean, default: true },
      earlyAccessEnabled: { type: Boolean, default: false },
      earlyAccessHours: { type: Number, default: 24, min: 0 },
      memberCouponsEnabled: { type: Boolean, default: true },
      monthlyPrice: { type: Number, default: 99, min: 1 },
      quarterlyPrice: { type: Number, default: 299, min: 1 },
      annualPrice: { type: Number, default: 999, min: 1 },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Setting", settingSchema);
