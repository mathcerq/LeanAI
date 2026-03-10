"use client";

import { Suspense, useCallback, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApprovalKanban } from "@/components/approvals/ApprovalKanban";
import { ApprovalQueueTable } from "@/components/approvals/ApprovalQueueTable";
import { InitiativesTable } from "@/components/initiatives/InitiativesTable";
import { InitiativesKanban } from "@/components/initiatives/InitiativesKanban";
import { RoleGuard } from "@/components/layout/RoleGuard";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import { PageHeader } from "@/components/shared/PageHeader";
import { portalApi } from "@/lib/api/portal-api";
import { mockTaxonomy, mockApprovalQueue } from "@/lib/api/mock-adapters";
import { useFiltersStore } from "@/stores/filters-store";
import { useJourneyStages } from "@/features/journey/useJourneyStages";
import type { CreateEpicInput } from "@/types/epic";

interface ImagePreview { file: File; url: string; }
const emptyForm = { title: "", description: "", market_opportunity: "", customer_problem: "", strategy_alignment: "" };

export default function InitiativesPage() {
  return <Suspense><InitiativesContent /></Suspense>;
}

function InitiativesContent() {
  const queryClient = useQueryClient();
  const filters = useFiltersStore();

  /* ── Data queries ─────────────────────────────────── */
  const allEpicsQ = useQuery({ queryKey: ["epics"], queryFn: portalApi.listEpics });
  const myEpicsQ = useQuery({ queryKey: ["my-epics"], queryFn: portalApi.getMyEpics });
  const approvalsQ = useQuery({ queryKey: ["approvals"], queryFn: portalApi.listAllApprovals });

  const { stageNames, displayNameMap } = useJourneyStages();

  const epicsQuery = filters.scope === "mine" ? myEpicsQ : allEpicsQ;
  const epics = epicsQuery.data ?? [];
  const allApprovals = approvalsQ.data ?? [];

  /* ── Approval / Advance mutations ─────────────────── */
  const APPROVAL_STAGES = ["BUSINESS_CASE", "GOVERNANCE"];

  const approvalMutation = useMutation({
    mutationFn: ({ epicId, status, comments }: { epicId: string; status: string; comments?: string }) =>
      portalApi.submitApproval(epicId, "PRODUCT", status, comments),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["epics"] });
      queryClient.invalidateQueries({ queryKey: ["my-epics"] });
      queryClient.invalidateQueries({ queryKey: ["approvals"] });
    },
  });

  const advanceMutation = useMutation({
    mutationFn: (epicId: string) => portalApi.advanceEpic(epicId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["epics"] });
      queryClient.invalidateQueries({ queryKey: ["my-epics"] });
      queryClient.invalidateQueries({ queryKey: ["approvals"] });
    },
  });

  const revertMutation = useMutation({
    mutationFn: ({ epicId, comments }: { epicId: string; comments: string }) =>
      portalApi.revertEpic(epicId, comments),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["epics"] });
      queryClient.invalidateQueries({ queryKey: ["my-epics"] });
      queryClient.invalidateQueries({ queryKey: ["approvals"] });
    },
  });

  const isApprovalStage = (epicId: string) => {
    const epic = epics.find((e) => e.id === epicId);
    return epic ? APPROVAL_STAGES.includes(epic.stage) : false;
  };

  const handleApprove = (epicId: string) => {
    if (isApprovalStage(epicId)) {
      approvalMutation.mutate({ epicId, status: "APPROVED" });
    } else {
      advanceMutation.mutate(epicId);
    }
  };
  const handleReject = (epicId: string, comments: string) => {
    if (isApprovalStage(epicId)) {
      approvalMutation.mutate({ epicId, status: "REJECTED", comments });
    }
  };
  const handleRequestChanges = (epicId: string, comments: string) => {
    revertMutation.mutate({ epicId, comments });
  };

  /* ── Create form ─────────────────────────────────── */
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [images, setImages] = useState<ImagePreview[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const createEpicMutation = useMutation({
    mutationFn: (payload: CreateEpicInput) => portalApi.createEpic(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-epics"] });
      queryClient.invalidateQueries({ queryKey: ["epics"] });
    },
  });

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
            try { await portalApi.uploadEpicAttachments(epic.id, images.map((i) => i.file)); } catch { /* ignore */ }
            setUploading(false);
          }
          resetForm();
        },
      },
    );
  };

  const updateField = (field: keyof typeof emptyForm, value: string) => setForm((prev) => ({ ...prev, [field]: value }));

  const handleDrop = useCallback((e: React.DragEvent) => { e.preventDefault(); addImages(e.dataTransfer.files); }, [addImages]);

  /* ── Filtering ───────────────────────────────────── */
  const owners = useMemo(() => Array.from(new Set(epics.map((e) => e.owner).filter(Boolean) as string[])), [epics]);

  const filtered = useMemo(() => {
    return epics.filter((item) => {
      if (filters.search && !item.title.toLowerCase().includes(filters.search.toLowerCase())) return false;
      if (filters.initiativeType && item.initiativeType !== filters.initiativeType) return false;
      if (filters.market && item.targetMarket !== filters.market) return false;
      if (filters.owner && item.owner !== filters.owner) return false;
      if (filters.stage && item.stage !== filters.stage) return false;
      if ((item.maturityScore ?? 0) < filters.aiScoreMin) return false;
      if (filters.approvalStatus) {
        const status = item.stage === "INITIATIVE_BOARD" ? "APPROVED" : "PENDING";
        if (status !== filters.approvalStatus) return false;
      }
      return true;
    });
  }, [epics, filters]);

  const approvalItems = useMemo(() => mockApprovalQueue(filtered), [filtered]);

  /* ── Helpers ─────────────────────────────────────── */
  const hasActiveFilters = filters.search || filters.initiativeType || filters.market || filters.owner || filters.stage || filters.aiScoreMin > 0 || filters.approvalStatus;

  return (
    <RoleGuard path="/approval-center">
      <div className="portal-grid">
        {/* ── Header ──────────────────────────────── */}
        <PageHeader
          title="Initiatives"
          description="Create, manage, and advance initiatives through the governance pipeline."
          howItWorksKey="approval-center"
          actions={
            <div className="flex items-center gap-2">
              <button
                className="btn btn-ghost text-sm"
                onClick={() => filters.setField("showFilters", !filters.showFilters)}
              >
                {filters.showFilters ? "Hide Filters" : "Filters"}
                {hasActiveFilters && <span className="ml-1 w-2 h-2 rounded-full bg-[var(--lx-gold)] inline-block" />}
              </button>
              <div className="flex gap-1 p-0.5 rounded-md bg-surface2 text-xs">
                <button
                  onClick={() => filters.setField("listView", "kanban")}
                  className={`px-3 py-1.5 rounded transition ${filters.listView === "kanban" ? "bg-surfaceMain text-textMain shadow-sm" : "text-textMuted hover:text-textMain"}`}
                >
                  Kanban
                </button>
                <button
                  onClick={() => filters.setField("listView", "table")}
                  className={`px-3 py-1.5 rounded transition ${filters.listView === "table" ? "bg-surfaceMain text-textMain shadow-sm" : "text-textMuted hover:text-textMain"}`}
                >
                  Table
                </button>
              </div>
              <button
                className="btn btn-primary"
                onClick={() => { if (showCreate) resetForm(); else setShowCreate(true); }}
              >
                {showCreate ? "Cancel" : "Create Initiative"}
              </button>
            </div>
          }
        />

        {/* ── Scope tabs ─────────────────────────── */}
        <div className="flex items-center gap-1 border-b border-border pb-0">
          <button
            onClick={() => filters.setField("scope", "mine")}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition -mb-px ${
              filters.scope === "mine"
                ? "border-[var(--lx-gold)] text-[var(--lx-gold)]"
                : "border-transparent text-textMuted hover:text-textMain"
            }`}
          >
            My Initiatives
          </button>
          <button
            onClick={() => filters.setField("scope", "all")}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition -mb-px ${
              filters.scope === "all"
                ? "border-[var(--lx-gold)] text-[var(--lx-gold)]"
                : "border-transparent text-textMuted hover:text-textMain"
            }`}
          >
            All Initiatives
          </button>
        </div>

        {/* ── Create form ────────────────────────── */}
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

              <div>
                <label className="block text-xs text-textMuted uppercase tracking-wide mb-2">Attachments / Images</label>
                <div
                  className="border-2 border-dashed border-border rounded-lg p-6 text-center cursor-pointer transition hover:border-[var(--lx-gold-border)] hover:bg-surface2"
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleDrop}
                >
                  <input ref={fileInputRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => addImages(e.target.files)} />
                  <p className="text-textMuted text-sm">Click to select images or drag & drop here</p>
                  <p className="text-textDim text-xs mt-1">PNG, JPG, WEBP supported</p>
                </div>
                {images.length > 0 && (
                  <div className="flex gap-3 mt-3 flex-wrap">
                    {images.map((img, idx) => (
                      <div key={idx} className="relative group w-24 h-24 rounded-lg overflow-hidden border border-border">
                        <img src={img.url} alt={img.file.name} className="w-full h-full object-cover" />
                        <button type="button" onClick={() => removeImage(idx)} className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-600 text-white text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition">X</button>
                        <div className="absolute bottom-0 left-0 right-0 bg-black/60 px-1 py-0.5"><p className="text-[10px] text-white truncate">{img.file.name}</p></div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button className="btn btn-ghost" onClick={resetForm}>Cancel</button>
                <button className="btn btn-primary" disabled={!form.title.trim() || createEpicMutation.isPending || uploading} onClick={handleCreate}>
                  {uploading ? "Uploading images..." : createEpicMutation.isPending ? "Creating..." : "Create Initiative"}
                </button>
              </div>
              {createEpicMutation.isError && <p className="text-sm text-red-400">Failed to create: {(createEpicMutation.error as Error).message}</p>}
            </div>
          </section>
        )}

        {/* ── Collapsible filters ────────────────── */}
        {filters.showFilters && (
          <section className="section-card p-4">
            <div className="grid gap-3 lg:grid-cols-4">
              <input className="form-input" placeholder="Search" value={filters.search} onChange={(e) => filters.setField("search", e.target.value)} />
              <select className="form-input" value={filters.initiativeType} onChange={(e) => filters.setField("initiativeType", e.target.value)}>
                <option value="">All initiative types</option>
                {mockTaxonomy.initiativeTypes.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              <select className="form-input" value={filters.market} onChange={(e) => filters.setField("market", e.target.value)}>
                <option value="">All markets</option>
                {mockTaxonomy.markets.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
              <select className="form-input" value={filters.owner} onChange={(e) => filters.setField("owner", e.target.value)}>
                <option value="">All owners</option>
                {owners.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
              <select className="form-input" value={filters.stage} onChange={(e) => filters.setField("stage", e.target.value)}>
                <option value="">All stages</option>
                {stageNames.map((s) => <option key={s} value={s}>{displayNameMap[s] ?? s}</option>)}
              </select>
              <input className="form-input" type="number" min={0} max={100} value={filters.aiScoreMin} onChange={(e) => filters.setField("aiScoreMin", Number(e.target.value) || 0)} placeholder="Min AI score" />
              <select className="form-input" value={filters.approvalStatus} onChange={(e) => filters.setField("approvalStatus", e.target.value)}>
                <option value="">All approval status</option>
                <option value="PENDING">Pending</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
                <option value="REQUEST_CHANGES">Request changes</option>
              </select>
              <button className="btn btn-ghost" onClick={filters.reset}>Clear filters</button>
            </div>
          </section>
        )}

        {/* ── Loading / Error ────────────────────── */}
        {epicsQuery.isLoading && <LoadingState message="Loading initiatives..." />}
        {epicsQuery.isError && <ErrorState message={(epicsQuery.error as Error).message} />}
        {approvalMutation.isError && <ErrorState message={(approvalMutation.error as Error).message} />}
        {advanceMutation.isError && <ErrorState message={(advanceMutation.error as Error).message} />}
        {revertMutation.isError && <ErrorState message={(revertMutation.error as Error).message} />}

        {/* ── Empty state ────────────────────────── */}
        {!epicsQuery.isLoading && !epicsQuery.isError && filtered.length === 0 && (
          <EmptyState title="No initiatives found" message="Create your first initiative to start the governance flow." />
        )}

        {/* ── Content ────────────────────────────── */}
        {filtered.length > 0 && filters.listView === "kanban" && (
          <ApprovalKanban
            epics={filtered}
            onApprove={handleApprove}
            onReject={handleReject}
            onRequestChanges={handleRequestChanges}
            approvals={allApprovals}
          />
        )}

        {filtered.length > 0 && filters.listView === "table" && (
          <ApprovalQueueTable
            items={approvalItems}
            onApprove={(item) => handleApprove(item.epicId)}
            onReject={(item) => handleReject(item.epicId, "Rejected via table view")}
            onRequestChanges={(item) => handleRequestChanges(item.epicId, "Changes requested via table view")}
          />
        )}
      </div>
    </RoleGuard>
  );
}
