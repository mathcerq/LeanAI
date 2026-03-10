import Link from "next/link";
import { PriorityBadge } from "@/components/shared/PriorityBadge";
import { ScoreBadge } from "@/components/shared/ScoreBadge";
import type { Epic } from "@/types/epic";

const columns = ["IDEA", "STRUCTURE", "AI_ANALYSIS", "BUSINESS_CASE", "GOVERNANCE", "DECISION", "INITIATIVE_BOARD"] as const;

export const InitiativesKanban = ({ data }: { data: Epic[] }) => {
  return (
    <section className="section-card p-4 overflow-x-auto">
      <div className="grid grid-cols-7 gap-3 min-w-[1100px]">
        {columns.map((column) => {
          const items = data.filter((epic) => epic.stage === column);
          return (
            <div key={column} className="rounded-lg border border-border bg-surface p-3">
              <h4 className="text-sm font-semibold mb-3">{column.replaceAll("_", " ")}</h4>
              <div className="space-y-2">
                {items.length === 0 ? (
                  <div className="text-xs text-textMuted">No items</div>
                ) : (
                  items.map((epic) => (
                    <Link key={epic.id} href={`/epics/${epic.id}`} className="block border border-border rounded-md p-3 hover:border-[var(--lx-gold-border)]">
                      <p className="text-sm font-medium line-clamp-2">{epic.title}</p>
                      <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                        <ScoreBadge score={epic.maturityScore} />
                        <PriorityBadge priority={epic.priority} />
                      </div>
                      {epic.owner && <p className="text-xs text-textMuted mt-1.5">{epic.owner}</p>}
                    </Link>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
