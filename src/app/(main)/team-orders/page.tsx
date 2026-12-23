"use client";

import { useState } from "react";
import { CheckCircle, Loader2, Mail, Phone, Send, Users } from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";

export default function TeamOrdersPage() {
  const [submitting, setSubmitting] = useState(false);
  const [submittedTicket, setSubmittedTicket] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    teamName: "",
    email: "",
    phone: "",
    details: "",
  });

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  const handleSubmitTeamOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.details.trim()) {
      toast.error("Please fill in your name, email, and team kit details");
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
          subject: `Team Order Request${form.teamName ? `: ${form.teamName.trim()}` : ""}`,
          message: form.details.trim(),
          priority: "high",
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        const ticket = json.data?.ticketNumber || "SUBMITTED";
        setSubmittedTicket(ticket);
        setForm({ name: "", teamName: "", email: "", phone: "", details: "" });
        toast.success(`Team request #${ticket} submitted!`);
      } else {
        toast.error(json.message || "Could not submit team order inquiry");
      }
    } catch {
      toast.error("Network error submitting team order");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="sk-page-shell min-h-screen py-12 px-4">
      <div className="container mx-auto max-w-4xl">
        <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-800 p-6 sm:p-8 space-y-6">
          <div className="text-center">
            <div className="w-20 h-20 bg-orange-100 dark:bg-orange-950/60 rounded-full flex items-center justify-center mx-auto mb-4">
              <Users className="w-10 h-10 text-orange-500" />
            </div>
            <h1 className="font-display text-3xl font-bold text-zinc-900 dark:text-white">Team Orders</h1>
            <p className="text-zinc-600 dark:text-zinc-300 mt-2">
              Custom team kits, jerseys, and club equipment pricing across Jammu &amp; Kashmir
            </p>
          </div>

          <div className="bg-orange-50 dark:bg-orange-950/30 rounded-xl p-5 border border-orange-200 dark:border-orange-900/40">
            <h2 className="font-bold text-zinc-900 dark:text-white mb-3">Why Order With Sportify Kashmir?</h2>
            <ul className="space-y-2 text-sm text-zinc-700 dark:text-zinc-200">
              <li className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Team discounts starting at 10+ players / kits</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Custom name, number &amp; club logo printing available</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Free express shipping on verified squad orders</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Extra 5% institutional concession for schools &amp; colleges</span>
              </li>
            </ul>
          </div>

          <form onSubmit={handleSubmitTeamOrder} className="space-y-4 border-t border-zinc-200 dark:border-zinc-800 pt-6">
            <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Request Team Order Quote</h2>
            {submittedTicket && (
              <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-sm text-emerald-800 dark:text-emerald-200 font-semibold">
                Team inquiry #{submittedTicket} submitted! Our team coordinator will contact you shortly.
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                type="text"
                required
                aria-label="Coach or Manager Name"
                placeholder="Coach / Manager Name *"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="px-4 py-2.5 text-sm rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-white"
              />
              <input
                type="text"
                aria-label="Club or School Name"
                placeholder="Club / School / Academy Name"
                value={form.teamName}
                onChange={(e) => setForm({ ...form, teamName: e.target.value })}
                className="px-4 py-2.5 text-sm rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-white"
              />
              <input
                type="email"
                required
                aria-label="Email Address"
                placeholder="Contact Email *"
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
            </div>
            <textarea
              required
              rows={3}
              aria-label="Team kit details and sizes"
              placeholder="Specify sport, squad size, jersey sizes, or kit requirements *"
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
                <span>Submit Team Order Inquiry</span>
              </button>
              <Link href="/size-guide" className="text-sm font-bold text-orange-600 hover:underline">
                Check Squad Size Chart →
              </Link>
            </div>
          </form>

          <div className="bg-zinc-50 dark:bg-zinc-800/60 rounded-xl p-4 flex flex-wrap gap-6 text-sm text-zinc-700 dark:text-zinc-300">
            <a href="tel:+919682645127" className="flex items-center gap-2 hover:text-orange-600">
              <Phone className="w-4 h-4 text-orange-500" /> +91 9682645127 (10 AM - 6 PM)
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
