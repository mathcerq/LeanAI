"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { leanAiApi } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

export const CollaborationMapRuntimePanel = () => {
  const queryClient = useQueryClient();
  const collabQuery = useQuery({ queryKey: ["collaboration-map"], queryFn: leanAiApi.getCollaborationMap });

  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  const removeParticipation = useMutation({
    mutationFn: ({ initiativeId, teamId }: { initiativeId: string; teamId: string }) =>
      leanAiApi.removeParticipation(initiativeId, teamId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["collaboration-map"] });
      setConfirmDeleteKey(null);
    },
  });

  const grouped = useMemo(() => {
    if (!collabQuery.data || !Array.isArray(collabQuery.data)) return [];
    const map = new Map<string, {
      initiative_id: string;
      initiative_name: string;
      status: string;
      teams: { team_id: string; team_name: string; department: string; stage: string }[];
    }>();
    for (const row of collabQuery.data) {
      if (!map.has(row.initiative_id)) {
        map.set(row.initiative_id, { initiative_id: row.initiative_id, initiative_name: row.initiative_name, status: row.status, teams: [] });
      }
      if (row.team_name && row.team_id) {
        map.get(row.initiative_id)!.teams.push({
          team_id: row.team_id,
          team_name: row.team_name,
          department: row.department ?? "-",
          stage: row.stage ?? "-",
        });
      }
    }
    return Array.from(map.values());
  }, [collabQuery.data]);

  return (
    <div className="space-y-6">
      <RuntimeCard title="Collaboration Map">
        {collabQuery.isLoading && <RuntimeLoading message="Loading collaboration map..." />}
        {collabQuery.isError && <RuntimeError message={(collabQuery.error as Error).message} />}
        {removeParticipation.isError && <RuntimeError message={(removeParticipation.error as Error).message} />}
        {collabQuery.data && (
          grouped.length === 0 ? (
            <p className="text-sm text-textMuted">No initiatives with team participation found.</p>
          ) : (
            <div className="space-y-4">
              {grouped.map((initiative) => (
                <div key={initiative.initiative_id} className="preview-card !w-full !p-4">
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
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {initiative.teams.map((t) => {
                            const key = `${initiative.initiative_id}-${t.team_id}`;
                            return (
                              <tr key={key}>
                                <td>{t.team_name}</td>
                                <td>{t.department}</td>
                                <td>{t.stage}</td>
                                <td>
                                  {confirmDeleteKey === key ? (
                                    <span className="space-x-2">
                                      <button
                                        className="btn btn-danger btn-sm"
                                        disabled={removeParticipation.isPending}
                                        onClick={() => removeParticipation.mutate({ initiativeId: initiative.initiative_id, teamId: t.team_id })}
                                      >
                                        {removeParticipation.isPending ? "Removing..." : "Confirm"}
                                      </button>
                                      <button className="btn btn-ghost btn-sm" onClick={() => setConfirmDeleteKey(null)}>Cancel</button>
                                    </span>
                                  ) : (
                                    <button className="btn btn-danger btn-sm" onClick={() => setConfirmDeleteKey(key)}>Remove</button>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {initiative.teams.length === 0 && (
                    <p className="text-xs text-textMuted mt-2">No teams participating yet.</p>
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
