"use client";

import { useQuery } from "@tanstack/react-query";
import { leanAiApi } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

export const DashboardRuntimePanel = () => {
  const insightsQuery = useQuery({
    queryKey: ["outcome-insights"],
    queryFn: leanAiApi.getOutcomeInsights,
  });

  return (
    <RuntimeCard title="Dados reais (Dashboard)">
      {insightsQuery.isLoading && <RuntimeLoading message="Carregando insights de outcome..." />}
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
  );
};
