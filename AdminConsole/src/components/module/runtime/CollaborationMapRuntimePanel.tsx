"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { leanAiApi } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

export const CollaborationMapRuntimePanel = () => {
  const collabQuery = useQuery({ queryKey: ["collaboration-map"], queryFn: leanAiApi.getCollaborationMap });

  const grouped = useMemo(() => {
    if (!collabQuery.data) return [];
    const map = new Map<string, { initiative_name: string; status: string; teams: { team_name: string; department: string; stage: string }[] }>();
    for (const row of collabQuery.data) {
      if (!map.has(row.initiative_id)) {
        map.set(row.initiative_id, { initiative_name: row.initiative_name, status: row.status, teams: [] });
      }
      if (row.team_name) {
        map.get(row.initiative_id)!.teams.push({ team_name: row.team_name, department: row.department ?? "-", stage: row.stage ?? "-" });
      }
    }
    return Array.from(map.values());
  }, [collabQuery.data]);

  return (
    <div className="space-y-6">
      <RuntimeCard title="Collaboration Map">
        {collabQuery.isLoading && <RuntimeLoading message="Carregando mapa de colaboração..." />}
        {collabQuery.isError && <RuntimeError message={(collabQuery.error as Error).message} />}
        {collabQuery.data && (
          grouped.length === 0 ? (
            <p className="text-sm text-textMuted">Nenhuma iniciativa com participação de times encontrada.</p>
          ) : (
            <div className="space-y-4">
              {grouped.map((initiative, i) => (
                <div key={i} className="preview-card !w-full !p-4">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <strong>{initiative.initiative_name}</strong>
                    <span className="badge">{initiative.status}</span>
                  </div>
                  {initiative.teams.length > 0 && (
                    <div className="overflow-x-auto rounded-lg border border-border mt-3">
                      <table className="preview-table">
                        <thead>
                          <tr>
                            <th>Team</th>
                            <th>Department</th>
                            <th>Stage</th>
                          </tr>
                        </thead>
                        <tbody>
                          {initiative.teams.map((t, j) => (
                            <tr key={j}>
                              <td>{t.team_name}</td>
                              <td>{t.department}</td>
                              <td>{t.stage}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )
        )}
      </RuntimeCard>
    </div>
  );
};
