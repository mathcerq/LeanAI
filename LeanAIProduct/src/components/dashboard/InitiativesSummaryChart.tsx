"use client";

import { useMemo, useState } from "react";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import type { Epic } from "@/types/epic";

type View = "stage" | "score";

const STAGE_COLORS: Record<string, string> = {
  IDEA: "#6366f1",
  "AI ANALYSIS": "#a78bfa",
  "BUSINESS CASE": "#f59e0b",
  GOVERNANCE: "#10b981",
  DECISION: "#3b82f6",
  "INITIATIVE BOARD": "#22c55e",
  LAUNCHED: "#14b8a6",
};
const FALLBACK_COLORS = ["#6366f1", "#a78bfa", "#f59e0b", "#10b981", "#3b82f6", "#22c55e", "#f472b6", "#ef4444"];

const scoreBucket = (score: number): string => {
  if (score >= 80) return "80-100";
  if (score >= 60) return "60-79";
  if (score >= 40) return "40-59";
  if (score >= 20) return "20-39";
  return "0-19";
};

const SCORE_COLORS: Record<string, string> = {
  "80-100": "#22c55e",
  "60-79": "#10b981",
  "40-59": "#f59e0b",
  "20-39": "#f97316",
  "0-19": "#ef4444",
};

export const InitiativesSummaryChart = ({
  epics,
  onStageSelect,
}: {
  epics: Epic[];
  onStageSelect?: (stage: string | null) => void;
}) => {
  const [view, setView] = useState<View>("stage");
  const [selectedStage, setSelectedStage] = useState<string | null>(null);

  const stageData = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of epics) {
      const label = e.stage.replaceAll("_", " ");
      map.set(label, (map.get(label) ?? 0) + 1);
    }
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [epics]);

  const scoreData = useMemo(() => {
    const buckets = ["0-19", "20-39", "40-59", "60-79", "80-100"];
    const map = new Map<string, number>(buckets.map((b) => [b, 0]));
    for (const e of epics) {
      const b = scoreBucket(e.maturityScore ?? 0);
      map.set(b, (map.get(b) ?? 0) + 1);
    }
    return buckets.map((name) => ({ name, value: map.get(name) ?? 0 }));
  }, [epics]);

  const total = epics.length;

  const handleStageClick = (stageName: string) => {
    const next = selectedStage === stageName ? null : stageName;
    setSelectedStage(next);
    onStageSelect?.(next);
  };

  return (
    <section className="section-card p-4 flex flex-col">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-lg font-semibold">Initiatives Summary</h3>
        <div className="flex gap-1 p-0.5 rounded-md bg-surface2 text-xs">
          <button
            onClick={() => setView("stage")}
            className={`px-2 py-1 rounded transition ${view === "stage" ? "bg-surfaceMain text-textMain shadow-sm" : "text-textMuted hover:text-textMain"}`}
          >
            By Stage
          </button>
          <button
            onClick={() => setView("score")}
            className={`px-2 py-1 rounded transition ${view === "score" ? "bg-surfaceMain text-textMain shadow-sm" : "text-textMuted hover:text-textMain"}`}
          >
            By AI Score
          </button>
        </div>
      </div>

      {total === 0 ? (
        <p className="text-sm text-textMuted flex-1 flex items-center justify-center">No initiatives yet.</p>
      ) : view === "stage" ? (
        <div className="flex-1 flex flex-col items-center">
          <div style={{ width: "100%", height: 200 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={stageData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={80}
                  paddingAngle={2}
                  stroke="none"
                  style={{ cursor: "pointer" }}
                  onClick={(_, index) => handleStageClick(stageData[index].name)}
                >
                  {stageData.map((entry, i) => (
                    <Cell
                      key={entry.name}
                      fill={STAGE_COLORS[entry.name] ?? FALLBACK_COLORS[i % FALLBACK_COLORS.length]}
                      stroke={selectedStage === entry.name ? "#fff" : "none"}
                      strokeWidth={selectedStage === entry.name ? 3 : 0}
                    />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 justify-center">
            {stageData.map((entry, i) => (
              <button
                key={entry.name}
                className={`flex items-center gap-1.5 text-xs transition ${selectedStage === entry.name ? "text-textMain font-semibold" : "text-textMuted hover:text-textMain"}`}
                onClick={() => handleStageClick(entry.name)}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full inline-block"
                  style={{
                    backgroundColor: STAGE_COLORS[entry.name] ?? FALLBACK_COLORS[i % FALLBACK_COLORS.length],
                    outline: selectedStage === entry.name ? "2px solid white" : "none",
                    outlineOffset: 1,
                  }}
                />
                {entry.name} ({entry.value})
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div style={{ width: "100%", height: 230 }}>
          <ResponsiveContainer>
            <BarChart data={scoreData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                {scoreData.map((entry) => (
                  <Cell key={entry.name} fill={SCORE_COLORS[entry.name] ?? "#6366f1"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      <p className="text-xs text-textMuted text-center mt-2">{total} total initiatives</p>
    </section>
  );
};
