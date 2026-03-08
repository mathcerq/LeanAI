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

      const epicStructureMatch = path.match(/^\/api\/v1\/epics\/([^/]+)\/structure$/);
      if (method === "PATCH" && epicStructureMatch) {
        const id = validateUuidParam(epicStructureMatch[1]);
        if (!id.ok) return respondValidation(id.message);
        const body = await parseJsonBody(req);
        const validated = validateStructureEpicRequest(body);
        if (!validated.ok) return respondValidation(validated.message);
        const response = await handlers.structureEpic(id.value, validated.value as any);
        return respond(response.status, response.body);
      }

      const aiAssessmentMatch = path.match(/^\/api\/v1\/epics\/([^/]+)\/ai-assessment$/);
      if (method === "POST" && aiAssessmentMatch) {
        const id = validateUuidParam(aiAssessmentMatch[1]);
        if (!id.ok) return respondValidation(id.message);
        const response = await handlers.runAiAssessment(id.value);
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

      // Epic image attachments upload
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
        const savedFiles: { url: string; filename: string }[] = [];
        const fsP = await import("node:fs/promises");
        const pathMod = await import("node:path");
        const crypto = await import("node:crypto");
        const dir = pathMod.join(process.cwd(), "public", "uploads", "epics", id.value);
        await fsP.mkdir(dir, { recursive: true });
        for (const part of parts) {
          const headerEnd = part.indexOf("\r\n\r\n");
          if (headerEnd === -1) continue;
          const partHeaders = part.slice(0, headerEnd);
          const filenameMatch = partHeaders.match(/filename="([^"]+)"/);
          if (filenameMatch) {
            let bodyStr = part.slice(headerEnd + 4);
            if (bodyStr.endsWith("\r\n")) bodyStr = bodyStr.slice(0, -2);
            const fileBuffer = Buffer.from(bodyStr, "binary");
            const ext = pathMod.extname(filenameMatch[1]) || ".png";
            const fname = `${crypto.randomUUID()}${ext}`;
            await fsP.writeFile(pathMod.join(dir, fname), fileBuffer);
            savedFiles.push({ url: `/uploads/epics/${id.value}/${fname}`, filename: filenameMatch[1] });
          }
        }
        if (savedFiles.length === 0) return respond(422, { message: "no files found in upload" });
        return respond(200, { attachments: savedFiles });
      }
      if (method === "GET" && epicAttachMatch) {
        const id = validateUuidParam(epicAttachMatch[1]);
        if (!id.ok) return respondValidation(id.message);
        const fsP = await import("node:fs/promises");
        const pathMod = await import("node:path");
        const dir = pathMod.join(process.cwd(), "public", "uploads", "epics", id.value);
        try {
          const files = await fsP.readdir(dir);
          const attachments = files.map((f) => ({ url: `/uploads/epics/${id.value}/${f}`, filename: f }));
          return respond(200, { attachments });
        } catch {
          return respond(200, { attachments: [] });
        }
      }

      const approvalMatch = path.match(/^\/api\/v1\/epics\/([^/]+)\/approvals$/);
      if (method === "POST" && approvalMatch) {
        const id = validateUuidParam(approvalMatch[1]);
        if (!id.ok) return respondValidation(id.message);
        const body = await parseJsonBody(req);
        const validated = validateApprovalRequest(body);
        if (!validated.ok) return respondValidation(validated.message);
        const response = await handlers.submitApproval(id.value, validated.value as any);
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
        return respond(response.status, response.body);
      }

      if (method === "GET" && path === "/api/v1/initiative-board") {
        const response = await handlers.listInitiatives();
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
          const body = await parseJsonBody(req);
          const r = await configCrud.agentChat(body as any);
          return respond(r.status, r.body);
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

        // Knowledge items update
        const knowledgeItemMatch = path.match(/^\/api\/v1\/knowledge-items\/([^/]+)$/);
        if (method === "PATCH" && knowledgeItemMatch) { const body = await parseJsonBody(req); const r = await configCrud.updateKnowledgeItem(knowledgeItemMatch[1], body as any); return respond(r.status, r.body); }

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
          const feature = url.searchParams.get("feature") ?? undefined;
          const model = url.searchParams.get("model") ?? undefined;
          const r = await configCrud.listTokenUsageLogs({ limit, feature, model });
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
