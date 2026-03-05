import { RequestApprovalCommand } from "../commands";
import { IdGenerator } from "../../ports/integrations";
import { ApprovalRepositoryPort } from "../../ports/repositories";
import { Approval, ApprovalStatus } from "../../domain/approval/types";

export class RequestApprovalUseCase {
  constructor(
    private readonly ids: IdGenerator,
    private readonly approvals: ApprovalRepositoryPort,
  ) {}

  async execute(cmd: RequestApprovalCommand): Promise<Approval> {
    const approval: Approval = {
      id: this.ids.next(),
      epicId: cmd.epicId,
      department: cmd.department,
      status: ApprovalStatus.PENDING,
      approvedAt: undefined,
      approvedBy: undefined,
    };

    await this.approvals.saveApproval(approval);
    return approval;
  }
}
