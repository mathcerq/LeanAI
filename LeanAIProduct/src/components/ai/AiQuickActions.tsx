export const AiQuickActions = ({ actions, onRun }: { actions: string[]; onRun: (action: string) => void }) => {
  return (
    <div className="space-y-2">
      {actions.map((action) => (
        <button key={action} className="btn btn-ghost w-full justify-between" onClick={() => onRun(action)}>
          <span>{action}</span>
          <span>→</span>
        </button>
      ))}
    </div>
  );
};
