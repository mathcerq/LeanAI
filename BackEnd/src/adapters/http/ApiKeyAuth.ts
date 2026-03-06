export type AuthRole = "ADMIN" | "AUDITOR" | "SERVICE" | "USER";

export interface AuthContext {
  principal: string;
  role: AuthRole;
}

export interface ApiKeyAuthOptions {
  enabled: boolean;
  keys: Record<string, AuthRole>;
}

export interface ApiKeyAuthorizer {
  isEnabled(): boolean;
  authenticate(headers: Record<string, string | string[] | undefined>): AuthContext | null;
  authorize(context: AuthContext | null, allowedRoles: AuthRole[]): "ok" | "unauthenticated" | "forbidden";
}

const normalize = (value: string | string[] | undefined): string | undefined => {
  if (Array.isArray(value)) return value[0];
  return value;
};

export const createApiKeyAuthorizer = (options: ApiKeyAuthOptions): ApiKeyAuthorizer => {
  return {
    isEnabled(): boolean {
      return options.enabled;
    },

    authenticate(headers: Record<string, string | string[] | undefined>): AuthContext | null {
      if (!options.enabled) {
        return { principal: "anonymous", role: "ADMIN" };
      }

      const apiKey = normalize(headers["x-api-key"]) ?? normalize(headers["authorization"])?.replace(/^ApiKey\s+/i, "");
      if (!apiKey) return null;

      const role = options.keys[apiKey];
      if (!role) return null;

      return { principal: "api-key", role };
    },

    authorize(context: AuthContext | null, allowedRoles: AuthRole[]): "ok" | "unauthenticated" | "forbidden" {
      if (!options.enabled) return "ok";
      if (!context) return "unauthenticated";
      if (!allowedRoles.includes(context.role)) return "forbidden";
      return "ok";
    },
  };
};
