export type UUID = string;
export type Timestamp = string;

export enum EpicStage {
  IDEA = "IDEA",
  STRUCTURE = "STRUCTURE",
  AI_ANALYSIS = "AI_ANALYSIS",
  BUSINESS_CASE = "BUSINESS_CASE",
  GOVERNANCE = "GOVERNANCE",
  DECISION = "DECISION",
  INITIATIVE_BOARD = "INITIATIVE_BOARD",
}

export enum DecisionType {
  APPROVED = "APPROVED",
  REJECTED = "REJECTED",
  REWORK = "REWORK",
}

export interface Epic {
  id: UUID;
  title: string;
  description: string;
  marketOpportunity?: string;
  customerProblem?: string;
  strategyAlignment?: string;
  initiativeType?: string;
  targetMarket?: string;
  customerSegment?: string;
  countryRegion?: string;
  estimatedRevenue?: number;
  competitors?: string[];
  priority?: string;
  stage: EpicStage;
  maturityScore: number;
  owner?: string;
  createdBy: UUID;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Artifact {
  id: UUID;
  epicId: UUID;
  type: "BUSINESS_CASE" | "RISK_ASSESSMENT" | "FINANCIAL_MODEL" | "MARKET_ANALYSIS";
  content: Record<string, unknown>;
  generatedByAi: boolean;
  createdAt: Timestamp;
}

export interface Decision {
  id: UUID;
  epicId: UUID;
  decision: DecisionType;
  comments?: string;
  decidedBy: UUID;
  decidedAt: Timestamp;
}
