"use client";

import { useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type ChartType = "bar" | "line" | "area";

interface RevenuePoint {
  stage: string;
  revenue: number;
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

export const RevenuePipelineChart = ({ data }: { data: RevenuePoint[] }) => {
  const [chartType, setChartType] = useState<ChartType>("bar");
  const [selected, setSelected] = useState<RevenuePoint | null>(null);

  const handleClick = (entry: RevenuePoint) => {
    setSelected(selected?.stage === entry.stage ? null : entry);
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
          <Line type="monotone" dataKey="revenue" stroke="#BFA15F" strokeWidth={2} dot={{ r: 5, cursor: "pointer" }} activeDot={{ r: 7, stroke: "#fff", strokeWidth: 2 }} />
        </LineChart>
      );
    }
    if (chartType === "area") {
      return (
        <AreaChart data={data} style={{ cursor: "pointer" }} onClick={(state) => { if (state?.activePayload?.[0]?.payload) handleClick(state.activePayload[0].payload); }}>
          {grid}{xAxis}{yAxis}{tooltip}
          <Area type="monotone" dataKey="revenue" stroke="#BFA15F" fill="rgba(191,161,95,0.2)" strokeWidth={2} dot={{ r: 4, cursor: "pointer" }} activeDot={{ r: 7, stroke: "#fff", strokeWidth: 2 }} />
        </AreaChart>
      );
    }
    return (
      <BarChart data={data} style={{ cursor: "pointer" }}>
        {grid}{xAxis}{yAxis}{tooltip}
        <Bar dataKey="revenue" fill="#BFA15F" radius={[8, 8, 0, 0]} onClick={(entry: RevenuePoint) => handleClick(entry)}>
          {data.map((entry, i) => (
            <Cell key={i} fill={selected?.stage === entry.stage ? "#E2C275" : "#BFA15F"} stroke={selected?.stage === entry.stage ? "#fff" : "none"} strokeWidth={selected?.stage === entry.stage ? 2 : 0} />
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
          <button className="btn btn-ghost text-xs" onClick={() => setSelected(null)}>Close</button>
        </div>
      )}
    </section>
  );
};
