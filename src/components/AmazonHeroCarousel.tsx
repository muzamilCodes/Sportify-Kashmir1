"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ArrowRight, Compass } from "lucide-react";
import { STORE_CONFIG, calculateProductPricing, isProductInStock } from "@/lib/storeConfig";
import { resolveProductImage } from "@/lib/imageHelper";
import { cachedJson } from "@/lib/clientCache";
import ProductImage from "@/components/ProductImage";

interface HeroSlide {
  id: number;
  tag: string;
  title: string;
  highlight: string;
  subtitle: string;
  priceHook: string;
  image: string;
  link: string;
  ctaText: string;
  panelClass: string;
  products: any[];
}

interface AmazonHeroCarouselProps {
  initialProducts?: any[];
  initialBanners?: any[];
}

/**
 * Refined split-panel hero banner:
 * keeps the signature brand campaign card + live featured products,
 * with cleaner typography, calmer hierarchy, and better mobile breathing room.
 */
export default function AmazonHeroCarousel({
  initialBanners = [],
  initialProducts = [],
}: AmazonHeroCarouselProps = {}) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [loadedSlides, setLoadedSlides] = useState<number[]>([0]);
  const [isPaused, setIsPaused] = useState(false);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);
  const [liveProducts, setLiveProducts] = useState<any[]>(initialProducts);

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  useEffect(() => {
    if (initialProducts.length > 0) {
      setLiveProducts(initialProducts);
      return;
    }
    let mounted = true;
    cachedJson<any>(`${API_URL}/product/getAll`)
      .then((res) => {
        if (!mounted || !res?.success || !res.data) return;
        const list = Array.isArray(res.data) ? res.data : res.data.items || [];
        if (list.length > 0) setLiveProducts(list);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [API_URL, initialProducts]);

  const heroSlides: HeroSlide[] = useMemo(() => {
    const inStock = liveProducts.filter((p) => isProductInStock(p));
    const lowestPrice =
      inStock.length > 0
        ? Math.min(...inStock.map((p) => calculateProductPricing(p.price, p.discount).finalPrice))
        : 499;

    const cricketProds = inStock.filter((p) => {
      const c = typeof p.category === "object" ? p.category?.name : p.category;
      return /\b(cricket|willow|bat|stump)\b/i.test(`${p.name || ""} ${c || ""}`);
    });
    const dealProds = inStock
      .filter((p) => p.onSale || Number(p.discount || 0) > 0)
      .sort((a, b) => Number(b.discount || 0) - Number(a.discount || 0));

    const slide1Prods = (cricketProds.length >= 2 ? cricketProds : inStock).slice(0, 3);
    const slide2Prods = (dealProds.length >= 2 ? dealProds : inStock).slice(0, 3);
    const slide3Prods = inStock.slice(0, 3);

    const dynamicSlides: HeroSlide[] =
      Array.isArray(initialBanners) && initialBanners.length > 0
        ? initialBanners.slice(0, 3).map((b: any, i: number) => ({
            id: i + 100,
            tag: b.badge || "Featured Collection",
            title: b.title || "Sportify Kashmir",
            highlight: b.titleHighlight || "Official Gear",
            subtitle: b.subtitle || STORE_CONFIG.shippingPromiseShort,
            priceHook: `Starting ₹${lowestPrice.toLocaleString("en-IN")}`,
            image: b.image || STORE_CONFIG.heroImages.primary,
            link: b.link || "/products",
            ctaText: b.buttonText || "Shop Now",
            panelClass:
              i % 2 === 0
                ? "from-[#EA580C] via-[#F97316] to-[#C2410C]"
                : "from-[#0F172A] via-[#1E293B] to-[#0F172A]",
            products: i === 0 ? slide1Prods : i === 1 ? slide2Prods : slide3Prods,
          }))
        : [];

    if (dynamicSlides.length > 0) return dynamicSlides;

    return [
      {
        id: 1,
        tag: STORE_CONFIG.dispatchOrigin,
        title: "Authentic Kashmir",
        highlight: "Willow & Pro Gear",
        subtitle: "Hand-seasoned cricket bats, footballs & match essentials.",
        priceHook: `Starting ₹${lowestPrice.toLocaleString("en-IN")}`,
        image: STORE_CONFIG.heroImages.primary,
        link: "/products",
        ctaText: "Shop Now",
        panelClass: "from-[#EA580C] via-[#F97316] to-[#C2410C]",
        products: slide1Prods,
      },
      {
        id: 2,
        tag: "Match-Ready Deals",
        title: "Top Offers On",
        highlight: "Sports Equipment",
        subtitle: "Verified discounts across cricket, badminton & training gear.",
        priceHook: dealProds[0]?.discount ? `Up to ${dealProds[0].discount}% OFF` : "Limited Savings",
        image: STORE_CONFIG.heroImages.secondary,
        link: "/sale",
        ctaText: "View Deals",
        panelClass: "from-[#0F172A] via-[#1E293B] to-[#0F172A]",
        products: slide2Prods,
      },
      {
        id: 3,
        tag: "60-Second Fit Guide",
        title: "Right Weight, Grain",
        highlight: "& Perfect Balance",
        subtitle: "Find your ideal willow grade, bat size & kit in under a minute.",
        priceHook: "Custom Bat Sizing",
        image: STORE_CONFIG.heroImages.guide,
        link: "/bat-finder",
        ctaText: "Find My Bat",
        panelClass: "from-[#C2410C] via-[#EA580C] to-[#0F172A]",
        products: slide3Prods,
      },
    ];
  }, [initialBanners, liveProducts]);

  useEffect(() => {
    setLoadedSlides((prev) => (prev.includes(currentSlide) ? prev : [...prev, currentSlide]));
  }, [currentSlide]);

  useEffect(() => {
    if (isPaused || heroSlides.length <= 1) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % heroSlides.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [heroSlides.length, isPaused]);

  const prevSlide = () => setCurrentSlide((prev) => (prev - 1 + heroSlides.length) % heroSlides.length);
  const nextSlide = () => setCurrentSlide((prev) => (prev + 1) % heroSlides.length);

  const handleTouchStart = (e: React.TouchEvent) => {
    setIsPaused(true);
    setTouchEnd(null);
    setTouchStart(e.targetTouches[0].clientX);
  };
  const handleTouchMove = (e: React.TouchEvent) => setTouchEnd(e.targetTouches[0].clientX);
  const handleTouchEnd = () => {
    if (touchStart !== null && touchEnd !== null) {
      const distance = touchStart - touchEnd;
      if (distance > 40) nextSlide();
      if (distance < -40) prevSlide();
    }
    setIsPaused(false);
  };

  return (
    <div className="max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8 pt-3 sm:pt-5">
      <section
        aria-label="Featured Sports Collections"
        aria-roledescription="carousel"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") prevSlide();
          else if (e.key === "ArrowRight") nextSlide();
        }}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="relative rounded-3xl overflow-hidden border border-slate-200/80 dark:border-slate-800 shadow-lg bg-white dark:bg-[#0F172A] select-none focus:outline-none min-h-[320px] sm:min-h-[360px] lg:min-h-[400px]"
      >
        {heroSlides.map((slide, idx) => {
          const isActive = idx === currentSlide;
          if (!isActive && !loadedSlides.includes(idx)) return null;
          return (
            <div
              key={slide.id}
              className={`${
                isActive ? "relative opacity-100 z-10" : "absolute inset-0 opacity-0 z-0 pointer-events-none"
              } transition-opacity duration-500`}
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[320px] sm:min-h-[360px] lg:min-h-[400px]">
                {/* Left Campaign Panel — Clean, Bold, Refined */}
                <div
                  className={`lg:col-span-5 bg-gradient-to-br ${slide.panelClass} text-white px-6 py-7 sm:px-9 sm:py-10 lg:pl-14 lg:pr-9 flex flex-col justify-center relative overflow-hidden`}
                >
                  {/* Soft ambient glow */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-16 -top-16 w-56 h-56 rounded-full bg-white/10 blur-2xl"
                  />

                  <span className="inline-flex w-fit items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-xs text-[11px] font-bold uppercase tracking-[0.14em] text-white mb-3.5 border border-white/20">
                    {slide.tag}
                  </span>

                  {idx === 0 ? (
                    <h1 className="font-display text-2xl sm:text-3xl lg:text-[2.35rem] font-extrabold tracking-tight leading-[1.1]">
                      {slide.title}
                      <span className="block text-white/95">{slide.highlight}</span>
                    </h1>
                  ) : (
                    <h2 className="font-display text-2xl sm:text-3xl lg:text-[2.35rem] font-extrabold tracking-tight leading-[1.1]">
                      {slide.title}
                      <span className="block text-white/95">{slide.highlight}</span>
                    </h2>
                  )}

                  <p className="text-xs sm:text-sm text-white/85 mt-3 max-w-md leading-relaxed">
                    {slide.subtitle}
                  </p>

                  {/* Clean price pill (replaces old noisy dashed box) */}
                  <div className="mt-4">
                    <span className="inline-flex items-center px-3 py-1 rounded-lg bg-black/20 backdrop-blur-xs border border-white/20 text-white text-xs font-bold tracking-wide">
                      {slide.priceHook}
                    </span>
                  </div>

                  {/* Balanced CTA pair */}
                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <Link
                      href={slide.link}
                      className="inline-flex items-center gap-2 px-6 py-2.5 min-h-[44px] rounded-full bg-white hover:bg-slate-100 text-[#0F172A] font-extrabold text-xs sm:text-sm shadow-md transition"
                    >
                      <span>{slide.ctaText}</span>
                      <ArrowRight size={15} />
                    </Link>
                    <Link
                      href="/bat-finder"
                      className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] text-white/90 hover:text-white font-semibold text-xs sm:text-sm transition"
                    >
                      <Compass size={15} />
                      <span className="underline underline-offset-4">Bat Finder</span>
                    </Link>
                  </div>
                </div>

                {/* Right Featured Product Cards (no background banner image) */}
                <div className="lg:col-span-7 relative bg-gradient-to-br from-[#0F172A] via-[#172033] to-[#0F172A] flex flex-col justify-center px-4 pt-6 pb-11 sm:px-7 sm:pt-8 sm:pb-12 lg:py-10 lg:pl-8 lg:pr-14 min-h-[210px] sm:min-h-[260px] overflow-hidden">
                  {/* Subtle ambient accent glow */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-20 -bottom-20 w-72 h-72 rounded-full bg-orange-500/10 blur-3xl"
                  />

                  {slide.products.length > 0 && (
                    <div className="relative z-10 w-full">
                      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/60 mb-3">
                        Featured Picks
                      </p>
                      <div className="flex sm:grid sm:grid-cols-3 gap-2.5 sm:gap-3.5 overflow-x-auto scrollbar-none snap-x snap-mandatory pb-1 sm:pb-0">
                        {slide.products.map((prod) => {
                          const pricing = calculateProductPricing(prod.price, prod.discount);
                          const coverUrl = resolveProductImage(prod);
                          return (
                            <Link
                              key={prod._id}
                              href={`/product/${prod._id}`}
                              className="group min-w-[142px] flex-1 sm:min-w-0 shrink-0 snap-start bg-white/95 dark:bg-slate-900/95 backdrop-blur-md hover:bg-white dark:hover:bg-slate-900 rounded-2xl p-2 sm:p-2.5 shadow-lg border border-white/70 dark:border-slate-700/80 flex flex-col transition-all duration-200 hover:-translate-y-1 hover:shadow-xl"
                            >
                              <div className="relative aspect-[4/3] sm:aspect-square w-full rounded-xl bg-slate-50 dark:bg-slate-800 overflow-hidden mb-2">
                                <ProductImage
                                  product={prod}
                                  src={coverUrl}
                                  alt={prod.name}
                                  fill
                                  sizes="180px"
                                  className="object-contain p-1.5 group-hover:scale-105 transition-transform duration-300"
                                />
                                {pricing.isDiscounted && pricing.discountPercent > 0 && (
                                  <span className="absolute top-1.5 left-1.5 bg-[#DC2626] text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded-md shadow-xs">
                                    -{pricing.discountPercent}%
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] sm:text-xs font-semibold text-[#0F172A] dark:text-white line-clamp-1 group-hover:text-[#F97316] transition">
                                {prod.name}
                              </p>
                              <div className="flex items-baseline gap-1.5 mt-0.5">
                                <span className="text-xs sm:text-sm font-extrabold text-[#0F172A] dark:text-white">
                                  ₹{pricing.finalPrice.toLocaleString("en-IN")}
                                </span>
                                {pricing.isDiscounted && (
                                  <span className="hidden sm:inline text-[10px] text-slate-400 line-through">
                                    ₹{pricing.originalPrice.toLocaleString("en-IN")}
                                  </span>
                                )}
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {heroSlides.length > 1 && (
          <>
            <button
              type="button"
              onClick={prevSlide}
              aria-label="Previous slide"
              className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/30 hover:bg-black/55 text-white items-center justify-center backdrop-blur-xs transition cursor-pointer"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={nextSlide}
              aria-label="Next slide"
              className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/30 hover:bg-black/55 text-white items-center justify-center backdrop-blur-xs transition cursor-pointer"
            >
              <ChevronRight size={18} />
            </button>
            <div className="absolute bottom-3.5 right-5 sm:right-8 z-20 flex items-center gap-1.5">
              {heroSlides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setCurrentSlide(idx)}
                  aria-label={`Go to slide ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === currentSlide ? "w-6 bg-orange-400" : "w-1.5 bg-white/50 hover:bg-white/80"
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
