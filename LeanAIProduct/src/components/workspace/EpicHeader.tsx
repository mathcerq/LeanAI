import { HowItWorksButton } from "@/components/shared/HowItWorksModal";
import { ScoreBadge } from "@/components/shared/ScoreBadge";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { Epic } from "@/types/epic";

export const EpicHeader = ({ epic }: { epic: Epic }) => {
  return (
    <section className="section-card p-4">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <p className="text-sm text-textMuted">Epic workspace</p>
          <h2 className="text-2xl font-semibold mt-1">{epic.title}</h2>
          <p className="text-sm text-textMuted mt-1">ID: {epic.id}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <StatusBadge status={epic.stage.replaceAll("_", " ")} />
          <ScoreBadge score={epic.maturityScore} />
          <span className="status-chip">Owner: {epic.owner ?? "Unassigned"}</span>
          <span className="status-chip">Department: {epic.department ?? "Product"}</span>
          <HowItWorksButton pageKey="epic-workspace" />
        </div>
      </div>
    </section>
  );
};
