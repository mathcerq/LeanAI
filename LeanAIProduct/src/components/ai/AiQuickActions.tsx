export const AiSpinner = ({ size = 16 }: { size?: number }) => (
  <svg className="animate-spin" width={size} height={size} viewBox="0 0 24 24" fill="none">
    <circle className="opacity-20" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
    <path className="opacity-80" d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

export const AiQuickActions = ({
  actions,
  onRun,
  disabled,
  runningAction,
}: {
  actions: string[];
  onRun: (action: string) => void;
  disabled?: boolean;
  runningAction?: string | null;
}) => {
  return (
    <div className="flex flex-wrap gap-2">
      {actions.map((action) => {
        const isRunning = runningAction === action;
        return (
          <button
            key={action}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border border-[var(--lx-gold-border)] text-[var(--lx-gold)] hover:bg-[var(--lx-gold-dim)] transition disabled:opacity-40 disabled:pointer-events-none"
            onClick={() => onRun(action)}
            disabled={disabled || !!runningAction}
          >
            {isRunning ? (
              <AiSpinner />
            ) : (
              <span className="w-5 h-5 rounded-full bg-[var(--lx-gold-dim)] flex items-center justify-center text-[10px] font-bold">
                {action[0]?.toUpperCase() ?? "?"}
              </span>
            )}
            {isRunning ? "Gerando..." : action}
          </button>
        );
      })}
    </div>
  );
};
