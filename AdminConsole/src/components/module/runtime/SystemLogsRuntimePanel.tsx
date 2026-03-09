"use client";

import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { leanAiApi } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

const PAGE_SIZE = 25;

const QUICK_RANGES = [
  { label: "Last 1h", ms: 60 * 60 * 1000 },
  { label: "Last 6h", ms: 6 * 60 * 60 * 1000 },
  { label: "Last 24h", ms: 24 * 60 * 60 * 1000 },
  { label: "Last 7d", ms: 7 * 24 * 60 * 60 * 1000 },
  { label: "Last 30d", ms: 30 * 24 * 60 * 60 * 1000 },
] as const;

function resultBadgeClass(result: string): string {
  const upper = (result ?? "").toUpperCase();
  if (upper === "SUCCESS" || upper === "ALLOW") return "badge badge-green";
  if (upper === "DENY" || upper === "ERROR" || upper === "FAIL") return "badge badge-red";
  if (upper === "WARN") return "badge badge-yellow";
  return "badge badge-gray";
}

function httpStatusBadgeClass(status: number | null | undefined): string {
  if (status == null) return "badge badge-gray";
  if (status >= 200 && status < 300) return "badge badge-green";
  if (status >= 300 && status < 500) return "badge badge-yellow";
  if (status >= 500) return "badge badge-red";
  return "badge badge-gray";
}

function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: "short", day: "2-digit" }) +
    " " +
    d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export const SystemLogsRuntimePanel = () => {
  // Filters
  const [operationFilter, setOperationFilter] = useState("");
  const [resultFilter, setResultFilter] = useState<"ALL" | "SUCCESS" | "ERROR">("ALL");
  const [httpStatusFilter, setHttpStatusFilter] = useState("");
  const [dateRangeMs, setDateRangeMs] = useState<number | null>(null);

  // Pagination
  const [page, setPage] = useState(0);

  // Auto-refresh toggle
  const [autoRefresh, setAutoRefresh] = useState(true);

  const logsQuery = useQuery({
    queryKey: ["system-logs"],
    queryFn: leanAiApi.getSystemLogs,
    refetchInterval: autoRefresh ? 15_000 : false,
  });

  const filteredLogs = useMemo(() => {
    if (!logsQuery.data) return [];
    let logs = logsQuery.data;

    if (operationFilter.trim()) {
      const term = operationFilter.trim().toLowerCase();
      logs = logs.filter((l) => (l.operation ?? "").toLowerCase().includes(term));
    }

    if (resultFilter !== "ALL") {
      logs = logs.filter((l) => (l.result ?? "").toUpperCase() === resultFilter);
    }

    if (httpStatusFilter.trim()) {
      const code = httpStatusFilter.trim();
      logs = logs.filter((l) => String(l.http_status_code ?? "").startsWith(code));
    }

    if (dateRangeMs != null) {
      const cutoff = Date.now() - dateRangeMs;
      logs = logs.filter((l) => new Date(l.accessed_at).getTime() >= cutoff);
    }

    return logs;
  }, [logsQuery.data, operationFilter, resultFilter, httpStatusFilter, dateRangeMs]);

  // Reset page when filters change
  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  if (safePage !== page) setPage(safePage);

  const pagedLogs = filteredLogs.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);
  const showingFrom = filteredLogs.length === 0 ? 0 : safePage * PAGE_SIZE + 1;
  const showingTo = Math.min((safePage + 1) * PAGE_SIZE, filteredLogs.length);

  return (
    <RuntimeCard title="System Logs">
      {/* Toolbar: auto-refresh toggle */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <button
            className={`btn btn-sm ${autoRefresh ? "btn-primary" : "btn-ghost"}`}
            onClick={() => setAutoRefresh((v) => !v)}
          >
            {autoRefresh ? "Auto-refresh ON" : "Auto-refresh OFF"}
          </button>
          {autoRefresh && (
            <span className="text-xs text-textMuted">every 15s</span>
          )}
        </div>
        <span className="text-xs text-textDim">
          {filteredLogs.length} log{filteredLogs.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Filters */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 mb-4">
        <input
          className="form-input"
          type="text"
          placeholder="Filter by operation..."
          value={operationFilter}
          onChange={(e) => { setOperationFilter(e.target.value); setPage(0); }}
        />
        <select
          className="form-input"
          value={resultFilter}
          onChange={(e) => { setResultFilter(e.target.value as typeof resultFilter); setPage(0); }}
        >
          <option value="ALL">All Results</option>
          <option value="SUCCESS">SUCCESS</option>
          <option value="ERROR">ERROR</option>
        </select>
        <select
          className="form-input"
          value={dateRangeMs ?? ""}
          onChange={(e) => { setDateRangeMs(e.target.value ? Number(e.target.value) : null); setPage(0); }}
        >
          <option value="">All Time</option>
          {QUICK_RANGES.map((r) => (
            <option key={r.label} value={r.ms}>{r.label}</option>
          ))}
        </select>
        <input
          className="form-input"
          type="text"
          placeholder="HTTP status (e.g. 2, 40, 500)"
          value={httpStatusFilter}
          onChange={(e) => { setHttpStatusFilter(e.target.value); setPage(0); }}
        />
      </div>

      {/* Data states */}
      {logsQuery.isLoading && <RuntimeLoading message="Carregando logs do sistema..." />}
      {logsQuery.isError && <RuntimeError message={(logsQuery.error as Error).message} />}

      {logsQuery.data && (
        <>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Service ID</th>
                  <th>Resource ID</th>
                  <th>Operation</th>
                  <th>Result</th>
                  <th>HTTP Status</th>
                  <th>Error</th>
                </tr>
              </thead>
              <tbody>
                {pagedLogs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center text-textMuted">
                      Nenhum log encontrado{operationFilter || resultFilter !== "ALL" || httpStatusFilter || dateRangeMs ? " para os filtros selecionados" : ""}.
                    </td>
                  </tr>
                ) : (
                  pagedLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="whitespace-nowrap text-xs text-textDim">
                        {formatTimestamp(log.accessed_at)}
                      </td>
                      <td className="text-xs font-mono text-textMuted">
                        {log.service_id ?? "-"}
                      </td>
                      <td className="text-xs font-mono text-textMuted">
                        {log.resource_id ?? "-"}
                      </td>
                      <td className="text-sm">{log.operation}</td>
                      <td>
                        <span className={resultBadgeClass(log.result)}>
                          {log.result}
                        </span>
                      </td>
                      <td>
                        {log.http_status_code != null ? (
                          <span className={httpStatusBadgeClass(log.http_status_code)}>
                            {log.http_status_code}
                          </span>
                        ) : (
                          <span className="text-textDim">-</span>
                        )}
                      </td>
                      <td>
                        {log.error_message ? (
                          <span className="text-xs text-red-500">{log.error_message}</span>
                        ) : (
                          <span className="text-textDim">-</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {filteredLogs.length > 0 && (
            <div className="flex items-center justify-between mt-3">
              <span className="text-xs text-textMuted">
                Showing {showingFrom}-{showingTo} of {filteredLogs.length}
              </span>
              <div className="flex gap-2">
                <button
                  className="btn btn-ghost btn-sm"
                  disabled={safePage === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                >
                  Prev
                </button>
                <span className="flex items-center text-xs text-textMuted">
                  {safePage + 1} / {totalPages}
                </span>
                <button
                  className="btn btn-ghost btn-sm"
                  disabled={safePage >= totalPages - 1}
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </RuntimeCard>
  );
};
