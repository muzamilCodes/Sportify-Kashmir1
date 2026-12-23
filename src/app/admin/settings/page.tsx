"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Building,
  Camera,
  Clock,
  Globe,
  Image as ImageIcon,
  Info,
  Loader2,
  RotateCcw,
  Save,
  ShieldAlert,
  Sparkles,
  Trash2,
  Truck,
  Upload,
} from "lucide-react";
import toast from "react-hot-toast";
import { getApiUrl } from "@/lib/api";
import { clearCachedJson } from "@/lib/clientCache";

interface StoreSettings {
  siteName: string;
  siteEmail: string;
  sitePhone: string;
  siteAddress: string;
  currency: string;
  timezone: string;
  freeShippingThreshold: number;
  codFee: number;
  maintenanceMode: boolean;
  logoUrl: string;
  bannerUrl: string;
  faviconUrl: string;
  announcementText: string;
}

const DEFAULT_SETTINGS: StoreSettings = {
  siteName: "Sportify Kashmir",
  siteEmail: "sportifykashmir68@gmail.com",
  sitePhone: "+91 9682645127",
  siteAddress: "Handwara, Qalamabad, Kashmir 193221",
  currency: "INR",
  timezone: "Asia/Kolkata",
  freeShippingThreshold: 999,
  codFee: 0,
  maintenanceMode: false,
  logoUrl: "",
  bannerUrl: "",
  faviconUrl: "",
  announcementText: "",
};

export default function AdminSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [initialSettings, setInitialSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);

  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);

  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);

  const [faviconFile, setFaviconFile] = useState<File | null>(null);
  const [faviconPreview, setFaviconPreview] = useState<string | null>(null);

  const logoInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);

  const API_URL = getApiUrl();

  const resolveImg = (path?: string) => {
    if (!path) return null;
    if (path.startsWith("http") || path.startsWith("data:") || path.startsWith("blob:")) return path;
    if (path.startsWith("/uploads/")) return `${API_URL}${path}`;
    if (path.startsWith("/")) return path;
    return `${API_URL}/uploads/${path}`;
  };

  useEffect(() => {
    return () => {
      if (logoPreview) URL.revokeObjectURL(logoPreview);
      if (bannerPreview) URL.revokeObjectURL(bannerPreview);
      if (faviconPreview) URL.revokeObjectURL(faviconPreview);
    };
  }, [logoPreview, bannerPreview, faviconPreview]);

  useEffect(() => {
    void fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_URL}/admin/settings`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await res.json();
      if (res.ok && result.success && result.data) {
        const hydrated: StoreSettings = {
          siteName: result.data.siteName || DEFAULT_SETTINGS.siteName,
          siteEmail: result.data.siteEmail || DEFAULT_SETTINGS.siteEmail,
          sitePhone: result.data.sitePhone || DEFAULT_SETTINGS.sitePhone,
          siteAddress: result.data.siteAddress || DEFAULT_SETTINGS.siteAddress,
          currency: result.data.currency || "INR",
          timezone: result.data.timezone || "Asia/Kolkata",
          freeShippingThreshold:
            result.data.freeShippingThreshold !== undefined
              ? Math.max(0, Number(result.data.freeShippingThreshold) || 0)
              : 999,
          codFee:
            result.data.codFee !== undefined ? Math.max(0, Number(result.data.codFee) || 0) : 0,
          maintenanceMode: Boolean(result.data.maintenanceMode),
          logoUrl: result.data.logoUrl || "",
          bannerUrl: result.data.bannerUrl || "",
          faviconUrl: result.data.faviconUrl || "",
          announcementText: result.data.announcementText || "",
        };
        setSettings(hydrated);
        setInitialSettings(hydrated);
      } else {
        toast.error(result.message || "Failed to load settings");
      }
    } catch (error) {
      console.error("Error loading settings:", error);
      toast.error("Failed to load settings from server");
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value, type } = e.target;
    if (type === "checkbox") {
      const checked = (e.target as HTMLInputElement).checked;
      setSettings((prev) => ({ ...prev, [name]: checked }));
    } else if (type === "number") {
      const num = value === "" ? 0 : Math.max(0, Number(value) || 0);
      setSettings((prev) => ({ ...prev, [name]: num }));
    } else {
      setSettings((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleFileSelect = (
    e: React.ChangeEvent<HTMLInputElement>,
    currentPreview: string | null,
    setFile: (f: File | null) => void,
    setPreview: (p: string | null) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image size must be less than 5MB");
      return;
    }
    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file");
      return;
    }
    if (currentPreview) URL.revokeObjectURL(currentPreview);
    setFile(file);
    setPreview(URL.createObjectURL(file));
  };

  const clearImage = (
    field: "logoUrl" | "bannerUrl" | "faviconUrl",
    currentPreview: string | null,
    setFile: (f: File | null) => void,
    setPreview: (p: string | null) => void
  ) => {
    if (currentPreview) URL.revokeObjectURL(currentPreview);
    setFile(null);
    setPreview(null);
    setSettings((prev) => ({ ...prev, [field]: "" }));
  };

  const handleReset = () => {
    if (logoPreview) URL.revokeObjectURL(logoPreview);
    if (bannerPreview) URL.revokeObjectURL(bannerPreview);
    if (faviconPreview) URL.revokeObjectURL(faviconPreview);
    setLogoFile(null);
    setLogoPreview(null);
    setBannerFile(null);
    setBannerPreview(null);
    setFaviconFile(null);
    setFaviconPreview(null);
    setSettings(initialSettings);
    toast.success("Changes reset");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings.siteName.trim()) {
      toast.error("Site name is required");
      return;
    }
    if (!settings.siteEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settings.siteEmail.trim())) {
      toast.error("Please enter a valid store contact email");
      return;
    }

    setSaving(true);
    const toastId = toast.loading("Saving store settings...");

    try {
      const token = localStorage.getItem("token");
      const formData = new FormData();

      formData.append("siteName", settings.siteName.trim());
      formData.append("siteEmail", settings.siteEmail.trim());
      formData.append("sitePhone", settings.sitePhone.trim());
      formData.append("siteAddress", settings.siteAddress.trim());
      formData.append("currency", settings.currency);
      formData.append("timezone", settings.timezone);
      formData.append("freeShippingThreshold", String(Math.max(0, settings.freeShippingThreshold || 0)));
      formData.append("codFee", String(Math.max(0, settings.codFee || 0)));
      formData.append("maintenanceMode", String(settings.maintenanceMode));
      formData.append("announcementText", settings.announcementText.trim());

      if (logoFile) formData.append("logo", logoFile);
      else formData.append("logoUrl", settings.logoUrl);

      if (bannerFile) formData.append("banner", bannerFile);
      else formData.append("bannerUrl", settings.bannerUrl);

      if (faviconFile) formData.append("favicon", faviconFile);
      else formData.append("faviconUrl", settings.faviconUrl);

      const res = await fetch(`${API_URL}/admin/settings`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const result = await res.json();
      if (res.ok && result.success) {
        clearCachedJson();
        toast.success("Store settings saved successfully!", { id: toastId });
        if (logoPreview) URL.revokeObjectURL(logoPreview);
        if (bannerPreview) URL.revokeObjectURL(bannerPreview);
        if (faviconPreview) URL.revokeObjectURL(faviconPreview);
        setLogoFile(null);
        setLogoPreview(null);
        setBannerFile(null);
        setBannerPreview(null);
        setFaviconFile(null);
        setFaviconPreview(null);
        void fetchSettings();
      } else {
        toast.error(result.message || "Failed to save settings", { id: toastId });
      }
    } catch (error) {
      console.error("Save settings error:", error);
      toast.error("Failed to save settings", { id: toastId });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <Loader2 className="w-10 h-10 animate-spin text-orange-500 mb-3" />
        <p className="text-gray-500 font-medium">Loading store settings...</p>
      </div>
    );
  }

  const currentLogo = logoPreview || resolveImg(settings.logoUrl);
  const currentBanner = bannerPreview || resolveImg(settings.bannerUrl);
  const currentFavicon = faviconPreview || resolveImg(settings.faviconUrl);

  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-200 dark:border-gray-700">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight">
            Store Settings &amp; Operations
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1">
            Configure branding images, shipping rules, announcement bar, contact info, and maintenance mode.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {settings.maintenanceMode ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300">
              <AlertTriangle size={14} />
              <span>Maintenance Mode ON</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Store is Live &amp; Active</span>
            </span>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* SECTION 1: Branding Images (Logo, Banner, Favicon) */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-2.5 pb-3 border-b border-gray-100 dark:border-gray-700">
            <div className="p-2 rounded-xl bg-orange-100 dark:bg-orange-950/60 text-orange-600">
              <ImageIcon size={20} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                Store Branding &amp; Images
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Upload your official store logo, promotional banner, and browser/app icon (max 5MB each).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                label: "Store Logo",
                hint: "Header, mobile navbar, emails & tax invoices.",
                current: currentLogo,
                ref: logoInputRef,
                field: "logoUrl" as const,
                preview: logoPreview,
                setFile: setLogoFile,
                setPreview: setLogoPreview,
                emptyIcon: Camera,
                imgClass: "max-h-full max-w-full object-contain",
              },
              {
                label: "Promotional Banner",
                hint: "Default store banner for promotions & fallback hero.",
                current: currentBanner,
                ref: bannerInputRef,
                field: "bannerUrl" as const,
                preview: bannerPreview,
                setFile: setBannerFile,
                setPreview: setBannerPreview,
                emptyIcon: ImageIcon,
                imgClass: "w-full h-full object-cover rounded-lg",
              },
              {
                label: "Favicon & App Icon",
                hint: "Browser tab & home screen app shortcut (1:1).",
                current: currentFavicon,
                ref: faviconInputRef,
                field: "faviconUrl" as const,
                preview: faviconPreview,
                setFile: setFaviconFile,
                setPreview: setFaviconPreview,
                emptyIcon: Globe,
                imgClass: "w-14 h-14 object-contain rounded-xl shadow-xs",
              },
            ].map((slot) => {
              const EmptyIcon = slot.emptyIcon;
              return (
                <div
                  key={slot.field}
                  className="p-4 bg-gray-50 dark:bg-gray-900/60 rounded-2xl border border-gray-200 dark:border-gray-700 flex flex-col justify-between gap-3"
                >
                  <div>
                    <label className="block text-xs font-bold uppercase text-gray-700 dark:text-gray-300 mb-1">
                      {slot.label}
                    </label>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 mb-3">
                      {slot.hint}
                    </p>
                    <div className="h-28 bg-white dark:bg-gray-700 rounded-xl border border-dashed border-gray-300 dark:border-gray-600 flex items-center justify-center overflow-hidden p-2">
                      {slot.current ? (
                        <img src={slot.current} alt={slot.label} className={slot.imgClass} />
                      ) : (
                        <div className="text-center text-gray-400">
                          <EmptyIcon size={24} className="mx-auto mb-1 opacity-50" />
                          <span className="text-[11px]">No image uploaded</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => slot.ref.current?.click()}
                      className="flex-1 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 hover:bg-gray-100 text-gray-800 dark:text-gray-200 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Upload size={13} />
                      <span>{slot.current ? "Change" : "Upload"}</span>
                    </button>
                    {slot.current && (
                      <button
                        type="button"
                        onClick={() =>
                          clearImage(slot.field, slot.preview, slot.setFile, slot.setPreview)
                        }
                        title={`Remove ${slot.label}`}
                        className="px-2.5 py-2 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded-xl transition cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                    <input
                      ref={slot.ref}
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        handleFileSelect(e, slot.preview, slot.setFile, slot.setPreview)
                      }
                      className="hidden"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* SECTION 2: Shipping & Store Operations */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-2.5 pb-3 border-b border-gray-100 dark:border-gray-700">
            <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600">
              <Truck size={20} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                Shipping &amp; Store Operations
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Configure free shipping threshold, Cash on Delivery fee, and store timezone.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/40">
              <div className="flex items-center justify-between mb-1.5 gap-2">
                <label className="block text-xs font-bold uppercase text-emerald-900 dark:text-emerald-300">
                  Free Shipping (₹)
                </label>
                <span className="text-[10px] font-bold bg-emerald-200 dark:bg-emerald-800 text-emerald-900 dark:text-emerald-100 px-2 py-0.5 rounded">
                  ₹{settings.freeShippingThreshold}
                </span>
              </div>
              <input
                type="number"
                name="freeShippingThreshold"
                min={0}
                step={1}
                value={settings.freeShippingThreshold}
                onChange={handleChange}
                className="w-full p-2.5 bg-white dark:bg-gray-800 border border-emerald-300 dark:border-emerald-700 rounded-xl font-bold text-lg text-emerald-600 dark:text-emerald-400 focus:ring-2 focus:ring-emerald-500 outline-none"
                required
              />
              <p className="mt-2 text-[11px] text-gray-600 dark:text-gray-300 flex items-start gap-1">
                <Info size={12} className="text-emerald-600 shrink-0 mt-0.5" />
                <span>Orders at or above ₹{settings.freeShippingThreshold} get free delivery.</span>
              </p>
            </div>

            <div className="p-4 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40">
              <div className="flex items-center justify-between mb-1.5 gap-2">
                <label className="block text-xs font-bold uppercase text-amber-900 dark:text-amber-300">
                  COD Fee (₹)
                </label>
                <span className="text-[10px] font-bold bg-amber-200 dark:bg-amber-800 text-amber-900 dark:text-amber-100 px-2 py-0.5 rounded">
                  {settings.codFee > 0 ? `₹${settings.codFee}` : "Free"}
                </span>
              </div>
              <input
                type="number"
                name="codFee"
                min={0}
                step={1}
                value={settings.codFee}
                onChange={handleChange}
                className="w-full p-2.5 bg-white dark:bg-gray-800 border border-amber-300 dark:border-amber-700 rounded-xl font-bold text-lg text-amber-700 dark:text-amber-400 focus:ring-2 focus:ring-amber-500 outline-none"
              />
              <p className="mt-2 text-[11px] text-gray-600 dark:text-gray-300">
                Set to 0 for free COD or enter a handling fee for Cash on Delivery orders.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800/40">
              <div className="flex items-center justify-between mb-1.5 gap-2">
                <label className="block text-xs font-bold uppercase text-blue-900 dark:text-blue-300">
                  Timezone
                </label>
                <span className="text-[10px] font-bold bg-blue-200 dark:bg-blue-800 text-blue-900 dark:text-blue-100 px-2 py-0.5 rounded">
                  Clock
                </span>
              </div>
              <select
                name="timezone"
                value={settings.timezone}
                onChange={handleChange}
                className="w-full p-2.5 bg-white dark:bg-gray-800 border border-blue-300 dark:border-blue-700 rounded-xl font-semibold text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="Asia/Kolkata">Asia/Kolkata (IST — Kashmir / India)</option>
                <option value="UTC">UTC</option>
                <option value="America/New_York">America/New_York (EST)</option>
                <option value="Europe/London">Europe/London (GMT)</option>
              </select>
              <p className="mt-2 text-[11px] text-gray-600 dark:text-gray-300 flex items-start gap-1">
                <Clock size={12} className="text-blue-600 shrink-0 mt-0.5" />
                <span>Used for order timestamps, invoices &amp; schedules.</span>
              </p>
            </div>
          </div>
        </div>

        {/* SECTION 3: Top Announcement Bar with Live Preview */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5 pb-2 border-b border-gray-100 dark:border-gray-700">
            <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600">
              <Sparkles size={20} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                Top Announcement Bar
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Displayed across the top promotional strip of the storefront (leave empty to hide).
              </p>
            </div>
          </div>

          <input
            type="text"
            name="announcementText"
            value={settings.announcementText}
            onChange={handleChange}
            placeholder="e.g. Free shipping on orders above ₹999 • Authentic Kashmir Willow Bats!"
            className="w-full p-3 bg-gray-50 dark:bg-gray-900/60 border border-gray-300 dark:border-gray-600 rounded-xl text-sm font-medium text-gray-900 dark:text-white focus:ring-2 focus:ring-orange-500 outline-none"
          />

          {settings.announcementText.trim() && (
            <div className="rounded-xl bg-gradient-to-r from-orange-600 to-red-600 text-white text-xs font-bold text-center py-2 px-4 shadow-xs">
              Live Preview: {settings.announcementText}
            </div>
          )}
        </div>

        {/* SECTION 4: Contact & Business Info */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5 pb-2 border-b border-gray-100 dark:border-gray-700">
            <div className="p-2 rounded-xl bg-orange-100 dark:bg-orange-950/60 text-orange-600">
              <Building size={20} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                Store Contact &amp; Legal Info
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Official store details printed on receipts, support pages &amp; customer emails.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm">
            <div>
              <label className="block text-xs font-bold uppercase text-gray-600 dark:text-gray-300 mb-1">
                Site Name *
              </label>
              <input
                type="text"
                name="siteName"
                value={settings.siteName}
                onChange={handleChange}
                className="w-full p-3 bg-gray-50 dark:bg-gray-900/60 border border-gray-300 dark:border-gray-600 rounded-xl font-semibold text-gray-900 dark:text-white focus:ring-2 focus:ring-orange-500 outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-gray-600 dark:text-gray-300 mb-1">
                Store Contact Email *
              </label>
              <input
                type="email"
                name="siteEmail"
                value={settings.siteEmail}
                onChange={handleChange}
                className="w-full p-3 bg-gray-50 dark:bg-gray-900/60 border border-gray-300 dark:border-gray-600 rounded-xl font-semibold text-gray-900 dark:text-white focus:ring-2 focus:ring-orange-500 outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-gray-600 dark:text-gray-300 mb-1">
                Phone / WhatsApp Helpline
              </label>
              <input
                type="text"
                name="sitePhone"
                value={settings.sitePhone}
                onChange={handleChange}
                className="w-full p-3 bg-gray-50 dark:bg-gray-900/60 border border-gray-300 dark:border-gray-600 rounded-xl font-semibold text-gray-900 dark:text-white focus:ring-2 focus:ring-orange-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-gray-600 dark:text-gray-300 mb-1">
                Currency
              </label>
              <select
                name="currency"
                value={settings.currency}
                onChange={handleChange}
                className="w-full p-3 bg-gray-50 dark:bg-gray-900/60 border border-gray-300 dark:border-gray-600 rounded-xl font-semibold text-gray-900 dark:text-white focus:ring-2 focus:ring-orange-500 outline-none"
              >
                <option value="INR">INR (₹) — Indian Rupee</option>
                <option value="USD">USD ($) — US Dollar</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold uppercase text-gray-600 dark:text-gray-300 mb-1">
                Physical Store &amp; Warehouse Address
              </label>
              <input
                type="text"
                name="siteAddress"
                value={settings.siteAddress}
                onChange={handleChange}
                className="w-full p-3 bg-gray-50 dark:bg-gray-900/60 border border-gray-300 dark:border-gray-600 rounded-xl font-semibold text-gray-900 dark:text-white focus:ring-2 focus:ring-orange-500 outline-none"
              />
            </div>
          </div>
        </div>

        {/* SECTION 5: Maintenance Mode */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5 pb-2 border-b border-gray-100 dark:border-gray-700">
            <div className="p-2 rounded-xl bg-red-100 dark:bg-red-950/60 text-red-600">
              <ShieldAlert size={20} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                Maintenance Mode &amp; Availability
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Temporarily pause public shopping while keeping the admin panel accessible.
              </p>
            </div>
          </div>

          <label
            className={`flex items-start gap-3.5 cursor-pointer p-4 rounded-2xl border transition-all ${
              settings.maintenanceMode
                ? "bg-amber-50 dark:bg-amber-950/30 border-amber-400"
                : "bg-gray-50 dark:bg-gray-900/60 border-gray-200 dark:border-gray-700 hover:bg-gray-100"
            }`}
          >
            <input
              type="checkbox"
              name="maintenanceMode"
              checked={settings.maintenanceMode}
              onChange={handleChange}
              className="w-5 h-5 mt-0.5 text-orange-500 rounded focus:ring-orange-500 cursor-pointer"
            />
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="font-bold text-gray-900 dark:text-white text-sm">
                  Enable Store Maintenance Mode
                </span>
                <span
                  className={`text-[10px] font-extrabold px-2 py-0.5 rounded uppercase ${
                    settings.maintenanceMode
                      ? "bg-amber-500 text-white"
                      : "bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-300"
                  }`}
                >
                  {settings.maintenanceMode ? "Active" : "Disabled"}
                </span>
              </div>
              <p className="text-xs text-gray-600 dark:text-gray-300 mt-1 leading-relaxed">
                When enabled, visitors see a maintenance notice while admins remain signed in to manage the store safely.
              </p>
            </div>
          </label>
        </div>

        {/* Sticky Action Bar */}
        <div className="sticky bottom-4 z-20 bg-white/95 dark:bg-gray-800/95 backdrop-blur-md border border-gray-200 dark:border-gray-700 rounded-2xl p-4 shadow-lg flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={handleReset}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-3 rounded-xl border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 text-sm font-bold cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset</span>
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-600 hover:to-red-700 text-white px-8 py-3 rounded-xl font-bold shadow-lg shadow-orange-500/20 hover:shadow-orange-500/40 transition-all disabled:opacity-50 cursor-pointer text-sm"
          >
            {saving ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Saving Settings...</span>
              </>
            ) : (
              <>
                <Save className="w-5 h-5" />
                <span>Save Store Settings</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
