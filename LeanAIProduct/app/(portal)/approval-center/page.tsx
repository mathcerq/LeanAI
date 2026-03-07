"use client";

import { ApprovalQueueTable } from "@/components/approvals/ApprovalQueueTable";
import { RoleGuard } from "@/components/layout/RoleGuard";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import { PageHeader } from "@/components/shared/PageHeader";
import { useApprovalCenter } from "@/features/approvals/useApprovalCenter";

export default function ApprovalCenterPage() {
  const { epicsQuery, items } = useApprovalCenter();

  return (
    <RoleGuard path="/approval-center">
      <div className="portal-grid">
        <PageHeader title="Approval Center" description="Single place to review pending approvals and take action." howItWorksKey="approval-center" />
        {epicsQuery.isLoading && <LoadingState message="Loading approval queue..." />}
        {epicsQuery.isError && <ErrorState message={(epicsQuery.error as Error).message} />}
        {epicsQuery.data && (
          <ApprovalQueueTable
            items={items}
            onApprove={() => {}}
            onReject={() => {}}
            onRequestChanges={() => {}}
          />
        )}
      </div>
    </RoleGuard>
  );
}
