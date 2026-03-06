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

export const BusinessCaseForm = ({
  onGenerate,
  onSubmitGovernance,
}: {
  onGenerate: () => void;
  onSubmitGovernance: (values: BusinessCaseValues) => void;
}) => {
  const [values, setValues] = useState<BusinessCaseValues>(initial);

  const set = (field: keyof BusinessCaseValues, value: number) => setValues((prev) => ({ ...prev, [field]: value }));

  return (
    <section className="section-card p-4">
      <h3 className="text-lg font-semibold mb-3">Business Case</h3>
      <div className="grid gap-3 lg:grid-cols-3">
        <input className="form-input" type="number" value={values.estimatedRevenue} onChange={(e) => set("estimatedRevenue", Number(e.target.value) || 0)} placeholder="Estimated revenue" />
        <input className="form-input" type="number" value={values.requiredInvestment} onChange={(e) => set("requiredInvestment", Number(e.target.value) || 0)} placeholder="Required investment" />
        <input className="form-input" type="number" value={values.margin} onChange={(e) => set("margin", Number(e.target.value) || 0)} placeholder="Margin %" />
        <input className="form-input" type="number" value={values.cac} onChange={(e) => set("cac", Number(e.target.value) || 0)} placeholder="CAC" />
        <input className="form-input" type="number" value={values.payback} onChange={(e) => set("payback", Number(e.target.value) || 0)} placeholder="Payback months" />
        <input className="form-input" type="number" value={values.customerBaseImpact} onChange={(e) => set("customerBaseImpact", Number(e.target.value) || 0)} placeholder="Customer base impact %" />
      </div>

      <div className="flex flex-wrap gap-2 mt-4">
        <button className="btn btn-ghost" onClick={onGenerate}>
          Generate with AI
        </button>
        <button className="btn btn-primary" onClick={() => onSubmitGovernance(values)}>
          Submit to Governance
        </button>
      </div>
    </section>
  );
};
