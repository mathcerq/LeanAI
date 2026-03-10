"use client";

import { useQuery } from "@tanstack/react-query";
import { portalApi } from "@/lib/api/portal-api";

const ACTION_ICONS: Record<string, string> = {
  "Epic draft saved": "pencil",
  "Epic structured": "layers",
  "Stage advanced": "arrow-up",
  "Stage reverted": "arrow-down",
  "Artifact generated": "sparkles",
  "AI assessment executed": "brain",
  "Approval submitted": "check-circle",
  "Decision recorded": "gavel",
};

const ACTION_COLORS: Record<string, string> = {
  "Stage advanced": "text-green-400 border-green-500/30",
  "Stage reverted": "text-amber-400 border-amber-500/30",
  "Artifact generated": "text-purple-400 border-purple-500/30",
  "AI assessment executed": "text-blue-400 border-blue-500/30",
  "Approval submitted": "text-cyan-400 border-cyan-500/30",
  "Decision recorded": "text-emerald-400 border-emerald-500/30",
};

function formatDetails(details: Record<string, unknown>): string | null {
  if (details.from && details.to) return `${details.from} → ${details.to}`;
  if (details.artifact_type) return `${(details.artifact_type as string).replace(/_/g, " ")}`;
  if (details.department && details.status) return `${details.department}: ${details.status}`;
  if (details.decision) return `${details.decision}`;
  if (details.fields) return `Campos: ${(details.fields as string[]).join(", ")}`;
  return null;
}

export const ActivityTimeline = ({ epicId }: { epicId: string }) => {
  const activityQuery = useQuery({
    queryKey: ["epic-activity", epicId],
    queryFn: () => portalApi.getEpicActivity(epicId),
    enabled: !!epicId,
    refetchInterval: 30_000,
  });

  const items = activityQuery.data ?? [];

  return (
    <section className="section-card p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold">Activity timeline</h3>
        {activityQuery.isRefetching && (
          <span className="text-xs text-textMuted animate-pulse">Atualizando...</span>
        )}
      </div>

      {activityQuery.isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 rounded-md bg-surface2 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="text-sm text-textMuted py-8 text-center">
          Nenhuma atividade registrada ainda.
        </p>
      ) : (
        <ol className="space-y-2">
          {items.map((item) => {
            const colorClass = ACTION_COLORS[item.action] ?? "text-textMuted border-border";
            const detail = formatDetails(item.details ?? {});

            return (
              <li key={item.id} className={`border rounded-md p-3 ${colorClass}`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">{item.action}</p>
                    {detail && <p className="text-xs mt-0.5 opacity-80">{detail}</p>}
                  </div>
                </div>
                <p className="text-xs text-textMuted mt-1.5">
                  {item.actor_name} &bull; {new Date(item.created_at).toLocaleString("pt-BR")}
                </p>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
};
