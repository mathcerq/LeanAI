"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { leanAiApi, type ConfigureGatePolicyPayload, type GatePolicy } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

const DEPARTMENTS = ["REGULATORY", "FINANCIAL", "COMPLIANCE", "PRODUCT"] as const;

export const GatePoliciesRuntimePanel = () => {
  const queryClient = useQueryClient();
  const stagesQuery = useQuery({ queryKey: ["journey-stages"], queryFn: leanAiApi.listJourneyStages });
  const policiesQuery = useQuery({ queryKey: ["gate-policies"], queryFn: leanAiApi.listGatePolicies });

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<ConfigureGatePolicyPayload>>({});
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState<ConfigureGatePolicyPayload>({
    stage: "GOVERNANCE",
    is_enabled: true,
    min_maturity_score: 70,
    required_approval_departments: ["REGULATORY", "FINANCIAL"],
    require_assessment: true,
    require_business_case_artifacts: true,
    require_executive_decision: false,
  });

  const stageNames = stagesQuery.data?.map((s) => s.name) ?? [
    "IDEA", "STRUCTURE", "AI_ANALYSIS", "BUSINESS_CASE", "GOVERNANCE", "DECISION", "INITIATIVE_BOARD",
  ];

  const configureMutation = useMutation({
    mutationFn: leanAiApi.configureGatePolicy,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["gate-policies"] });
      setShowCreate(false);
      setEditingId(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: leanAiApi.deleteGatePolicy,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["gate-policies"] }),
  });

  const startEdit = (policy: GatePolicy) => {
    setEditingId(policy.id);
    setEditForm({
      stage: policy.stage,
      is_enabled: policy.isEnabled,
      min_maturity_score: policy.minMaturityScore ?? 0,
      required_approval_departments: policy.requiredApprovalDepartments as any,
      require_assessment: policy.requireAssessment,
      require_business_case_artifacts: policy.requireBusinessCaseArtifacts,
      require_executive_decision: policy.requireExecutiveDecision,
    });
  };

  const toggleDept = (dept: string, form: ConfigureGatePolicyPayload, setForm: (f: ConfigureGatePolicyPayload) => void) => {
    const depts = form.required_approval_departments ?? [];
    const has = depts.includes(dept as any);
    setForm({ ...form, required_approval_departments: has ? depts.filter((d) => d !== dept) : [...depts, dept as any] });
  };

  const renderPolicyForm = (form: ConfigureGatePolicyPayload, setForm: (f: ConfigureGatePolicyPayload) => void, onSave: () => void, onCancel: () => void, isPending: boolean) => (
    <div className="space-y-3">
      <div className="grid gap-3 lg:grid-cols-2">
        <select className="form-input" value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value as any })}>
          {stageNames.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <input className="form-input" type="number" value={form.min_maturity_score ?? 0} onChange={(e) => setForm({ ...form, min_maturity_score: Number(e.target.value) })} placeholder="Min maturity score" />
      </div>
      <div className="flex items-center gap-4 text-sm flex-wrap">
        <label className="flex items-center gap-2"><input type="checkbox" checked={form.is_enabled} onChange={(e) => setForm({ ...form, is_enabled: e.target.checked })} /> Enabled</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={form.require_assessment ?? false} onChange={(e) => setForm({ ...form, require_assessment: e.target.checked })} /> Require Assessment</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={form.require_business_case_artifacts ?? false} onChange={(e) => setForm({ ...form, require_business_case_artifacts: e.target.checked })} /> Business Case</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={form.require_executive_decision ?? false} onChange={(e) => setForm({ ...form, require_executive_decision: e.target.checked })} /> Executive Decision</label>
      </div>
      <div className="flex items-center gap-2 text-sm">
        <span className="text-textMuted">Departments:</span>
        {DEPARTMENTS.map((d) => (
          <label key={d} className="flex items-center gap-1">
            <input type="checkbox" checked={(form.required_approval_departments ?? []).includes(d)} onChange={() => toggleDept(d, form, setForm)} />
            {d}
          </label>
        ))}
      </div>
      <div className="flex gap-2">
        <button className="btn btn-primary btn-sm" disabled={isPending} onClick={onSave}>{isPending ? "Saving..." : "Save"}</button>
        <button className="btn btn-ghost btn-sm" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <RuntimeCard title="Gate Policies">
        {policiesQuery.isLoading && <RuntimeLoading message="Loading gate policies..." />}
        {policiesQuery.isError && <RuntimeError message={(policiesQuery.error as Error).message} />}
        {configureMutation.isError && <RuntimeError message={(configureMutation.error as Error).message} />}

        {policiesQuery.data && policiesQuery.data.length > 0 && (
          <div className="space-y-2">
            {policiesQuery.data.map((policy) => (
              <div key={policy.id} className="rounded-lg border border-border p-4">
                {editingId === policy.id ? (
                  renderPolicyForm(
                    editForm as ConfigureGatePolicyPayload,
                    (f) => setEditForm(f),
                    () => configureMutation.mutate(editForm as ConfigureGatePolicyPayload),
                    () => setEditingId(null),
                    configureMutation.isPending,
                  )
                ) : (
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm">{policy.stage}</span>
                        <span className={`badge ${policy.isEnabled ? "badge-green" : "badge-gray"} text-[10px]`}>{policy.isEnabled ? "Enabled" : "Disabled"}</span>
                      </div>
                      <div className="flex gap-4 text-xs text-textMuted mt-1">
                        <span>Min score: {policy.minMaturityScore ?? "-"}</span>
                        <span>Departments: {policy.requiredApprovalDepartments.join(", ") || "None"}</span>
                      </div>
                      <div className="flex gap-3 text-[11px] text-textMuted mt-0.5">
                        {policy.requireAssessment && <span>Assessment</span>}
                        {policy.requireBusinessCaseArtifacts && <span>Business Case</span>}
                        {policy.requireExecutiveDecision && <span>Executive</span>}
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <button className="btn btn-ghost btn-sm" onClick={() => startEdit(policy)}>Edit</button>
                      <button className="btn btn-danger btn-sm" disabled={deleteMutation.isPending} onClick={() => { if (confirm(`Delete policy for ${policy.stage}?`)) deleteMutation.mutate(policy.id); }}>Del</button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </RuntimeCard>

      <RuntimeCard title="Add Gate Policy">
        {showCreate ? (
          renderPolicyForm(
            createForm,
            setCreateForm,
            () => configureMutation.mutate(createForm),
            () => setShowCreate(false),
            configureMutation.isPending,
          )
        ) : (
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>+ Add Gate Policy</button>
        )}
      </RuntimeCard>
    </div>
  );
};
