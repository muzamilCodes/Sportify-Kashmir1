"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import ProductImage from "@/components/ProductImage";
import { cachedJson } from "@/lib/clientCache";
import {
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  Truck,
  Shield,
  RotateCcw,
  CreditCard,
  Wallet,
  IndianRupee,
  MapPin,
  Phone,
  Mail,
  User,
  Building,
  CheckCircle,
  AlertCircle,
  Loader2,
  ArrowLeft,
  Home,
  Briefcase,
  PlusCircle,
  X,
  Edit,
  Gift,
  Landmark,
  QrCode,
  RefreshCw,
} from "lucide-react";
import toast from "react-hot-toast";
import { STORE_CONFIG, calculateProductPricing, saveLocationSelection } from "@/lib/storeConfig";
import { computeCheckoutShipping, getSavedSpinCoupon, saveSpinCoupon } from "@/lib/spinWheelConfig";
import { startWalletTopup } from "@/lib/walletTopup";

declare global {
  interface Window {
    Razorpay: any;
  }
}

interface CartItem {
  productId: {
    _id: string;
    name: string;
    price: number;
    discount?: number;
    memberDiscountPercent?: number;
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
}

interface Address {
  _id: string;
  firstName: string;
  lastName: string;
  street: string;
  city: string;
  state: string;
  pincode: string;
  mobile: string;
  email?: string;
  isDefault?: boolean;
  landmark?: string;
  addressType?: string;
}

export default function CheckoutPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [totalAmount, setTotalAmount] = useState(0);
  const [subtotal, setSubtotal] = useState(0);
  const [selectedAddress, setSelectedAddress] = useState<Address | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [isRazorpayLoaded, setIsRazorpayLoaded] = useState(false);
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"cod" | "razorpay" | "wallet">("razorpay");
  const [codFee, setCodFee] = useState<number>(0);
  const [freeShippingThreshold, setFreeShippingThreshold] = useState<number>(999);
  const [membershipInfo, setMembershipInfo] = useState<{
    isActive: boolean;
    planName?: string;
    freeDeliveryEnabled: boolean;
    freeDeliveryMinOrder: number;
    memberDiscountEnabled: boolean;
  } | null>(null);
  const [memberDiscountTotal, setMemberDiscountTotal] = useState<number>(0);
  const [deliveryDate, setDeliveryDate] = useState("");
  const [updatingQuantity, setUpdatingQuantity] = useState<string | null>(null);
  const [deletingItem, setDeletingItem] = useState<string | null>(null);

  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [locationError, setLocationError] = useState("");

  // Coupon state
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountAmount: number;
    discountPercent?: number;
    discountType: string;
    freeShipping?: boolean;
  } | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);

  // Temporary Saved Payment & Account Details checkout mode (auto-disables when Razorpay keys are active)
  const [razorpayConfigured, setRazorpayConfigured] = useState<boolean | null>(null);
  const [tempSavedCheckoutEnabled, setTempSavedCheckoutEnabled] = useState(false);
  const [loadingSavedMethods, setLoadingSavedMethods] = useState(false);
  const [savedCards, setSavedCards] = useState<
    Array<{ _id: string; cardHolder: string; cardNumber: string; expiryDate: string; cardType?: string; bankName?: string }>
  >([]);
  const [savedUpi, setSavedUpi] = useState<
    Array<{ _id: string; vpa: string; name?: string; provider?: string }>
  >([]);
  const [savedBankAccounts, setSavedBankAccounts] = useState<
    Array<{ _id: string; accountHolder: string; accountNumber: string; ifscCode: string; bankName: string }>
  >([]);
  const [walletBalance, setWalletBalance] = useState<number>(0);
  const [walletTopupAmount, setWalletTopupAmount] = useState<string>("");
  const [isToppingUpWallet, setIsToppingUpWallet] = useState(false);
  const [selectedSavedType, setSelectedSavedType] = useState<"card" | "upi" | "bank" | "wallet">("card");
  const [selectedSavedId, setSelectedSavedId] = useState<string>("");
  const [showQuickAddForm, setShowQuickAddForm] = useState<"card" | "upi" | "bank" | null>(null);
  const [quickSavingMethod, setQuickSavingMethod] = useState(false);
  const [quickCardForm, setQuickCardForm] = useState({
    cardHolder: "",
    cardNumber: "",
    expiryDate: "",
    cardType: "Debit Card",
    bankName: "Jammu & Kashmir Bank",
  });
  const [quickUpiForm, setQuickUpiForm] = useState({
    vpa: "",
    name: "Primary UPI",
    provider: "Google Pay",
  });
  const [quickBankForm, setQuickBankForm] = useState({
    accountHolder: "",
    bankName: "Jammu & Kashmir Bank",
    accountNumber: "",
    ifscCode: "",
    branchName: "Kashmir Branch",
  });

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  const [addressForm, setAddressForm] = useState({
    firstName: "",
    lastName: "",
    street: "",
    city: "",
    state: "",
    pincode: "",
    mobile: "",
    email: "",
    landmark: "",
    addressType: "home",
    isDefault: false,
  });

  const ensureRazorpayScript = (): Promise<boolean> => {
    if (typeof window === "undefined") return Promise.resolve(false);
    if (window.Razorpay) {
      setIsRazorpayLoaded(true);
      return Promise.resolve(true);
    }

    return new Promise((resolve) => {
      const existing = document.getElementById("razorpay-checkout-js") as HTMLScriptElement | null;
      if (existing) {
        existing.addEventListener("load", () => {
          setIsRazorpayLoaded(true);
          resolve(Boolean(window.Razorpay));
        }, { once: true });
        existing.addEventListener("error", () => resolve(false), { once: true });
        // Also poll briefly in case script already loaded before listener attached
        setTimeout(() => resolve(Boolean(window.Razorpay)), 2500);
        return;
      }

      const script = document.createElement("script");
      script.id = "razorpay-checkout-js";
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.onload = () => {
        setIsRazorpayLoaded(true);
        resolve(Boolean(window.Razorpay));
      };
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  useEffect(() => {
    void ensureRazorpayScript();

    const date = new Date();
    date.setDate(date.getDate() + 3);
    setDeliveryDate(date.toLocaleDateString("en-IN", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    }));
  }, []);
    // Helper to gracefully clear expired/invalid tokens instead of showing raw auth errors
  const handleSessionExpired = (customMsg?: string) => {
    try {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.dispatchEvent(new Event("authUpdated"));
    } catch {}
    toast.error(customMsg || "Session expired. Please sign in again to place your order.", {
      id: "checkout-auth-expired",
    });
    router.push("/login");
  };

  const fetchCart = async () => {
    try {
      const token = localStorage.getItem("token");
      const guestCartId = localStorage.getItem("cartId");

      let rawProducts: any[] = [];

      if (token) {
        const res = await fetch(`${API_URL}/cart/getCart`, {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
          },
          cache: "no-store",
        });

        if (res.status === 401) {
          handleSessionExpired();
          return;
        }

        const data = await res.json();

        if (data.success && data.data) {
          if (data.data.products && Array.isArray(data.data.products)) {
            rawProducts = data.data.products;
          } else if (data.data.cart && data.data.cart.products) {
            rawProducts = data.data.cart.products;
          } else if (data.data.items) {
            rawProducts = data.data.items;
          }
        }
      } else if (guestCartId) {
        const res = await fetch(`${API_URL}/cart/getGuestCart/${guestCartId}`, {
          cache: "no-store",
        });

        const data = await res.json();

        if (data.success && data.data) {
          if (data.data.products && Array.isArray(data.data.products)) {
            rawProducts = data.data.products;
          } else if (data.data.cart && data.data.cart.products) {
            rawProducts = data.data.cart.products;
          } else if (data.data.items) {
            rawProducts = data.data.items;
          }
        }
      } else {
        router.push("/login");
        return;
      }

      let validProducts = rawProducts.filter((p: any) => {
        if (!p || !p.productId) return false;
        if (typeof p.productId === "string") return p.productId.length > 0;
        return typeof p.productId === "object" && Boolean(p.productId._id);
      });

      // Check if any product is unpopulated or missing stock/image fields
      const needsPopulation = validProducts.some((p: any) => {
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
          const prodData = await cachedJson<any>(`${API_URL}/product/getAll`);
          const allProds = Array.isArray(prodData?.data)
            ? prodData.data
            : prodData?.data?.items || [];
          const prodMap = new Map(allProds.map((pr: any) => [String(pr._id), pr]));

          validProducts = validProducts.map((p: any) => {
            const prodId =
              typeof p.productId === "string"
                ? p.productId
                : p.productId?._id
                ? String(p.productId._id)
                : p._id
                ? String(p._id)
                : "";
            if (prodId && prodMap.has(prodId)) {
              return { ...p, productId: prodMap.get(prodId) };
            }
            return p;
          });
        } catch (e) {
          console.error("Failed to populate products in checkout:", e);
        }
      }

      setCartItems(validProducts);
      calculateTotals(validProducts);

    } catch (err) {
      console.error("Cart fetch error:", err);
      setCartItems([]);
      calculateTotals([]);
    }
  };

  const fetchPaymentConfigAndSavedMethods = async () => {
    try {
      const [cfgRes, settingsRes] = await Promise.all([
        fetch(`${API_URL}/api/payment/config`, { cache: "no-store" }),
        fetch(`${API_URL}/admin/public/settings`, { cache: "no-store" }).catch(() => null),
      ]);
      if (settingsRes && settingsRes.ok) {
        const sJson = await settingsRes.json().catch(() => null);
        if (sJson?.success && sJson.data) {
          setCodFee(Math.max(0, Number(sJson.data.codFee || 0)));
          if (sJson.data.freeShippingThreshold !== undefined) {
            setFreeShippingThreshold(Number(sJson.data.freeShippingThreshold || 999));
          }
        }
      }
      if (!cfgRes.ok) return;
      const cfgJson = await cfgRes.json();
      const isRzpReady = Boolean(cfgJson?.data?.razorpayConfigured);
      const useTempMode = Boolean(cfgJson?.data?.tempSavedCheckoutEnabled);
      setRazorpayConfigured(isRzpReady);
      setTempSavedCheckoutEnabled(useTempMode);

      if (!isRzpReady && !useTempMode) {
        setPaymentMethod((prev) => (prev === "razorpay" ? "cod" : prev));
      }

      const token = localStorage.getItem("token");
      if (!token) return;

      // Always fetch wallet balance (works in both live and temp modes);
      // saved cards/UPI/banks are only used in temporary express mode.
      setLoadingSavedMethods(true);
      const [res, memRes] = await Promise.all([
        fetch(`${API_URL}/user/payment-methods`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        }),
        fetch(`${API_URL}/membership/me`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        }).catch(() => null),
      ]);
      if (memRes && memRes.ok) {
        const memJson = await memRes.json().catch(() => null);
        if (memJson?.success && memJson.data) {
          setMembershipInfo({
            isActive: Boolean(memJson.data.isActive),
            planName: memJson.data.planName,
            freeDeliveryEnabled: Boolean(memJson.data.rules?.freeDeliveryEnabled),
            freeDeliveryMinOrder: Number(memJson.data.rules?.freeDeliveryMinOrder || 0),
            memberDiscountEnabled: Boolean(memJson.data.rules?.memberDiscountEnabled),
          });
        }
      }
      const json = await res.json();
      if (json?.success && json.data) {
        const bal = typeof json.data.walletBalance === "number" ? json.data.walletBalance : 0;
        setWalletBalance(bal);

        if (useTempMode) {
          const cards = json.data.savedCards || [];
          const upis = json.data.savedUpi || [];
          const banks = json.data.savedBankAccounts || [];
          setSavedCards(cards);
          setSavedUpi(upis);
          setSavedBankAccounts(banks);

          if (cards.length > 0) {
            setSelectedSavedType("card");
            setSelectedSavedId(cards[0]._id);
          } else if (upis.length > 0) {
            setSelectedSavedType("upi");
            setSelectedSavedId(upis[0]._id);
          } else if (banks.length > 0) {
            setSelectedSavedType("bank");
            setSelectedSavedId(banks[0]._id);
          } else if (bal > 0) {
            setSelectedSavedType("wallet");
            setSelectedSavedId("wallet");
          }
        }
      }
    } catch (err) {
      console.error("Failed to fetch payment config/methods:", err);
    } finally {
      setLoadingSavedMethods(false);
    }
  };

  // ✅ Add event listener for cart updates
  useEffect(() => {
    router.prefetch("/order-success");
    void Promise.all([
      fetchCart(),
      fetchAddresses(),
      fetchPaymentConfigAndSavedMethods(),
    ]);

    const handleCartUpdate = () => {
      fetchCart();
    };

    window.addEventListener("cartUpdated", handleCartUpdate);
    window.addEventListener("focus", handleCartUpdate);

    return () => {
      window.removeEventListener("cartUpdated", handleCartUpdate);
      window.removeEventListener("focus", handleCartUpdate);
    };
  }, []);

  // Pre-fill and auto-apply spin wheel coupon if active & eligible
  useEffect(() => {
    const savedSpin = getSavedSpinCoupon();
    if (savedSpin?.code) {
      setCouponCode(savedSpin.code);
    }
    const onSpinWon = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (detail?.code) setCouponCode(detail.code);
    };
    window.addEventListener("sportify:spin-won", onSpinWon);
    return () => window.removeEventListener("sportify:spin-won", onSpinWon);
  }, []);

  // Auto-apply persisted checkout coupon or won Spin Wheel coupon
  useEffect(() => {
    let persisted = "";
    try {
      persisted = sessionStorage.getItem("sportify_checkout_coupon") || "";
    } catch {}
    const savedSpin = getSavedSpinCoupon();
    const targetCode = persisted || savedSpin?.code || "";
    if (!targetCode || subtotal <= 0 || appliedCoupon?.code === targetCode) return;
    if (!persisted && savedSpin && savedSpin.minOrderValue > 0 && subtotal < savedSpin.minOrderValue) return;
    setCouponCode(targetCode);
    void validateCouponCode(targetCode, subtotal, true);
  }, [subtotal]);

  const calculateTotals = (items: CartItem[], memOverride?: typeof membershipInfo) => {
    const activeMem = memOverride !== undefined ? memOverride : membershipInfo;
    let sub = 0;
    let memSavings = 0;
    items.forEach((item) => {
      const product = item.productId && typeof item.productId === "object" ? item.productId : (item as any);
      const { finalPrice } = calculateProductPricing(product.price, product.discount);
      const memPct =
        activeMem?.isActive && activeMem.memberDiscountEnabled
          ? Math.max(0, Math.min(90, Number(product.memberDiscountPercent || 0)))
          : 0;
      const unitMemOff = memPct > 0 ? Math.round(((finalPrice * memPct) / 100) * 100) / 100 : 0;
      const unitNet = Math.max(0, Math.round((finalPrice - unitMemOff) * 100) / 100);
      const fee = Number((item as any).customizationFee || 0);
      memSavings += unitMemOff * item.quantity;
      sub += (unitNet + fee) * item.quantity;
    });
    setMemberDiscountTotal(Math.round(memSavings * 100) / 100);
    setSubtotal(Math.round(sub * 100) / 100);
    setTotalAmount(Math.round(sub * 100) / 100);
  };

  useEffect(() => {
    if (cartItems.length > 0) {
      calculateTotals(cartItems, membershipInfo);
    }
  }, [membershipInfo]);

  const validateCouponCode = async (rawCode: string, orderSubtotal: number, silent = false) => {
    const clean = rawCode.trim().toUpperCase();
    if (!clean || orderSubtotal <= 0) return;

    setValidatingCoupon(true);
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_URL}/coupon/validate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        body: JSON.stringify({
          code: clean,
          orderAmount: orderSubtotal,
        }),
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
        if (!silent) toast.success(`🎉 ${result.message || "Coupon applied!"}`);
      } else {
        // Clear stale/already-redeemed spin or persisted coupon so it cannot stay applied
        const savedSpin = getSavedSpinCoupon();
        const persisted = typeof window !== "undefined" ? sessionStorage.getItem("sportify_checkout_coupon") : "";
        if (savedSpin?.code === clean) saveSpinCoupon(null);
        if (persisted === clean) {
          try {
            sessionStorage.removeItem("sportify_checkout_coupon");
          } catch {}
        }
        if (appliedCoupon?.code === clean) setAppliedCoupon(null);
        if (!silent) {
          toast.error(result.message || "Invalid or expired coupon code");
        }
      }
    } catch {
      if (!silent) toast.error("Failed to validate coupon");
    } finally {
      setValidatingCoupon(false);
    }
  };

  const applyCoupon = async () => {
    if (!couponCode.trim()) {
      toast.error("Please enter a coupon code");
      return;
    }
    if (subtotal <= 0) {
      toast.error("Your cart is empty");
      return;
    }
    await validateCouponCode(couponCode, subtotal, false);
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    try {
      sessionStorage.removeItem("sportify_checkout_coupon");
    } catch {}
    toast.success("Coupon removed");
  };
  const updateQuantity = async (productId: string, newQuantity: number) => {
    if (newQuantity < 1) return;

    setUpdatingQuantity(productId);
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

      const result = await response.json().catch(() => null);
      if (response.status === 401) {
        handleSessionExpired("Please sign in again to update your cart.");
        return;
      }
      if (result?.success) {
        fetchCart();
        window.dispatchEvent(new Event("cartUpdated"));
        toast.success("Quantity updated");
      } else {
        toast.error(result?.message || "Failed to update quantity");
      }
    } catch (error) {
      toast.error("Failed to update quantity");
    } finally {
      setUpdatingQuantity(null);
    }
  };

  const removeFromCart = async (productId: string) => {
    setDeletingItem(productId);
    try {
      const token = localStorage.getItem("token");
      const cartId = localStorage.getItem("cartId");
      const query = !token && cartId ? `?cartId=${encodeURIComponent(cartId)}` : "";
      const response = await fetch(`${API_URL}/cart/removeFromCart/${productId}${query}`, {
        method: "GET",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      const result = await response.json().catch(() => null);
      if (response.status === 401) {
        handleSessionExpired("Please sign in again to update your cart.");
        return;
      }
      if (result?.success) {
        fetchCart();
        window.dispatchEvent(new Event("cartUpdated"));
        toast.success("Item removed from cart");
      }
    } catch (error) {
      toast.error("Failed to remove item");
    } finally {
      setDeletingItem(null);
    }
  };

  const fetchAddresses = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return;

      const response = await fetch(`${API_URL}/addresses/`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const result = await response.json();
      if (result.success && result.data) {
        setAddresses(result.data);
        const defaultAddr = result.data.find((a: Address) => a.isDefault) || result.data[0];
        if (defaultAddr) setSelectedAddress(defaultAddr);
      }
    } catch (error) {
      console.error("Error fetching addresses:", error);
    }
  };

  const getCurrentLocation = () => {
    setIsGettingLocation(true);
    setLocationError("");

    if (!navigator.geolocation) {
      setLocationError("Geolocation is not supported by your browser");
      toast.error("Geolocation not supported");
      setIsGettingLocation(false);
      return;
    }

    toast.loading("Getting your location...", { id: "location" });

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;

        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&addressdetails=1`
          );
          const data = await response.json();

          toast.dismiss("location");

          if (data && data.address) {
            const addr = data.address;

            setAddressForm(prev => ({
              ...prev,
              street: addr.road || addr.suburb || addr.neighbourhood || "",
              city: addr.city || addr.town || addr.village || "",
              state: addr.state || "",
              pincode: addr.postcode || "",
              landmark: addr.suburb || addr.neighbourhood || "",
            }));

            toast.success("Location detected! Address auto-filled.");
          } else {
            toast.error("Could not get address details");
          }
        } catch (error) {
          console.error("Reverse geocoding error:", error);
          toast.dismiss("location");
          toast.error("Failed to get address details");
        } finally {
          setIsGettingLocation(false);
        }
      },
      (error) => {
        console.error("Geolocation error:", error);
        toast.dismiss("location");
        let errorMsg = "Unable to get your location. ";
        switch (error.code) {
          case error.PERMISSION_DENIED:
            errorMsg += "Please allow location access.";
            break;
          case error.POSITION_UNAVAILABLE:
            errorMsg += "Location information unavailable.";
            break;
          case error.TIMEOUT:
            errorMsg += "Location request timed out.";
            break;
        }
        setLocationError(errorMsg);
        toast.error(errorMsg);
        setIsGettingLocation(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      }
    );
  };

  const saveAddress = async () => {
    if (!addressForm.firstName || !addressForm.street || !addressForm.city || !addressForm.pincode || !addressForm.mobile) {
      toast.error("Please fill all required fields");
      return;
    }

    const token = localStorage.getItem("token");
    if (!token) {
      handleSessionExpired("Please sign in first to save your delivery address and place an order.");
      return;
    }

    setSavingAddress(true);
    try {
      const response = await fetch(`${API_URL}/addresses/create`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          firstName: addressForm.firstName,
          lastName: addressForm.lastName,
          street: addressForm.street,
          city: addressForm.city,
          district: addressForm.city,
          state: addressForm.state,
          pincode: addressForm.pincode,
          country: "India",
          mobile: addressForm.mobile,
          email: addressForm.email,
          landmark: addressForm.landmark,
          addressType: addressForm.addressType,
          isDefault: addressForm.isDefault,
        }),
      });

      if (response.status === 401) {
        setShowAddressModal(false);
        handleSessionExpired("Session expired. Please sign in again to save your address.");
        return;
      }

      const result = await response.json();
      if (result.success) {
        const cleanPin = String(addressForm.pincode || "").replace(/\D/g, "").slice(0, 6);
        if (/^\d{6}$/.test(cleanPin)) {
          const area = (addressForm.city || "Delivery Location").trim();
          const isJK = cleanPin.startsWith("19") || cleanPin.startsWith("18");
          saveLocationSelection({
            pincode: cleanPin,
            area,
            label: `${area} ${cleanPin}`,
            speed: isJK ? "1–3 Business Days • Kashmir Express" : "4–7 Business Days • Courier",
            express: isJK,
          });
        }
        toast.success("Address saved successfully!");
        setShowAddressModal(false);
        setAddressForm({
          firstName: "",
          lastName: "",
          street: "",
          city: "",
          state: "",
          pincode: "",
          mobile: "",
          email: "",
          landmark: "",
          addressType: "home",
          isDefault: false,
        });
        fetchAddresses();
        window.dispatchEvent(new Event("addressesUpdated"));
      } else {
        toast.error(result.message || "Failed to add address");
      }
    } catch (error) {
      toast.error("Failed to add address");
    } finally {
      setSavingAddress(false);
    }
  };

  const getItemIssue = (item: CartItem): string | null => {
    const prod = item?.productId && typeof item.productId === "object" ? item.productId : null;
    if (!prod || !prod._id) return "Product is no longer available";
    if (prod.isArchived || prod.isAvailable === false) return "Currently unavailable";
    if (typeof prod.stock === "number") {
      if (prod.stock <= 0) return "Out of stock";
      if (item.quantity > prod.stock) return `Only ${prod.stock} left in stock`;
    }
    return null;
  };

  const unavailableCartItems = cartItems.filter((item) => getItemIssue(item) !== null);
  const hasUnavailableItems = unavailableCartItems.length > 0;

  const getItemPrice = (item: CartItem) => {
    const product = item.productId && typeof item.productId === "object" ? item.productId : (item as any);
    const { finalPrice } = calculateProductPricing(product.price, product.discount);
    const fee = Number((item as any).customizationFee || 0);
    return finalPrice + fee;
  };

  const placeOrderCOD = async () => {
  if (!selectedAddress) {
    toast.error("Please select a delivery address");
    return;
  }

  if (cartItems.length === 0) {
    toast.error("Your cart is empty");
    return;
  }

  if (hasUnavailableItems) {
    const firstIssue = unavailableCartItems[0];
    toast.error(`${firstIssue.productId?.name || "An item"}: ${getItemIssue(firstIssue)}`);
    return;
  }

  setLoading(true);
  try {
    const token = localStorage.getItem("token");

    const orderProducts = cartItems.map(item => ({
      productId: item.productId._id,
      quantity: item.quantity,
      price: getItemPrice(item),
    }));

    const discountAmount = appliedCoupon ? appliedCoupon.discountAmount : 0;
    const freeViaMembership = Boolean(
      membershipInfo?.isActive &&
        membershipInfo.freeDeliveryEnabled &&
        subtotal > 0 &&
        subtotal >= Number(membershipInfo.freeDeliveryMinOrder || 0)
    );
    const shippingForOrder = freeViaMembership
      ? 0
      : computeCheckoutShipping(
          subtotal,
          selectedAddress?.pincode,
          Boolean(appliedCoupon?.freeShipping),
          freeShippingThreshold
        );
    const finalOrderTotal = Math.max(0, subtotal - discountAmount + shippingForOrder + codFee);

    const orderData: any = {
      products: orderProducts,
      totalAmount: finalOrderTotal,
      subtotal: subtotal,
      shippingCharge: shippingForOrder,
      codFee,
      discountAmount: discountAmount,
      couponCode: appliedCoupon ? appliedCoupon.code : undefined,
      paymentMethod: "cod",
    };

    if (token) {
      orderData.shippingAddress = selectedAddress._id;
    } else {
      orderData.customerDetails = {
        name: `${selectedAddress.firstName} ${selectedAddress.lastName}`.trim(),
        phone: selectedAddress.mobile,
        email: selectedAddress.email || "",
        address: `${selectedAddress.street}, ${selectedAddress.city}, ${selectedAddress.state} - ${selectedAddress.pincode}`
      };
    }

    const response = await fetch(`${API_URL}/orders/create-cod`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: JSON.stringify(orderData),
    });

    const result = await response.json();

    if (result.success) {
      completeOrderNavigation(result.data, "Order placed successfully!");
    } else {
      toast.error(result.message || "Failed to place order");
      fetchCart();
    }
  } catch (error) {
    console.error("Order error:", error);
    toast.error("Failed to place order");
  } finally {
    setLoading(false);
  }
};

const completeOrderNavigation = (orderPayload: any, message: string) => {
  try {
    if (orderPayload?._id && typeof window !== "undefined") {
      sessionStorage.setItem(
        `sportify_recent_order_${orderPayload._id}`,
        JSON.stringify(orderPayload)
      );
    }
    saveSpinCoupon(null);
    sessionStorage.removeItem("sportify_checkout_coupon");
    setAppliedCoupon(null);
    setCouponCode("");
    window.dispatchEvent(new Event("sportify:spin-redeemed"));
    window.dispatchEvent(new Event("cartUpdated"));
    window.dispatchEvent(new Event("notificationsUpdated"));
    window.dispatchEvent(new Event("adminNotificationsUpdated"));
    window.setTimeout(() => {
      window.dispatchEvent(new Event("notificationsUpdated"));
      window.dispatchEvent(new Event("adminNotificationsUpdated"));
    }, 2500);
  } catch {
    // Ignore storage/event issues
  }
  void clearCartAfterOrder();
  toast.success(message);
  router.push(`/order-success?order_id=${orderPayload._id}`);
};

const clearCartAfterOrder = async () => {
  try {
    saveSpinCoupon(null);
    sessionStorage.removeItem("sportify_checkout_coupon");
    const token = localStorage.getItem("token");
    if (!token) return;

    try {
      await fetch(`${API_URL}/cart/clear`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      // Fallback
      for (const item of cartItems) {
        const pId = item?.productId?._id || item?.productId;
        if (pId) {
          await fetch(`${API_URL}/cart/removeFromCart/${pId}`, {
            method: "GET",
            headers: { Authorization: `Bearer ${token}` },
          });
        }
      }
    }

    window.dispatchEvent(new Event("cartUpdated"));
  } catch (error) {
    console.error("Error clearing cart:", error);
  }
};

const processRazorpayPayment = async () => {
  if (!selectedAddress) {
    toast.error("Please select a delivery address");
    return;
  }

  if (cartItems.length === 0) {
    toast.error("Your cart is empty");
    return;
  }

  if (hasUnavailableItems) {
    const firstIssue = unavailableCartItems[0];
    toast.error(`${firstIssue.productId?.name || "An item"}: ${getItemIssue(firstIssue)}`);
    return;
  }

  const token = localStorage.getItem("token");
  if (!token) {
    toast.error("Please sign in to pay online");
    router.push("/login");
    return;
  }

  setLoading(true);
  try {
    const sdkReady = isRazorpayLoaded || (await ensureRazorpayScript());
    if (!sdkReady || typeof window === "undefined" || !window.Razorpay) {
      throw new Error("Could not load Razorpay Checkout. Please check your internet connection or disable ad-blockers.");
    }

    const orderResponse = await fetch(`${API_URL}/api/payment/create`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        currency: "INR",
        shippingAddressId: selectedAddress._id,
        ...(appliedCoupon?.code ? { couponCode: appliedCoupon.code } : {}),
      }),
    });

    const orderData = await orderResponse.json();

    if (!orderResponse.ok || !orderData.success) {
      if (Array.isArray(orderData?.unavailableItems) && orderData.unavailableItems.length > 0) {
        void fetchCart();
      }
      throw new Error(orderData.message || "Failed to create payment order");
    }

    const razorpayKey = orderData.data?.keyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "";
    if (!razorpayKey || razorpayKey.startsWith("your_")) {
      throw new Error("Razorpay payment key is not configured on the server yet.");
    }

    const digitsOnlyMobile = String(selectedAddress.mobile || "").replace(/\D/g, "");
    const formattedContact =
      digitsOnlyMobile.length === 10
        ? `+91${digitsOnlyMobile}`
        : digitsOnlyMobile.length > 10
        ? `+${digitsOnlyMobile}`
        : selectedAddress.mobile;

    const options = {
      key: razorpayKey,
      amount: orderData.data.amount,
      currency: orderData.data.currency || "INR",
      name: "Sportify Kashmir",
      description: `Order Total: ₹${Number(orderData.data.finalTotal ?? grandTotal).toLocaleString("en-IN")}`,
      image: "/favicon.png",
      order_id: orderData.data.orderId,
      prefill: {
        name: `${selectedAddress.firstName} ${selectedAddress.lastName || ""}`.trim(),
        contact: formattedContact,
        email: selectedAddress.email || "customer@sportifykashmir.com",
      },
      notes: {
        shippingAddressId: selectedAddress._id,
        ...(appliedCoupon?.code ? { couponCode: appliedCoupon.code } : {}),
      },
      config: {
        display: {
          blocks: {
            upi: {
              name: "UPI & Google Pay",
              instruments: [
                {
                  method: "upi",
                  flows: ["qr", "collect", "intent"],
                  apps: ["google_pay", "phonepe", "paytm", "bhim"],
                },
              ],
            },
            card: {
              name: "Credit & Debit Cards",
              instruments: [{ method: "card" }],
            },
            netbanking: {
              name: "NetBanking",
              instruments: [{ method: "netbanking" }],
            },
            wallet: {
              name: "Wallets",
              instruments: [{ method: "wallet" }],
            },
          },
          sequence: ["block.upi", "block.card", "block.netbanking", "block.wallet"],
          preferences: {
            show_default_blocks: true,
          },
        },
      },
      retry: {
        enabled: true,
        max_count: 3,
      },
      theme: { color: "#f97316" },
      handler: async function (response: any) {
        setLoading(true);
        try {
          const verifyResponse = await fetch(`${API_URL}/api/payment/verify`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              shippingAddressId: selectedAddress._id,
              ...(appliedCoupon?.code ? { couponCode: appliedCoupon.code } : {}),
            }),
          });

          const verifyResult = await verifyResponse.json();

          if (verifyResponse.ok && verifyResult.success) {
            completeOrderNavigation(verifyResult.data, "Payment successful! Order placed.");
          } else {
            toast.error(verifyResult.message || "Payment verification failed");
          }
        } catch (error) {
          console.error("Verify payment error:", error);
          toast.error("Payment received, but order confirmation failed. Check My Orders or contact support.");
        } finally {
          setLoading(false);
        }
      },
      modal: {
        ondismiss: () => {
          setLoading(false);
          toast("Payment cancelled", { icon: "ℹ️" });
        },
        escape: true,
        confirm_close: true,
      },
    };

    const razorpay = new (window as any).Razorpay(options);
    razorpay.on("payment.failed", (response: any) => {
      setLoading(false);
      const reason =
        response?.error?.description ||
        response?.error?.reason ||
        "Payment failed. Please try another card or UPI app.";
      toast.error(reason);
    });
    razorpay.open();
  } catch (error: any) {
    console.error("Payment error:", error);
    toast.error(error.message || "Payment failed");
    setLoading(false);
  }
};

  const handleQuickAddCard = async () => {
    const cleanNum = quickCardForm.cardNumber.replace(/\s+/g, "");
    if (!quickCardForm.cardHolder.trim() || cleanNum.length < 12 || !quickCardForm.expiryDate.trim()) {
      toast.error("Please enter cardholder name, 16-digit card number, and expiry (MM/YY)");
      return;
    }
    const token = localStorage.getItem("token");
    if (!token) {
      toast.error("Please sign in first");
      return;
    }
    try {
      setQuickSavingMethod(true);
      const res = await fetch(`${API_URL}/user/add-card`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(quickCardForm),
      });
      const json = await res.json();
      if (json.success && json.data) {
        const list = json.data.savedCards || [];
        setSavedCards(list);
        const latest = list[list.length - 1];
        if (latest?._id) {
          setSelectedSavedType("card");
          setSelectedSavedId(latest._id);
        }
        setShowQuickAddForm(null);
        setQuickCardForm({
          cardHolder: "",
          cardNumber: "",
          expiryDate: "",
          cardType: "Debit Card",
          bankName: "Jammu & Kashmir Bank",
        });
        toast.success("ATM / Debit Card saved for checkout!");
      } else {
        toast.error(json.message || "Could not save ATM card");
      }
    } catch {
      toast.error("Failed to save ATM card");
    } finally {
      setQuickSavingMethod(false);
    }
  };

  const handleQuickAddUpi = async () => {
    if (!quickUpiForm.vpa.trim() || !quickUpiForm.vpa.includes("@")) {
      toast.error("Please enter a valid UPI ID (e.g. name@oksbi)");
      return;
    }
    const token = localStorage.getItem("token");
    if (!token) {
      toast.error("Please sign in first");
      return;
    }
    try {
      setQuickSavingMethod(true);
      const res = await fetch(`${API_URL}/user/add-upi`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(quickUpiForm),
      });
      const json = await res.json();
      if (json.success && json.data) {
        const list = json.data.savedUpi || [];
        setSavedUpi(list);
        const latest = list[list.length - 1];
        if (latest?._id) {
          setSelectedSavedType("upi");
          setSelectedSavedId(latest._id);
        }
        setShowQuickAddForm(null);
        setQuickUpiForm({ vpa: "", name: "Primary UPI", provider: "Google Pay" });
        toast.success("UPI ID saved for checkout!");
      } else {
        toast.error(json.message || "Could not save UPI ID");
      }
    } catch {
      toast.error("Failed to save UPI ID");
    } finally {
      setQuickSavingMethod(false);
    }
  };

  const handleQuickAddBank = async () => {
    if (
      !quickBankForm.accountHolder.trim() ||
      !quickBankForm.accountNumber.trim() ||
      !quickBankForm.ifscCode.trim() ||
      !quickBankForm.bankName.trim()
    ) {
      toast.error("Please fill in account holder, bank name, account number, and IFSC code");
      return;
    }
    const token = localStorage.getItem("token");
    if (!token) {
      toast.error("Please sign in first");
      return;
    }
    try {
      setQuickSavingMethod(true);
      const res = await fetch(`${API_URL}/user/add-bank-account`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(quickBankForm),
      });
      const json = await res.json();
      if (json.success && json.data) {
        const list = json.data.savedBankAccounts || [];
        setSavedBankAccounts(list);
        const latest = list[list.length - 1];
        if (latest?._id) {
          setSelectedSavedType("bank");
          setSelectedSavedId(latest._id);
        }
        setShowQuickAddForm(null);
        setQuickBankForm({
          accountHolder: "",
          bankName: "Jammu & Kashmir Bank",
          accountNumber: "",
          ifscCode: "",
          branchName: "Kashmir Branch",
        });
        toast.success("Bank account saved for checkout!");
      } else {
        toast.error(json.message || "Could not save bank account");
      }
    } catch {
      toast.error("Failed to save bank account");
    } finally {
      setQuickSavingMethod(false);
    }
  };

  const handleInlineWalletTopup = async (presetAmount?: number) => {
    const rawAmount = presetAmount ?? parseFloat(walletTopupAmount);
    if (!Number.isFinite(rawAmount) || rawAmount < 100 || rawAmount > 10000) {
      toast.error("Enter a wallet top-up amount between ₹100 and ₹10,000");
      return;
    }
    const token = localStorage.getItem("token");
    if (!token) {
      toast.error("Please sign in to add wallet money");
      router.push("/login");
      return;
    }
    try {
      setIsToppingUpWallet(true);
      const result = await startWalletTopup({
        apiUrl: API_URL,
        token,
        amount: Math.round(rawAmount * 100) / 100,
        customer: selectedAddress
          ? {
              name: `${selectedAddress.firstName} ${selectedAddress.lastName || ""}`.trim(),
              email: selectedAddress.email || undefined,
              contact: selectedAddress.mobile || undefined,
            }
          : undefined,
        onSuccess: (data, message) => {
          const updatedBal = Number(data.walletBalance || 0);
          setWalletBalance(updatedBal);
          if (typeof window !== "undefined") {
            localStorage.setItem("sportify_wallet_balance", String(updatedBal));
            if (Array.isArray(data.walletTransactions)) {
              localStorage.setItem(
                "sportify_wallet_transactions",
                JSON.stringify(data.walletTransactions)
              );
            }
          }
          setWalletTopupAmount("");
          setPaymentMethod("wallet");
          setSelectedSavedType("wallet");
          setSelectedSavedId("wallet");
          toast.success(
            message || `₹${rawAmount.toLocaleString("en-IN")} added to Sportify Pay Wallet!`
          );
        },
      });
      if (result.cancelled) toast("Payment cancelled", { icon: "ℹ️" });
    } catch (error: unknown) {
      toast.error(
        error instanceof Error ? error.message : "Could not complete wallet top-up"
      );
    } finally {
      setIsToppingUpWallet(false);
    }
  };

  const processSavedMethodCheckout = async (
    overrideType?: "card" | "upi" | "bank" | "wallet",
    overrideId?: string
  ) => {
    const activeType = overrideType || selectedSavedType;
    const activeId = overrideId !== undefined ? overrideId : selectedSavedId;

    if (!selectedAddress) {
      toast.error("Please select a delivery address");
      return;
    }
    if (cartItems.length === 0) {
      toast.error("Your cart is empty");
      return;
    }
    if (hasUnavailableItems) {
      const firstIssue = unavailableCartItems[0];
      toast.error(`${firstIssue.productId?.name || "An item"}: ${getItemIssue(firstIssue)}`);
      return;
    }
    const token = localStorage.getItem("token");
    if (!token) {
      toast.error("Please sign in to pay with saved account details");
      router.push("/login");
      return;
    }

    if (activeType !== "wallet" && !activeId) {
      const labelMap = {
        card: "an ATM / Debit Card",
        upi: "a UPI ID",
        bank: "a Bank Account",
      };
      toast.error(`Please select or add ${labelMap[activeType]} first`);
      setShowQuickAddForm(activeType);
      return;
    }

    if (activeType === "wallet" && walletBalance < grandTotal) {
      toast.error(
        `Insufficient wallet balance (₹${walletBalance.toLocaleString("en-IN")}). Please choose Cash on Delivery or top up Wallet.`
      );
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/api/payment/saved-method-checkout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          shippingAddressId: selectedAddress._id,
          instrumentType: activeType,
          instrumentId: activeType === "wallet" ? undefined : activeId,
          ...(appliedCoupon?.code ? { couponCode: appliedCoupon.code } : {}),
        }),
      });

      const result = await response.json();
      if (response.ok && result.success) {
        if (typeof result.walletBalance === "number") {
          setWalletBalance(result.walletBalance);
          if (typeof window !== "undefined") {
            localStorage.setItem("sportify_wallet_balance", String(result.walletBalance));
          }
        }
        completeOrderNavigation(result.data, result.message || "Payment successful! Order placed.");
      } else {
        if (Array.isArray(result?.unavailableItems) && result.unavailableItems.length > 0) {
          void fetchCart();
        }
        toast.error(result.message || "Could not complete saved-account payment");
      }
    } catch (error) {
      console.error("Saved-method checkout error:", error);
      toast.error("Network error completing payment");
    } finally {
      setLoading(false);
    }
  };

const onlinePaymentAvailable = tempSavedCheckoutEnabled || razorpayConfigured === true;
const onlinePaymentUnavailable = razorpayConfigured === false && !tempSavedCheckoutEnabled;

const handlePayment = () => {
  if (paymentMethod === "cod") {
    placeOrderCOD();
  } else if (paymentMethod === "wallet") {
    setSelectedSavedType("wallet");
    setSelectedSavedId("wallet");
    void processSavedMethodCheckout("wallet", "wallet");
  } else if (onlinePaymentUnavailable) {
    toast.error("Online payments are temporarily unavailable. Please choose Cash on Delivery.");
    setPaymentMethod("cod");
  } else if (tempSavedCheckoutEnabled) {
    void processSavedMethodCheckout();
  } else {
    processRazorpayPayment();
  }
};

const discountAmount = appliedCoupon ? appliedCoupon.discountAmount : 0;
const freeViaMembership = Boolean(
  membershipInfo?.isActive &&
    membershipInfo.freeDeliveryEnabled &&
    subtotal > 0 &&
    subtotal >= Number(membershipInfo.freeDeliveryMinOrder || 0)
);
const shippingCost = freeViaMembership
  ? 0
  : computeCheckoutShipping(
      subtotal,
      selectedAddress?.pincode,
      Boolean(appliedCoupon?.freeShipping),
      freeShippingThreshold
    );
const activeCodFee = paymentMethod === "cod" ? codFee : 0;
const grandTotal = Math.max(0, subtotal - discountAmount + shippingCost + activeCodFee);

return (
  <div className="sk-page-shell">
    {/* Header */}
    <div className="bg-white/90 dark:bg-zinc-900/90 border-b border-zinc-200 dark:border-zinc-800 sticky top-0 z-20 shadow-sm backdrop-blur-md">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300 hover:text-orange-500 transition"
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="hidden sm:inline">Back</span>
          </button>
          <div className="text-center">
            <h1 className="font-display text-xl font-bold text-zinc-900 dark:text-white">Checkout</h1>
            <p className="text-xs text-zinc-500">Complete your purchase</p>
          </div>
          <div className="w-8 sm:w-20"></div>
        </div>
      </div>
    </div>

    <div className="container mx-auto px-3 sm:px-4 py-5 sm:py-8 pb-28 md:pb-8 max-w-7xl">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 lg:gap-8">
        {/* Left Column */}
        <div className="lg:col-span-2 space-y-5 sm:space-y-6">
          {/* Delivery Address Section */}
          <div id="checkout-address-section" className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-800 p-4 sm:p-6 scroll-mt-24">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-orange-500" />
                <h2 className="font-display font-semibold text-gray-900 dark:text-white text-lg">Delivery Address</h2>
              </div>
              <button
                onClick={() => setShowAddressModal(true)}
                className="text-sm text-orange-600 hover:text-orange-700 flex items-center gap-1"
              >
                <PlusCircle className="w-4 h-4" />
                Add New
              </button>
            </div>

            {selectedAddress ? (
              <div className="bg-gradient-to-r from-orange-50 to-red-50 dark:from-orange-500/10 dark:to-red-500/10 rounded-xl p-4 border border-orange-200 dark:border-orange-500/25">
                <div className="flex flex-col sm:flex-row justify-between items-start gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      {selectedAddress.addressType === "home" ? (
                        <Home className="w-4 h-4 text-orange-500" />
                      ) : selectedAddress.addressType === "work" ? (
                        <Briefcase className="w-4 h-4 text-orange-500" />
                      ) : (
                        <MapPin className="w-4 h-4 text-orange-500" />
                      )}
                      <p className="font-medium text-gray-900">
                        {selectedAddress.firstName} {selectedAddress.lastName}
                      </p>
                    </div>
                    <p className="text-gray-600 text-sm">
                      {selectedAddress.street}, {selectedAddress.city}, {selectedAddress.state} - {selectedAddress.pincode}
                    </p>
                    <div className="flex flex-wrap gap-3 mt-2">
                      <p className="text-xs text-gray-500 flex items-center gap-1">
                        <Phone className="w-3 h-3" /> {selectedAddress.mobile}
                      </p>
                      {selectedAddress.email && (
                        <p className="text-xs text-gray-500 flex items-center gap-1">
                          <Mail className="w-3 h-3" /> {selectedAddress.email}
                        </p>
                      )}
                    </div>
                    {selectedAddress.isDefault && (
                      <span className="inline-block mt-2 text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">
                        Default Address
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => setSelectedAddress(null)}
                    className="text-sm text-blue-600 hover:text-blue-700"
                  >
                    Change
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 max-h-80 overflow-y-auto">
                {addresses.map((addr) => (
                  <div
                    key={addr._id}
                    onClick={() => setSelectedAddress(addr)}
                    className="border rounded-xl p-4 cursor-pointer hover:border-orange-500 hover:shadow-md transition-all"
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        checked={(selectedAddress as Address | null)?._id === addr._id}
                        readOnly
                        className="mt-1 text-orange-500"
                      />
                      <div className="flex-1">
                        <p className="font-medium text-gray-900">
                          {addr.firstName} {addr.lastName}
                        </p>
                        <p className="text-gray-600 text-sm mt-1">
                          {addr.street}, {addr.city}, {addr.state} - {addr.pincode}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">📞 {addr.mobile}</p>
                        {addr.email && <p className="text-xs text-gray-500">✉️ {addr.email}</p>}
                      </div>
                    </div>
                  </div>
                ))}
                {addresses.length === 0 && (
                  <div className="text-center py-8 text-gray-500">
                    <MapPin className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                    <p>No saved addresses</p>
                    <button onClick={() => setShowAddressModal(true)} className="mt-2 text-orange-500 text-sm">
                      Add your first address
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Order Items Section */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-800 p-6">
            <div className="flex items-center gap-2 mb-5">
              <ShoppingCart className="w-5 h-5 text-orange-500" />
              <h2 className="font-display font-semibold text-gray-900 dark:text-white text-lg">Order Items</h2>
              <span className="text-sm text-gray-500">({cartItems.length} items)</span>
            </div>

            {hasUnavailableItems && (
              <div className="mb-4 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 flex items-start gap-2.5 text-xs text-red-700 dark:text-red-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
                <div>
                  <p className="font-bold">Some cart items need attention before placing your order</p>
                  <p className="mt-0.5 opacity-90">
                    Adjust quantity to available stock or remove unavailable items below.
                  </p>
                </div>
              </div>
            )}

            {cartItems.length === 0 ? (
              <div className="text-center py-12">
                <ShoppingCart className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Your cart is empty</h3>
                <p className="text-gray-600 mb-6">Looks like you haven't added any items yet</p>
                <Link href="/products" className="bg-orange-500 text-white px-6 py-2 rounded-lg hover:bg-orange-600 inline-block">
                  Continue Shopping
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {cartItems.map((item, idx) => {
                  const product = item?.productId && typeof item.productId === "object" ? item.productId : (item as any);
                  const itemPrice = getItemPrice(item);
                  const originalPrice = product?.price || item?.price || 0;
                  const hasDiscount = Boolean(product?.discount && product.discount > 0);
                  const prodName = product?.name || "Product";
                  const prodId = product?._id || (item as any)?._id || idx;
                  const itemIssue = getItemIssue(item);
                  const maxStock = typeof product?.stock === "number" ? product.stock : undefined;

                  return (
                    <div key={prodId} className="flex gap-4 py-4 border-b last:border-0">
                      <div className="relative w-20 h-20 bg-gray-100 dark:bg-gray-800 rounded-xl overflow-hidden flex-shrink-0 flex items-center justify-center border border-gray-100 dark:border-gray-700">
                        <ProductImage
                          product={product || item}
                          alt={prodName}
                          sizes="80px"
                          className="object-contain p-1"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-medium text-gray-900 line-clamp-2">{prodName}</h3>
                        <div className="flex flex-wrap gap-2 mt-1">
                          {item.color && <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded">Color: {item.color}</span>}
                          {item.size && <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded">Size: {item.size}</span>}
                        </div>
                        <div className="flex items-center gap-2 mt-2">
                          <span className="font-bold text-orange-600">₹{itemPrice}</span>
                          {hasDiscount && <span className="text-xs text-gray-400 line-through">₹{originalPrice}</span>}
                        </div>
                        {itemIssue && (
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-2 py-0.5 rounded-md">
                              <AlertCircle className="w-3 h-3" />
                              {itemIssue}
                            </span>
                            {typeof maxStock === "number" && maxStock > 0 && item.quantity > maxStock && product?.isAvailable !== false && !product?.isArchived && (
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.productId._id, maxStock)}
                                disabled={updatingQuantity === item.productId._id}
                                className="text-[11px] font-bold text-orange-600 hover:underline cursor-pointer"
                              >
                                Set qty to {maxStock}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <div className="flex items-center border rounded-lg">
                          <button
                            onClick={() => updateQuantity(item.productId._id, item.quantity - 1)}
                            disabled={item.quantity <= 1 || updatingQuantity === item.productId._id}
                            className="px-3 py-1.5 hover:bg-gray-100 transition disabled:opacity-50"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-8 text-center text-sm font-medium">
                            {updatingQuantity === item.productId._id ? (
                              <Loader2 className="w-3 h-3 animate-spin mx-auto" />
                            ) : (
                              item.quantity
                            )}
                          </span>
                          <button
                            onClick={() => updateQuantity(item.productId._id, item.quantity + 1)}
                            disabled={
                              updatingQuantity === item.productId._id ||
                              (typeof maxStock === "number" && item.quantity >= maxStock)
                            }
                            className="px-3 py-1.5 hover:bg-gray-100 transition disabled:opacity-50"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <div className="font-bold text-gray-900">
                          ₹{(itemPrice * item.quantity).toFixed(2)}
                        </div>
                        <button
                          onClick={() => removeFromCart(item.productId._id)}
                          disabled={deletingItem === item.productId._id}
                          className="text-red-500 hover:text-red-700 text-xs flex items-center gap-1 transition"
                        >
                          {deletingItem === item.productId._id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Trash2 className="w-3 h-3" />
                          )}
                          Remove
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Payment Method Section */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-800 p-4 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-4 sm:mb-5">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-orange-500 shrink-0" />
                <h2 className="font-display font-semibold text-gray-900 dark:text-white text-base sm:text-lg">Payment Method</h2>
              </div>
              {razorpayConfigured === true && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  Secured by Razorpay
                </span>
              )}
            </div>

            <div className="space-y-3">
              <div
                className={`border rounded-xl transition-all ${
                  onlinePaymentUnavailable
                    ? "border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 opacity-75"
                    : paymentMethod === "razorpay"
                    ? "border-orange-500 bg-orange-50/70 dark:bg-orange-950/20"
                    : "border-zinc-200 dark:border-zinc-700 hover:bg-gray-50 dark:hover:bg-zinc-800/60"
                }`}
              >
                <label className={`flex items-start sm:items-center gap-3 p-3.5 sm:p-4 ${onlinePaymentUnavailable ? "cursor-not-allowed" : "cursor-pointer"}`}>
                  <input
                    type="radio"
                    name="payment"
                    value="razorpay"
                    disabled={onlinePaymentUnavailable}
                    checked={paymentMethod === "razorpay"}
                    onChange={(e) => setPaymentMethod(e.target.value as "razorpay")}
                    className="w-4 h-4 mt-1 sm:mt-0 text-orange-500 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 min-w-0">
                        <CreditCard className="w-4 h-4 sm:w-5 sm:h-5 text-orange-600 shrink-0" />
                        <span className="text-sm sm:text-base font-medium text-gray-900 dark:text-white">
                          {tempSavedCheckoutEnabled
                            ? "Online Payment (Cards, UPI, Bank)"
                            : "Online Payment (UPI / Cards)"}
                        </span>
                      </div>
                      {tempSavedCheckoutEnabled && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
                          Temporary Express Mode
                        </span>
                      )}
                      {onlinePaymentUnavailable && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
                          Temporarily Unavailable
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 leading-relaxed">
                      {onlinePaymentUnavailable
                        ? "Online gateway setup is pending. Please select Cash on Delivery (COD) to complete your order."
                        : tempSavedCheckoutEnabled
                        ? "Use your saved ATM Cards, UPI IDs, Bank Accounts or Sportify Wallet until live Razorpay keys are enabled"
                        : "Google Pay, PhonePe, Paytm, BHIM UPI & All Credit/Debit Cards, NetBanking"}
                    </p>
                  </div>
                </label>

                {paymentMethod === "razorpay" && tempSavedCheckoutEnabled && (
                  <div className="px-4 pb-4 pt-2 border-t border-orange-200/70 dark:border-orange-900/40 space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div>
                        <p className="text-xs font-extrabold text-gray-900 dark:text-white">
                          Payment &amp; Account Details
                        </p>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400">
                          ATM Cards, UPI IDs, Bank Accounts &amp; Wallet
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void fetchPaymentConfigAndSavedMethods()}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-gray-600 dark:text-gray-300 hover:text-orange-600 px-2 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 cursor-pointer"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${loadingSavedMethods ? "animate-spin" : ""}`} />
                          Refresh
                        </button>
                        <Link
                          href="/profile?tab=wallet"
                          className="text-xs font-bold text-orange-600 hover:underline"
                        >
                          Manage in Profile
                        </Link>
                      </div>
                    </div>

                    {/* 4 Saved Instrument Tabs */}
                    <div className="flex gap-1.5 overflow-x-auto pb-1">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSavedType("card");
                          setSelectedSavedId(savedCards[0]?._id || "");
                          setShowQuickAddForm(null);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap border cursor-pointer transition ${
                          selectedSavedType === "card"
                            ? "bg-orange-600 text-white border-orange-600"
                            : "bg-white dark:bg-zinc-800 text-gray-700 dark:text-gray-200 border-gray-200 dark:border-zinc-700"
                        }`}
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>ATM / Cards ({savedCards.length})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSavedType("upi");
                          setSelectedSavedId(savedUpi[0]?._id || "");
                          setShowQuickAddForm(null);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap border cursor-pointer transition ${
                          selectedSavedType === "upi"
                            ? "bg-orange-600 text-white border-orange-600"
                            : "bg-white dark:bg-zinc-800 text-gray-700 dark:text-gray-200 border-gray-200 dark:border-zinc-700"
                        }`}
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>UPI IDs ({savedUpi.length})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSavedType("bank");
                          setSelectedSavedId(savedBankAccounts[0]?._id || "");
                          setShowQuickAddForm(null);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap border cursor-pointer transition ${
                          selectedSavedType === "bank"
                            ? "bg-orange-600 text-white border-orange-600"
                            : "bg-white dark:bg-zinc-800 text-gray-700 dark:text-gray-200 border-gray-200 dark:border-zinc-700"
                        }`}
                      >
                        <Landmark className="w-3.5 h-3.5" />
                        <span>Bank Accounts ({savedBankAccounts.length})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSavedType("wallet");
                          setSelectedSavedId("wallet");
                          setShowQuickAddForm(null);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap border cursor-pointer transition ${
                          selectedSavedType === "wallet"
                            ? "bg-emerald-600 text-white border-emerald-600"
                            : "bg-white dark:bg-zinc-800 text-gray-700 dark:text-gray-200 border-gray-200 dark:border-zinc-700"
                        }`}
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        <span>Wallet (₹{walletBalance.toLocaleString("en-IN")})</span>
                      </button>
                    </div>

                    {/* Tab Body: ATM Cards */}
                    {selectedSavedType === "card" && (
                      <div className="space-y-2">
                        {savedCards.length > 0 ? (
                          savedCards.map((card) => (
                            <label
                              key={card._id}
                              className={`flex items-center justify-between gap-3 p-3 rounded-xl border bg-white dark:bg-zinc-800 cursor-pointer transition ${
                                selectedSavedId === card._id
                                  ? "border-orange-500 ring-1 ring-orange-500"
                                  : "border-gray-200 dark:border-zinc-700"
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <input
                                  type="radio"
                                  name="savedCard"
                                  checked={selectedSavedId === card._id}
                                  onChange={() => setSelectedSavedId(card._id)}
                                  className="w-4 h-4 text-orange-500"
                                />
                                <div className="min-w-0">
                                  <p className="text-xs font-extrabold text-gray-900 dark:text-white truncate">
                                    {card.bankName || "Bank"} • {card.cardType || "Debit Card"}
                                  </p>
                                  <p className="text-xs font-mono font-bold text-gray-700 dark:text-gray-300">
                                    {card.cardNumber}
                                  </p>
                                  <p className="text-[11px] text-gray-500 dark:text-gray-400">
                                    {card.cardHolder} • Exp {card.expiryDate}
                                  </p>
                                </div>
                              </div>
                            </label>
                          ))
                        ) : (
                          <p className="text-xs text-gray-600 dark:text-gray-300 bg-white dark:bg-zinc-800 p-3 rounded-xl border border-dashed border-gray-300 dark:border-zinc-700">
                            No saved ATM / Debit Card yet. Add one below to pay immediately.
                          </p>
                        )}

                        <button
                          type="button"
                          onClick={() => setShowQuickAddForm(showQuickAddForm === "card" ? null : "card")}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 hover:text-orange-700 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{showQuickAddForm === "card" ? "Cancel Adding Card" : "Add ATM / Debit Card"}</span>
                        </button>

                        {showQuickAddForm === "card" && (
                          <div className="p-3 bg-white dark:bg-zinc-800 rounded-xl border border-orange-200 dark:border-zinc-700 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <input
                              type="text"
                              placeholder="Name on Card *"
                              value={quickCardForm.cardHolder}
                              onChange={(e) => setQuickCardForm({ ...quickCardForm, cardHolder: e.target.value })}
                              className="px-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-zinc-600 bg-gray-50 dark:bg-zinc-900 text-gray-900 dark:text-white"
                            />
                            <select
                              value={quickCardForm.bankName}
                              onChange={(e) => setQuickCardForm({ ...quickCardForm, bankName: e.target.value })}
                              className="px-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-zinc-600 bg-gray-50 dark:bg-zinc-900 text-gray-900 dark:text-white"
                            >
                              <option value="Jammu & Kashmir Bank">Jammu &amp; Kashmir Bank (J&amp;K Bank)</option>
                              <option value="State Bank of India">State Bank of India (SBI)</option>
                              <option value="HDFC Bank">HDFC Bank</option>
                              <option value="Punjab National Bank">Punjab National Bank (PNB)</option>
                              <option value="ICICI Bank">ICICI Bank</option>
                              <option value="Axis Bank">Axis Bank</option>
                              <option value="Other Bank">Other Bank</option>
                            </select>
                            <input
                              type="text"
                              maxLength={19}
                              placeholder="16-Digit ATM Card Number *"
                              value={quickCardForm.cardNumber}
                              onChange={(e) => {
                                const val = e.target.value.replace(/\D/g, "").replace(/(\d{4})/g, "$1 ").trim();
                                setQuickCardForm({ ...quickCardForm, cardNumber: val });
                              }}
                              className="sm:col-span-2 px-3 py-2 text-xs font-mono rounded-lg border border-gray-300 dark:border-zinc-600 bg-gray-50 dark:bg-zinc-900 text-gray-900 dark:text-white"
                            />
                            <input
                              type="text"
                              maxLength={5}
                              placeholder="Expiry MM/YY *"
                              value={quickCardForm.expiryDate}
                              onChange={(e) => {
                                let val = e.target.value.replace(/\D/g, "");
                                if (val.length >= 3) val = `${val.slice(0, 2)}/${val.slice(2, 4)}`;
                                setQuickCardForm({ ...quickCardForm, expiryDate: val });
                              }}
                              className="px-3 py-2 text-xs font-mono rounded-lg border border-gray-300 dark:border-zinc-600 bg-gray-50 dark:bg-zinc-900 text-gray-900 dark:text-white"
                            />
                            <button
                              type="button"
                              disabled={quickSavingMethod}
                              onClick={() => void handleQuickAddCard()}
                              className="px-3 py-2 text-xs font-bold bg-orange-600 hover:bg-orange-700 text-white rounded-lg disabled:opacity-50 cursor-pointer"
                            >
                              {quickSavingMethod ? "Saving..." : "Save ATM Card"}
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Tab Body: UPI IDs */}
                    {selectedSavedType === "upi" && (
                      <div className="space-y-2">
                        {savedUpi.length > 0 ? (
                          savedUpi.map((upi) => (
                            <label
                              key={upi._id}
                              className={`flex items-center justify-between gap-3 p-3 rounded-xl border bg-white dark:bg-zinc-800 cursor-pointer transition ${
                                selectedSavedId === upi._id
                                  ? "border-orange-500 ring-1 ring-orange-500"
                                  : "border-gray-200 dark:border-zinc-700"
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <input
                                  type="radio"
                                  name="savedUpi"
                                  checked={selectedSavedId === upi._id}
                                  onChange={() => setSelectedSavedId(upi._id)}
                                  className="w-4 h-4 text-orange-500"
                                />
                                <div className="min-w-0">
                                  <p className="text-xs font-extrabold text-gray-900 dark:text-white truncate">
                                    {upi.vpa}
                                  </p>
                                  <p className="text-[11px] text-gray-500 dark:text-gray-400">
                                    {upi.provider || "UPI"} • {upi.name || "Primary UPI"}
                                  </p>
                                </div>
                              </div>
                            </label>
                          ))
                        ) : (
                          <p className="text-xs text-gray-600 dark:text-gray-300 bg-white dark:bg-zinc-800 p-3 rounded-xl border border-dashed border-gray-300 dark:border-zinc-700">
                            No saved UPI ID yet. Add one below (Google Pay, PhonePe, Paytm, BHIM).
                          </p>
                        )}

                        <button
                          type="button"
                          onClick={() => setShowQuickAddForm(showQuickAddForm === "upi" ? null : "upi")}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 hover:text-orange-700 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{showQuickAddForm === "upi" ? "Cancel Adding UPI" : "Add UPI ID"}</span>
                        </button>

                        {showQuickAddForm === "upi" && (
                          <div className="p-3 bg-white dark:bg-zinc-800 rounded-xl border border-orange-200 dark:border-zinc-700 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <input
                              type="text"
                              placeholder="UPI ID (e.g. name@oksbi) *"
                              value={quickUpiForm.vpa}
                              onChange={(e) => setQuickUpiForm({ ...quickUpiForm, vpa: e.target.value })}
                              className="px-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-zinc-600 bg-gray-50 dark:bg-zinc-900 text-gray-900 dark:text-white"
                            />
                            <select
                              value={quickUpiForm.provider}
                              onChange={(e) => setQuickUpiForm({ ...quickUpiForm, provider: e.target.value })}
                              className="px-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-zinc-600 bg-gray-50 dark:bg-zinc-900 text-gray-900 dark:text-white"
                            >
                              <option value="Google Pay">Google Pay</option>
                              <option value="PhonePe">PhonePe</option>
                              <option value="Paytm">Paytm</option>
                              <option value="BHIM UPI">BHIM UPI</option>
                            </select>
                            <button
                              type="button"
                              disabled={quickSavingMethod}
                              onClick={() => void handleQuickAddUpi()}
                              className="px-3 py-2 text-xs font-bold bg-orange-600 hover:bg-orange-700 text-white rounded-lg disabled:opacity-50 cursor-pointer"
                            >
                              {quickSavingMethod ? "Saving..." : "Save UPI ID"}
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Tab Body: Bank Accounts */}
                    {selectedSavedType === "bank" && (
                      <div className="space-y-2">
                        {savedBankAccounts.length > 0 ? (
                          savedBankAccounts.map((bank) => (
                            <label
                              key={bank._id}
                              className={`flex items-center justify-between gap-3 p-3 rounded-xl border bg-white dark:bg-zinc-800 cursor-pointer transition ${
                                selectedSavedId === bank._id
                                  ? "border-orange-500 ring-1 ring-orange-500"
                                  : "border-gray-200 dark:border-zinc-700"
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <input
                                  type="radio"
                                  name="savedBank"
                                  checked={selectedSavedId === bank._id}
                                  onChange={() => setSelectedSavedId(bank._id)}
                                  className="w-4 h-4 text-orange-500"
                                />
                                <div className="min-w-0">
                                  <p className="text-xs font-extrabold text-gray-900 dark:text-white truncate">
                                    {bank.bankName} (••••{String(bank.accountNumber || "").slice(-4)})
                                  </p>
                                  <p className="text-[11px] text-gray-500 dark:text-gray-400">
                                    {bank.accountHolder} • IFSC {bank.ifscCode}
                                  </p>
                                </div>
                              </div>
                            </label>
                          ))
                        ) : (
                          <p className="text-xs text-gray-600 dark:text-gray-300 bg-white dark:bg-zinc-800 p-3 rounded-xl border border-dashed border-gray-300 dark:border-zinc-700">
                            No saved bank account yet. Add one below to use for checkout.
                          </p>
                        )}

                        <button
                          type="button"
                          onClick={() => setShowQuickAddForm(showQuickAddForm === "bank" ? null : "bank")}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 hover:text-orange-700 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{showQuickAddForm === "bank" ? "Cancel Adding Bank" : "Add Bank Account"}</span>
                        </button>

                        {showQuickAddForm === "bank" && (
                          <div className="p-3 bg-white dark:bg-zinc-800 rounded-xl border border-orange-200 dark:border-zinc-700 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <input
                              type="text"
                              placeholder="Account Holder Name *"
                              value={quickBankForm.accountHolder}
                              onChange={(e) => setQuickBankForm({ ...quickBankForm, accountHolder: e.target.value })}
                              className="px-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-zinc-600 bg-gray-50 dark:bg-zinc-900 text-gray-900 dark:text-white"
                            />
                            <input
                              type="text"
                              placeholder="Bank Name *"
                              value={quickBankForm.bankName}
                              onChange={(e) => setQuickBankForm({ ...quickBankForm, bankName: e.target.value })}
                              className="px-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-zinc-600 bg-gray-50 dark:bg-zinc-900 text-gray-900 dark:text-white"
                            />
                            <input
                              type="text"
                              placeholder="Account Number *"
                              value={quickBankForm.accountNumber}
                              onChange={(e) => setQuickBankForm({ ...quickBankForm, accountNumber: e.target.value.replace(/\D/g, "") })}
                              className="px-3 py-2 text-xs font-mono rounded-lg border border-gray-300 dark:border-zinc-600 bg-gray-50 dark:bg-zinc-900 text-gray-900 dark:text-white"
                            />
                            <input
                              type="text"
                              placeholder="IFSC Code *"
                              value={quickBankForm.ifscCode}
                              onChange={(e) => setQuickBankForm({ ...quickBankForm, ifscCode: e.target.value.toUpperCase() })}
                              className="px-3 py-2 text-xs font-mono rounded-lg border border-gray-300 dark:border-zinc-600 bg-gray-50 dark:bg-zinc-900 text-gray-900 dark:text-white"
                            />
                            <button
                              type="button"
                              disabled={quickSavingMethod}
                              onClick={() => void handleQuickAddBank()}
                              className="sm:col-span-2 px-3 py-2 text-xs font-bold bg-orange-600 hover:bg-orange-700 text-white rounded-lg disabled:opacity-50 cursor-pointer"
                            >
                              {quickSavingMethod ? "Saving..." : "Save Bank Account"}
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Tab Body: Sportify Pay Wallet */}
                    {selectedSavedType === "wallet" && (
                      <div className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-white dark:bg-zinc-800 flex items-center justify-between gap-3 flex-wrap">
                        <div>
                          <p className="text-xs font-extrabold text-gray-900 dark:text-white">
                            Sportify Pay Wallet Balance: ₹{walletBalance.toLocaleString("en-IN")}
                          </p>
                          <p className={`text-[11px] font-semibold mt-0.5 ${walletBalance >= grandTotal ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
                            {walletBalance >= grandTotal
                              ? `Sufficient balance to pay ₹${grandTotal.toFixed(2)}`
                              : `Need ₹${Math.max(0, grandTotal - walletBalance).toFixed(2)} more — add funds in Profile or pick ATM Card / UPI`}
                          </p>
                        </div>
                        <Link
                          href="/profile?tab=wallet"
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                        >
                          Top Up Wallet
                        </Link>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div
                onClick={() => {
                  setPaymentMethod("wallet");
                  setSelectedSavedType("wallet");
                  setSelectedSavedId("wallet");
                }}
                className={`p-3.5 sm:p-4 border rounded-xl cursor-pointer transition-all ${paymentMethod === "wallet" ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/20" : "border-zinc-200 dark:border-zinc-700 hover:bg-gray-50 dark:hover:bg-zinc-800/60"}`}
              >
                <div className="flex items-start sm:items-center gap-3">
                  <input
                    type="radio"
                    name="payment"
                    value="wallet"
                    checked={paymentMethod === "wallet"}
                    onChange={() => {
                      setPaymentMethod("wallet");
                      setSelectedSavedType("wallet");
                      setSelectedSavedId("wallet");
                    }}
                    className="w-4 h-4 mt-1 sm:mt-0 text-emerald-600 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 min-w-0">
                        <Wallet className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-600 shrink-0" />
                        <span className="text-sm sm:text-base font-medium text-gray-900 dark:text-white">Sportify Pay Wallet</span>
                      </div>
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${walletBalance >= grandTotal ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300" : "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300"}`}>
                        ₹{walletBalance.toLocaleString("en-IN")}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 flex-wrap mt-1">
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {walletBalance >= grandTotal
                          ? `Pay ₹${grandTotal.toFixed(2)} directly from your verified wallet balance`
                          : `Need ₹${Math.max(0, grandTotal - walletBalance).toFixed(2)} more — add ₹100–₹10,000 via Razorpay`}
                      </p>
                      <Link
                        href="/profile?tab=wallet"
                        onClick={(event) => event.stopPropagation()}
                        className="shrink-0 text-xs font-bold px-2.5 py-1 rounded-lg bg-emerald-600/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600/20 transition"
                      >
                        Top up
                      </Link>
                    </div>
                  </div>
                </div>

                {paymentMethod === "wallet" && walletBalance < grandTotal && razorpayConfigured !== false && (
                  <div
                    onClick={(event) => event.stopPropagation()}
                    className="mt-3 pt-3 border-t border-emerald-200/80 dark:border-emerald-800/50 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                        ⚡ Add Money via Razorpay (₹100 – ₹10,000)
                      </span>
                      <span className="text-[10px] font-semibold text-gray-500 dark:text-gray-400">
                        UPI / Cards / NetBanking
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {(() => {
                        const shortfall = Math.ceil(Math.max(0, grandTotal - walletBalance));
                        const chips = [100, 500, 1000, 2000, 5000];
                        if (shortfall >= 100 && shortfall <= 10000 && !chips.includes(shortfall)) {
                          return [shortfall, ...chips.slice(0, 4)];
                        }
                        return chips;
                      })().map((amt) => {
                        const isExact = amt === Math.ceil(Math.max(0, grandTotal - walletBalance));
                        return (
                          <button
                            key={amt}
                            type="button"
                            disabled={isToppingUpWallet}
                            onClick={() => void handleInlineWalletTopup(amt)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer disabled:opacity-50 ${
                              isExact
                                ? "bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700"
                                : "bg-white dark:bg-zinc-900 text-gray-800 dark:text-gray-200 border-emerald-300 dark:border-emerald-700 hover:bg-emerald-100 dark:hover:bg-emerald-900/40"
                            }`}
                          >
                            +₹{amt.toLocaleString("en-IN")}{isExact ? " (Exact)" : ""}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-500">₹</span>
                        <input
                          type="number"
                          min={100}
                          max={10000}
                          value={walletTopupAmount}
                          onChange={(e) => setWalletTopupAmount(e.target.value)}
                          placeholder="₹100 – ₹10,000"
                          className="w-full pl-7 pr-3 py-2 text-xs font-bold rounded-lg border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-zinc-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={isToppingUpWallet}
                        onClick={() => void handleInlineWalletTopup()}
                        className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        {isToppingUpWallet ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                        {isToppingUpWallet ? "Opening..." : "Add via Razorpay"}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <label className={`flex items-start sm:items-center gap-3 p-3.5 sm:p-4 border rounded-xl cursor-pointer transition-all ${paymentMethod === "cod" ? "border-orange-500 bg-orange-50 dark:bg-orange-950/20" : "border-zinc-200 dark:border-zinc-700 hover:bg-gray-50 dark:hover:bg-zinc-800/60"}`}>
                <input
                  type="radio"
                  name="payment"
                  value="cod"
                  checked={paymentMethod === "cod"}
                  onChange={(e) => setPaymentMethod(e.target.value as "cod")}
                  className="w-4 h-4 mt-1 sm:mt-0 text-orange-500 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 min-w-0">
                      <IndianRupee className="w-4 h-4 sm:w-5 sm:h-5 text-green-600 shrink-0" />
                      <span className="text-sm sm:text-base font-medium text-gray-900 dark:text-white">Cash on Delivery (COD)</span>
                    </div>
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-green-100 text-green-800 dark:bg-green-950/60 dark:text-green-300">
                      {codFee > 0 ? `+₹${codFee} COD Fee` : "Free COD"}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    {codFee > 0
                      ? `Pay cash at your doorstep (₹${codFee} COD handling fee applies)`
                      : "Pay cash when your parcel arrives at your doorstep"}
                  </p>
                </div>
              </label>
            </div>
          </div>

          {/* Delivery Promise */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-800 p-6">
            <div className="flex flex-wrap gap-6 justify-between">
              <div className="flex items-center gap-3">
                <Truck className="w-5 h-5 text-green-600" />
                <div>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">Express Dispatch</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">1–3 business days across Kashmir Valley</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Shield className="w-5 h-5 text-blue-600" />
                <div>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">Secure Payment</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">100% secure transactions</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <RotateCcw className="w-5 h-5 text-purple-600" />
                <div>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">Easy Replacement</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">7-day easy replacement guarantee</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column - Order Summary */}
        <div className="lg:col-span-1">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-800 p-6 sticky top-24">
            <h2 className="font-bold text-xl text-gray-900 mb-4">Order Summary</h2>

            {/* Cart Items Preview */}
            {cartItems.length > 0 && (
              <div className="mb-4 max-h-56 overflow-y-auto space-y-3 pr-1 border-b pb-4">
                {cartItems.map((item, idx) => {
                  const product = item?.productId && typeof item.productId === "object" ? item.productId : (item as any);
                  if (!product) return null;
                  const price = getItemPrice(item);
                  const prodName = product?.name || "Product";
                  const prodId = product?._id || (item as any)?._id || idx;
                  return (
                    <div key={prodId} className="flex items-center gap-3">
                      <div className="relative w-12 h-12 bg-gray-50 dark:bg-gray-800 rounded-lg overflow-hidden flex-shrink-0 flex items-center justify-center p-1 border border-gray-100 dark:border-gray-700">
                        <ProductImage
                          product={product || item}
                          alt={prodName}
                          sizes="48px"
                          className="object-contain p-0.5"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-gray-800 line-clamp-1">{prodName}</p>
                        <p className="text-xs text-gray-400">Qty: {item.quantity}</p>
                      </div>
                      <span className="text-xs font-semibold text-gray-900">
                        ₹{(price * item.quantity).toLocaleString("en-IN")}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Coupon Code Section */}
            <div className="my-4 pt-3 border-t border-gray-100 dark:border-gray-800">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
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
                      <span className="text-gray-500 text-[11px] block">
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
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Enter Coupon / Spin Code"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    className="flex-1 min-h-[44px] px-3 py-2 text-base sm:text-xs border border-gray-300 dark:border-gray-700 rounded-xl uppercase font-mono tracking-wider bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:border-orange-500"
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
              )}
            </div>

            <div className="space-y-3">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal</span>
                <span>₹{subtotal.toFixed(2)}</span>
              </div>
              {memberDiscountTotal > 0 && (
                <div className="flex justify-between text-amber-700 dark:text-amber-400 font-bold text-sm">
                  <span>Member Extra Discount</span>
                  <span>Included (-₹{memberDiscountTotal.toFixed(2)})</span>
                </div>
              )}
              {appliedCoupon && (
                <div className="flex justify-between text-green-600 font-bold text-sm">
                  <span>Coupon Discount ({appliedCoupon.code})</span>
                  <span>-₹{appliedCoupon.discountAmount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-gray-600 dark:text-gray-300">
                <span>Shipping</span>
                {shippingCost === 0 ? (
                  <span className="text-green-600 font-medium">
                    Free
                    {freeViaMembership
                      ? " (Membership)"
                      : appliedCoupon?.freeShipping
                      ? " (Coupon)"
                      : ""}
                  </span>
                ) : (
                  <span className="font-semibold">₹{shippingCost.toFixed(2)}</span>
                )}
              </div>
              {activeCodFee > 0 && (
                <div className="flex justify-between text-gray-600 dark:text-gray-300">
                  <span>COD Handling Fee</span>
                  <span className="font-semibold text-amber-600">+₹{activeCodFee.toFixed(2)}</span>
                </div>
              )}
              <div className="border-t pt-3 mt-3">
                <div className="flex justify-between font-bold text-lg">
                  <span>Total Amount</span>
                  <span className="text-orange-600 font-extrabold">₹{grandTotal.toFixed(2)}</span>
                </div>
              </div>
            </div>

            <div className="mt-4 p-3 bg-gray-50 dark:bg-zinc-800 rounded-lg border border-transparent dark:border-zinc-700">
              <p className="text-xs text-gray-500 dark:text-gray-400">Estimated Delivery</p>
              <p className="text-sm font-medium text-gray-900 dark:text-white">{deliveryDate}</p>
            </div>

            {!selectedAddress && cartItems.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (addresses.length === 0) {
                    setShowAddressModal(true);
                  } else {
                    document.getElementById("checkout-address-section")?.scrollIntoView({ behavior: "smooth" });
                  }
                }}
                className="w-full mt-4 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/60 text-left text-xs font-semibold text-amber-800 dark:text-amber-200 flex items-center gap-2 hover:bg-amber-100 dark:hover:bg-amber-950/60 transition cursor-pointer"
              >
                <MapPin className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  {addresses.length === 0
                    ? "Delivery address missing — click here to add your address and place this order."
                    : "Please select a delivery address above to enable Place Order."}
                </span>
              </button>
            )}

            <button
              onClick={handlePayment}
              disabled={
                loading ||
                cartItems.length === 0 ||
                !selectedAddress ||
                hasUnavailableItems ||
                (paymentMethod === "wallet" && walletBalance < grandTotal) ||
                (paymentMethod === "razorpay" && onlinePaymentUnavailable)
              }
              className="sk-btn-primary w-full mt-6 py-3 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Processing...
                </>
              ) : !selectedAddress && cartItems.length > 0 ? (
                <>
                  <MapPin className="w-5 h-5" />
                  {addresses.length === 0 ? "Add Delivery Address First" : "Select Delivery Address First"}
                </>
              ) : paymentMethod === "cod" ? (
                <>
                  <IndianRupee className="w-5 h-5" />
                  Place Order (COD • ₹{grandTotal.toFixed(0)})
                </>
              ) : paymentMethod === "wallet" ? (
                <>
                  <Wallet className="w-5 h-5" />
                  {walletBalance >= grandTotal
                    ? `Pay from Wallet • ₹${grandTotal.toFixed(2)}`
                    : "Insufficient Wallet Balance"}
                </>
              ) : (
                <>
                  <CreditCard className="w-5 h-5" />
                  Pay ₹{grandTotal.toFixed(2)}
                </>
              )}
            </button>

            <p className="text-xs text-gray-500 text-center mt-4">
              By placing your order, you agree to our Terms of Service and Privacy Policy
            </p>
          </div>
        </div>
      </div>
    </div>

    {/* Address Modal */}
    {showAddressModal && (
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-start sm:items-center justify-center z-[120] p-3 pt-6 sm:p-4 overflow-y-auto"
        onClick={() => setShowAddressModal(false)}
      >
        <div
          className="bg-white rounded-2xl max-w-md w-full max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="sticky top-0 bg-white border-b px-5 py-3.5 flex justify-between items-center z-10 shrink-0">
            <h2 className="text-lg font-bold text-gray-900">Add New Address</h2>
            <button
              type="button"
              onClick={() => setShowAddressModal(false)}
              aria-label="Close address modal"
              className="p-2 hover:bg-gray-100 rounded-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="p-5 overflow-y-auto flex-1">

            <button
              type="button"
              onClick={getCurrentLocation}
              disabled={isGettingLocation}
              className="w-full mb-4 bg-gradient-to-r from-blue-500 to-blue-600 text-white py-3 rounded-xl flex items-center justify-center gap-2 hover:from-blue-600 hover:to-blue-700 transition-all duration-300 shadow-md cursor-pointer"
            >
              {isGettingLocation ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Getting Location...
                </>
              ) : (
                <>
                  <MapPin className="w-5 h-5" />
                  Use My Current Location
                </>
              )}
            </button>

            {locationError && (
              <p className="text-red-500 text-xs text-center mb-3">{locationError}</p>
            )}

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">First Name *</label>
                  <input
                    type="text"
                    placeholder="First Name"
                    value={addressForm.firstName}
                    onChange={(e) => setAddressForm({ ...addressForm, firstName: e.target.value })}
                    className="w-full p-3 border rounded-lg focus:ring-2 focus:ring-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Last Name</label>
                  <input
                    type="text"
                    placeholder="Last Name"
                    value={addressForm.lastName}
                    onChange={(e) => setAddressForm({ ...addressForm, lastName: e.target.value })}
                    className="w-full p-3 border rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Mobile Number *</label>
                <input
                  type="tel"
                  placeholder="Enter mobile number"
                  value={addressForm.mobile}
                  onChange={(e) => setAddressForm({ ...addressForm, mobile: e.target.value })}
                  className="w-full p-3 border rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <input
                    type="email"
                    placeholder="Enter email address"
                    value={addressForm.email}
                    onChange={(e) => setAddressForm({ ...addressForm, email: e.target.value })}
                    className="w-full pl-10 pr-4 p-3 border rounded-lg focus:ring-2 focus:ring-orange-500"
                  />
                </div>
                <p className="text-xs text-gray-400 mt-1">We'll send order confirmation to this email</p>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Street Address *</label>
                <input
                  type="text"
                  placeholder="House number, building, street"
                  value={addressForm.street}
                  onChange={(e) => setAddressForm({ ...addressForm, street: e.target.value })}
                  className="w-full p-3 border rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Landmark (Optional)</label>
                <input
                  type="text"
                  placeholder="Near any landmark"
                  value={addressForm.landmark}
                  onChange={(e) => setAddressForm({ ...addressForm, landmark: e.target.value })}
                  className="w-full p-3 border rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">City *</label>
                  <input
                    type="text"
                    placeholder="City"
                    value={addressForm.city}
                    onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })}
                    className="w-full min-h-[44px] p-3 text-base sm:text-sm border rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">State *</label>
                  <input
                    type="text"
                    placeholder="State"
                    value={addressForm.state}
                    onChange={(e) => setAddressForm({ ...addressForm, state: e.target.value })}
                    className="w-full min-h-[44px] p-3 text-base sm:text-sm border rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Pincode *</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="Pincode"
                    value={addressForm.pincode}
                    onChange={(e) => setAddressForm({ ...addressForm, pincode: e.target.value.replace(/\D/g, "").slice(0, 6) })}
                    className="w-full min-h-[44px] p-3 text-base sm:text-sm border rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Address Type</label>
                  <select
                    value={addressForm.addressType}
                    onChange={(e) => setAddressForm({ ...addressForm, addressType: e.target.value })}
                    className="w-full min-h-[44px] p-3 text-base sm:text-sm border rounded-lg"
                  >
                    <option value="home">🏠 Home</option>
                    <option value="work">💼 Work</option>
                    <option value="other">📍 Other</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={addressForm.isDefault}
                  onChange={(e) => setAddressForm({ ...addressForm, isDefault: e.target.checked })}
                  className="w-4 h-4 text-orange-500"
                />
                <span className="text-sm">Set as default address</span>
              </label>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowAddressModal(false)}
                className="flex-1 py-3 border rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={saveAddress}
                disabled={savingAddress}
                className="flex-1 bg-orange-500 text-white py-3 rounded-lg hover:bg-orange-600 disabled:opacity-50"
              >
                {savingAddress ? "Saving..." : "Save Address"}
              </button>
            </div>
          </div>
        </div>
      </div>
    )}
    {/* Mobile Fixed Sticky Place Order Bar */}
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-[45] bg-white dark:bg-[#0F172A] border-t border-slate-200 dark:border-slate-800 px-3 py-2.5 shadow-[0_-4px_20px_rgba(15,23,42,0.12)] safe-bottom">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold text-[#64748B] dark:text-slate-300 truncate">
            {paymentMethod === "cod"
              ? "Cash on Delivery"
              : paymentMethod === "wallet"
              ? "Sportify Pay Wallet"
              : tempSavedCheckoutEnabled
              ? "Saved Payment (Express)"
              : "Online / UPI"}
          </p>
          <p className="text-base font-black text-[#0F172A] dark:text-white leading-tight">
            ₹{grandTotal.toFixed(0)}
          </p>
        </div>
        <button
          type="button"
          onClick={handlePayment}
          disabled={
            loading ||
            cartItems.length === 0 ||
            !selectedAddress ||
            hasUnavailableItems ||
            (paymentMethod === "wallet" && walletBalance < grandTotal) ||
            (paymentMethod === "razorpay" && onlinePaymentUnavailable)
          }
          className="sk-btn-primary px-5 py-2.5 min-h-[48px] text-sm font-extrabold flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer shrink-0"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : !selectedAddress && cartItems.length > 0 ? (
            <span>Add Address</span>
          ) : paymentMethod === "cod" ? (
            <span>Place Order</span>
          ) : paymentMethod === "wallet" ? (
            <span>{walletBalance >= grandTotal ? `Pay Wallet` : "Low Balance"}</span>
          ) : (
            <span>Pay ₹{grandTotal.toFixed(0)}</span>
          )}
        </button>
      </div>
    </div>
  </div>
);
}
