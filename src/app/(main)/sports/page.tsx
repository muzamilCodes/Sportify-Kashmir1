import SportsDirectoryClient, { type SportCategoryRecord } from "@/components/SportsDirectoryClient";

export const revalidate = 60;

async function safeJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { next: { revalidate: 60 }, signal: AbortSignal.timeout(2500) });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export default async function SportsPage() {
  const apiUrl = (
    process.env.NEXT_PUBLIC_API_URL ||
    (process.env.NODE_ENV === "production"
      ? "https://sportify-kashmir1.onrender.com"
      : "http://localhost:4000")
  ).replace(/\/$/, "");

  const [catRes, prodRes] = await Promise.all([
    safeJson<{ success: boolean; data?: SportCategoryRecord[] }>(`${apiUrl}/category/all`),
    safeJson<{ success: boolean; data?: any }>(`${apiUrl}/product/getAll`),
  ]);

  const initialCategories = Array.isArray(catRes?.data) ? catRes.data : [];
  const initialProducts = Array.isArray(prodRes?.data)
    ? prodRes.data
    : Array.isArray(prodRes?.data?.items)
    ? prodRes.data.items
    : [];

  return (
    <SportsDirectoryClient
      initialCategories={initialCategories}
      initialProducts={initialProducts}
    />
  );
}
