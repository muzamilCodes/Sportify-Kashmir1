"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Sparkles,
  Zap,
  Compass,
} from "lucide-react";
import { STORE_CONFIG } from "@/lib/storeConfig";

interface HeroSlide {
  id: number;
  tag: string;
  title: string;
  highlight: string;
  subtitle: string;
  image: string;
  link: string;
  ctaText: string;
  bgClass: string;
}

interface AmazonHeroCarouselProps {
  initialProducts?: any[];
  initialBanners?: any[];
}

export default function AmazonHeroCarousel({ initialBanners = [] }: AmazonHeroCarouselProps = {}) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);

  const defaultSlides: HeroSlide[] = [
    {
      id: 1,
      tag: `Sangam & Anantnag • ${STORE_CONFIG.dispatchOrigin}`,
      title: "Authentic Kashmir",
      highlight: "Willow Cricket Bats",
      subtitle: `Hand-seasoned clefts crafted for pitch performance. ${STORE_CONFIG.shippingPromiseShort}.`,
      image: STORE_CONFIG.heroImages.primary,
      link: "/products?category=Cricket",
      ctaText: "Shop Cricket Bats",
      bgClass: "bg-[#0F172A]",
    },
    {
      id: 2,
      tag: "Leather & Tennis Ball Equipment",
      title: "Match-Grade Gear",
      highlight: "& Team Equipment",
      subtitle: "Engineered for local clubs, academies, and everyday athletes across Kashmir.",
      image: STORE_CONFIG.heroImages.secondary,
      link: "/products",
      ctaText: "Browse All Gear",
      bgClass: "bg-[#0F172A]",
    },
    {
      id: 3,
      tag: "Personalized Fit Guide",
      title: "Right Weight, Grain",
      highlight: "& Balance",
      subtitle: "Find your exact handle profile, willow grade, and blade size in under 60 seconds.",
      image: STORE_CONFIG.heroImages.guide,
      link: "/bat-finder",
      ctaText: "Find Your Perfect Bat",
      bgClass: "bg-[#0F172A]",
    },
  ];

  const dynamicSlides: HeroSlide[] = Array.isArray(initialBanners) && initialBanners.length > 0
    ? initialBanners.slice(0, 3).map((b: any, i: number) => ({
        id: i + 100,
        tag: b.badge || "Featured Collection",
        title: b.title || "Sportify Kashmir",
        highlight: b.titleHighlight || "Official Gear",
        subtitle: b.subtitle || STORE_CONFIG.shippingPromiseShort,
        image: b.image || defaultSlides[i % defaultSlides.length].image,
        link: b.link || "/products",
        ctaText: b.buttonText || "Shop Now",
        bgClass: "bg-[#0F172A]",
      }))
    : [];

  const heroSlides = dynamicSlides.length > 0 ? dynamicSlides : defaultSlides;

  // Auto-cycle hero slides smoothly (pauses on hover/swipe)
  useEffect(() => {
    if (isPaused) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % heroSlides.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [heroSlides.length, isPaused]);

  const prevSlide = () => {
    setCurrentSlide((prev) => (prev - 1 + heroSlides.length) % heroSlides.length);
  };

  const nextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % heroSlides.length);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    setIsPaused(true);
    setTouchEnd(null);
    setTouchStart(e.targetTouches[0].clientX);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientX);
  };

  const handleTouchEnd = () => {
    if (touchStart !== null && touchEnd !== null) {
      const distance = touchStart - touchEnd;
      if (distance > 40) nextSlide();
      if (distance < -40) prevSlide();
    }
    setIsPaused(false);
  };

  return (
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
      className="relative h-[340px] sm:h-[400px] md:h-[440px] lg:h-[480px] w-full overflow-hidden bg-[#0F172A] select-none focus:outline-none"
    >
      {heroSlides.map((slide, idx) => {
        const isActive = idx === currentSlide;
        return (
          <div
            key={slide.id}
            className={`absolute inset-0 transition-opacity duration-700 ${
              isActive ? "opacity-100 z-10" : "opacity-0 z-0 pointer-events-none"
            }`}
          >
            <div className={`w-full h-full ${slide.bgClass} flex items-center relative overflow-hidden`}>
              <Image
                src={slide.image}
                alt={slide.title}
                fill
                sizes="100vw"
                unoptimized
                priority={idx === 0}
                loading={idx === 0 ? "eager" : "lazy"}
                className="object-cover object-[72%_center] md:object-center"
              />

              <div className="absolute inset-0 bg-gradient-to-r from-[#0F172A]/95 via-[#0F172A]/70 to-[#0F172A]/15 pointer-events-none" />

              <div className="container max-w-[1400px] mx-auto px-5 sm:px-10 md:px-16 relative z-10">
                <div className="max-w-lg md:max-w-xl space-y-3 sm:space-y-4">
                  <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.14em] text-[#F97316]">
                    {slide.tag}
                  </p>

                  {idx === 0 ? (
                    <h1 className="font-display text-2xl sm:text-4xl lg:text-[2.75rem] font-bold text-[#F8FAFC] tracking-tight leading-[1.1]">
                      {slide.title}{" "}
                      <span className="text-[#F97316] block sm:inline">{slide.highlight}</span>
                    </h1>
                  ) : (
                    <h2 className="font-display text-2xl sm:text-4xl lg:text-[2.75rem] font-bold text-[#F8FAFC] tracking-tight leading-[1.1]">
                      {slide.title}{" "}
                      <span className="text-[#F97316] block sm:inline">{slide.highlight}</span>
                    </h2>
                  )}

                  <p className="text-xs sm:text-sm md:text-base text-slate-300 leading-relaxed max-w-md line-clamp-2">
                    {slide.subtitle}
                  </p>

                  <div className="pt-1 flex flex-wrap items-center gap-3">
                    <Link
                      href={slide.link}
                      className="sk-btn-primary inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 text-xs sm:text-sm cursor-pointer"
                    >
                      <span>{slide.ctaText}</span>
                      <ArrowRight size={15} />
                    </Link>
                    <Link
                      href="/bat-finder"
                      className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 min-h-[44px] rounded-xl border border-white/25 text-white hover:bg-white/10 font-semibold text-xs sm:text-sm transition cursor-pointer"
                    >
                      <Compass size={15} />
                      <span>Bat Finder</span>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })}

      <button
        type="button"
        onClick={prevSlide}
        className="hidden md:flex absolute left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-[#0F172A]/60 hover:bg-[#0F172A]/90 text-white items-center justify-center transition border border-white/15 cursor-pointer"
        aria-label="Previous slide"
      >
        <ChevronLeft size={20} />
      </button>
      <button
        type="button"
        onClick={nextSlide}
        className="hidden md:flex absolute right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-[#0F172A]/60 hover:bg-[#0F172A]/90 text-white items-center justify-center transition border border-white/15 cursor-pointer"
        aria-label="Next slide"
      >
        <ChevronRight size={20} />
      </button>

      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5">
        {heroSlides.map((slide, idx) => (
          <button
            key={slide.id}
            type="button"
            onClick={() => setCurrentSlide(idx)}
            aria-label={`Go to slide ${idx + 1}`}
            className="p-1.5 flex items-center justify-center rounded-full cursor-pointer"
          >
            <span
              className={`h-1.5 rounded-full transition-all duration-200 ${
                idx === currentSlide ? "w-6 bg-[#F97316]" : "w-1.5 bg-white/50 hover:bg-white/85"
              }`}
            />
          </button>
        ))}
      </div>
    </section>
  );
}
