import { ApprovalDepartment, ApprovalStatus } from "../../domain/approval/types";
import { DecisionType, EpicStage } from "../../domain/epic/types";
import {
  AiAssessmentRepositoryPort,
  AiFeedbackRepositoryPort,
  ApprovalRepositoryPort,
  DecisionRepositoryPort,
  EpicRepositoryPort,
  InitiativeRepositoryPort,
  ParticipationRepositoryPort,
} from "../../ports/repositories";

export class InsightsQueryService {
  constructor(
    private readonly epics: EpicRepositoryPort,
    private readonly initiatives: InitiativeRepositoryPort,
    private readonly approvals: ApprovalRepositoryPort,
    private readonly decisions: DecisionRepositoryPort,
    private readonly assessments: AiAssessmentRepositoryPort,
    private readonly feedback: AiFeedbackRepositoryPort,
    private readonly participations: ParticipationRepositoryPort,
  ) {}

  async getOutcomeInsights(): Promise<{
    totals: {
      epics: number;
      initiatives: number;
      launched: number;
      reworked: number;
      rejected: number;
    };
    stageDistribution: Record<EpicStage, number>;
    ai: {
      averageMaturityScore: number;
      assessments: number;
      feedbackItems: number;
    };
    collaboration: {
      participations: number;
      initiativesWithCollaboration: number;
    };
  }> {
    const epics = await this.epics.listEpics();
    const initiatives = await this.initiatives.listInitiatives();
    const participations = await this.participations.listParticipations();

    let launched = 0;
    let reworked = 0;
    let rejected = 0;
    let assessments = 0;
    let scoreSum = 0;
    let feedbackItems = 0;

    const stageDistribution: Record<EpicStage, number> = {
      IDEA: 0,
      STRUCTURE: 0,
      AI_ANALYSIS: 0,
      BUSINESS_CASE: 0,
      GOVERNANCE: 0,
      DECISION: 0,
      INITIATIVE_BOARD: 0,
    };

    for (const epic of epics) {
      stageDistribution[epic.stage] += 1;

      const decision = await this.decisions.getDecisionByEpic(epic.id);
      if (decision?.decision === DecisionType.APPROVED) launched += 1;
      if (decision?.decision === DecisionType.REWORK) reworked += 1;
      if (decision?.decision === DecisionType.REJECTED) rejected += 1;

      const assessment = await this.assessments.getLatestAssessmentByEpic(epic.id);
      if (assessment) {
        assessments += 1;
        scoreSum += assessment.score;
        const feedback = await this.feedback.listFeedbackByAssessment(assessment.id);
        feedbackItems += feedback.length;
      }
    }

    const initiativesWithCollaboration = new Set(participations.map((item) => item.initiativeId)).size;

    return {
      totals: {
        epics: epics.length,
        initiatives: initiatives.length,
        launched,
        reworked,
        rejected,
      },
      stageDistribution,
      ai: {
        averageMaturityScore: assessments > 0 ? Number((scoreSum / assessments).toFixed(2)) : 0,
        assessments,
        feedbackItems,
      },
      collaboration: {
        participations: participations.length,
        initiativesWithCollaboration,
      },
    };
  }

  async getApprovalInsights(): Promise<{
    byDepartment: Record<ApprovalDepartment, { approved: number; rejected: number; pending: number; requestChanges: number }>;
  }> {
    const epics = await this.epics.listEpics();
    const byDepartment: Record<ApprovalDepartment, { approved: number; rejected: number; pending: number; requestChanges: number }> =
      {
        REGULATORY: { approved: 0, rejected: 0, pending: 0, requestChanges: 0 },
        FINANCIAL: { approved: 0, rejected: 0, pending: 0, requestChanges: 0 },
        COMPLIANCE: { approved: 0, rejected: 0, pending: 0, requestChanges: 0 },
        PRODUCT: { approved: 0, rejected: 0, pending: 0, requestChanges: 0 },
      };

    for (const epic of epics) {
      const approvals = await this.approvals.getApprovalsByEpic(epic.id);
      for (const approval of approvals) {
        if (approval.status === ApprovalStatus.APPROVED) byDepartment[approval.department].approved += 1;
        if (approval.status === ApprovalStatus.REJECTED) byDepartment[approval.department].rejected += 1;
        if (approval.status === ApprovalStatus.PENDING) byDepartment[approval.department].pending += 1;
        if (approval.status === ApprovalStatus.REQUEST_CHANGES) byDepartment[approval.department].requestChanges += 1;
      }
    }

    return { byDepartment };
  }
}
