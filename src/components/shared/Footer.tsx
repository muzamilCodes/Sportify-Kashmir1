"use client";

import {
  BookOpen,
  Download,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
} from "lucide-react";
import NextLink from "next/link";
import { usePathname } from "next/navigation";

function Link(props: React.ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={false} {...props} />;
}

export default function Footer() {
  const pathname = usePathname();
  const currentYear = new Date().getFullYear();

  if (pathname?.startsWith("/admin")) {
    return null;
  }

  const quickLinks = [
    { name: "Shop All", link: "/products" },
    { name: "Blog & Guides", link: "/blog" },
    { name: "Track Orders", link: "/orders" },
    { name: "Wishlist", link: "/wishlist" },
    { name: "Product Guides", link: "/product-guides" },
    { name: "Wholesale & Bulk", link: "/wholesale" },
    { name: "Return Policy", link: "/return-policy" },
    { name: "Contact Support", link: "/contact" },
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
    <footer className="bg-[#0F172A] text-slate-300 mt-0 pt-6 pb-24 md:pb-6 text-xs border-t border-slate-800">
      <div className="container mx-auto px-4 max-w-5xl">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-4">
          {/* 1. Brand */}
          <div className="col-span-2 sm:col-span-1 space-y-2">
            <div className="flex items-center gap-1.5">
              <div className="w-6 h-6 bg-gradient-to-br from-orange-500 to-red-500 rounded flex items-center justify-center text-white font-black text-xs shrink-0">
                SK
              </div>
              <span className="font-bold text-white text-sm tracking-tight">
                Sportify <span className="text-orange-400">Kashmir</span>
              </span>
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed">
              Valley&apos;s authentic cricket &amp; sports equipment.
            </p>
            <div className="flex items-center gap-2 pt-0.5">
              <a
                href="https://wa.me/919682645127"
                target="_blank"
                rel="noopener noreferrer"
                className="w-7 h-7 rounded bg-zinc-900 hover:bg-emerald-600 text-zinc-200 hover:text-white flex items-center justify-center transition"
                aria-label="Chat on WhatsApp"
              >
                <MessageCircle size={13} />
              </a>
              <a
                href="mailto:sportify68@gmail.com"
                className="w-7 h-7 rounded bg-zinc-900 hover:bg-orange-500 text-zinc-200 hover:text-white flex items-center justify-center transition"
                aria-label="Email Sportify Kashmir"
              >
                <Mail size={13} />
              </a>
              <Link
                href="/blog"
                className="w-7 h-7 rounded bg-zinc-900 hover:bg-orange-500 text-zinc-200 hover:text-white flex items-center justify-center transition"
                aria-label="Sports Guides Blog"
              >
                <BookOpen size={13} />
              </Link>
            </div>
          </div>

          {/* 2. Categories */}
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-100 mb-2 flex items-center gap-1.5">
              <span className="w-1 h-2.5 bg-orange-500 rounded-full" />
              Categories
            </h2>
            <div className="space-y-1">
              {categories.map((c) => (
                <Link
                  key={c.name}
                  href={c.link}
                  className="block text-zinc-300 hover:text-orange-400 transition text-xs truncate leading-snug"
                >
                  {c.name}
                </Link>
              ))}
            </div>
          </div>

          {/* 3. Quick Links */}
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-100 mb-2 flex items-center gap-1.5">
              <span className="w-1 h-2.5 bg-orange-500 rounded-full" />
              Quick Links
            </h2>
            <div className="space-y-1">
              {quickLinks.map((l) => (
                <Link
                  key={l.name}
                  href={l.link}
                  className="block text-zinc-300 hover:text-orange-400 transition text-xs truncate leading-snug"
                >
                  {l.name}
                </Link>
              ))}
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent("show-pwa-install"))}
                className="inline-flex items-center gap-1 text-orange-400 hover:text-orange-300 font-semibold text-xs cursor-pointer pt-0.5"
              >
                <Download size={12} />
                <span>Install App</span>
              </button>
            </div>
          </div>

          {/* 4. Contact */}
          <div className="col-span-2 sm:col-span-1">
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-100 mb-2 flex items-center gap-1.5">
              <span className="w-1 h-2.5 bg-orange-500 rounded-full" />
              Contact
            </h2>
            <div className="space-y-1.5 text-xs text-zinc-300">
              <div className="flex items-center gap-1.5">
                <MapPin size={12} className="text-orange-400 shrink-0" />
                <span className="truncate">Handwara, Kashmir</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Phone size={12} className="text-orange-400 shrink-0" />
                <a href="tel:+919682645127" className="hover:text-orange-400 transition font-medium text-zinc-100">
                  +91 9682645127
                </a>
              </div>
              <div className="flex items-center gap-1.5 truncate">
                <Mail size={12} className="text-orange-400 shrink-0" />
                <a href="mailto:sportify68@gmail.com" className="hover:text-orange-400 transition truncate text-zinc-200">
                  sportify68@gmail.com
                </a>
              </div>
              <div className="pt-0.5">
                <Link href="/sitemap" className="text-zinc-300 hover:text-orange-400 underline text-xs">
                  View Full Sitemap
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-4 pt-3 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-300">
          <p>© {currentYear} Sportify Kashmir</p>
          <div className="flex items-center gap-2">
            <Link href="/privacy-policy" className="hover:text-orange-400 transition">
              Privacy
            </Link>
            <span aria-hidden="true">•</span>
            <Link href="/terms-conditions" className="hover:text-orange-400 transition">
              Terms
            </Link>
            <span aria-hidden="true">•</span>
            <Link href="/return-policy" className="text-orange-400 hover:underline">
              7-Day Returns
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
