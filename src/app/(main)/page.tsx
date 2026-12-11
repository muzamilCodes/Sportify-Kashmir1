import HomeClient, { HomeProduct } from "@/components/HomeClient";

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

  const initialProducts: HomeProduct[] = Array.isArray(prodRes?.data)
    ? prodRes.data
    : prodRes?.data && "items" in prodRes.data && Array.isArray(prodRes.data.items)
    ? prodRes.data.items
    : [];

  const initialCategories = Array.isArray(catRes?.data) ? catRes.data : [];
  const initialPosts = Array.isArray(postRes?.posts)
    ? postRes.posts
    : Array.isArray(postRes?.data)
    ? postRes.data
    : [];

  return (
    <HomeClient
      initialProducts={initialProducts}
      initialCategories={initialCategories}
      initialPosts={initialPosts}
    />
  );
}
