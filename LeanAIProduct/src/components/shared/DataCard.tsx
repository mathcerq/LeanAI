export const DataCard = ({ title, value, subtitle }: { title: string; value: React.ReactNode; subtitle?: string }) => (
  <div className="kpi-card">
    <p className="text-xs text-textMuted uppercase tracking-wide">{title}</p>
    <div className="text-2xl font-semibold mt-2">{value}</div>
    {subtitle && <p className="text-xs text-textMuted mt-1">{subtitle}</p>}
  </div>
);
