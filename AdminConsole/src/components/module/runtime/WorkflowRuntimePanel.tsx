"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  leanAiApi,
  type JourneyStageRow,
  type WorkflowTransitionRow,
  type WorkflowStageArtifactRow,
} from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

type WorkflowPath = "/workflow/stages" | "/workflow/transitions" | "/workflow/stage-artifacts";

export const WorkflowRuntimePanel = ({ path }: { path: string }) => {
  const queryClient = useQueryClient();

  const stagesQuery = useQuery({
    queryKey: ["journey-stages"],
    queryFn: leanAiApi.listJourneyStages,
    enabled: path === "/workflow/stages" || path === "/workflow/transitions" || path === "/workflow/stage-artifacts",
  });

  const transitionsQuery = useQuery({
    queryKey: ["workflow-transitions"],
    queryFn: leanAiApi.listWorkflowTransitions,
    enabled: path === "/workflow/stages" || path === "/workflow/transitions",
  });

  const artifactsQuery = useQuery({
    queryKey: ["workflow-stage-artifacts"],
    queryFn: leanAiApi.listWorkflowStageArtifacts,
    enabled: path === "/workflow/stages" || path === "/workflow/stage-artifacts",
  });

  const stageNames = stagesQuery.data?.map((s) => s.name) ?? [
    "IDEA", "STRUCTURE", "AI_ANALYSIS", "BUSINESS_CASE", "GOVERNANCE", "DECISION", "INITIATIVE_BOARD",
  ];

  // Map code → display name for dropdowns
  const stageDisplayMap: Record<string, string> = {};
  (stagesQuery.data ?? []).forEach((s) => { stageDisplayMap[s.name] = s.display_name || s.name.replaceAll("_", " "); });
  // Fallback for when stages aren't loaded yet
  stageNames.forEach((n) => { if (!stageDisplayMap[n]) stageDisplayMap[n] = n.replaceAll("_", " "); });

  if ((path as WorkflowPath) === "/workflow/stages") {
    return <StageEditor stages={stagesQuery} transitions={transitionsQuery} artifacts={artifactsQuery} />;
  }

  if ((path as WorkflowPath) === "/workflow/transitions") {
    return <TransitionEditor stageNames={stageNames} transitionsQuery={transitionsQuery} stageDisplayMap={stageDisplayMap} />;
  }

  return <ArtifactEditor stageNames={stageNames} artifactsQuery={artifactsQuery} stageDisplayMap={stageDisplayMap} />;
};

// ── Stage Form Modal ──

function StageFormModal({
  title,
  form,
  setForm,
  onSubmit,
  onClose,
  isPending,
  submitLabel,
  error,
}: {
  title: string;
  form: { name: string; display_name: string; description: string; color: string; kb_query: string };
  setForm: (f: { name: string; display_name: string; description: string; color: string; kb_query: string }) => void;
  onSubmit: () => void;
  onClose: () => void;
  isPending: boolean;
  submitLabel: string;
  error?: string | null;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        className="border border-border rounded-lg shadow-xl w-full max-w-lg mx-4 flex flex-col max-h-[90vh]"
        style={{ backgroundColor: "var(--dk-surface, #18181B)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 border-b border-border flex-shrink-0">
          <h3 className="font-semibold text-lg">{title}</h3>
          <button className="text-textMuted hover:text-textMain text-lg" onClick={onClose}>&#10005;</button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto">
          <div>
            <label className="text-xs text-textMuted block mb-1">Stage Code</label>
            <input
              className="form-input w-full font-mono"
              placeholder="e.g. PILOT"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value.toUpperCase().replace(/\s+/g, "_") })}
            />
            <p className="text-[10px] text-textMuted mt-0.5">Internal identifier used in the system. Use UPPER_SNAKE_CASE.</p>
          </div>

          <div className="grid grid-cols-[1fr_auto] gap-3">
            <div>
              <label className="text-xs text-textMuted block mb-1">Display Name</label>
              <input
                className="form-input w-full"
                placeholder="e.g. Pilot"
                value={form.display_name}
                onChange={(e) => setForm({ ...form, display_name: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs text-textMuted block mb-1">Color</label>
              <div className="flex items-center gap-2 mt-0.5">
                <input
                  type="color"
                  value={form.color}
                  onChange={(e) => setForm({ ...form, color: e.target.value })}
                  className="w-8 h-8 rounded cursor-pointer border border-border bg-transparent"
                />
                <span className="text-xs text-textMuted font-mono">{form.color}</span>
              </div>
            </div>
          </div>

          <div>
            <label className="text-xs text-textMuted block mb-1">Description</label>
            <input
              className="form-input w-full"
              placeholder="Stage description..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <div>
            <label className="text-xs text-textMuted block mb-1">KB Query (palavras-chave para busca na Knowledge Base neste estagio)</label>
            <input
              className="form-input w-full"
              placeholder="e.g. governance compliance regulatory approval policy"
              value={form.kb_query}
              onChange={(e) => setForm({ ...form, kb_query: e.target.value })}
            />
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-2 p-4 border-t border-border flex-shrink-0">
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button
            className="btn btn-primary"
            disabled={isPending || !form.name.trim() || !form.display_name.trim()}
            onClick={onSubmit}
          >
            {isPending ? "Saving..." : submitLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Stage Editor (Full CRUD) ──

function StageEditor({
  stages,
  transitions,
  artifacts,
}: {
  stages: ReturnType<typeof useQuery<JourneyStageRow[]>>;
  transitions: ReturnType<typeof useQuery<any[]>>;
  artifacts: ReturnType<typeof useQuery<any[]>>;
}) {
  const queryClient = useQueryClient();
  const [modal, setModal] = useState<{ mode: "create" | "edit"; id?: string } | null>(null);
  const [form, setForm] = useState({ name: "", display_name: "", description: "", color: "#71717A", kb_query: "" });
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: leanAiApi.createJourneyStage,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["journey-stages"] });
      setModal(null);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...payload }: { id: string } & Parameters<typeof leanAiApi.updateJourneyStage>[1]) =>
      leanAiApi.updateJourneyStage(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["journey-stages"] });
      setModal(null);
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, is_enabled }: { id: string; is_enabled: boolean }) =>
      leanAiApi.updateJourneyStage(id, { is_enabled }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["journey-stages"] }),
  });

  const deleteMutation = useMutation({
    mutationFn: leanAiApi.deleteJourneyStage,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["journey-stages"] });
      setConfirmDeleteId(null);
    },
  });

  const reorderMutation = useMutation({
    mutationFn: leanAiApi.reorderJourneyStages,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["journey-stages"] }),
  });

  const moveStage = (stage: JourneyStageRow, direction: "up" | "down") => {
    if (!stages.data) return;
    const sorted = [...stages.data].sort((a, b) => a.stage_order - b.stage_order);
    const idx = sorted.findIndex((s) => s.id === stage.id);
    if (direction === "up" && idx <= 0) return;
    if (direction === "down" && idx >= sorted.length - 1) return;
    const swapIdx = direction === "up" ? idx - 1 : idx + 1;
    const reordered = [...sorted];
    [reordered[idx], reordered[swapIdx]] = [reordered[swapIdx], reordered[idx]];
    const order = reordered.map((s, i) => ({ id: s.id, stage_order: i + 1 }));
    reorderMutation.mutate(order);
  };

  const openCreate = () => {
    setForm({ name: "", display_name: "", description: "", color: "#71717A", kb_query: "" });
    setModal({ mode: "create" });
  };

  const openEdit = (stage: JourneyStageRow) => {
    setForm({
      name: stage.name,
      display_name: stage.display_name,
      description: stage.description ?? "",
      color: stage.color ?? "#71717A",
      kb_query: stage.kb_query ?? "",
    });
    setModal({ mode: "edit", id: stage.id });
    setConfirmDeleteId(null);
  };

  const saveMutation = modal?.mode === "edit" ? updateMutation : createMutation;

  const isLoading = stages.isLoading || transitions.isLoading || artifacts.isLoading;

  const transitionCount: Record<string, number> = {};
  const artifactCount: Record<string, number> = {};
  transitions.data?.forEach((t: any) => { transitionCount[t.from_stage] = (transitionCount[t.from_stage] ?? 0) + 1; });
  artifacts.data?.forEach((a: any) => { artifactCount[a.stage] = (artifactCount[a.stage] ?? 0) + 1; });

  const sortedStages = [...(stages.data ?? [])].sort((a, b) => a.stage_order - b.stage_order);

  return (
    <div className="space-y-6">
      <RuntimeCard title="Journey Stages">
        {isLoading && <RuntimeLoading message="Loading stages..." />}
        {stages.isError && <RuntimeError message={(stages.error as Error).message} />}

        {sortedStages.length > 0 && (
          <div className="space-y-2">
            {sortedStages.map((stage, idx) => (
              <div
                key={stage.id}
                className="rounded-lg border border-border p-4 flex items-start gap-4 transition-all hover:border-[var(--brand-accent-border,var(--lx-gold-border))]"
                style={{ opacity: stage.is_enabled ? 1 : 0.5 }}
              >
                {/* Order + Color */}
                <div className="flex flex-col items-center gap-1 flex-shrink-0">
                  <button
                    className="text-xs text-textMuted hover:text-textMain disabled:opacity-30"
                    disabled={idx === 0 || reorderMutation.isPending}
                    onClick={() => moveStage(stage, "up")}
                  >
                    &#9650;
                  </button>
                  <div
                    className="w-8 h-8 rounded-md flex items-center justify-center text-xs font-bold text-white"
                    style={{ background: stage.color }}
                  >
                    {idx + 1}
                  </div>
                  <button
                    className="text-xs text-textMuted hover:text-textMain disabled:opacity-30"
                    disabled={idx === sortedStages.length - 1 || reorderMutation.isPending}
                    onClick={() => moveStage(stage, "down")}
                  >
                    &#9660;
                  </button>
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm">{stage.display_name}</span>
                    <span className="text-xs text-textMuted font-mono">{stage.name}</span>
                    {!stage.is_enabled && <span className="badge badge-gray text-[10px]">Disabled</span>}
                  </div>
                  <p className="text-xs text-textMuted mt-0.5">{stage.description || "No description"}</p>
                  <div className="flex gap-4 mt-1 text-[11px] text-textMuted">
                    <span>{transitionCount[stage.name] ?? 0} transitions</span>
                    <span>{artifactCount[stage.name] ?? 0} artifacts</span>
                    {stage.kb_query && <span>KB: &quot;{stage.kb_query}&quot;</span>}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1 flex-shrink-0">
                  {confirmDeleteId === stage.id ? (
                    <>
                      <span className="text-xs text-red-400 mr-1">Delete?</span>
                      <button
                        className="btn btn-danger btn-sm"
                        disabled={deleteMutation.isPending}
                        onClick={() => deleteMutation.mutate(stage.id)}
                      >
                        {deleteMutation.isPending ? "..." : "Yes"}
                      </button>
                      <button className="btn btn-ghost btn-sm" onClick={() => setConfirmDeleteId(null)}>No</button>
                    </>
                  ) : (
                    <>
                      <button className="btn btn-ghost btn-sm" onClick={() => openEdit(stage)}>Edit</button>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => toggleMutation.mutate({ id: stage.id, is_enabled: !stage.is_enabled })}
                      >
                        {stage.is_enabled ? "Disable" : "Enable"}
                      </button>
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => setConfirmDeleteId(stage.id)}
                      >
                        Del
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-4">
          <button className="btn btn-primary" onClick={openCreate}>+ Add New Stage</button>
        </div>
      </RuntimeCard>

      {/* Create / Edit Modal */}
      {modal && (
        <StageFormModal
          title={modal.mode === "edit" ? "Edit Stage" : "New Stage"}
          form={form}
          setForm={setForm}
          isPending={saveMutation.isPending}
          submitLabel={modal.mode === "edit" ? "Save Changes" : "Create Stage"}
          error={saveMutation.isError ? (saveMutation.error as Error).message : null}
          onClose={() => setModal(null)}
          onSubmit={() => {
            if (modal.mode === "edit" && modal.id) {
              updateMutation.mutate({ id: modal.id, name: form.name, display_name: form.display_name, description: form.description, color: form.color, kb_query: form.kb_query });
            } else {
              createMutation.mutate(form);
            }
          }}
        />
      )}
    </div>
  );
}

// ── Transition Editor (Full CRUD) ──

function TransitionEditor({
  stageNames,
  transitionsQuery,
  stageDisplayMap = {},
}: {
  stageNames: string[];
  transitionsQuery: ReturnType<typeof useQuery<WorkflowTransitionRow[]>>;
  stageDisplayMap?: Record<string, string>;
}) {
  const queryClient = useQueryClient();
  const [modal, setModal] = useState<{ mode: "create" | "edit"; id?: string } | null>(null);
  const [form, setForm] = useState({ from_stage: stageNames[0] ?? "IDEA", to_stage: stageNames[1] ?? "STRUCTURE", condition: "" });
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: leanAiApi.createWorkflowTransition,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workflow-transitions"] });
      setModal(null);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...payload }: { id: string; from_stage?: string; to_stage?: string; condition?: string }) =>
      leanAiApi.updateWorkflowTransition(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workflow-transitions"] });
      setModal(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: leanAiApi.deleteWorkflowTransition,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workflow-transitions"] });
      setConfirmDeleteId(null);
    },
  });

  const openCreate = () => {
    setForm({ from_stage: stageNames[0] ?? "IDEA", to_stage: stageNames[1] ?? "STRUCTURE", condition: "" });
    setModal({ mode: "create" });
  };

  const openEdit = (row: WorkflowTransitionRow) => {
    setForm({ from_stage: row.from_stage, to_stage: row.to_stage, condition: row.condition ?? "" });
    setModal({ mode: "edit", id: row.id });
    setConfirmDeleteId(null);
  };

  const saveMutation = modal?.mode === "edit" ? updateMutation : createMutation;

  return (
    <div className="space-y-6">
      <RuntimeCard title="Transition Rules">
        {transitionsQuery.isLoading && <RuntimeLoading message="Loading transitions..." />}
        {transitionsQuery.isError && <RuntimeError message={(transitionsQuery.error as Error).message} />}
        {transitionsQuery.data && transitionsQuery.data.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>From</th>
                  <th>To</th>
                  <th>Condition</th>
                  <th>Auto</th>
                  <th style={{ width: 140 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {transitionsQuery.data.map((rule) => (
                  <tr key={rule.id}>
                    <td>{stageDisplayMap[rule.from_stage] ?? rule.from_stage}</td>
                    <td>{stageDisplayMap[rule.to_stage] ?? rule.to_stage}</td>
                    <td>{rule.condition || "-"}</td>
                    <td>{rule.auto ? "YES" : "NO"}</td>
                    <td>
                      {confirmDeleteId === rule.id ? (
                        <div className="flex items-center gap-1">
                          <span className="text-xs text-red-400">Delete?</span>
                          <button
                            className="btn btn-danger btn-sm"
                            disabled={deleteMutation.isPending}
                            onClick={() => deleteMutation.mutate(rule.id)}
                          >
                            {deleteMutation.isPending ? "..." : "Yes"}
                          </button>
                          <button className="btn btn-ghost btn-sm" onClick={() => setConfirmDeleteId(null)}>No</button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1">
                          <button className="btn btn-ghost btn-sm" onClick={() => openEdit(rule)}>Edit</button>
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => setConfirmDeleteId(rule.id)}
                          >
                            Del
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {transitionsQuery.data && transitionsQuery.data.length === 0 && (
          <p className="text-sm text-textMuted">No transitions configured yet.</p>
        )}
        <button className="btn btn-primary mt-3" onClick={openCreate}>+ Add New Transition</button>
      </RuntimeCard>

      {/* Transition Edit/Create Modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setModal(null)}>
          <div
            className="border border-border rounded-lg shadow-xl w-full max-w-lg mx-4 flex flex-col"
            style={{ backgroundColor: "var(--dk-surface, #18181B)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b border-border">
              <h3 className="font-semibold text-lg">{modal.mode === "edit" ? "Edit Transition" : "New Transition"}</h3>
              <button className="text-textMuted hover:text-textMain text-lg" onClick={() => setModal(null)}>✕</button>
            </div>
            <div className="p-4 space-y-4">
              <div>
                <label className="text-xs text-textMuted block mb-1">From Stage</label>
                <select
                  className="form-input w-full"
                  value={form.from_stage}
                  onChange={(e) => setForm({ ...form, from_stage: e.target.value })}
                >
                  {stageNames.map((s) => (
                    <option key={s} value={s}>{stageDisplayMap[s] ?? s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-textMuted block mb-1">To Stage</label>
                <select
                  className="form-input w-full"
                  value={form.to_stage}
                  onChange={(e) => setForm({ ...form, to_stage: e.target.value })}
                >
                  {stageNames.map((s) => (
                    <option key={s} value={s}>{stageDisplayMap[s] ?? s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-textMuted block mb-1">Condition</label>
                <input
                  className="form-input w-full"
                  placeholder="e.g. score >= 80"
                  value={form.condition}
                  onChange={(e) => setForm({ ...form, condition: e.target.value })}
                  autoFocus
                />
              </div>
              {saveMutation.isError && <p className="text-xs text-red-400">{(saveMutation.error as Error).message}</p>}
            </div>
            <div className="flex items-center justify-end gap-2 p-4 border-t border-border">
              <button className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button>
              <button
                className="btn btn-primary"
                disabled={saveMutation.isPending}
                onClick={() => {
                  if (modal.mode === "edit" && modal.id) {
                    updateMutation.mutate({ id: modal.id, ...form });
                  } else {
                    createMutation.mutate(form);
                  }
                }}
              >
                {saveMutation.isPending ? "Saving..." : modal.mode === "edit" ? "Save Changes" : "Create Transition"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Artifact Form Modal ──

function ArtifactFormModal({
  title,
  stageNames,
  stageDisplayMap = {},
  form,
  setForm,
  onSubmit,
  onClose,
  isPending,
  submitLabel,
  error,
  disableStage,
}: {
  title: string;
  stageNames: string[];
  stageDisplayMap?: Record<string, string>;
  form: { stage: string; artifact_type: string; required: boolean; description: string; template: string };
  setForm: (f: { stage: string; artifact_type: string; required: boolean; description: string; template: string }) => void;
  onSubmit: () => void;
  onClose: () => void;
  isPending: boolean;
  submitLabel: string;
  error?: string | null;
  disableStage?: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        className="border border-border rounded-lg shadow-xl w-full max-w-lg mx-4 flex flex-col max-h-[90vh]"
        style={{ backgroundColor: "var(--dk-surface, #18181B)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 border-b border-border flex-shrink-0">
          <h3 className="font-semibold text-lg">{title}</h3>
          <button className="text-textMuted hover:text-textMain text-lg" onClick={onClose}>✕</button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto">
          <div>
            <label className="text-xs text-textMuted block mb-1">Stage</label>
            <select
              className="form-input w-full"
              value={form.stage}
              onChange={(e) => setForm({ ...form, stage: e.target.value })}
              disabled={disableStage}
            >
              {stageNames.map((s) => (
                <option key={s} value={s}>{stageDisplayMap[s] ?? s}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs text-textMuted block mb-1">Artifact Type</label>
            <input
              className="form-input w-full"
              placeholder="e.g. BUSINESS_CASE, RISK_ASSESSMENT"
              value={form.artifact_type}
              onChange={(e) => setForm({ ...form, artifact_type: e.target.value })}
              autoFocus
            />
          </div>

          <div>
            <label className="text-xs text-textMuted block mb-1">Description</label>
            <textarea
              className="form-input w-full"
              rows={3}
              placeholder="Describe what this artifact should contain..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <div>
            <label className="text-xs text-textMuted block mb-1">Template (AI generation prompt)</label>
            <textarea
              className="form-input w-full font-mono text-xs"
              rows={10}
              placeholder={"Write the template or prompt that AI will use to generate this artifact.\n\nExample:\n# Risk Assessment\n## Executive Summary\n...\n## Risk Categories\n- Market Risk\n- Technical Risk\n..."}
              value={form.template}
              onChange={(e) => setForm({ ...form, template: e.target.value })}
            />
          </div>

          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={form.required}
              onChange={(e) => setForm({ ...form, required: e.target.checked })}
            />
            Required artifact (blocks stage advancement)
          </label>

          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-2 p-4 border-t border-border flex-shrink-0">
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button
            className="btn btn-primary"
            disabled={isPending || !form.artifact_type.trim()}
            onClick={onSubmit}
          >
            {isPending ? "Saving..." : submitLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Artifact Editor (Full CRUD) ──

function ArtifactEditor({
  stageNames,
  artifactsQuery,
  stageDisplayMap = {},
}: {
  stageNames: string[];
  artifactsQuery: ReturnType<typeof useQuery<WorkflowStageArtifactRow[]>>;
  stageDisplayMap?: Record<string, string>;
}) {
  const queryClient = useQueryClient();
  const [modal, setModal] = useState<{ mode: "create" | "edit"; id?: string } | null>(null);
  const [form, setForm] = useState({
    stage: stageNames[3] ?? "BUSINESS_CASE",
    artifact_type: "",
    required: true,
    description: "",
    template: "",
  });
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: leanAiApi.createWorkflowStageArtifact,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workflow-stage-artifacts"] });
      setModal(null);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      ...payload
    }: {
      id: string;
      artifact_type?: string;
      description?: string;
      required?: boolean;
      template?: string;
    }) => leanAiApi.updateWorkflowStageArtifact(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workflow-stage-artifacts"] });
      setModal(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: leanAiApi.deleteWorkflowStageArtifact,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workflow-stage-artifacts"] });
      setConfirmDeleteId(null);
    },
  });

  const openCreate = () => {
    setForm({ stage: stageNames[3] ?? "BUSINESS_CASE", artifact_type: "", required: true, description: "", template: "" });
    setModal({ mode: "create" });
  };

  const openEdit = (row: WorkflowStageArtifactRow) => {
    setForm({
      stage: row.stage,
      artifact_type: row.artifact_type,
      required: row.required,
      description: row.description ?? "",
      template: (row as any).template ?? "",
    });
    setModal({ mode: "edit", id: row.id });
    setConfirmDeleteId(null);
  };

  const saveMutation = modal?.mode === "edit" ? updateMutation : createMutation;

  return (
    <div className="space-y-6">
      <RuntimeCard title="Stage Artifacts">
        {artifactsQuery.isLoading && <RuntimeLoading message="Loading artifacts..." />}
        {artifactsQuery.isError && <RuntimeError message={(artifactsQuery.error as Error).message} />}
        {artifactsQuery.data && artifactsQuery.data.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Stage</th>
                  <th>Artifact Type</th>
                  <th>Required</th>
                  <th>Description</th>
                  <th style={{ width: 140 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {artifactsQuery.data.map((item) => (
                  <tr key={item.id}>
                    <td>{stageDisplayMap[item.stage] ?? item.stage}</td>
                    <td>{item.artifact_type.replaceAll("_", " ")}</td>
                    <td>
                      <span className={`badge ${item.required ? "badge-green" : "badge-gray"}`}>
                        {item.required ? "YES" : "NO"}
                      </span>
                    </td>
                    <td className="max-w-[300px] truncate" title={item.description || ""}>{item.description || "—"}</td>
                    <td>
                      {confirmDeleteId === item.id ? (
                        <div className="flex items-center gap-1">
                          <span className="text-xs text-red-400">Delete?</span>
                          <button
                            className="btn btn-danger btn-sm"
                            disabled={deleteMutation.isPending}
                            onClick={() => deleteMutation.mutate(item.id)}
                          >
                            {deleteMutation.isPending ? "..." : "Yes"}
                          </button>
                          <button className="btn btn-ghost btn-sm" onClick={() => setConfirmDeleteId(null)}>No</button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1">
                          <button className="btn btn-ghost btn-sm" onClick={() => openEdit(item)}>Edit</button>
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => setConfirmDeleteId(item.id)}
                          >
                            Del
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {artifactsQuery.data && artifactsQuery.data.length === 0 && (
          <p className="text-sm text-textMuted">No stage artifacts configured yet.</p>
        )}

        <div className="mt-4">
          <button className="btn btn-primary" onClick={openCreate}>+ Add Artifact</button>
        </div>
      </RuntimeCard>

      {/* Create / Edit Modal */}
      {modal && (
        <ArtifactFormModal
          title={modal.mode === "edit" ? "Edit Artifact" : "New Artifact"}
          stageNames={stageNames}
          stageDisplayMap={stageDisplayMap}
          form={form}
          setForm={setForm}
          disableStage={modal.mode === "edit"}
          isPending={saveMutation.isPending}
          submitLabel={modal.mode === "edit" ? "Save Changes" : "Create Artifact"}
          error={saveMutation.isError ? (saveMutation.error as Error).message : null}
          onClose={() => setModal(null)}
          onSubmit={() => {
            if (modal.mode === "edit" && modal.id) {
              updateMutation.mutate({
                id: modal.id,
                artifact_type: form.artifact_type,
                description: form.description,
                required: form.required,
                template: form.template,
              });
            } else {
              createMutation.mutate(form);
            }
          }}
        />
      )}
    </div>
  );
}
