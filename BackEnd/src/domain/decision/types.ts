import type { UUID, Timestamp } from "../epic/types";

export interface InitiativeScores {
  id: UUID;
  epicId: UUID;
  viabilityScore: number;
  riskScore: number;
  marketScore: number;
  technicalComplexity: number;
  confidenceScore: number;
  overallScore: number;
  scoringMetadata: Record<string, unknown>;
  calculatedAt: Timestamp;
}

export interface InitiativeInsight {
  id: UUID;
  epicId: UUID;
  insightType: "risk" | "opportunity" | "recommendation" | "warning";
  title: string;
  content: string;
  confidence: number;
  source: string;
  metadata: Record<string, unknown>;
  createdAt: Timestamp;
}

export interface AnalysisRun {
  id: UUID;
  epicId: UUID;
  agentSessionId?: UUID;
  analysisType: "full" | "market" | "risk" | "technical" | "roi";
  status: "running" | "completed" | "failed";
  scoresId?: UUID;
  insightsCount: number;
  errorMessage?: string;
  startedAt: Timestamp;
  finishedAt?: Timestamp;
}

export interface AnalysisResult {
  scores: InitiativeScores;
  insights: InitiativeInsight[];
  run: AnalysisRun;
}

export interface SubAnalysisResult {
  score: number;
  confidence: number;
  insights: { type: InitiativeInsight["insightType"]; title: string; content: string; confidence: number }[];
  metadata: Record<string, unknown>;
}
