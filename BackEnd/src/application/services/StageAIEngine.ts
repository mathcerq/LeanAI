/**
 * StageAIEngine - Triggers AI capabilities/skills automatically when an initiative changes stage.
 *
 * Integration points:
 * - StageSkillRouter: resolves which capabilities/skills to run
 * - AgentOrchestrator: executes the resolved pipeline
 * - WorkerEngine: registered as job handler for async execution
 * - Audit: all executions logged to stage_ai_executions table
 */

import { randomUUID } from "node:crypto";
import { PostgresClient } from "../../infrastructure/database/PostgresClient";
import { StageSkillRouter } from "./StageSkillRouter";
import { AgentOrchestrator } from "./AgentOrchestrator";
import { ContextBuilder } from "./ContextBuilder";
import { IndexingService, type SearchResult } from "./IndexingService";

export type TriggerEvent = "initiative.stage.changed" | "artifact.uploaded" | "artifact.updated";

export interface StageAITrigger {
  epicId: string;
  stageCode: string;
  triggerEvent: TriggerEvent;
  userId?: string;
  context?: Record<string, unknown>;
}

export interface StageAIExecutionRecord {
  id: string;
  epicId: string;
  stageCode: string;
  triggerEvent: string;
  sessionId?: string;
  capabilitiesRun: string[];
  skillsRun: string[];
  status: string;
  result?: Record<string, unknown>;
  errorMessage?: string;
  durationMs?: number;
  createdAt: string;
  completedAt?: string;
}

export class StageAIEngine {
  private router: StageSkillRouter;
  private orchestrator: AgentOrchestrator;
  private contextBuilder: ContextBuilder;

  private indexing: IndexingService;

  constructor(private readonly db: PostgresClient) {
    this.router = new StageSkillRouter(db);
    this.orchestrator = new AgentOrchestrator(db);
    this.contextBuilder = new ContextBuilder(db);
    this.indexing = new IndexingService(db);
  }

  /**
   * Main entry point: trigger AI execution for a stage change.
   * 1. Resolve capabilities/skills for the stage
   * 2. Build execution goal from resolved items
   * 3. Execute via AgentOrchestrator
   * 4. Audit the execution
   */
  async trigger(trigger: StageAITrigger): Promise<StageAIExecutionRecord> {
    const execId = randomUUID();
    const startTime = Date.now();

    // Create audit record
    await this.db.query(
      `INSERT INTO stage_ai_executions (id, epic_id, stage_code, trigger_event, status, created_at)
       VALUES ($1, $2, $3, $4, 'running', now())`,
      [execId, trigger.epicId, trigger.stageCode, trigger.triggerEvent],
    );

    try {
      // Resolve what to execute
      const resolution = await this.router.resolve(trigger.stageCode, "automatic");

      if (resolution.capabilities.length === 0 && resolution.skills.length === 0) {
        // No AI configured for this stage
        return this.completeExecution(execId, "completed", [], [], Date.now() - startTime, {
          message: `No automatic AI configured for stage ${trigger.stageCode}`,
        });
      }

      // Build rich context via ContextBuilder
      let builtContext;
      try {
        builtContext = await this.contextBuilder.build(trigger.epicId);
      } catch {
        return this.completeExecution(execId, "failed", [], [], Date.now() - startTime, undefined, "Epic not found");
      }

      // Build the goal from resolved capabilities and skills
      const capNames = resolution.capabilities.map((c) => c.capabilityName);
      const skillNames = resolution.skills.map((s) => `${s.skillName} (${s.skillType})`);
      const toolList = [...capNames, ...skillNames].join(", ");

      const contextPrompt = this.contextBuilder.toPromptString(builtContext);

      // Knowledge Base search: query KB using stage's configured kb_query
      let kbContext = "";
      try {
        const { rows: stageRows } = await this.db.query(
          `SELECT kb_query FROM journey_stages WHERE name = $1 LIMIT 1`,
          [trigger.stageCode],
        );
        const kbQuery = stageRows[0]?.kb_query as string | undefined;
        if (kbQuery && kbQuery.trim()) {
          const searchQuery = `${kbQuery} ${builtContext.epic.title}`;
          const kbResults = await this.indexing.search(searchQuery, undefined, 5);
          if (kbResults.length > 0) {
            const kbSnippets = kbResults
              .map((r: SearchResult, i: number) => `[KB ${i + 1}] (${r.document_title}, score: ${r.score.toFixed(2)})\n${r.chunk_text}`)
              .join("\n\n");
            kbContext = `\n\nRelevant Knowledge Base context for stage ${trigger.stageCode}:\n${kbSnippets}`;
          }
        }
      } catch {
        // KB search is best-effort; continue without it
      }

      const goal = `Execute stage-specific AI for epic "${builtContext.epic.title}" entering stage ${trigger.stageCode}.
Triggered by: ${trigger.triggerEvent}.
Run these capabilities/skills: ${toolList}.

${contextPrompt}${kbContext}`;

      // Execute via orchestrator
      const result = await this.orchestrator.execute({
        goal,
        context: {
          epicId: trigger.epicId,
          stageCode: trigger.stageCode,
          triggerEvent: trigger.triggerEvent,
          resolvedCapabilities: capNames,
          resolvedSkills: skillNames,
          builtContext,
          ...trigger.context,
        },
        userId: trigger.userId,
        epicId: trigger.epicId,
      });

      const durationMs = Date.now() - startTime;

      // Update audit record
      await this.db.query(
        `UPDATE stage_ai_executions
         SET session_id = $2, capabilities_run = $3, skills_run = $4, status = $5,
             result = $6, duration_ms = $7, completed_at = now()
         WHERE id = $1`,
        [
          execId,
          result.sessionId,
          capNames,
          skillNames.map((s) => s.split(" (")[0]),
          result.status === "completed" ? "completed" : "failed",
          JSON.stringify(result.result ?? {}),
          durationMs,
        ],
      );

      return {
        id: execId,
        epicId: trigger.epicId,
        stageCode: trigger.stageCode,
        triggerEvent: trigger.triggerEvent,
        sessionId: result.sessionId,
        capabilitiesRun: capNames,
        skillsRun: skillNames.map((s) => s.split(" (")[0]),
        status: result.status === "completed" ? "completed" : "failed",
        result: result.result,
        durationMs,
        createdAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
      };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Stage AI execution failed";
      return this.completeExecution(execId, "failed", [], [], Date.now() - startTime, undefined, errorMsg);
    }
  }

  /** Get execution history for an epic */
  async getExecutionHistory(epicId: string): Promise<StageAIExecutionRecord[]> {
    const { rows } = await this.db.query(
      `SELECT * FROM stage_ai_executions WHERE epic_id = $1 ORDER BY created_at DESC`,
      [epicId],
    );
    return rows.map(this.mapRecord);
  }

  /** Get execution history for a stage */
  async getExecutionsByStage(stageCode: string, limit = 50): Promise<StageAIExecutionRecord[]> {
    const { rows } = await this.db.query(
      `SELECT * FROM stage_ai_executions WHERE stage_code = $1 ORDER BY created_at DESC LIMIT $2`,
      [stageCode, limit],
    );
    return rows.map(this.mapRecord);
  }

  private async completeExecution(
    execId: string,
    status: string,
    capabilities: string[],
    skills: string[],
    durationMs: number,
    result?: Record<string, unknown>,
    errorMessage?: string,
  ): Promise<StageAIExecutionRecord> {
    await this.db.query(
      `UPDATE stage_ai_executions
       SET capabilities_run = $2, skills_run = $3, status = $4, result = $5,
           error_message = $6, duration_ms = $7, completed_at = now()
       WHERE id = $1`,
      [execId, capabilities, skills, status, result ? JSON.stringify(result) : null, errorMessage ?? null, durationMs],
    );

    return {
      id: execId,
      epicId: "",
      stageCode: "",
      triggerEvent: "",
      capabilitiesRun: capabilities,
      skillsRun: skills,
      status,
      result,
      errorMessage,
      durationMs,
      createdAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
    };
  }

  private mapRecord(row: Record<string, unknown>): StageAIExecutionRecord {
    return {
      id: row.id as string,
      epicId: row.epic_id as string,
      stageCode: row.stage_code as string,
      triggerEvent: row.trigger_event as string,
      sessionId: row.session_id as string | undefined,
      capabilitiesRun: (row.capabilities_run as string[]) ?? [],
      skillsRun: (row.skills_run as string[]) ?? [],
      status: row.status as string,
      result: row.result as Record<string, unknown> | undefined,
      errorMessage: row.error_message as string | undefined,
      durationMs: row.duration_ms as number | undefined,
      createdAt: (row.created_at as Date)?.toISOString?.() ?? (row.created_at as string),
      completedAt: row.completed_at ? (row.completed_at as Date)?.toISOString?.() ?? (row.completed_at as string) : undefined,
    };
  }
}
