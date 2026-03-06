import { Timestamp, UUID } from "../epic/types";

export type ResourceType = "LLM" | "PUBLIC_API" | "PRIVATE_API" | "WEBHOOK" | "VECTOR_DB" | "OTHER";
export type AuthType = "NONE" | "API_KEY" | "BASIC" | "BEARER_TOKEN" | "OAUTH2" | "MTLS" | "CUSTOM";
export type ResourceStatus = "ACTIVE" | "INACTIVE" | "DEPRECATED";

export interface RegisteredResource {
  id: UUID;
  name: string;
  type: ResourceType;
  baseUrl: string;
  authType: AuthType;
  authConfig?: Record<string, unknown>;
  description?: string;
  status: ResourceStatus;
  createdBy: UUID;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface RegisteredService {
  id: UUID;
  name: string;
  description?: string;
  ownerTeam?: string;
  createdAt: Timestamp;
}

export interface ServiceResourceMapping {
  id: UUID;
  serviceId: UUID;
  resourceId: UUID;
  purpose: string;
  createdBy: UUID;
  createdAt: Timestamp;
}

export type PrismRiskLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type PrismDecision = "ALLOW" | "DENY" | "CHALLENGE" | "REVIEW";
export type AccessResult = "SUCCESS" | "ERROR" | "DENIED";

export interface PrismContext {
  purpose: string;
  dataClassification: string;
  legalBasis?: string;
  riskLevel: PrismRiskLevel;
  decision: PrismDecision;
  policyVersion: string;
  justification?: string;
}

export interface ResourceAccessLog {
  id: UUID;
  resourceId: UUID;
  serviceId: UUID;
  operation: string;
  actorId?: UUID;
  requestId?: string;
  result: AccessResult;
  httpStatusCode?: number;
  errorMessage?: string;
  prism: PrismContext;
  metadata?: Record<string, unknown>;
  accessedAt: Timestamp;
}
