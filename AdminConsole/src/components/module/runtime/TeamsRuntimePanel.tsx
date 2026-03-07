"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { leanAiApi } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

export const TeamsRuntimePanel = () => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ name: "", department: "" });

  const teamsQuery = useQuery({ queryKey: ["teams"], queryFn: leanAiApi.listTeams });

  const createTeam = useMutation({
    mutationFn: leanAiApi.createTeam,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["teams"] }),
  });

  return (
    <div className="space-y-6">
      <RuntimeCard title="Teams">
        {teamsQuery.isLoading && <RuntimeLoading message="Carregando teams..." />}
        {teamsQuery.isError && <RuntimeError message={(teamsQuery.error as Error).message} />}
        {teamsQuery.data && (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Department</th>
                </tr>
              </thead>
              <tbody>
                {teamsQuery.data.length === 0 ? (
                  <tr><td colSpan={2}>Nenhum time cadastrado.</td></tr>
                ) : (
                  teamsQuery.data.map((team) => (
                    <tr key={team.id}>
                      <td>{team.name}</td>
                      <td>{team.department}</td>
                    </tr>
                  ))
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
            disabled={createTeam.isPending}
            onClick={() => {
              if (!form.name.trim() || !form.department.trim()) return;
              createTeam.mutate({ name: form.name.trim(), department: form.department.trim() });
              setForm({ name: "", department: "" });
            }}
          >
            {createTeam.isPending ? "Saving..." : "Add"}
          </button>
        </div>
      </RuntimeCard>
    </div>
  );
};
