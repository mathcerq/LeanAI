/**
 * DecisionIntelligenceEngine - Orchestrates initiative analysis.
 *
 * Flow:
 *   1. ContextBuilder assembles rich context
 *   2. Sub-engines run in parallel: Risk, Market, Technical
 *   3. InitiativeScoringEngine calculates composite scores
 *   4. Results persisted and audit trail created
 *
 * Integration:
 *   - Triggered manually via API or automatically via StageAIEngine
 *   - Scores update epic maturity_score
 *   - Insights visible in Epic Workspace
 */

import { randomUUID } from "node:crypto";
import { PostgresClient } from "../../infrastructure/database/PostgresClient";
import { ContextBuilder } from "./ContextBuilder";
import { RiskAnalysisEngine } from "./RiskAnalysisEngine";
import { MarketAnalysisEngine } from "./MarketAnalysisEngine";
import { TechnicalFeasibilityEngine } from "./TechnicalFeasibilityEngine";
import { InitiativeScoringEngine } from "./InitiativeScoringEngine";
import type { AnalysisResult, AnalysisRun, InitiativeInsight, InitiativeScores } from "../../domain/decision/types";

export class DecisionIntelligenceEngine {
  private contextBuilder: ContextBuilder;
  private riskEngine: RiskAnalysisEngine;
  private marketEngine: MarketAnalysisEngine;
  private technicalEngine: TechnicalFeasibilityEngine;
  private scoringEngine: InitiativeScoringEngine;

  constructor(private readonly db: PostgresClient) {
    this.contextBuilder = new ContextBuilder(db);
    this.riskEngine = new RiskAnalysisEngine(db);
    this.marketEngine = new MarketAnalysisEngine(db);
    this.technicalEngine = new TechnicalFeasibilityEngine(db);
    this.scoringEngine = new InitiativeScoringEngine(db);
  }

  /** Run full analysis for an epic */
  async analyze(epicId: string, agentSessionId?: string): Promise<AnalysisResult> {
    const runId = randomUUID();

    // Create analysis run record
    await this.db.query(
      `INSERT INTO initiative_analysis_runs (id, epic_id, agent_session_id, analysis_type, status)
       VALUES ($1, $2, $3, 'full', 'running')`,
      [runId, epicId, agentSessionId ?? null],
    );

    try {
      // 1. Build context
      const ctx = await this.contextBuilder.build(epicId);

      // 2. Run sub-analyses in parallel
      const [riskResult, marketResult, technicalResult] = await Promise.all([
        this.riskEngine.analyze(ctx),
        this.marketEngine.analyze(ctx),
        this.technicalEngine.analyze(ctx),
      ]);

      // 3. Calculate composite scores
      const { scores, insights } = await this.scoringEngine.calculate({
        epicId,
        risk: riskResult,
        market: marketResult,
        technical: technicalResult,
      });

      // 4. Update epic maturity_score with overall score
      await this.db.query(
        `UPDATE epics SET maturity_score = $2 WHERE id = $1`,
        [epicId, scores.overallScore],
      );

      // 5. Complete the analysis run
      await this.db.query(
        `UPDATE initiative_analysis_runs
         SET status = 'completed', scores_id = $2, insights_count = $3, finished_at = now()
         WHERE id = $1`,
        [runId, scores.id, insights.length],
      );

      const run = await this.getAnalysisRun(runId);

      return { scores, insights, run: run! };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Analysis failed";
      await this.db.query(
        `UPDATE initiative_analysis_runs SET status = 'failed', error_message = $2, finished_at = now() WHERE id = $1`,
        [runId, errorMsg],
      );
      throw err;
    }
  }

  /** Get latest scores for an epic */
  async getScores(epicId: string): Promise<InitiativeScores | null> {
    return this.scoringEngine.getLatestScores(epicId);
  }

  /** Get score history for an epic */
  async getScoreHistory(epicId: string): Promise<InitiativeScores[]> {
    return this.scoringEngine.getScoreHistory(epicId);
  }

  /** Get insights for an epic */
  async getInsights(epicId: string, type?: string): Promise<InitiativeInsight[]> {
    const query = type
      ? `SELECT * FROM initiative_insights WHERE epic_id = $1 AND insight_type = $2 ORDER BY created_at DESC`
      : `SELECT * FROM initiative_insights WHERE epic_id = $1 ORDER BY created_at DESC`;
    const params = type ? [epicId, type] : [epicId];
    const { rows } = await this.db.query(query, params);
    return rows.map(this.mapInsight);
  }

  /** Get analysis runs for an epic */
  async getAnalysisRuns(epicId: string): Promise<AnalysisRun[]> {
    const { rows } = await this.db.query(
      `SELECT * FROM initiative_analysis_runs WHERE epic_id = $1 ORDER BY started_at DESC`,
      [epicId],
    );
    return rows.map(this.mapRun);
  }

  private async getAnalysisRun(runId: string): Promise<AnalysisRun | null> {
    const { rows } = await this.db.query(`SELECT * FROM initiative_analysis_runs WHERE id = $1`, [runId]);
    if (rows.length === 0) return null;
    return this.mapRun(rows[0]);
  }

  private mapInsight(r: Record<string, unknown>): InitiativeInsight {
    return {
      id: r.id as string,
      epicId: r.epic_id as string,
      insightType: r.insight_type as InitiativeInsight["insightType"],
      title: r.title as string,
      content: r.content as string,
      confidence: parseFloat(r.confidence as string) || 0,
      source: (r.source as string) ?? "ai",
      metadata: (r.metadata as Record<string, unknown>) ?? {},
      createdAt: (r.created_at as Date)?.toISOString?.() ?? (r.created_at as string),
    };
  }

  private mapRun(r: Record<string, unknown>): AnalysisRun {
    return {
      id: r.id as string,
      epicId: r.epic_id as string,
      agentSessionId: r.agent_session_id as string | undefined,
      analysisType: r.analysis_type as AnalysisRun["analysisType"],
      status: r.status as AnalysisRun["status"],
      scoresId: r.scores_id as string | undefined,
      insightsCount: (r.insights_count as number) ?? 0,
      errorMessage: r.error_message as string | undefined,
      startedAt: (r.started_at as Date)?.toISOString?.() ?? (r.started_at as string),
      finishedAt: r.finished_at ? (r.finished_at as Date)?.toISOString?.() ?? (r.finished_at as string) : undefined,
    };
  }
}
