export interface InitiativeParticipation {
  teamId: string;
  teamName: string;
  department: string;
  collabStage: string;
  joinedAt: string;
}

export interface Initiative {
  id: string;
  epicId: string;
  name: string;
  description?: string;
  type?: string;
  owner?: string;
  aiScore?: number;
  status: "PLANNED" | "ACTIVE" | "ON_HOLD" | "COMPLETED" | "CANCELLED";
  createdAt?: string;
  involvedTeams?: string[];
  participationStages?: string[];
  participations?: InitiativeParticipation[];
}
