import CategoriesClient, { type CategoryItem } from "@/components/CategoriesClient";
import { isProductInStock } from "@/lib/storeConfig";

export const revalidate = 60;

async function safeJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { next: { revalidate: 60 }, signal: AbortSignal.timeout(1800) });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export default async function CategoriesPage() {
  const apiUrl = (
    process.env.NEXT_PUBLIC_API_URL ||
    (process.env.NODE_ENV === "production"
      ? "https://sportify-kashmir1.onrender.com"
      : "http://localhost:4000")
  ).replace(/\/$/, "");

  const [catRes, prodRes] = await Promise.all([
    safeJson<{ success: boolean; data?: CategoryItem[] }>(`${apiUrl}/category/all`),
    safeJson<{ success: boolean; data?: any }>(`${apiUrl}/product/getAll`),
  ]);

  const initialCategories = Array.isArray(catRes?.data) ? catRes.data : [];
  const prods = Array.isArray(prodRes?.data)
    ? prodRes.data
    : prodRes?.data?.items || [];

  const initialCounts: Record<string, number> = {};
  prods.forEach((p: any) => {
    if (!isProductInStock(p)) return;
    const catName = (typeof p.category === "object" ? p.category?.name : p.category) || "";
    const key = catName.toLowerCase();
    if (key) initialCounts[key] = (initialCounts[key] || 0) + 1;
  });

  return (
    <CategoriesClient
      initialCategories={initialCategories}
      initialCounts={initialCounts}
      initialProducts={prods}
    />
  );
}
