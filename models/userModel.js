const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
    },

    password: {
      type: String,
      required: function () {
        return this.authProvider !== "google";
      },
      minlength: 8,
    },

    authProvider: {
      type: String,
      enum: ["local", "google"],
      default: "local",
    },

    googleId: {
      type: String,
      unique: true,
      sparse: true,
    },

    profilePic: { type: String },

    mobile: {
      type: String,
      required: function () {
        return this.authProvider !== "google";
      },
      unique: true,
      sparse: true,
      validate: {
        validator: function (v) {
          if (!v && this.authProvider === "google") return true;
          return /^[0-9]{10}$/.test(v);
        },
        message: "Mobile number must be 10 digits",
      },
    },

    isAdmin: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },

    otp: { type: String },
    otpExpiry: { type: Date },
    otpAttempts: { type: Number, default: 0 },
    lastOtpSentAt: { type: Date },
    failedLoginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date, default: null },
    isVerified: { type: Boolean, default: false },

    wishlist: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Product",
      },
    ],

    recentlyViewed: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Product",
      },
    ],

    isPrime: { type: Boolean, default: false },
    primePlan: { type: String, enum: ["monthly", "quarterly", "annual", "trial", "none"], default: "none" },
    primeMemberId: { type: String },
    primeStartedAt: { type: Date },
    primeExpiresAt: { type: Date },
    primePaymentId: { type: String },

    // Saved User Payment Methods & Bank Details
    savedCards: [
      {
        cardHolder: { type: String, required: true },
        cardNumber: { type: String, required: true },
        rawLast4: { type: String },
        expiryDate: { type: String, required: true },
        cardType: { type: String, default: "Debit Card" },
        bankName: { type: String, default: "J&K Bank" },
        createdAt: { type: Date, default: Date.now },
      },
    ],

    savedUpi: [
      {
        vpa: { type: String, required: true },
        name: { type: String },
        provider: { type: String, default: "UPI" },
        createdAt: { type: Date, default: Date.now },
      },
    ],

    savedBankAccounts: [
      {
        accountHolder: { type: String, required: true },
        accountNumber: { type: String, required: true },
        ifscCode: { type: String, required: true },
        bankName: { type: String, required: true },
        branchName: { type: String },
        createdAt: { type: Date, default: Date.now },
      },
    ],

    // Real Sportify Wallet & Ledger
    walletBalance: { type: Number, default: 0 },
    walletTransactions: [
      {
        title: { type: String, required: true },
        type: { type: String, enum: ["credit", "debit"], default: "credit" },
        amount: { type: Number, required: true },
        date: { type: String },
        status: { type: String, default: "Completed" },
        paymentMethod: { type: String, default: "UPI / NetBanking" },
        // Gateway references make a top-up auditable and prevent the same
        // successful payment from being credited more than once.
        razorpayOrderId: { type: String },
        razorpayPaymentId: { type: String },
        razorpaySignature: { type: String },
        refundRef: { type: String },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

userSchema.index({ isAdmin: 1, createdAt: -1 });
userSchema.index({ createdAt: -1 });
userSchema.index({ "walletTransactions.razorpayPaymentId": 1 }, { sparse: true });
userSchema.index({ "walletTransactions.refundRef": 1 }, { sparse: true });

const User = mongoose.model("User", userSchema);

module.exports = { User };
