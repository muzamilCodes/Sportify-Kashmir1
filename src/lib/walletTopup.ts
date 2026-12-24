type WalletTopupData = {
  walletBalance: number;
  walletTransactions: unknown[];
};

type RazorpayResponse = {
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  razorpay_signature?: string;
};

type RazorpayFailure = { error?: { description?: string; reason?: string } };

type RazorpayCheckout = {
  open: () => void;
  on: (event: "payment.failed", listener: (response: RazorpayFailure) => void) => void;
};

type RazorpayConstructor = new (options: Record<string, unknown>) => RazorpayCheckout;

function razorpayWindow() {
  return window as Window & { Razorpay?: RazorpayConstructor };
}

type WalletTopupOptions = {
  apiUrl: string;
  token: string;
  amount: number;
  customer?: { name?: string; email?: string; contact?: string };
  onSuccess: (data: WalletTopupData, message: string) => void | Promise<void>;
};

let razorpayScriptPromise: Promise<boolean> | null = null;

function loadRazorpayCheckout(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (razorpayWindow().Razorpay) return Promise.resolve(true);
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise((resolve) => {
    const existing = document.getElementById("razorpay-checkout-js") as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(razorpayWindow().Razorpay)), { once: true });
      existing.addEventListener("error", () => resolve(false), { once: true });
      window.setTimeout(() => resolve(Boolean(razorpayWindow().Razorpay)), 2500);
      return;
    }

    const script = document.createElement("script");
    script.id = "razorpay-checkout-js";
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(Boolean(razorpayWindow().Razorpay));
    script.onerror = () => {
      razorpayScriptPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return razorpayScriptPromise;
}

/** Opens Razorpay and credits the wallet only after server-side signature verification. */
export async function startWalletTopup({ apiUrl, token, amount, customer, onSuccess }: WalletTopupOptions) {
  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount) || numericAmount < 100 || numericAmount > 10000) {
    throw new Error("Enter a wallet top-up amount between ₹100 and ₹10,000.");
  }
  if (!(await loadRazorpayCheckout())) {
    throw new Error("Could not load Razorpay Checkout. Check your internet connection or ad blocker.");
  }
  const Razorpay = razorpayWindow().Razorpay;
  if (!Razorpay) throw new Error("Could not load Razorpay Checkout. Check your internet connection or ad blocker.");

  const orderResponse = await fetch(`${apiUrl}/api/payment/wallet/create-topup-order`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ amount }),
  });
  const orderResult = await orderResponse.json();
  if (!orderResponse.ok || !orderResult.success) {
    throw new Error(orderResult.message || "Could not start wallet payment");
  }

  const order = orderResult.data;
  if (!order.keyId || String(order.keyId).startsWith("your_")) {
    throw new Error("Razorpay payment key is not configured on the server yet.");
  }

  return new Promise<{ cancelled: boolean }>((resolve, reject) => {
    let settled = false;
    const finish = (result: { cancelled: boolean }) => {
      if (!settled) {
        settled = true;
        resolve(result);
      }
    };
    const checkout = new Razorpay({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency || "INR",
      name: "Sportify Kashmir",
      description: `Add ₹${Number(amount).toLocaleString("en-IN")} to Sportify Pay`,
      order_id: order.orderId,
      prefill: customer,
      notes: { purpose: "sportify_wallet_topup" },
      theme: { color: "#059669" },
      retry: { enabled: true, max_count: 3 },
      handler: async (response: RazorpayResponse) => {
        try {
          const verifyResponse = await fetch(`${apiUrl}/api/payment/wallet/verify-topup`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body: JSON.stringify(response),
          });
          const verifyResult = await verifyResponse.json();
          if (!verifyResponse.ok || !verifyResult.success) {
            throw new Error(verifyResult.message || "Wallet payment verification failed");
          }
          await onSuccess(verifyResult.data, verifyResult.message);
          finish({ cancelled: false });
        } catch (error) {
          reject(error);
        }
      },
      modal: {
        ondismiss: () => finish({ cancelled: true }),
        escape: true,
        confirm_close: true,
      },
    });
    checkout.on("payment.failed", (response: RazorpayFailure) => {
      reject(new Error(response?.error?.description || response?.error?.reason || "Payment failed. Please try again."));
    });
    checkout.open();
  });
}
