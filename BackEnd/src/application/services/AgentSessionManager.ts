/**
 * AgentSessionManager - Manages lifecycle of agent sessions.
 * Creates, updates, and queries sessions and their tasks.
 */

import { randomUUID } from "node:crypto";
import { PostgresClient } from "../../infrastructure/database/PostgresClient";
import type {
  AgentSession,
  AgentTask,
  ExecutionPlan,
  SessionStatus,
  TaskStatus,
  PlanStatus,
  PlanDefinition,
} from "../../domain/agent/types";

export class AgentSessionManager {
  constructor(private readonly db: PostgresClient) {}

  async createSession(goal: string, userId?: string, context: Record<string, unknown> = {}): Promise<AgentSession> {
    const id = randomUUID();
    const now = new Date().toISOString();
    await this.db.query(
      `INSERT INTO agent_sessions (id, user_id, goal, context, status, started_at, created_at)
       VALUES ($1, $2, $3, $4, 'running', $5, $5)`,
      [id, userId ?? null, goal, JSON.stringify(context), now],
    );
    return { id, userId, goal, context, status: "running", startedAt: now, createdAt: now };
  }

  async updateSessionStatus(
    sessionId: string,
    status: SessionStatus,
    result?: Record<string, unknown>,
    errorMessage?: string,
  ): Promise<void> {
    const completedAt = status === "running" ? null : new Date().toISOString();
    await this.db.query(
      `UPDATE agent_sessions SET status = $2, result = $3, error_message = $4, completed_at = $5 WHERE id = $1`,
      [sessionId, status, result ? JSON.stringify(result) : null, errorMessage ?? null, completedAt],
    );
  }

  async getSession(sessionId: string): Promise<AgentSession | null> {
    const { rows } = await this.db.query(`SELECT * FROM agent_sessions WHERE id = $1`, [sessionId]);
    if (rows.length === 0) return null;
    return this.mapSession(rows[0]);
  }

  async createTask(
    sessionId: string,
    taskType: string,
    inputPayload: Record<string, unknown>,
    stepOrder: number,
    description?: string,
    dependsOn: string[] = [],
  ): Promise<AgentTask> {
    const id = randomUUID();
    const now = new Date().toISOString();
    await this.db.query(
      `INSERT INTO agent_tasks (id, session_id, task_type, description, input_payload, status, depends_on, step_order, created_at)
       VALUES ($1, $2, $3, $4, $5, 'pending', $6, $7, $8)`,
      [id, sessionId, taskType, description ?? null, JSON.stringify(inputPayload), dependsOn, stepOrder, now],
    );
    return { id, sessionId, taskType, description, inputPayload, status: "pending", dependsOn, stepOrder, createdAt: now };
  }

  async updateTaskStatus(
    taskId: string,
    status: TaskStatus,
    outputPayload?: Record<string, unknown>,
    errorMessage?: string,
  ): Promise<void> {
    const now = new Date().toISOString();
    const startedAt = status === "running" ? now : undefined;
    const completedAt = status === "completed" || status === "failed" ? now : undefined;

    if (startedAt) {
      await this.db.query(
        `UPDATE agent_tasks SET status = $2, started_at = COALESCE(started_at, $3) WHERE id = $1`,
        [taskId, status, startedAt],
      );
    }
    if (completedAt || outputPayload || errorMessage) {
      await this.db.query(
        `UPDATE agent_tasks SET status = $2, output_payload = COALESCE($3, output_payload), error_message = COALESCE($4, error_message), completed_at = COALESCE($5, completed_at) WHERE id = $1`,
        [taskId, status, outputPayload ? JSON.stringify(outputPayload) : null, errorMessage ?? null, completedAt ?? null],
      );
    }
  }

  async getTasksBySession(sessionId: string): Promise<AgentTask[]> {
    const { rows } = await this.db.query(
      `SELECT * FROM agent_tasks WHERE session_id = $1 ORDER BY step_order`,
      [sessionId],
    );
    return rows.map(this.mapTask);
  }

  async createExecutionPlan(
    taskId: string,
    planDefinition: PlanDefinition,
    capabilitiesUsed: string[] = [],
    skillsUsed: string[] = [],
  ): Promise<ExecutionPlan> {
    const id = randomUUID();
    const now = new Date().toISOString();
    await this.db.query(
      `INSERT INTO execution_plans (id, task_id, plan_definition, capabilities_used, skills_used, status, created_at)
       VALUES ($1, $2, $3, $4, $5, 'pending', $6)`,
      [id, taskId, JSON.stringify(planDefinition), capabilitiesUsed, skillsUsed, now],
    );
    return { id, taskId, planDefinition, capabilitiesUsed, skillsUsed, status: "pending", executionLog: [], createdAt: now };
  }

  async updatePlanStatus(planId: string, status: PlanStatus): Promise<void> {
    const now = new Date().toISOString();
    const field = status === "executing" ? "started_at" : status !== "pending" ? "completed_at" : null;
    if (field) {
      await this.db.query(`UPDATE execution_plans SET status = $2, ${field} = $3 WHERE id = $1`, [planId, status, now]);
    } else {
      await this.db.query(`UPDATE execution_plans SET status = $2 WHERE id = $1`, [planId, status]);
    }
  }

  async appendExecutionLog(planId: string, entry: Record<string, unknown>): Promise<void> {
    await this.db.query(
      `UPDATE execution_plans SET execution_log = execution_log || $2::jsonb WHERE id = $1`,
      [planId, JSON.stringify(entry)],
    );
  }

  async getExecutionPlan(taskId: string): Promise<ExecutionPlan | null> {
    const { rows } = await this.db.query(`SELECT * FROM execution_plans WHERE task_id = $1`, [taskId]);
    if (rows.length === 0) return null;
    return this.mapPlan(rows[0]);
  }

  private mapSession(row: Record<string, unknown>): AgentSession {
    return {
      id: row.id as string,
      userId: row.user_id as string | undefined,
      goal: row.goal as string,
      context: (row.context as Record<string, unknown>) ?? {},
      status: row.status as SessionStatus,
      result: row.result as Record<string, unknown> | undefined,
      errorMessage: row.error_message as string | undefined,
      startedAt: (row.started_at as Date)?.toISOString?.() ?? (row.started_at as string),
      completedAt: row.completed_at ? (row.completed_at as Date)?.toISOString?.() ?? (row.completed_at as string) : undefined,
      createdAt: (row.created_at as Date)?.toISOString?.() ?? (row.created_at as string),
    };
  }

  private mapTask(row: Record<string, unknown>): AgentTask {
    return {
      id: row.id as string,
      sessionId: row.session_id as string,
      taskType: row.task_type as string,
      description: row.description as string | undefined,
      inputPayload: (row.input_payload as Record<string, unknown>) ?? {},
      outputPayload: row.output_payload as Record<string, unknown> | undefined,
      status: row.status as TaskStatus,
      dependsOn: (row.depends_on as string[]) ?? [],
      stepOrder: row.step_order as number,
      errorMessage: row.error_message as string | undefined,
      startedAt: row.started_at ? (row.started_at as Date)?.toISOString?.() ?? (row.started_at as string) : undefined,
      completedAt: row.completed_at ? (row.completed_at as Date)?.toISOString?.() ?? (row.completed_at as string) : undefined,
      createdAt: (row.created_at as Date)?.toISOString?.() ?? (row.created_at as string),
    };
  }

  private mapPlan(row: Record<string, unknown>): ExecutionPlan {
    return {
      id: row.id as string,
      taskId: row.task_id as string,
      planDefinition: row.plan_definition as PlanDefinition,
      capabilitiesUsed: (row.capabilities_used as string[]) ?? [],
      skillsUsed: (row.skills_used as string[]) ?? [],
      status: row.status as PlanStatus,
      executionLog: (row.execution_log as Record<string, unknown>[]) ?? [],
      startedAt: row.started_at ? (row.started_at as Date)?.toISOString?.() ?? (row.started_at as string) : undefined,
      completedAt: row.completed_at ? (row.completed_at as Date)?.toISOString?.() ?? (row.completed_at as string) : undefined,
      createdAt: (row.created_at as Date)?.toISOString?.() ?? (row.created_at as string),
    };
  }
}
