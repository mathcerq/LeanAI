"use client";

import { useEffect, useRef, useState } from "react";
import { leanAiApi } from "@/lib/api/leanai";

interface BrandingConfig {
  logo_url: string;
  logo_url_dark: string;
  logo_url_light: string;
  btn_gradient_start: string;
  btn_gradient_end: string;
  border_color: string;
  company_name: string;
  app_name: string;
}

const PRESET_COLORS = [
  "#BFA15F", "#D4AF37", "#FFD700", "#C0A062",
  "#6366F1", "#8B5CF6", "#A855F7", "#EC4899",
  "#F43F5E", "#EF4444", "#F97316", "#EAB308",
  "#22C55E", "#14B8A6", "#06B6D4", "#3B82F6",
  "#FFFFFF", "#A1A1AA", "#71717A", "#27272A",
];

function hexToRgba(hex: string, alpha: number): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  if (isNaN(r) || isNaN(g) || isNaN(b)) return hex;
  return `rgba(${r},${g},${b},${alpha})`;
}

export default function BrandingSettingsPage() {
  const [config, setConfig] = useState<BrandingConfig>({
    logo_url: "",
    logo_url_dark: "",
    logo_url_light: "",
    btn_gradient_start: "#BFA15F",
    btn_gradient_end: "#BFA15F",
    border_color: "#27272A",
    company_name: "",
    app_name: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingPreview, setPendingPreview] = useState<string>("");
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    leanAiApi.getBranding().then((cfg) => {
      setConfig(cfg);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const updated = await leanAiApi.updateBranding({
        btn_gradient_start: config.btn_gradient_start,
        btn_gradient_end: config.btn_gradient_end,
        border_color: config.border_color,
        company_name: config.company_name,
        app_name: config.app_name,
      });
      setConfig((prev) => ({ ...prev, ...updated }));
      applyLivePreview({ ...config, ...updated });
      setMessage({ type: "success", text: "Branding saved successfully!" });
    } catch {
      setMessage({ type: "error", text: "Failed to save branding settings." });
    } finally {
      setSaving(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPendingFile(file);
    setPendingPreview(URL.createObjectURL(file));
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleConfirmUpload = async () => {
    if (!pendingFile) return;
    setUploading(true);
    setMessage(null);
    try {
      const result = await leanAiApi.uploadLogo(pendingFile);
      setConfig((prev) => ({
        ...prev,
        logo_url: result.logo_url,
        logo_url_dark: result.logo_url_dark || result.logo_url,
        logo_url_light: result.logo_url_light || result.logo_url,
      }));
      applyLivePreview({
        ...config,
        logo_url: result.logo_url,
        logo_url_dark: result.logo_url_dark || result.logo_url,
        logo_url_light: result.logo_url_light || result.logo_url,
      });
      setMessage({ type: "success", text: "Logo uploaded successfully!" });
    } catch {
      setMessage({ type: "error", text: "Failed to upload logo." });
    } finally {
      setUploading(false);
      setPendingFile(null);
      if (pendingPreview) URL.revokeObjectURL(pendingPreview);
      setPendingPreview("");
    }
  };

  const handleCancelUpload = () => {
    setPendingFile(null);
    if (pendingPreview) URL.revokeObjectURL(pendingPreview);
    setPendingPreview("");
  };

  const applyLivePreview = (cfg: BrandingConfig) => {
    const root = document.documentElement;
    const s = cfg.btn_gradient_start;
    const e = cfg.btn_gradient_end;
    const isGradient = s !== e;
    root.style.setProperty("--brand-btn-bg", isGradient ? `linear-gradient(135deg, ${s}, ${e})` : s);
    root.style.setProperty("--brand-btn-bg-hover", isGradient ? `linear-gradient(135deg, ${e}, ${s})` : e);
    root.style.setProperty("--brand-btn-color-start", s);
    root.style.setProperty("--brand-btn-color-end", e);
    root.style.setProperty("--brand-btn-shadow", `0 4px 20px ${hexToRgba(s, 0.35)}`);
    root.style.setProperty("--brand-border", cfg.border_color);
    root.style.setProperty("--brand-border-dim", hexToRgba(cfg.border_color, 0.32));
    const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3000";
    const resolve = (u: string) => u ? (u.startsWith("http") ? u : API_BASE_URL + u) : "";
    const darkLogo = resolve(cfg.logo_url_dark || cfg.logo_url);
    if (darkLogo) {
      root.setAttribute("data-brand-logo", darkLogo);
      root.setAttribute("data-brand-logo-dark", darkLogo);
    }
    const lightLogo = resolve(cfg.logo_url_light || cfg.logo_url);
    if (lightLogo) root.setAttribute("data-brand-logo-light", lightLogo);
  };

  const updateField = (field: keyof BrandingConfig, value: string) => {
    const next = { ...config, [field]: value };
    setConfig(next);
    applyLivePreview(next);
  };

  const gradientBg =
    config.btn_gradient_start !== config.btn_gradient_end
      ? `linear-gradient(135deg, ${config.btn_gradient_start}, ${config.btn_gradient_end})`
      : config.btn_gradient_start;

  const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3000";
  const resolve = (u: string) => u ? (u.startsWith("http") ? u : API_BASE_URL + u) : "";
  const logoDarkUrl = resolve(config.logo_url_dark || config.logo_url);
  const logoLightUrl = resolve(config.logo_url_light || config.logo_url);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-textMuted">Loading branding settings...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <header className="doc-hero !py-10 !mb-0">
        <p className="doc-hero-label !mb-3">Settings</p>
        <h1 className="route-title text-4xl !mb-3">Branding</h1>
        <p className="text-textDim text-sm mt-2">
          Customize logo, button colors, and card borders across both applications.
        </p>
      </header>

      {message && (
        <div
          className={`px-4 py-3 rounded-md text-sm border ${
            message.type === "success"
              ? "bg-green-400/10 border-green-400/20 text-green-400"
              : "bg-red-400/10 border-red-400/20 text-red-400"
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Company & App Name */}
      <section className="section-card p-6 space-y-5">
        <h2 className="text-lg font-semibold">Identidade</h2>
        <p className="text-sm text-textMuted">
          Nome da empresa e da aplicação. Exibidos em PDFs gerados, cabeçalhos e rodapés.
        </p>
        <div className="grid md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="block text-sm font-medium">Nome da Empresa</label>
            <input
              type="text"
              value={config.company_name}
              onChange={(e) => setConfig((prev) => ({ ...prev, company_name: e.target.value }))}
              className="form-input w-full text-sm"
              placeholder="Ex: TIM Brasil"
            />
          </div>
          <div className="space-y-2">
            <label className="block text-sm font-medium">Nome da Aplicação</label>
            <input
              type="text"
              value={config.app_name}
              onChange={(e) => setConfig((prev) => ({ ...prev, app_name: e.target.value }))}
              className="form-input w-full text-sm"
              placeholder="Ex: LeanAI Platform"
            />
          </div>
        </div>
      </section>

      {/* Logo Upload */}
      <section className="section-card p-6 space-y-5">
        <h2 className="text-lg font-semibold">Logo</h2>
        <p className="text-sm text-textMuted">
          Upload a logo to display on the sidebar and login screens of both applications.
        </p>

        {/* Current logos - dark & light */}
        <div className="flex gap-6 flex-wrap">
          <div>
            <p className="text-xs text-textMuted uppercase tracking-wider mb-2">Dark Mode</p>
            <div
              className="w-[200px] h-[80px] rounded-lg border-2 border-dashed flex items-center justify-center overflow-hidden"
              style={{ borderColor: "var(--dk-border)", background: "#0a0a0a" }}
            >
              {logoDarkUrl ? (
                <img src={logoDarkUrl} alt="Dark Mode Logo" className="max-w-full max-h-full object-contain p-2" />
              ) : (
                <span className="text-xs text-textMuted">No logo</span>
              )}
            </div>
          </div>
          <div>
            <p className="text-xs text-textMuted uppercase tracking-wider mb-2">Light Mode</p>
            <div
              className="w-[200px] h-[80px] rounded-lg border-2 border-dashed flex items-center justify-center overflow-hidden"
              style={{ borderColor: "var(--dk-border)", background: "#f5f5f5" }}
            >
              {logoLightUrl ? (
                <img src={logoLightUrl} alt="Light Mode Logo" className="max-w-full max-h-full object-contain p-2" />
              ) : (
                <span className="text-xs" style={{ color: "#999" }}>No logo</span>
              )}
            </div>
          </div>
        </div>

        {/* File select + preview */}
        <div className="space-y-3">
          <input
            ref={fileRef}
            type="file"
            accept=".png,.jpg,.jpeg,.svg,.webp"
            onChange={handleFileSelect}
            className="hidden"
          />

          {pendingPreview ? (
            <div className="space-y-3">
              <p className="text-xs text-textMuted uppercase tracking-wider">Preview</p>
              <div className="flex items-start gap-4">
                <div
                  className="w-[200px] h-[80px] rounded-lg border-2 flex items-center justify-center overflow-hidden"
                  style={{ borderColor: "var(--lx-gold-border, #BFA15F)" }}
                >
                  <img src={pendingPreview} alt="Preview" className="max-w-full max-h-full object-contain p-2" />
                </div>
                <div className="space-y-2">
                  <p className="text-sm text-textMain">{pendingFile?.name}</p>
                  <p className="text-xs text-textMuted">
                    {pendingFile ? `${(pendingFile.size / 1024).toFixed(1)} KB` : ""}
                  </p>
                  <div className="flex gap-2">
                    <button
                      className="btn btn-primary"
                      onClick={handleConfirmUpload}
                      disabled={uploading}
                    >
                      {uploading ? "Uploading..." : "Confirm Upload"}
                    </button>
                    <button
                      className="btn btn-ghost"
                      onClick={handleCancelUpload}
                      disabled={uploading}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <button
              className="btn btn-primary"
              onClick={() => fileRef.current?.click()}
            >
              Select Logo File
            </button>
          )}

          <p className="text-xs text-textMuted">PNG, JPG, SVG or WebP. Recommended size: 400x100px.</p>
        </div>
      </section>

      {/* Button Colors */}
      <section className="section-card p-6 space-y-5">
        <h2 className="text-lg font-semibold">Button Colors</h2>
        <p className="text-sm text-textMuted">
          Set a gradient for primary buttons. Use two different colors for a gradient effect, or the same color for a solid fill.
        </p>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Gradient Start */}
          <div className="space-y-3">
            <label className="block text-sm font-medium">Gradient Start</label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={config.btn_gradient_start}
                onChange={(e) => updateField("btn_gradient_start", e.target.value)}
                className="w-10 h-10 rounded cursor-pointer border border-border bg-transparent"
              />
              <input
                type="text"
                value={config.btn_gradient_start}
                onChange={(e) => updateField("btn_gradient_start", e.target.value)}
                className="form-input w-32 uppercase font-mono text-sm"
                maxLength={7}
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_COLORS.map((c) => (
                <button
                  key={`start-${c}`}
                  onClick={() => updateField("btn_gradient_start", c)}
                  className="w-6 h-6 rounded-sm border border-border hover:scale-110 transition-transform"
                  style={{ background: c }}
                  title={c}
                />
              ))}
            </div>
          </div>

          {/* Gradient End */}
          <div className="space-y-3">
            <label className="block text-sm font-medium">Gradient End</label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={config.btn_gradient_end}
                onChange={(e) => updateField("btn_gradient_end", e.target.value)}
                className="w-10 h-10 rounded cursor-pointer border border-border bg-transparent"
              />
              <input
                type="text"
                value={config.btn_gradient_end}
                onChange={(e) => updateField("btn_gradient_end", e.target.value)}
                className="form-input w-32 uppercase font-mono text-sm"
                maxLength={7}
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_COLORS.map((c) => (
                <button
                  key={`end-${c}`}
                  onClick={() => updateField("btn_gradient_end", c)}
                  className="w-6 h-6 rounded-sm border border-border hover:scale-110 transition-transform"
                  style={{ background: c }}
                  title={c}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Card Border Color */}
      <section className="section-card p-6 space-y-5">
        <h2 className="text-lg font-semibold">Card Border Color</h2>
        <p className="text-sm text-textMuted">
          Set the border color for section cards, KPI cards, and preview cards.
        </p>
        <div className="flex items-center gap-3">
          <input
            type="color"
            value={config.border_color}
            onChange={(e) => updateField("border_color", e.target.value)}
            className="w-10 h-10 rounded cursor-pointer border border-border bg-transparent"
          />
          <input
            type="text"
            value={config.border_color}
            onChange={(e) => updateField("border_color", e.target.value)}
            className="form-input w-32 uppercase font-mono text-sm"
            maxLength={7}
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PRESET_COLORS.map((c) => (
            <button
              key={`border-${c}`}
              onClick={() => updateField("border_color", c)}
              className="w-6 h-6 rounded-sm border border-border hover:scale-110 transition-transform"
              style={{ background: c }}
              title={c}
            />
          ))}
        </div>
      </section>

      {/* Live Preview */}
      <section className="section-card p-6 space-y-5">
        <h2 className="text-lg font-semibold">Preview</h2>

        <div className="space-y-4">
          {/* Button Preview */}
          <div>
            <p className="text-xs text-textMuted uppercase tracking-wider mb-2">Buttons</p>
            <div className="flex items-center gap-3">
              <button
                className="px-5 py-2.5 rounded-md text-sm font-semibold text-white transition"
                style={{ background: gradientBg }}
              >
                Primary Button
              </button>
              <button
                className="px-5 py-2.5 rounded-md text-sm font-semibold text-white transition"
                style={{ background: gradientBg, opacity: 0.7 }}
              >
                Disabled
              </button>
            </div>
          </div>

          {/* Gradient Bar Preview */}
          <div>
            <p className="text-xs text-textMuted uppercase tracking-wider mb-2">Gradient</p>
            <div className="h-8 rounded-md w-full" style={{ background: gradientBg }} />
          </div>

          {/* Card Preview */}
          <div>
            <p className="text-xs text-textMuted uppercase tracking-wider mb-2">Card Border</p>
            <div className="grid md:grid-cols-3 gap-3">
              {["Section Card", "KPI Card", "Preview Card"].map((label) => (
                <div
                  key={label}
                  className="rounded-lg p-4 border"
                  style={{
                    borderColor: config.border_color,
                    background: "var(--dk-surface-2)",
                  }}
                >
                  <p className="text-sm font-medium">{label}</p>
                  <p className="text-xs text-textMuted mt-1">Sample content here</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Save */}
      <div className="flex items-center gap-3 pb-10">
        <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
          {saving ? "Saving..." : "Save Branding"}
        </button>
        <button
          className="btn btn-ghost"
          onClick={() => {
            const reset: BrandingConfig = {
              logo_url: config.logo_url,
              logo_url_dark: config.logo_url_dark,
              logo_url_light: config.logo_url_light,
              btn_gradient_start: "#BFA15F",
              btn_gradient_end: "#BFA15F",
              border_color: "#27272A",
              company_name: config.company_name,
              app_name: config.app_name,
            };
            setConfig(reset);
            applyLivePreview(reset);
          }}
        >
          Reset to Defaults
        </button>
      </div>
    </div>
  );
}
