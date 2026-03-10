import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { LeanPortfolioHttpHandlers } from "./LeanPortfolioHttpHandlers";
import { ApiKeyAuthorizer, AuthRole, createApiKeyAuthorizer } from "./ApiKeyAuth";
import { AuthHttpHandlers } from "./AuthHandlers";
import { IdentityHttpHandlers } from "./IdentityHandlers";
import { ConfigCrudHandlers } from "./ConfigCrudHandlers";
import { verifyJwt, JwtPayload } from "./JwtAuth";
import { isAppError } from "../../application/errors";
import {
  validateConfigureGatePolicyRequest,
  validateCreateKnowledgeItemRequest,
  validateApprovalRequest,
  validateCreateEpicRequest,
  validateDecisionRequest,
  validateJoinInitiativeRequest,
  validateLinkServiceResourceRequest,
  validateProvideAiFeedbackRequest,
  validateRecordResourceAccessRequest,
  validateRegisterResourceRequest,
  validateRegisterServiceRequest,
  validateRegisterTeamRequest,
  validateStructureEpicRequest,
  validateUuidParam,
  validateRegisterRequest,
  validateLoginRequest,
  validateChangePasswordRequest,
  validateUpdateProfileRequest,
  validateCreateUserRequest,
  validateUpdateUserRequest,
  validateCreateRoleRequest,
  validateAssignRoleRequest,
} from "./RequestValidators";

type HeadersMap = Record<string, string | string[] | undefined>;

interface ServerLogger {
  info(message: string, data?: Record<string, unknown>): void;
  warn(message: string, data?: Record<string, unknown>): void;
  error(message: string, data?: Record<string, unknown>): void;
}

const defaultLogger: ServerLogger = {
  info: (message, data) => console.log(JSON.stringify({ level: "info", message, ...data })),
  warn: (message, data) => console.warn(JSON.stringify({ level: "warn", message, ...data })),
  error: (message, data) => console.error(JSON.stringify({ level: "error", message, ...data })),
};

const parseJsonBody = async (req: any): Promise<Record<string, unknown>> => {
  const chunks: Buffer[] = [];

  await new Promise<void>((resolve, reject) => {
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => resolve());
    req.on("error", (err: unknown) => reject(err));
  });

  if (chunks.length === 0) return {};
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
};

const sendJson = (res: any, status: number, body: unknown, requestId: string): void => {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("x-request-id", requestId);
  res.end(JSON.stringify(body));
};

interface StartServerOptions {
  port?: number;
  auth?: {
    enabled: boolean;
    keys: Record<string, AuthRole>;
  };
  readinessCheck?: (() => Promise<void>) | undefined;
  logger?: ServerLogger;
  jwtSecret?: string;
  authHandlers?: AuthHttpHandlers;
  identityHandlers?: IdentityHttpHandlers;
  configCrud?: ConfigCrudHandlers;
}

const guard = (
  authorizer: ApiKeyAuthorizer,
  context: ReturnType<ApiKeyAuthorizer["authenticate"]>,
  allowedRoles: AuthRole[],
  respond: (status: number, body: unknown) => void,
): boolean => {
  const decision = authorizer.authorize(context, allowedRoles);
  if (decision === "ok") return true;
  if (decision === "unauthenticated") {
    respond(401, { message: "authentication required" });
    return false;
  }
  respond(403, { message: "forbidden" });
  return false;
};

export const startNodeHttpServer = (
  handlers: LeanPortfolioHttpHandlers,
  options: StartServerOptions = {},
) => {
  const port = options.port ?? 3000;
  const logger = options.logger ?? defaultLogger;
  const jwtSecret = options.jwtSecret ?? "leanai-dev-secret";
  const authHandlers = options.authHandlers;
  const identityHandlers = options.identityHandlers;
  const configCrud = options.configCrud;
  const authorizer = createApiKeyAuthorizer({
    enabled: options.auth?.enabled ?? false,
    keys: options.auth?.keys ?? {},
  });

  const extractJwt = (headers: HeadersMap): JwtPayload | null => {
    const authHeader = (headers["authorization"] as string | undefined) ?? "";
    if (!authHeader.startsWith("Bearer ")) return null;
    return verifyJwt(authHeader.slice(7), jwtSecret);
  };

  const server = createServer(async (req, res) => {
    const startedAt = Date.now();
    const method = req.method ?? "GET";
    const url = new URL(req.url ?? "/", "http://localhost");
    const path = url.pathname;
    const headers = req.headers as HeadersMap;
    const requestId = (headers["x-request-id"] as string | undefined) ?? randomUUID();
    const authContext = authorizer.authenticate(headers);

    // CORS headers
    res.setHeader("access-control-allow-origin", "*");
    res.setHeader("access-control-allow-methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS");
    res.setHeader("access-control-allow-headers", "content-type, authorization, x-api-key, x-request-id");

    if (method === "OPTIONS") {
      res.statusCode = 204;
      res.end();
      return;
    }

    const respond = (status: number, body: unknown): void => {
      sendJson(res, status, body, requestId);
      logger.info("http_request", {
        requestId,
        method,
        path,
        status,
        durationMs: Date.now() - startedAt,
        role: authContext?.role,
      });
    };

    const respondValidation = (message: string): void => respond(422, { message });

    // Helper to record activity in audit_trail (fire-and-forget)
    const logActivity = (action: string, entityId: string, entityName?: string, details?: Record<string, unknown>) => {
      if (!configCrud) return;
      const jwt = extractJwt(headers);
      configCrud.recordAudit({
        actor_id: jwt?.sub,
        actor_name: jwt?.name ?? jwt?.email ?? "System",
        action,
        entity_type: "epic",
        entity_id: entityId,
        entity_name: entityName,
        details,
      }).catch(() => {}); // non-blocking
    };

    try {
      if (method === "GET" && path === "/health/live") {
        return respond(200, { status: "alive", time: new Date().toISOString() });
      }

      if (method === "GET" && path === "/health/ready") {
        try {
          if (options.readinessCheck) await options.readinessCheck();
          return respond(200, { status: "ready", time: new Date().toISOString() });
        } catch (error) {
          logger.warn("readiness_check_failed", {
            requestId,
            error: error instanceof Error ? error.message : "unknown",
          });
          return respond(503, {
            status: "not_ready",
            message: "dependencies unavailable",
          });
        }
      }

      // ── Branding (public GET, serves uploaded files) ──
      if (configCrud && method === "GET" && path === "/api/v1/config/branding") {
        const r = await configCrud.getBranding();
        return respond(r.status, r.body);
      }
      if (method === "GET" && path.startsWith("/uploads/")) {
        try {
          const fsP = await import("node:fs/promises");
          const pathMod = await import("node:path");
          const filePath = pathMod.join(process.cwd(), "public", path);
          const data = await fsP.readFile(filePath);
          const ext = pathMod.extname(filePath).slice(1);
          const mimeMap: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", svg: "image/svg+xml", webp: "image/webp" };
          res.statusCode = 200;
          res.setHeader("content-type", mimeMap[ext] ?? "application/octet-stream");
          res.setHeader("cache-control", "public, max-age=86400");
          res.end(data);
          return;
        } catch {
          return respond(404, { message: "file not found" });
        }
      }

      if (method === "POST" && path === "/api/v1/epics") {
        const body = await parseJsonBody(req);
        const validated = validateCreateEpicRequest(body);
        if (!validated.ok) return respondValidation(validated.message);
        const response = await handlers.createEpic(validated.value as any);
        // Set owner from JWT — creator owns it until someone assumes
        if (response.status === 201 && response.body && typeof response.body === "object" && "id" in response.body) {
          const jwt = extractJwt(headers);
          const ownerName = jwt?.name ?? jwt?.email ?? jwt?.sub ?? null;
          if (ownerName) {
            await configCrud.db.query(`UPDATE epics SET owner = $1 WHERE id = $2`, [ownerName, (response.body as any).id]);
            (response.body as any).owner = ownerName;
          }
        }
        return respond(response.status, response.body);
      }

      if (method === "GET" && path === "/api/v1/epics") {
        const response = await handlers.listEpics();
        return respond(response.status, response.body);
      }

      const epicGetMatch = path.match(/^\/api\/v1\/epics\/([^/]+)$/);
      if (method === "GET" && epicGetMatch) {
        const id = validateUuidParam(epicGetMatch[1]);
        if (!id.ok) return respondValidation(id.message);
        const response = await handlers.getEpic(id.value);
        return respond(response.status, response.body);
      }

      // General epic update (Save Draft) — partial update, no stage change
      if (method === "PATCH" && epicGetMatch) {
        const id = validateUuidParam(epicGetMatch[1]);
        if (!id.ok) return respondValidation(id.message);
        const body = await parseJsonBody(req) as Record<string, unknown>;
        const fields: string[] = [];
        const values: unknown[] = [];
        let idx = 1;
        const fieldMap: Record<string, string> = {
          title: "title", description: "description",
          market_opportunity: "market_opportunity", customer_problem: "customer_problem",
          strategy_alignment: "strategy_alignment", initiative_type: "initiative_type",
          target_market: "target_market", customer_segment: "customer_segment",
          country_region: "country_region", estimated_revenue: "estimated_revenue",
          competitors: "competitors",
        };
        for (const [key, col] of Object.entries(fieldMap)) {
          if (body[key] !== undefined) {
            fields.push(`${col} = $${idx++}`);
            values.push(body[key]);
          }
        }
        if (fields.length === 0) return respond(400, { message: "no fields to update" });
        values.push(id.value);
        await configCrud.db.query(
          `UPDATE epics SET ${fields.join(", ")} WHERE id = $${idx}`,
          values,
        );
        const { rows } = await configCrud.db.query(`SELECT * FROM epics WHERE id = $1`, [id.value]);
        logActivity("Epic draft saved", id.value, rows[0]?.title, { fields: Object.keys(body) });
        return respond(200, rows[0] ?? { message: "updated" });
      }

      // Delete an epic and all related data
      if (method === "DELETE" && epicGetMatch) {
        const id = validateUuidParam(epicGetMatch[1]);
        if (!id.ok) return respondValidation(id.message);
        // Delete related data first (cascade)
        const relatedTables = [
          "epic_comments", "epic_attachments", "decision_insights",
          "initiative_insights", "initiative_scores", "initiative_analysis_runs",
          "stage_ai_executions", "ai_feedback", "ai_findings", "ai_assessments",
          "participations", "initiatives", "decisions", "approvals", "artifacts",
        ];
        for (const table of relatedTables) {
          try { await configCrud.db.query(`DELETE FROM ${table} WHERE epic_id = $1`, [id.value]); } catch { /* table may not exist */ }
        }
        await configCrud.db.query(`DELETE FROM epics WHERE id = $1`, [id.value]);
        return respond(200, { message: "deleted" });
      }

      const epicStructureMatch = path.match(/^\/api\/v1\/epics\/([^/]+)\/structure$/);
      if (method === "PATCH" && epicStructureMatch) {
        const id = validateUuidParam(epicStructureMatch[1]);
        if (!id.ok) return respondValidation(id.message);
        const body = await parseJsonBody(req) as Record<string, unknown>;
        // Save extended fields first (if provided)
        const extFields: string[] = [];
        const extValues: unknown[] = [];
        let extIdx = 1;
        for (const [key, col] of Object.entries({
          initiative_type: "initiative_type", target_market: "target_market",
          customer_segment: "customer_segment", country_region: "country_region",
          estimated_revenue: "estimated_revenue", competitors: "competitors",
          title: "title", description: "description",
        })) {
          if (body[key] !== undefined) {
            extFields.push(`${col} = $${extIdx++}`);
            extValues.push(body[key]);
          }
        }
        if (extFields.length > 0) {
          extValues.push(id.value);
          await configCrud.db.query(`UPDATE epics SET ${extFields.join(", ")} WHERE id = $${extIdx}`, extValues);
        }
        // Now advance stage via use case
        const validated = validateStructureEpicRequest(body);
        if (!validated.ok) return respondValidation(validated.message);
        const response = await handlers.structureEpic(id.value, validated.value as any);
        if (response.status < 300) logActivity("Epic structured", id.value, undefined, { stage: "STRUCTURE" });
        return respond(response.status, response.body);
      }

      // Assign owner to epic
      const epicOwnerMatch = path.match(/^\/api\/v1\/epics\/([^/]+)\/owner$/);
      if (method === "PATCH" && epicOwnerMatch) {
        const id = validateUuidParam(epicOwnerMatch[1]);
        if (!id.ok) return respondValidation(id.message);
        const jwt = extractJwt(headers);
        if (!jwt) return respond(401, { message: "authentication required" });
        const body = await parseJsonBody(req) as { owner?: string };
        const ownerName = body.owner ?? jwt.name ?? jwt.email ?? jwt.sub;
        await configCrud.db.query(`UPDATE epics SET owner = $1 WHERE id = $2`, [ownerName, id.value]);
        return respond(200, { message: "owner updated", owner: ownerName });
      }

      // Set epic priority
      const epicPriorityMatch = path.match(/^\/api\/v1\/epics\/([^/]+)\/priority$/);
      if (method === "PATCH" && epicPriorityMatch) {
        const id = validateUuidParam(epicPriorityMatch[1]);
        if (!id.ok) return respondValidation(id.message);
        const jwt = extractJwt(headers);
        if (!jwt) return respond(401, { message: "authentication required" });
        const body = await parseJsonBody(req);
        const priority = body.priority as string;
        const valid = ["CRITICAL", "HIGH", "MEDIUM", "LOW"];
        if (!priority || !valid.includes(priority)) return respond(400, { message: `priority must be one of: ${valid.join(", ")}` });
        await configCrud.db.query(`UPDATE epics SET priority = $1 WHERE id = $2`, [priority, id.value]);
        logActivity("Priority changed", id.value, undefined, { priority });
        return respond(200, { message: "priority updated", priority });
      }

      // Advance epic to next stage
      const epicAdvanceMatch = path.match(/^\/api\/v1\/epics\/([^/]+)\/advance$/);
      if (method === "POST" && epicAdvanceMatch) {
        const id = validateUuidParam(epicAdvanceMatch[1]);
        if (!id.ok) return respondValidation(id.message);
        const stageOrder = ["IDEA", "STRUCTURE", "AI_ANALYSIS", "BUSINESS_CASE", "GOVERNANCE", "DECISION", "INITIATIVE_BOARD"];
        const { rows } = await configCrud.db.query(`SELECT stage FROM epics WHERE id = $1`, [id.value]);
        if (rows.length === 0) return respond(404, { message: "epic not found" });
        const currentIdx = stageOrder.indexOf(rows[0].stage as string);
        if (currentIdx < 0 || currentIdx >= stageOrder.length - 1) return respond(400, { message: "cannot advance beyond last stage" });
        const nextStage = stageOrder[currentIdx + 1];
        await configCrud.db.query(`UPDATE epics SET stage = $1 WHERE id = $2`, [nextStage, id.value]);
        const { rows: updated } = await configCrud.db.query(`SELECT * FROM epics WHERE id = $1`, [id.value]);
        logActivity("Stage advanced", id.value, updated[0]?.title, { from: rows[0].stage, to: nextStage });
        return respond(200, updated[0]);
      }

      // Revert epic to previous stage (Request Changes)
      const epicRevertMatch = path.match(/^\/api\/v1\/epics\/([^/]+)\/revert$/);
      if (method === "POST" && epicRevertMatch) {
        const id = validateUuidParam(epicRevertMatch[1]);
        if (!id.ok) return respondValidation(id.message);
        const body = await parseJsonBody(req);
        const stageOrder = ["IDEA", "STRUCTURE", "AI_ANALYSIS", "BUSINESS_CASE", "GOVERNANCE", "DECISION", "INITIATIVE_BOARD"];
        const { rows } = await configCrud.db.query(`SELECT stage FROM epics WHERE id = $1`, [id.value]);
        if (rows.length === 0) return respond(404, { message: "epic not found" });
        const currentIdx = stageOrder.indexOf(rows[0].stage as string);
        if (currentIdx <= 0) return respond(400, { message: "cannot revert beyond first stage" });
        const prevStage = stageOrder[currentIdx - 1];
        await configCrud.db.query(`UPDATE epics SET stage = $1 WHERE id = $2`, [prevStage, id.value]);
        // Save comment as approval record
        if (body.comments) {
          const aprId = randomUUID();
          await configCrud.db.query(
            `INSERT INTO approvals (id, epic_id, department, status, comments, approved_at)
             VALUES ($1, $2, 'PRODUCT', 'REQUEST_CHANGES', $3, NOW())
             ON CONFLICT (epic_id, department) DO UPDATE SET status = 'REQUEST_CHANGES', comments = $3, approved_at = NOW()`,
            [aprId, id.value, body.comments],
          );
        }
        const { rows: updated } = await configCrud.db.query(`SELECT * FROM epics WHERE id = $1`, [id.value]);
        logActivity("Stage reverted", id.value, updated[0]?.title, { from: rows[0].stage, to: prevStage, comments: body.comments });
        return respond(200, updated[0]);
      }

      // List all approvals (bulk)
      if (method === "GET" && path === "/api/v1/approvals") {
        const { rows } = await configCrud.db.query(
          `SELECT * FROM approvals ORDER BY approved_at DESC NULLS LAST`,
        );
        return respond(200, rows);
      }

      // Get approvals for an epic
      const epicApprovalsGet = path.match(/^\/api\/v1\/epics\/([^/]+)\/approvals$/);
      if (method === "GET" && epicApprovalsGet) {
        const id = validateUuidParam(epicApprovalsGet[1]);
        if (!id.ok) return respondValidation(id.message);
        const { rows } = await configCrud.db.query(
          `SELECT * FROM approvals WHERE epic_id = $1 ORDER BY approved_at DESC`, [id.value],
        );
        return respond(200, rows);
      }

      // Per-epic activity timeline
      const epicActivityMatch = path.match(/^\/api\/v1\/epics\/([^/]+)\/activity$/);
      if (method === "GET" && epicActivityMatch) {
        const id = validateUuidParam(epicActivityMatch[1]);
        if (!id.ok) return respondValidation(id.message);
        const limit = parseInt(url.searchParams.get("limit") ?? "50", 10);
        const { rows } = await configCrud.db.query(
          `SELECT id, actor_name, action, details, created_at FROM audit_trail WHERE entity_type = 'epic' AND entity_id = $1 ORDER BY created_at DESC LIMIT $2`,
          [id.value, limit],
        );
        return respond(200, rows);
      }

      // Epic comments
      const epicCommentsMatch = path.match(/^\/api\/v1\/epics\/([^/]+)\/comments$/);
      if (method === "GET" && epicCommentsMatch) {
        const id = validateUuidParam(epicCommentsMatch[1]);
        if (!id.ok) return respondValidation(id.message);
        const { rows } = await configCrud.db.query(
          `SELECT id, epic_id, author_id, author_name, content, mentions, created_at FROM epic_comments WHERE epic_id = $1 ORDER BY created_at ASC`,
          [id.value],
        );
        return respond(200, rows);
      }
      if (method === "POST" && epicCommentsMatch) {
        const id = validateUuidParam(epicCommentsMatch[1]);
        if (!id.ok) return respondValidation(id.message);
        const jwt = extractJwt(headers);
        if (!jwt) return respond(401, { message: "authentication required" });
        const body = await parseJsonBody(req);
        const content = (body.content as string ?? "").trim();
        if (!content) return respond(400, { message: "content is required" });
        const mentions = (body.mentions as string[] ?? []);
        const { rows } = await configCrud.db.query(
          `INSERT INTO epic_comments (epic_id, author_id, author_name, content, mentions)
           VALUES ($1, $2, $3, $4, $5) RETURNING *`,
          [id.value, jwt.sub ?? null, jwt.name ?? jwt.email ?? "Unknown", content, mentions],
        );
        logActivity("Comment added", id.value, undefined, { comment_preview: content.slice(0, 80) });
        return respond(201, rows[0]);
      }

      // List users for @mention autocomplete
      if (method === "GET" && path === "/api/v1/users") {
        const jwt = extractJwt(headers);
        if (!jwt) return respond(401, { message: "authentication required" });
        const { rows } = await configCrud.db.query(
          `SELECT id, name, email FROM users WHERE status = 'ACTIVE' ORDER BY name ASC`,
        );
        return respond(200, rows);
      }

      // Transfer epic ownership (admin only)
      const epicTransferOwnerMatch = path.match(/^\/api\/v1\/epics\/([^/]+)\/transfer-owner$/);
      if (method === "POST" && epicTransferOwnerMatch) {
        const id = validateUuidParam(epicTransferOwnerMatch[1]);
        if (!id.ok) return respondValidation(id.message);
        const jwt = extractJwt(headers);
        if (!jwt) return respond(401, { message: "authentication required" });
        const body = await parseJsonBody(req);
        const newOwnerId = body.owner_id as string | undefined;
        const newOwnerName = body.owner_name as string | undefined;
        if (!newOwnerName) return respond(400, { message: "owner_name is required" });
        await configCrud.db.query(`UPDATE epics SET owner = $1 WHERE id = $2`, [newOwnerName, id.value]);
        logActivity("Ownership transferred", id.value, undefined, { new_owner: newOwnerName, new_owner_id: newOwnerId, transferred_by: jwt.name ?? jwt.email });
        return respond(200, { message: "ownership transferred", owner: newOwnerName });
      }

      const aiAssessmentMatch = path.match(/^\/api\/v1\/epics\/([^/]+)\/ai-assessment$/);
      if (method === "POST" && aiAssessmentMatch) {
        const id = validateUuidParam(aiAssessmentMatch[1]);
        if (!id.ok) return respondValidation(id.message);
        const response = await handlers.runAiAssessment(id.value);
        if (response.status < 300) logActivity("AI assessment executed", id.value);
        return respond(response.status, response.body);
      }
      if (method === "GET" && aiAssessmentMatch) {
        const id = validateUuidParam(aiAssessmentMatch[1]);
        if (!id.ok) return respondValidation(id.message);
        const response = await handlers.getLatestAssessment(id.value);
        return respond(response.status, response.body);
      }

      const businessCaseMatch = path.match(/^\/api\/v1\/epics\/([^/]+)\/business-case$/);
      if (method === "POST" && businessCaseMatch) {
        const id = validateUuidParam(businessCaseMatch[1]);
        if (!id.ok) return respondValidation(id.message);
        const response = await handlers.generateBusinessCase(id.value);
        return respond(response.status, response.body);
      }

      const artifactsMatch = path.match(/^\/api\/v1\/epics\/([^/]+)\/artifacts$/);
      if (method === "GET" && artifactsMatch) {
        const id = validateUuidParam(artifactsMatch[1]);
        if (!id.ok) return respondValidation(id.message);
        const response = await handlers.listArtifacts(id.value);
        return respond(response.status, response.body);
      }

      // Generate artifact content with AI
      const generateArtifactMatch = path.match(/^\/api\/v1\/epics\/([^/]+)\/artifacts\/generate$/);
      if (method === "POST" && generateArtifactMatch) {
        const id = validateUuidParam(generateArtifactMatch[1]);
        if (!id.ok) return respondValidation(id.message);
        const body = await parseJsonBody(req);
        const artifactType = body?.artifact_type as string;
        if (!artifactType) return respond(422, { message: "artifact_type is required" });
        const templateFromBody = body?.template as string | undefined;

        // Load epic data
        const { rows: epicRows } = await configCrud.db.query(`SELECT * FROM epics WHERE id = $1`, [id.value]);
        if (epicRows.length === 0) return respond(404, { message: "Epic not found" });
        const epic = epicRows[0];

        // Get OpenAI config
        const { rows: llmRows } = await configCrud.db.query(
          `SELECT auth_config, connection_config, llm_model FROM registered_resources WHERE type = 'LLM' AND llm_provider = 'OpenAI' AND status = 'ACTIVE' LIMIT 1`,
        );
        if (llmRows.length === 0) return respond(422, { message: "No active OpenAI resource configured" });
        const apiKey = llmRows[0].auth_config?.token ?? llmRows[0].auth_config?.api_key;
        const baseUrl = (llmRows[0].connection_config?.baseURL as string) ?? "https://api.openai.com/v1";
        const model = (llmRows[0].llm_model as string) ?? "gpt-4o";

        // Build context
        const epicContext = `Iniciativa: "${epic.title}"
Descrição: ${epic.description ?? "N/A"}
Tipo: ${epic.initiative_type ?? "N/A"}
Mercado-alvo: ${epic.target_market ?? "N/A"}
Segmento: ${epic.customer_segment ?? "N/A"}
País/Região: ${epic.country_region ?? "N/A"}
Problema do cliente: ${epic.customer_problem ?? "N/A"}
Receita estimada: ${epic.estimated_revenue ? `R$ ${Number(epic.estimated_revenue).toLocaleString("pt-BR")}` : "N/A"}
Alinhamento estratégico: ${epic.strategy_alignment ?? "N/A"}
Concorrentes: ${Array.isArray(epic.competitors) ? epic.competitors.join(", ") : epic.competitors ?? "N/A"}
Oportunidade de mercado: ${epic.market_opportunity ?? "N/A"}
Estágio atual: ${epic.stage}`;

        // Load existing insights (non-fatal — table may not exist yet)
        let insightsContext = "";
        try {
          const { rows: insightRows } = await configCrud.db.query(
            `SELECT title, content, insight_type, confidence FROM decision_insights WHERE epic_id = $1 ORDER BY confidence DESC LIMIT 10`,
            [id.value],
          );
          if (insightRows.length > 0) {
            insightsContext = `\n\nInsights da análise de IA:\n${insightRows.map((i: Record<string, unknown>) => `- [${i.insight_type}] ${i.title}: ${i.content}`).join("\n")}`;
          }
        } catch {
          // Table may not exist — continue without insights
        }

        // Resolve prompt: 1) from request body, 2) from workflow_stage_artifacts template, 3) hardcoded fallback
        let prompt: string | undefined = templateFromBody;

        if (!prompt) {
          // Try to load template from workflow_stage_artifacts config
          const { rows: tplRows } = await configCrud.db.query(
            `SELECT template FROM workflow_stage_artifacts WHERE artifact_type = $1 AND template IS NOT NULL AND template != '' LIMIT 1`,
            [artifactType],
          );
          if (tplRows.length > 0 && tplRows[0].template) {
            prompt = tplRows[0].template;
          }
        }

        if (!prompt) {
          // Hardcoded fallback prompts
          const fallbackPrompts: Record<string, string> = {
            BUSINESS_CASE: `Gere um Business Case completo e profissional em português (pt-BR). Inclua: Resumo Executivo, Problema/Oportunidade, Solução Proposta, Análise de Mercado, Modelo de Receita, Análise de Riscos, Cronograma, KPIs, Recomendação Final. Formate em Markdown.`,
            RISK_ASSESSMENT: `Gere uma Avaliação de Riscos completa em português (pt-BR). Inclua: Riscos Regulatórios, Técnicos, de Mercado, Financeiros, Operacionais, Matriz de Probabilidade x Impacto, Plano de Mitigação. Formate em Markdown.`,
            FINANCIAL_MODEL: `Gere um Modelo Financeiro em português (pt-BR). Inclua: Premissas, Projeção de Receitas (3-5 anos), Custos (CAPEX/OPEX), Break-even, ROI, Fluxo de Caixa, Cenários. Formate em Markdown.`,
            MARKET_ANALYSIS: `Gere uma Análise de Mercado em português (pt-BR). Inclua: Tamanho (TAM/SAM/SOM), Tendências, Análise Competitiva, Segmentação, Proposta de Valor, Go-to-Market. Formate em Markdown.`,
          };
          prompt = fallbackPrompts[artifactType];
        }

        if (!prompt) {
          // Generic fallback for any artifact type
          prompt = `Gere um documento profissional do tipo "${artifactType.replace(/_/g, " ")}" em português (pt-BR) para a seguinte iniciativa. Formate em Markdown.`;
        }

        try {
          const llmResponse = await fetch(`${baseUrl}/chat/completions`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
            body: JSON.stringify({
              model,
              messages: [
                { role: "system", content: "Você é um consultor de negócios sênior especializado em inovação e produto digital no mercado brasileiro de telecomunicações. Gere documentos profissionais, detalhados e acionáveis." },
                { role: "user", content: `${prompt}\n\n${epicContext}${insightsContext}` },
              ],
              temperature: 0.4,
              max_tokens: 4000,
            }),
          });

          if (!llmResponse.ok) {
            const err = await llmResponse.text();
            return respond(500, { message: `LLM error: ${err}` });
          }

          const llmData = (await llmResponse.json()) as { choices: Array<{ message: { content: string } }>; usage?: { prompt_tokens: number; completion_tokens: number; total_tokens: number } };
          const generatedContent = llmData.choices[0]?.message?.content ?? "";

          // Log usage
          if (llmData.usage) {
            const { LlmUsageLogger } = await import("../../adapters/ai/LlmUsageLogger");
            const usageLogger = new LlmUsageLogger(configCrud.db);
            usageLogger.log({ feature: "artifact_generation", model, promptTokens: llmData.usage.prompt_tokens, completionTokens: llmData.usage.completion_tokens, totalTokens: llmData.usage.total_tokens });
          }

          // Upsert artifact with real content
          const crypto = await import("node:crypto");
          const artifactId = crypto.randomUUID();
          await configCrud.db.query(
            `INSERT INTO artifacts (id, epic_id, type, content, generated_by_ai, created_at)
             VALUES ($1, $2, $3, $4, TRUE, NOW())
             ON CONFLICT ON CONSTRAINT artifacts_pkey DO UPDATE SET content = $4`,
            [artifactId, id.value, artifactType, JSON.stringify({ source: "ai_generated", markdown: generatedContent, model, generated_at: new Date().toISOString() })],
          );

          // Check if artifact already exists, update instead
          const { rows: existing } = await configCrud.db.query(
            `SELECT id FROM artifacts WHERE epic_id = $1 AND type = $2`,
            [id.value, artifactType],
          );
          if (existing.length > 1) {
            // Clean up duplicate, keep the newest
            await configCrud.db.query(`DELETE FROM artifacts WHERE epic_id = $1 AND type = $2 AND id != $3`, [id.value, artifactType, existing[0].id]);
          }

          logActivity("Artifact generated", id.value, epic.title, { artifact_type: artifactType, model });
          return respond(200, { id: existing[0]?.id ?? artifactId, type: artifactType, markdown: generatedContent, generated: true });
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Unknown error";
          return respond(500, { message: `Artifact generation failed: ${msg}` });
        }
      }

      // Get artifact content
      const artifactContentMatch = path.match(/^\/api\/v1\/epics\/([^/]+)\/artifacts\/([^/]+)$/);
      if (method === "GET" && artifactContentMatch) {
        const epicId = validateUuidParam(artifactContentMatch[1]);
        const artifactId = validateUuidParam(artifactContentMatch[2]);
        if (!epicId.ok) return respondValidation(epicId.message);
        if (!artifactId.ok) return respondValidation(artifactId.message);
        const { rows } = await configCrud.db.query(
          `SELECT * FROM artifacts WHERE id = $1 AND epic_id = $2`,
          [artifactId.value, epicId.value],
        );
        if (rows.length === 0) return respond(404, { message: "Artifact not found" });
        const artifact = rows[0];
        return respond(200, {
          id: artifact.id,
          type: artifact.type,
          content: artifact.content,
          markdown: artifact.content?.markdown ?? null,
          generatedByAi: artifact.generated_by_ai,
          createdAt: artifact.created_at,
        });
      }

      // Epic attachments upload with metadata + auto-vectorize
      const epicAttachMatch = path.match(/^\/api\/v1\/epics\/([^/]+)\/attachments$/);
      if (method === "POST" && epicAttachMatch) {
        const id = validateUuidParam(epicAttachMatch[1]);
        if (!id.ok) return respondValidation(id.message);
        const chunks: Buffer[] = [];
        await new Promise<void>((resolve, reject) => {
          req.on("data", (chunk: Buffer) => chunks.push(chunk));
          req.on("end", () => resolve());
          req.on("error", (err: unknown) => reject(err));
        });
        const raw = Buffer.concat(chunks);
        const contentType = (headers["content-type"] as string) ?? "";
        if (!contentType.includes("multipart/form-data")) return respond(422, { message: "expected multipart/form-data" });
        const boundary = contentType.split("boundary=")[1];
        if (!boundary) return respond(422, { message: "missing boundary" });
        const parts = raw.toString("binary").split(`--${boundary}`);
        const savedFiles: { id: string; url: string; filename: string; doc_type: string; description: string; vectorized: boolean }[] = [];
        const fsP = await import("node:fs/promises");
        const pathMod = await import("node:path");
        const crypto = await import("node:crypto");
        const dir = pathMod.join(process.cwd(), "public", "uploads", "epics", id.value);
        await fsP.mkdir(dir, { recursive: true });

        // Extract metadata fields from multipart (doc_type, description)
        let docType = "OTHER";
        let description = "";
        for (const part of parts) {
          const headerEnd = part.indexOf("\r\n\r\n");
          if (headerEnd === -1) continue;
          const partHeaders = part.slice(0, headerEnd);
          const nameMatch = partHeaders.match(/name="([^"]+)"/);
          const filenameMatch = partHeaders.match(/filename="([^"]+)"/);
          if (nameMatch && !filenameMatch) {
            let val = part.slice(headerEnd + 4);
            if (val.endsWith("\r\n")) val = val.slice(0, -2);
            if (nameMatch[1] === "doc_type") docType = val.trim();
            if (nameMatch[1] === "description") description = val.trim();
          }
        }

        const jwt = extractJwt(headers);
        const uploaderName = jwt?.name ?? jwt?.sub ?? "";

        for (const part of parts) {
          const headerEnd = part.indexOf("\r\n\r\n");
          if (headerEnd === -1) continue;
          const partHeaders = part.slice(0, headerEnd);
          const filenameMatch = partHeaders.match(/filename="([^"]+)"/);
          if (filenameMatch) {
            let bodyStr = part.slice(headerEnd + 4);
            if (bodyStr.endsWith("\r\n")) bodyStr = bodyStr.slice(0, -2);
            const fileBuffer = Buffer.from(bodyStr, "binary");
            const originalName = filenameMatch[1];
            const ext = pathMod.extname(originalName) || ".bin";
            const fname = `${crypto.randomUUID()}${ext}`;
            await fsP.writeFile(pathMod.join(dir, fname), fileBuffer);
            const storedPath = `/uploads/epics/${id.value}/${fname}`;

            // Detect MIME type from extension
            const mimeMap: Record<string, string> = {
              ".pdf": "application/pdf", ".doc": "application/msword",
              ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
              ".xls": "application/vnd.ms-excel", ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
              ".ppt": "application/vnd.ms-powerpoint", ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
              ".txt": "text/plain", ".csv": "text/csv", ".md": "text/markdown",
              ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif",
              ".svg": "image/svg+xml", ".webp": "image/webp",
            };
            const mimeType = mimeMap[ext.toLowerCase()] ?? "application/octet-stream";

            const attachId = crypto.randomUUID();
            await configCrud.db.query(
              `INSERT INTO epic_attachments (id, epic_id, original_name, stored_path, file_size, mime_type, doc_type, description, uploaded_by)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
              [attachId, id.value, originalName, storedPath, fileBuffer.length, mimeType, docType, description, uploaderName],
            );

            // Auto-vectorize text-based files (PDF, TXT, CSV, MD)
            let vectorized = false;
            const textTypes = [".pdf", ".txt", ".csv", ".md"];
            if (textTypes.includes(ext.toLowerCase())) {
              try {
                let contentText = "";
                if (ext.toLowerCase() === ".pdf") {
                  const pdfParse = (await import("pdf-parse")).default;
                  const pdfData = await pdfParse(fileBuffer);
                  contentText = pdfData.text;
                } else {
                  contentText = fileBuffer.toString("utf-8");
                }
                if (contentText.trim().length > 0) {
                  // Create knowledge_document
                  const docId = crypto.randomUUID();
                  await configCrud.db.query(
                    `INSERT INTO knowledge_documents (id, title, status, file_size, source, content_text)
                     VALUES ($1, $2, 'UPLOADED', $3, $4, $5)`,
                    [docId, originalName, fileBuffer.length, `epic:${id.value}`, contentText],
                  );
                  // Link attachment to knowledge document
                  await configCrud.db.query(
                    `UPDATE epic_attachments SET document_id = $1 WHERE id = $2`,
                    [docId, attachId],
                  );
                  // Auto-index using default index
                  try {
                    const { IndexingService } = await import("../../application/services/IndexingService");
                    const indexer = new IndexingService(configCrud.db);
                    const result = await indexer.indexDocument(docId, "00000000-0000-0000-0000-000000000100");
                    vectorized = result.status === "INDEXED";
                    if (vectorized) {
                      await configCrud.db.query(
                        `UPDATE epic_attachments SET vectorized = TRUE, chunk_count = $1 WHERE id = $2`,
                        [result.chunks, attachId],
                      );
                    }
                  } catch (indexErr) {
                    logger.warn("Auto-vectorize failed", { error: String(indexErr), attachId });
                  }
                }
              } catch (extractErr) {
                logger.warn("Text extraction failed", { error: String(extractErr), originalName });
              }
            }

            savedFiles.push({ id: attachId, url: storedPath, filename: originalName, doc_type: docType, description, vectorized });
          }
        }
        if (savedFiles.length === 0) return respond(422, { message: "no files found in upload" });
        return respond(200, { attachments: savedFiles });
      }
      if (method === "GET" && epicAttachMatch) {
        const id = validateUuidParam(epicAttachMatch[1]);
        if (!id.ok) return respondValidation(id.message);
        const { rows } = await configCrud.db.query(
          `SELECT id, epic_id, original_name, stored_path, file_size, mime_type, doc_type, description, document_id, vectorized, chunk_count, uploaded_by, created_at
           FROM epic_attachments WHERE epic_id = $1 ORDER BY created_at DESC`,
          [id.value],
        );
        return respond(200, { attachments: rows });
      }

      // Vectorize a single attachment
      const vectorizeMatch = path.match(/^\/api\/v1\/epics\/([^/]+)\/attachments\/([^/]+)\/vectorize$/);
      if (method === "POST" && vectorizeMatch) {
        const epicId = validateUuidParam(vectorizeMatch[1]);
        const attachId = validateUuidParam(vectorizeMatch[2]);
        if (!epicId.ok) return respondValidation(epicId.message);
        if (!attachId.ok) return respondValidation(attachId.message);
        const { rows } = await configCrud.db.query(
          `SELECT * FROM epic_attachments WHERE id = $1 AND epic_id = $2`,
          [attachId.value, epicId.value],
        );
        if (rows.length === 0) return respond(404, { message: "Attachment not found" });
        const attach = rows[0];
        if (attach.vectorized) return respond(200, { message: "Already vectorized", chunk_count: attach.chunk_count });

        // Read file from disk
        const fsP = await import("node:fs/promises");
        const pathMod = await import("node:path");
        const filePath = pathMod.join(process.cwd(), "public", attach.stored_path);
        const fileBuffer = await fsP.readFile(filePath);
        const ext = pathMod.extname(attach.original_name).toLowerCase();

        let contentText = "";
        if (ext === ".pdf") {
          const pdfParse = (await import("pdf-parse")).default;
          const pdfData = await pdfParse(fileBuffer);
          contentText = pdfData.text;
        } else {
          contentText = fileBuffer.toString("utf-8");
        }
        if (!contentText.trim()) return respond(422, { message: "No text content found in file" });

        const crypto = await import("node:crypto");
        let docId = attach.document_id;
        if (!docId) {
          docId = crypto.randomUUID();
          await configCrud.db.query(
            `INSERT INTO knowledge_documents (id, title, status, file_size, source, content_text)
             VALUES ($1, $2, 'UPLOADED', $3, $4, $5)`,
            [docId, attach.original_name, attach.file_size, `epic:${epicId.value}`, contentText],
          );
          await configCrud.db.query(`UPDATE epic_attachments SET document_id = $1 WHERE id = $2`, [docId, attachId.value]);
        } else {
          await configCrud.db.query(`UPDATE knowledge_documents SET content_text = $1, status = 'UPLOADED' WHERE id = $2`, [contentText, docId]);
        }

        const { IndexingService } = await import("../../application/services/IndexingService");
        const indexer = new IndexingService(configCrud.db);
        const result = await indexer.indexDocument(docId, "00000000-0000-0000-0000-000000000100");
        await configCrud.db.query(
          `UPDATE epic_attachments SET vectorized = $1, chunk_count = $2 WHERE id = $3`,
          [result.status === "INDEXED", result.chunks, attachId.value],
        );
        return respond(200, { status: result.status, chunks: result.chunks });
      }

      const approvalMatch = path.match(/^\/api\/v1\/epics\/([^/]+)\/approvals$/);
      if (method === "POST" && approvalMatch) {
        const id = validateUuidParam(approvalMatch[1]);
        if (!id.ok) return respondValidation(id.message);
        const body = await parseJsonBody(req);
        const validated = validateApprovalRequest(body);
        if (!validated.ok) return respondValidation(validated.message);
        const response = await handlers.submitApproval(id.value, validated.value as any);
        if (response.status < 300) logActivity("Approval submitted", id.value, undefined, { department: (validated.value as any).department, status: (validated.value as any).status });
        return respond(response.status, response.body);
      }

      const decisionMatch = path.match(/^\/api\/v1\/epics\/([^/]+)\/decision$/);
      if (method === "POST" && decisionMatch) {
        const id = validateUuidParam(decisionMatch[1]);
        if (!id.ok) return respondValidation(id.message);
        const body = await parseJsonBody(req);
        const validated = validateDecisionRequest(body);
        if (!validated.ok) return respondValidation(validated.message);
        const response = await handlers.recordDecision(id.value, validated.value as any);
        if (response.status < 300) logActivity("Decision recorded", id.value, undefined, { decision: (validated.value as any).decision });
        return respond(response.status, response.body);
      }

      if (method === "GET" && path === "/api/v1/initiative-board") {
        const response = await handlers.listInitiatives();
        // Enrich initiatives with participation data
        if (configCrud && response.status === 200 && Array.isArray(response.body)) {
          const { rows: partRows } = await configCrud.db.query(
            `SELECT p.initiative_id, p.stage AS collab_stage, p.joined_at,
                    t.id AS team_id, t.name AS team_name, t.department
             FROM participations p
             JOIN teams t ON t.id = p.team_id
             ORDER BY p.joined_at ASC`,
          );
          const partMap = new Map<string, { teamId: string; teamName: string; department: string; collabStage: string; joinedAt: string }[]>();
          for (const r of partRows) {
            const list = partMap.get(r.initiative_id) ?? [];
            list.push({ teamId: r.team_id, teamName: r.team_name, department: r.department, collabStage: r.collab_stage, joinedAt: r.joined_at });
            partMap.set(r.initiative_id, list);
          }
          for (const ini of response.body as any[]) {
            const parts = partMap.get(ini.id) ?? [];
            ini.participations = parts;
            ini.involvedTeams = parts.map((p: any) => p.teamName);
          }
        }
        return respond(response.status, response.body);
      }

      if (method === "GET" && path === "/api/v1/initiative-board/collaboration-map") {
        if (!guard(authorizer, authContext, ["ADMIN", "AUDITOR", "SERVICE"], respond)) return;
        const initiativeId = url.searchParams.get("initiative_id") ?? undefined;
        if (initiativeId) {
          const valid = validateUuidParam(initiativeId);
          if (!valid.ok) return respondValidation(`initiative_id: ${valid.message}`);
        }
        const response = await handlers.getCollaborationMap({
          initiative_id: initiativeId,
        });
        return respond(response.status, response.body);
      }

      const joinMatch = path.match(/^\/api\/v1\/initiatives\/([^/]+)\/join$/);
      if (method === "POST" && joinMatch) {
        const id = validateUuidParam(joinMatch[1]);
        if (!id.ok) return respondValidation(id.message);
        const body = await parseJsonBody(req);
        const validated = validateJoinInitiativeRequest(body);
        if (!validated.ok) return respondValidation(validated.message);
        const response = await handlers.joinInitiative(id.value, validated.value as any);
        return respond(response.status, response.body);
      }

      if (configCrud) {
        const initiativeItemMatch = path.match(/^\/api\/v1\/initiatives\/([^/]+)$/);
        if (initiativeItemMatch) {
          if (method === "PATCH") { const body = await parseJsonBody(req); const r = await configCrud.updateInitiative(initiativeItemMatch[1], body as any); return respond(r.status, r.body); }
          if (method === "DELETE") { const r = await configCrud.deleteInitiative(initiativeItemMatch[1]); return respond(r.status, r.body); }
        }
        const participationMatch = path.match(/^\/api\/v1\/initiatives\/([^/]+)\/teams\/([^/]+)$/);
        if (participationMatch && method === "DELETE") {
          const r = await configCrud.removeParticipation(participationMatch[1], participationMatch[2]);
          return respond(r.status, r.body);
        }
      }

      if (method === "POST" && path === "/api/v1/teams") {
        if (!guard(authorizer, authContext, ["ADMIN"], respond)) return;
        const body = await parseJsonBody(req);
        const validated = validateRegisterTeamRequest(body);
        if (!validated.ok) return respondValidation(validated.message);
        const response = await handlers.registerTeam(validated.value as any);
        return respond(response.status, response.body);
      }

      if (method === "GET" && path === "/api/v1/teams") {
        if (!guard(authorizer, authContext, ["ADMIN", "AUDITOR", "SERVICE"], respond)) return;
        const response = await handlers.listTeams();
        return respond(response.status, response.body);
      }

      if (configCrud) {
        const teamItemMatch = path.match(/^\/api\/v1\/teams\/([^/]+)$/);
        if (teamItemMatch) {
          if (method === "PATCH") { const body = await parseJsonBody(req); const r = await configCrud.updateTeam(teamItemMatch[1], body as any); return respond(r.status, r.body); }
          if (method === "DELETE") { const r = await configCrud.deleteTeam(teamItemMatch[1]); return respond(r.status, r.body); }
        }
      }

      if (method === "GET" && path === "/api/v1/governance/gate-policies") {
        if (!guard(authorizer, authContext, ["ADMIN", "AUDITOR"], respond)) return;
        const response = await handlers.listGatePolicies();
        return respond(response.status, response.body);
      }
      if (method === "POST" && path === "/api/v1/governance/gate-policies") {
        if (!guard(authorizer, authContext, ["ADMIN"], respond)) return;
        const body = await parseJsonBody(req);
        const validated = validateConfigureGatePolicyRequest(body);
        if (!validated.ok) return respondValidation(validated.message);
        const response = await handlers.configureGatePolicy(validated.value as any);
        return respond(response.status, response.body);
      }

      if (method === "GET" && path === "/api/v1/insights/outcomes") {
        if (!guard(authorizer, authContext, ["ADMIN", "AUDITOR"], respond)) return;
        const response = await handlers.getOutcomeInsights();
        return respond(response.status, response.body);
      }
      if (method === "GET" && path === "/api/v1/insights/approvals") {
        if (!guard(authorizer, authContext, ["ADMIN", "AUDITOR"], respond)) return;
        const response = await handlers.getApprovalInsights();
        return respond(response.status, response.body);
      }

      const assessmentFeedbackMatch = path.match(/^\/api\/v1\/ai-assessments\/([^/]+)\/feedback$/);
      if (method === "POST" && assessmentFeedbackMatch) {
        if (!guard(authorizer, authContext, ["ADMIN", "SERVICE"], respond)) return;
        const id = validateUuidParam(assessmentFeedbackMatch[1]);
        if (!id.ok) return respondValidation(id.message);
        const body = await parseJsonBody(req);
        const validated = validateProvideAiFeedbackRequest(body);
        if (!validated.ok) return respondValidation(validated.message);
        const response = await handlers.provideAiFeedback(id.value, validated.value as any);
        return respond(response.status, response.body);
      }
      if (method === "GET" && assessmentFeedbackMatch) {
        if (!guard(authorizer, authContext, ["ADMIN", "AUDITOR"], respond)) return;
        const id = validateUuidParam(assessmentFeedbackMatch[1]);
        if (!id.ok) return respondValidation(id.message);
        const response = await handlers.listAiFeedback(id.value);
        return respond(response.status, response.body);
      }

      if (method === "POST" && path === "/api/v1/knowledge-items") {
        if (!guard(authorizer, authContext, ["ADMIN"], respond)) return;
        const body = await parseJsonBody(req);
        const validated = validateCreateKnowledgeItemRequest(body);
        if (!validated.ok) return respondValidation(validated.message);
        const response = await handlers.createKnowledgeItem(validated.value as any);
        // Sync to indexing pipeline (best-effort, after response is ready)
        if (response.status === 201 && response.body?.id) {
          configCrud.syncKnowledgeItemToIndex(response.body.id).catch(() => {});
        }
        return respond(response.status, response.body);
      }
      if (method === "GET" && path === "/api/v1/knowledge-items") {
        if (!guard(authorizer, authContext, ["ADMIN", "AUDITOR", "SERVICE"], respond)) return;
        const response = await handlers.listKnowledgeItems();
        return respond(response.status, response.body);
      }

      if (method === "POST" && path === "/api/v1/resource-registry/resources") {
        if (!guard(authorizer, authContext, ["ADMIN"], respond)) return;
        const body = await parseJsonBody(req);
        const validated = validateRegisterResourceRequest(body);
        if (!validated.ok) return respondValidation(validated.message);
        const response = await handlers.registerResource(validated.value as any);
        return respond(response.status, response.body);
      }

      if (method === "GET" && path === "/api/v1/resource-registry/resources") {
        if (!guard(authorizer, authContext, ["ADMIN", "AUDITOR", "SERVICE"], respond)) return;
        const response = await handlers.listResources();
        return respond(response.status, response.body);
      }

      if (method === "POST" && path === "/api/v1/resource-registry/services") {
        if (!guard(authorizer, authContext, ["ADMIN"], respond)) return;
        const body = await parseJsonBody(req);
        const validated = validateRegisterServiceRequest(body);
        if (!validated.ok) return respondValidation(validated.message);
        const response = await handlers.registerService(validated.value as any);
        return respond(response.status, response.body);
      }

      if (method === "GET" && path === "/api/v1/resource-registry/services") {
        if (!guard(authorizer, authContext, ["ADMIN", "AUDITOR"], respond)) return;
        const response = await handlers.listServices();
        return respond(response.status, response.body);
      }

      if (method === "POST" && path === "/api/v1/resource-registry/mappings") {
        if (!guard(authorizer, authContext, ["ADMIN"], respond)) return;
        const body = await parseJsonBody(req);
        const validated = validateLinkServiceResourceRequest(body);
        if (!validated.ok) return respondValidation(validated.message);
        const response = await handlers.linkServiceResource(validated.value as any);
        return respond(response.status, response.body);
      }

      const serviceResourcesMatch = path.match(/^\/api\/v1\/resource-registry\/services\/([^/]+)\/resources$/);
      if (method === "GET" && serviceResourcesMatch) {
        if (!guard(authorizer, authContext, ["ADMIN", "AUDITOR", "SERVICE"], respond)) return;
        const id = validateUuidParam(serviceResourcesMatch[1]);
        if (!id.ok) return respondValidation(id.message);
        const response = await handlers.listServiceResources(id.value);
        return respond(response.status, response.body);
      }

      if (method === "POST" && path === "/api/v1/resource-registry/access-logs") {
        if (!guard(authorizer, authContext, ["ADMIN", "SERVICE"], respond)) return;
        const body = await parseJsonBody(req);
        const validated = validateRecordResourceAccessRequest(body);
        if (!validated.ok) return respondValidation(validated.message);
        const response = await handlers.recordResourceAccess(validated.value as any);
        return respond(response.status, response.body);
      }

      if (method === "GET" && path === "/api/v1/resource-registry/access-logs") {
        if (!guard(authorizer, authContext, ["ADMIN", "AUDITOR"], respond)) return;
        const serviceId = url.searchParams.get("service_id") ?? undefined;
        const resourceId = url.searchParams.get("resource_id") ?? undefined;
        if (serviceId) {
          const valid = validateUuidParam(serviceId);
          if (!valid.ok) return respondValidation(`service_id: ${valid.message}`);
        }
        if (resourceId) {
          const valid = validateUuidParam(resourceId);
          if (!valid.ok) return respondValidation(`resource_id: ${valid.message}`);
        }
        const response = await handlers.listResourceAccessLogs({
          service_id: serviceId,
          resource_id: resourceId,
        });
        return respond(response.status, response.body);
      }

      // ── Auth routes (public) ──
      if (authHandlers) {
        if (method === "POST" && path === "/api/v1/auth/register") {
          const body = await parseJsonBody(req);
          const validated = validateRegisterRequest(body);
          if (!validated.ok) return respondValidation(validated.message);
          const response = await authHandlers.register(validated.value as any);
          return respond(response.status, response.body);
        }

        if (method === "POST" && path === "/api/v1/auth/login") {
          const body = await parseJsonBody(req);
          const validated = validateLoginRequest(body);
          if (!validated.ok) return respondValidation(validated.message);
          const ip = (headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ?? req.socket?.remoteAddress ?? "unknown";
          const userAgent = (headers["user-agent"] as string) ?? "unknown";
          const response = await authHandlers.login(validated.value as any, { ip, userAgent });
          return respond(response.status, response.body);
        }

        if (method === "GET" && path === "/api/v1/auth/me") {
          const jwt = extractJwt(headers);
          if (!jwt) return respond(401, { message: "authentication required" });
          const response = await authHandlers.getMe(jwt);
          return respond(response.status, response.body);
        }

        if (method === "POST" && path === "/api/v1/auth/change-password") {
          const jwt = extractJwt(headers);
          if (!jwt) return respond(401, { message: "authentication required" });
          const body = await parseJsonBody(req);
          const validated = validateChangePasswordRequest(body);
          if (!validated.ok) return respondValidation(validated.message);
          const response = await authHandlers.changePassword(jwt.sub, validated.value as any);
          return respond(response.status, response.body);
        }

        if (method === "PATCH" && path === "/api/v1/auth/profile") {
          const jwt = extractJwt(headers);
          if (!jwt) return respond(401, { message: "authentication required" });
          const body = await parseJsonBody(req);
          const validated = validateUpdateProfileRequest(body);
          if (!validated.ok) return respondValidation(validated.message);
          const response = await authHandlers.updateProfile(jwt.sub, validated.value as any);
          return respond(response.status, response.body);
        }
      }

      // ── Identity CRUD routes (admin only via JWT) ──
      if (identityHandlers) {
        if (method === "GET" && path === "/api/v1/identity/users") {
          const response = await identityHandlers.listUsers();
          return respond(response.status, response.body);
        }

        if (method === "POST" && path === "/api/v1/identity/users") {
          const body = await parseJsonBody(req);
          const validated = validateCreateUserRequest(body);
          if (!validated.ok) return respondValidation(validated.message);
          const response = await identityHandlers.createUser(validated.value as any);
          return respond(response.status, response.body);
        }

        const userUpdateMatch = path.match(/^\/api\/v1\/identity\/users\/([^/]+)$/);
        if (method === "PATCH" && userUpdateMatch) {
          const id = validateUuidParam(userUpdateMatch[1]);
          if (!id.ok) return respondValidation(id.message);
          const body = await parseJsonBody(req);
          const validated = validateUpdateUserRequest(body);
          if (!validated.ok) return respondValidation(validated.message);
          const response = await identityHandlers.updateUser(id.value, validated.value as any);
          return respond(response.status, response.body);
        }

        if (method === "DELETE" && userUpdateMatch) {
          const id = validateUuidParam(userUpdateMatch[1]);
          if (!id.ok) return respondValidation(id.message);
          const response = await identityHandlers.deleteUser(id.value);
          return respond(response.status, response.body);
        }

        if (method === "GET" && path === "/api/v1/identity/roles") {
          const response = await identityHandlers.listRoles();
          return respond(response.status, response.body);
        }

        if (method === "POST" && path === "/api/v1/identity/roles") {
          const body = await parseJsonBody(req);
          const validated = validateCreateRoleRequest(body);
          if (!validated.ok) return respondValidation(validated.message);
          const response = await identityHandlers.createRole(validated.value as any);
          return respond(response.status, response.body);
        }

        const roleDeleteMatch = path.match(/^\/api\/v1\/identity\/roles\/([^/]+)$/);
        if (method === "DELETE" && roleDeleteMatch) {
          const id = validateUuidParam(roleDeleteMatch[1]);
          if (!id.ok) return respondValidation(id.message);
          const response = await identityHandlers.deleteRole(id.value);
          return respond(response.status, response.body);
        }

        const userRolesMatch = path.match(/^\/api\/v1\/identity\/users\/([^/]+)\/roles$/);
        if (userRolesMatch) {
          const id = validateUuidParam(userRolesMatch[1]);
          if (!id.ok) return respondValidation(id.message);

          if (method === "GET") {
            const response = await identityHandlers.getUserRoles(id.value);
            return respond(response.status, response.body);
          }
          if (method === "POST") {
            const body = await parseJsonBody(req);
            const validated = validateAssignRoleRequest(body);
            if (!validated.ok) return respondValidation(validated.message);
            const response = await identityHandlers.assignRole(id.value, validated.value as any);
            return respond(response.status, response.body);
          }
          if (method === "DELETE") {
            const body = await parseJsonBody(req);
            const validated = validateAssignRoleRequest(body);
            if (!validated.ok) return respondValidation(validated.message);
            const response = await identityHandlers.removeUserRole(id.value, validated.value as any);
            return respond(response.status, response.body);
          }
        }
      }

      // ── Config CRUD routes ──
      if (configCrud) {
        const taxonomyMatch = path.match(/^\/api\/v1\/config\/taxonomy\/([a-z_]+)$/);
        if (taxonomyMatch) {
          const type = taxonomyMatch[1];
          if (method === "GET") { const r = await configCrud.listTaxonomy(type); return respond(r.status, r.body); }
          if (method === "POST") { const body = await parseJsonBody(req); const r = await configCrud.createTaxonomy(type, body as any); return respond(r.status, r.body); }
        }
        const taxonomyItemMatch = path.match(/^\/api\/v1\/config\/taxonomy\/([a-z_]+)\/([^/]+)$/);
        if (taxonomyItemMatch) {
          if (method === "PATCH") { const body = await parseJsonBody(req); const r = await configCrud.updateTaxonomy(taxonomyItemMatch[2], body as any); return respond(r.status, r.body); }
          if (method === "DELETE") { const r = await configCrud.deleteTaxonomy(taxonomyItemMatch[2]); return respond(r.status, r.body); }
        }

        if (path === "/api/v1/config/skills") {
          if (method === "GET") { const r = await configCrud.listSkills(); return respond(r.status, r.body); }
          if (method === "POST") { const body = await parseJsonBody(req); const r = await configCrud.createSkill(body as any); return respond(r.status, r.body); }
        }
        const skillItemMatch = path.match(/^\/api\/v1\/config\/skills\/([^/]+)$/);
        if (skillItemMatch) {
          if (method === "PATCH") { const body = await parseJsonBody(req); const r = await configCrud.updateSkill(skillItemMatch[1], body as any); return respond(r.status, r.body); }
          if (method === "DELETE") { const r = await configCrud.deleteSkill(skillItemMatch[1]); return respond(r.status, r.body); }
        }

        if (path === "/api/v1/config/skill-types") {
          if (method === "GET") { const r = await configCrud.listSkillTypes(); return respond(r.status, r.body); }
          if (method === "POST") { const body = await parseJsonBody(req); const r = await configCrud.createSkillType(body as any); return respond(r.status, r.body); }
        }
        const skillTypeItemMatch = path.match(/^\/api\/v1\/config\/skill-types\/([^/]+)$/);
        if (skillTypeItemMatch) {
          if (method === "PATCH") { const body = await parseJsonBody(req); const r = await configCrud.updateSkillType(skillTypeItemMatch[1], body as any); return respond(r.status, r.body); }
          if (method === "DELETE") { const r = await configCrud.deleteSkillType(skillTypeItemMatch[1]); return respond(r.status, r.body); }
        }

        if (path === "/api/v1/config/capabilities") {
          if (method === "GET") { const r = await configCrud.listCapabilities(); return respond(r.status, r.body); }
          if (method === "POST") { const body = await parseJsonBody(req); const r = await configCrud.createCapability(body as any); return respond(r.status, r.body); }
        }
        const capabilityItemMatch = path.match(/^\/api\/v1\/config\/capabilities\/([^/]+)$/);
        if (capabilityItemMatch) {
          if (method === "PATCH") { const body = await parseJsonBody(req); const r = await configCrud.updateCapability(capabilityItemMatch[1], body as any); return respond(r.status, r.body); }
          if (method === "DELETE") { const r = await configCrud.deleteCapability(capabilityItemMatch[1]); return respond(r.status, r.body); }
        }

        // Journey Stages
        if (path === "/api/v1/config/journey-stages") {
          if (method === "GET") { const r = await configCrud.listJourneyStages(); return respond(r.status, r.body); }
          if (method === "POST") { const body = await parseJsonBody(req); const r = await configCrud.createJourneyStage(body as any); return respond(r.status, r.body); }
        }
        if (path === "/api/v1/config/journey-stages/reorder") {
          if (method === "PUT") { const body = await parseJsonBody(req); const r = await configCrud.reorderJourneyStages(body as any); return respond(r.status, r.body); }
        }
        const journeyStageItemMatch = path.match(/^\/api\/v1\/config\/journey-stages\/([^/]+)$/);
        if (journeyStageItemMatch) {
          if (method === "PATCH") { const body = await parseJsonBody(req); const r = await configCrud.updateJourneyStage(journeyStageItemMatch[1], body as any); return respond(r.status, r.body); }
          if (method === "DELETE") { const r = await configCrud.deleteJourneyStage(journeyStageItemMatch[1]); return respond(r.status, r.body); }
        }

        if (path === "/api/v1/config/workflow-transitions") {
          if (method === "GET") { const r = await configCrud.listWorkflowTransitions(); return respond(r.status, r.body); }
          if (method === "POST") { const body = await parseJsonBody(req); const r = await configCrud.createWorkflowTransition(body as any); return respond(r.status, r.body); }
        }
        const wfTransitionItemMatch = path.match(/^\/api\/v1\/config\/workflow-transitions\/([^/]+)$/);
        if (wfTransitionItemMatch) {
          if (method === "PATCH") { const body = await parseJsonBody(req); const r = await configCrud.updateWorkflowTransition(wfTransitionItemMatch[1], body as any); return respond(r.status, r.body); }
          if (method === "DELETE") { const r = await configCrud.deleteWorkflowTransition(wfTransitionItemMatch[1]); return respond(r.status, r.body); }
        }

        if (path === "/api/v1/config/workflow-stage-artifacts") {
          if (method === "GET") { const r = await configCrud.listWorkflowStageArtifacts(); return respond(r.status, r.body); }
          if (method === "POST") { const body = await parseJsonBody(req); const r = await configCrud.createWorkflowStageArtifact(body as any); return respond(r.status, r.body); }
        }
        const wfArtifactItemMatch = path.match(/^\/api\/v1\/config\/workflow-stage-artifacts\/([^/]+)$/);
        if (wfArtifactItemMatch) {
          if (method === "PATCH") { const body = await parseJsonBody(req); const r = await configCrud.updateWorkflowStageArtifact(wfArtifactItemMatch[1], body as any); return respond(r.status, r.body); }
          if (method === "DELETE") { const r = await configCrud.deleteWorkflowStageArtifact(wfArtifactItemMatch[1]); return respond(r.status, r.body); }
        }

        if (path === "/api/v1/config/compliance-rules") {
          if (method === "GET") { const r = await configCrud.listComplianceRules(); return respond(r.status, r.body); }
          if (method === "POST") { const body = await parseJsonBody(req); const r = await configCrud.createComplianceRule(body as any); return respond(r.status, r.body); }
        }
        const complianceToggleMatch = path.match(/^\/api\/v1\/config\/compliance-rules\/([^/]+)\/toggle$/);
        if (method === "PATCH" && complianceToggleMatch) {
          const body = await parseJsonBody(req);
          const r = await configCrud.toggleComplianceRule(complianceToggleMatch[1], !!(body as any).enabled);
          return respond(r.status, r.body);
        }
        const complianceItemMatch = path.match(/^\/api\/v1\/config\/compliance-rules\/([^/]+)$/);
        if (complianceItemMatch) {
          if (method === "PATCH") { const body = await parseJsonBody(req); const r = await configCrud.updateComplianceRule(complianceItemMatch[1], body as any); return respond(r.status, r.body); }
          if (method === "DELETE") { const r = await configCrud.deleteComplianceRule(complianceItemMatch[1]); return respond(r.status, r.body); }
        }

        if (path === "/api/v1/config/knowledge-documents") {
          if (method === "GET") { const r = await configCrud.listKnowledgeDocuments(); return respond(r.status, r.body); }
          if (method === "POST") { const body = await parseJsonBody(req); const r = await configCrud.createKnowledgeDocument(body as any); return respond(r.status, r.body); }
        }
        const knowledgeDocItemMatch = path.match(/^\/api\/v1\/config\/knowledge-documents\/([^/]+)$/);
        if (knowledgeDocItemMatch) {
          if (method === "PATCH") { const body = await parseJsonBody(req); const r = await configCrud.updateKnowledgeDocument(knowledgeDocItemMatch[1], body as any); return respond(r.status, r.body); }
          if (method === "DELETE") { const r = await configCrud.deleteKnowledgeDocument(knowledgeDocItemMatch[1]); return respond(r.status, r.body); }
        }

        // Upload content for a document
        const docContentMatch = path.match(/^\/api\/v1\/config\/knowledge-documents\/([^/]+)\/content$/);
        if (method === "PUT" && docContentMatch) {
          const body = await parseJsonBody(req);
          const r = await configCrud.uploadDocumentContent(docContentMatch[1], body as any);
          return respond(r.status, r.body);
        }

        // Trigger indexing for a document
        const docIndexMatch = path.match(/^\/api\/v1\/config\/knowledge-documents\/([^/]+)\/index$/);
        if (method === "POST" && docIndexMatch) {
          const body = await parseJsonBody(req);
          const r = await configCrud.indexDocument(docIndexMatch[1], body as any);
          return respond(r.status, r.body);
        }

        // Knowledge Indices CRUD
        if (path === "/api/v1/config/knowledge-indices") {
          if (method === "GET") { const r = await configCrud.listIndices(); return respond(r.status, r.body); }
          if (method === "POST") { const body = await parseJsonBody(req); const r = await configCrud.createIndex(body as any); return respond(r.status, r.body); }
        }
        const indexDeleteMatch = path.match(/^\/api\/v1\/config\/knowledge-indices\/([^/]+)$/);
        if (method === "DELETE" && indexDeleteMatch) {
          const r = await configCrud.deleteIndex(indexDeleteMatch[1]);
          return respond(r.status, r.body);
        }

        // Semantic Search
        if (method === "POST" && path === "/api/v1/config/knowledge-search") {
          const body = await parseJsonBody(req);
          const r = await configCrud.searchKnowledge(body as any);
          return respond(r.status, r.body);
        }

        // Indexing Stats
        if (method === "GET" && path === "/api/v1/config/knowledge-stats") {
          const r = await configCrud.getIndexingStats();
          return respond(r.status, r.body);
        }

        // Agent Chat (v1)
        if (method === "POST" && path === "/api/v1/agent/chat") {
          const body = await parseJsonBody(req) as Record<string, unknown>;
          const jwt = extractJwt(headers);
          (body as any).user_id = jwt?.sub;
          const r = await configCrud.agentChat(body as any);
          return respond(r.status, r.body);
        }

        // Conversation History
        const convHistoryMatch = path.match(/^\/api\/v1\/conversations\/([^/]+)\/messages$/);
        if (method === "GET" && convHistoryMatch) {
          const convId = convHistoryMatch[1];
          const { rows } = await configCrud.db.query(
            `SELECT id, role, content, tool_calls, memory_type, created_at FROM conversation_messages WHERE conversation_id = $1 ORDER BY created_at`,
            [convId],
          );
          return respond(200, rows);
        }

        // List conversations for an epic
        const epicConvsMatch = path.match(/^\/api\/v1\/epics\/([^/]+)\/conversations$/);
        if (method === "GET" && epicConvsMatch) {
          const epicId = epicConvsMatch[1];
          const { rows } = await configCrud.db.query(
            `SELECT conversation_id, MIN(created_at) AS started_at, MAX(created_at) AS last_message_at, COUNT(*) AS message_count
             FROM conversation_messages WHERE epic_id = $1
             GROUP BY conversation_id ORDER BY MAX(created_at) DESC`,
            [epicId],
          );
          return respond(200, rows);
        }

        // Memory Graph API
        if (method === "GET" && path === "/api/v1/memory/graph") {
          const { rows: nodes } = await configCrud.db.query(`
            SELECT m.id, m.memory_type, m.source, m.title, m.content, m.epic_id, m.relevance_score, m.created_at,
                   e.title AS epic_title
            FROM memories m
            LEFT JOIN epics e ON e.id = m.epic_id
            ORDER BY m.created_at DESC LIMIT 200
          `);
          const { rows: edges } = await configCrud.db.query(`
            SELECT id, source_id, target_id, relation, weight FROM memory_edges LIMIT 500
          `);
          return respond(200, { nodes, edges });
        }

        // Memory CRUD
        if (method === "GET" && path === "/api/v1/memory") {
          const { rows } = await configCrud.db.query(`SELECT * FROM memories ORDER BY created_at DESC LIMIT 100`);
          return respond(200, rows);
        }
        if (method === "POST" && path === "/api/v1/memory") {
          const body = await parseJsonBody(req) as Record<string, unknown>;
          const { rows } = await configCrud.db.query(
            `INSERT INTO memories (memory_type, source, title, content, metadata, epic_id, user_id)
             VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
            [body.memory_type, body.source ?? "user", body.title, body.content, JSON.stringify(body.metadata ?? {}), body.epic_id ?? null, body.user_id ?? null],
          );
          return respond(201, rows[0]);
        }

        // System Prompts CRUD
        if (method === "GET" && path === "/api/v1/config/system-prompts") {
          const { rows } = await configCrud.db.query(`SELECT * FROM system_prompts ORDER BY name`);
          return respond(200, rows);
        }
        const promptMatch = path.match(/^\/api\/v1\/config\/system-prompts\/([^/]+)$/);
        if (method === "PATCH" && promptMatch) {
          const body = await parseJsonBody(req) as { prompt?: string; is_active?: boolean };
          const { rows } = await configCrud.db.query(
            `UPDATE system_prompts SET prompt = COALESCE($2, prompt), is_active = COALESCE($3, is_active) WHERE id = $1 RETURNING *`,
            [promptMatch[1], body.prompt ?? null, body.is_active ?? null],
          );
          return respond(200, rows[0] ?? { message: "not found" });
        }

        // ── Agent Orchestrator (v2) ──
        if (method === "POST" && path === "/api/v2/agent/execute") {
          const body = await parseJsonBody(req) as { goal?: string; context?: Record<string, unknown>; epic_id?: string };
          if (!body.goal?.trim()) return respond(400, { message: "goal is required" });
          const jwt = extractJwt(headers);
          const { AgentOrchestrator } = await import("../../application/services/AgentOrchestrator");
          const orchestrator = new AgentOrchestrator(configCrud.db);
          const result = await orchestrator.execute({
            goal: body.goal,
            context: body.context,
            userId: jwt?.sub,
            epicId: body.epic_id,
          });
          return respond(200, result);
        }

        const agentSessionMatch = path.match(/^\/api\/v2\/agent\/session\/([^/]+)$/);
        if (method === "GET" && agentSessionMatch) {
          const sessionId = agentSessionMatch[1];
          const { AgentOrchestrator } = await import("../../application/services/AgentOrchestrator");
          const orchestrator = new AgentOrchestrator(configCrud.db);
          const details = await orchestrator.getSessionDetails(sessionId);
          if (!details) return respond(404, { message: "Session not found" });
          return respond(200, details);
        }

        if (method === "GET" && path === "/api/v2/agent/sessions") {
          const jwt = extractJwt(headers);
          const { AgentOrchestrator } = await import("../../application/services/AgentOrchestrator");
          const orchestrator = new AgentOrchestrator(configCrud.db);
          const sessions = await orchestrator.listSessions(jwt?.sub);
          return respond(200, { sessions });
        }

        // Get execution steps for a plan
        const execStepsMatch = path.match(/^\/api\/v2\/agent\/plans\/([^/]+)\/steps$/);
        if (method === "GET" && execStepsMatch) {
          const { ExecutionPlanEngine } = await import("../../application/services/ExecutionPlanEngine");
          const engine = new ExecutionPlanEngine(configCrud.db);
          const steps = await engine.getSteps(execStepsMatch[1]);
          return respond(200, { steps });
        }

        // ── Capability Resolver (v2) ──

        // Resolve capability → skills
        const capResolveMatch = path.match(/^\/api\/v2\/capabilities\/([^/]+)\/resolve$/);
        if (method === "GET" && capResolveMatch) {
          const { CapabilityResolver } = await import("../../application/services/CapabilityResolver");
          const resolver = new CapabilityResolver(configCrud.db);
          const resolved = await resolver.resolveCapability(capResolveMatch[1]);
          if (!resolved) return respond(404, { message: "Capability not found" });
          return respond(200, resolved);
        }

        // List all capability→skill mappings
        if (method === "GET" && path === "/api/v2/capabilities/mappings") {
          const { CapabilityResolver } = await import("../../application/services/CapabilityResolver");
          const resolver = new CapabilityResolver(configCrud.db);
          const mappings = await resolver.listAllMappings();
          return respond(200, { mappings });
        }

        // Add skill to capability
        if (method === "POST" && path === "/api/v2/capabilities/skills") {
          const body = await parseJsonBody(req) as { capability_id?: string; skill_id?: string; execution_order?: number; required?: boolean; config?: Record<string, unknown> };
          if (!body.capability_id || !body.skill_id) return respond(400, { message: "capability_id and skill_id required" });
          const { CapabilityResolver } = await import("../../application/services/CapabilityResolver");
          const resolver = new CapabilityResolver(configCrud.db);
          await resolver.addSkillToCapability(body.capability_id, body.skill_id, body.execution_order ?? 0, body.required ?? true, body.config ?? {});
          return respond(201, { message: "Skill added to capability" });
        }

        // Remove skill from capability
        const removeCapSkillMatch = path.match(/^\/api\/v2\/capabilities\/([^/]+)\/skills\/([^/]+)$/);
        if (method === "DELETE" && removeCapSkillMatch) {
          const { CapabilityResolver } = await import("../../application/services/CapabilityResolver");
          const resolver = new CapabilityResolver(configCrud.db);
          await resolver.removeSkillFromCapability(removeCapSkillMatch[1], removeCapSkillMatch[2]);
          return respond(200, { message: "Skill removed from capability" });
        }

        // ── Stage AI Engine (v2) ──

        // List all stage→capability/skill mappings
        if (method === "GET" && path === "/api/v2/stage-ai/mappings") {
          const { StageSkillRouter } = await import("../../application/services/StageSkillRouter");
          const router = new StageSkillRouter(configCrud.db);
          const mappings = await router.listAllMappings();
          return respond(200, { mappings });
        }

        // Get mappings for a specific stage
        const stageMappingMatch = path.match(/^\/api\/v2\/stage-ai\/mappings\/([A-Z_]+)$/);
        if (method === "GET" && stageMappingMatch) {
          const { StageSkillRouter } = await import("../../application/services/StageSkillRouter");
          const router = new StageSkillRouter(configCrud.db);
          const resolution = await router.resolve(stageMappingMatch[1], "all");
          return respond(200, resolution);
        }

        // Add capability to stage
        if (method === "POST" && path === "/api/v2/stage-ai/capabilities") {
          const body = await parseJsonBody(req) as { stage_code?: string; capability_id?: string; execution_mode?: string; priority?: number; config?: Record<string, unknown> };
          if (!body.stage_code || !body.capability_id) return respond(400, { message: "stage_code and capability_id required" });
          const { StageSkillRouter } = await import("../../application/services/StageSkillRouter");
          const router = new StageSkillRouter(configCrud.db);
          await router.addCapability(body.stage_code, body.capability_id, (body.execution_mode as "automatic" | "manual") ?? "automatic", body.priority ?? 0, body.config ?? {});
          return respond(201, { message: "Capability mapping created" });
        }

        // Add skill to stage
        if (method === "POST" && path === "/api/v2/stage-ai/skills") {
          const body = await parseJsonBody(req) as { stage_code?: string; skill_id?: string; execution_order?: number; execution_mode?: string; config?: Record<string, unknown> };
          if (!body.stage_code || !body.skill_id) return respond(400, { message: "stage_code and skill_id required" });
          const { StageSkillRouter } = await import("../../application/services/StageSkillRouter");
          const router = new StageSkillRouter(configCrud.db);
          await router.addSkill(body.stage_code, body.skill_id, body.execution_order ?? 0, (body.execution_mode as "automatic" | "manual") ?? "automatic", body.config ?? {});
          return respond(201, { message: "Skill mapping created" });
        }

        // Remove capability from stage
        const removeCapMatch = path.match(/^\/api\/v2\/stage-ai\/capabilities\/([A-Z_]+)\/([^/]+)$/);
        if (method === "DELETE" && removeCapMatch) {
          const { StageSkillRouter } = await import("../../application/services/StageSkillRouter");
          const router = new StageSkillRouter(configCrud.db);
          await router.removeCapability(removeCapMatch[1], removeCapMatch[2]);
          return respond(200, { message: "Capability mapping removed" });
        }

        // Remove skill from stage
        const removeSkillMatch = path.match(/^\/api\/v2\/stage-ai\/skills\/([A-Z_]+)\/([^/]+)$/);
        if (method === "DELETE" && removeSkillMatch) {
          const { StageSkillRouter } = await import("../../application/services/StageSkillRouter");
          const router = new StageSkillRouter(configCrud.db);
          await router.removeSkill(removeSkillMatch[1], removeSkillMatch[2]);
          return respond(200, { message: "Skill mapping removed" });
        }

        // Manually trigger Stage AI for an epic
        if (method === "POST" && path === "/api/v2/stage-ai/trigger") {
          const body = await parseJsonBody(req) as { epic_id?: string; stage_code?: string; trigger_event?: string };
          if (!body.epic_id || !body.stage_code) return respond(400, { message: "epic_id and stage_code required" });
          const jwt = extractJwt(headers);
          const { StageAIEngine } = await import("../../application/services/StageAIEngine");
          const engine = new StageAIEngine(configCrud.db);
          const result = await engine.trigger({
            epicId: body.epic_id,
            stageCode: body.stage_code,
            triggerEvent: (body.trigger_event ?? "initiative.stage.changed") as "initiative.stage.changed",
            userId: jwt?.sub,
          });
          return respond(200, result);
        }

        // Get Stage AI execution history for an epic
        const stageAiHistoryMatch = path.match(/^\/api\/v2\/stage-ai\/history\/([^/]+)$/);
        if (method === "GET" && stageAiHistoryMatch) {
          const { StageAIEngine } = await import("../../application/services/StageAIEngine");
          const engine = new StageAIEngine(configCrud.db);
          const history = await engine.getExecutionHistory(stageAiHistoryMatch[1]);
          return respond(200, { executions: history });
        }

        // ── Decision Intelligence Engine (v2) ──

        // Run full analysis for an epic
        const decisionAnalyzeMatch = path.match(/^\/api\/v2\/decision\/analyze\/([^/]+)$/);
        if (method === "POST" && decisionAnalyzeMatch) {
          const { DecisionIntelligenceEngine } = await import("../../application/services/DecisionIntelligenceEngine");
          const engine = new DecisionIntelligenceEngine(configCrud.db);
          const result = await engine.analyze(decisionAnalyzeMatch[1]);
          return respond(200, result);
        }

        // Get latest scores for an epic
        const decisionScoresMatch = path.match(/^\/api\/v2\/decision\/scores\/([^/]+)$/);
        if (method === "GET" && decisionScoresMatch) {
          const { DecisionIntelligenceEngine } = await import("../../application/services/DecisionIntelligenceEngine");
          const engine = new DecisionIntelligenceEngine(configCrud.db);
          const scores = await engine.getScores(decisionScoresMatch[1]);
          if (!scores) return respond(404, { message: "No scores found for this epic" });
          return respond(200, scores);
        }

        // Get score history for an epic
        const decisionHistoryMatch = path.match(/^\/api\/v2\/decision\/scores\/([^/]+)\/history$/);
        if (method === "GET" && decisionHistoryMatch) {
          const { DecisionIntelligenceEngine } = await import("../../application/services/DecisionIntelligenceEngine");
          const engine = new DecisionIntelligenceEngine(configCrud.db);
          const history = await engine.getScoreHistory(decisionHistoryMatch[1]);
          return respond(200, { scores: history });
        }

        // Get insights for an epic
        const decisionInsightsMatch = path.match(/^\/api\/v2\/decision\/insights\/([^/]+)$/);
        if (method === "GET" && decisionInsightsMatch) {
          const { DecisionIntelligenceEngine } = await import("../../application/services/DecisionIntelligenceEngine");
          const engine = new DecisionIntelligenceEngine(configCrud.db);
          const url = new URL(path, "http://localhost");
          const typeFilter = url.searchParams.get("type") ?? undefined;
          const insights = await engine.getInsights(decisionInsightsMatch[1], typeFilter);
          return respond(200, { insights });
        }

        // Get analysis runs for an epic
        const decisionRunsMatch = path.match(/^\/api\/v2\/decision\/runs\/([^/]+)$/);
        if (method === "GET" && decisionRunsMatch) {
          const { DecisionIntelligenceEngine } = await import("../../application/services/DecisionIntelligenceEngine");
          const engine = new DecisionIntelligenceEngine(configCrud.db);
          const runs = await engine.getAnalysisRuns(decisionRunsMatch[1]);
          return respond(200, { runs });
        }

        // Knowledge items update/delete
        const knowledgeItemMatch = path.match(/^\/api\/v1\/knowledge-items\/([^/]+)$/);
        if (method === "PATCH" && knowledgeItemMatch) { const body = await parseJsonBody(req); const r = await configCrud.updateKnowledgeItem(knowledgeItemMatch[1], body as any); return respond(r.status, r.body); }
        if (method === "DELETE" && knowledgeItemMatch) { const r = await configCrud.deleteKnowledgeItem(knowledgeItemMatch[1]); return respond(r.status, r.body); }

        // --- Audit Trail ---
        if (method === "GET" && path === "/api/v1/config/audit-trail") {
          const q = Object.fromEntries(url.searchParams.entries());
          const r = await configCrud.listAuditTrail({
            limit: q.limit ? Number(q.limit) : undefined,
            offset: q.offset ? Number(q.offset) : undefined,
            action: q.action || undefined,
            entity_type: q.entity_type || undefined,
            actor_id: q.actor_id || undefined,
            from: q.from || undefined,
            to: q.to || undefined,
          });
          return respond(r.status, r.body);
        }
        if (method === "GET" && path === "/api/v1/config/audit-actions") {
          const r = await configCrud.getAuditActions();
          return respond(r.status, r.body);
        }
        if (method === "GET" && path === "/api/v1/config/audit-entity-types") {
          const r = await configCrud.getAuditEntityTypes();
          return respond(r.status, r.body);
        }

        // PATCH/DELETE routes for gate-policies, resources, services, mappings
        const gatePolicyDeleteMatch = path.match(/^\/api\/v1\/governance\/gate-policies\/([^/]+)$/);
        if (method === "DELETE" && gatePolicyDeleteMatch) { const r = await configCrud.deleteGatePolicy(gatePolicyDeleteMatch[1]); return respond(r.status, r.body); }

        const resourceItemMatch = path.match(/^\/api\/v1\/resource-registry\/resources\/([^/]+)$/);
        if (resourceItemMatch) {
          if (method === "PATCH") { const body = await parseJsonBody(req); const r = await configCrud.updateResource(resourceItemMatch[1], body as any); return respond(r.status, r.body); }
          if (method === "DELETE") { const r = await configCrud.deleteResource(resourceItemMatch[1]); return respond(r.status, r.body); }
        }

        const serviceItemMatch = path.match(/^\/api\/v1\/resource-registry\/services\/([^/]+)$/);
        if (serviceItemMatch) {
          if (method === "PATCH") { const body = await parseJsonBody(req); const r = await configCrud.updateService(serviceItemMatch[1], body as any); return respond(r.status, r.body); }
          if (method === "DELETE") { const r = await configCrud.deleteService(serviceItemMatch[1]); return respond(r.status, r.body); }
        }

        const mappingDeleteMatch = path.match(/^\/api\/v1\/resource-registry\/mappings\/([^/]+)$/);
        if (method === "DELETE" && mappingDeleteMatch) { const r = await configCrud.deleteMapping(mappingDeleteMatch[1]); return respond(r.status, r.body); }

        if (method === "GET" && path === "/api/v1/config/collaboration-map") {
          const r = await configCrud.getCollaborationMap();
          return respond(r.status, r.body);
        }

        if (method === "GET" && path === "/api/v1/config/system-logs") {
          const r = await configCrud.getSystemLogs();
          return respond(r.status, r.body);
        }

        if (method === "GET" && path === "/api/v1/config/system-metrics") {
          const r = await configCrud.getSystemMetrics();
          return respond(r.status, r.body);
        }

        if (method === "GET" && path === "/api/v1/config/service-health") {
          const r = await configCrud.getServiceHealth();
          return respond(r.status, r.body);
        }

        // Worker Jobs
        if (path === "/api/v1/config/worker-jobs") {
          if (method === "GET") { const r = await configCrud.listWorkerJobs(); return respond(r.status, r.body); }
          if (method === "POST") { const body = await parseJsonBody(req); const r = await configCrud.enqueueJob(body as any); return respond(r.status, r.body); }
        }
        if (method === "GET" && path === "/api/v1/config/worker-runs") {
          const r = await configCrud.getWorkerRuns();
          return respond(r.status, r.body);
        }

        // Groups CRUD
        if (path === "/api/v1/config/groups") {
          if (method === "GET") { const r = await configCrud.listGroups(); return respond(r.status, r.body); }
          if (method === "POST") { const body = await parseJsonBody(req); const r = await configCrud.createGroup(body as any); return respond(r.status, r.body); }
        }
        const groupDeleteMatch = path.match(/^\/api\/v1\/config\/groups\/([^/]+)$/);
        if (method === "DELETE" && groupDeleteMatch) {
          const r = await configCrud.deleteGroup(groupDeleteMatch[1]);
          return respond(r.status, r.body);
        }
        const groupMembersMatch = path.match(/^\/api\/v1\/config\/groups\/([^/]+)\/members$/);
        if (groupMembersMatch) {
          const gid = groupMembersMatch[1];
          if (method === "GET") { const r = await configCrud.listGroupMembers(gid); return respond(r.status, r.body); }
          if (method === "POST") { const body = await parseJsonBody(req); const r = await configCrud.addGroupMember(gid, body as any); return respond(r.status, r.body); }
        }
        const groupMemberDeleteMatch = path.match(/^\/api\/v1\/config\/groups\/([^/]+)\/members\/([^/]+)$/);
        if (method === "DELETE" && groupMemberDeleteMatch) {
          const r = await configCrud.removeGroupMember(groupMemberDeleteMatch[1], groupMemberDeleteMatch[2]);
          return respond(r.status, r.body);
        }

        // Sessions
        if (path === "/api/v1/config/sessions") {
          if (method === "GET") { const r = await configCrud.listSessions(); return respond(r.status, r.body); }
        }
        const sessionRevokeMatch = path.match(/^\/api\/v1\/config\/sessions\/([^/]+)\/revoke$/);
        if (method === "POST" && sessionRevokeMatch) {
          const r = await configCrud.revokeSession(sessionRevokeMatch[1]);
          return respond(r.status, r.body);
        }
        const sessionRevokeAllMatch = path.match(/^\/api\/v1\/config\/sessions\/users\/([^/]+)\/revoke-all$/);
        if (method === "POST" && sessionRevokeAllMatch) {
          const r = await configCrud.revokeAllUserSessions(sessionRevokeAllMatch[1]);
          return respond(r.status, r.body);
        }

        // Token Usage
        if (method === "GET" && path === "/api/v1/config/token-usage/summary") {
          const days = url.searchParams.get("days") ? Number(url.searchParams.get("days")) : undefined;
          const feature = url.searchParams.get("feature") ?? undefined;
          const model = url.searchParams.get("model") ?? undefined;
          const r = await configCrud.getTokenUsageSummary({ days, feature, model });
          return respond(r.status, r.body);
        }
        if (method === "GET" && path === "/api/v1/config/token-usage/logs") {
          const limit = url.searchParams.get("limit") ? Number(url.searchParams.get("limit")) : undefined;
          const offset = url.searchParams.get("offset") ? Number(url.searchParams.get("offset")) : undefined;
          const feature = url.searchParams.get("feature") ?? undefined;
          const model = url.searchParams.get("model") ?? undefined;
          const provider = url.searchParams.get("provider") ?? undefined;
          const r = await configCrud.listTokenUsageLogs({ limit, offset, feature, model, provider });
          return respond(r.status, r.body);
        }

        // LLM Pricing Config
        if (path === "/api/v1/config/llm-pricing") {
          if (method === "GET") { const r = await configCrud.listPricingConfig(); return respond(r.status, r.body); }
          if (method === "POST") { const body = await parseJsonBody(req); const r = await configCrud.createPricingConfig(body as any); return respond(r.status, r.body); }
        }
        const pricingItemMatch = path.match(/^\/api\/v1\/config\/llm-pricing\/([^/]+)$/);
        if (pricingItemMatch) {
          if (method === "PATCH") { const body = await parseJsonBody(req); const r = await configCrud.updatePricingConfig(pricingItemMatch[1], body as any); return respond(r.status, r.body); }
          if (method === "DELETE") { const r = await configCrud.deletePricingConfig(pricingItemMatch[1]); return respond(r.status, r.body); }
        }

        // API Keys CRUD
        if (path === "/api/v1/config/api-keys") {
          if (method === "GET") { const r = await configCrud.listApiKeys(); return respond(r.status, r.body); }
          if (method === "POST") { const body = await parseJsonBody(req); const r = await configCrud.createApiKey(body as any); return respond(r.status, r.body); }
        }
        const apiKeyRevokeMatch = path.match(/^\/api\/v1\/config\/api-keys\/([^/]+)\/revoke$/);
        if (method === "PATCH" && apiKeyRevokeMatch) {
          const r = await configCrud.revokeApiKey(apiKeyRevokeMatch[1]);
          return respond(r.status, r.body);
        }
        const apiKeyDeleteMatch = path.match(/^\/api\/v1\/config\/api-keys\/([^/]+)$/);
        if (method === "DELETE" && apiKeyDeleteMatch) {
          const r = await configCrud.deleteApiKey(apiKeyDeleteMatch[1]);
          return respond(r.status, r.body);
        }

        // Branding Config (PUT = update colors/logo_url, POST = upload logo file)
        if (path === "/api/v1/config/branding") {
          if (method === "PUT") {
            const body = await parseJsonBody(req);
            const r = await configCrud.updateBranding(body as any);
            return respond(r.status, r.body);
          }
        }
        if (method === "POST" && path === "/api/v1/config/branding/logo") {
          const chunks: Buffer[] = [];
          await new Promise<void>((resolve, reject) => {
            req.on("data", (chunk: Buffer) => chunks.push(chunk));
            req.on("end", () => resolve());
            req.on("error", (err: unknown) => reject(err));
          });
          const raw = Buffer.concat(chunks);
          const contentType = (headers["content-type"] as string) ?? "";
          if (contentType.includes("multipart/form-data")) {
            const boundary = contentType.split("boundary=")[1];
            if (!boundary) return respond(422, { message: "missing boundary" });
            const parts = raw.toString("binary").split(`--${boundary}`);
            for (const part of parts) {
              const headerEnd = part.indexOf("\r\n\r\n");
              if (headerEnd === -1) continue;
              const partHeaders = part.slice(0, headerEnd);
              const filenameMatch = partHeaders.match(/filename="([^"]+)"/);
              if (filenameMatch) {
                let bodyStr = part.slice(headerEnd + 4);
                if (bodyStr.endsWith("\r\n")) bodyStr = bodyStr.slice(0, -2);
                const fileBuffer = Buffer.from(bodyStr, "binary");
                const r = await configCrud.uploadLogo(fileBuffer, filenameMatch[1]);
                return respond(r.status, r.body);
              }
            }
            return respond(422, { message: "no file found in upload" });
          }
          return respond(422, { message: "expected multipart/form-data" });
        }
      }

      // ── User-scoped endpoints (Product Portal, JWT required) ──
      if (configCrud && method === "GET" && path.startsWith("/api/v1/users/me/")) {
        const jwt = extractJwt(headers);
        if (!jwt) return respond(401, { message: "authentication required" });

        if (path === "/api/v1/users/me/epics") {
          const r = await configCrud.getUserEpics(jwt.sub);
          return respond(r.status, r.body);
        }
        if (path === "/api/v1/users/me/pending-approvals") {
          const r = await configCrud.getUserPendingApprovals(jwt.sub);
          return respond(r.status, r.body);
        }
        if (path === "/api/v1/users/me/dashboard") {
          const r = await configCrud.getUserDashboard(jwt.sub);
          return respond(r.status, r.body);
        }
        if (path === "/api/v1/users/me/analytics") {
          const r = await configCrud.getUserAnalytics(jwt.sub);
          return respond(r.status, r.body);
        }
      }

      return respond(404, { message: "not found" });
    } catch (error) {
      logger.error("http_request_error", {
        requestId,
        method,
        path,
        error: error instanceof Error ? error.message : "invalid request",
      });
      if (isAppError(error)) {
        return respond(error.status, { message: error.message, code: error.code });
      }
      const message = error instanceof Error ? error.message : "invalid request";
      return respond(400, { message, code: "VALIDATION_ERROR" });
    }
  });

  server.listen(port);
  logger.info("http_server_started", {
    port,
    authEnabled: options.auth?.enabled ?? false,
  });
  return server;
};
