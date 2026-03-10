import { AiAssessment, AiFinding } from "../../../domain/ai/types";
import { AiFeedback, KnowledgeItem } from "../../../domain/ai_learning/types";
import { Approval, ApprovalDepartment } from "../../../domain/approval/types";
import { Artifact, Decision, Epic, UUID } from "../../../domain/epic/types";
import { GatePolicy } from "../../../domain/governance/types";
import { Initiative, Participation, Team } from "../../../domain/initiative/types";
import {
  RegisteredResource,
  RegisteredService,
  ResourceAccessLog,
  ServiceResourceMapping,
} from "../../../domain/resource/types";
import {
  AiAssessmentRepositoryPort,
  AiFeedbackRepositoryPort,
  AiFindingRepositoryPort,
  ApprovalRepositoryPort,
  ArtifactRepositoryPort,
  DecisionRepositoryPort,
  EpicRepositoryPort,
  GatePolicyRepositoryPort,
  InitiativeRepositoryPort,
  KnowledgeItemRepositoryPort,
  ParticipationRepositoryPort,
  ResourceAccessLogRepositoryPort,
  ResourceRepositoryPort,
  ServiceRegistryRepositoryPort,
  ServiceResourceMappingRepositoryPort,
  TeamRepositoryPort,
} from "../../../ports/repositories";
import { PostgresClient } from "../../../infrastructure/database/PostgresClient";

const mapEpic = (row: any): Epic => ({
  id: row.id,
  title: row.title,
  description: row.description,
  marketOpportunity: row.market_opportunity ?? undefined,
  customerProblem: row.customer_problem ?? undefined,
  strategyAlignment: row.strategy_alignment ?? undefined,
  initiativeType: row.initiative_type ?? undefined,
  targetMarket: row.target_market ?? undefined,
  customerSegment: row.customer_segment ?? undefined,
  countryRegion: row.country_region ?? undefined,
  estimatedRevenue: row.estimated_revenue != null ? Number(row.estimated_revenue) : undefined,
  competitors: row.competitors ?? undefined,
  priority: row.priority ?? "MEDIUM",
  stage: row.stage,
  maturityScore: Number(row.maturity_score),
  owner: row.owner ?? undefined,
  createdBy: row.created_by,
  createdAt: new Date(row.created_at).toISOString(),
  updatedAt: new Date(row.updated_at).toISOString(),
});

const mapArtifact = (row: any): Artifact => ({
  id: row.id,
  epicId: row.epic_id,
  type: row.type,
  content: row.content ?? {},
  generatedByAi: row.generated_by_ai,
  createdAt: new Date(row.created_at).toISOString(),
});

const mapAiAssessment = (row: any): AiAssessment => ({
  id: row.id,
  epicId: row.epic_id,
  score: Number(row.score),
  summary: row.summary,
  recommendations: Array.isArray(row.recommendations)
    ? row.recommendations
    : typeof row.recommendations === "string"
      ? (JSON.parse(row.recommendations) as string[])
      : [],
  createdAt: new Date(row.created_at).toISOString(),
});

const mapAiFinding = (row: any): AiFinding => ({
  id: row.id,
  assessmentId: row.assessment_id,
  domain: row.domain,
  finding: row.finding,
  severity: row.severity,
});

const mapAiFeedback = (row: any): AiFeedback => ({
  id: row.id,
  assessmentId: row.assessment_id,
  feedbackText: row.feedback_text,
  providedBy: row.provided_by,
  createdAt: new Date(row.created_at).toISOString(),
});

const mapKnowledgeItem = (row: any): KnowledgeItem => ({
  id: row.id,
  title: row.title,
  content: row.content,
  source: row.source ?? undefined,
  tags: Array.isArray(row.tags) ? row.tags : (typeof row.tags === "string" ? JSON.parse(row.tags) : []),
  createdAt: new Date(row.created_at).toISOString(),
});

const mapApproval = (row: any): Approval => ({
  id: row.id,
  epicId: row.epic_id,
  department: row.department,
  status: row.status,
  comments: row.comments ?? undefined,
  approvedBy: row.approved_by ?? undefined,
  approvedAt: row.approved_at ? new Date(row.approved_at).toISOString() : undefined,
});

const mapDecision = (row: any): Decision => ({
  id: row.id,
  epicId: row.epic_id,
  decision: row.decision,
  comments: row.comments ?? undefined,
  decidedBy: row.decided_by,
  decidedAt: new Date(row.decided_at).toISOString(),
});

const mapInitiative = (row: any): Initiative => ({
  id: row.id,
  epicId: row.epic_id,
  name: row.name,
  description: row.description ?? undefined,
  status: row.status,
  createdAt: new Date(row.created_at).toISOString(),
});

const mapParticipation = (row: any): Participation => ({
  id: row.id,
  initiativeId: row.initiative_id,
  teamId: row.team_id,
  stage: row.stage,
  joinedAt: new Date(row.joined_at).toISOString(),
});

const mapTeam = (row: any): Team => ({
  id: row.id,
  name: row.name,
  department: row.department,
});

const mapGatePolicy = (row: any): GatePolicy => ({
  id: row.id,
  stage: row.stage,
  isEnabled: row.is_enabled,
  minMaturityScore: row.min_maturity_score !== null ? Number(row.min_maturity_score) : undefined,
  requiredApprovalDepartments: (Array.isArray(row.required_approval_departments)
    ? row.required_approval_departments
    : typeof row.required_approval_departments === "string"
      ? row.required_approval_departments.replace(/[{}]/g, "").split(",").filter(Boolean)
      : []) as ApprovalDepartment[],
  requireAssessment: row.require_assessment,
  requireBusinessCaseArtifacts: row.require_business_case_artifacts,
  requireExecutiveDecision: row.require_executive_decision,
  createdAt: new Date(row.created_at).toISOString(),
  updatedAt: new Date(row.updated_at).toISOString(),
});

const mapResource = (row: any): RegisteredResource => ({
  id: row.id,
  name: row.name,
  type: row.type,
  baseUrl: row.base_url,
  authType: row.auth_type,
  authConfig: row.auth_config ?? undefined,
  description: row.description ?? undefined,
  status: row.status,
  createdBy: row.created_by,
  createdAt: new Date(row.created_at).toISOString(),
  updatedAt: new Date(row.updated_at).toISOString(),
});

const mapService = (row: any): RegisteredService => ({
  id: row.id,
  name: row.name,
  description: row.description ?? undefined,
  ownerTeam: row.owner_team ?? undefined,
  createdAt: new Date(row.created_at).toISOString(),
});

const mapMapping = (row: any): ServiceResourceMapping => ({
  id: row.id,
  serviceId: row.service_id,
  resourceId: row.resource_id,
  purpose: row.purpose,
  createdBy: row.created_by,
  createdAt: new Date(row.created_at).toISOString(),
});

const mapAccessLog = (row: any): ResourceAccessLog => ({
  id: row.id,
  resourceId: row.resource_id,
  serviceId: row.service_id,
  operation: row.operation,
  actorId: row.actor_id ?? undefined,
  requestId: row.request_id ?? undefined,
  result: row.result,
  httpStatusCode: row.http_status_code ?? undefined,
  errorMessage: row.error_message ?? undefined,
  prism: {
    purpose: row.prism_purpose,
    dataClassification: row.prism_data_classification,
    legalBasis: row.prism_legal_basis ?? undefined,
    riskLevel: row.prism_risk_level,
    decision: row.prism_decision,
    policyVersion: row.prism_policy_version,
    justification: row.prism_justification ?? undefined,
  },
  metadata: row.metadata ?? undefined,
  accessedAt: new Date(row.accessed_at).toISOString(),
});

export class PostgresEpicRepository implements EpicRepositoryPort {
  constructor(private readonly db: PostgresClient) {}

  async saveEpic(epic: Epic): Promise<void> {
    await this.db.query(
      `
      INSERT INTO epics (
        id, title, description, market_opportunity, customer_problem, strategy_alignment,
        initiative_type, target_market, customer_segment, country_region, estimated_revenue, competitors,
        stage, maturity_score, owner, created_by, created_at, updated_at
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
      ON CONFLICT (id) DO UPDATE SET
        title = EXCLUDED.title,
        description = EXCLUDED.description,
        market_opportunity = EXCLUDED.market_opportunity,
        customer_problem = EXCLUDED.customer_problem,
        strategy_alignment = EXCLUDED.strategy_alignment,
        initiative_type = EXCLUDED.initiative_type,
        target_market = EXCLUDED.target_market,
        customer_segment = EXCLUDED.customer_segment,
        country_region = EXCLUDED.country_region,
        estimated_revenue = EXCLUDED.estimated_revenue,
        competitors = EXCLUDED.competitors,
        stage = EXCLUDED.stage,
        maturity_score = EXCLUDED.maturity_score,
        owner = EXCLUDED.owner,
        updated_at = EXCLUDED.updated_at
      `,
      [
        epic.id,
        epic.title,
        epic.description,
        epic.marketOpportunity ?? null,
        epic.customerProblem ?? null,
        epic.strategyAlignment ?? null,
        epic.initiativeType ?? null,
        epic.targetMarket ?? null,
        epic.customerSegment ?? null,
        epic.countryRegion ?? null,
        epic.estimatedRevenue ?? null,
        epic.competitors ?? [],
        epic.stage,
        epic.maturityScore,
        epic.owner ?? null,
        epic.createdBy,
        epic.createdAt,
        epic.updatedAt,
      ],
    );
  }

  async getEpicById(id: UUID): Promise<Epic | null> {
    const { rows } = await this.db.query("SELECT * FROM epics WHERE id = $1", [id]);
    return rows[0] ? mapEpic(rows[0]) : null;
  }

  async listEpics(): Promise<Epic[]> {
    const { rows } = await this.db.query("SELECT * FROM epics ORDER BY created_at DESC");
    return rows.map(mapEpic);
  }
}

export class PostgresArtifactRepository implements ArtifactRepositoryPort {
  constructor(private readonly db: PostgresClient) {}

  async saveArtifact(artifact: Artifact): Promise<void> {
    await this.db.query(
      `
      INSERT INTO artifacts (id, epic_id, type, content, generated_by_ai, created_at)
      VALUES ($1,$2,$3,$4,$5,$6)
      ON CONFLICT (id) DO UPDATE SET
        content = EXCLUDED.content,
        generated_by_ai = EXCLUDED.generated_by_ai
      `,
      [artifact.id, artifact.epicId, artifact.type, artifact.content, artifact.generatedByAi, artifact.createdAt],
    );
  }

  async listArtifactsByEpic(epicId: UUID): Promise<Artifact[]> {
    const { rows } = await this.db.query("SELECT * FROM artifacts WHERE epic_id = $1 ORDER BY created_at DESC", [
      epicId,
    ]);
    return rows.map(mapArtifact);
  }
}

export class PostgresAiAssessmentRepository implements AiAssessmentRepositoryPort {
  constructor(private readonly db: PostgresClient) {}

  async saveAssessment(assessment: AiAssessment): Promise<void> {
    await this.db.query(
      `
      INSERT INTO ai_assessments (id, epic_id, score, summary, recommendations, created_at)
      VALUES ($1,$2,$3,$4,$5,$6)
      ON CONFLICT (id) DO UPDATE SET
        score = EXCLUDED.score,
        summary = EXCLUDED.summary,
        recommendations = EXCLUDED.recommendations
      `,
      [
        assessment.id,
        assessment.epicId,
        assessment.score,
        assessment.summary,
        JSON.stringify(assessment.recommendations ?? []),
        assessment.createdAt,
      ],
    );
  }

  async getAssessmentById(id: UUID): Promise<AiAssessment | null> {
    const { rows } = await this.db.query("SELECT * FROM ai_assessments WHERE id = $1", [id]);
    return rows[0] ? mapAiAssessment(rows[0]) : null;
  }

  async getLatestAssessmentByEpic(epicId: UUID): Promise<AiAssessment | null> {
    const { rows } = await this.db.query(
      "SELECT * FROM ai_assessments WHERE epic_id = $1 ORDER BY created_at DESC LIMIT 1",
      [epicId],
    );
    return rows[0] ? mapAiAssessment(rows[0]) : null;
  }
}

export class PostgresAiFindingRepository implements AiFindingRepositoryPort {
  constructor(private readonly db: PostgresClient) {}

  async saveFinding(finding: AiFinding): Promise<void> {
    await this.db.query(
      `
      INSERT INTO ai_findings (id, assessment_id, domain, finding, severity)
      VALUES ($1,$2,$3,$4,$5)
      ON CONFLICT (id) DO UPDATE SET
        domain = EXCLUDED.domain,
        finding = EXCLUDED.finding,
        severity = EXCLUDED.severity
      `,
      [finding.id, finding.assessmentId, finding.domain, finding.finding, finding.severity],
    );
  }

  async listFindingsByAssessment(assessmentId: UUID): Promise<AiFinding[]> {
    const { rows } = await this.db.query("SELECT * FROM ai_findings WHERE assessment_id = $1", [assessmentId]);
    return rows.map(mapAiFinding);
  }
}

export class PostgresAiFeedbackRepository implements AiFeedbackRepositoryPort {
  constructor(private readonly db: PostgresClient) {}

  async saveFeedback(feedback: AiFeedback): Promise<void> {
    await this.db.query(
      `
      INSERT INTO ai_feedback (id, assessment_id, feedback_text, provided_by, created_at)
      VALUES ($1,$2,$3,$4,$5)
      ON CONFLICT (id) DO UPDATE SET
        feedback_text = EXCLUDED.feedback_text,
        provided_by = EXCLUDED.provided_by
      `,
      [feedback.id, feedback.assessmentId, feedback.feedbackText, feedback.providedBy, feedback.createdAt],
    );
  }

  async listFeedbackByAssessment(assessmentId: UUID): Promise<AiFeedback[]> {
    const { rows } = await this.db.query(
      "SELECT * FROM ai_feedback WHERE assessment_id = $1 ORDER BY created_at DESC",
      [assessmentId],
    );
    return rows.map(mapAiFeedback);
  }
}

export class PostgresKnowledgeItemRepository implements KnowledgeItemRepositoryPort {
  constructor(private readonly db: PostgresClient) {}

  async saveKnowledgeItem(item: KnowledgeItem): Promise<void> {
    await this.db.query(
      `
      INSERT INTO knowledge_items (id, title, content, source, created_at)
      VALUES ($1,$2,$3,$4,$5)
      ON CONFLICT (id) DO UPDATE SET
        title = EXCLUDED.title,
        content = EXCLUDED.content,
        source = EXCLUDED.source
      `,
      [item.id, item.title, item.content, item.source ?? null, item.createdAt],
    );
  }

  async listKnowledgeItems(): Promise<KnowledgeItem[]> {
    const { rows } = await this.db.query("SELECT * FROM knowledge_items ORDER BY created_at DESC");
    return rows.map(mapKnowledgeItem);
  }
}

export class PostgresApprovalRepository implements ApprovalRepositoryPort {
  constructor(private readonly db: PostgresClient) {}

  async saveApproval(approval: Approval): Promise<void> {
    await this.db.query(
      `
      INSERT INTO approvals (id, epic_id, department, status, comments, approved_by, approved_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7)
      ON CONFLICT (epic_id, department) DO UPDATE SET
        status = EXCLUDED.status,
        comments = EXCLUDED.comments,
        approved_by = EXCLUDED.approved_by,
        approved_at = EXCLUDED.approved_at
      `,
      [
        approval.id,
        approval.epicId,
        approval.department,
        approval.status,
        approval.comments ?? null,
        approval.approvedBy ?? null,
        approval.approvedAt ?? null,
      ],
    );
  }

  async getApprovalsByEpic(epicId: UUID): Promise<Approval[]> {
    const { rows } = await this.db.query("SELECT * FROM approvals WHERE epic_id = $1", [epicId]);
    return rows.map(mapApproval);
  }
}

export class PostgresDecisionRepository implements DecisionRepositoryPort {
  constructor(private readonly db: PostgresClient) {}

  async saveDecision(decision: Decision): Promise<void> {
    await this.db.query(
      `
      INSERT INTO decisions (id, epic_id, decision, comments, decided_by, decided_at)
      VALUES ($1,$2,$3,$4,$5,$6)
      ON CONFLICT (epic_id) DO UPDATE SET
        decision = EXCLUDED.decision,
        comments = EXCLUDED.comments,
        decided_by = EXCLUDED.decided_by,
        decided_at = EXCLUDED.decided_at
      `,
      [
        decision.id,
        decision.epicId,
        decision.decision,
        decision.comments ?? null,
        decision.decidedBy,
        decision.decidedAt,
      ],
    );
  }

  async getDecisionByEpic(epicId: UUID): Promise<Decision | null> {
    const { rows } = await this.db.query("SELECT * FROM decisions WHERE epic_id = $1", [epicId]);
    return rows[0] ? mapDecision(rows[0]) : null;
  }
}

export class PostgresInitiativeRepository implements InitiativeRepositoryPort {
  constructor(private readonly db: PostgresClient) {}

  async saveInitiative(initiative: Initiative): Promise<void> {
    await this.db.query(
      `
      INSERT INTO initiatives (id, epic_id, name, description, status, created_at)
      VALUES ($1,$2,$3,$4,$5,$6)
      ON CONFLICT (epic_id) DO UPDATE SET
        name = EXCLUDED.name,
        description = EXCLUDED.description,
        status = EXCLUDED.status
      `,
      [
        initiative.id,
        initiative.epicId,
        initiative.name,
        initiative.description ?? null,
        initiative.status,
        initiative.createdAt,
      ],
    );
  }

  async listInitiatives(): Promise<Initiative[]> {
    const { rows } = await this.db.query("SELECT * FROM initiatives ORDER BY created_at DESC");
    return rows.map(mapInitiative);
  }

  async getInitiativeById(id: UUID): Promise<Initiative | null> {
    const { rows } = await this.db.query("SELECT * FROM initiatives WHERE id = $1", [id]);
    return rows[0] ? mapInitiative(rows[0]) : null;
  }
}

export class PostgresParticipationRepository implements ParticipationRepositoryPort {
  constructor(private readonly db: PostgresClient) {}

  async saveParticipation(participation: Participation): Promise<void> {
    await this.db.query(
      `
      INSERT INTO participations (id, initiative_id, team_id, stage, joined_at)
      VALUES ($1,$2,$3,$4,$5)
      ON CONFLICT (initiative_id, team_id) DO UPDATE SET
        stage = EXCLUDED.stage,
        joined_at = EXCLUDED.joined_at
      `,
      [
        participation.id,
        participation.initiativeId,
        participation.teamId,
        participation.stage,
        participation.joinedAt,
      ],
    );
  }

  async listParticipations(filter?: { initiativeId?: UUID; teamId?: UUID }): Promise<Participation[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filter?.initiativeId) {
      params.push(filter.initiativeId);
      conditions.push(`initiative_id = $${params.length}`);
    }
    if (filter?.teamId) {
      params.push(filter.teamId);
      conditions.push(`team_id = $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const { rows } = await this.db.query(
      `SELECT * FROM participations ${where} ORDER BY joined_at DESC`,
      params,
    );
    return rows.map(mapParticipation);
  }
}

export class PostgresTeamRepository implements TeamRepositoryPort {
  constructor(private readonly db: PostgresClient) {}

  async saveTeam(team: Team): Promise<void> {
    await this.db.query(
      `
      INSERT INTO teams (id, name, department)
      VALUES ($1,$2,$3)
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        department = EXCLUDED.department
      `,
      [team.id, team.name, team.department],
    );
  }

  async getTeamById(id: UUID): Promise<Team | null> {
    const { rows } = await this.db.query("SELECT * FROM teams WHERE id = $1", [id]);
    return rows[0] ? mapTeam(rows[0]) : null;
  }

  async listTeams(): Promise<Team[]> {
    const { rows } = await this.db.query("SELECT * FROM teams ORDER BY name ASC");
    return rows.map(mapTeam);
  }
}

export class PostgresGatePolicyRepository implements GatePolicyRepositoryPort {
  constructor(private readonly db: PostgresClient) {}

  async savePolicy(policy: GatePolicy): Promise<void> {
    await this.db.query(
      `
      INSERT INTO gate_policies (
        id, stage, is_enabled, min_maturity_score, required_approval_departments, require_assessment,
        require_business_case_artifacts, require_executive_decision, created_at, updated_at
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
      ON CONFLICT (stage) DO UPDATE SET
        is_enabled = EXCLUDED.is_enabled,
        min_maturity_score = EXCLUDED.min_maturity_score,
        required_approval_departments = EXCLUDED.required_approval_departments,
        require_assessment = EXCLUDED.require_assessment,
        require_business_case_artifacts = EXCLUDED.require_business_case_artifacts,
        require_executive_decision = EXCLUDED.require_executive_decision,
        updated_at = EXCLUDED.updated_at
      `,
      [
        policy.id,
        policy.stage,
        policy.isEnabled,
        policy.minMaturityScore ?? null,
        policy.requiredApprovalDepartments,
        policy.requireAssessment,
        policy.requireBusinessCaseArtifacts,
        policy.requireExecutiveDecision,
        policy.createdAt,
        policy.updatedAt,
      ],
    );
  }

  async getPolicyByStage(stage: GatePolicy["stage"]): Promise<GatePolicy | null> {
    const { rows } = await this.db.query("SELECT * FROM gate_policies WHERE stage = $1", [stage]);
    return rows[0] ? mapGatePolicy(rows[0]) : null;
  }

  async listPolicies(): Promise<GatePolicy[]> {
    const { rows } = await this.db.query("SELECT * FROM gate_policies ORDER BY stage ASC");
    return rows.map(mapGatePolicy);
  }
}

export class PostgresResourceRepository implements ResourceRepositoryPort {
  constructor(private readonly db: PostgresClient) {}

  async saveResource(resource: RegisteredResource): Promise<void> {
    await this.db.query(
      `
      INSERT INTO registered_resources (
        id, name, type, base_url, auth_type, auth_config, description, status, created_by, created_at, updated_at
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        type = EXCLUDED.type,
        base_url = EXCLUDED.base_url,
        auth_type = EXCLUDED.auth_type,
        auth_config = EXCLUDED.auth_config,
        description = EXCLUDED.description,
        status = EXCLUDED.status,
        updated_at = EXCLUDED.updated_at
      `,
      [
        resource.id,
        resource.name,
        resource.type,
        resource.baseUrl,
        resource.authType,
        resource.authConfig ?? null,
        resource.description ?? null,
        resource.status,
        resource.createdBy,
        resource.createdAt,
        resource.updatedAt,
      ],
    );
  }

  async getResourceById(id: UUID): Promise<RegisteredResource | null> {
    const { rows } = await this.db.query("SELECT * FROM registered_resources WHERE id = $1", [id]);
    return rows[0] ? mapResource(rows[0]) : null;
  }

  async listResources(): Promise<RegisteredResource[]> {
    const { rows } = await this.db.query("SELECT * FROM registered_resources ORDER BY created_at DESC");
    return rows.map(mapResource);
  }
}

export class PostgresServiceRegistryRepository implements ServiceRegistryRepositoryPort {
  constructor(private readonly db: PostgresClient) {}

  async saveService(service: RegisteredService): Promise<void> {
    await this.db.query(
      `
      INSERT INTO registered_services (id, name, description, owner_team, created_at)
      VALUES ($1,$2,$3,$4,$5)
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        description = EXCLUDED.description,
        owner_team = EXCLUDED.owner_team
      `,
      [service.id, service.name, service.description ?? null, service.ownerTeam ?? null, service.createdAt],
    );
  }

  async getServiceById(id: UUID): Promise<RegisteredService | null> {
    const { rows } = await this.db.query("SELECT * FROM registered_services WHERE id = $1", [id]);
    return rows[0] ? mapService(rows[0]) : null;
  }

  async listServices(): Promise<RegisteredService[]> {
    const { rows } = await this.db.query("SELECT * FROM registered_services ORDER BY created_at DESC");
    return rows.map(mapService);
  }
}

export class PostgresServiceResourceMappingRepository implements ServiceResourceMappingRepositoryPort {
  constructor(private readonly db: PostgresClient) {}

  async saveMapping(mapping: ServiceResourceMapping): Promise<void> {
    await this.db.query(
      `
      INSERT INTO service_resource_mappings (id, service_id, resource_id, purpose, created_by, created_at)
      VALUES ($1,$2,$3,$4,$5,$6)
      ON CONFLICT (service_id, resource_id) DO UPDATE SET
        purpose = EXCLUDED.purpose,
        created_by = EXCLUDED.created_by
      `,
      [mapping.id, mapping.serviceId, mapping.resourceId, mapping.purpose, mapping.createdBy, mapping.createdAt],
    );
  }

  async getMapping(serviceId: UUID, resourceId: UUID): Promise<ServiceResourceMapping | null> {
    const { rows } = await this.db.query(
      "SELECT * FROM service_resource_mappings WHERE service_id = $1 AND resource_id = $2",
      [serviceId, resourceId],
    );
    return rows[0] ? mapMapping(rows[0]) : null;
  }

  async listMappingsByService(serviceId: UUID): Promise<ServiceResourceMapping[]> {
    const { rows } = await this.db.query(
      "SELECT * FROM service_resource_mappings WHERE service_id = $1 ORDER BY created_at DESC",
      [serviceId],
    );
    return rows.map(mapMapping);
  }
}

export class PostgresResourceAccessLogRepository implements ResourceAccessLogRepositoryPort {
  constructor(private readonly db: PostgresClient) {}

  async saveAccessLog(log: ResourceAccessLog): Promise<void> {
    await this.db.query(
      `
      INSERT INTO resource_access_logs (
        id, resource_id, service_id, operation, actor_id, request_id, result, http_status_code, error_message,
        prism_purpose, prism_data_classification, prism_legal_basis, prism_risk_level, prism_decision,
        prism_policy_version, prism_justification, metadata, accessed_at
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
      `,
      [
        log.id,
        log.resourceId,
        log.serviceId,
        log.operation,
        log.actorId ?? null,
        log.requestId ?? null,
        log.result,
        log.httpStatusCode ?? null,
        log.errorMessage ?? null,
        log.prism.purpose,
        log.prism.dataClassification,
        log.prism.legalBasis ?? null,
        log.prism.riskLevel,
        log.prism.decision,
        log.prism.policyVersion,
        log.prism.justification ?? null,
        log.metadata ?? null,
        log.accessedAt,
      ],
    );
  }

  async listAccessLogs(filter?: { resourceId?: UUID; serviceId?: UUID }): Promise<ResourceAccessLog[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filter?.resourceId) {
      params.push(filter.resourceId);
      conditions.push(`resource_id = $${params.length}`);
    }

    if (filter?.serviceId) {
      params.push(filter.serviceId);
      conditions.push(`service_id = $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const { rows } = await this.db.query(
      `SELECT * FROM resource_access_logs ${where} ORDER BY accessed_at DESC`,
      params,
    );
    return rows.map(mapAccessLog);
  }
}
