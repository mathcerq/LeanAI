import { ApprovalStatus, ApprovalDepartment } from "../../domain/approval/types";
import { DecisionType, EpicStage, UUID } from "../../domain/epic/types";
import { CollaborationStage } from "../../domain/initiative/types";
import { AuthType, PrismDecision, PrismRiskLevel, ResourceType } from "../../domain/resource/types";
import { ApprovalRepositoryPort } from "../../ports/repositories";
import { GovernanceQueryService } from "../../application/services/GovernanceQueryService";
import { InsightsQueryService } from "../../application/services/InsightsQueryService";
import { EpicQueryService, InitiativeBoardQueryService } from "../../application/services/QueryServices";
import { ResourceRegistryQueryService } from "../../application/services/ResourceRegistryQueryService";
import { ApproveEpicUseCase } from "../../application/usecases/ApproveEpicUseCase";
import { ConfigureGatePolicyUseCase } from "../../application/usecases/ConfigureGatePolicyUseCase";
import { CreateKnowledgeItemUseCase } from "../../application/usecases/CreateKnowledgeItemUseCase";
import { GenerateBusinessCaseUseCase } from "../../application/usecases/GenerateBusinessCaseUseCase";
import { JoinInitiativeUseCase } from "../../application/usecases/JoinInitiativeUseCase";
import { LinkServiceResourceUseCase } from "../../application/usecases/LinkServiceResourceUseCase";
import { RecordDecisionUseCase } from "../../application/usecases/RecordDecisionUseCase";
import { RecordResourceAccessUseCase } from "../../application/usecases/RecordResourceAccessUseCase";
import { ProvideAiFeedbackUseCase } from "../../application/usecases/ProvideAiFeedbackUseCase";
import { RegisterResourceUseCase } from "../../application/usecases/RegisterResourceUseCase";
import { RegisterServiceUseCase } from "../../application/usecases/RegisterServiceUseCase";
import { RegisterTeamUseCase } from "../../application/usecases/RegisterTeamUseCase";
import { RequestApprovalUseCase } from "../../application/usecases/RequestApprovalUseCase";
import { RunAiAssessmentUseCase } from "../../application/usecases/RunAiAssessmentUseCase";
import { StructureEpicUseCase } from "../../application/usecases/StructureEpicUseCase";
import { SubmitEpicUseCase } from "../../application/usecases/SubmitEpicUseCase";
import { isAppError } from "../../application/errors";

const SYSTEM_USER_ID = "00000000-0000-0000-0000-000000000001";

export interface HttpResponse<TBody = unknown> {
  status: number;
  body: TBody;
}

interface HandlerDeps {
  submitEpic: SubmitEpicUseCase;
  structureEpic: StructureEpicUseCase;
  runAiAssessment: RunAiAssessmentUseCase;
  generateBusinessCase: GenerateBusinessCaseUseCase;
  requestApproval: RequestApprovalUseCase;
  approveEpic: ApproveEpicUseCase;
  recordDecision: RecordDecisionUseCase;
  joinInitiative: JoinInitiativeUseCase;
  configureGatePolicy: ConfigureGatePolicyUseCase;
  registerTeam: RegisterTeamUseCase;
  provideAiFeedback: ProvideAiFeedbackUseCase;
  createKnowledgeItem: CreateKnowledgeItemUseCase;
  registerResource: RegisterResourceUseCase;
  registerService: RegisterServiceUseCase;
  linkServiceResource: LinkServiceResourceUseCase;
  recordResourceAccess: RecordResourceAccessUseCase;
  epicQueries: EpicQueryService;
  initiativeQueries: InitiativeBoardQueryService;
  governanceQueries: GovernanceQueryService;
  insightsQueries: InsightsQueryService;
  resourceRegistryQueries: ResourceRegistryQueryService;
  approvals: ApprovalRepositoryPort;
}

export class LeanPortfolioHttpHandlers {
  constructor(private readonly deps: HandlerDeps) {}

  async createEpic(body: {
    title: string;
    description: string;
    market_opportunity?: string;
    customer_problem?: string;
    strategy_alignment?: string;
  }): Promise<HttpResponse> {
    try {
      const epic = await this.deps.submitEpic.execute({
        title: body.title,
        description: body.description,
        marketOpportunity: body.market_opportunity,
        customerProblem: body.customer_problem,
        strategyAlignment: body.strategy_alignment,
        createdBy: SYSTEM_USER_ID,
      });
      return { status: 201, body: epic };
    } catch (error) {
      return this.toError(error);
    }
  }

  async listEpics(): Promise<HttpResponse> {
    return { status: 200, body: await this.deps.epicQueries.listEpics() };
  }

  async getEpic(id: UUID): Promise<HttpResponse> {
    const epic = await this.deps.epicQueries.getEpicById(id);
    if (!epic) return { status: 404, body: { message: "epic not found" } };
    return { status: 200, body: epic };
  }

  async runAiAssessment(epicId: UUID): Promise<HttpResponse> {
    try {
      const assessment = await this.deps.runAiAssessment.execute({ epicId });
      return { status: 200, body: assessment };
    } catch (error) {
      return this.toError(error);
    }
  }

  async structureEpic(
    epicId: UUID,
    body: {
      market_opportunity?: string;
      customer_problem?: string;
      strategy_alignment?: string;
    },
  ): Promise<HttpResponse> {
    try {
      const epic = await this.deps.structureEpic.execute({
        epicId,
        marketOpportunity: body.market_opportunity,
        customerProblem: body.customer_problem,
        strategyAlignment: body.strategy_alignment,
      });
      return { status: 200, body: epic };
    } catch (error) {
      return this.toError(error);
    }
  }

  async submitApproval(
    epicId: UUID,
    body: { department: ApprovalDepartment; status: ApprovalStatus; comments?: string },
  ): Promise<HttpResponse> {
    try {
      const existing = await this.deps.approvals.getApprovalsByEpic(epicId);
      const target = existing.find((item) => item.department === body.department);

      if (!target) {
        await this.deps.requestApproval.execute({ epicId, department: body.department });
      }

      if (body.status !== ApprovalStatus.PENDING) {
        await this.deps.approveEpic.execute({
          epicId,
          department: body.department,
          status: body.status,
          comments: body.comments,
          approvedBy: SYSTEM_USER_ID,
        });
      }

      const approvals = await this.deps.approvals.getApprovalsByEpic(epicId);
      return { status: 200, body: approvals };
    } catch (error) {
      return this.toError(error);
    }
  }

  async recordDecision(epicId: UUID, body: { decision: DecisionType; comments?: string }): Promise<HttpResponse> {
    try {
      const decision = await this.deps.recordDecision.execute({
        epicId,
        decision: body.decision,
        comments: body.comments,
        decidedBy: SYSTEM_USER_ID,
      });
      return { status: 200, body: decision };
    } catch (error) {
      return this.toError(error);
    }
  }

  async listInitiatives(): Promise<HttpResponse> {
    return { status: 200, body: await this.deps.initiativeQueries.listInitiatives() };
  }

  async joinInitiative(
    initiativeId: UUID,
    body: { team_id: UUID; stage: CollaborationStage },
  ): Promise<HttpResponse> {
    try {
      const participation = await this.deps.joinInitiative.execute({
        initiativeId,
        teamId: body.team_id,
        stage: body.stage,
      });
      return { status: 200, body: participation };
    } catch (error) {
      return this.toError(error);
    }
  }

  async generateBusinessCase(epicId: UUID): Promise<HttpResponse> {
    try {
      const artifacts = await this.deps.generateBusinessCase.execute({ epicId });
      return { status: 200, body: artifacts };
    } catch (error) {
      return this.toError(error);
    }
  }

  async getLatestAssessment(epicId: UUID): Promise<HttpResponse> {
    const data = await this.deps.governanceQueries.getLatestAssessmentWithFindings(epicId);
    if (!data) return { status: 404, body: { message: "assessment not found" } };
    return { status: 200, body: data };
  }

  async listArtifacts(epicId: UUID): Promise<HttpResponse> {
    return { status: 200, body: await this.deps.governanceQueries.listArtifactsByEpic(epicId) };
  }

  async registerTeam(body: { name: string; department: string }): Promise<HttpResponse> {
    try {
      const team = await this.deps.registerTeam.execute({
        name: body.name,
        department: body.department,
      });
      return { status: 201, body: team };
    } catch (error) {
      return this.toError(error);
    }
  }

  async listTeams(): Promise<HttpResponse> {
    return { status: 200, body: await this.deps.governanceQueries.listTeams() };
  }

  async listGatePolicies(): Promise<HttpResponse> {
    return { status: 200, body: await this.deps.governanceQueries.listGatePolicies() };
  }

  async configureGatePolicy(body: {
    stage: EpicStage;
    is_enabled: boolean;
    min_maturity_score?: number;
    required_approval_departments?: ApprovalDepartment[];
    require_assessment?: boolean;
    require_business_case_artifacts?: boolean;
    require_executive_decision?: boolean;
  }): Promise<HttpResponse> {
    try {
      const policy = await this.deps.configureGatePolicy.execute({
        stage: body.stage,
        isEnabled: body.is_enabled,
        minMaturityScore: body.min_maturity_score,
        requiredApprovalDepartments: body.required_approval_departments,
        requireAssessment: body.require_assessment,
        requireBusinessCaseArtifacts: body.require_business_case_artifacts,
        requireExecutiveDecision: body.require_executive_decision,
      });
      return { status: 200, body: policy };
    } catch (error) {
      return this.toError(error);
    }
  }

  async getCollaborationMap(query?: { initiative_id?: UUID }): Promise<HttpResponse> {
    return {
      status: 200,
      body: await this.deps.governanceQueries.getCollaborationMap({ initiativeId: query?.initiative_id }),
    };
  }

  async getOutcomeInsights(): Promise<HttpResponse> {
    return { status: 200, body: await this.deps.insightsQueries.getOutcomeInsights() };
  }

  async getApprovalInsights(): Promise<HttpResponse> {
    return { status: 200, body: await this.deps.insightsQueries.getApprovalInsights() };
  }

  async provideAiFeedback(
    assessmentId: UUID,
    body: { feedback_text: string; provided_by?: UUID },
  ): Promise<HttpResponse> {
    try {
      const feedback = await this.deps.provideAiFeedback.execute({
        assessmentId,
        feedbackText: body.feedback_text,
        providedBy: body.provided_by ?? SYSTEM_USER_ID,
      });
      return { status: 201, body: feedback };
    } catch (error) {
      return this.toError(error);
    }
  }

  async listAiFeedback(assessmentId: UUID): Promise<HttpResponse> {
    return { status: 200, body: await this.deps.governanceQueries.listFeedbackByAssessment(assessmentId) };
  }

  async createKnowledgeItem(body: { title: string; content: string; source?: string }): Promise<HttpResponse> {
    try {
      const item = await this.deps.createKnowledgeItem.execute({
        title: body.title,
        content: body.content,
        source: body.source,
      });
      return { status: 201, body: item };
    } catch (error) {
      return this.toError(error);
    }
  }

  async listKnowledgeItems(): Promise<HttpResponse> {
    return { status: 200, body: await this.deps.governanceQueries.listKnowledgeItems() };
  }

  async registerResource(body: {
    name: string;
    type: ResourceType;
    base_url: string;
    auth_type: AuthType;
    auth_config?: Record<string, unknown>;
    description?: string;
  }): Promise<HttpResponse> {
    try {
      const resource = await this.deps.registerResource.execute({
        name: body.name,
        type: body.type,
        baseUrl: body.base_url,
        authType: body.auth_type,
        authConfig: body.auth_config,
        description: body.description,
        createdBy: SYSTEM_USER_ID,
      });
      return { status: 201, body: resource };
    } catch (error) {
      return this.toError(error);
    }
  }

  async listResources(): Promise<HttpResponse> {
    return { status: 200, body: await this.deps.resourceRegistryQueries.listResources() };
  }

  async registerService(body: { name: string; description?: string; owner_team?: string }): Promise<HttpResponse> {
    try {
      const service = await this.deps.registerService.execute({
        name: body.name,
        description: body.description,
        ownerTeam: body.owner_team,
      });
      return { status: 201, body: service };
    } catch (error) {
      return this.toError(error);
    }
  }

  async listServices(): Promise<HttpResponse> {
    return { status: 200, body: await this.deps.resourceRegistryQueries.listServices() };
  }

  async linkServiceResource(body: {
    service_id: UUID;
    resource_id: UUID;
    purpose: string;
  }): Promise<HttpResponse> {
    try {
      const mapping = await this.deps.linkServiceResource.execute({
        serviceId: body.service_id,
        resourceId: body.resource_id,
        purpose: body.purpose,
        createdBy: SYSTEM_USER_ID,
      });
      return { status: 201, body: mapping };
    } catch (error) {
      return this.toError(error);
    }
  }

  async listServiceResources(serviceId: UUID): Promise<HttpResponse> {
    return { status: 200, body: await this.deps.resourceRegistryQueries.listServiceMappings(serviceId) };
  }

  async recordResourceAccess(body: {
    service_id: UUID;
    resource_id: UUID;
    operation: string;
    actor_id?: UUID;
    request_id?: string;
    result: "SUCCESS" | "ERROR" | "DENIED";
    http_status_code?: number;
    error_message?: string;
    prism: {
      purpose: string;
      data_classification: string;
      legal_basis?: string;
      risk_level: PrismRiskLevel;
      decision: PrismDecision;
      policy_version: string;
      justification?: string;
    };
    metadata?: Record<string, unknown>;
  }): Promise<HttpResponse> {
    try {
      const access = await this.deps.recordResourceAccess.execute({
        serviceId: body.service_id,
        resourceId: body.resource_id,
        operation: body.operation,
        actorId: body.actor_id,
        requestId: body.request_id,
        result: body.result,
        httpStatusCode: body.http_status_code,
        errorMessage: body.error_message,
        prism: {
          purpose: body.prism.purpose,
          dataClassification: body.prism.data_classification,
          legalBasis: body.prism.legal_basis,
          riskLevel: body.prism.risk_level,
          decision: body.prism.decision,
          policyVersion: body.prism.policy_version,
          justification: body.prism.justification,
        },
        metadata: body.metadata,
      });
      return { status: 201, body: access };
    } catch (error) {
      return this.toError(error);
    }
  }

  async listResourceAccessLogs(query?: { service_id?: UUID; resource_id?: UUID }): Promise<HttpResponse> {
    return {
      status: 200,
      body: await this.deps.resourceRegistryQueries.listAccessLogs({
        serviceId: query?.service_id,
        resourceId: query?.resource_id,
      }),
    };
  }

  private toError(error: unknown): HttpResponse {
    if (isAppError(error)) {
      return {
        status: error.status,
        body: {
          message: error.message,
          code: error.code,
        },
      };
    }
    return { status: 500, body: { message: "unexpected error", code: "INTERNAL_ERROR" } };
  }
}
