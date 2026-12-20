"use client";

import React, { useMemo, useState, useEffect } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  Flame,
  Loader2,
  Mail,
  Megaphone,
  Radio,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";
import { getApiUrl } from "@/lib/api";

type BroadcastType = "website_update" | "promo" | "alert";

interface BroadcastItem {
  _id: string;
  title: string;
  message: string;
  type: string;
  link?: string;
  data?: {
    emailBlastSent?: boolean;
    emailRecipientCount?: number;
  };
  createdAt: string;
}

const CATEGORY_META: Record<
  BroadcastType,
  {
    label: string;
    badge: string;
    icon: typeof Megaphone;
    activeButton: string;
    previewIconBg: string;
    previewBadge: string;
    previewBorder: string;
  }
> = {
  website_update: {
    label: "Website Update",
    badge: "Store Update",
    icon: Sparkles,
    activeButton:
      "border-orange-500 bg-orange-50 dark:bg-orange-950/30 text-orange-700 dark:text-orange-300 shadow-xs",
    previewIconBg: "bg-orange-500/10 text-orange-600 dark:text-orange-400",
    previewBadge: "bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300",
    previewBorder: "border-orange-500/30 bg-orange-50/40 dark:bg-orange-950/20",
  },
  promo: {
    label: "Sale / Promo",
    badge: "Limited Offer",
    icon: Flame,
    activeButton:
      "border-pink-500 bg-pink-50 dark:bg-pink-950/30 text-pink-700 dark:text-pink-300 shadow-xs",
    previewIconBg: "bg-pink-500/10 text-pink-600 dark:text-pink-400",
    previewBadge: "bg-pink-100 dark:bg-pink-950/60 text-pink-700 dark:text-pink-300",
    previewBorder: "border-pink-500/30 bg-pink-50/40 dark:bg-pink-950/20",
  },
  alert: {
    label: "Notice / Alert",
    badge: "Important Alert",
    icon: AlertTriangle,
    activeButton:
      "border-amber-500 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 shadow-xs",
    previewIconBg: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    previewBadge: "bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300",
    previewBorder: "border-amber-500/30 bg-amber-50/40 dark:bg-amber-950/20",
  },
};

const QUICK_TEMPLATES: Array<{
  label: string;
  type: BroadcastType;
  title: string;
  message: string;
  link: string;
}> = [
  {
    label: "New Arrival",
    type: "website_update",
    title: "New Kashmir Willow Bats Are Here!",
    message:
      "Freshly handcrafted Grade-1 Kashmir Willow cricket bats have just been added to our store. Shop now before stock runs out!",
    link: "/new-arrivals",
  },
  {
    label: "Flash Sale",
    type: "promo",
    title: "Flash Sale Live — Up to 30% OFF!",
    message:
      "Grab premium cricket bats, pads, gloves, and sports gear at limited-time discounted prices. Order today!",
    link: "/sale",
  },
  {
    label: "Delivery Notice",
    type: "alert",
    title: "Important Shipping & Delivery Update",
    message:
      "All orders placed before 2 PM IST are dispatched the same day across Kashmir Valley and all over India.",
    link: "/shipping-policy",
  },
  {
    label: "Review Invite",
    type: "website_update",
    title: "Share Your Sportify Kashmir Experience",
    message:
      "Loved your gear? Leave a quick rating and review on our website and help fellow cricketers pick the right bat!",
    link: "/reviews",
  },
];

function getCategoryMeta(rawType?: string) {
  if (rawType === "promo" || rawType === "alert" || rawType === "website_update") {
    return CATEGORY_META[rawType];
  }
  return CATEGORY_META.website_update;
}

export default function AdminBroadcastPage() {
  const [broadcasts, setBroadcasts] = useState<BroadcastItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [link, setLink] = useState("/products");
  const [type, setType] = useState<BroadcastType>("website_update");
  const [sendEmailBlast, setSendEmailBlast] = useState(false);

  const [filterType, setFilterType] = useState<"all" | BroadcastType>("all");
  const [searchTerm, setSearchTerm] = useState("");

  const API_URL = getApiUrl();

  const fetchBroadcasts = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      if (!token) return;

      const res = await fetch(`${API_URL}/notifications/admin/broadcasts`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setBroadcasts(data.data || []);
      } else {
        toast.error(data.message || "Failed to load broadcast history");
      }
    } catch (err) {
      console.error(err);
      toast.error("Unable to load broadcasts from server");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchBroadcasts();
  }, []);

  const isLinkValid = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return true;
    return (trimmed.startsWith("/") && !trimmed.startsWith("//")) || /^https?:\/\//i.test(trimmed);
  };

  const handleBroadcastSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) {
      toast.error("Please enter both title and message");
      return;
    }
    if (!isLinkValid(link)) {
      toast.error("Destination link must start with '/', 'https://', or 'http://'");
      return;
    }
    if (
      sendEmailBlast &&
      !confirm("This will send an email blast to all active users as well as their notification bells. Continue?")
    ) {
      return;
    }

    try {
      setSubmitting(true);
      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Authentication required");
        return;
      }

      const res = await fetch(`${API_URL}/notifications/admin/broadcast`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: title.trim(),
          message: message.trim(),
          link: link.trim() || "/products",
          type,
          sendEmailBlast,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message || "Announcement broadcasted to all users!");
        setTitle("");
        setMessage("");
        setLink("/products");
        setSendEmailBlast(false);
        window.dispatchEvent(new Event("adminNotificationsUpdated"));
        void fetchBroadcasts();
      } else {
        toast.error(data.message || "Failed to broadcast announcement");
      }
    } catch (err) {
      console.error(err);
      toast.error("Network error while broadcasting");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this broadcast announcement?")) return;

    try {
      setDeletingId(id);
      const token = localStorage.getItem("token");
      if (!token) return;

      const res = await fetch(`${API_URL}/notifications/admin/broadcasts/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success !== false) {
        toast.success("Broadcast deleted");
        setBroadcasts((prev) => prev.filter((b) => b._id !== id));
      } else {
        toast.error(data.message || "Failed to delete broadcast");
      }
    } catch {
      toast.error("Failed to delete broadcast");
    } finally {
      setDeletingId(null);
    }
  };

  const filteredBroadcasts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return broadcasts.filter((item) => {
      const matchesType = filterType === "all" || item.type === filterType;
      const matchesSearch =
        !q ||
        item.title?.toLowerCase().includes(q) ||
        item.message?.toLowerCase().includes(q) ||
        item.link?.toLowerCase().includes(q);
      return matchesType && matchesSearch;
    });
  }, [broadcasts, filterType, searchTerm]);

  const emailBlastCount = broadcasts.filter((b) => b.data?.emailBlastSent).length;
  const activeMeta = getCategoryMeta(type);
  const ActiveIcon = activeMeta.icon;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-orange-500/10 via-red-500/5 to-transparent p-6 rounded-3xl border border-orange-500/20">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="p-2.5 rounded-xl bg-orange-500 text-white shadow-md">
              <Megaphone className="w-5 h-5" />
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white">
              Broadcast Announcements &amp; Website Updates
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mt-1.5">
            Send real-time alerts, website updates, new product arrivals, and discount sales to all user notification bells and inboxes.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void fetchBroadcasts()}
          className="flex items-center gap-1.5 px-4 py-2 bg-white dark:bg-gray-800 hover:bg-gray-50 border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-bold text-gray-700 dark:text-gray-200 transition shadow-xs self-start cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Compose Form */}
        <div className="lg:col-span-7 bg-white dark:bg-gray-800 rounded-3xl p-6 sm:p-7 border border-gray-200 dark:border-gray-700 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-700 pb-4">
            <h2 className="text-base font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
              <Radio className="w-4 h-4 text-orange-500 animate-pulse" />
              Compose New Broadcast
            </h2>
            <span className="text-[11px] font-bold px-2.5 py-1 bg-orange-100 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 rounded-full">
              Live Instant Push
            </span>
          </div>

          {/* Quick Templates */}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-2">
              Quick Templates
            </p>
            <div className="flex flex-wrap gap-2">
              {QUICK_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => {
                    setType(tpl.type);
                    setTitle(tpl.title);
                    setMessage(tpl.message);
                    setLink(tpl.link);
                  }}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold bg-gray-100 dark:bg-gray-700 hover:bg-orange-100 dark:hover:bg-orange-950/50 text-gray-700 dark:text-gray-200 hover:text-orange-700 border border-gray-200 dark:border-gray-600 transition cursor-pointer"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleBroadcastSubmit} className="space-y-4">
            {/* Category Selector */}
            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-2">
                Announcement Category
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(["website_update", "promo", "alert"] as BroadcastType[]).map((cat) => {
                  const meta = CATEGORY_META[cat];
                  const Icon = meta.icon;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setType(cat)}
                      className={`p-3 rounded-2xl border text-left text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                        type === cat
                          ? meta.activeButton
                          : "border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700/40"
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{meta.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Title */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
                  Headline / Title *
                </label>
                <span className="text-[11px] text-gray-400">{title.length}/120</span>
              </div>
              <input
                type="text"
                required
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Kashmir Willow Mega Sale is Live - Flat 30% OFF!"
                className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-semibold text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-orange-500 outline-none transition"
              />
            </div>

            {/* Message Body */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
                  Message Content *
                </label>
                <span className="text-[11px] text-gray-400">{message.length}/1000</span>
              </div>
              <textarea
                required
                rows={4}
                maxLength={1000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Explain what's new, discount coupon code details, or delivery/store updates..."
                className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-orange-500 outline-none transition resize-none"
              />
            </div>

            {/* Redirect Link */}
            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                Redirect URL / Destination Link
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  placeholder="/products or /sale or https://..."
                  className="w-full pl-4 pr-10 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-orange-500 outline-none transition"
                />
                <ExternalLink className="w-4 h-4 absolute right-3 top-3 text-gray-400 pointer-events-none" />
              </div>
              {!isLinkValid(link) && (
                <p className="text-[11px] text-rose-600 mt-1">
                  Link must start with <code>/</code>, <code>https://</code>, or <code>http://</code>.
                </p>
              )}
            </div>

            {/* Email Blast Toggle */}
            <div className="p-4 bg-orange-50/50 dark:bg-orange-950/20 rounded-2xl border border-orange-200 dark:border-orange-900/40 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-orange-500 text-white shrink-0">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-extrabold text-gray-900 dark:text-white">
                    Also Send Email Blast to All Active Users
                  </h4>
                  <p className="text-[11px] text-gray-500">
                    Delivers a branded HTML email to every active customer inbox in addition to their notification bell.
                  </p>
                </div>
              </div>

              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={sendEmailBlast}
                  onChange={(e) => setSendEmailBlast(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-300 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-orange-500" />
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting || !isLinkValid(link)}
              className="w-full py-3.5 px-6 bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white font-extrabold rounded-2xl transition-all duration-200 shadow-lg shadow-orange-500/25 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span>
                {submitting
                  ? "Broadcasting to Users..."
                  : sendEmailBlast
                  ? "Send Bell + Email Broadcast Now"
                  : "Send Live Announcement Now"}
              </span>
            </button>
          </form>
        </div>

        {/* Right Column: Dynamic Preview + Stats */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white dark:bg-gray-800 rounded-3xl p-6 border border-gray-200 dark:border-gray-700 shadow-sm space-y-4">
            <h3 className="text-xs font-black uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
              <Eye className="w-4 h-4 text-orange-500" />
              Live User Preview
            </h3>

            <p className="text-xs text-gray-500">
              Preview of how this alert appears in every customer&apos;s notification bell:
            </p>

            <div className={`p-4 rounded-2xl border shadow-xs relative ${activeMeta.previewBorder}`}>
              <span className="absolute top-3 right-3 w-2.5 h-2.5 rounded-full bg-orange-500 animate-ping" />

              <div className="flex items-start gap-3">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${activeMeta.previewIconBg}`}>
                  <ActiveIcon className="w-5 h-5" />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`px-2 py-0.5 text-[9px] font-black uppercase tracking-wider rounded-full ${activeMeta.previewBadge}`}>
                      {activeMeta.badge}
                    </span>
                    {sendEmailBlast && (
                      <span className="px-2 py-0.5 text-[9px] font-black uppercase tracking-wider rounded-full bg-emerald-100 text-emerald-700">
                        + Email Inbox
                      </span>
                    )}
                  </div>
                  <h4 className="text-xs font-extrabold text-gray-900 dark:text-white mt-1.5 break-words">
                    {title || "Your Announcement Title Here..."}
                  </h4>
                  <p className="text-xs text-gray-600 dark:text-gray-400 mt-1 leading-relaxed whitespace-pre-line break-words">
                    {message || "Your message body and promotion details will be displayed here for all customers..."}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-2 text-[10px] text-gray-400 font-bold">
                    <Clock className="w-3 h-3" />
                    <span>Just now</span>
                    {link && <span className="text-orange-500 truncate max-w-[180px]">{link}</span>}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 gap-4">
            <div className="p-5 bg-gradient-to-br from-gray-900 to-gray-800 text-white rounded-3xl border border-gray-700 shadow-sm">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                Total Broadcasts
              </span>
              <p className="text-2xl font-black text-orange-400 mt-1">{broadcasts.length}</p>
            </div>
            <div className="p-5 bg-white dark:bg-gray-800 rounded-3xl border border-gray-200 dark:border-gray-700 shadow-sm flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                  Email Blasts
                </span>
                <p className="text-2xl font-black text-emerald-600 mt-1">{emailBlastCount}</p>
              </div>
              <div className="p-2.5 bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 rounded-2xl">
                <CheckCircle2 className="w-5 h-5" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Broadcast History */}
      <div className="bg-white dark:bg-gray-800 rounded-3xl p-6 sm:p-7 border border-gray-200 dark:border-gray-700 shadow-sm space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <h3 className="text-base font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-orange-500" />
            Broadcast History ({filteredBroadcasts.length})
          </h3>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search broadcasts..."
                className="pl-8 pr-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-xs outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div className="flex gap-1 bg-gray-100 dark:bg-gray-900 p-1 rounded-xl">
              {(["all", "website_update", "promo", "alert"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilterType(tab)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    filterType === tab
                      ? "bg-white dark:bg-gray-700 text-orange-600 shadow-xs"
                      : "text-gray-500 hover:text-gray-800 dark:hover:text-white"
                  }`}
                >
                  {tab === "all" ? "All" : CATEGORY_META[tab].label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center">
            <Loader2 className="w-7 h-7 animate-spin text-orange-500 mx-auto" />
          </div>
        ) : filteredBroadcasts.length === 0 ? (
          <div className="text-center py-12">
            <Megaphone className="w-10 h-10 text-gray-400 mx-auto mb-2 opacity-50" />
            <p className="text-xs font-bold text-gray-500">No broadcasts found</p>
            <p className="text-[11px] text-gray-400 mt-0.5">
              Use the compose form or quick templates above to send your announcement!
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-700">
            {filteredBroadcasts.map((item) => {
              const meta = getCategoryMeta(item.type);
              const Icon = meta.icon;
              return (
                <div
                  key={item._id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${meta.previewIconBg}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-xs font-extrabold text-gray-900 dark:text-white">
                          {item.title}
                        </h4>
                        <span className={`px-2 py-0.5 text-[9px] font-bold uppercase rounded-full ${meta.previewBadge}`}>
                          {meta.badge}
                        </span>
                        <span
                          className={`px-2 py-0.5 text-[9px] font-bold rounded-full ${
                            item.data?.emailBlastSent
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-300"
                          }`}
                        >
                          {item.data?.emailBlastSent
                            ? `Bell + Email${item.data?.emailRecipientCount ? ` (${item.data.emailRecipientCount})` : ""}`
                            : "Bell Only"}
                        </span>
                      </div>
                      <p className="text-xs text-gray-600 dark:text-gray-400 mt-1 max-w-2xl whitespace-pre-line">
                        {item.message}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[10px] text-gray-400">
                        <span>
                          {new Date(item.createdAt).toLocaleString("en-IN", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </span>
                        {item.link && (
                          <a
                            href={item.link}
                            target={/^https?:\/\//i.test(item.link) ? "_blank" : undefined}
                            rel={/^https?:\/\//i.test(item.link) ? "noopener noreferrer" : undefined}
                            className="text-orange-500 font-semibold hover:underline inline-flex items-center gap-1"
                          >
                            <span>{item.link}</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={deletingId === item._id}
                    onClick={() => void handleDelete(item._id)}
                    className="self-end sm:self-center p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl transition cursor-pointer disabled:opacity-50"
                    title="Delete broadcast"
                  >
                    {deletingId === item._id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
