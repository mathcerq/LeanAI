"use client";

import { useMemo } from "react";
import { useDashboardSummary } from "@/features/dashboard/useDashboardSummary";

export const useAnalytics = () => {
  const { outcomesQuery, approvalInsightsQuery, initiativeBoardQuery } = useDashboardSummary();

  const chartData = useMemo(() => {
    const stageDistribution = outcomesQuery.data?.stageDistribution ?? {};
    return Object.entries(stageDistribution).map(([stage, value]) => ({ stage: stage.replaceAll("_", " "), value }));
  }, [outcomesQuery.data]);

  const participantsPerInitiative = useMemo(() => {
    return (initiativeBoardQuery.data ?? []).map((initiative) => ({
      name: initiative.name,
      participants: initiative.involvedTeams?.length ?? 0,
    }));
  }, [initiativeBoardQuery.data]);

  return { outcomesQuery, approvalInsightsQuery, initiativeBoardQuery, chartData, participantsPerInitiative };
};
