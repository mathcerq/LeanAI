import { EventBusPort } from "../../ports/integrations";

export interface PublishedEvent<TPayload = unknown> {
  name: string;
  occurredAt: string;
  payload: TPayload;
}

export class InMemoryEventBusAdapter implements EventBusPort {
  private readonly events: PublishedEvent[] = [];

  async publishEvent<TPayload>(event: PublishedEvent<TPayload>): Promise<void> {
    this.events.push(JSON.parse(JSON.stringify(event)) as PublishedEvent);
  }

  listPublishedEvents(): PublishedEvent[] {
    return this.events.map((event) => JSON.parse(JSON.stringify(event)) as PublishedEvent);
  }
}
