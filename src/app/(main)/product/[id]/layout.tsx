import type { Metadata } from "next";
import { STORE_CONFIG, calculateProductPricing } from "@/lib/storeConfig";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || STORE_CONFIG.siteUrl).replace(/\/$/, "");
const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === "production"
    ? "https://sportify-kashmir1.onrender.com"
    : "http://localhost:4000")
).replace(/\/$/, "");

function resolveAbsoluteImg(url?: string) {
  if (!url) return `${SITE_URL}/hero-banner-1.webp`;
  if (url.startsWith("http")) return url;
  if (url.startsWith("/uploads/")) return `${API_URL}${url}`;
  return `${API_URL}/uploads/${url}`;
}

async function fetchProductAndReviews(id: string) {
  try {
    const [prodRes, revRes] = await Promise.all([
      fetch(`${API_URL}/product/get/${id}`, { next: { revalidate: 120 }, signal: AbortSignal.timeout(1800) }).catch(() => null),
      fetch(`${API_URL}/reviews/${id}`, { next: { revalidate: 120 }, signal: AbortSignal.timeout(1800) }).catch(() => null),
    ]);
    const prodJson = prodRes && prodRes.ok ? await prodRes.json().catch(() => null) : null;
    const revJson = revRes && revRes.ok ? await revRes.json().catch(() => null) : null;
    return {
      product: prodJson?.success ? prodJson.data : null,
      reviews: revJson?.success && Array.isArray(revJson.data) ? revJson.data : [],
      summary: revJson?.summary || { count: 0, average: 0 },
    };
  } catch {
    return { product: null, reviews: [], summary: { count: 0, average: 0 } };
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const { product } = await fetchProductAndReviews(id);
  if (!product) {
    return {
      title: `Product Details | ${STORE_CONFIG.name}`,
      description: `${STORE_CONFIG.tagline}. ${STORE_CONFIG.shippingPromiseShort}.`,
    };
  }

  const pricing = calculateProductPricing(product.price, product.discount);
  const ogImg = resolveAbsoluteImg(product.productImgUrls?.[0]);
  const desc = (
    product.description ||
    `${product.name} — ₹${pricing.finalPrice}. Dispatched from ${STORE_CONFIG.dispatchOrigin}. ${STORE_CONFIG.shippingPromiseShort}.`
  ).slice(0, 160);

  return {
    title: `${product.name} | ${STORE_CONFIG.name}`,
    description: desc,
    openGraph: {
      title: `${product.name} — ₹${pricing.finalPrice}`,
      description: desc,
      url: `${SITE_URL}/product/${id}`,
      type: "website",
      images: [{ url: ogImg, width: 800, height: 800, alt: product.name }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${product.name} — ₹${pricing.finalPrice}`,
      description: desc,
      images: [ogImg],
    },
  };
}

export default async function ProductSeoLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { product, reviews, summary } = await fetchProductAndReviews(id);

  let jsonLd: Record<string, any> | null = null;
  if (product) {
    const pricing = calculateProductPricing(product.price, product.discount);
    const imgUrl = resolveAbsoluteImg(product.productImgUrls?.[0]);
    const brandName = typeof product.brand === "object" ? product.brand?.name : product.brand;

    jsonLd = {
      "@context": "https://schema.org",
      "@type": "Product",
      name: product.name,
      image: [imgUrl],
      description: product.description || `${product.name} from ${STORE_CONFIG.name}`,
      brand: {
        "@type": "Brand",
        name: brandName || "Sportify Kashmir",
      },
      offers: {
        "@type": "Offer",
        url: `${SITE_URL}/product/${product._id}`,
        priceCurrency: "INR",
        price: pricing.finalPrice,
        availability:
          product.stock > 0 && product.isAvailable !== false
            ? "https://schema.org/InStock"
            : "https://schema.org/OutOfStock",
        seller: {
          "@type": "Organization",
          name: STORE_CONFIG.name,
        },
      },
      ...(summary.count > 0
        ? {
            aggregateRating: {
              "@type": "AggregateRating",
              ratingValue: summary.average,
              reviewCount: summary.count,
            },
            review: reviews.slice(0, 5).map((r: any) => ({
              "@type": "Review",
              author: {
                "@type": "Person",
                name: r.user?.username || "Verified Buyer",
              },
              datePublished: r.createdAt,
              reviewBody: r.comment,
              reviewRating: {
                "@type": "Rating",
                ratingValue: r.rating,
                bestRating: 5,
                worstRating: 1,
              },
            })),
          }
        : {}),
    };
  }

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
      )}
      {children}
    </>
  );
}
