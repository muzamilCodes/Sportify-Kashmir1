"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { getApiUrl } from "@/lib/api";

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: "outline" | "filled_blue" | "filled_black";
              size?: "large" | "medium" | "small";
              text?: "signin_with" | "signup_with" | "continue_with" | "signin";
              shape?: "rectangular" | "pill" | "circle" | "square";
              width?: number | string;
              logo_alignment?: "left" | "center";
            }
          ) => void;
        };
      };
    };
  }
}

interface GoogleSignInButtonProps {
  mode?: "signin" | "signup";
}

function GoogleLogoSvg() {
  return (
    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

const GSI_SCRIPT_ID = "google-identity-services-script";

/**
 * Official Google Identity Services button that verifies the signed Google ID token
 * on the backend (`POST /user/google-auth`).
 */
export default function GoogleSignInButton({ mode = "signin" }: GoogleSignInButtonProps) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(false);
  const [sdkReady, setSdkReady] = useState(false);

  const clientId = (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "").trim();

  const handleCredentialResponse = async (response: { credential?: string }) => {
    if (!response?.credential) {
      toast.error("Google Sign-In did not return a credential token.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${getApiUrl()}/user/google-auth`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential: response.credential }),
      });
      const result = await res.json();

      if (res.ok && result.success && result.token) {
        localStorage.setItem("token", result.token);
        localStorage.setItem("user", JSON.stringify(result.user));
        // Dispatch a single authUpdated event; CartCountProvider and NotificationCenter
        // already listen to it (dispatching cartUpdated too fired duplicate getCart calls).
        window.dispatchEvent(
          new CustomEvent("authUpdated", {
            detail: { isNewUser: Boolean(result.isNewUser) },
          })
        );
        toast.success(result.message || "Signed in with Google!");
        if (result.user?.isAdmin) {
          router.push("/admin");
        } else {
          router.push("/");
        }
      } else {
        toast.error(result.message || "Google Sign-In failed");
      }
    } catch {
      toast.error("Network error while signing in with Google");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!clientId) return;

    const initButton = () => {
      const googleId = window.google?.accounts?.id;
      if (!googleId || !containerRef.current) return;

      googleId.initialize({
        client_id: clientId,
        callback: handleCredentialResponse,
        auto_select: false,
        cancel_on_tap_outside: true,
      });

      containerRef.current.innerHTML = "";
      googleId.renderButton(containerRef.current, {
        theme: "outline",
        size: "large",
        text: mode === "signup" ? "signup_with" : "continue_with",
        shape: "pill",
        width: 340,
        logo_alignment: "center",
      });
      setSdkReady(true);
    };

    if (window.google?.accounts?.id) {
      initButton();
      return;
    }

    let script = document.getElementById(GSI_SCRIPT_ID) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement("script");
      script.id = GSI_SCRIPT_ID;
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    script.addEventListener("load", initButton);
    return () => {
      script?.removeEventListener("load", initButton);
    };
  }, [clientId, mode]);

  if (!clientId) {
    return (
      <button
        type="button"
        onClick={() =>
          toast(
            "Google Sign-In setup needed: add NEXT_PUBLIC_GOOGLE_CLIENT_ID & GOOGLE_CLIENT_ID to your environment.",
            { icon: "🔐" }
          )
        }
        className="w-full flex items-center justify-center gap-3 py-2.5 px-4 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-800 dark:text-gray-100 text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
      >
        <GoogleLogoSvg />
        <span>{mode === "signup" ? "Sign up with Google" : "Continue with Google"}</span>
      </button>
    );
  }

  return (
    <div className="w-full flex flex-col items-center gap-2">
      {loading && (
        <div className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-orange-50 dark:bg-orange-950/30 text-orange-700 dark:text-orange-300 text-xs font-bold">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Verifying Google account...</span>
        </div>
      )}
      <div
        ref={containerRef}
        className={`w-full flex justify-center min-h-[42px] ${loading ? "hidden" : ""}`}
      />
      {!sdkReady && !loading && (
        <div className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-gray-200 dark:border-gray-700 text-xs text-gray-500">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          <span>Loading Google Sign-In...</span>
        </div>
      )}
    </div>
  );
}
