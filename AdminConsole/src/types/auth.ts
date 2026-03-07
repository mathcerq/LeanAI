export type Role =
  | "SUPER_ADMIN"
  | "ADMIN"
  | "GOVERNANCE_MANAGER"
  | "AI_MANAGER"
  | "KNOWLEDGE_MANAGER"
  | "VIEWER";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  roles: string[];
}

export interface LoginResponse {
  token: string;
  user: AuthUser;
}
