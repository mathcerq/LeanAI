"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { leanAiApi } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

type GovernancePath = "/governance/prism-policies" | "/governance/compliance-rules";

export const GovernanceRuntimePanel = ({ path }: { path: string }) => {
  const selectedPath = path as GovernancePath;
  const queryClient = useQueryClient();

  const accessLogsQuery = useQuery({
    queryKey: ["resource-access-logs"],
    queryFn: () => leanAiApi.listResourceAccessLogs(),
    enabled: selectedPath === "/governance/prism-policies",
  });

  const gatePolicyQuery = useQuery({
    queryKey: ["gate-policies", "governance-panel"],
    queryFn: leanAiApi.listGatePolicies,
    enabled: selectedPath === "/governance/prism-policies",
  });

  const complianceQuery = useQuery({
    queryKey: ["compliance-rules"],
    queryFn: leanAiApi.listComplianceRules,
    enabled: selectedPath === "/governance/compliance-rules",
  });

  const [ruleForm, setRuleForm] = useState({ name: "", description: "", severity: "MEDIUM" });

  const createRule = useMutation({
    mutationFn: leanAiApi.createComplianceRule,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["compliance-rules"] }),
  });

  const toggleRule = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => leanAiApi.toggleComplianceRule(id, enabled),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["compliance-rules"] }),
  });

  if (selectedPath === "/governance/prism-policies") {
    return (
      <div className="space-y-6">
        <RuntimeCard title="PRiSM Policy Monitor">
          {accessLogsQuery.isLoading && <RuntimeLoading message="Carregando logs de acesso PRiSM..." />}
          {accessLogsQuery.isError && <RuntimeError message={(accessLogsQuery.error as Error).message} />}
          {accessLogsQuery.data && (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="preview-table">
                <thead>
                  <tr>
                    <th>Accessed At</th>
                    <th>Operation</th>
                    <th>Result</th>
                    <th>Risk</th>
                    <th>Decision</th>
                  </tr>
                </thead>
                <tbody>
                  {accessLogsQuery.data.length === 0 ? (
                    <tr><td colSpan={5}>Sem logs PRiSM registrados ainda.</td></tr>
                  ) : (
                    accessLogsQuery.data.slice(0, 20).map((item) => {
                      const prism = item.prism as Record<string, unknown>;
                      return (
                        <tr key={item.id}>
                          <td>{new Date(item.accessedAt).toLocaleString()}</td>
                          <td>{item.operation}</td>
                          <td>{item.result}</td>
                          <td>{String(prism.riskLevel ?? prism.risk_level ?? "-")}</td>
                          <td>{String(prism.decision ?? "-")}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </RuntimeCard>

        <RuntimeCard title="Gate Policies Snapshot">
          {gatePolicyQuery.isLoading && <RuntimeLoading message="Carregando gate policies..." />}
          {gatePolicyQuery.isError && <RuntimeError message={(gatePolicyQuery.error as Error).message} />}
          {gatePolicyQuery.data && (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="preview-table">
                <thead>
                  <tr>
                    <th>Stage</th>
                    <th>Enabled</th>
                    <th>Min Score</th>
                    <th>Require Assessment</th>
                  </tr>
                </thead>
                <tbody>
                  {gatePolicyQuery.data.map((policy) => (
                    <tr key={policy.id}>
                      <td>{policy.stage}</td>
                      <td>{policy.isEnabled ? "YES" : "NO"}</td>
                      <td>{policy.minMaturityScore ?? "-"}</td>
                      <td>{policy.requireAssessment ? "YES" : "NO"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </RuntimeCard>
      </div>
    );
  }

  // compliance-rules
  return (
    <div className="space-y-6">
      <RuntimeCard title="Compliance Rules">
        {complianceQuery.isLoading && <RuntimeLoading message="Carregando compliance rules..." />}
        {complianceQuery.isError && <RuntimeError message={(complianceQuery.error as Error).message} />}
        {complianceQuery.data && (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Rule</th>
                  <th>Description</th>
                  <th>Severity</th>
                  <th>Enabled</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {complianceQuery.data.map((rule) => (
                  <tr key={rule.id}>
                    <td>{rule.name}</td>
                    <td>{rule.description || "-"}</td>
                    <td>{rule.severity}</td>
                    <td>{rule.enabled ? "YES" : "NO"}</td>
                    <td>
                      <button
                        className="text-xs text-blue-500 hover:underline"
                        onClick={() => toggleRule.mutate({ id: rule.id, enabled: !rule.enabled })}
                        disabled={toggleRule.isPending}
                      >
                        {rule.enabled ? "Disable" : "Enable"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </RuntimeCard>

      <RuntimeCard title="Create Compliance Rule">
        {createRule.isError && <RuntimeError message={(createRule.error as Error).message} />}
        <div className="grid gap-3 lg:grid-cols-[2fr_2fr_1fr_auto]">
          <input className="form-input" placeholder="Rule name" value={ruleForm.name} onChange={(e) => setRuleForm({ ...ruleForm, name: e.target.value })} />
          <input className="form-input" placeholder="Description" value={ruleForm.description} onChange={(e) => setRuleForm({ ...ruleForm, description: e.target.value })} />
          <select className="form-input" value={ruleForm.severity} onChange={(e) => setRuleForm({ ...ruleForm, severity: e.target.value })}>
            <option value="LOW">LOW</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="HIGH">HIGH</option>
            <option value="CRITICAL">CRITICAL</option>
          </select>
          <button
            className="btn btn-primary"
            disabled={createRule.isPending}
            onClick={() => {
              if (!ruleForm.name.trim()) return;
              createRule.mutate({ name: ruleForm.name.trim(), description: ruleForm.description.trim() || undefined, severity: ruleForm.severity });
              setRuleForm({ name: "", description: "", severity: "MEDIUM" });
            }}
          >
            {createRule.isPending ? "Saving..." : "Add"}
          </button>
        </div>
      </RuntimeCard>
    </div>
  );
};
