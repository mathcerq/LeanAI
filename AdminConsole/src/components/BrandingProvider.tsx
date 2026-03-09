"use client";

import { useEffect } from "react";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3000";

interface BrandingConfig {
  logo_url: string;
  logo_url_dark: string;
  logo_url_light: string;
  btn_gradient_start: string;
  btn_gradient_end: string;
  border_color: string;
}

function hexToRgba(hex: string, alpha: number): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  if (isNaN(r) || isNaN(g) || isNaN(b)) return hex;
  return `rgba(${r},${g},${b},${alpha})`;
}

function resolveUrl(url: string): string {
  if (!url) return "";
  return url.startsWith("http") ? url : API_BASE_URL + url;
}

function lightenHex(hex: string, amount: number): string {
  const h = hex.replace("#", "");
  const r = Math.min(255, parseInt(h.substring(0, 2), 16) + amount);
  const g = Math.min(255, parseInt(h.substring(2, 4), 16) + amount);
  const b = Math.min(255, parseInt(h.substring(4, 6), 16) + amount);
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
}

function applyBranding(cfg: BrandingConfig) {
  const root = document.documentElement;
  const s = cfg.btn_gradient_start;
  const e = cfg.btn_gradient_end;
  const isGradient = s !== e;

  // Primary accent color (uses gradient start as the main accent)
  root.style.setProperty("--brand-accent", s);
  root.style.setProperty("--brand-accent-light", lightenHex(s, 40));
  root.style.setProperty("--brand-accent-dim", hexToRgba(s, 0.10));
  root.style.setProperty("--brand-accent-glow", hexToRgba(s, 0.25));
  root.style.setProperty("--brand-accent-border", hexToRgba(s, 0.32));
  root.style.setProperty("--brand-accent-shadow", `0 8px 24px -4px ${hexToRgba(s, 0.30)}`);

  // Button gradient
  root.style.setProperty("--brand-btn-bg", isGradient ? `linear-gradient(135deg, ${s}, ${e})` : s);
  root.style.setProperty("--brand-btn-bg-hover", isGradient ? `linear-gradient(135deg, ${e}, ${s})` : e);
  root.style.setProperty("--brand-btn-color-start", s);
  root.style.setProperty("--brand-btn-color-end", e);
  // Button shadow based on brand color
  root.style.setProperty("--brand-btn-shadow", `0 4px 20px ${hexToRgba(s, 0.35)}`);

  // Border color
  root.style.setProperty("--brand-border", cfg.border_color);
  root.style.setProperty("--brand-border-dim", hexToRgba(cfg.border_color, 0.32));

  // Logo - pick version based on actual theme class (toggled by UI)
  const isDark = root.classList.contains("dark");

  const darkLogo = resolveUrl(cfg.logo_url_dark || cfg.logo_url);
  const lightLogo = resolveUrl(cfg.logo_url_light || cfg.logo_url);
  const activeLogo = isDark ? darkLogo : lightLogo;

  if (activeLogo) {
    root.style.setProperty("--brand-logo-url", `url(${activeLogo})`);
    root.setAttribute("data-brand-logo", activeLogo);
  }
  // Store both URLs for the branding settings page
  if (darkLogo) root.setAttribute("data-brand-logo-dark", darkLogo);
  if (lightLogo) root.setAttribute("data-brand-logo-light", lightLogo);
}

export const BrandingProvider = ({ children }: { children: React.ReactNode }) => {
  useEffect(() => {
    fetch(`${API_BASE_URL}/api/v1/config/branding`)
      .then((r) => (r.ok ? r.json() : null))
      .then((cfg: BrandingConfig | null) => {
        if (cfg) applyBranding(cfg);
      })
      .catch(() => {});
  }, []);

  return <>{children}</>;
};
