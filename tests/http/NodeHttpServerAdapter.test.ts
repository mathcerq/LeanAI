import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { startNodeHttpServer } from "../../src/adapters/http/NodeHttpServerAdapter";
import { buildApp } from "../../src/infrastructure/config/buildApp";

const ADMIN_KEY = "admin-key";
const AUDITOR_KEY = "auditor-key";
const SERVICE_KEY = "service-key";

const startServer = async (options?: { readinessCheck?: () => Promise<void>; v2PreviewEnabled?: boolean }) => {
  const app = buildApp();
  const server = startNodeHttpServer(app.http, {
    port: 0,
    auth: {
      enabled: true,
      keys: {
        [ADMIN_KEY]: "ADMIN",
        [AUDITOR_KEY]: "AUDITOR",
        [SERVICE_KEY]: "SERVICE",
      },
    },
    readinessCheck: options?.readinessCheck,
    v2PreviewEnabled: options?.v2PreviewEnabled ?? false,
    v2Handlers: app.httpV2,
  });

  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string", "server address unavailable");
  const baseUrl = `http://127.0.0.1:${(address as AddressInfo).port}`;

  const close = async () =>
    new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });

  return { baseUrl, close };
};

const callJson = async (
  baseUrl: string,
  path: string,
  init: RequestInit = {},
  apiKey?: string,
) => {
  const headers = new Headers(init.headers ?? {});
  if (init.body && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  if (apiKey) headers.set("x-api-key", apiKey);

  const response = await fetch(`${baseUrl}${path}`, { ...init, headers });
  const bodyText = await response.text();
  const body: unknown = bodyText ? JSON.parse(bodyText) : {};
  return { response, body };
};

test("health endpoints return liveness and readiness", async () => {
  const { baseUrl, close } = await startServer();
  try {
    const live = await callJson(baseUrl, "/health/live");
    assert.equal(live.response.status, 200);
    assert.equal((live.body as { status?: string }).status, "alive");
    assert.ok(live.response.headers.get("x-request-id"));

    const ready = await callJson(baseUrl, "/health/ready");
    assert.equal(ready.response.status, 200);
    assert.equal((ready.body as { status?: string }).status, "ready");
  } finally {
    await close();
  }
});

test("readiness endpoint returns 503 when dependency check fails", async () => {
  const { baseUrl, close } = await startServer({
    readinessCheck: async () => {
      throw new Error("database offline");
    },
  });
  try {
    const ready = await callJson(baseUrl, "/health/ready");
    assert.equal(ready.response.status, 503);
    assert.equal((ready.body as { status?: string }).status, "not_ready");
  } finally {
    await close();
  }
});

test("resource registry enforces authentication and role-based access", async () => {
  const { baseUrl, close } = await startServer();
  try {
    const payload = JSON.stringify({
      name: "OpenAI",
      type: "LLM",
      base_url: "https://api.openai.com",
      auth_type: "API_KEY",
    });

    const withoutAuth = await callJson(baseUrl, "/api/v1/resource-registry/resources", { method: "POST", body: payload });
    assert.equal(withoutAuth.response.status, 401);

    const forbidden = await callJson(
      baseUrl,
      "/api/v1/resource-registry/resources",
      { method: "POST", body: payload },
      SERVICE_KEY,
    );
    assert.equal(forbidden.response.status, 403);

    const created = await callJson(
      baseUrl,
      "/api/v1/resource-registry/resources",
      { method: "POST", body: payload },
      ADMIN_KEY,
    );
    assert.equal(created.response.status, 201);
    assert.ok((created.body as { id?: string }).id);

    const listed = await callJson(baseUrl, "/api/v1/resource-registry/resources", { method: "GET" }, SERVICE_KEY);
    assert.equal(listed.response.status, 200);
    assert.equal(Array.isArray(listed.body), true);
    assert.equal((listed.body as unknown[]).length, 1);
  } finally {
    await close();
  }
});

test("HTTP validators reject invalid path UUID and invalid payloads", async () => {
  const { baseUrl, close } = await startServer();
  try {
    const invalidUuid = await callJson(baseUrl, "/api/v1/epics/not-a-uuid", { method: "GET" });
    assert.equal(invalidUuid.response.status, 422);
    assert.match(String((invalidUuid.body as { message?: string }).message), /valid uuid/i);

    const invalidCreatePayload = await callJson(baseUrl, "/api/v1/epics", {
      method: "POST",
      body: JSON.stringify({ title: "Only title" }),
    });
    assert.equal(invalidCreatePayload.response.status, 422);
    assert.match(String((invalidCreatePayload.body as { message?: string }).message), /description/i);
  } finally {
    await close();
  }
});

test("application errors are mapped to semantic HTTP status codes", async () => {
  const { baseUrl, close } = await startServer();
  try {
    const serviceRes = await callJson(
      baseUrl,
      "/api/v1/resource-registry/services",
      {
        method: "POST",
        body: JSON.stringify({ name: "ai-governance-service" }),
      },
      ADMIN_KEY,
    );
    assert.equal(serviceRes.response.status, 201);
    const serviceId = (serviceRes.body as { id: string }).id;

    const resourceRes = await callJson(
      baseUrl,
      "/api/v1/resource-registry/resources",
      {
        method: "POST",
        body: JSON.stringify({
          name: "OpenAI",
          type: "LLM",
          base_url: "https://api.openai.com",
          auth_type: "API_KEY",
        }),
      },
      ADMIN_KEY,
    );
    assert.equal(resourceRes.response.status, 201);
    const resourceId = (resourceRes.body as { id: string }).id;

    const mappingRes = await callJson(
      baseUrl,
      "/api/v1/resource-registry/mappings",
      {
        method: "POST",
        body: JSON.stringify({
          service_id: serviceId,
          resource_id: resourceId,
          purpose: "assessment",
        }),
      },
      ADMIN_KEY,
    );
    assert.equal(mappingRes.response.status, 201);

    const criticalAllowRes = await callJson(
      baseUrl,
      "/api/v1/resource-registry/access-logs",
      {
        method: "POST",
        body: JSON.stringify({
          service_id: serviceId,
          resource_id: resourceId,
          operation: "POST /v1/chat/completions",
          result: "SUCCESS",
          prism: {
            purpose: "critical-analysis",
            data_classification: "restricted",
            risk_level: "CRITICAL",
            decision: "ALLOW",
            policy_version: "2026.03",
          },
        }),
      },
      SERVICE_KEY,
    );
    assert.equal(criticalAllowRes.response.status, 403);
    assert.equal((criticalAllowRes.body as { code?: string }).code, "FORBIDDEN");

    const notFoundEpicRes = await callJson(
      baseUrl,
      "/api/v1/epics/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/ai-assessment",
      { method: "POST" },
    );
    assert.equal(notFoundEpicRes.response.status, 404);
    assert.equal((notFoundEpicRes.body as { code?: string }).code, "NOT_FOUND");
  } finally {
    await close();
  }
});

test("team registry and ai-feedback endpoints enforce auth and validation", async () => {
  const { baseUrl, close } = await startServer();
  try {
    const teamForbidden = await callJson(
      baseUrl,
      "/api/v1/teams",
      {
        method: "POST",
        body: JSON.stringify({ name: "Marketing", department: "Growth" }),
      },
      SERVICE_KEY,
    );
    assert.equal(teamForbidden.response.status, 403);

    const teamCreated = await callJson(
      baseUrl,
      "/api/v1/teams",
      {
        method: "POST",
        body: JSON.stringify({ name: "Marketing", department: "Growth" }),
      },
      ADMIN_KEY,
    );
    assert.equal(teamCreated.response.status, 201);

    const teamList = await callJson(baseUrl, "/api/v1/teams", { method: "GET" }, SERVICE_KEY);
    assert.equal(teamList.response.status, 200);
    assert.equal((teamList.body as unknown[]).length, 1);

    const invalidFeedback = await callJson(
      baseUrl,
      "/api/v1/ai-assessments/not-a-uuid/feedback",
      {
        method: "POST",
        body: JSON.stringify({ feedback_text: "fix assumptions" }),
      },
      SERVICE_KEY,
    );
    assert.equal(invalidFeedback.response.status, 422);
  } finally {
    await close();
  }
});

test("structure, gate policies, collaboration map and insights endpoints work", async () => {
  const { baseUrl, close } = await startServer();
  try {
    const gatePolicies = await callJson(baseUrl, "/api/v1/governance/gate-policies", { method: "GET" }, AUDITOR_KEY);
    assert.equal(gatePolicies.response.status, 200);
    assert.equal(Array.isArray(gatePolicies.body), true);

    const createdEpic = await callJson(baseUrl, "/api/v1/epics", {
      method: "POST",
      body: JSON.stringify({
        title: "Smart Portfolio Assistant",
        description: "AI assistant for product governance",
        market_opportunity: "Large cross-functional demand with measurable ROI and adoption potential",
      }),
    });
    assert.equal(createdEpic.response.status, 201);
    const epicId = (createdEpic.body as { id: string }).id;

    const structured = await callJson(baseUrl, `/api/v1/epics/${epicId}/structure`, {
      method: "PATCH",
      body: JSON.stringify({
        customer_problem: "Current process is fragmented and slow",
        strategy_alignment: "Supports 2026 strategic operating model",
      }),
    });
    assert.equal(structured.response.status, 200);
    assert.equal((structured.body as { stage?: string }).stage, "STRUCTURE");

    const assessed = await callJson(baseUrl, `/api/v1/epics/${epicId}/ai-assessment`, { method: "POST" });
    assert.equal(assessed.response.status, 200);

    const businessCase = await callJson(baseUrl, `/api/v1/epics/${epicId}/business-case`, { method: "POST" });
    assert.equal(businessCase.response.status, 200);

    const approvalReg = await callJson(baseUrl, `/api/v1/epics/${epicId}/approvals`, {
      method: "POST",
      body: JSON.stringify({
        department: "REGULATORY",
        status: "APPROVED",
      }),
    });
    assert.equal(approvalReg.response.status, 200);

    const approvalFin = await callJson(baseUrl, `/api/v1/epics/${epicId}/approvals`, {
      method: "POST",
      body: JSON.stringify({
        department: "FINANCIAL",
        status: "APPROVED",
      }),
    });
    assert.equal(approvalFin.response.status, 200);

    const decision = await callJson(baseUrl, `/api/v1/epics/${epicId}/decision`, {
      method: "POST",
      body: JSON.stringify({
        decision: "APPROVED",
      }),
    });
    assert.equal(decision.response.status, 200);

    const initiatives = await callJson(baseUrl, "/api/v1/initiative-board", { method: "GET" });
    assert.equal(initiatives.response.status, 200);
    const initiativeId = (initiatives.body as Array<{ id: string }>)[0]?.id;
    assert.ok(initiativeId);

    const createdTeam = await callJson(
      baseUrl,
      "/api/v1/teams",
      {
        method: "POST",
        body: JSON.stringify({ name: "Technology", department: "Engineering" }),
      },
      ADMIN_KEY,
    );
    assert.equal(createdTeam.response.status, 201);
    const teamId = (createdTeam.body as { id: string }).id;

    const joined = await callJson(baseUrl, `/api/v1/initiatives/${initiativeId}/join`, {
      method: "POST",
      body: JSON.stringify({
        team_id: teamId,
        stage: "EXECUTION",
      }),
    });
    assert.equal(joined.response.status, 200);

    const collaborationMap = await callJson(
      baseUrl,
      `/api/v1/initiative-board/collaboration-map?initiative_id=${initiativeId}`,
      { method: "GET" },
      AUDITOR_KEY,
    );
    assert.equal(collaborationMap.response.status, 200);
    assert.equal(Array.isArray(collaborationMap.body), true);
    assert.equal((collaborationMap.body as unknown[]).length, 1);

    const outcomeInsights = await callJson(baseUrl, "/api/v1/insights/outcomes", { method: "GET" }, AUDITOR_KEY);
    assert.equal(outcomeInsights.response.status, 200);
    assert.ok((outcomeInsights.body as { totals?: object }).totals);

    const approvalInsights = await callJson(baseUrl, "/api/v1/insights/approvals", { method: "GET" }, AUDITOR_KEY);
    assert.equal(approvalInsights.response.status, 200);
    assert.ok((approvalInsights.body as { byDepartment?: object }).byDepartment);
  } finally {
    await close();
  }
});

test("v2 preview routes are disabled by default", async () => {
  const { baseUrl, close } = await startServer();
  try {
    const response = await callJson(baseUrl, "/api/v2/journeys/templates", { method: "GET" }, ADMIN_KEY);
    assert.equal(response.response.status, 404);
    assert.match(String((response.body as { message?: string }).message), /v2 preview disabled/i);
  } finally {
    await close();
  }
});

test("v2 preview routes work when enabled for legacy and alias paths", async () => {
  const { baseUrl, close } = await startServer({ v2PreviewEnabled: true });
  try {
    const capability = await callJson(
      baseUrl,
      "/api/v2/capabilities",
      {
        method: "POST",
        body: JSON.stringify({
          name: "Risk Analysis",
          domain: "GOVERNANCE",
          input_schema: { proposal: "object" },
          output_schema: { risk_report: "object" },
        }),
      },
      ADMIN_KEY,
    );
    assert.equal(capability.response.status, 201);
    const capabilityId = (capability.body as { id: string }).id;

    const skill = await callJson(
      baseUrl,
      "/api/v2/skills",
      {
        method: "POST",
        body: JSON.stringify({
          name: "Query SQL Risk DB",
          type: "SQL_QUERY",
          capability_id: capabilityId,
          execution_order: 1,
        }),
      },
      ADMIN_KEY,
    );
    assert.equal(skill.response.status, 201);
    const skillId = (skill.body as { id: string }).id;

    const template = await callJson(
      baseUrl,
      "/api/v2/journeys/templates",
      {
        method: "POST",
        body: JSON.stringify({
          name: "Onboarding",
          created_by: "00000000-0000-0000-0000-000000000001",
        }),
      },
      ADMIN_KEY,
    );
    assert.equal(template.response.status, 201);
    const templateId = (template.body as { id: string }).id;

    const capabilityVersion = await callJson(
      baseUrl,
      `/api/v2/capabilities/${capabilityId}/versions`,
      {
        method: "POST",
        body: JSON.stringify({
          version: 2,
          contract: { input: "proposal", output: "risk_report_v2" },
          is_active: true,
        }),
      },
      ADMIN_KEY,
    );
    assert.equal(capabilityVersion.response.status, 201);

    const session = await callJson(
      baseUrl,
      "/api/v2/agent/sessions",
      {
        method: "POST",
        body: JSON.stringify({
          user_id: "00000000-0000-0000-0000-000000000010",
          context_type: "EPIC",
          context_id: "00000000-0000-0000-0000-000000000011",
        }),
      },
      SERVICE_KEY,
    );
    assert.equal(session.response.status, 201);
    const sessionId = (session.body as { id: string }).id;

    const task = await callJson(
      baseUrl,
      "/api/v2/agent/tasks",
      {
        method: "POST",
        body: JSON.stringify({
          session_id: sessionId,
          intent: "risk analysis",
          capability_id: capabilityId,
          input_payload: { proposal: "new customer onboarding" },
        }),
      },
      SERVICE_KEY,
    );
    assert.equal(task.response.status, 201);
    const taskBody = task.body as {
      task: { id: string; status: string };
      summary: { total_steps: number; failed_steps: number };
    };
    assert.equal(taskBody.task.status, "COMPLETED");
    assert.equal(taskBody.summary.total_steps > 0, true);

    const taskDetail = await callJson(baseUrl, `/api/v2/agent/tasks/${taskBody.task.id}`, { method: "GET" }, SERVICE_KEY);
    assert.equal(taskDetail.response.status, 200);
    const taskDetailBody = taskDetail.body as { steps: unknown[]; execution_logs: unknown[] };
    assert.equal(taskDetailBody.steps.length > 0, true);
    assert.equal(taskDetailBody.execution_logs.length > 0, true);

    const run = await callJson(
      baseUrl,
      "/api/v2/journeys/runs",
      {
        method: "POST",
        body: JSON.stringify({
          template_id: templateId,
          created_by: "00000000-0000-0000-0000-000000000001",
        }),
      },
      SERVICE_KEY,
    );
    assert.equal(run.response.status, 201);
    const runId = (run.body as { id: string }).id;

    const route = await callJson(
      baseUrl,
      "/api/v2/agent-router/route",
      {
        method: "POST",
        body: JSON.stringify({
          journey_run_id: runId,
          step_key: "credit_analysis",
          context: { profile: "new_customer" },
        }),
      },
      SERVICE_KEY,
    );
    assert.equal(route.response.status, 200);
    const routeBody = route.body as {
      journey_step_run_id: string;
      selected_skill_chain: Array<{ skill_id: string; skill_version_id: string }>;
    };
    assert.equal(routeBody.selected_skill_chain.length > 0, true);

    const execute = await callJson(
      baseUrl,
      "/api/v2/skill-engine/execute",
      {
        method: "POST",
        body: JSON.stringify({
          journey_step_run_id: routeBody.journey_step_run_id,
          skill_chain: [
            {
              skill_id: skillId,
              skill_version_id: routeBody.selected_skill_chain[0]?.skill_version_id,
            },
          ],
        }),
      },
      SERVICE_KEY,
    );
    assert.equal(execute.response.status, 200);
    assert.equal((execute.body as { status?: string }).status, "COMPLETED");
  } finally {
    await close();
  }
});
