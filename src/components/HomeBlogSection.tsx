"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Calendar,
  Clock,
  ChevronRight,
  ArrowRight,
  Flame,
  ChevronLeft,
  BookOpen,
  Sparkles,
} from "lucide-react";
import {
  BlogPost,
  getBlogImageUrl,
  formatBlogDate,
  calculateReadTime,
} from "@/lib/blogData";
import { cachedJson } from "@/lib/clientCache";

export default function HomeBlogSection({ initialPosts }: { initialPosts?: BlogPost[] }) {
  const [posts, setPosts] = useState<BlogPost[]>(initialPosts || []);
  const [isPaused, setIsPaused] = useState(false);
  const [isManual, setIsManual] = useState(false);
  const [offsetX, setOffsetX] = useState(0);
  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  useEffect(() => {
    if (initialPosts && initialPosts.length > 0) return;
    fetchLatestPosts();
  }, [initialPosts]);

  const fetchLatestPosts = async () => {
    try {
      const result = await cachedJson<any>(`${API_URL}/posts/getAll`);

      let dbPosts: BlogPost[] = [];
      if (result?.success && Array.isArray(result.posts)) {
        dbPosts = result.posts;
      } else if (result?.success && Array.isArray(result.data)) {
        dbPosts = result.data;
      }

      // Only display 100% real database posts - no dummy/hardcoded fallbacks
      setPosts(dbPosts);
    } catch (error) {
      console.error("Error fetching homepage blog posts:", error);
      setPosts([]);
    }
  };

  const scrollLeft = () => {
    setIsManual(true);
    setOffsetX((prev) => Math.min(0, prev + 340));
  };

  const scrollRight = () => {
    setIsManual(true);
    setOffsetX((prev) => Math.max(-1020, prev - 340));
  };

  // If no blog posts have been added to the database yet, do not render section
  if (posts.length === 0) return null;

  // Show up to 3 latest articles in a calm, clean grid (replaces distracting marquee)
  const featuredPosts = posts.slice(0, 3);

  return (
    <section aria-labelledby="blog-guides-heading" className="cv-auto">
      {/* ─── Clean Section Header ─── */}
      <div className="flex items-end justify-between mb-6 gap-4">
        <h2 id="blog-guides-heading" className="sk-section-title text-xl sm:text-2xl text-[#0F172A] dark:text-white">
          Sports Guides &amp; Equipment Care
        </h2>

        <Link
          href="/blog"
          className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#F97316] hover:underline shrink-0"
        >
          <span>View All Guides</span>
          <ChevronRight size={15} />
        </Link>
      </div>

      {/* ─── Calm 3-Column Editorial Grid ─── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
        {featuredPosts.map((post) => {
          const readTime = calculateReadTime(post.postDesc);
          const postImg = getBlogImageUrl(post.postImgUrl);
          const authorName =
            typeof post.postAuthorId === "object" && post.postAuthorId?.username
              ? post.postAuthorId.username
              : "Sportify Team";

          const postCategory =
            Array.isArray(post.category) && post.category.length > 0
              ? post.category[0]
              : typeof post.category === "string" && post.category.trim()
              ? post.category
              : "Equipment Guide";

          let cleanTitle = post.postTitle;
          if (cleanTitle.startsWith("http://") || cleanTitle.startsWith("https://")) {
            cleanTitle = "Kashmir Sports Guide & Equipment Maintenance";
          }

          return (
            <article
              key={post._id}
              className="bg-white dark:bg-[#131C2E] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden hover:border-[#F97316]/60 transition flex flex-col justify-between group"
            >
              <div>
                <Link
                  href={`/blog/${post._id}`}
                  prefetch={false}
                  aria-label={cleanTitle}
                  className="block relative aspect-video overflow-hidden bg-slate-100 dark:bg-slate-900"
                >
                  {postImg ? (
                    <img
                      src={postImg}
                      alt={cleanTitle}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                      loading="lazy"
                      decoding="async"
                      fetchPriority="low"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-4 bg-[#0F172A] text-center">
                      <BookOpen size={28} className="text-[#F97316] mb-2" />
                      <span className="text-xs font-semibold text-white">Sportify Guide</span>
                    </div>
                  )}

                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-[#0F172A]/85 text-white font-semibold text-[11px] tracking-wide">
                    {postCategory}
                  </span>
                </Link>

                <div className="p-5 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{authorName}</span>
                    <span>•</span>
                    <span>{readTime}</span>
                    <span>•</span>
                    <span>{formatBlogDate(post.createdAt)}</span>
                  </div>

                  <Link href={`/blog/${post._id}`} prefetch={false} className="block group-hover:text-[#F97316] transition-colors">
                    <h3 className="font-bold text-base text-[#0F172A] dark:text-white leading-snug line-clamp-2">
                      {cleanTitle}
                    </h3>
                  </Link>

                  {post.shortDesc && (
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                      {post.shortDesc}
                    </p>
                  )}
                </div>
              </div>

              <div className="px-5 pb-5 pt-0">
                <Link
                  href={`/blog/${post._id}`}
                  prefetch={false}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F97316] group-hover:translate-x-0.5 transition-transform"
                >
                  <span>Read Guide</span>
                  <ArrowRight size={13} />
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
