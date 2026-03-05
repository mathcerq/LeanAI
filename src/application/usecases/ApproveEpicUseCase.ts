import { ApproveEpicCommand } from "../commands";
import { ClockPort } from "../../ports/integrations";
import { ApprovalRepositoryPort, EpicRepositoryPort } from "../../ports/repositories";
import { ApprovalStatus } from "../../domain/approval/types";
import { EpicStage } from "../../domain/epic/types";
import { GatePolicyEnforcementService } from "../services/GatePolicyEnforcementService";
import { assert, moveEpicStage } from "./_shared";

export class ApproveEpicUseCase {
  constructor(
    private readonly clock: ClockPort,
    private readonly epics: EpicRepositoryPort,
    private readonly approvals: ApprovalRepositoryPort,
    private readonly gatePolicy?: GatePolicyEnforcementService,
  ) {}

  async execute(cmd: ApproveEpicCommand): Promise<{ allCompleted: boolean }> {
    const epic = await this.epics.getEpicById(cmd.epicId);
    assert(epic, "epic not found", "NOT_FOUND");
    assert(
      epic.stage === EpicStage.BUSINESS_CASE || epic.stage === EpicStage.GOVERNANCE,
      "epic stage must be BUSINESS_CASE or GOVERNANCE",
      "CONFLICT",
    );

    const currentApprovals = await this.approvals.getApprovalsByEpic(cmd.epicId);
    const target = currentApprovals.find((item) => item.department === cmd.department);
    assert(target, "approval request not found for department", "NOT_FOUND");

    await this.approvals.saveApproval({
      ...target,
      status: cmd.status,
      comments: cmd.comments,
      approvedBy: cmd.approvedBy,
      approvedAt: this.clock.nowIso(),
    });

    const updatedApprovals = await this.approvals.getApprovalsByEpic(cmd.epicId);
    const allCompleted = updatedApprovals.every((item) => item.status !== ApprovalStatus.PENDING);

    if (allCompleted) {
      if (this.gatePolicy) {
        await this.gatePolicy.enforceTransition(epic, EpicStage.GOVERNANCE);
      }
      const nextEpic = moveEpicStage(epic, EpicStage.GOVERNANCE, this.clock.nowIso());
      await this.epics.saveEpic(nextEpic);
    }

    return { allCompleted };
  }
}
