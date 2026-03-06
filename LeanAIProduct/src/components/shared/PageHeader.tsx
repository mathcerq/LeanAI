export const PageHeader = ({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) => (
  <header className="section-card p-5 flex flex-wrap items-start justify-between gap-4">
    <div>
      <h2 className="text-2xl font-semibold">{title}</h2>
      {description && <p className="text-textMuted mt-2 text-sm">{description}</p>}
    </div>
    {actions && <div className="flex items-center gap-2">{actions}</div>}
  </header>
);
