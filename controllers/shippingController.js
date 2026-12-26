const crypto = require("crypto");
const Setting = require("../models/settingModel");
const Order = require("../models/orderModel");
const { User } = require("../models/userModel");
const shiprocket = require("../utilities/shiprocketService");
const { notifyOrderEvent } = require("../utilities/orderNotificationService");

// Check pincode serviceability and shipping rates
exports.checkPincode = async (req, res) => {
  try {
    const { pincode, orderAmount = 0 } = req.body;
    const cleanPin = String(pincode || "").trim();

    if (!cleanPin || cleanPin.length !== 6 || !/^\d{6}$/.test(cleanPin)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 6-digit Indian PIN code",
      });
    }

    const settings = (await Setting.findOne()) || {};
    const threshold = settings.freeShippingThreshold || 999;
    const isFreeShipping = Number(orderAmount) >= threshold;

    const isKashmir = cleanPin.startsWith("19"); // J&K PIN code prefix (190001 - 194999)
    const isNorthIndia = ["11", "12", "13", "14", "15", "16", "17", "18", "20", "24"].some((prefix) =>
      cleanPin.startsWith(prefix)
    );

    let standardCharge = 99;
    let expressCharge = 199;
    let estimatedDays = "4 - 7 Business Days";
    let locationZone = "National Standard Delivery";

    if (isKashmir) {
      standardCharge = 49;
      expressCharge = 99;
      estimatedDays = "1 - 3 Business Days (Same/Next Day in Valley)";
      locationZone = "Kashmir Valley Express Zone";
    } else if (isNorthIndia) {
      standardCharge = 79;
      expressCharge = 149;
      estimatedDays = "3 - 5 Business Days";
      locationZone = "North India Zone";
    }

    const finalShippingCharge = isFreeShipping ? 0 : standardCharge;

    return res.status(200).json({
      success: true,
      data: {
        pincode: cleanPin,
        serviceable: true,
        locationZone,
        estimatedDelivery: estimatedDays,
        shippingCharge: finalShippingCharge,
        originalCharge: standardCharge,
        isFreeShipping,
        freeShippingThreshold: threshold,
        codAvailable: true,
      },
      message: isFreeShipping
        ? `Eligible for FREE Delivery to ${cleanPin}`
        : `Delivery available to ${cleanPin} in ${estimatedDays}`,
    });
  } catch (error) {
    console.error("Check pincode error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Admin: Check Shiprocket configuration status (never returns password)
exports.getShiprocketStatus = async (_req, res) => {
  const cfg = shiprocket.getConfig();
  return res.status(200).json({
    success: true,
    data: {
      configured: shiprocket.isConfigured(),
      email: cfg.email ? `${cfg.email.slice(0, 3)}***@${cfg.email.split("@")[1] || ""}` : "",
      pickupLocation: cfg.pickupLocation,
      defaultWeight: cfg.defaultWeight,
      defaultDimensions: `${cfg.defaultLength}x${cfg.defaultBreadth}x${cfg.defaultHeight} cm`,
    },
  });
};

// Admin: Create Shiprocket Order + auto-assign AWB + generate Label PDF
exports.createShiprocketShipment = async (req, res) => {
  try {
    if (!shiprocket.isConfigured()) {
      return res.status(503).json({
        success: false,
        message: "Shiprocket credentials are not configured on the server.",
      });
    }

    const { orderId } = req.params;
    const { weight, length, breadth, height, pickupLocation, courierCompanyId } = req.body || {};

    const order = await Order.findById(orderId)
      .populate("userId", "username email mobile")
      .populate("shippingAddress")
      .populate("products.productId", "name price sku");

    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found." });
    }

    if (["cancelled", "rejected", "delivered"].includes(order.orderStatus)) {
      return res.status(400).json({
        success: false,
        message: `Cannot create shipment for an order with status "${order.orderStatus}".`,
      });
    }

    order.shiprocket = order.shiprocket || {};
    let srOrderId = String(order.shiprocket.orderId || "");
    let srShipmentId = String(order.shiprocket.shipmentId || "");
    let warnings = [];

    // Step 1: Create Shiprocket order if not already created
    if (!srShipmentId) {
      const created = await shiprocket.createAdhocOrder(order, {
        weight,
        length,
        breadth,
        height,
        pickupLocation,
      });
      srOrderId = String(created?.order_id || "");
      srShipmentId = String(created?.shipment_id || "");
      if (!srShipmentId) {
        return res.status(502).json({
          success: false,
          message: created?.message || "Shiprocket did not return a shipment ID.",
          data: created,
        });
      }
      order.shiprocket.orderId = srOrderId;
      order.shiprocket.shipmentId = srShipmentId;
      order.shiprocket.lastStatus = String(created?.status || "NEW");
    }

    // Step 2: Assign AWB if not already assigned
    if (!order.shiprocket.awbCode && srShipmentId) {
      try {
        const awbRes = await shiprocket.assignAwb(srShipmentId, courierCompanyId);
        const awbData = awbRes?.response?.data || awbRes?.data || awbRes;
        if (awbData?.awb_code) {
          order.shiprocket.awbCode = String(awbData.awb_code);
          order.shiprocket.courierCompanyId = Number(awbData.courier_company_id || 0) || undefined;
          order.shiprocket.courierName = String(awbData.courier_name || "Shiprocket Courier");
          order.shiprocket.trackingUrl = `https://shiprocket.co/tracking/${encodeURIComponent(order.shiprocket.awbCode)}`;
          order.trackingId = order.shiprocket.awbCode;
          order.courierPartner = order.shiprocket.courierName;
        } else if (awbRes?.message) {
          warnings.push(`AWB: ${awbRes.message}`);
        }
      } catch (awbErr) {
        warnings.push(`AWB not auto-assigned: ${awbErr.message}`);
      }
    }

    // Step 3: Generate printable Label PDF if AWB exists
    if (order.shiprocket.awbCode && srShipmentId && !order.shiprocket.labelUrl) {
      try {
        const labelRes = await shiprocket.generateLabel(srShipmentId);
        if (labelRes?.label_url) {
          order.shiprocket.labelUrl = String(labelRes.label_url);
        }
      } catch (lblErr) {
        warnings.push(`Label: ${lblErr.message}`);
      }
    }

    // Step 4: Move order to shipped if AWB assigned and not already further along
    const prevStatus = order.orderStatus;
    if (order.shiprocket.awbCode && ["pending", "processing", "confirmed"].includes(order.orderStatus)) {
      order.orderStatus = "shipped";
      order.trackingLocation = `Dispatched via ${order.shiprocket.courierName || "Shiprocket"} • AWB ${order.shiprocket.awbCode}`;
      order.statusHistory.push({
        status: "shipped",
        changedAt: new Date(),
        changedByRole: "admin",
        changedByUser: req.userId,
        note: `Shiprocket shipment created (AWB: ${order.shiprocket.awbCode})`,
      });
    } else if (order.orderStatus === "pending") {
      order.orderStatus = "confirmed";
    }

    order.shiprocket.lastSyncedAt = new Date();
    await order.save();

    // Notify ONLY the customer when admin creates shipment & advances status
    if (prevStatus !== order.orderStatus) {
      void notifyOrderEvent(order._id, {
        type: "status",
        status: order.orderStatus,
        actorRole: "admin",
      }).catch((err) =>
        console.warn("[SHIPROCKET] Status notification failed:", err.message)
      );
    }

    return res.status(200).json({
      success: true,
      message: order.shiprocket.awbCode
        ? `Shiprocket shipment ready! AWB: ${order.shiprocket.awbCode}`
        : `Shiprocket order created (Shipment ID: ${srShipmentId}).`,
      warnings,
      data: {
        orderId: order._id,
        orderStatus: order.orderStatus,
        trackingId: order.trackingId,
        courierPartner: order.courierPartner,
        shiprocket: order.shiprocket,
      },
    });
  } catch (error) {
    console.error("Create Shiprocket shipment error:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to create Shiprocket shipment.",
    });
  }
};

// Admin: Schedule courier pickup for an existing Shiprocket shipment
exports.requestShiprocketPickup = async (req, res) => {
  try {
    if (!shiprocket.isConfigured()) {
      return res.status(503).json({ success: false, message: "Shiprocket is not configured." });
    }
    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ success: false, message: "Order not found." });

    const shipmentId = order.shiprocket?.shipmentId;
    if (!shipmentId) {
      return res.status(400).json({ success: false, message: "Create a Shiprocket shipment first." });
    }
    if (!order.shiprocket?.awbCode) {
      return res.status(400).json({
        success: false,
        message: "Assign AWB first before requesting pickup. (Check Shiprocket wallet balance if AWB was not assigned.)",
      });
    }

    const result = await shiprocket.requestPickup(shipmentId);
    order.shiprocket.pickupScheduledAt = new Date();
    order.shiprocket.pickupStatus = String(result?.response?.data || result?.pickup_status || "Scheduled");
    order.shiprocket.lastSyncedAt = new Date();
    await order.save();

    return res.status(200).json({
      success: true,
      message: "Courier pickup requested successfully!",
      data: order.shiprocket,
    });
  } catch (error) {
    console.error("Shiprocket pickup error:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to request courier pickup.",
    });
  }
};

// Admin: Generate / refresh shipping label PDF
exports.generateShiprocketLabel = async (req, res) => {
  try {
    if (!shiprocket.isConfigured()) {
      return res.status(503).json({ success: false, message: "Shiprocket is not configured." });
    }
    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ success: false, message: "Order not found." });

    const shipmentId = order.shiprocket?.shipmentId;
    if (!shipmentId) {
      return res.status(400).json({ success: false, message: "Create a Shiprocket shipment first." });
    }
    if (!order.shiprocket?.awbCode) {
      return res.status(400).json({
        success: false,
        message: "Assign AWB first before generating the shipping label. (Check Shiprocket wallet balance if AWB was not assigned.)",
      });
    }

    const result = await shiprocket.generateLabel(shipmentId);
    if (result?.label_url) {
      order.shiprocket.labelUrl = String(result.label_url);
      order.shiprocket.lastSyncedAt = new Date();
      await order.save();
    }

    return res.status(200).json({
      success: true,
      message: result?.label_url ? "Shipping label ready!" : "Label generation requested.",
      data: { labelUrl: order.shiprocket.labelUrl, shiprocket: order.shiprocket },
    });
  } catch (error) {
    console.error("Shiprocket label error:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to generate shipping label.",
    });
  }
};

// Live tracking lookup for Customer My Orders & Admin (owner/admin checked)
exports.trackOrderShipment = async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId).select(
      "orderId orderStatus trackingId courierPartner trackingLocation estimatedDeliveryAt deliveredAt shiprocket userId"
    );
    if (!order) return res.status(404).json({ success: false, message: "Order not found." });

    const actingUser = req.userId ? await User.findById(req.userId).select("isAdmin").lean() : null;
    const isOwner = order.userId && String(order.userId) === String(req.userId);
    if (!actingUser?.isAdmin && !isOwner) {
      return res.status(403).json({ success: false, message: "You can only track your own orders." });
    }

    const awb = order.shiprocket?.awbCode || order.trackingId;
    let liveTracking = null;

    if (awb && shiprocket.isConfigured()) {
      try {
        const trackRes = await shiprocket.trackByAwb(awb);
        const trackingData = trackRes?.tracking_data || trackRes;
        liveTracking = trackingData;

        const currentStatus =
          trackingData?.shipment_track?.[0]?.current_status ||
          trackingData?.shipment_track_activities?.[0]?.activity ||
          "";
        if (currentStatus) {
          order.shiprocket = order.shiprocket || {};
          order.shiprocket.lastStatus = String(currentStatus);
          order.shiprocket.lastSyncedAt = new Date();

          const mapped = shiprocket.mapShiprocketStatusToOrderStatus(currentStatus);
          if (mapped && mapped !== order.orderStatus && !["cancelled", "rejected", "delivered"].includes(order.orderStatus)) {
            order.orderStatus = mapped;
            if (mapped === "delivered") order.deliveredAt = new Date();
          }
          await order.save().catch(() => {});
        }
      } catch (err) {
        console.warn("[SHIPROCKET] Tracking lookup warning:", err.message);
      }
    }

    return res.status(200).json({
      success: true,
      data: {
        orderId: order.orderId || order._id,
        orderStatus: order.orderStatus,
        trackingId: order.trackingId || "",
        courierPartner: order.courierPartner || "",
        trackingLocation: order.trackingLocation || "",
        trackingUrl:
          order.shiprocket?.trackingUrl ||
          (awb ? `https://shiprocket.co/tracking/${encodeURIComponent(awb)}` : ""),
        shiprocket: order.shiprocket || null,
        liveTracking,
      },
    });
  } catch (error) {
    console.error("Track order error:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch live tracking." });
  }
};

// Public Shiprocket Webhook for automatic live status updates
exports.shiprocketWebhook = async (req, res) => {
  try {
    const secret = String(process.env.SHIPROCKET_WEBHOOK_SECRET || "").trim();
    if (secret) {
      const provided = String(req.headers["x-api-key"] || "").trim();
      const a = Buffer.from(provided);
      const b = Buffer.from(secret);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return res.status(401).json({ success: false, message: "Invalid webhook key." });
      }
    }

    const body = req.body || {};
    const awb = String(body.awb || body.awb_code || "").trim();
    const srOrderId = String(body.order_id || "").trim();
    const currentStatus = String(body.current_status || body.status || "").trim();
    const latestScan = Array.isArray(body.scans) && body.scans[0] ? body.scans[0] : null;
    const location = String(latestScan?.location || body.location || "").trim();

    if (!awb && !srOrderId) {
      return res.status(200).json({ success: true, ignored: true });
    }

    const query = awb
      ? { $or: [{ "shiprocket.awbCode": awb }, { trackingId: awb }] }
      : { $or: [{ orderId: srOrderId }, { "shiprocket.orderId": srOrderId }] };

    const order = await Order.findOne(query).populate("userId", "username email mobile");
    if (!order) {
      return res.status(200).json({ success: true, ignored: true, reason: "Order not found" });
    }

    order.shiprocket = order.shiprocket || {};
    order.shiprocket.lastStatus = currentStatus;
    order.shiprocket.lastSyncedAt = new Date();
    if (awb && !order.shiprocket.awbCode) order.shiprocket.awbCode = awb;
    if (location) {
      order.trackingLocation = `${currentStatus || "In Transit"} • ${location}`;
    } else if (currentStatus) {
      order.trackingLocation = currentStatus;
    }

    const mapped = shiprocket.mapShiprocketStatusToOrderStatus(currentStatus);
    const prevStatus = order.orderStatus;
    if (mapped && mapped !== prevStatus && !["cancelled", "rejected", "delivered"].includes(prevStatus)) {
      order.orderStatus = mapped;
      if (mapped === "delivered") order.deliveredAt = new Date();
      order.statusHistory.push({
        status: mapped,
        changedAt: new Date(),
        changedByRole: "system",
        note: `Shiprocket update: ${currentStatus}${location ? ` (${location})` : ""}`,
      });
    }

    await order.save();

    if (prevStatus !== order.orderStatus) {
      void notifyOrderEvent(order._id, {
        type: "status",
        status: order.orderStatus,
        actorRole: "system",
      }).catch((err) =>
        console.warn("[SHIPROCKET] Webhook status notification failed:", err.message)
      );
    }

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("Shiprocket webhook error:", error);
    return res.status(500).json({ success: false, message: "Webhook error" });
  }
};
