import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./app/**/*.{ts,tsx}",
    "./src/**/*.{ts,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        lxGold: "var(--lx-gold)",
        surface: "var(--dk-surface)",
        surface2: "var(--dk-surface2)",
        border: "var(--dk-border)",
        textMain: "var(--dk-text)",
        textDim: "var(--dk-text-dim)",
        textMuted: "var(--dk-text-muted)"
      },
      borderRadius: {
        mdx: "var(--r-md)",
        lgx: "var(--r-lg)",
        xlx: "var(--r-xl)"
      },
      boxShadow: {
        gold: "var(--sh-gold)",
        card: "var(--sh-card)"
      }
    }
  },
  plugins: []
};

export default config;
