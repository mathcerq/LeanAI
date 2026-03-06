import { toPercent } from "@/lib/utils/format";

export const ScoreBadge = ({ score }: { score?: number }) => {
  if (score === undefined || score === null) return <span className="badge badge-gray">No score</span>;
  const klass = score >= 75 ? "badge badge-green" : score >= 50 ? "badge badge-yellow" : "badge badge-red";
  return <span className={klass}>{toPercent(score)}</span>;
};
