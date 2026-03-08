"use client";

import { useMemo, useState } from "react";
import { AiAdvisorPanel } from "@/components/ai/AiAdvisorPanel";
import { RoleGuard } from "@/components/layout/RoleGuard";
import { AiInsightsPanel } from "@/components/workspace/AiInsightsPanel";
import { AiScoreCards } from "@/components/workspace/AiScoreCards";
import { ApprovalWorkflowPanel } from "@/components/workspace/ApprovalWorkflowPanel";
import { BusinessCaseForm } from "@/components/workspace/BusinessCaseForm";
import { DecisionInsightsPanel } from "@/components/workspace/DecisionInsightsPanel";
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
import { useDecisionIntelligence } from "@/features/decision-intelligence/useDecisionIntelligence";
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
  const decision = useDecisionIntelligence(params.epicId);

  const [assessment, setAssessment] = useState<AiAssessment | null>(null);

  const approvals = useMemo(() => {
    const epic = epicQuery.data;
    if (!epic) return [];
    return mockApprovalQueue([epic]);
  }, [epicQuery.data]);

  if (epicQuery.isLoading) return <LoadingState message="Loading epic workspace..." />;
  if (epicQuery.isError || !epicQuery.data) return <ErrorState message={(epicQuery.error as Error | undefined)?.message ?? "Epic not found"} />;

  const epic = epicQuery.data;
  const latestRun = decision.runs[0];
  const riskMeta = decision.scores?.scoringMetadata as Record<string, Record<string, Record<string, number>>> | undefined;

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
                {/* Decision Intelligence Score Cards */}
                {decision.scores ? (
                  <AiScoreCards
                    cards={[
                      { label: "Viability Score", value: decision.scores.viabilityScore, trend: "up" },
                      { label: "Market", value: decision.scores.marketScore, trend: "up" },
                      { label: "Risk Level", value: decision.scores.riskScore, trend: decision.scores.riskScore >= 70 ? "up" : "flat" },
                      { label: "Confidence", value: decision.scores.confidenceScore, trend: "flat" },
                    ]}
                  />
                ) : (
                  <AiScoreCards
                    cards={[
                      { label: "Viability Score", value: assessment?.score ?? epic.maturityScore ?? 0, trend: "flat" },
                      { label: "Risk Score", value: assessment ? Math.max(100 - assessment.score, 20) : 0, trend: "flat" },
                      { label: "Confidence", value: assessment ? Math.min(assessment.score + 8, 95) : 0, trend: "flat" },
                    ]}
                  />
                )}

                {/* Action Buttons */}
                <div className="flex gap-2 flex-wrap">
                  <button
                    className="btn btn-primary"
                    disabled={decision.analyzeMutation.isPending}
                    onClick={() => decision.analyzeMutation.mutate()}
                  >
                    {decision.analyzeMutation.isPending ? "Running Decision Analysis..." : "Run AI Analysis"}
                  </button>
                  <button
                    className="btn btn-ghost"
                    disabled={runAnalysisMutation.isPending}
                    onClick={() => runAnalysisMutation.mutateAsync(epic.id).then(setAssessment).catch(() => {})}
                  >
                    {runAnalysisMutation.isPending ? "Running..." : "Legacy Assessment"}
                  </button>
                </div>

                {/* AI Execution Timeline */}
                {decision.runs.length > 0 && (
                  <section className="section-card p-4">
                    <h3 className="text-lg font-semibold mb-3">AI Execution Timeline</h3>
                    <div className="space-y-0">
                      {decision.runs.slice(0, 5).map((run) => (
                        <div key={run.id} className="flex items-center gap-3 text-sm py-2.5 border-b border-border/50 last:border-0">
                          <span className={`w-2 h-2 rounded-full flex-shrink-0 ${run.status === "completed" ? "bg-green-500" : run.status === "failed" ? "bg-red-500" : "bg-yellow-500 animate-pulse"}`} />
                          <span className="text-textDim font-medium">{run.analysisType.charAt(0).toUpperCase() + run.analysisType.slice(1)}Analysis</span>
                          <span className="text-xs text-textMuted">executed</span>
                          <span className="text-textMuted text-xs ml-auto">
                            {run.finishedAt ? new Date(run.finishedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "--:--"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* AI Generated Insights */}
                {decision.insights.length > 0 && (
                  <section className="section-card p-4">
                    <h3 className="text-lg font-semibold mb-3">
                      AI Generated Insights <span className="badge badge-blue ml-2">{decision.insights.length}</span>
                    </h3>
                    <div className="space-y-3">
                      {decision.insights.map((insight) => {
                        const colorMap: Record<string, string> = {
                          risk: "border-red-500/40 bg-red-500/5",
                          opportunity: "border-green-500/40 bg-green-500/5",
                          recommendation: "border-blue-500/40 bg-blue-500/5",
                          warning: "border-yellow-500/40 bg-yellow-500/5",
                        };
                        const iconMap: Record<string, string> = { risk: "!", opportunity: "+", recommendation: "i", warning: "!" };
                        return (
                          <div key={insight.id} className={`border rounded-lg p-3 ${colorMap[insight.insightType] ?? "border-border"}`}>
                            <div className="flex items-start gap-2">
                              <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0 mt-0.5 border ${colorMap[insight.insightType] ?? ""}`}>
                                {iconMap[insight.insightType] ?? "?"}
                              </span>
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-semibold uppercase tracking-wide text-textMuted">{insight.insightType}</span>
                                  <span className="text-[10px] text-textMuted">Confidence: {Math.round(insight.confidence)}%</span>
                                </div>
                                <p className="text-sm font-medium mt-0.5">{insight.title}</p>
                                <p className="text-xs text-textDim mt-1">{insight.content}</p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Legacy Assessment Insights */}
                {decision.insights.length === 0 && <AiInsightsPanel assessment={assessment ?? null} />}

                {/* Evidence Used */}
                {decision.scores && (
                  <section className="section-card p-4">
                    <h3 className="text-lg font-semibold mb-3">Evidence Used</h3>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-lg border border-border/50 p-3">
                        <p className="text-xs text-textMuted uppercase tracking-wide">Epic Description</p>
                        <p className="text-sm text-textDim mt-1">{epic.description ? "Analyzed" : "Not available"}</p>
                      </div>
                      <div className="rounded-lg border border-border/50 p-3">
                        <p className="text-xs text-textMuted uppercase tracking-wide">Market Data</p>
                        <p className="text-sm text-textDim mt-1">{epic.marketOpportunity ? "Included" : "Not provided"}</p>
                      </div>
                      <div className="rounded-lg border border-border/50 p-3">
                        <p className="text-xs text-textMuted uppercase tracking-wide">Artifacts</p>
                        <p className="text-sm text-textDim mt-1">{riskMeta?.riskMetadata?.heuristicFactors?.artifacts ?? 0} documents</p>
                      </div>
                      <div className="rounded-lg border border-border/50 p-3">
                        <p className="text-xs text-textMuted uppercase tracking-wide">Governance</p>
                        <p className="text-sm text-textDim mt-1">{riskMeta?.riskMetadata?.heuristicFactors?.approvals ?? 0} approvals</p>
                      </div>
                    </div>
                  </section>
                )}

                {/* Recommendations */}
                <RecommendationsPanel
                  items={
                    decision.insights.filter((i) => i.insightType === "recommendation" || i.insightType === "warning").length > 0
                      ? decision.insights.filter((i) => i.insightType === "recommendation" || i.insightType === "warning").map((i) => i.content)
                      : [
                          "Run AI Analysis to get personalized recommendations.",
                          "Upload supporting artifacts for better accuracy.",
                          "Complete all epic fields for higher confidence scores.",
                        ]
                  }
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

          {/* Right Panel: Decision Insights on AI Analysis tab, AI Advisor on other tabs */}
          {selectedTab === "AI Analysis" ? (
            <DecisionInsightsPanel
              scores={decision.scores}
              insights={decision.insights}
              runs={decision.runs}
              isLoading={decision.isLoading}
              isAnalyzing={decision.analyzeMutation.isPending}
              onRunAnalysis={() => decision.analyzeMutation.mutate()}
              artifactsCount={riskMeta?.riskMetadata?.heuristicFactors?.artifacts ?? 0}
              executionTimeMs={latestRun?.finishedAt && latestRun?.startedAt ? new Date(latestRun.finishedAt).getTime() - new Date(latestRun.startedAt).getTime() : undefined}
            />
          ) : (
            <AiAdvisorPanel epicId={params.epicId} />
          )}
        </div>
      </div>
    </RoleGuard>
  );
}
