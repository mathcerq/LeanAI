export type PortalRole =
  | "PRODUCT_MANAGER"
  | "MARKETING_MANAGER"
  | "FINANCE_ANALYST"
  | "REGULATORY_ANALYST"
  | "TECH_ARCHITECT"
  | "EXECUTIVE_APPROVER"
  | "CONTRIBUTOR"
  | "VIEWER";

const routePermissions: Record<PortalRole, string[]> = {
  PRODUCT_MANAGER: ["/dashboard", "/my-initiatives", "/epics", "/approval-center", "/initiative-board", "/analytics", "/ai-advisor"],
  MARKETING_MANAGER: ["/dashboard", "/my-initiatives", "/epics", "/initiative-board", "/analytics", "/ai-advisor"],
  FINANCE_ANALYST: ["/dashboard", "/approval-center", "/epics", "/initiative-board", "/analytics", "/ai-advisor"],
  REGULATORY_ANALYST: ["/dashboard", "/approval-center", "/epics", "/initiative-board", "/analytics", "/ai-advisor"],
  TECH_ARCHITECT: ["/dashboard", "/approval-center", "/epics", "/initiative-board", "/analytics", "/ai-advisor"],
  EXECUTIVE_APPROVER: ["/dashboard", "/approval-center", "/epics", "/initiative-board", "/analytics", "/ai-advisor"],
  CONTRIBUTOR: ["/dashboard", "/my-initiatives", "/epics", "/initiative-board", "/ai-advisor"],
  VIEWER: ["/dashboard", "/initiative-board", "/analytics"],
};

const actionPermissions: Record<string, PortalRole[]> = {
  "initiative:create": ["PRODUCT_MANAGER", "MARKETING_MANAGER"],
  "initiative:edit": ["PRODUCT_MANAGER", "MARKETING_MANAGER", "CONTRIBUTOR"],
  "analysis:run": ["PRODUCT_MANAGER", "MARKETING_MANAGER", "TECH_ARCHITECT"],
  "business_case:generate": ["PRODUCT_MANAGER", "MARKETING_MANAGER", "FINANCE_ANALYST"],
  "approval:approve": ["FINANCE_ANALYST", "REGULATORY_ANALYST", "TECH_ARCHITECT", "EXECUTIVE_APPROVER"],
  "approval:reject": ["FINANCE_ANALYST", "REGULATORY_ANALYST", "TECH_ARCHITECT", "EXECUTIVE_APPROVER"],
  "initiative:join": ["PRODUCT_MANAGER", "MARKETING_MANAGER", "FINANCE_ANALYST", "REGULATORY_ANALYST", "TECH_ARCHITECT", "CONTRIBUTOR"],
};

export const canAccessRoute = (role: PortalRole, path: string): boolean => {
  const prefixes = routePermissions[role] ?? [];
  return prefixes.some((prefix) => path === prefix || path.startsWith(prefix + "/"));
};

export const canPerformAction = (role: PortalRole, action: string): boolean => {
  const allowed = actionPermissions[action];
  if (!allowed) return false;
  return allowed.includes(role);
};
