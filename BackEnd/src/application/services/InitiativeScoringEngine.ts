/**
 * InitiativeScoringEngine - Calculates final composite score from sub-analyses.
 *
 * Weights:
 *   viability  = 30%
 *   risk       = 20% (inverted: lower risk = higher overall)
 *   market     = 25%
 *   technical  = 10% (inverted: lower complexity = higher overall)
 *   confidence = 15%
 *
 * Persists scores and insights to DB.
 */

import { randomUUID } from "node:crypto";
import { PostgresClient } from "../../infrastructure/database/PostgresClient";
import type { InitiativeScores, InitiativeInsight, SubAnalysisResult } from "../../domain/decision/types";

export interface ScoringInput {
  epicId: string;
  risk: SubAnalysisResult;
  market: SubAnalysisResult;
  technical: SubAnalysisResult;
}

export class InitiativeScoringEngine {
  constructor(private readonly db: PostgresClient) {}

  async calculate(input: ScoringInput): Promise<{ scores: InitiativeScores; insights: InitiativeInsight[] }> {
    // Derive viability from market and inverse of risk
    const viabilityScore = Math.round((input.market.score * 0.6 + (100 - input.risk.score) * 0.4));

    // Confidence is average of sub-analysis confidences
    const confidenceScore = Math.round((input.risk.confidence + input.market.confidence + input.technical.confidence) / 3);

    const scoringMetadata = {
      riskMetadata: input.risk.metadata,
      marketMetadata: input.market.metadata,
      technicalMetadata: input.technical.metadata,
    };

    // Persist scores (overall_score is computed column in DB)
    const scoreId = randomUUID();
    await this.db.query(
      `INSERT INTO initiative_scores (id, epic_id, viability_score, risk_score, market_score, technical_complexity, confidence_score, scoring_metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [scoreId, input.epicId, viabilityScore, input.risk.score, input.market.score, input.technical.score, confidenceScore, JSON.stringify(scoringMetadata)],
    );

    // Read back to get computed overall_score
    const { rows: scoreRows } = await this.db.query(`SELECT * FROM initiative_scores WHERE id = $1`, [scoreId]);
    const sr = scoreRows[0];

    const scores: InitiativeScores = {
      id: sr.id,
      epicId: sr.epic_id,
      viabilityScore: parseFloat(sr.viability_score),
      riskScore: parseFloat(sr.risk_score),
      marketScore: parseFloat(sr.market_score),
      technicalComplexity: parseFloat(sr.technical_complexity),
      confidenceScore: parseFloat(sr.confidence_score),
      overallScore: parseFloat(sr.overall_score),
      scoringMetadata: sr.scoring_metadata ?? {},
      calculatedAt: (sr.calculated_at as Date)?.toISOString?.() ?? sr.calculated_at,
    };

    // Collect and persist insights from all sub-analyses
    const allInsights = [
      ...input.risk.insights,
      ...input.market.insights,
      ...input.technical.insights,
    ];

    // Add score-level insights
    if (scores.overallScore >= 70) {
      allInsights.push({ type: "opportunity" as const, title: "Strong initiative", content: `Overall score of ${scores.overallScore.toFixed(1)} indicates a strong initiative with good viability.`, confidence: confidenceScore });
    } else if (scores.overallScore < 40) {
      allInsights.push({ type: "warning" as const, title: "Low overall score", content: `Overall score of ${scores.overallScore.toFixed(1)} suggests significant challenges that need to be addressed.`, confidence: confidenceScore });
    }

    if (input.risk.score >= 70) {
      allInsights.push({ type: "risk" as const, title: "High risk level", content: `Risk score of ${input.risk.score} is elevated. Consider risk mitigation before proceeding.`, confidence: 80 });
    }

    const savedInsights: InitiativeInsight[] = [];
    for (const insight of allInsights) {
      const insightId = randomUUID();
      await this.db.query(
        `INSERT INTO initiative_insights (id, epic_id, insight_type, title, content, confidence, source)
         VALUES ($1, $2, $3, $4, $5, $6, 'ai')`,
        [insightId, input.epicId, insight.type, insight.title, insight.content, insight.confidence],
      );
      savedInsights.push({
        id: insightId,
        epicId: input.epicId,
        insightType: insight.type as InitiativeInsight["insightType"],
        title: insight.title,
        content: insight.content,
        confidence: insight.confidence,
        source: "ai",
        metadata: {},
        createdAt: new Date().toISOString(),
      });
    }

    return { scores, insights: savedInsights };
  }

  /** Get latest scores for an epic */
  async getLatestScores(epicId: string): Promise<InitiativeScores | null> {
    const { rows } = await this.db.query(
      `SELECT * FROM initiative_scores WHERE epic_id = $1 ORDER BY calculated_at DESC LIMIT 1`,
      [epicId],
    );
    if (rows.length === 0) return null;
    return this.mapScores(rows[0]);
  }

  /** Get score history for an epic */
  async getScoreHistory(epicId: string, limit = 10): Promise<InitiativeScores[]> {
    const { rows } = await this.db.query(
      `SELECT * FROM initiative_scores WHERE epic_id = $1 ORDER BY calculated_at DESC LIMIT $2`,
      [epicId, limit],
    );
    return rows.map(this.mapScores);
  }

  private mapScores(r: Record<string, unknown>): InitiativeScores {
    return {
      id: r.id as string,
      epicId: r.epic_id as string,
      viabilityScore: parseFloat(r.viability_score as string),
      riskScore: parseFloat(r.risk_score as string),
      marketScore: parseFloat(r.market_score as string),
      technicalComplexity: parseFloat(r.technical_complexity as string),
      confidenceScore: parseFloat(r.confidence_score as string),
      overallScore: parseFloat(r.overall_score as string),
      scoringMetadata: (r.scoring_metadata as Record<string, unknown>) ?? {},
      calculatedAt: (r.calculated_at as Date)?.toISOString?.() ?? (r.calculated_at as string),
    };
  }
}
