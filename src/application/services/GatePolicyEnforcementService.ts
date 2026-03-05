import { ApprovalStatus } from "../../domain/approval/types";
import { DecisionType, Epic, EpicStage } from "../../domain/epic/types";
import {
  AiAssessmentRepositoryPort,
  ApprovalRepositoryPort,
  ArtifactRepositoryPort,
  DecisionRepositoryPort,
  GatePolicyRepositoryPort,
} from "../../ports/repositories";
import { AppError } from "../errors";

export class GatePolicyEnforcementService {
  constructor(
    private readonly policies: GatePolicyRepositoryPort,
    private readonly approvals: ApprovalRepositoryPort,
    private readonly artifacts: ArtifactRepositoryPort,
    private readonly assessments: AiAssessmentRepositoryPort,
    private readonly decisions: DecisionRepositoryPort,
  ) {}

  async enforceTransition(epic: Epic, targetStage: EpicStage): Promise<void> {
    const policy = await this.policies.getPolicyByStage(targetStage);
    if (!policy || !policy.isEnabled) return;

    if (policy.minMaturityScore !== undefined && epic.maturityScore < policy.minMaturityScore) {
      throw new AppError(
        `gate policy violation: maturity score ${epic.maturityScore} below minimum ${policy.minMaturityScore}`,
        { code: "CONFLICT" },
      );
    }

    if (policy.requireAssessment) {
      const assessment = await this.assessments.getLatestAssessmentByEpic(epic.id);
      if (!assessment) {
        throw new AppError("gate policy violation: AI assessment is required", { code: "CONFLICT" });
      }
    }

    if (policy.requireBusinessCaseArtifacts) {
      const artifacts = await this.artifacts.listArtifactsByEpic(epic.id);
      if (artifacts.length === 0) {
        throw new AppError("gate policy violation: business-case artifacts are required", {
          code: "CONFLICT",
        });
      }
    }

    if (policy.requiredApprovalDepartments.length > 0) {
      const approvals = await this.approvals.getApprovalsByEpic(epic.id);
      const notApproved = policy.requiredApprovalDepartments.filter((department) => {
        const match = approvals.find((item) => item.department === department);
        return !match || match.status !== ApprovalStatus.APPROVED;
      });
      if (notApproved.length > 0) {
        throw new AppError(
          `gate policy violation: approvals pending for ${notApproved.join(", ")}`,
          { code: "CONFLICT" },
        );
      }
    }

    if (policy.requireExecutiveDecision && targetStage === EpicStage.INITIATIVE_BOARD) {
      const decision = await this.decisions.getDecisionByEpic(epic.id);
      if (!decision || decision.decision !== DecisionType.APPROVED) {
        throw new AppError("gate policy violation: approved executive decision is required", {
          code: "CONFLICT",
        });
      }
    }
  }
}
