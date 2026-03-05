import { AuthRole } from "../../adapters/http/ApiKeyAuth";

export interface AuthConfig {
  enabled: boolean;
  keys: Record<string, AuthRole>;
}

const parseBoolean = (value: string | undefined, fallback: boolean): boolean => {
  if (!value) return fallback;
  return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
};

const parsePair = (entry: string): { key: string; role: AuthRole } | null => {
  const [rawKey, rawRole] = entry.split(":");
  if (!rawKey || !rawRole) return null;

  const key = rawKey.trim();
  const role = rawRole.trim().toUpperCase();
  if (!key) return null;
  if (!["ADMIN", "AUDITOR", "SERVICE", "USER"].includes(role)) return null;

  return { key, role: role as AuthRole };
};

export const loadAuthConfigFromEnv = (env: NodeJS.ProcessEnv): AuthConfig => {
  const enabled = parseBoolean(env.AUTH_ENABLED, false);
  const keysRaw = env.AUTH_API_KEYS ?? "";

  const keys: Record<string, AuthRole> = {};
  for (const token of keysRaw.split(",")) {
    const pair = parsePair(token.trim());
    if (!pair) continue;
    keys[pair.key] = pair.role;
  }

  return { enabled, keys };
};
