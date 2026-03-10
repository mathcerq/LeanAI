"use client";

import { useQuery } from "@tanstack/react-query";
import { portalApi } from "@/lib/api/portal-api";

/** Color palette for kanban columns — cycles if more stages than colors */
const COLUMN_PALETTE = [
  { header: "bg-indigo-600", accent: "text-indigo-300", border: "border-indigo-500/30" },
  { header: "bg-violet-600", accent: "text-violet-300", border: "border-violet-500/30" },
  { header: "bg-amber-600", accent: "text-amber-300", border: "border-amber-500/30" },
  { header: "bg-emerald-600", accent: "text-emerald-300", border: "border-emerald-500/30" },
  { header: "bg-blue-600", accent: "text-blue-300", border: "border-blue-500/30" },
  { header: "bg-green-600", accent: "text-green-300", border: "border-green-500/30" },
  { header: "bg-teal-600", accent: "text-teal-300", border: "border-teal-500/30" },
  { header: "bg-rose-600", accent: "text-rose-300", border: "border-rose-500/30" },
];

const CHART_PALETTE = ["#6366f1", "#a78bfa", "#f59e0b", "#10b981", "#3b82f6", "#22c55e", "#14b8a6", "#f472b6"];

export interface JourneyStageInfo {
  name: string;
  displayName: string;
  color: { header: string; accent: string; border: string };
  chartColor: string;
  order: number;
}

export function useJourneyStages() {
  const stagesQuery = useQuery({
    queryKey: ["journey-stages"],
    queryFn: portalApi.listJourneyStages,
    staleTime: 5 * 60 * 1000,
  });

  const transitionsQuery = useQuery({
    queryKey: ["workflow-transitions"],
    queryFn: portalApi.listWorkflowTransitions,
    staleTime: 5 * 60 * 1000,
  });

  const rawStages = stagesQuery.data ?? [];
  const transitions = transitionsQuery.data ?? [];

  // Sorted enabled stages
  const sorted = [...rawStages]
    .filter((s) => s.is_enabled)
    .sort((a, b) => a.stage_order - b.stage_order);

  // Ordered stage codes
  const stageNames: string[] = sorted.map((s) => s.name);

  // Display name map: CODE -> "Display Name"
  const displayNameMap: Record<string, string> = {};
  sorted.forEach((s) => {
    displayNameMap[s.name] = s.display_name || s.name.replaceAll("_", " ");
  });

  // Column colors for kanban
  const columnColorMap: Record<string, { header: string; accent: string; border: string }> = {};
  sorted.forEach((s, i) => {
    columnColorMap[s.name] = COLUMN_PALETTE[i % COLUMN_PALETTE.length];
  });

  // Chart colors map: "DISPLAY NAME" -> hex color
  const chartColorMap: Record<string, string> = {};
  sorted.forEach((s, i) => {
    const label = (s.display_name || s.name).replaceAll("_", " ");
    chartColorMap[label] = CHART_PALETTE[i % CHART_PALETTE.length];
  });

  // Next stage map from workflow transitions
  const nextStageMap: Record<string, string | null> = {};
  stageNames.forEach((name) => {
    nextStageMap[name] = null;
  });
  transitions.forEach((t) => {
    // Only set if not already set (first transition wins) and not auto
    if (nextStageMap[t.from_stage] === null && stageNames.includes(t.to_stage)) {
      nextStageMap[t.from_stage] = t.to_stage;
    }
  });

  // Advance label map: CODE -> "Advance to Display Name"
  const advanceLabelMap: Record<string, string> = {};
  stageNames.forEach((name) => {
    const next = nextStageMap[name];
    if (next) {
      advanceLabelMap[name] = `Advance to ${displayNameMap[next] ?? next}`;
    }
  });

  // Full stage info list
  const stages: JourneyStageInfo[] = sorted.map((s, i) => ({
    name: s.name,
    displayName: s.display_name || s.name.replaceAll("_", " "),
    color: COLUMN_PALETTE[i % COLUMN_PALETTE.length],
    chartColor: CHART_PALETTE[i % CHART_PALETTE.length],
    order: s.stage_order,
  }));

  return {
    stages,
    stageNames,
    displayNameMap,
    columnColorMap,
    chartColorMap,
    nextStageMap,
    advanceLabelMap,
    isLoading: stagesQuery.isLoading,
  };
}
