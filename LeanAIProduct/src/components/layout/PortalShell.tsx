import { PortalSidebar } from "@/components/layout/PortalSidebar";
import { PortalTopbar } from "@/components/layout/PortalTopbar";

export const PortalShell = ({ children }: { children: React.ReactNode }) => {
  return (
    <div className="portal-shell">
      <PortalSidebar />
      <div className="portal-main">
        <PortalTopbar />
        <main className="portal-content">{children}</main>
      </div>
    </div>
  );
};
