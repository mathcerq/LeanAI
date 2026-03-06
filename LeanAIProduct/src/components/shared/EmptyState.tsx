export const EmptyState = ({ title, message }: { title: string; message: string }) => (
  <div className="section-card p-10 text-center">
    <h3 className="text-xl font-semibold">{title}</h3>
    <p className="text-sm text-textMuted mt-2">{message}</p>
  </div>
);
