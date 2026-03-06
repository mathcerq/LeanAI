"use client";

import { canAccessRoute } from "@/lib/rbac/roles";
import { usePortalStore } from "@/stores/portal-store";

export const RoleGuard = ({ path, children }: { path: string; children: React.ReactNode }) => {
  const role = usePortalStore((s) => s.role);

  if (!canAccessRoute(role, path)) {
    return (
      <section className="section-card p-8 text-center">
        <h2 className="text-2xl font-semibold">Access denied</h2>
        <p className="text-textMuted mt-3">Your role does not have permission to access this route.</p>
      </section>
    );
  }

  return <>{children}</>;
};
