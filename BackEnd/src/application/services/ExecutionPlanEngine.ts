/**
 * ExecutionPlanEngine - Executes pipelines of capabilities and skills.
 * Runs plan steps sequentially or in parallel, logs results,
 * and integrates with ToolRegistry for actual tool execution.
 */

import { PostgresClient } from "../../infrastructure/database/PostgresClient";
import { ToolRegistry, type ToolCall } from "../../adapters/ai/ToolRegistry";
import { AgentSessionManager } from "./AgentSessionManager";
import type { ExecutionPlan, PlanDefinition, PlanStep, ExecutionStep, RetryPolicy } from "../../domain/agent/types";

export class ExecutionPlanEngine {
  private toolRegistry: ToolRegistry;
  private sessionManager: AgentSessionManager;

  constructor(private readonly db: PostgresClient) {
    this.toolRegistry = new ToolRegistry(db);
    this.sessionManager = new AgentSessionManager(db);
  }

  /**
   * Execute a plan definition and return collected results.
   * Creates execution plan record, runs steps, logs everything.
   */
  async execute(
    taskId: string,
    planDefinition: PlanDefinition,
  ): Promise<{ plan: ExecutionPlan; results: Record<string, unknown>[] }> {
    // Identify capabilities and skills used
    const capabilitiesUsed = planDefinition.steps
      .filter((s) => s.tool.startsWith("capability_"))
      .map((s) => s.tool);
    const skillsUsed = planDefinition.steps
      .filter((s) => s.tool.startsWith("skill_"))
      .map((s) => s.tool);

    // Persist the plan
    const plan = await this.sessionManager.createExecutionPlan(
      taskId,
      planDefinition,
      capabilitiesUsed,
      skillsUsed,
    );

    await this.sessionManager.updatePlanStatus(plan.id, "executing");

    const results: Record<string, unknown>[] = [];

    try {
      if (planDefinition.strategy === "parallel") {
        const parallelResults = await Promise.allSettled(
          planDefinition.steps.map((step, i) =>
            this.executeStep(plan.id, step.tool, step.args, i, step.retryPolicy, step.fallbackSkill),
          ),
        );
        for (const [i, r] of parallelResults.entries()) {
          if (r.status === "fulfilled") {
            results.push(r.value);
          } else {
            results.push({ error: r.reason instanceof Error ? r.reason.message : "Step failed" });
          }
        }
      } else {
        // Sequential execution
        for (let i = 0; i < planDefinition.steps.length; i++) {
          const step = planDefinition.steps[i];
          const result = await this.executeStep(plan.id, step.tool, step.args, i, step.retryPolicy, step.fallbackSkill);
          results.push(result);
          // Continue to next step even on error (graceful degradation)
        }
      }

      await this.sessionManager.updatePlanStatus(plan.id, "completed");
    } catch (err) {
      await this.sessionManager.updatePlanStatus(plan.id, "failed");
      throw err;
    }

    const updatedPlan = await this.sessionManager.getExecutionPlan(taskId);
    return { plan: updatedPlan ?? plan, results };
  }

  /** Execute a single step with retry, timeout, and fallback support */
  private async executeStep(
    planId: string,
    toolName: string,
    args: Record<string, unknown>,
    stepIndex: number,
    retryPolicy?: RetryPolicy,
    fallbackSkill?: string,
  ): Promise<Record<string, unknown>> {
    const maxRetries = retryPolicy?.maxRetries ?? 0;
    const timeoutMs = retryPolicy?.timeoutMs;
    let lastError: string | undefined;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const start = Date.now();

      if (attempt > 0) {
        await this.logStep(planId, stepIndex, toolName, "retrying", undefined, lastError, 0, args, attempt, maxRetries, timeoutMs, fallbackSkill);
      }

      try {
        const result = await this.executeToolWithTimeout(toolName, args, stepIndex, timeoutMs);
        const durationMs = Date.now() - start;

        let parsed: unknown;
        try { parsed = JSON.parse(result.content); } catch { parsed = result.content; }

        const hasError = typeof parsed === "object" && parsed !== null && "error" in (parsed as Record<string, unknown>);

        if (hasError && attempt < maxRetries) {
          lastError = String((parsed as Record<string, unknown>).error);
          continue; // retry
        }

        await this.logStep(
          planId, stepIndex, toolName,
          hasError ? "error" : "success",
          parsed,
          hasError ? String((parsed as Record<string, unknown>).error) : undefined,
          durationMs, args, attempt, maxRetries, timeoutMs, fallbackSkill,
        );

        return { tool: toolName, stepIndex, result: parsed, durationMs, retryCount: attempt };
      } catch (err) {
        lastError = err instanceof Error ? err.message : "Step execution failed";
        if (attempt < maxRetries) continue; // retry
      }
    }

    // All retries exhausted — try fallback
    if (fallbackSkill) {
      const fbStart = Date.now();
      try {
        const fbResult = await this.executeToolWithTimeout(fallbackSkill, args, stepIndex, timeoutMs);
        const durationMs = Date.now() - fbStart;
        let parsed: unknown;
        try { parsed = JSON.parse(fbResult.content); } catch { parsed = fbResult.content; }

        await this.logStep(planId, stepIndex, fallbackSkill, "success", parsed, undefined, durationMs, args, 0, 0, timeoutMs);
        return { tool: fallbackSkill, stepIndex, result: parsed, durationMs, fallbackOf: toolName };
      } catch (fbErr) {
        const fbError = fbErr instanceof Error ? fbErr.message : "Fallback failed";
        await this.logStep(planId, stepIndex, fallbackSkill, "error", undefined, fbError, Date.now() - fbStart, args);
      }
    }

    // Complete failure
    await this.logStep(planId, stepIndex, toolName, "error", undefined, lastError, 0, args, maxRetries, maxRetries, timeoutMs, fallbackSkill);
    return { tool: toolName, stepIndex, error: lastError, retryCount: maxRetries };
  }

  /** Execute a tool call with optional timeout */
  private async executeToolWithTimeout(
    toolName: string,
    args: Record<string, unknown>,
    stepIndex: number,
    timeoutMs?: number,
  ): Promise<{ content: string }> {
    const toolCall: ToolCall = {
      id: `step-${stepIndex}-${Date.now()}`,
      type: "function",
      function: { name: toolName, arguments: JSON.stringify(args) },
    };

    if (!timeoutMs) {
      return this.toolRegistry.executeTool(toolCall);
    }

    return Promise.race([
      this.toolRegistry.executeTool(toolCall),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error(`Timeout after ${timeoutMs}ms`)), timeoutMs),
      ),
    ]);
  }

  private async logStep(
    planId: string,
    step: number,
    tool: string,
    status: "success" | "error" | "retrying",
    result?: unknown,
    error?: string,
    durationMs: number = 0,
    inputPayload: Record<string, unknown> = {},
    retryCount: number = 0,
    maxRetries: number = 0,
    timeoutMs?: number,
    fallbackSkill?: string,
  ): Promise<void> {
    await this.db.query(
      `INSERT INTO execution_steps (plan_id, step_index, skill_name, status, input_payload, output_payload, error_message, duration_ms, retry_count, max_retries, timeout_ms, fallback_skill)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [
        planId, step, tool, status,
        JSON.stringify(inputPayload),
        result != null ? JSON.stringify(result) : null,
        error ?? null, durationMs,
        retryCount, maxRetries, timeoutMs ?? null, fallbackSkill ?? null,
      ],
    );
  }

  /** Get structured execution steps for a plan */
  async getSteps(planId: string): Promise<ExecutionStep[]> {
    const { rows } = await this.db.query(
      `SELECT * FROM execution_steps WHERE plan_id = $1 ORDER BY step_index`,
      [planId],
    );
    return rows.map((r) => ({
      id: r.id as string,
      planId: r.plan_id as string,
      stepIndex: r.step_index as number,
      skillName: r.skill_name as string,
      status: r.status as ExecutionStep["status"],
      inputPayload: (r.input_payload as Record<string, unknown>) ?? {},
      outputPayload: r.output_payload as Record<string, unknown> | undefined,
      errorMessage: r.error_message as string | undefined,
      durationMs: r.duration_ms as number,
      retryCount: (r.retry_count as number) ?? 0,
      maxRetries: (r.max_retries as number) ?? 0,
      timeoutMs: r.timeout_ms as number | undefined,
      fallbackSkill: r.fallback_skill as string | undefined,
      createdAt: (r.created_at as Date)?.toISOString?.() ?? (r.created_at as string),
    }));
  }
}
