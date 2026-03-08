"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { portalNavigation } from "@/components/layout/portal-navigation";
import { canAccessRoute } from "@/lib/rbac/roles";
import { usePortalStore } from "@/stores/portal-store";
import { BrandLogo } from "@/components/BrandLogo";

export const PortalSidebar = () => {
  const pathname = usePathname();
  const router = useRouter();
  const role = usePortalStore((s) => s.role);
  const sidebarOpen = usePortalStore((s) => s.sidebarOpen);
  const setSidebarOpen = usePortalStore((s) => s.setSidebarOpen);
  const setSelectedNav = usePortalStore((s) => s.setSelectedNav);

  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    const saved = localStorage.getItem("leanai-theme");
    const dark = saved ? saved === "dark" : document.documentElement.classList.contains("dark");
    setIsDark(dark);
    document.documentElement.classList.toggle("dark", dark);
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("leanai-theme", next ? "dark" : "light");
  };

  return (
    <aside className={`portal-sidebar ${sidebarOpen ? "open" : ""}`}>
      <Link href="/dashboard" className="flex items-center h-[66px] border-b border-border px-5">
        <BrandLogo maxHeight={32} />
      </Link>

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
        <button className="btn btn-ghost w-full justify-center" onClick={toggleTheme}>
          {isDark ? "Light Mode" : "Dark Mode"}
        </button>
        <button className="btn btn-ghost w-full justify-center" onClick={() => { setSidebarOpen(false); setSelectedNav("/ai-advisor"); router.push("/ai-advisor"); }}>AI Advisor</button>
        <button className="btn btn-primary w-full justify-center" onClick={() => { setSidebarOpen(false); setSelectedNav("/my-initiatives"); router.push("/my-initiatives?create=1"); }}>Create Initiative</button>
      </div>
    </aside>
  );
};
