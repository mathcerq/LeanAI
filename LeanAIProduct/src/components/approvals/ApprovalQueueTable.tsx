"use client";

import Link from "next/link";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { ApprovalItem } from "@/types/approval";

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
  return (
    <section className="section-card p-4">
      <div className="overflow-x-auto border border-border rounded-lg">
        <table className="preview-table">
          <thead>
            <tr>
              <th>Initiative</th>
              <th>Stage</th>
              <th>Owner</th>
              <th>Score</th>
              <th>Deadline</th>
              <th>Department</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={8}>No pending approvals.</td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <Link href={`/epics/${item.epicId}`} className="hover:text-[var(--lx-gold)]">
                      {item.initiativeName}
                    </Link>
                  </td>
                  <td>{item.stage.replaceAll("_", " ")}</td>
                  <td>{item.owner}</td>
                  <td>{item.score ?? "-"}</td>
                  <td>{item.deadline ? new Date(item.deadline).toLocaleDateString("en-US") : "-"}</td>
                  <td>{item.department}</td>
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
