"use client";

import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { leanAiApi } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

const PAGE_SIZE = 25;

// --- helpers ---

function actionBadgeClass(action: string): string {
  const upper = (action ?? "").toUpperCase();
  if (upper === "CREATE" || upper === "APPROVE") return "badge badge-green";
  if (upper === "UPDATE") return "badge badge-blue";
  if (upper === "DELETE" || upper === "REJECT") return "badge badge-red";
  if (upper === "REQUEST_CHANGES") return "badge badge-yellow";
  if (upper === "LOGIN") return "badge badge-gray";
  return "badge badge-gray";
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours !== 1 ? "s" : ""} ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} day${days !== 1 ? "s" : ""} ago`;
  const months = Math.floor(days / 30);
  return `${months} month${months !== 1 ? "s" : ""} ago`;
}

function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  return (
    d.toLocaleDateString(undefined, { month: "short", day: "2-digit", year: "numeric" }) +
    " " +
    d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" })
  );
}

function todayIso(): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

export const AuditTrailRuntimePanel = () => {
  // Filters
  const [actionFilter, setActionFilter] = useState("");
  const [entityTypeFilter, setEntityTypeFilter] = useState("");
  const [actorSearch, setActorSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // Pagination
  const [page, setPage] = useState(0);

  // Expanded rows
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Build query params
  const queryParams = useMemo(() => {
    const params: Record<string, string | number> = { limit: PAGE_SIZE, offset: page * PAGE_SIZE };
    if (actionFilter) params.action = actionFilter;
    if (entityTypeFilter) params.entity_type = entityTypeFilter;
    if (dateFrom) params.from = new Date(dateFrom).toISOString();
    if (dateTo) {
      const d = new Date(dateTo);
      d.setHours(23, 59, 59, 999);
      params.to = d.toISOString();
    }
    return params;
  }, [actionFilter, entityTypeFilter, dateFrom, dateTo, page]);

  const auditQuery = useQuery({
    queryKey: ["audit-trail", queryParams, actorSearch],
    queryFn: () =>
      leanAiApi.listAuditTrail({
        ...queryParams,
        limit: queryParams.limit as number,
        offset: queryParams.offset as number,
        action: queryParams.action as string | undefined,
        entity_type: queryParams.entity_type as string | undefined,
        from: queryParams.from as string | undefined,
        to: queryParams.to as string | undefined,
        actor_id: undefined,
      }),
    refetchInterval: 30_000,
  });

  const actionsQuery = useQuery({
    queryKey: ["audit-actions"],
    queryFn: leanAiApi.listAuditActions,
    staleTime: 60_000,
  });

  const entityTypesQuery = useQuery({
    queryKey: ["audit-entity-types"],
    queryFn: leanAiApi.listAuditEntityTypes,
    staleTime: 60_000,
  });

  // Stats query (all events for summary)
  const statsQuery = useQuery({
    queryKey: ["audit-trail-stats"],
    queryFn: () => leanAiApi.listAuditTrail({ limit: 1, offset: 0 }),
    staleTime: 30_000,
  });

  const todayStatsQuery = useQuery({
    queryKey: ["audit-trail-stats-today"],
    queryFn: () => leanAiApi.listAuditTrail({ limit: 1, offset: 0, from: todayIso() }),
    staleTime: 30_000,
  });

  // Filter by actor name client-side (API filters by actor_id, we search by name locally)
  const items = useMemo(() => {
    if (!auditQuery.data?.items) return [];
    if (!actorSearch.trim()) return auditQuery.data.items;
    const term = actorSearch.trim().toLowerCase();
    return auditQuery.data.items.filter(
      (item: any) =>
        (item.actor_name ?? "").toLowerCase().includes(term) ||
        (item.actor_id ?? "").toLowerCase().includes(term),
    );
  }, [auditQuery.data, actorSearch]);

  const total = auditQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const showingFrom = total === 0 ? 0 : page * PAGE_SIZE + 1;
  const showingTo = Math.min((page + 1) * PAGE_SIZE, total);

  // Unique actors count from current page (approximation)
  const uniqueActors = useMemo(() => {
    if (!auditQuery.data?.items) return 0;
    const actors = new Set(auditQuery.data.items.map((i: any) => i.actor_id).filter(Boolean));
    return actors.size;
  }, [auditQuery.data]);

  return (
    <RuntimeCard title="Audit Trail">
      {/* Summary Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="section-card p-4 text-center">
          <div className="text-2xl font-bold">{statsQuery.data?.total ?? 0}</div>
          <div className="text-xs text-textMuted">Total Events</div>
        </div>
        <div className="section-card p-4 text-center">
          <div className="text-2xl font-bold">{todayStatsQuery.data?.total ?? 0}</div>
          <div className="text-xs text-textMuted">Events Today</div>
        </div>
        <div className="section-card p-4 text-center">
          <div className="text-2xl font-bold">{uniqueActors}</div>
          <div className="text-xs text-textMuted">Unique Actors</div>
        </div>
      </div>

      {/* Filters */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 mb-4">
        <select
          className="form-input"
          value={actionFilter}
          onChange={(e) => {
            setActionFilter(e.target.value);
            setPage(0);
          }}
        >
          <option value="">All Actions</option>
          {(actionsQuery.data ?? []).map((a: string) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>

        <select
          className="form-input"
          value={entityTypeFilter}
          onChange={(e) => {
            setEntityTypeFilter(e.target.value);
            setPage(0);
          }}
        >
          <option value="">All Entity Types</option>
          {(entityTypesQuery.data ?? []).map((t: string) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <input
          className="form-input"
          type="text"
          placeholder="Search actor..."
          value={actorSearch}
          onChange={(e) => {
            setActorSearch(e.target.value);
            setPage(0);
          }}
        />

        <input
          className="form-input"
          type="date"
          title="From date"
          value={dateFrom}
          onChange={(e) => {
            setDateFrom(e.target.value);
            setPage(0);
          }}
        />

        <input
          className="form-input"
          type="date"
          title="To date"
          value={dateTo}
          onChange={(e) => {
            setDateTo(e.target.value);
            setPage(0);
          }}
        />
      </div>

      {/* Data states */}
      {auditQuery.isLoading && <RuntimeLoading message="Loading audit trail..." />}
      {auditQuery.isError && <RuntimeError message={(auditQuery.error as Error).message} />}

      {auditQuery.data && (
        <>
          {/* Timeline */}
          <div className="space-y-3">
            {items.length === 0 ? (
              <div className="text-center text-textMuted py-8">
                No audit events found{actionFilter || entityTypeFilter || actorSearch || dateFrom || dateTo ? " for the selected filters" : ""}.
              </div>
            ) : (
              items.map((entry: any) => (
                <div key={entry.id} className="preview-card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      {/* Action badge */}
                      <span className={`${actionBadgeClass(entry.action)} shrink-0 mt-0.5`}>
                        {entry.action}
                      </span>

                      {/* Description */}
                      <div className="min-w-0 flex-1">
                        <div className="text-sm">
                          <span className="font-medium">{entry.actor_name ?? "System"}</span>
                          {" "}
                          <span className="text-textMuted">{(entry.action ?? "").toLowerCase()}</span>
                          {" "}
                          <span className="text-textMuted">{entry.entity_type}</span>
                          {entry.entity_name && (
                            <>
                              {" "}
                              <span className="font-medium">&apos;{entry.entity_name}&apos;</span>
                            </>
                          )}
                        </div>

                        {/* Meta info */}
                        <div className="flex items-center gap-3 mt-1 text-xs text-textMuted">
                          <span title={formatTimestamp(entry.created_at)}>{timeAgo(entry.created_at)}</span>
                          {entry.ip_address && <span>IP: {entry.ip_address}</span>}
                          {entry.entity_id && (
                            <span className="font-mono">ID: {entry.entity_id.substring(0, 8)}...</span>
                          )}
                        </div>

                        {/* Expandable details */}
                        {entry.details && Object.keys(entry.details).length > 0 && (
                          <>
                            <button
                              className="btn btn-ghost btn-sm mt-2 text-xs"
                              onClick={() => toggleExpand(entry.id)}
                            >
                              {expandedIds.has(entry.id) ? "Hide Details" : "Show Details"}
                            </button>
                            {expandedIds.has(entry.id) && (
                              <pre className="mt-2 p-3 rounded-lg bg-black/5 dark:bg-white/5 text-xs overflow-x-auto max-h-48">
                                {JSON.stringify(entry.details, null, 2)}
                              </pre>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {/* Timestamp on the right */}
                    <span className="text-xs text-textMuted whitespace-nowrap shrink-0">
                      {formatTimestamp(entry.created_at)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Pagination */}
          {total > 0 && (
            <div className="flex items-center justify-between mt-4">
              <span className="text-xs text-textMuted">
                Showing {showingFrom}-{showingTo} of {total}
              </span>
              <div className="flex gap-2">
                <button
                  className="btn btn-ghost btn-sm"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                >
                  Prev
                </button>
                <span className="flex items-center text-xs text-textMuted">
                  {page + 1} / {totalPages}
                </span>
                <button
                  className="btn btn-ghost btn-sm"
                  disabled={page >= totalPages - 1}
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
