"use client";

import { useQuery } from "@tanstack/react-query";
import { leanAiApi } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

export const DashboardRuntimePanel = () => {
  const insightsQuery = useQuery({ queryKey: ["outcome-insights"], queryFn: leanAiApi.getOutcomeInsights });
  const metricsQuery = useQuery({ queryKey: ["system-metrics-dashboard"], queryFn: leanAiApi.getSystemMetrics });
  const healthQuery = useQuery({ queryKey: ["health-live-dashboard"], queryFn: leanAiApi.healthLive, refetchInterval: 30000 });

  return (
    <div className="space-y-6">
      {/* Health Indicator */}
      <RuntimeCard title="System Health">
        <div className="flex items-center gap-4">
          <div className={`w-3 h-3 rounded-full ${healthQuery.data?.status === "ok" ? "bg-green-500" : "bg-red-500"}`} />
          <span className="text-sm font-medium">{healthQuery.data?.status === "ok" ? "All systems operational" : healthQuery.isError ? "API unreachable" : "Checking..."}</span>
          {healthQuery.data?.time && <span className="text-xs text-textMuted">{healthQuery.data.time}</span>}
        </div>
      </RuntimeCard>

      {/* KPI Cards */}
      <RuntimeCard title="Portfolio KPIs">
        {insightsQuery.isLoading && <RuntimeLoading message="Carregando insights..." />}
        {insightsQuery.isError && <RuntimeError message={(insightsQuery.error as Error).message} />}
        {insightsQuery.data && (
          <div className="grid gap-3 md:grid-cols-5">
            <div className="preview-card !w-full !p-4"><div className="text-xs text-textMuted">Epics</div><div className="text-2xl font-bold">{insightsQuery.data.totals.epics}</div></div>
            <div className="preview-card !w-full !p-4"><div className="text-xs text-textMuted">Initiatives</div><div className="text-2xl font-bold">{insightsQuery.data.totals.initiatives}</div></div>
            <div className="preview-card !w-full !p-4"><div className="text-xs text-textMuted">Launched</div><div className="text-2xl font-bold">{insightsQuery.data.totals.launched}</div></div>
            <div className="preview-card !w-full !p-4"><div className="text-xs text-textMuted">Reworked</div><div className="text-2xl font-bold">{insightsQuery.data.totals.reworked}</div></div>
            <div className="preview-card !w-full !p-4"><div className="text-xs text-textMuted">Rejected</div><div className="text-2xl font-bold">{insightsQuery.data.totals.rejected}</div></div>
          </div>
        )}
      </RuntimeCard>

      {/* Stage Distribution */}
      {insightsQuery.data && Object.keys(insightsQuery.data.stageDistribution).length > 0 && (
        <RuntimeCard title="Epic Stage Distribution">
          <div className="grid gap-3 md:grid-cols-4 lg:grid-cols-7">
            {Object.entries(insightsQuery.data.stageDistribution).map(([stage, count]) => (
              <div key={stage} className="preview-card !w-full !p-4 text-center">
                <div className="text-xs text-textMuted truncate">{stage}</div>
                <div className="text-xl font-bold mt-1">{count}</div>
              </div>
            ))}
          </div>
        </RuntimeCard>
      )}

      {/* System Metrics */}
      <RuntimeCard title="Platform Metrics">
        {metricsQuery.isLoading && <RuntimeLoading message="Carregando métricas..." />}
        {metricsQuery.isError && <RuntimeError message={(metricsQuery.error as Error).message} />}
        {metricsQuery.data && (
          <div className="grid gap-3 md:grid-cols-4 lg:grid-cols-7">
            <div className="preview-card !w-full !p-4"><div className="text-xs text-textMuted">Users</div><div className="text-xl font-bold">{metricsQuery.data.totals.users}</div></div>
            <div className="preview-card !w-full !p-4"><div className="text-xs text-textMuted">Skills</div><div className="text-xl font-bold">{metricsQuery.data.totals.skills}</div></div>
            <div className="preview-card !w-full !p-4"><div className="text-xs text-textMuted">Taxonomy</div><div className="text-xl font-bold">{metricsQuery.data.totals.taxonomyItems}</div></div>
            <div className="preview-card !w-full !p-4"><div className="text-xs text-textMuted">Knowledge</div><div className="text-xl font-bold">{metricsQuery.data.totals.knowledgeItems}</div></div>
            <div className="preview-card !w-full !p-4"><div className="text-xs text-textMuted">Access Logs</div><div className="text-xl font-bold">{metricsQuery.data.totals.accessLogs}</div></div>
            <div className="preview-card !w-full !p-4"><div className="text-xs text-textMuted">Epics</div><div className="text-xl font-bold">{metricsQuery.data.totals.epics}</div></div>
            <div className="preview-card !w-full !p-4"><div className="text-xs text-textMuted">Initiatives</div><div className="text-xl font-bold">{metricsQuery.data.totals.initiatives}</div></div>
          </div>
        )}
      </RuntimeCard>
    </div>
  );
};
