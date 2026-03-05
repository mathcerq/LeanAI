import assert from "node:assert/strict";
import test from "node:test";
import { InMemoryInitiativeRepository } from "../../src/adapters/database/inmemory/InMemoryRepositories";
import { PublishInitiativeUseCase } from "../../src/application/usecases/PublishInitiativeUseCase";
import { ClockPort, EventBusPort, IdGenerator, JiraIntegrationPort } from "../../src/ports/integrations";

class FixedClock implements ClockPort {
  nowIso(): string {
    return "2026-03-05T12:00:00.000Z";
  }
}

class FixedId implements IdGenerator {
  next(): string {
    return "00000000-0000-0000-0000-000000000001";
  }
}

class CollectingEventBus implements EventBusPort {
  public readonly events: Array<{ name: string }> = [];

  async publishEvent<TPayload>(event: { name: string; occurredAt: string; payload: TPayload }): Promise<void> {
    this.events.push({ name: event.name });
  }
}

class SpyJiraAdapter implements JiraIntegrationPort {
  public epicCalls = 0;
  public storyCalls = 0;

  async createEpic(_input: { epicId: string; title: string; description?: string }): Promise<{ externalId: string }> {
    this.epicCalls += 1;
    return { externalId: "JIRA-123" };
  }

  async createStories(_input: {
    epicId: string;
    initiativeId?: string;
    parentExternalId?: string;
  }): Promise<{ storyIds: string[] }> {
    this.storyCalls += 1;
    return { storyIds: ["JIRA-124", "JIRA-125"] };
  }
}

test("PublishInitiativeUseCase persists initiative and syncs Jira", async () => {
  const initiatives = new InMemoryInitiativeRepository();
  const events = new CollectingEventBus();
  const jira = new SpyJiraAdapter();
  const useCase = new PublishInitiativeUseCase(new FixedId(), new FixedClock(), initiatives, events, jira);

  const result = await useCase.execute({
    epicId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    name: "AI Revenue Growth",
    description: "initiative description",
  });

  assert.equal(result.id, "00000000-0000-0000-0000-000000000001");
  assert.equal(jira.epicCalls, 1);
  assert.equal(jira.storyCalls, 1);

  const saved = await initiatives.listInitiatives();
  assert.equal(saved.length, 1);
  assert.equal(saved[0]?.name, "AI Revenue Growth");
  assert.equal(events.events.some((event) => event.name === "InitiativePublished"), true);
  assert.equal(events.events.some((event) => event.name === "InitiativeJiraSynced"), true);
});

