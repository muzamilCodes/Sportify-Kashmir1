"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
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
            priceHook: `₹${lowestPrice.toLocaleString("en-IN")} Onwards`,
            image: b.image || STORE_CONFIG.heroImages.primary,
            link: b.link || "/products",
            ctaText: b.buttonText || "SHOP NOW",
            panelClass: i % 2 === 0 ? "from-[#EA580C] via-[#F97316] to-[#C2410C]" : "from-[#0F172A] via-[#1E293B] to-[#0F172A]",
            products: i === 0 ? slide1Prods : i === 1 ? slide2Prods : slide3Prods,
          }))
        : [];

    if (dynamicSlides.length > 0) return dynamicSlides;

    return [
      {
        id: 1,
        tag: `Handcrafted • ${STORE_CONFIG.dispatchOrigin}`,
        title: "Authentic Kashmir",
        highlight: "Willow & Pro Gear",
        subtitle: `Hand-seasoned cricket bats, footballs, volleyballs & match equipment.`,
        priceHook: `₹${lowestPrice.toLocaleString("en-IN")} Onwards`,
        image: STORE_CONFIG.heroImages.primary,
        link: "/products",
        ctaText: "SHOP NOW",
        panelClass: "from-[#EA580C] via-[#F97316] to-[#C2410C]",
        products: slide1Prods,
      },
      {
        id: 2,
        tag: "Match-Ready Value Deals",
        title: "Top Offers On",
        highlight: "Sports Equipment",
        subtitle: "Verified discounts across cricket gear, footballs, and training essentials.",
        priceHook: dealProds[0]?.discount ? `Up to ${dealProds[0].discount}% OFF` : "Special Savings",
        image: STORE_CONFIG.heroImages.secondary,
        link: "/sale",
        ctaText: "SHOP DEALS",
        panelClass: "from-[#0F172A] via-[#1E293B] to-[#0F172A]",
        products: slide2Prods,
      },
      {
        id: 3,
        tag: "Personalized Fit Guide",
        title: "Right Weight, Grain",
        highlight: "& Balance",
        subtitle: "Find your ideal willow grade, blade size, and match kit in 60 seconds.",
        priceHook: "Custom Bat Sizing",
        image: STORE_CONFIG.heroImages.guide,
        link: "/bat-finder",
        ctaText: "FIND MY BAT",
        panelClass: "from-[#EA580C] via-[#F97316] to-[#0F172A]",
        products: slide3Prods,
      },
    ];
  }, [initialBanners, liveProducts]);

  useEffect(() => {
    setLoadedSlides((prev) => (prev.includes(currentSlide) ? prev : [...prev, currentSlide]));
  }, [currentSlide]);

  useEffect(() => {
    if (isPaused) return;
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
        className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-[#0F172A] select-none focus:outline-none min-h-[320px] sm:min-h-[340px] md:min-h-[360px]"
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
              <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[320px] sm:min-h-[340px] md:min-h-[360px]">
                {/* Left Decathlon-Style Bold Campaign Panel */}
                <div
                  className={`lg:col-span-5 bg-gradient-to-br ${slide.panelClass} text-white p-4 sm:p-7 lg:py-9 lg:pl-14 lg:pr-8 flex flex-col justify-center relative overflow-hidden`}
                >
                  {/* Subtle decorative line-art circles */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-12 -top-12 w-48 h-48 rounded-full border border-white/15"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -left-8 -bottom-10 w-36 h-36 rounded-full border border-white/10"
                  />

                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/90 mb-1.5">
                    {slide.tag}
                  </p>

                  {idx === 0 ? (
                    <h1 className="font-display text-2xl sm:text-3xl lg:text-[2.15rem] font-extrabold tracking-tight leading-[1.12] italic">
                      {slide.title}{" "}
                      <span className="not-italic block text-white">{slide.highlight}</span>
                    </h1>
                  ) : (
                    <h2 className="font-display text-2xl sm:text-3xl lg:text-[2.15rem] font-extrabold tracking-tight leading-[1.12] italic">
                      {slide.title}{" "}
                      <span className="not-italic block text-white">{slide.highlight}</span>
                    </h2>
                  )}

                  <p className="text-xs sm:text-sm text-white/90 mt-2 max-w-md line-clamp-2">
                    {slide.subtitle}
                  </p>

                  {/* Signature Decathlon-inspired Dashed Price Hook */}
                  <div className="mt-3 flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center px-3 py-1 rounded-lg border-2 border-dashed border-white/80 text-white text-xs sm:text-sm font-extrabold tracking-wide bg-black/15">
                      {slide.priceHook}
                    </span>
                  </div>

                  {/* Clean White Rounded Pill CTA */}
                  <div className="mt-4 flex flex-wrap items-center gap-2.5">
                    <Link
                      href={slide.link}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 min-h-[42px] rounded-full bg-white dark:bg-white hover:bg-slate-100 dark:hover:bg-slate-100 text-[#0F172A] dark:text-[#0F172A] font-extrabold text-xs sm:text-sm tracking-wide shadow-sm transition cursor-pointer"
                    >
                      <span>{slide.ctaText}</span>
                      <ArrowRight size={14} />
                    </Link>
                    <Link
                      href="/bat-finder"
                      className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] rounded-full border border-white/50 hover:bg-white/15 text-white font-semibold text-xs transition cursor-pointer"
                    >
                      <Compass size={14} />
                      <span>Bat Finder</span>
                    </Link>
                  </div>
                </div>

                {/* Right Sports Visual + Real Store Products Showcase */}
                <div className="lg:col-span-7 relative bg-[#F5F4F5] dark:bg-[#131C2E] flex flex-col justify-end px-4 pt-4 pb-10 sm:px-6 sm:pt-6 sm:pb-11 lg:pr-14 flex-1 min-h-[220px] sm:min-h-[260px]">
                  <Image
                    src={slide.image}
                    alt={`${slide.title} ${slide.highlight}`}
                    fill
                    sizes="(max-width: 1024px) 100vw, 58vw"
                    unoptimized
                    priority={idx === 0}
                    fetchPriority={idx === 0 ? "high" : "low"}
                    loading={idx === 0 ? "eager" : "lazy"}
                    className="object-cover object-center"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/85 via-[#0F172A]/30 to-[#0F172A]/15 pointer-events-none" />

                  {/* Live Store Product Spotlight Strip */}
                  {slide.products.length > 0 && (
                    <div className="relative z-10 w-full">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-white/90 mb-2">
                        In Stock Now • Ready for Dispatch
                      </p>
                      <div className="flex sm:grid sm:grid-cols-3 gap-2.5 sm:gap-3 overflow-x-auto scrollbar-none snap-x snap-mandatory pb-1 sm:pb-0">
                        {slide.products.map((prod) => {
                          const pricing = calculateProductPricing(prod.price, prod.discount);
                          const coverUrl = resolveProductImage(prod);
                          return (
                            <Link
                              key={prod._id}
                              href={`/product/${prod._id}`}
                              className="group min-w-[136px] flex-1 sm:min-w-0 shrink-0 snap-start bg-white/95 dark:bg-slate-900/95 hover:bg-white dark:hover:bg-slate-900 rounded-xl p-2 sm:p-2.5 shadow-md border border-white/60 dark:border-slate-700 flex flex-col justify-between transition hover:-translate-y-0.5"
                            >
                              <div className="relative aspect-square w-full rounded-lg bg-[#F5F4F5] dark:bg-slate-800 overflow-hidden mb-1.5">
                                <ProductImage
                                  product={prod}
                                  src={coverUrl}
                                  alt={prod.name}
                                  fill
                                  sizes="160px"
                                  className="object-cover object-center group-hover:scale-105 transition-transform duration-300"
                                />
                                {pricing.isDiscounted && pricing.discountPercent > 0 && (
                                  <span className="absolute top-1 left-1 bg-[#DC2626] text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                                    -{pricing.discountPercent}%
                                  </span>
                                )}
                              </div>
                              <div>
                                <p className="text-[11px] sm:text-xs font-semibold text-[#0F172A] dark:text-white line-clamp-1 group-hover:text-[#F97316]">
                                  {prod.name}
                                </p>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <span className="text-xs sm:text-sm font-extrabold text-[#0F172A] dark:text-white">
                                    ₹{pricing.finalPrice.toLocaleString("en-IN")}
                                  </span>
                                  {pricing.isDiscounted && (
                                    <span className="hidden sm:inline text-[10px] text-slate-500 dark:text-slate-400 line-through">
                                      ₹{pricing.originalPrice.toLocaleString("en-IN")}
                                    </span>
                                  )}
                                </div>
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

        {/* Circular White Prev/Next Arrows (Decathlon style) */}
        <button
          type="button"
          onClick={prevSlide}
          className="hidden md:flex absolute left-2.5 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/95 dark:bg-slate-900/95 hover:bg-white dark:hover:bg-slate-900 text-[#0F172A] dark:text-white items-center justify-center shadow-md border border-slate-200 dark:border-slate-700 transition cursor-pointer"
          aria-label="Previous slide"
        >
          <ChevronLeft size={18} />
        </button>
        <button
          type="button"
          onClick={nextSlide}
          className="hidden md:flex absolute right-2.5 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/95 dark:bg-slate-900/95 hover:bg-white dark:hover:bg-slate-900 text-[#0F172A] dark:text-white items-center justify-center shadow-md border border-slate-200 dark:border-slate-700 transition cursor-pointer"
          aria-label="Next slide"
        >
          <ChevronRight size={18} />
        </button>

        {/* Bottom Indicator Dots */}
        <div className="absolute bottom-2 right-4 z-20 flex items-center gap-1.5 bg-black/40 backdrop-blur-xs px-2.5 py-1 rounded-full">
          {heroSlides.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => setCurrentSlide(idx)}
              aria-label={`Go to slide ${idx + 1}`}
              className="p-0.5 flex items-center justify-center rounded-full cursor-pointer"
            >
              <span
                className={`h-1.5 rounded-full transition-all duration-200 ${
                  idx === currentSlide ? "w-5 bg-[#F97316]" : "w-1.5 bg-white/70 hover:bg-white"
                }`}
              />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
