"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { leanAiApi } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface CapabilityMapping {
  id: string;
  capability_id: string;
  capability_name?: string;
  execution_mode?: string;
  priority?: number;
}

interface SkillMapping {
  id: string;
  skill_id: string;
  skill_name?: string;
  execution_order?: number;
  execution_mode?: string;
}

interface StageMapping {
  stage_code: string;
  capabilities: CapabilityMapping[];
  skills: SkillMapping[];
}

interface JourneyStageRow {
  id: string;
  name: string;
  display_name?: string;
  color?: string;
}

interface CapabilityRow {
  id: string;
  name: string;
  description?: string;
}

interface SkillRow {
  id: string;
  name: string;
  type?: string;
  description?: string;
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export const StageAIRuntimePanel = () => {
  const queryClient = useQueryClient();

  /* ---- queries ---- */
  const mappingsQuery = useQuery<StageMapping[]>({
    queryKey: ["stage-ai-mappings"],
    queryFn: leanAiApi.listStageAIMappings,
  });

  const stagesQuery = useQuery<JourneyStageRow[]>({
    queryKey: ["journey-stages"],
    queryFn: leanAiApi.listJourneyStages,
  });

  const capabilitiesQuery = useQuery<CapabilityRow[]>({
    queryKey: ["config-capabilities"],
    queryFn: leanAiApi.listCapabilities,
  });

  const skillsQuery = useQuery<SkillRow[]>({
    queryKey: ["config-skills"],
    queryFn: leanAiApi.listSkills,
  });

  /* ---- delete confirmation state ---- */
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  /* ---- add/edit modal ---- */
  const [showModal, setShowModal] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [modalForm, setModalForm] = useState({
    stage_code: "",
    type: "capability" as "capability" | "skill",
    item_id: "",
    execution_mode: "auto",
    priority: 0,
    execution_order: 0,
  });

  /* ---- mutations ---- */
  const removeCapability = useMutation({
    mutationFn: ({ stageCode, capabilityId }: { stageCode: string; capabilityId: string }) =>
      leanAiApi.removeCapabilityFromStage(stageCode, capabilityId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["stage-ai-mappings"] });
      setConfirmDeleteId(null);
    },
  });

  const removeSkill = useMutation({
    mutationFn: ({ stageCode, skillId }: { stageCode: string; skillId: string }) =>
      leanAiApi.removeSkillFromStage(stageCode, skillId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["stage-ai-mappings"] });
      setConfirmDeleteId(null);
    },
  });

  const saveCapability = useMutation({
    mutationFn: leanAiApi.addCapabilityToStage,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["stage-ai-mappings"] });
      closeModal();
    },
  });

  const saveSkill = useMutation({
    mutationFn: leanAiApi.addSkillToStage,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["stage-ai-mappings"] });
      closeModal();
    },
  });

  /* ---- helpers ---- */
  const stageInfo = (code: string) => {
    const s = stagesQuery.data?.find((st) => st.id === code || st.name === code);
    return { label: s?.display_name || s?.name || code, color: s?.color ?? "#71717A" };
  };

  const capabilityName = (id: string) =>
    capabilitiesQuery.data?.find((c) => c.id === id)?.name || id;

  const skillName = (id: string) =>
    skillsQuery.data?.find((s) => s.id === id)?.name || id;

  const closeModal = () => {
    setShowModal(false);
    setEditMode(false);
    setModalForm({ stage_code: "", type: "capability", item_id: "", execution_mode: "auto", priority: 0, execution_order: 0 });
  };

  const openAddModal = () => {
    setEditMode(false);
    setModalForm({ stage_code: "", type: "capability", item_id: "", execution_mode: "auto", priority: 0, execution_order: 0 });
    setShowModal(true);
  };

  const openEditCapability = (stageCode: string, cap: CapabilityMapping) => {
    setEditMode(true);
    setModalForm({
      stage_code: stageCode,
      type: "capability",
      item_id: cap.capability_id,
      execution_mode: cap.execution_mode === "manual" ? "manual" : "auto",
      priority: cap.priority ?? 0,
      execution_order: 0,
    });
    setShowModal(true);
  };

  const openEditSkill = (stageCode: string, skill: SkillMapping) => {
    setEditMode(true);
    setModalForm({
      stage_code: stageCode,
      type: "skill",
      item_id: skill.skill_id,
      execution_mode: skill.execution_mode === "manual" ? "manual" : "auto",
      priority: 0,
      execution_order: skill.execution_order ?? 0,
    });
    setShowModal(true);
  };

  const handleSave = () => {
    if (!modalForm.stage_code || !modalForm.item_id) return;

    if (modalForm.type === "capability") {
      saveCapability.mutate({
        stage_code: modalForm.stage_code,
        capability_id: modalForm.item_id,
        execution_mode: modalForm.execution_mode === "manual" ? "manual" : "automatic",
        priority: modalForm.priority,
      });
    } else {
      saveSkill.mutate({
        stage_code: modalForm.stage_code,
        skill_id: modalForm.item_id,
        execution_order: modalForm.execution_order,
        execution_mode: modalForm.execution_mode === "manual" ? "manual" : "automatic",
      });
    }
  };

  const itemOptions = modalForm.type === "capability"
    ? (capabilitiesQuery.data ?? []).map((c) => ({ id: c.id, label: c.name }))
    : (skillsQuery.data ?? []).map((s) => ({ id: s.id, label: s.name }));

  const isSaving = saveCapability.isPending || saveSkill.isPending;

  /* ---- render ---- */
  return (
    <div className="space-y-6">
      <RuntimeCard title="Stage AI Mappings">
        <div className="flex items-start justify-between gap-4 -mt-3 mb-5">
          <p className="text-xs text-textMuted max-w-2xl">
            Configure which AI capabilities and skills run automatically when an initiative enters each stage in the Product Portal.
          </p>
          <button className="btn btn-primary shrink-0" onClick={openAddModal}>
            + Add Mapping
          </button>
        </div>

        {mappingsQuery.isLoading && <RuntimeLoading message="Loading stage mappings..." />}
        {mappingsQuery.isError && <RuntimeError message={(mappingsQuery.error as Error).message} />}
        {removeCapability.isError && <RuntimeError message={(removeCapability.error as Error).message} />}
        {removeSkill.isError && <RuntimeError message={(removeSkill.error as Error).message} />}

        {mappingsQuery.data && mappingsQuery.data.length === 0 && (
          <p className="text-sm text-textMuted">No stage mappings found. Use the button above to add one.</p>
        )}

        {/* Stage sections — one table per stage */}
        <div className="space-y-5">
          {mappingsQuery.data?.map((stage) => {
            const info = stageInfo(stage.stage_code);
            const allItems = [
              ...stage.capabilities.map((c) => ({
                key: `cap-${stage.stage_code}-${c.capability_id}`,
                kind: "Capability" as const,
                name: c.capability_name || capabilityName(c.capability_id),
                mode: c.execution_mode,
                detail: c.priority != null && c.priority > 0 ? `Priority: ${c.priority}` : "",
                onEdit: () => openEditCapability(stage.stage_code, c),
                onRemove: () => removeCapability.mutate({ stageCode: stage.stage_code, capabilityId: c.capability_id }),
                isRemoving: removeCapability.isPending,
              })),
              ...stage.skills.map((s) => ({
                key: `skill-${stage.stage_code}-${s.skill_id}`,
                kind: "Skill" as const,
                name: s.skill_name || skillName(s.skill_id),
                mode: s.execution_mode,
                detail: s.execution_order != null ? `Order: ${s.execution_order}` : "",
                onEdit: () => openEditSkill(stage.stage_code, s),
                onRemove: () => removeSkill.mutate({ stageCode: stage.stage_code, skillId: s.skill_id }),
                isRemoving: removeSkill.isPending,
              })),
            ];

            return (
              <div key={stage.stage_code} className="rounded-lg border border-border overflow-hidden">
                {/* Stage header */}
                <div
                  className="px-4 py-2.5 flex items-center gap-3 border-b border-border"
                  style={{ backgroundColor: `${info.color}18` }}
                >
                  <div className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: info.color }} />
                  <h3 className="text-sm font-bold">{info.label}</h3>
                  <span className="text-[10px] text-textMuted font-mono">{stage.stage_code}</span>
                  <span className="ml-auto text-[10px] text-textMuted">
                    {stage.capabilities.length} cap · {stage.skills.length} skill
                  </span>
                </div>

                {/* Items table */}
                {allItems.length > 0 ? (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border/50 bg-surface2/20">
                        <th className="text-left px-4 py-2 text-xs text-textMuted font-medium">Name</th>
                        <th className="text-left px-4 py-2 text-xs text-textMuted font-medium w-[90px]">Type</th>
                        <th className="text-left px-4 py-2 text-xs text-textMuted font-medium w-[80px]">Mode</th>
                        <th className="text-left px-4 py-2 text-xs text-textMuted font-medium w-[90px]">Detail</th>
                        <th className="text-right px-4 py-2 text-xs text-textMuted font-medium w-[120px]">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allItems.map((item) => (
                        <tr key={item.key} className="border-b border-border/30 last:border-0 hover:bg-surface2/20 transition-colors">
                          <td className="px-4 py-2.5 font-medium">{item.name}</td>
                          <td className="px-4 py-2.5">
                            <span className={`text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded ${item.kind === "Capability" ? "bg-blue-500/10 text-blue-400" : "bg-purple-500/10 text-purple-400"}`}>
                              {item.kind}
                            </span>
                          </td>
                          <td className="px-4 py-2.5">
                            <span className={`text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded ${item.mode === "manual" ? "bg-amber-500/10 text-amber-400" : "bg-green-500/10 text-green-400"}`}>
                              {item.mode === "manual" ? "Manual" : "Auto"}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-xs text-textMuted font-mono">{item.detail || "—"}</td>
                          <td className="px-4 py-2.5 text-right">
                            {confirmDeleteId === item.key ? (
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  className="btn btn-danger btn-sm text-xs"
                                  disabled={item.isRemoving}
                                  onClick={item.onRemove}
                                >
                                  {item.isRemoving ? "..." : "Yes"}
                                </button>
                                <button
                                  className="btn btn-ghost btn-sm text-xs"
                                  onClick={() => setConfirmDeleteId(null)}
                                >
                                  No
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center justify-end gap-1">
                                <button className="btn btn-ghost btn-sm text-xs" onClick={item.onEdit}>
                                  Edit
                                </button>
                                <button
                                  className="btn btn-ghost btn-sm text-xs text-red-400 hover:text-red-300"
                                  onClick={() => setConfirmDeleteId(item.key)}
                                >
                                  Remove
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="px-4 py-3 text-xs text-textMuted">No capabilities or skills mapped.</p>
                )}
              </div>
            );
          })}
        </div>
      </RuntimeCard>

      {/* ============================================================= */}
      {/*  Add / Edit Modal                                              */}
      {/* ============================================================= */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={closeModal}>
          <div
            className="border border-border rounded-lg shadow-xl w-full max-w-lg mx-4 flex flex-col"
            style={{ backgroundColor: "var(--dk-surface, #18181B)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b border-border">
              <h3 className="font-semibold text-lg">{editMode ? "Edit Mapping" : "Add Mapping"}</h3>
              <button className="text-textMuted hover:text-textMain text-lg" onClick={closeModal}>&#10005;</button>
            </div>

            <div className="p-4 space-y-4 overflow-y-auto" style={{ maxHeight: "70vh" }}>
              {saveCapability.isError && <RuntimeError message={(saveCapability.error as Error).message} />}
              {saveSkill.isError && <RuntimeError message={(saveSkill.error as Error).message} />}

              <div>
                <label className="text-xs text-textMuted block mb-1">Stage</label>
                <select
                  className="form-input w-full"
                  value={modalForm.stage_code}
                  onChange={(e) => setModalForm({ ...modalForm, stage_code: e.target.value })}
                  disabled={editMode}
                >
                  <option value="">Select stage...</option>
                  {stagesQuery.data?.map((st) => (
                    <option key={st.name} value={st.name}>
                      {st.display_name || st.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs text-textMuted block mb-1">Type</label>
                <select
                  className="form-input w-full"
                  value={modalForm.type}
                  onChange={(e) =>
                    setModalForm({
                      ...modalForm,
                      type: e.target.value as "capability" | "skill",
                      item_id: "",
                    })
                  }
                  disabled={editMode}
                >
                  <option value="capability">Capability</option>
                  <option value="skill">Skill</option>
                </select>
              </div>

              <div>
                <label className="text-xs text-textMuted block mb-1">
                  {modalForm.type === "capability" ? "Capability" : "Skill"}
                </label>
                <select
                  className="form-input w-full"
                  value={modalForm.item_id}
                  onChange={(e) => setModalForm({ ...modalForm, item_id: e.target.value })}
                  disabled={editMode}
                >
                  <option value="">
                    Select {modalForm.type === "capability" ? "capability" : "skill"}...
                  </option>
                  {itemOptions.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs text-textMuted block mb-1">Execution Mode</label>
                <select
                  className="form-input w-full"
                  value={modalForm.execution_mode}
                  onChange={(e) => setModalForm({ ...modalForm, execution_mode: e.target.value })}
                >
                  <option value="auto">Auto</option>
                  <option value="manual">Manual</option>
                </select>
                <p className="text-[10px] text-textMuted mt-1">
                  Auto: triggers automatically on stage change. Manual: only runs when explicitly triggered.
                </p>
              </div>

              {modalForm.type === "capability" && (
                <div>
                  <label className="text-xs text-textMuted block mb-1">Priority</label>
                  <input
                    className="form-input w-full"
                    type="number"
                    min={0}
                    value={modalForm.priority}
                    onChange={(e) => setModalForm({ ...modalForm, priority: Number(e.target.value) || 0 })}
                  />
                  <p className="text-[10px] text-textMuted mt-1">Higher priority capabilities run first.</p>
                </div>
              )}

              {modalForm.type === "skill" && (
                <div>
                  <label className="text-xs text-textMuted block mb-1">Execution Order</label>
                  <input
                    className="form-input w-full"
                    type="number"
                    min={0}
                    value={modalForm.execution_order}
                    onChange={(e) => setModalForm({ ...modalForm, execution_order: Number(e.target.value) || 0 })}
                  />
                  <p className="text-[10px] text-textMuted mt-1">Lower order skills run first.</p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 p-4 border-t border-border">
              <button className="btn btn-ghost" onClick={closeModal}>Cancel</button>
              <button
                className="btn btn-primary"
                disabled={isSaving || !modalForm.stage_code || !modalForm.item_id}
                onClick={handleSave}
              >
                {isSaving ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
