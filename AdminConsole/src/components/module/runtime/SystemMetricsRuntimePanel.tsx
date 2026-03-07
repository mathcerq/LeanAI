"use client";

import { useQuery } from "@tanstack/react-query";
import { leanAiApi } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

export const SystemMetricsRuntimePanel = () => {
  const metricsQuery = useQuery({ queryKey: ["system-metrics"], queryFn: leanAiApi.getSystemMetrics, refetchInterval: 30000 });

  return (
    <div className="space-y-6">
      <RuntimeCard title="Platform Totals">
        {metricsQuery.isLoading && <RuntimeLoading message="Carregando métricas..." />}
        {metricsQuery.isError && <RuntimeError message={(metricsQuery.error as Error).message} />}
        {metricsQuery.data && (
          <div className="grid gap-3 md:grid-cols-4 lg:grid-cols-7">
            <div className="preview-card !w-full !p-4"><div className="text-xs text-textMuted">Users</div><div className="text-xl font-bold">{metricsQuery.data.totals.users}</div></div>
            <div className="preview-card !w-full !p-4"><div className="text-xs text-textMuted">Epics</div><div className="text-xl font-bold">{metricsQuery.data.totals.epics}</div></div>
            <div className="preview-card !w-full !p-4"><div className="text-xs text-textMuted">Initiatives</div><div className="text-xl font-bold">{metricsQuery.data.totals.initiatives}</div></div>
            <div className="preview-card !w-full !p-4"><div className="text-xs text-textMuted">Skills</div><div className="text-xl font-bold">{metricsQuery.data.totals.skills}</div></div>
            <div className="preview-card !w-full !p-4"><div className="text-xs text-textMuted">Taxonomy</div><div className="text-xl font-bold">{metricsQuery.data.totals.taxonomyItems}</div></div>
            <div className="preview-card !w-full !p-4"><div className="text-xs text-textMuted">Knowledge</div><div className="text-xl font-bold">{metricsQuery.data.totals.knowledgeItems}</div></div>
            <div className="preview-card !w-full !p-4"><div className="text-xs text-textMuted">Access Logs</div><div className="text-xl font-bold">{metricsQuery.data.totals.accessLogs}</div></div>
          </div>
        )}
      </RuntimeCard>

      {metricsQuery.data && metricsQuery.data.epicsByStage.length > 0 && (
        <RuntimeCard title="Epics by Stage">
          <div className="grid gap-3 md:grid-cols-4 lg:grid-cols-7">
            {metricsQuery.data.epicsByStage.map((s) => (
              <div key={s.stage} className="preview-card !w-full !p-4 text-center">
                <div className="text-xs text-textMuted truncate">{s.stage}</div>
                <div className="text-xl font-bold mt-1">{s.count}</div>
              </div>
            ))}
          </div>
        </RuntimeCard>
      )}
    </div>
  );
};
