import { apiFetch } from "@/lib/api/client";

export type ResourceType = "LLM" | "PUBLIC_API" | "PRIVATE_API" | "WEBHOOK" | "VECTOR_DB" | "OTHER";
export type AuthType = "NONE" | "API_KEY" | "BASIC" | "BEARER_TOKEN" | "OAUTH2" | "MTLS" | "CUSTOM";
export type ResourceKind = "API HTTP (Outbound)" | "API HTTP (Inbound)" | "Database" | "Message Queue" | "Storage" | "Other";

export interface RegisteredResource {
  id: string;
  name: string;
  type: ResourceType;
  baseUrl: string;
  authType: AuthType;
  authConfig?: Record<string, unknown>;
  description?: string;
  status: "ACTIVE" | "INACTIVE" | "DEPRECATED";
  kind?: string;
  subtype?: string;
  httpMethod?: string;
  llmProvider?: string;
  llmModel?: string;
  connectionConfig?: Record<string, unknown>;
  configuration?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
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

export type EpicStage = "IDEA" | "STRUCTURE" | "AI_ANALYSIS" | "BUSINESS_CASE" | "GOVERNANCE" | "DECISION" | "INITIATIVE_BOARD";

export interface Epic {
  id: string;
  title: string;
  description: string;
  marketOpportunity?: string;
  customerProblem?: string;
  strategyAlignment?: string;
  stage: EpicStage;
  maturityScore: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface Approval {
  id: string;
  epicId: string;
  department: "REGULATORY" | "FINANCIAL" | "COMPLIANCE" | "PRODUCT";
  status: "PENDING" | "APPROVED" | "REJECTED";
  comments?: string;
  decidedBy?: string;
  decidedAt?: string;
  createdAt: string;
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
  tags?: string[];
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
  type: ResourceType;
  base_url: string;
  auth_type: AuthType;
  description?: string;
  kind?: string;
  subtype?: string;
  http_method?: string;
  llm_provider?: string;
  llm_model?: string;
  auth_config?: Record<string, unknown>;
  connection_config?: Record<string, unknown>;
  configuration?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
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
  tags?: string[];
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

export interface JourneyStageRow {
  id: string;
  name: string;
  display_name: string;
  description: string;
  stage_order: number;
  is_enabled: boolean;
  color: string;
  icon: string;
  kb_query: string;
  created_at: string;
  updated_at: string;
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
  template: string;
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
  content_text?: string;
  index_id?: string;
  chunk_count: number;
  error_message?: string;
  created_at: string;
}

export interface KnowledgeIndex {
  id: string;
  name: string;
  description: string;
  embedding_model: string;
  chunk_size: number;
  chunk_overlap: number;
  status: string;
  doc_count: number;
  chunk_count: number;
  created_at: string;
}

export interface SearchResult {
  chunk_id: string;
  document_id: string;
  document_title: string;
  chunk_text: string;
  chunk_order: number;
  score: number;
}

export interface IndexingStats {
  totalIndices: number;
  totalDocuments: number;
  indexedDocuments: number;
  pendingDocuments: number;
  totalChunks: number;
  errorDocuments: number;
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

export interface GroupRow {
  id: string;
  name: string;
  description: string;
  member_count: number;
  created_at: string;
}

export interface GroupMember {
  id: string;
  name: string;
  email: string;
  status: string;
}

export interface SessionRow {
  id: string;
  user_id: string;
  user_name: string;
  user_email: string;
  ip_address: string;
  user_agent: string;
  status: "ACTIVE" | "REVOKED" | "EXPIRED";
  created_at: string;
  last_activity: string;
  expires_at: string;
  revoked_at: string | null;
}

export interface ApiKeyRow {
  id: string;
  name: string;
  key_prefix: string;
  role_name: string | null;
  status: string;
  expires_at: string | null;
  created_at: string;
}

export interface ApiKeyCreated extends ApiKeyRow {
  key: string;
}

export interface ServiceHealthItem {
  name: string;
  status: "UP" | "DOWN" | "DEGRADED";
  latencyMs: number;
  details: Record<string, unknown>;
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

export interface TokenUsageSummary {
  period_days: number;
  totals: {
    total_calls: number;
    total_prompt: number;
    total_completion: number;
    total_tokens: number;
    total_cost: number;
  };
  by_feature: Array<{ feature: string; calls: number; prompt_tokens: number; completion_tokens: number; total_tokens: number; cost_usd: number }>;
  by_model: Array<{ model: string; calls: number; prompt_tokens: number; completion_tokens: number; total_tokens: number; cost_usd: number }>;
  by_day: Array<{ date: string; calls: number; total_tokens: number; cost_usd: number }>;
}

export interface TokenUsageLog {
  id: string;
  feature: string;
  model: string;
  provider: string;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  cost_usd: number;
  epic_id: string | null;
  document_id: string | null;
  created_at: string;
}

export interface LlmPricingRow {
  id: string;
  model_name: string;
  provider: string;
  input_cost_per_1k: number;
  output_cost_per_1k: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type MemoryType = "fact" | "preference" | "state" | "summary" | "instruction" | "decision" | "entity" | "event";

export interface MemoryNode {
  id: string;
  memory_type: MemoryType;
  source: string;
  title: string;
  content: string;
  epic_id: string | null;
  epic_title?: string;
  relevance_score: number;
  created_at: string;
}

export interface MemoryEdge {
  id: string;
  source_id: string;
  target_id: string;
  relation: string;
  weight: number;
}

export interface SystemPrompt {
  id: string;
  name: string;
  prompt: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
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

  listEpics: () => apiFetch<Epic[]>("/api/v1/epics"),
  getEpic: (id: string) => apiFetch<Epic>(`/api/v1/epics/${id}`),
  createEpic: (payload: { title: string; description: string }) =>
    apiFetch<Epic>("/api/v1/epics", { method: "POST", body: JSON.stringify(payload) }),
  updateEpicStructure: (id: string, payload: { title?: string; description?: string; marketOpportunity?: string; customerProblem?: string; strategyAlignment?: string }) =>
    apiFetch<Epic>(`/api/v1/epics/${id}/structure`, { method: "PATCH", body: JSON.stringify(payload) }),

  listEpicApprovals: (epicId: string) =>
    apiFetch<Approval[]>(`/api/v1/epics/${epicId}/approvals`),
  submitApproval: (epicId: string, payload: { department: string; status: string; comments?: string }) =>
    apiFetch<Approval>(`/api/v1/epics/${epicId}/approvals`, { method: "POST", body: JSON.stringify(payload) }),

  createInitiative: (payload: { name: string; description?: string; epicId: string }) =>
    apiFetch<Initiative>("/api/v1/initiatives", { method: "POST", body: JSON.stringify(payload) }),
  listInitiatives: () => apiFetch<Initiative[]>("/api/v1/initiative-board"),
  updateInitiative: (id: string, payload: { name?: string; status?: string }) =>
    apiFetch<any>(`/api/v1/initiatives/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteInitiative: (id: string) =>
    apiFetch<any>(`/api/v1/initiatives/${id}`, { method: "DELETE" }),
  removeParticipation: (initiativeId: string, teamId: string) =>
    apiFetch<any>(`/api/v1/initiatives/${initiativeId}/teams/${teamId}`, { method: "DELETE" }),
  listTeams: () => apiFetch<Team[]>("/api/v1/teams"),
  createTeam: (payload: RegisterTeamPayload) =>
    apiFetch<Team>("/api/v1/teams", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateTeam: (id: string, payload: { name?: string; department?: string }) =>
    apiFetch<any>(`/api/v1/teams/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteTeam: (id: string) =>
    apiFetch<any>(`/api/v1/teams/${id}`, { method: "DELETE" }),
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
  updateTaxonomy: (type: string, id: string, payload: { name?: string; description?: string }) =>
    apiFetch<any>(`/api/v1/config/taxonomy/${type}/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteTaxonomy: (type: string, id: string) =>
    apiFetch<{ message: string }>(`/api/v1/config/taxonomy/${type}/${id}`, { method: "DELETE" }),

  listSkills: () => apiFetch<SkillRow[]>("/api/v1/config/skills"),
  createSkill: (payload: { name: string; type?: string; description?: string; input_schema?: unknown; output_schema?: unknown; policies?: unknown }) =>
    apiFetch<SkillRow>("/api/v1/config/skills", { method: "POST", body: JSON.stringify(payload) }),
  updateSkill: (id: string, payload: { name?: string; type?: string; description?: string }) =>
    apiFetch<any>(`/api/v1/config/skills/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteSkill: (id: string) => apiFetch<{ message: string }>(`/api/v1/config/skills/${id}`, { method: "DELETE" }),

  listSkillTypes: () => apiFetch<SkillTypeRow[]>("/api/v1/config/skill-types"),
  createSkillType: (payload: { name: string; description?: string }) =>
    apiFetch<SkillTypeRow>("/api/v1/config/skill-types", { method: "POST", body: JSON.stringify(payload) }),
  updateSkillType: (id: string, payload: { name?: string; description?: string }) =>
    apiFetch<any>(`/api/v1/config/skill-types/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),

  listCapabilities: () => apiFetch<CapabilityRow[]>("/api/v1/config/capabilities"),
  createCapability: (payload: { name: string; description?: string; input_schema?: unknown; output_schema?: unknown }) =>
    apiFetch<CapabilityRow>("/api/v1/config/capabilities", { method: "POST", body: JSON.stringify(payload) }),
  updateCapability: (id: string, payload: { name?: string; description?: string }) =>
    apiFetch<any>(`/api/v1/config/capabilities/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),

  // Journey Stages
  listJourneyStages: () => apiFetch<JourneyStageRow[]>("/api/v1/config/journey-stages"),
  createJourneyStage: (payload: { name: string; display_name: string; description?: string; stage_order?: number; color?: string; icon?: string }) =>
    apiFetch<JourneyStageRow>("/api/v1/config/journey-stages", { method: "POST", body: JSON.stringify(payload) }),
  updateJourneyStage: (id: string, payload: { name?: string; display_name?: string; description?: string; stage_order?: number; color?: string; icon?: string; is_enabled?: boolean; kb_query?: string }) =>
    apiFetch<any>(`/api/v1/config/journey-stages/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteJourneyStage: (id: string) =>
    apiFetch<any>(`/api/v1/config/journey-stages/${id}`, { method: "DELETE" }),
  reorderJourneyStages: (order: { id: string; stage_order: number }[]) =>
    apiFetch<any>("/api/v1/config/journey-stages/reorder", { method: "PUT", body: JSON.stringify({ order }) }),

  listWorkflowTransitions: () => apiFetch<WorkflowTransitionRow[]>("/api/v1/config/workflow-transitions"),
  createWorkflowTransition: (payload: { from_stage: string; to_stage: string; condition?: string; auto?: boolean }) =>
    apiFetch<WorkflowTransitionRow>("/api/v1/config/workflow-transitions", { method: "POST", body: JSON.stringify(payload) }),
  updateWorkflowTransition: (id: string, payload: { from_stage?: string; to_stage?: string; condition?: string }) =>
    apiFetch<any>(`/api/v1/config/workflow-transitions/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),

  listWorkflowStageArtifacts: () => apiFetch<WorkflowStageArtifactRow[]>("/api/v1/config/workflow-stage-artifacts"),
  createWorkflowStageArtifact: (payload: { stage: string; artifact_type: string; required?: boolean; description?: string; template?: string }) =>
    apiFetch<WorkflowStageArtifactRow>("/api/v1/config/workflow-stage-artifacts", { method: "POST", body: JSON.stringify(payload) }),
  updateWorkflowStageArtifact: (id: string, payload: { artifact_type?: string; description?: string; required?: boolean; template?: string }) =>
    apiFetch<any>(`/api/v1/config/workflow-stage-artifacts/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),

  listComplianceRules: () => apiFetch<ComplianceRuleRow[]>("/api/v1/config/compliance-rules"),
  createComplianceRule: (payload: { name: string; description?: string; severity?: string; enabled?: boolean }) =>
    apiFetch<ComplianceRuleRow>("/api/v1/config/compliance-rules", { method: "POST", body: JSON.stringify(payload) }),
  updateComplianceRule: (id: string, payload: { name?: string; description?: string; severity?: string }) =>
    apiFetch<any>(`/api/v1/config/compliance-rules/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  toggleComplianceRule: (id: string, enabled: boolean) =>
    apiFetch<{ message: string }>(`/api/v1/config/compliance-rules/${id}/toggle`, { method: "PATCH", body: JSON.stringify({ enabled }) }),

  listKnowledgeDocuments: () => apiFetch<KnowledgeDocumentRow[]>("/api/v1/config/knowledge-documents"),
  createKnowledgeDocument: (payload: { title: string; source?: string; file_size?: number; content_text?: string; content_base64?: string; file_type?: string; index_id?: string }) =>
    apiFetch<KnowledgeDocumentRow>("/api/v1/config/knowledge-documents", { method: "POST", body: JSON.stringify(payload) }),
  updateKnowledgeDocument: (id: string, payload: { title?: string; source?: string; status?: string }) =>
    apiFetch<any>(`/api/v1/config/knowledge-documents/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  uploadDocumentContent: (id: string, payload: { content_text?: string; content_base64?: string; file_type?: string; index_id?: string }) =>
    apiFetch<any>(`/api/v1/config/knowledge-documents/${id}/content`, { method: "PUT", body: JSON.stringify(payload) }),
  indexDocument: (id: string, indexId: string) =>
    apiFetch<any>(`/api/v1/config/knowledge-documents/${id}/index`, { method: "POST", body: JSON.stringify({ index_id: indexId }) }),

  // Knowledge Indices
  listKnowledgeIndices: () => apiFetch<KnowledgeIndex[]>("/api/v1/config/knowledge-indices"),
  createKnowledgeIndex: (payload: { name: string; description?: string; chunk_size?: number; chunk_overlap?: number }) =>
    apiFetch<KnowledgeIndex>("/api/v1/config/knowledge-indices", { method: "POST", body: JSON.stringify(payload) }),
  deleteKnowledgeIndex: (id: string) =>
    apiFetch<any>(`/api/v1/config/knowledge-indices/${id}`, { method: "DELETE" }),

  // Semantic Search
  searchKnowledge: (query: string, indexId?: string, topK?: number) =>
    apiFetch<SearchResult[]>("/api/v1/config/knowledge-search", {
      method: "POST",
      body: JSON.stringify({ query, index_id: indexId, top_k: topK }),
    }),

  // Indexing Stats
  getIndexingStats: () => apiFetch<IndexingStats>("/api/v1/config/knowledge-stats"),

  updateKnowledgeItem: (id: string, payload: { title?: string; content?: string; source?: string; tags?: string[] }) =>
    apiFetch<any>(`/api/v1/knowledge-items/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteKnowledgeItem: (id: string) =>
    apiFetch<any>(`/api/v1/knowledge-items/${id}`, { method: "DELETE" }),

  getCollaborationMap: () => apiFetch<CollaborationMapRow[]>("/api/v1/config/collaboration-map"),
  // --- Audit Trail ---
  listAuditTrail: (params?: { limit?: number; offset?: number; action?: string; entity_type?: string; actor_id?: string; from?: string; to?: string }) => {
    const sp = new URLSearchParams();
    if (params?.limit) sp.set("limit", String(params.limit));
    if (params?.offset) sp.set("offset", String(params.offset));
    if (params?.action) sp.set("action", params.action);
    if (params?.entity_type) sp.set("entity_type", params.entity_type);
    if (params?.actor_id) sp.set("actor_id", params.actor_id);
    if (params?.from) sp.set("from", params.from);
    if (params?.to) sp.set("to", params.to);
    const qs = sp.toString();
    return apiFetch<{ items: any[]; total: number; limit: number; offset: number }>(`/api/v1/config/audit-trail${qs ? `?${qs}` : ""}`);
  },
  listAuditActions: () => apiFetch<string[]>("/api/v1/config/audit-actions"),
  listAuditEntityTypes: () => apiFetch<string[]>("/api/v1/config/audit-entity-types"),

  getSystemLogs: () => apiFetch<SystemLogRow[]>("/api/v1/config/system-logs"),
  getSystemMetrics: () => apiFetch<SystemMetrics>("/api/v1/config/system-metrics"),
  getServiceHealth: () => apiFetch<ServiceHealthItem[]>("/api/v1/config/service-health"),
  getWorkerJobs: () => apiFetch<any[]>("/api/v1/config/worker-jobs"),
  getWorkerRuns: () => apiFetch<any[]>("/api/v1/config/worker-runs"),

  // --- Identity CRUD ---

  listUsers: () => apiFetch<any[]>("/api/v1/identity/users"),
  createUser: (payload: { name: string; email: string; password: string; role?: string }) =>
    apiFetch<any>("/api/v1/identity/users", { method: "POST", body: JSON.stringify(payload) }),
  updateUser: (id: string, payload: { name?: string; email?: string; status?: string }) =>
    apiFetch<any>(`/api/v1/identity/users/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteUser: (id: string) =>
    apiFetch<any>(`/api/v1/identity/users/${id}`, { method: "DELETE" }),

  listRoles: () => apiFetch<any[]>("/api/v1/identity/roles"),
  createRole: (payload: { name: string; permissions: string[] }) =>
    apiFetch<any>("/api/v1/identity/roles", { method: "POST", body: JSON.stringify(payload) }),
  deleteRole: (id: string) =>
    apiFetch<any>(`/api/v1/identity/roles/${id}`, { method: "DELETE" }),

  assignUserRole: (userId: string, roleName: string) =>
    apiFetch<any>(`/api/v1/identity/users/${userId}/roles`, { method: "POST", body: JSON.stringify({ role_name: roleName }) }),
  removeUserRole: (userId: string, roleName: string) =>
    apiFetch<any>(`/api/v1/identity/users/${userId}/roles`, { method: "DELETE", body: JSON.stringify({ role_name: roleName }) }),

  // --- Groups ---

  listGroups: () => apiFetch<GroupRow[]>("/api/v1/config/groups"),
  createGroup: (payload: { name: string; description?: string }) =>
    apiFetch<GroupRow>("/api/v1/config/groups", { method: "POST", body: JSON.stringify(payload) }),
  deleteGroup: (id: string) =>
    apiFetch<any>(`/api/v1/config/groups/${id}`, { method: "DELETE" }),
  listGroupMembers: (groupId: string) =>
    apiFetch<GroupMember[]>(`/api/v1/config/groups/${groupId}/members`),
  addGroupMember: (groupId: string, userId: string) =>
    apiFetch<any>(`/api/v1/config/groups/${groupId}/members`, { method: "POST", body: JSON.stringify({ user_id: userId }) }),
  removeGroupMember: (groupId: string, userId: string) =>
    apiFetch<any>(`/api/v1/config/groups/${groupId}/members/${userId}`, { method: "DELETE" }),

  // --- Sessions ---

  listSessions: () => apiFetch<SessionRow[]>("/api/v1/config/sessions"),
  revokeSession: (id: string) =>
    apiFetch<any>(`/api/v1/config/sessions/${id}/revoke`, { method: "POST" }),
  revokeAllUserSessions: (userId: string) =>
    apiFetch<any>(`/api/v1/config/sessions/users/${userId}/revoke-all`, { method: "POST" }),

  // --- API Keys ---

  listApiKeys: () => apiFetch<ApiKeyRow[]>("/api/v1/config/api-keys"),
  createApiKey: (payload: { name: string; role_name?: string; expires_at?: string }) =>
    apiFetch<ApiKeyCreated>("/api/v1/config/api-keys", { method: "POST", body: JSON.stringify(payload) }),
  revokeApiKey: (id: string) =>
    apiFetch<any>(`/api/v1/config/api-keys/${id}/revoke`, { method: "PATCH" }),
  deleteApiKey: (id: string) =>
    apiFetch<any>(`/api/v1/config/api-keys/${id}`, { method: "DELETE" }),

  // --- Governance extras ---

  deleteGatePolicy: (id: string) =>
    apiFetch<any>(`/api/v1/governance/gate-policies/${id}`, { method: "DELETE" }),

  // --- Resource Registry extras ---

  updateResource: (id: string, payload: Partial<Omit<RegisterResourcePayload, "name"> & { name: string; status: string }>) =>
    apiFetch<any>(`/api/v1/resource-registry/resources/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteResource: (id: string) =>
    apiFetch<any>(`/api/v1/resource-registry/resources/${id}`, { method: "DELETE" }),
  updateService: (id: string, payload: { name?: string; description?: string; owner_team?: string }) =>
    apiFetch<any>(`/api/v1/resource-registry/services/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteService: (id: string) =>
    apiFetch<any>(`/api/v1/resource-registry/services/${id}`, { method: "DELETE" }),
  deleteMapping: (id: string) =>
    apiFetch<any>(`/api/v1/resource-registry/mappings/${id}`, { method: "DELETE" }),

  // --- Config extras (delete) ---

  deleteCapability: (id: string) =>
    apiFetch<any>(`/api/v1/config/capabilities/${id}`, { method: "DELETE" }),
  deleteSkillType: (id: string) =>
    apiFetch<any>(`/api/v1/config/skill-types/${id}`, { method: "DELETE" }),
  deleteWorkflowTransition: (id: string) =>
    apiFetch<any>(`/api/v1/config/workflow-transitions/${id}`, { method: "DELETE" }),
  deleteWorkflowStageArtifact: (id: string) =>
    apiFetch<any>(`/api/v1/config/workflow-stage-artifacts/${id}`, { method: "DELETE" }),
  deleteComplianceRule: (id: string) =>
    apiFetch<any>(`/api/v1/config/compliance-rules/${id}`, { method: "DELETE" }),
  deleteKnowledgeDocument: (id: string) =>
    apiFetch<any>(`/api/v1/config/knowledge-documents/${id}`, { method: "DELETE" }),

  // --- Agent Chat ---

  agentChat: (message: string, conversationId?: string, history?: Array<{ role: "user" | "assistant"; content: string }>) =>
    apiFetch<{ message: string; conversation_id: string; tool_calls_made: string[] }>(
      "/api/v1/agent/chat",
      { method: "POST", body: JSON.stringify({ message, conversation_id: conversationId, history }) },
    ),

  // --- Token Usage ---

  getTokenUsageSummary: (params?: { days?: number; feature?: string; model?: string }) => {
    const query = new URLSearchParams();
    if (params?.days) query.set("days", String(params.days));
    if (params?.feature) query.set("feature", params.feature);
    if (params?.model) query.set("model", params.model);
    const suffix = query.toString() ? `?${query.toString()}` : "";
    return apiFetch<TokenUsageSummary>(`/api/v1/config/token-usage/summary${suffix}`);
  },
  listTokenUsageLogs: (params?: { limit?: number; offset?: number; feature?: string; model?: string; provider?: string }) => {
    const query = new URLSearchParams();
    if (params?.limit) query.set("limit", String(params.limit));
    if (params?.offset) query.set("offset", String(params.offset));
    if (params?.feature) query.set("feature", params.feature);
    if (params?.model) query.set("model", params.model);
    if (params?.provider) query.set("provider", params.provider);
    const suffix = query.toString() ? `?${query.toString()}` : "";
    return apiFetch<{ items: TokenUsageLog[]; total: number; limit: number; offset: number }>(`/api/v1/config/token-usage/logs${suffix}`);
  },

  // --- LLM Pricing Config ---

  listLlmPricing: () => apiFetch<LlmPricingRow[]>("/api/v1/config/llm-pricing"),
  createLlmPricing: (payload: { model_name: string; provider?: string; input_cost_per_1k: number; output_cost_per_1k: number }) =>
    apiFetch<LlmPricingRow>("/api/v1/config/llm-pricing", { method: "POST", body: JSON.stringify(payload) }),
  updateLlmPricing: (id: string, payload: { model_name?: string; provider?: string; input_cost_per_1k?: number; output_cost_per_1k?: number; is_active?: boolean }) =>
    apiFetch<any>(`/api/v1/config/llm-pricing/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteLlmPricing: (id: string) =>
    apiFetch<any>(`/api/v1/config/llm-pricing/${id}`, { method: "DELETE" }),

  // --- v2: Capability-Skill Mapping ---

  addSkillToCapability: (payload: { capability_id: string; skill_id: string; execution_order?: number; required?: boolean; config?: Record<string, unknown> }) =>
    apiFetch<any>("/api/v2/capabilities/skills", { method: "POST", body: JSON.stringify(payload) }),
  listCapabilitySkillMappings: () =>
    apiFetch<Array<{ id: string; capability_id: string; skill_id: string; execution_order: number; required: boolean; config: Record<string, unknown> }>>("/api/v2/capabilities/mappings"),
  resolveCapability: (id: string) =>
    apiFetch<{ capability: any; skills: any[] }>(`/api/v2/capabilities/${id}/resolve`),
  removeSkillFromCapability: (capabilityId: string, skillId: string) =>
    apiFetch<any>(`/api/v2/capabilities/${capabilityId}/skills/${skillId}`, { method: "DELETE" }),

  // --- v2: Stage AI Engine ---

  listStageAIMappings: async (): Promise<Array<{ stage_code: string; capabilities: any[]; skills: any[] }>> => {
    const raw = await apiFetch<{ mappings: any[] }>("/api/v2/stage-ai/mappings");
    const mappings = Array.isArray(raw) ? raw : (raw as any).mappings ?? [];
    return mappings.map((m: any) => ({
      stage_code: m.stageCode ?? m.stage_code,
      capabilities: (m.capabilities ?? []).map((c: any) => ({
        ...c,
        capability_id: c.capabilityId ?? c.capability_id,
        capability_name: c.capabilityName ?? c.capability_name,
        execution_mode: c.executionMode ?? c.execution_mode,
      })),
      skills: (m.skills ?? []).map((s: any) => ({
        ...s,
        skill_id: s.skillId ?? s.skill_id,
        skill_name: s.skillName ?? s.skill_name,
        execution_order: s.executionOrder ?? s.execution_order,
        execution_mode: s.executionMode ?? s.execution_mode,
      })),
    }));
  },
  getStageAIMappings: (stageCode: string) =>
    apiFetch<{ stage_code: string; capabilities: any[]; skills: any[] }>(`/api/v2/stage-ai/mappings/${stageCode}`),
  addCapabilityToStage: (payload: { stage_code: string; capability_id: string; execution_mode?: string; priority?: number; config?: Record<string, unknown> }) =>
    apiFetch<any>("/api/v2/stage-ai/capabilities", { method: "POST", body: JSON.stringify(payload) }),
  addSkillToStage: (payload: { stage_code: string; skill_id: string; execution_order?: number; execution_mode?: string; config?: Record<string, unknown> }) =>
    apiFetch<any>("/api/v2/stage-ai/skills", { method: "POST", body: JSON.stringify(payload) }),
  removeCapabilityFromStage: (stageCode: string, capabilityId: string) =>
    apiFetch<any>(`/api/v2/stage-ai/capabilities/${stageCode}/${capabilityId}`, { method: "DELETE" }),
  removeSkillFromStage: (stageCode: string, skillId: string) =>
    apiFetch<any>(`/api/v2/stage-ai/skills/${stageCode}/${skillId}`, { method: "DELETE" }),
  triggerStageAI: (payload: { epic_id: string; stage_code: string }) =>
    apiFetch<any>("/api/v2/stage-ai/trigger", { method: "POST", body: JSON.stringify(payload) }),
  getStageAIHistory: (epicId: string) =>
    apiFetch<any[]>(`/api/v2/stage-ai/history/${epicId}`),

  // --- v2: Agent Sessions ---

  executeAgent: (payload: { goal: string; context?: Record<string, unknown> }) =>
    apiFetch<{ session_id: string }>("/api/v2/agent/execute", { method: "POST", body: JSON.stringify(payload) }),
  getAgentSession: (sessionId: string) =>
    apiFetch<any>(`/api/v2/agent/session/${sessionId}`),
  listAgentSessions: async () => {
    const res = await apiFetch<any>("/api/v2/agent/sessions");
    return Array.isArray(res) ? res : res?.sessions ?? [];
  },
  getExecutionSteps: (planId: string) =>
    apiFetch<any[]>(`/api/v2/agent/plans/${planId}/steps`),

  // --- v2: Decision Intelligence ---

  runDecisionAnalysis: (epicId: string) =>
    apiFetch<any>(`/api/v2/decision/analyze/${epicId}`, { method: "POST" }),
  getDecisionScores: (epicId: string) =>
    apiFetch<any>(`/api/v2/decision/scores/${epicId}`),
  getDecisionInsights: (epicId: string) =>
    apiFetch<any>(`/api/v2/decision/insights/${epicId}`),
  getDecisionRuns: (epicId: string) =>
    apiFetch<any[]>(`/api/v2/decision/runs/${epicId}`),

  // --- Branding ---

  getBranding: () =>
    apiFetch<{ logo_url: string; logo_url_dark: string; logo_url_light: string; btn_gradient_start: string; btn_gradient_end: string; border_color: string; company_name: string; app_name: string; updated_at: string }>("/api/v1/config/branding"),
  updateBranding: (payload: { logo_url?: string; btn_gradient_start?: string; btn_gradient_end?: string; border_color?: string; company_name?: string; app_name?: string }) =>
    apiFetch<{ logo_url: string; btn_gradient_start: string; btn_gradient_end: string; border_color: string; company_name: string; app_name: string }>("/api/v1/config/branding", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  uploadLogo: async (file: File): Promise<{ logo_url: string; logo_url_dark: string; logo_url_light: string }> => {
    const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3000";
    const formData = new FormData();
    formData.append("file", file);
    const headers: Record<string, string> = {};
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem("leanai-admin-auth");
        if (raw) {
          const token = JSON.parse(raw)?.state?.token;
          if (token) headers["authorization"] = `Bearer ${token}`;
        }
      } catch {}
    }
    const res = await fetch(`${API_BASE_URL}/api/v1/config/branding/logo`, {
      method: "POST",
      headers,
      body: formData,
    });
    if (!res.ok) throw new Error("Upload failed");
    return res.json();
  },

  // --- Memory System ---

  getMemoryGraph: () =>
    apiFetch<{ nodes: MemoryNode[]; edges: MemoryEdge[] }>("/api/v1/memory/graph"),
  listMemories: () =>
    apiFetch<MemoryNode[]>("/api/v1/memory"),
  createMemory: (payload: { memory_type: string; source: string; title: string; content: string; epic_id?: string; metadata?: Record<string, unknown> }) =>
    apiFetch<MemoryNode>("/api/v1/memory", { method: "POST", body: JSON.stringify(payload) }),
  listSystemPrompts: () =>
    apiFetch<SystemPrompt[]>("/api/v1/config/system-prompts"),
  updateSystemPrompt: (id: string, payload: { prompt?: string; is_active?: boolean }) =>
    apiFetch<SystemPrompt>(`/api/v1/config/system-prompts/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
};
