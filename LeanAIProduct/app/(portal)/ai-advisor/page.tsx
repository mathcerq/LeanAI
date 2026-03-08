"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { RoleGuard } from "@/components/layout/RoleGuard";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingState } from "@/components/shared/LoadingState";
import { AiAdvisorPanel } from "@/components/ai/AiAdvisorPanel";
import { portalApi } from "@/lib/api/portal-api";
import type { Epic } from "@/types/epic";

export default function AiAdvisorPage() {
  const [selectedEpicId, setSelectedEpicId] = useState<string | null>(null);

  const epicsQuery = useQuery({
    queryKey: ["epics"],
    queryFn: () => portalApi.listEpics(),
  });

  const epics: Epic[] = epicsQuery.data ?? [];

  return (
    <RoleGuard path="/ai-advisor">
      <div className="portal-grid">
        <PageHeader
          title="AI Product Advisor"
          description="Get AI-powered insights, risk analysis, and recommendations for your initiatives."
          howItWorksKey="ai-advisor"
        />

        <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
          {/* Initiative selector */}
          <section className="section-card p-4">
            <h3 className="text-sm font-semibold mb-3 text-textDim uppercase tracking-wide">Select Initiative</h3>

            {epicsQuery.isLoading && <LoadingState message="Loading initiatives..." />}

            {epics.length === 0 && !epicsQuery.isLoading && (
              <p className="text-sm text-textMuted">No initiatives found. Create one first.</p>
            )}

            <div className="space-y-1 max-h-[calc(100vh-280px)] overflow-y-auto">
              {epics.map((epic) => (
                <button
                  key={epic.id}
                  onClick={() => setSelectedEpicId(epic.id)}
                  className={`w-full text-left px-3 py-2 rounded-md text-sm border transition ${
                    selectedEpicId === epic.id
                      ? "border-[var(--lx-gold-border)] bg-[var(--lx-gold-dim)] text-[var(--lx-gold)]"
                      : "border-transparent text-textDim hover:text-textMain hover:bg-surface2"
                  }`}
                >
                  <p className="font-medium truncate">{epic.title}</p>
                  <p className="text-xs text-textMuted mt-0.5">
                    {epic.stage?.replaceAll("_", " ") ?? "IDEA"}
                    {epic.maturityScore != null && ` · Score: ${epic.maturityScore}`}
                  </p>
                </button>
              ))}
            </div>
          </section>

          {/* AI Advisor panel */}
          <div>
            {selectedEpicId ? (
              <AiAdvisorPanel key={selectedEpicId} epicId={selectedEpicId} />
            ) : (
              <section className="section-card p-8 text-center">
                <div className="text-4xl mb-3 opacity-50">🤖</div>
                <h3 className="text-lg font-semibold mb-2">Select an Initiative</h3>
                <p className="text-sm text-textMuted max-w-md mx-auto">
                  Choose an initiative from the list to get AI-powered analysis, market viability assessment, regulatory risk evaluation, and strategic recommendations.
                </p>
              </section>
            )}
          </div>
        </div>
      </div>
    </RoleGuard>
  );
}
