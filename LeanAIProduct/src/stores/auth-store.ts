"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { PortalRole } from "@/lib/rbac/roles";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  roles: string[];
}

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  isAuthenticated: boolean;
  login: (token: string, user: AuthUser) => void;
  logout: () => void;
  updateUser: (partial: Partial<AuthUser>) => void;
  /** First role mapped to PortalRole, or fallback */
  portalRole: () => PortalRole;
}

const PORTAL_ROLE_MAP: Record<string, PortalRole> = {
  SUPER_ADMIN: "PRODUCT_MANAGER",
  ADMIN: "PRODUCT_MANAGER",
  PRODUCT_MANAGER: "PRODUCT_MANAGER",
  MARKETING_MANAGER: "MARKETING_MANAGER",
  FINANCE_ANALYST: "FINANCE_ANALYST",
  REGULATORY_ANALYST: "REGULATORY_ANALYST",
  TECH_ARCHITECT: "TECH_ARCHITECT",
  EXECUTIVE_APPROVER: "EXECUTIVE_APPROVER",
  GOVERNANCE_MANAGER: "EXECUTIVE_APPROVER",
  AI_MANAGER: "TECH_ARCHITECT",
  KNOWLEDGE_MANAGER: "CONTRIBUTOR",
  CONTRIBUTOR: "CONTRIBUTOR",
  VIEWER: "VIEWER",
};

export const mapToPortalRole = (roles: string[]): PortalRole => {
  for (const r of roles) {
    const mapped = PORTAL_ROLE_MAP[r];
    if (mapped) return mapped;
  }
  return "VIEWER";
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      isAuthenticated: false,

      login: (token, user) =>
        set({ token, user, isAuthenticated: true }),

      logout: () =>
        set({ token: null, user: null, isAuthenticated: false }),

      updateUser: (partial) => {
        const current = get().user;
        if (!current) return;
        set({ user: { ...current, ...partial } });
      },

      portalRole: () => {
        const user = get().user;
        if (!user) return "VIEWER";
        return mapToPortalRole(user.roles);
      },
    }),
    { name: "leanai-portal-auth" },
  ),
);
