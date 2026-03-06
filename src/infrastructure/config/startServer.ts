import { startNodeHttpServer } from "../../adapters/http/NodeHttpServerAdapter";
import { buildApp } from "./buildApp";
import { loadAuthConfigFromEnv } from "./AuthConfig";
import { buildAppPostgres } from "./buildAppPostgres";

const bool = (value: string | undefined, fallback = false): boolean => {
  if (!value) return fallback;
  return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
};

const storage = (process.env.APP_STORAGE ?? "memory").toLowerCase();
if (storage === "postgres" && !process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required when APP_STORAGE=postgres");
}

const app = storage === "postgres" ? buildAppPostgres(process.env.DATABASE_URL as string) : buildApp();
const port = Number(process.env.PORT ?? 3000);
const auth = loadAuthConfigFromEnv(process.env);
const v2PreviewEnabled = bool(process.env.V2_PREVIEW_ENABLED, false);
const readinessCheck =
  "db" in app
    ? async () => {
        await app.db.ping();
      }
    : undefined;

if (auth.enabled && Object.keys(auth.keys).length === 0) {
  throw new Error("AUTH_ENABLED=true requires AUTH_API_KEYS (format: key:ROLE,key2:ROLE)");
}

const server = startNodeHttpServer(app.http, {
  port,
  auth,
  v2PreviewEnabled,
  v2Handlers: app.httpV2,
  readinessCheck,
});

const shutdown = async () => {
  server.close();
  if ("db" in app) {
    await app.db.close();
  }
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
