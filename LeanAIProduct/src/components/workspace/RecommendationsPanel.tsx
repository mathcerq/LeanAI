export const RecommendationsPanel = ({ items }: { items: string[] }) => (
  <section className="section-card p-4">
    <h3 className="text-lg font-semibold mb-3">Recommendations</h3>
    {items.length === 0 ? (
      <p className="text-sm text-textMuted">No recommendations yet.</p>
    ) : (
      <ul className="space-y-2 text-sm">
        {items.map((item) => (
          <li key={item} className="border border-border rounded-md px-3 py-2">
            {item}
          </li>
        ))}
      </ul>
    )}
  </section>
);
