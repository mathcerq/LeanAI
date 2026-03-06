import { SubmitEpicCommand } from "../commands";
import { ClockPort, EventBusPort, IdGenerator } from "../../ports/integrations";
import { EpicRepositoryPort } from "../../ports/repositories";
import { Epic, EpicStage } from "../../domain/epic/types";
import { nowIso } from "../../domain/events";
import { assert } from "./_shared";

export class SubmitEpicUseCase {
  constructor(
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
    private readonly epics: EpicRepositoryPort,
    private readonly events: EventBusPort,
  ) {}

  async execute(cmd: SubmitEpicCommand): Promise<Epic> {
    assert(cmd.title?.trim(), "title is required");
    assert(cmd.description?.trim(), "description is required");

    const createdAt = this.clock.nowIso();
    const epic: Epic = {
      id: this.ids.next(),
      title: cmd.title,
      description: cmd.description,
      marketOpportunity: cmd.marketOpportunity,
      customerProblem: cmd.customerProblem,
      strategyAlignment: cmd.strategyAlignment,
      stage: EpicStage.IDEA,
      maturityScore: 0,
      createdBy: cmd.createdBy,
      createdAt,
      updatedAt: createdAt,
    };

    await this.epics.saveEpic(epic);
    await this.events.publishEvent({ name: "EpicCreated", occurredAt: nowIso(), payload: { epic } });
    return epic;
  }
}
