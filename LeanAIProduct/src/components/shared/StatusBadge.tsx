export const StatusBadge = ({ status }: { status: string }) => {
  const normalized = status.toUpperCase();
  const klass =
    normalized === "APPROVED" || normalized === "ACTIVE"
      ? "badge badge-green"
      : normalized === "REJECTED" || normalized === "ERROR" || normalized === "DENIED"
      ? "badge badge-red"
      : normalized === "PENDING" || normalized === "REWORK"
      ? "badge badge-yellow"
      : "badge badge-blue";

  return <span className={klass}>{status}</span>;
};
