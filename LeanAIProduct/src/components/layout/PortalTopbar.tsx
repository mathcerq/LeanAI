"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { usePortalStore } from "@/stores/portal-store";
import { useAuthStore } from "@/stores/auth-store";

export const PortalTopbar = () => {
  const router = useRouter();
  const setSidebarOpen = usePortalStore((s) => s.setSidebarOpen);
  const role = usePortalStore((s) => s.role);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    const saved = localStorage.getItem("leanai-theme");
    const dark = saved ? saved === "dark" : document.documentElement.classList.contains("dark");
    setIsDark(dark);
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("leanai-theme", next ? "dark" : "light");
  };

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
        <span className="text-sm text-textDim">{role.replaceAll("_", " ")}</span>
        {user && (
          <button
            className="btn btn-ghost text-sm"
            onClick={() => router.push("/profile")}
            title={user.email}
          >
            {user.name}
          </button>
        )}
        <button
          className="btn btn-ghost text-xs"
          onClick={toggleTheme}
          title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
        >
          {isDark ? "Light" : "Dark"}
        </button>
        <button
          className="btn btn-ghost text-red-400 hover:text-red-300"
          onClick={() => { logout(); router.push("/login"); }}
        >
          Logout
        </button>
      </div>
    </header>
  );
};
