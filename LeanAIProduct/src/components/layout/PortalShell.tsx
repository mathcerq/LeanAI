"use client";

import { PortalSidebar } from "@/components/layout/PortalSidebar";
import { PortalTopbar } from "@/components/layout/PortalTopbar";
import { usePortalStore } from "@/stores/portal-store";

export const PortalShell = ({ children }: { children: React.ReactNode }) => {
  const collapsed = usePortalStore((s) => s.sidebarCollapsed);

  return (
    <div className="portal-shell">
      <PortalSidebar />
      <div className="portal-main" style={{ marginLeft: collapsed ? 64 : undefined }}>
        <PortalTopbar />
        <main className="portal-content">{children}</main>
      </div>
    </div>
  );
};
