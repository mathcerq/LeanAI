"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { RoleGuard } from "@/components/layout/RoleGuard";
import { useAuthStore } from "@/store/auth-store";

export const AppShell = ({ children }: { children: React.ReactNode }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const router = useRouter();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  useEffect(() => {
    if (!isAuthenticated) {
      router.replace("/login");
    }
  }, [isAuthenticated, router]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSidebarOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (!isAuthenticated) return null;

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
