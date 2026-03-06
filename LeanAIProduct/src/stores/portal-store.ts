"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { PortalRole } from "@/lib/rbac/roles";

interface PortalStoreState {
  role: PortalRole;
  sidebarOpen: boolean;
  selectedNav: string;
  featureFlags: {
    aiAdvisorEnabled: boolean;
    analyticsEnabled: boolean;
  };
  setRole: (role: PortalRole) => void;
  setSidebarOpen: (open: boolean) => void;
  setSelectedNav: (path: string) => void;
}

const defaultRole = (process.env.NEXT_PUBLIC_DEFAULT_ROLE as PortalRole | undefined) ?? "PRODUCT_MANAGER";

export const usePortalStore = create<PortalStoreState>()(
  persist(
    (set) => ({
      role: defaultRole,
      sidebarOpen: false,
      selectedNav: "/dashboard",
      featureFlags: {
        aiAdvisorEnabled: true,
        analyticsEnabled: true,
      },
      setRole: (role) => set({ role }),
      setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
      setSelectedNav: (selectedNav) => set({ selectedNav }),
    }),
    { name: "leanai-portal-store" },
  ),
);
