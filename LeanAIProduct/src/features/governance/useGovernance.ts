"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { portalApi } from "@/lib/api/portal-api";

export const useGovernance = () => {
  const gatePoliciesQuery = useQuery({ queryKey: ["gate-policies"], queryFn: portalApi.listGatePolicies });

  const submitApprovalMutation = useMutation({
    mutationFn: ({ epicId, department, status, comments }: { epicId: string; department: string; status: string; comments?: string }) =>
      portalApi.submitApproval(epicId, department, status, comments),
  });

  const recordDecisionMutation = useMutation({
    mutationFn: ({ epicId, decision, comments }: { epicId: string; decision: "APPROVED" | "REJECTED" | "REWORK"; comments?: string }) =>
      portalApi.recordDecision(epicId, { decision, comments }),
  });

  return { gatePoliciesQuery, submitApprovalMutation, recordDecisionMutation };
};
