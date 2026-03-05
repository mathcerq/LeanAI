import { AiAssessment, AiFinding } from "../../domain/ai/types";
import { AiFeedback, KnowledgeItem } from "../../domain/ai_learning/types";
import { Artifact, UUID } from "../../domain/epic/types";
import { GatePolicy } from "../../domain/governance/types";
import { Initiative, Participation, Team } from "../../domain/initiative/types";
import {
  AiAssessmentRepositoryPort,
  AiFeedbackRepositoryPort,
  AiFindingRepositoryPort,
  ArtifactRepositoryPort,
  GatePolicyRepositoryPort,
  InitiativeRepositoryPort,
  KnowledgeItemRepositoryPort,
  ParticipationRepositoryPort,
  TeamRepositoryPort,
} from "../../ports/repositories";

export class GovernanceQueryService {
  constructor(
    private readonly teams: TeamRepositoryPort,
    private readonly initiatives: InitiativeRepositoryPort,
    private readonly participations: ParticipationRepositoryPort,
    private readonly policies: GatePolicyRepositoryPort,
    private readonly feedback: AiFeedbackRepositoryPort,
    private readonly knowledge: KnowledgeItemRepositoryPort,
    private readonly artifacts: ArtifactRepositoryPort,
    private readonly assessments: AiAssessmentRepositoryPort,
    private readonly findings: AiFindingRepositoryPort,
  ) {}

  async listTeams(): Promise<Team[]> {
    return this.teams.listTeams();
  }

  async listGatePolicies(): Promise<GatePolicy[]> {
    return this.policies.listPolicies();
  }

  async listKnowledgeItems(): Promise<KnowledgeItem[]> {
    return this.knowledge.listKnowledgeItems();
  }

  async listFeedbackByAssessment(assessmentId: UUID): Promise<AiFeedback[]> {
    return this.feedback.listFeedbackByAssessment(assessmentId);
  }

  async listArtifactsByEpic(epicId: UUID): Promise<Artifact[]> {
    return this.artifacts.listArtifactsByEpic(epicId);
  }

  async getLatestAssessmentWithFindings(epicId: UUID): Promise<{ assessment: AiAssessment; findings: AiFinding[] } | null> {
    const assessment = await this.assessments.getLatestAssessmentByEpic(epicId);
    if (!assessment) return null;
    const findings = await this.findings.listFindingsByAssessment(assessment.id);
    return { assessment, findings };
  }

  async getCollaborationMap(filter?: { initiativeId?: UUID }): Promise<
    Array<{
      initiative: Initiative;
      participations: Array<{ participation: Participation; team: Team | null }>;
    }>
  > {
    const initiatives = filter?.initiativeId
      ? (await this.initiatives.listInitiatives()).filter((item) => item.id === filter.initiativeId)
      : await this.initiatives.listInitiatives();

    const map: Array<{
      initiative: Initiative;
      participations: Array<{ participation: Participation; team: Team | null }>;
    }> = [];

    for (const initiative of initiatives) {
      const participations = await this.participations.listParticipations({
        initiativeId: initiative.id,
      });
      const entries: Array<{ participation: Participation; team: Team | null }> = [];
      for (const participation of participations) {
        const team = await this.teams.getTeamById(participation.teamId);
        entries.push({ participation, team });
      }
      map.push({ initiative, participations: entries });
    }

    return map;
  }
}
