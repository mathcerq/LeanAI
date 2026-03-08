import { apiFetch } from "@/lib/api/client";
import type { DecisionInput } from "@/types/approval";
import type { AiAssessment } from "@/types/analysis";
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
  getEpicAssessment: (epicId: string) => apiFetch<AiAssessment>(`/api/v1/epics/${epicId}/ai-assessment`),
  runAiAssessment: (epicId: string) =>
    apiFetch<AiAssessment>(`/api/v1/epics/${epicId}/ai-assessment`, {
      method: "POST",
    }),
  getEpicArtifacts: (epicId: string) => apiFetch<{ id: string; type: string; content: string; generatedByAi: boolean; createdAt: string }[]>(`/api/v1/epics/${epicId}/artifacts`),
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

  // --- User-Scoped ---
  getMyEpics: () => apiFetch<Epic[]>("/api/v1/users/me/epics"),
  getMyPendingApprovals: () => apiFetch<PendingApproval[]>("/api/v1/users/me/pending-approvals"),
  getMyDashboard: () => apiFetch<UserDashboard>("/api/v1/users/me/dashboard"),
  getMyAnalytics: () => apiFetch<UserAnalytics>("/api/v1/users/me/analytics"),
};
