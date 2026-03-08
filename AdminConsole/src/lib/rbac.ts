import type { Role } from "@/types/auth";

const allowByPrefix: Record<Role, string[]> = {
  SUPER_ADMIN: ["/"],
  ADMIN: ["/dashboard", "/identity", "/governance", "/ai", "/knowledge", "/workflow", "/taxonomy", "/initiatives", "/system", "/settings"],
  GOVERNANCE_MANAGER: ["/dashboard", "/governance", "/workflow", "/system", "/initiatives"],
  AI_MANAGER: ["/dashboard", "/ai", "/knowledge", "/system"],
  KNOWLEDGE_MANAGER: ["/dashboard", "/knowledge", "/taxonomy", "/system"],
  VIEWER: ["/dashboard", "/initiatives/board", "/system/health", "/system/metrics"],
};

export const canAccessRoute = (role: Role, path: string): boolean => {
  if (role === "SUPER_ADMIN") return true;
  const prefixes = allowByPrefix[role] ?? [];
  return prefixes.some((prefix) => path === prefix || path.startsWith(prefix + "/"));
};
