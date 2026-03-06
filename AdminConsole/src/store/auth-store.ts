"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Role } from "@/types/auth";

interface AuthState {
  role: Role;
  userName: string;
  setRole: (role: Role) => void;
}

const defaultRole = (process.env.NEXT_PUBLIC_DEFAULT_ROLE as Role | undefined) ?? "ADMIN";

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      role: defaultRole,
      userName: "Admin User",
      setRole: (role) => set({ role }),
    }),
    { name: "leanai-admin-auth" },
  ),
);
