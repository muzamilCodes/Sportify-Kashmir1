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
    <article className="sk-product-card group h-full flex flex-col justify-between bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
      <Link
        href={`/product/${product._id}`}
        onMouseEnter={primeProductCache}
        onTouchStart={primeProductCache}
        onClick={primeProductCache}
        className="flex flex-col flex-1"
      >
        {/* Clean Neutral Studio Product Frame */}
        <div className="relative aspect-square w-full bg-[#F4F4F5] dark:bg-[#1E293B] overflow-hidden">
          <ProductImage
            product={product}
            src={finalImageUrl}
            alt={product.name}
            priority={priority}
            fill
            sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover object-center group-hover:scale-105 transition-transform duration-300 ease-out"
          />

          {/* Single Restrained Brand Orange Discount Badge Top Left */}
          {isDiscounted && discountPercent > 0 && (
            <span className="absolute top-3 left-3 bg-[#F97316] text-[#0F172A] text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-md tracking-wide">
              -{discountPercent}%
            </span>
          )}

          {/* Quiet Frosted Wishlist & Compare Icons Top Right */}
          <div className="absolute top-2.5 right-2.5 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={onToggleWishlist}
              aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
              className={`w-8 h-8 flex items-center justify-center rounded-full shadow-xs border transition cursor-pointer ${
                isWishlisted
                  ? "bg-[#F97316] border-[#F97316] text-[#0F172A]"
                  : "bg-white/90 dark:bg-slate-900/90 border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-[#F97316]"
              }`}
            >
              <Heart
                size={14}
                className={isWishlisted ? "fill-[#0F172A] text-[#0F172A]" : ""}
              />
            </button>
            <button
              type="button"
              onClick={onToggleCompare}
              aria-label={inCompare ? `Remove ${product.name} from comparison` : `Add ${product.name} to comparison`}
              title={inCompare ? "Remove from compare" : "Compare product"}
              className={`w-8 h-8 flex items-center justify-center rounded-full shadow-xs border transition cursor-pointer ${
                inCompare
                  ? "bg-[#0F172A] border-[#0F172A] text-white dark:bg-[#F97316] dark:border-[#F97316] dark:text-[#0F172A]"
                  : "bg-white/90 dark:bg-slate-900/90 border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-[#F97316]"
              }`}
            >
              <GitCompare size={14} />
            </button>
          </div>
        </div>

        {/* Clean Minimal Product Body */}
        <div className="p-3 sm:p-4 flex flex-col flex-1 justify-between gap-2">
          <div>
            <h3 className="product-title font-display font-semibold text-xs sm:text-sm text-[#0F172A] dark:text-[#F8FAFC] line-clamp-2 min-h-[2.4rem] leading-snug group-hover:text-[#F97316] transition-colors">
              {product.name}
            </h3>

            {realReviewCount > 0 && realRating > 0 ? (
              <div className="flex items-center gap-1 mt-1.5" aria-label={`Rating: ${realRating.toFixed(1)} out of 5 stars`}>
                <Star size={12} className="fill-[#F97316] text-[#F97316]" />
                <span className="text-[11px] font-semibold text-[#0F172A] dark:text-slate-200">
                  {realRating.toFixed(1)}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  ({realReviewCount})
                </span>
              </div>
            ) : (
              <p className="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                {t("product.noReviews", "No reviews yet")}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <PriceDisplay price={product.price} discount={discountPercent} size="md" />

            <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-400">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isAvailable ? "bg-[#F97316]" : "bg-[#DC2626]"
                }`}
                aria-hidden="true"
              />
              <span>
                {isAvailable ? t("product.inStock", "In Stock") : t("product.outOfStock", "Out of Stock")}
              </span>
            </p>
          </div>
        </div>
      </Link>

      {/* Clean Unified Action Bar (Equal 50/50 Size for Add to Cart & Buy Now) */}
      <div className="px-2.5 pb-3 sm:px-4 sm:pb-4 pt-0 mt-auto">
        {!isAvailable ? (
          <div className="space-y-1.5">
            <button
              type="button"
              disabled
              aria-label={`${product.name} is out of stock`}
              className="w-full min-h-[42px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-semibold text-xs cursor-not-allowed flex items-center justify-center"
            >
              {t("product.outOfStock", "Out of Stock")}
            </button>
            <a
              href={notifyWhatsAppHref}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-1 text-[11px] font-semibold text-[#F97316] hover:underline flex items-center justify-center gap-1"
            >
              <MessageCircle size={12} />
              <span>Notify me on WhatsApp</span>
            </a>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
            {justAdded ? (
              <button
                type="button"
                disabled
                className="w-full h-10 sm:h-11 rounded-xl bg-[#F97316] text-[#0F172A] font-bold text-[10px] sm:text-xs flex items-center justify-center gap-1 whitespace-nowrap px-1.5"
              >
                <Check size={13} className="shrink-0" />
                <span>Added</span>
              </button>
            ) : qtyInCart > 0 ? (
              <div className="w-full h-10 sm:h-11 rounded-xl border border-[#0F172A] dark:border-[#F97316] bg-slate-50 dark:bg-slate-900 flex items-center justify-between overflow-hidden">
                <button
                  type="button"
                  disabled={isUpdatingQty}
                  onClick={(e) => onUpdateCartQty(qtyInCart - 1, e)}
                  aria-label={`Decrease quantity of ${product.name}`}
                  className="min-w-[24px] sm:min-w-[28px] h-full flex items-center justify-center bg-[#0F172A] dark:bg-[#F97316] hover:opacity-90 text-white dark:text-[#0F172A] transition cursor-pointer disabled:opacity-60"
                >
                  <Minus size={12} />
                </button>
                <span className="text-[11px] sm:text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] px-0.5">
                  {isUpdatingQty ? <Loader2 size={12} className="animate-spin" /> : qtyInCart}
                </span>
                <button
                  type="button"
                  disabled={isUpdatingQty}
                  onClick={(e) => onUpdateCartQty(qtyInCart + 1, e)}
                  aria-label={`Increase quantity of ${product.name}`}
                  className="min-w-[24px] sm:min-w-[28px] h-full flex items-center justify-center bg-[#0F172A] dark:bg-[#F97316] hover:opacity-90 text-white dark:text-[#0F172A] transition cursor-pointer disabled:opacity-60"
                >
                  <Plus size={12} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onAddToCart}
                disabled={isAddingToCart}
                aria-label={`Add ${product.name} to cart`}
                className="sk-btn-cart w-full !min-h-0 h-10 sm:h-11 text-[10px] sm:text-xs flex items-center justify-center gap-1 cursor-pointer disabled:opacity-70 whitespace-nowrap px-1 sm:px-2"
              >
                {isAddingToCart ? (
                  <Loader2 size={12} className="animate-spin shrink-0" />
                ) : (
                  <ShoppingCart size={12} className="shrink-0 hidden min-[375px]:inline-block" />
                )}
                <span>{t("product.addToCart", "Add to Cart")}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onBuyNow}
              disabled={isBuyingNow}
              aria-label={`Buy ${product.name} now`}
              className="sk-btn-secondary w-full !min-h-0 h-10 sm:h-11 text-[10px] sm:text-xs flex items-center justify-center gap-1 cursor-pointer disabled:opacity-70 whitespace-nowrap px-1 sm:px-2"
            >
              {isBuyingNow ? (
                <Loader2 size={12} className="animate-spin shrink-0" />
              ) : (
                <Zap size={12} className="text-[#F97316] shrink-0 hidden min-[375px]:inline-block" />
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
