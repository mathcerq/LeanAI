"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { portalApi } from "@/lib/api/portal-api";

export const useAiAnalysis = () => {
  const queryClient = useQueryClient();

  const runAnalysisMutation = useMutation({
    mutationFn: (epicId: string) => portalApi.runAiAssessment(epicId),
    onSuccess: (_, epicId) => {
      queryClient.invalidateQueries({ queryKey: ["epic", epicId] });
    },
  });

  return { runAnalysisMutation };
};
