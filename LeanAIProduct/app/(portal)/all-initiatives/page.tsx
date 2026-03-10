"use client";

import { Suspense, useMemo, useState } from "react";
import { RoleGuard } from "@/components/layout/RoleGuard";
import { InitiativeFilters } from "@/components/initiatives/InitiativeFilters";
import { InitiativesKanban } from "@/components/initiatives/InitiativesKanban";
import { InitiativesTable } from "@/components/initiatives/InitiativesTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import { PageHeader } from "@/components/shared/PageHeader";
import { useEpics } from "@/features/epics/useEpics";
import { mockTaxonomy } from "@/lib/api/mock-adapters";
import { useFiltersStore } from "@/stores/filters-store";
import { useJourneyStages } from "@/features/journey/useJourneyStages";

export default function AllInitiativesPage() {
  return <Suspense><AllInitiativesContent /></Suspense>;
}

function AllInitiativesContent() {
  const { epicsQuery } = useEpics();
  const [ownerFilter, setOwnerFilter] = useState<string>("");

  const filters = useFiltersStore();
  const { stageNames, displayNameMap } = useJourneyStages();

  const owners = useMemo(() => {
    const set = new Set<string>();
    (epicsQuery.data ?? []).forEach((e) => { if (e.owner) set.add(e.owner); });
    return Array.from(set).sort();
  }, [epicsQuery.data]);

  const filtered = useMemo(() => {
    const rows = epicsQuery.data ?? [];
    return rows.filter((item) => {
      const matchesOwnerTop = !ownerFilter || item.owner === ownerFilter;
      const matchesSearch = !filters.search || item.title.toLowerCase().includes(filters.search.toLowerCase());
      const matchesType = !filters.initiativeType || item.initiativeType === filters.initiativeType;
      const matchesMarket = !filters.market || item.targetMarket === filters.market;
      const matchesOwner = !filters.owner || item.owner === filters.owner;
      const matchesStage = !filters.stage || item.stage === filters.stage;
      const matchesPriority = !filters.priority || (item.priority ?? "MEDIUM") === filters.priority;
      const matchesScore = (item.maturityScore ?? 0) >= filters.aiScoreMin;
      const approvalStatus = item.stage === "INITIATIVE_BOARD" ? "APPROVED" : "PENDING";
      const matchesApproval = !filters.approvalStatus || approvalStatus === filters.approvalStatus;
      return matchesOwnerTop && matchesSearch && matchesType && matchesMarket && matchesOwner && matchesStage && matchesPriority && matchesScore && matchesApproval;
    });
  }, [epicsQuery.data, ownerFilter, filters]);

  return (
    <RoleGuard path="/all-initiatives">
      <div className="portal-grid">
        <PageHeader
          title="All Initiatives"
          description="View all initiatives across the organization."
          howItWorksKey="all-initiatives"
          actions={
            <div className="flex items-center gap-3">
              <select
                className="form-input text-sm py-1.5"
                value={ownerFilter}
                onChange={(e) => setOwnerFilter(e.target.value)}
              >
                <option value="">All Owners</option>
                {owners.map((o) => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
              <button className="btn btn-ghost" onClick={() => filters.setField("listView", filters.listView === "table" ? "kanban" : "table")}>
                {filters.listView === "table" ? "Kanban view" : "Table view"}
              </button>
            </div>
          }
        />

        <InitiativeFilters
          options={{
            initiativeTypes: mockTaxonomy.initiativeTypes,
            markets: mockTaxonomy.markets,
            owners,
            stages: stageNames,
            stageLabels: displayNameMap,
          }}
        />

        {epicsQuery.isLoading && <LoadingState message="Loading initiatives..." />}
        {epicsQuery.isError && <ErrorState message={(epicsQuery.error as Error).message} />}

        {!epicsQuery.isLoading && !epicsQuery.isError && filtered.length === 0 && (
          <EmptyState title="No initiatives found" message="No initiatives match the current filters." />
        )}

        {filtered.length > 0 && (filters.listView === "table" ? <InitiativesTable data={filtered} /> : <InitiativesKanban data={filtered} />)}
      </div>
    </RoleGuard>
  );
}
