"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RoleGuard } from "@/components/layout/RoleGuard";
import { InitiativeFilters } from "@/components/initiatives/InitiativeFilters";
import { InitiativesKanban } from "@/components/initiatives/InitiativesKanban";
import { InitiativesTable } from "@/components/initiatives/InitiativesTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import { PageHeader } from "@/components/shared/PageHeader";
import { portalApi } from "@/lib/api/portal-api";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { mockTaxonomy } from "@/lib/api/mock-adapters";
import { useFiltersStore } from "@/stores/filters-store";
import { useJourneyStages } from "@/features/journey/useJourneyStages";
import type { CreateEpicInput } from "@/types/epic";

interface ImagePreview {
  file: File;
  url: string;
}

const emptyForm = { title: "", description: "", market_opportunity: "", customer_problem: "", strategy_alignment: "" };

export default function MyInitiativesPage() {
  return <Suspense><MyInitiativesContent /></Suspense>;
}

function MyInitiativesContent() {
  const queryClient = useQueryClient();
  const epicsQuery = useQuery({ queryKey: ["my-epics"], queryFn: portalApi.getMyEpics });
  const createEpicMutation = useMutation({
    mutationFn: (payload: CreateEpicInput) => portalApi.createEpic(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-epics"] });
      queryClient.invalidateQueries({ queryKey: ["epics"] });
    },
  });
  const searchParams = useSearchParams();
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [images, setImages] = useState<ImagePreview[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchParams.get("create") === "1") setShowCreate(true);
  }, [searchParams]);

  const filters = useFiltersStore();
  const { stageNames, displayNameMap } = useJourneyStages();

  const filtered = useMemo(() => {
    const rows = epicsQuery.data ?? [];
    return rows.filter((item) => {
      const matchesSearch = !filters.search || item.title.toLowerCase().includes(filters.search.toLowerCase());
      const matchesType = !filters.initiativeType || item.initiativeType === filters.initiativeType;
      const matchesMarket = !filters.market || item.targetMarket === filters.market;
      const matchesOwner = !filters.owner || item.owner === filters.owner;
      const matchesStage = !filters.stage || item.stage === filters.stage;
      const matchesPriority = !filters.priority || (item.priority ?? "MEDIUM") === filters.priority;
      const matchesScore = (item.maturityScore ?? 0) >= filters.aiScoreMin;
      const approvalStatus = item.stage === "INITIATIVE_BOARD" ? "APPROVED" : "PENDING";
      const matchesApproval = !filters.approvalStatus || approvalStatus === filters.approvalStatus;
      return matchesSearch && matchesType && matchesMarket && matchesOwner && matchesStage && matchesPriority && matchesScore && matchesApproval;
    });
  }, [epicsQuery.data, filters]);

  const addImages = useCallback((files: FileList | null) => {
    if (!files) return;
    const newPreviews: ImagePreview[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (!f.type.startsWith("image/")) continue;
      newPreviews.push({ file: f, url: URL.createObjectURL(f) });
    }
    setImages((prev) => [...prev, ...newPreviews]);
  }, []);

  const removeImage = useCallback((idx: number) => {
    setImages((prev) => {
      const copy = [...prev];
      URL.revokeObjectURL(copy[idx].url);
      copy.splice(idx, 1);
      return copy;
    });
  }, []);

  const resetForm = useCallback(() => {
    setForm(emptyForm);
    images.forEach((img) => URL.revokeObjectURL(img.url));
    setImages([]);
    setShowCreate(false);
  }, [images]);

  const handleCreate = async () => {
    if (!form.title.trim()) return;
    createEpicMutation.mutate(
      { ...form, title: form.title.trim(), description: form.description.trim() || "New initiative created from Product User Portal" },
      {
        onSuccess: async (epic) => {
          if (images.length > 0 && epic?.id) {
            setUploading(true);
            try {
              await portalApi.uploadEpicAttachments(epic.id, images.map((i) => i.file));
            } catch {
              // Images upload failed but epic was created
            }
            setUploading(false);
          }
          resetForm();
        },
      },
    );
  };

  const updateField = (field: keyof typeof emptyForm, value: string) => setForm((prev) => ({ ...prev, [field]: value }));

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    addImages(e.dataTransfer.files);
  }, [addImages]);

  return (
    <RoleGuard path="/my-initiatives">
      <div className="portal-grid">
        <PageHeader
          title="My Initiatives"
          description="Your initiatives — create and manage with table and kanban views."
          howItWorksKey="my-initiatives"
          actions={
            <>
              <button className="btn btn-ghost" onClick={() => filters.setField("listView", filters.listView === "table" ? "kanban" : "table")}>
                {filters.listView === "table" ? "Kanban view" : "Table view"}
              </button>
              <button className="btn btn-primary" onClick={() => { if (showCreate) resetForm(); else setShowCreate(true); }}>
                {showCreate ? "Cancel" : "Create Initiative"}
              </button>
            </>
          }
        />

        {showCreate && (
          <section className="section-card p-5">
            <h3 className="text-lg font-semibold mb-4">New Initiative</h3>
            <div className="grid gap-4">
              <div>
                <label className="block text-xs text-textMuted uppercase tracking-wide mb-1">Title *</label>
                <input className="form-input w-full" placeholder="Initiative name" value={form.title} onChange={(e) => updateField("title", e.target.value)} />
              </div>
              <div>
                <label className="block text-xs text-textMuted uppercase tracking-wide mb-1">Description</label>
                <textarea className="form-input w-full min-h-[80px] resize-y" placeholder="Brief description of the initiative" value={form.description} onChange={(e) => updateField("description", e.target.value)} />
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label className="block text-xs text-textMuted uppercase tracking-wide mb-1">Market Opportunity</label>
                  <textarea className="form-input w-full min-h-[60px] resize-y" placeholder="Target market and opportunity size" value={form.market_opportunity} onChange={(e) => updateField("market_opportunity", e.target.value)} />
                </div>
                <div>
                  <label className="block text-xs text-textMuted uppercase tracking-wide mb-1">Customer Problem</label>
                  <textarea className="form-input w-full min-h-[60px] resize-y" placeholder="Problem this initiative solves" value={form.customer_problem} onChange={(e) => updateField("customer_problem", e.target.value)} />
                </div>
                <div>
                  <label className="block text-xs text-textMuted uppercase tracking-wide mb-1">Strategy Alignment</label>
                  <textarea className="form-input w-full min-h-[60px] resize-y" placeholder="How it aligns with company strategy" value={form.strategy_alignment} onChange={(e) => updateField("strategy_alignment", e.target.value)} />
                </div>
              </div>

              {/* Image Upload Section */}
              <div>
                <label className="block text-xs text-textMuted uppercase tracking-wide mb-2">Attachments / Images</label>
                <div
                  className="border-2 border-dashed border-border rounded-lg p-6 text-center cursor-pointer transition hover:border-[var(--lx-gold-border)] hover:bg-surface2"
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleDrop}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => addImages(e.target.files)}
                  />
                  <p className="text-textMuted text-sm">Click to select images or drag & drop here</p>
                  <p className="text-textDim text-xs mt-1">PNG, JPG, WEBP supported</p>
                </div>

                {images.length > 0 && (
                  <div className="flex gap-3 mt-3 flex-wrap">
                    {images.map((img, idx) => (
                      <div key={idx} className="relative group w-24 h-24 rounded-lg overflow-hidden border border-border">
                        <img src={img.url} alt={img.file.name} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => removeImage(idx)}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-600 text-white text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition"
                        >
                          X
                        </button>
                        <div className="absolute bottom-0 left-0 right-0 bg-black/60 px-1 py-0.5">
                          <p className="text-[10px] text-white truncate">{img.file.name}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button className="btn btn-ghost" onClick={resetForm}>Cancel</button>
                <button
                  className="btn btn-primary"
                  disabled={!form.title.trim() || createEpicMutation.isPending || uploading}
                  onClick={handleCreate}
                >
                  {uploading ? "Uploading images..." : createEpicMutation.isPending ? "Creating..." : "Create Initiative"}
                </button>
              </div>
              {createEpicMutation.isError && (
                <p className="text-sm text-red-400">Failed to create: {(createEpicMutation.error as Error).message}</p>
              )}
            </div>
          </section>
        )}

        <InitiativeFilters
          options={{
            initiativeTypes: mockTaxonomy.initiativeTypes,
            markets: mockTaxonomy.markets,
            owners: Array.from(new Set((epicsQuery.data ?? []).map((item) => item.owner).filter(Boolean) as string[])),
            stages: stageNames,
            stageLabels: displayNameMap,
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
