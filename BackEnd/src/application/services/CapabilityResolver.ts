/**
 * CapabilityResolver - Resolves capabilities into their constituent skills.
 *
 * Flow: goal → capabilities → skills (via capability_skills mapping)
 *
 * This replaces the flat goal→skills resolution with a two-level hierarchy:
 *   1. Match goal to capabilities
 *   2. Each capability resolves to ordered skills
 *   3. Skills execute in order with retry/timeout/fallback policies
 */

import { PostgresClient } from "../../infrastructure/database/PostgresClient";
import type { ResolvedCapability, CapabilitySkillMapping, RetryPolicy } from "../../domain/agent/types";

export class CapabilityResolver {
  constructor(private readonly db: PostgresClient) {}

  /** Resolve a capability by ID into its skills */
  async resolveCapability(capabilityId: string): Promise<ResolvedCapability | null> {
    const { rows: capRows } = await this.db.query(
      `SELECT id, name, retry_policy, fallback_capability_id FROM capabilities WHERE id = $1`,
      [capabilityId],
    );
    if (capRows.length === 0) return null;

    const cap = capRows[0];
    const retryPolicy = (cap.retry_policy as RetryPolicy) ?? { maxRetries: 2, timeoutMs: 30000 };

    const { rows: skillRows } = await this.db.query(
      `SELECT cs.id, cs.capability_id, cs.skill_id, cs.execution_order, cs.required, cs.config,
              s.name AS skill_name, s.type AS skill_type
       FROM capability_skills cs
       JOIN skills s ON s.id = cs.skill_id
       WHERE cs.capability_id = $1
       ORDER BY cs.execution_order ASC`,
      [capabilityId],
    );

    return {
      capabilityId: cap.id,
      capabilityName: cap.name,
      retryPolicy: {
        maxRetries: retryPolicy.maxRetries ?? retryPolicy.max_retries ?? 2,
        timeoutMs: retryPolicy.timeoutMs ?? retryPolicy.timeout_ms ?? 30000,
      },
      fallbackCapabilityId: cap.fallback_capability_id ?? undefined,
      skills: skillRows.map((r) => ({
        id: r.id,
        capabilityId: r.capability_id,
        skillId: r.skill_id,
        skillName: r.skill_name,
        skillType: r.skill_type,
        executionOrder: r.execution_order,
        required: r.required,
        config: r.config ?? {},
      })),
    };
  }

  /** Resolve multiple capabilities by IDs */
  async resolveCapabilities(capabilityIds: string[]): Promise<ResolvedCapability[]> {
    const results: ResolvedCapability[] = [];
    for (const id of capabilityIds) {
      const resolved = await this.resolveCapability(id);
      if (resolved) results.push(resolved);
    }
    return results;
  }

  /** Resolve capabilities matching a goal using keyword matching */
  async resolveByGoal(goal: string): Promise<ResolvedCapability[]> {
    const words = goal.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
    if (words.length === 0) return [];

    // Match capabilities whose name or description contains goal keywords
    const { rows } = await this.db.query(
      `SELECT id FROM capabilities WHERE ${words.map((_, i) => `(LOWER(name) LIKE $${i + 1} OR LOWER(description) LIKE $${i + 1})`).join(" OR ")}`,
      words.map((w) => `%${w}%`),
    );

    const seen = new Set<string>();
    const uniqueIds = rows.map((r) => r.id as string).filter((id) => {
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });

    return this.resolveCapabilities(uniqueIds);
  }

  /** Add a skill to a capability */
  async addSkillToCapability(
    capabilityId: string,
    skillId: string,
    executionOrder = 0,
    required = true,
    config: Record<string, unknown> = {},
  ): Promise<void> {
    await this.db.query(
      `INSERT INTO capability_skills (capability_id, skill_id, execution_order, required, config)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (capability_id, skill_id) DO UPDATE SET execution_order = $3, required = $4, config = $5`,
      [capabilityId, skillId, executionOrder, required, JSON.stringify(config)],
    );
  }

  /** Remove a skill from a capability */
  async removeSkillFromCapability(capabilityId: string, skillId: string): Promise<void> {
    await this.db.query(
      `DELETE FROM capability_skills WHERE capability_id = $1 AND skill_id = $2`,
      [capabilityId, skillId],
    );
  }

  /** List all capability→skill mappings */
  async listAllMappings(): Promise<ResolvedCapability[]> {
    const { rows } = await this.db.query(`SELECT DISTINCT id FROM capabilities ORDER BY id`);
    return this.resolveCapabilities(rows.map((r) => r.id as string));
  }
}
