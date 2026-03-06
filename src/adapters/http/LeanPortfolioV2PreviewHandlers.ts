import { randomUUID } from "node:crypto";
import type { HttpResponse } from "./LeanPortfolioHttpHandlers";
import type { EventBusPort } from "../../ports/integrations";
import type { PrismContext } from "../../domain/resource/types";

type UUID = string;
type Timestamp = string;

type CapabilityDomain = "PORTFOLIO" | "GOVERNANCE" | "MARKET" | "FINANCE" | "AI";
type CapabilityStatus = "ACTIVE" | "DEPRECATED";
type SkillType = "LLM" | "VECTOR_SEARCH" | "GRAPH_QUERY" | "HTTP_API" | "SQL_QUERY" | "WEBHOOK";
type SkillStatus = "ACTIVE" | "DISABLED";
type AgentSessionStatus = "ACTIVE" | "CLOSED";
type AgentTaskStatus = "PLANNED" | "RUNNING" | "COMPLETED" | "FAILED";
type ExecutionStepStatus = "PENDING" | "RUNNING" | "COMPLETED" | "FAILED";
type JourneyRunStatus = "RUNNING" | "COMPLETED" | "FAILED" | "CANCELLED";
type StepRunStatus = "PENDING" | "RUNNING" | "COMPLETED" | "FAILED" | "SKIPPED";
type DecisionRecommendation = "APPROVE" | "REJECT" | "REWORK" | "ESCALATE";
type GovernanceResult = "APPROVED" | "REJECTED" | "REVIEW_REQUIRED" | "BLOCKED";

interface ClockLike {
  nowIso(): string;
}

interface RecordResourceAccessPortLike {
  execute(cmd: {
    serviceId: UUID;
    resourceId: UUID;
    operation: string;
    actorId?: UUID;
    requestId?: string;
    result: "SUCCESS" | "ERROR" | "DENIED";
    prism: PrismContext;
    metadata?: Record<string, unknown>;
  }): Promise<unknown>;
}

interface V2PreviewDeps {
  clock: ClockLike;
  events?: EventBusPort;
  recordResourceAccess?: RecordResourceAccessPortLike;
}

interface JourneyTemplate {
  id: UUID;
  name: string;
  description?: string;
  version: number;
  is_active: boolean;
  created_by: UUID;
  created_at: Timestamp;
}

interface JourneyRun {
  id: UUID;
  template_id: UUID;
  epic_id?: UUID;
  status: JourneyRunStatus;
  context: Record<string, unknown>;
  started_at: Timestamp;
  finished_at?: Timestamp;
  created_by: UUID;
}

interface JourneyStepRun {
  id: UUID;
  journey_run_id: UUID;
  step_key: string;
  status: StepRunStatus;
  route_decision_id?: UUID;
  input_payload: Record<string, unknown>;
  output_payload: Record<string, unknown>;
  error_message?: string;
  started_at?: Timestamp;
  finished_at?: Timestamp;
}

interface Capability {
  id: UUID;
  capability_key: string;
  name: string;
  description?: string;
  domain: CapabilityDomain;
  input_schema: Record<string, unknown>;
  output_schema: Record<string, unknown>;
  status: CapabilityStatus;
  created_at: Timestamp;
}

interface CapabilityVersion {
  id: UUID;
  capability_id: UUID;
  version: number;
  contract: Record<string, unknown>;
  policy_ref?: string;
  is_active: boolean;
  created_at: Timestamp;
}

interface CapabilitySkillMapping {
  id: UUID;
  capability_id: UUID;
  skill_id: UUID;
  execution_order: number;
  is_required: boolean;
}

interface Skill {
  id: UUID;
  skill_key: string;
  name: string;
  type: SkillType;
  description?: string;
  resource_id?: UUID;
  input_schema: Record<string, unknown>;
  output_schema: Record<string, unknown>;
  timeout_seconds: number;
  status: SkillStatus;
  created_at: Timestamp;
}

interface SkillVersion {
  id: UUID;
  skill_id: UUID;
  version: number;
  implementation_ref: string;
  is_active: boolean;
  created_at: Timestamp;
}

interface RouteDecision {
  id: UUID;
  journey_run_id: UUID;
  journey_step_run_id: UUID;
  capability_id: UUID;
  capability_version_id: UUID;
  selected_skill_chain: Array<{ skill_id: UUID; skill_version_id: UUID }>;
  confidence: number;
  reasoning: string;
  estimated_cost?: number;
  estimated_latency_ms?: number;
  created_at: Timestamp;
}

interface AgentSession {
  id: UUID;
  user_id: UUID;
  context_type: string;
  context_id: UUID;
  started_at: Timestamp;
  last_activity: Timestamp;
  status: AgentSessionStatus;
}

interface AgentTask {
  id: UUID;
  session_id: UUID;
  intent: string;
  capability_id: UUID;
  status: AgentTaskStatus;
  created_at: Timestamp;
  completed_at?: Timestamp;
}

interface ExecutionPlan {
  id: UUID;
  task_id: UUID;
  steps: Array<{ step_id: UUID; skill_id: UUID; order_index: number; is_required: boolean }>;
  created_at: Timestamp;
}

interface ExecutionStep {
  step_id: UUID;
  plan_id: UUID;
  skill_id: UUID;
  order_index: number;
  input_payload: Record<string, unknown>;
  status: ExecutionStepStatus;
  result_payload: Record<string, unknown>;
}

interface SkillExecutionLog {
  id: UUID;
  execution_step_id: UUID;
  skill_id: UUID;
  resource_id?: UUID;
  status: "SUCCESS" | "FAILURE";
  input_payload: Record<string, unknown>;
  output_payload: Record<string, unknown>;
  started_at: Timestamp;
  completed_at: Timestamp;
}

interface DecisionRecord {
  id: UUID;
  journey_run_id: UUID;
  step_key: string;
  recommendation: DecisionRecommendation;
  score: number;
  confidence: number;
  rationale: string;
  factors: Array<Record<string, unknown>>;
  created_at: Timestamp;
}

interface GovernanceCheck {
  id: UUID;
  journey_run_id: UUID;
  step_key: string;
  decision_record_id?: UUID;
  policy_id: UUID;
  result: GovernanceResult;
  findings: Array<Record<string, unknown>>;
  requires_human_approval: boolean;
  created_at: Timestamp;
}

interface KnowledgeNode {
  id: UUID;
  node_type: string;
  node_key: string;
  title?: string;
  properties: Record<string, unknown>;
  source?: string;
  created_at: Timestamp;
  updated_at: Timestamp;
}

interface KnowledgeEdge {
  id: UUID;
  from_node_id: UUID;
  to_node_id: UUID;
  edge_type: string;
  properties: Record<string, unknown>;
  created_at: Timestamp;
}

const SYSTEM_POLICY_ID = "00000000-0000-0000-0000-00000000a001";

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const asString = (value: unknown): string | undefined => (typeof value === "string" ? value : undefined);
const asArray = (value: unknown): unknown[] | undefined => (Array.isArray(value) ? value : undefined);
const asNumber = (value: unknown): number | undefined => (typeof value === "number" && !Number.isNaN(value) ? value : undefined);

const mapRuntimeToSkillType = (raw: string | undefined): SkillType | undefined => {
  if (!raw) return undefined;
  const value = raw.toUpperCase();
  if (value === "LLM") return "LLM";
  if (value === "VECTOR_SEARCH") return "VECTOR_SEARCH";
  if (value === "GRAPH_QUERY") return "GRAPH_QUERY";
  if (value === "HTTP_API" || value === "HTTP") return "HTTP_API";
  if (value === "SQL_QUERY" || value === "SQL") return "SQL_QUERY";
  if (["WEBHOOK", "WORKFLOW", "SCRIPT", "TERRAFORM"].includes(value)) return "WEBHOOK";
  return undefined;
};

export class LeanPortfolioV2PreviewHandlers {
  private readonly templates = new Map<UUID, JourneyTemplate>();
  private readonly runs = new Map<UUID, JourneyRun>();
  private readonly stepRuns = new Map<UUID, JourneyStepRun>();

  private readonly capabilities = new Map<UUID, Capability>();
  private readonly capabilityVersions = new Map<UUID, CapabilityVersion>();
  private readonly capabilitySkillMappings = new Map<UUID, CapabilitySkillMapping>();

  private readonly skills = new Map<UUID, Skill>();
  private readonly skillVersions = new Map<UUID, SkillVersion>();
  private readonly routes = new Map<UUID, RouteDecision>();

  private readonly sessions = new Map<UUID, AgentSession>();
  private readonly tasks = new Map<UUID, AgentTask>();
  private readonly plans = new Map<UUID, ExecutionPlan>();
  private readonly steps = new Map<UUID, ExecutionStep>();
  private readonly logs = new Map<UUID, SkillExecutionLog>();

  private readonly decisionRecords = new Map<UUID, DecisionRecord>();
  private readonly governanceChecks = new Map<UUID, GovernanceCheck>();
  private readonly nodesById = new Map<UUID, KnowledgeNode>();
  private readonly nodesByKey = new Map<string, KnowledgeNode>();
  private readonly edges = new Map<UUID, KnowledgeEdge>();

  constructor(private readonly deps: V2PreviewDeps) {}

  async createJourneyTemplate(body: unknown): Promise<HttpResponse> {
    if (!isObject(body)) return this.invalid("body must be an object");
    const name = asString(body.name)?.trim();
    const createdBy = asString(body.created_by)?.trim();
    if (!name) return this.invalid("name is required");
    if (!createdBy) return this.invalid("created_by is required");

    const template: JourneyTemplate = {
      id: randomUUID(),
      name,
      description: asString(body.description),
      version: 1,
      is_active: true,
      created_by: createdBy,
      created_at: this.now(),
    };
    this.templates.set(template.id, template);
    return { status: 201, body: template };
  }

  async listJourneyTemplates(): Promise<HttpResponse> {
    return { status: 200, body: [...this.templates.values()] };
  }

  async startJourneyRun(body: unknown): Promise<HttpResponse> {
    if (!isObject(body)) return this.invalid("body must be an object");
    const templateId = asString(body.template_id)?.trim();
    const createdBy = asString(body.created_by)?.trim();
    if (!templateId) return this.invalid("template_id is required");
    if (!createdBy) return this.invalid("created_by is required");
    if (!this.templates.has(templateId)) return { status: 404, body: { message: "journey template not found" } };

    const run: JourneyRun = {
      id: randomUUID(),
      template_id: templateId,
      epic_id: asString(body.epic_id),
      status: "RUNNING",
      context: isObject(body.context) ? body.context : {},
      started_at: this.now(),
      created_by: createdBy,
    };
    this.runs.set(run.id, run);
    return { status: 201, body: run };
  }

  async getJourneyRun(id: UUID): Promise<HttpResponse> {
    const run = this.runs.get(id);
    if (!run) return { status: 404, body: { message: "journey run not found" } };
    return { status: 200, body: run };
  }

  async routeJourneyStep(body: unknown): Promise<HttpResponse> {
    if (!isObject(body)) return this.invalid("body must be an object");
    const runId = asString(body.journey_run_id)?.trim();
    const stepKey = asString(body.step_key)?.trim();
    if (!runId) return this.invalid("journey_run_id is required");
    if (!stepKey) return this.invalid("step_key is required");
    const run = this.runs.get(runId);
    if (!run) return { status: 404, body: { message: "journey run not found" } };

    const capability = this.selectCapability(asString(body.capability_id), asString(body.intent) ?? stepKey);
    if (!capability) return { status: 409, body: { message: "no capability available for routing" } };

    const version = this.findActiveCapabilityVersion(capability.id);
    const chain = this.getCapabilitySkills(capability.id).map((item) => ({
      skill_id: item.skill.id,
      skill_version_id: item.skillVersion.id,
    }));

    const stepRun: JourneyStepRun = {
      id: randomUUID(),
      journey_run_id: run.id,
      step_key: stepKey,
      status: "RUNNING",
      input_payload: isObject(body.context) ? body.context : {},
      output_payload: {},
      started_at: this.now(),
    };
    this.stepRuns.set(stepRun.id, stepRun);

    const decision: RouteDecision = {
      id: randomUUID(),
      journey_run_id: run.id,
      journey_step_run_id: stepRun.id,
      capability_id: capability.id,
      capability_version_id: version?.id ?? randomUUID(),
      selected_skill_chain: chain,
      confidence: 82.5,
      reasoning: `Capability '${capability.name}' selected for step '${stepKey}'`,
      estimated_cost: chain.length * 0.2,
      estimated_latency_ms: chain.length * 700,
      created_at: this.now(),
    };
    this.routes.set(decision.id, decision);
    this.stepRuns.set(stepRun.id, { ...stepRun, route_decision_id: decision.id });

    return { status: 200, body: decision };
  }

  async createAgentSession(body: unknown): Promise<HttpResponse> {
    if (!isObject(body)) return this.invalid("body must be an object");
    const userId = asString(body.user_id)?.trim();
    const contextType = asString(body.context_type)?.trim();
    const contextId = asString(body.context_id)?.trim();
    if (!userId) return this.invalid("user_id is required");
    if (!contextType) return this.invalid("context_type is required");
    if (!contextId) return this.invalid("context_id is required");

    const session: AgentSession = {
      id: randomUUID(),
      user_id: userId,
      context_type: contextType,
      context_id: contextId,
      started_at: this.now(),
      last_activity: this.now(),
      status: "ACTIVE",
    };
    this.sessions.set(session.id, session);

    await this.emit("AgentSessionStarted", { session_id: session.id, user_id: session.user_id });
    return { status: 201, body: session };
  }

  async submitAgentTask(body: unknown): Promise<HttpResponse> {
    if (!isObject(body)) return this.invalid("body must be an object");
    const sessionId = asString(body.session_id)?.trim();
    const intent = asString(body.intent)?.trim();
    if (!sessionId) return this.invalid("session_id is required");
    if (!intent) return this.invalid("intent is required");

    const session = this.sessions.get(sessionId);
    if (!session) return { status: 404, body: { message: "agent session not found" } };
    if (session.status !== "ACTIVE") return { status: 409, body: { message: "agent session is closed" } };

    const capability = this.selectCapability(asString(body.capability_id), intent);
    if (!capability) return { status: 409, body: { message: "no capability available for task" } };

    const task: AgentTask = {
      id: randomUUID(),
      session_id: session.id,
      intent,
      capability_id: capability.id,
      status: "PLANNED",
      created_at: this.now(),
    };
    this.tasks.set(task.id, task);
    await this.emit("AgentTaskCreated", { task_id: task.id, session_id: task.session_id, capability_id: task.capability_id });

    const skills = this.getCapabilitySkills(capability.id);
    if (skills.length === 0) {
      const failed = { ...task, status: "FAILED" as const, completed_at: this.now() };
      this.tasks.set(task.id, failed);
      return { status: 409, body: { message: "no skills mapped to capability", task: failed } };
    }

    const inputPayload = isObject(body.input_payload) ? body.input_payload : {};
    const plan: ExecutionPlan = {
      id: randomUUID(),
      task_id: task.id,
      steps: skills.map((item, idx) => ({
        step_id: randomUUID(),
        skill_id: item.skill.id,
        order_index: item.mapping?.execution_order ?? idx + 1,
        is_required: item.mapping?.is_required ?? true,
      })),
      created_at: this.now(),
    };
    this.plans.set(plan.id, plan);

    for (const step of plan.steps) {
      this.steps.set(step.step_id, {
        step_id: step.step_id,
        plan_id: plan.id,
        skill_id: step.skill_id,
        order_index: step.order_index,
        input_payload: inputPayload,
        status: "PENDING",
        result_payload: {},
      });
    }

    await this.emit("ExecutionPlanGenerated", { plan_id: plan.id, task_id: task.id, steps: plan.steps.length });

    const running = { ...task, status: "RUNNING" as const };
    this.tasks.set(task.id, running);

    const executionContext = isObject(body.execution_context) ? body.execution_context : {};
    const outcome = await this.executeTaskPlan(plan.id, executionContext);

    const done: AgentTask = {
      ...running,
      status: outcome.failed ? "FAILED" : "COMPLETED",
      completed_at: this.now(),
    };
    this.tasks.set(task.id, done);
    this.sessions.set(session.id, { ...session, last_activity: this.now() });

    return {
      status: 201,
      body: {
        task: done,
        plan,
        summary: {
          total_steps: outcome.total,
          failed_steps: outcome.failedCount,
        },
      },
    };
  }

  async getAgentTask(id: UUID): Promise<HttpResponse> {
    const task = this.tasks.get(id);
    if (!task) return { status: 404, body: { message: "agent task not found" } };

    const plan = [...this.plans.values()].find((item) => item.task_id === task.id);
    const steps = plan
      ? [...this.steps.values()].filter((item) => item.plan_id === plan.id).sort((a, b) => a.order_index - b.order_index)
      : [];
    const executionLogs = steps.flatMap((step) =>
      [...this.logs.values()].filter((log) => log.execution_step_id === step.step_id),
    );

    return {
      status: 200,
      body: {
        task,
        plan,
        steps,
        execution_logs: executionLogs,
      },
    };
  }

  async registerCapability(body: unknown): Promise<HttpResponse> {
    if (!isObject(body)) return this.invalid("body must be an object");
    const name = asString(body.name)?.trim();
    const domain = asString(body.domain)?.trim().toUpperCase() as CapabilityDomain | undefined;
    if (!name) return this.invalid("name is required");
    if (!domain || !["PORTFOLIO", "GOVERNANCE", "MARKET", "FINANCE", "AI"].includes(domain)) {
      return this.invalid("domain is invalid");
    }

    const key = asString(body.capability_key)?.trim() ?? name.toLowerCase().replace(/\s+/g, "-");
    if ([...this.capabilities.values()].some((item) => item.capability_key === key)) {
      return { status: 409, body: { message: "capability key already exists" } };
    }

    const status = ((asString(body.status)?.toUpperCase() as CapabilityStatus) ?? "ACTIVE");
    if (!["ACTIVE", "DEPRECATED"].includes(status)) return this.invalid("status is invalid");

    const capability: Capability = {
      id: randomUUID(),
      capability_key: key,
      name,
      description: asString(body.description),
      domain,
      input_schema: isObject(body.input_schema) ? body.input_schema : {},
      output_schema: isObject(body.output_schema) ? body.output_schema : {},
      status,
      created_at: this.now(),
    };
    this.capabilities.set(capability.id, capability);

    const version: CapabilityVersion = {
      id: randomUUID(),
      capability_id: capability.id,
      version: 1,
      contract: { input_schema: capability.input_schema, output_schema: capability.output_schema },
      is_active: true,
      created_at: this.now(),
    };
    this.capabilityVersions.set(version.id, version);

    return { status: 201, body: capability };
  }

  async listCapabilities(): Promise<HttpResponse> {
    return { status: 200, body: [...this.capabilities.values()] };
  }

  async createCapabilityVersion(capabilityId: UUID, body: unknown): Promise<HttpResponse> {
    if (!isObject(body)) return this.invalid("body must be an object");
    if (!this.capabilities.has(capabilityId)) return { status: 404, body: { message: "capability not found" } };

    const version = asNumber(body.version);
    if (!version || !Number.isInteger(version) || version <= 0) return this.invalid("version must be a positive integer");
    if (!isObject(body.contract)) return this.invalid("contract must be an object");

    if ([...this.capabilityVersions.values()].some((item) => item.capability_id === capabilityId && item.version === version)) {
      return { status: 409, body: { message: "capability version already exists" } };
    }

    const created: CapabilityVersion = {
      id: randomUUID(),
      capability_id: capabilityId,
      version,
      contract: body.contract,
      policy_ref: asString(body.policy_ref),
      is_active: body.is_active === true,
      created_at: this.now(),
    };

    if (created.is_active) {
      for (const [id, item] of this.capabilityVersions.entries()) {
        if (item.capability_id === capabilityId && item.is_active) {
          this.capabilityVersions.set(id, { ...item, is_active: false });
        }
      }
    }

    this.capabilityVersions.set(created.id, created);

    const mappings = asArray(body.skill_mappings);
    if (mappings) {
      for (const raw of mappings) {
        if (!isObject(raw)) continue;
        const skillId = asString(raw.skill_id);
        const order = asNumber(raw.execution_order);
        if (!skillId || !order || !this.skills.has(skillId)) continue;
        this.upsertCapabilitySkillMapping(capabilityId, skillId, order, raw.is_required !== false);
      }
    }

    return { status: 201, body: created };
  }

  async registerSkill(body: unknown): Promise<HttpResponse> {
    if (!isObject(body)) return this.invalid("body must be an object");
    const name = asString(body.name)?.trim();
    if (!name) return this.invalid("name is required");

    const type = mapRuntimeToSkillType(asString(body.type) ?? asString(body.runtime));
    if (!type) return this.invalid("type is invalid");

    const key = asString(body.skill_key)?.trim() ?? name.toLowerCase().replace(/\s+/g, "-");
    if ([...this.skills.values()].some((item) => item.skill_key === key)) {
      return { status: 409, body: { message: "skill key already exists" } };
    }

    const status = ((asString(body.status)?.toUpperCase() as SkillStatus) ?? "ACTIVE");
    if (!["ACTIVE", "DISABLED"].includes(status)) return this.invalid("status is invalid");

    const skill: Skill = {
      id: randomUUID(),
      skill_key: key,
      name,
      type,
      description: asString(body.description),
      resource_id: asString(body.resource_id),
      input_schema: isObject(body.input_schema) ? body.input_schema : {},
      output_schema: isObject(body.output_schema) ? body.output_schema : {},
      timeout_seconds: Math.max(1, asNumber(body.timeout_seconds) ?? 30),
      status,
      created_at: this.now(),
    };
    this.skills.set(skill.id, skill);

    const version: SkillVersion = {
      id: randomUUID(),
      skill_id: skill.id,
      version: 1,
      implementation_ref: `preview://${skill.skill_key}/v1`,
      is_active: true,
      created_at: this.now(),
    };
    this.skillVersions.set(version.id, version);

    const capabilityId = asString(body.capability_id);
    const order = asNumber(body.execution_order);
    if (capabilityId && order && this.capabilities.has(capabilityId)) {
      this.upsertCapabilitySkillMapping(capabilityId, skill.id, order, body.is_required !== false);
    }

    return { status: 201, body: skill };
  }

  async listSkills(): Promise<HttpResponse> {
    return { status: 200, body: [...this.skills.values()] };
  }

  async executeSkillChain(body: unknown): Promise<HttpResponse> {
    if (!isObject(body)) return this.invalid("body must be an object");
    const stepRunId = asString(body.journey_step_run_id)?.trim();
    if (!stepRunId) return this.invalid("journey_step_run_id is required");
    const stepRun = this.stepRuns.get(stepRunId);
    if (!stepRun) return { status: 404, body: { message: "journey step run not found" } };

    const chain = asArray(body.skill_chain);
    if (!chain || chain.length === 0) return this.invalid("skill_chain is required");

    const executionContext = isObject(body.execution_context) ? body.execution_context : {};
    const output: Array<{ skill_id: UUID; status: StepRunStatus; duration_ms: number }> = [];
    let failed = false;

    for (const raw of chain) {
      if (!isObject(raw)) return this.invalid("skill_chain entry must be an object");
      const skillId = asString(raw.skill_id)?.trim();
      if (!skillId) return this.invalid("skill_chain.skill_id is required");
      const started = Date.now();
      const result = await this.executeSkillById(skillId, stepRun.input_payload, executionContext, `skill-chain:${stepRun.id}`);
      output.push({
        skill_id: skillId,
        status: result.ok ? "COMPLETED" : "FAILED",
        duration_ms: Date.now() - started,
      });
      if (!result.ok) {
        failed = true;
        break;
      }
    }

    this.stepRuns.set(stepRun.id, {
      ...stepRun,
      status: failed ? "FAILED" : "COMPLETED",
      output_payload: { total_skills: output.length },
      error_message: failed ? "at least one skill failed" : undefined,
      finished_at: this.now(),
    });

    return {
      status: failed ? 409 : 200,
      body: {
        journey_step_run_id: stepRun.id,
        status: failed ? "FAILED" : "COMPLETED",
        skill_runs: output,
      },
    };
  }

  async evaluateDecision(body: unknown): Promise<HttpResponse> {
    if (!isObject(body)) return this.invalid("body must be an object");
    const runId = asString(body.journey_run_id)?.trim();
    const stepKey = asString(body.step_key)?.trim();
    if (!runId) return this.invalid("journey_run_id is required");
    if (!stepKey) return this.invalid("step_key is required");
    if (!this.runs.has(runId)) return { status: 404, body: { message: "journey run not found" } };

    const evidence = asArray(body.evidence) ?? [];
    const score = Math.min(95, 60 + evidence.length * 5);
    const record: DecisionRecord = {
      id: randomUUID(),
      journey_run_id: runId,
      step_key: stepKey,
      recommendation: score >= 75 ? "APPROVE" : "REWORK",
      score,
      confidence: Math.min(98, 65 + evidence.length * 6),
      rationale: `Preview decision generated from ${evidence.length} evidence items`,
      factors: evidence.filter(isObject),
      created_at: this.now(),
    };
    this.decisionRecords.set(record.id, record);
    return { status: 200, body: record };
  }

  async runGovernanceChecks(body: unknown): Promise<HttpResponse> {
    if (!isObject(body)) return this.invalid("body must be an object");
    const runId = asString(body.journey_run_id)?.trim();
    const stepKey = asString(body.step_key)?.trim();
    if (!runId) return this.invalid("journey_run_id is required");
    if (!stepKey) return this.invalid("step_key is required");
    if (!this.runs.has(runId)) return { status: 404, body: { message: "journey run not found" } };

    const context = isObject(body.context) ? body.context : {};
    const riskLevel = asString(context.risk_level)?.toUpperCase();
    const critical = riskLevel === "CRITICAL";

    const check: GovernanceCheck = {
      id: randomUUID(),
      journey_run_id: runId,
      step_key: stepKey,
      decision_record_id: asString(body.decision_record_id),
      policy_id: SYSTEM_POLICY_ID,
      result: critical ? "REVIEW_REQUIRED" : "APPROVED",
      findings: critical
        ? [{ code: "RISK_CRITICAL", message: "Critical risk requires human approval", severity: "CRITICAL" }]
        : [],
      requires_human_approval: critical,
      created_at: this.now(),
    };
    this.governanceChecks.set(check.id, check);
    return { status: 200, body: check };
  }

  async upsertKnowledgeNode(body: unknown): Promise<HttpResponse> {
    if (!isObject(body)) return this.invalid("body must be an object");
    const nodeType = asString(body.node_type)?.trim();
    const nodeKey = asString(body.node_key)?.trim();
    if (!nodeType) return this.invalid("node_type is required");
    if (!nodeKey) return this.invalid("node_key is required");

    const now = this.now();
    const existing = this.nodesByKey.get(nodeKey);
    const node: KnowledgeNode = existing
      ? {
          ...existing,
          node_type: nodeType,
          title: asString(body.title) ?? existing.title,
          properties: isObject(body.properties) ? body.properties : existing.properties,
          source: asString(body.source) ?? existing.source,
          updated_at: now,
        }
      : {
          id: randomUUID(),
          node_type: nodeType,
          node_key: nodeKey,
          title: asString(body.title),
          properties: isObject(body.properties) ? body.properties : {},
          source: asString(body.source),
          created_at: now,
          updated_at: now,
        };

    this.nodesByKey.set(node.node_key, node);
    this.nodesById.set(node.id, node);
    return { status: 201, body: node };
  }

  async linkKnowledgeEdge(body: unknown): Promise<HttpResponse> {
    if (!isObject(body)) return this.invalid("body must be an object");
    const from = asString(body.from_node_id)?.trim();
    const to = asString(body.to_node_id)?.trim();
    const edgeType = asString(body.edge_type)?.trim();
    if (!from) return this.invalid("from_node_id is required");
    if (!to) return this.invalid("to_node_id is required");
    if (!edgeType) return this.invalid("edge_type is required");
    if (!this.nodesById.has(from)) return { status: 404, body: { message: "from node not found" } };
    if (!this.nodesById.has(to)) return { status: 404, body: { message: "to node not found" } };

    const edge: KnowledgeEdge = {
      id: randomUUID(),
      from_node_id: from,
      to_node_id: to,
      edge_type: edgeType,
      properties: isObject(body.properties) ? body.properties : {},
      created_at: this.now(),
    };
    this.edges.set(edge.id, edge);
    return { status: 201, body: edge };
  }

  private upsertCapabilitySkillMapping(capabilityId: UUID, skillId: UUID, order: number, required: boolean): void {
    const existing = [...this.capabilitySkillMappings.values()].find(
      (item) => item.capability_id === capabilityId && item.skill_id === skillId,
    );
    if (existing) {
      this.capabilitySkillMappings.set(existing.id, {
        ...existing,
        execution_order: order,
        is_required: required,
      });
      return;
    }

    const mapping: CapabilitySkillMapping = {
      id: randomUUID(),
      capability_id: capabilityId,
      skill_id: skillId,
      execution_order: order,
      is_required: required,
    };
    this.capabilitySkillMappings.set(mapping.id, mapping);
  }

  private getCapabilitySkills(capabilityId: UUID): Array<{
    mapping?: CapabilitySkillMapping;
    skill: Skill;
    skillVersion: SkillVersion;
  }> {
    const mappings = [...this.capabilitySkillMappings.values()]
      .filter((item) => item.capability_id === capabilityId)
      .sort((a, b) => a.execution_order - b.execution_order);

    if (mappings.length > 0) {
      return mappings
        .map((mapping) => {
          const skill = this.skills.get(mapping.skill_id);
          if (!skill || skill.status !== "ACTIVE") return null;
          const version = this.findActiveSkillVersion(skill.id);
          if (!version) return null;
          return { mapping, skill, skillVersion: version };
        })
        .filter((item): item is { mapping: CapabilitySkillMapping; skill: Skill; skillVersion: SkillVersion } => item !== null);
    }

    return [...this.skills.values()]
      .filter((skill) => skill.status === "ACTIVE")
      .map((skill, idx) => {
        const version = this.findActiveSkillVersion(skill.id);
        if (!version) return null;
        return {
          mapping: {
            id: randomUUID(),
            capability_id: capabilityId,
            skill_id: skill.id,
            execution_order: idx + 1,
            is_required: true,
          },
          skill,
          skillVersion: version,
        };
      })
      .filter((item): item is { mapping: CapabilitySkillMapping; skill: Skill; skillVersion: SkillVersion } => item !== null);
  }

  private findActiveCapabilityVersion(capabilityId: UUID): CapabilityVersion | undefined {
    return [...this.capabilityVersions.values()].find(
      (item) => item.capability_id === capabilityId && item.is_active,
    ) ?? [...this.capabilityVersions.values()].find((item) => item.capability_id === capabilityId);
  }

  private findActiveSkillVersion(skillId: UUID): SkillVersion | undefined {
    return [...this.skillVersions.values()].find((item) => item.skill_id === skillId && item.is_active)
      ?? [...this.skillVersions.values()].find((item) => item.skill_id === skillId);
  }

  private selectCapability(explicitCapabilityId: string | undefined, intent: string): Capability | null {
    if (explicitCapabilityId) {
      const byId = this.capabilities.get(explicitCapabilityId);
      if (byId && byId.status === "ACTIVE") return byId;
    }

    const normalized = intent.toLowerCase();
    const byDomain = [...this.capabilities.values()].find((capability) => {
      if (capability.status !== "ACTIVE") return false;
      if (normalized.includes("risk") && capability.domain === "GOVERNANCE") return true;
      if (normalized.includes("finance") && capability.domain === "FINANCE") return true;
      if (normalized.includes("market") && capability.domain === "MARKET") return true;
      if (normalized.includes("portfolio") && capability.domain === "PORTFOLIO") return true;
      if (normalized.includes("ai") && capability.domain === "AI") return true;
      return false;
    });

    return byDomain ?? [...this.capabilities.values()].find((item) => item.status === "ACTIVE") ?? null;
  }

  private async executeTaskPlan(planId: UUID, executionContext: Record<string, unknown>): Promise<{
    failed: boolean;
    total: number;
    failedCount: number;
  }> {
    const steps = [...this.steps.values()]
      .filter((item) => item.plan_id === planId)
      .sort((a, b) => a.order_index - b.order_index);

    let failed = false;
    let failedCount = 0;

    for (const step of steps) {
      const required = [...this.capabilitySkillMappings.values()].find((item) => item.skill_id === step.skill_id)?.is_required ?? true;
      const run = await this.runExecutionStep(step, executionContext, `agent-task:${planId}`);
      if (!run.ok) {
        failed = true;
        failedCount += 1;
        if (required) break;
      }
    }

    return { failed, total: steps.length, failedCount };
  }

  private async runExecutionStep(
    step: ExecutionStep,
    executionContext: Record<string, unknown>,
    operationPrefix: string,
  ): Promise<{ ok: boolean }> {
    this.steps.set(step.step_id, { ...step, status: "RUNNING" });
    await this.emit("SkillExecutionStarted", { execution_step_id: step.step_id, skill_id: step.skill_id });

    const startedAt = this.now();
    const execution = await this.executeSkillById(step.skill_id, step.input_payload, executionContext, `${operationPrefix}:${step.step_id}`);
    const completedAt = this.now();

    this.steps.set(step.step_id, {
      ...step,
      status: execution.ok ? "COMPLETED" : "FAILED",
      result_payload: execution.payload,
    });

    const skill = this.skills.get(step.skill_id);
    const logId = randomUUID();
    this.logs.set(logId, {
      id: logId,
      execution_step_id: step.step_id,
      skill_id: step.skill_id,
      resource_id: skill?.resource_id,
      status: execution.ok ? "SUCCESS" : "FAILURE",
      input_payload: step.input_payload,
      output_payload: execution.payload,
      started_at: startedAt,
      completed_at: completedAt,
    });

    await this.emit(execution.ok ? "SkillExecutionCompleted" : "SkillExecutionFailed", {
      execution_step_id: step.step_id,
      skill_id: step.skill_id,
      ok: execution.ok,
      error: execution.ok ? undefined : execution.payload.error,
    });

    return { ok: execution.ok };
  }

  private async executeSkillById(
    skillId: UUID,
    inputPayload: Record<string, unknown>,
    executionContext: Record<string, unknown>,
    operationKey: string,
  ): Promise<{ ok: boolean; payload: Record<string, unknown> }> {
    const skill = this.skills.get(skillId);
    if (!skill) return { ok: false, payload: { error: `skill not found: ${skillId}` } };
    if (skill.status !== "ACTIVE") return { ok: false, payload: { error: `skill is ${skill.status}` } };

    if (skill.resource_id && this.deps.recordResourceAccess) {
      const context = this.parseExecutionContext(executionContext);
      if (!context.serviceId || !context.prism) {
        return {
          ok: false,
          payload: { error: "resource-based skill requires execution_context.service_id and execution_context.prism" },
        };
      }
      try {
        await this.deps.recordResourceAccess.execute({
          serviceId: context.serviceId,
          resourceId: skill.resource_id,
          operation: `${operationKey}:${skill.name}`,
          actorId: context.actorId,
          requestId: context.requestId,
          result: "SUCCESS",
          prism: context.prism,
          metadata: { skill_id: skill.id, skill_type: skill.type },
        });
      } catch (error) {
        return {
          ok: false,
          payload: { error: error instanceof Error ? error.message : "resource policy denied execution" },
        };
      }
    }

    return {
      ok: true,
      payload: {
        message: `skill '${skill.name}' executed in preview mode`,
        skill_id: skill.id,
        skill_type: skill.type,
        echo: inputPayload,
        executed_at: this.now(),
      },
    };
  }

  private parseExecutionContext(context: Record<string, unknown>): {
    serviceId?: UUID;
    actorId?: UUID;
    requestId?: string;
    prism?: PrismContext;
  } {
    const serviceId = asString(context.service_id);
    const actorId = asString(context.actor_id);
    const requestId = asString(context.request_id);
    const raw = isObject(context.prism) ? context.prism : undefined;

    if (!raw) return { serviceId, actorId, requestId, prism: undefined };

    const risk = asString(raw.risk_level)?.toUpperCase();
    const decision = asString(raw.decision)?.toUpperCase();

    const prism: PrismContext = {
      purpose: asString(raw.purpose) ?? "agent-skill-execution",
      dataClassification: asString(raw.data_classification) ?? "internal",
      legalBasis: asString(raw.legal_basis),
      riskLevel: (risk as PrismContext["riskLevel"]) ?? "MEDIUM",
      decision: (decision as PrismContext["decision"]) ?? "ALLOW",
      policyVersion: asString(raw.policy_version) ?? "v2-preview",
      justification: asString(raw.justification),
    };

    return { serviceId, actorId, requestId, prism };
  }

  private now(): Timestamp {
    return this.deps.clock.nowIso();
  }

  private async emit(name: string, payload: Record<string, unknown>): Promise<void> {
    if (!this.deps.events) return;
    try {
      await this.deps.events.publishEvent({ name, occurredAt: this.now(), payload });
    } catch {
      // preview mode: event bus errors should not break request flow
    }
  }

  private invalid(message: string): HttpResponse {
    return { status: 422, body: { message, code: "VALIDATION_ERROR" } };
  }
}
