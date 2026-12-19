import { Suspense } from "react";
import HomeClient, { type HomeProduct } from "@/components/HomeClient";
import AmazonHeroCarousel from "@/components/AmazonHeroCarousel";
import SportsCategoryExplorer from "@/components/SportsCategoryExplorer";
import WorkshopStorySection from "@/components/WorkshopStorySection";
import HomeReviewsSection, {
  type PublicReview,
  type WebsiteReviewSummary,
} from "@/components/HomeReviewsSection";
import type { WebsiteReviewItem } from "@/components/WebsiteReviewModal";
import HomeBlogSection from "@/components/HomeBlogSection";

export const revalidate = 30;

async function safeServerFetch<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, {
      next: { revalidate: 30 },
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export default async function HomePage() {
  const apiUrl = (
    process.env.NEXT_PUBLIC_API_URL ||
    (process.env.NODE_ENV === "production"
      ? "https://sportify-kashmir1.onrender.com"
      : "http://localhost:4000")
  ).replace(/\/$/, "");

  const [prodRes, catRes, reviewRes, websiteReviewRes, brandRes, postRes, bannerRes, publicSettingsRes] = await Promise.all([
    safeServerFetch<{ success: boolean; data?: HomeProduct[] | { items?: HomeProduct[] } }>(
      `${apiUrl}/product/getAll`
    ),
    safeServerFetch<{ success: boolean; data?: any[] }>(`${apiUrl}/category/all`),
    safeServerFetch<{ success: boolean; data?: PublicReview[] }>(
      `${apiUrl}/reviews/public/recent?limit=4`
    ),
    safeServerFetch<{ success: boolean; data?: WebsiteReviewItem[]; summary?: WebsiteReviewSummary }>(
      `${apiUrl}/reviews/website?limit=4`
    ),
    safeServerFetch<{ success: boolean; data?: any[] }>(`${apiUrl}/brand/all`),
    safeServerFetch<{ success: boolean; posts?: any[]; data?: any[] }>(`${apiUrl}/posts/getAll`),
    safeServerFetch<{ success: boolean; data?: any[] }>(`${apiUrl}/banners/public`),
    safeServerFetch<{ success: boolean; data?: { flashSaleEndsAt?: string | null } }>(
      `${apiUrl}/admin/public/settings`
    ),
  ]);

  const rawProducts: HomeProduct[] = Array.isArray(prodRes?.data)
    ? prodRes.data
    : prodRes?.data && "items" in prodRes.data && Array.isArray(prodRes.data.items)
    ? prodRes.data.items
    : [];

  const initialProducts: HomeProduct[] = rawProducts.map((p: any) => ({
    _id: p._id,
    name: p.name,
    description: "",
    price: p.price,
    discount: p.discount,
    rating: p.rating ?? 0,
    reviewCount: p.reviewCount ?? 0,
    productImgUrls: Array.isArray(p.productImgUrls) ? p.productImgUrls : [],
    colors: [],
    sizes: [],
    isAvailable: p.isAvailable !== false,
    isArchived: Boolean(p.isArchived),
    stock: p.stock ?? 0,
    category: p.category,
    brand: p.brand,
    batSpecs: p.batSpecs,
    onSale: p.onSale,
    saleEndsAt: p.saleEndsAt ? String(p.saleEndsAt) : null,
    createdAt: p.createdAt,
  }));

  const initialCategories = (Array.isArray(catRes?.data) ? catRes.data : []).map((c: any) => ({
    _id: c._id,
    name: c.name,
    image: c.image || "",
    subcategories: Array.isArray(c.subcategories) ? c.subcategories : [],
  }));

  const initialBrands = (Array.isArray(brandRes?.data) ? brandRes.data : []).map((b: any) => ({
    _id: b._id,
    name: b.name,
    image: b.image || b.logo || "",
    description: b.description || "",
  }));

  const initialPosts = Array.isArray(postRes?.posts)
    ? postRes.posts
    : Array.isArray(postRes?.data)
    ? postRes.data
    : [];

  const initialBanners = Array.isArray(bannerRes?.data) ? bannerRes.data : [];

  const initialReviews = Array.isArray(reviewRes?.data) ? reviewRes.data : [];
  const initialWebsiteReviews = Array.isArray(websiteReviewRes?.data) ? websiteReviewRes.data : [];
  const initialWebsiteSummary: WebsiteReviewSummary = {
    count: Number(websiteReviewRes?.summary?.count || 0),
    average: Number(websiteReviewRes?.summary?.average || 0),
  };

  const initialFlashSaleEndsAt = publicSettingsRes?.data?.flashSaleEndsAt
    ? String(publicSettingsRes.data.flashSaleEndsAt)
    : null;

  return (
    <div className="space-y-8 sm:space-y-12 md:space-y-16 lg:space-y-20 pb-10 sm:pb-16">
      {/* 1. Clean Decathlon-Inspired Hero Showcase featuring live store products */}
      <Suspense fallback={<div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pt-4"><div className="h-[340px] sm:h-[380px] rounded-2xl bg-[#F5F4F5] dark:bg-slate-800" /></div>}>
        <AmazonHeroCarousel
          initialBanners={initialBanners}
          initialProducts={initialProducts}
        />
      </Suspense>

      <div className="container max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8 space-y-9 sm:space-y-14 md:space-y-16 lg:space-y-20">
        {/* 2. Categories (populated sports only) */}
        <Suspense fallback={<div className="min-h-[96px]" />}>
          <SportsCategoryExplorer
            initialCategories={initialCategories}
            initialProducts={initialProducts}
          />
        </Suspense>

        {/* 3. Best-Selling/Featured Gear + 4. Kashmir Willow Collection + 5. Featured Brands + 6. Deals + 7. Why Choose Us */}
        <Suspense fallback={<div className="min-h-[360px]" />}>
          <HomeClient
            initialProducts={initialProducts}
            initialCategories={initialCategories}
            initialBrands={initialBrands}
            initialFlashSaleEndsAt={initialFlashSaleEndsAt}
          />
        </Suspense>

        {/* 8. Workshop Story */}
        <WorkshopStorySection />

        {/* 9. Customer & Website Reviews */}
        <HomeReviewsSection
          initialReviews={initialReviews}
          initialWebsiteReviews={initialWebsiteReviews}
          initialWebsiteSummary={initialWebsiteSummary}
        />

        {/* 10. Sports Blogs & Buying Guides */}
        <HomeBlogSection initialPosts={initialPosts} />
      </div>
    </div>
  );
}
