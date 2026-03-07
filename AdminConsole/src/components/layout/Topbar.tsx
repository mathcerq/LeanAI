"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuthStore } from "@/store/auth-store";

export const Topbar = ({ onMenuClick }: { onMenuClick: () => void }) => {
  const role = useAuthStore((s) => s.role);
  const userName = useAuthStore((s) => s.userName);
  const logout = useAuthStore((s) => s.logout);
  const router = useRouter();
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

  const handleLogout = () => {
    logout();
    router.push("/login");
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
        <Link
          href="/profile"
          className="text-sm text-textMuted hover:text-text transition-colors"
          title="My Profile"
        >
          {userName}
        </Link>
        <button className="topbar-btn" onClick={toggleTheme} title="Toggle theme">
          {isDark ? "Dark" : "Light"}
        </button>
        <button
          className="topbar-btn text-red-400 hover:text-red-300"
          onClick={handleLogout}
          title="Sign out"
        >
          Logout
        </button>
      </div>
    </header>
  );
};
