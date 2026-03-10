"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { leanAiApi } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

type SkillPath = "/ai/skills" | "/ai/skill-types";

/* ------------------------------------------------------------------ */
/*  Shared Modal Shell                                                 */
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
/*  Skills section                                                     */
/* ------------------------------------------------------------------ */

const SkillsSection = () => {
  const queryClient = useQueryClient();

  const skillsQuery = useQuery({ queryKey: ["config-skills"], queryFn: leanAiApi.listSkills });
  const skillTypesQuery = useQuery({ queryKey: ["config-skill-types"], queryFn: leanAiApi.listSkillTypes });

  // Load journey stages for mapping
  const journeyStagesQuery = useQuery({ queryKey: ["journey-stages"], queryFn: leanAiApi.listJourneyStages, staleTime: 5 * 60 * 1000 });
  const enabledStages = (journeyStagesQuery.data ?? []).filter((s) => s.is_enabled).sort((a, b) => a.stage_order - b.stage_order);

  // Load stage mappings to show which stages each skill is mapped to
  const stageMappingsQuery = useQuery<{ stage_code: string; capabilities: unknown[]; skills: { skill_id: string }[] }[]>({
    queryKey: ["stage-ai-mappings"],
    queryFn: leanAiApi.listStageAIMappings,
  });

  const getStagesForSkill = (skillId: string): string[] => {
    if (!stageMappingsQuery.data) return [];
    return stageMappingsQuery.data
      .filter((m) => m.skills.some((s) => s.skill_id === skillId))
      .map((m) => m.stage_code);
  };

  const [modalMode, setModalMode] = useState<"edit" | "create" | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", type: "GENERAL", description: "" });
  const [selectedStages, setSelectedStages] = useState<string[]>([]);
  const [savingMappings, setSavingMappings] = useState(false);

  const openCreate = () => {
    setForm({ name: "", type: typeOptions[0] || "GENERAL", description: "" });
    setSelectedStages([]);
    setEditingId(null);
    setModalMode("create");
  };

  const openEdit = (skill: { id: string; name: string; type?: string; description?: string }) => {
    setEditingId(skill.id);
    setForm({ name: skill.name, type: skill.type || "", description: skill.description || "" });
    setSelectedStages(getStagesForSkill(skill.id));
    setModalMode("edit");
  };

  const closeModal = () => {
    setModalMode(null);
    setEditingId(null);
    setSelectedStages([]);
  };

  const toggleStage = (stageCode: string) => {
    setSelectedStages((prev) =>
      prev.includes(stageCode) ? prev.filter((s) => s !== stageCode) : [...prev, stageCode]
    );
  };

  const createSkill = useMutation({
    mutationFn: leanAiApi.createSkill,
    onSuccess: async (newSkill: { id: string }) => {
      // Map to selected stages
      if (selectedStages.length > 0) {
        setSavingMappings(true);
        await Promise.allSettled(
          selectedStages.map((stage) =>
            leanAiApi.addSkillToStage({ stage_code: stage, skill_id: newSkill.id, execution_mode: "AUTO" })
          )
        );
        setSavingMappings(false);
      }
      queryClient.invalidateQueries({ queryKey: ["config-skills"] });
      queryClient.invalidateQueries({ queryKey: ["config-skill-types"] });
      queryClient.invalidateQueries({ queryKey: ["stage-ai-mappings"] });
      closeModal();
    },
  });

  const updateSkill = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { name?: string; type?: string; description?: string } }) =>
      leanAiApi.updateSkill(id, payload),
    onSuccess: async () => {
      if (editingId) {
        setSavingMappings(true);
        const currentStages = getStagesForSkill(editingId);
        const toAdd = selectedStages.filter((s) => !currentStages.includes(s));
        const toRemove = currentStages.filter((s) => !selectedStages.includes(s));
        await Promise.allSettled([
          ...toAdd.map((stage) => leanAiApi.addSkillToStage({ stage_code: stage, skill_id: editingId!, execution_mode: "AUTO" })),
          ...toRemove.map((stage) => leanAiApi.removeSkillFromStage(stage, editingId!)),
        ]);
        setSavingMappings(false);
      }
      queryClient.invalidateQueries({ queryKey: ["config-skills"] });
      queryClient.invalidateQueries({ queryKey: ["config-skill-types"] });
      queryClient.invalidateQueries({ queryKey: ["stage-ai-mappings"] });
      closeModal();
    },
  });

  const deleteSkill = useMutation({
    mutationFn: (id: string) => leanAiApi.deleteSkill(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["config-skills"] });
      queryClient.invalidateQueries({ queryKey: ["config-skill-types"] });
      queryClient.invalidateQueries({ queryKey: ["stage-ai-mappings"] });
    },
  });

  const typeOptions = skillTypesQuery.data?.length
    ? skillTypesQuery.data.map((st) => st.name)
    : ["GENERAL"];

  const handleSave = () => {
    if (!form.name.trim()) return;
    if (modalMode === "create") {
      createSkill.mutate({
        name: form.name.trim(),
        type: form.type || undefined,
        description: form.description.trim() || undefined,
      });
    } else if (modalMode === "edit" && editingId) {
      updateSkill.mutate({
        id: editingId,
        payload: {
          name: form.name.trim(),
          type: form.type || undefined,
          description: form.description.trim() || undefined,
        },
      });
    }
  };

  const isSaving = createSkill.isPending || updateSkill.isPending || savingMappings;

  return (
    <div className="space-y-6">
      <RuntimeCard title="Skill Catalog">
        <div className="flex justify-end -mt-2 mb-3">
          <button className="btn btn-primary btn-sm" onClick={openCreate}>+ Create</button>
        </div>
        {skillsQuery.isLoading && <RuntimeLoading message="Loading skills..." />}
        {skillsQuery.isError && <RuntimeError message={(skillsQuery.error as Error).message} />}
        {updateSkill.isError && <RuntimeError message={(updateSkill.error as Error).message} />}
        {deleteSkill.isError && <RuntimeError message={(deleteSkill.error as Error).message} />}
        {skillsQuery.data && (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Type</th>
                  <th>Description</th>
                  <th>Mapped Stages</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {skillsQuery.data.length === 0 && (
                  <tr><td colSpan={6}>No skills found.</td></tr>
                )}
                {skillsQuery.data.map((skill) => (
                  <tr key={skill.id}>
                    <td>{skill.name}</td>
                    <td>{skill.type}</td>
                    <td>{skill.description || "-"}</td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        {getStagesForSkill(skill.id).length > 0
                          ? getStagesForSkill(skill.id).map((s) => (
                              <span key={s} className="badge badge-blue">{s}</span>
                            ))
                          : <span className="text-xs text-textMuted">—</span>}
                      </div>
                    </td>
                    <td>{new Date(skill.created_at).toLocaleDateString()}</td>
                    <td className="space-x-2">
                      <button className="btn btn-ghost btn-sm" onClick={() => openEdit(skill)}>Edit</button>
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => { if (confirm("Delete this skill?")) deleteSkill.mutate(skill.id); }}
                        disabled={deleteSkill.isPending}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </RuntimeCard>

      {/* Create / Edit Modal */}
      {modalMode && (
        <Modal title={modalMode === "create" ? "Create Skill" : "Edit Skill"} onClose={closeModal}>
          {createSkill.isError && <RuntimeError message={(createSkill.error as Error).message} />}
          {updateSkill.isError && <RuntimeError message={(updateSkill.error as Error).message} />}
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Name</label>
              <input
                className="form-input w-full"
                placeholder="Skill name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Type</label>
              <select
                className="form-input w-full"
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
              >
                {typeOptions.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Description</label>
              <input
                className="form-input w-full"
                placeholder="Description"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Mapped Stages</label>
              <p className="text-xs text-textMuted mb-2">Selecione os estágios onde esta skill será executada automaticamente.</p>
              <div className="flex flex-wrap gap-2">
                {enabledStages.length === 0 && <span className="text-xs text-textMuted">Nenhum estágio configurado.</span>}
                {enabledStages.map((stage) => {
                  const isSelected = selectedStages.includes(stage.name);
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      className={`px-3 py-1.5 rounded-md text-xs font-medium border transition ${
                        isSelected
                          ? "border-[var(--brand-accent,#6366f1)] bg-[var(--brand-accent,#6366f1)]/15 text-[var(--brand-accent,#6366f1)]"
                          : "border-border text-textMuted hover:text-textMain hover:border-textDim"
                      }`}
                      onClick={() => toggleStage(stage.name)}
                    >
                      {stage.display_name || stage.name}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button className="btn btn-ghost" onClick={closeModal}>Cancel</button>
              <button
                className="btn btn-primary"
                disabled={isSaving || !form.name.trim()}
                onClick={handleSave}
              >
                {isSaving ? "Saving..." : modalMode === "create" ? "Create Skill" : "Save Changes"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  Skill Types section                                                */
/* ------------------------------------------------------------------ */

const SkillTypesSection = () => {
  const queryClient = useQueryClient();

  const skillTypesQuery = useQuery({ queryKey: ["config-skill-types"], queryFn: leanAiApi.listSkillTypes });

  const [modalMode, setModalMode] = useState<"edit" | "create" | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", description: "" });

  const openCreate = () => {
    setForm({ name: "", description: "" });
    setEditingId(null);
    setModalMode("create");
  };

  const openEdit = (st: { id: string; name: string; description?: string }) => {
    setEditingId(st.id);
    setForm({ name: st.name, description: st.description || "" });
    setModalMode("edit");
  };

  const closeModal = () => {
    setModalMode(null);
    setEditingId(null);
  };

  const createSkillType = useMutation({
    mutationFn: leanAiApi.createSkillType,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["config-skill-types"] });
      closeModal();
    },
  });

  const updateSkillType = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { name?: string; description?: string } }) =>
      leanAiApi.updateSkillType(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["config-skill-types"] });
      closeModal();
    },
  });

  const deleteSkillType = useMutation({
    mutationFn: (id: string) => leanAiApi.deleteSkillType(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["config-skill-types"] }),
  });

  const handleSave = () => {
    if (!form.name.trim()) return;
    if (modalMode === "create") {
      createSkillType.mutate({
        name: form.name.trim(),
        description: form.description.trim() || undefined,
      });
    } else if (modalMode === "edit" && editingId) {
      updateSkillType.mutate({
        id: editingId,
        payload: {
          name: form.name.trim(),
          description: form.description.trim() || undefined,
        },
      });
    }
  };

  const isSaving = createSkillType.isPending || updateSkillType.isPending;

  return (
    <div className="space-y-6">
      <RuntimeCard title="Skill Types">
        <div className="flex justify-end -mt-2 mb-3">
          <button className="btn btn-primary btn-sm" onClick={openCreate}>+ Create</button>
        </div>
        {skillTypesQuery.isLoading && <RuntimeLoading message="Loading skill types..." />}
        {skillTypesQuery.isError && <RuntimeError message={(skillTypesQuery.error as Error).message} />}
        {updateSkillType.isError && <RuntimeError message={(updateSkillType.error as Error).message} />}
        {deleteSkillType.isError && <RuntimeError message={(deleteSkillType.error as Error).message} />}
        {skillTypesQuery.data && (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Description</th>
                  <th>Registered Skills</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {skillTypesQuery.data.length === 0 && (
                  <tr><td colSpan={4}>No skill types found.</td></tr>
                )}
                {skillTypesQuery.data.map((st) => (
                  <tr key={st.id}>
                    <td>{st.name}</td>
                    <td>{st.description || "-"}</td>
                    <td>{st.skill_count}</td>
                    <td className="space-x-2">
                      <button className="btn btn-ghost btn-sm" onClick={() => openEdit(st)}>Edit</button>
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => { if (confirm("Delete this skill type?")) deleteSkillType.mutate(st.id); }}
                        disabled={deleteSkillType.isPending}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </RuntimeCard>

      {/* Create / Edit Modal */}
      {modalMode && (
        <Modal title={modalMode === "create" ? "Add Skill Type" : "Edit Skill Type"} onClose={closeModal}>
          {createSkillType.isError && <RuntimeError message={(createSkillType.error as Error).message} />}
          {updateSkillType.isError && <RuntimeError message={(updateSkillType.error as Error).message} />}
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Name</label>
              <input
                className="form-input w-full"
                placeholder="Type name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Description</label>
              <input
                className="form-input w-full"
                placeholder="Description"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button className="btn btn-ghost" onClick={closeModal}>Cancel</button>
              <button
                className="btn btn-primary"
                disabled={isSaving || !form.name.trim()}
                onClick={handleSave}
              >
                {isSaving ? "Saving..." : modalMode === "create" ? "Add Type" : "Save Changes"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  Main export                                                        */
/* ------------------------------------------------------------------ */

export const SkillsRuntimePanel = ({ path }: { path: string }) => {
  if ((path as SkillPath) === "/ai/skill-types") return <SkillTypesSection />;
  return <SkillsSection />;
};
