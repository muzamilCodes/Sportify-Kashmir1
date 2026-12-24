"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Crown,
  Download,
  Loader2,
  Percent,
  Phone,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Ticket,
  Truck,
  Users,
  XCircle,
  Zap,
} from "lucide-react";
import toast from "react-hot-toast";

interface MembershipRules {
  freeDeliveryEnabled: boolean;
  freeDeliveryMinOrder: number;
  memberDiscountEnabled: boolean;
  earlyAccessEnabled: boolean;
  earlyAccessHours: number;
  memberCouponsEnabled: boolean;
  monthlyPrice: number;
  quarterlyPrice: number;
  annualPrice: number;
}

interface MemberRow {
  _id: string;
  username: string;
  email: string;
  mobile: string;
  memberId: string;
  plan: string;
  startedAt: string | null;
  expiresAt: string | null;
  paymentId: string;
  isActive: boolean;
  status: "active" | "expired";
  remaining: {
    years: number;
    months: number;
    days: number;
    totalDays: number;
    expired: boolean;
    label: string;
  };
}

interface ProductRow {
  _id: string;
  name: string;
  price: number;
  discount?: number;
  memberDiscountPercent?: number;
  stock: number;
}

interface CouponRow {
  _id: string;
  code: string;
  discountType: string;
  discountValue: number;
  minOrderValue: number;
  expiryDate: string;
  isActive: boolean;
  usedCount?: number;
}

function toLocalInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function downloadCsv(filename: string, headers: string[], rows: Array<Array<unknown>>) {
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function AdminMembershipPage() {
  const [tab, setTab] = useState<"members" | "rules" | "discounts">("members");
  const [loading, setLoading] = useState(true);
  const [savingRules, setSavingRules] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "expired">("all");
  const [productSearch, setProductSearch] = useState("");
  const [discountDrafts, setDiscountDrafts] = useState<Record<string, string>>({});

  const [stats, setStats] = useState({ total: 0, active: 0, expired: 0, monthly: 0, quarterly: 0, annual: 0 });
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [memberCoupons, setMemberCoupons] = useState<CouponRow[]>([]);
  const [rules, setRules] = useState<MembershipRules>({
    freeDeliveryEnabled: true,
    freeDeliveryMinOrder: 0,
    memberDiscountEnabled: true,
    earlyAccessEnabled: false,
    earlyAccessHours: 24,
    memberCouponsEnabled: true,
    monthlyPrice: 99,
    quarterlyPrice: 299,
    annualPrice: 999,
  });
  const [saleStartLocal, setSaleStartLocal] = useState("");
  const [saleEndLocal, setSaleEndLocal] = useState("");

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  const fetchOverview = useCallback(async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_URL}/membership/admin/overview`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.message || "Failed to load membership overview");
      const d = json.data;
      setStats(d.stats || { total: 0, active: 0, expired: 0, monthly: 0, quarterly: 0, annual: 0 });
      setMembers(d.members || []);
      setProducts(d.products || []);
      setMemberCoupons(d.memberCoupons || []);
      if (d.rules) setRules(d.rules);
      setSaleStartLocal(toLocalInput(d.flashSaleStartsAt));
      setSaleEndLocal(toLocalInput(d.flashSaleEndsAt));
      const drafts: Record<string, string> = {};
      for (const p of d.products || []) {
        drafts[p._id] = String(p.memberDiscountPercent || 0);
      }
      setDiscountDrafts(drafts);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load membership data");
    } finally {
      setLoading(false);
    }
  }, [API_URL]);

  useEffect(() => {
    void fetchOverview();
  }, [fetchOverview]);

  const handleSaveRules = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingRules(true);
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_URL}/membership/admin/rules`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...rules,
          flashSaleStartsAt: saleStartLocal ? new Date(saleStartLocal).toISOString() : null,
          flashSaleEndsAt: saleEndLocal ? new Date(saleEndLocal).toISOString() : null,
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.message || "Failed to save rules");
      toast.success("Membership rules saved & applied live!");
      void fetchOverview();
    } catch (err: any) {
      toast.error(err?.message || "Could not save rules");
    } finally {
      setSavingRules(false);
    }
  };

  const handleSaveProductDiscount = async (productId: string) => {
    const pct = Math.max(0, Math.min(90, Number(discountDrafts[productId] || 0)));
    try {
      setActingId(productId);
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_URL}/membership/admin/product-discount/${productId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ memberDiscountPercent: pct }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.message || "Failed to update discount");
      toast.success(json.message);
      void fetchOverview();
    } catch (err: any) {
      toast.error(err?.message || "Could not update member discount");
    } finally {
      setActingId(null);
    }
  };

  const handleManageMember = async (userId: string, action: "extend" | "revoke", plan?: "monthly" | "quarterly" | "annual") => {
    if (action === "revoke" && !confirm("Revoke this user's membership immediately?")) return;
    try {
      setActingId(userId);
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_URL}/membership/admin/member/${userId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action, plan }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.message || "Action failed");
      toast.success(json.message);
      void fetchOverview();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update membership");
    } finally {
      setActingId(null);
    }
  };

  const filteredMembers = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return members.filter((m) => {
      if (statusFilter === "active" && !m.isActive) return false;
      if (statusFilter === "expired" && m.isActive) return false;
      if (!q) return true;
      return (
        m.username.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.mobile.toLowerCase().includes(q) ||
        m.memberId.toLowerCase().includes(q) ||
        m.plan.toLowerCase().includes(q)
      );
    });
  }, [members, searchTerm, statusFilter]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.toLowerCase().trim();
    if (!q) return products;
    return products.filter((p) => p.name.toLowerCase().includes(q));
  }, [products, productSearch]);

  const handleExportCsv = () => {
    downloadCsv(
      `sportify-members-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Name", "Email", "Mobile", "Member ID", "Plan", "Status", "Started", "Valid Until", "Remaining", "Payment ID"],
      filteredMembers.map((m) => [
        m.username,
        m.email,
        m.mobile,
        m.memberId,
        m.plan,
        m.status,
        m.startedAt ? new Date(m.startedAt).toLocaleDateString("en-IN") : "—",
        m.expiresAt ? new Date(m.expiresAt).toLocaleDateString("en-IN") : "—",
        m.remaining.label,
        m.paymentId || "—",
      ])
    );
    toast.success("Members CSV downloaded!");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-2.5">
            <Crown className="w-7 h-7 text-amber-500 fill-amber-400" />
            Membership Management
          </h1>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
            Dekhein kis user ne membership liya aur kab tak valid hai, aur chaaron automatic benefit rules set karein.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-1 text-xs font-bold gap-1">
            <button
              type="button"
              onClick={() => setTab("members")}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg cursor-pointer transition ${
                tab === "members" ? "bg-orange-500 text-white" : "text-gray-600 dark:text-gray-300"
              }`}
            >
              <Users className="w-3.5 h-3.5" /> Members ({members.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("rules")}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg cursor-pointer transition ${
                tab === "rules" ? "bg-orange-500 text-white" : "text-gray-600 dark:text-gray-300"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" /> Benefit Rules
            </button>
            <button
              type="button"
              onClick={() => setTab("discounts")}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg cursor-pointer transition ${
                tab === "discounts" ? "bg-orange-500 text-white" : "text-gray-600 dark:text-gray-300"
              }`}
            >
              <Percent className="w-3.5 h-3.5" /> Product Discounts
            </button>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-xs font-semibold cursor-pointer"
          >
            <Download className="w-4 h-4" /> Export CSV
          </button>
          <button
            type="button"
            onClick={fetchOverview}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        {[
          { label: "Total Members", value: stats.total, cls: "text-gray-900 dark:text-white" },
          { label: "Active Now", value: stats.active, cls: "text-emerald-600" },
          { label: "Expired", value: stats.expired, cls: "text-rose-600" },
          { label: "1 Month", value: stats.monthly, cls: "text-indigo-600" },
          { label: "3 Months", value: stats.quarterly, cls: "text-blue-600" },
          { label: "1 Year", value: stats.annual, cls: "text-amber-600" },
        ].map((k) => (
          <div key={k.label} className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-4 shadow-sm">
            <p className="text-[11px] font-semibold text-gray-500">{k.label}</p>
            <p className={`text-2xl font-extrabold mt-1 ${k.cls}`}>{k.value}</p>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-16 flex items-center justify-center border border-gray-100 dark:border-gray-700">
          <Loader2 className="w-9 h-9 animate-spin text-orange-500" />
        </div>
      ) : tab === "members" ? (
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-gray-100 dark:border-gray-700 flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search name, email, mobile, member ID, plan..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-sm"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-sm"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="expired">Expired Only</option>
            </select>
          </div>

          {filteredMembers.length === 0 ? (
            <div className="p-14 text-center text-gray-500">
              <Crown className="w-10 h-10 text-gray-300 mx-auto mb-2" />
              Abhi kisi user ne membership nahi li hai.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 dark:bg-gray-900 text-gray-600 dark:text-gray-300 border-b">
                  <tr>
                    <th className="px-4 py-3.5">Customer</th>
                    <th className="px-4 py-3.5">Member ID &amp; Plan</th>
                    <th className="px-4 py-3.5">Started</th>
                    <th className="px-4 py-3.5">Valid Until</th>
                    <th className="px-4 py-3.5">Kitne Saal / Time Baaki</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMembers.map((m) => (
                    <tr key={m._id} className="border-b border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-gray-900 dark:text-white">{m.username}</div>
                        <div className="text-xs text-gray-500">{m.email}</div>
                        {m.mobile && (
                          <a href={`tel:${m.mobile}`} className="inline-flex items-center gap-1 text-[11px] text-blue-600 hover:underline mt-0.5">
                            <Phone className="w-3 h-3" /> {m.mobile}
                          </a>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-mono text-xs font-bold">{m.memberId}</div>
                        <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-amber-100 text-amber-800">
                          {m.plan === "annual" ? "1 Year" : m.plan === "quarterly" ? "3 Months" : m.plan === "monthly" ? "1 Month" : m.plan}
                        </span>
                        {m.paymentId && <div className="text-[10px] font-mono text-gray-400 mt-0.5">{m.paymentId}</div>}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-gray-600 dark:text-gray-300">
                        {m.startedAt ? new Date(m.startedAt).toLocaleDateString("en-IN") : "—"}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-gray-900 dark:text-white">
                        {m.expiresAt ? new Date(m.expiresAt).toLocaleDateString("en-IN") : "No Expiry"}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${m.isActive ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                          <Clock className="w-3 h-3" /> {m.remaining.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        {m.isActive ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
                            <CheckCircle2 className="w-4 h-4" /> Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-600">
                            <XCircle className="w-4 h-4" /> Expired
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            disabled={actingId === m._id}
                            onClick={() => handleManageMember(m._id, "extend", "monthly")}
                            className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                          >
                            +1 Mo
                          </button>
                          <button
                            type="button"
                            disabled={actingId === m._id}
                            onClick={() => handleManageMember(m._id, "extend", "quarterly")}
                            className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                          >
                            +3 Mo
                          </button>
                          <button
                            type="button"
                            disabled={actingId === m._id}
                            onClick={() => handleManageMember(m._id, "extend", "annual")}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                          >
                            +1 Year
                          </button>
                          {m.isActive && (
                            <button
                              type="button"
                              disabled={actingId === m._id}
                              onClick={() => handleManageMember(m._id, "revoke")}
                              className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                            >
                              Revoke
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : tab === "rules" ? (
        <form onSubmit={handleSaveRules} className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* 1. Free Delivery */}
          <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-gray-900 dark:text-white">
                <Truck className="w-5 h-5 text-emerald-600" /> 1. Free Delivery Rule
              </div>
              <input
                type="checkbox"
                checked={rules.freeDeliveryEnabled}
                onChange={(e) => setRules({ ...rules, freeDeliveryEnabled: e.target.checked })}
                className="w-5 h-5 accent-emerald-600 cursor-pointer"
              />
            </div>
            <p className="text-xs text-gray-500">
              Active members ke liye checkout par delivery charge ₹0 ho jayega agar order minimum value se zyada ho.
            </p>
            <div>
              <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">
                Minimum Order Value (₹0 = free on every order)
              </label>
              <input
                type="number"
                min={0}
                value={rules.freeDeliveryMinOrder}
                onChange={(e) => setRules({ ...rules, freeDeliveryMinOrder: Number(e.target.value) || 0 })}
                className="w-full rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* 2. Extra Member Discount */}
          <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-gray-900 dark:text-white">
                <Percent className="w-5 h-5 text-orange-600" /> 2. Extra Member Discount
              </div>
              <input
                type="checkbox"
                checked={rules.memberDiscountEnabled}
                onChange={(e) => setRules({ ...rules, memberDiscountEnabled: e.target.checked })}
                className="w-5 h-5 accent-orange-600 cursor-pointer"
              />
            </div>
            <p className="text-xs text-gray-500">
              Selected products par member discount automatically cart aur checkout mein apply hota hai.
            </p>
            <button
              type="button"
              onClick={() => setTab("discounts")}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 hover:underline cursor-pointer"
            >
              Set % discount on products →
            </button>
          </div>

          {/* 3. Early Access Sale */}
          <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-gray-900 dark:text-white">
                <Zap className="w-5 h-5 text-amber-500" /> 3. Early Access to Sales
              </div>
              <input
                type="checkbox"
                checked={rules.earlyAccessEnabled}
                onChange={(e) => setRules({ ...rules, earlyAccessEnabled: e.target.checked })}
                className="w-5 h-5 accent-amber-500 cursor-pointer"
              />
            </div>
            <p className="text-xs text-gray-500">
              Public sale start se X ghante pehle sirf active members sale products dekh aur buy kar sakte hain.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">
                  Public Sale Start Date
                </label>
                <input
                  type="datetime-local"
                  value={saleStartLocal}
                  onChange={(e) => setSaleStartLocal(e.target.value)}
                  className="w-full rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">
                  Early Access Hours
                </label>
                <input
                  type="number"
                  min={0}
                  value={rules.earlyAccessHours}
                  onChange={(e) => setRules({ ...rules, earlyAccessHours: Number(e.target.value) || 0 })}
                  className="w-full rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">
                Sale End Date (Optional)
              </label>
              <input
                type="datetime-local"
                value={saleEndLocal}
                onChange={(e) => setSaleEndLocal(e.target.value)}
                className="w-full rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-xs"
              />
            </div>
          </div>

          {/* 4. Member-Only Coupons */}
          <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-gray-900 dark:text-white">
                <Ticket className="w-5 h-5 text-purple-600" /> 4. Member-Only Coupons
              </div>
              <input
                type="checkbox"
                checked={rules.memberCouponsEnabled}
                onChange={(e) => setRules({ ...rules, memberCouponsEnabled: e.target.checked })}
                className="w-5 h-5 accent-purple-600 cursor-pointer"
              />
            </div>
            <p className="text-xs text-gray-500">
              Active member-only coupons: <strong>{memberCoupons.filter((c) => c.isActive).length}</strong>. Non-members checkout par block ho jayenge.
            </p>
            <Link href="/admin/coupons" className="inline-flex items-center gap-1.5 text-xs font-bold text-purple-600 hover:underline">
              Manage Member-Only Coupons →
            </Link>
          </div>

          {/* Plan Pricing */}
          <div className="lg:col-span-2 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-5 space-y-4">
            <h3 className="font-bold text-gray-900 dark:text-white">Membership Plan Pricing (No Free Trial)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1">1 Month Price (₹)</label>
                <input
                  type="number"
                  min={1}
                  value={rules.monthlyPrice}
                  onChange={(e) => setRules({ ...rules, monthlyPrice: Number(e.target.value) || 99 })}
                  className="w-full rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1">3 Months Price (₹)</label>
                <input
                  type="number"
                  min={1}
                  value={rules.quarterlyPrice}
                  onChange={(e) => setRules({ ...rules, quarterlyPrice: Number(e.target.value) || 299 })}
                  className="w-full rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1">1 Year Price (₹)</label>
                <input
                  type="number"
                  min={1}
                  value={rules.annualPrice}
                  onChange={(e) => setRules({ ...rules, annualPrice: Number(e.target.value) || 999 })}
                  className="w-full rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingRules}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-bold cursor-pointer disabled:opacity-50"
            >
              {savingRules ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save All Membership Rules
            </button>
          </div>
        </form>
      ) : (
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-gray-100 dark:border-gray-700 flex flex-wrap gap-3 items-center justify-between">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Search products to set extra member discount %..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-sm"
              />
            </div>
            <span className="text-xs font-semibold text-gray-500">
              {products.filter((p) => Number(p.memberDiscountPercent || 0) > 0).length} product(s) have active member discount
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 dark:bg-gray-900 text-gray-600 dark:text-gray-300 border-b">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Base Price</th>
                  <th className="px-4 py-3">Normal Discount</th>
                  <th className="px-4 py-3">Extra Member Discount (%)</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map((p) => {
                  const baseAfterNormal = Number(p.price || 0) * (1 - Number(p.discount || 0) / 100);
                  const draftPct = Math.max(0, Math.min(90, Number(discountDrafts[p._id] || 0)));
                  const memberPrice = baseAfterNormal * (1 - draftPct / 100);
                  return (
                    <tr key={p._id} className="border-b border-gray-100 dark:border-gray-700">
                      <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{p.name}</td>
                      <td className="px-4 py-3">₹{Number(p.price || 0).toFixed(0)}</td>
                      <td className="px-4 py-3 text-gray-500">{p.discount || 0}%</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={0}
                            max={90}
                            value={discountDrafts[p._id] ?? "0"}
                            onChange={(e) =>
                              setDiscountDrafts((prev) => ({ ...prev, [p._id]: e.target.value }))
                            }
                            className="w-20 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-2.5 py-1.5 text-sm font-bold"
                          />
                          <span className="text-xs text-emerald-600 font-semibold">
                            → ₹{memberPrice.toFixed(0)}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          disabled={actingId === p._id}
                          onClick={() => handleSaveProductDiscount(p._id)}
                          className="px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          {actingId === p._id ? "Saving..." : "Save"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
