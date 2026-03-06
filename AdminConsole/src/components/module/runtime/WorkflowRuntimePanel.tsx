"use client";

import { useState } from "react";
import { RuntimeCard } from "@/components/module/runtime/RuntimeHelpers";

type WorkflowPath = "/workflow/stages" | "/workflow/transitions" | "/workflow/stage-artifacts";

type Stage = "IDEA" | "STRUCTURE" | "AI_ANALYSIS" | "BUSINESS_CASE" | "GOVERNANCE" | "DECISION" | "INITIATIVE_BOARD";

interface TransitionRule {
  id: string;
  from: Stage;
  to: Stage;
  condition: string;
}

interface StageArtifact {
  id: string;
  stage: Stage;
  artifact: string;
  required: boolean;
}

const stages: Stage[] = ["IDEA", "STRUCTURE", "AI_ANALYSIS", "BUSINESS_CASE", "GOVERNANCE", "DECISION", "INITIATIVE_BOARD"];

const seedTransitions: TransitionRule[] = [
  { id: "trn-01", from: "IDEA", to: "STRUCTURE", condition: "basic fields completed" },
  { id: "trn-02", from: "STRUCTURE", to: "AI_ANALYSIS", condition: "strategy alignment provided" },
  { id: "trn-03", from: "GOVERNANCE", to: "DECISION", condition: "required approvals completed" },
];

const seedArtifacts: StageArtifact[] = [
  { id: "art-01", stage: "BUSINESS_CASE", artifact: "BUSINESS_CASE", required: true },
  { id: "art-02", stage: "BUSINESS_CASE", artifact: "FINANCIAL_MODEL", required: true },
  { id: "art-03", stage: "AI_ANALYSIS", artifact: "RISK_ASSESSMENT", required: true },
  { id: "art-04", stage: "GOVERNANCE", artifact: "APPROVALS_SUMMARY", required: true },
];

export const WorkflowRuntimePanel = ({ path }: { path: string }) => {
  const [transitionRules, setTransitionRules] = useState<TransitionRule[]>(seedTransitions);
  const [stageArtifacts, setStageArtifacts] = useState<StageArtifact[]>(seedArtifacts);

  const [transitionForm, setTransitionForm] = useState({
    from: "IDEA" as Stage,
    to: "STRUCTURE" as Stage,
    condition: "",
  });

  const [artifactForm, setArtifactForm] = useState({
    stage: "BUSINESS_CASE" as Stage,
    artifact: "",
    required: true,
  });

  if ((path as WorkflowPath) === "/workflow/stages") {
    return (
      <RuntimeCard title="Stage Editor">
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="preview-table">
            <thead>
              <tr>
                <th>Stage</th>
                <th>Order</th>
                <th>Owner Scope</th>
                <th>Default Gate</th>
              </tr>
            </thead>
            <tbody>
              {stages.map((stage, index) => (
                <tr key={stage}>
                  <td>{stage}</td>
                  <td>{index + 1}</td>
                  <td>
                    {stage === "IDEA" && "Product/Marketing"}
                    {stage === "STRUCTURE" && "Business Owner"}
                    {stage === "AI_ANALYSIS" && "AI Layer"}
                    {stage === "BUSINESS_CASE" && "Portfolio Office"}
                    {stage === "GOVERNANCE" && "Governance Board"}
                    {stage === "DECISION" && "Executives"}
                    {stage === "INITIATIVE_BOARD" && "Initiative Board"}
                  </td>
                  <td>{stage === "GOVERNANCE" || stage === "DECISION" ? "Required" : "Optional"}</td>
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
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>From</th>
                  <th>To</th>
                  <th>Condition</th>
                </tr>
              </thead>
              <tbody>
                {transitionRules.map((rule) => (
                  <tr key={rule.id}>
                    <td>{rule.from}</td>
                    <td>{rule.to}</td>
                    <td>{rule.condition}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </RuntimeCard>

        <RuntimeCard title="Add Transition Rule">
          <div className="grid gap-3 lg:grid-cols-[1fr_1fr_2fr_auto]">
            <select className="form-input" value={transitionForm.from} onChange={(e) => setTransitionForm({ ...transitionForm, from: e.target.value as Stage })}>
              {stages.map((stage) => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </select>
            <select className="form-input" value={transitionForm.to} onChange={(e) => setTransitionForm({ ...transitionForm, to: e.target.value as Stage })}>
              {stages.map((stage) => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </select>
            <input
              className="form-input"
              placeholder="Condition"
              value={transitionForm.condition}
              onChange={(e) => setTransitionForm({ ...transitionForm, condition: e.target.value })}
            />
            <button
              className="btn btn-primary"
              onClick={() => {
                if (!transitionForm.condition.trim()) return;
                setTransitionRules((prev) => [
                  {
                    id: `trn-${String(prev.length + 1).padStart(2, "0")}`,
                    from: transitionForm.from,
                    to: transitionForm.to,
                    condition: transitionForm.condition.trim(),
                  },
                  ...prev,
                ]);
                setTransitionForm({ from: "IDEA", to: "STRUCTURE", condition: "" });
              }}
            >
              Add
            </button>
          </div>
        </RuntimeCard>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <RuntimeCard title="Stage Artifacts">
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="preview-table">
            <thead>
              <tr>
                <th>Stage</th>
                <th>Artifact</th>
                <th>Required</th>
              </tr>
            </thead>
            <tbody>
              {stageArtifacts.map((item) => (
                <tr key={item.id}>
                  <td>{item.stage}</td>
                  <td>{item.artifact}</td>
                  <td>{item.required ? "YES" : "NO"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </RuntimeCard>

      <RuntimeCard title="Configure Artifact Requirement">
        <div className="grid gap-3 lg:grid-cols-[1fr_2fr_auto_auto]">
          <select className="form-input" value={artifactForm.stage} onChange={(e) => setArtifactForm({ ...artifactForm, stage: e.target.value as Stage })}>
            {stages.map((stage) => (
              <option key={stage} value={stage}>
                {stage}
              </option>
            ))}
          </select>
          <input
            className="form-input"
            placeholder="Artifact name"
            value={artifactForm.artifact}
            onChange={(e) => setArtifactForm({ ...artifactForm, artifact: e.target.value })}
          />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={artifactForm.required} onChange={(e) => setArtifactForm({ ...artifactForm, required: e.target.checked })} />
            Required
          </label>
          <button
            className="btn btn-primary"
            onClick={() => {
              if (!artifactForm.artifact.trim()) return;
              setStageArtifacts((prev) => [
                {
                  id: `art-${String(prev.length + 1).padStart(2, "0")}`,
                  stage: artifactForm.stage,
                  artifact: artifactForm.artifact.trim(),
                  required: artifactForm.required,
                },
                ...prev,
              ]);
              setArtifactForm({ stage: "BUSINESS_CASE", artifact: "", required: true });
            }}
          >
            Save
          </button>
        </div>
      </RuntimeCard>
    </div>
  );
};
