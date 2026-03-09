/**
 * WorkerEngine - PostgreSQL-based background job processor.
 *
 * Runs periodic cycles:
 *   1. Poll worker_jobs for PENDING/RETRY jobs
 *   2. Execute job handlers
 *   3. Run scheduled tasks (auto-transitions, session expiry, etc.)
 *
 * No Redis/RabbitMQ needed — uses PostgreSQL FOR UPDATE SKIP LOCKED for safe concurrency.
 */

import { randomUUID } from "node:crypto";
import { PostgresClient } from "../database/PostgresClient";
import { IndexingService } from "../../application/services/IndexingService";

export interface WorkerJob {
  id: string;
  type: string;
  payload: Record<string, unknown>;
  status: string;
  priority: number;
  attempts: number;
  max_attempts: number;
  error_message: string | null;
  scheduled_at: string;
}

type JobHandler = (job: WorkerJob) => Promise<void>;

export class WorkerEngine {
  private running = false;
  private pollIntervalMs: number;
  private scheduledIntervalMs: number;
  private handlers: Map<string, JobHandler> = new Map();
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private scheduledTimer: ReturnType<typeof setInterval> | null = null;
  private indexing: IndexingService;
  private startedAt: Date | null = null;
  private jobsProcessed = 0;
  private jobsFailed = 0;
  private lastCycleAt: Date | null = null;

  constructor(
    private readonly db: PostgresClient,
    options?: { pollIntervalMs?: number; scheduledIntervalMs?: number },
  ) {
    this.pollIntervalMs = options?.pollIntervalMs ?? 5000;        // poll jobs every 5s
    this.scheduledIntervalMs = options?.scheduledIntervalMs ?? 60000; // scheduled tasks every 60s
    this.indexing = new IndexingService(db);
    this.registerBuiltInHandlers();
  }

  // ── Public API ──

  start(): void {
    if (this.running) return;
    this.running = true;
    this.startedAt = new Date();
    this.log("worker_started", { pollMs: this.pollIntervalMs, scheduledMs: this.scheduledIntervalMs });

    // Job polling loop
    this.pollTimer = setInterval(() => this.pollCycle(), this.pollIntervalMs);

    // Scheduled tasks loop
    this.scheduledTimer = setInterval(() => this.scheduledCycle(), this.scheduledIntervalMs);

    // Run initial cycles
    setTimeout(() => this.pollCycle(), 1000);
    setTimeout(() => this.scheduledCycle(), 2000);
  }

  stop(): void {
    this.running = false;
    if (this.pollTimer) clearInterval(this.pollTimer);
    if (this.scheduledTimer) clearInterval(this.scheduledTimer);
    this.log("worker_stopped", { jobsProcessed: this.jobsProcessed, jobsFailed: this.jobsFailed });
  }

  registerHandler(type: string, handler: JobHandler): void {
    this.handlers.set(type, handler);
  }

  /** Enqueue a job for background processing */
  async enqueue(type: string, payload: Record<string, unknown> = {}, options?: { priority?: number; scheduledAt?: Date; maxAttempts?: number }): Promise<string> {
    const id = randomUUID();
    await this.db.query(
      `INSERT INTO worker_jobs (id, type, payload, priority, max_attempts, scheduled_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        id, type, JSON.stringify(payload),
        options?.priority ?? 0,
        options?.maxAttempts ?? 3,
        options?.scheduledAt?.toISOString() ?? new Date().toISOString(),
      ],
    );
    return id;
  }

  /** Get worker health info */
  getHealth(): {
    status: "UP" | "DOWN";
    startedAt: string | null;
    jobsProcessed: number;
    jobsFailed: number;
    lastCycleAt: string | null;
    uptime: number;
  } {
    return {
      status: this.running ? "UP" : "DOWN",
      startedAt: this.startedAt?.toISOString() ?? null,
      jobsProcessed: this.jobsProcessed,
      jobsFailed: this.jobsFailed,
      lastCycleAt: this.lastCycleAt?.toISOString() ?? null,
      uptime: this.startedAt ? Date.now() - this.startedAt.getTime() : 0,
    };
  }

  // ── Job Polling ──

  private async pollCycle(): Promise<void> {
    if (!this.running) return;

    try {
      // Claim up to 5 jobs atomically with SKIP LOCKED
      const { rows: jobs } = await this.db.query(
        `UPDATE worker_jobs
         SET status = 'RUNNING', started_at = NOW(), attempts = attempts + 1
         WHERE id IN (
           SELECT id FROM worker_jobs
           WHERE status IN ('PENDING', 'RETRY')
             AND scheduled_at <= NOW()
           ORDER BY priority DESC, scheduled_at ASC
           LIMIT 5
           FOR UPDATE SKIP LOCKED
         )
         RETURNING *`,
      );

      for (const job of jobs as WorkerJob[]) {
        await this.executeJob(job);
      }

      this.lastCycleAt = new Date();
    } catch (err) {
      this.log("poll_cycle_error", { error: err instanceof Error ? err.message : "unknown" });
    }
  }

  private async executeJob(job: WorkerJob): Promise<void> {
    const handler = this.handlers.get(job.type);
    if (!handler) {
      await this.failJob(job.id, `No handler registered for job type: ${job.type}`);
      return;
    }

    try {
      await handler(job);
      await this.db.query(
        `UPDATE worker_jobs SET status = 'COMPLETED', completed_at = NOW(), error_message = NULL WHERE id = $1`,
        [job.id],
      );
      this.jobsProcessed++;
      this.log("job_completed", { jobId: job.id, type: job.type });
    } catch (err) {
      const message = err instanceof Error ? err.message : "unknown error";
      if (job.attempts < job.max_attempts) {
        // Retry with exponential backoff
        const backoffSeconds = Math.pow(2, job.attempts) * 10;
        await this.db.query(
          `UPDATE worker_jobs SET status = 'RETRY', error_message = $1, scheduled_at = NOW() + ($2 || ' seconds')::INTERVAL WHERE id = $3`,
          [message, String(backoffSeconds), job.id],
        );
        this.log("job_retry", { jobId: job.id, type: job.type, attempt: job.attempts, nextIn: backoffSeconds });
      } else {
        await this.failJob(job.id, message);
      }
    }
  }

  private async failJob(jobId: string, message: string): Promise<void> {
    await this.db.query(
      `UPDATE worker_jobs SET status = 'FAILED', error_message = $1, completed_at = NOW() WHERE id = $2`,
      [message, jobId],
    );
    this.jobsFailed++;
    this.log("job_failed", { jobId, error: message });
  }

  // ── Scheduled Tasks (periodic, not job-based) ──

  private async scheduledCycle(): Promise<void> {
    if (!this.running) return;

    try {
      await Promise.allSettled([
        this.taskExpireSessions(),
        this.taskAutoTransitions(),
        this.taskCheckStalledEpics(),
      ]);

      // Log run
      await this.db.query(
        `INSERT INTO worker_runs (id, finished_at, jobs_processed, jobs_failed, cycle_type) VALUES ($1, NOW(), $2, $3, 'scheduled')`,
        [randomUUID(), this.jobsProcessed, this.jobsFailed],
      ).catch(() => {});
    } catch (err) {
      this.log("scheduled_cycle_error", { error: err instanceof Error ? err.message : "unknown" });
    }
  }

  /** Expire sessions past their expiry time */
  private async taskExpireSessions(): Promise<void> {
    const { rowCount } = await this.db.query(
      `UPDATE user_sessions SET status = 'EXPIRED' WHERE status = 'ACTIVE' AND expires_at < NOW()`,
    );
    if (rowCount && rowCount > 0) {
      this.log("sessions_expired", { count: rowCount });
    }
  }

  /** Check workflow_transitions with auto=true and advance eligible epics */
  private async taskAutoTransitions(): Promise<void> {
    // Get auto transitions from DB
    const { rows: autoTransitions } = await this.db.query(
      `SELECT from_stage, to_stage, condition FROM workflow_transitions WHERE auto = true`,
    );

    for (const transition of autoTransitions) {
      const fromStage = transition.from_stage;
      const toStage = transition.to_stage;

      // Find epics at this stage
      const { rows: epics } = await this.db.query(
        `SELECT id, title, stage, maturity_score FROM epics WHERE stage = $1`,
        [fromStage],
      );

      for (const epic of epics) {
        const canAdvance = await this.checkAutoTransitionCondition(epic, fromStage, toStage);
        if (canAdvance) {
          // Enqueue an auto-advance job (don't advance inline to avoid long cycles)
          const exists = await this.db.query(
            `SELECT 1 FROM worker_jobs WHERE type = 'auto_advance_epic' AND payload->>'epic_id' = $1 AND status IN ('PENDING', 'RUNNING', 'RETRY')`,
            [epic.id],
          );
          if (exists.rows.length === 0) {
            await this.enqueue("auto_advance_epic", {
              epic_id: epic.id,
              from_stage: fromStage,
              to_stage: toStage,
            }, { priority: 5 });
            this.log("auto_transition_queued", { epicId: epic.id, from: fromStage, to: toStage });
          }
        }
      }
    }
  }

  /** Check if an epic meets conditions for auto-advance */
  private async checkAutoTransitionCondition(epic: any, fromStage: string, toStage: string): Promise<boolean> {
    switch (`${fromStage}->${toStage}`) {
      case "STRUCTURE->AI_ANALYSIS": {
        // Condition: "Market opportunity and customer problem defined"
        const { rows } = await this.db.query(
          `SELECT market_opportunity, customer_problem FROM epics WHERE id = $1`,
          [epic.id],
        );
        const e = rows[0];
        return !!(e?.market_opportunity && e?.customer_problem);
      }

      case "AI_ANALYSIS->BUSINESS_CASE": {
        // Condition: "AI assessment completed with score >= 50"
        const { rows } = await this.db.query(
          `SELECT id FROM ai_assessments WHERE epic_id = $1 ORDER BY assessed_at DESC LIMIT 1`,
          [epic.id],
        );
        return rows.length > 0 && (epic.maturity_score ?? 0) >= 50;
      }

      case "DECISION->INITIATIVE_BOARD": {
        // Condition: "Executive decision: APPROVED"
        const { rows } = await this.db.query(
          `SELECT decision FROM decisions WHERE epic_id = $1 ORDER BY decided_at DESC LIMIT 1`,
          [epic.id],
        );
        return rows.length > 0 && rows[0].decision === "APPROVED";
      }

      default:
        return false;
    }
  }

  /** Detect stalled epics (stuck in a stage for too long) */
  private async taskCheckStalledEpics(): Promise<void> {
    // Find epics that haven't moved in 7+ days (configurable later)
    const { rows: stalled } = await this.db.query(
      `SELECT id, title, stage, updated_at FROM epics
       WHERE stage NOT IN ('IDEA', 'INITIATIVE_BOARD')
         AND updated_at < NOW() - INTERVAL '7 days'`,
    );

    for (const epic of stalled) {
      // Check if we already have a stalled alert job
      const exists = await this.db.query(
        `SELECT 1 FROM worker_jobs WHERE type = 'stalled_epic_alert' AND payload->>'epic_id' = $1 AND status IN ('PENDING', 'COMPLETED') AND created_at > NOW() - INTERVAL '1 day'`,
        [epic.id],
      );
      if (exists.rows.length === 0) {
        await this.enqueue("stalled_epic_alert", {
          epic_id: epic.id,
          title: epic.title,
          stage: epic.stage,
          stalled_since: epic.updated_at,
        });
        this.log("stalled_epic_detected", { epicId: epic.id, stage: epic.stage });
      }
    }
  }

  // ── Built-in Job Handlers ──

  private registerBuiltInHandlers(): void {
    // Auto-advance epic stage
    this.registerHandler("auto_advance_epic", async (job) => {
      const { epic_id, to_stage } = job.payload as { epic_id: string; from_stage: string; to_stage: string };
      const now = new Date().toISOString();

      // Verify epic is still at the expected stage
      const { rows } = await this.db.query(`SELECT id, stage FROM epics WHERE id = $1`, [epic_id]);
      if (rows.length === 0) throw new Error(`Epic ${epic_id} not found`);
      if (rows[0].stage !== job.payload.from_stage) {
        this.log("auto_advance_skipped", { epicId: epic_id, reason: "stage changed", current: rows[0].stage });
        return; // Epic already moved, skip
      }

      await this.db.query(
        `UPDATE epics SET stage = $1, updated_at = $2 WHERE id = $3`,
        [to_stage, now, epic_id],
      );
      this.log("epic_auto_advanced", { epicId: epic_id, to: to_stage });

      // Trigger Stage AI Engine for the new stage
      await this.enqueue("stage_ai_execute", {
        epic_id, stage_code: to_stage, trigger_event: "initiative.stage.changed",
      }, { priority: 3 });
    });

    // Async knowledge document indexing
    this.registerHandler("index_document", async (job) => {
      const { document_id, index_id } = job.payload as { document_id: string; index_id: string };
      const result = await this.indexing.indexDocument(document_id, index_id);
      this.log("document_indexed", { documentId: document_id, chunks: result.chunks, status: result.status });
    });

    // Stalled epic alert (log for now, webhook/email later)
    this.registerHandler("stalled_epic_alert", async (job) => {
      const { epic_id, title, stage, stalled_since } = job.payload as any;
      this.log("stalled_epic_alert_fired", { epicId: epic_id, title, stage, stalledSince: stalled_since });
      // TODO: Send notification via webhook/email
    });

    // Session cleanup (batch cleanup of very old sessions)
    this.registerHandler("cleanup_old_sessions", async () => {
      const { rowCount } = await this.db.query(
        `DELETE FROM user_sessions WHERE status IN ('EXPIRED', 'REVOKED') AND created_at < NOW() - INTERVAL '30 days'`,
      );
      this.log("old_sessions_cleaned", { deleted: rowCount });
    });

    // Retry failed webhook
    this.registerHandler("retry_webhook", async (job) => {
      const { url, payload: webhookPayload } = job.payload as { url: string; payload: unknown };
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(webhookPayload),
      });
      if (!res.ok) throw new Error(`Webhook failed: ${res.status} ${res.statusText}`);
    });

    // Stage AI Engine - execute capabilities/skills when epic enters a stage
    this.registerHandler("stage_ai_execute", async (job) => {
      const { epic_id, stage_code, trigger_event, user_id } = job.payload as {
        epic_id: string; stage_code: string; trigger_event: string; user_id?: string;
      };
      const { StageAIEngine } = await import("../../application/services/StageAIEngine");
      const engine = new StageAIEngine(this.db);
      const result = await engine.trigger({
        epicId: epic_id,
        stageCode: stage_code,
        triggerEvent: trigger_event as "initiative.stage.changed",
        userId: user_id,
      });
      this.log("stage_ai_executed", {
        epicId: epic_id,
        stage: stage_code,
        status: result.status,
        capabilities: result.capabilitiesRun,
        skills: result.skillsRun,
        durationMs: result.durationMs,
      });
    });
  }

  // ── Logging ──

  private log(message: string, data?: Record<string, unknown>): void {
    console.log(JSON.stringify({ level: "info", component: "worker", message, ...data }));
  }
}
