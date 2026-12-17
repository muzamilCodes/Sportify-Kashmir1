"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  Truck,
  Shield,
  RotateCcw,
  ArrowLeft,
  Loader2,
  IndianRupee,
  Gift,
  CheckCircle,
} from "lucide-react";
import toast from "react-hot-toast";
import ProductImage from "@/components/ProductImage";
import PriceDisplay from "@/components/shared/PriceDisplay";
import { STORE_CONFIG, calculateProductPricing, getSavedLocation } from "@/lib/storeConfig";
import { computeCheckoutShipping, getSavedSpinCoupon, saveSpinCoupon } from "@/lib/spinWheelConfig";

interface CartItem {
  productId: {
    _id: string;
    name: string;
    price: number;
    discount?: number;
    stock?: number;
    isAvailable?: boolean;
    isArchived?: boolean;
    productImgUrls?: string[];
    images?: string[];
    image?: string;
  };
  quantity: number;
  price: number;
  color?: string;
  size?: string;
  customName?: string;
  customizationFee?: number;
}

export default function CartPage() {
  const router = useRouter();
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Coupon state
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountAmount: number;
    discountPercent?: number;
    discountType: string;
    freeShipping?: boolean;
  } | null>(null);
  const [freeShippingThreshold, setFreeShippingThreshold] = useState(999);
  const [validatingCoupon, setValidatingCoupon] = useState(false);

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  const validateAndApplyCode = async (rawCode: string, orderSubtotal: number, silent = false) => {
    const clean = rawCode.trim().toUpperCase();
    if (!clean || orderSubtotal <= 0) return false;
    setValidatingCoupon(true);
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_URL}/coupon/validate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        body: JSON.stringify({ code: clean, orderAmount: orderSubtotal }),
      });
      const result = await res.json();
      if (result.success && result.data) {
        setAppliedCoupon({
          code: result.data.code,
          discountAmount: Number(result.data.discountAmount || 0),
          discountPercent: result.data.discountValue,
          discountType: result.data.discountType,
          freeShipping: Boolean(result.data.freeShipping || result.data.discountType === "Free Shipping"),
        });
        try {
          sessionStorage.setItem("sportify_checkout_coupon", result.data.code);
        } catch {}
        if (!silent) toast.success(result.message || "Coupon applied!");
        return true;
      } else {
        // Clear stale/already-redeemed spin or persisted coupon so it cannot reappear
        const savedSpin = getSavedSpinCoupon();
        const persisted = typeof window !== "undefined" ? sessionStorage.getItem("sportify_checkout_coupon") : "";
        if (savedSpin?.code === clean) saveSpinCoupon(null);
        if (persisted === clean) {
          try {
            sessionStorage.removeItem("sportify_checkout_coupon");
          } catch {}
        }
        if (appliedCoupon?.code === clean) setAppliedCoupon(null);
        if (!silent) toast.error(result.message || "Invalid or expired coupon code");
        return false;
      }
    } catch {
      if (!silent) toast.error("Failed to validate coupon");
      return false;
    } finally {
      setValidatingCoupon(false);
    }
  };

  useEffect(() => {
    fetchCart();

    fetch(`${API_URL}/admin/public/settings`)
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => {
        if (s?.success && s?.data?.freeShippingThreshold !== undefined) {
          setFreeShippingThreshold(Number(s.data.freeShippingThreshold || 999));
        }
      })
      .catch(() => {});

    try {
      const persistedCode = sessionStorage.getItem("sportify_checkout_coupon");
      const savedSpin = getSavedSpinCoupon();
      if (persistedCode) {
        setCouponCode(persistedCode);
      } else if (savedSpin?.code) {
        setCouponCode(savedSpin.code);
      }
    } catch {
      const savedSpin = getSavedSpinCoupon();
      if (savedSpin?.code) setCouponCode(savedSpin.code);
    }

    const onSpinWon = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (detail?.code) {
        setCouponCode(detail.code);
      }
    };
    window.addEventListener("sportify:spin-won", onSpinWon);
    return () => window.removeEventListener("sportify:spin-won", onSpinWon);
  }, []);

  const getItemPrice = (item: CartItem) => {
    if (!item || !item.productId) return 0;
    const { finalPrice } = calculateProductPricing(item.productId.price ?? item.price, item.productId.discount);
    const fee = Number(item.customizationFee || 0);
    return finalPrice + fee;
  };

  const fetchCart = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      const guestCartId = localStorage.getItem("cartId");

      let rawProducts: any[] = [];

      if (token) {
        const response = await fetch(`${API_URL}/cart/getCart`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const result = await response.json();
        if (result.success && result.data) {
          rawProducts = result.data.products || [];
        }
      } else if (guestCartId) {
        const response = await fetch(`${API_URL}/cart/getGuestCart/${guestCartId}`);
        const result = await response.json();
        if (result.success && result.data) {
          rawProducts = result.data.products || [];
        }
      }

      if (rawProducts.length === 0) {
        setCartItems([]);
        return;
      }

      // Check if any product is unpopulated or missing stock/productImgUrls
      const needsPopulation = rawProducts.some((p: any) => {
        const prod = p.productId && typeof p.productId === "object" ? p.productId : p;
        return (
          typeof p.productId === "string" ||
          !prod ||
          !prod.name ||
          prod.stock === undefined ||
          (!prod.productImgUrls && !prod.images) ||
          (Array.isArray(prod.productImgUrls) && prod.productImgUrls.length === 0 && (!prod.images || prod.images.length === 0))
        );
      });

      if (needsPopulation) {
        try {
          const prodRes = await fetch(`${API_URL}/product/getAll`);
          const prodData = await prodRes.json();
          const allProds = Array.isArray(prodData?.data)
            ? prodData.data
            : prodData?.data?.items || [];
          const prodMap = new Map(allProds.map((pr: any) => [String(pr._id), pr]));

          rawProducts = rawProducts.map((p: any) => {
            const prodId =
              typeof p.productId === "string"
                ? p.productId
                : p.productId?._id
                ? String(p.productId._id)
                : "";
            if (prodId && prodMap.has(prodId)) {
              return { ...p, productId: prodMap.get(prodId) };
            }
            return p;
          });
        } catch (e) {
          console.error("Failed to populate products:", e);
        }
      }

      setCartItems(
        rawProducts.filter(
          (p: any) => p && p.productId && typeof p.productId === "object" && Boolean(p.productId._id)
        )
      );
    } catch (error) {
      console.error("Error fetching cart:", error);
      toast.error("Failed to load cart");
    } finally {
      setLoading(false);
    }
  };

  const updateQuantity = async (productId: string, newQuantity: number) => {
    if (newQuantity < 1) return;

    setUpdatingId(productId);
    try {
      const token = localStorage.getItem("token");
      const cartId = localStorage.getItem("cartId");
      const response = await fetch(`${API_URL}/cart/updateQuantity/${productId}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ quantity: newQuantity, ...(!token && cartId ? { cartId } : {}) }),
      });

      const result = await response.json();
      if (result.success) {
        fetchCart();
        toast.success("Quantity updated");
        window.dispatchEvent(new Event("cartUpdated"));
      } else {
        toast.error(result.message || "Failed to update quantity");
      }
    } catch {
      toast.error("Failed to update quantity");
    } finally {
      setUpdatingId(null);
    }
  };

  const removeItem = async (productId: string) => {
    setDeletingId(productId);
    try {
      const token = localStorage.getItem("token");
      const cartId = localStorage.getItem("cartId");
      const query = !token && cartId ? `?cartId=${encodeURIComponent(cartId)}` : "";
      const response = await fetch(`${API_URL}/cart/removeFromCart/${productId}${query}`, {
        method: "GET",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      const result = await response.json();
      if (result.success) {
        fetchCart();
        toast.success("Item removed from cart");
        window.dispatchEvent(new Event("cartUpdated"));
      } else {
        toast.error(result.message || "Failed to remove item");
      }
    } catch {
      toast.error("Failed to remove item");
    } finally {
      setDeletingId(null);
    }
  };

  const getSubtotal = () => {
    return cartItems.reduce((total, item) => {
      const price = getItemPrice(item);
      return total + price * item.quantity;
    }, 0);
  };

  const applyCoupon = async () => {
    if (!couponCode.trim()) {
      toast.error("Please enter a coupon code");
      return;
    }

    const currentSub = getSubtotal();
    if (currentSub <= 0) {
      toast.error("Your cart is empty");
      return;
    }

    await validateAndApplyCode(couponCode, currentSub, false);
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    try {
      sessionStorage.removeItem("sportify_checkout_coupon");
    } catch {}
    toast.success("Coupon removed");
  };

  const subtotal = getSubtotal();

  // Automatically validate & apply persisted cart/spin coupon when cart has eligible items
  useEffect(() => {
    let persisted = "";
    try {
      persisted = sessionStorage.getItem("sportify_checkout_coupon") || "";
    } catch {}
    const savedSpin = getSavedSpinCoupon();
    const targetCode = persisted || savedSpin?.code || "";
    if (!targetCode || subtotal <= 0 || appliedCoupon?.code === targetCode) return;
    if (!persisted && savedSpin && savedSpin.minOrderValue > 0 && subtotal < savedSpin.minOrderValue) return;
    void validateAndApplyCode(targetCode, subtotal, true);
  }, [subtotal]);

  const savedLoc = typeof window !== "undefined" ? getSavedLocation() : null;
  const discountAmount = appliedCoupon ? appliedCoupon.discountAmount : 0;
  const shipping = computeCheckoutShipping(
    subtotal,
    savedLoc?.pincode,
    Boolean(appliedCoupon?.freeShipping),
    freeShippingThreshold
  );
  const total = Math.max(0, subtotal - discountAmount + shipping);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-12 h-12 animate-spin text-orange-500" />
      </div>
    );
  }

  if (cartItems.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="container mx-auto px-4 py-12">
          <div className="max-w-md mx-auto text-center">
            <div className="w-32 h-32 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <ShoppingCart className="w-16 h-16 text-gray-400" />
            </div>
            <h2 className="text-2xl font-bold text-gray-800 mb-2">Your Cart is Empty</h2>
            <p className="text-gray-600 mb-6">Looks like you haven't added any items to your cart yet.</p>
            <Link
              href="/products"
              className="inline-flex items-center justify-center px-6 py-3 bg-orange-500 hover:bg-orange-600 text-white font-medium rounded-xl transition shadow-lg shadow-orange-500/25"
            >
              Start Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="sk-page-shell">
      {/* Header */}
      <div className="bg-white/90 dark:bg-zinc-900/90 border-b border-zinc-200 dark:border-zinc-800 sticky top-0 z-10 backdrop-blur-md">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300 hover:text-orange-500 transition">
              <ArrowLeft className="w-5 h-5" />
              <span className="hidden sm:inline">Continue Shopping</span>
            </Link>
            <h1 className="font-display text-xl font-bold text-zinc-900 dark:text-white">Shopping Cart ({cartItems.length})</h1>
            <div className="w-20"></div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Cart Items */}
          <div className="lg:col-span-2 space-y-4">
            {cartItems.map((item, idx) => {
              const product = item?.productId && typeof item.productId === "object" ? item.productId : (item as any);
              const discountedPrice = getItemPrice(item);
              const originalPrice = product?.price || item?.price || 0;
              const hasDiscount = Boolean(product?.discount && product.discount > 0);
              const prodId = product?._id || (item as any)?._id || idx;
              const prodName = product?.name || "Product";

              return (
                <div
                  key={prodId}
                  className="bg-white dark:bg-zinc-900 rounded-2xl p-4 sm:p-6 shadow-sm border border-zinc-100 dark:border-zinc-800 hover:shadow-md hover:border-orange-300/50 transition"
                >
                  <div className="flex gap-4 sm:gap-6">
                    {/* Product Image */}
                    <div className="relative w-24 h-24 sm:w-32 sm:h-32 bg-gray-50 dark:bg-gray-800/80 rounded-xl overflow-hidden flex-shrink-0 flex items-center justify-center border border-gray-100 dark:border-gray-700">
                      <ProductImage
                        product={product || item}
                        alt={prodName}
                        sizes="(max-width: 640px) 96px, 128px"
                        className="object-contain p-2 transition-transform duration-200 hover:scale-105"
                      />
                    </div>

                    {/* Product Details */}
                    <div className="flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex justify-between items-start">
                          <Link href={`/product/${product?._id || ""}`}>
                            <h3 className="font-semibold text-gray-800 hover:text-orange-500 transition line-clamp-2 text-base sm:text-lg">
                              {prodName}
                            </h3>
                          </Link>
                          <button
                            onClick={() => removeItem(product._id)}
                            disabled={deletingId === product._id}
                            className="text-gray-400 hover:text-red-500 transition p-1"
                          >
                            {deletingId === product._id ? (
                              <Loader2 className="w-5 h-5 animate-spin text-red-500" />
                            ) : (
                              <Trash2 className="w-5 h-5" />
                            )}
                          </button>
                        </div>

                        {/* Price & Customization Add-On */}
                        <div className="mt-2">
                          <PriceDisplay
                            price={originalPrice}
                            discount={product?.discount}
                            size="md"
                            showBadge
                          />
                          {(item.customizationFee || 0) > 0 && (
                            <span className="mt-1 inline-block text-[11px] font-bold bg-[#F5E9D3] text-[#0F172A] px-2 py-0.5 rounded-full">
                              Includes +₹{item.customizationFee} Custom Name{item.customName ? `: ${item.customName}` : ""}
                            </span>
                          )}
                        </div>
                        {(product?.isArchived || product?.isAvailable === false) ? (
                          <p className="mt-1.5 text-xs font-semibold text-red-600">
                            Currently unavailable — please remove this item
                          </p>
                        ) : typeof product?.stock === "number" && product.stock <= 0 ? (
                          <p className="mt-1.5 text-xs font-semibold text-red-600">
                            Out of stock — please remove this item
                          </p>
                        ) : typeof product?.stock === "number" && item.quantity > product.stock ? (
                          <p className="mt-1.5 text-xs font-semibold text-amber-600">
                            Only {product.stock} left in stock (reduce quantity to proceed)
                          </p>
                        ) : null}
                      </div>

                      {/* Quantity Controls */}
                      <div className="flex items-center justify-between mt-4">
                        <div className="flex items-center border border-gray-200 rounded-xl bg-gray-50">
                          <button
                            onClick={() => updateQuantity(product._id, item.quantity - 1)}
                            disabled={item.quantity <= 1 || updatingId === product._id}
                            className="p-2 hover:text-orange-500 disabled:opacity-30 transition"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="w-10 text-center font-medium text-gray-800">
                            {updatingId === product._id ? (
                              <Loader2 className="w-4 h-4 animate-spin mx-auto text-orange-500" />
                            ) : (
                              item.quantity
                            )}
                          </span>
                          <button
                            onClick={() => updateQuantity(product._id, item.quantity + 1)}
                            disabled={
                              updatingId === product._id ||
                              (typeof product?.stock === "number" && item.quantity >= product.stock)
                            }
                            className="p-2 hover:text-orange-500 disabled:opacity-30 transition"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="text-right">
                          <span className="text-xs text-gray-500">Subtotal</span>
                          <p className="font-bold text-gray-900">
                            ₹{(discountedPrice * item.quantity).toLocaleString("en-IN")}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Order Summary */}
          <div className="lg:col-span-1">
            <div className="bg-white dark:bg-zinc-900 rounded-2xl p-6 shadow-sm border border-zinc-100 dark:border-zinc-800 sticky top-24">
              <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white mb-4">Order Summary</h2>

              {/* Coupon Code Section */}
              <div className="my-4 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-bold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                    <Gift className="w-3.5 h-3.5 text-orange-500" />
                    <span>Promo / Spin Coupon Code</span>
                  </span>
                  {appliedCoupon && (
                    <span className="text-[10px] bg-green-100 dark:bg-green-950/60 text-green-700 dark:text-green-400 font-bold px-2 py-0.5 rounded-full">
                      {appliedCoupon.code} Applied
                    </span>
                  )}
                </div>

                {appliedCoupon ? (
                  <div className="flex items-center justify-between p-2.5 bg-green-50 dark:bg-green-950/40 border border-green-200 dark:border-green-800/60 rounded-xl text-xs">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400 shrink-0" />
                      <div>
                        <span className="font-mono font-bold text-green-800 dark:text-green-300">
                          {appliedCoupon.code}
                        </span>
                        <span className="text-zinc-500 text-[11px] block">
                          {appliedCoupon.freeShipping
                            ? "Free Shipping unlocked on this order"
                            : `Saved ₹${appliedCoupon.discountAmount.toFixed(2)} on this order`}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={removeCoupon}
                      className="text-red-500 hover:text-red-700 text-xs font-bold px-2 py-1 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => setCouponCode("FIRST10")}
                      className="w-full text-left px-3 py-1.5 rounded-lg bg-[#F5E9D3]/80 text-[#0F172A] text-[11px] font-bold hover:bg-[#F5E9D3] transition cursor-pointer"
                    >
                      New Customer? Tap to autofill <span className="text-[#F97316]">FIRST10</span> (10% OFF ₹999+)
                    </button>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Enter Coupon (e.g. FIRST10)"
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                        className="flex-1 min-h-[44px] px-3 py-2 text-base sm:text-xs border border-zinc-200 dark:border-zinc-700 rounded-xl uppercase font-mono tracking-wider bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white focus:outline-none focus:border-orange-500"
                      />
                      <button
                        type="button"
                        onClick={applyCoupon}
                        disabled={validatingCoupon || !couponCode.trim()}
                        className="min-h-[44px] px-4 py-2 bg-[#F97316] hover:bg-orange-600 disabled:opacity-50 text-[#0F172A] text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-1 shrink-0"
                      >
                        {validatingCoupon ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Apply"}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-3 pb-4 border-b border-zinc-100 dark:border-zinc-800">
                <div className="flex justify-between text-zinc-600 dark:text-zinc-300">
                  <span>Price ({cartItems.length} items)</span>
                  <span>₹{subtotal.toLocaleString("en-IN")}</span>
                </div>
                {appliedCoupon && (appliedCoupon.discountAmount > 0 || appliedCoupon.freeShipping) && (
                  <div className="flex justify-between text-green-600 font-bold text-sm">
                    <span>Coupon ({appliedCoupon.code})</span>
                    <span>
                      {appliedCoupon.freeShipping
                        ? "Free Delivery"
                        : `-₹${appliedCoupon.discountAmount.toFixed(2)}`}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-zinc-600 dark:text-zinc-300">
                  <span>Delivery Charges</span>
                  {shipping === 0 ? (
                    <span className="text-emerald-600 font-medium">FREE</span>
                  ) : (
                    <span>₹{shipping}</span>
                  )}
                </div>
              </div>

              <div className="py-4 border-b border-zinc-100 dark:border-zinc-800">
                <div className="flex justify-between text-lg font-bold text-zinc-900 dark:text-white">
                  <span>Total Amount</span>
                  <span className="text-orange-600 font-extrabold">₹{total.toLocaleString("en-IN")}</span>
                </div>
                <p className="text-xs text-zinc-500 mt-1">Inclusive of all taxes • {STORE_CONFIG.shippingPromiseShort}</p>
              </div>

              <Link href="/checkout">
                <button className="w-full mt-6 sk-btn-primary font-bold py-3.5 px-6 rounded-xl flex items-center justify-center gap-2 cursor-pointer">
                  <span>Proceed to Checkout</span>
                </button>
              </Link>

              {/* Benefits */}
              <div className="mt-6 pt-4 border-t border-zinc-100 dark:border-zinc-800 space-y-2">
                <div className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-300">
                  <Truck className="w-4 h-4 text-emerald-600" />
                  <span>Free delivery on orders above ₹999</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-300">
                  <Shield className="w-4 h-4 text-orange-500" />
                  <span>Secure payment</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-300">
                  <RotateCcw className="w-4 h-4 text-red-500" />
                  <span>{STORE_CONFIG.returnPolicySummary}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
