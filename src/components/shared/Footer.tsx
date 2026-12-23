"use client";

import { useState } from "react";
import {
  BookOpen,
  ChevronDown,
  Download,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
} from "lucide-react";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { STORE_CONFIG } from "@/lib/storeConfig";

function Link(props: React.ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={false} {...props} />;
}

export default function Footer() {
  const pathname = usePathname();
  const currentYear = new Date().getFullYear();
  const [openSection, setOpenSection] = useState<string | null>(null);

  if (pathname?.startsWith("/admin")) {
    return null;
  }

  const toggleSection = (key: string) => {
    setOpenSection((prev) => (prev === key ? null : key));
  };

  const quickLinks = [
    { name: "Shop All", link: "/products" },
    { name: "Website Reviews", link: "/reviews" },
    { name: "Bat Finder Quiz", link: "/bat-finder" },
    { name: "Combo Bundles", link: "/bundles" },
    { name: "Workshop Story", link: "/about" },
    { name: "Blog & Care Guides", link: "/blog" },
    { name: "Wholesale & Bulk", link: "/wholesale" },
    { name: "Track Orders", link: "/orders" },
    { name: "Wishlist", link: "/wishlist" },
  ];

  const categories = [
    { name: "Cricket Bats", link: "/categories/cricket" },
    { name: "Football", link: "/categories/football" },
    { name: "Gym & Fitness", link: "/categories/gym-fitness" },
    { name: "Badminton", link: "/categories/badminton" },
    { name: "Sports Wear", link: "/categories/sports-wear" },
    { name: "Running & Shoes", link: "/categories/running" },
  ];

  return (
    <footer className="bg-[#0F172A] text-slate-300 mt-0 pt-12 pb-24 md:pb-10 text-xs border-t border-slate-800">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-[1400px]">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-x-8 gap-y-8">
          {/* 1. Brand */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 bg-[#F97316] rounded-lg flex items-center justify-center text-[#0F172A] font-black text-xs shrink-0">
                SK
              </div>
              <span className="font-bold text-white text-base tracking-tight">
                Sportify <span className="text-[#F97316]">Kashmir</span>
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
              Handwara&apos;s authentic Kashmir willow cricket &amp; sports store.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <a
                href={STORE_CONFIG.social.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="w-9 h-9 rounded-xl bg-slate-800/90 hover:bg-[#F97316] text-slate-200 hover:text-[#0F172A] flex items-center justify-center transition"
                aria-label="WhatsApp Sportify Kashmir"
                title="WhatsApp"
              >
                <MessageCircle size={15} />
              </a>
              <a
                href={STORE_CONFIG.social.instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="w-9 h-9 rounded-xl bg-slate-800/90 hover:bg-[#F97316] text-slate-200 hover:text-[#0F172A] flex items-center justify-center transition"
                aria-label="Instagram Sportify Kashmir"
                title="Instagram"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current" strokeWidth="2">
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                </svg>
              </a>
              <a
                href={STORE_CONFIG.social.youtube}
                target="_blank"
                rel="noopener noreferrer"
                className="w-9 h-9 rounded-xl bg-slate-800/90 hover:bg-[#F97316] text-slate-200 hover:text-[#0F172A] flex items-center justify-center transition"
                aria-label="YouTube Sportify Kashmir"
                title="YouTube"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current" strokeWidth="2">
                  <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" />
                  <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" />
                </svg>
              </a>
              <a
                href={STORE_CONFIG.social.googleBusiness}
                target="_blank"
                rel="noopener noreferrer"
                className="w-9 h-9 rounded-xl bg-slate-800/90 hover:bg-[#F97316] text-slate-200 hover:text-[#0F172A] flex items-center justify-center transition"
                aria-label="Google Business Profile"
                title="Google Business Profile"
              >
                <MapPin size={15} />
              </a>
              <Link
                href="/blog"
                className="w-9 h-9 rounded-xl bg-slate-800/90 hover:bg-[#F97316] text-slate-200 hover:text-[#0F172A] flex items-center justify-center transition"
                aria-label="Sports Care Guides Blog"
                title="Blog"
              >
                <BookOpen size={15} />
              </Link>
            </div>
          </div>

          {/* 2. Categories (Collapsible on Mobile) */}
          <div className="border-t border-slate-800 pt-2.5 sm:border-0 sm:pt-0">
            <button
              type="button"
              onClick={() => toggleSection("categories")}
              aria-expanded={openSection === "categories"}
              className="w-full sm:pointer-events-none flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-100 mb-2 min-h-[36px] sm:min-h-0 cursor-pointer"
            >
              <span className="flex items-center gap-1.5">
                <span className="w-1 h-2.5 bg-[#F97316] rounded-full" />
                Categories
              </span>
              <ChevronDown
                size={15}
                className={`sm:hidden text-slate-400 transition-transform ${
                  openSection === "categories" ? "rotate-180" : ""
                }`}
              />
            </button>
            <div className={`${openSection === "categories" ? "block" : "hidden"} sm:block space-y-1.5 pb-1 sm:pb-0`}>
              {categories.map((c) => (
                <Link
                  key={c.name}
                  href={c.link}
                  className="block text-slate-300 hover:text-[#F97316] transition text-xs truncate leading-snug py-0.5"
                >
                  {c.name}
                </Link>
              ))}
            </div>
          </div>

          {/* 3. Quick Links (Collapsible on Mobile) */}
          <div className="border-t border-slate-800 pt-2.5 sm:border-0 sm:pt-0">
            <button
              type="button"
              onClick={() => toggleSection("quick")}
              aria-expanded={openSection === "quick"}
              className="w-full sm:pointer-events-none flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-100 mb-2 min-h-[36px] sm:min-h-0 cursor-pointer"
            >
              <span className="flex items-center gap-1.5">
                <span className="w-1 h-2.5 bg-[#F97316] rounded-full" />
                Quick Links
              </span>
              <ChevronDown
                size={15}
                className={`sm:hidden text-slate-400 transition-transform ${
                  openSection === "quick" ? "rotate-180" : ""
                }`}
              />
            </button>
            <div className={`${openSection === "quick" ? "block" : "hidden"} sm:block space-y-1.5 pb-1 sm:pb-0`}>
              {quickLinks.map((l) => (
                <Link
                  key={l.name}
                  href={l.link}
                  className="block text-slate-300 hover:text-[#F97316] transition text-xs truncate leading-snug py-0.5"
                >
                  {l.name}
                </Link>
              ))}
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent("show-pwa-install"))}
                className="inline-flex items-center gap-1 text-[#F97316] hover:text-orange-300 font-semibold text-xs cursor-pointer pt-0.5"
              >
                <Download size={12} />
                <span>Install App</span>
              </button>
            </div>
          </div>

          {/* 4. Contact (Collapsible on Mobile) */}
          <div className="border-t border-slate-800 pt-2.5 sm:border-0 sm:pt-0">
            <button
              type="button"
              onClick={() => toggleSection("contact")}
              aria-expanded={openSection === "contact"}
              className="w-full sm:pointer-events-none flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-100 mb-2 min-h-[36px] sm:min-h-0 cursor-pointer"
            >
              <span className="flex items-center gap-1.5">
                <span className="w-1 h-2.5 bg-[#F97316] rounded-full" />
                Contact
              </span>
              <ChevronDown
                size={15}
                className={`sm:hidden text-slate-400 transition-transform ${
                  openSection === "contact" ? "rotate-180" : ""
                }`}
              />
            </button>
            <div className={`${openSection === "contact" ? "block" : "hidden"} sm:block space-y-1.5 text-xs text-slate-300 pb-1 sm:pb-0`}>
              <div className="flex items-center gap-1.5">
                <MapPin size={12} className="text-[#F97316] shrink-0" />
                <span className="truncate">{STORE_CONFIG.dispatchOrigin}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Phone size={12} className="text-[#F97316] shrink-0" />
                <a href="tel:+919682645127" className="hover:text-[#F97316] transition font-medium text-slate-100">
                  +91 9682645127
                </a>
              </div>
              <div className="flex items-center gap-1.5 truncate">
                <Mail size={12} className="text-[#F97316] shrink-0" />
                <a href="mailto:sportifykashmir68@gmail.com" className="hover:text-[#F97316] transition truncate text-slate-200">
                  sportifykashmir68@gmail.com
                </a>
              </div>
              <div className="pt-0.5">
                <Link href="/sitemap" className="text-slate-300 hover:text-[#F97316] underline text-xs">
                  View Full Sitemap
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-10 pt-6 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
          <p>© {currentYear} Sportify Kashmir</p>
          <div className="flex items-center gap-2">
            <Link href="/privacy-policy" className="hover:text-[#F97316] transition">
              Privacy
            </Link>
            <span aria-hidden="true">•</span>
            <Link href="/terms-conditions" className="hover:text-[#F97316] transition">
              Terms
            </Link>
            <span aria-hidden="true">•</span>
            <Link href="/return-policy" className="text-[#F97316] hover:underline">
              7-Day Replacement Guarantee
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
