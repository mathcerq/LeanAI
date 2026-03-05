import { AiAssessment, AiFinding } from "../../../domain/ai/types";
import { AiFeedback, KnowledgeItem } from "../../../domain/ai_learning/types";
import { Approval } from "../../../domain/approval/types";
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

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export class InMemoryEpicRepository implements EpicRepositoryPort {
  private readonly items = new Map<UUID, Epic>();

  async saveEpic(epic: Epic): Promise<void> {
    this.items.set(epic.id, clone(epic));
  }

  async getEpicById(id: UUID): Promise<Epic | null> {
    const item = this.items.get(id);
    return item ? clone(item) : null;
  }

  async listEpics(): Promise<Epic[]> {
    return [...this.items.values()].map(clone);
  }
}

export class InMemoryArtifactRepository implements ArtifactRepositoryPort {
  private readonly items = new Map<UUID, Artifact>();

  async saveArtifact(artifact: Artifact): Promise<void> {
    this.items.set(artifact.id, clone(artifact));
  }

  async listArtifactsByEpic(epicId: UUID): Promise<Artifact[]> {
    return [...this.items.values()].filter((item) => item.epicId === epicId).map(clone);
  }
}

export class InMemoryAiAssessmentRepository implements AiAssessmentRepositoryPort {
  private readonly items = new Map<UUID, AiAssessment>();

  async saveAssessment(assessment: AiAssessment): Promise<void> {
    this.items.set(
      assessment.id,
      clone({
        ...assessment,
        recommendations: assessment.recommendations ?? [],
      }),
    );
  }

  async getAssessmentById(id: UUID): Promise<AiAssessment | null> {
    const item = this.items.get(id);
    return item ? clone(item) : null;
  }

  async getLatestAssessmentByEpic(epicId: UUID): Promise<AiAssessment | null> {
    const list = [...this.items.values()]
      .filter((item) => item.epicId === epicId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const latest = list.length > 0 ? list[list.length - 1] : undefined;
    return latest ? clone(latest) : null;
  }
}

export class InMemoryAiFindingRepository implements AiFindingRepositoryPort {
  private readonly items = new Map<UUID, AiFinding>();

  async saveFinding(finding: AiFinding): Promise<void> {
    this.items.set(finding.id, clone(finding));
  }

  async listFindingsByAssessment(assessmentId: UUID): Promise<AiFinding[]> {
    return [...this.items.values()]
      .filter((item) => item.assessmentId === assessmentId)
      .map(clone);
  }
}

export class InMemoryAiFeedbackRepository implements AiFeedbackRepositoryPort {
  private readonly items = new Map<UUID, AiFeedback>();

  async saveFeedback(feedback: AiFeedback): Promise<void> {
    this.items.set(feedback.id, clone(feedback));
  }

  async listFeedbackByAssessment(assessmentId: UUID): Promise<AiFeedback[]> {
    return [...this.items.values()]
      .filter((item) => item.assessmentId === assessmentId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map(clone);
  }
}

export class InMemoryKnowledgeItemRepository implements KnowledgeItemRepositoryPort {
  private readonly items = new Map<UUID, KnowledgeItem>();

  async saveKnowledgeItem(item: KnowledgeItem): Promise<void> {
    this.items.set(item.id, clone(item));
  }

  async listKnowledgeItems(): Promise<KnowledgeItem[]> {
    return [...this.items.values()]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(clone);
  }
}

export class InMemoryApprovalRepository implements ApprovalRepositoryPort {
  private readonly items = new Map<string, Approval>();

  async saveApproval(approval: Approval): Promise<void> {
    const key = `${approval.epicId}:${approval.department}`;
    this.items.set(key, clone(approval));
  }

  async getApprovalsByEpic(epicId: UUID): Promise<Approval[]> {
    return [...this.items.values()].filter((item) => item.epicId === epicId).map(clone);
  }
}

export class InMemoryDecisionRepository implements DecisionRepositoryPort {
  private readonly itemsByEpic = new Map<UUID, Decision>();

  async saveDecision(decision: Decision): Promise<void> {
    this.itemsByEpic.set(decision.epicId, clone(decision));
  }

  async getDecisionByEpic(epicId: UUID): Promise<Decision | null> {
    const item = this.itemsByEpic.get(epicId);
    return item ? clone(item) : null;
  }
}

export class InMemoryInitiativeRepository implements InitiativeRepositoryPort {
  private readonly items = new Map<UUID, Initiative>();

  async saveInitiative(initiative: Initiative): Promise<void> {
    this.items.set(initiative.id, clone(initiative));
  }

  async listInitiatives(): Promise<Initiative[]> {
    return [...this.items.values()].map(clone);
  }

  async getInitiativeById(id: UUID): Promise<Initiative | null> {
    const item = this.items.get(id);
    return item ? clone(item) : null;
  }
}

export class InMemoryParticipationRepository implements ParticipationRepositoryPort {
  private readonly items = new Map<UUID, Participation>();

  async saveParticipation(participation: Participation): Promise<void> {
    this.items.set(participation.id, clone(participation));
  }

  async listParticipations(filter?: { initiativeId?: UUID; teamId?: UUID }): Promise<Participation[]> {
    return [...this.items.values()]
      .filter((item) => {
        if (filter?.initiativeId && item.initiativeId !== filter.initiativeId) return false;
        if (filter?.teamId && item.teamId !== filter.teamId) return false;
        return true;
      })
      .map(clone);
  }
}

export class InMemoryTeamRepository implements TeamRepositoryPort {
  private readonly items = new Map<UUID, Team>();

  async saveTeam(team: Team): Promise<void> {
    this.items.set(team.id, clone(team));
  }

  async getTeamById(id: UUID): Promise<Team | null> {
    const item = this.items.get(id);
    return item ? clone(item) : null;
  }

  async listTeams(): Promise<Team[]> {
    return [...this.items.values()].map(clone);
  }
}

export class InMemoryResourceRepository implements ResourceRepositoryPort {
  private readonly items = new Map<UUID, RegisteredResource>();

  async saveResource(resource: RegisteredResource): Promise<void> {
    this.items.set(resource.id, clone(resource));
  }

  async getResourceById(id: UUID): Promise<RegisteredResource | null> {
    const item = this.items.get(id);
    return item ? clone(item) : null;
  }

  async listResources(): Promise<RegisteredResource[]> {
    return [...this.items.values()].map(clone);
  }
}

export class InMemoryServiceRegistryRepository implements ServiceRegistryRepositoryPort {
  private readonly items = new Map<UUID, RegisteredService>();

  async saveService(service: RegisteredService): Promise<void> {
    this.items.set(service.id, clone(service));
  }

  async getServiceById(id: UUID): Promise<RegisteredService | null> {
    const item = this.items.get(id);
    return item ? clone(item) : null;
  }

  async listServices(): Promise<RegisteredService[]> {
    return [...this.items.values()].map(clone);
  }
}

export class InMemoryServiceResourceMappingRepository implements ServiceResourceMappingRepositoryPort {
  private readonly items = new Map<string, ServiceResourceMapping>();

  async saveMapping(mapping: ServiceResourceMapping): Promise<void> {
    const key = `${mapping.serviceId}:${mapping.resourceId}`;
    this.items.set(key, clone(mapping));
  }

  async getMapping(serviceId: UUID, resourceId: UUID): Promise<ServiceResourceMapping | null> {
    const key = `${serviceId}:${resourceId}`;
    const item = this.items.get(key);
    return item ? clone(item) : null;
  }

  async listMappingsByService(serviceId: UUID): Promise<ServiceResourceMapping[]> {
    return [...this.items.values()].filter((item) => item.serviceId === serviceId).map(clone);
  }
}

export class InMemoryResourceAccessLogRepository implements ResourceAccessLogRepositoryPort {
  private readonly items = new Map<UUID, ResourceAccessLog>();

  async saveAccessLog(log: ResourceAccessLog): Promise<void> {
    this.items.set(log.id, clone(log));
  }

  async listAccessLogs(filter?: { resourceId?: UUID; serviceId?: UUID }): Promise<ResourceAccessLog[]> {
    return [...this.items.values()]
      .filter((item) => {
        if (filter?.resourceId && item.resourceId !== filter.resourceId) return false;
        if (filter?.serviceId && item.serviceId !== filter.serviceId) return false;
        return true;
      })
      .sort((a, b) => a.accessedAt.localeCompare(b.accessedAt))
      .map(clone);
  }
}

export class InMemoryGatePolicyRepository implements GatePolicyRepositoryPort {
  private readonly items = new Map<GatePolicy["stage"], GatePolicy>();

  async savePolicy(policy: GatePolicy): Promise<void> {
    this.items.set(policy.stage, clone(policy));
  }

  async getPolicyByStage(stage: GatePolicy["stage"]): Promise<GatePolicy | null> {
    const item = this.items.get(stage);
    return item ? clone(item) : null;
  }

  async listPolicies(): Promise<GatePolicy[]> {
    return [...this.items.values()].map(clone);
  }

  seedDefaults(policies: GatePolicy[]): void {
    for (const policy of policies) {
      this.items.set(policy.stage, clone(policy));
    }
  }
}
