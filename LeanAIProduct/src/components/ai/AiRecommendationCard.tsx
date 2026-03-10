import { AiSpinner } from "@/components/ai/AiQuickActions";

/** Parse text into visual instruction steps */
function parseInstructions(text: string) {
  // Split by common patterns: numbered lists, bullet points, or sentences
  const lines = text
    .split(/(?:\n|(?:\.\s)(?=[A-Z]))/g)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length <= 1) return null; // not list-like, render as paragraph

  const icons = ["🎯", "🔍", "📊", "💡", "⚡", "🧠", "📈", "✅"];
  return lines.map((line, i) => ({
    icon: icons[i % icons.length],
    text: line.replace(/^\d+[\.\)]\s*/, "").replace(/^[-•]\s*/, ""),
  }));
}

export const AiRecommendationCard = ({
  title,
  text,
  stageBadge,
  onExecute,
  executeLabel,
  executing,
}: {
  title: string;
  text: string;
  stageBadge?: string;
  onExecute?: () => void;
  executeLabel?: string;
  executing?: boolean;
}) => {
  const steps = parseInstructions(text);

  return (
    <div className="border border-[var(--lx-gold-border)] rounded-lg p-4 bg-[var(--lx-gold-dim)] relative overflow-hidden">
      <div className="absolute top-0 left-0 w-1 h-full bg-[var(--lx-gold)]" />

      {/* Header */}
      <div className="flex items-center gap-2 mb-2">
        <p className="text-[10px] uppercase tracking-widest text-[var(--lx-gold)] font-semibold">{title}</p>
        {stageBadge && (
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-surface2 text-textMuted border border-border">
            {stageBadge}
          </span>
        )}
      </div>

      {/* Instructions — visual steps or plain text */}
      {steps ? (
        <div className="space-y-1.5 mb-3">
          {steps.map((step, i) => (
            <div key={i} className="flex items-start gap-2">
              <span className="w-5 h-5 rounded-full bg-surface2 flex items-center justify-center text-[10px] shrink-0 mt-0.5">
                {step.icon}
              </span>
              <p className="text-xs text-textMuted leading-relaxed">{step.text}</p>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-textMain leading-relaxed mb-3">{text}</p>
      )}

      {/* Action button — pill style like quick actions */}
      {onExecute && (
        <button
          onClick={onExecute}
          disabled={executing}
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-medium border border-[var(--lx-gold-border)] text-[var(--lx-gold)] hover:bg-[var(--lx-gold)] hover:text-black transition disabled:opacity-40 disabled:pointer-events-none"
        >
          {executing ? (
            <AiSpinner size={18} />
          ) : (
            <span className="w-5 h-5 rounded-full bg-[var(--lx-gold-dim)] flex items-center justify-center text-[10px] font-bold">▶</span>
          )}
          {executing ? "Executando..." : executeLabel ?? "Executar"}
        </button>
      )}
    </div>
  );
};
