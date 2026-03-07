const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type ValidationResult<T> = { ok: true; value: T } | { ok: false; message: string };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isArray = (value: unknown): value is unknown[] => Array.isArray(value);

const str = (obj: Record<string, unknown>, key: string, required = false): string | undefined => {
  const value = obj[key];
  if (value === undefined || value === null) {
    if (required) throw new Error(`'${key}' is required`);
    return undefined;
  }
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`'${key}' must be a non-empty string`);
  }
  return value;
};

const enumStr = <T extends string>(
  obj: Record<string, unknown>,
  key: string,
  values: readonly T[],
  required = false,
): T | undefined => {
  const value = str(obj, key, required);
  if (value === undefined) return undefined;
  if (!values.includes(value as T)) throw new Error(`'${key}' has invalid value`);
  return value as T;
};

const uuid = (obj: Record<string, unknown>, key: string, required = false): string | undefined => {
  const value = str(obj, key, required);
  if (value === undefined) return undefined;
  if (!UUID_REGEX.test(value)) throw new Error(`'${key}' must be a valid uuid`);
  return value;
};

const numberField = (obj: Record<string, unknown>, key: string, required = false): number | undefined => {
  const value = obj[key];
  if (value === undefined || value === null) {
    if (required) throw new Error(`'${key}' is required`);
    return undefined;
  }
  if (typeof value !== "number" || Number.isNaN(value)) throw new Error(`'${key}' must be a number`);
  return value;
};

const boolField = (obj: Record<string, unknown>, key: string, required = false): boolean | undefined => {
  const value = obj[key];
  if (value === undefined || value === null) {
    if (required) throw new Error(`'${key}' is required`);
    return undefined;
  }
  if (typeof value !== "boolean") throw new Error(`'${key}' must be a boolean`);
  return value;
};

const enumArray = <T extends string>(
  obj: Record<string, unknown>,
  key: string,
  values: readonly T[],
): T[] | undefined => {
  const raw = obj[key];
  if (raw === undefined || raw === null) return undefined;
  if (!isArray(raw)) throw new Error(`'${key}' must be an array`);
  const result: T[] = [];
  for (const item of raw) {
    if (typeof item !== "string" || !values.includes(item as T)) {
      throw new Error(`'${key}' has invalid value`);
    }
    result.push(item as T);
  }
  return result;
};

const objectField = (obj: Record<string, unknown>, key: string, required = false): Record<string, unknown> | undefined => {
  const value = obj[key];
  if (value === undefined || value === null) {
    if (required) throw new Error(`'${key}' is required`);
    return undefined;
  }
  if (!isObject(value)) throw new Error(`'${key}' must be an object`);
  return value;
};

const validate = <T>(body: unknown, parser: (obj: Record<string, unknown>) => T): ValidationResult<T> => {
  try {
    if (!isObject(body)) throw new Error("body must be an object");
    return { ok: true, value: parser(body) };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "invalid payload" };
  }
};

const APPROVAL_DEPARTMENTS = ["REGULATORY", "FINANCIAL", "COMPLIANCE", "PRODUCT"] as const;
const APPROVAL_STATUSES = ["PENDING", "APPROVED", "REJECTED", "REQUEST_CHANGES"] as const;
const GATE_STAGES = [
  "IDEA",
  "STRUCTURE",
  "AI_ANALYSIS",
  "BUSINESS_CASE",
  "GOVERNANCE",
  "DECISION",
  "INITIATIVE_BOARD",
] as const;
const DECISIONS = ["APPROVED", "REJECTED", "REWORK"] as const;
const COLLABORATION_STAGES = ["DISCOVERY", "SCOPING", "EXECUTION", "OPERATIONS"] as const;
const RESOURCE_TYPES = ["LLM", "PUBLIC_API", "PRIVATE_API", "WEBHOOK", "VECTOR_DB", "OTHER"] as const;
const AUTH_TYPES = ["NONE", "API_KEY", "BASIC", "BEARER_TOKEN", "OAUTH2", "MTLS", "CUSTOM"] as const;
const ACCESS_RESULTS = ["SUCCESS", "ERROR", "DENIED"] as const;
const PRISM_RISKS = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
const PRISM_DECISIONS = ["ALLOW", "DENY", "CHALLENGE", "REVIEW"] as const;

export const validateCreateEpicRequest = (body: unknown) =>
  validate(body, (obj) => ({
    title: str(obj, "title", true) as string,
    description: str(obj, "description", true) as string,
    market_opportunity: str(obj, "market_opportunity"),
    customer_problem: str(obj, "customer_problem"),
    strategy_alignment: str(obj, "strategy_alignment"),
  }));

export const validateApprovalRequest = (body: unknown) =>
  validate(body, (obj) => ({
    department: enumStr(obj, "department", APPROVAL_DEPARTMENTS, true) as (typeof APPROVAL_DEPARTMENTS)[number],
    status: enumStr(obj, "status", APPROVAL_STATUSES, true) as (typeof APPROVAL_STATUSES)[number],
    comments: str(obj, "comments"),
  }));

export const validateDecisionRequest = (body: unknown) =>
  validate(body, (obj) => ({
    decision: enumStr(obj, "decision", DECISIONS, true) as (typeof DECISIONS)[number],
    comments: str(obj, "comments"),
  }));

export const validateJoinInitiativeRequest = (body: unknown) =>
  validate(body, (obj) => ({
    team_id: uuid(obj, "team_id", true) as string,
    stage: enumStr(obj, "stage", COLLABORATION_STAGES, true) as (typeof COLLABORATION_STAGES)[number],
  }));

export const validateStructureEpicRequest = (body: unknown) =>
  validate(body, (obj) => ({
    market_opportunity: str(obj, "market_opportunity"),
    customer_problem: str(obj, "customer_problem"),
    strategy_alignment: str(obj, "strategy_alignment"),
  }));

export const validateConfigureGatePolicyRequest = (body: unknown) =>
  validate(body, (obj) => ({
    stage: enumStr(obj, "stage", GATE_STAGES, true) as (typeof GATE_STAGES)[number],
    is_enabled: boolField(obj, "is_enabled", true) as boolean,
    min_maturity_score: numberField(obj, "min_maturity_score"),
    required_approval_departments: enumArray(obj, "required_approval_departments", APPROVAL_DEPARTMENTS),
    require_assessment: boolField(obj, "require_assessment"),
    require_business_case_artifacts: boolField(obj, "require_business_case_artifacts"),
    require_executive_decision: boolField(obj, "require_executive_decision"),
  }));

export const validateRegisterTeamRequest = (body: unknown) =>
  validate(body, (obj) => ({
    name: str(obj, "name", true) as string,
    department: str(obj, "department", true) as string,
  }));

export const validateProvideAiFeedbackRequest = (body: unknown) =>
  validate(body, (obj) => ({
    feedback_text: str(obj, "feedback_text", true) as string,
    provided_by: uuid(obj, "provided_by"),
  }));

export const validateCreateKnowledgeItemRequest = (body: unknown) =>
  validate(body, (obj) => ({
    title: str(obj, "title", true) as string,
    content: str(obj, "content", true) as string,
    source: str(obj, "source"),
  }));

export const validateRegisterResourceRequest = (body: unknown) =>
  validate(body, (obj) => ({
    name: str(obj, "name", true) as string,
    type: enumStr(obj, "type", RESOURCE_TYPES, true) as (typeof RESOURCE_TYPES)[number],
    base_url: str(obj, "base_url", true) as string,
    auth_type: enumStr(obj, "auth_type", AUTH_TYPES, true) as (typeof AUTH_TYPES)[number],
    auth_config: objectField(obj, "auth_config"),
    description: str(obj, "description"),
  }));

export const validateRegisterServiceRequest = (body: unknown) =>
  validate(body, (obj) => ({
    name: str(obj, "name", true) as string,
    description: str(obj, "description"),
    owner_team: str(obj, "owner_team"),
  }));

export const validateLinkServiceResourceRequest = (body: unknown) =>
  validate(body, (obj) => ({
    service_id: uuid(obj, "service_id", true) as string,
    resource_id: uuid(obj, "resource_id", true) as string,
    purpose: str(obj, "purpose", true) as string,
  }));

export const validateRecordResourceAccessRequest = (body: unknown) =>
  validate(body, (obj) => {
    const prism = objectField(obj, "prism", true) as Record<string, unknown>;
    return {
      service_id: uuid(obj, "service_id", true) as string,
      resource_id: uuid(obj, "resource_id", true) as string,
      operation: str(obj, "operation", true) as string,
      actor_id: uuid(obj, "actor_id"),
      request_id: str(obj, "request_id"),
      result: enumStr(obj, "result", ACCESS_RESULTS, true) as (typeof ACCESS_RESULTS)[number],
      http_status_code: numberField(obj, "http_status_code"),
      error_message: str(obj, "error_message"),
      prism: {
        purpose: str(prism, "purpose", true) as string,
        data_classification: str(prism, "data_classification", true) as string,
        legal_basis: str(prism, "legal_basis"),
        risk_level: enumStr(prism, "risk_level", PRISM_RISKS, true) as (typeof PRISM_RISKS)[number],
        decision: enumStr(prism, "decision", PRISM_DECISIONS, true) as (typeof PRISM_DECISIONS)[number],
        policy_version: str(prism, "policy_version", true) as string,
        justification: str(prism, "justification"),
      },
      metadata: objectField(obj, "metadata"),
    };
  });

export const validateUuidParam = (value: string): ValidationResult<string> => {
  if (!UUID_REGEX.test(value)) return { ok: false, message: "path id must be a valid uuid" };
  return { ok: true, value };
};

// --- Auth & Identity validators ---

export const validateRegisterRequest = (body: unknown) =>
  validate(body, (obj) => ({
    name: str(obj, "name", true) as string,
    email: str(obj, "email", true) as string,
    password: str(obj, "password", true) as string,
    role: str(obj, "role"),
  }));

export const validateLoginRequest = (body: unknown) =>
  validate(body, (obj) => ({
    email: str(obj, "email", true) as string,
    password: str(obj, "password", true) as string,
  }));

export const validateChangePasswordRequest = (body: unknown) =>
  validate(body, (obj) => ({
    current_password: str(obj, "current_password", true) as string,
    new_password: str(obj, "new_password", true) as string,
  }));

export const validateUpdateProfileRequest = (body: unknown) =>
  validate(body, (obj) => ({
    name: str(obj, "name"),
    email: str(obj, "email"),
  }));

const USER_STATUSES = ["ACTIVE", "INVITED", "BLOCKED"] as const;

export const validateCreateUserRequest = (body: unknown) =>
  validate(body, (obj) => ({
    name: str(obj, "name", true) as string,
    email: str(obj, "email", true) as string,
    password: str(obj, "password", true) as string,
    role: str(obj, "role"),
    status: enumStr(obj, "status", USER_STATUSES),
  }));

export const validateUpdateUserRequest = (body: unknown) =>
  validate(body, (obj) => ({
    name: str(obj, "name"),
    email: str(obj, "email"),
    status: enumStr(obj, "status", USER_STATUSES),
  }));

export const validateCreateRoleRequest = (body: unknown) =>
  validate(body, (obj) => {
    const name = str(obj, "name", true) as string;
    const permsRaw = obj["permissions"];
    if (!isArray(permsRaw)) throw new Error("'permissions' must be an array");
    const permissions = permsRaw.map((item) => {
      if (typeof item !== "string") throw new Error("each permission must be a string");
      return item;
    });
    return { name, permissions };
  });

export const validateAssignRoleRequest = (body: unknown) =>
  validate(body, (obj) => ({
    role_name: str(obj, "role_name", true) as string,
  }));
