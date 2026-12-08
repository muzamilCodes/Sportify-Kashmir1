"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import LoadingSpinner from "./LoadingSpinner";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireAdmin?: boolean;
}

export default function ProtectedRoute({
  children,
  requireAdmin = false,
}: ProtectedRouteProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const checkAuth = () => {
      if (typeof window !== "undefined") {
        const token = localStorage.getItem("token");
        const userData = localStorage.getItem("user");

        if (!token) {
          router.push("/login");
          return;
        }

        // Check if token has expired (30-day validation)
        try {
          const payloadBase64 = token.split(".")[1];
          if (payloadBase64) {
            const decodedPayload = JSON.parse(atob(payloadBase64));
            if (decodedPayload.exp && Date.now() >= decodedPayload.exp * 1000) {
              localStorage.removeItem("token");
              localStorage.removeItem("user");
              window.dispatchEvent(new Event("cartUpdated"));
              router.push("/login");
              return;
            }
          }
        } catch {
          // Ignore parse errors, rely on backend verification
        }

        if (userData) {
          const user = JSON.parse(userData);
          setIsAuthenticated(true);
          setIsAdmin(user.isAdmin);

          if (requireAdmin && !user.isAdmin) {
            router.push("/");
          }
        }
      }
      setIsLoading(false);
    };

    checkAuth();
  }, [router, requireAdmin]);

  if (isLoading) {
    return <LoadingSpinner />;
  }

  if (!isAuthenticated || (requireAdmin && !isAdmin)) {
    return null;
  }

  return <>{children}</>;
}
