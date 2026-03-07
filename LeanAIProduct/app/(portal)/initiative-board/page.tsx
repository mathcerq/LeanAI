"use client";

import Link from "next/link";
import { RoleGuard } from "@/components/layout/RoleGuard";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { useInitiativeBoard } from "@/features/initiative-board/useInitiativeBoard";

export default function InitiativeBoardPage() {
  const { initiativesQuery, joinMutation } = useInitiativeBoard();

  return (
    <RoleGuard path="/initiative-board">
      <div className="portal-grid">
        <PageHeader title="Initiative Board" description="Approved initiatives available for cross-team collaboration." howItWorksKey="initiative-board" />
        {initiativesQuery.isLoading && <LoadingState message="Loading initiative board..." />}
        {initiativesQuery.isError && <ErrorState message={(initiativesQuery.error as Error).message} />}

        {initiativesQuery.data && (
          <section className="section-card p-4">
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {initiativesQuery.data.map((initiative) => (
                <article key={initiative.id} className="border border-border rounded-lg p-4 bg-surface2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-lg font-semibold">{initiative.name}</h3>
                    <StatusBadge status={initiative.status} />
                  </div>
                  <p className="text-sm text-textMuted mt-2 line-clamp-3">{initiative.description ?? "No description"}</p>
                  <div className="mt-3 text-xs text-textMuted">Owner: {initiative.owner ?? "Not assigned"}</div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link className="btn btn-ghost btn-sm" href={`/epics/${initiative.epicId}`}>
                      Open workspace
                    </Link>
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => joinMutation.mutate({ initiativeId: initiative.id, teamId: "team-marketing", stage: "Commercial launch" })}
                    >
                      Join team
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
    </RoleGuard>
  );
}
