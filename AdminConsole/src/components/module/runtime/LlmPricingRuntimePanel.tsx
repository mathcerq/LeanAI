"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { leanAiApi, LlmPricingRow } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

const emptyForm = { model_name: "", provider: "OpenAI", input_cost_per_1k: "", output_cost_per_1k: "" };

export const LlmPricingRuntimePanel = () => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ model_name: "", provider: "", input_cost_per_1k: "", output_cost_per_1k: "" });

  const pricingQ = useQuery({
    queryKey: ["llm-pricing"],
    queryFn: leanAiApi.listLlmPricing,
  });

  const createM = useMutation({
    mutationFn: (payload: { model_name: string; provider?: string; input_cost_per_1k: number; output_cost_per_1k: number }) =>
      leanAiApi.createLlmPricing(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["llm-pricing"] });
      setForm(emptyForm);
    },
  });

  const updateM = useMutation({
    mutationFn: ({ id, ...payload }: { id: string; model_name?: string; provider?: string; input_cost_per_1k?: number; output_cost_per_1k?: number; is_active?: boolean }) =>
      leanAiApi.updateLlmPricing(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["llm-pricing"] });
      setEditingId(null);
    },
  });

  const deleteM = useMutation({
    mutationFn: leanAiApi.deleteLlmPricing,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["llm-pricing"] }),
  });

  const toggleActiveM = useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) =>
      leanAiApi.updateLlmPricing(id, { is_active }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["llm-pricing"] }),
  });

  return (
    <div className="space-y-6">
      <RuntimeCard title="LLM Pricing Configuration">
        <p className="text-sm text-muted-foreground mb-4">
          Configure input/output token costs per model. These prices are used to calculate cost estimates for each LLM API call in the Token Usage monitor.
        </p>

        {pricingQ.isLoading && <RuntimeLoading message="Loading pricing configuration..." />}
        {pricingQ.isError && <RuntimeError message={(pricingQ.error as Error).message} />}

        {pricingQ.data && (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Model</th>
                  <th>Provider</th>
                  <th className="text-right">Input Cost / 1K tokens</th>
                  <th className="text-right">Output Cost / 1K tokens</th>
                  <th>Active</th>
                  <th>Updated</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {(pricingQ.data as LlmPricingRow[]).length === 0 ? (
                  <tr><td colSpan={7} className="text-muted-foreground">No pricing configured yet.</td></tr>
                ) : (
                  (pricingQ.data as LlmPricingRow[]).map((row) => (
                    <tr key={row.id}>
                      {editingId === row.id ? (
                        <>
                          <td><input className="form-input w-full" value={editForm.model_name} onChange={(e) => setEditForm({ ...editForm, model_name: e.target.value })} /></td>
                          <td><input className="form-input w-full" value={editForm.provider} onChange={(e) => setEditForm({ ...editForm, provider: e.target.value })} /></td>
                          <td><input type="number" step="0.000001" className="form-input w-full text-right" value={editForm.input_cost_per_1k} onChange={(e) => setEditForm({ ...editForm, input_cost_per_1k: e.target.value })} /></td>
                          <td><input type="number" step="0.000001" className="form-input w-full text-right" value={editForm.output_cost_per_1k} onChange={(e) => setEditForm({ ...editForm, output_cost_per_1k: e.target.value })} /></td>
                          <td>{row.is_active ? "YES" : "NO"}</td>
                          <td>{new Date(row.updated_at).toLocaleDateString()}</td>
                          <td className="space-x-2">
                            <button
                              className="text-xs text-green-500 hover:underline"
                              disabled={updateM.isPending}
                              onClick={() => {
                                updateM.mutate({
                                  id: row.id,
                                  model_name: editForm.model_name.trim() || undefined,
                                  provider: editForm.provider.trim() || undefined,
                                  input_cost_per_1k: editForm.input_cost_per_1k ? Number(editForm.input_cost_per_1k) : undefined,
                                  output_cost_per_1k: editForm.output_cost_per_1k ? Number(editForm.output_cost_per_1k) : undefined,
                                });
                              }}
                            >
                              {updateM.isPending ? "Saving..." : "Save"}
                            </button>
                            <button className="text-xs text-gray-400 hover:underline" onClick={() => setEditingId(null)}>Cancel</button>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="font-medium">{row.model_name}</td>
                          <td>{row.provider}</td>
                          <td className="text-right">${Number(row.input_cost_per_1k).toFixed(6)}</td>
                          <td className="text-right">${Number(row.output_cost_per_1k).toFixed(6)}</td>
                          <td>
                            <button
                              className={`text-xs px-2 py-0.5 rounded ${row.is_active ? "bg-green-900/30 text-green-400" : "bg-red-900/30 text-red-400"}`}
                              onClick={() => toggleActiveM.mutate({ id: row.id, is_active: !row.is_active })}
                            >
                              {row.is_active ? "Active" : "Inactive"}
                            </button>
                          </td>
                          <td className="text-xs text-muted-foreground">{new Date(row.updated_at).toLocaleDateString()}</td>
                          <td className="space-x-2">
                            <button
                              className="text-xs text-blue-500 hover:underline"
                              onClick={() => {
                                setEditingId(row.id);
                                setEditForm({
                                  model_name: row.model_name,
                                  provider: row.provider,
                                  input_cost_per_1k: String(row.input_cost_per_1k),
                                  output_cost_per_1k: String(row.output_cost_per_1k),
                                });
                              }}
                            >
                              Edit
                            </button>
                            <button
                              className="text-red-400 hover:text-red-300 text-xs"
                              onClick={() => { if (confirm(`Delete pricing for "${row.model_name}"?`)) deleteM.mutate(row.id); }}
                            >
                              Delete
                            </button>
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
      </RuntimeCard>

      <RuntimeCard title="Add Model Pricing">
        {createM.isError && <RuntimeError message={(createM.error as Error).message} />}
        <div className="grid gap-3 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]">
          <input className="form-input" placeholder="Model name (e.g. gpt-4o)" value={form.model_name} onChange={(e) => setForm({ ...form, model_name: e.target.value })} />
          <input className="form-input" placeholder="Provider" value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })} />
          <input type="number" step="0.000001" className="form-input" placeholder="Input $/1K" value={form.input_cost_per_1k} onChange={(e) => setForm({ ...form, input_cost_per_1k: e.target.value })} />
          <input type="number" step="0.000001" className="form-input" placeholder="Output $/1K" value={form.output_cost_per_1k} onChange={(e) => setForm({ ...form, output_cost_per_1k: e.target.value })} />
          <button
            className="btn btn-primary"
            disabled={createM.isPending}
            onClick={() => {
              if (!form.model_name.trim() || !form.input_cost_per_1k || !form.output_cost_per_1k) return;
              createM.mutate({
                model_name: form.model_name.trim(),
                provider: form.provider || "OpenAI",
                input_cost_per_1k: Number(form.input_cost_per_1k),
                output_cost_per_1k: Number(form.output_cost_per_1k),
              });
            }}
          >
            {createM.isPending ? "Saving..." : "Add"}
          </button>
        </div>
      </RuntimeCard>
    </div>
  );
};
