import type { AiAssessment } from "@/types/analysis";

export const AiInsightsPanel = ({ assessment }: { assessment?: AiAssessment | null }) => {
  return (
    <section className="section-card p-4">
      <h3 className="text-lg font-semibold mb-3">AI Insights</h3>
      {!assessment ? (
        <p className="text-sm text-textMuted">Run AI analysis to see risk dimensions, benchmark signals, and recommendations.</p>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-textDim">{assessment.summary}</p>
          {assessment.findings.map((finding, index) => (
            <div key={`${finding.domain}-${index}`} className="border border-border rounded-md p-3">
              <p className="text-sm font-semibold">{finding.domain}</p>
              <p className="text-sm text-textDim mt-1">{finding.finding}</p>
              <p className="text-xs text-textMuted mt-2">Severity: {finding.severity}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
