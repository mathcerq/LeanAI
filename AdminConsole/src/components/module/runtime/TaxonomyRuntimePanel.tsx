"use client";

import { useMemo, useState } from "react";
import { RuntimeCard } from "@/components/module/runtime/RuntimeHelpers";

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
}

const taxonomyMeta: Record<TaxonomyPath, TaxonomyConfig> = {
  "/taxonomy/domains": { title: "Domains", singular: "Domain", hint: "Usado por capabilities e decisões de negócio" },
  "/taxonomy/categories": { title: "Categories", singular: "Category", hint: "Estrutura de classificação para epics e conhecimento" },
  "/taxonomy/tags": { title: "Tags", singular: "Tag", hint: "Metadados leves para filtros e busca" },
  "/taxonomy/markets": { title: "Markets", singular: "Market", hint: "Segmentos de mercado para priorização" },
  "/taxonomy/regulations": { title: "Regulations", singular: "Regulation", hint: "Normas regulatórias vinculadas a risco" },
  "/taxonomy/risk-types": { title: "Risk Types", singular: "Risk Type", hint: "Tipos de risco usados em AI Assessment e governance" },
  "/taxonomy/business-units": { title: "Business Units", singular: "Business Unit", hint: "Unidades de negócio donas de iniciativas" },
  "/taxonomy/products": { title: "Products", singular: "Product", hint: "Produtos atuais para benchmark e impacto" },
};

const taxonomySeed: Record<TaxonomyPath, string[]> = {
  "/taxonomy/domains": ["PORTFOLIO", "GOVERNANCE", "MARKET", "FINANCE", "AI"],
  "/taxonomy/categories": ["Growth", "Compliance", "Customer Experience", "Cost Optimization"],
  "/taxonomy/tags": ["B2B", "Upsell", "Risk-High", "Priority-Q2"],
  "/taxonomy/markets": ["Brasil", "LATAM", "SMB", "Enterprise"],
  "/taxonomy/regulations": ["LGPD", "Bacen 4.893", "ISO 27001", "SOX"],
  "/taxonomy/risk-types": ["Regulatory", "Financial", "Operational", "Reputational"],
  "/taxonomy/business-units": ["Marketing", "Produto", "Financeiro", "Operações"],
  "/taxonomy/products": ["LeanAI Core", "Admin Console", "Decision Intelligence", "Knowledge Service"],
};

const slugify = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const TaxonomyRuntimePanel = ({ path }: { path: string }) => {
  const selectedPath = path as TaxonomyPath;
  const meta = taxonomyMeta[selectedPath];

  const [itemsByPath, setItemsByPath] = useState<Record<TaxonomyPath, string[]>>(taxonomySeed);
  const [newValue, setNewValue] = useState("");

  const items = useMemo(() => itemsByPath[selectedPath] ?? [], [itemsByPath, selectedPath]);

  if (!meta) return null;

  return (
    <div className="space-y-6">
      <RuntimeCard title={`${meta.title} Catalog`}>
        <p className="text-sm text-textMuted mb-4">{meta.hint}</p>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="preview-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Slug</th>
                <th>Usage</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item}>
                  <td>{item}</td>
                  <td className="font-mono text-xs">{slugify(item)}</td>
                  <td>
                    {selectedPath === "/taxonomy/domains" && "Capabilities / Agent Router"}
                    {selectedPath === "/taxonomy/categories" && "Epics / Knowledge"}
                    {selectedPath === "/taxonomy/tags" && "Search / Filters"}
                    {selectedPath === "/taxonomy/markets" && "Business Case / Prioritization"}
                    {selectedPath === "/taxonomy/regulations" && "Governance / Compliance"}
                    {selectedPath === "/taxonomy/risk-types" && "AI Assessment"}
                    {selectedPath === "/taxonomy/business-units" && "Ownership / Accountability"}
                    {selectedPath === "/taxonomy/products" && "Portfolio Map"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </RuntimeCard>

      <RuntimeCard title={`Create ${meta.singular}`}>
        <div className="grid gap-3 lg:grid-cols-[1fr_auto]">
          <input className="form-input" placeholder={`New ${meta.singular}`} value={newValue} onChange={(e) => setNewValue(e.target.value)} />
          <button
            className="btn btn-primary"
            onClick={() => {
              const value = newValue.trim();
              if (!value) return;
              setItemsByPath((prev) => ({
                ...prev,
                [selectedPath]: [value, ...(prev[selectedPath] ?? [])],
              }));
              setNewValue("");
            }}
          >
            Add
          </button>
        </div>
      </RuntimeCard>
    </div>
  );
};
