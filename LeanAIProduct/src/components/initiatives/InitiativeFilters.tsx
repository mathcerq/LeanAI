"use client";

import { useFiltersStore } from "@/stores/filters-store";

interface FilterOptions {
  initiativeTypes: string[];
  markets: string[];
  owners: string[];
  stages: string[];
  stageLabels?: Record<string, string>;
}

export const InitiativeFilters = ({ options }: { options: FilterOptions }) => {
  const { search, initiativeType, market, owner, stage, priority, aiScoreMin, approvalStatus, setField, reset } = useFiltersStore();

  return (
    <section className="section-card p-4">
      <div className="grid gap-3 lg:grid-cols-4">
        <input className="form-input" placeholder="Search" value={search} onChange={(e) => setField("search", e.target.value)} />
        <select className="form-input" value={initiativeType} onChange={(e) => setField("initiativeType", e.target.value)}>
          <option value="">All initiative types</option>
          {options.initiativeTypes.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <select className="form-input" value={market} onChange={(e) => setField("market", e.target.value)}>
          <option value="">All markets</option>
          {options.markets.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <select className="form-input" value={owner} onChange={(e) => setField("owner", e.target.value)}>
          <option value="">All owners</option>
          {options.owners.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <select className="form-input" value={stage} onChange={(e) => setField("stage", e.target.value)}>
          <option value="">All stages</option>
          {options.stages.map((item) => (
            <option key={item} value={item}>
              {options.stageLabels?.[item] ?? item.replaceAll("_", " ")}
            </option>
          ))}
        </select>
        <select className="form-input" value={priority} onChange={(e) => setField("priority", e.target.value)}>
          <option value="">All priorities</option>
          <option value="CRITICAL">Critical</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </select>
        <input
          className="form-input"
          type="number"
          min={0}
          max={100}
          value={aiScoreMin}
          onChange={(e) => setField("aiScoreMin", Number(e.target.value) || 0)}
          placeholder="Min AI score"
        />
        <select className="form-input" value={approvalStatus} onChange={(e) => setField("approvalStatus", e.target.value)}>
          <option value="">All approval status</option>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="REQUEST_CHANGES">Request changes</option>
        </select>
        <button className="btn btn-ghost" onClick={reset}>
          Clear filters
        </button>
      </div>
    </section>
  );
};
