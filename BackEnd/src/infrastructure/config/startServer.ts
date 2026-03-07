import { startNodeHttpServer } from "../../adapters/http/NodeHttpServerAdapter";
import { buildApp } from "./buildApp";
import { loadAuthConfigFromEnv } from "./AuthConfig";
import { buildAppPostgres } from "./buildAppPostgres";

const storage = (process.env.APP_STORAGE ?? "memory").toLowerCase();
if (storage === "postgres" && !process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required when APP_STORAGE=postgres");
}

const jwtSecret = process.env.JWT_SECRET ?? "leanai-dev-secret";
const app = storage === "postgres" ? buildAppPostgres(process.env.DATABASE_URL as string, jwtSecret) : buildApp();
const port = Number(process.env.PORT ?? 3000);
const auth = loadAuthConfigFromEnv(process.env);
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
  readinessCheck,
  jwtSecret,
  authHandlers: "authHttp" in app ? (app as any).authHttp : undefined,
  identityHandlers: "identityHttp" in app ? (app as any).identityHttp : undefined,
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
