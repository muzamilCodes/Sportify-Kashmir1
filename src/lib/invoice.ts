export interface InvoiceOrder {
  _id: string;
  orderId?: string;
  invoiceNumber?: string;
  trackingId?: string;
  orderValue?: number;
  subtotal?: number;
  discount?: number;
  couponCode?: string;
  shippingCharge?: number;
  codFee?: number;
  tax?: number;
  totalAmount?: number;
  paymentMethod?: string;
  paymentStatus?: string;
  orderStatus?: string;
  createdAt?: string;
  userId?: {
    username?: string;
    email?: string;
    mobile?: string;
  };
  shippingAddress?: {
    firstName?: string;
    lastName?: string;
    street?: string;
    city?: string;
    state?: string;
    pincode?: string;
    mobile?: string;
    email?: string;
  };
  guestAddress?: {
    fullName?: string;
    mobileNumber?: string;
    email?: string;
    street?: string;
    city?: string;
    state?: string;
    postalCode?: string;
  };
  products?: Array<{
    productId?:
      | {
          name?: string;
          price?: number;
          discount?: number;
        }
      | string;
    quantity?: number;
    price?: number;
    size?: string;
    color?: string;
    customName?: string;
    customizationFee?: number;
  }>;
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function generateAndDownloadInvoice(order: InvoiceOrder): "opened" | "downloaded" {
  const orderNumber = order.orderId || (order._id ? order._id.slice(-8).toUpperCase() : "ORD");
  const year = order.createdAt ? new Date(order.createdAt).getFullYear() : new Date().getFullYear();
  const invoiceNumber = order.invoiceNumber || `INV-${year}-${orderNumber}`;
  const orderDate = order.createdAt
    ? new Date(order.createdAt).toLocaleDateString("en-IN", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : new Date().toLocaleDateString("en-IN");

  const customerName =
    order.shippingAddress?.firstName
      ? `${order.shippingAddress.firstName} ${order.shippingAddress.lastName || ""}`.trim()
      : order.guestAddress?.fullName || order.userId?.username || "Valued Customer";

  const customerPhone =
    order.shippingAddress?.mobile ||
    order.guestAddress?.mobileNumber ||
    order.userId?.mobile ||
    "N/A";

  const customerEmail =
    order.shippingAddress?.email ||
    order.guestAddress?.email ||
    order.userId?.email ||
    "";

  const customerAddress = order.shippingAddress?.street
    ? `${order.shippingAddress.street}, ${order.shippingAddress.city || ""}, ${order.shippingAddress.state || ""} - ${order.shippingAddress.pincode || ""}`
    : order.guestAddress?.street
      ? `${order.guestAddress.street}, ${order.guestAddress.city || ""}, ${order.guestAddress.state || ""} - ${order.guestAddress.postalCode || ""}`
      : "Standard Shipping";

  const items = order.products || [];
  let computedSubtotal = 0;

  const itemsRows = items
    .map((item, idx) => {
      const prodObj = typeof item.productId === "object" && item.productId ? item.productId : null;
      const name = prodObj?.name || "Sportify Gear Item";
      const qty = Math.max(1, Number(item.quantity || 1));

      let baseUnitPrice = Number(item.price || 0);
      if (!baseUnitPrice && prodObj?.price) {
        const raw = Number(prodObj.price || 0);
        const disc = Math.max(0, Math.min(100, Number(prodObj.discount || 0)));
        baseUnitPrice = disc > 0 ? Math.round(raw * (1 - disc / 100) * 100) / 100 : raw;
      }
      if (!baseUnitPrice) {
        baseUnitPrice = Math.round(((order.orderValue || 0) / Math.max(1, items.length)) * 100) / 100;
      }

      const customFee = Number(item.customizationFee || 0);
      const unitWithCustom = baseUnitPrice + customFee;
      const lineTotal = unitWithCustom * qty;
      computedSubtotal += lineTotal;

      const metaParts: string[] = [];
      if (item.size) metaParts.push(`Size: ${item.size}`);
      if (item.color) metaParts.push(`Color: ${item.color}`);
      if (item.customName) metaParts.push(`Engraving: ${item.customName}`);

      return `
        <tr>
          <td style="padding: 10px; border-bottom: 1px solid #e5e7eb; text-align: center;">${idx + 1}</td>
          <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">
            <strong>${escapeHtml(name)}</strong>
            ${
              metaParts.length > 0
                ? `<div style="font-size: 11px; color: #6b7280; margin-top: 2px;">${escapeHtml(metaParts.join(" • "))}</div>`
                : ""
            }
          </td>
          <td style="padding: 10px; border-bottom: 1px solid #e5e7eb; text-align: center;">${qty}</td>
          <td style="padding: 10px; border-bottom: 1px solid #e5e7eb; text-align: right;">₹${unitWithCustom.toLocaleString("en-IN")}</td>
          <td style="padding: 10px; border-bottom: 1px solid #e5e7eb; text-align: right; font-weight: bold;">₹${lineTotal.toLocaleString("en-IN")}</td>
        </tr>
      `;
    })
    .join("");

  const subtotal = Number(order.subtotal ?? (computedSubtotal || order.orderValue || 0));
  const discount = Math.max(0, Number(order.discount || 0));
  const shipping = Math.max(0, Number(order.shippingCharge || 0));
  const codFee = Math.max(0, Number(order.codFee || 0));
  const tax = Math.max(0, Number(order.tax || 0));
  const grandTotal = Number(order.totalAmount ?? order.orderValue ?? Math.max(0, subtotal - discount + shipping + codFee + tax));

  const paymentMethodLabel =
    order.paymentMethod === "cod"
      ? "Cash on Delivery (COD)"
      : order.paymentMethod === "upi"
        ? "UPI Payment"
        : "Online / Razorpay";

  const paymentStatusLabel =
    order.paymentStatus === "refunded"
      ? "REFUNDED"
      : order.paymentStatus === "paid"
        ? "PAID"
        : "PENDING";

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Invoice - Sportify Kashmir #${escapeHtml(orderNumber)}</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #1f2937;
      background: #fff;
      padding: 30px;
      margin: 0 auto;
      max-width: 800px;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 3px solid #ea580c;
      padding-bottom: 20px;
      margin-bottom: 25px;
    }
    .brand-title {
      font-size: 26px;
      font-weight: 800;
      color: #ea580c;
      letter-spacing: -0.5px;
      margin: 0;
    }
    .brand-subtitle {
      font-size: 13px;
      color: #6b7280;
      margin-top: 4px;
    }
    .invoice-badge {
      text-align: right;
    }
    .badge {
      display: inline-block;
      background: #ea580c;
      color: white;
      padding: 4px 12px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: bold;
      text-transform: uppercase;
      letter-spacing: 1px;
    }
    .info-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
      margin-bottom: 25px;
      background: #f9fafb;
      padding: 16px;
      border-radius: 8px;
    }
    .info-block h4 {
      margin: 0 0 6px 0;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #6b7280;
    }
    .info-block p {
      margin: 0 0 3px 0;
      font-size: 13px;
      line-height: 1.5;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 25px;
    }
    th {
      background: #f3f4f6;
      color: #374151;
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      padding: 10px;
      border-bottom: 2px solid #e5e7eb;
    }
    .totals-table {
      width: 300px;
      margin-left: auto;
      margin-bottom: 30px;
    }
    .totals-table td {
      padding: 6px 10px;
      font-size: 14px;
    }
    .grand-total {
      border-top: 2px solid #ea580c;
      font-size: 16px;
      font-weight: 800;
      color: #ea580c;
    }
    .print-actions {
      text-align: right;
      margin-bottom: 16px;
    }
    .print-btn {
      background: #ea580c;
      color: #fff;
      border: none;
      padding: 8px 16px;
      border-radius: 8px;
      font-weight: 700;
      font-size: 13px;
      cursor: pointer;
    }
    .footer {
      border-top: 1px dashed #d1d5db;
      padding-top: 15px;
      text-align: center;
      font-size: 12px;
      color: #6b7280;
    }
    @media print {
      body { padding: 0; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="print-actions no-print">
    <button class="print-btn" onclick="window.print()">Print / Save PDF</button>
  </div>
  <div class="header">
    <div>
      <h1 class="brand-title">SPORTIFY KASHMIR</h1>
      <div class="brand-subtitle">Handwara, Qalamabad, Kashmir 193221</div>
      <div class="brand-subtitle">sportifykashmir68@gmail.com | +91 96826 45127</div>
    </div>
    <div class="invoice-badge">
      <span class="badge">TAX INVOICE</span>
      <p style="margin: 8px 0 0 0; font-size: 13px;"><strong>Invoice #:</strong> ${escapeHtml(invoiceNumber)}</p>
      <p style="margin: 3px 0 0 0; font-size: 13px;"><strong>Order #:</strong> ${escapeHtml(orderNumber)}</p>
      <p style="margin: 3px 0 0 0; font-size: 13px; color: #6b7280;"><strong>Date:</strong> ${escapeHtml(orderDate)}</p>
    </div>
  </div>

  <div class="info-grid">
    <div class="info-block">
      <h4>Billed / Shipped To:</h4>
      <p><strong>${escapeHtml(customerName)}</strong></p>
      <p>${escapeHtml(customerAddress)}</p>
      <p>Phone: ${escapeHtml(customerPhone)}</p>
      ${customerEmail ? `<p>Email: ${escapeHtml(customerEmail)}</p>` : ""}
    </div>
    <div class="info-block">
      <h4>Order &amp; Payment Info:</h4>
      <p><strong>Order Ref:</strong> ${escapeHtml(order._id)}</p>
      ${order.trackingId ? `<p><strong>Tracking ID:</strong> ${escapeHtml(order.trackingId)}</p>` : ""}
      <p><strong>Payment Method:</strong> ${escapeHtml(paymentMethodLabel)}</p>
      <p><strong>Payment Status:</strong> ${escapeHtml(paymentStatusLabel)}</p>
      <p><strong>Order Status:</strong> ${escapeHtml(order.orderStatus ? order.orderStatus.toUpperCase().replace(/_/g, " ") : "CONFIRMED")}</p>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width: 40px; text-align: center;">#</th>
        <th style="text-align: left;">Item Description</th>
        <th style="width: 60px; text-align: center;">Qty</th>
        <th style="width: 100px; text-align: right;">Unit Price</th>
        <th style="width: 110px; text-align: right;">Total Amount</th>
      </tr>
    </thead>
    <tbody>
      ${itemsRows || `<tr><td colspan="5" style="padding: 15px; text-align: center; color: #9ca3af;">Standard Order Package</td></tr>`}
    </tbody>
  </table>

  <table class="totals-table">
    <tr>
      <td style="color: #6b7280;">Subtotal:</td>
      <td style="text-align: right; font-weight: 600;">₹${subtotal.toLocaleString("en-IN")}</td>
    </tr>
    ${
      discount > 0
        ? `<tr>
            <td style="color: #16a34a;">Discount${order.couponCode ? ` (${escapeHtml(order.couponCode)})` : ""}:</td>
            <td style="text-align: right; color: #16a34a; font-weight: 600;">-₹${discount.toLocaleString("en-IN")}</td>
          </tr>`
        : ""
    }
    <tr>
      <td style="color: #6b7280;">Shipping &amp; Handling:</td>
      <td style="text-align: right; color: ${shipping === 0 ? "#16a34a" : "#1f2937"}; font-weight: 600;">${shipping === 0 ? "FREE" : `₹${shipping.toLocaleString("en-IN")}`}</td>
    </tr>
    ${
      codFee > 0
        ? `<tr>
            <td style="color: #6b7280;">COD Handling Fee:</td>
            <td style="text-align: right; font-weight: 600;">₹${codFee.toLocaleString("en-IN")}</td>
          </tr>`
        : ""
    }
    ${
      tax > 0
        ? `<tr>
            <td style="color: #6b7280;">Tax:</td>
            <td style="text-align: right; font-weight: 600;">₹${tax.toLocaleString("en-IN")}</td>
          </tr>`
        : ""
    }
    <tr class="grand-total">
      <td>Grand Total:</td>
      <td style="text-align: right;">₹${grandTotal.toLocaleString("en-IN")}</td>
    </tr>
  </table>

  <div class="footer">
    <p>Thank you for shopping with <strong>Sportify Kashmir</strong>!</p>
    <p>7-Day Return &amp; Replacement Policy applies from delivery date. Support: <strong>sportifykashmir68@gmail.com</strong></p>
  </div>

  <script>
    window.onload = function() {
      window.print();
    };
  </script>
</body>
</html>
  `;

  const printWindow = window.open("", "_blank", "width=850,height=950");
  if (printWindow) {
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
    return "opened";
  }

  // Fallback if browser blocks popups: download the invoice HTML directly
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `Invoice-${orderNumber}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return "downloaded";
}
