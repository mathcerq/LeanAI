import {
  PostgresUserRepository,
  PostgresRoleRepository,
  PostgresUserRoleRepository,
} from "../../adapters/database/postgres/PostgresUserRepositories";
import { AuthHttpHandlers } from "../../adapters/http/AuthHandlers";
import { IdentityHttpHandlers } from "../../adapters/http/IdentityHandlers";
import { ConfigCrudHandlers } from "../../adapters/http/ConfigCrudHandlers";
import {
  PostgresAiAssessmentRepository,
  PostgresAiFeedbackRepository,
  PostgresAiFindingRepository,
  PostgresApprovalRepository,
  PostgresArtifactRepository,
  PostgresDecisionRepository,
  PostgresEpicRepository,
  PostgresGatePolicyRepository,
  PostgresInitiativeRepository,
  PostgresKnowledgeItemRepository,
  PostgresParticipationRepository,
  PostgresResourceAccessLogRepository,
  PostgresResourceRepository,
  PostgresServiceRegistryRepository,
  PostgresServiceResourceMappingRepository,
  PostgresTeamRepository,
} from "../../adapters/database/postgres/PostgresRepositories";
import { LeanPortfolioHttpHandlers } from "../../adapters/http/LeanPortfolioHttpHandlers";
import { GovernanceQueryService } from "../../application/services/GovernanceQueryService";
import { InsightsQueryService } from "../../application/services/InsightsQueryService";
import { InitiativeBoardQueryService, EpicQueryService } from "../../application/services/QueryServices";
import { PrismPolicyService } from "../../application/services/PrismPolicyService";
import { ResourceRegistryQueryService } from "../../application/services/ResourceRegistryQueryService";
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
import { PostgresClient } from "../database/PostgresClient";
import { IncrementalIdGenerator, SystemClockAdapter } from "./SystemAdapters";
import { createSystemIntegrations } from "./IntegrationFactory";

export const buildAppPostgres = (databaseUrl: string, jwtSecret?: string) => {
  const db = new PostgresClient(databaseUrl);
  const ids = new IncrementalIdGenerator();
  const clock = new SystemClockAdapter();
  const secret = jwtSecret ?? "leanai-dev-secret";

  const epics = new PostgresEpicRepository(db);
  const artifacts = new PostgresArtifactRepository(db);
  const assessments = new PostgresAiAssessmentRepository(db);
  const findings = new PostgresAiFindingRepository(db);
  const feedback = new PostgresAiFeedbackRepository(db);
  const knowledge = new PostgresKnowledgeItemRepository(db);
  const approvals = new PostgresApprovalRepository(db);
  const decisions = new PostgresDecisionRepository(db);
  const gatePolicies = new PostgresGatePolicyRepository(db);
  const initiatives = new PostgresInitiativeRepository(db);
  const teams = new PostgresTeamRepository(db);
  const participations = new PostgresParticipationRepository(db);
  const resources = new PostgresResourceRepository(db);
  const services = new PostgresServiceRegistryRepository(db);
  const mappings = new PostgresServiceResourceMappingRepository(db);
  const accessLogs = new PostgresResourceAccessLogRepository(db);
  const usersRepo = new PostgresUserRepository(db);
  const rolesRepo = new PostgresRoleRepository(db);
  const userRolesRepo = new PostgresUserRoleRepository(db);

  const integrations = createSystemIntegrations(db);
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

  const authHttp = new AuthHttpHandlers({
    users: usersRepo,
    roles: rolesRepo,
    userRoles: userRolesRepo,
    ids,
    clock,
    jwtSecret: secret,
    db,
  });

  const identityHttp = new IdentityHttpHandlers({
    users: usersRepo,
    roles: rolesRepo,
    userRoles: userRolesRepo,
    ids,
    clock,
  });

  return {
    db,
    ids,
    clock,
    jwtSecret: secret,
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
    authHttp,
    identityHttp,
    configCrud: new ConfigCrudHandlers(db),
  };
};
