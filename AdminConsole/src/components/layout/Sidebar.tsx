"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { navSections } from "@/config/navigation";
import { canAccessRoute } from "@/lib/rbac";
import { useAuthStore } from "@/store/auth-store";
import { BrandLogo } from "@/components/BrandLogo";

interface SidebarProps {
  open: boolean;
  onNavigate: () => void;
}

export const Sidebar = ({ open, onNavigate }: SidebarProps) => {
  const pathname = usePathname();
  const role = useAuthStore((s) => s.role);

  return (
    <aside className={`doc-sidebar ${open ? "open" : ""}`}>
      <div className="sb-logo">
        <BrandLogo maxHeight={32} />
        <div className="leading-tight">
          <p className="text-sm font-semibold text-textMain">LeanAI</p>
          <p className="text-[11px] text-textMuted">Admin Console</p>
        </div>
      </div>

      <nav className="pb-5">
        {navSections.map((section) => {
          const items = section.items.filter((item) => canAccessRoute(role, item.path));
          if (items.length === 0) return null;

          return (
            <div key={section.label}>
              <p className="sb-section">{section.label}</p>
              <div>
                {items.map((item) => {
                  const active = pathname === item.path;
                  return (
                    <Link
                      key={item.path}
                      href={item.path}
                      onClick={onNavigate}
                      className={`sb-link ${active ? "active" : ""}`}
                    >
                      <span className="sb-dot bg-current" />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>
    </aside>
  );
};
