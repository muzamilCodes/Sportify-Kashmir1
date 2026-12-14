"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  ChevronRight,
  Clock,
  Shield,
  Truck,
} from "lucide-react";
import toast from "react-hot-toast";
import ProductCard from "@/components/ProductCard";
import { ProductGridSkeleton } from "@/components/shared/SkeletonLoaders";
import { resolveProductImage } from "@/lib/imageHelper";
import { cachedJson, setCachedJson } from "@/lib/clientCache";
import { isProductInStock } from "@/lib/storeConfig";
import { useLanguage } from "@/context/LanguageContext";

export interface HomeProduct {
  _id: string;
  name: string;
  description: string;
  price: number;
  discount?: number;
  rating?: number;
  reviewCount?: number;
  productImgUrls: string[];
  colors: string[];
  sizes: string[];
  isAvailable: boolean;
  isArchived?: boolean;
  stock: number;
  category?: { _id: string; name: string } | string;
  onSale?: boolean;
  createdAt: string;
}

interface HomeClientProps {
  initialProducts?: HomeProduct[];
  initialCategories?: any[];
  initialPosts?: any[];
}

function deriveSections(rawList: HomeProduct[]) {
  const availableProducts = rawList.filter((product) => isProductInStock(product));

  const sortedNewest = [...availableProducts].sort(
    (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  );

  // Reserve up to 5 discounted products for Deals when possible so Featured shows 10 all-sports items (2 rows of 5)
  const allDiscounted = sortedNewest.filter((p) => p.onSale === true || (p.discount ?? 0) > 0);
  const reservedDealIds = new Set(
    allDiscounted.length >= 5 && sortedNewest.length >= 15
      ? allDiscounted.slice(0, 5).map((p) => p._id)
      : []
  );
  const featuredPool = sortedNewest.filter((p) => !reservedDealIds.has(p._id));

  // Round-robin across ALL sports categories so Featured showcases 10 diverse items (2 rows of 5 on desktop)
  const byCategory = new Map<string, HomeProduct[]>();
  for (const item of featuredPool) {
    const catName = (typeof item.category === "object" ? item.category?.name : item.category) || "Sports";
    const key = catName.toLowerCase();
    if (!byCategory.has(key)) byCategory.set(key, []);
    byCategory.get(key)!.push(item);
  }
  const diverseFeatured: HomeProduct[] = [];
  const buckets = Array.from(byCategory.values());
  let round = 0;
  while (diverseFeatured.length < 10) {
    let added = false;
    for (const bucket of buckets) {
      if (bucket[round]) {
        diverseFeatured.push(bucket[round]);
        added = true;
        if (diverseFeatured.length >= 10) break;
      }
    }
    if (!added) break;
    round++;
  }

  const featuredProducts = diverseFeatured.length > 0 ? diverseFeatured : featuredPool.slice(0, 10);
  const featuredIds = new Set(featuredProducts.map((p) => p._id));

  // Deals section excludes Featured items and shows 5-per-row (5 or 10 items) when at least 4 exist
  const disjointPool = sortedNewest.filter((p) => !featuredIds.has(p._id));
  const discountedDisjoint = disjointPool.filter((p) => p.onSale === true || (p.discount ?? 0) > 0);
  const saleProducts =
    discountedDisjoint.length >= 10
      ? discountedDisjoint.slice(0, 10)
      : discountedDisjoint.length >= 5
      ? discountedDisjoint.slice(0, 5)
      : discountedDisjoint.length >= 4
      ? discountedDisjoint.slice(0, 5)
      : [];

  return {
    availableProducts,
    featuredProducts,
    saleProducts,
  };
}

export default function HomeClient({
  initialProducts = [],
  initialCategories = [],
  initialPosts = [],
}: HomeClientProps) {
  const router = useRouter();
  const { t } = useLanguage();
  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  const initialSections = deriveSections(initialProducts);
  const [products, setProducts] = useState<HomeProduct[]>(initialSections.availableProducts);
  const [featuredProducts, setFeaturedProducts] = useState<HomeProduct[]>(initialSections.featuredProducts);
  const [saleProducts, setSaleProducts] = useState<HomeProduct[]>(initialSections.saleProducts);
  const [loading, setLoading] = useState<boolean>(initialProducts.length === 0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [wishlist, setWishlist] = useState<string[]>([]);

  const getImageUrl = (imgUrl: string) => resolveProductImage(imgUrl, API_URL);

  const calculateDiscountedPrice = (price: number, discount?: number) => {
    if (discount && discount > 0) {
      return price - (price * discount) / 100;
    }
    return price;
  };

  const fetchProducts = async () => {
    try {
      if (products.length === 0) setLoading(true);
      setLoadError(null);
      const result = await cachedJson<any>(`${API_URL}/product/getAll`);

      if (result?.success && result.data) {
        const rawList: HomeProduct[] = Array.isArray(result.data)
          ? result.data
          : result.data?.items || [];
        rawList.forEach((p) => {
          if (p?._id) {
            setCachedJson(`${API_URL}/product/get/${p._id}`, { success: true, data: p }, 120_000);
          }
        });
        const derived = deriveSections(rawList);
        setProducts(derived.availableProducts);
        setFeaturedProducts(derived.featuredProducts);
        setSaleProducts(derived.saleProducts);
      } else if (products.length === 0) {
        setLoadError("Unable to connect to the store server to load products.");
      }
    } catch (error) {
      console.error("Error fetching products:", error);
      if (products.length === 0) {
        setLoadError("Unable to connect to the store server to load products.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cacheTimer: ReturnType<typeof setTimeout> | undefined;
    if (initialProducts.length > 0) {
      cacheTimer = setTimeout(() => {
        initialProducts.forEach((p) => {
          if (p?._id) {
            setCachedJson(`${API_URL}/product/get/${p._id}`, { success: true, data: p }, 120_000);
          }
        });
        setCachedJson(`${API_URL}/product/getAll`, { success: true, data: initialProducts }, 60_000);
        if (initialCategories.length > 0) {
          setCachedJson(`${API_URL}/category/all`, { success: true, data: initialCategories }, 60_000);
        }
        if (initialPosts.length > 0) {
          setCachedJson(`${API_URL}/posts/getAll`, { success: true, posts: initialPosts }, 60_000);
        }
      }, 1500);
    } else {
      void fetchProducts();
    }

    const savedWishlist = localStorage.getItem("wishlist");
    if (savedWishlist) {
      try {
        setWishlist(JSON.parse(savedWishlist));
      } catch {
        setWishlist([]);
      }
    }
    return () => {
      if (cacheTimer) clearTimeout(cacheTimer);
    };
  }, [API_URL]);

  const toggleWishlist = (productId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const updatedWishlist = wishlist.includes(productId)
      ? wishlist.filter((id) => id !== productId)
      : [...wishlist, productId];
    toast.success(wishlist.includes(productId) ? "Removed from wishlist" : "Added to wishlist");

    setWishlist(updatedWishlist);
    localStorage.setItem("wishlist", JSON.stringify(updatedWishlist));
  };

  const handleAddToCart = async (productId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const token = localStorage.getItem("token");
    if (!token) {
      toast.error("Please login to add items to cart");
      router.push("/login");
      return;
    }

    try {
      const response = await fetch(`${API_URL}/cart/addtoCart/${productId}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ productId, quantity: 1 }),
      });

      const data = await response.json();
      if (data.success) {
        toast.success("Added to cart!");
        window.dispatchEvent(new Event("cartUpdated"));
      } else {
        toast.error(data.message || "Failed to add to cart");
      }
    } catch (error) {
      console.error("Error adding to cart:", error);
      toast.error("Network error. Try again.");
    }
  };

  const handleBuyNow = async (productId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const token = localStorage.getItem("token");
    if (!token) {
      toast.error("Please login to proceed to checkout");
      router.push("/login");
      return;
    }

    try {
      const response = await fetch(`${API_URL}/cart/addtoCart/${productId}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ productId, quantity: 1 }),
      });

      const data = await response.json();
      if (data.success) {
        window.dispatchEvent(new Event("cartUpdated"));
        router.push("/checkout");
      } else {
        toast.error(data.message || "Failed to process");
      }
    } catch (error) {
      console.error("Error with buy now:", error);
      toast.error("Network error. Try again.");
    }
  };

  return (
    <div className="space-y-6 md:space-y-8 pb-12">
      {/* 3. Featured Bats Section */}
      <section aria-labelledby="featured-bats-heading" className="cv-auto">
          <div className="flex justify-between items-end mb-5 gap-3">
            <div>
              <h2 id="featured-bats-heading" className="sk-section-title text-[22px] sm:text-[26px] md:text-[30px] text-[#0F172A] dark:text-white">
                {t("home.featuredSports", "Featured Sports Gear")}
              </h2>
              <p className="text-[13px] sm:text-[14px] text-[#64748B] dark:text-slate-400 mt-0.5">
                Top-selling equipment across Cricket, Football, Badminton, Cycling &amp; more
              </p>
            </div>
            <Link
              href="/products"
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-[#F97316] hover:underline group shrink-0 min-h-[44px]"
            >
              <span>{t("home.viewAll", "View All")}</span>
              <ChevronRight size={16} className="group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>

          {loading ? (
            <ProductGridSkeleton count={10} />
          ) : featuredProducts.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4 items-stretch">
              {featuredProducts.map((product, idx) => {
                const discountedPrice = calculateDiscountedPrice(product.price, product.discount);
                const hasDiscount = (product.discount ?? 0) > 0;

                return (
                  <ProductCard
                    key={product._id}
                    product={product}
                    priority={idx < 2}
                    discountedPrice={discountedPrice}
                    hasDiscount={hasDiscount}
                    wishlist={wishlist}
                    getImageUrl={getImageUrl}
                    handleAddToCart={handleAddToCart}
                    handleBuyNow={handleBuyNow}
                    toggleWishlist={toggleWishlist}
                  />
                );
              })}
            </div>
          ) : (
            <div className="text-center py-12 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 px-4">
              <p className="text-zinc-600 dark:text-zinc-300 text-sm font-medium">
                {loadError || "No featured products available at the moment."}
              </p>
              {loadError && (
                <button
                  type="button"
                  onClick={fetchProducts}
                  className="mt-3 inline-flex items-center px-4 py-2 text-xs font-bold rounded-xl bg-orange-500 text-white hover:bg-orange-600 transition cursor-pointer"
                >
                  Retry Loading Products
                </button>
              )}
            </div>
          )}
        </section>

        {/* 4. Deals & Sports Gear Section (Strictly distinct products) */}
        {saleProducts.length > 0 && (
          <section aria-labelledby="deals-heading" className="cv-auto">
            <div className="flex justify-between items-end mb-5 gap-3">
              <div>
                <h2 id="deals-heading" className="sk-section-title text-[22px] sm:text-[26px] md:text-[30px] text-[#0F172A] dark:text-white">
                  {t("home.specialDeals", "Sports Gear & Season Deals")}
                </h2>
                <p className="text-[13px] sm:text-[14px] text-[#64748B] dark:text-slate-400 mt-0.5">
                  {t("home.specialDealsSub", "Transparent pricing across in-stock equipment")}
                </p>
              </div>
              <Link
                href="/sale"
                className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-[#F97316] hover:underline group shrink-0 min-h-[44px]"
              >
                <span>Explore All Deals</span>
                <ChevronRight size={16} className="group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4 items-stretch">
              {saleProducts.map((product) => {
                const discountedPrice = calculateDiscountedPrice(product.price, product.discount);
                const hasDiscount = (product.discount ?? 0) > 0;

                return (
                  <ProductCard
                    key={product._id}
                    product={product}
                    discountedPrice={discountedPrice}
                    hasDiscount={hasDiscount}
                    wishlist={wishlist}
                    getImageUrl={getImageUrl}
                    handleAddToCart={handleAddToCart}
                    handleBuyNow={handleBuyNow}
                    toggleWishlist={toggleWishlist}
                  />
                );
              })}
            </div>
          </section>
        )}

        {/* 5. Why Choose Us Grid */}
        <section aria-labelledby="why-choose-heading" className="pt-6 border-t border-zinc-200 dark:border-zinc-800 cv-auto">
          <div className="mb-5">
            <h2 id="why-choose-heading" className="sk-section-title text-xl sm:text-2xl text-[#0F172A] dark:text-[#F8FAFC]">
              {t("home.whyChoose", "Why Choose Sportify Kashmir")}
            </h2>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800/80 flex items-start gap-3.5 shadow-xs">
              <div className="w-10 h-10 rounded-lg bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
                <Truck size={20} />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-white">
                  {t("features.fastDelivery.title")}
                </h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-0.5 leading-snug">
                  {t("features.fastDelivery.desc")}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800/80 flex items-start gap-3.5 shadow-xs">
              <div className="w-10 h-10 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Shield size={20} />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-white">
                  {t("features.genuineGear.title")}
                </h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-0.5 leading-snug">
                  {t("features.genuineGear.desc")}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800/80 flex items-start gap-3.5 shadow-xs">
              <div className="w-10 h-10 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <Clock size={20} />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-white">
                  {t("features.support.title")}
                </h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-0.5 leading-snug">
                  {t("features.support.desc")}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800/80 flex items-start gap-3.5 shadow-xs">
              <div className="w-10 h-10 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                <Award size={20} />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-white">
                  {t("features.authenticWillow.title")}
                </h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-0.5 leading-snug">
                  {t("features.authenticWillow.desc")}
                </p>
              </div>
            </div>
          </div>
        </section>
    </div>
  );
}
