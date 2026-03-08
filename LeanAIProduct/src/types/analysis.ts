export interface AiFinding {
  domain: "REGULATORY" | "FINANCIAL" | "RISK" | "MARKET" | "STRATEGY";
  finding: string;
  severity: "LOW" | "MEDIUM" | "HIGH";
}

export interface AiAssessment {
  id: string;
  epicId: string;
  score: number;
  summary: string;
  findings: AiFinding[];
  recommendations?: string[];
  createdAt?: string;
}

export interface ScoreCard {
  label: string;
  value: number;
  trend?: "up" | "flat" | "down";
}

// Decision Intelligence types
export interface InitiativeScores {
  id: string;
  epicId: string;
  viabilityScore: number;
  riskScore: number;
  marketScore: number;
  technicalComplexity: number;
  confidenceScore: number;
  overallScore: number;
  scoringMetadata: Record<string, unknown>;
  calculatedAt: string;
}

export interface InitiativeInsight {
  id: string;
  epicId: string;
  insightType: "risk" | "opportunity" | "recommendation" | "warning";
  title: string;
  content: string;
  confidence: number;
  source: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface AnalysisRun {
  id: string;
  epicId: string;
  agentSessionId?: string;
  analysisType: string;
  status: "running" | "completed" | "failed";
  scoresId?: string;
  insightsCount: number;
  errorMessage?: string;
  startedAt: string;
  finishedAt?: string;
}

export interface AnalysisResult {
  scores: InitiativeScores;
  insights: InitiativeInsight[];
  run: AnalysisRun;
}
