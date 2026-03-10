"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { RoleGuard } from "@/components/layout/RoleGuard";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { useInitiativeBoard } from "@/features/initiative-board/useInitiativeBoard";
import { portalApi, type TeamItem } from "@/lib/api/portal-api";

const COLLAB_STAGES = ["DISCOVERY", "SCOPING", "EXECUTION", "OPERATIONS"] as const;

const STAGE_LABELS: Record<string, string> = {
  DISCOVERY: "Discovery",
  SCOPING: "Scoping",
  EXECUTION: "Execution",
  OPERATIONS: "Operations",
};

export default function InitiativeBoardPage() {
  const { initiativesQuery, joinMutation } = useInitiativeBoard();
  const teamsQuery = useQuery({ queryKey: ["teams"], queryFn: portalApi.listTeams });

  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [selectedTeam, setSelectedTeam] = useState("");
  const [selectedStage, setSelectedStage] = useState<string>(COLLAB_STAGES[0]);

  const teams: TeamItem[] = teamsQuery.data ?? [];

  const openJoinForm = (initiativeId: string) => {
    setJoiningId(initiativeId);
    setSelectedTeam(teams[0]?.id ?? "");
    setSelectedStage(COLLAB_STAGES[0]);
  };

  const closeJoinForm = () => setJoiningId(null);

  const handleJoin = () => {
    if (!joiningId || !selectedTeam) return;
    joinMutation.mutate(
      { initiativeId: joiningId, teamId: selectedTeam, stage: selectedStage },
      { onSuccess: () => closeJoinForm() },
    );
  };

  return (
    <RoleGuard path="/initiative-board">
      <div className="portal-grid">
        <PageHeader title="Initiative Board" description="Approved initiatives available for cross-team collaboration." howItWorksKey="initiative-board" />
        {initiativesQuery.isLoading && <LoadingState message="Loading initiative board..." />}
        {initiativesQuery.isError && <ErrorState message={(initiativesQuery.error as Error).message} />}

        {initiativesQuery.data && (
          <section className="section-card p-4">
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {initiativesQuery.data.map((initiative) => {
                const isJoining = joiningId === initiative.id;
                return (
                  <article key={initiative.id} className="border-2 border-[var(--lx-gold-border)] rounded-lg bg-surfaceMain shadow-md hover:border-[var(--lx-gold)] transition overflow-hidden">
                    {/* Title bar */}
                    <div className="px-4 py-3 bg-[var(--lx-gold-dim)] border-b border-[var(--lx-gold-border)] flex items-start justify-between gap-2">
                      <h3 className="text-base font-bold leading-snug">{initiative.name}</h3>
                      <StatusBadge status={initiative.status} />
                    </div>

                    {/* Body */}
                    <div className="p-4 space-y-3">
                      <p className="text-sm text-textMuted line-clamp-3">{initiative.description ?? "No description"}</p>

                      {/* Meta */}
                      <div className="flex items-center gap-3 text-xs text-textMuted">
                        {initiative.owner && (
                          <span className="flex items-center gap-1">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="opacity-50">
                              <circle cx="12" cy="8" r="4" /><path d="M20 21a8 8 0 1 0-16 0" />
                            </svg>
                            {initiative.owner}
                          </span>
                        )}
                        {initiative.involvedTeams && initiative.involvedTeams.length > 0 && (
                          <span className="flex items-center gap-1">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="opacity-50">
                              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" />
                            </svg>
                            {initiative.involvedTeams.length} team{initiative.involvedTeams.length > 1 ? "s" : ""}
                          </span>
                        )}
                      </div>

                      {/* Participating teams */}
                      {initiative.participations && initiative.participations.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="text-[10px] text-textMuted uppercase tracking-wider font-semibold">Participating teams</p>
                          <div className="space-y-1">
                            {initiative.participations.map((p) => (
                              <div key={p.teamId} className="flex items-center justify-between gap-2 text-xs border border-border/50 rounded-md px-2.5 py-1.5 bg-surface2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="w-6 h-6 rounded-full bg-[var(--lx-gold-dim)] border border-[var(--lx-gold-border)] flex items-center justify-center text-[9px] font-bold text-[var(--lx-gold)] flex-shrink-0">
                                    {p.teamName.split(" ").map((w: string) => w[0]).join("").slice(0, 2).toUpperCase()}
                                  </span>
                                  <div className="min-w-0">
                                    <span className="font-medium text-textMain block truncate">{p.teamName}</span>
                                    <span className="text-[10px] text-textMuted">{p.department}</span>
                                  </div>
                                </div>
                                <span className="text-[10px] bg-surface px-1.5 py-0.5 rounded border border-border flex-shrink-0">
                                  {STAGE_LABELS[p.collabStage] ?? p.collabStage}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Join form */}
                      {isJoining ? (
                        <div className="space-y-2 border border-border rounded-lg p-3 bg-surface2">
                          <p className="text-xs font-semibold text-[var(--lx-gold)]">Join this initiative</p>
                          <div>
                            <label className="text-[10px] text-textMuted block mb-1">Team</label>
                            <select
                              className="form-input text-xs w-full"
                              value={selectedTeam}
                              onChange={(e) => setSelectedTeam(e.target.value)}
                            >
                              {teams.length === 0 && <option value="">No teams available</option>}
                              {teams.map((t) => (
                                <option key={t.id} value={t.id}>{t.name} — {t.department}</option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="text-[10px] text-textMuted block mb-1">Collaboration Stage</label>
                            <select
                              className="form-input text-xs w-full"
                              value={selectedStage}
                              onChange={(e) => setSelectedStage(e.target.value)}
                            >
                              {COLLAB_STAGES.map((s) => (
                                <option key={s} value={s}>{STAGE_LABELS[s]}</option>
                              ))}
                            </select>
                          </div>
                          <div className="flex gap-2 pt-1">
                            <button
                              className="flex-1 py-2 rounded-lg text-xs font-semibold bg-[var(--lx-gold)] text-black hover:bg-[var(--lx-gold)]/90 transition disabled:opacity-40"
                              disabled={!selectedTeam || joinMutation.isPending}
                              onClick={handleJoin}
                            >
                              {joinMutation.isPending ? "Joining..." : "Confirm Join"}
                            </button>
                            <button
                              className="px-3 py-2 rounded-lg text-xs text-textMuted hover:text-textMain border border-border transition"
                              onClick={closeJoinForm}
                            >
                              Cancel
                            </button>
                          </div>
                          {joinMutation.isError && (
                            <p className="text-[10px] text-red-400">{(joinMutation.error as Error).message}</p>
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          <Link className="btn btn-ghost btn-sm" href={`/epics/${initiative.epicId}`}>
                            Open workspace
                          </Link>
                          <button
                            className="py-1.5 px-4 rounded-lg text-xs font-semibold bg-[var(--lx-gold)] text-black hover:bg-[var(--lx-gold)]/90 transition shadow-sm"
                            onClick={() => openJoinForm(initiative.id)}
                          >
                            Join Team
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </RoleGuard>
  );
}
