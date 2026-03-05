import { StructureEpicCommand } from "../commands";
import { ClockPort } from "../../ports/integrations";
import { EpicRepositoryPort } from "../../ports/repositories";
import { Epic, EpicStage } from "../../domain/epic/types";
import { assert } from "./_shared";

export class StructureEpicUseCase {
  constructor(
    private readonly clock: ClockPort,
    private readonly epics: EpicRepositoryPort,
  ) {}

  async execute(cmd: StructureEpicCommand): Promise<Epic> {
    const epic = await this.epics.getEpicById(cmd.epicId);
    assert(epic, "epic not found", "NOT_FOUND");
    assert(
      epic.stage === EpicStage.IDEA || epic.stage === EpicStage.STRUCTURE,
      "epic stage must be IDEA or STRUCTURE",
      "CONFLICT",
    );
    assert(
      cmd.marketOpportunity?.trim() || cmd.customerProblem?.trim() || cmd.strategyAlignment?.trim(),
      "at least one structure field is required",
    );

    const updated: Epic = {
      ...epic,
      marketOpportunity: cmd.marketOpportunity ?? epic.marketOpportunity,
      customerProblem: cmd.customerProblem ?? epic.customerProblem,
      strategyAlignment: cmd.strategyAlignment ?? epic.strategyAlignment,
      stage: EpicStage.STRUCTURE,
      updatedAt: this.clock.nowIso(),
    };

    await this.epics.saveEpic(updated);
    return updated;
  }
}
