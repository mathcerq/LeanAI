import { AiAssessment, AiFinding } from "../../domain/ai/types";
import { AiFeedback, KnowledgeItem } from "../../domain/ai_learning/types";
import { Approval } from "../../domain/approval/types";
import { Artifact, Decision, Epic, UUID } from "../../domain/epic/types";
import { Initiative, Participation, Team } from "../../domain/initiative/types";
import { GatePolicy } from "../../domain/governance/types";
import {
  RegisteredResource,
  RegisteredService,
  ResourceAccessLog,
  ServiceResourceMapping,
} from "../../domain/resource/types";
import { User, Role, UserWithRoles } from "../../domain/user/types";

export interface UserRepositoryPort {
  saveUser(user: User): Promise<void>;
  getUserById(id: UUID): Promise<User | null>;
  getUserByEmail(email: string): Promise<User | null>;
  listUsers(): Promise<UserWithRoles[]>;
  updateUser(id: UUID, fields: Partial<Pick<User, "name" | "email" | "status" | "passwordHash" | "updatedAt">>): Promise<void>;
  deleteUser(id: UUID): Promise<void>;
}

export interface RoleRepositoryPort {
  saveRole(role: Role): Promise<void>;
  getRoleById(id: UUID): Promise<Role | null>;
  getRoleByName(name: string): Promise<Role | null>;
  listRoles(): Promise<Role[]>;
  deleteRole(id: UUID): Promise<void>;
}

export interface UserRoleRepositoryPort {
  assignRole(userId: UUID, roleId: UUID): Promise<void>;
  removeRole(userId: UUID, roleId: UUID): Promise<void>;
  getRolesByUser(userId: UUID): Promise<Role[]>;
}

export interface EpicRepositoryPort {
  saveEpic(epic: Epic): Promise<void>;
  getEpicById(id: UUID): Promise<Epic | null>;
  listEpics(): Promise<Epic[]>;
}

export interface AiAssessmentRepositoryPort {
  saveAssessment(assessment: AiAssessment): Promise<void>;
  getAssessmentById(id: UUID): Promise<AiAssessment | null>;
  getLatestAssessmentByEpic(epicId: UUID): Promise<AiAssessment | null>;
}

export interface AiFindingRepositoryPort {
  saveFinding(finding: AiFinding): Promise<void>;
  listFindingsByAssessment(assessmentId: UUID): Promise<AiFinding[]>;
}

export interface AiFeedbackRepositoryPort {
  saveFeedback(feedback: AiFeedback): Promise<void>;
  listFeedbackByAssessment(assessmentId: UUID): Promise<AiFeedback[]>;
}

export interface KnowledgeItemRepositoryPort {
  saveKnowledgeItem(item: KnowledgeItem): Promise<void>;
  listKnowledgeItems(): Promise<KnowledgeItem[]>;
}

export interface ArtifactRepositoryPort {
  saveArtifact(artifact: Artifact): Promise<void>;
  listArtifactsByEpic(epicId: UUID): Promise<Artifact[]>;
}

export interface ApprovalRepositoryPort {
  saveApproval(approval: Approval): Promise<void>;
  getApprovalsByEpic(epicId: UUID): Promise<Approval[]>;
}

export interface DecisionRepositoryPort {
  saveDecision(decision: Decision): Promise<void>;
  getDecisionByEpic(epicId: UUID): Promise<Decision | null>;
}

export interface InitiativeRepositoryPort {
  saveInitiative(initiative: Initiative): Promise<void>;
  listInitiatives(): Promise<Initiative[]>;
  getInitiativeById(id: UUID): Promise<Initiative | null>;
}

export interface ParticipationRepositoryPort {
  saveParticipation(participation: Participation): Promise<void>;
  listParticipations(filter?: { initiativeId?: UUID; teamId?: UUID }): Promise<Participation[]>;
}

export interface TeamRepositoryPort {
  saveTeam(team: Team): Promise<void>;
  getTeamById(id: UUID): Promise<Team | null>;
  listTeams(): Promise<Team[]>;
}

export interface GatePolicyRepositoryPort {
  savePolicy(policy: GatePolicy): Promise<void>;
  getPolicyByStage(stage: GatePolicy["stage"]): Promise<GatePolicy | null>;
  listPolicies(): Promise<GatePolicy[]>;
}

export interface ResourceRepositoryPort {
  saveResource(resource: RegisteredResource): Promise<void>;
  getResourceById(id: UUID): Promise<RegisteredResource | null>;
  listResources(): Promise<RegisteredResource[]>;
}

export interface ServiceRegistryRepositoryPort {
  saveService(service: RegisteredService): Promise<void>;
  getServiceById(id: UUID): Promise<RegisteredService | null>;
  listServices(): Promise<RegisteredService[]>;
}

export interface ServiceResourceMappingRepositoryPort {
  saveMapping(mapping: ServiceResourceMapping): Promise<void>;
  getMapping(serviceId: UUID, resourceId: UUID): Promise<ServiceResourceMapping | null>;
  listMappingsByService(serviceId: UUID): Promise<ServiceResourceMapping[]>;
}

export interface ResourceAccessLogRepositoryPort {
  saveAccessLog(log: ResourceAccessLog): Promise<void>;
  listAccessLogs(filter?: {
    resourceId?: UUID;
    serviceId?: UUID;
  }): Promise<ResourceAccessLog[]>;
}
