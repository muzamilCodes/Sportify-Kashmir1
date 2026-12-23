"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Home,
  User,
  Info,
  Shield,
  Lock,
  Layers,
  Award,
  Package,
  BookOpen,
  Search,
  MapPin,
  ArrowRight,
} from "lucide-react";
import { getApiUrl } from "@/lib/api";
import { cachedJson } from "@/lib/clientCache";

interface DynamicProduct {
  _id: string;
  name: string;
}

interface DynamicCategory {
  _id: string;
  name: string;
}

interface DynamicBrand {
  _id: string;
  name: string;
}

interface DynamicPost {
  _id: string;
  postTitle: string;
}

function slugify(input: string): string {
  return String(input || "")
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-");
}

export default function SitemapPage() {
  const [products, setProducts] = useState<DynamicProduct[]>([]);
  const [categories, setCategories] = useState<DynamicCategory[]>([]);
  const [brands, setBrands] = useState<DynamicBrand[]>([]);
  const [posts, setPosts] = useState<DynamicPost[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const API_URL = getApiUrl();

  useEffect(() => {
    let active = true;
    Promise.all([
      cachedJson<any>(`${API_URL}/product/getAll?limit=250`, 60_000).catch(() => null),
      cachedJson<any>(`${API_URL}/category/all`, 120_000).catch(() => null),
      cachedJson<any>(`${API_URL}/brand/all`, 120_000).catch(() => null),
      cachedJson<any>(`${API_URL}/posts/getAll`, 120_000).catch(() => null),
    ]).then(([prodRes, catRes, brandRes, postRes]) => {
      if (!active) return;
      const rawProds = Array.isArray(prodRes?.data)
        ? prodRes.data
        : prodRes?.data?.items || [];
      setProducts(rawProds.filter((p: any) => p?._id && p?.name && !p?.isArchived));
      setCategories(Array.isArray(catRes?.data) ? catRes.data.filter((c: any) => c?._id && c?.name) : []);
      setBrands(Array.isArray(brandRes?.data) ? brandRes.data.filter((b: any) => b?._id && b?.name) : []);
      const rawPosts = Array.isArray(postRes?.posts)
        ? postRes.posts
        : Array.isArray(postRes?.data)
        ? postRes.data
        : [];
      setPosts(rawPosts.filter((p: any) => p?._id && p?.postTitle));
    });
    return () => {
      active = false;
    };
  }, [API_URL]);

  const sections = useMemo(
    () => [
      {
        title: "Main & Shopping",
        icon: <Home className="w-5 h-5" />,
        links: [
          { name: "Home", href: "/" },
          { name: "All Products", href: "/products" },
          { name: "All Sports Directory", href: "/sports" },
          { name: "Categories", href: "/categories" },
          { name: "Brands", href: "/brands" },
          { name: "Deals & Flash Sale", href: "/sale" },
          { name: "New Arrivals", href: "/new-arrivals" },
          { name: "Combo Bundles (Save 10%)", href: "/bundles" },
          { name: "Compare Products", href: "/compare" },
          { name: "Blog & Care Guides", href: "/blog" },
          { name: "Customer & Website Reviews", href: "/reviews" },
          { name: "About Sportify Kashmir", href: "/about" },
          { name: "Contact Us", href: "/contact" },
        ],
      },
      {
        title: "Account & Orders",
        icon: <User className="w-5 h-5" />,
        links: [
          { name: "My Account / Profile", href: "/profile" },
          { name: "My Orders & Tracking", href: "/orders" },
          { name: "Saved Delivery Addresses", href: "/address" },
          { name: "Wishlist", href: "/wishlist" },
          { name: "Shopping Cart", href: "/cart" },
          { name: "Checkout", href: "/checkout" },
          { name: "Transactions & Wallet", href: "/transactions" },
          { name: "Refunds & Returns", href: "/efunds" },
          { name: "Notifications", href: "/notifications" },
          { name: "Order Confirmation", href: "/order-success" },
          { name: "Payment Confirmation", href: "/payment-success" },
        ],
      },
      {
        title: "Guides, Tools & Wholesale",
        icon: <Info className="w-5 h-5" />,
        links: [
          { name: "Bat Finder Quiz", href: "/bat-finder" },
          { name: "Product Guides", href: "/product-guides" },
          { name: "Size & Weight Guide", href: "/size-guide" },
          { name: "Bat Maintenance Tips", href: "/maintenance-tips" },
          { name: "Academy & School Wholesale", href: "/wholesale" },
          { name: "Team Orders", href: "/team-orders" },
          { name: "Bulk Purchases", href: "/bulk-purchases" },
          { name: "FAQ", href: "/faq" },
          { name: "HTML Sitemap", href: "/sitemap" },
          { name: "XML Sitemap", href: "/sitemap.xml" },
        ],
      },
      {
        title: "Policies & Legal",
        icon: <Shield className="w-5 h-5" />,
        links: [
          { name: "7-Day Return Policy", href: "/return-policy" },
          { name: "Shipping Policy", href: "/shipping-policy" },
          { name: "Exchange Policy", href: "/exchange-policy" },
          { name: "Cancellation Policy", href: "/cancellation-policy" },
          { name: "Privacy Policy", href: "/privacy-policy" },
          { name: "Privacy Summary", href: "/privacy" },
          { name: "Terms & Conditions", href: "/terms-conditions" },
          { name: "Terms Summary", href: "/terms" },
        ],
      },
      {
        title: "Login & Account Access",
        icon: <Lock className="w-5 h-5" />,
        links: [
          { name: "Login", href: "/login" },
          { name: "Register", href: "/register" },
          { name: "Sign Up", href: "/signup" },
          { name: "Forgot Password", href: "/forgot-password" },
          { name: "Verify OTP", href: "/otp" },
          { name: "Reset Password", href: "/reset-password" },
        ],
      },
    ],
    []
  );

  const q = searchTerm.trim().toLowerCase();
  const match = (label: string, href: string) =>
    !q || label.toLowerCase().includes(q) || href.toLowerCase().includes(q);

  const filteredStatic = sections
    .map((sec) => ({
      ...sec,
      links: sec.links.filter((l) => match(l.name, l.href)),
    }))
    .filter((sec) => sec.links.length > 0);

  const filteredCats = categories.filter((c) => match(c.name, `/categories/${slugify(c.name)}`));
  const filteredBrands = brands.filter((b) => match(b.name, `/brands/${slugify(b.name)}`));
  const filteredProds = products.filter((p) => match(p.name, `/product/${p._id}`));
  const filteredPosts = posts.filter((p) => match(p.postTitle, `/blog/${p._id}`));

  const staticPageCount = sections.reduce((sum, s) => sum + s.links.length, 0);
  const totalPages = staticPageCount + categories.length + brands.length + products.length + posts.length;

  return (
    <div className="min-h-screen bg-[#FAFAF9] dark:bg-[#0B1120] py-8 sm:py-12">
      <div className="container mx-auto px-4 sm:px-6 max-w-6xl space-y-8">
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-500/10 border border-orange-500/20 text-orange-600 dark:text-orange-400 text-xs font-bold">
            <MapPin className="w-3.5 h-3.5" />
            <span>Sportify Kashmir • Handwara • {totalPages} Total Links</span>
          </div>
          <h1 className="font-display text-3xl md:text-4xl font-extrabold text-[#0F172A] dark:text-white">
            Complete Website Sitemap
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
            Browse every page, policy, category, brand, product, and buying guide across Sportify Kashmir.
          </p>

          <div className="max-w-md mx-auto pt-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 translate-y-[-15%] pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search any page, category, brand, or product..."
              aria-label="Search sitemap"
              className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C2E] text-sm text-[#0F172A] dark:text-white placeholder-slate-400 outline-none focus:border-orange-500"
            />
          </div>
        </div>

        {/* Static Pages Sections */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredStatic.map((section) => (
            <div
              key={section.title}
              className="bg-white dark:bg-[#131C2E] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2 mb-3.5 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <div className="text-orange-500">{section.icon}</div>
                  <h2 className="text-base font-bold text-[#0F172A] dark:text-white">
                    {section.title}
                  </h2>
                </div>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  {section.links.length}
                </span>
              </div>
              <ul className="space-y-2">
                {section.links.map((link) => (
                  <li key={`${section.title}-${link.href}`}>
                    <Link
                      href={link.href}
                      className="group flex items-center justify-between gap-2 text-sm text-slate-600 dark:text-slate-300 hover:text-orange-600 dark:hover:text-orange-400 transition"
                    >
                      <span className="truncate">{link.name}</span>
                      <ArrowRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 shrink-0 transition" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Dynamic Categories */}
        {filteredCats.length > 0 && (
          <section className="bg-white dark:bg-[#131C2E] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2 mb-4 pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-orange-500" />
                <h2 className="text-base font-bold text-[#0F172A] dark:text-white">All Categories</h2>
              </div>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {filteredCats.length}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {filteredCats.map((cat) => (
                <Link
                  key={cat._id}
                  href={`/categories/${encodeURIComponent(slugify(cat.name))}`}
                  className="px-3 py-1.5 rounded-full bg-[#F5F4F5] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#0F172A] dark:text-slate-200 hover:border-orange-500 hover:text-orange-600 dark:hover:text-orange-400 transition"
                >
                  {cat.name}
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Dynamic Brands */}
        {filteredBrands.length > 0 && (
          <section className="bg-white dark:bg-[#131C2E] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2 mb-4 pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-orange-500" />
                <h2 className="text-base font-bold text-[#0F172A] dark:text-white">All Brands</h2>
              </div>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {filteredBrands.length}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {filteredBrands.map((brand) => (
                <Link
                  key={brand._id}
                  href={`/brands/${encodeURIComponent(slugify(brand.name))}`}
                  className="px-3 py-1.5 rounded-full bg-[#F5F4F5] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#0F172A] dark:text-slate-200 hover:border-orange-500 hover:text-orange-600 dark:hover:text-orange-400 transition"
                >
                  {brand.name}
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Dynamic Products */}
        {filteredProds.length > 0 && (
          <section className="bg-white dark:bg-[#131C2E] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2 mb-4 pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Package className="w-5 h-5 text-orange-500" />
                <h2 className="text-base font-bold text-[#0F172A] dark:text-white">All Products</h2>
              </div>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {filteredProds.length}
              </span>
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2">
              {filteredProds.map((prod) => (
                <li key={prod._id}>
                  <Link
                    href={`/product/${prod._id}`}
                    className="text-sm text-slate-600 dark:text-slate-300 hover:text-orange-600 dark:hover:text-orange-400 transition truncate block"
                  >
                    {prod.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Dynamic Blog Posts */}
        {filteredPosts.length > 0 && (
          <section className="bg-white dark:bg-[#131C2E] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2 mb-4 pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-orange-500" />
                <h2 className="text-base font-bold text-[#0F172A] dark:text-white">
                  Blog Posts &amp; Care Guides
                </h2>
              </div>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {filteredPosts.length}
              </span>
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
              {filteredPosts.map((post) => (
                <li key={post._id}>
                  <Link
                    href={`/blog/${post._id}`}
                    className="text-sm text-slate-600 dark:text-slate-300 hover:text-orange-600 dark:hover:text-orange-400 transition truncate block"
                  >
                    {post.postTitle}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="pt-4">
          <div className="bg-orange-50 dark:bg-[#131C2E] border border-orange-200/70 dark:border-slate-800 rounded-2xl p-6 text-center space-y-3">
            <h3 className="font-bold text-[#0F172A] dark:text-white">Need Help?</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Can&apos;t find what you&apos;re looking for? Contact our Handwara support team.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link
                href="/contact"
                className="bg-orange-500 hover:bg-orange-600 text-white font-semibold text-sm px-6 py-2.5 rounded-xl transition"
              >
                Contact Us
              </Link>
              <Link
                href="/"
                className="border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-sm px-6 py-2.5 rounded-xl hover:bg-white dark:hover:bg-slate-800 transition"
              >
                Back to Home
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
