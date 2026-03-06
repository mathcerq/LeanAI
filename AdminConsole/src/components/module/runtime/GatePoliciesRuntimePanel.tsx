"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { leanAiApi, type ConfigureGatePolicyPayload, type GatePolicy } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

const stages: GatePolicy["stage"][] = ["IDEA", "STRUCTURE", "AI_ANALYSIS", "BUSINESS_CASE", "GOVERNANCE", "DECISION", "INITIATIVE_BOARD"];

export const GatePoliciesRuntimePanel = () => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<ConfigureGatePolicyPayload>({
    stage: "GOVERNANCE",
    is_enabled: true,
    min_maturity_score: 70,
    required_approval_departments: ["REGULATORY", "FINANCIAL"],
    require_assessment: true,
    require_business_case_artifacts: true,
    require_executive_decision: false,
  });

  const policiesQuery = useQuery({ queryKey: ["gate-policies"], queryFn: leanAiApi.listGatePolicies });

  const configureMutation = useMutation({
    mutationFn: leanAiApi.configureGatePolicy,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["gate-policies"] }),
  });

  return (
    <div className="space-y-6">
      <RuntimeCard title="Configure Gate Policy (real)">
        {configureMutation.isError && <RuntimeError message={(configureMutation.error as Error).message} />}

        <div className="grid gap-3 lg:grid-cols-2">
          <select className="form-input" value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value as GatePolicy["stage"] })}>
            {stages.map((stage) => (
              <option key={stage} value={stage}>
                {stage}
              </option>
            ))}
          </select>
          <input
            className="form-input"
            type="number"
            value={form.min_maturity_score ?? 0}
            onChange={(e) => setForm({ ...form, min_maturity_score: Number(e.target.value) })}
            placeholder="Min maturity score"
          />
        </div>

        <div className="mt-3 flex items-center gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={form.is_enabled} onChange={(e) => setForm({ ...form, is_enabled: e.target.checked })} /> Enabled
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={form.require_assessment ?? false} onChange={(e) => setForm({ ...form, require_assessment: e.target.checked })} /> Require assessment
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.require_business_case_artifacts ?? false}
              onChange={(e) => setForm({ ...form, require_business_case_artifacts: e.target.checked })}
            />
            Business case
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.require_executive_decision ?? false}
              onChange={(e) => setForm({ ...form, require_executive_decision: e.target.checked })}
            />
            Executive decision
          </label>
        </div>

        <button className="btn btn-primary mt-4" onClick={() => configureMutation.mutate(form)} disabled={configureMutation.isPending}>
          {configureMutation.isPending ? "Saving..." : "Save policy"}
        </button>
      </RuntimeCard>

      <RuntimeCard title="Gate Policies list">
        {policiesQuery.isLoading && <RuntimeLoading message="Carregando gate policies..." />}
        {policiesQuery.isError && <RuntimeError message={(policiesQuery.error as Error).message} />}
        {policiesQuery.data && (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Stage</th>
                  <th>Enabled</th>
                  <th>Min Score</th>
                  <th>Departments</th>
                </tr>
              </thead>
              <tbody>
                {policiesQuery.data.map((policy) => (
                  <tr key={policy.id}>
                    <td>{policy.stage}</td>
                    <td>{policy.isEnabled ? "YES" : "NO"}</td>
                    <td>{policy.minMaturityScore ?? "-"}</td>
                    <td>{policy.requiredApprovalDepartments.join(", ") || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </RuntimeCard>
    </div>
  );
};
