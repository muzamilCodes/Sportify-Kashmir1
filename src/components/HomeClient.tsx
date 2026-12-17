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
  Sparkles,
  Package,
} from "lucide-react";
import toast from "react-hot-toast";
import ProductCard from "@/components/ProductCard";
import ProductImage from "@/components/ProductImage";
import { ProductGridSkeleton } from "@/components/shared/SkeletonLoaders";
import { resolveProductImage } from "@/lib/imageHelper";
import { cachedJson, setCachedJson } from "@/lib/clientCache";
import { calculateProductPricing, isProductInStock } from "@/lib/storeConfig";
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
  brand?: { _id: string; name: string } | string;
  batSpecs?: Record<string, string>;
  onSale?: boolean;
  createdAt: string;
}

interface HomeBrand {
  _id: string;
  name: string;
  image?: string;
  logo?: string;
  description?: string;
}

interface HomeClientProps {
  initialProducts?: HomeProduct[];
  initialCategories?: any[];
  initialPosts?: any[];
  initialBrands?: HomeBrand[];
}

function deriveSections(rawList: HomeProduct[]) {
  const availableProducts = rawList.filter((product) => isProductInStock(product));

  const sortedByPopularity = [...availableProducts].sort((a, b) => {
    const scoreA = Number(a.reviewCount || 0) * 10 + Number(a.rating || 0);
    const scoreB = Number(b.reviewCount || 0) * 10 + Number(b.rating || 0);
    if (scoreB !== scoreA) return scoreB - scoreA;
    return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
  });

  // Reserve up to 5 discounted products for Deals when enough items exist
  const allDiscounted = sortedByPopularity.filter((p) => p.onSale === true || (p.discount ?? 0) > 0);
  const reservedDealIds = new Set(
    allDiscounted.length >= 4 && sortedByPopularity.length >= 12
      ? allDiscounted.slice(0, 5).map((p) => p._id)
      : []
  );
  const featuredPool = sortedByPopularity.filter((p) => !reservedDealIds.has(p._id));

  // Round-robin across sports categories so Best-Selling / Featured shows diverse items (up to 8 for balanced 4-col rows)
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
  while (diverseFeatured.length < 5) {
    let added = false;
    for (const bucket of buckets) {
      if (bucket[round]) {
        diverseFeatured.push(bucket[round]);
        added = true;
        if (diverseFeatured.length >= 5) break;
      }
    }
    if (!added) break;
    round++;
  }

  const featuredProducts = diverseFeatured.length > 0 ? diverseFeatured : featuredPool.slice(0, 5);
  const featuredIds = new Set(featuredProducts.map((p) => p._id));

  // Dedicated Kashmir Willow Collection (prefer cricket/bat/willow items not already duplicated when catalog allows)
  const allWillow = sortedByPopularity.filter((p) => {
    const catName = (typeof p.category === "object" ? p.category?.name : p.category) || "";
    const hasSpecs = Boolean(p.batSpecs?.willowGrade || p.batSpecs?.batSize || p.batSpecs?.handleType);
    return hasSpecs || /\b(willow|bat|cricket)\b/i.test(`${p.name} ${catName}`);
  });
  const distinctWillow = allWillow.filter((p) => !featuredIds.has(p._id));
  const willowProducts = (distinctWillow.length >= 3 ? distinctWillow : allWillow).slice(0, 5);

  // Deals & Special Offers (fallback to discounted items rather than disappearing cleanly)
  const disjointPool = sortedByPopularity.filter((p) => !featuredIds.has(p._id));
  const discountedDisjoint = disjointPool.filter((p) => p.onSale === true || (p.discount ?? 0) > 0);
  const dealSource = discountedDisjoint.length >= 2 ? discountedDisjoint : allDiscounted;
  const saleProducts = dealSource.slice(0, 5);

  return {
    availableProducts,
    featuredProducts,
    willowProducts,
    saleProducts,
  };
}

export default function HomeClient({
  initialProducts = [],
  initialCategories = [],
  initialPosts = [],
  initialBrands = [],
}: HomeClientProps) {
  const router = useRouter();
  const { t } = useLanguage();
  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  const initialSections = deriveSections(initialProducts);
  const [products, setProducts] = useState<HomeProduct[]>(initialSections.availableProducts);
  const [featuredProducts, setFeaturedProducts] = useState<HomeProduct[]>(initialSections.featuredProducts);
  const [willowProducts, setWillowProducts] = useState<HomeProduct[]>(initialSections.willowProducts);
  const [saleProducts, setSaleProducts] = useState<HomeProduct[]>(initialSections.saleProducts);
  const [brands, setBrands] = useState<HomeBrand[]>(initialBrands);
  const [loading, setLoading] = useState<boolean>(initialProducts.length === 0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [wishlist, setWishlist] = useState<string[]>([]);

  const getImageUrl = (imgUrl: string) => resolveProductImage(imgUrl, API_URL);

  const calculateDiscountedPrice = (price: number, discount?: number) => {
    return calculateProductPricing(price, discount).finalPrice;
  };

  useEffect(() => {
    if (brands.length > 0) return;
    cachedJson<any>(`${API_URL}/brand/all`)
      .then((res) => {
        if (res?.success && Array.isArray(res.data)) {
          setBrands(res.data);
        }
      })
      .catch(() => {});
  }, [API_URL, brands.length]);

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
            setCachedJson(`preview:${API_URL}/product/get/${p._id}`, { success: true, data: p }, 120_000);
          }
        });
        const derived = deriveSections(rawList);
        setProducts(derived.availableProducts);
        setFeaturedProducts(derived.featuredProducts);
        setWillowProducts(derived.willowProducts);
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
            setCachedJson(`preview:${API_URL}/product/get/${p._id}`, { success: true, data: p }, 120_000);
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
    <div className="space-y-14 md:space-y-16 lg:space-y-20">
      {/* 3. Featured Sports Gear (Clean 4-Column Decathlon/Nike Grid) */}
      <section aria-labelledby="featured-bats-heading" className="cv-auto">
          <div className="flex justify-between items-end mb-6 gap-4">
            <h2 id="featured-bats-heading" className="sk-section-title text-xl sm:text-2xl lg:text-[26px] text-[#0F172A] dark:text-white">
              {t("home.featuredSports", "Featured Sports Gear")}
            </h2>
            <Link
              href="/products"
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#F97316] hover:underline group shrink-0"
            >
              <span>{t("home.viewAll", "View All")}</span>
              <ChevronRight size={15} className="group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>

          {loading ? (
            <ProductGridSkeleton count={5} />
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
                    showBuyNow={false}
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
            <div className="text-center py-12 bg-white dark:bg-[#131C2E] rounded-2xl border border-slate-200 dark:border-slate-800 px-4">
              <p className="text-slate-600 dark:text-slate-300 text-sm font-medium">
                {loadError || "No featured products available at the moment."}
              </p>
              {loadError && (
                <button
                  type="button"
                  onClick={fetchProducts}
                  className="mt-4 sk-btn-primary inline-flex items-center px-5 py-2.5 text-xs cursor-pointer"
                >
                  Retry Loading Products
                </button>
              )}
            </div>
          )}
        </section>

        {/* 4. Kashmir Willow Collection */}
        {willowProducts.length > 0 && (
          <section aria-labelledby="willow-collection-heading" className="cv-auto rounded-2xl bg-[#F4F4F5] dark:bg-[#131C2E] border border-slate-200/80 dark:border-slate-800 p-5 sm:p-8">
            <div className="flex justify-between items-end mb-6 gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#F97316]">
                  Sangam &amp; Anantnag Willow
                </p>
                <h2 id="willow-collection-heading" className="sk-section-title text-xl sm:text-2xl text-[#0F172A] dark:text-white mt-1">
                  Kashmir Willow Collection
                </h2>
              </div>
              <Link
                href="/products?category=Cricket"
                className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#F97316] hover:underline shrink-0"
              >
                <span>Shop Cricket</span>
                <ChevronRight size={15} />
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4 items-stretch">
              {willowProducts.map((product) => (
                <ProductCard
                  key={product._id}
                  product={product}
                  showBuyNow={false}
                  discountedPrice={calculateDiscountedPrice(product.price, product.discount)}
                  hasDiscount={(product.discount ?? 0) > 0}
                  wishlist={wishlist}
                  getImageUrl={getImageUrl}
                  handleAddToCart={handleAddToCart}
                  handleBuyNow={handleBuyNow}
                  toggleWishlist={toggleWishlist}
                />
              ))}
            </div>
          </section>
        )}

        {/* 5. Featured Sports Brands */}
        {brands.length > 0 && (
          <section aria-labelledby="brands-heading" className="cv-auto">
            <div className="flex justify-between items-end mb-6 gap-4">
              <h2 id="brands-heading" className="sk-section-title text-xl sm:text-2xl text-[#0F172A] dark:text-white">
                Featured Brands
              </h2>
              <Link
                href="/brands"
                className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#F97316] hover:underline shrink-0"
              >
                <span>All Brands</span>
                <ChevronRight size={15} />
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
              {brands.slice(0, 6).map((brand) => {
                const slug = brand.name
                  .toLowerCase()
                  .trim()
                  .replace(/[^\w\s-]/g, "")
                  .replace(/\s+/g, "-")
                  .replace(/-+/g, "-");
                const brandProducts = products.filter((p) => {
                  const bName = typeof p.brand === "object" ? p.brand?.name : p.brand;
                  return bName && bName.toLowerCase() === brand.name.toLowerCase();
                });
                const count = brandProducts.length;
                const brandVisual =
                  brand.image ||
                  brand.logo ||
                  (brandProducts.find((p) => Array.isArray(p.productImgUrls) && p.productImgUrls[0])
                    ?.productImgUrls?.[0] ?? "");
                return (
                  <Link
                    key={brand._id}
                    href={`/brands?brand=${encodeURIComponent(brand.name)}`}
                    className="group bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 hover:border-[#F97316] rounded-xl p-4 sm:p-5 flex flex-col items-center justify-center text-center transition min-h-[112px] gap-2"
                  >
                    {brandVisual ? (
                      <div className="relative w-12 h-12 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700 bg-white p-1 shrink-0 group-hover:scale-105 transition-transform">
                        <ProductImage
                          product={brandVisual}
                          alt={brand.name}
                          fill
                          sizes="48px"
                          className="w-full h-full object-contain"
                        />
                      </div>
                    ) : (
                      <div className="w-11 h-11 rounded-full bg-orange-50 dark:bg-[#F97316]/15 text-[#F97316] flex items-center justify-center font-bold text-sm shrink-0">
                        {brand.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 w-full">
                      <span className="text-sm font-bold text-[#0F172A] dark:text-white group-hover:text-[#F97316] transition truncate block">
                        {brand.name}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 block mt-0.5">
                        {count > 0 ? `${count} item${count === 1 ? "" : "s"}` : "Explore"}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* 6. Special Offers & Combo Deals */}
        {(saleProducts.length > 0 || willowProducts.length > 0) && (
          <section aria-labelledby="deals-heading" className="cv-auto space-y-8">
            <div className="rounded-2xl bg-[#F5F4F5] dark:bg-[#131C2E] text-[#0F172A] dark:text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5 border border-slate-200 dark:border-slate-800">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#EA580C] dark:text-[#F97316] flex items-center gap-1.5">
                  <Package size={13} />
                  <span>Combo Kit Builder</span>
                </p>
                <h3 className="text-lg sm:text-xl font-bold text-[#0F172A] dark:text-white">
                  Save 10% on Complete Match Kit Bundles
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                  Pair any Kashmir Willow bat with grip, leather ball, and toe guard.
                </p>
              </div>
              <Link
                href="/bundles"
                className="sk-btn-primary px-5 py-2.5 text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap"
              >
                <span>Build Combo Deal</span>
                <ChevronRight size={15} />
              </Link>
            </div>

            {saleProducts.length > 0 && (
              <div>
                <div className="flex justify-between items-end mb-6 gap-4">
                  <h2 id="deals-heading" className="sk-section-title text-xl sm:text-2xl text-[#0F172A] dark:text-white">
                    {t("home.specialDeals", "Special Offers & Deals")}
                  </h2>
                  <Link
                    href="/sale"
                    className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#F97316] hover:underline group shrink-0"
                  >
                    <span>Explore All Deals</span>
                    <ChevronRight size={15} className="group-hover:translate-x-0.5 transition-transform" />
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
                        showBuyNow={false}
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
              </div>
            )}
          </section>
        )}

        {/* 7. Why Choose Sportify Kashmir (Strict 2-Colour Icons) */}
        <section aria-labelledby="why-choose-heading" className="pt-8 border-t border-slate-200 dark:border-slate-800 cv-auto">
          <h2 id="why-choose-heading" className="sk-section-title text-xl sm:text-2xl text-[#0F172A] dark:text-[#F8FAFC] mb-6">
            {t("home.whyChoose", "Why Choose Sportify Kashmir")}
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            <div className="p-5 rounded-2xl bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 flex flex-col gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#F97316]/10 text-[#F97316] flex items-center justify-center shrink-0">
                <Truck size={20} />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white">
                  {t("features.fastDelivery.title")}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  {t("features.fastDelivery.desc")}
                </p>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 flex flex-col gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#F97316]/10 text-[#F97316] flex items-center justify-center shrink-0">
                <Shield size={20} />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white">
                  {t("features.genuineGear.title")}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  {t("features.genuineGear.desc")}
                </p>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 flex flex-col gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#F97316]/10 text-[#F97316] flex items-center justify-center shrink-0">
                <Clock size={20} />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white">
                  {t("features.support.title")}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  {t("features.support.desc")}
                </p>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 flex flex-col gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#F97316]/10 text-[#F97316] flex items-center justify-center shrink-0">
                <Award size={20} />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white">
                  {t("features.authenticWillow.title")}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  {t("features.authenticWillow.desc")}
                </p>
              </div>
            </div>
          </div>
        </section>
    </div>
  );
}
