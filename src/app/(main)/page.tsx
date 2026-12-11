import { Suspense } from "react";
import HomeClient, { type HomeProduct } from "@/components/HomeClient";
import AmazonHeroCarousel from "@/components/AmazonHeroCarousel";
import SportsCategoryExplorer from "@/components/SportsCategoryExplorer";
import WorkshopStorySection from "@/components/WorkshopStorySection";
import HomeReviewsSection, { type PublicReview } from "@/components/HomeReviewsSection";

export const revalidate = 30;

async function safeServerFetch<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, {
      next: { revalidate: 30 },
      signal: AbortSignal.timeout(1800),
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

  const [prodRes, catRes, reviewRes] = await Promise.all([
    safeServerFetch<{ success: boolean; data?: HomeProduct[] | { items?: HomeProduct[] } }>(
      `${apiUrl}/product/getAll`
    ),
    safeServerFetch<{ success: boolean; data?: any[] }>(`${apiUrl}/category/all`),
    safeServerFetch<{ success: boolean; data?: PublicReview[] }>(
      `${apiUrl}/reviews/public/recent?limit=4`
    ),
  ]);

  const rawProducts: HomeProduct[] = Array.isArray(prodRes?.data)
    ? prodRes.data
    : prodRes?.data && "items" in prodRes.data && Array.isArray(prodRes.data.items)
    ? prodRes.data.items
    : [];

  const initialProducts: HomeProduct[] = rawProducts.map((p) => ({
    _id: p._id,
    name: p.name,
    description: "",
    price: p.price,
    discount: p.discount,
    rating: p.rating ?? 0,
    reviewCount: p.reviewCount ?? 0,
    productImgUrls: Array.isArray(p.productImgUrls) ? p.productImgUrls.slice(0, 1) : [],
    colors: [],
    sizes: [],
    isAvailable: p.isAvailable !== false,
    isArchived: Boolean(p.isArchived),
    stock: p.stock ?? 0,
    category: p.category,
    onSale: p.onSale,
    createdAt: p.createdAt,
  }));

  const initialCategories = (Array.isArray(catRes?.data) ? catRes.data : []).map((c: any) => ({
    _id: c._id,
    name: c.name,
  }));

  const initialReviews = Array.isArray(reviewRes?.data) ? reviewRes.data : [];

  return (
    <div className="space-y-6 md:space-y-8 pb-8">
      {/* 1. Hero (compact height so Shop by Sport Category is visible on laptop without scrolling) */}
      <Suspense fallback={<div className="h-[245px] sm:h-[290px] md:h-[330px] lg:h-[360px] bg-[#0F172A]" />}>
        <AmazonHeroCarousel />
      </Suspense>

      <div className="container max-w-[1500px] mx-auto px-3 sm:px-4 md:px-6 space-y-6 md:space-y-8">
        {/* 2. Categories (populated sports only) */}
        <Suspense fallback={<div className="min-h-[120px]" />}>
          <SportsCategoryExplorer
            initialCategories={initialCategories}
            initialProducts={initialProducts}
          />
        </Suspense>

        {/* 3. Featured Bats + 4. Deals (disjoint items) + 5. Why Choose Us */}
        <Suspense fallback={<div className="min-h-[360px]" />}>
          <HomeClient
            initialProducts={initialProducts}
            initialCategories={initialCategories}
          />
        </Suspense>

        {/* 6. Workshop Story */}
        <WorkshopStorySection />

        {/* 7. Customer Reviews */}
        <HomeReviewsSection initialReviews={initialReviews} />
      </div>
    </div>
  );
}
