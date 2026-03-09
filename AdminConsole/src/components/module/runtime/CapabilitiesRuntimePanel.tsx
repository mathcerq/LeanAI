"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { leanAiApi } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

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
/*  Linked Skills sub-panel (rendered inside expanded capability row)  */
/* ------------------------------------------------------------------ */

const LinkedSkillsSection = ({ capabilityId }: { capabilityId: string }) => {
  const queryClient = useQueryClient();

  const resolvedQuery = useQuery({
    queryKey: ["capability-skills", capabilityId],
    queryFn: () => leanAiApi.resolveCapability(capabilityId),
  });

  const skillsQuery = useQuery({
    queryKey: ["config-skills"],
    queryFn: leanAiApi.listSkills,
  });

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [addForm, setAddForm] = useState({
    skill_id: "",
    execution_order: 0,
    required: false,
  });

  const addSkill = useMutation({
    mutationFn: leanAiApi.addSkillToCapability,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["capability-skills", capabilityId] });
      setAddForm({ skill_id: "", execution_order: 0, required: false });
    },
  });

  const removeSkill = useMutation({
    mutationFn: (skillId: string) => leanAiApi.removeSkillFromCapability(capabilityId, skillId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["capability-skills", capabilityId] });
      setConfirmDeleteId(null);
    },
  });

  const linkedSkills: Array<{
    id: string;
    skill_id: string;
    name?: string;
    type?: string;
    execution_order: number;
    required: boolean;
  }> = (resolvedQuery.data?.skills ?? []).map((s: any) => ({
    id: s.id ?? s.skill_id,
    skill_id: s.skill_id ?? s.id,
    name: s.name,
    type: s.type,
    execution_order: s.execution_order ?? 0,
    required: s.required ?? false,
  }));

  return (
    <div className="space-y-4">
      <h4 className="text-sm font-semibold">Linked Skills</h4>

      {resolvedQuery.isLoading && <RuntimeLoading message="Loading linked skills..." />}
      {resolvedQuery.isError && <RuntimeError message={(resolvedQuery.error as Error).message} />}
      {addSkill.isError && <RuntimeError message={(addSkill.error as Error).message} />}
      {removeSkill.isError && <RuntimeError message={(removeSkill.error as Error).message} />}

      {resolvedQuery.data && (
        <>
          {linkedSkills.length === 0 ? (
            <p className="text-xs text-textMuted">No skills linked to this capability.</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="preview-table">
                <thead>
                  <tr>
                    <th>Skill Name</th>
                    <th>Type</th>
                    <th>Execution Order</th>
                    <th>Required</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {linkedSkills.map((skill) => (
                    <tr key={skill.skill_id}>
                      <td>{skill.name ?? skill.skill_id}</td>
                      <td>
                        <span className="badge badge-gray">{skill.type ?? "-"}</span>
                      </td>
                      <td>{skill.execution_order}</td>
                      <td>
                        {skill.required ? (
                          <span className="badge badge-green">Yes</span>
                        ) : (
                          <span className="badge badge-gray">No</span>
                        )}
                      </td>
                      <td>
                        {confirmDeleteId === skill.skill_id ? (
                          <span className="space-x-2">
                            <button
                              className="btn btn-danger btn-sm"
                              disabled={removeSkill.isPending}
                              onClick={() => removeSkill.mutate(skill.skill_id)}
                            >
                              {removeSkill.isPending ? "Removing..." : "Confirm"}
                            </button>
                            <button
                              className="btn btn-ghost btn-sm"
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              Cancel
                            </button>
                          </span>
                        ) : (
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => setConfirmDeleteId(skill.skill_id)}
                          >
                            Remove
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* Add Skill form */}
      <div>
        <h4 className="text-sm font-semibold mb-2">Add Skill</h4>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="text-xs text-textMuted block mb-1">Skill</label>
            <select
              className="form-input"
              value={addForm.skill_id}
              onChange={(e) => setAddForm({ ...addForm, skill_id: e.target.value })}
            >
              <option value="">-- Select skill --</option>
              {(skillsQuery.data ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs text-textMuted block mb-1">Execution Order</label>
            <input
              className="form-input"
              type="number"
              min={0}
              value={addForm.execution_order}
              onChange={(e) =>
                setAddForm({ ...addForm, execution_order: parseInt(e.target.value, 10) || 0 })
              }
              style={{ width: 100 }}
            />
          </div>
          <div className="flex items-center gap-1">
            <input
              id={`req-${capabilityId}`}
              type="checkbox"
              checked={addForm.required}
              onChange={(e) => setAddForm({ ...addForm, required: e.target.checked })}
            />
            <label htmlFor={`req-${capabilityId}`} className="text-xs text-textMuted">
              Required
            </label>
          </div>
          <button
            className="btn btn-primary btn-sm"
            disabled={addSkill.isPending || !addForm.skill_id}
            onClick={() => {
              if (!addForm.skill_id) return;
              addSkill.mutate({
                capability_id: capabilityId,
                skill_id: addForm.skill_id,
                execution_order: addForm.execution_order,
                required: addForm.required,
              });
            }}
          >
            {addSkill.isPending ? "Adding..." : "Add"}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  Main Panel                                                         */
/* ------------------------------------------------------------------ */

export const CapabilitiesRuntimePanel = () => {
  const queryClient = useQueryClient();

  const capabilitiesQuery = useQuery({ queryKey: ["config-capabilities"], queryFn: leanAiApi.listCapabilities });

  // Load stage mappings to show which stages each capability is mapped to
  const stageMappingsQuery = useQuery<{ stage_code: string; capabilities: { capability_id: string }[]; skills: unknown[] }[]>({
    queryKey: ["stage-ai-mappings"],
    queryFn: leanAiApi.listStageAIMappings,
  });

  const getStagesForCapability = (capId: string): string[] => {
    if (!stageMappingsQuery.data) return [];
    return stageMappingsQuery.data
      .filter((m) => m.capabilities.some((c) => c.capability_id === capId))
      .map((m) => m.stage_code);
  };

  // Modal state: "create" for new, or capability id string for editing
  const [modalMode, setModalMode] = useState<"create" | string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [editForm, setEditForm] = useState({ name: "", description: "", input_schema: "", output_schema: "" });

  const [createForm, setCreateForm] = useState({
    name: "",
    description: "",
    input_schema: '{"type":"object","properties":{}}',
    output_schema: '{"type":"object","properties":{}}',
  });

  const createCapability = useMutation({
    mutationFn: leanAiApi.createCapability,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["config-capabilities"] });
      setCreateForm({ name: "", description: "", input_schema: '{"type":"object","properties":{}}', output_schema: '{"type":"object","properties":{}}' });
      setModalMode(null);
    },
  });

  const updateCapability = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { name?: string; description?: string; input_schema?: unknown; output_schema?: unknown } }) =>
      leanAiApi.updateCapability(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["config-capabilities"] });
      setModalMode(null);
    },
  });

  const deleteCapability = useMutation({
    mutationFn: (id: string) => leanAiApi.deleteCapability(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["config-capabilities"] });
      setConfirmDeleteId(null);
    },
  });

  const openEditModal = (cap: { id: string; name: string; description?: string; input_schema?: unknown; output_schema?: unknown }) => {
    setEditForm({
      name: cap.name,
      description: cap.description || "",
      input_schema: cap.input_schema ? JSON.stringify(cap.input_schema, null, 2) : '{"type":"object","properties":{}}',
      output_schema: cap.output_schema ? JSON.stringify(cap.output_schema, null, 2) : '{"type":"object","properties":{}}',
    });
    setModalMode(cap.id);
  };

  const openCreateModal = () => {
    setCreateForm({
      name: "",
      description: "",
      input_schema: '{"type":"object","properties":{}}',
      output_schema: '{"type":"object","properties":{}}',
    });
    setModalMode("create");
  };

  return (
    <div className="space-y-6">
      <RuntimeCard title="Capabilities Table">
        {capabilitiesQuery.isLoading && <RuntimeLoading message="Loading capabilities..." />}
        {capabilitiesQuery.isError && <RuntimeError message={(capabilitiesQuery.error as Error).message} />}
        {updateCapability.isError && <RuntimeError message={(updateCapability.error as Error).message} />}
        {deleteCapability.isError && <RuntimeError message={(deleteCapability.error as Error).message} />}
        {createCapability.isError && <RuntimeError message={(createCapability.error as Error).message} />}

        {/* Create button */}
        {capabilitiesQuery.data && (
          <div className="flex justify-end mb-3">
            <button className="btn btn-primary btn-sm" onClick={openCreateModal}>
              + Create Capability
            </button>
          </div>
        )}

        {capabilitiesQuery.data && (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Description</th>
                  <th>Mapped Stages</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {capabilitiesQuery.data.length === 0 && (
                  <tr><td colSpan={5}>No capabilities found.</td></tr>
                )}
                {capabilitiesQuery.data.map((cap) => (
                  <>
                    <tr key={cap.id}>
                      <td>{cap.name}</td>
                      <td>{cap.description || "-"}</td>
                      <td>
                        <div className="flex flex-wrap gap-1">
                          {getStagesForCapability(cap.id).length > 0
                            ? getStagesForCapability(cap.id).map((s) => (
                                <span key={s} className="badge badge-blue">{s}</span>
                              ))
                            : <span className="text-xs text-textMuted">&mdash;</span>}
                        </div>
                      </td>
                      <td>{new Date(cap.created_at).toLocaleDateString()}</td>
                      <td className="space-x-2">
                        <button className="btn btn-ghost btn-sm" onClick={() => openEditModal(cap)}>Edit</button>
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => setExpandedId(expandedId === cap.id ? null : cap.id)}
                        >
                          {expandedId === cap.id ? "Collapse" : "Expand"}
                        </button>
                        {confirmDeleteId === cap.id ? (
                          <span className="space-x-2">
                            <button
                              className="btn btn-danger btn-sm"
                              disabled={deleteCapability.isPending}
                              onClick={() => deleteCapability.mutate(cap.id)}
                            >
                              {deleteCapability.isPending ? "Deleting..." : "Confirm"}
                            </button>
                            <button className="btn btn-ghost btn-sm" onClick={() => setConfirmDeleteId(null)}>
                              Cancel
                            </button>
                          </span>
                        ) : (
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => setConfirmDeleteId(cap.id)}
                          >
                            Delete
                          </button>
                        )}
                      </td>
                    </tr>
                    {expandedId === cap.id && (
                      <tr key={`${cap.id}-expanded`}>
                        <td colSpan={5}>
                          <div className="space-y-4 p-2">
                            {/* Schema view */}
                            <div className="grid gap-3 lg:grid-cols-2">
                              <div>
                                <div className="text-xs text-textMuted mb-1">Input Schema</div>
                                <pre className="text-xs whitespace-pre-wrap font-mono bg-surface p-2 rounded">{JSON.stringify(cap.input_schema, null, 2)}</pre>
                              </div>
                              <div>
                                <div className="text-xs text-textMuted mb-1">Output Schema</div>
                                <pre className="text-xs whitespace-pre-wrap font-mono bg-surface p-2 rounded">{JSON.stringify(cap.output_schema, null, 2)}</pre>
                              </div>
                            </div>

                            {/* Linked Skills section */}
                            <LinkedSkillsSection capabilityId={cap.id} />
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </RuntimeCard>

      {/* ---- Edit Modal ---- */}
      {modalMode !== null && modalMode !== "create" && (
        <Modal title="Edit Capability" onClose={() => setModalMode(null)}>
          <div className="space-y-4">
            <div>
              <label className="text-xs text-textMuted block mb-1">Name</label>
              <input
                className="form-input w-full"
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs text-textMuted block mb-1">Description</label>
              <input
                className="form-input w-full"
                value={editForm.description}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs text-textMuted block mb-1">Input Schema (JSON)</label>
              <textarea
                className="form-input w-full font-mono text-xs"
                rows={5}
                value={editForm.input_schema}
                onChange={(e) => setEditForm({ ...editForm, input_schema: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs text-textMuted block mb-1">Output Schema (JSON)</label>
              <textarea
                className="form-input w-full font-mono text-xs"
                rows={5}
                value={editForm.output_schema}
                onChange={(e) => setEditForm({ ...editForm, output_schema: e.target.value })}
              />
            </div>
            {updateCapability.isError && <RuntimeError message={(updateCapability.error as Error).message} />}
            <div className="flex justify-end gap-2 pt-2">
              <button className="btn btn-ghost" onClick={() => setModalMode(null)}>Cancel</button>
              <button
                className="btn btn-primary"
                disabled={updateCapability.isPending || !editForm.name.trim()}
                onClick={() => {
                  if (!editForm.name.trim()) return;
                  let input_schema: unknown = {};
                  let output_schema: unknown = {};
                  try { input_schema = JSON.parse(editForm.input_schema); } catch { /* keep empty */ }
                  try { output_schema = JSON.parse(editForm.output_schema); } catch { /* keep empty */ }
                  updateCapability.mutate({
                    id: modalMode,
                    payload: {
                      name: editForm.name.trim(),
                      description: editForm.description.trim() || undefined,
                      input_schema,
                      output_schema,
                    },
                  });
                }}
              >
                {updateCapability.isPending ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* ---- Create Modal ---- */}
      {modalMode === "create" && (
        <Modal title="Create Capability" onClose={() => setModalMode(null)}>
          <div className="space-y-4">
            <div>
              <label className="text-xs text-textMuted block mb-1">Name</label>
              <input
                className="form-input w-full"
                placeholder="Capability name"
                value={createForm.name}
                onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs text-textMuted block mb-1">Description</label>
              <input
                className="form-input w-full"
                placeholder="Description"
                value={createForm.description}
                onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs text-textMuted block mb-1">Input Schema (JSON)</label>
              <textarea
                className="form-input w-full font-mono text-xs"
                rows={5}
                placeholder="Input schema JSON"
                value={createForm.input_schema}
                onChange={(e) => setCreateForm({ ...createForm, input_schema: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs text-textMuted block mb-1">Output Schema (JSON)</label>
              <textarea
                className="form-input w-full font-mono text-xs"
                rows={5}
                placeholder="Output schema JSON"
                value={createForm.output_schema}
                onChange={(e) => setCreateForm({ ...createForm, output_schema: e.target.value })}
              />
            </div>
            {createCapability.isError && <RuntimeError message={(createCapability.error as Error).message} />}
            <div className="flex justify-end gap-2 pt-2">
              <button className="btn btn-ghost" onClick={() => setModalMode(null)}>Cancel</button>
              <button
                className="btn btn-primary"
                disabled={createCapability.isPending || !createForm.name.trim()}
                onClick={() => {
                  if (!createForm.name.trim()) return;
                  let input_schema: unknown = {};
                  let output_schema: unknown = {};
                  try { input_schema = JSON.parse(createForm.input_schema); } catch { /* keep empty */ }
                  try { output_schema = JSON.parse(createForm.output_schema); } catch { /* keep empty */ }
                  createCapability.mutate({ name: createForm.name.trim(), description: createForm.description.trim() || undefined, input_schema, output_schema });
                }}
              >
                {createCapability.isPending ? "Saving..." : "Save Capability"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
