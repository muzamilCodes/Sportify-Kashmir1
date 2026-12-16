import Link from "next/link";
import { ArrowRight, Compass, Hammer, MapPin } from "lucide-react";

export default function WorkshopStorySection() {
  return (
    <section
      aria-labelledby="workshop-story-heading"
      className="rounded-2xl bg-[#F5F4F5] dark:bg-[#0F172A] text-[#0F172A] dark:text-white border border-slate-200 dark:border-slate-800 p-7 sm:p-10 lg:p-12"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#EA580C] dark:text-[#F97316] flex items-center gap-2">
            <Hammer size={14} />
            <span>Sangam &amp; Anantnag Craft • Handwara Hub</span>
          </p>

          <h2
            id="workshop-story-heading"
            className="sk-section-title text-2xl sm:text-3xl lg:text-4xl text-[#0F172A] dark:text-white"
          >
            From Kashmir Willow Groves to Match Crease
          </h2>

          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
            Every bat begins as air-seasoned local willow shaped by veteran craftsmen in Sangam and Anantnag, inspected for balance, grain count, and weight before dispatch.
          </p>
        </div>

        <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col gap-3">
          <Link
            href="/about"
            className="sk-btn-primary inline-flex items-center justify-center gap-2 px-6 py-3 text-sm cursor-pointer"
          >
            <span>Explore Our Workshop Story</span>
            <ArrowRight size={16} />
          </Link>
          <Link
            href="/bat-finder"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[44px] rounded-xl bg-white dark:bg-transparent border border-slate-300 dark:border-white/25 hover:border-[#F97316] hover:text-[#F97316] text-[#0F172A] dark:text-white font-semibold text-sm transition cursor-pointer"
          >
            <Compass size={16} />
            <span>Take the Bat Finder Quiz</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
