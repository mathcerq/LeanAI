import type { ScoreCard } from "@/types/analysis";

export const AiScoreCards = ({ cards }: { cards: ScoreCard[] }) => {
  return (
    <section className="section-card p-4">
      <h3 className="text-lg font-semibold mb-3">AI Score Cards</h3>
      <div className="grid md:grid-cols-3 gap-3">
        {cards.map((card) => (
          <div key={card.label} className="kpi-card">
            <p className="text-xs text-textMuted uppercase tracking-wide">{card.label}</p>
            <p className="text-3xl font-semibold mt-2">{Math.round(card.value)}</p>
            <p className="text-xs text-textMuted mt-1">Trend: {card.trend ?? "flat"}</p>
          </div>
        ))}
      </div>
    </section>
  );
};
