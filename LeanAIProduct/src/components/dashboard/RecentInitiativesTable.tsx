import Link from "next/link";
import { ScoreBadge } from "@/components/shared/ScoreBadge";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { Epic } from "@/types/epic";

export const RecentInitiativesTable = ({ epics }: { epics: Epic[] }) => {
  return (
    <section className="section-card p-4">
      <h3 className="text-lg font-semibold mb-3">Recent initiatives</h3>
      <div className="overflow-x-auto border border-border rounded-lg">
        <table className="preview-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Name</th>
              <th>Stage</th>
              <th>AI Score</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {epics.length === 0 ? (
              <tr>
                <td colSpan={5}>No initiatives yet.</td>
              </tr>
            ) : (
              epics.slice(0, 8).map((epic) => (
                <tr key={epic.id}>
                  <td className="font-mono text-xs">{epic.id.slice(0, 8)}</td>
                  <td>
                    <Link href={`/epics/${epic.id}`} className="hover:text-[var(--lx-gold)]">
                      {epic.title}
                    </Link>
                  </td>
                  <td>{epic.stage.replaceAll("_", " ")}</td>
                  <td>
                    <ScoreBadge score={epic.maturityScore} />
                  </td>
                  <td>
                    <StatusBadge status={epic.stage === "INITIATIVE_BOARD" ? "APPROVED" : "IN PROGRESS"} />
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
