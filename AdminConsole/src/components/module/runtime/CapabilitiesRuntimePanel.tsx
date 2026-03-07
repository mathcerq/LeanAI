"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { leanAiApi } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

export const CapabilitiesRuntimePanel = () => {
  const queryClient = useQueryClient();

  const capabilitiesQuery = useQuery({ queryKey: ["config-capabilities"], queryFn: leanAiApi.listCapabilities });

  const [form, setForm] = useState({
    name: "",
    description: "",
    input_schema: '{"type":"object","properties":{}}',
    output_schema: '{"type":"object","properties":{}}',
  });

  const createCapability = useMutation({
    mutationFn: leanAiApi.createCapability,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["config-capabilities"] }),
  });

  return (
    <div className="space-y-6">
      <RuntimeCard title="Capabilities Table">
        {capabilitiesQuery.isLoading && <RuntimeLoading message="Carregando capabilities..." />}
        {capabilitiesQuery.isError && <RuntimeError message={(capabilitiesQuery.error as Error).message} />}
        {capabilitiesQuery.data && (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Description</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {capabilitiesQuery.data.map((cap) => (
                  <tr key={cap.id}>
                    <td>{cap.name}</td>
                    <td>{cap.description || "-"}</td>
                    <td>{new Date(cap.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </RuntimeCard>

      <RuntimeCard title="Capability Editor">
        {createCapability.isError && <RuntimeError message={(createCapability.error as Error).message} />}
        <div className="grid gap-3 lg:grid-cols-2">
          <input className="form-input" placeholder="Capability name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input className="form-input" placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <input className="form-input font-mono text-xs" placeholder="Input schema JSON" value={form.input_schema} onChange={(e) => setForm({ ...form, input_schema: e.target.value })} />
          <input className="form-input font-mono text-xs" placeholder="Output schema JSON" value={form.output_schema} onChange={(e) => setForm({ ...form, output_schema: e.target.value })} />
          <button
            className="btn btn-primary"
            disabled={createCapability.isPending}
            onClick={() => {
              if (!form.name.trim()) return;
              let input_schema: unknown = {};
              let output_schema: unknown = {};
              try { input_schema = JSON.parse(form.input_schema); } catch { /* keep empty */ }
              try { output_schema = JSON.parse(form.output_schema); } catch { /* keep empty */ }
              createCapability.mutate({ name: form.name.trim(), description: form.description.trim() || undefined, input_schema, output_schema });
              setForm({ name: "", description: "", input_schema: '{"type":"object","properties":{}}', output_schema: '{"type":"object","properties":{}}' });
            }}
          >
            {createCapability.isPending ? "Saving..." : "Save Capability"}
          </button>
        </div>
      </RuntimeCard>

      {capabilitiesQuery.data && capabilitiesQuery.data.length > 0 && (
        <RuntimeCard title="Capability Schemas">
          <div className="space-y-3">
            {capabilitiesQuery.data.map((cap) => (
              <div key={cap.id} className="preview-card !w-full !p-4">
                <strong>{cap.name}</strong>
                <div className="grid gap-3 lg:grid-cols-2 mt-2">
                  <div>
                    <div className="text-xs text-textMuted mb-1">Input Schema</div>
                    <pre className="text-xs whitespace-pre-wrap font-mono">{JSON.stringify(cap.input_schema, null, 2)}</pre>
                  </div>
                  <div>
                    <div className="text-xs text-textMuted mb-1">Output Schema</div>
                    <pre className="text-xs whitespace-pre-wrap font-mono">{JSON.stringify(cap.output_schema, null, 2)}</pre>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </RuntimeCard>
      )}
    </div>
  );
};
