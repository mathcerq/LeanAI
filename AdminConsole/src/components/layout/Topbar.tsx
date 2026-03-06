"use client";

import { useEffect, useState } from "react";
import type { Role } from "@/types/auth";
import { useAuthStore } from "@/store/auth-store";

const roles: Role[] = [
  "SUPER_ADMIN",
  "ADMIN",
  "GOVERNANCE_MANAGER",
  "AI_MANAGER",
  "KNOWLEDGE_MANAGER",
  "VIEWER",
];

export const Topbar = ({ onMenuClick }: { onMenuClick: () => void }) => {
  const role = useAuthStore((s) => s.role);
  const setRole = useAuthStore((s) => s.setRole);
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    const t = localStorage.getItem("lx_ds_theme");
    const dark = t !== "light";
    setIsDark(dark);
    document.documentElement.classList.toggle("dark", dark);
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("lx_ds_theme", next ? "dark" : "light");
  };

  return (
    <header className="doc-topbar">
      <div className="flex items-center gap-3">
        <button className="mob-btn" onClick={onMenuClick} title="Menu">
          ☰
        </button>
        <span className="badge">{role}</span>
      </div>

      <div className="flex items-center gap-3">
        <select
          value={role}
          onChange={(event) => setRole(event.target.value as Role)}
          className="bg-surface border border-border rounded-md text-sm px-3 py-2"
        >
          {roles.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <button className="topbar-btn" onClick={toggleTheme} title="Toggle theme">
          {isDark ? "Dark" : "Light"}
        </button>
      </div>
    </header>
  );
};
