export const SectionHeader = ({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) => (
  <div className="flex items-start justify-between gap-4 mb-4">
    <div>
      <h3 className="text-lg font-semibold">{title}</h3>
      {description && <p className="text-sm text-textMuted mt-1">{description}</p>}
    </div>
    {action}
  </div>
);
