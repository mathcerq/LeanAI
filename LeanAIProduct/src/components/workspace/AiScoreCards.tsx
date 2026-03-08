import type { ScoreCard } from "@/types/analysis";

function getScoreColor(value: number, label: string): string {
  // For risk-related scores, high = bad
  const isInverse = label.toLowerCase().includes("risk") || label.toLowerCase().includes("complexity");
  if (isInverse) {
    if (value >= 70) return "text-red-400";
    if (value >= 40) return "text-yellow-400";
    return "text-green-400";
  }
  if (value >= 70) return "text-green-400";
  if (value >= 40) return "text-yellow-400";
  return "text-red-400";
}

function getTrendIcon(trend?: string): string {
  if (trend === "up") return "\u2191";
  if (trend === "down") return "\u2193";
  return "\u2022";
}

export const AiScoreCards = ({ cards }: { cards: ScoreCard[] }) => {
  const cols = cards.length <= 3 ? "md:grid-cols-3" : cards.length === 4 ? "md:grid-cols-4" : "md:grid-cols-5";
  return (
    <section className="section-card p-4">
      <div className={`grid grid-cols-2 ${cols} gap-3`}>
        {cards.map((card) => (
          <div key={card.label} className="kpi-card">
            <p className="text-xs text-textMuted uppercase tracking-wide">{card.label}</p>
            <p className={`text-3xl font-semibold mt-2 ${getScoreColor(card.value, card.label)}`}>
              {Math.round(card.value)}
              <span className="text-xs ml-1 opacity-60">{getTrendIcon(card.trend)}</span>
            </p>
          </div>
        ))}
      </div>
    </section>
  );
};
