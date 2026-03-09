"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ApprovalsWidget } from "@/components/dashboard/ApprovalsWidget";
import { KpiCard } from "@/components/dashboard/KpiCard";
import { InitiativesSummaryChart } from "@/components/dashboard/InitiativesSummaryChart";
import { RevenuePipelineChart } from "@/components/dashboard/RevenuePipelineChart";
import { StageScoresChart } from "@/components/dashboard/StageScoresChart";
import { StagePipelineCards } from "@/components/dashboard/StagePipelineCards";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import { useDashboardSummary } from "@/features/dashboard/useDashboardSummary";
import { useEpics } from "@/features/epics/useEpics";
import { mockApprovalQueue } from "@/lib/api/mock-adapters";
import { RoleGuard } from "@/components/layout/RoleGuard";

export default function DashboardPage() {
  const router = useRouter();
  const { outcomesQuery, healthQuery } = useDashboardSummary();
  const { epicsQuery } = useEpics();
  const [stageFilter, setStageFilter] = useState<string | null>(null);
  const [initiativeStageFilter, setInitiativeStageFilter] = useState<string | null>(null);

  const revenueByStage = useMemo(() => {
    const dist = outcomesQuery.data?.stageDistribution ?? {};
    return Object.entries(dist).map(([stage, count]) => ({
      stage: stage.replaceAll("_", " "),
      revenue: Number(count) * 120000,
    }));
  }, [outcomesQuery.data]);

  return (
    <RoleGuard path="/dashboard">
      <div className="portal-grid">
        <PageHeader
          title="Dashboard"
          description="Portfolio overview for product initiatives with AI-powered governance insights."
          howItWorksKey="dashboard"
          actions={<button className="btn btn-primary" onClick={() => router.push("/ai-advisor")}>Open AI Advisor</button>}
        />

        {(outcomesQuery.isLoading || epicsQuery.isLoading) && <LoadingState message="Loading dashboard data..." />}
        {(outcomesQuery.isError || epicsQuery.isError || healthQuery.isError) && (
          <ErrorState
            message={
              (outcomesQuery.error as Error | undefined)?.message
              ?? (epicsQuery.error as Error | undefined)?.message
              ?? (healthQuery.error as Error | undefined)?.message
              ?? "Failed to load dashboard"
            }
          />
        )}

        {outcomesQuery.data && epicsQuery.data && (
          <>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <KpiCard title="Average approval lead time" value="4.8 days" subtitle="Rolling 30-day" />
              <KpiCard title="Approval rate" value="71%" subtitle="Including rework outcomes" />
              <KpiCard title="Potential pipeline revenue" value={`$${(outcomesQuery.data.totals.initiatives * 0.32).toFixed(1)}M`} subtitle="Estimated" />
              <KpiCard title="System health" value={healthQuery.data?.status ?? "Unknown"} subtitle={healthQuery.data?.time ?? "-"} />
            </div>

            <StagePipelineCards stageDistribution={outcomesQuery.data.stageDistribution} />

            <div className="grid gap-4 lg:grid-cols-2">
              <RevenuePipelineChart data={revenueByStage} onStageSelect={setStageFilter} />
              <InitiativesSummaryChart epics={epicsQuery.data} onStageSelect={setInitiativeStageFilter} />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <ApprovalsWidget items={mockApprovalQueue(epicsQuery.data)} stageFilter={stageFilter} />
              {initiativeStageFilter && (
                <StageScoresChart epics={epicsQuery.data} selectedStage={initiativeStageFilter} />
              )}
            </div>
          </>
        )}
      </div>
    </RoleGuard>
  );
}
