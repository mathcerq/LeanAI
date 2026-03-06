"use client";

import { useQuery } from "@tanstack/react-query";
import { leanAiApi } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError } from "@/components/module/runtime/RuntimeHelpers";

export const HealthRuntimePanel = () => {
  const liveQuery = useQuery({ queryKey: ["health-live"], queryFn: leanAiApi.healthLive, refetchInterval: 30000 });
  const readyQuery = useQuery({ queryKey: ["health-ready"], queryFn: leanAiApi.healthReady, refetchInterval: 30000 });

  return (
    <RuntimeCard title="Health checks (real)">
      {(liveQuery.isError || readyQuery.isError) && (
        <RuntimeError message={((liveQuery.error as Error | undefined)?.message) ?? ((readyQuery.error as Error | undefined)?.message) ?? "Falha ao consultar health"} />
      )}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="preview-card !w-full !p-4">
          <div className="text-xs text-textMuted">/health/live</div>
          <div className="text-xl font-semibold mt-1">{liveQuery.data?.status ?? "..."}</div>
          <div className="text-xs text-textMuted mt-1">{liveQuery.data?.time ?? ""}</div>
        </div>
        <div className="preview-card !w-full !p-4">
          <div className="text-xs text-textMuted">/health/ready</div>
          <div className="text-xl font-semibold mt-1">{readyQuery.data?.status ?? "..."}</div>
          <div className="text-xs text-textMuted mt-1">{readyQuery.data?.time ?? ""}</div>
        </div>
      </div>
    </RuntimeCard>
  );
};
