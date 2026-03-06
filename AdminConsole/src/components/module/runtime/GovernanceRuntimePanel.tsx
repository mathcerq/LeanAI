"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { leanAiApi } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

type GovernancePath = "/governance/prism-policies" | "/governance/compliance-rules";

interface ComplianceCheck {
  id: string;
  rule: string;
  owner: string;
  status: "ACTIVE" | "DRAFT" | "DISABLED";
  frequency: "REALTIME" | "DAILY" | "WEEKLY";
}

const seedChecks: ComplianceCheck[] = [
  { id: "cmp-01", rule: "All HIGH risk access must require REVIEW decision", owner: "Governance", status: "ACTIVE", frequency: "REALTIME" },
  { id: "cmp-02", rule: "Business case artifacts required before DECISION", owner: "Portfolio", status: "ACTIVE", frequency: "DAILY" },
  { id: "cmp-03", rule: "Inactive resources cannot be mapped to new services", owner: "AI Platform", status: "DRAFT", frequency: "REALTIME" },
];

export const GovernanceRuntimePanel = ({ path }: { path: string }) => {
  const selectedPath = path as GovernancePath;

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

  const [checks, setChecks] = useState<ComplianceCheck[]>(seedChecks);
  const [checkForm, setCheckForm] = useState({ rule: "", owner: "Governance", frequency: "DAILY" as ComplianceCheck["frequency"] });

  if (selectedPath === "/governance/prism-policies") {
    return (
      <div className="space-y-6">
        <RuntimeCard title="PRiSM Policy Monitor (real logs)">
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
                    <tr>
                      <td colSpan={5}>Sem logs PRiSM registrados ainda.</td>
                    </tr>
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

        <RuntimeCard title="Gate Policies Snapshot (real)">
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

  return (
    <div className="space-y-6">
      <RuntimeCard title="Compliance Checks">
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="preview-table">
            <thead>
              <tr>
                <th>Rule</th>
                <th>Owner</th>
                <th>Status</th>
                <th>Frequency</th>
              </tr>
            </thead>
            <tbody>
              {checks.map((check) => (
                <tr key={check.id}>
                  <td>{check.rule}</td>
                  <td>{check.owner}</td>
                  <td>{check.status}</td>
                  <td>{check.frequency}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </RuntimeCard>

      <RuntimeCard title="Create Compliance Rule">
        <div className="grid gap-3 lg:grid-cols-[2fr_1fr_1fr_auto]">
          <input className="form-input" placeholder="Rule" value={checkForm.rule} onChange={(e) => setCheckForm({ ...checkForm, rule: e.target.value })} />
          <input className="form-input" placeholder="Owner" value={checkForm.owner} onChange={(e) => setCheckForm({ ...checkForm, owner: e.target.value })} />
          <select className="form-input" value={checkForm.frequency} onChange={(e) => setCheckForm({ ...checkForm, frequency: e.target.value as ComplianceCheck["frequency"] })}>
            <option value="REALTIME">REALTIME</option>
            <option value="DAILY">DAILY</option>
            <option value="WEEKLY">WEEKLY</option>
          </select>
          <button
            className="btn btn-primary"
            onClick={() => {
              if (!checkForm.rule.trim()) return;
              setChecks((prev) => [
                {
                  id: `cmp-${String(prev.length + 1).padStart(2, "0")}`,
                  rule: checkForm.rule.trim(),
                  owner: checkForm.owner.trim() || "Governance",
                  status: "DRAFT",
                  frequency: checkForm.frequency,
                },
                ...prev,
              ]);
              setCheckForm({ rule: "", owner: "Governance", frequency: "DAILY" });
            }}
          >
            Add
          </button>
        </div>
      </RuntimeCard>
    </div>
  );
};
