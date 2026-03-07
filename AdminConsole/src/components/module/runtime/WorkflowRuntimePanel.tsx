"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { leanAiApi } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

type WorkflowPath = "/workflow/stages" | "/workflow/transitions" | "/workflow/stage-artifacts";

const stages = ["IDEA", "STRUCTURE", "AI_ANALYSIS", "BUSINESS_CASE", "GOVERNANCE", "DECISION", "INITIATIVE_BOARD"] as const;

export const WorkflowRuntimePanel = ({ path }: { path: string }) => {
  const queryClient = useQueryClient();

  const transitionsQuery = useQuery({
    queryKey: ["workflow-transitions"],
    queryFn: leanAiApi.listWorkflowTransitions,
    enabled: path === "/workflow/stages" || path === "/workflow/transitions",
  });

  const artifactsQuery = useQuery({
    queryKey: ["workflow-stage-artifacts"],
    queryFn: leanAiApi.listWorkflowStageArtifacts,
    enabled: path === "/workflow/stages" || path === "/workflow/stage-artifacts",
  });

  const [transitionForm, setTransitionForm] = useState({ from_stage: "IDEA", to_stage: "STRUCTURE", condition: "" });
  const [artifactForm, setArtifactForm] = useState({ stage: "BUSINESS_CASE", artifact_type: "", required: true, description: "" });

  const createTransition = useMutation({
    mutationFn: leanAiApi.createWorkflowTransition,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["workflow-transitions"] }),
  });

  const createArtifact = useMutation({
    mutationFn: leanAiApi.createWorkflowStageArtifact,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["workflow-stage-artifacts"] }),
  });

  if ((path as WorkflowPath) === "/workflow/stages") {
    const transitionCount: Record<string, number> = {};
    const artifactCount: Record<string, number> = {};
    transitionsQuery.data?.forEach((t) => { transitionCount[t.from_stage] = (transitionCount[t.from_stage] ?? 0) + 1; });
    artifactsQuery.data?.forEach((a) => { artifactCount[a.stage] = (artifactCount[a.stage] ?? 0) + 1; });

    return (
      <RuntimeCard title="Stage Editor">
        {(transitionsQuery.isLoading || artifactsQuery.isLoading) && <RuntimeLoading message="Carregando stages..." />}
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="preview-table">
            <thead>
              <tr>
                <th>Stage</th>
                <th>Order</th>
                <th>Transitions Out</th>
                <th>Required Artifacts</th>
              </tr>
            </thead>
            <tbody>
              {stages.map((stage, index) => (
                <tr key={stage}>
                  <td>{stage}</td>
                  <td>{index + 1}</td>
                  <td>{transitionCount[stage] ?? 0}</td>
                  <td>{artifactCount[stage] ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </RuntimeCard>
    );
  }

  if ((path as WorkflowPath) === "/workflow/transitions") {
    return (
      <div className="space-y-6">
        <RuntimeCard title="Transition Rules">
          {transitionsQuery.isLoading && <RuntimeLoading message="Carregando transitions..." />}
          {transitionsQuery.isError && <RuntimeError message={(transitionsQuery.error as Error).message} />}
          {transitionsQuery.data && (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="preview-table">
                <thead>
                  <tr>
                    <th>From</th>
                    <th>To</th>
                    <th>Condition</th>
                    <th>Auto</th>
                  </tr>
                </thead>
                <tbody>
                  {transitionsQuery.data.map((rule) => (
                    <tr key={rule.id}>
                      <td>{rule.from_stage}</td>
                      <td>{rule.to_stage}</td>
                      <td>{rule.condition || "-"}</td>
                      <td>{rule.auto ? "YES" : "NO"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </RuntimeCard>

        <RuntimeCard title="Add Transition Rule">
          {createTransition.isError && <RuntimeError message={(createTransition.error as Error).message} />}
          <div className="grid gap-3 lg:grid-cols-[1fr_1fr_2fr_auto]">
            <select className="form-input" value={transitionForm.from_stage} onChange={(e) => setTransitionForm({ ...transitionForm, from_stage: e.target.value })}>
              {stages.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select className="form-input" value={transitionForm.to_stage} onChange={(e) => setTransitionForm({ ...transitionForm, to_stage: e.target.value })}>
              {stages.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <input className="form-input" placeholder="Condition" value={transitionForm.condition} onChange={(e) => setTransitionForm({ ...transitionForm, condition: e.target.value })} />
            <button
              className="btn btn-primary"
              disabled={createTransition.isPending}
              onClick={() => {
                if (!transitionForm.condition.trim()) return;
                createTransition.mutate(transitionForm);
                setTransitionForm({ from_stage: "IDEA", to_stage: "STRUCTURE", condition: "" });
              }}
            >
              {createTransition.isPending ? "Saving..." : "Add"}
            </button>
          </div>
        </RuntimeCard>
      </div>
    );
  }

  // stage-artifacts
  return (
    <div className="space-y-6">
      <RuntimeCard title="Stage Artifacts">
        {artifactsQuery.isLoading && <RuntimeLoading message="Carregando artifacts..." />}
        {artifactsQuery.isError && <RuntimeError message={(artifactsQuery.error as Error).message} />}
        {artifactsQuery.data && (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Stage</th>
                  <th>Artifact Type</th>
                  <th>Required</th>
                  <th>Description</th>
                </tr>
              </thead>
              <tbody>
                {artifactsQuery.data.map((item) => (
                  <tr key={item.id}>
                    <td>{item.stage}</td>
                    <td>{item.artifact_type}</td>
                    <td>{item.required ? "YES" : "NO"}</td>
                    <td>{item.description || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </RuntimeCard>

      <RuntimeCard title="Configure Artifact Requirement">
        {createArtifact.isError && <RuntimeError message={(createArtifact.error as Error).message} />}
        <div className="grid gap-3 lg:grid-cols-[1fr_1fr_2fr_auto_auto]">
          <select className="form-input" value={artifactForm.stage} onChange={(e) => setArtifactForm({ ...artifactForm, stage: e.target.value })}>
            {stages.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <input className="form-input" placeholder="Artifact type" value={artifactForm.artifact_type} onChange={(e) => setArtifactForm({ ...artifactForm, artifact_type: e.target.value })} />
          <input className="form-input" placeholder="Description" value={artifactForm.description} onChange={(e) => setArtifactForm({ ...artifactForm, description: e.target.value })} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={artifactForm.required} onChange={(e) => setArtifactForm({ ...artifactForm, required: e.target.checked })} />
            Required
          </label>
          <button
            className="btn btn-primary"
            disabled={createArtifact.isPending}
            onClick={() => {
              if (!artifactForm.artifact_type.trim()) return;
              createArtifact.mutate(artifactForm);
              setArtifactForm({ stage: "BUSINESS_CASE", artifact_type: "", required: true, description: "" });
            }}
          >
            {createArtifact.isPending ? "Saving..." : "Save"}
          </button>
        </div>
      </RuntimeCard>
    </div>
  );
};
