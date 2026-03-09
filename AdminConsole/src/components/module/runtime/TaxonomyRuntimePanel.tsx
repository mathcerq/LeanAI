"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { leanAiApi, type TaxonomyItem } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

type TaxonomyPath =
  | "/taxonomy/domains"
  | "/taxonomy/categories"
  | "/taxonomy/tags"
  | "/taxonomy/markets"
  | "/taxonomy/regulations"
  | "/taxonomy/risk-types"
  | "/taxonomy/business-units"
  | "/taxonomy/products";

interface TaxonomyConfig {
  title: string;
  singular: string;
  hint: string;
  apiType: string;
}

const taxonomyMeta: Record<TaxonomyPath, TaxonomyConfig> = {
  "/taxonomy/domains": { title: "Domains", singular: "Domain", hint: "Usado por capabilities e decisões de negócio", apiType: "domain" },
  "/taxonomy/categories": { title: "Categories", singular: "Category", hint: "Estrutura de classificação para epics e conhecimento", apiType: "category" },
  "/taxonomy/tags": { title: "Tags", singular: "Tag", hint: "Metadados leves para filtros e busca", apiType: "tag" },
  "/taxonomy/markets": { title: "Markets", singular: "Market", hint: "Segmentos de mercado para priorização", apiType: "market" },
  "/taxonomy/regulations": { title: "Regulations", singular: "Regulation", hint: "Normas regulatórias vinculadas a risco", apiType: "regulation" },
  "/taxonomy/risk-types": { title: "Risk Types", singular: "Risk Type", hint: "Tipos de risco usados em AI Assessment e governance", apiType: "risk_type" },
  "/taxonomy/business-units": { title: "Business Units", singular: "Business Unit", hint: "Unidades de negócio donas de iniciativas", apiType: "business_unit" },
  "/taxonomy/products": { title: "Products", singular: "Product", hint: "Produtos atuais para benchmark e impacto", apiType: "product" },
};

export const TaxonomyRuntimePanel = ({ path }: { path: string }) => {
  const selectedPath = path as TaxonomyPath;
  const meta = taxonomyMeta[selectedPath];
  const queryClient = useQueryClient();

  // Create form state
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");

  // Delete confirmation state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const queryKey = ["taxonomy", meta?.apiType];

  const itemsQuery = useQuery({
    queryKey,
    queryFn: () => leanAiApi.listTaxonomy(meta.apiType),
    enabled: !!meta,
  });

  const createMutation = useMutation({
    mutationFn: (payload: { name: string; description?: string }) =>
      leanAiApi.createTaxonomy(meta.apiType, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      setNewName("");
      setNewDescription("");
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { name?: string; description?: string } }) =>
      leanAiApi.updateTaxonomy(meta.apiType, id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      setEditingId(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => leanAiApi.deleteTaxonomy(meta.apiType, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      setConfirmDeleteId(null);
    },
  });

  if (!meta) return null;

  const startEditing = (item: TaxonomyItem) => {
    setEditingId(item.id);
    setEditName(item.name);
    setEditDescription(item.description || "");
    setConfirmDeleteId(null);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditName("");
    setEditDescription("");
  };

  const saveEdit = (id: string) => {
    const name = editName.trim();
    if (!name) return;
    updateMutation.mutate({
      id,
      payload: { name, description: editDescription.trim() || undefined },
    });
  };

  const handleCreate = () => {
    const name = newName.trim();
    if (!name) return;
    createMutation.mutate({ name, description: newDescription.trim() || undefined });
  };

  return (
    <div className="space-y-6">
      <RuntimeCard title={`${meta.title} Catalog`}>
        <p className="text-sm text-textMuted mb-4">{meta.hint}</p>

        {itemsQuery.isLoading && <RuntimeLoading message={`Carregando ${meta.title.toLowerCase()}...`} />}
        {itemsQuery.isError && <RuntimeError message={(itemsQuery.error as Error).message} />}

        {itemsQuery.data && (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Description</th>
                  <th>Created</th>
                  <th className="w-48">Actions</th>
                </tr>
              </thead>
              <tbody>
                {itemsQuery.data.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center text-textMuted py-6">
                      Nenhum item cadastrado.
                    </td>
                  </tr>
                ) : (
                  itemsQuery.data.map((item: TaxonomyItem) => {
                    const isEditing = editingId === item.id;
                    const isConfirmingDelete = confirmDeleteId === item.id;

                    if (isEditing) {
                      return (
                        <tr key={item.id}>
                          <td>
                            <input
                              className="form-input"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") saveEdit(item.id);
                                if (e.key === "Escape") cancelEditing();
                              }}
                              autoFocus
                            />
                          </td>
                          <td>
                            <input
                              className="form-input"
                              value={editDescription}
                              onChange={(e) => setEditDescription(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") saveEdit(item.id);
                                if (e.key === "Escape") cancelEditing();
                              }}
                              placeholder="Description (optional)"
                            />
                          </td>
                          <td className="text-textMuted text-xs">
                            {new Date(item.created_at).toLocaleDateString()}
                          </td>
                          <td>
                            <div className="flex items-center gap-2">
                              <button
                                className="btn btn-primary btn-sm"
                                onClick={() => saveEdit(item.id)}
                                disabled={updateMutation.isPending || !editName.trim()}
                              >
                                {updateMutation.isPending ? "Saving..." : "Save"}
                              </button>
                              <button
                                className="btn btn-ghost btn-sm"
                                onClick={cancelEditing}
                                disabled={updateMutation.isPending}
                              >
                                Cancel
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    }

                    return (
                      <tr key={item.id}>
                        <td>{item.name}</td>
                        <td>{item.description || <span className="text-textMuted">-</span>}</td>
                        <td className="text-textMuted text-xs">
                          {new Date(item.created_at).toLocaleDateString()}
                        </td>
                        <td>
                          {isConfirmingDelete ? (
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-red-500">Confirm?</span>
                              <button
                                className="btn btn-danger btn-sm"
                                onClick={() => deleteMutation.mutate(item.id)}
                                disabled={deleteMutation.isPending}
                              >
                                {deleteMutation.isPending ? "Deleting..." : "Yes"}
                              </button>
                              <button
                                className="btn btn-ghost btn-sm"
                                onClick={() => setConfirmDeleteId(null)}
                                disabled={deleteMutation.isPending}
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <button
                                className="btn btn-ghost btn-sm"
                                onClick={() => startEditing(item)}
                              >
                                Edit
                              </button>
                              <button
                                className="btn btn-danger btn-sm"
                                onClick={() => {
                                  setConfirmDeleteId(item.id);
                                  setEditingId(null);
                                }}
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {updateMutation.isError && (
          <div className="mt-3">
            <RuntimeError message={(updateMutation.error as Error).message} />
          </div>
        )}
        {deleteMutation.isError && (
          <div className="mt-3">
            <RuntimeError message={(deleteMutation.error as Error).message} />
          </div>
        )}
      </RuntimeCard>

      <RuntimeCard title={`Create ${meta.singular}`}>
        {createMutation.isError && <RuntimeError message={(createMutation.error as Error).message} />}
        <div className="grid gap-3 lg:grid-cols-[1fr_1fr_auto]">
          <input
            className="form-input"
            placeholder={`New ${meta.singular}`}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleCreate();
            }}
          />
          <input
            className="form-input"
            placeholder="Description (optional)"
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleCreate();
            }}
          />
          <button
            className="btn btn-primary"
            disabled={createMutation.isPending || !newName.trim()}
            onClick={handleCreate}
          >
            {createMutation.isPending ? "Saving..." : "Add"}
          </button>
        </div>
      </RuntimeCard>
    </div>
  );
};
