"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { portalNavigation } from "@/components/layout/portal-navigation";
import { canAccessRoute } from "@/lib/rbac/roles";
import { usePortalStore } from "@/stores/portal-store";
import { useAuthStore } from "@/stores/auth-store";
import { BrandLogo } from "@/components/BrandLogo";

/* ── Inline SVG icons (18×18) ─────────────────────── */
const icons: Record<string, React.ReactNode> = {
  dashboard: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" />
    </svg>
  ),
  initiatives: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2L2 7l10 5 10-5-10-5Z" /><path d="m2 17 10 5 10-5" /><path d="m2 12 10 5 10-5" />
    </svg>
  ),
  board: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 3v18" /><path d="M15 3v18" />
    </svg>
  ),
  analytics: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 3v18h18" /><path d="m7 16 4-8 4 5 5-6" />
    </svg>
  ),
  ai: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2a4 4 0 0 1 4 4v1a3 3 0 0 1 3 3v1a2 2 0 0 1 0 4v1a3 3 0 0 1-3 3v1a4 4 0 0 1-8 0v-1a3 3 0 0 1-3-3v-1a2 2 0 0 1 0-4v-1a3 3 0 0 1 3-3V6a4 4 0 0 1 4-4Z" />
      <circle cx="9" cy="12" r="1" /><circle cx="15" cy="12" r="1" />
    </svg>
  ),
  profile: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="8" r="4" /><path d="M20 21a8 8 0 1 0-16 0" />
    </svg>
  ),
  logout: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  ),
  collapse: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 3v18" /><path d="m14 9-3 3 3 3" />
    </svg>
  ),
  expand: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 3v18" /><path d="m13 15 3-3-3-3" />
    </svg>
  ),
};

export const PortalSidebar = () => {
  const pathname = usePathname();
  const router = useRouter();
  const role = usePortalStore((s) => s.role);
  const sidebarOpen = usePortalStore((s) => s.sidebarOpen);
  const setSidebarOpen = usePortalStore((s) => s.setSidebarOpen);
  const collapsed = usePortalStore((s) => s.sidebarCollapsed);
  const setCollapsed = usePortalStore((s) => s.setSidebarCollapsed);
  const setSelectedNav = usePortalStore((s) => s.setSelectedNav);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  return (
    <aside
      className={`portal-sidebar ${sidebarOpen ? "open" : ""} ${collapsed ? "collapsed" : ""}`}
      style={{ width: collapsed ? 64 : undefined }}
    >
      {/* Logo */}
      <Link href="/dashboard" className="flex items-center h-[66px] border-b border-border px-3 overflow-hidden">
        {collapsed ? (
          <div className="w-full flex items-center justify-center">
            <BrandLogo maxHeight={28} />
          </div>
        ) : (
          <div className="px-2">
            <BrandLogo maxHeight={32} />
          </div>
        )}
      </Link>

      {/* Navigation */}
      <nav className="p-2 space-y-1 flex-1">
        {portalNavigation
          .filter((item) => canAccessRoute(role, item.path))
          .map((item) => {
            const active = pathname === item.path || pathname.startsWith(item.path + "/");
            return (
              <Link
                key={item.path}
                href={item.path}
                onClick={() => { setSidebarOpen(false); setSelectedNav(item.path); }}
                title={collapsed ? item.label : undefined}
                className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-sm border transition ${
                  active
                    ? "border-[var(--lx-gold-border)] bg-[var(--lx-gold-dim)] text-[var(--lx-gold)]"
                    : "border-transparent text-textDim hover:text-textMain hover:bg-surface2"
                } ${collapsed ? "justify-center px-0" : ""}`}
              >
                <span className="shrink-0">{icons[item.icon] ?? icons.dashboard}</span>
                {!collapsed && <span>{item.label}</span>}
              </Link>
            );
          })}
      </nav>

      {/* Footer */}
      <div className={`p-3 border-t border-border space-y-2 ${collapsed ? "px-2" : ""}`}>
        {/* User info — only when expanded */}
        {user && !collapsed && (
          <div className="px-2 pb-2 border-b border-border mb-2">
            <div className="text-sm font-medium truncate">{user.name}</div>
            <div className="text-xs text-textMuted truncate">{user.email}</div>
          </div>
        )}

        {/* Profile */}
        <Link
          href="/profile"
          onClick={() => setSidebarOpen(false)}
          title={collapsed ? "Profile & Settings" : undefined}
          className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm transition ${
            pathname === "/profile" ? "text-[var(--lx-gold)]" : "text-textDim hover:text-textMain hover:bg-surface2"
          } ${collapsed ? "justify-center px-0" : ""}`}
        >
          <span className="shrink-0">{icons.profile}</span>
          {!collapsed && <span>Profile & Settings</span>}
        </Link>

        {/* Logout */}
        <button
          onClick={() => { logout(); router.push("/login"); }}
          title={collapsed ? "Logout" : undefined}
          className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm text-red-400 hover:text-red-300 hover:bg-surface2 transition w-full ${collapsed ? "justify-center px-0" : ""}`}
        >
          <span className="shrink-0">{icons.logout}</span>
          {!collapsed && <span>Logout</span>}
        </button>

        {/* Collapse toggle */}
        <button
          onClick={() => setCollapsed(!collapsed)}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm text-textMuted hover:text-textMain hover:bg-surface2 transition w-full ${collapsed ? "justify-center px-0" : ""}`}
        >
          <span className="shrink-0">{collapsed ? icons.expand : icons.collapse}</span>
          {!collapsed && <span>Collapse</span>}
        </button>
      </div>
    </aside>
  );
};
