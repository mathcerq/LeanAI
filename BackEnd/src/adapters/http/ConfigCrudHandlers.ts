import { PostgresClient } from "../../infrastructure/database/PostgresClient";
import { HttpResponse } from "./LeanPortfolioHttpHandlers";
import { randomUUID } from "node:crypto";
import { IndexingService } from "../../application/services/IndexingService";
import { AgentService, ConversationMessage } from "../ai/AgentService";
import { WorkerEngine } from "../../infrastructure/worker/WorkerEngine";

export class ConfigCrudHandlers {
  private indexing: IndexingService;
  private agent: AgentService;
  public worker?: WorkerEngine;
  constructor(public readonly db: PostgresClient) {
    this.indexing = new IndexingService(db);
    this.agent = new AgentService(db);
  }

  // --- Taxonomy ---

  async listTaxonomy(type: string): Promise<HttpResponse> {
    const { rows } = await this.db.query(
      `SELECT id, type, name, description, parent_id, created_at FROM taxonomy_items WHERE type = $1 ORDER BY name`,
      [type],
    );
    return { status: 200, body: rows };
  }

  async createTaxonomy(type: string, body: { name: string; description?: string; parent_id?: string }): Promise<HttpResponse> {
    const id = randomUUID();
    await this.db.query(
      `INSERT INTO taxonomy_items (id, type, name, description, parent_id) VALUES ($1, $2, $3, $4, $5)`,
      [id, type, body.name, body.description ?? "", body.parent_id ?? null],
    );
    return { status: 201, body: { id, type, name: body.name, description: body.description ?? "" } };
  }

  async updateTaxonomy(id: string, body: { name?: string; description?: string }): Promise<HttpResponse> {
    const sets: string[] = [];
    const vals: unknown[] = [];
    let idx = 1;
    if (body.name !== undefined) { sets.push(`name = $${idx++}`); vals.push(body.name); }
    if (body.description !== undefined) { sets.push(`description = $${idx++}`); vals.push(body.description); }
    if (sets.length === 0) return { status: 200, body: { message: "nothing to update" } };
    vals.push(id);
    await this.db.query(`UPDATE taxonomy_items SET ${sets.join(", ")} WHERE id = $${idx}`, vals);
    return { status: 200, body: { message: "updated" } };
  }

  async deleteTaxonomy(id: string): Promise<HttpResponse> {
    await this.db.query(`DELETE FROM taxonomy_items WHERE id = $1`, [id]);
    return { status: 200, body: { message: "deleted" } };
  }

  // --- Knowledge Items ---

  /** Sync a knowledge item to the document indexing pipeline (best-effort) */
  async syncKnowledgeItemToIndex(itemId: string): Promise<void> {
    try {
      const { rows } = await this.db.query(`SELECT id, title, content, source FROM knowledge_items WHERE id = $1`, [itemId]);
      if (rows.length === 0) return;
      const item = rows[0];
      const docRef = `ki-${itemId}`;

      // Check if a linked document already exists
      const { rows: existing } = await this.db.query(
        `SELECT id FROM knowledge_documents WHERE title = $1 AND source = 'knowledge-item'`,
        [docRef],
      );

      if (existing.length > 0) {
        // Update existing document content
        const docId = existing[0].id;
        await this.db.query(
          `UPDATE knowledge_documents SET content_text = $1, file_size = $2 WHERE id = $3`,
          [`${item.title}\n\n${item.content}`, (item.title + item.content).length, docId],
        );
        // Re-index if it was previously indexed
        const { rows: docRows } = await this.db.query(`SELECT index_id FROM knowledge_documents WHERE id = $1`, [docId]);
        if (docRows[0]?.index_id) {
          await this.indexing.indexDocument(docId, docRows[0].index_id);
        }
      } else {
        // Create new document linked to this knowledge item
        const docId = randomUUID();
        const contentText = `${item.title}\n\n${item.content}`;

        // Find default index (first available)
        const { rows: indices } = await this.db.query(`SELECT id FROM knowledge_indices ORDER BY created_at LIMIT 1`);
        const indexId = indices[0]?.id ?? null;

        await this.db.query(
          `INSERT INTO knowledge_documents (id, title, source, content_text, file_size, index_id, status)
           VALUES ($1, $2, 'knowledge-item', $3, $4, $5, 'UPLOADED')`,
          [docId, docRef, contentText, contentText.length, indexId],
        );

        // Auto-index if an index exists
        if (indexId) {
          await this.indexing.indexDocument(docId, indexId);
        }
      }
    } catch {
      // Best-effort: don't fail the main operation if indexing fails
    }
  }

  async updateKnowledgeItem(id: string, body: { title?: string; content?: string; source?: string; tags?: string[] }): Promise<HttpResponse> {
    const sets: string[] = [];
    const vals: unknown[] = [];
    let idx = 1;
    if (body.title !== undefined) { sets.push(`title = $${idx++}`); vals.push(body.title); }
    if (body.content !== undefined) { sets.push(`content = $${idx++}`); vals.push(body.content); }
    if (body.source !== undefined) { sets.push(`source = $${idx++}`); vals.push(body.source); }
    if (body.tags !== undefined) { sets.push(`tags = $${idx++}`); vals.push(JSON.stringify(body.tags)); }
    if (sets.length === 0) return { status: 200, body: { message: "nothing to update" } };
    vals.push(id);
    await this.db.query(`UPDATE knowledge_items SET ${sets.join(", ")} WHERE id = $${idx}`, vals);

    // Sync to indexing pipeline
    await this.syncKnowledgeItemToIndex(id);

    return { status: 200, body: { message: "updated" } };
  }

  async deleteKnowledgeItem(id: string): Promise<HttpResponse> {
    // Also remove linked document
    const docRef = `ki-${id}`;
    const { rows } = await this.db.query(
      `SELECT id FROM knowledge_documents WHERE title = $1 AND source = 'knowledge-item'`,
      [docRef],
    );
    if (rows.length > 0) {
      const docId = rows[0].id;
      await this.db.query(`DELETE FROM knowledge_chunks WHERE document_id = $1`, [docId]);
      await this.db.query(`DELETE FROM knowledge_documents WHERE id = $1`, [docId]);
    }
    await this.db.query(`DELETE FROM knowledge_items WHERE id = $1`, [id]);
    return { status: 200, body: { message: "deleted" } };
  }

  // --- Skills ---

  async listSkills(): Promise<HttpResponse> {
    const { rows } = await this.db.query(`SELECT * FROM skills ORDER BY created_at DESC`);
    return { status: 200, body: rows };
  }

  async createSkill(body: { name: string; type?: string; description?: string; input_schema?: unknown; output_schema?: unknown; policies?: unknown }): Promise<HttpResponse> {
    const id = randomUUID();
    await this.db.query(
      `INSERT INTO skills (id, name, type, description, input_schema, output_schema, policies) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [id, body.name, body.type ?? "GENERAL", body.description ?? "", JSON.stringify(body.input_schema ?? {}), JSON.stringify(body.output_schema ?? {}), JSON.stringify(body.policies ?? {})],
    );
    return { status: 201, body: { id, name: body.name, type: body.type ?? "GENERAL" } };
  }

  async updateSkill(id: string, body: { name?: string; type?: string; description?: string }): Promise<HttpResponse> {
    const sets: string[] = [];
    const vals: unknown[] = [];
    let idx = 1;
    if (body.name !== undefined) { sets.push(`name = $${idx++}`); vals.push(body.name); }
    if (body.type !== undefined) { sets.push(`type = $${idx++}`); vals.push(body.type); }
    if (body.description !== undefined) { sets.push(`description = $${idx++}`); vals.push(body.description); }
    if (sets.length === 0) return { status: 200, body: { message: "nothing to update" } };
    vals.push(id);
    await this.db.query(`UPDATE skills SET ${sets.join(", ")} WHERE id = $${idx}`, vals);
    return { status: 200, body: { message: "updated" } };
  }

  async deleteSkill(id: string): Promise<HttpResponse> {
    await this.db.query(`DELETE FROM skills WHERE id = $1`, [id]);
    return { status: 200, body: { message: "deleted" } };
  }

  // --- Skill Types ---

  async listSkillTypes(): Promise<HttpResponse> {
    const { rows } = await this.db.query(
      `SELECT st.*, COALESCE(c.cnt, 0) AS skill_count
       FROM skill_types st
       LEFT JOIN (SELECT type, COUNT(*) AS cnt FROM skills GROUP BY type) c ON c.type = st.name
       ORDER BY st.name`,
    );
    return { status: 200, body: rows };
  }

  async createSkillType(body: { name: string; description?: string }): Promise<HttpResponse> {
    const id = randomUUID();
    await this.db.query(
      `INSERT INTO skill_types (id, name, description) VALUES ($1, $2, $3)`,
      [id, body.name, body.description ?? ""],
    );
    return { status: 201, body: { id, name: body.name, description: body.description ?? "" } };
  }

  async updateSkillType(id: string, body: { name?: string; description?: string }): Promise<HttpResponse> {
    const sets: string[] = [];
    const vals: unknown[] = [];
    let idx = 1;
    if (body.name !== undefined) { sets.push(`name = $${idx++}`); vals.push(body.name); }
    if (body.description !== undefined) { sets.push(`description = $${idx++}`); vals.push(body.description); }
    if (sets.length === 0) return { status: 200, body: { message: "nothing to update" } };
    vals.push(id);
    await this.db.query(`UPDATE skill_types SET ${sets.join(", ")} WHERE id = $${idx}`, vals);
    return { status: 200, body: { message: "updated" } };
  }

  async deleteSkillType(id: string): Promise<HttpResponse> {
    await this.db.query(`DELETE FROM skill_types WHERE id = $1`, [id]);
    return { status: 200, body: { message: "deleted" } };
  }

  // --- Capabilities ---

  async listCapabilities(): Promise<HttpResponse> {
    const { rows } = await this.db.query(`SELECT * FROM capabilities ORDER BY created_at DESC`);
    return { status: 200, body: rows };
  }

  async createCapability(body: { name: string; description?: string; input_schema?: unknown; output_schema?: unknown }): Promise<HttpResponse> {
    const id = randomUUID();
    await this.db.query(
      `INSERT INTO capabilities (id, name, description, input_schema, output_schema) VALUES ($1, $2, $3, $4, $5)`,
      [id, body.name, body.description ?? "", JSON.stringify(body.input_schema ?? {}), JSON.stringify(body.output_schema ?? {})],
    );
    return { status: 201, body: { id, name: body.name } };
  }

  async updateCapability(id: string, body: { name?: string; description?: string }): Promise<HttpResponse> {
    const sets: string[] = [];
    const vals: unknown[] = [];
    let idx = 1;
    if (body.name !== undefined) { sets.push(`name = $${idx++}`); vals.push(body.name); }
    if (body.description !== undefined) { sets.push(`description = $${idx++}`); vals.push(body.description); }
    if (sets.length === 0) return { status: 200, body: { message: "nothing to update" } };
    vals.push(id);
    await this.db.query(`UPDATE capabilities SET ${sets.join(", ")} WHERE id = $${idx}`, vals);
    return { status: 200, body: { message: "updated" } };
  }

  async deleteCapability(id: string): Promise<HttpResponse> {
    await this.db.query(`DELETE FROM capabilities WHERE id = $1`, [id]);
    return { status: 200, body: { message: "deleted" } };
  }

  // --- Journey Stages ---

  async listJourneyStages(): Promise<HttpResponse> {
    const { rows } = await this.db.query(`SELECT * FROM journey_stages ORDER BY stage_order`);
    return { status: 200, body: rows };
  }

  async createJourneyStage(body: { name: string; display_name: string; description?: string; stage_order?: number; color?: string; icon?: string }): Promise<HttpResponse> {
    const id = randomUUID();
    // If no order specified, put at end
    let order = body.stage_order;
    if (order === undefined) {
      const { rows } = await this.db.query(`SELECT COALESCE(MAX(stage_order), 0) + 1 AS next_order FROM journey_stages`);
      order = rows[0].next_order;
    }
    await this.db.query(
      `INSERT INTO journey_stages (id, name, display_name, description, stage_order, color, icon) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [id, body.name, body.display_name, body.description ?? "", order, body.color ?? "#71717A", body.icon ?? ""],
    );
    return { status: 201, body: { id, name: body.name, display_name: body.display_name, description: body.description ?? "", stage_order: order, color: body.color ?? "#71717A", icon: body.icon ?? "", is_enabled: true } };
  }

  async updateJourneyStage(id: string, body: { name?: string; display_name?: string; description?: string; stage_order?: number; color?: string; icon?: string; is_enabled?: boolean; kb_query?: string }): Promise<HttpResponse> {
    const sets: string[] = [];
    const vals: unknown[] = [];
    let idx = 1;
    if (body.name !== undefined) { sets.push(`name = $${idx++}`); vals.push(body.name); }
    if (body.display_name !== undefined) { sets.push(`display_name = $${idx++}`); vals.push(body.display_name); }
    if (body.description !== undefined) { sets.push(`description = $${idx++}`); vals.push(body.description); }
    if (body.stage_order !== undefined) { sets.push(`stage_order = $${idx++}`); vals.push(body.stage_order); }
    if (body.color !== undefined) { sets.push(`color = $${idx++}`); vals.push(body.color); }
    if (body.icon !== undefined) { sets.push(`icon = $${idx++}`); vals.push(body.icon); }
    if (body.is_enabled !== undefined) { sets.push(`is_enabled = $${idx++}`); vals.push(body.is_enabled); }
    if (body.kb_query !== undefined) { sets.push(`kb_query = $${idx++}`); vals.push(body.kb_query); }
    if (sets.length === 0) return { status: 200, body: { message: "nothing to update" } };
    sets.push(`updated_at = now()`);
    vals.push(id);
    await this.db.query(`UPDATE journey_stages SET ${sets.join(", ")} WHERE id = $${idx}`, vals);
    return { status: 200, body: { message: "updated" } };
  }

  async deleteJourneyStage(id: string): Promise<HttpResponse> {
    await this.db.query(`DELETE FROM journey_stages WHERE id = $1`, [id]);
    return { status: 200, body: { message: "deleted" } };
  }

  async reorderJourneyStages(body: { order: { id: string; stage_order: number }[] }): Promise<HttpResponse> {
    for (const item of body.order) {
      await this.db.query(`UPDATE journey_stages SET stage_order = $1, updated_at = now() WHERE id = $2`, [item.stage_order, item.id]);
    }
    return { status: 200, body: { message: "reordered" } };
  }

  // --- Workflow Transitions ---

  async listWorkflowTransitions(): Promise<HttpResponse> {
    const { rows } = await this.db.query(`SELECT * FROM workflow_transitions ORDER BY created_at`);
    return { status: 200, body: rows };
  }

  async createWorkflowTransition(body: { from_stage: string; to_stage: string; condition?: string; auto?: boolean }): Promise<HttpResponse> {
    const id = randomUUID();
    await this.db.query(
      `INSERT INTO workflow_transitions (id, from_stage, to_stage, condition, auto) VALUES ($1, $2, $3, $4, $5)`,
      [id, body.from_stage, body.to_stage, body.condition ?? "", body.auto ?? false],
    );
    return { status: 201, body: { id, ...body } };
  }

  async updateWorkflowTransition(id: string, body: { from_stage?: string; to_stage?: string; condition?: string; auto?: boolean }): Promise<HttpResponse> {
    const sets: string[] = [];
    const vals: unknown[] = [];
    let idx = 1;
    if (body.from_stage !== undefined) { sets.push(`from_stage = $${idx++}`); vals.push(body.from_stage); }
    if (body.to_stage !== undefined) { sets.push(`to_stage = $${idx++}`); vals.push(body.to_stage); }
    if (body.condition !== undefined) { sets.push(`condition = $${idx++}`); vals.push(body.condition); }
    if (body.auto !== undefined) { sets.push(`auto = $${idx++}`); vals.push(body.auto); }
    if (sets.length === 0) return { status: 200, body: { message: "nothing to update" } };
    vals.push(id);
    await this.db.query(`UPDATE workflow_transitions SET ${sets.join(", ")} WHERE id = $${idx}`, vals);
    return { status: 200, body: { message: "updated" } };
  }

  async deleteWorkflowTransition(id: string): Promise<HttpResponse> {
    await this.db.query(`DELETE FROM workflow_transitions WHERE id = $1`, [id]);
    return { status: 200, body: { message: "deleted" } };
  }

  // --- Workflow Stage Artifacts ---

  async listWorkflowStageArtifacts(): Promise<HttpResponse> {
    const { rows } = await this.db.query(`SELECT * FROM workflow_stage_artifacts ORDER BY stage, artifact_type`);
    return { status: 200, body: rows };
  }

  async createWorkflowStageArtifact(body: { stage: string; artifact_type: string; required?: boolean; description?: string; template?: string }): Promise<HttpResponse> {
    const id = randomUUID();
    await this.db.query(
      `INSERT INTO workflow_stage_artifacts (id, stage, artifact_type, required, description, template) VALUES ($1, $2, $3, $4, $5, $6)`,
      [id, body.stage, body.artifact_type, body.required ?? true, body.description ?? "", body.template ?? ""],
    );
    return { status: 201, body: { id, ...body } };
  }

  async updateWorkflowStageArtifact(id: string, body: { stage?: string; artifact_type?: string; required?: boolean; description?: string; template?: string }): Promise<HttpResponse> {
    const sets: string[] = [];
    const vals: unknown[] = [];
    let idx = 1;
    if (body.stage !== undefined) { sets.push(`stage = $${idx++}`); vals.push(body.stage); }
    if (body.artifact_type !== undefined) { sets.push(`artifact_type = $${idx++}`); vals.push(body.artifact_type); }
    if (body.required !== undefined) { sets.push(`required = $${idx++}`); vals.push(body.required); }
    if (body.description !== undefined) { sets.push(`description = $${idx++}`); vals.push(body.description); }
    if (body.template !== undefined) { sets.push(`template = $${idx++}`); vals.push(body.template); }
    if (sets.length === 0) return { status: 200, body: { message: "nothing to update" } };
    vals.push(id);
    await this.db.query(`UPDATE workflow_stage_artifacts SET ${sets.join(", ")} WHERE id = $${idx}`, vals);
    return { status: 200, body: { message: "updated" } };
  }

  async deleteWorkflowStageArtifact(id: string): Promise<HttpResponse> {
    await this.db.query(`DELETE FROM workflow_stage_artifacts WHERE id = $1`, [id]);
    return { status: 200, body: { message: "deleted" } };
  }

  // --- Compliance Rules ---

  async listComplianceRules(): Promise<HttpResponse> {
    const { rows } = await this.db.query(`SELECT * FROM compliance_rules ORDER BY created_at DESC`);
    return { status: 200, body: rows };
  }

  async createComplianceRule(body: { name: string; description?: string; severity?: string; enabled?: boolean }): Promise<HttpResponse> {
    const id = randomUUID();
    await this.db.query(
      `INSERT INTO compliance_rules (id, name, description, severity, enabled) VALUES ($1, $2, $3, $4, $5)`,
      [id, body.name, body.description ?? "", body.severity ?? "MEDIUM", body.enabled ?? true],
    );
    return { status: 201, body: { id, name: body.name, severity: body.severity ?? "MEDIUM", enabled: body.enabled ?? true } };
  }

  async updateComplianceRule(id: string, body: { name?: string; description?: string; severity?: string; enabled?: boolean }): Promise<HttpResponse> {
    const sets: string[] = [];
    const vals: unknown[] = [];
    let idx = 1;
    if (body.name !== undefined) { sets.push(`name = $${idx++}`); vals.push(body.name); }
    if (body.description !== undefined) { sets.push(`description = $${idx++}`); vals.push(body.description); }
    if (body.severity !== undefined) { sets.push(`severity = $${idx++}`); vals.push(body.severity); }
    if (body.enabled !== undefined) { sets.push(`enabled = $${idx++}`); vals.push(body.enabled); }
    if (sets.length === 0) return { status: 200, body: { message: "nothing to update" } };
    vals.push(id);
    await this.db.query(`UPDATE compliance_rules SET ${sets.join(", ")} WHERE id = $${idx}`, vals);
    return { status: 200, body: { message: "updated" } };
  }

  async toggleComplianceRule(id: string, enabled: boolean): Promise<HttpResponse> {
    await this.db.query(`UPDATE compliance_rules SET enabled = $1 WHERE id = $2`, [enabled, id]);
    return { status: 200, body: { message: "updated" } };
  }

  async deleteComplianceRule(id: string): Promise<HttpResponse> {
    await this.db.query(`DELETE FROM compliance_rules WHERE id = $1`, [id]);
    return { status: 200, body: { message: "deleted" } };
  }

  // --- Knowledge Documents ---

  async listKnowledgeDocuments(): Promise<HttpResponse> {
    const { rows } = await this.db.query(`
      SELECT d.*, COALESCE(c.cnt, 0)::int AS chunk_count
      FROM knowledge_documents d
      LEFT JOIN (SELECT document_id, COUNT(*) AS cnt FROM knowledge_chunks GROUP BY document_id) c
        ON c.document_id = d.id
      ORDER BY d.created_at DESC
    `);
    return { status: 200, body: rows };
  }

  /** Extract text from a base64-encoded PDF */
  private async extractPdfText(base64: string): Promise<string> {
    const pdfParse = (await import("pdf-parse")).default;
    const buffer = Buffer.from(base64, "base64");
    const result = await pdfParse(buffer);
    return result.text;
  }

  /** Resolve content_text from either plain text or base64 PDF */
  private async resolveContent(body: { content_text?: string; content_base64?: string; file_type?: string }): Promise<string | null> {
    if (body.content_text) return body.content_text;
    if (body.content_base64) {
      const isPdf = body.file_type === "application/pdf" || body.file_type?.endsWith(".pdf");
      if (isPdf) return this.extractPdfText(body.content_base64);
      // For other binary files, try decoding as UTF-8
      return Buffer.from(body.content_base64, "base64").toString("utf-8");
    }
    return null;
  }

  async createKnowledgeDocument(body: { title: string; source?: string; file_size?: number; content_text?: string; content_base64?: string; file_type?: string; index_id?: string }): Promise<HttpResponse> {
    const id = randomUUID();
    const contentText = await this.resolveContent(body);

    await this.db.query(
      `INSERT INTO knowledge_documents (id, title, source, file_size, content_text, index_id, status) VALUES ($1, $2, $3, $4, $5, $6, 'UPLOADED')`,
      [id, body.title, body.source ?? "", body.file_size ?? (contentText?.length ?? 0), contentText, body.index_id ?? null],
    );

    // Auto-index if both content and index_id provided
    if (contentText && body.index_id) {
      try {
        const result = await this.indexing.indexDocument(id, body.index_id);
        return { status: 201, body: { id, title: body.title, status: result.status, chunks: result.chunks } };
      } catch {
        return { status: 201, body: { id, title: body.title, status: "UPLOADED", indexing_error: true } };
      }
    }

    return { status: 201, body: { id, title: body.title, status: "UPLOADED" } };
  }

  async updateKnowledgeDocument(id: string, body: { title?: string; source?: string; status?: string }): Promise<HttpResponse> {
    const sets: string[] = [];
    const vals: unknown[] = [];
    let idx = 1;
    if (body.title !== undefined) { sets.push(`title = $${idx++}`); vals.push(body.title); }
    if (body.source !== undefined) { sets.push(`source = $${idx++}`); vals.push(body.source); }
    if (body.status !== undefined) { sets.push(`status = $${idx++}`); vals.push(body.status); }
    if (sets.length === 0) return { status: 200, body: { message: "nothing to update" } };
    vals.push(id);
    await this.db.query(`UPDATE knowledge_documents SET ${sets.join(", ")} WHERE id = $${idx}`, vals);
    return { status: 200, body: { message: "updated" } };
  }

  async deleteKnowledgeDocument(id: string): Promise<HttpResponse> {
    await this.db.query(`DELETE FROM knowledge_documents WHERE id = $1`, [id]);
    return { status: 200, body: { message: "deleted" } };
  }

  // --- Gate Policies (delete) ---

  async deleteGatePolicy(id: string): Promise<HttpResponse> {
    await this.db.query(`DELETE FROM gate_policies WHERE id = $1`, [id]);
    return { status: 200, body: { message: "deleted" } };
  }

  // --- Resources / Services / Mappings ---

  async updateResource(id: string, body: {
    name?: string; type?: string; base_url?: string; auth_type?: string; description?: string; status?: string;
    kind?: string; subtype?: string; http_method?: string; llm_provider?: string; llm_model?: string;
    auth_config?: Record<string, unknown>; connection_config?: Record<string, unknown>;
    configuration?: Record<string, unknown>; metadata?: Record<string, unknown>;
  }): Promise<HttpResponse> {
    const sets: string[] = [];
    const vals: unknown[] = [];
    let idx = 1;
    if (body.name !== undefined) { sets.push(`name = $${idx++}`); vals.push(body.name); }
    if (body.type !== undefined) { sets.push(`type = $${idx++}`); vals.push(body.type); }
    if (body.base_url !== undefined) { sets.push(`base_url = $${idx++}`); vals.push(body.base_url); }
    if (body.auth_type !== undefined) { sets.push(`auth_type = $${idx++}`); vals.push(body.auth_type); }
    if (body.description !== undefined) { sets.push(`description = $${idx++}`); vals.push(body.description); }
    if (body.status !== undefined) { sets.push(`status = $${idx++}`); vals.push(body.status); }
    if (body.kind !== undefined) { sets.push(`kind = $${idx++}`); vals.push(body.kind); }
    if (body.subtype !== undefined) { sets.push(`subtype = $${idx++}`); vals.push(body.subtype); }
    if (body.http_method !== undefined) { sets.push(`http_method = $${idx++}`); vals.push(body.http_method); }
    if (body.llm_provider !== undefined) { sets.push(`llm_provider = $${idx++}`); vals.push(body.llm_provider); }
    if (body.llm_model !== undefined) { sets.push(`llm_model = $${idx++}`); vals.push(body.llm_model); }
    if (body.auth_config !== undefined) { sets.push(`auth_config = $${idx++}`); vals.push(JSON.stringify(body.auth_config)); }
    if (body.connection_config !== undefined) { sets.push(`connection_config = $${idx++}`); vals.push(JSON.stringify(body.connection_config)); }
    if (body.configuration !== undefined) { sets.push(`configuration = $${idx++}`); vals.push(JSON.stringify(body.configuration)); }
    if (body.metadata !== undefined) { sets.push(`metadata = $${idx++}`); vals.push(JSON.stringify(body.metadata)); }
    if (sets.length === 0) return { status: 200, body: { message: "nothing to update" } };
    vals.push(id);
    await this.db.query(`UPDATE registered_resources SET ${sets.join(", ")} WHERE id = $${idx}`, vals);
    return { status: 200, body: { message: "updated" } };
  }

  async deleteResource(id: string): Promise<HttpResponse> {
    await this.db.query(`DELETE FROM registered_resources WHERE id = $1`, [id]);
    return { status: 200, body: { message: "deleted" } };
  }

  async updateService(id: string, body: { name?: string; description?: string; owner_team?: string }): Promise<HttpResponse> {
    const sets: string[] = [];
    const vals: unknown[] = [];
    let idx = 1;
    if (body.name !== undefined) { sets.push(`name = $${idx++}`); vals.push(body.name); }
    if (body.description !== undefined) { sets.push(`description = $${idx++}`); vals.push(body.description); }
    if (body.owner_team !== undefined) { sets.push(`owner_team = $${idx++}`); vals.push(body.owner_team); }
    if (sets.length === 0) return { status: 200, body: { message: "nothing to update" } };
    vals.push(id);
    await this.db.query(`UPDATE registered_services SET ${sets.join(", ")} WHERE id = $${idx}`, vals);
    return { status: 200, body: { message: "updated" } };
  }

  async deleteService(id: string): Promise<HttpResponse> {
    await this.db.query(`DELETE FROM registered_services WHERE id = $1`, [id]);
    return { status: 200, body: { message: "deleted" } };
  }

  async deleteMapping(id: string): Promise<HttpResponse> {
    await this.db.query(`DELETE FROM service_resource_mappings WHERE id = $1`, [id]);
    return { status: 200, body: { message: "deleted" } };
  }

  // --- Teams (update) ---

  async updateTeam(id: string, body: { name?: string; department?: string }): Promise<HttpResponse> {
    const sets: string[] = [];
    const vals: unknown[] = [];
    let idx = 1;
    if (body.name !== undefined) { sets.push(`name = $${idx++}`); vals.push(body.name); }
    if (body.department !== undefined) { sets.push(`department = $${idx++}`); vals.push(body.department); }
    if (sets.length === 0) return { status: 200, body: { message: "nothing to update" } };
    vals.push(id);
    await this.db.query(`UPDATE teams SET ${sets.join(", ")} WHERE id = $${idx}`, vals);
    return { status: 200, body: { message: "updated" } };
  }

  async deleteTeam(id: string): Promise<HttpResponse> {
    await this.db.query(`DELETE FROM teams WHERE id = $1`, [id]);
    return { status: 200, body: { message: "deleted" } };
  }

  // --- Initiatives ---

  async updateInitiative(id: string, body: { name?: string; status?: string }): Promise<HttpResponse> {
    const sets: string[] = [];
    const vals: unknown[] = [];
    let idx = 1;
    if (body.name !== undefined) { sets.push(`name = $${idx++}`); vals.push(body.name); }
    if (body.status !== undefined) { sets.push(`status = $${idx++}`); vals.push(body.status); }
    if (sets.length === 0) return { status: 200, body: { message: "nothing to update" } };
    vals.push(id);
    await this.db.query(`UPDATE initiatives SET ${sets.join(", ")} WHERE id = $${idx}`, vals);
    return { status: 200, body: { message: "updated" } };
  }

  async deleteInitiative(id: string): Promise<HttpResponse> {
    await this.db.query(`DELETE FROM participations WHERE initiative_id = $1`, [id]);
    await this.db.query(`DELETE FROM initiatives WHERE id = $1`, [id]);
    return { status: 200, body: { message: "deleted" } };
  }

  // --- Participations ---

  async removeParticipation(initiativeId: string, teamId: string): Promise<HttpResponse> {
    await this.db.query(`DELETE FROM participations WHERE initiative_id = $1 AND team_id = $2`, [initiativeId, teamId]);
    return { status: 200, body: { message: "deleted" } };
  }

  // --- Collaboration Map ---

  async getCollaborationMap(): Promise<HttpResponse> {
    const { rows } = await this.db.query(
      `SELECT i.id AS initiative_id, i.name AS initiative_name, i.status,
              t.id AS team_id, t.name AS team_name, t.department,
              p.stage, p.joined_at
       FROM initiatives i
       LEFT JOIN participations p ON p.initiative_id = i.id
       LEFT JOIN teams t ON t.id = p.team_id
       ORDER BY i.name, t.name`,
    );
    return { status: 200, body: rows };
  }

  // --- System Logs (from recent HTTP access - simulated from access_logs) ---

  async getSystemLogs(): Promise<HttpResponse> {
    const { rows } = await this.db.query(
      `SELECT id, service_id, resource_id, operation, result, http_status_code, error_message, accessed_at
       FROM resource_access_logs ORDER BY accessed_at DESC LIMIT 100`,
    );
    return { status: 200, body: rows };
  }

  // --- Groups ---

  async listGroups(): Promise<HttpResponse> {
    const { rows } = await this.db.query(
      `SELECT g.*, COALESCE(m.cnt, 0) AS member_count
       FROM groups g
       LEFT JOIN (SELECT group_id, COUNT(*) AS cnt FROM group_members GROUP BY group_id) m ON m.group_id = g.id
       ORDER BY g.name`,
    );
    return { status: 200, body: rows };
  }

  async createGroup(body: { name: string; description?: string }): Promise<HttpResponse> {
    const id = randomUUID();
    await this.db.query(
      `INSERT INTO groups (id, name, description) VALUES ($1, $2, $3)`,
      [id, body.name, body.description ?? ""],
    );
    return { status: 201, body: { id, name: body.name, description: body.description ?? "", member_count: 0 } };
  }

  async deleteGroup(id: string): Promise<HttpResponse> {
    await this.db.query(`DELETE FROM groups WHERE id = $1`, [id]);
    return { status: 200, body: { message: "deleted" } };
  }

  async listGroupMembers(groupId: string): Promise<HttpResponse> {
    const { rows } = await this.db.query(
      `SELECT u.id, u.name, u.email, u.status FROM group_members gm JOIN users u ON u.id = gm.user_id WHERE gm.group_id = $1 ORDER BY u.name`,
      [groupId],
    );
    return { status: 200, body: rows };
  }

  async addGroupMember(groupId: string, body: { user_id: string }): Promise<HttpResponse> {
    await this.db.query(
      `INSERT INTO group_members (group_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [groupId, body.user_id],
    );
    return { status: 201, body: { message: "member added" } };
  }

  async removeGroupMember(groupId: string, userId: string): Promise<HttpResponse> {
    await this.db.query(`DELETE FROM group_members WHERE group_id = $1 AND user_id = $2`, [groupId, userId]);
    return { status: 200, body: { message: "member removed" } };
  }

  // --- API Keys ---

  async listApiKeys(): Promise<HttpResponse> {
    const { rows } = await this.db.query(
      `SELECT ak.id, ak.name, ak.key_prefix, ak.status, ak.expires_at, ak.created_at,
              r.name AS role_name
       FROM api_keys ak
       LEFT JOIN roles r ON r.id = ak.role_id
       ORDER BY ak.created_at DESC`,
    );
    return { status: 200, body: rows };
  }

  async createApiKey(body: { name: string; role_name?: string; expires_at?: string }): Promise<HttpResponse> {
    const id = randomUUID();
    const rawKey = `lnai_${randomUUID().replace(/-/g, "")}`;
    const keyPrefix = rawKey.slice(0, 10);
    const { createHash } = await import("node:crypto");
    const keyHash = createHash("sha256").update(rawKey).digest("hex");

    let roleId: string | null = null;
    if (body.role_name) {
      const { rows } = await this.db.query(`SELECT id FROM roles WHERE name = $1`, [body.role_name]);
      if (rows.length > 0) roleId = rows[0].id;
    }

    await this.db.query(
      `INSERT INTO api_keys (id, name, key_hash, key_prefix, role_id, status, expires_at) VALUES ($1, $2, $3, $4, $5, 'ACTIVE', $6)`,
      [id, body.name, keyHash, keyPrefix, roleId, body.expires_at ?? null],
    );

    return { status: 201, body: { id, name: body.name, key: rawKey, key_prefix: keyPrefix, role_name: body.role_name ?? null, status: "ACTIVE" } };
  }

  async revokeApiKey(id: string): Promise<HttpResponse> {
    await this.db.query(`UPDATE api_keys SET status = 'REVOKED' WHERE id = $1`, [id]);
    return { status: 200, body: { message: "key revoked" } };
  }

  async deleteApiKey(id: string): Promise<HttpResponse> {
    await this.db.query(`DELETE FROM api_keys WHERE id = $1`, [id]);
    return { status: 200, body: { message: "deleted" } };
  }

  // --- Knowledge Indices ---

  async listIndices(): Promise<HttpResponse> {
    const indices = await this.indexing.listIndices();
    return { status: 200, body: indices };
  }

  async createIndex(body: { name: string; description?: string; chunk_size?: number; chunk_overlap?: number }): Promise<HttpResponse> {
    const idx = await this.indexing.createIndex(body.name, body.description, body.chunk_size, body.chunk_overlap);
    return { status: 201, body: idx };
  }

  async deleteIndex(id: string): Promise<HttpResponse> {
    await this.indexing.deleteIndex(id);
    return { status: 200, body: { message: "deleted" } };
  }

  // --- Document Indexing Pipeline ---

  async uploadDocumentContent(id: string, body: { content_text?: string; content_base64?: string; file_type?: string; index_id?: string }): Promise<HttpResponse> {
    const contentText = await this.resolveContent(body);
    if (!contentText) return { status: 400, body: { message: "No content provided" } };
    await this.db.query(
      `UPDATE knowledge_documents SET content_text = $1, file_size = $2 WHERE id = $3`,
      [contentText, contentText.length, id],
    );
    // If index_id provided, auto-trigger indexing
    if (body.index_id) {
      try {
        const result = await this.indexing.indexDocument(id, body.index_id);
        return { status: 200, body: { message: "content uploaded and indexed", chunks: result.chunks, status: result.status } };
      } catch (err) {
        return { status: 200, body: { message: "content uploaded but indexing failed", error: err instanceof Error ? err.message : "unknown" } };
      }
    }
    return { status: 200, body: { message: "content uploaded" } };
  }

  async indexDocument(documentId: string, body: { index_id: string }): Promise<HttpResponse> {
    try {
      const result = await this.indexing.indexDocument(documentId, body.index_id);
      return { status: 200, body: result };
    } catch (err) {
      return { status: 422, body: { message: err instanceof Error ? err.message : "indexing failed" } };
    }
  }

  async searchKnowledge(body: { query: string; index_id?: string; top_k?: number }): Promise<HttpResponse> {
    try {
      const results = await this.indexing.search(body.query, body.index_id, body.top_k ?? 5);
      return { status: 200, body: results };
    } catch (err) {
      return { status: 422, body: { message: err instanceof Error ? err.message : "search failed" } };
    }
  }

  async getIndexingStats(): Promise<HttpResponse> {
    const stats = await this.indexing.getStats();
    return { status: 200, body: stats };
  }

  // --- Agent Chat ---

  async agentChat(body: { message: string; conversation_id?: string; history?: ConversationMessage[]; epic_id?: string; user_id?: string }): Promise<HttpResponse> {
    try {
      const result = await this.agent.chat(body.message, body.conversation_id, body.history, body.epic_id, body.user_id);
      return { status: 200, body: result };
    } catch (err) {
      return { status: 422, body: { message: err instanceof Error ? err.message : "Agent chat failed" } };
    }
  }

  // --- Sessions ---

  async listSessions(): Promise<HttpResponse> {
    const { rows } = await this.db.query(
      `SELECT s.id, s.user_id, u.name AS user_name, u.email AS user_email,
              s.ip_address, s.user_agent, s.status, s.created_at, s.last_activity, s.expires_at, s.revoked_at
       FROM user_sessions s
       JOIN users u ON u.id = s.user_id
       ORDER BY s.created_at DESC
       LIMIT 200`,
    );
    // Auto-expire old sessions in response
    const now = new Date();
    const sessions = rows.map((r: any) => ({
      ...r,
      status: r.status === "ACTIVE" && new Date(r.expires_at) < now ? "EXPIRED" : r.status,
    }));
    return { status: 200, body: sessions };
  }

  async revokeSession(sessionId: string): Promise<HttpResponse> {
    await this.db.query(
      `UPDATE user_sessions SET status = 'REVOKED', revoked_at = NOW() WHERE id = $1`,
      [sessionId],
    );
    return { status: 200, body: { message: "session revoked" } };
  }

  async revokeAllUserSessions(userId: string): Promise<HttpResponse> {
    const { rowCount } = await this.db.query(
      `UPDATE user_sessions SET status = 'REVOKED', revoked_at = NOW() WHERE user_id = $1 AND status = 'ACTIVE'`,
      [userId],
    );
    return { status: 200, body: { message: `${rowCount} sessions revoked` } };
  }

  // --- Service Health ---

  async getServiceHealth(): Promise<HttpResponse> {
    const services: Array<{
      name: string;
      status: "UP" | "DOWN" | "DEGRADED";
      latencyMs: number;
      details: Record<string, unknown>;
    }> = [];

    // 1. API (self)
    services.push({ name: "API Server", status: "UP", latencyMs: 0, details: { port: Number(process.env.PORT ?? 4010) } });

    // 2. Database
    const dbStart = Date.now();
    try {
      await this.db.query("SELECT 1");
      services.push({ name: "PostgreSQL", status: "UP", latencyMs: Date.now() - dbStart, details: {} });
    } catch (err) {
      services.push({ name: "PostgreSQL", status: "DOWN", latencyMs: Date.now() - dbStart, details: { error: err instanceof Error ? err.message : "unknown" } });
    }

    // 3. MCP Server
    const mcpPort = Number(process.env.MCP_PORT ?? 4015);
    const mcpStart = Date.now();
    try {
      const res = await fetch(`http://localhost:${mcpPort}/health`);
      const data = await res.json() as Record<string, unknown>;
      services.push({ name: "MCP Server", status: "UP", latencyMs: Date.now() - mcpStart, details: { port: mcpPort, clients: data.clients } });
    } catch {
      services.push({ name: "MCP Server", status: "DOWN", latencyMs: Date.now() - mcpStart, details: { port: mcpPort } });
    }

    // 4. Knowledge Pipeline
    try {
      const stats = await this.indexing.getStats();
      const pipelineStatus = stats.errorDocuments > 0 ? "DEGRADED" : "UP";
      services.push({
        name: "Knowledge Pipeline",
        status: pipelineStatus,
        latencyMs: 0,
        details: {
          indices: stats.totalIndices,
          documents: stats.totalDocuments,
          indexed: stats.indexedDocuments,
          pending: stats.pendingDocuments,
          errors: stats.errorDocuments,
          chunks: stats.totalChunks,
        },
      });
    } catch {
      services.push({ name: "Knowledge Pipeline", status: "DOWN", latencyMs: 0, details: {} });
    }

    // 5. LLM Provider
    try {
      const { rows } = await this.db.query(
        `SELECT name, status FROM registered_resources WHERE type = 'LLM' LIMIT 5`,
      );
      const llms = rows.map((r: any) => ({ name: r.name, status: r.status }));
      const hasActive = llms.some((l: any) => l.status === "ACTIVE");
      services.push({
        name: "LLM Provider",
        status: hasActive ? "UP" : llms.length > 0 ? "DEGRADED" : "DOWN",
        latencyMs: 0,
        details: { resources: llms },
      });
    } catch {
      services.push({ name: "LLM Provider", status: "DOWN", latencyMs: 0, details: {} });
    }

    // 6. Worker Engine
    if (this.worker) {
      const wh = this.worker.getHealth();
      try {
        const { rows: pendingJobs } = await this.db.query(`SELECT COUNT(*) AS cnt FROM worker_jobs WHERE status IN ('PENDING', 'RETRY')`);
        const { rows: failedJobs } = await this.db.query(`SELECT COUNT(*) AS cnt FROM worker_jobs WHERE status = 'FAILED'`);
        services.push({
          name: "Worker Engine",
          status: wh.status,
          latencyMs: 0,
          details: {
            uptime: Math.round(wh.uptime / 1000),
            processed: wh.jobsProcessed,
            failed: wh.jobsFailed,
            pendingJobs: Number(pendingJobs[0].cnt),
            failedJobs: Number(failedJobs[0].cnt),
            lastCycle: wh.lastCycleAt,
          },
        });
      } catch {
        services.push({ name: "Worker Engine", status: wh.status, latencyMs: 0, details: {} });
      }
    } else {
      services.push({ name: "Worker Engine", status: "DOWN", latencyMs: 0, details: { reason: "not started" } });
    }

    // 7. Active Sessions
    try {
      const { rows } = await this.db.query(`SELECT COUNT(*) AS cnt FROM user_sessions WHERE status = 'ACTIVE'`);
      services.push({
        name: "Active Sessions",
        status: "UP",
        latencyMs: 0,
        details: { count: Number(rows[0].cnt) },
      });
    } catch {
      services.push({ name: "Active Sessions", status: "UP", latencyMs: 0, details: { count: 0 } });
    }

    return { status: 200, body: services };
  }

  // --- Worker Jobs ---

  async listWorkerJobs(): Promise<HttpResponse> {
    const { rows } = await this.db.query(
      `SELECT id, type, status, priority, attempts, max_attempts, error_message, scheduled_at, started_at, completed_at, created_at
       FROM worker_jobs
       ORDER BY created_at DESC
       LIMIT 100`,
    );
    return { status: 200, body: rows };
  }

  async enqueueJob(body: { type: string; payload?: Record<string, unknown> }): Promise<HttpResponse> {
    if (!this.worker) return { status: 503, body: { message: "Worker not available" } };
    const id = await this.worker.enqueue(body.type, body.payload ?? {});
    return { status: 201, body: { id, type: body.type, status: "PENDING" } };
  }

  async getWorkerRuns(): Promise<HttpResponse> {
    const { rows } = await this.db.query(
      `SELECT * FROM worker_runs ORDER BY started_at DESC LIMIT 50`,
    );
    return { status: 200, body: rows };
  }

  // --- LLM Usage Tracking ---

  async getTokenUsageSummary(query?: { days?: number; feature?: string; model?: string }): Promise<HttpResponse> {
    const days = query?.days ?? 30;
    const conditions: string[] = [`created_at >= NOW() - INTERVAL '${days} days'`];
    const vals: unknown[] = [];
    let idx = 1;

    if (query?.feature) { conditions.push(`feature = $${idx++}`); vals.push(query.feature); }
    if (query?.model) { conditions.push(`model = $${idx++}`); vals.push(query.model); }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const [byFeature, byModel, byDay, totals] = await Promise.all([
      this.db.query(
        `SELECT feature, COUNT(*) AS calls, SUM(prompt_tokens) AS prompt_tokens, SUM(completion_tokens) AS completion_tokens, SUM(total_tokens) AS total_tokens, SUM(cost_usd) AS cost_usd
         FROM llm_usage_logs ${where} GROUP BY feature ORDER BY total_tokens DESC`,
        vals,
      ),
      this.db.query(
        `SELECT model, COUNT(*) AS calls, SUM(prompt_tokens) AS prompt_tokens, SUM(completion_tokens) AS completion_tokens, SUM(total_tokens) AS total_tokens, SUM(cost_usd) AS cost_usd
         FROM llm_usage_logs ${where} GROUP BY model ORDER BY total_tokens DESC`,
        vals,
      ),
      this.db.query(
        `SELECT DATE(created_at) AS date, COUNT(*) AS calls, SUM(total_tokens) AS total_tokens, SUM(cost_usd) AS cost_usd
         FROM llm_usage_logs ${where} GROUP BY DATE(created_at) ORDER BY date DESC LIMIT 30`,
        vals,
      ),
      this.db.query(
        `SELECT COUNT(*) AS total_calls, COALESCE(SUM(prompt_tokens), 0) AS total_prompt, COALESCE(SUM(completion_tokens), 0) AS total_completion, COALESCE(SUM(total_tokens), 0) AS total_tokens, COALESCE(SUM(cost_usd), 0) AS total_cost
         FROM llm_usage_logs ${where}`,
        vals,
      ),
    ]);

    return {
      status: 200,
      body: {
        period_days: days,
        totals: totals.rows[0],
        by_feature: byFeature.rows,
        by_model: byModel.rows,
        by_day: byDay.rows,
      },
    };
  }

  async listTokenUsageLogs(query?: { limit?: number; offset?: number; feature?: string; model?: string; provider?: string }): Promise<HttpResponse> {
    const limit = Math.min(query?.limit ?? 100, 500);
    const offset = query?.offset ?? 0;
    const conditions: string[] = [];
    const vals: unknown[] = [];
    let idx = 1;

    if (query?.feature) { conditions.push(`feature ILIKE $${idx++}`); vals.push(`%${query.feature}%`); }
    if (query?.model) { conditions.push(`model ILIKE $${idx++}`); vals.push(`%${query.model}%`); }
    if (query?.provider) { conditions.push(`provider ILIKE $${idx++}`); vals.push(`%${query.provider}%`); }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const [dataResult, countResult] = await Promise.all([
      this.db.query(
        `SELECT id, feature, model, provider, prompt_tokens, completion_tokens, total_tokens, cost_usd, epic_id, document_id, created_at
         FROM llm_usage_logs ${where} ORDER BY created_at DESC LIMIT $${idx} OFFSET $${idx + 1}`,
        [...vals, limit, offset],
      ),
      this.db.query(`SELECT COUNT(*) AS total FROM llm_usage_logs ${where}`, vals),
    ]);

    return {
      status: 200,
      body: {
        items: dataResult.rows,
        total: Number(countResult.rows[0]?.total ?? 0),
        limit,
        offset,
      },
    };
  }

  // --- LLM Pricing Config ---

  async listPricingConfig(): Promise<HttpResponse> {
    const { rows } = await this.db.query(
      `SELECT id, model_name, provider, input_cost_per_1k, output_cost_per_1k, is_active, created_at, updated_at
       FROM llm_pricing_config ORDER BY provider, model_name`,
    );
    return { status: 200, body: rows };
  }

  async createPricingConfig(body: { model_name: string; provider?: string; input_cost_per_1k: number; output_cost_per_1k: number }): Promise<HttpResponse> {
    const id = randomUUID();
    await this.db.query(
      `INSERT INTO llm_pricing_config (id, model_name, provider, input_cost_per_1k, output_cost_per_1k) VALUES ($1, $2, $3, $4, $5)`,
      [id, body.model_name, body.provider ?? "OpenAI", body.input_cost_per_1k, body.output_cost_per_1k],
    );
    return { status: 201, body: { id, model_name: body.model_name, provider: body.provider ?? "OpenAI", input_cost_per_1k: body.input_cost_per_1k, output_cost_per_1k: body.output_cost_per_1k, is_active: true } };
  }

  async updatePricingConfig(id: string, body: { model_name?: string; provider?: string; input_cost_per_1k?: number; output_cost_per_1k?: number; is_active?: boolean }): Promise<HttpResponse> {
    const sets: string[] = ["updated_at = NOW()"];
    const vals: unknown[] = [];
    let idx = 1;
    if (body.model_name !== undefined) { sets.push(`model_name = $${idx++}`); vals.push(body.model_name); }
    if (body.provider !== undefined) { sets.push(`provider = $${idx++}`); vals.push(body.provider); }
    if (body.input_cost_per_1k !== undefined) { sets.push(`input_cost_per_1k = $${idx++}`); vals.push(body.input_cost_per_1k); }
    if (body.output_cost_per_1k !== undefined) { sets.push(`output_cost_per_1k = $${idx++}`); vals.push(body.output_cost_per_1k); }
    if (body.is_active !== undefined) { sets.push(`is_active = $${idx++}`); vals.push(body.is_active); }
    vals.push(id);
    await this.db.query(`UPDATE llm_pricing_config SET ${sets.join(", ")} WHERE id = $${idx}`, vals);
    return { status: 200, body: { message: "updated" } };
  }

  async deletePricingConfig(id: string): Promise<HttpResponse> {
    await this.db.query(`DELETE FROM llm_pricing_config WHERE id = $1`, [id]);
    return { status: 200, body: { message: "deleted" } };
  }

  // --- User-Scoped Endpoints (Product Portal) ---

  async getUserEpics(userId: string): Promise<HttpResponse> {
    // Look up user name for owner matching (owner is stored as name, not UUID)
    const { rows: userRows } = await this.db.query(`SELECT name FROM users WHERE id = $1`, [userId]);
    const userName = userRows[0]?.name as string | undefined;

    const { rows } = await this.db.query(
      `SELECT * FROM epics WHERE created_by = $1 OR owner = $2 ORDER BY updated_at DESC`,
      [userId, userName ?? ""],
    );
    return { status: 200, body: rows.map((r: any) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      marketOpportunity: r.market_opportunity ?? undefined,
      customerProblem: r.customer_problem ?? undefined,
      strategyAlignment: r.strategy_alignment ?? undefined,
      initiativeType: r.initiative_type ?? undefined,
      targetMarket: r.target_market ?? undefined,
      customerSegment: r.customer_segment ?? undefined,
      countryRegion: r.country_region ?? undefined,
      estimatedRevenue: r.estimated_revenue != null ? Number(r.estimated_revenue) : undefined,
      competitors: r.competitors ?? undefined,
      priority: r.priority ?? "MEDIUM",
      stage: r.stage,
      maturityScore: Number(r.maturity_score),
      owner: r.owner ?? undefined,
      department: r.department ?? undefined,
      createdBy: r.created_by,
      createdAt: new Date(r.created_at).toISOString(),
      updatedAt: new Date(r.updated_at).toISOString(),
    })) };
  }

  async getUserPendingApprovals(userId: string): Promise<HttpResponse> {
    const { rows } = await this.db.query(
      `SELECT a.id, a.epic_id, a.department, a.status, a.comments, a.approved_by, a.approved_at,
              e.title AS epic_title, e.stage AS epic_stage, e.maturity_score
       FROM approvals a
       JOIN epics e ON e.id = a.epic_id
       WHERE a.status = 'PENDING'
       ORDER BY e.updated_at DESC`,
    );
    return { status: 200, body: rows };
  }

  async getUserDashboard(userId: string): Promise<HttpResponse> {
    const [epicsByStage, pendingApprovals, recentEpics, initiatives] = await Promise.all([
      this.db.query(
        `SELECT stage, COUNT(*) AS count FROM epics WHERE created_by = $1 GROUP BY stage`,
        [userId],
      ),
      this.db.query(
        `SELECT COUNT(*) AS count FROM approvals WHERE status = 'PENDING'`,
      ),
      this.db.query(
        `SELECT id, title, stage, maturity_score, updated_at
         FROM epics WHERE created_by = $1 ORDER BY updated_at DESC LIMIT 5`,
        [userId],
      ),
      this.db.query(
        `SELECT COUNT(*) AS count FROM initiatives WHERE status = 'ACTIVE'`,
      ),
    ]);

    const totalEpics = epicsByStage.rows.reduce((sum: number, r: any) => sum + Number(r.count), 0);

    return {
      status: 200,
      body: {
        my_epics_total: totalEpics,
        my_epics_by_stage: epicsByStage.rows,
        pending_approvals: Number(pendingApprovals.rows[0]?.count ?? 0),
        active_initiatives: Number(initiatives.rows[0]?.count ?? 0),
        recent_epics: recentEpics.rows,
      },
    };
  }

  async getUserAnalytics(userId: string): Promise<HttpResponse> {
    const [epicStats, approvalStats, stageFlow, aiStats] = await Promise.all([
      this.db.query(
        `SELECT COUNT(*) AS total_created,
                COUNT(*) FILTER (WHERE stage = 'INITIATIVE_BOARD') AS launched,
                COUNT(*) FILTER (WHERE stage = 'DECISION') AS in_decision,
                AVG(maturity_score) AS avg_maturity
         FROM epics WHERE created_by = $1`,
        [userId],
      ),
      this.db.query(
        `SELECT a.status, COUNT(*) AS count
         FROM approvals a
         JOIN epics e ON e.id = a.epic_id
         WHERE e.created_by = $1
         GROUP BY a.status`,
        [userId],
      ),
      this.db.query(
        `SELECT stage, COUNT(*) AS count FROM epics WHERE created_by = $1 GROUP BY stage ORDER BY count DESC`,
        [userId],
      ),
      this.db.query(
        `SELECT COUNT(*) AS assessments, AVG(score) AS avg_score
         FROM ai_assessments WHERE epic_id IN (SELECT id FROM epics WHERE created_by = $1)`,
        [userId],
      ),
    ]);

    const approvalMap: Record<string, number> = {};
    for (const r of approvalStats.rows as any[]) approvalMap[r.status] = Number(r.count);

    const es = epicStats.rows[0] as any;
    const ai = aiStats.rows[0] as any;

    return {
      status: 200,
      body: {
        epics: {
          total_created: Number(es?.total_created ?? 0),
          launched: Number(es?.launched ?? 0),
          in_decision: Number(es?.in_decision ?? 0),
          avg_maturity: Number(Number(es?.avg_maturity ?? 0).toFixed(1)),
        },
        approvals: {
          approved: approvalMap["APPROVED"] ?? 0,
          rejected: approvalMap["REJECTED"] ?? 0,
          pending: approvalMap["PENDING"] ?? 0,
          request_changes: approvalMap["REQUEST_CHANGES"] ?? 0,
        },
        stage_distribution: stageFlow.rows,
        ai: {
          assessments: Number(ai?.assessments ?? 0),
          avg_score: Number(Number(ai?.avg_score ?? 0).toFixed(1)),
        },
      },
    };
  }

  // --- Audit Trail ---

  async listAuditTrail(query?: { limit?: number; offset?: number; action?: string; entity_type?: string; actor_id?: string; from?: string; to?: string }): Promise<HttpResponse> {
    const limit = Math.min(query?.limit ?? 50, 500);
    const offset = query?.offset ?? 0;
    const conditions: string[] = [];
    const vals: unknown[] = [];
    let idx = 1;

    if (query?.action) { conditions.push(`action = $${idx++}`); vals.push(query.action); }
    if (query?.entity_type) { conditions.push(`entity_type = $${idx++}`); vals.push(query.entity_type); }
    if (query?.actor_id) { conditions.push(`actor_id = $${idx++}`); vals.push(query.actor_id); }
    if (query?.from) { conditions.push(`created_at >= $${idx++}`); vals.push(query.from); }
    if (query?.to) { conditions.push(`created_at <= $${idx++}`); vals.push(query.to); }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const [dataResult, countResult] = await Promise.all([
      this.db.query(
        `SELECT id, actor_id, actor_name, action, entity_type, entity_id, entity_name, details, ip_address, created_at
         FROM audit_trail ${where} ORDER BY created_at DESC LIMIT $${idx} OFFSET $${idx + 1}`,
        [...vals, limit, offset],
      ),
      this.db.query(`SELECT COUNT(*) AS total FROM audit_trail ${where}`, vals),
    ]);

    return {
      status: 200,
      body: {
        items: dataResult.rows,
        total: Number(countResult.rows[0]?.total ?? 0),
        limit,
        offset,
      },
    };
  }

  async getAuditActions(): Promise<HttpResponse> {
    const { rows } = await this.db.query(
      `SELECT DISTINCT action FROM audit_trail ORDER BY action`,
    );
    return { status: 200, body: rows.map((r: { action: string }) => r.action) };
  }

  async getAuditEntityTypes(): Promise<HttpResponse> {
    const { rows } = await this.db.query(
      `SELECT DISTINCT entity_type FROM audit_trail ORDER BY entity_type`,
    );
    return { status: 200, body: rows.map((r: { entity_type: string }) => r.entity_type) };
  }

  async recordAudit(entry: { actor_id?: string; actor_name?: string; action: string; entity_type: string; entity_id?: string; entity_name?: string; details?: Record<string, unknown>; ip_address?: string }): Promise<void> {
    await this.db.query(
      `INSERT INTO audit_trail (actor_id, actor_name, action, entity_type, entity_id, entity_name, details, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [entry.actor_id ?? null, entry.actor_name ?? null, entry.action, entry.entity_type, entry.entity_id ?? null, entry.entity_name ?? null, JSON.stringify(entry.details ?? {}), entry.ip_address ?? null],
    );
  }

  // --- System Metrics ---

  async getSystemMetrics(): Promise<HttpResponse> {
    const results = await Promise.all([
      this.db.query(`SELECT COUNT(*) AS total FROM epics`),
      this.db.query(`SELECT COUNT(*) AS total FROM initiatives`),
      this.db.query(`SELECT COUNT(*) AS total FROM users`),
      this.db.query(`SELECT COUNT(*) AS total FROM resource_access_logs`),
      this.db.query(`SELECT COUNT(*) AS total FROM knowledge_items`),
      this.db.query(`SELECT COUNT(*) AS total FROM skills`),
      this.db.query(`SELECT COUNT(*) AS total FROM taxonomy_items`),
      this.db.query(`SELECT stage, COUNT(*) AS count FROM epics GROUP BY stage`),
    ]);

    return {
      status: 200,
      body: {
        totals: {
          epics: Number(results[0].rows[0]?.total ?? 0),
          initiatives: Number(results[1].rows[0]?.total ?? 0),
          users: Number(results[2].rows[0]?.total ?? 0),
          accessLogs: Number(results[3].rows[0]?.total ?? 0),
          knowledgeItems: Number(results[4].rows[0]?.total ?? 0),
          skills: Number(results[5].rows[0]?.total ?? 0),
          taxonomyItems: Number(results[6].rows[0]?.total ?? 0),
        },
        epicsByStage: results[7].rows,
      },
    };
  }

  // --- Branding Config ---

  async getBranding(): Promise<HttpResponse> {
    const { rows } = await this.db.query(
      `SELECT logo_url, logo_url_dark, logo_url_light, btn_gradient_start, btn_gradient_end, border_color, company_name, app_name, updated_at FROM branding_config WHERE id = 'default'`,
    );
    if (rows.length === 0) {
      return { status: 200, body: { logo_url: "", logo_url_dark: "", logo_url_light: "", btn_gradient_start: "#BFA15F", btn_gradient_end: "#BFA15F", border_color: "#27272A", company_name: "", app_name: "" } };
    }
    return { status: 200, body: rows[0] };
  }

  async updateBranding(body: { logo_url?: string; btn_gradient_start?: string; btn_gradient_end?: string; border_color?: string; company_name?: string; app_name?: string }): Promise<HttpResponse> {
    const sets: string[] = ["updated_at = NOW()"];
    const vals: unknown[] = [];
    let idx = 1;
    if (body.logo_url !== undefined) { sets.push(`logo_url = $${idx++}`); vals.push(body.logo_url); }
    if (body.btn_gradient_start !== undefined) { sets.push(`btn_gradient_start = $${idx++}`); vals.push(body.btn_gradient_start); }
    if (body.btn_gradient_end !== undefined) { sets.push(`btn_gradient_end = $${idx++}`); vals.push(body.btn_gradient_end); }
    if (body.border_color !== undefined) { sets.push(`border_color = $${idx++}`); vals.push(body.border_color); }
    if (body.company_name !== undefined) { sets.push(`company_name = $${idx++}`); vals.push(body.company_name); }
    if (body.app_name !== undefined) { sets.push(`app_name = $${idx++}`); vals.push(body.app_name); }
    await this.db.query(`UPDATE branding_config SET ${sets.join(", ")} WHERE id = 'default'`, vals);
    return this.getBranding();
  }

  async uploadLogo(fileBuffer: Buffer, filename: string): Promise<HttpResponse> {
    const ext = filename.split(".").pop()?.toLowerCase() ?? "png";
    const allowed = ["png", "jpg", "jpeg", "svg", "webp"];
    if (!allowed.includes(ext)) {
      return { status: 422, body: { message: `Invalid file type: .${ext}. Allowed: ${allowed.join(", ")}` } };
    }
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const sharp = (await import("sharp")).default;
    const dir = path.join(process.cwd(), "public", "uploads");
    await fs.mkdir(dir, { recursive: true });

    const ts = Date.now();

    // Convert to PNG with alpha for processing
    const pngBuffer = await sharp(fileBuffer).png().toBuffer();

    // Generate negated version
    const negatedBuffer = await sharp(pngBuffer)
      .ensureAlpha()
      .negate({ alpha: false })
      .toBuffer();

    // Detect brightness of original to decide which goes where
    const stats = await sharp(pngBuffer).stats();
    const avgBrightness = stats.channels.slice(0, 3).reduce((sum, ch) => sum + ch.mean, 0) / 3;
    const isOriginalLight = avgBrightness > 128;

    // For dark backgrounds → need light/white logo
    // For light backgrounds → need dark/black logo
    const forDarkBg = isOriginalLight ? pngBuffer : negatedBuffer;
    const forLightBg = isOriginalLight ? negatedBuffer : pngBuffer;

    const darkName = `logo-dark-${ts}.png`;
    const lightName = `logo-light-${ts}.png`;
    await fs.writeFile(path.join(dir, darkName), forDarkBg);
    await fs.writeFile(path.join(dir, lightName), forLightBg);

    const darkUrl = `/uploads/${darkName}`;
    const lightUrl = `/uploads/${lightName}`;

    await this.db.query(
      `UPDATE branding_config SET logo_url = $1, logo_url_dark = $1, logo_url_light = $2, updated_at = NOW() WHERE id = 'default'`,
      [darkUrl, lightUrl]
    );

    return { status: 200, body: { logo_url: darkUrl, logo_url_dark: darkUrl, logo_url_light: lightUrl } };
  }
}
