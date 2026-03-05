import { JiraIntegrationPort } from "../../ports/integrations";
import { UUID } from "../../domain/epic/types";

export class MockJiraIntegrationAdapter implements JiraIntegrationPort {
  async createEpic(input: { epicId: UUID; title: string; description?: string }): Promise<{ externalId: string }> {
    return { externalId: `JIRA-EPIC-${input.epicId.slice(0, 8)}` };
  }

  async createStories(input: {
    epicId: UUID;
    initiativeId?: UUID;
    parentExternalId?: string;
  }): Promise<{ storyIds: string[] }> {
    const suffix = input.initiativeId ? input.initiativeId.slice(0, 4) : input.epicId.slice(0, 4);
    return { storyIds: [`JIRA-STORY-${suffix}-1`, `JIRA-STORY-${suffix}-2`] };
  }
}
