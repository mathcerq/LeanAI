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
  createdAt?: string;
}

export interface ScoreCard {
  label: string;
  value: number;
  trend?: "up" | "flat" | "down";
}
