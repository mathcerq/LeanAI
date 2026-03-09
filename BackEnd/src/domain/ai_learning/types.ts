import { Timestamp, UUID } from "../epic/types";

export interface AiFeedback {
  id: UUID;
  assessmentId: UUID;
  feedbackText: string;
  providedBy: UUID;
  createdAt: Timestamp;
}

export interface KnowledgeItem {
  id: UUID;
  title: string;
  content: string;
  source?: string;
  tags?: string[];
  createdAt: Timestamp;
}
