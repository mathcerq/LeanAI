"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { RoleGuard } from "@/components/layout/RoleGuard";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingState } from "@/components/shared/LoadingState";
import { AiAdvisorPanel } from "@/components/ai/AiAdvisorPanel";
import { portalApi } from "@/lib/api/portal-api";
import type { Epic } from "@/types/epic";

const scoreColor = (score?: number) => {
  if (score == null) return "bg-gray-500/20 text-gray-400";
  if (score >= 70) return "bg-green-500/15 text-green-400";
  if (score >= 40) return "bg-amber-500/15 text-amber-400";
  return "bg-red-500/15 text-red-400";
};

export default function AiAdvisorPage() {
  const [selectedEpicId, setSelectedEpicId] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const epicsQuery = useQuery({
    queryKey: ["epics"],
    queryFn: () => portalApi.listEpics(),
  });

  const epics: Epic[] = epicsQuery.data ?? [];
  const filtered = search
    ? epics.filter((e) => e.title.toLowerCase().includes(search.toLowerCase()))
    : epics;

  return (
    <RoleGuard path="/ai-advisor">
      <div className="portal-grid">
        <PageHeader
          title="AI Product Advisor"
          description="Get AI-powered insights, risk analysis, and recommendations for your initiatives."
          howItWorksKey="ai-advisor"
        />

        <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
          {/* Initiative selector */}
          <section className="section-card flex flex-col max-h-[calc(100vh-200px)]">
            <div className="p-4 border-b border-border">
              <h3 className="text-xs font-semibold text-textDim uppercase tracking-widest mb-3">Select Initiative</h3>
              <input
                className="w-full bg-surface2 border border-border rounded-lg px-3 py-2 text-sm placeholder:text-textMuted outline-none focus:border-[var(--lx-gold-border)] transition"
                placeholder="Search initiatives..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="flex-1 overflow-y-auto p-2">
              {epicsQuery.isLoading && <LoadingState message="Loading..." />}

              {filtered.length === 0 && !epicsQuery.isLoading && (
                <p className="text-sm text-textMuted text-center py-6">
                  {search ? "No matches found." : "No initiatives yet."}
                </p>
              )}

              <div className="space-y-1">
                {filtered.map((epic) => {
                  const active = selectedEpicId === epic.id;
                  return (
                    <button
                      key={epic.id}
                      onClick={() => setSelectedEpicId(epic.id)}
                      className={`w-full text-left px-3 py-3 rounded-lg text-sm border transition ${
                        active
                          ? "border-[var(--lx-gold-border)] bg-[var(--lx-gold-dim)]"
                          : "border-transparent hover:bg-surface2"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className={`font-medium leading-tight ${active ? "text-[var(--lx-gold)]" : "text-textMain"}`}>
                          {epic.title}
                        </p>
                        {epic.maturityScore != null && (
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0 ${scoreColor(epic.maturityScore)}`}>
                            {epic.maturityScore}%
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-1.5">
                        <span className="text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-surface2 text-textMuted font-medium">
                          {epic.stage?.replaceAll("_", " ") ?? "IDEA"}
                        </span>
                        {epic.owner && (
                          <span className="text-[10px] text-textMuted truncate">{epic.owner}</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-3 border-t border-border">
              <p className="text-[10px] text-textMuted text-center">{epics.length} initiatives</p>
            </div>
          </section>

          {/* AI Advisor panel */}
          <div>
            {selectedEpicId ? (
              <AiAdvisorPanel key={selectedEpicId} epicId={selectedEpicId} />
            ) : (
              <section className="section-card flex flex-col items-center justify-center h-[calc(100vh-200px)] min-h-[500px]">
                <div className="w-16 h-16 rounded-2xl bg-[var(--lx-gold-dim)] border border-[var(--lx-gold-border)] flex items-center justify-center mb-5">
                  <span className="text-[var(--lx-gold)] text-2xl font-bold">AI</span>
                </div>
                <h3 className="text-xl font-semibold mb-2">Select an Initiative</h3>
                <p className="text-sm text-textMuted max-w-sm text-center leading-relaxed">
                  Choose an initiative from the list to get AI-powered analysis, market viability assessment, regulatory risk evaluation, and strategic recommendations.
                </p>
                <div className="flex gap-2 mt-6">
                  {["Market", "Regulatory", "Financial", "Strategic"].map((tag) => (
                    <span key={tag} className="text-[10px] px-2.5 py-1 rounded-full border border-border text-textMuted">{tag}</span>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </RoleGuard>
  );
}
