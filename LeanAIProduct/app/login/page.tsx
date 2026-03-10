"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/auth-store";
import { portalApi } from "@/lib/api/portal-api";
import { ApiError } from "@/lib/api/client";
import { BrandLogo } from "@/components/BrandLogo";

export default function LoginPage() {
  const router = useRouter();
  const login = useAuthStore((s) => s.login);

  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [appName, setAppName] = useState("LeanAI");

  useEffect(() => {
    portalApi.getBranding().then((b) => {
      if (b.app_name) setAppName(b.app_name);
    }).catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const result =
        mode === "login"
          ? await portalApi.login(email, password)
          : await portalApi.register(name, email, password);

      login(result.token, result.user);
      router.push("/dashboard");
    } catch (err) {
      if (err instanceof ApiError) {
        const msg = (err.payload as { error?: string })?.error ?? "Authentication failed";
        setError(msg);
      } else {
        setError("Connection error. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <BrandLogo maxHeight={48} className="mx-auto" />
          <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>
            {appName}
          </h1>
          <p className="text-sm text-textMuted">Product User Portal</p>
        </div>

        <div className="section-card p-6 space-y-5">
          <div className="flex gap-1 p-1 rounded-md bg-surface2">
            <button
              type="button"
              className={`flex-1 py-2 text-sm font-medium rounded transition ${mode === "login" ? "bg-surfaceMain text-textMain shadow-sm" : "text-textMuted"}`}
              onClick={() => setMode("login")}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`flex-1 py-2 text-sm font-medium rounded transition ${mode === "register" ? "bg-surfaceMain text-textMain shadow-sm" : "text-textMuted"}`}
              onClick={() => setMode("register")}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label className="block text-sm font-medium mb-1">Name</label>
                <input
                  className="form-input w-full"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your full name"
                  required={mode === "register"}
                  autoComplete="name"
                />
              </div>
            )}
            <div>
              <label className="block text-sm font-medium mb-1">Email</label>
              <input
                className="form-input w-full"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                required
                autoComplete="email"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Password</label>
              <input
                className="form-input w-full"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
                minLength={6}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
              />
            </div>

            {error && (
              <p className="text-sm text-red-400 bg-red-400/10 border border-red-400/20 rounded-md px-3 py-2">
                {error}
              </p>
            )}

            <button type="submit" className="btn btn-primary w-full" disabled={loading}>
              {loading
                ? mode === "login"
                  ? "Signing in..."
                  : "Creating account..."
                : mode === "login"
                  ? "Sign In"
                  : "Create Account"}
            </button>
          </form>
        </div>

        <p className="text-xs text-textMuted text-center">
          AI-powered product initiative governance
        </p>
      </div>
    </div>
  );
}
