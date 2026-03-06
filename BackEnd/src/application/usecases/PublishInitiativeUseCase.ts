import { PublishInitiativeCommand } from "../commands";
import { ClockPort, EventBusPort, IdGenerator, JiraIntegrationPort } from "../../ports/integrations";
import { InitiativeRepositoryPort } from "../../ports/repositories";
import { Initiative } from "../../domain/initiative/types";
import { nowIso } from "../../domain/events";

export class PublishInitiativeUseCase {
  constructor(
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
    private readonly initiatives: InitiativeRepositoryPort,
    private readonly events: EventBusPort,
    private readonly jira?: JiraIntegrationPort,
  ) {}

  async execute(cmd: PublishInitiativeCommand): Promise<Initiative> {
    const initiative: Initiative = {
      id: this.ids.next(),
      epicId: cmd.epicId,
      name: cmd.name,
      description: cmd.description,
      status: "PLANNED",
      createdAt: this.clock.nowIso(),
    };

    await this.initiatives.saveInitiative(initiative);
    await this.events.publishEvent({
      name: "InitiativePublished",
      occurredAt: nowIso(),
      payload: { initiative },
    });

    if (this.jira) {
      try {
        const jiraEpic = await this.jira.createEpic({
          epicId: cmd.epicId,
          title: initiative.name,
          description: initiative.description,
        });
        const stories = await this.jira.createStories({
          epicId: cmd.epicId,
          initiativeId: initiative.id,
          parentExternalId: jiraEpic.externalId,
        });
        await this.events.publishEvent({
          name: "InitiativeJiraSynced",
          occurredAt: nowIso(),
          payload: {
            initiativeId: initiative.id,
            epicId: cmd.epicId,
            externalEpicId: jiraEpic.externalId,
            storyIds: stories.storyIds,
          },
        });
      } catch (error) {
        await this.events.publishEvent({
          name: "InitiativeJiraSyncFailed",
          occurredAt: nowIso(),
          payload: {
            initiativeId: initiative.id,
            epicId: cmd.epicId,
            error: error instanceof Error ? error.message : "unknown",
          },
        });
      }
    }

    return initiative;
  }
}
