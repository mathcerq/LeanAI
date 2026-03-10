export type EpicStage =
  | "IDEA"
  | "STRUCTURE"
  | "AI_ANALYSIS"
  | "BUSINESS_CASE"
  | "GOVERNANCE"
  | "DECISION"
  | "INITIATIVE_BOARD";

export interface Epic {
  id: string;
  title: string;
  description: string;
  marketOpportunity?: string;
  customerProblem?: string;
  strategyAlignment?: string;
  initiativeType?: string;
  targetMarket?: string;
  customerSegment?: string;
  countryRegion?: string;
  strategicObjective?: string;
  estimatedRevenue?: number;
  competitors?: string[];
  priority?: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  stage: EpicStage;
  maturityScore?: number;
  owner?: string;
  department?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateEpicInput {
  title: string;
  description: string;
  market_opportunity?: string;
  customer_problem?: string;
  strategy_alignment?: string;
}
