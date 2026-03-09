"use client";

import { useState } from "react";

interface BusinessCaseValues {
  estimatedRevenue: number;
  requiredInvestment: number;
  margin: number;
  cac: number;
  payback: number;
  customerBaseImpact: number;
  churnImpact: number;
}

const initial: BusinessCaseValues = {
  estimatedRevenue: 850000,
  requiredInvestment: 280000,
  margin: 42,
  cac: 120,
  payback: 11,
  customerBaseImpact: 8,
  churnImpact: -2,
};

type FieldFormat = "currency" | "percent" | "months";

const fieldMeta: { key: keyof BusinessCaseValues; label: string; format: FieldFormat }[] = [
  { key: "estimatedRevenue", label: "Receita Estimada", format: "currency" },
  { key: "requiredInvestment", label: "Investimento Necessário", format: "currency" },
  { key: "margin", label: "Margem", format: "percent" },
  { key: "cac", label: "CAC (Custo Aquisição)", format: "currency" },
  { key: "payback", label: "Payback", format: "months" },
  { key: "customerBaseImpact", label: "Impacto Base Clientes", format: "percent" },
];

const FORMAT_LABEL: Record<FieldFormat, string> = {
  currency: "R$",
  percent: "%",
  months: "meses",
};

/** Format number as Brazilian currency: R$ 850.000,00 */
function formatCurrency(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatDisplay(value: number, format: FieldFormat): string {
  if (format === "currency") return formatCurrency(value);
  if (format === "percent") return `${value}%`;
  if (format === "months") return `${value} meses`;
  return String(value);
}

export const BusinessCaseForm = () => {
  const [values, setValues] = useState<BusinessCaseValues>(initial);
  const [editing, setEditing] = useState<keyof BusinessCaseValues | null>(null);

  const set = (field: keyof BusinessCaseValues, value: number) => setValues((prev) => ({ ...prev, [field]: value }));

  return (
    <section className="section-card p-4">
      <h3 className="text-lg font-semibold mb-3">Business Case</h3>
      <div className="grid gap-4 lg:grid-cols-3">
        {fieldMeta.map(({ key, label, format }) => (
          <div key={key}>
            <label className="text-xs text-textMuted block mb-1">
              {label} ({FORMAT_LABEL[format]})
            </label>
            {editing === key ? (
              <input
                className="form-input"
                type="number"
                value={values[key]}
                autoFocus
                onChange={(e) => set(key, Number(e.target.value) || 0)}
                onBlur={() => setEditing(null)}
                onKeyDown={(e) => { if (e.key === "Enter") setEditing(null); }}
              />
            ) : (
              <div
                className="form-input cursor-text"
                onClick={() => setEditing(key)}
              >
                {formatDisplay(values[key], format)}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
};
