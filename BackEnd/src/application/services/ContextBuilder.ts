/**
 * ContextBuilder - Assembles rich context for AI execution.
 *
 * Collects: epic data, artifacts, AI assessments, knowledge,
 * execution history, metrics, and governance state.
 *
 * Used by StageAIEngine and DecisionIntelligenceEngine
 * before passing to AgentOrchestrator.
 */

import { PostgresClient } from "../../infrastructure/database/PostgresClient";
import { IndexingService } from "./IndexingService";

export interface EpicContext {
  id: string;
  title: string;
  description: string;
  marketOpportunity?: string;
  customerProblem?: string;
  strategyAlignment?: string;
  stage: string;
  maturityScore: number;
  createdAt: string;
}

export interface ArtifactContext {
  id: string;
  type: string;
  content: Record<string, unknown>;
  generatedByAi: boolean;
  createdAt: string;
}

export interface AssessmentContext {
  id: string;
  score: number;
  summary: string;
  recommendations: unknown[];
  findings: { domain: string; finding: string; severity: string }[];
}

export interface KnowledgeContext {
  chunkText: string;
  documentTitle: string;
  score: number;
}

export interface ExecutionHistoryContext {
  id: string;
  stageCode: string;
  triggerEvent: string;
  status: string;
  capabilitiesRun: string[];
  skillsRun: string[];
  durationMs?: number;
  createdAt: string;
}

export interface GovernanceContext {
  approvals: { department: string; status: string; comments?: string }[];
  gatePolicy?: {
    minMaturityScore?: number;
    requiredDepartments: string[];
    requireAssessment: boolean;
    requireBusinessCase: boolean;
  };
}

export interface MetricsContext {
  totalEpics: number;
  totalInitiatives: number;
  averageMaturityScore: number;
  stageDistribution: Record<string, number>;
}

export interface BuiltContext {
  epic: EpicContext;
  artifacts: ArtifactContext[];
  assessment?: AssessmentContext;
  knowledge: KnowledgeContext[];
  executionHistory: ExecutionHistoryContext[];
  governance: GovernanceContext;
  metrics: MetricsContext;
}

export class ContextBuilder {
  private indexingService: IndexingService;

  constructor(private readonly db: PostgresClient) {
    this.indexingService = new IndexingService(db);
  }

  /** Build full context for an epic */
  async build(epicId: string, options: { knowledgeQuery?: string; knowledgeTopK?: number } = {}): Promise<BuiltContext> {
    const [epic, artifacts, assessment, knowledge, history, governance, metrics] = await Promise.all([
      this.getEpicContext(epicId),
      this.getArtifacts(epicId),
      this.getLatestAssessment(epicId),
      this.getRelevantKnowledge(epicId, options.knowledgeQuery, options.knowledgeTopK),
      this.getExecutionHistory(epicId),
      this.getGovernanceState(epicId),
      this.getMetrics(),
    ]);

    if (!epic) throw new Error(`Epic ${epicId} not found`);

    return { epic, artifacts, assessment: assessment ?? undefined, knowledge, executionHistory: history, governance, metrics };
  }

  /** Serialize context into a prompt-friendly string */
  toPromptString(ctx: BuiltContext): string {
    const sections: string[] = [];

    sections.push(`## Epic: ${ctx.epic.title}
- Stage: ${ctx.epic.stage}
- Maturity Score: ${ctx.epic.maturityScore}/100
- Description: ${ctx.epic.description}
- Market Opportunity: ${ctx.epic.marketOpportunity ?? "N/A"}
- Customer Problem: ${ctx.epic.customerProblem ?? "N/A"}
- Strategy Alignment: ${ctx.epic.strategyAlignment ?? "N/A"}`);

    if (ctx.artifacts.length > 0) {
      sections.push(`## Artifacts (${ctx.artifacts.length})
${ctx.artifacts.map((a) => `- [${a.type}] ${a.generatedByAi ? "(AI-generated)" : ""} ${JSON.stringify(a.content).slice(0, 300)}`).join("\n")}`);
    }

    if (ctx.assessment) {
      sections.push(`## Latest AI Assessment
- Score: ${ctx.assessment.score}/100
- Summary: ${ctx.assessment.summary}
- Findings: ${ctx.assessment.findings.map((f) => `[${f.severity}] ${f.domain}: ${f.finding}`).join("; ")}`);
    }

    if (ctx.knowledge.length > 0) {
      sections.push(`## Relevant Knowledge
${ctx.knowledge.map((k) => `- [${k.documentTitle}] (relevance: ${(k.score * 100).toFixed(0)}%) ${k.chunkText.slice(0, 200)}`).join("\n")}`);
    }

    if (ctx.executionHistory.length > 0) {
      sections.push(`## Execution History (${ctx.executionHistory.length} runs)
${ctx.executionHistory.slice(0, 5).map((h) => `- ${h.stageCode} [${h.status}] caps=${h.capabilitiesRun.join(",")} skills=${h.skillsRun.join(",")}`).join("\n")}`);
    }

    sections.push(`## Governance
- Approvals: ${ctx.governance.approvals.length > 0 ? ctx.governance.approvals.map((a) => `${a.department}=${a.status}`).join(", ") : "None"}
- Gate Policy: min score=${ctx.governance.gatePolicy?.minMaturityScore ?? "N/A"}, req departments=${Array.isArray(ctx.governance.gatePolicy?.requiredDepartments) ? ctx.governance.gatePolicy.requiredDepartments.join(",") : ctx.governance.gatePolicy?.requiredDepartments ?? "none"}`);

    sections.push(`## Platform Metrics
- Total epics: ${ctx.metrics.totalEpics}, Initiatives: ${ctx.metrics.totalInitiatives}
- Avg maturity: ${ctx.metrics.averageMaturityScore.toFixed(1)}
- Stage distribution: ${Object.entries(ctx.metrics.stageDistribution).map(([k, v]) => `${k}=${v}`).join(", ")}`);

    return sections.join("\n\n");
  }

  private async getEpicContext(epicId: string): Promise<EpicContext | null> {
    const { rows } = await this.db.query(
      `SELECT id, title, description, market_opportunity, customer_problem, strategy_alignment, stage, maturity_score, created_at
       FROM epics WHERE id = $1`,
      [epicId],
    );
    if (rows.length === 0) return null;
    const r = rows[0];
    return {
      id: r.id, title: r.title, description: r.description,
      marketOpportunity: r.market_opportunity, customerProblem: r.customer_problem,
      strategyAlignment: r.strategy_alignment, stage: r.stage,
      maturityScore: parseFloat(r.maturity_score) || 0,
      createdAt: (r.created_at as Date)?.toISOString?.() ?? r.created_at,
    };
  }

  private async getArtifacts(epicId: string): Promise<ArtifactContext[]> {
    const { rows } = await this.db.query(
      `SELECT id, type, content, generated_by_ai, created_at FROM artifacts WHERE epic_id = $1 ORDER BY created_at DESC`,
      [epicId],
    );
    return rows.map((r) => ({
      id: r.id, type: r.type, content: r.content ?? {},
      generatedByAi: r.generated_by_ai ?? false,
      createdAt: (r.created_at as Date)?.toISOString?.() ?? r.created_at,
    }));
  }

  private async getLatestAssessment(epicId: string): Promise<AssessmentContext | null> {
    const { rows: assessments } = await this.db.query(
      `SELECT id, score, summary, recommendations FROM ai_assessments WHERE epic_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [epicId],
    );
    if (assessments.length === 0) return null;

    const a = assessments[0];
    const { rows: findings } = await this.db.query(
      `SELECT domain, finding, severity FROM ai_findings WHERE assessment_id = $1`,
      [a.id],
    );

    return {
      id: a.id, score: parseFloat(a.score) || 0,
      summary: a.summary ?? "",
      recommendations: (a.recommendations as unknown[]) ?? [],
      findings: findings.map((f) => ({ domain: f.domain, finding: f.finding, severity: f.severity })),
    };
  }

  private async getRelevantKnowledge(epicId: string, query?: string, topK = 5): Promise<KnowledgeContext[]> {
    // Build search query from epic if not provided
    if (!query) {
      const { rows } = await this.db.query(`SELECT title, description FROM epics WHERE id = $1`, [epicId]);
      if (rows.length === 0) return [];
      query = `${rows[0].title} ${rows[0].description}`;
    }

    try {
      const results = await this.indexingService.search(query, undefined, topK);
      return results.map((r) => ({
        chunkText: r.chunk_text,
        documentTitle: r.document_title,
        score: r.score,
      }));
    } catch {
      return []; // Knowledge search unavailable
    }
  }

  private async getExecutionHistory(epicId: string): Promise<ExecutionHistoryContext[]> {
    const { rows } = await this.db.query(
      `SELECT id, stage_code, trigger_event, status, capabilities_run, skills_run, duration_ms, created_at
       FROM stage_ai_executions WHERE epic_id = $1 ORDER BY created_at DESC LIMIT 10`,
      [epicId],
    );
    return rows.map((r) => ({
      id: r.id, stageCode: r.stage_code, triggerEvent: r.trigger_event, status: r.status,
      capabilitiesRun: r.capabilities_run ?? [], skillsRun: r.skills_run ?? [],
      durationMs: r.duration_ms,
      createdAt: (r.created_at as Date)?.toISOString?.() ?? r.created_at,
    }));
  }

  private async getGovernanceState(epicId: string): Promise<GovernanceContext> {
    const { rows: approvals } = await this.db.query(
      `SELECT department, status, comments FROM approvals WHERE epic_id = $1`,
      [epicId],
    );

    const { rows: epicRows } = await this.db.query(`SELECT stage FROM epics WHERE id = $1`, [epicId]);
    let gatePolicy: GovernanceContext["gatePolicy"];

    if (epicRows.length > 0) {
      const { rows: policies } = await this.db.query(
        `SELECT min_maturity_score, required_approval_departments, require_assessment, require_business_case_artifacts
         FROM gate_policies WHERE stage = $1`,
        [epicRows[0].stage],
      );
      if (policies.length > 0) {
        const p = policies[0];
        gatePolicy = {
          minMaturityScore: p.min_maturity_score ? parseFloat(p.min_maturity_score) : undefined,
          requiredDepartments: p.required_approval_departments ?? [],
          requireAssessment: p.require_assessment ?? false,
          requireBusinessCase: p.require_business_case_artifacts ?? false,
        };
      }
    }

    return {
      approvals: approvals.map((a) => ({ department: a.department, status: a.status, comments: a.comments })),
      gatePolicy,
    };
  }

  private async getMetrics(): Promise<MetricsContext> {
    const [epicCount, initCount, avgScore, stageDist] = await Promise.all([
      this.db.query(`SELECT count(*) AS c FROM epics`),
      this.db.query(`SELECT count(*) AS c FROM initiatives`),
      this.db.query(`SELECT COALESCE(avg(maturity_score), 0) AS avg FROM epics`),
      this.db.query(`SELECT stage, count(*) AS c FROM epics GROUP BY stage`),
    ]);

    const distribution: Record<string, number> = {};
    for (const r of stageDist.rows) {
      distribution[r.stage] = parseInt(r.c, 10);
    }

    return {
      totalEpics: parseInt(epicCount.rows[0]?.c, 10) || 0,
      totalInitiatives: parseInt(initCount.rows[0]?.c, 10) || 0,
      averageMaturityScore: parseFloat(avgScore.rows[0]?.avg) || 0,
      stageDistribution: distribution,
    };
  }
}
