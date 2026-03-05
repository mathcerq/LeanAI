import { ApprovalDepartment } from "../approval/types";
import { EpicStage, Timestamp, UUID } from "../epic/types";

export interface GatePolicy {
  id: UUID;
  stage: EpicStage;
  isEnabled: boolean;
  minMaturityScore?: number;
  requiredApprovalDepartments: ApprovalDepartment[];
  requireAssessment: boolean;
  requireBusinessCaseArtifacts: boolean;
  requireExecutiveDecision: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
