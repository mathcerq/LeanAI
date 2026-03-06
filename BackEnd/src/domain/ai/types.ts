import { Timestamp, UUID } from "../epic/types";

export type AiDomain = "REGULATORY" | "FINANCIAL" | "RISK" | "MARKET" | "STRATEGY";
export type FindingSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface AiAssessment {
  id: UUID;
  epicId: UUID;
  score: number;
  summary: string;
  recommendations: string[];
  createdAt: Timestamp;
}

export interface AiFinding {
  id: UUID;
  assessmentId: UUID;
  domain: AiDomain;
  finding: string;
  severity: FindingSeverity;
}
