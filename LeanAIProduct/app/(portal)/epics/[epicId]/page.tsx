"use client";

import { useMemo, useState } from "react";
import { AiAdvisorPanel } from "@/components/ai/AiAdvisorPanel";
import { RoleGuard } from "@/components/layout/RoleGuard";
import { AiInsightsPanel } from "@/components/workspace/AiInsightsPanel";
import { AiScoreCards } from "@/components/workspace/AiScoreCards";
import { ApprovalWorkflowPanel } from "@/components/workspace/ApprovalWorkflowPanel";
import { BusinessCaseForm } from "@/components/workspace/BusinessCaseForm";
import { DocumentsPanel } from "@/components/workspace/DocumentsPanel";
import { EpicHeader } from "@/components/workspace/EpicHeader";
import { InitiativeParticipationPanel } from "@/components/workspace/InitiativeParticipationPanel";
import { OverviewForm } from "@/components/workspace/OverviewForm";
import { RecommendationsPanel } from "@/components/workspace/RecommendationsPanel";
import { WorkspaceTabs } from "@/components/workspace/WorkspaceTabs";
import { ActivityTimeline } from "@/components/workspace/ActivityTimeline";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import { useAiAnalysis } from "@/features/ai-analysis/useAiAnalysis";
import { useBusinessCase } from "@/features/business-case/useBusinessCase";
import { useEpicById } from "@/features/epics/useEpics";
import { useGovernance } from "@/features/governance/useGovernance";
import { useInitiativeBoard } from "@/features/initiative-board/useInitiativeBoard";
import { mockApprovalQueue } from "@/lib/api/mock-adapters";
import { useWorkspaceStore } from "@/stores/workspace-store";
import type { AiAssessment } from "@/types/analysis";

export default function EpicWorkspacePage({ params }: { params: { epicId: string } }) {
  const selectedTab = useWorkspaceStore((s) => s.selectedTab);
  const saveDraft = useWorkspaceStore((s) => s.saveDraft);
  const setUnsavedChanges = useWorkspaceStore((s) => s.setUnsavedChanges);

  const epicQuery = useEpicById(params.epicId);
  const { runAnalysisMutation } = useAiAnalysis();
  const { generateBusinessCaseMutation } = useBusinessCase();
  const { submitApprovalMutation, recordDecisionMutation } = useGovernance();
  const { initiativesQuery, joinMutation } = useInitiativeBoard();

  const [assessment, setAssessment] = useState<AiAssessment | null>(null);

  const approvals = useMemo(() => {
    const epic = epicQuery.data;
    if (!epic) return [];
    return mockApprovalQueue([epic]);
  }, [epicQuery.data]);

  if (epicQuery.isLoading) return <LoadingState message="Loading epic workspace..." />;
  if (epicQuery.isError || !epicQuery.data) return <ErrorState message={(epicQuery.error as Error | undefined)?.message ?? "Epic not found"} />;

  const epic = epicQuery.data;

  return (
    <RoleGuard path="/epics">
      <div className="portal-grid">
        <EpicHeader epic={epic} />
        <WorkspaceTabs />

        <div className="portal-workspace-grid">
          <div className="space-y-4">
            {selectedTab === "Overview" && (
              <OverviewForm
                defaultValues={{
                  initiativeName: epic.title,
                  description: epic.description,
                  targetMarket: epic.targetMarket,
                  customerSegment: epic.customerSegment,
                  strategicObjective: epic.strategyAlignment,
                  estimatedRevenue: epic.estimatedRevenue,
                  customerProblem: epic.customerProblem,
                }}
                onSaveDraft={(values, files) => {
                  saveDraft(epic.id, { ...values, fileCount: files.length });
                  setUnsavedChanges(false);
                }}
                onAdvance={(values, files) => {
                  saveDraft(epic.id, { ...values, fileCount: files.length, action: "advance" });
                }}
              />
            )}

            {selectedTab === "AI Analysis" && (
              <>
                <AiScoreCards
                  cards={[
                    { label: "Viability Score", value: assessment?.score ?? epic.maturityScore ?? 72, trend: "up" },
                    { label: "Risk Score", value: assessment ? Math.max(100 - assessment.score, 20) : 42, trend: "flat" },
                    { label: "Confidence Score", value: assessment ? Math.min(assessment.score + 8, 95) : 80, trend: "up" },
                  ]}
                />

                <div className="flex gap-2">
                  <button
                    className="btn btn-primary"
                    disabled={runAnalysisMutation.isPending}
                    onClick={async () => {
                      const result = await runAnalysisMutation.mutateAsync(epic.id);
                      setAssessment(result);
                    }}
                  >
                    {runAnalysisMutation.isPending ? "Running analysis..." : "Run AI Analysis"}
                  </button>
                  <button className="btn btn-ghost">Send to Business Case</button>
                </div>

                <AiInsightsPanel assessment={assessment ?? null} />
                <RecommendationsPanel
                  items={[
                    "Validate competitor pricing strategy with telecom segment data.",
                    "Strengthen regulatory controls for data retention and consent.",
                    "Refine implementation complexity assumptions with architecture team.",
                  ]}
                />
              </>
            )}

            {selectedTab === "Business Case" && (
              <BusinessCaseForm
                onGenerate={() => generateBusinessCaseMutation.mutate(epic.id)}
                onSubmitGovernance={() => {
                  submitApprovalMutation.mutate({
                    epicId: epic.id,
                    department: "PRODUCT",
                    status: "APPROVED",
                    comments: "Ready for governance review",
                  });
                }}
              />
            )}

            {selectedTab === "Governance" && (
              <ApprovalWorkflowPanel
                approvals={approvals}
                onApprove={(item) => submitApprovalMutation.mutate({ epicId: item.epicId, department: item.department, status: "APPROVED" })}
                onReject={(item) => submitApprovalMutation.mutate({ epicId: item.epicId, department: item.department, status: "REJECTED" })}
                onRequestChanges={(item) => submitApprovalMutation.mutate({ epicId: item.epicId, department: item.department, status: "REQUEST_CHANGES" })}
              />
            )}

            {selectedTab === "Documents" && <DocumentsPanel />}
            {selectedTab === "Activity" && <ActivityTimeline />}

            {selectedTab === "Initiative Board" && (
              <InitiativeParticipationPanel
                onJoin={(teamId, stage) => {
                  const initiative = initiativesQuery.data?.find((item) => item.epicId === epic.id) ?? initiativesQuery.data?.[0];
                  if (!initiative) {
                    recordDecisionMutation.mutate({ epicId: epic.id, decision: "APPROVED", comments: "Published from portal workspace" });
                    return;
                  }
                  joinMutation.mutate({ initiativeId: initiative.id, teamId, stage });
                }}
              />
            )}
          </div>

          <AiAdvisorPanel />
        </div>
      </div>
    </RoleGuard>
  );
}
