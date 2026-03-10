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
/*  Modal                                                              */
/* ------------------------------------------------------------------ */

const Modal = ({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
    <div
      className="bg-[var(--dk-surface)] border border-border rounded-xl shadow-2xl w-full max-w-lg mx-4"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between px-6 py-4 border-b border-border">
        <h3 className="text-lg font-semibold">{title}</h3>
        <button className="text-textMuted hover:text-textDim text-xl leading-none" onClick={onClose}>&times;</button>
      </div>
      <div className="px-6 py-5 overflow-y-auto" style={{ maxHeight: "70vh" }}>
        {children}
      </div>
    </div>
  </div>
);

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
  const stageLabel = (code: string) => {
    const s = stagesQuery.data?.find((st) => st.id === code || st.name === code);
    return s?.display_name || s?.name || code;
  };

  const capabilityName = (id: string) =>
    capabilitiesQuery.data?.find((c) => c.id === id)?.name || id;

  const skillName = (id: string) =>
    skillsQuery.data?.find((s) => s.id === id)?.name || id;

  const modeBadge = (mode?: string) => {
    if (mode === "manual") return <span className="badge badge-yellow">MANUAL</span>;
    return <span className="badge badge-green">AUTO</span>;
  };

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
        <div className="flex items-center justify-between -mt-3 mb-4">
          <p className="text-xs text-textMuted max-w-xl">
            Configure which AI capabilities and skills run automatically when an initiative enters each stage in the Product Portal.
          </p>
          <button className="btn btn-primary btn-sm shrink-0 ml-4" onClick={openAddModal}>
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

        {/* Grid layout for stage cards */}
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {mappingsQuery.data?.map((stage) => (
            <div key={stage.stage_code} className="preview-card flex flex-col">
              <h3 className="text-sm font-bold mb-3 pb-2 border-b border-border">
                {stageLabel(stage.stage_code)}
              </h3>

              {/* Capabilities */}
              {stage.capabilities.length > 0 && (
                <div className="mb-3">
                  <div className="text-xs text-textMuted mb-2 font-medium uppercase tracking-wide">
                    Capabilities
                  </div>
                  <div className="space-y-1.5">
                    {stage.capabilities.map((cap) => {
                      const deleteKey = `cap-${stage.stage_code}-${cap.capability_id}`;
                      return (
                        <div
                          key={cap.id || cap.capability_id}
                          className="flex items-center justify-between gap-2 p-2 rounded-lg border border-border bg-surface2/30 text-sm"
                        >
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-sm truncate">
                              {cap.capability_name || capabilityName(cap.capability_id)}
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              {modeBadge(cap.execution_mode)}
                              {cap.priority != null && cap.priority > 0 && (
                                <span className="badge badge-gray">P{cap.priority}</span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {confirmDeleteId === deleteKey ? (
                              <>
                                <button
                                  className="btn btn-danger btn-sm text-xs"
                                  disabled={removeCapability.isPending}
                                  onClick={() =>
                                    removeCapability.mutate({ stageCode: stage.stage_code, capabilityId: cap.capability_id })
                                  }
                                >
                                  {removeCapability.isPending ? "..." : "Yes"}
                                </button>
                                <button
                                  className="btn btn-ghost btn-sm text-xs"
                                  onClick={() => setConfirmDeleteId(null)}
                                >
                                  No
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  className="btn btn-ghost btn-sm text-xs"
                                  onClick={() => openEditCapability(stage.stage_code, cap)}
                                >
                                  Edit
                                </button>
                                <button
                                  className="btn btn-danger btn-sm text-xs"
                                  onClick={() => setConfirmDeleteId(deleteKey)}
                                >
                                  Remove
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Skills */}
              {stage.skills.length > 0 && (
                <div>
                  <div className="text-xs text-textMuted mb-2 font-medium uppercase tracking-wide">
                    Skills
                  </div>
                  <div className="space-y-1.5">
                    {stage.skills.map((skill) => {
                      const deleteKey = `skill-${stage.stage_code}-${skill.skill_id}`;
                      return (
                        <div
                          key={skill.id || skill.skill_id}
                          className="flex items-center justify-between gap-2 p-2 rounded-lg border border-border bg-surface2/30 text-sm"
                        >
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-sm truncate">
                              {skill.skill_name || skillName(skill.skill_id)}
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              {modeBadge(skill.execution_mode)}
                              {skill.execution_order != null && (
                                <span className="badge badge-gray">Order: {skill.execution_order}</span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {confirmDeleteId === deleteKey ? (
                              <>
                                <button
                                  className="btn btn-danger btn-sm text-xs"
                                  disabled={removeSkill.isPending}
                                  onClick={() =>
                                    removeSkill.mutate({ stageCode: stage.stage_code, skillId: skill.skill_id })
                                  }
                                >
                                  {removeSkill.isPending ? "..." : "Yes"}
                                </button>
                                <button
                                  className="btn btn-ghost btn-sm text-xs"
                                  onClick={() => setConfirmDeleteId(null)}
                                >
                                  No
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  className="btn btn-ghost btn-sm text-xs"
                                  onClick={() => openEditSkill(stage.stage_code, skill)}
                                >
                                  Edit
                                </button>
                                <button
                                  className="btn btn-danger btn-sm text-xs"
                                  onClick={() => setConfirmDeleteId(deleteKey)}
                                >
                                  Remove
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {stage.capabilities.length === 0 && stage.skills.length === 0 && (
                <p className="text-xs text-textMuted">No capabilities or skills mapped.</p>
              )}
            </div>
          ))}
        </div>
      </RuntimeCard>

      {/* ============================================================= */}
      {/*  Add / Edit Modal                                              */}
      {/* ============================================================= */}
      {showModal && (
        <Modal title={editMode ? "Edit Mapping" : "Add Mapping"} onClose={closeModal}>
          {saveCapability.isError && <RuntimeError message={(saveCapability.error as Error).message} />}
          {saveSkill.isError && <RuntimeError message={(saveSkill.error as Error).message} />}

          <div className="space-y-4">
            {/* Stage selector */}
            <div>
              <label className="block text-sm font-medium mb-1">Stage</label>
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

            {/* Type selector */}
            <div>
              <label className="block text-sm font-medium mb-1">Type</label>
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

            {/* Item selector */}
            <div>
              <label className="block text-sm font-medium mb-1">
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

            {/* Execution mode */}
            <div>
              <label className="block text-sm font-medium mb-1">Execution Mode</label>
              <select
                className="form-input w-full"
                value={modalForm.execution_mode}
                onChange={(e) => setModalForm({ ...modalForm, execution_mode: e.target.value })}
              >
                <option value="auto">Auto</option>
                <option value="manual">Manual</option>
              </select>
              <p className="text-xs text-textMuted mt-1">
                Auto: triggers automatically on stage change. Manual: only runs when explicitly triggered.
              </p>
            </div>

            {/* Priority (capability only) */}
            {modalForm.type === "capability" && (
              <div>
                <label className="block text-sm font-medium mb-1">Priority</label>
                <input
                  className="form-input w-full"
                  type="number"
                  min={0}
                  value={modalForm.priority}
                  onChange={(e) => setModalForm({ ...modalForm, priority: Number(e.target.value) || 0 })}
                />
                <p className="text-xs text-textMuted mt-1">Higher priority capabilities run first.</p>
              </div>
            )}

            {/* Execution order (skill only) */}
            {modalForm.type === "skill" && (
              <div>
                <label className="block text-sm font-medium mb-1">Execution Order</label>
                <input
                  className="form-input w-full"
                  type="number"
                  min={0}
                  value={modalForm.execution_order}
                  onChange={(e) => setModalForm({ ...modalForm, execution_order: Number(e.target.value) || 0 })}
                />
                <p className="text-xs text-textMuted mt-1">Lower order skills run first.</p>
              </div>
            )}

            {/* Actions */}
            <div className="flex justify-end gap-3 pt-2">
              <button className="btn btn-ghost" onClick={closeModal}>
                Cancel
              </button>
              <button
                className="btn btn-primary"
                disabled={isSaving || !modalForm.stage_code || !modalForm.item_id}
                onClick={handleSave}
              >
                {isSaving ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
