import { OpenAiAssessmentAdapter } from "../../adapters/ai/OpenAiAssessmentAdapter";
import { MockAiAssessmentAdapter } from "../../adapters/ai/MockAiAssessmentAdapter";
import { InMemoryEventBusAdapter } from "../../adapters/eventbus/InMemoryEventBusAdapter";
import { WebhookEventBusAdapter } from "../../adapters/eventbus/WebhookEventBusAdapter";
import { JiraHttpIntegrationAdapter } from "../../adapters/jira/JiraHttpIntegrationAdapter";
import { MockJiraIntegrationAdapter } from "../../adapters/jira/MockJiraIntegrationAdapter";
import { HttpVectorKnowledgeAdapter } from "../../adapters/vector/HttpVectorKnowledgeAdapter";
import { InMemoryVectorKnowledgeAdapter } from "../../adapters/vector/InMemoryVectorKnowledgeAdapter";
import { AiAssessmentPort, EventBusPort, JiraIntegrationPort, VectorKnowledgePort } from "../../ports/integrations";

export interface SystemIntegrations {
  ai: AiAssessmentPort;
  events: EventBusPort;
  jira: JiraIntegrationPort;
  vector: VectorKnowledgePort;
}

const bool = (value: string | undefined): boolean => value === "true";

export const createSystemIntegrations = (): SystemIntegrations => {
  const ai: AiAssessmentPort =
    bool(process.env.LLM_ENABLED) && process.env.OPENAI_API_KEY
      ? new OpenAiAssessmentAdapter({
          apiKey: process.env.OPENAI_API_KEY,
          model: process.env.OPENAI_MODEL,
          baseUrl: process.env.OPENAI_BASE_URL,
        })
      : new MockAiAssessmentAdapter();

  const events: EventBusPort =
    bool(process.env.EVENTBUS_WEBHOOK_ENABLED) && process.env.EVENTBUS_WEBHOOK_URL
      ? new WebhookEventBusAdapter({
          endpoint: process.env.EVENTBUS_WEBHOOK_URL,
          authToken: process.env.EVENTBUS_WEBHOOK_TOKEN,
        })
      : new InMemoryEventBusAdapter();

  const jira: JiraIntegrationPort =
    bool(process.env.JIRA_ENABLED) &&
    process.env.JIRA_BASE_URL &&
    process.env.JIRA_PROJECT_KEY &&
    process.env.JIRA_EMAIL &&
    process.env.JIRA_API_TOKEN
      ? new JiraHttpIntegrationAdapter({
          baseUrl: process.env.JIRA_BASE_URL,
          projectKey: process.env.JIRA_PROJECT_KEY,
          email: process.env.JIRA_EMAIL,
          apiToken: process.env.JIRA_API_TOKEN,
        })
      : new MockJiraIntegrationAdapter();

  const vector: VectorKnowledgePort =
    bool(process.env.VECTOR_ENABLED) && process.env.VECTOR_UPSERT_URL
      ? new HttpVectorKnowledgeAdapter({
          endpoint: process.env.VECTOR_UPSERT_URL,
          apiKey: process.env.VECTOR_API_KEY,
        })
      : new InMemoryVectorKnowledgeAdapter();

  return { ai, events, jira, vector };
};
