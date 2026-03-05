import { CreateKnowledgeItemCommand } from "../commands";
import { ClockPort, EventBusPort, IdGenerator, VectorKnowledgePort } from "../../ports/integrations";
import { KnowledgeItemRepositoryPort } from "../../ports/repositories";
import { KnowledgeItem } from "../../domain/ai_learning/types";
import { assert } from "./_shared";
import { nowIso } from "../../domain/events";

export class CreateKnowledgeItemUseCase {
  constructor(
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
    private readonly knowledge: KnowledgeItemRepositoryPort,
    private readonly events: EventBusPort,
    private readonly vector?: VectorKnowledgePort,
  ) {}

  async execute(cmd: CreateKnowledgeItemCommand): Promise<KnowledgeItem> {
    assert(cmd.title?.trim(), "title is required");
    assert(cmd.content?.trim(), "content is required");

    const item: KnowledgeItem = {
      id: this.ids.next(),
      title: cmd.title,
      content: cmd.content,
      source: cmd.source,
      createdAt: this.clock.nowIso(),
    };

    await this.knowledge.saveKnowledgeItem(item);
    if (this.vector) {
      await this.vector.upsertKnowledgeItem({
        id: item.id,
        title: item.title,
        content: item.content,
        source: item.source,
      });
    }
    await this.events.publishEvent({
      name: "KnowledgeItemCreated",
      occurredAt: nowIso(),
      payload: { item },
    });
    return item;
  }
}
