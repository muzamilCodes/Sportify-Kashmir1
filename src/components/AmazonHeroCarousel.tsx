"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Compass,
  Award,
  ShieldCheck,
  MessageCircle,
  CheckCircle2,
} from "lucide-react";
import { STORE_CONFIG } from "@/lib/storeConfig";
import { useLanguage } from "@/context/LanguageContext";

interface HeroSlide {
  id: number;
  badge: string;
  titlePrefix: string;
  highlight: string;
  titleSuffix: string;
  subtitle: string;
  image: string;
  imageAlt: string;
  primaryCta: string;
  primaryLink: string;
  secondaryCta: string;
  secondaryLink: string;
  chips: Array<{ text: string; tone?: "green" | "cream" | "default" }>;
}

export default function AmazonHeroCarousel() {
  const { t } = useLanguage();
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);

  const heroSlides: HeroSlide[] = [
    {
      id: 1,
      badge: "Handcrafted in Sangam & Anantnag",
      titlePrefix: "Authentic ",
      highlight: "Kashmir Willow",
      titleSuffix: " Cricket Bats",
      subtitle: `Hand-selected billets seasoned for leather & tennis play. ${STORE_CONFIG.shippingPromiseShort}.`,
      image: STORE_CONFIG.heroImages.primary,
      imageAlt: "Handcrafted Kashmir Willow Cricket Bat by Sportify Kashmir",
      primaryCta: "Shop Cricket Bats",
      primaryLink: "/products?category=Cricket",
      secondaryCta: "Find My Bat",
      secondaryLink: "/bat-finder",
      chips: [
        { text: "Grade 1 Willow", tone: "cream" },
        { text: STORE_CONFIG.shippingPromiseShort, tone: "default" },
        { text: "1-3 day Valley delivery", tone: "green" },
      ],
    },
    {
      id: 2,
      badge: "Match Kit Combo • Save 10%",
      titlePrefix: "Complete ",
      highlight: "Combo Bundles",
      titleSuffix: " Ready for Pitch",
      subtitle: "Pair your Kashmir willow bat with grips, balls & toe guard and unlock an instant 10% combo discount.",
      image: STORE_CONFIG.heroImages.secondary,
      imageAlt: "Sportify Kashmir Cricket Bat and Match Kit Bundles",
      primaryCta: "Build Your Combo",
      primaryLink: "/bundles",
      secondaryCta: "Find My Bat",
      secondaryLink: "/bat-finder",
      chips: [
        { text: "Bat + Grip + Ball", tone: "cream" },
        { text: "Save 10% Bundle Deal", tone: "green" },
        { text: STORE_CONFIG.shippingPromiseShort, tone: "default" },
      ],
    },
    {
      id: 3,
      badge: "Handwara Direct Dispatch",
      titlePrefix: "Season Deals on ",
      highlight: "Match-Grade",
      titleSuffix: " Sports Gear",
      subtitle: `Verified specs, transparent pricing, COD & Razorpay UPI. ${STORE_CONFIG.shippingPromiseDetailed}.`,
      image: STORE_CONFIG.heroImages.guide,
      imageAlt: "Sportify Kashmir Season Deals and Sports Gear",
      primaryCta: "Explore Deals",
      primaryLink: "/sale",
      secondaryCta: "Find My Bat",
      secondaryLink: "/bat-finder",
      chips: [
        { text: "In stock", tone: "green" },
        { text: "COD & UPI Ready", tone: "cream" },
        { text: STORE_CONFIG.shippingPromiseShort, tone: "default" },
      ],
    },
  ];

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  useEffect(() => {
    if (isPaused || prefersReducedMotion) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % heroSlides.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [heroSlides.length, isPaused, prefersReducedMotion]);

  const prevSlide = () => setCurrentSlide((prev) => (prev - 1 + heroSlides.length) % heroSlides.length);
  const nextSlide = () => setCurrentSlide((prev) => (prev + 1) % heroSlides.length);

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
      else if (distance < -40) prevSlide();
    }
    setIsPaused(false);
  };

  const slide = heroSlides[currentSlide] || heroSlides[0];
  const isFirst = currentSlide === 0;

  return (
    <section
      aria-label="Featured Kashmir Willow & Sports Collections"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className="relative w-full min-h-[420px] lg:h-[min(66vh,520px)] lg:min-h-[450px] bg-[#0F172A] text-[#F8FAFC] overflow-hidden select-none flex items-center"
    >
      {/* Subtle radial studio glow in background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_55%_60%_at_75%_50%,rgba(249,115,22,0.18),transparent_70%)]"
      />

      <div className="container max-w-[1440px] mx-auto px-4 sm:px-6 md:px-14 lg:px-16 pt-3 pb-9 sm:pt-4 sm:pb-10 lg:py-6 lg:pb-10 relative z-10 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 sm:gap-4 lg:gap-8 items-center">
          {/* Right / Mobile-Top Product Image Showcase */}
          <div className="order-1 lg:order-2 lg:col-span-5 flex flex-col items-center justify-center relative">
            <div className="relative w-full max-w-[170px] h-[126px] sm:max-w-[260px] sm:h-[200px] lg:max-w-[380px] lg:h-[340px] rounded-2xl flex items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_center,rgba(249,115,22,0.22)_0%,rgba(15,23,42,0.92)_72%)] border border-white/10 shadow-2xl">
              <Image
                src={slide.image}
                alt={slide.imageAlt}
                width={760}
                height={760}
                sizes="(max-width: 640px) 220px, (max-width: 1024px) 280px, 390px"
                priority={isFirst}
                loading={isFirst ? "eager" : "lazy"}
                className="w-full h-full object-cover object-center"
              />
              {/* Bottom gradient overlay on mobile image edge for clean visual separation */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#0F172A]/85 to-transparent lg:hidden"
              />

              {/* In-Stock Green Pill on Top Corner */}
              <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#16A34A] text-white text-[10px] font-extrabold tracking-wide shadow">
                <CheckCircle2 size={11} />
                {t("product.inStock", "In stock")}
              </span>
            </div>

            {/* 3 Small Floating Info Chips (Desktop cleanly anchored around image; compact row on mobile) */}
            <div className="mt-2 lg:mt-0 lg:static flex flex-wrap justify-center gap-1.5 lg:gap-2">
              {slide.chips.map((chip, idx) => (
                <span
                  key={idx}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-bold border shadow-sm ${
                    chip.tone === "green"
                      ? "bg-[#16A34A]/20 border-[#16A34A]/50 text-emerald-300"
                      : chip.tone === "cream"
                      ? "bg-[#F5E9D3]/15 border-[#F5E9D3]/40 text-[#F5E9D3]"
                      : "bg-[#1E293B]/90 border-white/15 text-[#F8FAFC]"
                  }`}
                >
                  {chip.text}
                </span>
              ))}
            </div>
          </div>

          {/* Left / Mobile-Bottom Headline, Description, Actions & Trust Strip */}
          <div className="order-2 lg:order-1 lg:col-span-7 flex flex-col justify-center space-y-2 sm:space-y-3 text-left">
            <div className="inline-flex w-fit items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#F5E9D3]/15 border border-[#F97316]/50 text-[#F5E9D3]">
              <Award size={12} className="text-[#F97316] shrink-0" />
              <span>{slide.badge}</span>
            </div>

            {isFirst ? (
              <h1
                className="font-display font-black tracking-tight leading-[1.1] text-[#F8FAFC]"
                style={{ fontSize: "clamp(1.75rem, 3.6vw, 3.35rem)" }}
              >
                {slide.titlePrefix}
                <span className="text-[#F97316]">{slide.highlight}</span>
                {slide.titleSuffix}
              </h1>
            ) : (
              <h2
                className="font-display font-black tracking-tight leading-[1.1] text-[#F8FAFC]"
                style={{ fontSize: "clamp(1.75rem, 3.6vw, 3.35rem)" }}
              >
                {slide.titlePrefix}
                <span className="text-[#F97316]">{slide.highlight}</span>
                {slide.titleSuffix}
              </h2>
            )}

            <p className="text-sm sm:text-base text-slate-200 leading-snug max-w-xl">
              {slide.subtitle}
            </p>

            {/* Primary & Secondary Buttons: Full width stacked on mobile (min 48px), side-by-side on desktop */}
            <div className="pt-0.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
              <Link
                href={slide.primaryLink}
                className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-[#F97316] hover:bg-orange-600 text-[#0F172A] font-extrabold text-sm flex items-center justify-center gap-2 transition shadow-lg shadow-orange-500/20"
              >
                <span>{slide.primaryCta}</span>
                <ArrowRight size={16} />
              </Link>
              <Link
                href={slide.secondaryLink}
                className="w-full sm:w-auto min-h-[48px] px-5 py-3 rounded-xl border-2 border-[#F5E9D3]/50 hover:border-[#F97316] text-[#F8FAFC] hover:text-[#F97316] font-bold text-sm flex items-center justify-center gap-2 transition bg-white/5"
              >
                <Compass size={16} />
                <span>{slide.secondaryCta}</span>
              </Link>
            </div>

            {/* Slim Trust Strip (1 row, horizontal scroll without scrollbar on mobile) */}
            <div className="pt-1.5 flex items-center gap-4 sm:gap-6 overflow-x-auto scrollbar-none whitespace-nowrap border-t border-white/10 text-xs font-semibold text-[#F5E9D3]">
              <span className="inline-flex items-center gap-1.5 shrink-0 py-1">
                <Award size={14} className="text-[#F97316]" />
                <span>{t("hero.trust.handcrafted", "100% Handcrafted")}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 shrink-0 py-1">
                <ShieldCheck size={14} className="text-[#16A34A]" />
                <span>{t("hero.trust.replacement", "7-Day Replacement")}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 shrink-0 py-1">
                <MessageCircle size={14} className="text-[#16A34A]" />
                <span>{t("hero.trust.whatsapp", "WhatsApp Support")}</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Desktop-only Prev / Next Arrows */}
      <button
        type="button"
        onClick={prevSlide}
        className="hidden md:flex absolute left-3 top-1/2 -translate-y-1/2 z-20 w-10 h-11 rounded-xl bg-black/40 hover:bg-black/70 text-white items-center justify-center transition border border-white/15 cursor-pointer"
        aria-label="Previous slide"
      >
        <ChevronLeft size={20} />
      </button>
      <button
        type="button"
        onClick={nextSlide}
        className="hidden md:flex absolute right-3 top-1/2 -translate-y-1/2 z-20 w-10 h-11 rounded-xl bg-black/40 hover:bg-black/70 text-white items-center justify-center transition border border-white/15 cursor-pointer"
        aria-label="Next slide"
      >
        <ChevronRight size={20} />
      </button>

      {/* Small Indicator Dots */}
      <div className="flex items-center gap-1 absolute bottom-1.5 left-1/2 -translate-x-1/2 z-20">
        {heroSlides.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setCurrentSlide(idx)}
            aria-label={`Go to slide ${idx + 1}`}
            className="w-8 h-8 flex items-center justify-center rounded-full cursor-pointer"
          >
            <span
              className={`h-1.5 rounded-full transition-all ${
                idx === currentSlide ? "w-5 bg-[#F97316]" : "w-1.5 bg-white/45"
              }`}
            />
          </button>
        ))}
      </div>
    </section>
  );
}
