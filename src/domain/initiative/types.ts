import { Timestamp, UUID } from "../epic/types";

export type InitiativeStatus = "PLANNED" | "ACTIVE" | "ON_HOLD" | "COMPLETED" | "CANCELLED";
export type CollaborationStage = "DISCOVERY" | "SCOPING" | "EXECUTION" | "OPERATIONS";

export interface Initiative {
  id: UUID;
  epicId: UUID;
  name: string;
  description?: string;
  status: InitiativeStatus;
  createdAt: Timestamp;
}

export interface Team {
  id: UUID;
  name: string;
  department: string;
}

export interface Participation {
  id: UUID;
  initiativeId: UUID;
  teamId: UUID;
  stage: CollaborationStage;
  joinedAt: Timestamp;
}
