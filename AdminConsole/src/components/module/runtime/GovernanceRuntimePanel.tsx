"use client";

import { useState, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { leanAiApi } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

type GovernancePath =
  | "/governance/prism-policies"
  | "/governance/compliance-rules"
  | "/governance/token-usage"
  | "/governance/llm-pricing";

/* ------------------------------------------------------------------ */
/*  Compliance Rules                                                   */
/* ------------------------------------------------------------------ */

const ComplianceRulesSection = () => {
  const queryClient = useQueryClient();

  const complianceQuery = useQuery({
    queryKey: ["compliance-rules"],
    queryFn: leanAiApi.listComplianceRules,
  });

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ name: "", description: "", severity: "" });
  const [createForm, setCreateForm] = useState({ name: "", description: "", severity: "MEDIUM" });

  const createRule = useMutation({
    mutationFn: leanAiApi.createComplianceRule,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["compliance-rules"] });
      setCreateForm({ name: "", description: "", severity: "MEDIUM" });
    },
  });

  const updateRule = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { name?: string; description?: string; severity?: string } }) =>
      leanAiApi.updateComplianceRule(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["compliance-rules"] });
      setEditingId(null);
    },
  });

  const toggleRule = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => leanAiApi.toggleComplianceRule(id, enabled),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["compliance-rules"] }),
  });

  const deleteRule = useMutation({
    mutationFn: (id: string) => leanAiApi.deleteComplianceRule(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["compliance-rules"] }),
  });

  const startEdit = (rule: { id: string; name: string; description?: string; severity: string }) => {
    setEditingId(rule.id);
    setEditForm({ name: rule.name, description: rule.description || "", severity: rule.severity });
  };

  return (
    <div className="space-y-6">
      <RuntimeCard title="Compliance Rules">
        {complianceQuery.isLoading && <RuntimeLoading message="Loading compliance rules..." />}
        {complianceQuery.isError && <RuntimeError message={(complianceQuery.error as Error).message} />}
        {updateRule.isError && <RuntimeError message={(updateRule.error as Error).message} />}
        {deleteRule.isError && <RuntimeError message={(deleteRule.error as Error).message} />}
        {complianceQuery.data && (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Rule</th>
                  <th>Description</th>
                  <th>Severity</th>
                  <th>Enabled</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {complianceQuery.data.length === 0 && (
                  <tr><td colSpan={5}>No compliance rules found.</td></tr>
                )}
                {complianceQuery.data.map((rule) =>
                  editingId === rule.id ? (
                    <tr key={rule.id}>
                      <td>
                        <input className="form-input" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} />
                      </td>
                      <td>
                        <input className="form-input" value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} />
                      </td>
                      <td>
                        <select className="form-input" value={editForm.severity} onChange={(e) => setEditForm({ ...editForm, severity: e.target.value })}>
                          <option value="LOW">LOW</option>
                          <option value="MEDIUM">MEDIUM</option>
                          <option value="HIGH">HIGH</option>
                          <option value="CRITICAL">CRITICAL</option>
                        </select>
                      </td>
                      <td>{rule.enabled ? <span className="badge">YES</span> : "NO"}</td>
                      <td className="space-x-2">
                        <button
                          className="btn btn-primary btn-sm"
                          disabled={updateRule.isPending}
                          onClick={() => {
                            if (!editForm.name.trim()) return;
                            updateRule.mutate({ id: rule.id, payload: { name: editForm.name.trim(), description: editForm.description.trim() || undefined, severity: editForm.severity } });
                          }}
                        >
                          {updateRule.isPending ? "Saving..." : "Save"}
                        </button>
                        <button className="btn btn-ghost btn-sm" onClick={() => setEditingId(null)}>Cancel</button>
                      </td>
                    </tr>
                  ) : (
                    <tr key={rule.id}>
                      <td>{rule.name}</td>
                      <td>{rule.description || "-"}</td>
                      <td>{rule.severity}</td>
                      <td>{rule.enabled ? <span className="badge">YES</span> : "NO"}</td>
                      <td className="space-x-2">
                        <button className="btn btn-ghost btn-sm" onClick={() => startEdit(rule)}>Edit</button>
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => toggleRule.mutate({ id: rule.id, enabled: !rule.enabled })}
                          disabled={toggleRule.isPending}
                        >
                          {rule.enabled ? "Disable" : "Enable"}
                        </button>
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => { if (confirm("Delete this rule?")) deleteRule.mutate(rule.id); }}
                          disabled={deleteRule.isPending}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        )}
      </RuntimeCard>

      <RuntimeCard title="Create Compliance Rule">
        {createRule.isError && <RuntimeError message={(createRule.error as Error).message} />}
        <div className="grid gap-3 lg:grid-cols-[2fr_2fr_1fr_auto]">
          <input className="form-input" placeholder="Rule name" value={createForm.name} onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })} />
          <input className="form-input" placeholder="Description" value={createForm.description} onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })} />
          <select className="form-input" value={createForm.severity} onChange={(e) => setCreateForm({ ...createForm, severity: e.target.value })}>
            <option value="LOW">LOW</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="HIGH">HIGH</option>
            <option value="CRITICAL">CRITICAL</option>
          </select>
          <button
            className="btn btn-primary"
            disabled={createRule.isPending || !createForm.name.trim()}
            onClick={() => {
              if (!createForm.name.trim()) return;
              createRule.mutate({ name: createForm.name.trim(), description: createForm.description.trim() || undefined, severity: createForm.severity });
            }}
          >
            {createRule.isPending ? "Saving..." : "Add"}
          </button>
        </div>
      </RuntimeCard>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  Token Usage (read-only dashboard)                                  */
/* ------------------------------------------------------------------ */

const fmt = (v: unknown) => (typeof v === "number" ? v.toLocaleString() : String(v ?? 0));
const fmtUsd = (v: unknown) => "$" + (typeof v === "number" ? v.toFixed(4) : "0.0000");

type TimeView = "days" | "weeks" | "months";

interface AggregatedRow {
  label: string;
  calls: number;
  total_tokens: number;
  cost_usd: number;
}

/** Return ISO week key like "2026-W10" */
const isoWeekKey = (dateStr: string): string => {
  const d = new Date(dateStr + "T00:00:00");
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
};

const aggregateByDay = (byDay: any[]): AggregatedRow[] =>
  byDay
    .slice()
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map((r) => ({ label: r.date, calls: r.calls ?? 0, total_tokens: r.total_tokens ?? 0, cost_usd: r.cost_usd ?? 0 }));

const aggregateByWeek = (byDay: any[]): AggregatedRow[] => {
  const map = new Map<string, AggregatedRow>();
  for (const r of byDay) {
    const key = isoWeekKey(r.date);
    const existing = map.get(key) ?? { label: key, calls: 0, total_tokens: 0, cost_usd: 0 };
    existing.calls += r.calls ?? 0;
    existing.total_tokens += r.total_tokens ?? 0;
    existing.cost_usd += r.cost_usd ?? 0;
    map.set(key, existing);
  }
  return Array.from(map.values()).sort((a, b) => (a.label < b.label ? -1 : 1));
};

const aggregateByMonth = (byDay: any[]): AggregatedRow[] => {
  const map = new Map<string, AggregatedRow>();
  for (const r of byDay) {
    const key = (r.date as string).slice(0, 7); // "YYYY-MM"
    const existing = map.get(key) ?? { label: key, calls: 0, total_tokens: 0, cost_usd: 0 };
    existing.calls += r.calls ?? 0;
    existing.total_tokens += r.total_tokens ?? 0;
    existing.cost_usd += r.cost_usd ?? 0;
    map.set(key, existing);
  }
  return Array.from(map.values()).sort((a, b) => (a.label < b.label ? -1 : 1));
};

const costColor = (cost: number): string => {
  if (cost > 0.1) return "text-red-500";
  if (cost >= 0.01) return "text-yellow-500";
  return "text-green-500";
};

const LOGS_PER_PAGE = 25;

const TokenUsageSection = () => {
  const [filters, setFilters] = useState({ days: 30, feature: "", model: "" });
  const [timeView, setTimeView] = useState<TimeView>("days");
  const [logsPage, setLogsPage] = useState(0);

  /* Log-specific filters (applied on button click) */
  const [logFilterDraft, setLogFilterDraft] = useState({ feature: "", model: "", provider: "" });
  const [logFiltersApplied, setLogFiltersApplied] = useState({ feature: "", model: "", provider: "" });

  const summaryQuery = useQuery({
    queryKey: ["token-usage-summary", filters],
    queryFn: () => leanAiApi.getTokenUsageSummary({ days: filters.days, feature: filters.feature || undefined, model: filters.model || undefined }),
  });

  const logsQuery = useQuery({
    queryKey: ["token-usage-logs", filters],
    queryFn: () => leanAiApi.listTokenUsageLogs({ limit: 500, feature: filters.feature || undefined, model: filters.model || undefined }),
  });

  const totals = summaryQuery.data?.totals;
  const byFeature = Array.isArray(summaryQuery.data?.by_feature) ? summaryQuery.data.by_feature : [];
  const byModel = Array.isArray(summaryQuery.data?.by_model) ? summaryQuery.data.by_model : [];
  const byDay = Array.isArray(summaryQuery.data?.by_day) ? summaryQuery.data.by_day : [];

  /* Aggregate time-series data based on selected view */
  const chartData = useMemo<AggregatedRow[]>(() => {
    if (timeView === "weeks") return aggregateByWeek(byDay);
    if (timeView === "months") return aggregateByMonth(byDay);
    return aggregateByDay(byDay);
  }, [byDay, timeView]);

  const maxTokens = useMemo(() => Math.max(...chartData.map((r) => r.total_tokens), 1), [chartData]);

  /* Client-side filtered & paginated logs */
  const allLogs = useMemo(() => {
    const raw = Array.isArray(logsQuery.data) ? logsQuery.data : Array.isArray((logsQuery.data as any)?.items) ? (logsQuery.data as any).items : [];
    return raw.filter((log: any) => {
      if (logFiltersApplied.feature && !(log.feature ?? "").toLowerCase().includes(logFiltersApplied.feature.toLowerCase())) return false;
      if (logFiltersApplied.model && !(log.model ?? "").toLowerCase().includes(logFiltersApplied.model.toLowerCase())) return false;
      if (logFiltersApplied.provider && !(log.provider ?? "").toLowerCase().includes(logFiltersApplied.provider.toLowerCase())) return false;
      return true;
    });
  }, [logsQuery.data, logFiltersApplied]);

  const totalLogPages = Math.max(1, Math.ceil(allLogs.length / LOGS_PER_PAGE));
  const safePage = Math.min(logsPage, totalLogPages - 1);
  const pagedLogs = allLogs.slice(safePage * LOGS_PER_PAGE, (safePage + 1) * LOGS_PER_PAGE);
  const showingFrom = allLogs.length === 0 ? 0 : safePage * LOGS_PER_PAGE + 1;
  const showingTo = Math.min((safePage + 1) * LOGS_PER_PAGE, allLogs.length);

  const applyLogFilters = () => {
    setLogFiltersApplied({ ...logFilterDraft });
    setLogsPage(0);
  };

  return (
    <div className="space-y-6">
      <RuntimeCard title="Token Usage Filters">
        <div className="grid gap-3 lg:grid-cols-[1fr_1fr_1fr]">
          <div>
            <label className="text-xs text-textMuted">Period (days)</label>
            <select className="form-input" value={filters.days} onChange={(e) => setFilters({ ...filters, days: Number(e.target.value) })}>
              <option value={7}>Last 7 days</option>
              <option value={14}>Last 14 days</option>
              <option value={30}>Last 30 days</option>
              <option value={60}>Last 60 days</option>
              <option value={90}>Last 90 days</option>
            </select>
          </div>
          <div>
            <label className="text-xs text-textMuted">Feature</label>
            <input className="form-input" placeholder="All features" value={filters.feature} onChange={(e) => setFilters({ ...filters, feature: e.target.value })} />
          </div>
          <div>
            <label className="text-xs text-textMuted">Model</label>
            <input className="form-input" placeholder="All models" value={filters.model} onChange={(e) => setFilters({ ...filters, model: e.target.value })} />
          </div>
        </div>
      </RuntimeCard>

      <RuntimeCard title="Usage Summary">
        {summaryQuery.isLoading && <RuntimeLoading message="Loading token usage summary..." />}
        {summaryQuery.isError && <RuntimeError message={(summaryQuery.error as Error).message} />}
        {summaryQuery.data && (
          <>
            <div className="grid gap-4 lg:grid-cols-4 mb-6">
              <div className="preview-card !w-full !p-4 text-center">
                <div className="text-2xl font-bold">{fmt(totals?.total_calls)}</div>
                <div className="text-xs text-textMuted">Total Calls</div>
              </div>
              <div className="preview-card !w-full !p-4 text-center">
                <div className="text-2xl font-bold">{fmt(totals?.total_prompt)}</div>
                <div className="text-xs text-textMuted">Prompt Tokens</div>
              </div>
              <div className="preview-card !w-full !p-4 text-center">
                <div className="text-2xl font-bold">{fmt(totals?.total_completion)}</div>
                <div className="text-xs text-textMuted">Completion Tokens</div>
              </div>
              <div className="preview-card !w-full !p-4 text-center">
                <div className="text-2xl font-bold">{fmtUsd(totals?.total_cost)}</div>
                <div className="text-xs text-textMuted">Total Cost (USD)</div>
              </div>
            </div>

            {byFeature.length > 0 && (
              <>
                <h3 className="text-sm font-semibold mb-2">By Feature</h3>
                <div className="overflow-x-auto rounded-lg border border-border mb-4">
                  <table className="preview-table">
                    <thead>
                      <tr>
                        <th>Feature</th>
                        <th>Calls</th>
                        <th>Prompt Tokens</th>
                        <th>Completion Tokens</th>
                        <th>Total Tokens</th>
                        <th>Cost (USD)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {byFeature.map((row: any, i: number) => (
                        <tr key={row.feature ?? i}>
                          <td>{row.feature}</td>
                          <td>{fmt(row.calls)}</td>
                          <td>{fmt(row.prompt_tokens)}</td>
                          <td>{fmt(row.completion_tokens)}</td>
                          <td>{fmt(row.total_tokens)}</td>
                          <td>{fmtUsd(row.cost_usd)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {byModel.length > 0 && (
              <>
                <h3 className="text-sm font-semibold mb-2">By Model</h3>
                <div className="overflow-x-auto rounded-lg border border-border mb-4">
                  <table className="preview-table">
                    <thead>
                      <tr>
                        <th>Model</th>
                        <th>Calls</th>
                        <th>Prompt Tokens</th>
                        <th>Completion Tokens</th>
                        <th>Total Tokens</th>
                        <th>Cost (USD)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {byModel.map((row: any, i: number) => (
                        <tr key={row.model ?? i}>
                          <td>{row.model}</td>
                          <td>{fmt(row.calls)}</td>
                          <td>{fmt(row.prompt_tokens)}</td>
                          <td>{fmt(row.completion_tokens)}</td>
                          <td>{fmt(row.total_tokens)}</td>
                          <td>{fmtUsd(row.cost_usd)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {/* ---- Usage Over Time: Bar Chart ---- */}
            {byDay.length > 0 && (
              <>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold">Usage Over Time</h3>
                  <div className="inline-flex rounded-lg border border-border overflow-hidden text-xs">
                    {(["days", "weeks", "months"] as TimeView[]).map((v) => (
                      <button
                        key={v}
                        className={`px-3 py-1 capitalize transition-colors ${timeView === v ? "bg-primary text-white" : "bg-surface hover:bg-surfaceHover"}`}
                        onClick={() => setTimeView(v)}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg border border-border p-4 space-y-2">
                  {chartData.map((row) => {
                    const pct = (row.total_tokens / maxTokens) * 100;
                    return (
                      <div key={row.label} className="flex items-center gap-3 text-sm">
                        <span className="w-24 shrink-0 text-xs text-textMuted text-right font-mono">{row.label}</span>
                        <div className="flex-1 min-w-0">
                          <div
                            className="h-6 rounded"
                            style={{
                              width: `${Math.max(pct, 0.5)}%`,
                              background: "linear-gradient(90deg, #6366f1, #a855f7)",
                            }}
                          />
                          <div className="text-[10px] text-textMuted mt-0.5">
                            {fmt(row.calls)} calls &middot; {fmtUsd(row.cost_usd)}
                          </div>
                        </div>
                        <span className="w-24 shrink-0 text-xs text-right font-mono">{fmt(row.total_tokens)}</span>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </>
        )}
      </RuntimeCard>

      {/* ---- Recent Logs with filters + pagination ---- */}
      <RuntimeCard title="Recent Logs">
        {/* Log filters */}
        <div className="grid gap-3 lg:grid-cols-[1fr_1fr_1fr_auto] mb-4">
          <div>
            <label className="text-xs text-textMuted">Feature</label>
            <input
              className="form-input"
              placeholder="Filter by feature"
              value={logFilterDraft.feature}
              onChange={(e) => setLogFilterDraft({ ...logFilterDraft, feature: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && applyLogFilters()}
            />
          </div>
          <div>
            <label className="text-xs text-textMuted">Model</label>
            <input
              className="form-input"
              placeholder="Filter by model"
              value={logFilterDraft.model}
              onChange={(e) => setLogFilterDraft({ ...logFilterDraft, model: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && applyLogFilters()}
            />
          </div>
          <div>
            <label className="text-xs text-textMuted">Provider</label>
            <input
              className="form-input"
              placeholder="Filter by provider"
              value={logFilterDraft.provider}
              onChange={(e) => setLogFilterDraft({ ...logFilterDraft, provider: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && applyLogFilters()}
            />
          </div>
          <div className="flex items-end">
            <button className="btn btn-primary" onClick={applyLogFilters}>Apply</button>
          </div>
        </div>

        {logsQuery.isLoading && <RuntimeLoading message="Loading token usage logs..." />}
        {logsQuery.isError && <RuntimeError message={(logsQuery.error as Error).message} />}
        {logsQuery.data && (
          <>
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="preview-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Feature</th>
                    <th>Model</th>
                    <th>Provider</th>
                    <th>Prompt</th>
                    <th>Completion</th>
                    <th>Total</th>
                    <th>Cost (USD)</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedLogs.length === 0 ? (
                    <tr><td colSpan={8}>No usage logs found.</td></tr>
                  ) : (
                    pagedLogs.map((log: any) => {
                      const logCost = typeof log.cost_usd === "number" ? log.cost_usd : 0;
                      return (
                        <tr key={log.id}>
                          <td>{log.created_at ? new Date(log.created_at).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "-"}</td>
                          <td>{log.feature ?? "-"}</td>
                          <td>{log.model ?? "-"}</td>
                          <td>{log.provider ?? "-"}</td>
                          <td>{fmt(log.prompt_tokens)}</td>
                          <td>{fmt(log.completion_tokens)}</td>
                          <td>{fmt(log.total_tokens)}</td>
                          <td className={costColor(logCost)}>{fmtUsd(logCost)}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination controls */}
            {allLogs.length > 0 && (
              <div className="flex items-center justify-between mt-3 text-sm">
                <span className="text-textMuted">
                  Showing {showingFrom}-{showingTo} of {allLogs.length} results
                </span>
                <div className="flex items-center gap-2">
                  <button
                    className="btn btn-ghost btn-sm"
                    disabled={safePage === 0}
                    onClick={() => setLogsPage((p) => Math.max(0, p - 1))}
                  >
                    Prev
                  </button>
                  <span className="text-textMuted">
                    Page {safePage + 1} of {totalLogPages}
                  </span>
                  <button
                    className="btn btn-ghost btn-sm"
                    disabled={safePage >= totalLogPages - 1}
                    onClick={() => setLogsPage((p) => Math.min(totalLogPages - 1, p + 1))}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </RuntimeCard>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  LLM Pricing                                                        */
/* ------------------------------------------------------------------ */

const LlmPricingSection = () => {
  const queryClient = useQueryClient();

  const pricingQuery = useQuery({
    queryKey: ["llm-pricing"],
    queryFn: leanAiApi.listLlmPricing,
  });

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ model_name: "", provider: "", input_cost_per_1k: 0, output_cost_per_1k: 0, is_active: true });
  const [createForm, setCreateForm] = useState({ model_name: "", provider: "", input_cost_per_1k: 0, output_cost_per_1k: 0 });

  const createPricing = useMutation({
    mutationFn: leanAiApi.createLlmPricing,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["llm-pricing"] });
      setCreateForm({ model_name: "", provider: "", input_cost_per_1k: 0, output_cost_per_1k: 0 });
    },
  });

  const updatePricing = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { model_name?: string; provider?: string; input_cost_per_1k?: number; output_cost_per_1k?: number; is_active?: boolean } }) =>
      leanAiApi.updateLlmPricing(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["llm-pricing"] });
      setEditingId(null);
    },
  });

  const deletePricing = useMutation({
    mutationFn: (id: string) => leanAiApi.deleteLlmPricing(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["llm-pricing"] }),
  });

  const startEdit = (row: { id: string; model_name: string; provider: string; input_cost_per_1k: number; output_cost_per_1k: number; is_active: boolean }) => {
    setEditingId(row.id);
    setEditForm({ model_name: row.model_name, provider: row.provider, input_cost_per_1k: row.input_cost_per_1k, output_cost_per_1k: row.output_cost_per_1k, is_active: row.is_active });
  };

  return (
    <div className="space-y-6">
      <RuntimeCard title="LLM Pricing Table">
        {pricingQuery.isLoading && <RuntimeLoading message="Loading LLM pricing..." />}
        {pricingQuery.isError && <RuntimeError message={(pricingQuery.error as Error).message} />}
        {updatePricing.isError && <RuntimeError message={(updatePricing.error as Error).message} />}
        {deletePricing.isError && <RuntimeError message={(deletePricing.error as Error).message} />}
        {pricingQuery.data && (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Model</th>
                  <th>Provider</th>
                  <th>Input Cost / 1k</th>
                  <th>Output Cost / 1k</th>
                  <th>Active</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pricingQuery.data.length === 0 && (
                  <tr><td colSpan={6}>No pricing entries found.</td></tr>
                )}
                {pricingQuery.data.map((row) =>
                  editingId === row.id ? (
                    <tr key={row.id}>
                      <td>
                        <input className="form-input" value={editForm.model_name} onChange={(e) => setEditForm({ ...editForm, model_name: e.target.value })} />
                      </td>
                      <td>
                        <input className="form-input" value={editForm.provider} onChange={(e) => setEditForm({ ...editForm, provider: e.target.value })} />
                      </td>
                      <td>
                        <input className="form-input" type="number" step="0.0001" value={editForm.input_cost_per_1k} onChange={(e) => setEditForm({ ...editForm, input_cost_per_1k: parseFloat(e.target.value) || 0 })} />
                      </td>
                      <td>
                        <input className="form-input" type="number" step="0.0001" value={editForm.output_cost_per_1k} onChange={(e) => setEditForm({ ...editForm, output_cost_per_1k: parseFloat(e.target.value) || 0 })} />
                      </td>
                      <td>
                        <select className="form-input" value={editForm.is_active ? "true" : "false"} onChange={(e) => setEditForm({ ...editForm, is_active: e.target.value === "true" })}>
                          <option value="true">YES</option>
                          <option value="false">NO</option>
                        </select>
                      </td>
                      <td className="space-x-2">
                        <button
                          className="btn btn-primary btn-sm"
                          disabled={updatePricing.isPending}
                          onClick={() => {
                            if (!editForm.model_name.trim()) return;
                            updatePricing.mutate({
                              id: row.id,
                              payload: {
                                model_name: editForm.model_name.trim(),
                                provider: editForm.provider.trim() || undefined,
                                input_cost_per_1k: editForm.input_cost_per_1k,
                                output_cost_per_1k: editForm.output_cost_per_1k,
                                is_active: editForm.is_active,
                              },
                            });
                          }}
                        >
                          {updatePricing.isPending ? "Saving..." : "Save"}
                        </button>
                        <button className="btn btn-ghost btn-sm" onClick={() => setEditingId(null)}>Cancel</button>
                      </td>
                    </tr>
                  ) : (
                    <tr key={row.id}>
                      <td>{row.model_name}</td>
                      <td>{row.provider || "-"}</td>
                      <td>${Number(row.input_cost_per_1k).toFixed(4)}</td>
                      <td>${Number(row.output_cost_per_1k).toFixed(4)}</td>
                      <td>{row.is_active ? <span className="badge">YES</span> : "NO"}</td>
                      <td className="space-x-2">
                        <button className="btn btn-ghost btn-sm" onClick={() => startEdit(row)}>Edit</button>
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => { if (confirm("Delete this pricing entry?")) deletePricing.mutate(row.id); }}
                          disabled={deletePricing.isPending}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        )}
      </RuntimeCard>

      <RuntimeCard title="Add LLM Pricing">
        {createPricing.isError && <RuntimeError message={(createPricing.error as Error).message} />}
        <div className="grid gap-3 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]">
          <input className="form-input" placeholder="Model name" value={createForm.model_name} onChange={(e) => setCreateForm({ ...createForm, model_name: e.target.value })} />
          <input className="form-input" placeholder="Provider" value={createForm.provider} onChange={(e) => setCreateForm({ ...createForm, provider: e.target.value })} />
          <input className="form-input" type="number" step="0.0001" placeholder="Input cost/1k" value={createForm.input_cost_per_1k || ""} onChange={(e) => setCreateForm({ ...createForm, input_cost_per_1k: parseFloat(e.target.value) || 0 })} />
          <input className="form-input" type="number" step="0.0001" placeholder="Output cost/1k" value={createForm.output_cost_per_1k || ""} onChange={(e) => setCreateForm({ ...createForm, output_cost_per_1k: parseFloat(e.target.value) || 0 })} />
          <button
            className="btn btn-primary"
            disabled={createPricing.isPending || !createForm.model_name.trim()}
            onClick={() => {
              if (!createForm.model_name.trim()) return;
              createPricing.mutate({
                model_name: createForm.model_name.trim(),
                provider: createForm.provider.trim() || undefined,
                input_cost_per_1k: createForm.input_cost_per_1k,
                output_cost_per_1k: createForm.output_cost_per_1k,
              });
            }}
          >
            {createPricing.isPending ? "Saving..." : "Add"}
          </button>
        </div>
      </RuntimeCard>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  PRiSM Policies (read-only monitor)                                 */
/* ------------------------------------------------------------------ */

const PrismPoliciesSection = () => {
  const accessLogsQuery = useQuery({
    queryKey: ["resource-access-logs"],
    queryFn: () => leanAiApi.listResourceAccessLogs(),
  });

  const gatePolicyQuery = useQuery({
    queryKey: ["gate-policies", "governance-panel"],
    queryFn: leanAiApi.listGatePolicies,
  });

  return (
    <div className="space-y-6">
      <RuntimeCard title="PRiSM Policy Monitor">
        {accessLogsQuery.isLoading && <RuntimeLoading message="Loading PRiSM access logs..." />}
        {accessLogsQuery.isError && <RuntimeError message={(accessLogsQuery.error as Error).message} />}
        {accessLogsQuery.data && (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Accessed At</th>
                  <th>Operation</th>
                  <th>Result</th>
                  <th>Risk</th>
                  <th>Decision</th>
                </tr>
              </thead>
              <tbody>
                {accessLogsQuery.data.length === 0 ? (
                  <tr><td colSpan={5}>No PRiSM logs recorded yet.</td></tr>
                ) : (
                  accessLogsQuery.data.slice(0, 20).map((item) => {
                    const prism = item.prism as Record<string, unknown>;
                    return (
                      <tr key={item.id}>
                        <td>{new Date(item.accessedAt).toLocaleString()}</td>
                        <td>{item.operation}</td>
                        <td>{item.result}</td>
                        <td>{String(prism.riskLevel ?? prism.risk_level ?? "-")}</td>
                        <td>{String(prism.decision ?? "-")}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </RuntimeCard>

      <RuntimeCard title="Gate Policies Snapshot">
        {gatePolicyQuery.isLoading && <RuntimeLoading message="Loading gate policies..." />}
        {gatePolicyQuery.isError && <RuntimeError message={(gatePolicyQuery.error as Error).message} />}
        {gatePolicyQuery.data && (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Stage</th>
                  <th>Enabled</th>
                  <th>Min Score</th>
                  <th>Require Assessment</th>
                </tr>
              </thead>
              <tbody>
                {gatePolicyQuery.data.map((policy) => (
                  <tr key={policy.id}>
                    <td>{policy.stage}</td>
                    <td>{policy.isEnabled ? "YES" : "NO"}</td>
                    <td>{policy.minMaturityScore ?? "-"}</td>
                    <td>{policy.requireAssessment ? "YES" : "NO"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </RuntimeCard>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  Main export                                                        */
/* ------------------------------------------------------------------ */

export const GovernanceRuntimePanel = ({ path }: { path: string }) => {
  const selectedPath = path as GovernancePath;

  if (selectedPath === "/governance/prism-policies") return <PrismPoliciesSection />;
  if (selectedPath === "/governance/token-usage") return <TokenUsageSection />;
  if (selectedPath === "/governance/llm-pricing") return <LlmPricingSection />;

  // default: compliance-rules
  return <ComplianceRulesSection />;
};
