# Codebase Concerns

**Analysis Date:** 2026-03-06

## Tech Debt

**Pervasive `any` casts in Postgres row mapping:**
- Issue: Every row mapper in the Postgres adapter uses `(row: any)` instead of typed row results. Validated request bodies are also cast with `as any` throughout the HTTP adapter.
- Files: `BackEnd/src/adapters/database/postgres/PostgresRepositories.ts` (16 mapper functions, lines 33-179), `BackEnd/src/adapters/http/NodeHttpServerAdapter.ts` (12 occurrences of `validated.value as any`)
- Impact: No compile-time guarantee that database columns match domain types. Schema drift (e.g., renamed column) silently produces `undefined` fields at runtime instead of a build error.
- Fix approach: Define typed row interfaces (e.g., `EpicRow`) matching the SQL schema. Replace `(row: any)` with `(row: EpicRow)`. Remove `as any` casts from handler calls by aligning validator return types with handler parameter types.

**Mock data hardcoded in production portal code:**
- Issue: The LeanAIProduct portal uses `mock-adapters.ts` for taxonomy, approval queue, activity timeline, and documents. These mocks are imported directly in page components and hooks, not behind a feature flag or API call.
- Files: `LeanAIProduct/src/lib/api/mock-adapters.ts`, `LeanAIProduct/app/(portal)/dashboard/page.tsx` (line 14, 61), `LeanAIProduct/app/(portal)/my-initiatives/page.tsx` (line 13, 86-87), `LeanAIProduct/app/(portal)/epics/[epicId]/page.tsx` (line 24, 44), `LeanAIProduct/src/features/documents/useDocuments.ts` (line 4, 15), `LeanAIProduct/src/features/approvals/useApprovalCenter.ts` (line 5, 11), `LeanAIProduct/src/components/workspace/OverviewForm.tsx` (line 8, 69-137), `LeanAIProduct/src/components/workspace/ActivityTimeline.tsx` (line 1, 8), `LeanAIProduct/src/components/workspace/DocumentsPanel.tsx` (line 5, 16)
- Impact: Users see static/fake data in production. Approval queue is fabricated from epics rather than reflecting real approvals. Taxonomy values are not configurable. Documents are never actually persisted.
- Fix approach: Build backend API endpoints for taxonomy, approval queue, activity timeline, and document management. Replace mock imports with `useQuery` hooks calling real endpoints.

**Documents feature is entirely client-side:**
- Issue: `useDocuments` hook stores documents in React state only. `appendFiles` creates metadata objects but never uploads file content. No backend endpoint exists for document storage.
- Files: `LeanAIProduct/src/features/documents/useDocuments.ts`, `LeanAIProduct/src/components/workspace/DocumentsPanel.tsx`
- Impact: Documents are lost on page refresh. File upload UI is non-functional. Users may believe files are saved when they are not.
- Fix approach: Implement a backend document storage service (S3/local filesystem), create upload/list/delete API endpoints, replace `useState` with `useQuery`/`useMutation`.

**Generated API client is empty:**
- Issue: `LeanAIProduct/src/lib/api/generated/index.ts` exports nothing (`export {};`). The generated client directory contains only a README and the empty index file.
- Files: `LeanAIProduct/src/lib/api/generated/index.ts`, `LeanAIProduct/src/lib/api/generated/README.md`
- Impact: The API client was likely intended to be auto-generated from an OpenAPI spec but was never set up. The hand-written `portal-api.ts` duplicates type definitions and endpoint paths manually.
- Fix approach: Either remove the `generated/` directory or implement OpenAPI spec generation from the backend and auto-generate the client.

**Monolithic HTTP router:**
- Issue: `NodeHttpServerAdapter.ts` is a single 424-line function containing all route definitions as nested `if` statements. No router abstraction, no middleware pipeline.
- Files: `BackEnd/src/adapters/http/NodeHttpServerAdapter.ts`
- Impact: Adding new routes increases cognitive complexity. Auth guard application is manual and error-prone (see Security section). Route ordering matters but is implicit.
- Fix approach: Extract route definitions into a declarative route table or adopt a lightweight router. Apply auth middleware at the route-definition level rather than inline.

**Monolithic Postgres repository file:**
- Issue: All 16 repository implementations live in a single 763-line file.
- Files: `BackEnd/src/adapters/database/postgres/PostgresRepositories.ts`
- Impact: High merge conflict probability. Difficult to reason about individual repository concerns.
- Fix approach: Split into one file per repository (e.g., `PostgresEpicRepository.ts`, `PostgresTeamRepository.ts`).

## Security Considerations

**Core epic/initiative routes lack authorization guards:**
- Risk: The first 12 routes (create epic, list epics, get epic, structure epic, run AI assessment, get assessment, generate business case, list artifacts, submit approval, record decision, list initiatives, join initiative) have NO `guard()` calls. When `AUTH_ENABLED=true`, any valid API key regardless of role can access these endpoints.
- Files: `BackEnd/src/adapters/http/NodeHttpServerAdapter.ts` (lines 140-249)
- Current mitigation: `AUTH_ENABLED` defaults to `false` in `.env.example`, so all routes are open by default in development.
- Recommendations: Add `guard()` calls with appropriate role restrictions to all epic and initiative routes. Ensure `AUTH_ENABLED=true` is enforced in production deployments.

**No CORS configuration:**
- Risk: The raw `node:http` server has no CORS headers. Browser-based frontends (LeanAIProduct, AdminConsole) making cross-origin requests may fail or be exploitable depending on deployment topology.
- Files: `BackEnd/src/adapters/http/NodeHttpServerAdapter.ts`
- Current mitigation: None detected. Likely works only when frontend and backend are served from the same origin or behind a reverse proxy.
- Recommendations: Add CORS middleware with explicit allowed origins. Configure differently for development vs production.

**No rate limiting or request size limits:**
- Risk: The `parseJsonBody` function reads the entire request body into memory with no size cap. No rate limiting exists on any endpoint. AI assessment and business case generation endpoints can trigger expensive OpenAI API calls.
- Files: `BackEnd/src/adapters/http/NodeHttpServerAdapter.ts` (lines 37-50)
- Current mitigation: None.
- Recommendations: Add `Content-Length` check and streaming body size limit. Add rate limiting per API key, especially on AI-related endpoints.

**Frontend auth is simulated, not real:**
- Risk: Portal authentication is a hardcoded `defaultSession` object with `userId: "demo-user"`. The role is set via `NEXT_PUBLIC_DEFAULT_ROLE` env var and can be freely changed in the Zustand store (persisted to localStorage). RBAC checks (`canAccessRoute`, `canPerformAction`) run entirely client-side.
- Files: `LeanAIProduct/src/lib/auth/session.ts`, `LeanAIProduct/src/lib/rbac/roles.ts`, `LeanAIProduct/src/stores/portal-store.ts`
- Current mitigation: None. Any user can switch roles in browser dev tools by modifying localStorage.
- Recommendations: Implement real authentication (OAuth2, SSO, or similar). Move authorization checks to the backend. Use the frontend RBAC only for UI visibility, not security enforcement.

**API keys exposed in client-side env vars:**
- Risk: `NEXT_PUBLIC_API_KEY` is a client-side environment variable, meaning the API key is embedded in the browser bundle and visible to any user.
- Files: `LeanAIProduct/src/lib/api/client.ts` (line 2), `LeanAIProduct/.env.example`, `AdminConsole/src/lib/api/client.ts`
- Current mitigation: The key is optional and blank by default.
- Recommendations: Use a backend-for-frontend (BFF) pattern or session-based auth so API keys are never exposed to the browser.

## Performance Bottlenecks

**Unbounded SELECT queries with no pagination:**
- Problem: All list endpoints (`listEpics`, `listInitiatives`, `listTeams`, `listResources`, `listServices`, `listKnowledgeItems`, `listResourceAccessLogs`) fetch all rows with no LIMIT, OFFSET, or cursor-based pagination.
- Files: `BackEnd/src/adapters/database/postgres/PostgresRepositories.ts` (lines 245, 378, 471, 547, 593, 640, 668, 699)
- Cause: Repository interfaces do not accept pagination parameters. SQL queries use `SELECT *` with `ORDER BY` but no `LIMIT`.
- Improvement path: Add pagination parameters to repository port interfaces. Add `LIMIT`/`OFFSET` (or keyset pagination) to all list queries. Expose `?page=&limit=` query params on HTTP endpoints.

**OpenAI adapter has no retry or circuit breaker:**
- Problem: The OpenAI assessment adapter makes a single HTTP request with a 20-second timeout. On failure, it throws immediately with no retry.
- Files: `BackEnd/src/adapters/ai/OpenAiAssessmentAdapter.ts`
- Cause: Simple implementation without resilience patterns.
- Improvement path: Add exponential backoff retry (2-3 attempts). Add circuit breaker to avoid hammering a down OpenAI service. Consider async processing with status polling for long-running assessments.

**Frontend fetches all epics on every dashboard load:**
- Problem: Dashboard, my-initiatives, and epic detail pages all independently call `listEpics()` which returns the full epic list. Mock approval queue is derived client-side from the full epic array.
- Files: `LeanAIProduct/src/features/epics/useEpics.ts`, `LeanAIProduct/app/(portal)/dashboard/page.tsx`
- Cause: No server-side filtering or dedicated summary endpoints.
- Improvement path: Add dedicated dashboard summary endpoint. Add query parameters for filtering/pagination on the epics list endpoint.

## Fragile Areas

**HTTP route handler with inline auth:**
- Files: `BackEnd/src/adapters/http/NodeHttpServerAdapter.ts`
- Why fragile: Each new route requires manually adding the correct `guard()` call in the right position. Forgetting a guard silently leaves the route unprotected. The if-chain structure means route ordering matters.
- Safe modification: When adding a route, always add a `guard()` call before the handler invocation. Add integration tests covering auth rejection for every new endpoint.
- Test coverage: `BackEnd/tests/http/NodeHttpServerAdapter.test.ts` exists (377 lines) but does not verify auth guard enforcement on individual routes.

**Mock AI adapter masks real behavior:**
- Files: `BackEnd/src/adapters/ai/MockAiAssessmentAdapter.ts`, `BackEnd/src/infrastructure/config/IntegrationFactory.ts`
- Why fragile: The mock adapter uses keyword matching on epic text to produce deterministic scores. When `LLM_ENABLED=false` (the default), the system behaves completely differently from production. Developers may build features that work with mock scores but fail with real OpenAI output.
- Safe modification: Always test with `LLM_ENABLED=true` before deploying AI-related features. Consider adding integration tests that validate OpenAI response parsing.
- Test coverage: No tests validate the `OpenAiAssessmentAdapter` against real or mocked HTTP responses.

**Portal API client with fallback endpoint guessing:**
- Files: `LeanAIProduct/src/lib/api/portal-api.ts` (lines 48-53, 69-73)
- Why fragile: `generateBusinessCase` and `listGatePolicies` try one endpoint path and fall back to a different path on failure. This silently swallows errors and makes debugging difficult.
- Safe modification: Settle on canonical endpoint paths and remove the try/catch fallbacks. If backwards compatibility is needed, handle it on the backend with route aliases.
- Test coverage: No frontend tests exist.

## Scaling Limits

**In-memory event bus and vector store defaults:**
- Current capacity: `InMemoryEventBusAdapter` and `InMemoryVectorKnowledgeAdapter` store events/vectors in process memory only.
- Limit: All data is lost on process restart. Memory grows unbounded with usage.
- Scaling path: Enable webhook event bus (`EVENTBUS_WEBHOOK_ENABLED=true`) and external vector store (`VECTOR_ENABLED=true`) for production. These adapters exist but are not the default.
- Files: `BackEnd/src/infrastructure/config/IntegrationFactory.ts`

**Single-process Node.js HTTP server:**
- Current capacity: Single process handles all requests synchronously (event loop).
- Limit: CPU-bound operations (JSON parsing of large payloads, AI response processing) block the event loop.
- Scaling path: Add clustering or deploy behind a load balancer. Consider moving AI assessment to a background job queue.
- Files: `BackEnd/src/adapters/http/NodeHttpServerAdapter.ts`

## Dependencies at Risk

**Raw `node:http` server with no framework:**
- Risk: The backend uses raw `node:http` instead of Express, Fastify, or Hono. This means every concern (routing, body parsing, CORS, error handling, middleware) must be implemented manually.
- Impact: High maintenance burden. Missing standard features (CORS, rate limiting, compression, request logging middleware).
- Migration plan: Consider adopting Fastify or Hono for structured routing, plugin ecosystem, and built-in validation. The hexagonal architecture makes this feasible since only the HTTP adapter layer needs replacement.
- Files: `BackEnd/src/adapters/http/NodeHttpServerAdapter.ts`

## Missing Critical Features

**No real user authentication:**
- Problem: Neither frontend has login/logout functionality. The portal uses a hardcoded demo user. The admin console uses a configurable role via env var.
- Blocks: Multi-user usage, audit trails with real user identity, role-based access enforcement.
- Files: `LeanAIProduct/src/lib/auth/session.ts`, `AdminConsole/.env.example`

**No file upload/storage:**
- Problem: Document management UI exists but has no backend. Files are never uploaded or stored.
- Blocks: Document-based workflows, attachment support for initiatives and epics.
- Files: `LeanAIProduct/src/features/documents/useDocuments.ts`

**No API versioning strategy:**
- Problem: Routes use `/api/v1/` prefix but there is no mechanism for versioned routing, deprecation, or migration.
- Blocks: Safe API evolution without breaking existing clients.
- Files: `BackEnd/src/adapters/http/NodeHttpServerAdapter.ts`

## Test Coverage Gaps

**Zero frontend tests:**
- What's not tested: All React components, hooks, stores, and API client functions across both LeanAIProduct and AdminConsole.
- Files: No `*.test.*` or `*.spec.*` files exist in `LeanAIProduct/` or `AdminConsole/`.
- Risk: UI regressions, broken API integrations, RBAC bypass -- all undetected until manual testing.
- Priority: High

**Backend tests cover only use cases, not adapters:**
- What's not tested: `PostgresRepositories.ts`, `OpenAiAssessmentAdapter.ts`, `JiraHttpIntegrationAdapter.ts`, `WebhookEventBusAdapter.ts`, `HttpVectorKnowledgeAdapter.ts`, `RequestValidators.ts` (only indirectly via HTTP tests), auth guard enforcement per route.
- Files: `BackEnd/tests/application/` (7 use case tests), `BackEnd/tests/http/NodeHttpServerAdapter.test.ts` (1 HTTP test)
- Risk: Database query bugs, external integration failures, and auth bypass are not caught by automated tests.
- Priority: High

**No integration or E2E tests:**
- What's not tested: Full request lifecycle (HTTP -> handler -> use case -> repository -> response). Frontend-to-backend integration.
- Files: No E2E test framework detected.
- Risk: Regressions in the glue between layers go undetected.
- Priority: Medium

---

*Concerns audit: 2026-03-06*
