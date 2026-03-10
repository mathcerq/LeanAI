import { useJourneyStages } from "@/features/journey/useJourneyStages";

export const StagePipelineCards = ({ stageDistribution }: { stageDistribution: Record<string, number> }) => {
  const { stageNames, displayNameMap } = useJourneyStages();

  return (
    <section className="section-card p-4">
      <h3 className="text-lg font-semibold mb-3">Initiatives by stage</h3>
      <div className="grid gap-3 md:grid-cols-4 xl:grid-cols-7">
        {stageNames.map((stage) => (
          <div key={stage} className="kpi-card">
            <p className="text-xs text-textMuted">{displayNameMap[stage] ?? stage.replaceAll("_", " ")}</p>
            <p className="text-2xl font-semibold mt-2">{stageDistribution[stage] ?? 0}</p>
          </div>
        ))}
      </div>
    </section>
  );
};
