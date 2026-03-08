/**
 * MarketAnalysisEngine - Evaluates market opportunity for an initiative.
 *
 * Analyzes: market size, competitive landscape, customer demand,
 * strategy alignment, and timing.
 */

import { PostgresClient } from "../../infrastructure/database/PostgresClient";
import { AgentService } from "../../adapters/ai/AgentService";
import type { BuiltContext } from "./ContextBuilder";
import type { SubAnalysisResult } from "../../domain/decision/types";

export class MarketAnalysisEngine {
  private agentService: AgentService;

  constructor(private readonly db: PostgresClient) {
    this.agentService = new AgentService(db);
  }

  async analyze(ctx: BuiltContext): Promise<SubAnalysisResult> {
    const insights: SubAnalysisResult["insights"] = [];
    const metadata: Record<string, unknown> = {};

    // 1. Heuristic market scoring
    let heuristicScore = 40; // conservative baseline

    // Market opportunity described
    if (ctx.epic.marketOpportunity) {
      heuristicScore += 20;
      // Check for quantitative indicators
      const hasNumbers = /\d+/.test(ctx.epic.marketOpportunity);
      const hasCurrency = /[R$€£]|\bUSD\b|\bBRL\b/i.test(ctx.epic.marketOpportunity);
      if (hasNumbers) heuristicScore += 10;
      if (hasCurrency) heuristicScore += 5;

      if (hasNumbers && hasCurrency) {
        insights.push({ type: "opportunity", title: "Quantified market opportunity", content: "Market opportunity includes quantitative data and financial projections.", confidence: 80 });
      }
    } else {
      insights.push({ type: "warning", title: "No market opportunity defined", content: "Cannot assess market potential without market opportunity data.", confidence: 95 });
    }

    // Customer problem defined
    if (ctx.epic.customerProblem) {
      heuristicScore += 15;
      insights.push({ type: "opportunity", title: "Clear customer problem", content: "A defined customer problem increases market viability.", confidence: 75 });
    }

    // Strategy alignment
    if (ctx.epic.strategyAlignment) {
      heuristicScore += 10;
    }

    // Market analysis artifact exists
    if (ctx.artifacts.some((a) => a.type === "MARKET_ANALYSIS")) {
      heuristicScore += 10;
      insights.push({ type: "opportunity", title: "Market analysis artifact exists", content: "A formal market analysis document has been created.", confidence: 85 });
    }

    // Knowledge base relevance
    if (ctx.knowledge.length > 0) {
      const avgRelevance = ctx.knowledge.reduce((sum, k) => sum + k.score, 0) / ctx.knowledge.length;
      if (avgRelevance > 0.7) heuristicScore += 5;
      metadata.knowledgeRelevance = avgRelevance;
      metadata.knowledgeDocuments = ctx.knowledge.length;
    }

    // Assessment market findings
    if (ctx.assessment) {
      const marketFindings = ctx.assessment.findings.filter((f) => f.domain === "MARKET");
      metadata.marketFindings = marketFindings.length;
      for (const f of marketFindings) {
        insights.push({ type: f.severity === "CRITICAL" || f.severity === "HIGH" ? "risk" : "recommendation", title: `Market: ${f.finding.slice(0, 80)}`, content: f.finding, confidence: 80 });
      }
    }

    const marketScore = Math.max(0, Math.min(100, heuristicScore));
    metadata.heuristicFactors = {
      hasMarketOpportunity: !!ctx.epic.marketOpportunity,
      hasCustomerProblem: !!ctx.epic.customerProblem,
      hasStrategyAlignment: !!ctx.epic.strategyAlignment,
      hasMarketAnalysisArtifact: ctx.artifacts.some((a) => a.type === "MARKET_ANALYSIS"),
    };

    // 2. LLM-based market analysis
    try {
      const llmResult = await this.llmMarketAnalysis(ctx);
      if (llmResult) {
        insights.push(...llmResult.insights);
        metadata.llmAnalysis = llmResult.metadata;
        const blendedScore = Math.round(marketScore * 0.5 + llmResult.score * 0.5);
        return { score: blendedScore, confidence: 70, insights, metadata };
      }
    } catch { /* LLM unavailable */ }

    return { score: marketScore, confidence: 55, insights, metadata };
  }

  private async llmMarketAnalysis(ctx: BuiltContext): Promise<SubAnalysisResult | null> {
    const prompt = `Evaluate the market opportunity for this product initiative. Score from 0 (no opportunity) to 100 (exceptional opportunity).

Epic: ${ctx.epic.title}
Description: ${ctx.epic.description}
Market Opportunity: ${ctx.epic.marketOpportunity ?? "Not defined"}
Customer Problem: ${ctx.epic.customerProblem ?? "Not defined"}
Strategy Alignment: ${ctx.epic.strategyAlignment ?? "Not defined"}
${ctx.knowledge.length > 0 ? `Relevant knowledge:\n${ctx.knowledge.slice(0, 3).map((k) => `- ${k.documentTitle}: ${k.chunkText.slice(0, 150)}`).join("\n")}` : ""}

Respond ONLY with valid JSON:
{
  "market_score": <0-100>,
  "insights": [{"type": "opportunity"|"recommendation"|"risk", "title": "...", "content": "...", "confidence": <0-100>}],
  "reasoning": "..."
}`;

    const response = await this.agentService.chat(prompt);
    try {
      const parsed = JSON.parse(response.message);
      return {
        score: parsed.market_score ?? 50,
        confidence: 65,
        insights: (parsed.insights ?? []).map((i: Record<string, unknown>) => ({
          type: i.type ?? "opportunity", title: i.title ?? "", content: i.content ?? "", confidence: (i.confidence as number) ?? 65,
        })),
        metadata: { reasoning: parsed.reasoning },
      };
    } catch { return null; }
  }
}
