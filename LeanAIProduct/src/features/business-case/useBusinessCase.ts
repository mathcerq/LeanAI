"use client";

import { useMutation } from "@tanstack/react-query";
import { portalApi } from "@/lib/api/portal-api";

export const useBusinessCase = () => {
  const generateBusinessCaseMutation = useMutation({
    mutationFn: (epicId: string) => portalApi.generateBusinessCase(epicId),
  });

  return { generateBusinessCaseMutation };
};
