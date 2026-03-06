import { apiFetch } from "@/lib/api/client";
import type { DecisionInput } from "@/types/approval";
import type { AiAssessment } from "@/types/analysis";
import type { CreateEpicInput, Epic } from "@/types/epic";
import type { Initiative } from "@/types/initiative";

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
}

export interface HealthStatus {
  status: string;
  time: string;
  message?: string;
}

export const portalApi = {
  listEpics: () => apiFetch<Epic[]>("/api/v1/epics"),
  createEpic: (payload: CreateEpicInput) =>
    apiFetch<Epic>("/api/v1/epics", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getEpicById: (epicId: string) => apiFetch<Epic>(`/api/v1/epics/${epicId}`),
  runAiAssessment: (epicId: string) =>
    apiFetch<AiAssessment>(`/api/v1/epics/${epicId}/ai-assessment`, {
      method: "POST",
    }),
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
  listGatePolicies: async () => {
    try {
      return await apiFetch<GatePolicySummary[]>("/api/v1/governance/gate-policies");
    } catch {
      return apiFetch<GatePolicySummary[]>("/api/v1/gate-policies");
    }
  },
  getOutcomeInsights: () => apiFetch<OutcomeInsights>("/api/v1/insights/outcomes"),
  healthLive: () => apiFetch<HealthStatus>("/health/live"),
  healthReady: () => apiFetch<HealthStatus>("/health/ready"),
};
