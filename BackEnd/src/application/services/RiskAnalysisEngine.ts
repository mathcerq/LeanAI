/**
 * RiskAnalysisEngine - Evaluates risk dimensions for an initiative.
 *
 * Analyzes: technical risk, regulatory risk, market risk,
 * operational risk, financial risk.
 * Uses AI assessment findings + knowledge base + heuristics.
 */

import { PostgresClient } from "../../infrastructure/database/PostgresClient";
import { AgentService } from "../../adapters/ai/AgentService";
import type { BuiltContext } from "./ContextBuilder";
import type { SubAnalysisResult } from "../../domain/decision/types";

export class RiskAnalysisEngine {
  private agentService: AgentService;

  constructor(private readonly db: PostgresClient) {
    this.agentService = new AgentService(db);
  }

  async analyze(ctx: BuiltContext): Promise<SubAnalysisResult> {
    const insights: SubAnalysisResult["insights"] = [];
    const metadata: Record<string, unknown> = {};

    // 1. Heuristic risk factors
    let heuristicScore = 50; // neutral baseline

    // High maturity = lower risk
    if (ctx.epic.maturityScore >= 70) heuristicScore -= 15;
    else if (ctx.epic.maturityScore < 30) heuristicScore += 20;

    // Missing key fields = higher risk
    if (!ctx.epic.marketOpportunity) { heuristicScore += 10; insights.push({ type: "warning", title: "Market opportunity not defined", content: "The epic lacks a market opportunity description, increasing strategic risk.", confidence: 90 }); }
    if (!ctx.epic.customerProblem) { heuristicScore += 10; insights.push({ type: "warning", title: "Customer problem not defined", content: "Without a clear customer problem, solution-market fit risk is elevated.", confidence: 90 }); }
    if (!ctx.epic.strategyAlignment) { heuristicScore += 5; insights.push({ type: "warning", title: "Strategy alignment not stated", content: "No explicit strategy alignment documented.", confidence: 85 }); }

    // Assessment findings
    if (ctx.assessment) {
      const criticalFindings = ctx.assessment.findings.filter((f) => f.severity === "CRITICAL");
      const highFindings = ctx.assessment.findings.filter((f) => f.severity === "HIGH");
      heuristicScore += criticalFindings.length * 15 + highFindings.length * 8;

      for (const f of criticalFindings) {
        insights.push({ type: "risk", title: `Critical: ${f.domain}`, content: f.finding, confidence: 95 });
      }
      for (const f of highFindings) {
        insights.push({ type: "risk", title: `High risk: ${f.domain}`, content: f.finding, confidence: 85 });
      }

      metadata.assessmentScore = ctx.assessment.score;
      metadata.criticalFindings = criticalFindings.length;
      metadata.highFindings = highFindings.length;
    }

    // No artifacts = higher risk
    if (ctx.artifacts.length === 0) {
      heuristicScore += 10;
      insights.push({ type: "warning", title: "No artifacts", content: "No supporting artifacts found. Risk assessment is based on limited data.", confidence: 80 });
    }

    // Has business case artifact = lower risk
    if (ctx.artifacts.some((a) => a.type === "BUSINESS_CASE")) heuristicScore -= 10;
    if (ctx.artifacts.some((a) => a.type === "RISK_ASSESSMENT")) heuristicScore -= 8;

    // Governance approvals reduce risk
    const approved = ctx.governance.approvals.filter((a) => a.status === "APPROVED").length;
    const rejected = ctx.governance.approvals.filter((a) => a.status === "REJECTED").length;
    heuristicScore -= approved * 5;
    heuristicScore += rejected * 15;

    if (rejected > 0) {
      insights.push({ type: "risk", title: "Rejections in governance", content: `${rejected} department(s) rejected this initiative.`, confidence: 95 });
    }

    // Clamp score
    const riskScore = Math.max(0, Math.min(100, heuristicScore));
    metadata.heuristicFactors = { maturity: ctx.epic.maturityScore, artifacts: ctx.artifacts.length, approvals: approved, rejections: rejected };

    // 2. Try LLM-based risk analysis for deeper insights
    try {
      const llmResult = await this.llmRiskAnalysis(ctx);
      if (llmResult) {
        insights.push(...llmResult.insights);
        metadata.llmAnalysis = llmResult.metadata;
        // Blend: 60% heuristic, 40% LLM
        const blendedScore = Math.round(riskScore * 0.6 + llmResult.score * 0.4);
        return { score: blendedScore, confidence: 75, insights, metadata };
      }
    } catch { /* LLM unavailable, use heuristic only */ }

    return { score: riskScore, confidence: 60, insights, metadata };
  }

  private async llmRiskAnalysis(ctx: BuiltContext): Promise<SubAnalysisResult | null> {
    const prompt = `Analyze the risks for this product initiative. Score from 0 (no risk) to 100 (extreme risk).

Epic: ${ctx.epic.title}
Description: ${ctx.epic.description}
Market: ${ctx.epic.marketOpportunity ?? "N/A"}
Customer Problem: ${ctx.epic.customerProblem ?? "N/A"}
Current Score: ${ctx.epic.maturityScore}/100
Stage: ${ctx.epic.stage}
Artifacts: ${ctx.artifacts.map((a) => a.type).join(", ") || "none"}
${ctx.assessment ? `AI Assessment: score=${ctx.assessment.score}, findings=${ctx.assessment.findings.length}` : "No prior assessment"}

Respond ONLY with valid JSON:
{
  "risk_score": <0-100>,
  "insights": [{"type": "risk"|"warning", "title": "...", "content": "...", "confidence": <0-100>}],
  "reasoning": "..."
}`;

    const response = await this.agentService.chat(prompt);
    try {
      const parsed = JSON.parse(response.message);
      return {
        score: parsed.risk_score ?? 50,
        confidence: 70,
        insights: (parsed.insights ?? []).map((i: Record<string, unknown>) => ({
          type: i.type ?? "risk", title: i.title ?? "", content: i.content ?? "", confidence: (i.confidence as number) ?? 70,
        })),
        metadata: { reasoning: parsed.reasoning },
      };
    } catch { return null; }
  }
}
