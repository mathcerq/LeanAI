import { ConfigureGatePolicyCommand } from "../commands";
import { ClockPort, EventBusPort, IdGenerator } from "../../ports/integrations";
import { GatePolicyRepositoryPort } from "../../ports/repositories";
import { EpicStage } from "../../domain/epic/types";
import { GatePolicy } from "../../domain/governance/types";
import { assert } from "./_shared";
import { nowIso } from "../../domain/events";

export class ConfigureGatePolicyUseCase {
  constructor(
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
    private readonly policies: GatePolicyRepositoryPort,
    private readonly events: EventBusPort,
  ) {}

  async execute(cmd: ConfigureGatePolicyCommand): Promise<GatePolicy> {
    if (cmd.minMaturityScore !== undefined) {
      assert(cmd.minMaturityScore >= 0 && cmd.minMaturityScore <= 100, "minMaturityScore must be between 0 and 100");
    }
    if (cmd.requireExecutiveDecision) {
      assert(
        cmd.stage === EpicStage.INITIATIVE_BOARD,
        "requireExecutiveDecision can only be enabled for INITIATIVE_BOARD",
      );
    }

    const existing = await this.policies.getPolicyByStage(cmd.stage);
    const now = this.clock.nowIso();

    const policy: GatePolicy = {
      id: existing?.id ?? this.ids.next(),
      stage: cmd.stage,
      isEnabled: cmd.isEnabled,
      minMaturityScore: cmd.minMaturityScore,
      requiredApprovalDepartments: cmd.requiredApprovalDepartments ?? [],
      requireAssessment: cmd.requireAssessment ?? false,
      requireBusinessCaseArtifacts: cmd.requireBusinessCaseArtifacts ?? false,
      requireExecutiveDecision: cmd.requireExecutiveDecision ?? false,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    await this.policies.savePolicy(policy);
    await this.events.publishEvent({
      name: "GatePolicyUpdated",
      occurredAt: nowIso(),
      payload: { policy },
    });
    return policy;
  }
}
