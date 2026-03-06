import { Timestamp, UUID } from "../epic/types";

export enum ApprovalStatus {
  PENDING = "PENDING",
  APPROVED = "APPROVED",
  REJECTED = "REJECTED",
  REQUEST_CHANGES = "REQUEST_CHANGES",
}

export enum ApprovalDepartment {
  REGULATORY = "REGULATORY",
  FINANCIAL = "FINANCIAL",
  COMPLIANCE = "COMPLIANCE",
  PRODUCT = "PRODUCT",
}

export interface Approval {
  id: UUID;
  epicId: UUID;
  department: ApprovalDepartment;
  status: ApprovalStatus;
  comments?: string;
  approvedBy?: UUID;
  approvedAt?: Timestamp;
}
