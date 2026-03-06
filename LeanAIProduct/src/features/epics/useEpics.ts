"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { portalApi } from "@/lib/api/portal-api";
import type { CreateEpicInput } from "@/types/epic";

export const useEpics = () => {
  const queryClient = useQueryClient();

  const epicsQuery = useQuery({ queryKey: ["epics"], queryFn: portalApi.listEpics });

  const createEpicMutation = useMutation({
    mutationFn: (payload: CreateEpicInput) => portalApi.createEpic(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["epics"] }),
  });

  return {
    epicsQuery,
    createEpicMutation,
  };
};

export const useEpicById = (epicId: string) => {
  return useQuery({
    queryKey: ["epic", epicId],
    queryFn: () => portalApi.getEpicById(epicId),
    enabled: Boolean(epicId),
  });
};
