"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { leanAiApi } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

type SkillPath = "/ai/skills" | "/ai/skill-types";

export const SkillsRuntimePanel = ({ path }: { path: string }) => {
  const queryClient = useQueryClient();

  const skillsQuery = useQuery({ queryKey: ["config-skills"], queryFn: leanAiApi.listSkills });
  const skillTypesQuery = useQuery({ queryKey: ["config-skill-types"], queryFn: leanAiApi.listSkillTypes });

  const [skillForm, setSkillForm] = useState({ name: "", type: "NLP", description: "" });
  const [typeForm, setTypeForm] = useState({ name: "", description: "" });

  const createSkill = useMutation({
    mutationFn: leanAiApi.createSkill,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["config-skills"] });
      queryClient.invalidateQueries({ queryKey: ["config-skill-types"] });
    },
  });

  const deleteSkill = useMutation({
    mutationFn: leanAiApi.deleteSkill,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["config-skills"] });
      queryClient.invalidateQueries({ queryKey: ["config-skill-types"] });
    },
  });

  const createSkillType = useMutation({
    mutationFn: leanAiApi.createSkillType,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["config-skill-types"] }),
  });

  if ((path as SkillPath) === "/ai/skill-types") {
    return (
      <div className="space-y-6">
        <RuntimeCard title="Skill Types">
          {skillTypesQuery.isLoading && <RuntimeLoading message="Carregando skill types..." />}
          {skillTypesQuery.isError && <RuntimeError message={(skillTypesQuery.error as Error).message} />}
          {skillTypesQuery.data && (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="preview-table">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Description</th>
                    <th>Registered Skills</th>
                  </tr>
                </thead>
                <tbody>
                  {skillTypesQuery.data.map((st) => (
                    <tr key={st.id}>
                      <td>{st.name}</td>
                      <td>{st.description || "-"}</td>
                      <td>{st.skill_count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </RuntimeCard>

        <RuntimeCard title="Add Skill Type">
          {createSkillType.isError && <RuntimeError message={(createSkillType.error as Error).message} />}
          <div className="grid gap-3 lg:grid-cols-[1fr_2fr_auto]">
            <input className="form-input" placeholder="Type name" value={typeForm.name} onChange={(e) => setTypeForm({ ...typeForm, name: e.target.value })} />
            <input className="form-input" placeholder="Description" value={typeForm.description} onChange={(e) => setTypeForm({ ...typeForm, description: e.target.value })} />
            <button
              className="btn btn-primary"
              disabled={createSkillType.isPending}
              onClick={() => {
                if (!typeForm.name.trim()) return;
                createSkillType.mutate(typeForm);
                setTypeForm({ name: "", description: "" });
              }}
            >
              {createSkillType.isPending ? "Saving..." : "Add"}
            </button>
          </div>
        </RuntimeCard>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <RuntimeCard title="Skill Catalog">
        {skillsQuery.isLoading && <RuntimeLoading message="Carregando skills..." />}
        {skillsQuery.isError && <RuntimeError message={(skillsQuery.error as Error).message} />}
        {skillsQuery.data && (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Type</th>
                  <th>Description</th>
                  <th>Created</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {skillsQuery.data.map((skill) => (
                  <tr key={skill.id}>
                    <td>{skill.name}</td>
                    <td>{skill.type}</td>
                    <td>{skill.description || "-"}</td>
                    <td>{new Date(skill.created_at).toLocaleDateString()}</td>
                    <td>
                      <button className="text-xs text-red-500 hover:underline" onClick={() => deleteSkill.mutate(skill.id)} disabled={deleteSkill.isPending}>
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

      <RuntimeCard title="Skill Editor">
        {createSkill.isError && <RuntimeError message={(createSkill.error as Error).message} />}
        <div className="grid gap-3 lg:grid-cols-[1fr_1fr_2fr_auto]">
          <input className="form-input" placeholder="Skill name" value={skillForm.name} onChange={(e) => setSkillForm({ ...skillForm, name: e.target.value })} />
          <select className="form-input" value={skillForm.type} onChange={(e) => setSkillForm({ ...skillForm, type: e.target.value })}>
            {(skillTypesQuery.data ?? []).map((st) => (
              <option key={st.id} value={st.name}>{st.name}</option>
            ))}
            {!skillTypesQuery.data?.length && <option value="GENERAL">GENERAL</option>}
          </select>
          <input className="form-input" placeholder="Description" value={skillForm.description} onChange={(e) => setSkillForm({ ...skillForm, description: e.target.value })} />
          <button
            className="btn btn-primary"
            disabled={createSkill.isPending}
            onClick={() => {
              if (!skillForm.name.trim()) return;
              createSkill.mutate(skillForm);
              setSkillForm({ name: "", type: skillForm.type, description: "" });
            }}
          >
            {createSkill.isPending ? "Saving..." : "Save Skill"}
          </button>
        </div>
      </RuntimeCard>
    </div>
  );
};
