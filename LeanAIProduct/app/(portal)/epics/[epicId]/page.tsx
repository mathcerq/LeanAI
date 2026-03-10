"use client";

import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AiAdvisorPanel } from "@/components/ai/AiAdvisorPanel";
import { RoleGuard } from "@/components/layout/RoleGuard";
import { AiInsightsPanel } from "@/components/workspace/AiInsightsPanel";
import { AiScoreCards } from "@/components/workspace/AiScoreCards";
import { ApprovalWorkflowPanel } from "@/components/workspace/ApprovalWorkflowPanel";
import { BusinessCaseForm } from "@/components/workspace/BusinessCaseForm";
import { DecisionInsightsPanel } from "@/components/workspace/DecisionInsightsPanel";
import { DocumentsPanel } from "@/components/workspace/DocumentsPanel";
import { EpicHeader } from "@/components/workspace/EpicHeader";
import { StageArtifactChecklist } from "@/components/workspace/StageArtifactChecklist";
import { OverviewForm } from "@/components/workspace/OverviewForm";
import { RecommendationsPanel } from "@/components/workspace/RecommendationsPanel";
import { WorkspaceTabs } from "@/components/workspace/WorkspaceTabs";
import { ActivityTimeline } from "@/components/workspace/ActivityTimeline";
import { CommentsPanel } from "@/components/workspace/CommentsPanel";
import { TransferOwnerDialog } from "@/components/workspace/TransferOwnerDialog";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import { useDecisionIntelligence } from "@/features/decision-intelligence/useDecisionIntelligence";
import { useEpicById } from "@/features/epics/useEpics";
import { useGovernance } from "@/features/governance/useGovernance";
import { mockApprovalQueue } from "@/lib/api/mock-adapters";
import { portalApi } from "@/lib/api/portal-api";
import { useWorkspaceStore } from "@/stores/workspace-store";

export default function EpicWorkspacePage({ params }: { params: { epicId: string } }) {
  const queryClient = useQueryClient();
  const selectedTab = useWorkspaceStore((s) => s.selectedTab);
  const setUnsavedChanges = useWorkspaceStore((s) => s.setUnsavedChanges);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  const epicQuery = useEpicById(params.epicId);
  const { submitApprovalMutation } = useGovernance();
  const decision = useDecisionIntelligence(params.epicId);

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
                  initiativeType: epic.initiativeType,
                  targetMarket: epic.targetMarket,
                  customerSegment: epic.customerSegment,
                  countryRegion: epic.countryRegion,
                  strategicObjective: epic.strategyAlignment,
                  estimatedRevenue: epic.estimatedRevenue,
                  customerProblem: epic.customerProblem,
                  competitors: epic.competitors,
                }}
                saving={saving}
                saveMsg={saveMsg}
                currentStage={epic.stage}
                onSaveDraft={async (values) => {
                  setSaving(true);
                  setSaveMsg(null);
                  try {
                    const payload = {
                      title: values.initiativeName,
                      description: values.description,
                      strategy_alignment: values.strategicObjective,
                      customer_problem: values.customerProblem,
                      initiative_type: values.initiativeType,
                      target_market: values.targetMarket,
                      customer_segment: values.customerSegment,
                      country_region: values.countryRegion,
                      estimated_revenue: values.estimatedRevenue,
                      competitors: values.competitors,
                    };
                    await portalApi.updateEpic(epic.id, payload);
                    queryClient.invalidateQueries({ queryKey: ["epic", epic.id] });
                    setUnsavedChanges(false);
                    setSaveMsg("Rascunho salvo!");
                    setTimeout(() => setSaveMsg(null), 3000);
                  } catch {
                    setSaveMsg("Erro ao salvar");
                  } finally {
                    setSaving(false);
                  }
                }}
                onAdvance={async (values) => {
                  setSaving(true);
                  setSaveMsg(null);
                  try {
                    const payload = {
                      title: values.initiativeName,
                      description: values.description,
                      market_opportunity: values.strategicObjective,
                      strategy_alignment: values.strategicObjective,
                      customer_problem: values.customerProblem,
                      initiative_type: values.initiativeType,
                      target_market: values.targetMarket,
                      customer_segment: values.customerSegment,
                      country_region: values.countryRegion,
                      estimated_revenue: values.estimatedRevenue,
                      competitors: values.competitors,
                    };
                    await portalApi.updateEpic(epic.id, payload);
                    if (epic.stage === "IDEA") {
                      await portalApi.structureEpic(epic.id, payload);
                    } else {
                      await portalApi.advanceEpic(epic.id);
                    }
                    queryClient.invalidateQueries({ queryKey: ["epic", epic.id] });
                    queryClient.invalidateQueries({ queryKey: ["my-epics"] });
                    queryClient.invalidateQueries({ queryKey: ["epics"] });
                    setUnsavedChanges(false);
                    setSaveMsg("Stage avançado!");
                    setTimeout(() => setSaveMsg(null), 3000);
                  } catch {
                    setSaveMsg("Erro ao avançar");
                  } finally {
                    setSaving(false);
                  }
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
                      { label: "Viability Score", value: epic.maturityScore ?? 0, trend: "flat" },
                      { label: "Risk Score", value: 0, trend: "flat" },
                      { label: "Confidence", value: 0, trend: "flat" },
                    ]}
                  />
                )}

                {/* Action Button */}
                <div className="flex gap-2 flex-wrap">
                  <button
                    className="btn btn-primary"
                    disabled={decision.analyzeMutation.isPending}
                    onClick={() => decision.analyzeMutation.mutate()}
                  >
                    {decision.analyzeMutation.isPending ? "Running AI Analysis..." : "Run AI Analysis"}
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
                {decision.insights.length === 0 && <AiInsightsPanel assessment={null} />}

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

            {selectedTab === "Business Case" && <BusinessCaseForm />}

            {selectedTab === "Documents" && (
              <>
                <DocumentsPanel epicId={epic.id} />
                <StageArtifactChecklist epicId={epic.id} currentStage={epic.stage ?? "IDEA"} />
                <ApprovalWorkflowPanel
                  approvals={approvals}
                  onApprove={(item) => submitApprovalMutation.mutate({ epicId: item.epicId, department: item.department, status: "APPROVED" })}
                  onReject={(item) => submitApprovalMutation.mutate({ epicId: item.epicId, department: item.department, status: "REJECTED" })}
                  onRequestChanges={(item) => submitApprovalMutation.mutate({ epicId: item.epicId, department: item.department, status: "REQUEST_CHANGES" })}
                />
              </>
            )}
            {selectedTab === "Activity" && <ActivityTimeline epicId={params.epicId} />}
          </div>

          {/* Right Panel */}
          {selectedTab === "Overview" && (
            <CommentsPanel epicId={params.epicId} />
          )}
          {selectedTab === "AI Analysis" && (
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
          )}
          {(selectedTab === "Business Case" || selectedTab === "Documents") && (
            <AiAdvisorPanel epicId={params.epicId} />
          )}
        </div>
      </div>
    </RoleGuard>
  );
}
