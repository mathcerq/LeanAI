"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, ApiError } from "@/lib/api/client";
import { useAuthStore } from "@/store/auth-store";
import type { LoginResponse } from "@/types/auth";
import { BrandLogo } from "@/components/BrandLogo";
import { leanAiApi } from "@/lib/api/leanai";

export default function LoginPage() {
  const router = useRouter();
  const login = useAuthStore((s) => s.login);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [appName, setAppName] = useState("LeanAI");

  useEffect(() => {
    leanAiApi.getBranding().then((b) => {
      if (b.app_name) setAppName(b.app_name);
    }).catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const data = await apiFetch<LoginResponse>("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      login(data.token, data.user);
      router.push("/dashboard");
    } catch (err) {
      if (err instanceof ApiError) {
        const msg = (err.payload as any)?.message ?? "Login failed";
        setError(msg);
      } else {
        setError("Connection error. Check if the API is running.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg">
      <div className="w-full max-w-md">
        <div className="section-card p-8">
          <div className="text-center mb-8 flex flex-col items-center gap-3">
            <BrandLogo maxHeight={48} />
            <h1 className="text-3xl font-semibold text-text">{appName}</h1>
            <p className="text-textMuted">Admin Console</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-sm text-red-400">
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-textMuted mb-1.5">Email</label>
              <input
                type="email"
                className="form-input w-full"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@leanai.local"
                required
                autoFocus
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-textMuted mb-1.5">Password</label>
              <input
                type="password"
                className="form-input w-full"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary w-full py-3"
              disabled={loading}
            >
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
