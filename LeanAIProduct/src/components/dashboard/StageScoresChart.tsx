"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import type { Epic } from "@/types/epic";

const scoreColor = (score: number): string => {
  if (score >= 80) return "#22c55e";
  if (score >= 60) return "#10b981";
  if (score >= 40) return "#f59e0b";
  if (score >= 20) return "#f97316";
  return "#ef4444";
};

const truncate = (text: string, max: number): string =>
  text.length > max ? text.slice(0, max) + "..." : text;

export const StageScoresChart = ({
  epics,
  selectedStage,
}: {
  epics: Epic[];
  selectedStage: string;
}) => {
  const router = useRouter();

  const filtered = useMemo(() => {
    const normalized = selectedStage.replaceAll(" ", "_").toUpperCase();
    return epics
      .filter((e) => e.stage.toUpperCase() === normalized)
      .map((e) => ({
        id: e.id,
        name: truncate(e.title, 25),
        score: e.maturityScore ?? 0,
        fullTitle: e.title,
      }))
      .sort((a, b) => b.score - a.score);
  }, [epics, selectedStage]);

  const handleBarClick = (data: any) => {
    if (data?.id) router.push(`/epics/${data.id}`);
  };

  return (
    <section className="section-card p-4">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-lg font-semibold">AI Scores — {selectedStage}</h3>
          <p className="text-xs text-textMuted mt-0.5">{filtered.length} initiatives in this stage</p>
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="text-sm text-textMuted py-8 text-center">No initiatives in {selectedStage}.</p>
      ) : (
        <div style={{ width: "100%", height: 220 }}>
          <ResponsiveContainer>
            <BarChart
              data={filtered}
              layout="vertical"
              margin={{ left: 10, right: 20 }}
              onClick={(state) => {
                if (state?.activePayload?.[0]?.payload) handleBarClick(state.activePayload[0].payload);
              }}
              style={{ cursor: "pointer" }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11 }} domain={[0, 100]} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={130} />
              <Tooltip
                formatter={(value: number) => [`${value}%`, "AI Score"]}
                labelFormatter={(label: string) => {
                  const item = filtered.find((f) => f.name === label);
                  return item?.fullTitle ?? label;
                }}
              />
              <Bar dataKey="score" radius={[0, 6, 6, 0]} barSize={20}>
                {filtered.map((entry, i) => (
                  <Cell key={i} fill={scoreColor(entry.score)} cursor="pointer" />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
};
