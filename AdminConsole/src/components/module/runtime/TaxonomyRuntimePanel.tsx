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
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");

  const queryKey = ["taxonomy", meta?.apiType];

  const itemsQuery = useQuery({
    queryKey,
    queryFn: () => leanAiApi.listTaxonomy(meta.apiType),
    enabled: !!meta,
  });

  const createMutation = useMutation({
    mutationFn: (payload: { name: string; description?: string }) =>
      leanAiApi.createTaxonomy(meta.apiType, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => leanAiApi.deleteTaxonomy(meta.apiType, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  if (!meta) return null;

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
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {itemsQuery.data.length === 0 ? (
                  <tr><td colSpan={4}>Nenhum item cadastrado.</td></tr>
                ) : (
                  itemsQuery.data.map((item: TaxonomyItem) => (
                    <tr key={item.id}>
                      <td>{item.name}</td>
                      <td>{item.description || "-"}</td>
                      <td>{new Date(item.created_at).toLocaleDateString()}</td>
                      <td>
                        <button
                          className="text-xs text-red-500 hover:underline"
                          onClick={() => deleteMutation.mutate(item.id)}
                          disabled={deleteMutation.isPending}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </RuntimeCard>

      <RuntimeCard title={`Create ${meta.singular}`}>
        {createMutation.isError && <RuntimeError message={(createMutation.error as Error).message} />}
        <div className="grid gap-3 lg:grid-cols-[1fr_1fr_auto]">
          <input className="form-input" placeholder={`New ${meta.singular}`} value={newName} onChange={(e) => setNewName(e.target.value)} />
          <input className="form-input" placeholder="Description (optional)" value={newDescription} onChange={(e) => setNewDescription(e.target.value)} />
          <button
            className="btn btn-primary"
            disabled={createMutation.isPending}
            onClick={() => {
              const name = newName.trim();
              if (!name) return;
              createMutation.mutate({ name, description: newDescription.trim() || undefined });
              setNewName("");
              setNewDescription("");
            }}
          >
            {createMutation.isPending ? "Saving..." : "Add"}
          </button>
        </div>
      </RuntimeCard>
    </div>
  );
};
