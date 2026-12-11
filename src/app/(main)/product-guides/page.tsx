"use client";

import { useState } from "react";
import Link from "next/link";
import { Award, BookOpen, CheckCircle, ChevronDown, ChevronRight, Shield, TrendingUp } from "lucide-react";

interface GuideItem {
  id: string;
  title: string;
  description: string;
  readTime: string;
  category: string;
  shopHref: string;
  shopLabel: string;
  highlights: string[];
  sections: Array<{ heading: string; body: string }>;
}

const GUIDES: GuideItem[] = [
  {
    id: "cricket-bat",
    title: "How to Choose the Right Kashmir Willow Cricket Bat",
    description: "Complete guide to selecting the right willow grade, blade weight, sweet spot, and handle grip for leather or tennis ball play.",
    readTime: "5 min read",
    category: "Cricket",
    shopHref: "/categories/cricket",
    shopLabel: "Shop Cricket Bats",
    highlights: [
      "Grade A Kashmir Willow balances durability with crisp rebound for club and turf matches.",
      "Pick 1,140g–1,200g for fast bat speed; 1,220g+ for heavier boundary hitters.",
      "Always knock in the edges and toe for 2–3 hours with a wooden mallet before leather-ball use.",
    ],
    sections: [
      {
        heading: "1. Match Blade Size to Player Height",
        body: "Short Handle (SH) fits most players 5'6\" and taller. Youth players between 4'9\" and 5'3\" perform better with Size 5 or Size 6 blades for cleaner footwork and timing.",
      },
      {
        heading: "2. Mid vs. Low Sweet Spot",
        body: "On low-bounce matting and subcontinental pitches across Kashmir, a mid-to-low swell maximizes front-foot drives and lofted shots.",
      },
      {
        heading: "3. Care & Oiling",
        body: "Apply raw linseed oil sparingly (avoiding the splice and stickers), allow 24 hours horizontally to dry, and apply a scuff sheet before match play.",
      },
    ],
  },
  {
    id: "football-boots",
    title: "Football Boots & Match Ball Buying Guide",
    description: "Choose the correct stud soleplate (FG, AG, TF) and match-grade hand-stitched ball size for local grounds and synthetic turf.",
    readTime: "4 min read",
    category: "Football",
    shopHref: "/categories/football",
    shopLabel: "Shop Football Gear",
    highlights: [
      "Firm Ground (FG) molded studs suit natural grass fields; Turf (TF) rubber lugs excel on artificial turf.",
      "Leave half a thumb width (approx. 5mm) at the toe box for thick football socks.",
      "Size 5 balls are standard for ages 12+ and tournament play.",
    ],
    sections: [
      {
        heading: "1. Soleplate Selection by Surface",
        body: "Using FG blades on hard dirt or rough artificial turf accelerates stud wear and ankle strain. Match TF outsoles to hard/artificial surfaces and FG studs to maintained grass pitches.",
      },
      {
        heading: "2. Upper Material Fit",
        body: "Synthetic microfibers stay light in rain and keep locked fit, while textured control uppers add friction on wet ball touches.",
      },
      {
        heading: "3. Post-Match Care",
        body: "Brush off mud immediately, pull insoles out, and dry boots away from direct heaters so glues and stitching stay intact.",
      },
    ],
  },
  {
    id: "home-gym",
    title: "Home Gym & Running Gear Selection Guide",
    description: "Build an effective home strength and conditioning setup with hex dumbbells, anti-slip mats, and cushioned running shoes.",
    readTime: "6 min read",
    category: "Gym & Fitness",
    shopHref: "/categories/gym-fitness",
    shopLabel: "Shop Gym & Fitness",
    highlights: [
      "Hexagonal rubber-coated dumbbells prevent floor damage and stop weights from rolling between sets.",
      "Look for 6mm–8mm high-density anti-slip mats for joint cushioning during planks and stretches.",
      "Replace high-mileage running shoes every 600–800 km to preserve midsole cushioning.",
    ],
    sections: [
      {
        heading: "1. Choosing Starter Dumbbell Weights",
        body: "A versatile pair of 5kg–10kg rubber hex dumbbells covers shoulder presses, goblet squats, curls, and bent-over rows at home.",
      },
      {
        heading: "2. Stability vs. Neutral Running Footwear",
        body: "Runners whose arches roll inward benefit from structured stability shoes, while neutral runners feel smoothest in lightweight responsive foam trainers.",
      },
      {
        heading: "3. Floor Protection & Storage",
        body: "Wipe rubber grips and mats down with a damp cloth after training and store away from damp basements or direct sunlight.",
      },
    ],
  },
  {
    id: "badminton",
    title: "Badminton Racket Weight & String Tension Guide",
    description: "Understand 3U/4U weight classes, head-heavy vs. even balance, and shuttle selection for indoor courts.",
    readTime: "4 min read",
    category: "Badminton",
    shopHref: "/categories/badminton",
    shopLabel: "Shop Badminton Gear",
    highlights: [
      "4U (80–84g) frames offer quick net defense and doubles maneuverability.",
      "Start recreational/club rackets at 22–24 lbs tension before stepping up to 26+ lbs.",
      "Use Speed 76/77 nylon or feather shuttles tuned to indoor court temperature.",
    ],
    sections: [
      {
        heading: "1. Head Balance Explained",
        body: "Head-heavy rackets boost rear-court smash power for singles players; head-light and even-balance frames speed up rapid doubles drives and defense.",
      },
      {
        heading: "2. Grip Replacement",
        body: "Swap tacky PU overgrips every 2–3 weeks of regular court sessions to prevent racket slippage and blister formation.",
      },
    ],
  },
];

export default function ProductGuidesPage() {
  const [openGuideId, setOpenGuideId] = useState<string>(GUIDES[0].id);

  return (
    <div className="sk-page-shell min-h-screen py-12">
      <div className="container mx-auto px-4 max-w-6xl">
        <div className="text-center mb-12">
          <div className="w-20 h-20 bg-orange-100 dark:bg-orange-950/60 rounded-full flex items-center justify-center mx-auto mb-4">
            <BookOpen className="w-10 h-10 text-orange-500" />
          </div>
          <h1 className="font-display text-3xl md:text-4xl font-bold text-zinc-900 dark:text-white">
            Product Buying Guides
          </h1>
          <p className="text-zinc-600 dark:text-zinc-300 mt-2 max-w-2xl mx-auto">
            Expert equipment selection advice from Sportify Kashmir specialists
          </p>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-10">
          {GUIDES.map((guide, index) => {
            const isOpen = openGuideId === guide.id;
            return (
              <div
                key={guide.id}
                className={`bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border p-5 flex flex-col justify-between transition ${
                  isOpen
                    ? "border-orange-500 ring-2 ring-orange-500/20"
                    : "border-zinc-200 dark:border-zinc-800 hover:shadow-md"
                }`}
              >
                <div>
                  <div className="w-12 h-12 bg-orange-100 dark:bg-orange-950/60 rounded-xl flex items-center justify-center mb-4 text-orange-600">
                    {index % 3 === 0 ? (
                      <TrendingUp className="w-6 h-6" />
                    ) : index % 3 === 1 ? (
                      <Award className="w-6 h-6" />
                    ) : (
                      <Shield className="w-6 h-6" />
                    )}
                  </div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xs font-bold text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-950/60 px-2.5 py-0.5 rounded-full">
                      {guide.category}
                    </span>
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">{guide.readTime}</span>
                  </div>
                  <h2 className="text-base font-bold text-zinc-900 dark:text-white mb-2">
                    {guide.title}
                  </h2>
                  <p className="text-xs text-zinc-600 dark:text-zinc-300 mb-4 leading-relaxed">
                    {guide.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setOpenGuideId(guide.id)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 dark:text-orange-400 hover:underline cursor-pointer"
                >
                  <span>{isOpen ? "Viewing Full Guide" : "Read Full Guide"}</span>
                  <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                </button>
              </div>
            );
          })}
        </div>

        {/* Full Interactive Guide Viewer */}
        {GUIDES.filter((g) => g.id === openGuideId).map((activeGuide) => (
          <article
            key={activeGuide.id}
            className="bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-sm p-6 sm:p-8 space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-5">
              <div>
                <span className="text-xs font-extrabold uppercase tracking-wider text-orange-600">
                  {activeGuide.category} • {activeGuide.readTime}
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-zinc-900 dark:text-white mt-1">
                  {activeGuide.title}
                </h2>
              </div>
              <Link
                href={activeGuide.shopHref}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-bold shadow-sm transition"
              >
                <span>{activeGuide.shopLabel}</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="bg-orange-50/70 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-900/50 rounded-2xl p-5">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white mb-3">
                Key Takeaways
              </h3>
              <ul className="space-y-2">
                {activeGuide.highlights.map((pt) => (
                  <li key={pt} className="flex items-start gap-2 text-sm text-zinc-700 dark:text-zinc-200">
                    <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {activeGuide.sections.map((sec) => (
                <div
                  key={sec.heading}
                  className="p-5 rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-700/60"
                >
                  <h3 className="font-bold text-base text-zinc-900 dark:text-white mb-2">
                    {sec.heading}
                  </h3>
                  <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                    {sec.body}
                  </p>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap gap-3 justify-between items-center">
              <div className="flex flex-wrap gap-3">
                <Link href="/size-guide" className="text-sm font-bold text-orange-600 hover:underline">
                  View Size Charts →
                </Link>
                <Link href="/maintenance-tips" className="text-sm font-bold text-orange-600 hover:underline">
                  Gear Maintenance Tips →
                </Link>
              </div>
              <Link
                href="/contact"
                className="text-sm font-bold text-zinc-700 dark:text-zinc-200 hover:text-orange-600"
              >
                Need Personal Advice? Ask Specialist →
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
