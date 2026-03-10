"use client";

import { useState } from "react";
import Link from "next/link";
import { ScoreBadge } from "@/components/shared/ScoreBadge";
import { useJourneyStages } from "@/features/journey/useJourneyStages";
import type { Epic } from "@/types/epic";

/** Format relative time */
function timeAgo(dateStr?: string): string {
  if (!dateStr) return "";
  const diff = Date.now() - new Date(dateStr).getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return "today";
  if (days === 1) return "1d ago";
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

type ActionMode = null | "actions" | "request_changes" | "reject";

interface ApprovalRecord {
  id: string;
  epic_id: string;
  department: string;
  status: string;
  comments?: string;
  approved_at?: string;
}

export const ApprovalKanban = ({
  epics,
  onApprove,
  onReject,
  onRequestChanges,
  approvals = [],
}: {
  epics: Epic[];
  onApprove: (epicId: string) => void;
  onReject: (epicId: string, comments: string) => void;
  onRequestChanges: (epicId: string, comments: string) => void;
  approvals?: ApprovalRecord[];
}) => {
  const { stageNames, displayNameMap, columnColorMap, nextStageMap } = useJourneyStages();
  const [actionState, setActionState] = useState<{ epicId: string; mode: ActionMode }>({ epicId: "", mode: null });
  const [comments, setComments] = useState("");

  const epicsByStage = (stage: string) => epics.filter((e) => e.stage === stage);

  const openAction = (epicId: string, mode: ActionMode) => {
    setActionState({ epicId, mode });
    setComments("");
  };

  const closeAction = () => {
    setActionState({ epicId: "", mode: null });
    setComments("");
  };

  const isActive = (epicId: string, mode: ActionMode) =>
    actionState.epicId === epicId && actionState.mode === mode;

  const hasAnyAction = (epicId: string) =>
    actionState.epicId === epicId && actionState.mode !== null;

  return (
    <div className="flex gap-3 overflow-x-auto pb-4" style={{ minHeight: 420 }}>
      {stageNames.map((stage) => {
        const items = epicsByStage(stage);
        const next = nextStageMap[stage];
        const colors = columnColorMap[stage] ?? { header: "bg-surface2", accent: "text-textMuted", border: "border-border" };
        const label = displayNameMap[stage] ?? stage;
        return (
          <div
            key={stage}
            className={`flex-shrink-0 w-[280px] rounded-xl border ${colors.border} bg-surface2/30 flex flex-col overflow-hidden`}
          >
            <div className={`px-4 py-3 flex items-center justify-between ${colors.header}`}>
              <span className="text-sm font-bold text-white tracking-wide">{label}</span>
              <span className="text-xs font-mono text-white/80 bg-white/20 rounded-full px-2.5 py-0.5 font-semibold">
                {items.length}
              </span>
            </div>

            <div className="flex-1 p-2.5 space-y-2.5 overflow-y-auto" style={{ maxHeight: 540 }}>
              {items.length === 0 && (
                <p className="text-xs text-textMuted text-center py-8 opacity-40">No items</p>
              )}
              {items.map((epic) => (
                <div
                  key={epic.id}
                  className="rounded-lg border-2 border-[var(--lx-gold-border)] bg-surfaceMain shadow-md hover:shadow-lg hover:border-[var(--lx-gold)] transition"
                >
                  <div className="px-3 py-2.5 bg-[var(--lx-gold-dim)] border-b border-[var(--lx-gold-border)] rounded-t-[6px]">
                    <Link
                      href={`/epics/${epic.id}`}
                      className="text-sm font-bold hover:text-[var(--lx-gold)] line-clamp-2 block leading-snug"
                    >
                      {epic.title}
                    </Link>
                  </div>

                  <div className="px-3 py-2 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <ScoreBadge score={epic.maturityScore ?? 0} />
                      {epic.owner && (
                        <span className="text-[10px] text-textMuted flex items-center gap-1 truncate max-w-[140px]">
                          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 opacity-50">
                            <circle cx="12" cy="8" r="4" /><path d="M20 21a8 8 0 1 0-16 0" />
                          </svg>
                          {epic.owner}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 flex-wrap text-[10px] text-textMuted">
                      {epic.initiativeType && (
                        <span className="bg-surface2 px-1.5 py-0.5 rounded">{epic.initiativeType}</span>
                      )}
                      {epic.targetMarket && (
                        <span className="bg-surface2 px-1.5 py-0.5 rounded">{epic.targetMarket}</span>
                      )}
                      {epic.updatedAt && (
                        <span className="opacity-60 ml-auto">{timeAgo(epic.updatedAt)}</span>
                      )}
                    </div>

                    {epic.description && (
                      <p className="text-[11px] text-textMuted leading-relaxed line-clamp-2 opacity-70">
                        {epic.description}
                      </p>
                    )}

                    {(() => {
                      const epicApprovals = approvals
                        .filter((a) => a.epic_id === epic.id && a.comments)
                        .sort((a, b) => (b.approved_at ?? "").localeCompare(a.approved_at ?? ""));
                      if (epicApprovals.length === 0) return null;
                      const latest = epicApprovals[0];
                      const statusColor = latest.status === "APPROVED" ? "border-green-500/40 bg-green-500/5"
                        : latest.status === "REJECTED" ? "border-red-500/40 bg-red-500/5"
                        : "border-amber-500/40 bg-amber-500/5";
                      const statusLabel = latest.status === "REQUEST_CHANGES" ? "Changes Requested" : latest.status;
                      return (
                        <div className={`mt-1.5 rounded-md border px-2 py-1.5 ${statusColor}`}>
                          <div className="flex items-center gap-1 mb-0.5">
                            <span className="text-[9px] font-semibold uppercase tracking-wider opacity-70">{statusLabel}</span>
                            <span className="text-[9px] opacity-40 ml-auto">{latest.department}</span>
                          </div>
                          <p className="text-[10px] leading-relaxed line-clamp-3">{latest.comments}</p>
                        </div>
                      );
                    })()}
                  </div>

                  <div className="px-3 pb-3 pt-1">
                    {next ? (
                      <>
                        {!hasAnyAction(epic.id) && (
                          <button
                            className="w-full py-2 rounded-lg text-xs font-semibold bg-[var(--lx-gold)] text-black hover:bg-[var(--lx-gold)]/90 transition shadow-sm"
                            onClick={() => openAction(epic.id, "actions")}
                          >
                            Actions
                          </button>
                        )}

                        {isActive(epic.id, "actions") && (
                          <div className="space-y-1.5">
                            <button
                              className="w-full py-2 rounded-lg text-xs font-semibold bg-[var(--lx-gold)] text-black hover:bg-[var(--lx-gold)]/90 transition"
                              onClick={() => { onApprove(epic.id); closeAction(); }}
                            >
                              Approve → {displayNameMap[next] ?? next}
                            </button>
                            <button
                              className="w-full py-1.5 rounded-lg text-xs font-medium border border-amber-500/40 text-amber-400 hover:bg-amber-500/10 transition"
                              onClick={() => openAction(epic.id, "request_changes")}
                            >
                              Request Changes
                            </button>
                            <button
                              className="w-full py-1.5 rounded-lg text-xs font-medium text-red-400 hover:bg-red-500/10 transition"
                              onClick={() => openAction(epic.id, "reject")}
                            >
                              Reject
                            </button>
                            <button
                              className="w-full py-1 text-[10px] text-textMuted hover:text-textMain transition"
                              onClick={closeAction}
                            >
                              Cancel
                            </button>
                          </div>
                        )}

                        {isActive(epic.id, "request_changes") && (
                          <div className="space-y-2">
                            <div className="flex items-center gap-1.5 text-xs font-medium text-amber-400">
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M12 9v4m0 4h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                              </svg>
                              Request Changes
                            </div>
                            <textarea
                              className="w-full text-xs bg-surface2 border border-border rounded-lg p-2 outline-none focus:border-amber-500/50 placeholder:text-textMuted resize-none"
                              rows={3}
                              placeholder="Describe the changes needed..."
                              value={comments}
                              onChange={(e) => setComments(e.target.value)}
                              autoFocus
                            />
                            <p className="text-[10px] text-textMuted opacity-60">
                              The card stays in this stage. The owner will see your feedback.
                            </p>
                            <div className="flex gap-1.5">
                              <button
                                className="flex-1 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 text-black hover:bg-amber-400 transition disabled:opacity-40"
                                disabled={!comments.trim()}
                                onClick={() => { onRequestChanges(epic.id, comments.trim()); closeAction(); }}
                              >
                                Send
                              </button>
                              <button
                                className="px-3 py-1.5 rounded-lg text-xs text-textMuted hover:text-textMain border border-border transition"
                                onClick={closeAction}
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}

                        {isActive(epic.id, "reject") && (
                          <div className="space-y-2">
                            <div className="flex items-center gap-1.5 text-xs font-medium text-red-400">
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <circle cx="12" cy="12" r="10" /><path d="m15 9-6 6m0-6 6 6" />
                              </svg>
                              Reject Initiative
                            </div>
                            <textarea
                              className="w-full text-xs bg-surface2 border border-border rounded-lg p-2 outline-none focus:border-red-500/50 placeholder:text-textMuted resize-none"
                              rows={3}
                              placeholder="Reason for rejection..."
                              value={comments}
                              onChange={(e) => setComments(e.target.value)}
                              autoFocus
                            />
                            <p className="text-[10px] text-textMuted opacity-60">
                              The card stays in this stage with a &quot;Rejected&quot; status. It can be reopened later.
                            </p>
                            <div className="flex gap-1.5">
                              <button
                                className="flex-1 py-1.5 rounded-lg text-xs font-semibold bg-red-500 text-white hover:bg-red-400 transition disabled:opacity-40"
                                disabled={!comments.trim()}
                                onClick={() => { onReject(epic.id, comments.trim()); closeAction(); }}
                              >
                                Confirm Rejection
                              </button>
                              <button
                                className="px-3 py-1.5 rounded-lg text-xs text-textMuted hover:text-textMain border border-border transition"
                                onClick={closeAction}
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="flex items-center gap-1.5 justify-center py-1.5">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-green-400">
                          <path d="M20 6L9 17l-5-5" />
                        </svg>
                        <span className="text-xs font-medium text-green-400">Approved</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
};
