"use client";

import { usePortalStore } from "@/stores/portal-store";
import type { PortalRole } from "@/lib/rbac/roles";

const roles: PortalRole[] = [
  "PRODUCT_MANAGER",
  "MARKETING_MANAGER",
  "FINANCE_ANALYST",
  "REGULATORY_ANALYST",
  "TECH_ARCHITECT",
  "EXECUTIVE_APPROVER",
  "CONTRIBUTOR",
  "VIEWER",
];

export const PortalTopbar = () => {
  const setSidebarOpen = usePortalStore((s) => s.setSidebarOpen);
  const role = usePortalStore((s) => s.role);
  const setRole = usePortalStore((s) => s.setRole);

  return (
    <header className="portal-topbar px-4 md:px-6 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <button className="btn btn-ghost md:hidden" onClick={() => setSidebarOpen(true)}>
          Menu
        </button>
        <h1 className="text-xl font-semibold">Epic Workspace</h1>
      </div>

      <div className="flex items-center gap-3 w-full max-w-3xl justify-end">
        <input className="form-input max-w-md" placeholder="Search initiatives, artifacts, and approvals" />
        <button className="btn btn-ghost">Alerts</button>
        <button className="btn btn-ghost">AI Advisor</button>
        <select className="form-input max-w-[220px]" value={role} onChange={(e) => setRole(e.target.value as PortalRole)}>
          {roles.map((item) => (
            <option key={item} value={item}>
              {item.replaceAll("_", " ")}
            </option>
          ))}
        </select>
      </div>
    </header>
  );
};
