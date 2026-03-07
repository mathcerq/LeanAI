import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { LeanPortfolioHttpHandlers } from "./LeanPortfolioHttpHandlers";
import { ApiKeyAuthorizer, AuthRole, createApiKeyAuthorizer } from "./ApiKeyAuth";
import { AuthHttpHandlers } from "./AuthHandlers";
import { IdentityHttpHandlers } from "./IdentityHandlers";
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
          const response = await authHandlers.login(validated.value as any);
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
