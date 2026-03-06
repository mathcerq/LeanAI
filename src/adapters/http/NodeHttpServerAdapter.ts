import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { LeanPortfolioHttpHandlers } from "./LeanPortfolioHttpHandlers";
import { LeanPortfolioV2PreviewHandlers } from "./LeanPortfolioV2PreviewHandlers";
import { ApiKeyAuthorizer, AuthRole, createApiKeyAuthorizer } from "./ApiKeyAuth";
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
  v2PreviewEnabled?: boolean;
  v2Handlers?: LeanPortfolioV2PreviewHandlers;
  readinessCheck?: (() => Promise<void>) | undefined;
  logger?: ServerLogger;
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
  const authorizer = createApiKeyAuthorizer({
    enabled: options.auth?.enabled ?? false,
    keys: options.auth?.keys ?? {},
  });

  const server = createServer(async (req, res) => {
    const startedAt = Date.now();
    const method = req.method ?? "GET";
    const url = new URL(req.url ?? "/", "http://localhost");
    const path = url.pathname;
    const headers = req.headers as HeadersMap;
    const requestId = (headers["x-request-id"] as string | undefined) ?? randomUUID();
    const authContext = authorizer.authenticate(headers);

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

      if (path.startsWith("/api/v2/")) {
        if (!options.v2PreviewEnabled || !options.v2Handlers) {
          return respond(404, { message: "v2 preview disabled" });
        }

        if (method === "POST" && path === "/api/v2/journeys/templates") {
          if (!guard(authorizer, authContext, ["ADMIN"], respond)) return;
          const body = await parseJsonBody(req);
          const response = await options.v2Handlers.createJourneyTemplate(body);
          return respond(response.status, response.body);
        }

        if (method === "GET" && path === "/api/v2/journeys/templates") {
          if (!guard(authorizer, authContext, ["ADMIN", "AUDITOR", "SERVICE"], respond)) return;
          const response = await options.v2Handlers.listJourneyTemplates();
          return respond(response.status, response.body);
        }

        if (method === "POST" && path === "/api/v2/journeys/runs") {
          if (!guard(authorizer, authContext, ["ADMIN", "SERVICE"], respond)) return;
          const body = await parseJsonBody(req);
          const response = await options.v2Handlers.startJourneyRun(body);
          return respond(response.status, response.body);
        }

        const v2JourneyRunMatch = path.match(/^\/api\/v2\/journeys\/runs\/([^/]+)$/);
        if (method === "GET" && v2JourneyRunMatch) {
          if (!guard(authorizer, authContext, ["ADMIN", "AUDITOR", "SERVICE"], respond)) return;
          const id = validateUuidParam(v2JourneyRunMatch[1]);
          if (!id.ok) return respondValidation(id.message);
          const response = await options.v2Handlers.getJourneyRun(id.value);
          return respond(response.status, response.body);
        }

        if (method === "POST" && path === "/api/v2/agent-router/route") {
          if (!guard(authorizer, authContext, ["ADMIN", "SERVICE"], respond)) return;
          const body = await parseJsonBody(req);
          const response = await options.v2Handlers.routeJourneyStep(body);
          return respond(response.status, response.body);
        }

        if (method === "POST" && path === "/api/v2/agent/sessions") {
          if (!guard(authorizer, authContext, ["ADMIN", "SERVICE"], respond)) return;
          const body = await parseJsonBody(req);
          const response = await options.v2Handlers.createAgentSession(body);
          return respond(response.status, response.body);
        }

        if (method === "POST" && path === "/api/v2/agent/tasks") {
          if (!guard(authorizer, authContext, ["ADMIN", "SERVICE"], respond)) return;
          const body = await parseJsonBody(req);
          const response = await options.v2Handlers.submitAgentTask(body);
          return respond(response.status, response.body);
        }

        const v2AgentTaskMatch = path.match(/^\/api\/v2\/agent\/tasks\/([^/]+)$/);
        if (method === "GET" && v2AgentTaskMatch) {
          if (!guard(authorizer, authContext, ["ADMIN", "AUDITOR", "SERVICE"], respond)) return;
          const id = validateUuidParam(v2AgentTaskMatch[1]);
          if (!id.ok) return respondValidation(id.message);
          const response = await options.v2Handlers.getAgentTask(id.value);
          return respond(response.status, response.body);
        }

        if (
          method === "POST"
          && (path === "/api/v2/capability-registry/capabilities" || path === "/api/v2/capabilities")
        ) {
          if (!guard(authorizer, authContext, ["ADMIN"], respond)) return;
          const body = await parseJsonBody(req);
          const response = await options.v2Handlers.registerCapability(body);
          return respond(response.status, response.body);
        }

        if (
          method === "GET"
          && (path === "/api/v2/capability-registry/capabilities" || path === "/api/v2/capabilities")
        ) {
          if (!guard(authorizer, authContext, ["ADMIN", "AUDITOR", "SERVICE"], respond)) return;
          const response = await options.v2Handlers.listCapabilities();
          return respond(response.status, response.body);
        }

        const v2CapabilityVersionMatch = path.match(/^\/api\/v2\/capability-registry\/capabilities\/([^/]+)\/versions$/);
        const v2CapabilityVersionAliasMatch = path.match(/^\/api\/v2\/capabilities\/([^/]+)\/versions$/);
        if (method === "POST" && (v2CapabilityVersionMatch || v2CapabilityVersionAliasMatch)) {
          if (!guard(authorizer, authContext, ["ADMIN"], respond)) return;
          const idParam = (v2CapabilityVersionMatch?.[1] ?? v2CapabilityVersionAliasMatch?.[1]) as string;
          const id = validateUuidParam(idParam);
          if (!id.ok) return respondValidation(id.message);
          const body = await parseJsonBody(req);
          const response = await options.v2Handlers.createCapabilityVersion(id.value, body);
          return respond(response.status, response.body);
        }

        if (
          method === "POST"
          && (path === "/api/v2/skill-engine/skills" || path === "/api/v2/skills")
        ) {
          if (!guard(authorizer, authContext, ["ADMIN"], respond)) return;
          const body = await parseJsonBody(req);
          const response = await options.v2Handlers.registerSkill(body);
          return respond(response.status, response.body);
        }

        if (
          method === "GET"
          && (path === "/api/v2/skill-engine/skills" || path === "/api/v2/skills")
        ) {
          if (!guard(authorizer, authContext, ["ADMIN", "AUDITOR", "SERVICE"], respond)) return;
          const response = await options.v2Handlers.listSkills();
          return respond(response.status, response.body);
        }

        if (method === "POST" && path === "/api/v2/skill-engine/execute") {
          if (!guard(authorizer, authContext, ["ADMIN", "SERVICE"], respond)) return;
          const body = await parseJsonBody(req);
          const response = await options.v2Handlers.executeSkillChain(body);
          return respond(response.status, response.body);
        }

        if (method === "POST" && path === "/api/v2/decision-intelligence/evaluate") {
          if (!guard(authorizer, authContext, ["ADMIN", "SERVICE"], respond)) return;
          const body = await parseJsonBody(req);
          const response = await options.v2Handlers.evaluateDecision(body);
          return respond(response.status, response.body);
        }

        if (method === "POST" && path === "/api/v2/governance-ai/checks") {
          if (!guard(authorizer, authContext, ["ADMIN", "SERVICE"], respond)) return;
          const body = await parseJsonBody(req);
          const response = await options.v2Handlers.runGovernanceChecks(body);
          return respond(response.status, response.body);
        }

        if (method === "POST" && path === "/api/v2/knowledge-graph/nodes") {
          if (!guard(authorizer, authContext, ["ADMIN", "SERVICE"], respond)) return;
          const body = await parseJsonBody(req);
          const response = await options.v2Handlers.upsertKnowledgeNode(body);
          return respond(response.status, response.body);
        }

        if (method === "POST" && path === "/api/v2/knowledge-graph/edges") {
          if (!guard(authorizer, authContext, ["ADMIN", "SERVICE"], respond)) return;
          const body = await parseJsonBody(req);
          const response = await options.v2Handlers.linkKnowledgeEdge(body);
          return respond(response.status, response.body);
        }

        return respond(404, { message: "v2 route not found" });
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
    v2PreviewEnabled: options.v2PreviewEnabled ?? false,
  });
  return server;
};
