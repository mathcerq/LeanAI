"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AuthUser, Role } from "@/types/auth";

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  role: Role;
  userName: string;
  isAuthenticated: boolean;
  login: (token: string, user: AuthUser) => void;
  logout: () => void;
  setRole: (role: Role) => void;
  updateUser: (user: Partial<AuthUser>) => void;
}

const defaultRole = (process.env.NEXT_PUBLIC_DEFAULT_ROLE as Role | undefined) ?? "ADMIN";

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      role: defaultRole,
      userName: "Admin User",
      isAuthenticated: false,

      login: (token, user) =>
        set({
          token,
          user,
          role: (user.roles[0] as Role) ?? defaultRole,
          userName: user.name,
          isAuthenticated: true,
        }),

      logout: () =>
        set({
          token: null,
          user: null,
          role: defaultRole,
          userName: "Admin User",
          isAuthenticated: false,
        }),

      setRole: (role) => set({ role }),

      updateUser: (partial) => {
        const current = get().user;
        if (!current) return;
        const updated = { ...current, ...partial };
        set({
          user: updated,
          userName: updated.name,
          role: (updated.roles[0] as Role) ?? get().role,
        });
      },
    }),
    { name: "leanai-admin-auth" },
  ),
);
