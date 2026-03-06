"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { portalNavigation } from "@/components/layout/portal-navigation";
import { canAccessRoute } from "@/lib/rbac/roles";
import { usePortalStore } from "@/stores/portal-store";

export const PortalSidebar = () => {
  const pathname = usePathname();
  const role = usePortalStore((s) => s.role);
  const sidebarOpen = usePortalStore((s) => s.sidebarOpen);
  const setSidebarOpen = usePortalStore((s) => s.setSidebarOpen);
  const setSelectedNav = usePortalStore((s) => s.setSelectedNav);

  return (
    <aside className={`portal-sidebar ${sidebarOpen ? "open" : ""}`}>
      <div className="h-[66px] border-b border-border px-5 flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold">LeanAI Product</p>
          <p className="text-xs text-textMuted">User Portal</p>
        </div>
        <span className="badge badge-gold">{role.replaceAll("_", " ")}</span>
      </div>

      <nav className="p-3 space-y-2">
        {portalNavigation
          .filter((item) => canAccessRoute(role, item.path))
          .map((item) => {
            const active = pathname === item.path || pathname.startsWith(item.path + "/");
            return (
              <Link
                key={item.path}
                href={item.path}
                onClick={() => {
                  setSidebarOpen(false);
                  setSelectedNav(item.path);
                }}
                className={`flex items-center rounded-md px-3 py-2 text-sm border transition ${
                  active
                    ? "border-[var(--lx-gold-border)] bg-[var(--lx-gold-dim)] text-[var(--lx-gold)]"
                    : "border-transparent text-textDim hover:text-textMain hover:bg-surface2"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
      </nav>

      <div className="mt-auto p-4 border-t border-border space-y-2">
        <button className="btn btn-ghost w-full justify-center">AI Advisor</button>
        <button className="btn btn-primary w-full justify-center">Create Initiative</button>
      </div>
    </aside>
  );
};
