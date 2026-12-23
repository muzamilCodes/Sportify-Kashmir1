const Notification = require("../models/notificationModel");
const { User } = require("../models/userModel");
const Address = require("../models/addressModel");
const Order = require("../models/orderModel");
const sendEmail = require("./emailService");
require("dotenv").config();

/**
 * Get the designated primary Admin email address
 */
async function getAdminEmails() {
  const adminEmail = (process.env.ADMIN_NOTIFICATION_EMAIL || process.env.ADMIN_EMAIL || "sportifykashmir68@gmail.com").trim().toLowerCase();
  return [adminEmail];
}

/**
 * Generic In-App Notification Creator
 */
async function createNotification({
  recipientType = "user",
  userId = null,
  title,
  message,
  type = "system",
  data = {},
  link = "",
}) {
  try {
    const notification = await Notification.create({
      recipientType,
      userId: userId ? userId : null,
      title: String(title).trim(),
      message: String(message).trim(),
      type,
      data,
      link,
      isRead: false,
    });
    return notification;
  } catch (error) {
    console.error("[notificationService] Failed to create in-app notification:", error.message);
    return null;
  }
}

/**
 * 1. Admin Alert: New User Registered
 */
async function sendAdminNewUserNotification(user) {
  try {
    if (!user) return;
    const username = user.username || "New User";
    const email = user.email || "N/A";
    const mobile = user.mobile ? `+91 ${user.mobile}` : "";

    // 1. Create In-App Notification for Admin
    await createNotification({
      recipientType: "admin",
      title: `👤 New User Registered: ${username}`,
      message: `User ${username} (${email}${mobile ? ` | ${mobile}` : ""}) has joined Sportify Kashmir.`,
      type: "user_registered",
      data: {
        userId: user._id,
        username: user.username,
        email: user.email,
        mobile: user.mobile,
      },
      link: "/admin/users",
    });

    // 2. Send Email Alert to Admin(s)
    const adminEmails = await getAdminEmails();
    const emailSubject = `👤 New User Registration: ${username} (${email})`;
    const emailHtml = sendEmail.getAdminNewUserAlertTemplate(user);

    for (const adminEmail of adminEmails) {
      sendEmail(adminEmail, emailSubject, emailHtml).catch((err) => {
        console.warn(`[notificationService] Failed to email admin (${adminEmail}):`, err.message);
      });
    }

    console.log(`✅ [NOTIF] Admin alerted for new user: ${email}`);
  } catch (error) {
    console.error("[notificationService] sendAdminNewUserNotification error:", error.message);
  }
}

/**
 * 2. Admin Alert: New Order Placed
 */
async function sendAdminNewOrderNotification(orderIdOrDoc) {
  try {
    let order = orderIdOrDoc;
    if (!order || typeof order === "string" || !order.products) {
      order = await Order.findById(orderIdOrDoc)
        .populate("userId", "username email mobile")
        .populate("shippingAddress")
        .populate("products.productId", "name price productImgUrls");
    }

    if (!order) return;

    const orderId = order.orderId || order._id.toString().slice(-8);
    const orderTotal = Number(order.orderValue || 0).toFixed(2);
    const user = order.userId || {};
    const address = order.shippingAddress || order.guestAddress || {};
    const customerName = user.username || address.fullName || address.firstName || "Customer";
    const itemCount = Array.isArray(order.products) ? order.products.length : 1;

    // 1. In-App Notification for Admin
    await createNotification({
      recipientType: "admin",
      title: `🛍️ New Order Received: #${orderId}`,
      message: `Order #${orderId} of ₹${orderTotal} (${itemCount} items) placed by ${customerName} via ${(order.paymentMethod || "COD").toUpperCase()}.`,
      type: "order_created",
      data: {
        orderId: order._id,
        orderNumber: orderId,
        orderValue: order.orderValue,
        paymentMethod: order.paymentMethod,
        customerName,
      },
      link: `/admin/orders`,
    });

    // 2. Email Alert to Admin(s)
    const adminEmails = await getAdminEmails();
    const emailSubject = `🛍️ New Order Received! #${orderId} - ₹${orderTotal} (${customerName})`;
    const emailHtml = sendEmail.getAdminNewOrderAlertTemplate(order, user, address);

    for (const adminEmail of adminEmails) {
      sendEmail(adminEmail, emailSubject, emailHtml).catch((err) => {
        console.warn(`[notificationService] Failed to email admin order alert (${adminEmail}):`, err.message);
      });
    }

    console.log(`✅ [NOTIF] Admin alerted for new order #${orderId}`);
  } catch (error) {
    console.error("[notificationService] sendAdminNewOrderNotification error:", error.message);
  }
}

/**
 * 3. User Notification: Order Placed ("Maine yeh order kiya")
 */
async function sendUserOrderCreatedNotification(orderIdOrDoc, explicitUser = null) {
  try {
    let order = orderIdOrDoc;
    if (!order || typeof order === "string" || !order.products) {
      order = await Order.findById(orderIdOrDoc)
        .populate("userId", "username email mobile")
        .populate("shippingAddress")
        .populate("products.productId", "name price productImgUrls");
    }

    if (!order) return;

    const orderId = order.orderId || order._id.toString().slice(-8);
    const orderTotal = Number(order.orderValue || 0).toFixed(2);
    const user = explicitUser || order.userId;
    const address = order.shippingAddress || order.guestAddress || {};
    const recipientEmail = user?.email || address?.email || order.guestAddress?.email;
    const customerName = user?.username || address?.fullName || address?.firstName || "Customer";

    // 1. In-App Notification for User (if logged-in user)
    if (user && (user._id || user.id)) {
      await createNotification({
        recipientType: "user",
        userId: user._id || user.id,
        title: `🎉 Order Placed Successfully! (#${orderId})`,
        message: `Your order for ₹${orderTotal} has been placed. We are preparing it for dispatch!`,
        type: "order_created",
        data: {
          orderId: order._id,
          orderNumber: orderId,
          orderValue: order.orderValue,
          status: "pending",
        },
        link: `/orders/${order._id}`,
      });
    }

    // 2. Email Receipt to Customer
    if (recipientEmail) {
      const emailSubject = `🎉 Order Confirmed! #${orderId} - Sportify Kashmir`;
      const emailHtml = sendEmail.getUserOrderPlacedTemplate(order, user, address);
      sendEmail(recipientEmail, emailSubject, emailHtml).catch((err) => {
        console.warn(`[notificationService] Failed to send order receipt to user (${recipientEmail}):`, err.message);
      });
    }

    console.log(`✅ [NOTIF] User notified for order placement #${orderId}`);
  } catch (error) {
    console.error("[notificationService] sendUserOrderCreatedNotification error:", error.message);
  }
}

/**
 * 4. User Notification: Order Status Update ("Kahan pahuncha order")
 */
async function sendUserOrderStatusNotification(orderIdOrDoc, newStatus) {
  try {
    let order = orderIdOrDoc;
    if (!order || typeof order === "string" || !order.userId) {
      order = await Order.findById(orderIdOrDoc)
        .populate("userId", "username email mobile")
        .populate("shippingAddress")
        .populate("products.productId", "name price productImgUrls");
    }

    if (!order) return;

    const orderId = order.orderId || order._id.toString().slice(-8);
    const user = order.userId;
    const address = order.shippingAddress || order.guestAddress || {};
    const recipientEmail = user?.email || address?.email || order.guestAddress?.email;

    const statusMessages = {
      confirmed: {
        title: `📦 Order Confirmed (#${orderId})`,
        message: `Your order #${orderId} has been confirmed and is being packed.`,
        subject: `Order #${orderId} Confirmed - Sportify Kashmir`,
      },
      processing: {
        title: `📦 Order Confirmed (#${orderId})`,
        message: `Your order #${orderId} has been confirmed and is being packed.`,
        subject: `Order #${orderId} Confirmed - Sportify Kashmir`,
      },
      shipped: {
        title: `🚚 Order Shipped! (#${orderId})`,
        message: `Your package #${orderId} is on the way with our courier partner.`,
        subject: `Order #${orderId} Shipped - Sportify Kashmir`,
      },
      out_for_delivery: {
        title: `🛵 Out for Delivery! (#${orderId})`,
        message: `Your order #${orderId} is out for delivery today. Keep your phone handy!`,
        subject: `Order #${orderId} Out for Delivery - Sportify Kashmir`,
      },
      delivered: {
        title: `✅ Order Delivered! (#${orderId})`,
        message: `Your order #${orderId} was delivered successfully. Enjoy your sports gear!`,
        subject: `Order #${orderId} Delivered - Sportify Kashmir`,
      },
      cancelled: {
        title: `❌ Order Cancelled (#${orderId})`,
        message:
          order.paymentMethod !== "cod" && order.paymentStatus === "paid"
            ? `Order #${orderId} has been cancelled. Since this was a prepaid order, please wait 24 hours — we will send the refund to your account.`
            : `Order #${orderId} has been cancelled. Contact support if you need help.`,
        subject: `Order #${orderId} Cancelled - Sportify Kashmir`,
      },
    };

    const config = statusMessages[newStatus] || {
      title: `Order Update (#${orderId})`,
      message: `Your order #${orderId} status has changed to ${newStatus}.`,
      subject: `Order #${orderId} Update - Sportify Kashmir`,
    };

    // 1. In-App Notification for User
    if (user && (user._id || user.id)) {
      await createNotification({
        recipientType: "user",
        userId: user._id || user.id,
        title: config.title,
        message: config.message,
        type: "order_status",
        data: {
          orderId: order._id,
          orderNumber: orderId,
          status: newStatus,
        },
        link: `/orders/${order._id}`,
      });
    }

    // 2. Email Notification to Customer
    if (recipientEmail) {
      const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";
      const emailHtml = sendEmail.getOrderStatusTemplate(
        order,
        config.title,
        config.message,
        `${frontendUrl}/orders/${order._id}`
      );
      sendEmail(recipientEmail, config.subject, emailHtml).catch((err) => {
        console.warn(`[notificationService] Failed to send status email to user (${recipientEmail}):`, err.message);
      });
    }

    // If order was cancelled by user, notify Admin in-app as well
    if (newStatus === "cancelled") {
      await createNotification({
        recipientType: "admin",
        title: `❌ Order Cancelled: #${orderId}`,
        message: `Order #${orderId} for ₹${Number(order.orderValue || 0).toFixed(2)} was cancelled.`,
        type: "order_status",
        data: { orderId: order._id, orderNumber: orderId, status: "cancelled" },
        link: `/admin/orders`,
      });
    }

    console.log(`✅ [NOTIF] User notified for order #${orderId} status: ${newStatus}`);
  } catch (error) {
    console.error("[notificationService] sendUserOrderStatusNotification error:", error.message);
  }
}

/**
 * 5. User Welcome Notification on Sign Up / Verification
 */
async function sendUserWelcomeNotification(user) {
  try {
    if (!user) return;

    // 1. In-App Welcome Notification
    await createNotification({
      recipientType: "user",
      userId: user._id,
      title: "🏸 Welcome to Sportify Kashmir!",
      message: "Thank you for joining us! Discover genuine sports gear, cricket bats, rackets & fast delivery across Kashmir.",
      type: "system",
      data: { welcome: true },
      link: "",
    });

    // 2. Welcome Email
    if (user.email) {
      const emailSubject = "🏸 Welcome to Sportify Kashmir!";
      const emailHtml = sendEmail.getUserWelcomeTemplate(user);
      sendEmail(user.email, emailSubject, emailHtml).catch((err) => {
        console.warn(`[notificationService] Failed to send welcome email (${user.email}):`, err.message);
      });
    }

    console.log(`✅ [NOTIF] Welcome notification sent to user: ${user.email}`);
  } catch (error) {
    console.error("[notificationService] sendUserWelcomeNotification error:", error.message);
  }
}

/**
 * 6. Broadcast Website Update / Announcement to ALL Users ("Website ka naya update")
 */
async function broadcastAnnouncement({
  title,
  message,
  link = "",
  type = "website_update",
  sendEmailBlast = false,
}) {
  try {
    const cleanTitle = String(title || "").trim();
    const cleanMessage = String(message || "").trim();
    const cleanLink = link ? String(link).trim() : "";

    let recipients = [];
    if (sendEmailBlast) {
      try {
        const users = await User.find({
          isActive: { $ne: false },
          email: { $exists: true, $ne: "" },
        })
          .select("email")
          .lean();
        recipients = users.map((u) => u.email).filter(Boolean);
      } catch (err) {
        console.warn("[notificationService] Failed to query email blast recipients:", err.message);
      }
    }

    // 1. Create Broadcast In-App Notification (recipientType = 'all')
    const notification = await createNotification({
      recipientType: "all",
      title: cleanTitle,
      message: cleanMessage,
      type: type || "website_update",
      link: cleanLink,
      data: {
        broadcast: true,
        broadcastedAt: new Date(),
        emailBlastSent: Boolean(sendEmailBlast && recipients.length > 0),
        emailRecipientCount: recipients.length,
      },
    });

    // 2. Optional: Send Email to all active users (non-blocking)
    if (sendEmailBlast && recipients.length > 0) {
      const emailSubject = `📢 ${cleanTitle} - Sportify Kashmir`;
      const emailHtml = sendEmail.getWebsiteUpdateTemplate(cleanTitle, cleanMessage, cleanLink);
      for (const email of recipients) {
        sendEmail(email, emailSubject, emailHtml).catch(() => {});
      }
    }

    console.log(`✅ [NOTIF] Broadcast announcement created: "${cleanTitle}" (emails: ${recipients.length})`);
    return notification;
  } catch (error) {
    console.error("[notificationService] broadcastAnnouncement error:", error.message);
    throw error;
  }
}

/**
 * 7. Flash Sale Broadcast Notification to ALL Users (In-App + Email)
 */
async function sendFlashSaleAnnouncement({
  endsAt = null,
  activeCount = 1,
  featuredProduct = null,
  sendEmailBlast = true,
} = {}) {
  try {
    const endDateText = endsAt
      ? new Date(endsAt).toLocaleString("en-IN", {
          timeZone: "Asia/Kolkata",
          day: "numeric",
          month: "short",
          hour: "numeric",
          minute: "2-digit",
        })
      : null;

    const highlightPart = featuredProduct?.name
      ? `${featuredProduct.name}${
          Number(featuredProduct.discount || 0) > 0
            ? ` (${featuredProduct.discount}% OFF)`
            : ""
        }`
      : `${activeCount} sports item${activeCount === 1 ? "" : "s"}`;

    const title = "⚡ Flash Sale is LIVE Now!";
    const message = endDateText
      ? `Hurry! ${highlightPart}${
          activeCount > 1 && featuredProduct?.name
            ? ` & ${activeCount - 1} more item(s)`
            : ""
        } on limited-time Flash Sale until ${endDateText}. Grab yours before time runs out!`
      : `Hurry! ${highlightPart}${
          activeCount > 1 && featuredProduct?.name
            ? ` & ${activeCount - 1} more item(s)`
            : ""
        } on limited-time Flash Sale right now!`;

    const frontendUrl = process.env.FRONTEND_URL || "https://sportify-kashmir1.vercel.app";
    const link = "/sale";

    // 1. Broadcast In-App Notification to ALL Users
    const notification = await createNotification({
      recipientType: "all",
      title,
      message,
      type: "promo",
      link,
      data: {
        flashSale: true,
        endsAt: endsAt || null,
        activeCount,
        broadcast: true,
        broadcastedAt: new Date(),
      },
    });

    // 2. Email Blast to ALL active users
    if (sendEmailBlast) {
      try {
        const users = await User.find({
          isActive: { $ne: false },
          email: { $exists: true, $ne: "" },
        })
          .select("email")
          .lean();

        const emailSubject = `${title} — Sportify Kashmir`;
        const emailHtml = sendEmail.getWebsiteUpdateTemplate(
          title,
          message,
          `${frontendUrl}${link}`
        );

        for (const u of users) {
          if (u.email) {
            sendEmail(u.email, emailSubject, emailHtml).catch(() => {});
          }
        }
      } catch (err) {
        console.warn("[notificationService] Flash Sale email blast error:", err.message);
      }
    }

    console.log(`✅ [NOTIF] Flash Sale broadcast sent to all users (${activeCount} active items)`);
    return notification;
  } catch (error) {
    console.error("[notificationService] sendFlashSaleAnnouncement error:", error.message);
    return null;
  }
}

/**
 * 8. User Refund Notification (In-App + Branded Email with 24-hour refund guidance)
 */
const REFUND_NOTIFICATION_TEMPLATES = {
  requested: {
    subjectPrefix: "Refund Request Received - Wait 24 Hours",
    title: "⏳ Refund Request Received",
    calloutTitle: "Wait 24 Hours — Refund Request Received",
    buildMessage: ({ amountText, orderNumber }) =>
      `We have received your refund request of ₹${amountText} for order #${orderNumber}. Please wait 24 hours — we will send the refund to your account.`,
    buildCallout: ({ amountText }) =>
      `Wait 24 hours, we will send the refund of ₹${amountText} to your account after quick verification.`,
  },
  processing: {
    subjectPrefix: "Refund Approved & In Progress - Wait 24 Hours",
    title: "⏳ Refund Approved & In Progress",
    calloutTitle: "Wait 24 Hours — Refund On The Way",
    buildMessage: ({ amountText, orderNumber }) =>
      `Your refund of ₹${amountText} for order #${orderNumber} has been approved and is processing. Please wait 24 hours — we will send the refund to your account.`,
    buildCallout: ({ amountText }) =>
      `Wait 24 hours, we will send the refund of ₹${amountText} directly to your account.`,
  },
  processed: {
    subjectPrefix: "Refund Sent to Your Account",
    title: "💳 Refund Completed",
    calloutTitle: "✅ Refund Sent",
    buildMessage: ({ amountText, orderNumber }) =>
      `Your refund of ₹${amountText} for order #${orderNumber} has been processed and sent to your account.`,
    buildCallout: ({ amountText }) =>
      `₹${amountText} has been sent to your account. If it has not appeared yet, please allow a few hours for your bank/UPI app to update.`,
  },
  failed: {
    subjectPrefix: "Refund Delayed",
    title: "⚠️ Refund Processing Delayed",
    calloutTitle: "Support Reviewing Refund",
    buildMessage: ({ amountText, orderNumber }) =>
      `There was a temporary issue sending your refund of ₹${amountText} for order #${orderNumber}. Please wait 24 hours while our team resolves it or contact +91 9682645127.`,
    buildCallout: () =>
      `Our finance team has been alerted and will retry sending the refund to your account.`,
  },
  cancelled: {
    subjectPrefix: "Refund Request Cancelled",
    title: "❌ Refund Request Cancelled",
    calloutTitle: "Refund Request Closed",
    buildMessage: ({ amountText, orderNumber, noteText }) =>
      `Your refund request of ₹${amountText} for order #${orderNumber} was cancelled.${noteText ? ` Reason: ${noteText}` : ""}`,
    buildCallout: ({ noteText }) =>
      noteText ? `Note: ${noteText}` : `Please contact support at +91 9682645127 if you have questions.`,
  },
};

function normalizeRefundEmailStatus(rawStatus) {
  const s = String(rawStatus || "requested").trim().toLowerCase();
  if (["approved", "picked_up", "received", "processing"].includes(s)) return "processing";
  if (["refunded", "processed"].includes(s)) return "processed";
  if (["rejected", "cancelled"].includes(s)) return "cancelled";
  if (s === "failed") return "failed";
  return "requested";
}

async function sendUserRefundNotification({
  userId = null,
  user = null,
  order = null,
  refund = null,
  returnDoc = null,
  status = "requested",
  note = "",
} = {}) {
  try {
    const normalizedStatus = normalizeRefundEmailStatus(status || refund?.status || returnDoc?.status);
    const resolvedOrderId = order?._id || refund?.orderId?._id || refund?.orderId || returnDoc?.orderId?._id || returnDoc?.orderId;
    const resolvedUserId =
      user?._id ||
      (typeof userId === "object" && userId?._id ? userId._id : userId) ||
      order?.userId?._id ||
      (typeof order?.userId === "string" || order?.userId?.toString ? order?.userId : null) ||
      refund?.userId?._id ||
      refund?.userId ||
      returnDoc?.userId?._id ||
      returnDoc?.userId;

    let resolvedOrder = order;
    if (resolvedOrderId && (!resolvedOrder || !resolvedOrder.shippingAddress || !resolvedOrder.userId?.email)) {
      const fetchedOrder = await Order.findById(resolvedOrderId)
        .populate("userId", "username email")
        .populate("shippingAddress", "email firstName")
        .lean()
        .catch(() => null);
      if (fetchedOrder) resolvedOrder = fetchedOrder;
    }

    let resolvedUser = typeof user === "object" && user?.email ? user : resolvedOrder?.userId;
    if ((!resolvedUser || !resolvedUser.email) && resolvedUserId) {
      resolvedUser = await User.findById(resolvedUserId).select("username email").lean().catch(() => null);
    }

    const recipientEmail =
      resolvedUser?.email ||
      resolvedOrder?.shippingAddress?.email ||
      resolvedOrder?.guestAddress?.email ||
      "";
    const customerName =
      resolvedUser?.username ||
      resolvedOrder?.shippingAddress?.firstName ||
      resolvedOrder?.guestAddress?.fullName ||
      "Customer";
    const orderNumber =
      refund?.orderNumber ||
      returnDoc?.orderNumber ||
      resolvedOrder?.orderId ||
      (resolvedOrderId ? String(resolvedOrderId).slice(-8) : "N/A");
    const rawAmount = Number(
      refund?.amount ?? returnDoc?.refundAmount ?? resolvedOrder?.refundAmount ?? resolvedOrder?.orderValue ?? 0
    );
    const amountText = rawAmount.toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    const noteText = String(note || refund?.notes || returnDoc?.adminNote || "").trim();

    const copy = REFUND_NOTIFICATION_TEMPLATES[normalizedStatus] || REFUND_NOTIFICATION_TEMPLATES.requested;
    const message = copy.buildMessage({ amountText, orderNumber, noteText });
    const calloutText = copy.buildCallout({ amountText, orderNumber, noteText });

    if (resolvedUserId) {
      await createNotification({
        recipientType: "user",
        userId: resolvedUserId,
        title: `${copy.title} (#${orderNumber})`,
        message,
        type: "order_status",
        link: resolvedOrderId ? `/orders/${resolvedOrderId}` : "/orders",
        data: {
          orderId: resolvedOrderId,
          refundId: refund?._id,
          returnId: returnDoc?._id,
          status: normalizedStatus,
        },
      }).catch(() => {});
    }

    let emailSent = false;
    if (recipientEmail) {
      const subject = `${copy.subjectPrefix} (#${orderNumber}) - Sportify Kashmir`;
      const emailHtml = sendEmail.getRefundStatusTemplate({
        orderNumber,
        orderDbId: resolvedOrderId ? String(resolvedOrderId) : "",
        customerName,
        amount: rawAmount,
        status: normalizedStatus,
        title: copy.title,
        message,
        calloutTitle: copy.calloutTitle,
        calloutText,
        productName: returnDoc?.productName || "",
        reason: refund?.reason || returnDoc?.reason || "",
        note: noteText,
      });

      emailSent = await sendEmail(recipientEmail, subject, emailHtml).catch((err) => {
        console.warn(`[notificationService] Refund email failed (${recipientEmail}):`, err.message);
        return false;
      });
    } else {
      console.warn(`[notificationService] Refund email skipped: no email for order #${orderNumber}`);
    }

    return { emailSent, recipientEmail, status: normalizedStatus };
  } catch (error) {
    console.error("[notificationService] sendUserRefundNotification error:", error.message);
    return { emailSent: false, error: error.message };
  }
}

module.exports = {
  createNotification,
  sendAdminNewUserNotification,
  sendAdminNewOrderNotification,
  sendUserOrderCreatedNotification,
  sendUserOrderStatusNotification,
  sendUserWelcomeNotification,
  broadcastAnnouncement,
  sendFlashSaleAnnouncement,
  sendUserRefundNotification,
  getAdminEmails,
};
