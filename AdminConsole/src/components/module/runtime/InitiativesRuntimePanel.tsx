"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { leanAiApi, type Epic, type EpicStage, type Initiative } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

const EPIC_STAGES: EpicStage[] = [
  "IDEA",
  "STRUCTURE",
  "AI_ANALYSIS",
  "BUSINESS_CASE",
  "GOVERNANCE",
  "DECISION",
  "INITIATIVE_BOARD",
];

const INITIATIVE_STATUSES = [
  "PLANNED",
  "ACTIVE",
  "ON_HOLD",
  "COMPLETED",
  "CANCELLED",
] as const;

const APPROVAL_DEPARTMENTS = [
  "REGULATORY",
  "FINANCIAL",
  "COMPLIANCE",
  "PRODUCT",
] as const;

const APPROVAL_STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;

/* ------------------------------------------------------------------ */
/*  Badge helper                                                       */
/* ------------------------------------------------------------------ */

function stageBadge(stage: string) {
  if (stage === "INITIATIVE_BOARD" || stage === "DECISION") return "badge badge-green";
  if (stage === "GOVERNANCE" || stage === "BUSINESS_CASE" || stage === "AI_ANALYSIS") return "badge badge-yellow";
  return "badge badge-red";
}

function statusBadge(status: string) {
  if (status === "ACTIVE" || status === "COMPLETED" || status === "APPROVED") return "badge badge-green";
  if (status === "PLANNED" || status === "ON_HOLD" || status === "PENDING") return "badge badge-yellow";
  return "badge badge-red";
}

/* ------------------------------------------------------------------ */
/*  Epics Section                                                      */
/* ------------------------------------------------------------------ */

const EpicsSection = () => {
  const queryClient = useQueryClient();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ title: "", description: "", stage: "" as EpicStage });
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [createForm, setCreateForm] = useState({ title: "", description: "" });

  const epicsQuery = useQuery({
    queryKey: ["epics"],
    queryFn: leanAiApi.listEpics,
  });

  const updateEpic = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { title?: string; description?: string } }) =>
      leanAiApi.updateEpicStructure(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["epics"] });
      queryClient.invalidateQueries({ queryKey: ["initiatives-board"] });
      setEditingId(null);
    },
  });

  const createEpic = useMutation({
    mutationFn: leanAiApi.createEpic,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["epics"] });
      setCreateForm({ title: "", description: "" });
    },
  });

  const deleteEpic = useMutation({
    mutationFn: (id: string) =>
      leanAiApi.updateEpicStructure(id, { description: "[ARCHIVED]" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["epics"] });
      setConfirmDeleteId(null);
    },
  });

  const startEdit = (epic: Epic) => {
    setEditingId(epic.id);
    setEditForm({ title: epic.title, description: epic.description, stage: epic.stage });
  };

  const cancelEdit = () => {
    setEditingId(null);
  };

  const saveEdit = (id: string) => {
    updateEpic.mutate({
      id,
      payload: {
        title: editForm.title.trim(),
        description: editForm.description.trim(),
      },
    });
  };

  return (
    <RuntimeCard title="Epics">
      {epicsQuery.isLoading && <RuntimeLoading message="Loading epics..." />}
      {epicsQuery.isError && <RuntimeError message={(epicsQuery.error as Error).message} />}
      {updateEpic.isError && <RuntimeError message={(updateEpic.error as Error).message} />}
      {deleteEpic.isError && <RuntimeError message={(deleteEpic.error as Error).message} />}

      {epicsQuery.data && (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="preview-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Description</th>
                <th>Stage</th>
                <th>Maturity</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {epicsQuery.data.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center text-textMuted">
                    No epics found.
                  </td>
                </tr>
              ) : (
                epicsQuery.data.map((epic) => (
                  <tr key={epic.id}>
                    {editingId === epic.id ? (
                      <>
                        <td>
                          <input
                            className="form-input"
                            value={editForm.title}
                            onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                          />
                        </td>
                        <td>
                          <input
                            className="form-input"
                            value={editForm.description}
                            onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                          />
                        </td>
                        <td>
                          <select
                            className="form-input"
                            value={editForm.stage}
                            onChange={(e) => setEditForm({ ...editForm, stage: e.target.value as EpicStage })}
                          >
                            {EPIC_STAGES.map((s) => (
                              <option key={s} value={s}>
                                {s.replace(/_/g, " ")}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>{epic.maturityScore}</td>
                        <td>{new Date(epic.createdAt).toLocaleDateString()}</td>
                        <td className="flex gap-1">
                          <button
                            className="btn btn-primary btn-sm"
                            disabled={updateEpic.isPending}
                            onClick={() => saveEdit(epic.id)}
                          >
                            {updateEpic.isPending ? "Saving..." : "Save"}
                          </button>
                          <button className="btn btn-ghost btn-sm" onClick={cancelEdit}>
                            Cancel
                          </button>
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="font-medium">{epic.title}</td>
                        <td className="max-w-xs truncate">{epic.description}</td>
                        <td>
                          <span className={stageBadge(epic.stage)}>{epic.stage.replace(/_/g, " ")}</span>
                        </td>
                        <td>{epic.maturityScore}</td>
                        <td>{new Date(epic.createdAt).toLocaleDateString()}</td>
                        <td className="flex gap-1">
                          <button className="btn btn-ghost btn-sm" onClick={() => startEdit(epic)}>
                            Edit
                          </button>
                          {confirmDeleteId === epic.id ? (
                            <>
                              <button
                                className="btn btn-danger btn-sm"
                                disabled={deleteEpic.isPending}
                                onClick={() => deleteEpic.mutate(epic.id)}
                              >
                                {deleteEpic.isPending ? "Deleting..." : "Confirm"}
                              </button>
                              <button
                                className="btn btn-ghost btn-sm"
                                onClick={() => setConfirmDeleteId(null)}
                              >
                                No
                              </button>
                            </>
                          ) : (
                            <button
                              className="btn btn-danger btn-sm"
                              onClick={() => setConfirmDeleteId(epic.id)}
                            >
                              Delete
                            </button>
                          )}
                        </td>
                      </>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Epic Form */}
      <div className="mt-4">
        <h3 className="text-sm font-semibold mb-2">Create Epic</h3>
        {createEpic.isError && <RuntimeError message={(createEpic.error as Error).message} />}
        <div className="grid gap-3 lg:grid-cols-[1fr_1fr_auto]">
          <input
            className="form-input"
            placeholder="Epic title"
            value={createForm.title}
            onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
          />
          <input
            className="form-input"
            placeholder="Description"
            value={createForm.description}
            onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
          />
          <button
            className="btn btn-primary"
            disabled={createEpic.isPending}
            onClick={() => {
              if (!createForm.title.trim() || !createForm.description.trim()) return;
              createEpic.mutate({
                title: createForm.title.trim(),
                description: createForm.description.trim(),
              });
            }}
          >
            {createEpic.isPending ? "Creating..." : "Add Epic"}
          </button>
        </div>
      </div>
    </RuntimeCard>
  );
};

/* ------------------------------------------------------------------ */
/*  Initiatives Section                                                */
/* ------------------------------------------------------------------ */

const InitiativesSection = () => {
  const queryClient = useQueryClient();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ name: "", description: "", status: "" as Initiative["status"] });
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [createForm, setCreateForm] = useState({ name: "", description: "", epicId: "" });

  const initiativesQuery = useQuery({
    queryKey: ["initiatives-board"],
    queryFn: leanAiApi.listInitiatives,
  });

  const epicsQuery = useQuery({
    queryKey: ["epics"],
    queryFn: leanAiApi.listEpics,
  });

  const updateInitiative = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { name?: string; status?: string } }) =>
      leanAiApi.updateInitiative(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["initiatives-board"] });
      setEditingId(null);
    },
  });

  const deleteInitiative = useMutation({
    mutationFn: (id: string) => leanAiApi.deleteInitiative(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["initiatives-board"] });
      setConfirmDeleteId(null);
    },
  });

  const createInitiative = useMutation({
    mutationFn: leanAiApi.createInitiative,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["initiatives-board"] });
      setCreateForm({ name: "", description: "", epicId: "" });
    },
  });

  const startEdit = (initiative: Initiative) => {
    setEditingId(initiative.id);
    setEditForm({
      name: initiative.name,
      description: initiative.description ?? "",
      status: initiative.status,
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
  };

  const saveEdit = (id: string) => {
    updateInitiative.mutate({
      id,
      payload: {
        name: editForm.name.trim(),
        status: editForm.status,
      },
    });
  };

  return (
    <RuntimeCard title="Initiatives">
      {initiativesQuery.isLoading && <RuntimeLoading message="Loading initiatives..." />}
      {initiativesQuery.isError && <RuntimeError message={(initiativesQuery.error as Error).message} />}
      {updateInitiative.isError && <RuntimeError message={(updateInitiative.error as Error).message} />}
      {deleteInitiative.isError && <RuntimeError message={(deleteInitiative.error as Error).message} />}

      {initiativesQuery.data && (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="preview-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Description</th>
                <th>Status</th>
                <th>Epic ID</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {initiativesQuery.data.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center text-textMuted">
                    No initiatives found.
                  </td>
                </tr>
              ) : (
                initiativesQuery.data.map((initiative) => (
                  <tr key={initiative.id}>
                    {editingId === initiative.id ? (
                      <>
                        <td>
                          <input
                            className="form-input"
                            value={editForm.name}
                            onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                          />
                        </td>
                        <td>
                          <input
                            className="form-input"
                            value={editForm.description}
                            onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                          />
                        </td>
                        <td>
                          <select
                            className="form-input"
                            value={editForm.status}
                            onChange={(e) =>
                              setEditForm({ ...editForm, status: e.target.value as Initiative["status"] })
                            }
                          >
                            {INITIATIVE_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s.replace(/_/g, " ")}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="text-xs text-textMuted">{initiative.epicId}</td>
                        <td>{new Date(initiative.createdAt).toLocaleDateString()}</td>
                        <td className="flex gap-1">
                          <button
                            className="btn btn-primary btn-sm"
                            disabled={updateInitiative.isPending}
                            onClick={() => saveEdit(initiative.id)}
                          >
                            {updateInitiative.isPending ? "Saving..." : "Save"}
                          </button>
                          <button className="btn btn-ghost btn-sm" onClick={cancelEdit}>
                            Cancel
                          </button>
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="font-medium">{initiative.name}</td>
                        <td className="max-w-xs truncate">{initiative.description ?? "-"}</td>
                        <td>
                          <span className={statusBadge(initiative.status)}>
                            {initiative.status.replace(/_/g, " ")}
                          </span>
                        </td>
                        <td className="text-xs text-textMuted">{initiative.epicId}</td>
                        <td>{new Date(initiative.createdAt).toLocaleDateString()}</td>
                        <td className="flex gap-1">
                          <button className="btn btn-ghost btn-sm" onClick={() => startEdit(initiative)}>
                            Edit
                          </button>
                          {confirmDeleteId === initiative.id ? (
                            <>
                              <button
                                className="btn btn-danger btn-sm"
                                disabled={deleteInitiative.isPending}
                                onClick={() => deleteInitiative.mutate(initiative.id)}
                              >
                                {deleteInitiative.isPending ? "Deleting..." : "Confirm"}
                              </button>
                              <button
                                className="btn btn-ghost btn-sm"
                                onClick={() => setConfirmDeleteId(null)}
                              >
                                No
                              </button>
                            </>
                          ) : (
                            <button
                              className="btn btn-danger btn-sm"
                              onClick={() => setConfirmDeleteId(initiative.id)}
                            >
                              Delete
                            </button>
                          )}
                        </td>
                      </>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Initiative Form */}
      <div className="mt-4">
        <h3 className="text-sm font-semibold mb-2">Create Initiative</h3>
        {createInitiative.isError && <RuntimeError message={(createInitiative.error as Error).message} />}
        <div className="grid gap-3 lg:grid-cols-[1fr_1fr_1fr_auto]">
          <input
            className="form-input"
            placeholder="Initiative name"
            value={createForm.name}
            onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
          />
          <input
            className="form-input"
            placeholder="Description"
            value={createForm.description}
            onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
          />
          <select
            className="form-input"
            value={createForm.epicId}
            onChange={(e) => setCreateForm({ ...createForm, epicId: e.target.value })}
          >
            <option value="">Select Epic...</option>
            {(epicsQuery.data ?? []).map((epic) => (
              <option key={epic.id} value={epic.id}>
                {epic.title}
              </option>
            ))}
          </select>
          <button
            className="btn btn-primary"
            disabled={createInitiative.isPending}
            onClick={() => {
              if (!createForm.name.trim() || !createForm.epicId) return;
              createInitiative.mutate({
                name: createForm.name.trim(),
                description: createForm.description.trim() || undefined,
                epicId: createForm.epicId,
              });
            }}
          >
            {createInitiative.isPending ? "Creating..." : "Add Initiative"}
          </button>
        </div>
      </div>
    </RuntimeCard>
  );
};

/* ------------------------------------------------------------------ */
/*  Approvals Section                                                  */
/* ------------------------------------------------------------------ */

const ApprovalsSection = () => {
  const queryClient = useQueryClient();

  const [selectedEpicId, setSelectedEpicId] = useState<string>("");
  const [createForm, setCreateForm] = useState({
    epicId: "",
    department: "REGULATORY" as (typeof APPROVAL_DEPARTMENTS)[number],
    status: "PENDING" as (typeof APPROVAL_STATUSES)[number],
    comments: "",
  });

  const epicsQuery = useQuery({
    queryKey: ["epics"],
    queryFn: leanAiApi.listEpics,
  });

  const approvalsQuery = useQuery({
    queryKey: ["approvals", selectedEpicId],
    queryFn: () => leanAiApi.listEpicApprovals(selectedEpicId),
    enabled: !!selectedEpicId,
  });

  const submitApproval = useMutation({
    mutationFn: ({ epicId, payload }: { epicId: string; payload: { department: string; status: string; comments?: string } }) =>
      leanAiApi.submitApproval(epicId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["approvals"] });
      queryClient.invalidateQueries({ queryKey: ["epics"] });
      setCreateForm({
        epicId: createForm.epicId,
        department: "REGULATORY",
        status: "PENDING",
        comments: "",
      });
    },
  });

  return (
    <RuntimeCard title="Approval Management">
      {/* Epic Selector */}
      <div className="mb-4">
        <label className="text-sm font-medium mb-1 block">Select Epic to view approvals</label>
        <select
          className="form-input"
          value={selectedEpicId}
          onChange={(e) => setSelectedEpicId(e.target.value)}
        >
          <option value="">-- Select an Epic --</option>
          {(epicsQuery.data ?? []).map((epic) => (
            <option key={epic.id} value={epic.id}>
              {epic.title} ({epic.stage.replace(/_/g, " ")})
            </option>
          ))}
        </select>
      </div>

      {/* Approvals Table */}
      {selectedEpicId && approvalsQuery.isLoading && <RuntimeLoading message="Loading approvals..." />}
      {selectedEpicId && approvalsQuery.isError && (
        <RuntimeError message={(approvalsQuery.error as Error).message} />
      )}

      {selectedEpicId && approvalsQuery.data && (
        <div className="overflow-x-auto rounded-lg border border-border mb-4">
          <table className="preview-table">
            <thead>
              <tr>
                <th>Department</th>
                <th>Status</th>
                <th>Comments</th>
                <th>Decided By</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {approvalsQuery.data.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center text-textMuted">
                    No approvals for this epic.
                  </td>
                </tr>
              ) : (
                approvalsQuery.data.map((approval) => (
                  <tr key={approval.id}>
                    <td>
                      <span className="badge">{approval.department}</span>
                    </td>
                    <td>
                      <span className={statusBadge(approval.status)}>
                        {approval.status}
                      </span>
                    </td>
                    <td className="max-w-xs truncate">{approval.comments ?? "-"}</td>
                    <td className="text-xs text-textMuted">{approval.decidedBy ?? "-"}</td>
                    <td>
                      {approval.decidedAt
                        ? new Date(approval.decidedAt).toLocaleDateString()
                        : new Date(approval.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Submit Approval Form */}
      <div className="mt-4">
        <h3 className="text-sm font-semibold mb-2">Submit Approval</h3>
        {submitApproval.isError && <RuntimeError message={(submitApproval.error as Error).message} />}
        <div className="grid gap-3 lg:grid-cols-[1fr_1fr_1fr_1fr_auto]">
          <select
            className="form-input"
            value={createForm.epicId}
            onChange={(e) => setCreateForm({ ...createForm, epicId: e.target.value })}
          >
            <option value="">Select Epic...</option>
            {(epicsQuery.data ?? []).map((epic) => (
              <option key={epic.id} value={epic.id}>
                {epic.title}
              </option>
            ))}
          </select>
          <select
            className="form-input"
            value={createForm.department}
            onChange={(e) =>
              setCreateForm({ ...createForm, department: e.target.value as (typeof APPROVAL_DEPARTMENTS)[number] })
            }
          >
            {APPROVAL_DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <select
            className="form-input"
            value={createForm.status}
            onChange={(e) =>
              setCreateForm({ ...createForm, status: e.target.value as (typeof APPROVAL_STATUSES)[number] })
            }
          >
            {APPROVAL_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <input
            className="form-input"
            placeholder="Comments (optional)"
            value={createForm.comments}
            onChange={(e) => setCreateForm({ ...createForm, comments: e.target.value })}
          />
          <button
            className="btn btn-primary"
            disabled={submitApproval.isPending}
            onClick={() => {
              if (!createForm.epicId) return;
              submitApproval.mutate({
                epicId: createForm.epicId,
                payload: {
                  department: createForm.department,
                  status: createForm.status,
                  comments: createForm.comments.trim() || undefined,
                },
              });
            }}
          >
            {submitApproval.isPending ? "Submitting..." : "Submit"}
          </button>
        </div>
      </div>
    </RuntimeCard>
  );
};

/* ------------------------------------------------------------------ */
/*  Main Panel                                                         */
/* ------------------------------------------------------------------ */

export const InitiativesRuntimePanel = () => {
  return (
    <div className="space-y-6">
      <EpicsSection />
      <InitiativesSection />
      <ApprovalsSection />
    </div>
  );
};
