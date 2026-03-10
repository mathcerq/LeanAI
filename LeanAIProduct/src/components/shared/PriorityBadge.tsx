const PRIORITY_STYLES: Record<string, string> = {
  CRITICAL: "badge badge-red",
  HIGH: "badge badge-yellow",
  MEDIUM: "badge badge-blue",
  LOW: "badge badge-gray",
};

const PRIORITY_LABELS: Record<string, string> = {
  CRITICAL: "Critical",
  HIGH: "High",
  MEDIUM: "Medium",
  LOW: "Low",
};

export const PriorityBadge = ({ priority }: { priority?: string }) => {
  const p = priority ?? "MEDIUM";
  return <span className={PRIORITY_STYLES[p] ?? "badge badge-gray"}>{PRIORITY_LABELS[p] ?? p}</span>;
};
