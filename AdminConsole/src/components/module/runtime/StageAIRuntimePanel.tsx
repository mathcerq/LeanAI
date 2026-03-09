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
  <div className="hiw-overlay" onClick={onClose}>
    <div className="hiw-modal" onClick={(e) => e.stopPropagation()}>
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

  /* ---- add-mapping modal ---- */
  const [showAddModal, setShowAddModal] = useState(false);

  /* ---- add-mapping form ---- */
  const [addForm, setAddForm] = useState({
    stage_code: "",
    type: "capability" as "capability" | "skill",
    item_id: "",
    execution_mode: "auto",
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

  const addCapability = useMutation({
    mutationFn: leanAiApi.addCapabilityToStage,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["stage-ai-mappings"] });
      setAddForm({ stage_code: "", type: "capability", item_id: "", execution_mode: "auto" });
      setShowAddModal(false);
    },
  });

  const addSkill = useMutation({
    mutationFn: leanAiApi.addSkillToStage,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["stage-ai-mappings"] });
      setAddForm({ stage_code: "", type: "capability", item_id: "", execution_mode: "auto" });
      setShowAddModal(false);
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
    if (mode === "manual") return <span className="badge badge-yellow">manual</span>;
    return <span className="badge badge-green">auto</span>;
  };

  const handleAddMapping = () => {
    if (!addForm.stage_code || !addForm.item_id) return;

    if (addForm.type === "capability") {
      addCapability.mutate({
        stage_code: addForm.stage_code,
        capability_id: addForm.item_id,
        execution_mode: addForm.execution_mode,
      });
    } else {
      addSkill.mutate({
        stage_code: addForm.stage_code,
        skill_id: addForm.item_id,
        execution_mode: addForm.execution_mode,
      });
    }
  };

  const itemOptions = addForm.type === "capability"
    ? (capabilitiesQuery.data ?? []).map((c) => ({ id: c.id, label: c.name }))
    : (skillsQuery.data ?? []).map((s) => ({ id: s.id, label: s.name }));

  const isAdding = addCapability.isPending || addSkill.isPending;

  /* ---- render ---- */
  return (
    <div className="space-y-6">
      {/* ============================================================= */}
      {/*  Stage AI Mappings                                             */}
      {/* ============================================================= */}
      <RuntimeCard title="Stage AI Mappings">
        <div className="flex items-center justify-between -mt-3 mb-3">
          <span />
          <button
            className="btn btn-primary btn-sm"
            onClick={() => setShowAddModal(true)}
          >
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

        {mappingsQuery.data?.map((stage) => (
          <div key={stage.stage_code} className="preview-card mb-4">
            <h3 className="text-sm font-semibold mb-3">{stageLabel(stage.stage_code)}</h3>

            {/* Capabilities table */}
            {stage.capabilities.length > 0 && (
              <div className="mb-3">
                <div className="text-xs text-textMuted mb-1 font-medium uppercase tracking-wide">
                  Capabilities
                </div>
                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="preview-table">
                    <thead>
                      <tr>
                        <th>Capability</th>
                        <th>Execution Mode</th>
                        <th>Priority</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stage.capabilities.map((cap) => {
                        const deleteKey = `cap-${stage.stage_code}-${cap.capability_id}`;
                        return (
                          <tr key={cap.id || cap.capability_id}>
                            <td>{cap.capability_name || capabilityName(cap.capability_id)}</td>
                            <td>{modeBadge(cap.execution_mode)}</td>
                            <td>
                              {cap.priority != null ? (
                                <span className="badge badge-gray">{cap.priority}</span>
                              ) : (
                                "-"
                              )}
                            </td>
                            <td className="space-x-2">
                              {confirmDeleteId === deleteKey ? (
                                <>
                                  <button
                                    className="btn btn-danger btn-sm"
                                    disabled={removeCapability.isPending}
                                    onClick={() =>
                                      removeCapability.mutate({
                                        stageCode: stage.stage_code,
                                        capabilityId: cap.capability_id,
                                      })
                                    }
                                  >
                                    {removeCapability.isPending ? "Removing..." : "Confirm"}
                                  </button>
                                  <button
                                    className="btn btn-ghost btn-sm"
                                    onClick={() => setConfirmDeleteId(null)}
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <button
                                  className="btn btn-danger btn-sm"
                                  onClick={() => setConfirmDeleteId(deleteKey)}
                                >
                                  Remove
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Skills table */}
            {stage.skills.length > 0 && (
              <div>
                <div className="text-xs text-textMuted mb-1 font-medium uppercase tracking-wide">
                  Skills
                </div>
                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="preview-table">
                    <thead>
                      <tr>
                        <th>Skill</th>
                        <th>Execution Order</th>
                        <th>Execution Mode</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stage.skills.map((skill) => {
                        const deleteKey = `skill-${stage.stage_code}-${skill.skill_id}`;
                        return (
                          <tr key={skill.id || skill.skill_id}>
                            <td>{skill.skill_name || skillName(skill.skill_id)}</td>
                            <td>
                              {skill.execution_order != null ? (
                                <span className="badge badge-gray">{skill.execution_order}</span>
                              ) : (
                                "-"
                              )}
                            </td>
                            <td>{modeBadge(skill.execution_mode)}</td>
                            <td className="space-x-2">
                              {confirmDeleteId === deleteKey ? (
                                <>
                                  <button
                                    className="btn btn-danger btn-sm"
                                    disabled={removeSkill.isPending}
                                    onClick={() =>
                                      removeSkill.mutate({
                                        stageCode: stage.stage_code,
                                        skillId: skill.skill_id,
                                      })
                                    }
                                  >
                                    {removeSkill.isPending ? "Removing..." : "Confirm"}
                                  </button>
                                  <button
                                    className="btn btn-ghost btn-sm"
                                    onClick={() => setConfirmDeleteId(null)}
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <button
                                  className="btn btn-danger btn-sm"
                                  onClick={() => setConfirmDeleteId(deleteKey)}
                                >
                                  Remove
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {stage.capabilities.length === 0 && stage.skills.length === 0 && (
              <p className="text-xs text-textMuted">No capabilities or skills mapped to this stage.</p>
            )}
          </div>
        ))}
      </RuntimeCard>

      {/* ============================================================= */}
      {/*  Add Mapping Modal                                             */}
      {/* ============================================================= */}
      {showAddModal && (
        <Modal title="Add Mapping" onClose={() => setShowAddModal(false)}>
          {addCapability.isError && <RuntimeError message={(addCapability.error as Error).message} />}
          {addSkill.isError && <RuntimeError message={(addSkill.error as Error).message} />}

          <div className="space-y-4">
            {/* Stage selector */}
            <div>
              <label className="block text-sm font-medium mb-1">Stage</label>
              <select
                className="form-input w-full"
                value={addForm.stage_code}
                onChange={(e) => setAddForm({ ...addForm, stage_code: e.target.value })}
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
                value={addForm.type}
                onChange={(e) =>
                  setAddForm({
                    ...addForm,
                    type: e.target.value as "capability" | "skill",
                    item_id: "",
                  })
                }
              >
                <option value="capability">Capability</option>
                <option value="skill">Skill</option>
              </select>
            </div>

            {/* Item selector */}
            <div>
              <label className="block text-sm font-medium mb-1">
                {addForm.type === "capability" ? "Capability" : "Skill"}
              </label>
              <select
                className="form-input w-full"
                value={addForm.item_id}
                onChange={(e) => setAddForm({ ...addForm, item_id: e.target.value })}
              >
                <option value="">
                  Select {addForm.type === "capability" ? "capability" : "skill"}...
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
                value={addForm.execution_mode}
                onChange={(e) => setAddForm({ ...addForm, execution_mode: e.target.value })}
              >
                <option value="auto">Auto</option>
                <option value="manual">Manual</option>
              </select>
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-3 pt-2">
              <button
                className="btn btn-ghost"
                onClick={() => setShowAddModal(false)}
              >
                Cancel
              </button>
              <button
                className="btn btn-primary"
                disabled={isAdding || !addForm.stage_code || !addForm.item_id}
                onClick={handleAddMapping}
              >
                {isAdding ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
