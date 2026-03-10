"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { PriorityBadge } from "@/components/shared/PriorityBadge";
import { ScoreBadge } from "@/components/shared/ScoreBadge";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { ApprovalItem } from "@/types/approval";

type SortKey = "initiativeName" | "stage" | "owner" | "score" | "deadline" | "department" | "status" | "priority";
type SortDir = "asc" | "desc";

const PRIORITY_ORDER: Record<string, number> = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

export const ApprovalQueueTable = ({
  items,
  onApprove,
  onReject,
  onRequestChanges,
}: {
  items: ApprovalItem[];
  onApprove: (item: ApprovalItem) => void;
  onReject: (item: ApprovalItem) => void;
  onRequestChanges: (item: ApprovalItem) => void;
}) => {
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("deadline");
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  // Filters
  const [fStage, setFStage] = useState("");
  const [fOwner, setFOwner] = useState("");
  const [fScoreMin, setFScoreMin] = useState(0);
  const [fDepartment, setFDepartment] = useState("");
  const [fStatus, setFStatus] = useState("");
  const [fPriority, setFPriority] = useState("");

  // Unique values for filter dropdowns
  const stages = useMemo(() => [...new Set(items.map((i) => i.stage))].sort(), [items]);
  const owners = useMemo(() => [...new Set(items.map((i) => i.owner))].sort(), [items]);
  const departments = useMemo(() => [...new Set(items.map((i) => i.department))].sort(), [items]);

  const hasActiveFilters = search || fStage || fOwner || fScoreMin > 0 || fDepartment || fStatus || fPriority;

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (search && !item.initiativeName.toLowerCase().includes(search.toLowerCase())) return false;
      if (fStage && item.stage !== fStage) return false;
      if (fOwner && item.owner !== fOwner) return false;
      if (fScoreMin > 0 && (item.score ?? 0) < fScoreMin) return false;
      if (fDepartment && item.department !== fDepartment) return false;
      if (fStatus && item.status !== fStatus) return false;
      if (fPriority && (item.priority ?? "MEDIUM") !== fPriority) return false;
      return true;
    });
  }, [items, search, fStage, fOwner, fScoreMin, fDepartment, fStatus, fPriority]);

  const sorted = useMemo(() => {
    const copy = [...filtered];
    copy.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case "initiativeName":
          cmp = a.initiativeName.localeCompare(b.initiativeName);
          break;
        case "stage":
          cmp = a.stage.localeCompare(b.stage);
          break;
        case "owner":
          cmp = a.owner.localeCompare(b.owner);
          break;
        case "score":
          cmp = (a.score ?? 0) - (b.score ?? 0);
          break;
        case "deadline":
          cmp = (a.deadline ?? "").localeCompare(b.deadline ?? "");
          break;
        case "department":
          cmp = a.department.localeCompare(b.department);
          break;
        case "status":
          cmp = a.status.localeCompare(b.status);
          break;
        case "priority":
          cmp = (PRIORITY_ORDER[a.priority ?? "MEDIUM"] ?? 2) - (PRIORITY_ORDER[b.priority ?? "MEDIUM"] ?? 2);
          break;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return copy;
  }, [filtered, sortKey, sortDir]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const SortHeader = ({ label, colKey }: { label: string; colKey: SortKey }) => (
    <th className="cursor-pointer select-none hover:text-[var(--lx-gold)] transition" onClick={() => toggleSort(colKey)}>
      <div className="inline-flex items-center gap-1">
        {label}
        {sortKey === colKey ? (
          <span className="text-[var(--lx-gold)] text-[10px]">{sortDir === "asc" ? "▲" : "▼"}</span>
        ) : (
          <span className="text-textDim text-[10px]">⇅</span>
        )}
      </div>
    </th>
  );

  const clearFilters = () => {
    setSearch("");
    setFStage("");
    setFOwner("");
    setFScoreMin(0);
    setFDepartment("");
    setFStatus("");
    setFPriority("");
  };

  return (
    <section className="section-card p-4 space-y-3">
      {/* Search + filter controls */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          className="form-input flex-1 min-w-[200px]"
          placeholder="Search initiatives..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="form-input text-sm" value={fStage} onChange={(e) => setFStage(e.target.value)}>
          <option value="">All stages</option>
          {stages.map((s) => <option key={s} value={s}>{s.replaceAll("_", " ")}</option>)}
        </select>
        <select className="form-input text-sm" value={fOwner} onChange={(e) => setFOwner(e.target.value)}>
          <option value="">All owners</option>
          {owners.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
        <input
          className="form-input text-sm w-24"
          type="number"
          min={0}
          max={100}
          placeholder="Min score"
          value={fScoreMin || ""}
          onChange={(e) => setFScoreMin(Number(e.target.value) || 0)}
        />
        <select className="form-input text-sm" value={fDepartment} onChange={(e) => setFDepartment(e.target.value)}>
          <option value="">All departments</option>
          {departments.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <select className="form-input text-sm" value={fStatus} onChange={(e) => setFStatus(e.target.value)}>
          <option value="">All status</option>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="REQUEST_CHANGES">Request changes</option>
        </select>
        <select className="form-input text-sm" value={fPriority} onChange={(e) => setFPriority(e.target.value)}>
          <option value="">All priorities</option>
          <option value="CRITICAL">Critical</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </select>
        {hasActiveFilters && (
          <button className="btn btn-ghost text-xs" onClick={clearFilters}>Clear</button>
        )}
      </div>

      {/* Results count */}
      <p className="text-xs text-textMuted">
        {sorted.length} of {items.length} initiatives
      </p>

      {/* Table */}
      <div className="overflow-x-auto border border-border rounded-lg">
        <table className="preview-table">
          <thead>
            <tr>
              <SortHeader label="Initiative" colKey="initiativeName" />
              <SortHeader label="Stage" colKey="stage" />
              <SortHeader label="Owner" colKey="owner" />
              <SortHeader label="Score" colKey="score" />
              <SortHeader label="Deadline" colKey="deadline" />
              <SortHeader label="Department" colKey="department" />
              <SortHeader label="Priority" colKey="priority" />
              <SortHeader label="Status" colKey="status" />
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 ? (
              <tr>
                <td colSpan={9}>No initiatives match the filters.</td>
              </tr>
            ) : (
              sorted.map((item) => (
                <tr key={item.id}>
                  <td>
                    <Link href={`/epics/${item.epicId}`} className="hover:text-[var(--lx-gold)]">
                      {item.initiativeName}
                    </Link>
                  </td>
                  <td>{item.stage.replaceAll("_", " ")}</td>
                  <td>{item.owner}</td>
                  <td><ScoreBadge score={item.score} /></td>
                  <td>{item.deadline ? new Date(item.deadline).toLocaleDateString("en-US") : "-"}</td>
                  <td>{item.department}</td>
                  <td><PriorityBadge priority={item.priority} /></td>
                  <td>
                    <StatusBadge status={item.status} />
                  </td>
                  <td>
                    <div className="flex flex-wrap gap-1">
                      <button className="btn btn-sm btn-primary" onClick={() => onApprove(item)}>Approve</button>
                      <button className="btn btn-sm btn-danger" onClick={() => onReject(item)}>Reject</button>
                      <button className="btn btn-sm btn-ghost" onClick={() => onRequestChanges(item)}>Request changes</button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};
