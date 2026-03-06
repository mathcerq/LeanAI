import { ApprovalDepartment, ApprovalStatus } from "../domain/approval/types";
import { DecisionType, UUID } from "../domain/epic/types";
import type { GatePolicy } from "../domain/governance/types";
import { CollaborationStage } from "../domain/initiative/types";
import { AccessResult, AuthType, PrismContext, ResourceType } from "../domain/resource/types";

export interface SubmitEpicCommand {
  title: string;
  description: string;
  marketOpportunity?: string;
  customerProblem?: string;
  strategyAlignment?: string;
  createdBy: UUID;
}

export interface StructureEpicCommand {
  epicId: UUID;
  marketOpportunity?: string;
  customerProblem?: string;
  strategyAlignment?: string;
}

export interface RunAiAssessmentCommand {
  epicId: UUID;
}

export interface GenerateBusinessCaseCommand {
  epicId: UUID;
}

export interface RequestApprovalCommand {
  epicId: UUID;
  department: ApprovalDepartment;
}

export interface ApproveEpicCommand {
  epicId: UUID;
  department: ApprovalDepartment;
  status: ApprovalStatus;
  comments?: string;
  approvedBy?: UUID;
}

export interface RecordDecisionCommand {
  epicId: UUID;
  decision: DecisionType;
  comments?: string;
  decidedBy: UUID;
}

export interface PublishInitiativeCommand {
  epicId: UUID;
  name: string;
  description?: string;
}

export interface JoinInitiativeCommand {
  initiativeId: UUID;
  teamId: UUID;
  stage: CollaborationStage;
}

export interface RegisterTeamCommand {
  name: string;
  department: string;
}

export interface ProvideAiFeedbackCommand {
  assessmentId: UUID;
  feedbackText: string;
  providedBy: UUID;
}

export interface CreateKnowledgeItemCommand {
  title: string;
  content: string;
  source?: string;
}

export interface RegisterResourceCommand {
  name: string;
  type: ResourceType;
  baseUrl: string;
  authType: AuthType;
  authConfig?: Record<string, unknown>;
  description?: string;
  createdBy: UUID;
}

export interface RegisterServiceCommand {
  name: string;
  description?: string;
  ownerTeam?: string;
}

export interface LinkServiceResourceCommand {
  serviceId: UUID;
  resourceId: UUID;
  purpose: string;
  createdBy: UUID;
}

export interface RecordResourceAccessCommand {
  serviceId: UUID;
  resourceId: UUID;
  operation: string;
  actorId?: UUID;
  requestId?: string;
  result: AccessResult;
  httpStatusCode?: number;
  errorMessage?: string;
  prism: PrismContext;
  metadata?: Record<string, unknown>;
}

export interface ConfigureGatePolicyCommand {
  stage: GatePolicy["stage"];
  isEnabled: boolean;
  minMaturityScore?: number;
  requiredApprovalDepartments?: ApprovalDepartment[];
  requireAssessment?: boolean;
  requireBusinessCaseArtifacts?: boolean;
  requireExecutiveDecision?: boolean;
}
