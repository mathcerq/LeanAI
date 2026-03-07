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

// --- Config CRUD types ---

export interface TaxonomyItem {
  id: string;
  type: string;
  name: string;
  description: string;
  parent_id: string | null;
  created_at: string;
}

export interface SkillRow {
  id: string;
  name: string;
  type: string;
  description: string;
  input_schema: unknown;
  output_schema: unknown;
  policies: unknown;
  created_at: string;
}

export interface SkillTypeRow {
  id: string;
  name: string;
  description: string;
  skill_count: number;
  created_at: string;
}

export interface CapabilityRow {
  id: string;
  name: string;
  description: string;
  input_schema: unknown;
  output_schema: unknown;
  created_at: string;
}

export interface WorkflowTransitionRow {
  id: string;
  from_stage: string;
  to_stage: string;
  condition: string;
  auto: boolean;
  created_at: string;
}

export interface WorkflowStageArtifactRow {
  id: string;
  stage: string;
  artifact_type: string;
  required: boolean;
  description: string;
  created_at: string;
}

export interface ComplianceRuleRow {
  id: string;
  name: string;
  description: string;
  severity: string;
  enabled: boolean;
  created_at: string;
}

export interface KnowledgeDocumentRow {
  id: string;
  title: string;
  status: string;
  file_size: number;
  source: string;
  created_at: string;
}

export interface CollaborationMapRow {
  initiative_id: string;
  initiative_name: string;
  status: string;
  team_id: string | null;
  team_name: string | null;
  department: string | null;
  stage: string | null;
  joined_at: string | null;
}

export interface SystemLogRow {
  id: string;
  service_id: string;
  resource_id: string;
  operation: string;
  result: string;
  http_status_code: number | null;
  error_message: string | null;
  accessed_at: string;
}

export interface SystemMetrics {
  totals: {
    epics: number;
    initiatives: number;
    users: number;
    accessLogs: number;
    knowledgeItems: number;
    skills: number;
    taxonomyItems: number;
  };
  epicsByStage: { stage: string; count: number }[];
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

  // --- Config CRUD ---

  listTaxonomy: (type: string) => apiFetch<TaxonomyItem[]>(`/api/v1/config/taxonomy/${type}`),
  createTaxonomy: (type: string, payload: { name: string; description?: string; parent_id?: string }) =>
    apiFetch<TaxonomyItem>(`/api/v1/config/taxonomy/${type}`, { method: "POST", body: JSON.stringify(payload) }),
  deleteTaxonomy: (type: string, id: string) =>
    apiFetch<{ message: string }>(`/api/v1/config/taxonomy/${type}/${id}`, { method: "DELETE" }),

  listSkills: () => apiFetch<SkillRow[]>("/api/v1/config/skills"),
  createSkill: (payload: { name: string; type?: string; description?: string; input_schema?: unknown; output_schema?: unknown; policies?: unknown }) =>
    apiFetch<SkillRow>("/api/v1/config/skills", { method: "POST", body: JSON.stringify(payload) }),
  deleteSkill: (id: string) => apiFetch<{ message: string }>(`/api/v1/config/skills/${id}`, { method: "DELETE" }),

  listSkillTypes: () => apiFetch<SkillTypeRow[]>("/api/v1/config/skill-types"),
  createSkillType: (payload: { name: string; description?: string }) =>
    apiFetch<SkillTypeRow>("/api/v1/config/skill-types", { method: "POST", body: JSON.stringify(payload) }),

  listCapabilities: () => apiFetch<CapabilityRow[]>("/api/v1/config/capabilities"),
  createCapability: (payload: { name: string; description?: string; input_schema?: unknown; output_schema?: unknown }) =>
    apiFetch<CapabilityRow>("/api/v1/config/capabilities", { method: "POST", body: JSON.stringify(payload) }),

  listWorkflowTransitions: () => apiFetch<WorkflowTransitionRow[]>("/api/v1/config/workflow-transitions"),
  createWorkflowTransition: (payload: { from_stage: string; to_stage: string; condition?: string; auto?: boolean }) =>
    apiFetch<WorkflowTransitionRow>("/api/v1/config/workflow-transitions", { method: "POST", body: JSON.stringify(payload) }),

  listWorkflowStageArtifacts: () => apiFetch<WorkflowStageArtifactRow[]>("/api/v1/config/workflow-stage-artifacts"),
  createWorkflowStageArtifact: (payload: { stage: string; artifact_type: string; required?: boolean; description?: string }) =>
    apiFetch<WorkflowStageArtifactRow>("/api/v1/config/workflow-stage-artifacts", { method: "POST", body: JSON.stringify(payload) }),

  listComplianceRules: () => apiFetch<ComplianceRuleRow[]>("/api/v1/config/compliance-rules"),
  createComplianceRule: (payload: { name: string; description?: string; severity?: string; enabled?: boolean }) =>
    apiFetch<ComplianceRuleRow>("/api/v1/config/compliance-rules", { method: "POST", body: JSON.stringify(payload) }),
  toggleComplianceRule: (id: string, enabled: boolean) =>
    apiFetch<{ message: string }>(`/api/v1/config/compliance-rules/${id}/toggle`, { method: "PATCH", body: JSON.stringify({ enabled }) }),

  listKnowledgeDocuments: () => apiFetch<KnowledgeDocumentRow[]>("/api/v1/config/knowledge-documents"),
  createKnowledgeDocument: (payload: { title: string; source?: string; file_size?: number }) =>
    apiFetch<KnowledgeDocumentRow>("/api/v1/config/knowledge-documents", { method: "POST", body: JSON.stringify(payload) }),

  getCollaborationMap: () => apiFetch<CollaborationMapRow[]>("/api/v1/config/collaboration-map"),
  getSystemLogs: () => apiFetch<SystemLogRow[]>("/api/v1/config/system-logs"),
  getSystemMetrics: () => apiFetch<SystemMetrics>("/api/v1/config/system-metrics"),
};
