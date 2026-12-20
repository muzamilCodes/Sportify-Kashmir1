"use client";

import { useEffect, useRef, useState } from "react";
import {
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Phone,
  Shield,
  ShieldCheck,
  User,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import ProfileAvatar from "@/components/shared/ProfileAvatar";
import { getApiUrl } from "@/lib/api";
import { isStrongPassword, PASSWORD_POLICY_MESSAGE } from "@/lib/passwordPolicy";
import PasswordRulesChecklist from "@/components/auth/PasswordRulesChecklist";

interface AdminUser {
  _id: string;
  username: string;
  email: string;
  mobile?: string;
  profilePic?: string;
  isAdmin: boolean;
  createdAt: string;
}

export default function AdminProfilePage() {
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [form, setForm] = useState({
    username: "",
    email: "",
    mobile: "",
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [selectedPic, setSelectedPic] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const API_URL = getApiUrl();

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    void fetchAdminProfile();
  }, []);

  const fetchAdminProfile = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      if (!token) {
        router.push("/login");
        return;
      }

      const res = await fetch(`${API_URL}/user/verify/admin`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await res.json();

      if (res.ok && result.success && result.payload) {
        setAdmin(result.payload);
        setForm({
          username: result.payload.username || "",
          email: result.payload.email || "",
          mobile: result.payload.mobile || "",
          currentPassword: "",
          newPassword: "",
          confirmPassword: "",
        });
      } else if (res.status === 401) {
        router.push("/login");
      } else {
        router.push("/");
      }
    } catch (error) {
      console.error("Error loading admin profile:", error);
      toast.error("Failed to load admin profile");
    } finally {
      setLoading(false);
    }
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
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

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const nextPreview = URL.createObjectURL(file);
    setSelectedPic(file);
    setPreviewUrl(nextPreview);

    const token = localStorage.getItem("token");
    if (!token) return;

    setUploadingPhoto(true);
    const toastId = toast.loading("Uploading admin photo...");

    try {
      const formData = new FormData();
      formData.append("username", form.username || admin?.username || "Admin");
      formData.append("email", admin?.email || form.email || "");
      if (form.mobile || admin?.mobile) {
        formData.append("mobile", form.mobile || admin?.mobile || "");
      }
      formData.append("profilePic", file);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 35000);
      const response = await fetch(`${API_URL}/user/edit/user`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const result = await response.json();
      if (response.ok && result.success) {
        const updated = result.payload || {
          ...admin,
          profilePic: result.profilePic || result.data?.profilePic,
        };
        setAdmin(updated);
        localStorage.setItem("user", JSON.stringify(updated));
        window.dispatchEvent(new Event("authUpdated"));
        window.dispatchEvent(new Event("userUpdated"));
        setSelectedPic(null);
        setPreviewUrl(null);
        toast.success("Admin photo updated successfully!", { id: toastId });
      } else {
        setPreviewUrl(null);
        toast.error(result.message || "Failed to upload photo", { id: toastId });
      }
    } catch {
      setPreviewUrl(null);
      toast.error("Upload timed out or server is waking up. Please try again.", { id: toastId });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const emailChanged =
    Boolean(admin?.email) &&
    form.email.trim().toLowerCase() !== String(admin?.email || "").toLowerCase();
  const passwordChanging = form.newPassword.trim().length > 0;
  const requiresCurrentPassword = emailChanged || passwordChanging;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.username.trim()) {
      toast.error("Username cannot be empty");
      return;
    }
    if (!form.email.trim() || !form.email.includes("@")) {
      toast.error("Please enter a valid email");
      return;
    }
    if (form.mobile.trim()) {
      const digits = form.mobile.replace(/\D/g, "");
      if (digits.length < 10) {
        toast.error("Please enter a valid 10-digit mobile number");
        return;
      }
    }
    if (requiresCurrentPassword && !form.currentPassword.trim()) {
      toast.error("Enter your current password to change admin email or password");
      return;
    }
    if (passwordChanging) {
      if (!isStrongPassword(form.newPassword)) {
        toast.error(PASSWORD_POLICY_MESSAGE);
        return;
      }
      if (form.newPassword !== form.confirmPassword) {
        toast.error("New passwords do not match");
        return;
      }
    }

    setSaving(true);
    const toastId = toast.loading("Saving admin profile...");

    try {
      const token = localStorage.getItem("token");
      const formData = new FormData();
      formData.append("username", form.username.trim());
      formData.append("email", form.email.trim().toLowerCase());
      if (form.mobile.trim()) formData.append("mobile", form.mobile.trim());
      if (requiresCurrentPassword) {
        formData.append("currentPassword", form.currentPassword);
      }
      if (passwordChanging) {
        formData.append("newPassword", form.newPassword);
      }
      if (selectedPic) {
        formData.append("profilePic", selectedPic);
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 35000);
      const response = await fetch(`${API_URL}/user/edit/user`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const result = await response.json();
      if (response.ok && result.success) {
        const updated = result.payload || {
          ...admin,
          username: form.username.trim(),
          email: form.email.trim().toLowerCase(),
          mobile: form.mobile.trim(),
          profilePic: result.profilePic || admin?.profilePic,
        };
        setAdmin(updated);
        localStorage.setItem("user", JSON.stringify(updated));
        window.dispatchEvent(new Event("authUpdated"));
        window.dispatchEvent(new Event("userUpdated"));
        toast.success(
          requiresCurrentPassword
            ? "Admin profile updated securely! Security alert emailed."
            : "Admin profile updated successfully!",
          { id: toastId }
        );
        setForm((prev) => ({
          ...prev,
          currentPassword: "",
          newPassword: "",
          confirmPassword: "",
        }));
        setSelectedPic(null);
        setPreviewUrl(null);
      } else {
        toast.error(result.message || "Failed to update profile", { id: toastId });
      }
    } catch {
      toast.error("Server unreachable — network error while saving profile", { id: toastId });
    } finally {
      setSaving(false);
    }
  };

  const handleSafeLogout = async () => {
    try {
      await fetch(`${API_URL}/user/logout`, { method: "POST" });
    } catch {
      // proceed with client logout
    }
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.dispatchEvent(new Event("authUpdated"));
    toast.success("Logged out safely");
    router.push("/login");
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <Loader2 className="w-10 h-10 animate-spin text-orange-500 mb-3" />
        <p className="text-gray-500 font-medium">Loading admin profile...</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-200 dark:border-gray-700">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight flex items-center gap-2 flex-wrap">
            <span>Admin Profile &amp; Security</span>
            <span className="text-[11px] bg-gradient-to-r from-orange-500 to-red-500 text-white px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider">
              Protected Admin
            </span>
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1">
            Manage your administrator avatar, credentials, and account safety protections.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/"
            target="_blank"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 rounded-xl text-xs font-bold transition"
          >
            <span>Public Store</span>
            <ExternalLink size={13} />
          </Link>
          <button
            type="button"
            onClick={handleSafeLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-red-50 dark:bg-red-950/40 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 dark:border-red-800 rounded-xl text-xs font-bold transition cursor-pointer"
          >
            <LogOut size={13} />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Admin Hero Card */}
      <div className="bg-white dark:bg-gray-800 rounded-3xl p-6 sm:p-8 border border-gray-200 dark:border-gray-700 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-orange-500/10 via-red-500/5 to-transparent rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 relative z-10">
          <div className="relative group shrink-0">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-gradient-to-br from-gray-800 to-gray-900 border-4 border-orange-500 shadow-xl overflow-hidden flex items-center justify-center">
              {uploadingPhoto ? (
                <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
              ) : (
                <ProfileAvatar
                  src={previewUrl || admin?.profilePic}
                  alt={admin?.username || "Admin"}
                  apiUrl={API_URL}
                  className="w-full h-full object-cover"
                  fallback={<User className="w-12 h-12 text-gray-400" />}
                />
              )}
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingPhoto}
              title="Change admin photo"
              className="absolute -bottom-1 -right-1 bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white p-2.5 rounded-full shadow-lg border-2 border-white dark:border-gray-800 cursor-pointer transition hover:scale-105"
            >
              <Camera size={15} />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoSelect}
              className="hidden"
            />
          </div>

          <div className="flex-1 text-center sm:text-left space-y-2">
            <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
              <h2 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white">
                {admin?.username || "Administrator"}
              </h2>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 px-2.5 py-0.5 rounded-full">
                <ShieldCheck size={12} />
                <span>Verified &amp; Safe</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
              <span className="flex items-center gap-1.5">
                <Mail size={13} className="text-orange-500" />
                <span>{admin?.email}</span>
              </span>
              {admin?.mobile && (
                <span className="flex items-center gap-1.5">
                  <Phone size={13} className="text-orange-500" />
                  <span>{admin.mobile}</span>
                </span>
              )}
              {admin?.createdAt && (
                <span className="flex items-center gap-1.5">
                  <Calendar size={13} className="text-orange-500" />
                  <span>Admin since {new Date(admin.createdAt).toLocaleDateString("en-IN")}</span>
                </span>
              )}
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingPhoto}
                className="px-4 py-1.5 bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 border border-orange-200 dark:border-orange-800 rounded-xl text-xs font-bold hover:bg-orange-100 transition inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Camera size={13} />
                <span>{uploadingPhoto ? "Uploading..." : "Upload New Profile Photo"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Admin Safety & Protection Status */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          {
            title: "Account Protected",
            desc: "Admin account cannot be deleted or deactivated.",
            icon: Shield,
          },
          {
            title: "Password Verification",
            desc: "Current password required to change email or password.",
            icon: Lock,
          },
          {
            title: "Security Email Alerts",
            desc: "Alerts sent to your previous email on credential edits.",
            icon: CheckCircle2,
          },
        ].map((item) => (
          <div
            key={item.title}
            className="bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/50 rounded-2xl p-4 flex items-start gap-3"
          >
            <div className="p-2 rounded-xl bg-emerald-600 text-white shrink-0">
              <item.icon className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-extrabold text-emerald-900 dark:text-emerald-200">
                {item.title}
              </p>
              <p className="text-[11px] text-emerald-700 dark:text-emerald-300/80 mt-0.5 leading-snug">
                {item.desc}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Edit Admin Profile Form */}
      <form onSubmit={handleSaveProfile} className="space-y-6">
        <div className="bg-white dark:bg-gray-800 rounded-3xl p-6 sm:p-8 border border-gray-200 dark:border-gray-700 shadow-sm space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-gray-100 dark:border-gray-700">
            <User className="w-5 h-5 text-orange-500" />
            <h3 className="text-lg font-bold text-gray-900 dark:text-white">
              Administrator Information
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-bold uppercase text-gray-600 dark:text-gray-300 mb-1">
                Admin Username / Full Name *
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="text"
                  required
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  placeholder="e.g. War Muzamil"
                  className="w-full pl-10 pr-4 py-2.5 bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-600 rounded-xl text-sm font-semibold text-gray-900 dark:text-white focus:ring-2 focus:ring-orange-500 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-gray-600 dark:text-gray-300 mb-1">
                Official Admin Email Address *
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="e.g. admin@sportify.in"
                  className="w-full pl-10 pr-4 py-2.5 bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-600 rounded-xl text-sm font-semibold text-gray-900 dark:text-white focus:ring-2 focus:ring-orange-500 outline-none"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-bold uppercase text-gray-600 dark:text-gray-300 mb-1">
                Admin Mobile / Phone Number
              </label>
              <div className="relative">
                <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="tel"
                  value={form.mobile}
                  onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                  placeholder="e.g. 9682645127"
                  className="w-full pl-10 pr-4 py-2.5 bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-600 rounded-xl text-sm font-semibold text-gray-900 dark:text-white focus:ring-2 focus:ring-orange-500 outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Security & Password Change */}
        <div className="bg-white dark:bg-gray-800 rounded-3xl p-6 sm:p-8 border border-gray-200 dark:border-gray-700 shadow-sm space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-700">
            <div className="flex items-center gap-2">
              <Lock className="w-5 h-5 text-orange-500" />
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                Security &amp; Password
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="text-xs text-orange-600 dark:text-orange-400 font-semibold flex items-center gap-1 cursor-pointer"
            >
              {showPassword ? <EyeOff size={13} /> : <Eye size={13} />}
              <span>{showPassword ? "Hide" : "Show"}</span>
            </button>
          </div>

          <div
            className={`rounded-2xl p-4 border ${
              requiresCurrentPassword
                ? "bg-amber-50 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800"
                : "bg-gray-50 dark:bg-gray-900/60 border-gray-200 dark:border-gray-700"
            }`}
          >
            <label className="block text-xs font-bold uppercase text-gray-700 dark:text-gray-300 mb-1">
              Current Password {requiresCurrentPassword ? "* (Required for Email / Password Change)" : "(Optional)"}
            </label>
            <input
              type={showPassword ? "text" : "password"}
              value={form.currentPassword}
              onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
              placeholder="Enter current password to verify identity"
              className="w-full p-2.5 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-orange-500 outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-gray-600 dark:text-gray-300 mb-1">
                New Password (8+ chars, A–Z, a–z, 0–9, @)
              </label>
              <input
                type={showPassword ? "text" : "password"}
                value={form.newPassword}
                onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
                placeholder="Leave blank to keep current password"
                className="w-full p-2.5 bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-orange-500 outline-none"
              />
              {passwordChanging && <PasswordRulesChecklist password={form.newPassword} />}
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-gray-600 dark:text-gray-300 mb-1">
                Confirm New Password
              </label>
              <input
                type={showPassword ? "text" : "password"}
                value={form.confirmPassword}
                onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                placeholder="Re-enter new password"
                className="w-full p-2.5 bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-orange-500 outline-none"
              />
              {form.confirmPassword && (
                <p
                  className={`mt-1.5 text-[11px] font-bold ${
                    form.newPassword === form.confirmPassword ? "text-emerald-600" : "text-rose-600"
                  }`}
                >
                  {form.newPassword === form.confirmPassword
                    ? "Passwords match"
                    : "Passwords do not match"}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Submit */}
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-600 hover:to-red-700 text-white px-8 py-3.5 rounded-xl font-bold shadow-lg shadow-orange-500/20 hover:shadow-orange-500/40 transition-all disabled:opacity-50 cursor-pointer text-sm"
          >
            {saving ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Saving Profile...</span>
              </>
            ) : (
              <>
                <Check className="w-5 h-5" />
                <span>Save Admin Profile</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
