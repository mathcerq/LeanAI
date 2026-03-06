"use client";

import { useEffect, useState } from "react";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { RoleGuard } from "@/components/layout/RoleGuard";

export const AppShell = ({ children }: { children: React.ReactNode }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSidebarOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="doc-shell">
      <Sidebar open={sidebarOpen} onNavigate={() => setSidebarOpen(false)} />
      <div
        className={`sb-overlay ${sidebarOpen ? "visible" : ""}`}
        id="sb-overlay"
        onClick={() => setSidebarOpen(false)}
      />
      <div className="doc-main">
        <Topbar onMenuClick={() => setSidebarOpen((v) => !v)} />
        <main className="doc-page">
          <RoleGuard>{children}</RoleGuard>
        </main>
      </div>
    </div>
  );
};
