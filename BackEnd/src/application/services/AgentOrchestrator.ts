/**
 * AgentOrchestrator - Central coordination layer for agentic execution.
 * Receives requests, plans tasks, executes pipelines, and manages sessions.
 *
 * Flow: Goal → TaskPlanner → AgentTasks → ExecutionPlanEngine → Results
 */

import { PostgresClient } from "../../infrastructure/database/PostgresClient";
import { AgentSessionManager } from "./AgentSessionManager";
import { TaskPlanner } from "./TaskPlanner";
import { ExecutionPlanEngine } from "./ExecutionPlanEngine";
import { AgentService } from "../../adapters/ai/AgentService";
import type {
  ExecuteAgentCommand,
  AgentExecutionResult,
  AgentSession,
  AgentTask,
} from "../../domain/agent/types";

export class AgentOrchestrator {
  private sessionManager: AgentSessionManager;
  private taskPlanner: TaskPlanner;
  private executionEngine: ExecutionPlanEngine;
  private agentService: AgentService;

  constructor(private readonly db: PostgresClient) {
    this.sessionManager = new AgentSessionManager(db);
    this.taskPlanner = new TaskPlanner(db);
    this.executionEngine = new ExecutionPlanEngine(db);
    this.agentService = new AgentService(db);
  }

  /**
   * Execute an agentic task end-to-end:
   * 1. Create session
   * 2. Plan tasks from goal
   * 3. Execute each task via ExecutionPlanEngine
   * 4. Synthesize results via LLM
   * 5. Close session
   */
  async execute(command: ExecuteAgentCommand): Promise<AgentExecutionResult> {
    const session = await this.sessionManager.createSession(
      command.goal,
      command.userId,
      { ...command.context, epicId: command.epicId },
    );

    try {
      // Step 1: Plan
      const planDefinition = await this.taskPlanner.plan(command.goal, command.context ?? {});

      if (planDefinition.steps.length === 0) {
        // No plan steps - fall back to direct agent chat
        return this.fallbackToChat(session, command.goal);
      }

      // Step 2: Create task record
      const task = await this.sessionManager.createTask(
        session.id,
        "orchestrated_execution",
        { goal: command.goal, plan: planDefinition },
        0,
        `Execute plan for: ${command.goal}`,
      );

      await this.sessionManager.updateTaskStatus(task.id, "running");

      // Step 3: Execute plan
      const { results } = await this.executionEngine.execute(task.id, planDefinition);

      // Step 4: Synthesize results via LLM
      const synthesis = await this.synthesizeResults(command.goal, results);

      // Step 5: Complete task and session
      const output = {
        synthesis: synthesis.message,
        stepResults: results,
        toolsUsed: synthesis.tool_calls_made,
      };

      await this.sessionManager.updateTaskStatus(task.id, "completed", output);
      await this.sessionManager.updateSessionStatus(session.id, "completed", output);

      const tasks = await this.sessionManager.getTasksBySession(session.id);
      return {
        sessionId: session.id,
        status: "completed",
        tasks,
        result: output,
        message: synthesis.message,
      };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Orchestration failed";
      await this.sessionManager.updateSessionStatus(session.id, "failed", undefined, errorMsg);

      const tasks = await this.sessionManager.getTasksBySession(session.id);
      return {
        sessionId: session.id,
        status: "failed",
        tasks,
        message: `Execution failed: ${errorMsg}`,
      };
    }
  }

  /** Get session with all tasks and execution plans */
  async getSessionDetails(sessionId: string): Promise<{
    session: AgentSession;
    tasks: (AgentTask & { executionPlan?: unknown })[];
  } | null> {
    const session = await this.sessionManager.getSession(sessionId);
    if (!session) return null;

    const tasks = await this.sessionManager.getTasksBySession(sessionId);
    const tasksWithPlans = await Promise.all(
      tasks.map(async (task) => {
        const plan = await this.sessionManager.getExecutionPlan(task.id);
        return { ...task, executionPlan: plan ?? undefined };
      }),
    );

    return { session, tasks: tasksWithPlans };
  }

  /** List recent sessions for a user */
  async listSessions(userId?: string, limit = 20): Promise<AgentSession[]> {
    const query = userId
      ? `SELECT * FROM agent_sessions WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2`
      : `SELECT * FROM agent_sessions ORDER BY created_at DESC LIMIT $1`;
    const params = userId ? [userId, limit] : [limit];
    const { rows } = await this.db.query(query, params);
    return rows.map((r) => ({
      id: r.id as string,
      userId: r.user_id as string | undefined,
      goal: r.goal as string,
      context: (r.context as Record<string, unknown>) ?? {},
      status: r.status as AgentSession["status"],
      result: r.result as Record<string, unknown> | undefined,
      errorMessage: r.error_message as string | undefined,
      startedAt: (r.started_at as Date)?.toISOString?.() ?? (r.started_at as string),
      completedAt: r.completed_at ? (r.completed_at as Date)?.toISOString?.() ?? (r.completed_at as string) : undefined,
      createdAt: (r.created_at as Date)?.toISOString?.() ?? (r.created_at as string),
    }));
  }

  /** Fallback: use AgentService for simple conversational goals */
  private async fallbackToChat(
    session: AgentSession,
    goal: string,
  ): Promise<AgentExecutionResult> {
    try {
      const chatResult = await this.agentService.chat(goal);

      const task = await this.sessionManager.createTask(
        session.id,
        "agent_chat_fallback",
        { goal },
        0,
        "Direct agent chat (no plan generated)",
      );

      const output = {
        synthesis: chatResult.message,
        toolsUsed: chatResult.tool_calls_made,
      };

      await this.sessionManager.updateTaskStatus(task.id, "completed", output);
      await this.sessionManager.updateSessionStatus(session.id, "completed", output);

      return {
        sessionId: session.id,
        status: "completed",
        tasks: [{ ...task, status: "completed", outputPayload: output }],
        result: output,
        message: chatResult.message,
      };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Chat fallback failed";
      await this.sessionManager.updateSessionStatus(session.id, "failed", undefined, errorMsg);
      return { sessionId: session.id, status: "failed", tasks: [], message: errorMsg };
    }
  }

  /** Synthesize step results into a coherent response using LLM */
  private async synthesizeResults(
    goal: string,
    results: Record<string, unknown>[],
  ): Promise<{ message: string; tool_calls_made: string[] }> {
    const context = results.map((r, i) => `Step ${i + 1} (${r.tool}): ${JSON.stringify(r.result)}`).join("\n\n");

    const synthesisPrompt = `The user's goal was: "${goal}"

Here are the results from executing the plan:

${context}

Provide a concise, helpful answer to the user's goal based on these results.
Respond in the same language the user used. Be direct and actionable.`;

    try {
      const response = await this.agentService.chat(synthesisPrompt);
      return { message: response.message, tool_calls_made: response.tool_calls_made };
    } catch {
      // If synthesis fails, return raw results summary
      const summary = results
        .filter((r) => !r.error)
        .map((r) => `${r.tool}: ${typeof r.result === "string" ? r.result : JSON.stringify(r.result).slice(0, 200)}`)
        .join("\n");
      return { message: summary || "Execution completed but synthesis failed.", tool_calls_made: [] };
    }
  }
}
