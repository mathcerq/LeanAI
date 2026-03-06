import { AiAssessment } from "./ai/types";
import { AiFeedback, KnowledgeItem } from "./ai_learning/types";
import { Epic } from "./epic/types";
import { GatePolicy } from "./governance/types";
import { Initiative, Participation } from "./initiative/types";

export interface DomainEvent<TPayload> {
  name: string;
  occurredAt: string;
  payload: TPayload;
}

export type EpicCreatedEvent = DomainEvent<{ epic: Epic }>;
export type AiAssessmentCompletedEvent = DomainEvent<{ assessment: AiAssessment }>;
export type InitiativePublishedEvent = DomainEvent<{ initiative: Initiative }>;
export type TeamJoinedInitiativeEvent = DomainEvent<{ participation: Participation }>;
export type AiFeedbackRecordedEvent = DomainEvent<{ feedback: AiFeedback }>;
export type KnowledgeItemCreatedEvent = DomainEvent<{ item: KnowledgeItem }>;
export type GatePolicyUpdatedEvent = DomainEvent<{ policy: GatePolicy }>;

export const nowIso = (): string => new Date().toISOString();
