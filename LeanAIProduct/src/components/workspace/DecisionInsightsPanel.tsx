"use client";

import { useState } from "react";
import type { InitiativeScores, InitiativeInsight, AnalysisRun } from "@/types/analysis";

// ── Score Gauge ──
function ScoreGauge({ label, value, size = "sm", color }: { label: string; value: number; size?: "sm" | "lg"; color?: string }) {
  const radius = size === "lg" ? 40 : 24;
  const stroke = size === "lg" ? 6 : 4;
  const circumference = 2 * Math.PI * radius;
  const progress = (value / 100) * circumference;
  const svgSize = (radius + stroke) * 2;

  const getColor = () => {
    if (color) return color;
    if (value >= 70) return "var(--color-success, #22c55e)";
    if (value >= 40) return "var(--color-warning, #eab308)";
    return "var(--color-danger, #ef4444)";
  };

  return (
    <div className="flex flex-col items-center gap-1">
      <svg width={svgSize} height={svgSize} className="transform -rotate-90">
        <circle cx={radius + stroke} cy={radius + stroke} r={radius} fill="none" stroke="var(--color-border, #333)" strokeWidth={stroke} />
        <circle cx={radius + stroke} cy={radius + stroke} r={radius} fill="none" stroke={getColor()} strokeWidth={stroke} strokeDasharray={circumference} strokeDashoffset={circumference - progress} strokeLinecap="round" className="transition-all duration-700" />
      </svg>
      <span className={`font-bold ${size === "lg" ? "text-2xl" : "text-sm"}`} style={{ color: getColor(), marginTop: size === "lg" ? -radius - 8 : -radius - 2, position: "relative" }}>
        {Math.round(value)}
      </span>
      <span className="text-[10px] text-textMuted uppercase tracking-wider mt-1">{label}</span>
    </div>
  );
}

// ── Score Bar ──
function ScoreBar({ label, value, maxLabel }: { label: string; value: number; maxLabel?: string }) {
  const getColor = () => {
    if (value >= 70) return "bg-green-500";
    if (value >= 40) return "bg-yellow-500";
    return "bg-red-500";
  };
  const getLevelLabel = () => {
    if (value >= 70) return "High";
    if (value >= 40) return "Medium";
    return "Low";
  };

  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-textDim">{label}</span>
        <span className="text-textMuted">{Math.round(value)} {maxLabel ?? getLevelLabel()}</span>
      </div>
      <div className="h-1.5 rounded-full bg-[var(--color-border,#333)]">
        <div className={`h-full rounded-full ${getColor()} transition-all duration-500`} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

// ── Insight Card ──
function InsightCard({ insight }: { insight: InitiativeInsight }) {
  const typeStyles: Record<string, { border: string; bg: string; icon: string }> = {
    risk: { border: "border-red-500/30", bg: "bg-red-500/10", icon: "!" },
    opportunity: { border: "border-green-500/30", bg: "bg-green-500/10", icon: "+" },
    recommendation: { border: "border-blue-500/30", bg: "bg-blue-500/10", icon: "i" },
    warning: { border: "border-yellow-500/30", bg: "bg-yellow-500/10", icon: "!" },
  };

  const style = typeStyles[insight.insightType] ?? typeStyles.recommendation;

  return (
    <div className={`border ${style.border} ${style.bg} rounded-lg p-3`}>
      <div className="flex items-start gap-2">
        <span className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold ${style.bg} border ${style.border} flex-shrink-0 mt-0.5`}>
          {style.icon}
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold capitalize text-textDim">{insight.insightType}</p>
          <p className="text-sm font-medium mt-0.5">{insight.title}</p>
          <p className="text-xs text-textMuted mt-1 line-clamp-3">{insight.content}</p>
          <p className="text-[10px] text-textMuted mt-1.5">Confidence: {Math.round(insight.confidence)}%</p>
        </div>
      </div>
    </div>
  );
}

// ── Analysis History Item ──
function AnalysisRunItem({ run }: { run: AnalysisRun }) {
  const statusColor = run.status === "completed" ? "badge-green" : run.status === "failed" ? "badge-red" : "badge-yellow";
  const time = run.finishedAt ? new Date(run.finishedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "--:--";

  return (
    <div className="flex items-center justify-between text-xs py-1.5 border-b border-border/50 last:border-0">
      <div>
        <span className="text-textDim">{run.analysisType.toUpperCase()}</span>
        <span className="text-textMuted ml-2">{time}</span>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-textMuted">{run.insightsCount} insights</span>
        <span className={`badge ${statusColor} text-[10px]`}>{run.status}</span>
      </div>
    </div>
  );
}

// ── Main Component ──
interface DecisionInsightsPanelProps {
  scores: InitiativeScores | null;
  insights: InitiativeInsight[];
  runs: AnalysisRun[];
  isLoading: boolean;
  isAnalyzing: boolean;
  onRunAnalysis: () => void;
  artifactsCount?: number;
  executionTimeMs?: number;
}

export function DecisionInsightsPanel({
  scores,
  insights,
  runs,
  isLoading,
  isAnalyzing,
  onRunAnalysis,
  artifactsCount = 0,
  executionTimeMs,
}: DecisionInsightsPanelProps) {
  const [expandedSection, setExpandedSection] = useState<string | null>("scores");

  const toggle = (section: string) => setExpandedSection((prev) => (prev === section ? null : section));

  // Loading state
  if (isAnalyzing) {
    return (
      <aside className="section-card p-4 ai-side-panel space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">AI Insights</h3>
          <span className="badge badge-yellow">Analyzing...</span>
        </div>
        <div className="flex flex-col items-center justify-center py-12 space-y-3">
          <div className="w-8 h-8 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-textMuted">Analyzing initiative...</p>
          <p className="text-xs text-textMuted">Running risk, market, and technical analysis</p>
        </div>
      </aside>
    );
  }

  // Empty state
  if (!scores && !isLoading) {
    return (
      <aside className="section-card p-4 ai-side-panel space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">AI Insights</h3>
        </div>
        <div className="flex flex-col items-center justify-center py-10 space-y-3">
          <div className="w-12 h-12 rounded-full bg-[var(--color-border,#333)] flex items-center justify-center text-xl">?</div>
          <p className="text-sm text-textMuted text-center">No AI analysis available for this initiative.</p>
          <button className="btn btn-primary btn-sm" onClick={onRunAnalysis}>Run AI Analysis</button>
        </div>
      </aside>
    );
  }

  if (isLoading || !scores) {
    return (
      <aside className="section-card p-4 ai-side-panel">
        <h3 className="text-lg font-semibold mb-3">AI Insights</h3>
        <div className="animate-pulse space-y-3">
          <div className="h-20 bg-[var(--color-border,#333)] rounded" />
          <div className="h-12 bg-[var(--color-border,#333)] rounded" />
          <div className="h-12 bg-[var(--color-border,#333)] rounded" />
        </div>
      </aside>
    );
  }

  const risks = insights.filter((i) => i.insightType === "risk");
  const opportunities = insights.filter((i) => i.insightType === "opportunity");
  const recommendations = insights.filter((i) => i.insightType === "recommendation");
  const warnings = insights.filter((i) => i.insightType === "warning");
  const latestRun = runs[0];

  return (
    <aside className="section-card p-4 ai-side-panel space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">AI Insights</h3>
        <span className="text-xl font-bold" style={{ color: scores.overallScore >= 70 ? "var(--color-success, #22c55e)" : scores.overallScore >= 40 ? "var(--color-warning, #eab308)" : "var(--color-danger, #ef4444)" }}>
          {scores.overallScore.toFixed(1)}
        </span>
      </div>

      {/* Score Gauges */}
      <button className="w-full text-left" onClick={() => toggle("scores")}>
        <div className="flex items-center justify-between text-xs text-textMuted mb-2">
          <span className="font-semibold uppercase tracking-wide">Strategic Assessment</span>
          <span>{expandedSection === "scores" ? "−" : "+"}</span>
        </div>
      </button>
      {expandedSection === "scores" && (
        <div className="space-y-3 pb-2">
          <div className="flex justify-around">
            <ScoreGauge label="Overall" value={scores.overallScore} size="lg" />
            <div className="flex flex-col justify-center gap-2">
              <ScoreGauge label="Confidence" value={scores.confidenceScore} color="var(--color-info, #3b82f6)" />
            </div>
          </div>
          <div className="space-y-2 mt-2">
            <ScoreBar label="Market Opportunity" value={scores.marketScore} />
            <ScoreBar label="Viability" value={scores.viabilityScore} />
            <ScoreBar label="Technical Complexity" value={scores.technicalComplexity} />
            <ScoreBar label="Operational Risk" value={scores.riskScore} />
          </div>
        </div>
      )}

      <hr className="border-border/50" />

      {/* Insights */}
      {insights.length > 0 && (
        <>
          <button className="w-full text-left" onClick={() => toggle("insights")}>
            <div className="flex items-center justify-between text-xs text-textMuted">
              <span className="font-semibold uppercase tracking-wide">Insights ({insights.length})</span>
              <span>{expandedSection === "insights" ? "−" : "+"}</span>
            </div>
          </button>
          {expandedSection === "insights" && (
            <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
              {opportunities.map((i) => <InsightCard key={i.id} insight={i} />)}
              {risks.map((i) => <InsightCard key={i.id} insight={i} />)}
              {warnings.map((i) => <InsightCard key={i.id} insight={i} />)}
              {recommendations.map((i) => <InsightCard key={i.id} insight={i} />)}
            </div>
          )}
          <hr className="border-border/50" />
        </>
      )}

      {/* Recommendations */}
      {recommendations.length > 0 && (
        <>
          <button className="w-full text-left" onClick={() => toggle("recommendations")}>
            <div className="flex items-center justify-between text-xs text-textMuted">
              <span className="font-semibold uppercase tracking-wide">Recommendations</span>
              <span>{expandedSection === "recommendations" ? "−" : "+"}</span>
            </div>
          </button>
          {expandedSection === "recommendations" && (
            <ul className="space-y-1.5 text-xs text-textDim pl-3">
              {recommendations.map((r) => (
                <li key={r.id} className="list-disc">{r.content}</li>
              ))}
              {warnings.map((w) => (
                <li key={w.id} className="list-disc text-yellow-400/80">{w.content}</li>
              ))}
            </ul>
          )}
          <hr className="border-border/50" />
        </>
      )}

      {/* Analysis Metrics */}
      <button className="w-full text-left" onClick={() => toggle("metrics")}>
        <div className="flex items-center justify-between text-xs text-textMuted">
          <span className="font-semibold uppercase tracking-wide">Analysis Details</span>
          <span>{expandedSection === "metrics" ? "−" : "+"}</span>
        </div>
      </button>
      {expandedSection === "metrics" && (
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg bg-[var(--color-surface,#1a1a1a)] p-2">
            <p className="text-sm font-bold">{artifactsCount}</p>
            <p className="text-[10px] text-textMuted">Artifacts</p>
          </div>
          <div className="rounded-lg bg-[var(--color-surface,#1a1a1a)] p-2">
            <p className="text-sm font-bold">{insights.length}</p>
            <p className="text-[10px] text-textMuted">Insights</p>
          </div>
          <div className="rounded-lg bg-[var(--color-surface,#1a1a1a)] p-2">
            <p className="text-sm font-bold">{executionTimeMs ? `${(executionTimeMs / 1000).toFixed(1)}s` : "--"}</p>
            <p className="text-[10px] text-textMuted">Duration</p>
          </div>
        </div>
      )}

      {/* History */}
      {runs.length > 0 && (
        <>
          <hr className="border-border/50" />
          <button className="w-full text-left" onClick={() => toggle("history")}>
            <div className="flex items-center justify-between text-xs text-textMuted">
              <span className="font-semibold uppercase tracking-wide">History ({runs.length})</span>
              <span>{expandedSection === "history" ? "−" : "+"}</span>
            </div>
          </button>
          {expandedSection === "history" && (
            <div className="max-h-[120px] overflow-y-auto">
              {runs.slice(0, 5).map((run) => <AnalysisRunItem key={run.id} run={run} />)}
            </div>
          )}
        </>
      )}

      {/* Actions */}
      <div className="pt-1">
        <button className="btn btn-primary w-full" disabled={isAnalyzing} onClick={onRunAnalysis}>
          {isAnalyzing ? "Analyzing..." : "Run AI Analysis"}
        </button>
      </div>
    </aside>
  );
}
