import { Suspense } from "react";
import HomeClient, { type HomeProduct } from "@/components/HomeClient";
import AmazonHeroCarousel from "@/components/AmazonHeroCarousel";
import AmazonRecommendationCards from "@/components/AmazonRecommendationCards";
import SportsCategoryExplorer from "@/components/SportsCategoryExplorer";
import HomeBlogSection from "@/components/HomeBlogSection";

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

  const [prodRes, catRes, postRes] = await Promise.all([
    safeServerFetch<{ success: boolean; data?: HomeProduct[] | { items?: HomeProduct[] } }>(
      `${apiUrl}/product/getAll`
    ),
    safeServerFetch<{ success: boolean; data?: any[] }>(`${apiUrl}/category/all`),
    safeServerFetch<{ success: boolean; posts?: any[]; data?: any[] }>(`${apiUrl}/posts/getAll`),
  ]);

  const rawProducts: HomeProduct[] = Array.isArray(prodRes?.data)
    ? prodRes.data
    : prodRes?.data && "items" in prodRes.data && Array.isArray(prodRes.data.items)
    ? prodRes.data.items
    : [];

  // Trim oversized product descriptions & extra gallery images to minimize SSR Flight payload
  const initialProducts: HomeProduct[] = rawProducts.map((p) => ({
    _id: p._id,
    name: p.name,
    description: "",
    price: p.price,
    discount: p.discount,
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

  const rawPosts = Array.isArray(postRes?.posts)
    ? postRes.posts
    : Array.isArray(postRes?.data)
    ? postRes.data
    : [];

  const initialPosts = rawPosts.map((p: any) => ({
    _id: p._id,
    postTitle: p.postTitle,
    shortDesc: p.shortDesc || "",
    postDesc: typeof p.postDesc === "string" ? p.postDesc.slice(0, 320) : "",
    postImgUrl: p.postImgUrl,
    category: p.category,
    postAuthorId:
      typeof p.postAuthorId === "object" && p.postAuthorId?.username
        ? { username: p.postAuthorId.username }
        : undefined,
    createdAt: p.createdAt,
  }));

  return (
    <div className="space-y-6 md:space-y-8 pb-4">
      <Suspense fallback={<div className="min-h-[300px] sm:min-h-[360px] md:min-h-[560px] bg-zinc-950" />}>
        <AmazonHeroCarousel initialProducts={initialProducts} />
      </Suspense>

      <div className="container max-w-[1500px] mx-auto px-3 sm:px-4 md:px-6 relative z-20 space-y-6 md:space-y-8">
        <Suspense fallback={<div className="min-h-[220px]" />}>
          <AmazonRecommendationCards initialProducts={initialProducts} />
        </Suspense>

        <Suspense fallback={<div className="min-h-[120px]" />}>
          <SportsCategoryExplorer
            initialCategories={initialCategories}
            initialProducts={initialProducts}
          />
        </Suspense>

        <Suspense fallback={<div className="min-h-[360px]" />}>
          <HomeClient
            initialProducts={initialProducts}
            initialCategories={initialCategories}
            initialPosts={initialPosts}
          />
        </Suspense>

        <div className="cv-auto">
          <Suspense fallback={<div className="min-h-[260px]" />}>
            <HomeBlogSection initialPosts={initialPosts} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
