"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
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
}

export default function AmazonHeroCarousel(_props: AmazonHeroCarouselProps = {}) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);

  const heroSlides: HeroSlide[] = [
    {
      id: 1,
      tag: `Sangam Craft • Dispatched from ${STORE_CONFIG.dispatchOrigin}`,
      title: "Authentic Kashmir",
      highlight: "Willow Cricket Bats",
      subtitle: `Hand-selected clefts seasoned & pressed in Sangam and Anantnag workshops. ${STORE_CONFIG.shippingPromiseShort}.`,
      image: "/hero-banner-1.webp",
      link: "/products?category=Cricket",
      ctaText: "Shop Cricket Bats",
      bgClass: "bg-[#0F172A]",
    },
    {
      id: 2,
      tag: "Leather & Heavy Tennis Ball Ready",
      title: "Match-Grade Gear",
      highlight: "& Team Equipment",
      subtitle: "Built for local clubs, academies, and everyday athletes across Kashmir & India with COD and UPI support.",
      image: "/hero-banner-2.webp",
      link: "/products",
      ctaText: "Browse All Gear",
      bgClass: "bg-[#0F172A]",
    },
    {
      id: 3,
      tag: "Personalized Bat Fit Guide",
      title: "Right Weight, Grain",
      highlight: "& Handle Balance",
      subtitle: "Not sure between Short Handle, Harrow, Leather, or Tennis willow? Answer 4 quick questions in our Bat Finder.",
      image: "/hero-banner-3.webp",
      link: "/bat-finder",
      ctaText: "Find Your Perfect Bat",
      bgClass: "bg-[#0F172A]",
    },
  ];

  useEffect(() => {
    if (isPaused) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % heroSlides.length);
    }, 6000);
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

  return (
    <section
      aria-label="Featured Sports Collections"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className="relative h-[320px] sm:h-[380px] md:h-[440px] lg:h-[480px] w-full overflow-hidden bg-[#0F172A] select-none"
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
              {(idx === 0 || isActive) && (
                <img
                  src={slide.image}
                  alt={slide.title}
                  width={1600}
                  height={480}
                  loading={idx === 0 ? "eager" : "lazy"}
                  fetchPriority={idx === 0 ? "high" : "auto"}
                  decoding={idx === 0 ? "sync" : "async"}
                  className="absolute inset-0 w-full h-full object-cover object-center"
                />
              )}

              <div className="absolute inset-0 bg-gradient-to-r from-[#0F172A]/90 via-[#0F172A]/65 to-[#0F172A]/20 pointer-events-none" />

              <div className="container max-w-[1500px] mx-auto px-5 sm:px-8 md:px-14 lg:px-16 relative z-10">
                <div className="max-w-xl md:max-w-2xl space-y-3 md:space-y-4">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#F97316]/25 border border-[#F97316]/50 text-[#F5E9D3] tracking-wide">
                    <Sparkles size={12} className="text-[#F97316] shrink-0" />
                    {slide.tag}
                  </span>

                  {idx === 0 ? (
                    <h1 className="font-display text-2xl sm:text-4xl lg:text-5xl font-black text-[#F8FAFC] tracking-tight leading-[1.12]">
                      {slide.title}{" "}
                      <span className="text-[#F97316]">{slide.highlight}</span>
                    </h1>
                  ) : (
                    <h2 className="font-display text-2xl sm:text-4xl lg:text-5xl font-black text-[#F8FAFC] tracking-tight leading-[1.12]">
                      {slide.title}{" "}
                      <span className="text-[#F97316]">{slide.highlight}</span>
                    </h2>
                  )}

                  <p className="text-xs sm:text-sm lg:text-base text-slate-200 leading-relaxed max-w-lg line-clamp-2 sm:line-clamp-none">
                    {slide.subtitle}
                  </p>

                  <div className="pt-1 flex flex-wrap items-center gap-3">
                    <Link
                      href={slide.link}
                      className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#F97316] hover:bg-orange-600 text-white font-bold text-xs sm:text-sm transition shadow-lg cursor-pointer"
                    >
                      <span>{slide.ctaText}</span>
                      <ArrowRight size={15} />
                    </Link>
                    <Link
                      href="/sale"
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs sm:text-sm border border-white/25 backdrop-blur-xs transition cursor-pointer"
                    >
                      <Zap size={14} className="text-[#F97316]" />
                      <span>View Deals</span>
                    </Link>
                    <Link
                      href="/bat-finder"
                      className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl border border-[#F5E9D3]/40 text-[#F5E9D3] hover:bg-white/10 font-bold text-xs sm:text-sm transition cursor-pointer"
                    >
                      <Compass size={14} />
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
        className="hidden md:flex absolute left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-12 rounded-xl bg-black/45 hover:bg-black/75 text-white items-center justify-center transition border border-white/20 cursor-pointer"
        aria-label="Previous slide"
      >
        <ChevronLeft size={22} />
      </button>
      <button
        type="button"
        onClick={nextSlide}
        className="hidden md:flex absolute right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-12 rounded-xl bg-black/45 hover:bg-black/75 text-white items-center justify-center transition border border-white/20 cursor-pointer"
        aria-label="Next slide"
      >
        <ChevronRight size={22} />
      </button>

      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2">
        {heroSlides.map((slide, idx) => (
          <button
            key={slide.id}
            type="button"
            onClick={() => setCurrentSlide(idx)}
            aria-label={`Go to slide ${idx + 1}`}
            className={`h-2 rounded-full transition-all duration-200 cursor-pointer ${
              idx === currentSlide ? "w-7 bg-[#F97316]" : "w-2 bg-white/55 hover:bg-white/85"
            }`}
          />
        ))}
      </div>
    </section>
  );
}
