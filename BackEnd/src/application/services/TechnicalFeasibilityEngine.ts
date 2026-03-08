/**
 * TechnicalFeasibilityEngine - Evaluates technical complexity of an initiative.
 *
 * Analyzes: implementation complexity, integration needs,
 * technology maturity, team readiness, infrastructure requirements.
 */

import { PostgresClient } from "../../infrastructure/database/PostgresClient";
import { AgentService } from "../../adapters/ai/AgentService";
import type { BuiltContext } from "./ContextBuilder";
import type { SubAnalysisResult } from "../../domain/decision/types";

export class TechnicalFeasibilityEngine {
  private agentService: AgentService;

  constructor(private readonly db: PostgresClient) {
    this.agentService = new AgentService(db);
  }

  async analyze(ctx: BuiltContext): Promise<SubAnalysisResult> {
    const insights: SubAnalysisResult["insights"] = [];
    const metadata: Record<string, unknown> = {};

    // 1. Heuristic complexity scoring
    let heuristicScore = 50; // neutral complexity

    // Description length as proxy for scope
    const descLength = (ctx.epic.description ?? "").length;
    if (descLength > 1000) { heuristicScore += 10; insights.push({ type: "warning", title: "Large scope", content: "The initiative description suggests broad scope which may increase complexity.", confidence: 60 }); }
    else if (descLength < 100) { heuristicScore -= 10; }

    // Technical keywords in description
    const techKeywords = ["api", "integra", "microserv", "migra", "legacy", "real-time", "real time", "iot", "blockchain", "machine learning", "ml", "ia", "ai", "cloud", "kubernetes", "5g", "edge"];
    const descLower = `${ctx.epic.description} ${ctx.epic.title}`.toLowerCase();
    const matchedKeywords = techKeywords.filter((k) => descLower.includes(k));
    heuristicScore += matchedKeywords.length * 5;
    metadata.technicalKeywords = matchedKeywords;

    if (matchedKeywords.length >= 3) {
      insights.push({ type: "warning", title: "High-tech initiative", content: `Multiple technical domains detected: ${matchedKeywords.join(", ")}. Integration complexity likely.`, confidence: 70 });
    }

    // Assessment technical findings
    if (ctx.assessment) {
      const techFindings = ctx.assessment.findings.filter((f) => f.domain === "RISK" || f.domain === "REGULATORY");
      for (const f of techFindings) {
        if (f.severity === "CRITICAL") heuristicScore += 15;
        else if (f.severity === "HIGH") heuristicScore += 8;
        insights.push({ type: "risk", title: `Tech risk: ${f.finding.slice(0, 80)}`, content: f.finding, confidence: 80 });
      }
    }

    // Financial model artifact = well-planned = lower complexity risk
    if (ctx.artifacts.some((a) => a.type === "FINANCIAL_MODEL")) heuristicScore -= 5;

    // Early stage = higher uncertainty
    const earlyStages = ["IDEA", "STRUCTURE"];
    if (earlyStages.includes(ctx.epic.stage)) {
      heuristicScore += 10;
      insights.push({ type: "warning", title: "Early-stage initiative", content: "Technical feasibility assessment has higher uncertainty at this stage.", confidence: 85 });
    }

    const complexityScore = Math.max(0, Math.min(100, heuristicScore));
    metadata.heuristicFactors = { descLength, matchedKeywords: matchedKeywords.length, stage: ctx.epic.stage };

    // 2. LLM-based analysis
    try {
      const llmResult = await this.llmTechAnalysis(ctx);
      if (llmResult) {
        insights.push(...llmResult.insights);
        metadata.llmAnalysis = llmResult.metadata;
        const blendedScore = Math.round(complexityScore * 0.5 + llmResult.score * 0.5);
        return { score: blendedScore, confidence: 70, insights, metadata };
      }
    } catch { /* LLM unavailable */ }

    return { score: complexityScore, confidence: 50, insights, metadata };
  }

  private async llmTechAnalysis(ctx: BuiltContext): Promise<SubAnalysisResult | null> {
    const prompt = `Evaluate the technical complexity of this product initiative. Score from 0 (trivial) to 100 (extremely complex).

Epic: ${ctx.epic.title}
Description: ${ctx.epic.description}
Stage: ${ctx.epic.stage}
Artifacts: ${ctx.artifacts.map((a) => a.type).join(", ") || "none"}

Respond ONLY with valid JSON:
{
  "complexity_score": <0-100>,
  "insights": [{"type": "risk"|"recommendation"|"warning", "title": "...", "content": "...", "confidence": <0-100>}],
  "reasoning": "..."
}`;

    const response = await this.agentService.chat(prompt);
    try {
      const parsed = JSON.parse(response.message);
      return {
        score: parsed.complexity_score ?? 50,
        confidence: 65,
        insights: (parsed.insights ?? []).map((i: Record<string, unknown>) => ({
          type: i.type ?? "recommendation", title: i.title ?? "", content: i.content ?? "", confidence: (i.confidence as number) ?? 65,
        })),
        metadata: { reasoning: parsed.reasoning },
      };
    } catch { return null; }
  }
}
