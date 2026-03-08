"use client";

import { useQuery } from "@tanstack/react-query";
import { portalApi } from "@/lib/api/portal-api";

export const useDashboardSummary = () => {
  const outcomesQuery = useQuery({ queryKey: ["dashboard", "outcomes"], queryFn: portalApi.getOutcomeInsights });
  const approvalInsightsQuery = useQuery({ queryKey: ["dashboard", "approval-insights"], queryFn: portalApi.getApprovalInsights });
  const initiativeBoardQuery = useQuery({ queryKey: ["dashboard", "initiative-board"], queryFn: portalApi.listInitiativeBoard });
  const healthQuery = useQuery({ queryKey: ["dashboard", "health"], queryFn: portalApi.healthLive, refetchInterval: 30_000 });

  return {
    outcomesQuery,
    approvalInsightsQuery,
    initiativeBoardQuery,
    healthQuery,
  };
};
