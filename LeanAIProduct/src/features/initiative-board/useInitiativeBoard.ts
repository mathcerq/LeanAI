"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { portalApi } from "@/lib/api/portal-api";

export const useInitiativeBoard = () => {
  const queryClient = useQueryClient();

  const initiativesQuery = useQuery({ queryKey: ["initiative-board"], queryFn: portalApi.listInitiativeBoard });

  const joinMutation = useMutation({
    mutationFn: ({ initiativeId, teamId, stage }: { initiativeId: string; teamId: string; stage: string }) =>
      portalApi.joinInitiative(initiativeId, teamId, stage),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["initiative-board"] }),
  });

  return { initiativesQuery, joinMutation };
};
