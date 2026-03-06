"use client";

import { canPerformAction } from "@/lib/rbac/roles";
import { usePortalStore } from "@/stores/portal-store";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { ApprovalItem } from "@/types/approval";

export const ApprovalWorkflowPanel = ({
  approvals,
  onApprove,
  onReject,
  onRequestChanges,
}: {
  approvals: ApprovalItem[];
  onApprove: (item: ApprovalItem) => void;
  onReject: (item: ApprovalItem) => void;
  onRequestChanges: (item: ApprovalItem) => void;
}) => {
  const role = usePortalStore((s) => s.role);
  const canApprove = canPerformAction(role, "approval:approve");

  return (
    <section className="section-card p-4">
      <h3 className="text-lg font-semibold mb-3">Governance workflow</h3>
      <div className="overflow-x-auto border border-border rounded-lg">
        <table className="preview-table">
          <thead>
            <tr>
              <th>Department</th>
              <th>Owner</th>
              <th>Status</th>
              <th>Deadline</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {approvals.map((item) => (
              <tr key={item.id}>
                <td>{item.department}</td>
                <td>{item.owner}</td>
                <td>
                  <StatusBadge status={item.status} />
                </td>
                <td>{item.deadline ? new Date(item.deadline).toLocaleDateString("en-US") : "-"}</td>
                <td>
                  {canApprove ? (
                    <div className="flex flex-wrap gap-1">
                      <button className="btn btn-sm btn-primary" onClick={() => onApprove(item)}>Approve</button>
                      <button className="btn btn-sm btn-danger" onClick={() => onReject(item)}>Reject</button>
                      <button className="btn btn-sm btn-ghost" onClick={() => onRequestChanges(item)}>Request changes</button>
                    </div>
                  ) : (
                    <span className="text-xs text-textMuted">Read only for your role</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
