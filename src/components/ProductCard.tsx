"use client";

import React, { useState, useRef, useEffect } from "react";
import { ShoppingCart, Zap, Star, Heart, Loader2, Check, Minus, Plus, MessageCircle, GitCompare } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { resolveProductImage } from "@/lib/imageHelper";
import { setCachedJson } from "@/lib/clientCache";
import { STORE_CONFIG, calculateProductPricing, buildWhatsAppUrl } from "@/lib/storeConfig";
import PriceDisplay from "@/components/shared/PriceDisplay";
import ProductImage from "@/components/ProductImage";
import { useLanguage } from "@/context/LanguageContext";
import { useCartCount } from "@/components/providers/CartCountProvider";

export interface ProductItem {
  _id: string;
  name: string;
  description?: string;
  price: number;
  discount?: number;
  productImgUrls?: string[];
  images?: string[];
  category?: { _id: string; name: string } | string;
  isAvailable?: boolean;
  stock?: number;
  rating?: number;
  reviewCount?: number;
  onSale?: boolean;
}

interface ProductCardProps {
  product: ProductItem;
  showCategory?: boolean;
  discountedPrice?: number;
  hasDiscount?: boolean;
  wishlist?: string[];
  priority?: boolean;
  getImageUrl?: (url: string) => string;
  handleAddToCart?: (id: string, e: React.MouseEvent) => Promise<void> | void;
  handleBuyNow?: (id: string, e: React.MouseEvent) => Promise<void> | void;
  toggleWishlist?: (id: string, e: React.MouseEvent) => void;
}

export function showCartAddedToast() {
  toast.success(
    (toastInstance) => (
      <div className="flex items-center gap-3 text-sm font-medium">
        <span>Added to cart</span>
        <Link
          href="/cart"
          onClick={() => toast.dismiss(toastInstance.id)}
          className="font-bold text-[#F97316] underline underline-offset-2 whitespace-nowrap"
        >
          View Cart
        </Link>
      </div>
    ),
    { id: "cart-added-toast", duration: 3200 }
  );
}

function ProductCardComponent({
  product,
  wishlist = [],
  priority = false,
  getImageUrl: customGetImageUrl,
  handleAddToCart: customAddToCart,
  handleBuyNow: customBuyNow,
  toggleWishlist: customToggleWishlist,
}: ProductCardProps) {
  const router = useRouter();
  const { t } = useLanguage();
  const { cartQuantities } = useCartCount();

  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [isBuyingNow, setIsBuyingNow] = useState(false);
  const [isUpdatingQty, setIsUpdatingQty] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [localWishlist, setLocalWishlist] = useState<string[]>(wishlist);
  const [inCompare, setInCompare] = useState(false);
  const addedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setLocalWishlist(wishlist);
  }, [wishlist]);

  useEffect(() => {
    const syncCompare = () => {
      try {
        const list = JSON.parse(localStorage.getItem("compareProducts") || "[]") as string[];
        setInCompare(list.includes(product._id));
      } catch {
        setInCompare(false);
      }
    };
    syncCompare();
    window.addEventListener("compareUpdated", syncCompare);
    window.addEventListener("storage", syncCompare);
    return () => {
      if (addedTimerRef.current) clearTimeout(addedTimerRef.current);
      window.removeEventListener("compareUpdated", syncCompare);
      window.removeEventListener("storage", syncCompare);
    };
  }, [product._id]);

  const onToggleCompare = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const current = JSON.parse(localStorage.getItem("compareProducts") || "[]") as string[];
      let updated: string[];
      if (current.includes(product._id)) {
        updated = current.filter((id) => id !== product._id);
        toast.success("Removed from compare");
      } else {
        if (current.length >= 4) {
          toast.error("You can compare up to 4 products at a time");
          return;
        }
        updated = [...current, product._id];
        toast.success("Added to compare");
      }
      localStorage.setItem("compareProducts", JSON.stringify(updated));
      setInCompare(updated.includes(product._id));
      window.dispatchEvent(new Event("compareUpdated"));
    } catch {
      toast.error("Could not update comparison list");
    }
  };

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  const pricing = calculateProductPricing(product.price, product.discount);
  const discountPercent = pricing.discountPercent;
  const isDiscounted = pricing.isDiscounted;
  const qtyInCart = cartQuantities[String(product._id)] || 0;

  const isWishlisted = (localWishlist.length > 0 ? localWishlist : wishlist).includes(product._id);

  const finalImageUrl = customGetImageUrl
    ? customGetImageUrl(product.productImgUrls?.[0] || "") || resolveProductImage(product)
    : resolveProductImage(product);

  const isAvailable =
    product.isAvailable !== false &&
    (product.stock === undefined || product.stock === null || Number(product.stock) > 0);
  const realReviewCount = Number(product.reviewCount || 0);
  const realRating = Number(product.rating || 0);

  const triggerAddedState = () => {
    showCartAddedToast();
    setJustAdded(true);
    if (addedTimerRef.current) clearTimeout(addedTimerRef.current);
    addedTimerRef.current = setTimeout(() => setJustAdded(false), 1500);
  };

  // Reuse existing Add to Cart handler
  const onAddToCart = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAvailable || isAddingToCart) return;

    if (customAddToCart) {
      let succeeded = false;
      const onCartUpdated = () => {
        succeeded = true;
      };
      window.addEventListener("cartUpdated", onCartUpdated);
      setIsAddingToCart(true);
      try {
        await customAddToCart(product._id, e);
      } finally {
        window.removeEventListener("cartUpdated", onCartUpdated);
        setIsAddingToCart(false);
      }
      if (succeeded) {
        triggerAddedState();
      }
      return;
    }

    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (!token) {
      toast.error("Please login to add items to cart");
      router.push("/login");
      return;
    }

    setIsAddingToCart(true);
    try {
      const response = await fetch(`${API_URL}/cart/addtoCart/${product._id}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ quantity: 1 }),
      });

      const result = await response.json();
      if (result.success) {
        window.dispatchEvent(new Event("cartUpdated"));
        triggerAddedState();
      } else {
        toast.error(result.message || "Failed to add to cart");
      }
    } catch {
      toast.error("Failed to add to cart");
    } finally {
      setIsAddingToCart(false);
    }
  };

  // Reuse existing Buy Now handler (adds item & redirects straight to /checkout)
  const onBuyNow = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAvailable || isBuyingNow) return;

    if (customBuyNow) {
      setIsBuyingNow(true);
      try {
        await customBuyNow(product._id, e);
      } finally {
        setIsBuyingNow(false);
      }
      return;
    }

    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (!token) {
      toast.error("Please login to proceed to checkout");
      router.push("/login");
      return;
    }

    setIsBuyingNow(true);
    try {
      const response = await fetch(`${API_URL}/cart/addtoCart/${product._id}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ quantity: 1 }),
      });

      const result = await response.json();
      if (result.success) {
        window.dispatchEvent(new Event("cartUpdated"));
        toast.success("Proceeding to checkout...");
        router.push("/checkout");
      } else if (
        typeof result.message === "string" &&
        result.message.includes("available in stock") &&
        (product.stock === undefined || product.stock > 0)
      ) {
        const cartRes = await fetch(`${API_URL}/cart/getCart`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const cartData = await cartRes.json();
        const inCart = (cartData?.data?.products || []).some(
          (item: any) => String(item?.productId?._id || item?.productId) === String(product._id)
        );
        if (inCart) {
          toast.success("Proceeding to checkout...");
          router.push("/checkout");
        } else {
          toast.error(result.message);
        }
      } else {
        toast.error(result.message || "Could not proceed to checkout");
      }
    } catch {
      toast.error("Could not proceed to checkout");
    } finally {
      setIsBuyingNow(false);
    }
  };

  // Inline quantity stepper (- / +) using existing cart API endpoints
  const onUpdateCartQty = async (nextQty: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isUpdatingQty) return;

    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (!token) {
      router.push("/login");
      return;
    }

    setIsUpdatingQty(true);
    try {
      const url =
        nextQty <= 0
          ? `${API_URL}/cart/removeFromCart/${product._id}`
          : `${API_URL}/cart/updateQuantity/${product._id}`;
      const response = await fetch(url, {
        method: nextQty <= 0 ? "GET" : "POST",
        headers:
          nextQty <= 0
            ? { Authorization: `Bearer ${token}` }
            : {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
        body: nextQty <= 0 ? undefined : JSON.stringify({ quantity: nextQty }),
      });
      const result = await response.json();
      if (result.success) {
        window.dispatchEvent(new Event("cartUpdated"));
        if (nextQty <= 0) {
          toast.success("Removed from cart", { id: "cart-added-toast" });
        }
      } else {
        toast.error(result.message || "Could not update quantity");
      }
    } catch {
      toast.error("Could not update quantity");
    } finally {
      setIsUpdatingQty(false);
    }
  };

  const onToggleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (customToggleWishlist) {
      customToggleWishlist(product._id, e);
      return;
    }

    if (typeof window !== "undefined") {
      let saved: string[] = [];
      try {
        saved = JSON.parse(localStorage.getItem("wishlist") || "[]");
      } catch {
        saved = [];
      }

      let updated: string[];
      if (saved.includes(product._id)) {
        updated = saved.filter((id) => id !== product._id);
        toast.success("Removed from wishlist");
      } else {
        updated = [...saved, product._id];
        toast.success("Added to wishlist");
      }
      localStorage.setItem("wishlist", JSON.stringify(updated));
      setLocalWishlist(updated);
    }
  };

  const primeProductCache = () => {
    router.prefetch("/checkout");
    router.prefetch("/cart");
    if (product?._id) {
      setCachedJson(
        `${API_URL}/product/get/${product._id}`,
        { success: true, data: product },
        120_000
      );
    }
  };

  const notifyWhatsAppHref = buildWhatsAppUrl(
    `Hi Sportify Kashmir! Please notify me when "${product.name}" (₹${pricing.finalPrice}) is back in stock.`
  );

  return (
    <article className="sk-product-card group h-full flex flex-col justify-between bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-[12px] overflow-hidden">
      <Link
        href={`/product/${product._id}`}
        onMouseEnter={primeProductCache}
        onTouchStart={primeProductCache}
        onClick={primeProductCache}
        className="flex flex-col flex-1"
      >
        {/* Clean Edge-to-Edge Product Image Area (Zero empty letterbox strips) */}
        <div className="relative aspect-[4/3] w-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <ProductImage
            product={product}
            src={finalImageUrl}
            alt={product.name}
            priority={priority}
            fill
            sizes="(max-width: 768px) 50vw, (max-width: 1024px) 25vw, 20vw"
            className="object-cover object-center group-hover:scale-105 transition-transform duration-300 ease-out"
          />

          {/* Discount Badge Top Left */}
          {isDiscounted && discountPercent > 0 && (
            <span className="absolute top-2 left-2 bg-[#DC2626] text-white text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-md shadow-sm tracking-wide">
              {discountPercent}% OFF
            </span>
          )}

          {/* Small Round Wishlist Heart & Compare Icons Top Right */}
          <div className="absolute top-2 right-2 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={onToggleWishlist}
              aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
              className="w-8 h-8 flex items-center justify-center rounded-full bg-white/95 dark:bg-slate-900/90 shadow-xs border border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-[#DC2626] transition cursor-pointer"
            >
              <Heart
                size={15}
                className={isWishlisted ? "fill-[#DC2626] text-[#DC2626]" : ""}
              />
            </button>
            <button
              type="button"
              onClick={onToggleCompare}
              aria-label={inCompare ? `Remove ${product.name} from comparison` : `Add ${product.name} to comparison`}
              title={inCompare ? "Remove from compare" : "Compare product"}
              className={`w-8 h-8 flex items-center justify-center rounded-full shadow-xs border transition cursor-pointer ${
                inCompare
                  ? "bg-[#F97316] border-[#F97316] text-white"
                  : "bg-white/95 dark:bg-slate-900/90 border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-[#F97316]"
              }`}
            >
              <GitCompare size={14} />
            </button>
          </div>
        </div>

        {/* Product Details */}
        <div className="p-2.5 sm:p-3 flex flex-col flex-1 justify-between gap-1.5">
          <div>
            <h3 className="product-title font-display font-semibold text-xs sm:text-sm text-[#0F172A] dark:text-[#F8FAFC] line-clamp-2 min-h-[2.3rem] sm:min-h-[2.5rem] leading-snug group-hover:text-[#F97316] transition-colors">
              {product.name}
            </h3>

            {realReviewCount > 0 && realRating > 0 ? (
              <div className="flex items-center gap-1 mt-1.5" aria-label={`Rating: ${realRating.toFixed(1)} out of 5 stars`}>
                <div className="flex items-center text-amber-500">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      size={12}
                      className={
                        i < Math.round(realRating)
                          ? "fill-amber-400 text-amber-400"
                          : "fill-slate-200 text-slate-200 dark:fill-slate-700 dark:text-slate-700"
                      }
                    />
                  ))}
                </div>
                <span className="text-[11px] font-semibold text-[#0F172A] dark:text-slate-200">
                  {realRating.toFixed(1)}
                </span>
                <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                  ({realReviewCount})
                </span>
              </div>
            ) : (
              <p className="mt-1.5 text-[11px] font-medium text-[#64748B] dark:text-slate-400">
                {t("product.noReviews", "No reviews yet")}
              </p>
            )}
          </div>

          <div className="space-y-1.5 pt-1">
            <PriceDisplay price={product.price} discount={discountPercent} size="md" />

            <div>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold ${
                  isAvailable
                    ? "bg-emerald-50 text-[#16A34A] dark:bg-emerald-950/50 dark:text-emerald-400"
                    : "bg-red-50 text-[#DC2626] dark:bg-red-950/50 dark:text-red-400"
                }`}
              >
                {isAvailable ? t("product.inStock", "In Stock") : t("product.outOfStock", "Out of Stock")}
              </span>
            </div>
          </div>
        </div>
      </Link>

      {/* Pinned Single-Row Add to Cart & Buy Now Bar across Mobile, Tablet, and Desktop */}
      <div className="px-2 pb-2.5 sm:px-3 sm:pb-3 pt-0 mt-auto">
        {!isAvailable ? (
          <div className="space-y-1.5">
            <button
              type="button"
              disabled
              aria-label={`${product.name} is out of stock`}
              className="w-full min-h-[44px] rounded-[12px] bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold text-xs sm:text-sm cursor-not-allowed flex items-center justify-center"
            >
              {t("product.outOfStock", "Out of Stock")}
            </button>
            <a
              href={notifyWhatsAppHref}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-1.5 text-[11px] sm:text-xs font-bold text-[#16A34A] dark:text-emerald-400 hover:underline flex items-center justify-center gap-1"
            >
              <MessageCircle size={13} />
              <span>Notify me on WhatsApp</span>
            </a>
          </div>
        ) : (
          <div className="grid grid-cols-[1.2fr_1fr] gap-1 sm:gap-1.5">
            {justAdded ? (
              <button
                type="button"
                disabled
                className="w-full h-11 rounded-[12px] bg-[#16A34A] text-white font-bold text-[10.5px] sm:text-xs flex items-center justify-center gap-1 shadow-sm whitespace-nowrap px-1.5"
              >
                <Check size={13} />
                <span>Added ✓</span>
              </button>
            ) : qtyInCart > 0 ? (
              <div className="w-full h-11 rounded-[12px] border-2 border-[#16A34A] bg-emerald-50/70 dark:bg-emerald-950/30 flex items-center justify-between overflow-hidden">
                <button
                  type="button"
                  disabled={isUpdatingQty}
                  onClick={(e) => onUpdateCartQty(qtyInCart - 1, e)}
                  aria-label={`Decrease quantity of ${product.name}`}
                  className="min-w-[26px] sm:min-w-[30px] h-full flex items-center justify-center bg-[#16A34A] hover:bg-[#15803D] text-white transition cursor-pointer disabled:opacity-60"
                >
                  <Minus size={13} />
                </button>
                <span className="text-[11px] sm:text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC] px-0.5">
                  {isUpdatingQty ? <Loader2 size={12} className="animate-spin" /> : qtyInCart}
                </span>
                <button
                  type="button"
                  disabled={isUpdatingQty}
                  onClick={(e) => onUpdateCartQty(qtyInCart + 1, e)}
                  aria-label={`Increase quantity of ${product.name}`}
                  className="min-w-[26px] sm:min-w-[30px] h-full flex items-center justify-center bg-[#16A34A] hover:bg-[#15803D] text-white transition cursor-pointer disabled:opacity-60"
                >
                  <Plus size={13} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onAddToCart}
                disabled={isAddingToCart}
                aria-label={`Add ${product.name} to cart`}
                className="w-full h-11 rounded-[12px] bg-[#16A34A] hover:bg-[#15803D] text-white font-bold text-[10.5px] sm:text-xs flex items-center justify-center gap-1 transition shadow-sm cursor-pointer disabled:opacity-70 whitespace-nowrap px-1.5"
              >
                {isAddingToCart ? (
                  <Loader2 size={12} className="animate-spin shrink-0" />
                ) : (
                  <ShoppingCart size={12} className="shrink-0" />
                )}
                <span>{t("product.addToCart", "Add to Cart")}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onBuyNow}
              disabled={isBuyingNow}
              aria-label={`Buy ${product.name} now`}
              className="w-full h-11 rounded-[12px] bg-[#F97316] hover:bg-[#EA580C] text-[#0F172A] font-extrabold text-[10.5px] sm:text-xs flex items-center justify-center gap-1 transition shadow-sm cursor-pointer disabled:opacity-70 whitespace-nowrap px-1.5"
            >
              {isBuyingNow ? (
                <Loader2 size={12} className="animate-spin shrink-0" />
              ) : (
                <Zap size={12} className="shrink-0" />
              )}
              <span>{t("product.buyNow", "Buy Now")}</span>
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

const ProductCard = React.memo(ProductCardComponent);
export default ProductCard;
