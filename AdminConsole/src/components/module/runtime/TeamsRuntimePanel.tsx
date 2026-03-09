"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { leanAiApi } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

export const TeamsRuntimePanel = () => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ name: "", department: "" });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ name: "", department: "" });
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const teamsQuery = useQuery({ queryKey: ["teams"], queryFn: leanAiApi.listTeams });

  const createTeam = useMutation({
    mutationFn: leanAiApi.createTeam,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teams"] });
      setForm({ name: "", department: "" });
    },
  });

  const updateTeam = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { name?: string; department?: string } }) =>
      leanAiApi.updateTeam(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teams"] });
      setEditingId(null);
    },
  });

  const deleteTeam = useMutation({
    mutationFn: (id: string) => leanAiApi.deleteTeam(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teams"] });
      setConfirmDeleteId(null);
    },
  });

  const startEdit = (team: { id: string; name: string; department: string }) => {
    setEditingId(team.id);
    setEditForm({ name: team.name, department: team.department });
  };

  return (
    <div className="space-y-6">
      <RuntimeCard title="Teams">
        {teamsQuery.isLoading && <RuntimeLoading message="Loading teams..." />}
        {teamsQuery.isError && <RuntimeError message={(teamsQuery.error as Error).message} />}
        {updateTeam.isError && <RuntimeError message={(updateTeam.error as Error).message} />}
        {deleteTeam.isError && <RuntimeError message={(deleteTeam.error as Error).message} />}
        {teamsQuery.data && (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Department</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {teamsQuery.data.length === 0 ? (
                  <tr><td colSpan={3}>No teams found.</td></tr>
                ) : (
                  teamsQuery.data.map((team) =>
                    editingId === team.id ? (
                      <tr key={team.id}>
                        <td>
                          <input className="form-input" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} />
                        </td>
                        <td>
                          <input className="form-input" value={editForm.department} onChange={(e) => setEditForm({ ...editForm, department: e.target.value })} />
                        </td>
                        <td className="space-x-2">
                          <button
                            className="btn btn-primary btn-sm"
                            disabled={updateTeam.isPending}
                            onClick={() => {
                              if (!editForm.name.trim()) return;
                              updateTeam.mutate({ id: team.id, payload: { name: editForm.name.trim(), department: editForm.department.trim() } });
                            }}
                          >
                            {updateTeam.isPending ? "Saving..." : "Save"}
                          </button>
                          <button className="btn btn-ghost btn-sm" onClick={() => setEditingId(null)}>Cancel</button>
                        </td>
                      </tr>
                    ) : (
                      <tr key={team.id}>
                        <td>{team.name}</td>
                        <td>{team.department}</td>
                        <td className="space-x-2">
                          <button className="btn btn-ghost btn-sm" onClick={() => startEdit(team)}>Edit</button>
                          {confirmDeleteId === team.id ? (
                            <>
                              <button className="btn btn-danger btn-sm" disabled={deleteTeam.isPending} onClick={() => deleteTeam.mutate(team.id)}>
                                {deleteTeam.isPending ? "Deleting..." : "Confirm"}
                              </button>
                              <button className="btn btn-ghost btn-sm" onClick={() => setConfirmDeleteId(null)}>Cancel</button>
                            </>
                          ) : (
                            <button className="btn btn-danger btn-sm" onClick={() => setConfirmDeleteId(team.id)}>Delete</button>
                          )}
                        </td>
                      </tr>
                    ),
                  )
                )}
              </tbody>
            </table>
          </div>
        )}
      </RuntimeCard>

      <RuntimeCard title="Create Team">
        {createTeam.isError && <RuntimeError message={(createTeam.error as Error).message} />}
        <div className="grid gap-3 lg:grid-cols-[1fr_1fr_auto]">
          <input className="form-input" placeholder="Team name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input className="form-input" placeholder="Department" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
          <button
            className="btn btn-primary"
            disabled={createTeam.isPending || !form.name.trim() || !form.department.trim()}
            onClick={() => {
              createTeam.mutate({ name: form.name.trim(), department: form.department.trim() });
            }}
          >
            {createTeam.isPending ? "Saving..." : "Add"}
          </button>
        </div>
      </RuntimeCard>
    </div>
  );
};
