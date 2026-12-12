"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  Compass,
  Award,
  ShieldCheck,
  MessageCircle,
  CheckCircle2,
  Sparkles,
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
      subtitle: `Match-ready willow billets seasoned for leather & tennis play. ${STORE_CONFIG.shippingPromiseShort}.`,
      image: STORE_CONFIG.heroImages.primary,
      imageAlt: "Authentic Kashmir Willow Cricket Bat by Sportify Kashmir",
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
      subtitle: "Pair your Kashmir willow bat with grips, balls & toe guard for an instant 10% combo savings.",
      image: STORE_CONFIG.heroImages.secondary,
      imageAlt: "Sportify Kashmir Cricket Bat and Match Kit Bundles",
      primaryCta: "Build Your Combo",
      primaryLink: "/bundles",
      secondaryCta: "Find My Bat",
      secondaryLink: "/bat-finder",
      chips: [
        { text: "Bat + Grip + Ball", tone: "cream" },
        { text: "Save 10% Combo Deal", tone: "green" },
        { text: STORE_CONFIG.shippingPromiseShort, tone: "default" },
      ],
    },
    {
      id: 3,
      badge: "Handwara Direct Dispatch",
      titlePrefix: "Season Deals on ",
      highlight: "Match-Grade",
      titleSuffix: " Sports Gear",
      subtitle: `Verified specs, transparent pricing, COD & Razorpay UPI across Kashmir.`,
      image: STORE_CONFIG.heroImages.guide,
      imageAlt: "Sportify Kashmir Season Deals and Sports Gear",
      primaryCta: "Explore Deals",
      primaryLink: "/sale",
      secondaryCta: "Find My Bat",
      secondaryLink: "/bat-finder",
      chips: [
        { text: "COD & UPI Ready", tone: "cream" },
        { text: STORE_CONFIG.shippingPromiseShort, tone: "default" },
        { text: "7-Day Replacement", tone: "green" },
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

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === "ArrowLeft") prevSlide();
    else if (e.key === "ArrowRight") nextSlide();
  };

  const slide = heroSlides[currentSlide] || heroSlides[0];
  const isFirst = currentSlide === 0;

  return (
    <section
      aria-label="Featured Kashmir Willow & Sports Collections"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className="relative w-full min-h-[430px] max-h-[480px] lg:max-h-none lg:h-[min(70vh,560px)] lg:min-h-[480px] bg-[#0F172A] text-[#F8FAFC] overflow-hidden select-none flex items-center focus:outline-none"
    >
      {/* Navy-to-Orange radial spotlight glow behind right showcase */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_55%_65%_at_76%_48%,rgba(249,115,22,0.22),transparent_72%)]"
      />
      {/* Dark readable vignette overlay across left & bottom for guaranteed contrast */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0F172A]/95 via-[#0F172A]/75 to-transparent"
      />

      <div className="max-w-[1280px] mx-auto px-4 md:px-6 pt-3 pb-7 lg:py-8 relative z-10 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-10 items-center">
          {/* Right / Mobile-Top Bat Showcase */}
          <div className="order-1 lg:order-2 lg:col-span-5 flex flex-col items-center justify-center relative">
            <div className="relative w-full max-w-[340px] h-[136px] sm:max-w-[380px] sm:h-[180px] lg:max-w-[440px] lg:h-[360px] rounded-[12px] flex items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_55%_45%,rgba(249,115,22,0.34)_0%,rgba(15,23,42,0.96)_74%)] border border-white/15 shadow-2xl">
              <Image
                src={slide.image}
                alt={slide.imageAlt}
                width={880}
                height={720}
                sizes="(max-width: 640px) 340px, (max-width: 1024px) 380px, 440px"
                unoptimized
                priority={isFirst}
                loading={isFirst ? "eager" : "lazy"}
                className={
                  isFirst
                    ? "w-full h-full object-contain object-center p-2 lg:p-4 mix-blend-lighten"
                    : "w-full h-full object-cover object-center"
                }
              />

              {/* Dark gradient overlay to ensure overlaid chips remain crisp */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0F172A]/90 via-transparent to-[#0F172A]/25"
              />

              {/* In-Stock Green Tag (Top Left) */}
              <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#16A34A] text-white text-[10px] font-extrabold tracking-wide shadow">
                <CheckCircle2 size={11} />
                {t("product.inStock", "In stock")}
              </span>

              {/* Floating Info Chips anchored on image bottom (saves vertical height on mobile!) */}
              <div className="absolute inset-x-2.5 bottom-2.5 flex items-center gap-1.5 flex-wrap">
                {slide.chips.slice(0, 2).map((chip, idx) => (
                  <span
                    key={idx}
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] lg:text-[11px] font-bold border backdrop-blur-sm ${
                      chip.tone === "green"
                        ? "bg-[#16A34A]/85 border-[#16A34A] text-white"
                        : chip.tone === "cream"
                        ? "bg-[#F5E9D3] border-[#F5E9D3] text-[#0F172A]"
                        : "bg-[#0F172A]/85 border-white/25 text-[#F8FAFC]"
                    }`}
                  >
                    {chip.text}
                  </span>
                ))}
              </div>
            </div>

            {/* Extra Floating Desktop Chip (bottom right glow accent) */}
            {slide.chips[2] && (
              <div className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-[12px] bg-[#1E293B]/95 border border-white/15 text-[#F8FAFC] text-xs font-bold shadow-xl mt-3">
                <Sparkles size={13} className="text-[#F97316]" />
                <span>{slide.chips[2].text}</span>
              </div>
            )}
          </div>

          {/* Left / Mobile-Bottom Headline, Subtitle, CTAs & Trust Strip */}
          <div className="order-2 lg:order-1 lg:col-span-7 flex flex-col justify-center space-y-2 lg:space-y-4 text-left">
            <div className="inline-flex w-fit items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#F5E9D3]/15 border border-[#F97316]/50 text-[#F5E9D3]">
              <Award size={12} className="text-[#F97316] shrink-0" />
              <span>{slide.badge}</span>
            </div>

            {isFirst ? (
              <h1
                className="font-display font-extrabold tracking-tight leading-[1.1] text-[#F8FAFC]"
                style={{ fontSize: "clamp(1.65rem, 3.6vw, 3.25rem)" }}
              >
                {slide.titlePrefix}
                <span className="text-[#F97316]">{slide.highlight}</span>
                {slide.titleSuffix}
              </h1>
            ) : (
              <h2
                className="font-display font-extrabold tracking-tight leading-[1.1] text-[#F8FAFC]"
                style={{ fontSize: "clamp(1.65rem, 3.6vw, 3.25rem)" }}
              >
                {slide.titlePrefix}
                <span className="text-[#F97316]">{slide.highlight}</span>
                {slide.titleSuffix}
              </h2>
            )}

            <p className="text-[13px] lg:text-base text-slate-200 leading-snug max-w-xl line-clamp-2">
              {slide.subtitle}
            </p>

            {/* Primary & Secondary Buttons: Full-width stacked on mobile (min 44px), inline on desktop */}
            <div className="pt-0.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
              <Link
                href={slide.primaryLink}
                className="w-full sm:w-auto min-h-[44px] lg:min-h-[48px] px-6 py-2.5 rounded-[12px] bg-[#F97316] hover:bg-[#EA580C] text-[#0F172A] font-extrabold text-sm flex items-center justify-center gap-2 transition duration-150 shadow-lg shadow-orange-500/20"
              >
                <span>{slide.primaryCta}</span>
                <ArrowRight size={16} />
              </Link>
              <Link
                href={slide.secondaryLink}
                className="w-full sm:w-auto min-h-[44px] lg:min-h-[48px] px-5 py-2.5 rounded-[12px] border-2 border-[#F5E9D3]/50 hover:border-[#F97316] text-[#F8FAFC] hover:text-[#F97316] font-bold text-sm flex items-center justify-center gap-2 transition duration-150 bg-white/5"
              >
                <Compass size={16} />
                <span>{slide.secondaryCta}</span>
              </Link>
            </div>

            {/* Slim Trust Strip (1 row, fits cleanly at 390px and scrolls gracefully at 360px) */}
            <div className="pt-1 flex items-center justify-between sm:justify-start gap-2.5 sm:gap-6 overflow-x-auto scrollbar-none whitespace-nowrap border-t border-white/10 text-[10.5px] sm:text-xs font-semibold text-[#F5E9D3]">
              <span className="inline-flex items-center gap-1 shrink-0 py-1">
                <Award size={12} className="text-[#F97316]" />
                <span>{t("hero.trust.handcrafted", "100% Handcrafted")}</span>
              </span>
              <span className="inline-flex items-center gap-1 shrink-0 py-1">
                <ShieldCheck size={12} className="text-[#16A34A]" />
                <span>{t("hero.trust.replacement", "7-Day Replacement")}</span>
              </span>
              <span className="inline-flex items-center gap-1 shrink-0 py-1">
                <MessageCircle size={12} className="text-[#16A34A]" />
                <span>{t("hero.trust.whatsapp", "WhatsApp Support")}</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Small Indicator Dots Only */}
      <div className="flex items-center gap-1.5 absolute bottom-1.5 left-1/2 -translate-x-1/2 z-20">
        {heroSlides.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setCurrentSlide(idx)}
            aria-label={`Go to slide ${idx + 1}`}
            aria-current={idx === currentSlide ? "true" : undefined}
            className="min-w-[28px] min-h-[24px] flex items-center justify-center rounded-full cursor-pointer"
          >
            <span
              className={`h-1.5 rounded-full transition-all duration-150 ${
                idx === currentSlide ? "w-5 bg-[#F97316]" : "w-1.5 bg-white/45"
              }`}
            />
          </button>
        ))}
      </div>
    </section>
  );
}
