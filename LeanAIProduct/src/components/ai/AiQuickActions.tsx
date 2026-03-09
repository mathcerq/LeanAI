export const AiQuickActions = ({ actions, onRun, disabled }: { actions: string[]; onRun: (action: string) => void; disabled?: boolean }) => {
  return (
    <div className="flex flex-wrap gap-2">
      {actions.map((action) => (
        <button
          key={action}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border border-[var(--lx-gold-border)] text-[var(--lx-gold)] hover:bg-[var(--lx-gold-dim)] transition disabled:opacity-40 disabled:pointer-events-none"
          onClick={() => onRun(action)}
          disabled={disabled}
        >
          <span className="w-5 h-5 rounded-full bg-[var(--lx-gold-dim)] flex items-center justify-center text-[10px] font-bold">
            {action[0]?.toUpperCase() ?? "?"}
          </span>
          {action}
        </button>
      ))}
    </div>
  );
};
