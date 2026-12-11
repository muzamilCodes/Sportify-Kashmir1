
"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Sparkles,
  Zap,
  Truck,
  ShieldCheck,
  Percent,
  PackageOpen
} from "lucide-react";
import { resolveProductImage } from "@/lib/imageHelper";
import { cachedJson } from "@/lib/clientCache";
import {
  STORE_CONFIG,
  calculateProductPricing,
  formatInr,
  isProductInStock,
} from "@/lib/storeConfig";

interface DbProduct {
  _id: string;
  name: string;
  price: number;
  discount?: number;
  stock?: number;
  isAvailable?: boolean;
  isArchived?: boolean;
  category?: { _id: string; name: string } | string;
  subcategory?: string;
  brand?: { _id: string; name: string } | string;
  productImgUrls?: string[];
  images?: string[];
}

interface BannerCategoryCard {
  id: string;
  categoryName: string;
  badge?: string;
  title: string;
  subtitle: string;
  brands: string;
  bgGradient: string;
  link: string;
  linkText: string;
  products: Array<{
    id: string;
    name: string;
    image: string;
    price: number;
    originalPrice: number;
    discountPercent: number;
    discount?: string;
    link: string;
  }>;
}

interface HeroSlide {
  id: number;
  tag: string;
  title: string;
  highlight: string;
  subtitle: string;
  image: string;
  link: string;
  bgClass: string;
}

interface AmazonHeroCarouselProps {
  initialProducts?: any[];
}

export default function AmazonHeroCarousel({ initialProducts }: AmazonHeroCarouselProps = {}) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);
  const [dbProducts, setDbProducts] = useState<DbProduct[]>(initialProducts || []);
  const scrollRef = useRef<HTMLDivElement>(null);

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  // Sync initial products if provided (in-stock items only)
  useEffect(() => {
    if (initialProducts && initialProducts.length > 0) {
      setDbProducts(initialProducts.filter((p) => isProductInStock(p)));
    }
  }, [initialProducts]);

  // Fetch real products from database only when not already seeded from SSR
  useEffect(() => {
    if (initialProducts && initialProducts.length > 0) return;
    let isMounted = true;
    cachedJson<any>(`${API_URL}/product/getAll`)
      .then((data) => {
        if (isMounted && data?.success && Array.isArray(data.data)) {
          setDbProducts(data.data.filter((p: DbProduct) => isProductInStock(p)));
        }
      })
      .catch((err) => {
        console.error("Failed to load real products:", err);
      });

    return () => {
      isMounted = false;
    };
  }, [API_URL, initialProducts]);

  // Hero Background Carousel Slides
  const heroSlides: HeroSlide[] = [
    {
      id: 1,
      tag: "🏏 100% Genuine Handcrafted Willow",
      title: "Authentic Kashmir",
      highlight: "Willow Cricket Bats",
      subtitle: "Direct from Sangam & Anantnag workshops. Monster punch, thick edges & feather-light balance.",
      image: "/hero-banner-1.webp",
      link: "/products?search=cricket",
      bgClass: "bg-zinc-950",
    },
    {
      id: 2,
      tag: "⚽ FIFA Grade Match Collection",
      title: "Pro Footballs, Studs",
      highlight: "& Match Day Kits",
      subtitle: "Thermal bonded match balls, hard-ground turf cleats, pro goalkeeper gloves & team jerseys.",
      image: "/hero-banner-2.webp",
      link: "/products?search=football",
      bgClass: "bg-slate-950",
    },
    {
      id: 3,
      tag: "🏸 Speed, Power & Precision",
      title: "Carbon Graphite",
      highlight: "Badminton Series",
      subtitle: "High-tension 30LBS attack rackets, genuine Yonex shuttles & non-marking court shoes.",
      image: "/hero-banner-3.webp",
      link: "/products?search=badminton",
      bgClass: "bg-zinc-950",
    },
  ];

  // Auto-play slides every 5 seconds unless paused
  useEffect(() => {
    if (isPaused) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % heroSlides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [heroSlides.length, isPaused]);

  const prevSlide = () => {
    setCurrentSlide((prev) => (prev - 1 + heroSlides.length) % heroSlides.length);
  };

  const nextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % heroSlides.length);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchEnd(null);
    setTouchStart(e.targetTouches[0].clientX);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientX);
  };

  const handleTouchEnd = () => {
    if (touchStart === null || touchEnd === null) return;
    const distance = touchStart - touchEnd;
    if (distance > 40) nextSlide();
    if (distance < -40) prevSlide();
  };

  // Helper to convert DB product with strictly consistent selling price
  const inStockProducts = dbProducts.filter((p) => isProductInStock(p));
  const toCardProduct = (p: DbProduct) => {
    const pricing = calculateProductPricing(p.price, p.discount);
    return {
      id: p._id,
      name: p.name,
      image: resolveProductImage(p),
      price: pricing.finalPrice,
      originalPrice: pricing.originalPrice,
      discountPercent: pricing.discountPercent,
      discount: pricing.isDiscounted ? `${pricing.discountPercent}% OFF` : undefined,
      link: `/product/${p._id}`,
    };
  };

  const getProductsForKeywords = (keywords: string[], count = 4) => {
    const matched = inStockProducts.filter((p) => {
      const pCat = (typeof p.category === "object" ? p.category?.name : p.category) || "";
      const pSub = p.subcategory || "";
      const pName = p.name || "";
      const combined = `${pCat} ${pSub} ${pName}`.toLowerCase();
      return keywords.some((k) => combined.includes(k.toLowerCase()));
    });

    return matched.slice(0, count).map(toCardProduct);
  };

  // Build Real Banner Cards exclusively from in-stock Database Products
  const rawCricketProds = getProductsForKeywords(["cricket", "bat", "wicket", "leather ball", "pad", "willow"], 4);
  const rawGymProds = getProductsForKeywords(["gym", "fitness", "dumbbell", "bench", "band", "yoga", "workout"], 4);
  const rawFootballProds = getProductsForKeywords(["football", "stud", "cleat", "soccer", "glove", "jersey", "shin"], 4);

  const primaryUsedIds = new Set([
    ...rawCricketProds.map((p) => p.id),
    ...rawGymProds.map((p) => p.id),
    ...rawFootballProds.map((p) => p.id),
  ]);

  const fillFromCatalog = (preferred: typeof rawCricketProds, excludeIds: Set<string>, count = 4) => {
    if (preferred.length > 0 || inStockProducts.length === 0) {
      return { items: preferred, isFallback: false };
    }
    const unused = inStockProducts.filter((p) => !excludeIds.has(p._id));
    const pool = unused.length >= count ? unused : [...unused, ...inStockProducts.filter((p) => excludeIds.has(p._id))];
    const picked = pool.slice(0, count).map(toCardProduct);
    for (const item of picked) {
      excludeIds.add(item.id);
    }
    return { items: picked, isFallback: true };
  };

  const cricketSlot = fillFromCatalog(rawCricketProds, primaryUsedIds, 4);
  const gymSlot = fillFromCatalog(rawGymProds, primaryUsedIds, 4);
  const footballSlot = fillFromCatalog(rawFootballProds, primaryUsedIds, 4);

  const remainingProds = inStockProducts
    .filter((p) => !primaryUsedIds.has(p._id))
    .slice(0, 4)
    .map(toCardProduct);
  const trendingProds =
    remainingProds.length > 0
      ? remainingProds
      : [...inStockProducts]
        .sort((a, b) => (b.discount || 0) - (a.discount || 0))
        .slice(0, 4)
        .map(toCardProduct);

  const bannerCards: BannerCategoryCard[] = [
    {
      id: "cricket",
      categoryName: "Cricket",
      badge: "Handcrafted in Sangam",
      title: cricketSlot.isFallback ? "Featured Sports Gear" : "Kashmir Willow Cricket Gear",
      subtitle: cricketSlot.isFallback ? "Top Picks Across Sportify Kashmir" : "Sangam & Anantnag Master Craft",
      brands: "SG | SS | DSC | Kookaburra",
      bgGradient: "from-[#8B0000] via-[#5A000A] to-[#360006]",
      link: cricketSlot.isFallback ? "/products" : "/products?search=cricket",
      linkText: cricketSlot.isFallback ? "Browse all sports gear" : "See all cricket willow & gear",
      products: cricketSlot.items,
    },
    {
      id: "gym-fitness",
      categoryName: "Gym & Fitness",
      badge: gymSlot.isFallback ? "Top Value Gear" : "Save up to 40%",
      title: gymSlot.isFallback ? "Top Rated Store Picks" : "Gym Dumbbells, Benches & Bands",
      subtitle: gymSlot.isFallback ? "Handpicked Quality Gear Ready to Ship" : "Rubber Hex Dumbbells & Benches",
      brands: "Kore | Cockatoo | Sportify",
      bgGradient: "from-[#78350F] via-[#92400E] to-[#451A03]",
      link: gymSlot.isFallback ? "/products" : "/products?search=gym",
      linkText: gymSlot.isFallback ? "Shop all available products" : "Explore home fitness gear",
      products: gymSlot.items,
    },
    {
      id: "football",
      categoryName: "Football",
      badge: footballSlot.isFallback ? "Kashmir Choice" : "Match Day Ready",
      title: footballSlot.isFallback ? "Match-Grade Gear & Apparel" : "Football, Studs & Kits",
      subtitle: footballSlot.isFallback ? "Genuine Tournament Quality Stock" : "FIFA Spec Balls, Studs & Kits",
      brands: "Nike | Puma | Nivia",
      bgGradient: "from-[#1E3A8A] via-[#1E40AF] to-[#0F172A]",
      link: footballSlot.isFallback ? "/products" : "/products?search=football",
      linkText: footballSlot.isFallback ? "View all store deals" : "View pro football gear",
      products: footballSlot.items,
    },
    {
      id: "prime-deals",
      categoryName: "Value Deals",
      badge: "Kashmir Store Picks",
      title: "Sportify Plus & Value Deals",
      subtitle: STORE_CONFIG.shippingPromiseShort,
      brands: "Kashmir Willow | Team Gear",
      bgGradient: "from-[#065F46] via-[#047857] to-[#022C22]",
      link: "/sale",
      linkText: "Explore Sportify Plus & deals",
      products: trendingProds,
    },
  ];

  return (
    <div className="w-full relative">
      {/* ═══════════════════════════════════════════════════════════════════════
          FULL-WIDTH HERO BACKGROUND CAROUSEL (Responsive: Mobile & Desktop)
      ═══════════════════════════════════════════════════════════════════════ */}
      <section
        aria-label="Featured Sports Collections"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="relative h-[300px] sm:h-[360px] md:h-[490px] lg:h-[560px] w-full overflow-hidden bg-zinc-950 select-none"
      >
        {heroSlides.map((slide, idx) => {
          const isActive = idx === currentSlide;
          return (
            <div
              key={slide.id}
              className={`absolute inset-0 transition-opacity duration-1000 ${isActive ? "opacity-100 z-10" : "opacity-0 z-0 pointer-events-none"
                }`}
            >
              <div className={`w-full h-full ${slide.bgClass} flex items-center pb-10 md:items-start md:pt-12 md:pb-0 relative overflow-hidden`}>
                {/* Crisp Full-Bleed Background Photography (render active or primary eagerly to avoid lazy above-fold warning) */}
                {(idx === 0 || isActive) && (
                  <img
                    src={slide.image}
                    alt={slide.title}
                    width={1600}
                    height={560}
                    loading="eager"
                    fetchPriority={idx === 0 ? "high" : "auto"}
                    decoding={idx === 0 ? "sync" : "async"}
                    className="absolute inset-0 w-full h-full object-cover object-center"
                  />
                )}

                {/* Readability Gradient Scrims (Left text contrast + subtle top/bottom framing) */}
                <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/50 to-black/15 md:via-black/45 md:to-transparent pointer-events-none" />
                <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-black/30 pointer-events-none" />
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      "radial-gradient(ellipse at top left, rgba(249, 115, 22, 0.16), transparent 55%)",
                  }}
                />

                {/* Hero Copy & CTAs */}
                <div className="container max-w-[1500px] mx-auto px-5 sm:px-8 md:px-16 lg:px-20 relative z-10 flex items-start justify-between">
                  <div className="max-w-xl md:max-w-2xl space-y-2.5 md:space-y-3.5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 md:px-3 md:py-1 rounded-full text-[10px] md:text-xs font-black uppercase bg-orange-500/25 border border-orange-400/50 text-orange-200 backdrop-blur-md tracking-wider shadow-xs">
                      <Sparkles size={12} className="text-orange-300 shrink-0" />
                      {slide.tag}
                    </span>

                    {idx === 0 ? (
                      <h1 className="font-display text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black text-white tracking-tight leading-[1.15] drop-shadow-md">
                        {slide.title}{" "}
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-300 to-red-400">
                          {slide.highlight}
                        </span>
                      </h1>
                    ) : (
                      <h2 className="font-display text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black text-white tracking-tight leading-[1.15] drop-shadow-md">
                        {slide.title}{" "}
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-300 to-red-400">
                          {slide.highlight}
                        </span>
                      </h2>
                    )}

                    <p className="text-xs sm:text-sm lg:text-base text-zinc-100/90 leading-relaxed max-w-md md:max-w-xl line-clamp-2 md:line-clamp-none drop-shadow">
                      {slide.subtitle}
                    </p>

                    <div className="pt-1 md:pt-2 flex items-center gap-2.5 md:gap-3">
                      <Link
                        href={slide.link}
                        className="inline-flex items-center gap-1.5 md:gap-2 px-4 py-2 md:px-6 md:py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white font-extrabold text-xs md:text-sm transition shadow-xl hover:shadow-orange-500/30 hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                      >
                        <span>Shop Collection</span>
                        <ArrowRight size={15} />
                      </Link>
                      <Link
                        href="/sale"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 md:px-4 md:py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs md:text-sm border border-white/25 backdrop-blur-md transition cursor-pointer"
                      >
                        <Zap size={14} className="text-orange-300" />
                        <span>Flash Deals</span>
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {/* Bottom Fade Mask blending seamlessly into --color-bg-primary (Light & Dark) */}
        <div
          className="absolute inset-x-0 bottom-0 h-24 md:h-48 pointer-events-none z-10"
          style={{
            background:
              "linear-gradient(to top, var(--color-bg-primary) 0%, color-mix(in srgb, var(--color-bg-primary) 72%, transparent) 45%, transparent 100%)",
          }}
        />

        {/* Desktop Carousel Left/Right Controls */}
        <button
          type="button"
          onClick={prevSlide}
          className="hidden md:flex absolute left-3 top-1/3 -translate-y-1/2 z-20 w-10 h-14 rounded-lg bg-black/40 hover:bg-black/70 text-white items-center justify-center transition backdrop-blur-xs border border-white/20 shadow-md cursor-pointer group"
          aria-label="Previous slide"
        >
          <ChevronLeft size={24} className="group-hover:-translate-x-0.5 transition-transform" />
        </button>
        <button
          type="button"
          onClick={nextSlide}
          className="hidden md:flex absolute right-3 top-1/3 -translate-y-1/2 z-20 w-10 h-14 rounded-lg bg-black/40 hover:bg-black/70 text-white items-center justify-center transition backdrop-blur-xs border border-white/20 shadow-md cursor-pointer group"
          aria-label="Next slide"
        >
          <ChevronRight size={24} className="group-hover:translate-x-0.5 transition-transform" />
        </button>

        {/* Slide Pagination Indicators */}
        <div className="absolute bottom-12 sm:bottom-14 md:bottom-48 lg:bottom-56 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2">
          {heroSlides.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => setCurrentSlide(idx)}
              aria-label={`Go to slide ${idx + 1}`}
              className={`h-2 rounded-full transition-colors duration-200 cursor-pointer ${idx === currentSlide
                ? "w-7 bg-orange-500 shadow-sm shadow-orange-500/50"
                : "w-2 bg-white/55 hover:bg-white/85"
                }`}
            />
          ))}
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════
          MOBILE VIEW (< 768px): Overlapping 2x2 Multi-Product Swipe Cards
      ═══════════════════════════════════════════════════════════════════════ */}
      <div className="md:hidden -mt-10 relative z-20 pb-2 bg-transparent">
        <div
          ref={scrollRef}
          className="flex items-stretch gap-3 px-3 overflow-x-auto scrollbar-none snap-x snap-mandatory"
        >
          {bannerCards.map((card) => (
            <div
              key={card.id}
              className={`w-[88vw] max-w-[360px] shrink-0 snap-center rounded-2xl bg-gradient-to-b ${card.bgGradient} text-white p-4 shadow-xl flex flex-col justify-between border border-white/10 relative overflow-hidden`}
            >
              {/* Top Card Header */}
              <div className="mb-3">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-black uppercase tracking-wider bg-white/20 text-white px-2 py-0.5 rounded-md backdrop-blur-xs">
                    {card.badge}
                  </span>
                  <Link
                    href={card.link}
                    className="text-[11px] font-bold text-amber-300 hover:text-white flex items-center gap-0.5"
                  >
                    See all <ChevronRight size={13} />
                  </Link>
                </div>

                <h2 className="text-lg font-black tracking-tight leading-tight">
                  {card.title}
                </h2>
                <p className="text-[11px] text-white/80 font-medium leading-tight mt-0.5">
                  {card.subtitle}
                </p>
                <div className="text-[10px] font-bold text-amber-300/90 tracking-wide mt-1 uppercase">
                  {card.brands}
                </div>
              </div>

              {/* Product Grid Inside Banner Card */}
              {card.products.length > 0 ? (
                <div className="grid grid-cols-2 gap-2 bg-black/25 p-2 rounded-xl backdrop-blur-xs border border-white/10 min-h-[190px]">
                  {card.products.map((prod) => (
                    <Link
                      key={prod.id}
                      href={prod.link}
                      className="bg-white dark:bg-gray-900 rounded-lg p-2 flex flex-col justify-between shadow-sm active:scale-97 transition-transform group"
                    >
                      {/* Image Area */}
                      <div className="w-full h-20 bg-gray-50 dark:bg-gray-800 rounded-md overflow-hidden flex items-center justify-center relative p-1">
                        <img
                          src={prod.image}
                          alt={prod.name}
                          width={140}
                          height={80}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover rounded group-hover:scale-105 transition-transform"
                        />
                        {prod.discount && (
                          <span className="absolute top-1 left-1 bg-red-600 text-white text-[8px] font-black px-1 rounded shadow-xs">
                            {prod.discount}
                          </span>
                        )}
                      </div>

                      {/* Title & Price */}
                      <div className="mt-1.5 leading-none">
                        <span className="text-[10px] font-bold text-gray-800 dark:text-gray-200 line-clamp-1 block">
                          {prod.name}
                        </span>
                        <div className="flex items-baseline gap-1 mt-0.5 flex-wrap">
                          <span className="text-[11px] font-black text-gray-900 dark:text-white">
                            {formatInr(prod.price)}
                          </span>
                          {prod.discountPercent > 0 && (
                            <span className="text-[9px] text-gray-500 line-through">
                              {formatInr(prod.originalPrice)}
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center p-6 text-center rounded-xl bg-black/20 border border-white/10 min-h-[190px]">
                  <PackageOpen className="w-8 h-8 text-white/60 mb-2 stroke-[1.5]" />
                  <p className="text-xs font-bold text-white">No products added yet</p>
                  <p className="text-[10px] text-white/70 mt-0.5">Newly created products will appear here</p>
                </div>
              )}

              {/* Bottom Explore Link */}
              <div className="mt-2.5 pt-1.5 border-t border-white/10 flex items-center justify-between text-[11px]">
                <span className="text-white/80 font-medium">{STORE_CONFIG.shippingPromiseShort}</span>
                <Link
                  href={card.link}
                  className="font-bold text-amber-300 hover:text-white flex items-center gap-1"
                >
                  Explore <ArrowRight size={12} />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          DESKTOP VIEW (>= 768px): 4 Floating Amazon Cards Overlapping Hero Bottom
      ═══════════════════════════════════════════════════════════════════════ */}
      <div className="hidden md:block relative w-full bg-transparent">
        <div className="max-w-[1500px] mx-auto px-6 -mt-44 lg:-mt-52 relative z-20 mb-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {bannerCards.map((card) => (
              <div
                key={card.id}
                className="bg-white dark:bg-zinc-900 rounded-2xl p-4.5 shadow-xl border border-zinc-200/80 dark:border-zinc-800 flex flex-col justify-between transition-transform duration-300 hover:shadow-2xl hover:-translate-y-1 hover:border-orange-400/40 group"
              >
                <div>
                  {/* Card Title */}
                  <h3 className="text-base lg:text-lg font-black text-gray-900 dark:text-white tracking-tight leading-snug">
                    {card.title}
                  </h3>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-300 mt-0.5">
                    {card.subtitle}
                  </p>

                  {/* Image Tile Grid */}
                  {card.products.length > 0 ? (
                    <div className="grid grid-cols-2 gap-2.5 my-3.5 min-h-[220px]">
                      {card.products.map((prod) => (
                        <Link
                          key={prod.id}
                          href={prod.link}
                          className="group/item flex flex-col justify-between"
                        >
                          <div className="w-full h-24 bg-gray-100 dark:bg-gray-800 rounded-lg overflow-hidden flex items-center justify-center p-1.5 relative border border-gray-200/50 dark:border-gray-700/50 group-hover/item:border-orange-500 transition-colors">
                            <img
                              src={prod.image}
                              alt={prod.name}
                              width={160}
                              height={96}
                              loading="eager"
                              decoding="async"
                              className="w-full h-full object-cover rounded-md group-hover/item:scale-105 transition-transform"
                            />
                            {prod.discount && (
                              <span className="absolute top-1 left-1 bg-[#cc0c39] text-white text-[9px] font-black px-1.5 py-0.2 rounded shadow-xs">
                                {prod.discount}
                              </span>
                            )}
                          </div>
                          <div className="mt-1">
                            <span className="text-[11px] font-bold text-gray-700 dark:text-gray-300 line-clamp-1 group-hover/item:text-orange-600 transition-colors">
                              {prod.name}
                            </span>
                            <div className="flex items-baseline gap-1.5 mt-0.5 flex-wrap">
                              <span className="text-xs font-black text-gray-900 dark:text-white">
                                {formatInr(prod.price)}
                              </span>
                              {prod.discountPercent > 0 && (
                                <span className="text-[10px] text-gray-500 line-through">
                                  {formatInr(prod.originalPrice)}
                                </span>
                              )}
                            </div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center p-8 text-center rounded-xl bg-gray-50 dark:bg-zinc-800/50 border border-gray-200/40 dark:border-zinc-700/40 my-3.5 min-h-[220px]">
                      <PackageOpen className="w-9 h-9 text-gray-400 dark:text-gray-500 mb-2 stroke-[1.5]" />
                      <p className="text-xs font-bold text-gray-700 dark:text-gray-200">No products added yet</p>
                      <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-1">Newly created products will appear here</p>
                    </div>
                  )}
                </div>

                {/* Bottom Card Link */}
                <div className="pt-2 border-t border-gray-100 dark:border-gray-800">
                  <Link
                    href={card.link}
                    className="text-xs font-bold text-[#007185] hover:text-[#c7511f] dark:text-[#00a8e1] flex items-center gap-1 group-hover:underline"
                  >
                    <span>{card.linkText}</span>
                    <ChevronRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
