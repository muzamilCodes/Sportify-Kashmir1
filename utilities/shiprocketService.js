/**
 * Shiprocket Live Courier Service
 * Handles auth token caching, order/shipment creation, AWB assignment,
 * label generation, pickup scheduling, live tracking & status mapping.
 */

const SHIPROCKET_BASE = "https://apiv2.shiprocket.in/v1/external";

let cachedToken = null;
let cachedTokenExpiresAt = 0;

function getConfig() {
  return {
    email: String(process.env.SHIPROCKET_EMAIL || "").trim(),
    password: String(process.env.SHIPROCKET_PASSWORD || "").trim(),
    pickupLocation: String(process.env.SHIPROCKET_PICKUP_LOCATION || "Work").trim(),
    defaultWeight: Math.max(0.2, Number(process.env.SHIPROCKET_DEFAULT_WEIGHT || 1.5)),
    defaultLength: Math.max(10, Number(process.env.SHIPROCKET_DEFAULT_LENGTH || 90)),
    defaultBreadth: Math.max(10, Number(process.env.SHIPROCKET_DEFAULT_BREADTH || 15)),
    defaultHeight: Math.max(5, Number(process.env.SHIPROCKET_DEFAULT_HEIGHT || 8)),
  };
}

function isConfigured() {
  const { email, password } = getConfig();
  return Boolean(email && password);
}

async function getAuthToken(forceRefresh = false) {
  if (!forceRefresh && cachedToken && Date.now() < cachedTokenExpiresAt) {
    return cachedToken;
  }

  const { email, password } = getConfig();
  if (!email || !password) {
    const err = new Error("Shiprocket API credentials are not configured on the server.");
    err.statusCode = 503;
    throw err;
  }

  const res = await fetch(`${SHIPROCKET_BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
    signal: AbortSignal.timeout(12000),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.token) {
    const err = new Error(data?.message || `Shiprocket login failed (HTTP ${res.status})`);
    err.statusCode = res.status === 401 || res.status === 403 ? 401 : 502;
    throw err;
  }

  cachedToken = data.token;
  // Shiprocket tokens remain valid ~10 days; refresh every 8 days proactively
  cachedTokenExpiresAt = Date.now() + 8 * 24 * 60 * 60 * 1000;
  return cachedToken;
}

async function shiprocketRequest(path, options = {}, retried = false) {
  const token = await getAuthToken(false);
  const res = await fetch(`${SHIPROCKET_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
    signal: AbortSignal.timeout(15000),
  });

  if (res.status === 401 && !retried) {
    cachedToken = null;
    cachedTokenExpiresAt = 0;
    await getAuthToken(true);
    return shiprocketRequest(path, options, true);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail =
      data?.message ||
      (data?.errors ? JSON.stringify(data.errors) : "") ||
      `Shiprocket API error (HTTP ${res.status})`;
    const err = new Error(detail);
    err.statusCode = res.status >= 400 && res.status < 500 ? 400 : 502;
    err.details = data;
    throw err;
  }
  return data;
}

function buildOrderDate(dateInput) {
  const dt = dateInput ? new Date(dateInput) : new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())} ${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

function cleanPhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.length >= 10) return digits.slice(-10);
  return digits;
}

function extractRecipientAddress(order) {
  const addr = order.shippingAddress && typeof order.shippingAddress === "object" ? order.shippingAddress : null;
  const guest = order.guestAddress || {};

  const fullName =
    (addr ? `${addr.firstName || ""} ${addr.lastName || ""}`.trim() : "") ||
    String(guest.fullName || "").trim() ||
    order.userId?.username ||
    "Customer";

  const nameParts = fullName.split(/\s+/);
  const firstName = nameParts[0] || "Customer";
  const lastName = nameParts.slice(1).join(" ") || "";

  const street = String(addr?.street || guest.street || "").trim();
  const city = String(addr?.city || addr?.district || guest.city || "").trim();
  const state = String(addr?.state || guest.state || "Jammu and Kashmir").trim();
  const pincode = String(addr?.pincode || addr?.postalCode || guest.postalCode || "")
    .replace(/\D/g, "")
    .slice(0, 6);
  const phone = cleanPhone(addr?.mobile || addr?.mobileNumber || guest.mobileNumber || order.userId?.mobile || "");
  const email = String(addr?.email || guest.email || order.userId?.email || "customer@sportifykashmir.in").trim();

  return {
    firstName,
    lastName,
    street: street || `${city || "Handwara"}, Jammu and Kashmir`,
    city: city || "Handwara",
    state,
    pincode,
    phone,
    email,
  };
}

async function createAdhocOrder(order, customDimensions = {}) {
  const cfg = getConfig();
  const recipient = extractRecipientAddress(order);

  if (!/^\d{6}$/.test(recipient.pincode)) {
    const err = new Error("Order is missing a valid 6-digit delivery pincode.");
    err.statusCode = 400;
    throw err;
  }
  if (!/^\d{10}$/.test(recipient.phone)) {
    const err = new Error("Order is missing a valid 10-digit customer phone number.");
    err.statusCode = 400;
    throw err;
  }

  const orderItems = (Array.isArray(order.products) ? order.products : []).map((item, idx) => {
    const prod = item.productId && typeof item.productId === "object" ? item.productId : null;
    const unitPrice = Number(item.price || prod?.price || 0);
    const qty = Math.max(1, Number(item.quantity || 1));
    return {
      name: String(prod?.name || `Sportify Item ${idx + 1}`).slice(0, 120),
      sku: String(prod?.sku || prod?._id || `SK-${idx + 1}`).slice(0, 48),
      units: qty,
      selling_price: Math.max(1, Math.round(unitPrice)),
      discount: 0,
      tax: 0,
      hsn: "",
    };
  });

  if (orderItems.length === 0) {
    const err = new Error("Order has no products to ship.");
    err.statusCode = 400;
    throw err;
  }

  const paymentMethod = order.paymentMethod === "cod" ? "COD" : "Prepaid";
  const subTotal = Math.max(
    1,
    Math.round(Number(order.totalAmount || order.orderValue || orderItems.reduce((s, i) => s + i.selling_price * i.units, 0)))
  );

  const payload = {
    order_id: String(order.orderId || order._id),
    order_date: buildOrderDate(order.createdAt),
    pickup_location: String(customDimensions.pickupLocation || cfg.pickupLocation),
    comment: `Sportify Kashmir Order #${String(order.orderId || order._id).slice(-8)}`,
    billing_customer_name: recipient.firstName,
    billing_last_name: recipient.lastName,
    billing_address: recipient.street,
    billing_address_2: "",
    billing_city: recipient.city,
    billing_pincode: recipient.pincode,
    billing_state: recipient.state,
    billing_country: "India",
    billing_email: recipient.email,
    billing_phone: recipient.phone,
    shipping_is_billing: true,
    order_items: orderItems,
    payment_method: paymentMethod,
    shipping_charges: Math.max(0, Math.round(Number(order.shippingCharge || 0))),
    giftwrap_charges: 0,
    transaction_charges: 0,
    total_discount: Math.max(0, Math.round(Number(order.discount || 0))),
    sub_total: subTotal,
    length: Math.max(10, Number(customDimensions.length || cfg.defaultLength)),
    breadth: Math.max(10, Number(customDimensions.breadth || cfg.defaultBreadth)),
    height: Math.max(5, Number(customDimensions.height || cfg.defaultHeight)),
    weight: Math.max(0.2, Number(customDimensions.weight || cfg.defaultWeight)),
  };

  return shiprocketRequest("/orders/create/adhoc", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

async function assignAwb(shipmentId, courierCompanyId) {
  const body = { shipment_id: Number(shipmentId) };
  if (courierCompanyId) body.courier_id = Number(courierCompanyId);
  return shiprocketRequest("/courier/assign/awb", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

async function generateLabel(shipmentId) {
  return shiprocketRequest("/courier/generate/label", {
    method: "POST",
    body: JSON.stringify({ shipment_id: [Number(shipmentId)] }),
  });
}

async function requestPickup(shipmentId) {
  return shiprocketRequest("/courier/generate/pickup", {
    method: "POST",
    body: JSON.stringify({ shipment_id: [Number(shipmentId)] }),
  });
}

async function trackByAwb(awbCode) {
  const clean = encodeURIComponent(String(awbCode || "").trim());
  return shiprocketRequest(`/courier/track/awb/${clean}`, { method: "GET" });
}

async function cancelOrders(shiprocketOrderIds = []) {
  return shiprocketRequest("/orders/cancel", {
    method: "POST",
    body: JSON.stringify({ ids: shiprocketOrderIds.map((id) => Number(id)).filter(Boolean) }),
  });
}

function mapShiprocketStatusToOrderStatus(rawStatus) {
  const s = String(rawStatus || "").toLowerCase().trim();
  if (!s) return null;
  if (s.includes("delivered") && !s.includes("undelivered")) return "delivered";
  if (s.includes("out for delivery") || s.includes("out_for_delivery")) return "out_for_delivery";
  if (
    s.includes("shipped") ||
    s.includes("in transit") ||
    s.includes("in_transit") ||
    s.includes("picked up") ||
    s.includes("pickup generated") ||
    s.includes("reached at destination") ||
    s.includes("dispatched")
  ) {
    return "shipped";
  }
  if (s.includes("cancel")) return "cancelled";
  return null;
}

module.exports = {
  getConfig,
  isConfigured,
  getAuthToken,
  createAdhocOrder,
  assignAwb,
  generateLabel,
  requestPickup,
  trackByAwb,
  cancelOrders,
  mapShiprocketStatusToOrderStatus,
};
