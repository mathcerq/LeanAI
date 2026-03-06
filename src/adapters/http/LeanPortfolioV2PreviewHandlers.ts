import { randomUUID } from "node:crypto";
import type { HttpResponse } from "./LeanPortfolioHttpHandlers";

type UUID = string;
type Timestamp = string;

type CapabilityStatus = "DRAFT" | "ACTIVE" | "DEPRECATED";
type SkillRuntime = "SQL" | "HTTP" | "TERRAFORM" | "SCRIPT" | "LLM" | "WORKFLOW";
type SkillStatus = "DRAFT" | "ACTIVE" | "DEPRECATED";
type JourneyRunStatus = "RUNNING" | "COMPLETED" | "FAILED" | "CANCELLED";
type StepRunStatus = "PENDING" | "RUNNING" | "COMPLETED" | "FAILED" | "SKIPPED";
type DecisionRecommendation = "APPROVE" | "REJECT" | "REWORK" | "ESCALATE";
type GovernanceResult = "APPROVED" | "REJECTED" | "REVIEW_REQUIRED" | "BLOCKED";

interface ClockLike {
  nowIso(): string;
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
  domain: string;
  owner_team?: string;
  status: CapabilityStatus;
  risk_level: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  created_at: Timestamp;
  updated_at: Timestamp;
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

interface Skill {
  id: UUID;
  skill_key: string;
  name: string;
  description?: string;
  runtime: SkillRuntime;
  owner_team?: string;
  status: SkillStatus;
  created_at: Timestamp;
  updated_at: Timestamp;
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

export class LeanPortfolioV2PreviewHandlers {
  private readonly templates = new Map<UUID, JourneyTemplate>();
  private readonly runs = new Map<UUID, JourneyRun>();
  private readonly stepRuns = new Map<UUID, JourneyStepRun>();
  private readonly capabilities = new Map<UUID, Capability>();
  private readonly capabilityVersions = new Map<UUID, CapabilityVersion>();
  private readonly skills = new Map<UUID, Skill>();
  private readonly skillVersions = new Map<UUID, SkillVersion>();
  private readonly routes = new Map<UUID, RouteDecision>();
  private readonly decisionRecords = new Map<UUID, DecisionRecord>();
  private readonly governanceChecks = new Map<UUID, GovernanceCheck>();
  private readonly knowledgeNodesById = new Map<UUID, KnowledgeNode>();
  private readonly knowledgeNodesByKey = new Map<string, KnowledgeNode>();
  private readonly knowledgeEdges = new Map<UUID, KnowledgeEdge>();

  constructor(private readonly clock: ClockLike) {}

  async createJourneyTemplate(body: unknown): Promise<HttpResponse> {
    if (!isObject(body)) return this.invalid("body must be an object");
    const name = asString(body.name)?.trim();
    const createdBy = asString(body.created_by)?.trim();
    if (!name) return this.invalid("name is required");
    if (!createdBy) return this.invalid("created_by is required");

    const now = this.clock.nowIso();
    const template: JourneyTemplate = {
      id: randomUUID(),
      name,
      description: asString(body.description),
      version: 1,
      is_active: true,
      created_by: createdBy,
      created_at: now,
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
    const template = this.templates.get(templateId);
    if (!template) return { status: 404, body: { message: "journey template not found" } };

    const now = this.clock.nowIso();
    const run: JourneyRun = {
      id: randomUUID(),
      template_id: template.id,
      epic_id: asString(body.epic_id),
      status: "RUNNING",
      context: isObject(body.context) ? body.context : {},
      started_at: now,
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

    const activeCapabilityVersion = [...this.capabilityVersions.values()].find((item) => item.is_active)
      ?? [...this.capabilityVersions.values()][0];
    if (!activeCapabilityVersion) {
      return { status: 409, body: { message: "no capability version available for routing" } };
    }
    const capability = this.capabilities.get(activeCapabilityVersion.capability_id);
    if (!capability) {
      return { status: 409, body: { message: "capability not found for selected version" } };
    }

    const activeSkillVersions = [...this.skillVersions.values()].filter((item) => item.is_active);
    const chosenSkillVersions = (activeSkillVersions.length > 0 ? activeSkillVersions : [...this.skillVersions.values()])
      .slice(0, 3);
    const selectedSkillChain = chosenSkillVersions.map((item) => ({
      skill_id: item.skill_id,
      skill_version_id: item.id,
    }));

    const now = this.clock.nowIso();
    const stepRun: JourneyStepRun = {
      id: randomUUID(),
      journey_run_id: run.id,
      step_key: stepKey,
      status: "RUNNING",
      input_payload: isObject(body.context) ? body.context : {},
      output_payload: {},
      started_at: now,
    };
    this.stepRuns.set(stepRun.id, stepRun);

    const decision: RouteDecision = {
      id: randomUUID(),
      journey_run_id: run.id,
      journey_step_run_id: stepRun.id,
      capability_id: capability.id,
      capability_version_id: activeCapabilityVersion.id,
      selected_skill_chain: selectedSkillChain,
      confidence: 82.5,
      reasoning: `Matched capability '${capability.capability_key}' for step '${stepKey}'`,
      estimated_cost: selectedSkillChain.length * 0.15,
      estimated_latency_ms: selectedSkillChain.length * 700,
      created_at: now,
    };
    this.routes.set(decision.id, decision);
    this.stepRuns.set(stepRun.id, { ...stepRun, route_decision_id: decision.id });
    return { status: 200, body: decision };
  }

  async registerCapability(body: unknown): Promise<HttpResponse> {
    if (!isObject(body)) return this.invalid("body must be an object");
    const capabilityKey = asString(body.capability_key)?.trim();
    const name = asString(body.name)?.trim();
    const domain = asString(body.domain)?.trim();
    if (!capabilityKey) return this.invalid("capability_key is required");
    if (!name) return this.invalid("name is required");
    if (!domain) return this.invalid("domain is required");

    const duplicated = [...this.capabilities.values()].find((item) => item.capability_key === capabilityKey);
    if (duplicated) return { status: 409, body: { message: "capability_key already exists" } };

    const now = this.clock.nowIso();
    const capability: Capability = {
      id: randomUUID(),
      capability_key: capabilityKey,
      name,
      description: asString(body.description),
      domain,
      owner_team: asString(body.owner_team),
      status: "DRAFT",
      risk_level: (asString(body.risk_level) as Capability["risk_level"]) ?? "MEDIUM",
      created_at: now,
      updated_at: now,
    };
    this.capabilities.set(capability.id, capability);
    return { status: 201, body: capability };
  }

  async listCapabilities(): Promise<HttpResponse> {
    return { status: 200, body: [...this.capabilities.values()] };
  }

  async createCapabilityVersion(capabilityId: UUID, body: unknown): Promise<HttpResponse> {
    if (!isObject(body)) return this.invalid("body must be an object");
    const capability = this.capabilities.get(capabilityId);
    if (!capability) return { status: 404, body: { message: "capability not found" } };
    const versionValue = body.version;
    if (typeof versionValue !== "number" || !Number.isInteger(versionValue) || versionValue <= 0) {
      return this.invalid("version must be a positive integer");
    }
    if (!isObject(body.contract)) return this.invalid("contract must be an object");

    const exists = [...this.capabilityVersions.values()].find(
      (item) => item.capability_id === capabilityId && item.version === versionValue,
    );
    if (exists) return { status: 409, body: { message: "capability version already exists" } };

    const now = this.clock.nowIso();
    const version: CapabilityVersion = {
      id: randomUUID(),
      capability_id: capabilityId,
      version: versionValue,
      contract: body.contract,
      policy_ref: asString(body.policy_ref),
      is_active: body.is_active === true,
      created_at: now,
    };
    if (version.is_active) {
      for (const [id, item] of this.capabilityVersions.entries()) {
        if (item.capability_id === capabilityId && item.is_active) {
          this.capabilityVersions.set(id, { ...item, is_active: false });
        }
      }
      this.capabilities.set(capability.id, {
        ...capability,
        status: "ACTIVE",
        updated_at: now,
      });
    }
    this.capabilityVersions.set(version.id, version);
    return { status: 201, body: version };
  }

  async registerSkill(body: unknown): Promise<HttpResponse> {
    if (!isObject(body)) return this.invalid("body must be an object");
    const skillKey = asString(body.skill_key)?.trim();
    const name = asString(body.name)?.trim();
    const runtime = asString(body.runtime) as SkillRuntime | undefined;
    if (!skillKey) return this.invalid("skill_key is required");
    if (!name) return this.invalid("name is required");
    if (!runtime || !["SQL", "HTTP", "TERRAFORM", "SCRIPT", "LLM", "WORKFLOW"].includes(runtime)) {
      return this.invalid("runtime is invalid");
    }

    const duplicated = [...this.skills.values()].find((item) => item.skill_key === skillKey);
    if (duplicated) return { status: 409, body: { message: "skill_key already exists" } };

    const now = this.clock.nowIso();
    const skill: Skill = {
      id: randomUUID(),
      skill_key: skillKey,
      name,
      description: asString(body.description),
      runtime,
      owner_team: asString(body.owner_team),
      status: "ACTIVE",
      created_at: now,
      updated_at: now,
    };
    this.skills.set(skill.id, skill);

    const version: SkillVersion = {
      id: randomUUID(),
      skill_id: skill.id,
      version: 1,
      implementation_ref: `preview://${skillKey}/v1`,
      is_active: true,
      created_at: now,
    };
    this.skillVersions.set(version.id, version);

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

    const startedAt = Date.now();
    const now = this.clock.nowIso();
    const runItems: Array<{ skill_id: UUID; status: StepRunStatus; duration_ms: number }> = [];

    for (const rawItem of chain) {
      if (!isObject(rawItem)) return this.invalid("skill_chain entry must be an object");
      const skillId = asString(rawItem.skill_id)?.trim();
      if (!skillId) return this.invalid("skill_chain.skill_id is required");
      const skill = this.skills.get(skillId);
      if (!skill) return { status: 404, body: { message: `skill not found: ${skillId}` } };
      runItems.push({
        skill_id: skill.id,
        status: "COMPLETED",
        duration_ms: 120,
      });
    }

    const updatedStepRun: JourneyStepRun = {
      ...stepRun,
      status: "COMPLETED",
      output_payload: {
        message: "skill chain executed in preview mode",
        total_skills: runItems.length,
      },
      finished_at: now,
    };
    this.stepRuns.set(stepRun.id, updatedStepRun);

    return {
      status: 200,
      body: {
        journey_step_run_id: stepRun.id,
        status: "COMPLETED",
        skill_runs: runItems.map((item) => ({
          ...item,
          duration_ms: item.duration_ms + Math.max(0, Date.now() - startedAt) / 10,
        })),
      },
    };
  }

  async evaluateDecision(body: unknown): Promise<HttpResponse> {
    if (!isObject(body)) return this.invalid("body must be an object");
    const runId = asString(body.journey_run_id)?.trim();
    const stepKey = asString(body.step_key)?.trim();
    if (!runId) return this.invalid("journey_run_id is required");
    if (!stepKey) return this.invalid("step_key is required");
    const run = this.runs.get(runId);
    if (!run) return { status: 404, body: { message: "journey run not found" } };

    const evidence = asArray(body.evidence) ?? [];
    const score = Math.min(95, 60 + evidence.length * 5);
    const recommendation: DecisionRecommendation = score >= 75 ? "APPROVE" : "REWORK";
    const record: DecisionRecord = {
      id: randomUUID(),
      journey_run_id: run.id,
      step_key: stepKey,
      recommendation,
      score,
      confidence: Math.min(98, 65 + evidence.length * 6),
      rationale: `Preview decision generated from ${evidence.length} evidence items`,
      factors: evidence.filter(isObject),
      created_at: this.clock.nowIso(),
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
    let result: GovernanceResult = "APPROVED";
    let requiresHumanApproval = false;
    let findings: Array<Record<string, unknown>> = [];

    if (riskLevel === "CRITICAL") {
      result = "REVIEW_REQUIRED";
      requiresHumanApproval = true;
      findings = [
        {
          code: "RISK_CRITICAL",
          message: "Critical risk requires human approval",
          severity: "CRITICAL",
        },
      ];
    }

    const check: GovernanceCheck = {
      id: randomUUID(),
      journey_run_id: runId,
      step_key: stepKey,
      decision_record_id: asString(body.decision_record_id),
      policy_id: SYSTEM_POLICY_ID,
      result,
      findings,
      requires_human_approval: requiresHumanApproval,
      created_at: this.clock.nowIso(),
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
    const now = this.clock.nowIso();

    const existing = this.knowledgeNodesByKey.get(nodeKey);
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

    this.knowledgeNodesByKey.set(node.node_key, node);
    this.knowledgeNodesById.set(node.id, node);
    return { status: 201, body: node };
  }

  async linkKnowledgeEdge(body: unknown): Promise<HttpResponse> {
    if (!isObject(body)) return this.invalid("body must be an object");
    const fromNodeId = asString(body.from_node_id)?.trim();
    const toNodeId = asString(body.to_node_id)?.trim();
    const edgeType = asString(body.edge_type)?.trim();
    if (!fromNodeId) return this.invalid("from_node_id is required");
    if (!toNodeId) return this.invalid("to_node_id is required");
    if (!edgeType) return this.invalid("edge_type is required");
    if (!this.knowledgeNodesById.has(fromNodeId)) return { status: 404, body: { message: "from node not found" } };
    if (!this.knowledgeNodesById.has(toNodeId)) return { status: 404, body: { message: "to node not found" } };

    const edge: KnowledgeEdge = {
      id: randomUUID(),
      from_node_id: fromNodeId,
      to_node_id: toNodeId,
      edge_type: edgeType,
      properties: isObject(body.properties) ? body.properties : {},
      created_at: this.clock.nowIso(),
    };
    this.knowledgeEdges.set(edge.id, edge);
    return { status: 201, body: edge };
  }

  private invalid(message: string): HttpResponse {
    return { status: 422, body: { message, code: "VALIDATION_ERROR" } };
  }
}
