"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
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

export default function MyInitiativesPage() {
  const { epicsQuery, createEpicMutation } = useEpics();
  const searchParams = useSearchParams();
  const [showCreate, setShowCreate] = useState(false);
  const [newInitiativeName, setNewInitiativeName] = useState("");

  useEffect(() => {
    if (searchParams.get("create") === "1") setShowCreate(true);
  }, [searchParams]);

  const filters = useFiltersStore();

  const filtered = useMemo(() => {
    const rows = epicsQuery.data ?? [];

    return rows.filter((item) => {
      const matchesSearch = !filters.search || item.title.toLowerCase().includes(filters.search.toLowerCase());
      const matchesType = !filters.initiativeType || item.initiativeType === filters.initiativeType;
      const matchesMarket = !filters.market || item.targetMarket === filters.market;
      const matchesOwner = !filters.owner || item.owner === filters.owner;
      const matchesStage = !filters.stage || item.stage === filters.stage;
      const matchesScore = (item.maturityScore ?? 0) >= filters.aiScoreMin;
      const approvalStatus = item.stage === "INITIATIVE_BOARD" ? "APPROVED" : "PENDING";
      const matchesApproval = !filters.approvalStatus || approvalStatus === filters.approvalStatus;

      return matchesSearch && matchesType && matchesMarket && matchesOwner && matchesStage && matchesScore && matchesApproval;
    });
  }, [epicsQuery.data, filters]);

  return (
    <RoleGuard path="/my-initiatives">
      <div className="portal-grid">
        <PageHeader
          title="My Initiatives"
          description="Create and manage initiatives with table and kanban views."
          howItWorksKey="my-initiatives"
          actions={
            <>
              <button className="btn btn-ghost" onClick={() => filters.setField("listView", filters.listView === "table" ? "kanban" : "table")}>
                {filters.listView === "table" ? "Kanban view" : "Table view"}
              </button>
              <button className="btn btn-primary" onClick={() => setShowCreate((v) => !v)}>
                Create Initiative
              </button>
            </>
          }
        />

        {showCreate && (
          <section className="section-card p-4">
            <div className="grid gap-3 lg:grid-cols-[1fr_auto]">
              <input className="form-input" placeholder="Initiative name" value={newInitiativeName} onChange={(e) => setNewInitiativeName(e.target.value)} />
              <button
                className="btn btn-primary"
                disabled={createEpicMutation.isPending}
                onClick={() => {
                  if (!newInitiativeName.trim()) return;
                  createEpicMutation.mutate({
                    title: newInitiativeName.trim(),
                    description: "New initiative created from Product User Portal",
                    market_opportunity: "",
                    customer_problem: "",
                    strategy_alignment: "",
                  });
                  setNewInitiativeName("");
                  setShowCreate(false);
                }}
              >
                {createEpicMutation.isPending ? "Creating..." : "Create"}
              </button>
            </div>
          </section>
        )}

        <InitiativeFilters
          options={{
            initiativeTypes: mockTaxonomy.initiativeTypes,
            markets: mockTaxonomy.markets,
            owners: Array.from(new Set((epicsQuery.data ?? []).map((item) => item.owner).filter(Boolean) as string[])),
            stages: ["IDEA", "STRUCTURE", "AI_ANALYSIS", "BUSINESS_CASE", "GOVERNANCE", "DECISION", "INITIATIVE_BOARD"],
          }}
        />

        {epicsQuery.isLoading && <LoadingState message="Loading initiatives..." />}
        {epicsQuery.isError && <ErrorState message={(epicsQuery.error as Error).message} />}

        {!epicsQuery.isLoading && !epicsQuery.isError && filtered.length === 0 && (
          <EmptyState title="No initiatives found" message="Create your first initiative to start the governance flow." />
        )}

        {filtered.length > 0 && (filters.listView === "table" ? <InitiativesTable data={filtered} /> : <InitiativesKanban data={filtered} />)}
      </div>
    </RoleGuard>
  );
}
