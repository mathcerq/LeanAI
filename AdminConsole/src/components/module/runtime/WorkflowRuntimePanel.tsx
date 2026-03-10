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

  if ((path as WorkflowPath) === "/workflow/stages") {
    return <StageEditor stages={stagesQuery} transitions={transitionsQuery} artifacts={artifactsQuery} />;
  }

  if ((path as WorkflowPath) === "/workflow/transitions") {
    return <TransitionEditor stageNames={stageNames} transitionsQuery={transitionsQuery} />;
  }

  return <ArtifactEditor stageNames={stageNames} artifactsQuery={artifactsQuery} />;
};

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
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<JourneyStageRow>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({ name: "", display_name: "", description: "", color: "#71717A" });

  const createMutation = useMutation({
    mutationFn: leanAiApi.createJourneyStage,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["journey-stages"] });
      setShowCreate(false);
      setCreateForm({ name: "", display_name: "", description: "", color: "#71717A" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...payload }: { id: string } & Parameters<typeof leanAiApi.updateJourneyStage>[1]) =>
      leanAiApi.updateJourneyStage(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["journey-stages"] });
      setEditingId(null);
    },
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
    const order = sorted.map((s, i) => {
      if (i === idx) return { id: s.id, stage_order: sorted[swapIdx].stage_order };
      if (i === swapIdx) return { id: s.id, stage_order: sorted[idx].stage_order };
      return { id: s.id, stage_order: s.stage_order };
    });
    reorderMutation.mutate(order);
  };

  const startEdit = (stage: JourneyStageRow) => {
    setEditingId(stage.id);
    setEditForm({ display_name: stage.display_name, description: stage.description, color: stage.color, kb_query: stage.kb_query ?? "" });
    setConfirmDeleteId(null);
  };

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
                    {stage.stage_order}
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
                  {editingId === stage.id ? (
                    <div className="space-y-2">
                      <div className="grid grid-cols-[1fr_120px] gap-2">
                        <input
                          className="form-input"
                          placeholder="Display Name"
                          value={editForm.display_name ?? ""}
                          onChange={(e) => setEditForm({ ...editForm, display_name: e.target.value })}
                        />
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={editForm.color ?? "#71717A"}
                            onChange={(e) => setEditForm({ ...editForm, color: e.target.value })}
                            className="w-8 h-8 rounded cursor-pointer border border-border bg-transparent"
                          />
                          <span className="text-xs text-textMuted font-mono">{editForm.color}</span>
                        </div>
                      </div>
                      <input
                        className="form-input"
                        placeholder="Description"
                        value={editForm.description ?? ""}
                        onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                      />
                      <div>
                        <label className="text-xs text-textMuted block mb-1">KB Query (palavras-chave para busca na Knowledge Base neste estágio)</label>
                        <input
                          className="form-input"
                          placeholder="e.g. governance compliance regulatory approval policy"
                          value={editForm.kb_query ?? ""}
                          onChange={(e) => setEditForm({ ...editForm, kb_query: e.target.value })}
                        />
                      </div>
                      <div className="flex gap-2">
                        <button
                          className="btn btn-primary btn-sm"
                          disabled={updateMutation.isPending}
                          onClick={() => updateMutation.mutate({ id: stage.id, ...editForm })}
                        >
                          {updateMutation.isPending ? "Saving..." : "Save"}
                        </button>
                        <button className="btn btn-ghost btn-sm" onClick={() => setEditingId(null)}>Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm">{stage.display_name}</span>
                        <span className="text-xs text-textMuted font-mono">{stage.name}</span>
                        {!stage.is_enabled && <span className="badge badge-gray text-[10px]">Disabled</span>}
                      </div>
                      <p className="text-xs text-textMuted mt-0.5">{stage.description || "No description"}</p>
                      <div className="flex gap-4 mt-1 text-[11px] text-textMuted">
                        <span>{transitionCount[stage.name] ?? 0} transitions</span>
                        <span>{artifactCount[stage.name] ?? 0} artifacts</span>
                        {stage.kb_query && <span>KB: "{stage.kb_query}"</span>}
                      </div>
                    </>
                  )}
                </div>

                {/* Actions */}
                {editingId !== stage.id && (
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
                        <button className="btn btn-ghost btn-sm" onClick={() => startEdit(stage)}>Edit</button>
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => updateMutation.mutate({ id: stage.id, is_enabled: !stage.is_enabled })}
                        >
                          {stage.is_enabled ? "Disable" : "Enable"}
                        </button>
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => { setConfirmDeleteId(stage.id); setEditingId(null); }}
                        >
                          Del
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </RuntimeCard>

      {/* Create Stage */}
      <RuntimeCard title="Add Stage">
        {createMutation.isError && <RuntimeError message={(createMutation.error as Error).message} />}
        {showCreate ? (
          <div className="space-y-3">
            <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
              <input
                className="form-input"
                placeholder="Internal name (e.g. PILOT)"
                value={createForm.name}
                onChange={(e) => setCreateForm({ ...createForm, name: e.target.value.toUpperCase().replace(/\s+/g, "_") })}
              />
              <input
                className="form-input"
                placeholder="Display name (e.g. Pilot)"
                value={createForm.display_name}
                onChange={(e) => setCreateForm({ ...createForm, display_name: e.target.value })}
              />
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={createForm.color}
                  onChange={(e) => setCreateForm({ ...createForm, color: e.target.value })}
                  className="w-8 h-8 rounded cursor-pointer border border-border bg-transparent"
                />
              </div>
            </div>
            <input
              className="form-input"
              placeholder="Description"
              value={createForm.description}
              onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
            />
            <div className="flex gap-2">
              <button
                className="btn btn-primary"
                disabled={createMutation.isPending || !createForm.name || !createForm.display_name}
                onClick={() => createMutation.mutate(createForm)}
              >
                {createMutation.isPending ? "Creating..." : "Create Stage"}
              </button>
              <button className="btn btn-ghost" onClick={() => setShowCreate(false)}>Cancel</button>
            </div>
          </div>
        ) : (
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>+ Add New Stage</button>
        )}
      </RuntimeCard>
    </div>
  );
}

// ── Transition Editor (Full CRUD) ──

function TransitionEditor({
  stageNames,
  transitionsQuery,
}: {
  stageNames: string[];
  transitionsQuery: ReturnType<typeof useQuery<WorkflowTransitionRow[]>>;
}) {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<{ from_stage: string; to_stage: string; condition: string }>({
    from_stage: "",
    to_stage: "",
    condition: "",
  });
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    from_stage: stageNames[0] ?? "IDEA",
    to_stage: stageNames[1] ?? "STRUCTURE",
    condition: "",
  });

  const createMutation = useMutation({
    mutationFn: leanAiApi.createWorkflowTransition,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workflow-transitions"] });
      setShowCreate(false);
      setCreateForm({ from_stage: stageNames[0] ?? "IDEA", to_stage: stageNames[1] ?? "STRUCTURE", condition: "" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...payload }: { id: string; from_stage?: string; to_stage?: string; condition?: string }) =>
      leanAiApi.updateWorkflowTransition(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workflow-transitions"] });
      setEditingId(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: leanAiApi.deleteWorkflowTransition,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workflow-transitions"] });
      setConfirmDeleteId(null);
    },
  });

  const startEdit = (row: WorkflowTransitionRow) => {
    setEditingId(row.id);
    setEditForm({ from_stage: row.from_stage, to_stage: row.to_stage, condition: row.condition ?? "" });
    setConfirmDeleteId(null);
  };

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
                    {editingId === rule.id ? (
                      <>
                        <td>
                          <select
                            className="form-input"
                            value={editForm.from_stage}
                            onChange={(e) => setEditForm({ ...editForm, from_stage: e.target.value })}
                          >
                            {stageNames.map((s) => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <select
                            className="form-input"
                            value={editForm.to_stage}
                            onChange={(e) => setEditForm({ ...editForm, to_stage: e.target.value })}
                          >
                            {stageNames.map((s) => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <input
                            className="form-input"
                            value={editForm.condition}
                            onChange={(e) => setEditForm({ ...editForm, condition: e.target.value })}
                          />
                        </td>
                        <td>{rule.auto ? "YES" : "NO"}</td>
                        <td>
                          <div className="flex items-center gap-1">
                            <button
                              className="btn btn-primary btn-sm"
                              disabled={updateMutation.isPending}
                              onClick={() => updateMutation.mutate({ id: rule.id, ...editForm })}
                            >
                              {updateMutation.isPending ? "..." : "Save"}
                            </button>
                            <button className="btn btn-ghost btn-sm" onClick={() => setEditingId(null)}>Cancel</button>
                          </div>
                        </td>
                      </>
                    ) : (
                      <>
                        <td>{rule.from_stage}</td>
                        <td>{rule.to_stage}</td>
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
                              <button className="btn btn-ghost btn-sm" onClick={() => startEdit(rule)}>Edit</button>
                              <button
                                className="btn btn-danger btn-sm"
                                onClick={() => { setConfirmDeleteId(rule.id); setEditingId(null); }}
                              >
                                Del
                              </button>
                            </div>
                          )}
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {transitionsQuery.data && transitionsQuery.data.length === 0 && (
          <p className="text-sm text-textMuted">No transitions configured yet.</p>
        )}
      </RuntimeCard>

      <RuntimeCard title="Add Transition Rule">
        {createMutation.isError && <RuntimeError message={(createMutation.error as Error).message} />}
        {showCreate ? (
          <div className="space-y-3">
            <div className="grid gap-3 lg:grid-cols-[1fr_1fr_2fr]">
              <select
                className="form-input"
                value={createForm.from_stage}
                onChange={(e) => setCreateForm({ ...createForm, from_stage: e.target.value })}
              >
                {stageNames.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <select
                className="form-input"
                value={createForm.to_stage}
                onChange={(e) => setCreateForm({ ...createForm, to_stage: e.target.value })}
              >
                {stageNames.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <input
                className="form-input"
                placeholder="Condition (e.g. score >= 80)"
                value={createForm.condition}
                onChange={(e) => setCreateForm({ ...createForm, condition: e.target.value })}
              />
            </div>
            <div className="flex gap-2">
              <button
                className="btn btn-primary"
                disabled={createMutation.isPending || !createForm.condition.trim()}
                onClick={() => createMutation.mutate(createForm)}
              >
                {createMutation.isPending ? "Creating..." : "Create Transition"}
              </button>
              <button className="btn btn-ghost" onClick={() => setShowCreate(false)}>Cancel</button>
            </div>
          </div>
        ) : (
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>+ Add New Transition</button>
        )}
      </RuntimeCard>
    </div>
  );
}

// ── Artifact Form Modal ──

function ArtifactFormModal({
  title,
  stageNames,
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
                <option key={s} value={s}>{s}</option>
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
}: {
  stageNames: string[];
  artifactsQuery: ReturnType<typeof useQuery<WorkflowStageArtifactRow[]>>;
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
                    <td>{item.stage}</td>
                    <td>{item.artifact_type}</td>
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
