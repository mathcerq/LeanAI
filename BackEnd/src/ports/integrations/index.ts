import { AiFinding } from "../../domain/ai/types";
import { Epic, UUID } from "../../domain/epic/types";

export interface IdGenerator {
  next(): UUID;
}

export interface ClockPort {
  nowIso(): string;
}

export interface EventBusPort {
  publishEvent<TPayload>(event: {
    name: string;
    occurredAt: string;
    payload: TPayload;
  }): Promise<void>;
}

export interface AiAssessmentPort {
  runAssessment(epic: Epic): Promise<{
    score: number;
    summary: string;
    recommendations?: string[];
    findings?: Pick<AiFinding, "domain" | "finding" | "severity">[];
  }>;
}

export interface VectorKnowledgePort {
  upsertKnowledgeItem(input: {
    id: UUID;
    title: string;
    content: string;
    source?: string;
  }): Promise<void>;
}

export interface JiraIntegrationPort {
  createEpic(input: {
    epicId: UUID;
    title: string;
    description?: string;
  }): Promise<{ externalId: string }>;
  createStories(input: {
    epicId: UUID;
    initiativeId?: UUID;
    parentExternalId?: string;
  }): Promise<{ storyIds: string[] }>;
}
