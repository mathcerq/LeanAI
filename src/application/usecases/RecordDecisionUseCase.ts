import { RecordDecisionCommand } from "../commands";
import { ClockPort, IdGenerator } from "../../ports/integrations";
import { DecisionRepositoryPort, EpicRepositoryPort } from "../../ports/repositories";
import { Decision, DecisionType, EpicStage } from "../../domain/epic/types";
import { GatePolicyEnforcementService } from "../services/GatePolicyEnforcementService";
import { assert, moveEpicStage } from "./_shared";
import { PublishInitiativeUseCase } from "./PublishInitiativeUseCase";

export class RecordDecisionUseCase {
  constructor(
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
    private readonly epics: EpicRepositoryPort,
    private readonly decisions: DecisionRepositoryPort,
    private readonly publishInitiative: PublishInitiativeUseCase,
    private readonly gatePolicy?: GatePolicyEnforcementService,
  ) {}

  async execute(cmd: RecordDecisionCommand): Promise<Decision> {
    const epic = await this.epics.getEpicById(cmd.epicId);
    assert(epic, "epic not found", "NOT_FOUND");
    assert(
      epic.stage === EpicStage.GOVERNANCE || epic.stage === EpicStage.DECISION,
      "epic stage must be GOVERNANCE or DECISION for executive decision",
      "CONFLICT",
    );
    if (this.gatePolicy) {
      await this.gatePolicy.enforceTransition(epic, EpicStage.DECISION);
    }

    const decision: Decision = {
      id: this.ids.next(),
      epicId: cmd.epicId,
      decision: cmd.decision,
      comments: cmd.comments,
      decidedBy: cmd.decidedBy,
      decidedAt: this.clock.nowIso(),
    };

    await this.decisions.saveDecision(decision);

    const nextStage = cmd.decision === DecisionType.APPROVED ? EpicStage.INITIATIVE_BOARD : EpicStage.DECISION;
    if (cmd.decision === DecisionType.APPROVED && this.gatePolicy) {
      await this.gatePolicy.enforceTransition(epic, EpicStage.INITIATIVE_BOARD);
    }
    const nextEpic = moveEpicStage(epic, nextStage, this.clock.nowIso());
    await this.epics.saveEpic(nextEpic);

    if (cmd.decision === DecisionType.APPROVED) {
      await this.publishInitiative.execute({
        epicId: epic.id,
        name: epic.title,
        description: epic.description,
      });
    }

    return decision;
  }
}
