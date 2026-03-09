"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { leanAiApi, TokenUsageSummary, TokenUsageLog } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

const FEATURE_LABELS: Record<string, string> = {
  agent_chat: "Agent Chat (gpt-4o)",
  ai_assessment: "AI Assessment (gpt-4.1-mini)",
  embedding: "Embedding (text-embedding-3-small)",
};

const formatCost = (v: number | string) => {
  const n = Number(v);
  return n < 0.01 ? `$${n.toFixed(6)}` : `$${n.toFixed(4)}`;
};

const formatTokens = (v: number | string) => {
  const n = Number(v);
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
};

export const TokenUsageRuntimePanel = () => {
  const [days, setDays] = useState(30);
  const [filterFeature, setFilterFeature] = useState("");
  const [showLogs, setShowLogs] = useState(false);

  const summaryQ = useQuery({
    queryKey: ["token-usage-summary", days, filterFeature],
    queryFn: () => leanAiApi.getTokenUsageSummary({ days, feature: filterFeature || undefined }),
    refetchInterval: 30_000,
  });

  const logsQ = useQuery({
    queryKey: ["token-usage-logs", filterFeature],
    queryFn: () => leanAiApi.listTokenUsageLogs({ limit: 50, feature: filterFeature || undefined }),
    enabled: showLogs,
  });

  const summary = summaryQ.data as TokenUsageSummary | undefined;

  return (
    <div className="space-y-6">
      {/* Filters */}
      <RuntimeCard title="Token Usage Monitor">
        <div className="flex flex-wrap gap-3 items-end mb-4">
          <div>
            <label className="text-xs text-muted-foreground block mb-1">Period</label>
            <select className="form-input" value={days} onChange={(e) => setDays(Number(e.target.value))}>
              <option value={7}>Last 7 days</option>
              <option value={14}>Last 14 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
            </select>
          </div>
          <div>
            <label className="text-xs text-muted-foreground block mb-1">Feature</label>
            <select className="form-input" value={filterFeature} onChange={(e) => setFilterFeature(e.target.value)}>
              <option value="">All Features</option>
              <option value="agent_chat">Agent Chat</option>
              <option value="ai_assessment">AI Assessment</option>
              <option value="embedding">Embedding</option>
            </select>
          </div>
          <button className="btn btn-secondary text-sm" onClick={() => setShowLogs(!showLogs)}>
            {showLogs ? "Hide Logs" : "Show Logs"}
          </button>
        </div>

        {summaryQ.isLoading && <RuntimeLoading message="Loading token usage data..." />}
        {summaryQ.isError && <RuntimeError message={(summaryQ.error as Error).message} />}
      </RuntimeCard>

      {/* KPI Cards */}
      {summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-lg border border-border p-4 text-center">
            <div className="text-2xl font-bold text-primary">{formatTokens(summary.totals.total_tokens)}</div>
            <div className="text-xs text-muted-foreground mt-1">Total Tokens</div>
          </div>
          <div className="rounded-lg border border-border p-4 text-center">
            <div className="text-2xl font-bold text-green-400">{formatCost(summary.totals.total_cost)}</div>
            <div className="text-xs text-muted-foreground mt-1">Total Cost</div>
          </div>
          <div className="rounded-lg border border-border p-4 text-center">
            <div className="text-2xl font-bold text-blue-400">{Number(summary.totals.total_calls)}</div>
            <div className="text-xs text-muted-foreground mt-1">API Calls</div>
          </div>
          <div className="rounded-lg border border-border p-4 text-center">
            <div className="text-2xl font-bold text-yellow-400">
              {Number(summary.totals.total_calls) > 0 ? formatTokens(Number(summary.totals.total_tokens) / Number(summary.totals.total_calls)) : "0"}
            </div>
            <div className="text-xs text-muted-foreground mt-1">Avg Tokens/Call</div>
          </div>
        </div>
      )}

      {/* Usage by Feature */}
      {summary && summary.by_feature.length > 0 && (
        <RuntimeCard title="Usage by Feature">
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Feature</th>
                  <th className="text-right">Calls</th>
                  <th className="text-right">Prompt Tokens</th>
                  <th className="text-right">Completion Tokens</th>
                  <th className="text-right">Total Tokens</th>
                  <th className="text-right">Cost (USD)</th>
                </tr>
              </thead>
              <tbody>
                {summary.by_feature.map((row) => (
                  <tr key={row.feature}>
                    <td className="font-medium">{FEATURE_LABELS[row.feature] ?? row.feature}</td>
                    <td className="text-right">{Number(row.calls)}</td>
                    <td className="text-right">{formatTokens(row.prompt_tokens)}</td>
                    <td className="text-right">{formatTokens(row.completion_tokens)}</td>
                    <td className="text-right font-medium">{formatTokens(row.total_tokens)}</td>
                    <td className="text-right text-green-400">{formatCost(row.cost_usd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </RuntimeCard>
      )}

      {/* Usage by Model */}
      {summary && summary.by_model.length > 0 && (
        <RuntimeCard title="Usage by Model">
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Model</th>
                  <th className="text-right">Calls</th>
                  <th className="text-right">Prompt Tokens</th>
                  <th className="text-right">Completion Tokens</th>
                  <th className="text-right">Total Tokens</th>
                  <th className="text-right">Cost (USD)</th>
                </tr>
              </thead>
              <tbody>
                {summary.by_model.map((row) => (
                  <tr key={row.model}>
                    <td className="font-medium">{row.model}</td>
                    <td className="text-right">{Number(row.calls)}</td>
                    <td className="text-right">{formatTokens(row.prompt_tokens)}</td>
                    <td className="text-right">{formatTokens(row.completion_tokens)}</td>
                    <td className="text-right font-medium">{formatTokens(row.total_tokens)}</td>
                    <td className="text-right text-green-400">{formatCost(row.cost_usd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </RuntimeCard>
      )}

      {/* Daily Trend */}
      {summary && summary.by_day.length > 0 && (
        <RuntimeCard title="Daily Usage (last 30 days)">
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th className="text-right">Calls</th>
                  <th className="text-right">Tokens</th>
                  <th className="text-right">Cost (USD)</th>
                </tr>
              </thead>
              <tbody>
                {summary.by_day.map((row) => (
                  <tr key={row.date}>
                    <td>{row.date}</td>
                    <td className="text-right">{Number(row.calls)}</td>
                    <td className="text-right">{formatTokens(row.total_tokens)}</td>
                    <td className="text-right text-green-400">{formatCost(row.cost_usd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </RuntimeCard>
      )}

      {/* Empty state */}
      {summary && summary.by_feature.length === 0 && (
        <RuntimeCard title="Usage by Feature">
          <p className="text-muted-foreground text-sm">No token usage recorded in the selected period. Usage will appear here as LLM features are used (Agent Chat, AI Assessment, Embedding).</p>
        </RuntimeCard>
      )}

      {/* Raw Logs */}
      {showLogs && (
        <RuntimeCard title="Recent Usage Logs">
          {logsQ.isLoading && <RuntimeLoading message="Loading logs..." />}
          {logsQ.isError && <RuntimeError message={(logsQ.error as Error).message} />}
          {logsQ.data && (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="preview-table text-xs">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Feature</th>
                    <th>Model</th>
                    <th className="text-right">Prompt</th>
                    <th className="text-right">Completion</th>
                    <th className="text-right">Total</th>
                    <th className="text-right">Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {(Array.isArray(logsQ.data) ? logsQ.data : (logsQ.data as any)?.items ?? []).map((log: TokenUsageLog) => (
                    <tr key={log.id}>
                      <td>{new Date(log.created_at).toLocaleString()}</td>
                      <td>{FEATURE_LABELS[log.feature] ?? log.feature}</td>
                      <td>{log.model}</td>
                      <td className="text-right">{log.prompt_tokens}</td>
                      <td className="text-right">{log.completion_tokens}</td>
                      <td className="text-right">{log.total_tokens}</td>
                      <td className="text-right text-green-400">{formatCost(log.cost_usd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </RuntimeCard>
      )}
    </div>
  );
};
