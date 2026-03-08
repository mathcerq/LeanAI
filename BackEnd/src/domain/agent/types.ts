import { UUID, Timestamp } from "../epic/types";

export type SessionStatus = "running" | "completed" | "failed" | "cancelled";
export type TaskStatus = "pending" | "running" | "completed" | "failed" | "skipped";
export type PlanStatus = "pending" | "executing" | "completed" | "failed";

export interface AgentSession {
  id: UUID;
  userId?: UUID;
  goal: string;
  context: Record<string, unknown>;
  status: SessionStatus;
  result?: Record<string, unknown>;
  errorMessage?: string;
  startedAt: Timestamp;
  completedAt?: Timestamp;
  createdAt: Timestamp;
}

export interface AgentTask {
  id: UUID;
  sessionId: UUID;
  taskType: string;
  description?: string;
  inputPayload: Record<string, unknown>;
  outputPayload?: Record<string, unknown>;
  status: TaskStatus;
  dependsOn: UUID[];
  stepOrder: number;
  errorMessage?: string;
  startedAt?: Timestamp;
  completedAt?: Timestamp;
  createdAt: Timestamp;
}

export interface ExecutionPlan {
  id: UUID;
  taskId: UUID;
  planDefinition: PlanDefinition;
  capabilitiesUsed: string[];
  skillsUsed: string[];
  status: PlanStatus;
  executionLog: ExecutionLogEntry[];
  startedAt?: Timestamp;
  completedAt?: Timestamp;
  createdAt: Timestamp;
}

export interface PlanStep {
  tool: string;
  args: Record<string, unknown>;
  description?: string;
  retryPolicy?: RetryPolicy;
  fallbackSkill?: string;
}

export interface PlanDefinition {
  steps: PlanStep[];
  strategy: "sequential" | "parallel";
}

export interface ExecutionLogEntry {
  step: number;
  tool: string;
  status: "success" | "error";
  result?: unknown;
  error?: string;
  durationMs: number;
  timestamp: Timestamp;
}

export type StepStatus = "pending" | "running" | "success" | "error" | "retrying";

export interface RetryPolicy {
  maxRetries: number;
  timeoutMs: number;
}

export interface ExecutionStep {
  id: UUID;
  planId: UUID;
  stepIndex: number;
  skillName: string;
  status: StepStatus;
  inputPayload: Record<string, unknown>;
  outputPayload?: Record<string, unknown>;
  errorMessage?: string;
  durationMs: number;
  retryCount: number;
  maxRetries: number;
  timeoutMs?: number;
  fallbackSkill?: string;
  createdAt: Timestamp;
}

export interface CapabilitySkillMapping {
  id: UUID;
  capabilityId: UUID;
  skillId: UUID;
  skillName: string;
  skillType: string;
  executionOrder: number;
  required: boolean;
  config: Record<string, unknown>;
}

export interface ResolvedCapability {
  capabilityId: UUID;
  capabilityName: string;
  retryPolicy: RetryPolicy;
  fallbackCapabilityId?: UUID;
  skills: CapabilitySkillMapping[];
}

export interface ExecuteAgentCommand {
  goal: string;
  context?: Record<string, unknown>;
  userId?: UUID;
  epicId?: UUID;
}

export interface AgentExecutionResult {
  sessionId: UUID;
  status: SessionStatus;
  tasks: AgentTask[];
  result?: Record<string, unknown>;
  message: string;
}
