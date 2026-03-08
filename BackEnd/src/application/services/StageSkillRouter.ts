/**
 * StageSkillRouter - Resolves which capabilities and skills to execute for a given stage.
 * Reads from stage_capabilities and stage_skill_matrix tables.
 */

import { PostgresClient } from "../../infrastructure/database/PostgresClient";

export interface StageCapabilityMapping {
  id: string;
  stageCode: string;
  capabilityId: string;
  capabilityName: string;
  capabilityDescription: string;
  executionMode: "automatic" | "manual";
  priority: number;
  config: Record<string, unknown>;
}

export interface StageSkillMapping {
  id: string;
  stageCode: string;
  skillId: string;
  skillName: string;
  skillType: string;
  skillDescription: string;
  executionOrder: number;
  executionMode: "automatic" | "manual";
  config: Record<string, unknown>;
}

export interface StageResolution {
  stageCode: string;
  capabilities: StageCapabilityMapping[];
  skills: StageSkillMapping[];
}

export class StageSkillRouter {
  constructor(private readonly db: PostgresClient) {}

  /** Resolve all automatic capabilities and skills for a stage */
  async resolve(stageCode: string, mode: "automatic" | "all" = "automatic"): Promise<StageResolution> {
    const capModeFilter = mode === "automatic" ? `AND sc.execution_mode = 'automatic'` : "";
    const skillModeFilter = mode === "automatic" ? `AND sm.execution_mode = 'automatic'` : "";

    const { rows: capRows } = await this.db.query(
      `SELECT sc.id, sc.stage_code, sc.capability_id, sc.execution_mode, sc.priority, sc.config,
              c.name AS capability_name, c.description AS capability_description
       FROM stage_capabilities sc
       JOIN capabilities c ON c.id = sc.capability_id
       WHERE sc.stage_code = $1 AND sc.enabled = true ${capModeFilter}
       ORDER BY sc.priority DESC`,
      [stageCode],
    );

    const { rows: skillRows } = await this.db.query(
      `SELECT sm.id, sm.stage_code, sm.skill_id, sm.execution_order, sm.execution_mode, sm.config,
              s.name AS skill_name, s.type AS skill_type, s.description AS skill_description
       FROM stage_skill_matrix sm
       JOIN skills s ON s.id = sm.skill_id
       WHERE sm.stage_code = $1 AND sm.enabled = true ${skillModeFilter}
       ORDER BY sm.execution_order ASC`,
      [stageCode],
    );

    return {
      stageCode,
      capabilities: capRows.map((r) => ({
        id: r.id,
        stageCode: r.stage_code,
        capabilityId: r.capability_id,
        capabilityName: r.capability_name,
        capabilityDescription: r.capability_description,
        executionMode: r.execution_mode,
        priority: r.priority,
        config: r.config ?? {},
      })),
      skills: skillRows.map((r) => ({
        id: r.id,
        stageCode: r.stage_code,
        skillId: r.skill_id,
        skillName: r.skill_name,
        skillType: r.skill_type,
        skillDescription: r.skill_description,
        executionOrder: r.execution_order,
        executionMode: r.execution_mode,
        config: r.config ?? {},
      })),
    };
  }

  /** List all stage mappings (for admin console) */
  async listAllMappings(): Promise<StageResolution[]> {
    const { rows: stages } = await this.db.query(
      `SELECT DISTINCT stage_code FROM (
        SELECT stage_code FROM stage_capabilities WHERE enabled = true
        UNION
        SELECT stage_code FROM stage_skill_matrix WHERE enabled = true
       ) AS s ORDER BY stage_code`,
    );

    const results: StageResolution[] = [];
    for (const { stage_code } of stages) {
      results.push(await this.resolve(stage_code, "all"));
    }
    return results;
  }

  /** Add a capability mapping to a stage */
  async addCapability(
    stageCode: string,
    capabilityId: string,
    executionMode: "automatic" | "manual" = "automatic",
    priority = 0,
    config: Record<string, unknown> = {},
  ): Promise<void> {
    await this.db.query(
      `INSERT INTO stage_capabilities (stage_code, capability_id, execution_mode, priority, config)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (stage_code, capability_id) DO UPDATE SET execution_mode = $3, priority = $4, config = $5, enabled = true`,
      [stageCode, capabilityId, executionMode, priority, JSON.stringify(config)],
    );
  }

  /** Add a skill mapping to a stage */
  async addSkill(
    stageCode: string,
    skillId: string,
    executionOrder = 0,
    executionMode: "automatic" | "manual" = "automatic",
    config: Record<string, unknown> = {},
  ): Promise<void> {
    await this.db.query(
      `INSERT INTO stage_skill_matrix (stage_code, skill_id, execution_order, execution_mode, config)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (stage_code, skill_id) DO UPDATE SET execution_order = $3, execution_mode = $4, config = $5, enabled = true`,
      [stageCode, skillId, executionOrder, executionMode, JSON.stringify(config)],
    );
  }

  /** Remove a capability mapping */
  async removeCapability(stageCode: string, capabilityId: string): Promise<void> {
    await this.db.query(
      `UPDATE stage_capabilities SET enabled = false WHERE stage_code = $1 AND capability_id = $2`,
      [stageCode, capabilityId],
    );
  }

  /** Remove a skill mapping */
  async removeSkill(stageCode: string, skillId: string): Promise<void> {
    await this.db.query(
      `UPDATE stage_skill_matrix SET enabled = false WHERE stage_code = $1 AND skill_id = $2`,
      [stageCode, skillId],
    );
  }
}
