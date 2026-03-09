"use client";

import { useEffect, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type ChartType = "bar" | "line" | "area";

interface RevenuePoint {
  stage: string;
  revenue: number;
}

function hexToRgba(hex: string, alpha: number): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  if (isNaN(r) || isNaN(g) || isNaN(b)) return hex;
  return `rgba(${r},${g},${b},${alpha})`;
}

function useBrandColors() {
  const [colors, setColors] = useState({ primary: "#BFA15F", highlight: "#E2C275", primaryAlpha: "rgba(191,161,95,0.2)" });

  useEffect(() => {
    const read = () => {
      const style = getComputedStyle(document.documentElement);
      const primary = style.getPropertyValue("--lx-gold").trim() || "#BFA15F";
      const highlight = style.getPropertyValue("--lx-gold-light").trim() || "#E2C275";
      const primaryAlpha = hexToRgba(primary, 0.2);
      setColors({ primary, highlight, primaryAlpha });
    };
    read();
    // Re-read after branding loads (small delay)
    const timer = setTimeout(read, 500);
    const observer = new MutationObserver(read);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
    return () => { clearTimeout(timer); observer.disconnect(); };
  }, []);

  return colors;
}

const ChartToggle = ({ value, onChange }: { value: ChartType; onChange: (t: ChartType) => void }) => (
  <div className="flex gap-1 p-0.5 rounded-md bg-surface2 text-xs">
    {(["bar", "line", "area"] as ChartType[]).map((t) => (
      <button
        key={t}
        onClick={() => onChange(t)}
        className={`px-2 py-1 rounded transition capitalize ${value === t ? "bg-surfaceMain text-textMain shadow-sm" : "text-textMuted hover:text-textMain"}`}
      >
        {t === "bar" ? "Bar" : t === "line" ? "Line" : "Area"}
      </button>
    ))}
  </div>
);

export const RevenuePipelineChart = ({ data, onStageSelect }: { data: RevenuePoint[]; onStageSelect?: (stage: string | null) => void }) => {
  const [chartType, setChartType] = useState<ChartType>("bar");
  const [selected, setSelected] = useState<RevenuePoint | null>(null);
  const brand = useBrandColors();

  const handleClick = (entry: RevenuePoint) => {
    const next = selected?.stage === entry.stage ? null : entry;
    setSelected(next);
    onStageSelect?.(next?.stage ?? null);
  };

  const grid = <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />;
  const xAxis = <XAxis dataKey="stage" tick={{ fontSize: 11 }} />;
  const yAxis = <YAxis tick={{ fontSize: 11 }} />;
  const tooltip = <Tooltip cursor={{ fill: "rgba(255,255,255,0.06)" }} />;

  const renderChart = () => {
    if (chartType === "line") {
      return (
        <LineChart data={data} style={{ cursor: "pointer" }} onClick={(state) => { if (state?.activePayload?.[0]?.payload) handleClick(state.activePayload[0].payload); }}>
          {grid}{xAxis}{yAxis}{tooltip}
          <Line type="monotone" dataKey="revenue" stroke={brand.primary} strokeWidth={2} dot={{ r: 5, cursor: "pointer" }} activeDot={{ r: 7, stroke: "#fff", strokeWidth: 2 }} />
        </LineChart>
      );
    }
    if (chartType === "area") {
      return (
        <AreaChart data={data} style={{ cursor: "pointer" }} onClick={(state) => { if (state?.activePayload?.[0]?.payload) handleClick(state.activePayload[0].payload); }}>
          {grid}{xAxis}{yAxis}{tooltip}
          <Area type="monotone" dataKey="revenue" stroke={brand.primary} fill={brand.primaryAlpha} strokeWidth={2} dot={{ r: 4, cursor: "pointer" }} activeDot={{ r: 7, stroke: "#fff", strokeWidth: 2 }} />
        </AreaChart>
      );
    }
    return (
      <BarChart data={data} style={{ cursor: "pointer" }}>
        {grid}{xAxis}{yAxis}{tooltip}
        <Bar dataKey="revenue" fill={brand.primary} radius={[8, 8, 0, 0]} onClick={(entry: RevenuePoint) => handleClick(entry)}>
          {data.map((entry, i) => (
            <Cell key={i} fill={selected?.stage === entry.stage ? brand.highlight : brand.primary} stroke={selected?.stage === entry.stage ? "#fff" : "none"} strokeWidth={selected?.stage === entry.stage ? 2 : 0} />
          ))}
        </Bar>
      </BarChart>
    );
  };

  return (
    <section className="section-card p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-lg font-semibold">Potential pipeline revenue</h3>
        <ChartToggle value={chartType} onChange={setChartType} />
      </div>
      <div style={{ width: "100%", height: 260 }}>
        <ResponsiveContainer>{renderChart()}</ResponsiveContainer>
      </div>
      {selected && (
        <div className="mt-3 p-3 bg-surface2 rounded-lg border-l-4 border-l-[var(--lx-gold)] flex items-center justify-between">
          <div>
            <p className="text-xs text-textMuted uppercase tracking-wide">Stage: {selected.stage}</p>
            <p className="text-lg font-semibold mt-1">${(selected.revenue / 1000).toFixed(0)}K estimated revenue</p>
          </div>
          <button className="btn btn-ghost text-xs" onClick={() => { setSelected(null); onStageSelect?.(null); }}>Close</button>
        </div>
      )}
    </section>
  );
};
