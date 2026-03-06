# External Integrations

**Analysis Date:** 2026-03-06

## Integration Architecture

All external integrations follow a **ports and adapters** pattern. Each integration has:
1. A port interface in `BackEnd/src/ports/integrations/index.ts`
2. A real HTTP adapter in `BackEnd/src/adapters/{service}/`
3. A mock/in-memory adapter for development
4. A feature flag (`*_ENABLED=true`) to toggle between real and mock

Integration wiring happens in `BackEnd/src/infrastructure/config/IntegrationFactory.ts`.

## APIs & External Services

**OpenAI (AI Assessment):**
- Purpose: AI-powered governance assessment of epics (scoring, recommendations, findings)
- Port: `AiAssessmentPort` in `BackEnd/src/ports/integrations/index.ts`
- Real adapter: `BackEnd/src/adapters/ai/OpenAiAssessmentAdapter.ts`
- Mock adapter: `BackEnd/src/adapters/ai/MockAiAssessmentAdapter.ts`
- API endpoint: `POST {baseUrl}/v1/chat/completions` (OpenAI-compatible)
- Default model: `gpt-4.1-mini`
- Auth: Bearer token via `OPENAI_API_KEY`
- Timeout: 20s default
- Feature flag: `LLM_ENABLED=true`
- Env vars:
  - `OPENAI_API_KEY` (required when enabled)
  - `OPENAI_MODEL` (optional, default `gpt-4.1-mini`)
  - `OPENAI_BASE_URL` (optional, default `https://api.openai.com`, supports OpenAI-compatible APIs)

**Jira (Project Management):**
- Purpose: Create epics and stories in Jira when initiatives are published
- Port: `JiraIntegrationPort` in `BackEnd/src/ports/integrations/index.ts`
- Real adapter: `BackEnd/src/adapters/jira/JiraHttpIntegrationAdapter.ts`
- Mock adapter: `BackEnd/src/adapters/jira/MockJiraIntegrationAdapter.ts`
- API endpoint: `POST {baseUrl}/rest/api/3/issue` (Jira Cloud REST API v3)
- Auth: Basic auth (`email:apiToken` base64 encoded)
- Timeout: 15s default
- Feature flag: `JIRA_ENABLED=true`
- Env vars:
  - `JIRA_BASE_URL` (required when enabled)
  - `JIRA_PROJECT_KEY` (required when enabled)
  - `JIRA_EMAIL` (required when enabled)
  - `JIRA_API_TOKEN` (required when enabled)
- Operations:
  - `createEpic()` - Creates a Jira Epic issue
  - `createStories()` - Creates Discovery + Delivery Story issues under a parent epic

**Vector Knowledge Store:**
- Purpose: Upsert knowledge items into an external vector database for semantic search
- Port: `VectorKnowledgePort` in `BackEnd/src/ports/integrations/index.ts`
- Real adapter: `BackEnd/src/adapters/vector/HttpVectorKnowledgeAdapter.ts`
- Mock adapter: `BackEnd/src/adapters/vector/InMemoryVectorKnowledgeAdapter.ts`
- API endpoint: `POST {endpoint}` (generic HTTP endpoint, vendor-agnostic)
- Auth: Optional Bearer token via `VECTOR_API_KEY`
- Timeout: 10s default
- Feature flag: `VECTOR_ENABLED=true`
- Env vars:
  - `VECTOR_UPSERT_URL` (required when enabled)
  - `VECTOR_API_KEY` (optional)
- Payload format: `{ id, text, metadata: { title, source } }`

**Webhook Event Bus:**
- Purpose: Publish domain events to an external webhook endpoint
- Port: `EventBusPort` in `BackEnd/src/ports/integrations/index.ts`
- Real adapter: `BackEnd/src/adapters/eventbus/WebhookEventBusAdapter.ts`
- Mock adapter: `BackEnd/src/adapters/eventbus/InMemoryEventBusAdapter.ts`
- API endpoint: `POST {endpoint}` (generic HTTP webhook)
- Auth: Optional Bearer token via `EVENTBUS_WEBHOOK_TOKEN`
- Timeout: 10s default
- Feature flag: `EVENTBUS_WEBHOOK_ENABLED=true`
- Env vars:
  - `EVENTBUS_WEBHOOK_URL` (required when enabled)
  - `EVENTBUS_WEBHOOK_TOKEN` (optional)
- Payload format: `{ name, occurredAt, payload }`

## Data Storage

**Database:**
- PostgreSQL 16 (Alpine image via Docker)
- Connection: `DATABASE_URL` env var (postgres connection string)
- Client: Raw `pg` library via `BackEnd/src/infrastructure/database/PostgresClient.ts` (connection pool)
- No ORM - direct SQL queries via `Pool.query()`
- Migrations: Raw SQL files applied sequentially in `BackEnd/db/migrations/`
  - `001_mpc_1_0_init.sql` - Core schema
  - `002_resource_registry_prism.sql` - Resource registry tables
  - `003_governance_and_learning_enhancements.sql` - Governance enhancements
- Migration runner: Docker container runs `psql` against each `.sql` file (see `BackEnd/docker-compose.yml` migrate service)
- Alternative: In-memory repositories for development without DB (`APP_STORAGE=memory`)
  - Located in `BackEnd/src/adapters/database/inmemory/InMemoryRepositories.ts`

**File Storage:**
- None detected (no file upload/storage integration)

**Caching:**
- None detected

## Authentication & Identity

**Backend API Auth:**
- Custom API key-based authentication
- Implementation: `BackEnd/src/adapters/http/ApiKeyAuth.ts`
- Config: `BackEnd/src/infrastructure/config/AuthConfig.ts`
- Roles: `ADMIN`, `AUDITOR`, `SERVICE`, `USER`
- API key format: `key:ROLE,key2:ROLE` in `AUTH_API_KEYS` env var
- Auth header: `x-api-key` header or `Authorization: ApiKey {key}`
- Feature flag: `AUTH_ENABLED=true` (disabled by default, all requests get ADMIN role)
- No user database, no sessions, no JWT - purely static API key mapping

**Frontend Auth:**
- Stub/mock session only - no real authentication
- LeanAIProduct: `LeanAIProduct/src/lib/auth/session.ts` - hardcoded `demo-user` session
- Role set via `NEXT_PUBLIC_DEFAULT_ROLE` env var
- RBAC module: `LeanAIProduct/src/lib/rbac/`
- API key passed via `NEXT_PUBLIC_API_KEY` in `x-api-key` header (`LeanAIProduct/src/lib/api/client.ts`)

## Monitoring & Observability

**Error Tracking:**
- None (no Sentry, Datadog, or similar)

**Logs:**
- Structured JSON logging to stdout via `console.log/warn/error`
- Format: `{ level, message, ...data }` (see `BackEnd/src/adapters/http/NodeHttpServerAdapter.ts`)
- Request logging includes: `requestId`, `method`, `path`, `status`, `durationMs`, `role`
- Request ID: `x-request-id` header or auto-generated UUID

**Health Checks:**
- `GET /health/live` - Liveness probe (always returns 200)
- `GET /health/ready` - Readiness probe (checks database connectivity when using postgres)

## CI/CD & Deployment

**Hosting:**
- Docker containers (no specific cloud platform detected)
- Container registry: GitHub Container Registry (ghcr.io)

**CI Pipelines:**

BackEnd:
- `BackEnd/.github/workflows/ci.yml` - Lint, typecheck, test on push/PR
- `BackEnd/.github/workflows/cd.yml` - Build and push Docker image to GHCR on main/tags

AdminConsole:
- `.github/workflows/frontend-ci.yml` - CI for AdminConsole
- `.github/workflows/frontend-cd.yml` - CD for AdminConsole

LeanAIProduct:
- `.github/workflows/leanai-product-ci.yml` - CI for product portal
- `.github/workflows/leanai-product-cd.yml` - CD for product portal

**Docker Images:**
- Backend: `ghcr.io/maxcardoso-git/leanai` (tags: branch, tag, sha, latest)
- Frontends: Multi-stage builds with Next.js standalone output

## Frontend-to-Backend Communication

**API Client:**
- Custom `apiFetch()` wrapper using native `fetch` in `LeanAIProduct/src/lib/api/client.ts`
- Base URL: `NEXT_PUBLIC_API_BASE_URL` (default `http://localhost:3000`)
- API key injected via `x-api-key` header from `NEXT_PUBLIC_API_KEY`
- Typed API methods in `LeanAIProduct/src/lib/api/portal-api.ts`
- OpenAPI codegen available but generated output is currently empty (`LeanAIProduct/src/lib/api/generated/index.ts` exports nothing)

## Environment Configuration

**Required env vars (BackEnd - production):**
- `DATABASE_URL` - PostgreSQL connection string (when `APP_STORAGE=postgres`)
- `APP_STORAGE` - `postgres` or `memory` (default: `memory`)
- `PORT` - HTTP port (default: `3000`)

**Optional env vars (BackEnd):**
- `AUTH_ENABLED` / `AUTH_API_KEYS` - API key auth
- `LLM_ENABLED` / `OPENAI_API_KEY` / `OPENAI_MODEL` / `OPENAI_BASE_URL` - AI assessment
- `JIRA_ENABLED` / `JIRA_BASE_URL` / `JIRA_PROJECT_KEY` / `JIRA_EMAIL` / `JIRA_API_TOKEN` - Jira sync
- `VECTOR_ENABLED` / `VECTOR_UPSERT_URL` / `VECTOR_API_KEY` - Vector DB
- `EVENTBUS_WEBHOOK_ENABLED` / `EVENTBUS_WEBHOOK_URL` / `EVENTBUS_WEBHOOK_TOKEN` - Event webhook

**Required env vars (Frontends):**
- `NEXT_PUBLIC_API_BASE_URL` - Backend API URL

**Optional env vars (Frontends):**
- `NEXT_PUBLIC_DEFAULT_ROLE` - Default user role (AdminConsole: `ADMIN`, LeanAIProduct: `PRODUCT_MANAGER`)
- `NEXT_PUBLIC_API_KEY` - API key for backend auth

**Secrets location:**
- `.env` files (gitignored, created from `.env.example` templates)
- GitHub Actions secrets for CI/CD (`GITHUB_TOKEN` for GHCR)

## Webhooks & Callbacks

**Incoming:**
- None detected (no webhook receiver endpoints)

**Outgoing:**
- Event bus webhook: Publishes domain events to `EVENTBUS_WEBHOOK_URL` when enabled
- Events published on: epic submission, AI assessment, decisions, initiative publishing, team joins, gate policy changes, knowledge item creation, AI feedback

---

*Integration audit: 2026-03-06*
