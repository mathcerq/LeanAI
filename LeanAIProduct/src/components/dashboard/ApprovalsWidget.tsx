import { StatusBadge } from "@/components/shared/StatusBadge";
import type { ApprovalItem } from "@/types/approval";

export const ApprovalsWidget = ({ items }: { items: ApprovalItem[] }) => {
  return (
    <section className="section-card p-4">
      <h3 className="text-lg font-semibold mb-3">Pending approvals</h3>
      <div className="overflow-x-auto border border-border rounded-lg">
        <table className="preview-table">
          <thead>
            <tr>
              <th>Initiative</th>
              <th>Department</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={3}>No pending approvals.</td>
              </tr>
            ) : (
              items.slice(0, 6).map((item) => (
                <tr key={item.id}>
                  <td>{item.initiativeName}</td>
                  <td>{item.department}</td>
                  <td>
                    <StatusBadge status={item.status} />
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
