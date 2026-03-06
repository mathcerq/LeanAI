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

export interface ServiceResourceMapping {
  id: string;
  serviceId: string;
  resourceId: string;
  purpose: string;
  createdBy?: string;
  createdAt: string;
}

export interface PrismContext {
  purpose: string;
  data_classification: string;
  legal_basis?: string;
  risk_level: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  decision: "ALLOW" | "DENY" | "CHALLENGE" | "REVIEW";
  policy_version: string;
  justification?: string;
}

export interface ResourceAccessLog {
  id: string;
  serviceId: string;
  resourceId: string;
  operation: string;
  actorId?: string;
  requestId?: string;
  result: "SUCCESS" | "ERROR" | "DENIED";
  httpStatusCode?: number;
  errorMessage?: string;
  prism: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  accessedAt: string;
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

export interface Team {
  id: string;
  name: string;
  department: string;
}

export interface KnowledgeItem {
  id: string;
  title: string;
  content: string;
  source?: string;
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

export interface LinkServiceResourcePayload {
  service_id: string;
  resource_id: string;
  purpose: string;
}

export interface RecordResourceAccessPayload {
  service_id: string;
  resource_id: string;
  operation: string;
  actor_id?: string;
  request_id?: string;
  result: "SUCCESS" | "ERROR" | "DENIED";
  http_status_code?: number;
  error_message?: string;
  prism: PrismContext;
  metadata?: Record<string, unknown>;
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

export interface RegisterTeamPayload {
  name: string;
  department: string;
}

export interface CreateKnowledgeItemPayload {
  title: string;
  content: string;
  source?: string;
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
  linkServiceResource: (payload: LinkServiceResourcePayload) =>
    apiFetch<ServiceResourceMapping>("/api/v1/resource-registry/mappings", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  listServiceResources: (serviceId: string) =>
    apiFetch<ServiceResourceMapping[]>(`/api/v1/resource-registry/services/${serviceId}/resources`),
  recordResourceAccess: (payload: RecordResourceAccessPayload) =>
    apiFetch<ResourceAccessLog>("/api/v1/resource-registry/access-logs", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  listResourceAccessLogs: (params?: { service_id?: string; resource_id?: string }) => {
    const query = new URLSearchParams();
    if (params?.service_id) query.set("service_id", params.service_id);
    if (params?.resource_id) query.set("resource_id", params.resource_id);
    const suffix = query.toString() ? `?${query.toString()}` : "";
    return apiFetch<ResourceAccessLog[]>(`/api/v1/resource-registry/access-logs${suffix}`);
  },

  listGatePolicies: () => apiFetch<GatePolicy[]>("/api/v1/governance/gate-policies"),
  configureGatePolicy: (payload: ConfigureGatePolicyPayload) =>
    apiFetch<GatePolicy>("/api/v1/governance/gate-policies", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listInitiatives: () => apiFetch<Initiative[]>("/api/v1/initiative-board"),
  listTeams: () => apiFetch<Team[]>("/api/v1/teams"),
  createTeam: (payload: RegisterTeamPayload) =>
    apiFetch<Team>("/api/v1/teams", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  listKnowledgeItems: () => apiFetch<KnowledgeItem[]>("/api/v1/knowledge-items"),
  createKnowledgeItem: (payload: CreateKnowledgeItemPayload) =>
    apiFetch<KnowledgeItem>("/api/v1/knowledge-items", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getOutcomeInsights: () => apiFetch<OutcomeInsights>("/api/v1/insights/outcomes"),

  healthLive: () => apiFetch<HealthStatus>("/health/live"),
  healthReady: () => apiFetch<HealthStatus>("/health/ready"),
};
