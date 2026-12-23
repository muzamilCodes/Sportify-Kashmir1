import { MetadataRoute } from "next";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://sportify-kashmir1.vercel.app";
  const apiUrl = (
    process.env.NEXT_PUBLIC_API_URL ||
    (process.env.NODE_ENV === "production"
      ? "https://sportify-kashmir1.onrender.com"
      : "http://localhost:4000")
  ).replace(/\/$/, "");

  // Static core routes
  const routes = [
    "",
    "/products",
    "/categories",
    "/brands",
    "/sports",
    "/blog",
    "/reviews",
    "/compare",
    "/sale",
    "/new-arrivals",
    "/about",
    "/bat-finder",
    "/bundles",
    "/contact",
    "/faq",
    "/size-guide",
    "/product-guides",
    "/maintenance-tips",
    "/bulk-purchases",
    "/team-orders",
    "/wholesale",
    "/privacy-policy",
    "/terms-conditions",
    "/shipping-policy",
    "/return-policy",
    "/cancellation-policy",
    "/exchange-policy",
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date().toISOString(),
    changeFrequency: "daily" as const,
    priority: route === "" ? 1.0 : route === "/products" ? 0.9 : 0.8,
  }));

  let productRoutes: MetadataRoute.Sitemap = [];
  let categoryRoutes: MetadataRoute.Sitemap = [];
  let brandRoutes: MetadataRoute.Sitemap = [];
  let blogRoutes: MetadataRoute.Sitemap = [];

  try {
    const [prodRes, catRes, brandRes, postRes] = await Promise.all([
      fetch(`${apiUrl}/product/getAll?limit=250`, { next: { revalidate: 3600 } }).catch(() => null),
      fetch(`${apiUrl}/category/all`, { next: { revalidate: 3600 } }).catch(() => null),
      fetch(`${apiUrl}/brand/all`, { next: { revalidate: 3600 } }).catch(() => null),
      fetch(`${apiUrl}/posts/getAll`, { next: { revalidate: 3600 } }).catch(() => null),
    ]);

    if (prodRes && prodRes.ok) {
      const data = await prodRes.json().catch(() => null);
      const list = Array.isArray(data?.data) ? data.data : data?.data?.items || [];
      productRoutes = list.map((prod: any) => ({
        url: `${baseUrl}/product/${prod._id}`,
        lastModified: prod.updatedAt || new Date().toISOString(),
        changeFrequency: "weekly" as const,
        priority: 0.85,
      }));
    }

    if (catRes && catRes.ok) {
      const catData = await catRes.json().catch(() => null);
      const cats = Array.isArray(catData?.data) ? catData.data : [];
      categoryRoutes = cats.map((c: any) => ({
        url: `${baseUrl}/categories/${encodeURIComponent(String(c.name || "").toLowerCase().replace(/\s+/g, "-"))}`,
        lastModified: c.updatedAt || new Date().toISOString(),
        changeFrequency: "weekly" as const,
        priority: 0.75,
      }));
    }

    if (brandRes && brandRes.ok) {
      const brandData = await brandRes.json().catch(() => null);
      const brands = Array.isArray(brandData?.data) ? brandData.data : [];
      brandRoutes = brands.map((b: any) => ({
        url: `${baseUrl}/brands/${String(b.name || "").toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/\s+/g, "-")}`,
        lastModified: b.updatedAt || new Date().toISOString(),
        changeFrequency: "weekly" as const,
        priority: 0.7,
      }));
    }

    if (postRes && postRes.ok) {
      const postData = await postRes.json().catch(() => null);
      const posts = Array.isArray(postData?.posts) ? postData.posts : postData?.data || [];
      blogRoutes = posts.map((post: any) => ({
        url: `${baseUrl}/blog/${post._id}`,
        lastModified: post.updatedAt || new Date().toISOString(),
        changeFrequency: "monthly" as const,
        priority: 0.7,
      }));
    }
  } catch {
    // Graceful fallback if API unavailable during build
  }

  return [...routes, ...productRoutes, ...categoryRoutes, ...brandRoutes, ...blogRoutes];
}
