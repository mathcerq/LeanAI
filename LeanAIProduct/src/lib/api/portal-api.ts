import { apiFetch } from "@/lib/api/client";
import type { DecisionInput } from "@/types/approval";
import type { AiAssessment, InitiativeScores, InitiativeInsight, AnalysisRun, AnalysisResult } from "@/types/analysis";
import type { CreateEpicInput, Epic } from "@/types/epic";
import type { Initiative } from "@/types/initiative";
import type { AuthUser } from "@/stores/auth-store";

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

export interface GatePolicySummary {
  id: string;
  stage: string;
  isEnabled: boolean;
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
  ai: {
    averageMaturityScore: number;
    assessments: number;
    feedbackItems: number;
  };
  collaboration: {
    participations: number;
    initiativesWithCollaboration: number;
  };
}

export interface ApprovalInsights {
  byDepartment: Record<string, { approved: number; rejected: number; pending: number; requestChanges: number }>;
}

export interface HealthStatus {
  status: string;
  time: string;
  message?: string;
}

export interface EpicAttachment {
  id: string;
  epic_id: string;
  original_name: string;
  stored_path: string;
  file_size: number;
  mime_type: string;
  doc_type: string;
  description: string;
  document_id: string | null;
  vectorized: boolean;
  chunk_count: number;
  uploaded_by: string;
  created_at: string;
}

export interface TeamItem {
  id: string;
  name: string;
  department: string;
}

export interface PendingApproval {
  id: string;
  epic_id: string;
  department: string;
  status: string;
  comments: string | null;
  approved_by: string | null;
  approved_at: string | null;
  epic_title: string;
  epic_stage: string;
  maturity_score: number;
}

export interface UserDashboard {
  my_epics_total: number;
  my_epics_by_stage: { stage: string; count: number }[];
  pending_approvals: number;
  active_initiatives: number;
  recent_epics: { id: string; title: string; stage: string; maturity_score: number; updated_at: string }[];
}

export interface EpicComment {
  id: string;
  epic_id: string;
  author_id: string | null;
  author_name: string;
  content: string;
  mentions: string[];
  created_at: string;
}

export interface UserAnalytics {
  epics: { total_created: number; launched: number; in_decision: number; avg_maturity: number };
  approvals: { approved: number; rejected: number; pending: number; request_changes: number };
  stage_distribution: { stage: string; count: number }[];
  ai: { assessments: number; avg_score: number };
}

export const portalApi = {
  // --- Auth ---
  login: (email: string, password: string) =>
    apiFetch<AuthResponse>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  register: (name: string, email: string, password: string) =>
    apiFetch<AuthResponse>("/api/v1/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    }),
  getMe: () => apiFetch<AuthUser>("/api/v1/auth/me"),
  changePassword: (current_password: string, new_password: string) =>
    apiFetch<unknown>("/api/v1/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ current_password, new_password }),
    }),
  updateProfile: (data: { name?: string; email?: string }) =>
    apiFetch<unknown>("/api/v1/auth/profile", {
      method: "PATCH",
      body: JSON.stringify(data),
    }),

  // --- Epics ---
  listEpics: () => apiFetch<Epic[]>("/api/v1/epics"),
  createEpic: (payload: CreateEpicInput) =>
    apiFetch<Epic>("/api/v1/epics", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getEpicById: (epicId: string) => apiFetch<Epic>(`/api/v1/epics/${epicId}`),
  updateEpic: (epicId: string, payload: Record<string, unknown>) =>
    apiFetch<Epic>(`/api/v1/epics/${epicId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  structureEpic: (epicId: string, payload: Record<string, unknown>) =>
    apiFetch<Epic>(`/api/v1/epics/${epicId}/structure`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  advanceEpic: (epicId: string) =>
    apiFetch<Epic>(`/api/v1/epics/${epicId}/advance`, { method: "POST" }),
  revertEpic: (epicId: string, comments?: string) =>
    apiFetch<Epic>(`/api/v1/epics/${epicId}/revert`, { method: "POST", body: JSON.stringify({ comments }) }),
  getEpicApprovals: (epicId: string) =>
    apiFetch<Array<{ id: string; epic_id: string; department: string; status: string; comments?: string; approved_at?: string }>>(`/api/v1/epics/${epicId}/approvals`),
  listAllApprovals: () =>
    apiFetch<Array<{ id: string; epic_id: string; department: string; status: string; comments?: string; approved_at?: string }>>(`/api/v1/approvals`),
  getEpicAssessment: (epicId: string) => apiFetch<AiAssessment>(`/api/v1/epics/${epicId}/ai-assessment`),
  runAiAssessment: (epicId: string) =>
    apiFetch<AiAssessment>(`/api/v1/epics/${epicId}/ai-assessment`, {
      method: "POST",
    }),
  getEpicArtifacts: (epicId: string) => apiFetch<{ id: string; type: string; content: Record<string, unknown>; generatedByAi: boolean; createdAt: string }[]>(`/api/v1/epics/${epicId}/artifacts`),
  generateArtifact: (epicId: string, artifactType: string, template?: string) =>
    apiFetch<{ id: string; type: string; markdown: string; generated: boolean }>(`/api/v1/epics/${epicId}/artifacts/generate`, {
      method: "POST",
      body: JSON.stringify({ artifact_type: artifactType, ...(template ? { template } : {}) }),
    }),
  getArtifactContent: (epicId: string, artifactId: string) =>
    apiFetch<{ id: string; type: string; markdown: string | null; content: Record<string, unknown>; generatedByAi: boolean; createdAt: string }>(`/api/v1/epics/${epicId}/artifacts/${artifactId}`),
  assignEpicOwner: (epicId: string, owner?: string) =>
    apiFetch<{ message: string; owner: string }>(`/api/v1/epics/${epicId}/owner`, { method: "PATCH", body: JSON.stringify({ owner }) }),
  listWorkflowStageArtifacts: () => apiFetch<{ id: string; stage: string; artifact_type: string; required: boolean; description: string; template?: string }[]>("/api/v1/config/workflow-stage-artifacts"),
  uploadEpicAttachments: async (epicId: string, files: File[], meta?: { doc_type?: string; description?: string }): Promise<{ attachments: EpicAttachment[] }> => {
    const formData = new FormData();
    files.forEach((f) => formData.append("files", f));
    if (meta?.doc_type) formData.append("doc_type", meta.doc_type);
    if (meta?.description) formData.append("description", meta.description);
    const API = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3000";
    const token = typeof window !== "undefined" ? JSON.parse(localStorage.getItem("leanai-portal-auth") ?? "{}")?.state?.token : null;
    const res = await fetch(`${API}/api/v1/epics/${epicId}/attachments`, { method: "POST", body: formData, headers: token ? { Authorization: `Bearer ${token}` } : {} });
    if (!res.ok) throw new Error("Upload failed");
    return res.json();
  },
  getEpicAttachments: (epicId: string) => apiFetch<{ attachments: EpicAttachment[] }>(`/api/v1/epics/${epicId}/attachments`),
  vectorizeAttachment: (epicId: string, attachmentId: string) =>
    apiFetch<{ status: string; chunks: number }>(`/api/v1/epics/${epicId}/attachments/${attachmentId}/vectorize`, { method: "POST" }),
  generateBusinessCase: async (epicId: string) => {
    try {
      return await apiFetch<unknown>(`/api/v1/epics/${epicId}/generate-business-case`, { method: "POST" });
    } catch {
      return apiFetch<unknown>(`/api/v1/epics/${epicId}/business-case`, { method: "POST" });
    }
  },
  submitApproval: (epicId: string, department: string, status: string, comments?: string) =>
    apiFetch<unknown>(`/api/v1/epics/${epicId}/approvals`, {
      method: "POST",
      body: JSON.stringify({ department, status, comments }),
    }),
  recordDecision: (epicId: string, payload: DecisionInput) =>
    apiFetch<unknown>(`/api/v1/epics/${epicId}/decision`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  listInitiativeBoard: () => apiFetch<Initiative[]>("/api/v1/initiative-board"),
  joinInitiative: (initiativeId: string, teamId: string, stage: string) =>
    apiFetch<unknown>(`/api/v1/initiatives/${initiativeId}/join`, {
      method: "POST",
      body: JSON.stringify({ team_id: teamId, stage }),
    }),
  listTeams: () => apiFetch<TeamItem[]>("/api/v1/teams"),
  listGatePolicies: async () => {
    try {
      return await apiFetch<GatePolicySummary[]>("/api/v1/governance/gate-policies");
    } catch {
      return apiFetch<GatePolicySummary[]>("/api/v1/gate-policies");
    }
  },
  getOutcomeInsights: () => apiFetch<OutcomeInsights>("/api/v1/insights/outcomes"),
  getApprovalInsights: () => apiFetch<ApprovalInsights>("/api/v1/insights/approvals"),
  healthLive: () => apiFetch<HealthStatus>("/health/live"),
  healthReady: () => apiFetch<HealthStatus>("/health/ready"),

  // --- Decision Intelligence ---
  runDecisionAnalysis: (epicId: string) =>
    apiFetch<AnalysisResult>(`/api/v2/decision/analyze/${epicId}`, { method: "POST" }),
  getDecisionScores: (epicId: string) =>
    apiFetch<InitiativeScores>(`/api/v2/decision/scores/${epicId}`),
  getDecisionScoreHistory: (epicId: string) =>
    apiFetch<{ scores: InitiativeScores[] }>(`/api/v2/decision/scores/${epicId}/history`),
  getDecisionInsights: (epicId: string) =>
    apiFetch<{ insights: InitiativeInsight[] }>(`/api/v2/decision/insights/${epicId}`),
  getDecisionRuns: (epicId: string) =>
    apiFetch<{ runs: AnalysisRun[] }>(`/api/v2/decision/runs/${epicId}`),

  // --- Activity ---
  getEpicActivity: (epicId: string) =>
    apiFetch<{ id: string; actor_name: string; action: string; details: Record<string, unknown>; created_at: string }[]>(`/api/v1/epics/${epicId}/activity`),

  // --- Workflow / Journey ---
  listWorkflowTransitions: () => apiFetch<{ id: string; from_stage: string; to_stage: string; condition: string; auto: boolean }[]>("/api/v1/config/workflow-transitions"),
  listJourneyStages: () => apiFetch<{ id: string; name: string; display_name: string; description: string; stage_order: number; is_enabled: boolean; kb_query?: string }[]>("/api/v1/config/journey-stages"),

  // --- AI Capabilities & Skills ---
  listCapabilities: () => apiFetch<{ id: string; name: string; description: string; input_schema: Record<string, unknown>; output_schema: Record<string, unknown> }[]>("/api/v1/config/capabilities"),
  listSkills: () => apiFetch<{ id: string; name: string; type: string; description: string }[]>("/api/v1/config/skills"),
  resolveCapability: (capabilityId: string) =>
    apiFetch<{ capabilityId: string; capabilityName: string; skills: { skillId: string; skillName: string; skillType: string; executionOrder: number }[] }>(`/api/v2/capabilities/${capabilityId}/resolve`),
  triggerStageAI: (epicId: string, stageCode: string) =>
    apiFetch<{ executions: unknown[] }>("/api/v2/stage-ai/trigger", {
      method: "POST",
      body: JSON.stringify({ epic_id: epicId, stage_code: stageCode }),
    }),

  // --- Agent Chat ---
  agentChat: (message: string, conversationId?: string, epicId?: string) =>
    apiFetch<{ message: string; conversation_id: string; tool_calls_made: string[] }>("/api/v1/agent/chat", {
      method: "POST",
      body: JSON.stringify({ message, conversation_id: conversationId, epic_id: epicId }),
    }),
  getConversationMessages: (conversationId: string) =>
    apiFetch<{ id: string; role: string; content: string; memory_type: string; created_at: string }[]>(`/api/v1/conversations/${conversationId}/messages`),
  getEpicConversations: (epicId: string) =>
    apiFetch<{ conversation_id: string; started_at: string; last_message_at: string; message_count: number }[]>(`/api/v1/epics/${epicId}/conversations`),
  agentExecute: (goal: string, epicId?: string) =>
    apiFetch<{ synthesis: string; session_id: string; tasks_completed: number }>("/api/v2/agent/execute", {
      method: "POST",
      body: JSON.stringify({ goal, epic_id: epicId }),
    }),

  // --- Taxonomy ---
  listTaxonomy: (type: string) =>
    apiFetch<{ id: string; name: string; description?: string }[]>(`/api/v1/config/taxonomy/${type}`),

  // --- Comments ---
  getEpicComments: (epicId: string) =>
    apiFetch<EpicComment[]>(`/api/v1/epics/${epicId}/comments`),
  addEpicComment: (epicId: string, content: string, mentions?: string[]) =>
    apiFetch<EpicComment>(`/api/v1/epics/${epicId}/comments`, {
      method: "POST",
      body: JSON.stringify({ content, mentions }),
    }),

  // --- Users ---
  listUsers: () => apiFetch<{ id: string; name: string; email: string }[]>("/api/v1/users"),

  // --- Priority ---
  setEpicPriority: (epicId: string, priority: string) =>
    apiFetch<{ message: string; priority: string }>(`/api/v1/epics/${epicId}/priority`, {
      method: "PATCH",
      body: JSON.stringify({ priority }),
    }),

  // --- Transfer Ownership ---
  transferEpicOwner: (epicId: string, ownerName: string, ownerId?: string) =>
    apiFetch<{ message: string; owner: string }>(`/api/v1/epics/${epicId}/transfer-owner`, {
      method: "POST",
      body: JSON.stringify({ owner_name: ownerName, owner_id: ownerId }),
    }),

  // --- Branding ---
  getBranding: () =>
    apiFetch<{ logo_url: string; logo_url_dark: string; logo_url_light: string; company_name: string; app_name: string }>("/api/v1/config/branding"),

  // --- User-Scoped ---
  getMyEpics: () => apiFetch<Epic[]>("/api/v1/users/me/epics"),
  getMyPendingApprovals: () => apiFetch<PendingApproval[]>("/api/v1/users/me/pending-approvals"),
  getMyDashboard: () => apiFetch<UserDashboard>("/api/v1/users/me/dashboard"),
  getMyAnalytics: () => apiFetch<UserAnalytics>("/api/v1/users/me/analytics"),
};
