"use client";

import { useState } from "react";
import { RuntimeCard } from "@/components/module/runtime/RuntimeHelpers";

type SkillPath = "/ai/skills" | "/ai/skill-types";

type SkillType = "LLM" | "VECTOR_SEARCH" | "GRAPH_QUERY" | "HTTP_API" | "SQL_QUERY" | "WEBHOOK";

interface Skill {
  id: string;
  name: string;
  type: SkillType;
  description: string;
  resourceBinding: string;
  timeoutSeconds: number;
  status: "ACTIVE" | "DISABLED";
  policies: string[];
}

const seedSkills: Skill[] = [
  {
    id: "skl-01",
    name: "Product Context Retrieval",
    type: "VECTOR_SEARCH",
    description: "Busca contexto de mercado e histórico no índice vetorial",
    resourceBinding: "vector-db-main",
    timeoutSeconds: 20,
    status: "ACTIVE",
    policies: ["PRISM_REQUIRED", "AUDIT_LOG_REQUIRED"],
  },
  {
    id: "skl-02",
    name: "Maturity Analysis LLM",
    type: "LLM",
    description: "Calcula score de maturidade e recomendações",
    resourceBinding: "openai-primary",
    timeoutSeconds: 45,
    status: "ACTIVE",
    policies: ["PRISM_REQUIRED", "HUMAN_REVIEW_IF_HIGH_RISK"],
  },
];

export const SkillsRuntimePanel = ({ path }: { path: string }) => {
  const [skills, setSkills] = useState<Skill[]>(seedSkills);
  const [form, setForm] = useState({
    name: "",
    type: "LLM" as SkillType,
    description: "",
    resourceBinding: "",
    timeoutSeconds: 30,
    status: "ACTIVE" as Skill["status"],
    policiesCsv: "PRISM_REQUIRED",
  });

  if ((path as SkillPath) === "/ai/skill-types") {
    const counters = {
      LLM: skills.filter((skill) => skill.type === "LLM").length,
      VECTOR_SEARCH: skills.filter((skill) => skill.type === "VECTOR_SEARCH").length,
      GRAPH_QUERY: skills.filter((skill) => skill.type === "GRAPH_QUERY").length,
      HTTP_API: skills.filter((skill) => skill.type === "HTTP_API").length,
      SQL_QUERY: skills.filter((skill) => skill.type === "SQL_QUERY").length,
      WEBHOOK: skills.filter((skill) => skill.type === "WEBHOOK").length,
    };

    return (
      <RuntimeCard title="Skill Types">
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
              <tr><td>LLM</td><td>Inference using language models</td><td>{counters.LLM}</td></tr>
              <tr><td>VECTOR_SEARCH</td><td>RAG retrieval from vector store</td><td>{counters.VECTOR_SEARCH}</td></tr>
              <tr><td>GRAPH_QUERY</td><td>Knowledge graph traversal</td><td>{counters.GRAPH_QUERY}</td></tr>
              <tr><td>HTTP_API</td><td>External API invocation</td><td>{counters.HTTP_API}</td></tr>
              <tr><td>SQL_QUERY</td><td>Structured database query</td><td>{counters.SQL_QUERY}</td></tr>
              <tr><td>WEBHOOK</td><td>Event-based callback</td><td>{counters.WEBHOOK}</td></tr>
            </tbody>
          </table>
        </div>
      </RuntimeCard>
    );
  }

  return (
    <div className="space-y-6">
      <RuntimeCard title="Skill Catalog">
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="preview-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>Resource Binding</th>
                <th>Timeout</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {skills.map((skill) => (
                <tr key={skill.id}>
                  <td>{skill.name}</td>
                  <td>{skill.type}</td>
                  <td>{skill.resourceBinding || "-"}</td>
                  <td>{skill.timeoutSeconds}s</td>
                  <td>{skill.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </RuntimeCard>

      <RuntimeCard title="Skill Editor">
        <div className="grid gap-3 lg:grid-cols-2">
          <input className="form-input" placeholder="Skill name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <select className="form-input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as SkillType })}>
            <option value="LLM">LLM</option>
            <option value="VECTOR_SEARCH">VECTOR_SEARCH</option>
            <option value="GRAPH_QUERY">GRAPH_QUERY</option>
            <option value="HTTP_API">HTTP_API</option>
            <option value="SQL_QUERY">SQL_QUERY</option>
            <option value="WEBHOOK">WEBHOOK</option>
          </select>
          <input className="form-input lg:col-span-2" placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <input
            className="form-input"
            placeholder="Resource binding"
            value={form.resourceBinding}
            onChange={(e) => setForm({ ...form, resourceBinding: e.target.value })}
          />
          <input
            className="form-input"
            type="number"
            min={1}
            value={form.timeoutSeconds}
            onChange={(e) => setForm({ ...form, timeoutSeconds: Number(e.target.value) || 1 })}
          />
          <input
            className="form-input lg:col-span-2"
            placeholder="Policies csv"
            value={form.policiesCsv}
            onChange={(e) => setForm({ ...form, policiesCsv: e.target.value })}
          />
          <button
            className="btn btn-primary"
            onClick={() => {
              if (!form.name.trim()) return;
              setSkills((prev) => [
                {
                  id: `skl-${String(prev.length + 1).padStart(2, "0")}`,
                  name: form.name.trim(),
                  type: form.type,
                  description: form.description.trim() || "No description",
                  resourceBinding: form.resourceBinding.trim(),
                  timeoutSeconds: form.timeoutSeconds,
                  status: form.status,
                  policies: form.policiesCsv
                    .split(",")
                    .map((item) => item.trim())
                    .filter(Boolean),
                },
                ...prev,
              ]);
              setForm({
                name: "",
                type: "LLM",
                description: "",
                resourceBinding: "",
                timeoutSeconds: 30,
                status: "ACTIVE",
                policiesCsv: "PRISM_REQUIRED",
              });
            }}
          >
            Save Skill
          </button>
        </div>
      </RuntimeCard>

      <RuntimeCard title="Skill Policies and Schemas">
        <div className="space-y-3">
          {skills.map((skill) => (
            <div key={skill.id} className="preview-card !w-full !p-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <strong>{skill.name}</strong>
                <span className="badge">{skill.type}</span>
              </div>
              <p className="text-sm text-textMuted mt-2">{skill.description}</p>
              <div className="text-xs text-textMuted mt-2">Policies: {skill.policies.join(", ") || "-"}</div>
              <div className="text-xs font-mono mt-1">Input Schema: {'{"payload":"object"}'}</div>
              <div className="text-xs font-mono mt-1">Output Schema: {'{"result":"object"}'}</div>
            </div>
          ))}
        </div>
      </RuntimeCard>
    </div>
  );
};
