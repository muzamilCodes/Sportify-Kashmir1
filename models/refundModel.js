const mongoose = require("mongoose");
const mongoosePaginate = require("mongoose-paginate-v2");

const refundSchema = new mongoose.Schema(
  {
    orderId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "Order", 
      required: true 
    },
    orderNumber: {
      type: String,
      trim: true,
    },
    returnId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Return",
    },
    paymentId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "Payment", 
      required: false 
    },
    userId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "User", 
      required: true 
    },
    refundType: {
      type: String,
      enum: ["return_refund", "cancellation_refund", "manual"],
      default: "return_refund",
    },
    
    // Refund Details
    amount: { 
      type: Number, 
      required: true, 
      min: 0 
    },
    currency: { 
      type: String, 
      default: "INR", 
      required: true 
    },
    
    // Refund Status
    status: { 
      type: String, 
      enum: ["requested", "processing", "processed", "failed", "cancelled"], 
      default: "requested" 
    },
    
    // Refund Reason
    reason: { 
      type: String, 
      required: true 
    },
    notes: { 
      type: String 
    },
    
    // Gateway Details
    refundMethod: {
      type: String,
      enum: ["razorpay", "wallet", "manual"],
    },
    gatewayRefundId: { 
      type: String 
    },
    gatewayResponse: { 
      type: mongoose.Schema.Types.Mixed 
    },
    
    // Approved By (Admin)
    approvedBy: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "User" 
    },
    approvedAt: { 
      type: Date 
    },
    
    // Timestamps
    processedAt: { 
      type: Date 
    }
  },
  {
    timestamps: true,
  }
);

// Add indexes
refundSchema.index({ orderId: 1 });
refundSchema.index({ paymentId: 1 });
refundSchema.index({ userId: 1 });
refundSchema.index({ status: 1 });
refundSchema.index({ createdAt: -1 });

// Plugin for pagination
refundSchema.plugin(mongoosePaginate);

const Refund = mongoose.model("Refund", refundSchema);

module.exports = { Refund };