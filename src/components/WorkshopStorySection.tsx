import Link from "next/link";
import { ArrowRight, Compass, Hammer, MapPin } from "lucide-react";

export default function WorkshopStorySection() {
  return (
    <section
      aria-labelledby="workshop-story-heading"
      className="rounded-2xl bg-[#F5E9D3] dark:bg-zinc-900 border border-amber-200/80 dark:border-zinc-800 p-6 sm:p-8 lg:p-10"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0F172A] text-[#F8FAFC] text-xs font-bold">
            <Hammer size={13} className="text-[#F97316]" />
            <span>Sangam &amp; Anantnag Craft • Handwara Hub</span>
          </div>

          <h2
            id="workshop-story-heading"
            className="sk-section-title text-2xl sm:text-3xl text-[#0F172A] dark:text-[#F8FAFC]"
          >
            From Kashmir Willow Groves to Match Crease
          </h2>

          <p className="text-sm sm:text-base text-[#0F172A]/85 dark:text-slate-300 leading-relaxed">
            Every Sportify Kashmir bat starts as seasoned local willow clefts shaped by experienced craftsmen in Sangam and Anantnag. Each blade is balanced by weight range, grain count, handle profile, and pressing before dispatch from our Handwara store.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="rounded-xl bg-white/85 dark:bg-zinc-800/80 p-3 border border-amber-200/60 dark:border-zinc-700">
              <p className="text-xs font-extrabold text-[#0F172A] dark:text-white">
                Air-Dried Clefts
              </p>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                Moisture-checked billets graded for leather &amp; tennis play
              </p>
            </div>
            <div className="rounded-xl bg-white/85 dark:bg-zinc-800/80 p-3 border border-amber-200/60 dark:border-zinc-700">
              <p className="text-xs font-extrabold text-[#0F172A] dark:text-white">
                Handwara Dispatch
              </p>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5 flex items-center gap-1">
                <MapPin size={12} className="text-[#16A34A] shrink-0" />
                Checked before boxing
              </p>
            </div>
            <div className="rounded-xl bg-white/85 dark:bg-zinc-800/80 p-3 border border-amber-200/60 dark:border-zinc-700">
              <p className="text-xs font-extrabold text-[#0F172A] dark:text-white">
                Transparent Specs
              </p>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                Clear blade size, handle &amp; weight details
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col gap-3">
          <Link
            href="/about"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white font-bold text-sm transition cursor-pointer"
          >
            <span>Explore Our Workshop Story</span>
            <ArrowRight size={16} />
          </Link>
          <Link
            href="/bat-finder"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-[#F97316] hover:bg-orange-600 text-white font-bold text-sm transition cursor-pointer"
          >
            <Compass size={16} />
            <span>Take the Bat Finder Quiz</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
