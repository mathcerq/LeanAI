import { mockActivityTimeline } from "@/lib/api/mock-adapters";

export const ActivityTimeline = () => {
  return (
    <section className="section-card p-4">
      <h3 className="text-lg font-semibold mb-3">Activity timeline</h3>
      <ol className="space-y-3">
        {mockActivityTimeline.map((item) => (
          <li key={item.id} className="border border-border rounded-md p-3">
            <p className="text-sm font-semibold">{item.action}</p>
            <p className="text-xs text-textMuted mt-1">
              {item.actor} • {new Date(item.time).toLocaleString("en-US")}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
};
