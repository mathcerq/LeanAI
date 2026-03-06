import { apiFetch } from "@/lib/api/client";

export interface RegisteredResource {
  id: string;
  name: string;
  type: "LLM" | "PUBLIC_API" | "PRIVATE_API" | "WEBHOOK" | "VECTOR_DB" | "OTHER";
  baseUrl: string;
  authType: "NONE" | "API_KEY" | "BASIC" | "BEARER_TOKEN" | "OAUTH2" | "MTLS" | "CUSTOM";
  description?: string;
  status: "ACTIVE" | "INACTIVE" | "DEPRECATED";
  createdAt: string;
}

export interface RegisteredService {
  id: string;
  name: string;
  description?: string;
  ownerTeam?: string;
  createdAt: string;
}

export interface GatePolicy {
  id: string;
  stage: "IDEA" | "STRUCTURE" | "AI_ANALYSIS" | "BUSINESS_CASE" | "GOVERNANCE" | "DECISION" | "INITIATIVE_BOARD";
  isEnabled: boolean;
  minMaturityScore?: number;
  requiredApprovalDepartments: string[];
  requireAssessment: boolean;
  requireBusinessCaseArtifacts: boolean;
  requireExecutiveDecision: boolean;
}

export interface Initiative {
  id: string;
  epicId: string;
  name: string;
  description?: string;
  status: "PLANNED" | "ACTIVE" | "ON_HOLD" | "COMPLETED" | "CANCELLED";
  createdAt: string;
}

export interface OutcomeInsights {
  totals: {
    epics: number;
    initiatives: number;
    launched: number;
    reworked: number;
    rejected: number;
  };
  stageDistribution: Record<string, number>;
}

export interface HealthStatus {
  status: string;
  time: string;
  message?: string;
}

export interface RegisterResourcePayload {
  name: string;
  type: RegisteredResource["type"];
  base_url: string;
  auth_type: RegisteredResource["authType"];
  description?: string;
}

export interface RegisterServicePayload {
  name: string;
  description?: string;
  owner_team?: string;
}

export interface ConfigureGatePolicyPayload {
  stage: GatePolicy["stage"];
  is_enabled: boolean;
  min_maturity_score?: number;
  required_approval_departments?: Array<"REGULATORY" | "FINANCIAL" | "COMPLIANCE" | "PRODUCT">;
  require_assessment?: boolean;
  require_business_case_artifacts?: boolean;
  require_executive_decision?: boolean;
}

export const leanAiApi = {
  listResources: () => apiFetch<RegisteredResource[]>("/api/v1/resource-registry/resources"),
  createResource: (payload: RegisterResourcePayload) =>
    apiFetch<RegisteredResource>("/api/v1/resource-registry/resources", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listServices: () => apiFetch<RegisteredService[]>("/api/v1/resource-registry/services"),
  createService: (payload: RegisterServicePayload) =>
    apiFetch<RegisteredService>("/api/v1/resource-registry/services", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listGatePolicies: () => apiFetch<GatePolicy[]>("/api/v1/governance/gate-policies"),
  configureGatePolicy: (payload: ConfigureGatePolicyPayload) =>
    apiFetch<GatePolicy>("/api/v1/governance/gate-policies", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listInitiatives: () => apiFetch<Initiative[]>("/api/v1/initiative-board"),
  getOutcomeInsights: () => apiFetch<OutcomeInsights>("/api/v1/insights/outcomes"),

  healthLive: () => apiFetch<HealthStatus>("/health/live"),
  healthReady: () => apiFetch<HealthStatus>("/health/ready"),
};
