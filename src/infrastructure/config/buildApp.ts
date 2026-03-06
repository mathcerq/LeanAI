import {
  InMemoryAiAssessmentRepository,
  InMemoryAiFeedbackRepository,
  InMemoryAiFindingRepository,
  InMemoryApprovalRepository,
  InMemoryArtifactRepository,
  InMemoryDecisionRepository,
  InMemoryEpicRepository,
  InMemoryGatePolicyRepository,
  InMemoryInitiativeRepository,
  InMemoryKnowledgeItemRepository,
  InMemoryParticipationRepository,
  InMemoryResourceAccessLogRepository,
  InMemoryResourceRepository,
  InMemoryServiceRegistryRepository,
  InMemoryServiceResourceMappingRepository,
  InMemoryTeamRepository,
} from "../../adapters/database/inmemory/InMemoryRepositories";
import { ApproveEpicUseCase } from "../../application/usecases/ApproveEpicUseCase";
import { ConfigureGatePolicyUseCase } from "../../application/usecases/ConfigureGatePolicyUseCase";
import { CreateKnowledgeItemUseCase } from "../../application/usecases/CreateKnowledgeItemUseCase";
import { GenerateBusinessCaseUseCase } from "../../application/usecases/GenerateBusinessCaseUseCase";
import { JoinInitiativeUseCase } from "../../application/usecases/JoinInitiativeUseCase";
import { LinkServiceResourceUseCase } from "../../application/usecases/LinkServiceResourceUseCase";
import { PublishInitiativeUseCase } from "../../application/usecases/PublishInitiativeUseCase";
import { ProvideAiFeedbackUseCase } from "../../application/usecases/ProvideAiFeedbackUseCase";
import { RecordDecisionUseCase } from "../../application/usecases/RecordDecisionUseCase";
import { RecordResourceAccessUseCase } from "../../application/usecases/RecordResourceAccessUseCase";
import { RegisterResourceUseCase } from "../../application/usecases/RegisterResourceUseCase";
import { RegisterServiceUseCase } from "../../application/usecases/RegisterServiceUseCase";
import { RegisterTeamUseCase } from "../../application/usecases/RegisterTeamUseCase";
import { RequestApprovalUseCase } from "../../application/usecases/RequestApprovalUseCase";
import { RunAiAssessmentUseCase } from "../../application/usecases/RunAiAssessmentUseCase";
import { StructureEpicUseCase } from "../../application/usecases/StructureEpicUseCase";
import { SubmitEpicUseCase } from "../../application/usecases/SubmitEpicUseCase";
import { GatePolicyEnforcementService } from "../../application/services/GatePolicyEnforcementService";
import { GovernanceQueryService } from "../../application/services/GovernanceQueryService";
import { InsightsQueryService } from "../../application/services/InsightsQueryService";
import { InitiativeBoardQueryService, EpicQueryService } from "../../application/services/QueryServices";
import { PrismPolicyService } from "../../application/services/PrismPolicyService";
import { ResourceRegistryQueryService } from "../../application/services/ResourceRegistryQueryService";
import { SystemClockAdapter, IncrementalIdGenerator } from "./SystemAdapters";
import { LeanPortfolioHttpHandlers } from "../../adapters/http/LeanPortfolioHttpHandlers";
import { LeanPortfolioV2PreviewHandlers } from "../../adapters/http/LeanPortfolioV2PreviewHandlers";
import { EpicStage } from "../../domain/epic/types";
import { GatePolicy } from "../../domain/governance/types";
import { createSystemIntegrations } from "./IntegrationFactory";

export const buildApp = () => {
  const ids = new IncrementalIdGenerator();
  const clock = new SystemClockAdapter();

  const epics = new InMemoryEpicRepository();
  const artifacts = new InMemoryArtifactRepository();
  const assessments = new InMemoryAiAssessmentRepository();
  const findings = new InMemoryAiFindingRepository();
  const feedback = new InMemoryAiFeedbackRepository();
  const knowledge = new InMemoryKnowledgeItemRepository();
  const approvals = new InMemoryApprovalRepository();
  const decisions = new InMemoryDecisionRepository();
  const gatePolicies = new InMemoryGatePolicyRepository();
  const initiatives = new InMemoryInitiativeRepository();
  const teams = new InMemoryTeamRepository();
  const participations = new InMemoryParticipationRepository();
  const resources = new InMemoryResourceRepository();
  const services = new InMemoryServiceRegistryRepository();
  const mappings = new InMemoryServiceResourceMappingRepository();
  const accessLogs = new InMemoryResourceAccessLogRepository();

  const integrations = createSystemIntegrations();
  const ai = integrations.ai;
  const events = integrations.events;
  const jira = integrations.jira;
  const vector = integrations.vector;
  const prismPolicy = new PrismPolicyService();
  const gatePolicy = new GatePolicyEnforcementService(
    gatePolicies,
    approvals,
    artifacts,
    assessments,
    decisions,
  );

  const submitEpic = new SubmitEpicUseCase(ids, clock, epics, events);
  const structureEpic = new StructureEpicUseCase(clock, epics);
  const runAiAssessment = new RunAiAssessmentUseCase(
    ids,
    clock,
    epics,
    ai,
    assessments,
    findings,
    events,
    gatePolicy,
  );
  const generateBusinessCase = new GenerateBusinessCaseUseCase(ids, clock, epics, artifacts, gatePolicy);
  const requestApproval = new RequestApprovalUseCase(ids, approvals);
  const approveEpic = new ApproveEpicUseCase(clock, epics, approvals, gatePolicy);
  const publishInitiative = new PublishInitiativeUseCase(ids, clock, initiatives, events, jira);
  const recordDecision = new RecordDecisionUseCase(
    ids,
    clock,
    epics,
    decisions,
    publishInitiative,
    gatePolicy,
  );
  const joinInitiative = new JoinInitiativeUseCase(ids, clock, initiatives, teams, participations, events);
  const configureGatePolicy = new ConfigureGatePolicyUseCase(ids, clock, gatePolicies, events);
  const registerTeam = new RegisterTeamUseCase(ids, teams);
  const provideAiFeedback = new ProvideAiFeedbackUseCase(ids, clock, assessments, feedback, events);
  const createKnowledgeItem = new CreateKnowledgeItemUseCase(ids, clock, knowledge, events, vector);
  const registerResource = new RegisterResourceUseCase(ids, clock, resources);
  const registerService = new RegisterServiceUseCase(ids, clock, services);
  const linkServiceResource = new LinkServiceResourceUseCase(ids, clock, services, resources, mappings);
  const recordResourceAccess = new RecordResourceAccessUseCase(
    ids,
    clock,
    services,
    resources,
    mappings,
    accessLogs,
    prismPolicy,
  );

  const epicQueries = new EpicQueryService(epics);
  const initiativeQueries = new InitiativeBoardQueryService(initiatives);
  const governanceQueries = new GovernanceQueryService(
    teams,
    initiatives,
    participations,
    gatePolicies,
    feedback,
    knowledge,
    artifacts,
    assessments,
    findings,
  );
  const insightsQueries = new InsightsQueryService(
    epics,
    initiatives,
    approvals,
    decisions,
    assessments,
    feedback,
    participations,
  );
  const resourceRegistryQueries = new ResourceRegistryQueryService(resources, services, mappings, accessLogs);

  const now = clock.nowIso();
  const seedPolicies: Array<Omit<GatePolicy, "id" | "createdAt" | "updatedAt">> = [
    {
      stage: EpicStage.BUSINESS_CASE,
      isEnabled: true,
      minMaturityScore: 50,
      requiredApprovalDepartments: [],
      requireAssessment: true,
      requireBusinessCaseArtifacts: false,
      requireExecutiveDecision: false,
    },
    {
      stage: EpicStage.GOVERNANCE,
      isEnabled: true,
      minMaturityScore: 60,
      requiredApprovalDepartments: ["REGULATORY", "FINANCIAL"],
      requireAssessment: true,
      requireBusinessCaseArtifacts: true,
      requireExecutiveDecision: false,
    },
    {
      stage: EpicStage.DECISION,
      isEnabled: true,
      minMaturityScore: 65,
      requiredApprovalDepartments: ["REGULATORY", "FINANCIAL"],
      requireAssessment: true,
      requireBusinessCaseArtifacts: true,
      requireExecutiveDecision: false,
    },
    {
      stage: EpicStage.INITIATIVE_BOARD,
      isEnabled: true,
      minMaturityScore: 70,
      requiredApprovalDepartments: ["REGULATORY", "FINANCIAL"],
      requireAssessment: true,
      requireBusinessCaseArtifacts: true,
      requireExecutiveDecision: true,
    },
  ];

  gatePolicies.seedDefaults(
    seedPolicies.map((seed) => ({
      id: ids.next(),
      createdAt: now,
      updatedAt: now,
      ...seed,
    })),
  );

  const http = new LeanPortfolioHttpHandlers({
    submitEpic,
    structureEpic,
    runAiAssessment,
    generateBusinessCase,
    requestApproval,
    approveEpic,
    recordDecision,
    joinInitiative,
    configureGatePolicy,
    registerTeam,
    provideAiFeedback,
    createKnowledgeItem,
    registerResource,
    registerService,
    linkServiceResource,
    recordResourceAccess,
    epicQueries,
    initiativeQueries,
    governanceQueries,
    insightsQueries,
    resourceRegistryQueries,
    approvals,
  });
  const httpV2 = new LeanPortfolioV2PreviewHandlers({
    clock,
    events,
    recordResourceAccess,
  });

  return {
    ids,
    clock,
    repositories: {
      epics,
      artifacts,
      assessments,
      findings,
      feedback,
      knowledge,
      approvals,
      decisions,
      gatePolicies,
      initiatives,
      teams,
      participations,
      resources,
      services,
      mappings,
      accessLogs,
    },
    integrations: {
      ai,
      events,
      jira,
      vector,
    },
    services: {
      prismPolicy,
      gatePolicy,
    },
    usecases: {
      submitEpic,
      structureEpic,
      runAiAssessment,
      generateBusinessCase,
      requestApproval,
      approveEpic,
      publishInitiative,
      recordDecision,
      joinInitiative,
      configureGatePolicy,
      registerTeam,
      provideAiFeedback,
      createKnowledgeItem,
      registerResource,
      registerService,
      linkServiceResource,
      recordResourceAccess,
    },
    queries: {
      epicQueries,
      initiativeQueries,
      governanceQueries,
      insightsQueries,
      resourceRegistryQueries,
    },
    http,
    httpV2,
  };
};
