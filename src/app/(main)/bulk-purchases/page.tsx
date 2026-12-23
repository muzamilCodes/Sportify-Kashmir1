"use client";

import { useState } from "react";
import { Loader2, Mail, Package, Percent, Phone, Send, Truck } from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";

export default function BulkPurchasesPage() {
  const [submitting, setSubmitting] = useState(false);
  const [submittedTicket, setSubmittedTicket] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    quantityTier: "26-50 Items",
    details: "",
  });

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  const handleSubmitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.details.trim()) {
      toast.error("Please enter your name, email, and bulk item list");
      return;
    }

    try {
      setSubmitting(true);
      const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
      const res = await fetch(`${API_URL}/contact/submit`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          subject: `Bulk Quote Request (${form.quantityTier})`,
          message: form.details.trim(),
          priority: "high",
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        const ticket = json.data?.ticketNumber || "SUBMITTED";
        setSubmittedTicket(ticket);
        setForm({ name: "", email: "", phone: "", quantityTier: "26-50 Items", details: "" });
        toast.success(`Bulk quote #${ticket} submitted!`);
      } else {
        toast.error(json.message || "Could not submit bulk request");
      }
    } catch {
      toast.error("Network error submitting quote request");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="sk-page-shell min-h-screen py-12 px-4">
      <div className="container mx-auto max-w-4xl">
        <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-800 p-6 sm:p-8 space-y-7">
          <div className="text-center">
            <div className="w-20 h-20 bg-orange-100 dark:bg-orange-950/60 rounded-full flex items-center justify-center mx-auto mb-4">
              <Package className="w-10 h-10 text-orange-500" />
            </div>
            <h1 className="font-display text-3xl font-bold text-zinc-900 dark:text-white">Bulk Purchases</h1>
            <p className="text-zinc-600 dark:text-zinc-300 mt-2">
              Wholesale pricing for retailers, institutions, and academies across Kashmir
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="text-center p-4 bg-zinc-50 dark:bg-zinc-800/70 rounded-xl border border-zinc-200/70 dark:border-zinc-700/60">
              <Percent className="w-8 h-8 text-orange-500 mx-auto mb-2" />
              <div className="font-bold text-lg text-zinc-900 dark:text-white">10-25 Items</div>
              <div className="text-sm text-zinc-600 dark:text-zinc-300">5% Wholesale Discount</div>
            </div>
            <div className="text-center p-4 bg-zinc-50 dark:bg-zinc-800/70 rounded-xl border border-zinc-200/70 dark:border-zinc-700/60">
              <Package className="w-8 h-8 text-orange-500 mx-auto mb-2" />
              <div className="font-bold text-lg text-zinc-900 dark:text-white">26-50 Items</div>
              <div className="text-sm text-zinc-600 dark:text-zinc-300">10% Wholesale Discount</div>
            </div>
            <div className="text-center p-4 bg-zinc-50 dark:bg-zinc-800/70 rounded-xl border border-zinc-200/70 dark:border-zinc-700/60">
              <Truck className="w-8 h-8 text-orange-500 mx-auto mb-2" />
              <div className="font-bold text-lg text-zinc-900 dark:text-white">50+ Items</div>
              <div className="text-sm text-zinc-600 dark:text-zinc-300">15% Discount + Free Shipping</div>
            </div>
          </div>

          <div className="bg-orange-50 dark:bg-orange-950/30 rounded-xl p-5 border border-orange-200 dark:border-orange-900/40">
            <h2 className="font-bold text-zinc-900 dark:text-white mb-2">How Bulk Ordering Works</h2>
            <ol className="space-y-1.5 list-decimal list-inside text-sm text-zinc-700 dark:text-zinc-300">
              <li>Submit your required equipment &amp; quantity list below</li>
              <li>Receive a formal GST wholesale quotation within 24 hours</li>
              <li>Confirm dispatch from our Handwara warehouse</li>
              <li>Fast doorstep delivery across Jammu &amp; Kashmir within 3-5 days</li>
            </ol>
          </div>

          {/* Direct Quote Submission Form */}
          <form onSubmit={handleSubmitQuote} className="space-y-4 border-t border-zinc-200 dark:border-zinc-800 pt-6">
            <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Request Bulk Quotation</h2>
            {submittedTicket && (
              <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-sm text-emerald-800 dark:text-emerald-200 font-semibold">
                Quote request #{submittedTicket} received! Our wholesale desk will reply shortly.
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                type="text"
                required
                aria-label="Your Name"
                placeholder="Your Full Name *"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="px-4 py-2.5 text-sm rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-white"
              />
              <input
                type="email"
                required
                aria-label="Email Address"
                placeholder="Business Email *"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="px-4 py-2.5 text-sm rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-white"
              />
              <input
                type="tel"
                aria-label="Phone Number"
                placeholder="Phone / WhatsApp Number"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="px-4 py-2.5 text-sm rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-white"
              />
              <select
                aria-label="Bulk Quantity Tier"
                value={form.quantityTier}
                onChange={(e) => setForm({ ...form, quantityTier: e.target.value })}
                className="px-4 py-2.5 text-sm rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-white"
              >
                <option value="10-25 Items">10–25 Items (5% Off)</option>
                <option value="26-50 Items">26–50 Items (10% Off)</option>
                <option value="50+ Items">50+ Items (15%+ Off)</option>
              </select>
            </div>
            <textarea
              required
              rows={3}
              aria-label="Required items and quantities"
              placeholder="List sports equipment, sizes, and estimated quantities *"
              value={form.details}
              onChange={(e) => setForm({ ...form, details: e.target.value })}
              className="w-full px-4 py-2.5 text-sm rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-white"
            />
            <div className="flex flex-wrap gap-3 items-center justify-between">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-sm disabled:opacity-50 cursor-pointer transition"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>Submit Bulk Quote Request</span>
              </button>
              <Link href="/wholesale" className="text-sm font-bold text-orange-600 hover:underline">
                View Full B2B Wholesale Catalog →
              </Link>
            </div>
          </form>

          <div className="bg-zinc-50 dark:bg-zinc-800/60 rounded-xl p-4 flex flex-wrap gap-6 text-sm text-zinc-700 dark:text-zinc-300">
            <a href="tel:+919682645127" className="flex items-center gap-2 hover:text-orange-600">
              <Phone className="w-4 h-4 text-orange-500" /> +91 9682645127
            </a>
            <a href="mailto:sportifykashmir68@gmail.com" className="flex items-center gap-2 hover:text-orange-600">
              <Mail className="w-4 h-4 text-orange-500" /> sportifykashmir68@gmail.com
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
