"use client";

import { useState, useEffect, useRef, useMemo } from "react";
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
  const [search, setSearch] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  // Keyboard shortcut: Ctrl+K or Cmd+K to focus search
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  // Filter sections/items by search term
  const query = search.toLowerCase().trim();
  const filteredSections = useMemo(() => {
    return navSections
      .map((section) => {
        const accessibleItems = section.items.filter((item) => canAccessRoute(role, item.path));
        if (!query) return { ...section, items: accessibleItems };
        const matchingItems = accessibleItems.filter(
          (item) =>
            item.label.toLowerCase().includes(query) ||
            section.label.toLowerCase().includes(query)
        );
        return { ...section, items: matchingItems };
      })
      .filter((section) => section.items.length > 0);
  }, [query, role]);

  // Find which section contains the active route
  const activeSectionIndex = navSections.findIndex((section) =>
    section.items.some((item) => pathname === item.path || pathname.startsWith(item.path + "/"))
  );

  // Collapsed state: track which sections are open (by label)
  const [openSections, setOpenSections] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    initial.add("Dashboard");
    if (activeSectionIndex >= 0) {
      initial.add(navSections[activeSectionIndex].label);
    }
    return initial;
  });

  // When route changes, auto-open the section containing the new route
  useEffect(() => {
    if (activeSectionIndex >= 0) {
      setOpenSections((prev) => {
        const next = new Set(prev);
        next.add(navSections[activeSectionIndex].label);
        return next;
      });
    }
  }, [activeSectionIndex]);

  const toggleSection = (label: string) => {
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(label)) {
        next.delete(label);
      } else {
        next.add(label);
      }
      return next;
    });
  };

  // When searching, all sections are expanded
  const isSearching = query.length > 0;

  return (
    <aside className={`doc-sidebar ${open ? "open" : ""}`}>
      <div className="sb-logo">
        <BrandLogo maxHeight={32} />
        <div className="leading-tight">
          <p className="text-sm font-semibold text-textMain">LeanAI</p>
          <p className="text-[11px] text-textMuted">Admin Console</p>
        </div>
      </div>

      {/* Search */}
      <div className="px-3 pb-2">
        <div className="relative">
          <svg
            className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-textMuted pointer-events-none"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            ref={searchRef}
            type="text"
            placeholder="Buscar menu..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-8 py-1.5 text-xs rounded-md bg-surface2 border border-border text-textMain placeholder:text-textMuted focus:outline-none focus:border-[var(--lx-gold,#d4a843)] transition-colors"
          />
          {search ? (
            <button
              className="absolute right-2 top-1/2 -translate-y-1/2 text-textMuted hover:text-textMain text-xs"
              onClick={() => { setSearch(""); searchRef.current?.focus(); }}
            >
              ✕
            </button>
          ) : (
            <kbd className="absolute right-2 top-1/2 -translate-y-1/2 text-[9px] text-textMuted border border-border rounded px-1 py-0.5 leading-none">
              ⌘K
            </kbd>
          )}
        </div>
      </div>

      <nav className="pb-5">
        {filteredSections.map((section) => {
          const items = section.items;
          const isOpen = isSearching || openSections.has(section.label);
          const isSingleItem = items.length === 1 && !isSearching;

          // Single-item sections (Dashboard) render directly without accordion
          if (isSingleItem) {
            const item = items[0];
            const active = pathname === item.path;
            return (
              <div key={section.label}>
                <Link
                  href={item.path}
                  onClick={onNavigate}
                  className={`sb-link ${active ? "active" : ""}`}
                  style={{ marginTop: 12 }}
                >
                  <span className="sb-dot bg-current" />
                  {item.label}
                </Link>
              </div>
            );
          }

          return (
            <div key={section.label}>
              <button
                className="sb-section-btn"
                onClick={() => toggleSection(section.label)}
              >
                {section.label}
                {isSearching && (
                  <span className="text-[10px] text-textMuted ml-auto mr-1">{items.length}</span>
                )}
                <i className={`sb-section-chevron ${isOpen ? "open" : ""}`}>&#x25B8;</i>
              </button>
              <div className={`sb-section-items ${isOpen ? "open" : ""}`}>
                <div>
                  {items.map((item) => {
                    const active = pathname === item.path;
                    return (
                      <Link
                        key={item.path}
                        href={item.path}
                        onClick={() => { setSearch(""); onNavigate(); }}
                        className={`sb-link ${active ? "active" : ""}`}
                      >
                        <span className="sb-dot bg-current" />
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}

        {isSearching && filteredSections.length === 0 && (
          <p className="text-xs text-textMuted text-center py-4">Nenhum resultado para &ldquo;{search}&rdquo;</p>
        )}
      </nav>
    </aside>
  );
};
