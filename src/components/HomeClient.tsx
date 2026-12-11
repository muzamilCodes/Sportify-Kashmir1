"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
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
import AmazonHeroCarousel from "@/components/AmazonHeroCarousel";
import AmazonRecommendationCards from "@/components/AmazonRecommendationCards";
import SportsCategoryExplorer from "@/components/SportsCategoryExplorer";
import HomeBlogSection from "@/components/HomeBlogSection";
import { useLanguage } from "@/context/LanguageContext";

const RecentlyViewed = dynamic(() => import("@/components/RecentlyViewed"), { ssr: false });

export interface HomeProduct {
  _id: string;
  name: string;
  description: string;
  price: number;
  discount?: number;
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
  const availableProducts = rawList.filter(
    (product) => product.isAvailable !== false && !product.isArchived
  );
  const featured = [...availableProducts]
    .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
    .slice(0, 5);
  const sale = availableProducts
    .filter((p) => p.onSale === true || (p.discount && p.discount > 0))
    .slice(0, 5);

  return {
    availableProducts,
    featuredProducts: featured.length > 0 ? featured : availableProducts.slice(0, 5),
    saleProducts: sale.length > 0 ? sale : availableProducts.slice(0, 5),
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
    if (initialProducts.length > 0) {
      initialProducts.forEach((p) => {
        if (p?._id) {
          setCachedJson(`${API_URL}/product/get/${p._id}`, { success: true, data: p }, 120_000);
        }
      });
      setCachedJson(`${API_URL}/product/getAll`, { success: true, data: initialProducts }, 60_000);
    } else {
      void fetchProducts();
    }

    if (initialCategories.length > 0) {
      setCachedJson(`${API_URL}/category/all`, { success: true, data: initialCategories }, 60_000);
    }
    if (initialPosts.length > 0) {
      setCachedJson(`${API_URL}/posts/getAll`, { success: true, posts: initialPosts }, 60_000);
    }

    const savedWishlist = localStorage.getItem("wishlist");
    if (savedWishlist) {
      try {
        setWishlist(JSON.parse(savedWishlist));
      } catch {
        setWishlist([]);
      }
    }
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
    <div className="space-y-6 md:space-y-8 pb-16">
      {/* 1. Hero Section */}
      <AmazonHeroCarousel initialProducts={products} />

      <div className="container max-w-[1500px] mx-auto px-3 sm:px-4 md:px-6 relative z-20">
        {/* 2. Amazon 3-Column Recommendation Widgets */}
        <AmazonRecommendationCards initialProducts={products} />

        {/* 3. Sports Category Explorer */}
        <SportsCategoryExplorer initialCategories={initialCategories} initialProducts={products} />

        {/* 4. Featured Products Grid */}
        <section className="mb-14 cv-auto">
          <div className="flex justify-between items-end mb-6">
            <div>
              <h2 className="sk-section-title text-[22px] sm:text-[26px] md:text-[30px] text-zinc-900 dark:text-white">
                {t("home.featuredProducts")}
              </h2>
              <p className="text-[13px] sm:text-[14px] text-zinc-600 dark:text-zinc-300 mt-0.5">
                New arrivals &amp; trending picks for athletes
              </p>
            </div>
            <Link
              href="/products"
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-orange-600 dark:text-orange-400 hover:text-orange-700 dark:hover:text-orange-300 hover:underline group"
            >
              <span>{t("home.viewAll")}</span>
              <ChevronRight size={16} className="group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>

          {loading ? (
            <ProductGridSkeleton count={5} />
          ) : featuredProducts.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4 md:gap-5">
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

        {/* 5. Special Sale Section (Flash Deals) */}
        {saleProducts.length > 0 && (
          <section className="mb-14 cv-auto">
            <div className="flex justify-between items-end mb-6">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-red-500/10 dark:bg-red-950/60 border border-red-500/30 text-red-700 dark:text-red-300 text-xs font-extrabold uppercase tracking-wider mb-2">
                  <span>⚡ Special Deals</span>
                </div>
                <h2 className="sk-section-title text-[22px] sm:text-[26px] md:text-[30px] text-zinc-900 dark:text-white">
                  Limited Time Offers
                </h2>
                <p className="text-[13px] sm:text-[14px] text-zinc-600 dark:text-zinc-300 mt-0.5">
                  Exclusive discounts on Kashmir willow, football studs &amp; sportswear
                </p>
              </div>
              <Link
                href="/sale"
                className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-orange-600 dark:text-orange-400 hover:text-orange-700 dark:hover:text-orange-300 hover:underline group"
              >
                <span>Explore All Deals</span>
                <ChevronRight size={16} className="group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4 md:gap-5">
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

        {/* 7. Recently Viewed Products */}
        <div className="cv-auto">
          <RecentlyViewed products={products} />
        </div>

        {/* 8. Kashmir Sports Blog & Equipment Guides */}
        <div className="cv-auto">
          <HomeBlogSection initialPosts={initialPosts} />
        </div>

        {/* 9. Trust & Value Features Grid */}
        <section className="mt-8 mb-8 pt-8 border-t border-zinc-200 dark:border-zinc-800 cv-auto">
          <h2 className="sr-only">Why Shop With Sportify Kashmir</h2>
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
    </div>
  );
}
