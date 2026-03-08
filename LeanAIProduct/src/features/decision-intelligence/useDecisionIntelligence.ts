"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { portalApi } from "@/lib/api/portal-api";

export function useDecisionIntelligence(epicId: string) {
  const queryClient = useQueryClient();

  const scoresQuery = useQuery({
    queryKey: ["decision-scores", epicId],
    queryFn: () => portalApi.getDecisionScores(epicId),
    enabled: !!epicId,
    retry: false,
  });

  const insightsQuery = useQuery({
    queryKey: ["decision-insights", epicId],
    queryFn: () => portalApi.getDecisionInsights(epicId).then((r) => r.insights),
    enabled: !!epicId,
    retry: false,
  });

  const runsQuery = useQuery({
    queryKey: ["decision-runs", epicId],
    queryFn: () => portalApi.getDecisionRuns(epicId).then((r) => r.runs),
    enabled: !!epicId,
    retry: false,
  });

  const scoreHistoryQuery = useQuery({
    queryKey: ["decision-score-history", epicId],
    queryFn: () => portalApi.getDecisionScoreHistory(epicId).then((r) => r.scores),
    enabled: !!epicId,
    retry: false,
  });

  const analyzeMutation = useMutation({
    mutationFn: () => portalApi.runDecisionAnalysis(epicId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["decision-scores", epicId] });
      queryClient.invalidateQueries({ queryKey: ["decision-insights", epicId] });
      queryClient.invalidateQueries({ queryKey: ["decision-runs", epicId] });
      queryClient.invalidateQueries({ queryKey: ["decision-score-history", epicId] });
      queryClient.invalidateQueries({ queryKey: ["epic", epicId] });
    },
  });

  return {
    scores: scoresQuery.data ?? null,
    insights: insightsQuery.data ?? [],
    runs: runsQuery.data ?? [],
    scoreHistory: scoreHistoryQuery.data ?? [],
    isLoading: scoresQuery.isLoading || insightsQuery.isLoading,
    hasData: !!scoresQuery.data,
    analyzeMutation,
  };
}
