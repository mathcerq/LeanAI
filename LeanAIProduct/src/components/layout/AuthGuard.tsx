"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore, mapToPortalRole } from "@/stores/auth-store";
import { usePortalStore } from "@/stores/portal-store";

export const AuthGuard = ({ children }: { children: React.ReactNode }) => {
  const router = useRouter();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const user = useAuthStore((s) => s.user);
  const setRole = usePortalStore((s) => s.setRole);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    setChecked(true);
    if (!isAuthenticated) {
      router.replace("/login");
    }
  }, [isAuthenticated, router]);

  // Sync auth role → portal store role
  useEffect(() => {
    if (user) {
      setRole(mapToPortalRole(user.roles));
    }
  }, [user, setRole]);

  if (!checked || !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-sm text-textMuted">Loading...</p>
      </div>
    );
  }

  return <>{children}</>;
};
