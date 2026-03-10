export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED" | "REQUEST_CHANGES";

export interface ApprovalItem {
  id: string;
  epicId: string;
  initiativeName: string;
  department: string;
  stage: string;
  owner: string;
  score?: number;
  deadline?: string;
  priority?: string;
  status: ApprovalStatus;
}

export interface DecisionInput {
  decision: "APPROVED" | "REJECTED" | "REWORK";
  comments?: string;
}
